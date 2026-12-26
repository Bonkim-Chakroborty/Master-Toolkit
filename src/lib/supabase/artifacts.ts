import { getSupabaseBrowserClient } from './client';
import type { Database, Json } from './types';

export type WorkspaceArtifactType =
  Database['public']['Tables']['workspace_artifacts']['Row']['artifact_type'];
export type WorkspaceArtifactRow =
  Database['public']['Tables']['workspace_artifacts']['Row'];

export type ArtifactOperationErrorCode =
  | 'unconfigured'
  | 'unauthenticated'
  | 'no_workspace'
  | 'migration_missing'
  | 'forbidden'
  | 'unknown';

export interface ArtifactResult<T> {
  ok: boolean;
  data?: T;
  errorCode?: ArtifactOperationErrorCode;
  errorMessage?: string;
}

function classifyError(error: { code?: string; message?: string }): {
  errorCode: ArtifactOperationErrorCode;
  errorMessage: string;
} {
  const code = error.code ?? '';
  const msg = error.message ?? 'Database request failed.';
  if (code === 'PGRST205' || code === '42P01' || /schema cache|does not exist/i.test(msg)) {
    return { errorCode: 'migration_missing', errorMessage: msg };
  }
  if (code === '42501' || /permission denied|row-level security/i.test(msg)) {
    return { errorCode: 'forbidden', errorMessage: msg };
  }
  return { errorCode: 'unknown', errorMessage: msg };
}

const ROLE_PRIORITY: Record<string, number> = {
  super_admin: 4,
  admin_trainer: 3,
  team_member: 2,
  student_viewer: 1,
};

async function logAuditEventNonBlocking(input: {
  workspaceId: string;
  actorId: string;
  action: string;
  targetType: string;
  targetId?: string;
  metadata?: Json;
}): Promise<void> {
  const client = getSupabaseBrowserClient();
  if (!client) return;
  try {
    await client.from('audit_events').insert({
      workspace_id: input.workspaceId,
      actor_id: input.actorId,
      action: input.action,
      target_type: input.targetType,
      target_id: input.targetId ?? null,
      metadata: input.metadata ?? {},
    });
  } catch {
    // Non-blocking audit logging must never break primary workspace actions
  }
}

async function resolveActiveMembership(): Promise<
  ArtifactResult<{ userId: string; workspaceId: string; role: string }>
> {
  const client = getSupabaseBrowserClient();
  if (!client) {
    return { ok: false, errorCode: 'unconfigured', errorMessage: 'Supabase client is not configured.' };
  }
  const { data: userData, error: userErr } = await client.auth.getUser();
  if (userErr || !userData.user) {
    return { ok: false, errorCode: 'unauthenticated', errorMessage: 'Sign in required.' };
  }
  const { data: memberships, error: memErr } = await client
    .from('workspace_members')
    .select('workspace_id, role')
    .eq('user_id', userData.user.id)
    .limit(20);

  if (memErr) {
    return { ok: false, ...classifyError(memErr) };
  }
  if (!memberships || memberships.length === 0) {
    return {
      ok: false,
      errorCode: 'no_workspace',
      errorMessage: 'No workspace membership assigned to this account.',
    };
  }

  const sorted = [...memberships].sort(
    (a, b) => (ROLE_PRIORITY[b.role] ?? 0) - (ROLE_PRIORITY[a.role] ?? 0)
  );
  const active = sorted[0];

  return {
    ok: true,
    data: {
      userId: userData.user.id,
      workspaceId: active.workspace_id,
      role: active.role,
    },
  };
}

export async function getActiveSessionAccessToken(): Promise<string | null> {
  const client = getSupabaseBrowserClient();
  if (!client) return null;
  const { data } = await client.auth.getSession();
  return data.session?.access_token ?? null;
}

