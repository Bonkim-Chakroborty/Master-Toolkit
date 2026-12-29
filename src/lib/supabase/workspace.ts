import { getSupabaseBrowserClient } from './client';
import { canChangeMemberRole, resolveAuthoritativeRole } from '../../utils/rolePolicy';
import type { Database } from './types';
import type { UserRole } from '../../types/auth';

import { getActiveSessionAccessToken } from './artifacts';
import {
  buildWorkspaceHeaders,
  getActiveWorkspaceId,
  isWorkspaceForbiddenResponse,
  notifyWorkspaceForbidden,
  resolveSelectedWorkspace,
  setActiveWorkspaceId,
} from '../workspace/activeWorkspace';

export type WorkspaceRow = Database['public']['Tables']['workspaces']['Row'];
export type WorkspaceMemberRow = Database['public']['Tables']['workspace_members']['Row'];
export type WorkspaceMemberDirectoryRow = WorkspaceMemberRow & {
  full_name: string | null;
};
export type AuditEventRow = Database['public']['Tables']['audit_events']['Row'];

export interface WorkspaceInvitationRecord {
  id: string;
  workspace_id: string;
  email: string;
  intended_role: Exclude<UserRole, 'super_admin'>;
  status: 'pending' | 'accepted' | 'revoked' | 'expired';
  note: string;
  invited_by: string;
  accepted_by: string | null;
  expires_at: string;
  created_at: string;
  updated_at: string;
}

export interface TrainerSignoffRecord {
  id: string;
  workspace_id: string;
  learner_id: string;
  module_id: string;
  status: 'pending' | 'verified' | 'needs_review';
  trainer_note: string;
  reviewed_by: string | null;
  reviewed_at: string;
}

export interface ApiActionResult<T> {
  ok: boolean;
  data?: T;
  error?: string;
  code?: string;
  proposalFile?: string;
}

export interface WorkspaceSnapshot {
  workspace: WorkspaceRow | null;
  members: WorkspaceMemberDirectoryRow[];
  auditEvents: AuditEventRow[];
  currentUserId: string | null;
  currentRole: UserRole | null;
  auditRestricted: boolean;
  displayNameAvailable: boolean;
}

/**
 * Loads the signed-in user's active workspace, member roster, and audit trail
 * strictly through Supabase RLS (never fakes members or events).
 */
export async function loadActiveWorkspaceSnapshot(): Promise<{
  ok: boolean;
  data?: WorkspaceSnapshot;
  error?: string;
}> {
  const client = getSupabaseBrowserClient();
  if (!client) {
    return { ok: false, error: 'Supabase client is not configured.' };
  }

  const { data: userData, error: userErr } = await client.auth.getUser();
  if (userErr || !userData.user) {
    return { ok: false, error: 'Sign in required.' };
  }
  const userId = userData.user.id;

  const { data: myMemberships, error: myMemErr } = await client
    .from('workspace_members')
    .select('workspace_id, user_id, role, invited_by, joined_at')
    .eq('user_id', userId)
    .limit(20);

  if (myMemErr) {
    return { ok: false, error: myMemErr.message };
  }

  const resolved = resolveAuthoritativeRole(myMemberships, false);
  if (!resolved.hasMembership || !resolved.workspaceId) {
    return {
      ok: true,
      data: {
        workspace: null,
        members: [],
        auditEvents: [],
        currentUserId: userId,
        currentRole: null,
        auditRestricted: true,
        displayNameAvailable: false,
      },
    };
  }

  const preferredId = getActiveWorkspaceId();
  const selection = resolveSelectedWorkspace(resolved.memberships, preferredId);
  const selected = selection.selected ?? resolved.memberships[0]!;
  const workspaceId = selected.workspaceId;
  const currentRole = selected.role;
  setActiveWorkspaceId(workspaceId);
  const canViewAudit = currentRole === 'super_admin' || currentRole === 'admin_trainer';

  const [{ data: workspace }, directoryRes, auditRes] = await Promise.all([
    client.from('workspaces').select('*').eq('id', workspaceId).maybeSingle(),
    (client.rpc as unknown as (
      fn: string,
      args: Record<string, unknown>
    ) => Promise<{ data: WorkspaceMemberDirectoryRow[] | null; error: { message?: string } | null }>)(
      'get_workspace_member_directory',
      { target_workspace_id: workspaceId }
    ),
    canViewAudit
      ? client
          .from('audit_events')
          .select('*')
          .eq('workspace_id', workspaceId)
          .order('created_at', { ascending: false })
          .limit(30)
      : Promise.resolve({ data: [] as AuditEventRow[], error: null }),
  ]);

  let members: WorkspaceMemberDirectoryRow[] = [];
  let displayNameAvailable = false;

  if (!directoryRes.error && Array.isArray(directoryRes.data)) {
    members = directoryRes.data.map((m) => ({
      ...m,
      full_name: m.full_name ?? null,
    }));
    displayNameAvailable = true;
  } else {
    const { data: fallbackMembers } = await client
      .from('workspace_members')
      .select('workspace_id, user_id, role, invited_by, joined_at')
      .eq('workspace_id', workspaceId)
      .order('joined_at', { ascending: true })
      .limit(100);
    members = (fallbackMembers ?? []).map((m) => ({ ...m, full_name: null }));
    displayNameAvailable = false;
  }

  return {
    ok: true,
    data: {
      workspace: workspace ?? null,
      members,
      auditEvents: auditRes.error ? [] : (auditRes.data ?? []),
      currentUserId: userId,
      currentRole,
      auditRestricted: !canViewAudit,
      displayNameAvailable,
    },
  };
}

