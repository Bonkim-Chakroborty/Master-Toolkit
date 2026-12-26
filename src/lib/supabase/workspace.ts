import { getSupabaseBrowserClient } from './client';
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

const ROLE_PRIORITY: Record<UserRole, number> = {
  super_admin: 4,
  admin_trainer: 3,
  team_member: 2,
  student_viewer: 1,
};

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

  if (!myMemberships || myMemberships.length === 0) {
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

  const primaryMembership = [...myMemberships].sort(
    (a, b) => (ROLE_PRIORITY[b.role] ?? 0) - (ROLE_PRIORITY[a.role] ?? 0)
  )[0];
  const workspaceId = primaryMembership.workspace_id;
  const currentRole = primaryMembership.role;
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