export async function saveWorkspaceArtifact(input: {
  toolSlug: string;
  artifactType: WorkspaceArtifactType;
  title: string;
  locale: 'en' | 'bn';
  payload: Json;
}): Promise<ArtifactResult<WorkspaceArtifactRow>> {
  const client = getSupabaseBrowserClient();
  if (!client) {
    return { ok: false, errorCode: 'unconfigured', errorMessage: 'Supabase client is not configured.' };
  }
  const membership = await resolveActiveMembership();
  if (!membership.ok || !membership.data) {
    return { ok: false, errorCode: membership.errorCode, errorMessage: membership.errorMessage };
  }

  const { data, error } = await client
    .from('workspace_artifacts')
    .insert({
      workspace_id: membership.data.workspaceId,
      created_by: membership.data.userId,
      tool_slug: input.toolSlug,
      artifact_type: input.artifactType,
      title: input.title.trim().slice(0, 160),
      locale: input.locale,
      payload: input.payload,
    })
    .select('*')
    .single();

  if (error) {
    return { ok: false, ...classifyError(error) };
  }
  void logAuditEventNonBlocking({
    workspaceId: membership.data.workspaceId,
    actorId: membership.data.userId,
    action: 'artifact.created',
    targetType: 'workspace_artifact',
    targetId: data.id,
    metadata: { artifactType: input.artifactType, toolSlug: input.toolSlug },
  });
  return { ok: true, data };
}

export async function listWorkspaceArtifacts(): Promise<ArtifactResult<WorkspaceArtifactRow[]>> {
  const client = getSupabaseBrowserClient();
  if (!client) {
    return { ok: false, errorCode: 'unconfigured', errorMessage: 'Supabase client is not configured.' };
  }
  const membership = await resolveActiveMembership();
  if (!membership.ok || !membership.data) {
    return { ok: false, errorCode: membership.errorCode, errorMessage: membership.errorMessage };
  }

  const { data, error } = await client
    .from('workspace_artifacts')
    .select('*')
    .eq('workspace_id', membership.data.workspaceId)
    .order('updated_at', { ascending: false })
    .limit(50);

  if (error) {
    return { ok: false, ...classifyError(error) };
  }
  return { ok: true, data: data ?? [] };
}

export async function updateWorkspaceArtifact(
  id: string,
  updates: { title?: string; locale?: 'en' | 'bn'; payload?: Json }
): Promise<ArtifactResult<WorkspaceArtifactRow>> {
  const client = getSupabaseBrowserClient();
  if (!client) {
    return { ok: false, errorCode: 'unconfigured', errorMessage: 'Supabase client is not configured.' };
  }
  const sanitizedUpdates: { title?: string; locale?: 'en' | 'bn'; payload?: Json } = {
    ...updates,
  };
  if (typeof updates.title === 'string') {
    const trimmed = updates.title.trim().slice(0, 160);
    if (!trimmed) {
      return { ok: false, errorCode: 'unknown', errorMessage: 'Title cannot be empty.' };
    }
    sanitizedUpdates.title = trimmed;
  }

  const { data, error } = await client
    .from('workspace_artifacts')
    .update(sanitizedUpdates)
    .eq('id', id)
    .select('*')
    .maybeSingle();

  if (error) {
    return { ok: false, ...classifyError(error) };
  }
  if (!data) {
    return {
      ok: false,
      errorCode: 'forbidden',
      errorMessage: 'Artifact not found or you do not have permission to update it.',
    };
  }
  const { data: userData } = await client.auth.getUser();
  if (userData.user) {
    void logAuditEventNonBlocking({
      workspaceId: data.workspace_id,
      actorId: userData.user.id,
      action: 'artifact.updated',
      targetType: 'workspace_artifact',
      targetId: data.id,
      metadata: { updatedFields: Object.keys(sanitizedUpdates) },
    });
  }
  return { ok: true, data };
}

export async function deleteWorkspaceArtifact(id: string): Promise<ArtifactResult<null>> {
  const client = getSupabaseBrowserClient();
  if (!client) {
    return { ok: false, errorCode: 'unconfigured', errorMessage: 'Supabase client is not configured.' };
  }
  const { data, error } = await client
    .from('workspace_artifacts')
    .delete()
    .eq('id', id)
    .select('id, workspace_id, created_by');

  if (error) {
    return { ok: false, ...classifyError(error) };
  }
  if (!data || data.length === 0) {
    return {
      ok: false,
      errorCode: 'forbidden',
      errorMessage: 'Artifact not found or you do not have permission to delete it.',
    };
  }
  const removed = data[0];
  if (removed) {
    const { data: userData } = await client.auth.getUser();
    if (userData.user) {
      void logAuditEventNonBlocking({
        workspaceId: removed.workspace_id,
        actorId: userData.user.id,
        action: 'artifact.deleted',
        targetType: 'workspace_artifact',
        targetId: removed.id,
      });
    }
  }
  return { ok: true, data: null };
}
