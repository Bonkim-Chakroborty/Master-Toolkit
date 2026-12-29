import { Router, type Request, type Response } from 'express';
import { z } from 'zod';
import {
  requireWorkspaceRole,
  verifyAuthenticatedWorkspaceSession,
} from '../lib/supabaseAuth.ts';
import {
  ALL_WORKSPACE_ROLES,
  canChangeMemberRole,
  isValidWorkspaceRole,
  parsePublicAccountType,
} from '../../src/utils/rolePolicy.ts';
import type { UserRole } from '../../src/types/auth.ts';

const uuidSchema = z.string().uuid();

const roleUpdateBodySchema = z.object({
  role: z.enum(['super_admin', 'admin_trainer', 'team_member', 'student_viewer']),
  workspaceId: z.string().uuid().optional(),
});

const PROPOSAL_005 = 'supabase/proposals/005_trainer_signoff_and_member_display_proposal.sql';
const PROPOSAL_006 = 'supabase/proposals/006_quiz_assessments_and_invitations_proposal.sql';

const registrationPolicyCheckSchema = z.object({
  requestedAccountType: z.unknown(),
});

const invitationCreateSchema = z.object({
  email: z.string().trim().email().max(254),
  intendedRole: z.enum(['team_member', 'student_viewer', 'admin_trainer']),
  note: z.string().max(400).optional().default(''),
  expiresInDays: z.number().int().min(1).max(60).optional().default(14),
});

const invitationPatchSchema = z.object({
  status: z.enum(['revoked', 'expired']),
});

const signoffUpsertSchema = z.object({
  learnerId: z.string().uuid(),
  moduleId: z.string().trim().min(1).max(80),
  status: z.enum(['pending', 'verified', 'needs_review']),
  trainerNote: z.string().max(1000).optional().default(''),
});

function isMissingRelationOrRpc(error: { code?: string; message?: string } | null | undefined): boolean {
  if (!error) return false;
  return (
    error.code === '42P01' ||
    error.code === '42883' ||
    error.code === 'PGRST202' ||
    error.code === 'PGRST205' ||
    /does not exist|schema cache|could not find the function/i.test(error.message ?? '')
  );
}

export function createAuthRoleRouter(): Router {
  const router = Router();

  /**
   * Returns the caller's authoritative database role strictly from public.workspace_members
   * verified via the caller's Bearer JWT. Never trusts client role or email checks.
   */
  router.get('/session-role', async (req: Request, res: Response) => {
    const verified = await verifyAuthenticatedWorkspaceSession(req);
    if (!verified.ok) {
      res.status(verified.status).json({
        error: verified.error,
        code: verified.code,
      });
      return;
    }

    res.json({
      userId: verified.session.userId,
      email: verified.session.email,
      fullName: verified.session.fullName,
      role: verified.session.role,
      roleSource: verified.session.roleSource,
      hasMembership: verified.session.hasMembership,
      workspaceId: verified.session.workspaceId,
      memberships: verified.session.memberships,
      requestedAccountType: verified.session.requestedAccountType,
    });
  });

  /**
   * Validates public registration account-type preferences against the non-privileged allowlist.
   * Rejects any attempt to submit super_admin or admin_trainer.
   */
  router.post('/validate-signup-type', (req: Request, res: Response) => {
    const parsed = registrationPolicyCheckSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'Invalid account type request.',
        code: 'INVALID_ACCOUNT_TYPE',
      });
      return;
    }

    const safeType = parsePublicAccountType(parsed.data.requestedAccountType);
    if (!safeType) {
      res.status(400).json({
        error:
          'Privileged roles cannot be requested during public registration. Choose team_member or student_viewer.',
        code: 'PRIVILEGED_ROLE_DISALLOWED',
      });
      return;
    }

    res.json({
      allowed: true,
      requestedAccountType: safeType,
      grantsRoleImmediately: false,
    });
  });

  return router;
}

