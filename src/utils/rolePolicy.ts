import { ROLE_DEFINITIONS, ROLE_ORDER } from '../config/roles.ts';
import type { UserRole } from '../types/auth.ts';

export const ALL_WORKSPACE_ROLES: readonly UserRole[] = ROLE_ORDER;

export const PUBLIC_ACCOUNT_TYPES = ['team_member', 'student_viewer'] as const;
export type PublicAccountType = (typeof PUBLIC_ACCOUNT_TYPES)[number];

export const PRIVILEGED_ROLES: readonly UserRole[] = [
  'super_admin',
  'admin_trainer',
] as const;

export type RoleSource = 'database' | 'default_unassigned' | 'lookup_error' | 'preview';

export interface WorkspaceMembershipRecord {
  workspaceId: string;
  role: UserRole;
}

export interface AuthoritativeRoleResolution {
  role: UserRole;
  roleSource: Exclude<RoleSource, 'preview'>;
  hasMembership: boolean;
  workspaceId: string | null;
  memberships: WorkspaceMembershipRecord[];
}

export function isValidWorkspaceRole(value: unknown): value is UserRole {
  return (
    value === 'super_admin' ||
    value === 'admin_trainer' ||
    value === 'team_member' ||
    value === 'student_viewer'
  );
}

export function isPrivilegedWorkspaceRole(value: unknown): boolean {
  return isValidWorkspaceRole(value) && PRIVILEGED_ROLES.includes(value);
}

/**
 * Strictly parses a user-selected public registration account type.
 * Privileged roles ('super_admin', 'admin_trainer') and unknown strings are always rejected.
 */
export function parsePublicAccountType(value: unknown): PublicAccountType | null {
  if (value === 'team_member' || value === 'student_viewer') {
    return value;
  }
  return null;
}

/**
 * Reads an informational requested account type stored in user metadata.
 * This value is NEVER used to grant permissions or override database membership.
 */
export function readRequestedAccountType(
  userMetadata?: Record<string, unknown> | null
): PublicAccountType | null {
  if (!userMetadata || typeof userMetadata !== 'object') return null;
  return parsePublicAccountType(userMetadata.requested_account_type);
}

export function resolveHighestWorkspaceRole(roles: readonly UserRole[]): UserRole {
  let highest: UserRole = 'student_viewer';
  for (const r of roles) {
    if (ROLE_DEFINITIONS[r] && ROLE_DEFINITIONS[r].level > ROLE_DEFINITIONS[highest].level) {
      highest = r;
    }
  }
  return highest;
}

/**
 * Resolves the user's authoritative role strictly from database membership rows.
 * - Never trusts client-supplied roles, metadata, or hardcoded email comparisons.
 * - Fails closed to least privilege ('student_viewer') when unassigned or on lookup error,
 *   while returning an explicit roleSource so the UI never disguises missing/errored state.
 */
export function resolveAuthoritativeRole(
  rows: ReadonlyArray<{ workspace_id?: unknown; role?: unknown }> | null | undefined,
  hadLookupError: boolean
): AuthoritativeRoleResolution {
  if (hadLookupError) {
    return {
      role: 'student_viewer',
      roleSource: 'lookup_error',
      hasMembership: false,
      workspaceId: null,
      memberships: [],
    };
  }

  const memberships: WorkspaceMembershipRecord[] = (rows ?? [])
    .filter(
      (row): row is { workspace_id: string; role: UserRole } =>
        typeof row?.workspace_id === 'string' &&
        row.workspace_id.length > 0 &&
        isValidWorkspaceRole(row?.role)
    )
    .map((row) => ({
      workspaceId: row.workspace_id,
      role: row.role,
    }))
    .sort((a, b) => ROLE_DEFINITIONS[b.role].level - ROLE_DEFINITIONS[a.role].level);

  if (memberships.length === 0) {
    return {
      role: 'student_viewer',
      roleSource: 'default_unassigned',
      hasMembership: false,
      workspaceId: null,
      memberships: [],
    };
  }

  const primary = memberships[0]!;
  return {
    role: primary.role,
    roleSource: 'database',
    hasMembership: true,
    workspaceId: primary.workspaceId,
    memberships,
  };
}

export function canChangeMemberRole(input: {
  actorRole: UserRole;
  actorUserId: string;
  targetUserId: string;
  currentTargetRole: UserRole;
  nextRole: UserRole;
  superAdminCount: number;
}): { allowed: boolean; code?: string; reason?: string } {
  if (input.actorRole !== 'super_admin') {
    return {
      allowed: false,
      code: 'ROLE_FORBIDDEN',
      reason: 'Only a verified super_admin can change workspace member roles.',
    };
  }

  if (!isValidWorkspaceRole(input.nextRole)) {
    return {
      allowed: false,
      code: 'INVALID_ROLE',
      reason: 'Requested role is not a valid workspace role.',
    };
  }

  if (
    input.currentTargetRole === 'super_admin' &&
    input.nextRole !== 'super_admin' &&
    input.superAdminCount <= 1
  ) {
    return {
      allowed: false,
      code: 'LAST_SUPER_ADMIN',
      reason: 'Cannot demote the last remaining super_admin in the workspace.',
    };
  }

  if (
    input.actorUserId === input.targetUserId &&
    input.currentTargetRole === 'super_admin' &&
    input.nextRole !== 'super_admin'
  ) {
    return {
      allowed: false,
      code: 'SELF_DEMOTION_BLOCKED',
      reason: 'For owner safety, assign another super_admin before stepping down.',
    };
  }

  return { allowed: true };
}
