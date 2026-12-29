import { ROLE_DEFINITIONS } from '../../config/roles.ts';
import type { UserRole } from '../../types/auth.ts';

export const ACTIVE_WORKSPACE_STORAGE_KEY = 'master_toolkit_active_workspace_v1';

export interface WorkspaceMembershipOption {
  workspaceId: string;
  role: UserRole;
  name: string | null;
  slug: string | null;
}

type ForbiddenListener = (info: { code?: string; message?: string; workspaceId?: string | null }) => void;

const forbiddenListeners = new Set<ForbiddenListener>();

export function onWorkspaceForbidden(listener: ForbiddenListener): () => void {
  forbiddenListeners.add(listener);
  return () => {
    forbiddenListeners.delete(listener);
  };
}

export function notifyWorkspaceForbidden(info: {
  code?: string;
  message?: string;
  workspaceId?: string | null;
}): void {
  for (const listener of forbiddenListeners) {
    try {
      listener(info);
    } catch {
      // Listener errors must never break API response handling
    }
  }
}

export function isWorkspaceForbiddenResponse(status?: number, code?: string | null): boolean {
  return status === 403 && code === 'WORKSPACE_FORBIDDEN';
}

export function getActiveWorkspaceId(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(ACTIVE_WORKSPACE_STORAGE_KEY);
    const trimmed = raw?.trim() ?? '';
    return trimmed.length > 0 ? trimmed : null;
  } catch {
    return null;
  }
}

export function setActiveWorkspaceId(workspaceId: string | null): void {
  if (typeof window === 'undefined') return;
  try {
    const trimmed = workspaceId?.trim() ?? '';
    if (!trimmed) {
      window.localStorage.removeItem(ACTIVE_WORKSPACE_STORAGE_KEY);
    } else {
      window.localStorage.setItem(ACTIVE_WORKSPACE_STORAGE_KEY, trimmed);
    }
  } catch {
    // Ignore storage access errors in restricted browsers
  }
}

/**
 * Selects the active workspace strictly from the user's verified memberships.
 * A preferred workspace ID is honored ONLY if it is present in `memberships`;
 * otherwise falls back to the highest-role membership (never trusts stale or tampered IDs).
 */
export function resolveSelectedWorkspace<T extends { workspaceId: string; role: UserRole }>(
  memberships: readonly T[],
  preferredWorkspaceId?: string | null
): { selected: T | null; fellBack: boolean } {
  if (memberships.length === 0) {
    return { selected: null, fellBack: Boolean(preferredWorkspaceId) };
  }

  const trimmedPreferred = preferredWorkspaceId?.trim() ?? '';
  if (trimmedPreferred) {
    const exactMatch = memberships.find((m) => m.workspaceId === trimmedPreferred);
    if (exactMatch) {
      return { selected: exactMatch, fellBack: false };
    }
  }

  const sorted = [...memberships].sort((a, b) => {
    const diff = (ROLE_DEFINITIONS[b.role]?.level ?? 0) - (ROLE_DEFINITIONS[a.role]?.level ?? 0);
    return diff !== 0 ? diff : a.workspaceId.localeCompare(b.workspaceId);
  });

  return {
    selected: sorted[0] ?? null,
    fellBack: Boolean(trimmedPreferred),
  };
}

/**
 * Builds standard authenticated headers including `x-workspace-id` when available.
 */
export function buildWorkspaceHeaders(
  token?: string | null,
  workspaceId?: string | null,
  extra: HeadersInit = {}
): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };

  if (extra instanceof Headers) {
    extra.forEach((value, key) => {
      headers[key] = value;
    });
  } else if (Array.isArray(extra)) {
    for (const [key, value] of extra) {
      headers[key] = value;
    }
  } else {
    Object.assign(headers, extra);
  }

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const resolvedWsId = (workspaceId !== undefined ? workspaceId : getActiveWorkspaceId())?.trim();
  if (resolvedWsId) {
    headers['x-workspace-id'] = resolvedWsId;
  }

  return headers;
}

/**
 * Returns a workspace-isolated localStorage key so browser drafts never bleed across workspaces.
 * Uses the `local` scope when signed out (no active workspace ID).
 */
export function getWorkspaceStorageKey(baseKey: string, workspaceId?: string | null): string {
  const wsId = (workspaceId !== undefined ? workspaceId : getActiveWorkspaceId())?.trim();
  const safeScope = wsId ? wsId.replace(/[^a-zA-Z0-9_-]/g, '_') : 'local';
  return `${baseKey}::ws::${safeScope}`;
}

/**
 * Reads JSON from a workspace-scoped localStorage key.
 * If no scoped value exists yet, non-destructively reads legacy unscoped `baseKey` ONLY for
 * the first claiming scope (recorded under `${baseKey}::legacy_owner`) or signed-out `local` scope,
 * ensuring existing drafts are preserved without leaking across workspaces. Never deletes `baseKey`.
 */
export function readScopedJsonStorage<T>(
  baseKey: string,
  workspaceId: string | null | undefined,
  fallback: T
): T {
  if (typeof window === 'undefined') return fallback;
  const scopedKey = getWorkspaceStorageKey(baseKey, workspaceId);
  try {
    const scopedRaw = window.localStorage.getItem(scopedKey);
    if (scopedRaw !== null) {
      return JSON.parse(scopedRaw) as T;
    }

    const legacyRaw = window.localStorage.getItem(baseKey);
    if (legacyRaw === null) return fallback;

    const trimmedWs = workspaceId?.trim() ?? '';
    if (!trimmedWs) {
      return JSON.parse(legacyRaw) as T;
    }

    const ownerKey = `${baseKey}::legacy_owner`;
    const existingOwner = window.localStorage.getItem(ownerKey);
    if (existingOwner && existingOwner !== trimmedWs) {
      return fallback;
    }
    if (!existingOwner) {
      window.localStorage.setItem(ownerKey, trimmedWs);
    }
    return JSON.parse(legacyRaw) as T;
  } catch {
    return fallback;
  }
}

/**
 * Writes JSON strictly to the workspace-scoped localStorage key.
 * Never mutates or deletes the legacy unscoped `baseKey`.
 */
export function writeScopedJsonStorage(
  baseKey: string,
  workspaceId: string | null | undefined,
  value: unknown
): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(getWorkspaceStorageKey(baseKey, workspaceId), JSON.stringify(value));
  } catch {
    // Ignore storage quota or restricted browser errors
  }
}
