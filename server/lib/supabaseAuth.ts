import type { Request, Response, NextFunction } from 'express';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { inspectSupabaseUrl } from '../../src/lib/supabase/url.ts';
import { ROLE_DEFINITIONS } from '../../src/config/roles.ts';
import {
  PRIVILEGED_ROLES,
  readRequestedAccountType,
  resolveAuthoritativeRole,
  type AuthoritativeRoleResolution,
  type PublicAccountType,
  type WorkspaceMembershipRecord,
} from '../../src/utils/rolePolicy.ts';
import type { UserRole } from '../../src/types/auth.ts';

export const ALLOWED_AI_ROLES: readonly UserRole[] = [
  ...PRIVILEGED_ROLES,
  'team_member',
];

export interface VerifiedWorkspaceUser {
  userId: string;
  email: string | null;
  workspaceId: string;
  role: UserRole;
  memberships: WorkspaceMembershipRecord[];
}

export interface VerifiedAuthenticatedSession extends AuthoritativeRoleResolution {
  userId: string;
  email: string | null;
  fullName: string | null;
  requestedAccountType: PublicAccountType | null;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      workspaceUser?: VerifiedWorkspaceUser;
      supabaseUserClient?: SupabaseClient;
    }
  }
}

function getSupabasePublicEnv() {
  const rawUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || '';
  const urlInfo = inspectSupabaseUrl(rawUrl);
  const anonKey = (
    process.env.VITE_SUPABASE_ANON_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    ''
  ).trim();
  return { url: urlInfo.normalizedUrl ?? '', isValidUrl: urlInfo.isValid, anonKey };
}

export function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || typeof header !== 'string') return null;
  const match = /^Bearer\s+(.+)$/i.exec(header.trim());
  if (!match) return null;
  const token = match[1]?.trim() ?? '';
  return token.length > 20 ? token : null;
}