export function createWorkspaceRouter(): Router {
  const router = Router();

  /**
   * Lists members of the caller's active workspace strictly through Supabase RLS.
   */
  router.get(
    '/members',
    requireWorkspaceRole(ALL_WORKSPACE_ROLES),
    async (req: Request, res: Response) => {
      const workspaceUser = req.workspaceUser;
      const client = req.supabaseUserClient;
      if (!workspaceUser || !client) {
        res.status(401).json({ error: 'Authentication required.', code: 'AUTH_REQUIRED' });
        return;
      }

      const directoryRes = await client.rpc('get_workspace_member_directory', {
        target_workspace_id: workspaceUser.workspaceId,
      });

      if (!directoryRes.error && Array.isArray(directoryRes.data)) {
        res.json({
          workspaceId: workspaceUser.workspaceId,
          currentRole: workspaceUser.role,
          displayNameAvailable: true,
          members: directoryRes.data,
        });
        return;
      }

      const { data, error } = await client
        .from('workspace_members')
        .select('workspace_id, user_id, role, invited_by, joined_at')
        .eq('workspace_id', workspaceUser.workspaceId)
        .order('joined_at', { ascending: true })
        .limit(100);

      if (error) {
        res.status(502).json({
          error: 'Unable to load workspace members.',
          code: 'MEMBERS_LOOKUP_FAILED',
        });
        return;
      }

      res.json({
        workspaceId: workspaceUser.workspaceId,
        currentRole: workspaceUser.role,
        displayNameAvailable: false,
        proposalFile: PROPOSAL_005,
        members: (data ?? []).map((row) => ({ ...row, full_name: null })),
      });
    }
  );

  /**
   * Updates a member's role inside the caller's workspace.
   * - Requires verified super_admin membership.
   * - Enforced again by Supabase RLS (members_manage_super_admin) using caller's JWT.
   * - Never uses the service-role key.
   * - Blocks demoting the last remaining super_admin or self-demotion.
   */
  router.patch(
    '/members/:userId/role',
    requireWorkspaceRole(['super_admin']),
    async (req: Request, res: Response) => {
      const workspaceUser = req.workspaceUser;
      const client = req.supabaseUserClient;
      if (!workspaceUser || !client) {
        res.status(401).json({ error: 'Authentication required.', code: 'AUTH_REQUIRED' });
        return;
      }

      const targetParsed = uuidSchema.safeParse(req.params.userId);
      if (!targetParsed.success) {
        res.status(400).json({ error: 'Invalid target user ID.', code: 'INVALID_USER_ID' });
        return;
      }

      const bodyParsed = roleUpdateBodySchema.safeParse(req.body);
      if (!bodyParsed.success) {
        res.status(400).json({
          error: 'Invalid role update payload.',
          code: 'VALIDATION_ERROR',
          details: bodyParsed.error.flatten().fieldErrors,
        });
        return;
      }

      const targetUserId = targetParsed.data;
      const nextRole: UserRole = bodyParsed.data.role;
      const requestedWorkspaceId = bodyParsed.data.workspaceId ?? workspaceUser.workspaceId;

      const actorMembershipInTarget = workspaceUser.memberships.find(
        (m) => m.workspaceId === requestedWorkspaceId
      );
      if (!actorMembershipInTarget || actorMembershipInTarget.role !== 'super_admin') {
        res.status(403).json({
          error: 'You must hold super_admin in the target workspace to manage member roles.',
          code: 'ROLE_FORBIDDEN',
        });
        return;
      }

      const { data: rosterRows, error: rosterError } = await client
        .from('workspace_members')
        .select('user_id, role')
        .eq('workspace_id', requestedWorkspaceId)
        .limit(200);

      if (rosterError || !rosterRows) {
        res.status(502).json({
          error: 'Unable to verify current workspace roster.',
          code: 'ROSTER_LOOKUP_FAILED',
        });
        return;
      }

      const targetRow = rosterRows.find((r) => r.user_id === targetUserId);
      if (!targetRow || !isValidWorkspaceRole(targetRow.role)) {
        res.status(404).json({
          error: 'Member not found in this workspace.',
          code: 'MEMBER_NOT_FOUND',
        });
        return;
      }

      const superAdminCount = rosterRows.filter((r) => r.role === 'super_admin').length;
      const guard = canChangeMemberRole({
        actorRole: actorMembershipInTarget.role,
        actorUserId: workspaceUser.userId,
        targetUserId,
        currentTargetRole: targetRow.role,
        nextRole,
        superAdminCount,
      });

      if (!guard.allowed) {
        res.status(403).json({
          error: guard.reason ?? 'Role change is not allowed.',
          code: guard.code ?? 'ROLE_CHANGE_DENIED',
        });
        return;
      }

      const { data: updated, error: updateError } = await client
        .from('workspace_members')
        .update({ role: nextRole })
        .eq('workspace_id', requestedWorkspaceId)
        .eq('user_id', targetUserId)
        .select('workspace_id, user_id, role, invited_by, joined_at')
        .maybeSingle();

      if (updateError) {
        res.status(403).json({
          error: updateError.message || 'Role update denied by database policy.',
          code: 'ROLE_UPDATE_DENIED',
        });
        return;
      }

      if (!updated) {
        res.status(403).json({
          error: 'Role update was rejected by workspace RLS policy.',
          code: 'ROLE_UPDATE_DENIED',
        });
        return;
      }

      await client.from('audit_events').insert({
        workspace_id: requestedWorkspaceId,
        actor_id: workspaceUser.userId,
        action: 'member.role_updated',
        target_type: 'workspace_member',
        target_id: targetUserId,
        metadata: {
          previousRole: targetRow.role,
          nextRole,
        },
      });

      res.json({ member: updated });
    }
  );

  /**
   * Lists audit events for the active workspace (super_admin and admin_trainer only).
   */
  router.get(
    '/audit-events',
    requireWorkspaceRole(['super_admin', 'admin_trainer']),
    async (req: Request, res: Response) => {
      const workspaceUser = req.workspaceUser;
      const client = req.supabaseUserClient;
      if (!workspaceUser || !client) {
        res.status(401).json({ error: 'Authentication required.', code: 'AUTH_REQUIRED' });
        return;
      }
      const rawLimit = Number(req.query.limit ?? 50);
      const limit = Number.isFinite(rawLimit) ? Math.min(Math.max(Math.trunc(rawLimit), 1), 200) : 50;
      const search = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';

      const { data, error } = await client
        .from('audit_events')
        .select('*')
        .eq('workspace_id', workspaceUser.workspaceId)
        .order('created_at', { ascending: false })
        .limit(limit);

      if (error) {
        res.status(502).json({ error: 'Unable to load audit events.', code: 'AUDIT_LOOKUP_FAILED' });
        return;
      }

      const events = (data ?? []).filter((ev) => {
        if (!search) return true;
        return (
          ev.action.toLowerCase().includes(search) ||
          ev.target_type.toLowerCase().includes(search) ||
          (ev.target_id ?? '').toLowerCase().includes(search) ||
          (ev.actor_id ?? '').toLowerCase().includes(search)
        );
      });

      res.json({ events });
    }
  );

  /**
   * Lists workspace invitations (Proposal 006 required; returns 503 if unapplied).
   */
  router.get(
    '/invitations',
    requireWorkspaceRole(['super_admin', 'admin_trainer']),
    async (req: Request, res: Response) => {
      const workspaceUser = req.workspaceUser;
      const client = req.supabaseUserClient;
      if (!workspaceUser || !client) {
        res.status(401).json({ error: 'Authentication required.', code: 'AUTH_REQUIRED' });
        return;
      }
      const { data, error } = await client
        .from('workspace_invitations')
        .select('*')
        .eq('workspace_id', workspaceUser.workspaceId)
        .order('created_at', { ascending: false })
        .limit(100);

      if (isMissingRelationOrRpc(error)) {
        res.status(503).json({
          error: 'Workspace invitations table is not provisioned yet. Review SQL Proposal 006 before applying.',
          code: 'MIGRATION_REQUIRED',
          proposalFile: PROPOSAL_006,
        });
        return;
      }
      if (error) {
        res.status(502).json({ error: 'Unable to load invitations.', code: 'INVITATIONS_LOOKUP_FAILED' });
        return;
      }
      res.json({ invitations: data ?? [] });
    }
  );

  /**
   * Creates a tracked invitation record (never grants privileged roles automatically).
   * Only super_admin may create invitations targeting admin_trainer.
   */
  router.post(
    '/invitations',
    requireWorkspaceRole(['super_admin', 'admin_trainer']),
    async (req: Request, res: Response) => {
      const workspaceUser = req.workspaceUser;
      const client = req.supabaseUserClient;
      if (!workspaceUser || !client) {
        res.status(401).json({ error: 'Authentication required.', code: 'AUTH_REQUIRED' });
        return;
      }
      const parsed = invitationCreateSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error: 'Invalid invitation payload. super_admin invitations are never permitted.',
          code: 'VALIDATION_ERROR',
          details: parsed.error.flatten().fieldErrors,
        });
        return;
      }

      if (parsed.data.intendedRole === 'admin_trainer' && workspaceUser.role !== 'super_admin') {
        res.status(403).json({
          error: 'Only super_admin can invite admin_trainer members.',
          code: 'ROLE_FORBIDDEN',
        });
        return;
      }

      const expiresAt = new Date(
        Date.now() + parsed.data.expiresInDays * 24 * 60 * 60 * 1000
      ).toISOString();

      const { data, error } = await client
        .from('workspace_invitations')
        .insert({
          workspace_id: workspaceUser.workspaceId,
          email: parsed.data.email.toLowerCase(),
          intended_role: parsed.data.intendedRole,
          status: 'pending',
          note: parsed.data.note.trim(),
          invited_by: workspaceUser.userId,
          expires_at: expiresAt,
        })
        .select('*')
        .single();

      if (isMissingRelationOrRpc(error)) {
        res.status(503).json({
          error: 'Workspace invitations table is not provisioned yet. Review SQL Proposal 006 before applying.',
          code: 'MIGRATION_REQUIRED',
          proposalFile: PROPOSAL_006,
        });
        return;
      }
      if (error || !data) {
        const status = error?.code === '42501' ? 403 : error?.code === '22023' ? 400 : 502;
        const code =
          error?.code === '42501'
            ? 'ROLE_FORBIDDEN'
            : error?.code === '22023'
              ? 'VALIDATION_ERROR'
              : 'INVITATION_CREATE_FAILED';
        res.status(status).json({ error: error?.message || 'Unable to create invitation.', code });
        return;
      }

      await client.from('audit_events').insert({
        workspace_id: workspaceUser.workspaceId,
        actor_id: workspaceUser.userId,
        action: 'member.invitation_created',
        target_type: 'workspace_invitation',
        target_id: String((data as Record<string, unknown>).id),
        metadata: { intendedRole: parsed.data.intendedRole, expiresAt },
      });

      res.status(201).json({ invitation: data });
    }
  );

  /**
   * Updates an invitation status (revoke or mark expired).
   */
  router.patch(
    '/invitations/:invitationId',
    requireWorkspaceRole(['super_admin', 'admin_trainer']),
    async (req: Request, res: Response) => {
      const workspaceUser = req.workspaceUser;
      const client = req.supabaseUserClient;
      if (!workspaceUser || !client) {
        res.status(401).json({ error: 'Authentication required.', code: 'AUTH_REQUIRED' });
        return;
      }
      const idParsed = uuidSchema.safeParse(req.params.invitationId);
      const bodyParsed = invitationPatchSchema.safeParse(req.body);
      if (!idParsed.success || !bodyParsed.success) {
        res.status(400).json({ error: 'Invalid invitation update request.', code: 'VALIDATION_ERROR' });
        return;
      }

      const { data, error } = await client
        .from('workspace_invitations')
        .update({ status: bodyParsed.data.status })
        .eq('id', idParsed.data)
        .eq('workspace_id', workspaceUser.workspaceId)
        .select('*')
        .maybeSingle();

      if (isMissingRelationOrRpc(error)) {
        res.status(503).json({
          error: 'Workspace invitations table is not provisioned yet. Review SQL Proposal 006 before applying.',
          code: 'MIGRATION_REQUIRED',
          proposalFile: PROPOSAL_006,
        });
        return;
      }
      if (error) {
        res.status(error.code === '42501' ? 403 : 502).json({
          error: error.code === '42501' ? 'You are not permitted to modify this invitation.' : 'Unable to update invitation.',
          code: error.code === '42501' ? 'ROLE_FORBIDDEN' : 'INVITATION_UPDATE_FAILED',
        });
        return;
      }
      if (!data) {
        res.status(404).json({ error: 'Invitation not found or not permitted.', code: 'INVITATION_NOT_FOUND' });
        return;
      }

      await client.from('audit_events').insert({
        workspace_id: workspaceUser.workspaceId,
        actor_id: workspaceUser.userId,
        action: `member.invitation_${bodyParsed.data.status}`,
        target_type: 'workspace_invitation',
        target_id: idParsed.data,
      });

      res.json({ invitation: data });
    }
  );

  /**
   * Lists trainer syllabus sign-off records (Proposal 005 required).
   */
  router.get(
    '/signoffs',
    requireWorkspaceRole(ALL_WORKSPACE_ROLES),
    async (req: Request, res: Response) => {
      const workspaceUser = req.workspaceUser;
      const client = req.supabaseUserClient;
      if (!workspaceUser || !client) {
        res.status(401).json({ error: 'Authentication required.', code: 'AUTH_REQUIRED' });
        return;
      }
      const isTrainer =
        workspaceUser.role === 'super_admin' || workspaceUser.role === 'admin_trainer';

      let query = client
        .from('training_syllabus_signoffs')
        .select('*')
        .eq('workspace_id', workspaceUser.workspaceId)
        .order('reviewed_at', { ascending: false })
        .limit(200);
      if (!isTrainer) {
        query = query.eq('learner_id', workspaceUser.userId);
      }

      const { data, error } = await query;
      if (isMissingRelationOrRpc(error)) {
        res.status(503).json({
          error: 'Trainer sign-off table is not provisioned yet. Review SQL Proposal 005 before applying.',
          code: 'MIGRATION_REQUIRED',
          proposalFile: PROPOSAL_005,
        });
        return;
      }
      if (error) {
        res.status(502).json({ error: 'Unable to load trainer sign-offs.', code: 'SIGNOFF_LOOKUP_FAILED' });
        return;
      }
      res.json({ signoffs: data ?? [] });
    }
  );

  /**
   * Creates or updates a trainer syllabus sign-off record (Proposal 005 required).
   */
  router.post(
    '/signoffs',
    requireWorkspaceRole(['super_admin', 'admin_trainer']),
    async (req: Request, res: Response) => {
      const workspaceUser = req.workspaceUser;
      const client = req.supabaseUserClient;
      if (!workspaceUser || !client) {
        res.status(401).json({ error: 'Authentication required.', code: 'AUTH_REQUIRED' });
        return;
      }
      const parsed = signoffUpsertSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error: 'Invalid trainer sign-off payload.',
          code: 'VALIDATION_ERROR',
          details: parsed.error.flatten().fieldErrors,
        });
        return;
      }

      const { data: existingSignoff, error: lookupError } = await client
        .from('training_syllabus_signoffs')
        .select('id')
        .eq('workspace_id', workspaceUser.workspaceId)
        .eq('learner_id', parsed.data.learnerId)
        .eq('module_id', parsed.data.moduleId)
        .maybeSingle();

      if (isMissingRelationOrRpc(lookupError)) {
        res.status(503).json({
          error: 'Trainer sign-off table is not provisioned yet. Review SQL Proposal 005 before applying.',
          code: 'MIGRATION_REQUIRED',
          proposalFile: PROPOSAL_005,
        });
        return;
      }
      if (lookupError) {
        res.status(lookupError.code === '42501' ? 403 : 502).json({
          error: lookupError.message || 'Unable to inspect existing trainer sign-off.',
          code: lookupError.code === '42501' ? 'ROLE_FORBIDDEN' : 'SIGNOFF_LOOKUP_FAILED',
        });
        return;
      }

      const trimmedNote = parsed.data.trainerNote.trim();
      const { data, error } = existingSignoff
        ? await client
            .from('training_syllabus_signoffs')
            .update({
              status: parsed.data.status,
              trainer_note: trimmedNote,
            })
            .eq('id', existingSignoff.id)
            .eq('workspace_id', workspaceUser.workspaceId)
            .select('*')
            .single()
        : await client
            .from('training_syllabus_signoffs')
            .insert({
              workspace_id: workspaceUser.workspaceId,
              learner_id: parsed.data.learnerId,
              module_id: parsed.data.moduleId,
              status: parsed.data.status,
              trainer_note: trimmedNote,
            })
            .select('*')
            .single();

      if (isMissingRelationOrRpc(error)) {
        res.status(503).json({
          error: 'Trainer sign-off table is not provisioned yet. Review SQL Proposal 005 before applying.',
          code: 'MIGRATION_REQUIRED',
          proposalFile: PROPOSAL_005,
        });
        return;
      }
      if (error || !data) {
        res.status(error?.code === '42501' ? 403 : 502).json({
          error: error?.message || 'Unable to save trainer sign-off.',
          code: error?.code === '42501' ? 'ROLE_FORBIDDEN' : 'SIGNOFF_SAVE_FAILED',
        });
        return;
      }

      await client.from('audit_events').insert({
        workspace_id: workspaceUser.workspaceId,
        actor_id: workspaceUser.userId,
        action: 'training.signoff_updated',
        target_type: 'training_syllabus_signoff',
        target_id: String((data as Record<string, unknown>).id),
        metadata: {
          learnerId: parsed.data.learnerId,
          moduleId: parsed.data.moduleId,
          status: parsed.data.status,
        },
      });

      res.json({ signoff: data });
    }
  );

  return router;
}
