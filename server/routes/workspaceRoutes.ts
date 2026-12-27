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

const registrationPolicyCheckSchema = z.object({
  requestedAccountType: z.unknown(),
});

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
        members: data ?? [],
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

  return router;
}