function createUserScopedClient(url: string, anonKey: string, token: string): SupabaseClient {
  return createClient(url, anonKey, {
    global: {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    },
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

/**
 * Verifies the caller's Supabase Auth JWT and resolves authoritative workspace role
 * strictly from public.workspace_members using the caller's own RLS-scoped token.
 * Never trusts client-supplied roles, email comparisons, or user_metadata for privileges.
 */
export async function verifyAuthenticatedWorkspaceSession(req: Request): Promise<
  | { ok: true; session: VerifiedAuthenticatedSession; userClient: SupabaseClient }
  | { ok: false; status: number; code: string; error: string }
> {
  const { url, isValidUrl, anonKey } = getSupabasePublicEnv();
  if (!isValidUrl || !url || anonKey.length <= 10) {
    return {
      ok: false,
      status: 503,
      code: 'AUTH_UNCONFIGURED',
      error: 'Supabase authentication is not configured on the server.',
    };
  }

  const token = extractBearerToken(req);
  if (!token) {
    return {
      ok: false,
      status: 401,
      code: 'AUTH_REQUIRED',
      error: 'Authentication required. Please sign in with your Supabase account.',
    };
  }

  try {
    const userClient = createUserScopedClient(url, anonKey, token);
    const { data: userData, error: userError } = await userClient.auth.getUser(token);
    if (userError || !userData?.user) {
      return {
        ok: false,
        status: 401,
        code: 'INVALID_SESSION',
        error: 'Invalid or expired session token. Please sign in again.',
      };
    }

    const { data: membershipRows, error: membershipError } = await userClient
      .from('workspace_members')
      .select('workspace_id, role')
      .eq('user_id', userData.user.id)
      .limit(20);

    const resolved = resolveAuthoritativeRole(membershipRows, Boolean(membershipError));
    const metadata =
      userData.user.user_metadata && typeof userData.user.user_metadata === 'object'
        ? (userData.user.user_metadata as Record<string, unknown>)
        : null;

    return {
      ok: true,
      userClient,
      session: {
        userId: userData.user.id,
        email: userData.user.email ?? null,
        fullName:
          typeof metadata?.full_name === 'string' && metadata.full_name.trim().length > 0
            ? metadata.full_name.trim()
            : null,
        requestedAccountType: readRequestedAccountType(metadata),
        ...resolved,
      },
    };
  } catch {
    return {
      ok: false,
      status: 502,
      code: 'AUTH_SERVICE_ERROR',
      error: 'Unable to reach Supabase authentication service.',
    };
  }
}

export function selectAuthorizedMembership(input: {
  memberships: readonly WorkspaceMembershipRecord[];
  allowedRoles: readonly UserRole[];
  requestedWorkspaceId?: string;
}):
  | { ok: true; membership: WorkspaceMembershipRecord }
  | { ok: false; code: 'NO_WORKSPACE_MEMBERSHIP' | 'WORKSPACE_FORBIDDEN' | 'ROLE_FORBIDDEN'; error: string } {
  if (input.memberships.length === 0) {
    return {
      ok: false,
      code: 'NO_WORKSPACE_MEMBERSHIP',
      error:
        'No workspace membership found for this account. Assign a workspace role in Supabase before accessing protected endpoints.',
    };
  }

  const requestedWorkspaceId = (input.requestedWorkspaceId ?? '').trim();
  const eligible = input.memberships.filter((m) => input.allowedRoles.includes(m.role));

  if (requestedWorkspaceId) {
    const match = eligible.find((m) => m.workspaceId === requestedWorkspaceId);
    if (!match) {
      return {
        ok: false,
        code: 'WORKSPACE_FORBIDDEN',
        error: 'You do not have permission for the requested workspace.',
      };
    }
    return { ok: true, membership: match };
  }

  if (eligible.length === 0) {
    const highestRole = [...input.memberships].sort(
      (a, b) => (ROLE_DEFINITIONS[b.role]?.level ?? 0) - (ROLE_DEFINITIONS[a.role]?.level ?? 0)
    )[0]?.role;
    return {
      ok: false,
      code: 'ROLE_FORBIDDEN',
      error: `Your workspace role (${highestRole ?? 'student_viewer'}) is not permitted for this action.`,
    };
  }

  const best = [...eligible].sort((a, b) => {
    const diff = (ROLE_DEFINITIONS[b.role]?.level ?? 0) - (ROLE_DEFINITIONS[a.role]?.level ?? 0);
    return diff !== 0 ? diff : a.workspaceId.localeCompare(b.workspaceId);
  })[0]!;
  return { ok: true, membership: best };
}

/**
 * Verifies a Supabase Auth access token and enforces workspace membership + allowed roles
 * strictly using the anon key and the caller's Bearer JWT (never the service-role key).
 */
export function requireWorkspaceRole(allowedRoles: readonly UserRole[]) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const verified = await verifyAuthenticatedWorkspaceSession(req);
    if (!verified.ok) {
      res.status(verified.status).json({
        error: verified.error,
        code: verified.code,
      });
      return;
    }

    const { session, userClient } = verified;
    if (session.roleSource === 'lookup_error') {
      res.status(502).json({
        error: 'Unable to verify workspace membership.',
        code: 'MEMBERSHIP_LOOKUP_FAILED',
      });
      return;
    }

    const requestedWorkspaceRaw = req.headers['x-workspace-id'];
    const requestedWorkspaceId =
      typeof requestedWorkspaceRaw === 'string' ? requestedWorkspaceRaw.trim() : '';

    const decision = selectAuthorizedMembership({
      memberships: session.hasMembership ? session.memberships : [],
      allowedRoles,
      requestedWorkspaceId,
    });

    if (!decision.ok) {
      res.status(403).json({
        error: decision.error,
        code: decision.code,
      });
      return;
    }

    req.workspaceUser = {
      userId: session.userId,
      email: session.email,
      workspaceId: decision.membership.workspaceId,
      role: decision.membership.role,
      memberships: session.memberships,
    };
    req.supabaseUserClient = userClient;
    next();
  };
}
