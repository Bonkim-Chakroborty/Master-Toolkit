import { getSupabaseBrowserClient } from './client';
import { canChangeMemberRole, resolveAuthoritativeRole } from '../../utils/rolePolicy';
import type { Database } from './types';
import type { UserRole } from '../../types/auth';

export type WorkspaceRow = Database['public']['Tables']['workspaces']['Row'];
export type WorkspaceMemberRow = Database['public']['Tables']['workspace_members']['Row'];
export type AuditEventRow = Database['public']['Tables']['audit_events']['Row'];

export interface WorkspaceSnapshot {
  workspace: WorkspaceRow | null;
  members: WorkspaceMemberRow[];
  auditEvents: AuditEventRow[];
  currentUserId: string | null;
  currentRole: UserRole | null;
  auditRestricted: boolean;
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
      },
    };
  }

  const workspaceId = resolved.workspaceId;
  const currentRole = resolved.role;
  const canViewAudit = currentRole === 'super_admin' || currentRole === 'admin_trainer';

  const [{ data: workspace }, { data: members }, auditRes] = await Promise.all([
    client.from('workspaces').select('*').eq('id', workspaceId).maybeSingle(),
    client
      .from('workspace_members')
      .select('workspace_id, user_id, role, invited_by, joined_at')
      .eq('workspace_id', workspaceId)
      .order('joined_at', { ascending: true })
      .limit(100),
    canViewAudit
      ? client
          .from('audit_events')
          .select('*')
          .eq('workspace_id', workspaceId)
          .order('created_at', { ascending: false })
          .limit(30)
      : Promise.resolve({ data: [] as AuditEventRow[], error: null }),
  ]);

  return {
    ok: true,
    data: {
      workspace: workspace ?? null,
      members: members ?? [],
      auditEvents: auditRes.error ? [] : (auditRes.data ?? []),
      currentUserId: userId,
      currentRole,
      auditRestricted: !canViewAudit,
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