export async function renameWorkspace(
  workspaceId: string,
  name: string
): Promise<{ ok: boolean; data?: WorkspaceRow; error?: string }> {
  const client = getSupabaseBrowserClient();
  if (!client) {
    return { ok: false, error: 'Supabase client is not configured.' };
  }
  const trimmed = name.trim().slice(0, 100);
  if (trimmed.length < 2) {
    return { ok: false, error: 'Workspace name must be at least 2 characters.' };
  }

  const { data, error } = await client
    .from('workspaces')
    .update({ name: trimmed })
    .eq('id', workspaceId)
    .select('*')
    .maybeSingle();

  if (error) {
    return { ok: false, error: error.message };
  }
  if (!data) {
    return { ok: false, error: 'You do not have permission to update this workspace.' };
  }
  return { ok: true, data };
}

/**
 * Updates a workspace member's role strictly through the caller's Supabase RLS session.
 * Never uses the service-role key. Blocks demoting the last super_admin or self-demotion.
 */
export async function updateWorkspaceMemberRole(input: {
  workspaceId: string;
  targetUserId: string;
  nextRole: UserRole;
  actorUserId: string;
  actorRole: UserRole;
  currentMembers: WorkspaceMemberRow[];
}): Promise<{ ok: boolean; data?: WorkspaceMemberRow; error?: string }> {
  const target = input.currentMembers.find((m) => m.user_id === input.targetUserId);
  if (!target) {
    return { ok: false, error: 'Member not found in active workspace.' };
  }

  const superAdminCount = input.currentMembers.filter((m) => m.role === 'super_admin').length;
  const guard = canChangeMemberRole({
    actorRole: input.actorRole,
    actorUserId: input.actorUserId,
    targetUserId: input.targetUserId,
    currentTargetRole: target.role,
    nextRole: input.nextRole,
    superAdminCount,
  });

  if (!guard.allowed) {
    return { ok: false, error: guard.reason ?? 'Role change denied.' };
  }

  const client = getSupabaseBrowserClient();
  if (!client) {
    return { ok: false, error: 'Supabase client is not configured.' };
  }

  const { data, error } = await client
    .from('workspace_members')
    .update({ role: input.nextRole })
    .eq('workspace_id', input.workspaceId)
    .eq('user_id', input.targetUserId)
    .select('workspace_id, user_id, role, invited_by, joined_at')
    .maybeSingle();

  if (error) {
    return { ok: false, error: error.message };
  }
  if (!data) {
    return { ok: false, error: 'Role change was denied by workspace RLS policy.' };
  }

  try {
    await client.from('audit_events').insert({
      workspace_id: input.workspaceId,
      actor_id: input.actorUserId,
      action: 'member.role_updated',
      target_type: 'workspace_member',
      target_id: input.targetUserId,
      metadata: {
        previousRole: target.role,
        nextRole: input.nextRole,
      },
    });
  } catch {
    // Non-blocking audit logging must not roll back a completed RLS-verified update
  }

  return { ok: true, data };
}

async function callWorkspaceApi<T>(
  path: string,
  init: RequestInit = {}
): Promise<ApiActionResult<T>> {
  const token = await getActiveSessionAccessToken();
  if (!token) {
    return { ok: false, error: 'Sign in required.', code: 'AUTH_REQUIRED' };
  }
  try {
    const activeWorkspaceId = getActiveWorkspaceId();
    const res = await fetch(path, {
      ...init,
      headers: buildWorkspaceHeaders(token, activeWorkspaceId, init.headers),
    });
    const body = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    if (!res.ok) {
      const code = typeof body.code === 'string' ? body.code : undefined;
      const error = typeof body.error === 'string' ? body.error : `Request failed (${res.status}).`;
      if (isWorkspaceForbiddenResponse(res.status, code)) {
        notifyWorkspaceForbidden({ code, message: error, workspaceId: activeWorkspaceId });
      }
      return {
        ok: false,
        error,
        code,
        proposalFile: typeof body.proposalFile === 'string' ? body.proposalFile : undefined,
      };
    }
    return { ok: true, data: body as unknown as T };
  } catch {
    return { ok: false, error: 'Network error while contacting server.', code: 'NETWORK_ERROR' };
  }
}

export async function listWorkspaceInvitations(): Promise<
  ApiActionResult<{ invitations: WorkspaceInvitationRecord[] }>
> {
  return callWorkspaceApi('/api/workspace/invitations', { method: 'GET' });
}

export async function createWorkspaceInvitation(input: {
  email: string;
  intendedRole: Exclude<UserRole, 'super_admin'>;
  note?: string;
  expiresInDays?: number;
}): Promise<ApiActionResult<{ invitation: WorkspaceInvitationRecord }>> {
  return callWorkspaceApi('/api/workspace/invitations', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function updateWorkspaceInvitationStatus(
  invitationId: string,
  status: 'revoked' | 'expired'
): Promise<ApiActionResult<{ invitation: WorkspaceInvitationRecord }>> {
  return callWorkspaceApi(`/api/workspace/invitations/${encodeURIComponent(invitationId)}`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
}

export async function listTrainerSignoffs(): Promise<
  ApiActionResult<{ signoffs: TrainerSignoffRecord[] }>
> {
  return callWorkspaceApi('/api/workspace/signoffs', { method: 'GET' });
}

export async function saveTrainerSignoff(input: {
  learnerId: string;
  moduleId: string;
  status: 'pending' | 'verified' | 'needs_review';
  trainerNote?: string;
}): Promise<ApiActionResult<{ signoff: TrainerSignoffRecord }>> {
  return callWorkspaceApi('/api/workspace/signoffs', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}
