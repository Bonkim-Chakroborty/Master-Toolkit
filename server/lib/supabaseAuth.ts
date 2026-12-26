import type { Request, Response, NextFunction } from 'express';
import { createClient } from '@supabase/supabase-js';
import { inspectSupabaseUrl } from '../../src/lib/supabase/url.ts';
import type { UserRole } from '../../src/types/auth.ts';

export const ALLOWED_AI_ROLES: readonly UserRole[] = [
  'super_admin',
  'admin_trainer',
  'team_member',
];

export interface VerifiedWorkspaceUser {
  userId: string;
  email: string | null;
  workspaceId: string;
  role: UserRole;
  memberships: Array<{ workspaceId: string; role: UserRole }>;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      workspaceUser?: VerifiedWorkspaceUser;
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

function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || typeof header !== 'string') return null;
  const match = /^Bearer\s+(.+)$/i.exec(header.trim());
  if (!match) return null;
  const token = match[1]?.trim() ?? '';
  return token.length > 20 ? token : null;
}

const ROLE_PRIORITY: Record<UserRole, number> = {
  super_admin: 4,
  admin_trainer: 3,
  team_member: 2,
  student_viewer: 1,
};

function isValidUserRole(value: unknown): value is UserRole {
  return (
    value === 'super_admin' ||
    value === 'admin_trainer' ||
    value === 'team_member' ||
    value === 'student_viewer'
  );
}

/**
 * Verifies a Supabase Auth access token and enforces workspace membership + allowed roles
 * strictly using the anon key and the caller's Bearer JWT (never the service-role key).
 */
export function requireWorkspaceRole(allowedRoles: readonly UserRole[]) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const { url, isValidUrl, anonKey } = getSupabasePublicEnv();
    if (!isValidUrl || !url || anonKey.length <= 10) {
      res.status(503).json({
        error: 'Supabase authentication is not configured on the server.',
        code: 'AUTH_UNCONFIGURED',
      });
      return;
    }

    const token = extractBearerToken(req);
    if (!token) {
      res.status(401).json({
        error: 'Authentication required. Please sign in with your Supabase account.',
        code: 'AUTH_REQUIRED',
      });
      return;
    }

    try {
      const userClient = createClient(url, anonKey, {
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

      const { data: userData, error: userError } = await userClient.auth.getUser(token);
      if (userError || !userData?.user) {
        res.status(401).json({
          error: 'Invalid or expired session token. Please sign in again.',
          code: 'INVALID_SESSION',
        });
        return;
      }

      const { data: membershipRows, error: membershipError } = await userClient
        .from('workspace_members')
        .select('workspace_id, role')
        .eq('user_id', userData.user.id)
        .limit(20);

      if (membershipError) {
        res.status(502).json({
          error: 'Unable to verify workspace membership.',
          code: 'MEMBERSHIP_LOOKUP_FAILED',
        });
        return;
      }

      const memberships = (membershipRows ?? [])
        .filter(
          (row): row is { workspace_id: string; role: string } =>
            typeof row?.workspace_id === 'string' && isValidUserRole(row?.role)
        )
        .map((row) => ({
          workspaceId: row.workspace_id,
          role: row.role as UserRole,
        }))
        .sort((a, b) => ROLE_PRIORITY[b.role] - ROLE_PRIORITY[a.role]);

      if (memberships.length === 0) {
        res.status(403).json({
          error:
            'No workspace membership found for this account. Assign a workspace role in Supabase to use AI generation.',
          code: 'NO_WORKSPACE_MEMBERSHIP',
        });
        return;
      }

      const permittedMembership = memberships.find((m) => allowedRoles.includes(m.role));
      if (!permittedMembership) {
        res.status(403).json({
          error:
            'Your workspace role does not allow AI generation. Required: team_member, admin_trainer, or super_admin.',
          code: 'ROLE_FORBIDDEN',
        });
        return;
      }

      req.workspaceUser = {
        userId: userData.user.id,
        email: userData.user.email ?? null,
        workspaceId: permittedMembership.workspaceId,
        role: permittedMembership.role,
        memberships,
      };
      next();
    } catch {
      res.status(502).json({
        error: 'Unable to reach Supabase authentication service.',
        code: 'AUTH_SERVICE_ERROR',
      });
    }
  };
}
