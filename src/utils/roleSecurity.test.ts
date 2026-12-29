import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { TOOL_REGISTRY } from '../config/toolRegistry.ts';
import { hasPermission, PERMISSION_CATALOG, ROLE_DEFINITIONS } from '../config/roles.ts';
import { canRoleAccessTool, summarizeToolRegistry } from './toolFilters.ts';
import {
  ALL_WORKSPACE_ROLES,
  canChangeMemberRole,
  isPrivilegedWorkspaceRole,
  isValidWorkspaceRole,
  parsePublicAccountType,
  PRIVILEGED_ROLES,
  readRequestedAccountType,
  resolveAuthoritativeRole,
} from './rolePolicy.ts';
import { ALLOWED_AI_ROLES, selectAuthorizedMembership } from '../../server/lib/supabaseAuth.ts';
import {
  buildWorkspaceHeaders,
  isWorkspaceForbiddenResponse,
  resolveSelectedWorkspace,
} from '../lib/workspace/activeWorkspace.ts';
import { createApp } from '../../server/app.ts';

async function withTestServer(
  run: (baseUrl: string) => Promise<void>
): Promise<void> {
  const app = createApp();
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  if (!address || typeof address === 'string') {
    server.close();
    throw new Error('Failed to bind ephemeral test port');
  }
  const baseUrl = `http://127.0.0.1:${address.port}`;
  try {
    await run(baseUrl);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

test('all 4 roles enforce exact tool access across all 33 tools and 10 permissions', () => {
  assert.equal(TOOL_REGISTRY.length, 33);
  assert.equal(PERMISSION_CATALOG.length, 10);
  assert.equal(ALL_WORKSPACE_ROLES.length, 4);
  assert.deepEqual([...ALL_WORKSPACE_ROLES], [
    'super_admin',
    'admin_trainer',
    'team_member',
    'student_viewer',
  ]);
  assert.deepEqual([...PRIVILEGED_ROLES], ['super_admin', 'admin_trainer']);
  assert.deepEqual([...ALLOWED_AI_ROLES], ['super_admin', 'admin_trainer', 'team_member']);

  // super_admin: all 10 permissions and all 33 tools
  for (const perm of PERMISSION_CATALOG) {
    assert.equal(hasPermission('super_admin', perm.id), true);
  }
  const superSummary = summarizeToolRegistry(TOOL_REGISTRY, 'super_admin');
  assert.equal(superSummary.accessibleCount, 33);
  assert.equal(superSummary.restrictedCount, 0);

  // admin_trainer: all 33 tools, NO platform-level workspace:configure, roles:manage, or tools:manage_registry
  assert.equal(hasPermission('admin_trainer', 'workspace:configure'), false);
  assert.equal(hasPermission('admin_trainer', 'roles:manage'), false);
  assert.equal(hasPermission('admin_trainer', 'tools:manage_registry'), false);
  assert.equal(hasPermission('admin_trainer', 'courses:manage'), true);
  assert.equal(hasPermission('admin_trainer', 'audit:view'), true);
  assert.equal(summarizeToolRegistry(TOOL_REGISTRY, 'admin_trainer').accessibleCount, 33);

  // team_member: 26 tools (must be denied all 7 admin_trainer-minimum tools)
  assert.equal(hasPermission('team_member', 'roles:manage'), false);
  assert.equal(hasPermission('team_member', 'workspace:configure'), false);
  assert.equal(hasPermission('team_member', 'tools:manage_registry'), false);
  assert.equal(hasPermission('team_member', 'audit:view'), false);
  assert.equal(hasPermission('team_member', 'courses:manage'), false);
  assert.equal(hasPermission('team_member', 'members:invite'), false);
  const teamSummary = summarizeToolRegistry(TOOL_REGISTRY, 'team_member');
  assert.equal(teamSummary.accessibleCount, 26);
  assert.equal(teamSummary.restrictedCount, 7);
  for (const restrictedId of [
    'performance-checklist',
    'campaign-kpi-sheet',
    'cohort-assessment-builder',
    'certificate-generator',
    'admit-card-generator',
    'marksheet-generator',
    'batch-cohort-manager',
  ]) {
    const tool = TOOL_REGISTRY.find((t) => t.id === restrictedId);
    assert.ok(tool);
    assert.equal(
      canRoleAccessTool('team_member', tool),
      false,
      `team_member must not access ${restrictedId}`
    );
  }

  // student_viewer: 7 training tools only
  const studentSummary = summarizeToolRegistry(TOOL_REGISTRY, 'student_viewer');
  assert.equal(studentSummary.accessibleCount, 7);
  assert.equal(studentSummary.restrictedCount, 26);
  assert.equal(ROLE_DEFINITIONS.student_viewer.permissions.join(','), 'tools:training');
  assert.equal(isPrivilegedWorkspaceRole('super_admin'), true);
  assert.equal(isPrivilegedWorkspaceRole('admin_trainer'), true);
  assert.equal(isPrivilegedWorkspaceRole('team_member'), false);
  assert.equal(isPrivilegedWorkspaceRole('student_viewer'), false);
});

test('public registration and role validation reject privileged, legacy, and unknown roles', () => {
  assert.equal(parsePublicAccountType('team_member'), 'team_member');
  assert.equal(parsePublicAccountType('student_viewer'), 'student_viewer');
  for (const invalid of [
    'super_admin',
    'admin_trainer',
    'SUPER_ADMIN',
    'owner',
    'trainer',
    'client',
    'viewer',
    'admin',
    'moderator',
    'editor',
    'root',
    '',
    null,
    undefined,
    { role: 'super_admin' },
  ]) {
    assert.equal(parsePublicAccountType(invalid), null);
  }

  for (const legacyOrUnknown of ['owner', 'trainer', 'client', 'viewer', 'admin', 'root', 'SUPER_ADMIN', '', null, {}]) {
    assert.equal(isValidWorkspaceRole(legacyOrUnknown), false);
    assert.equal(isPrivilegedWorkspaceRole(legacyOrUnknown), false);
  }

  assert.equal(readRequestedAccountType({ requested_account_type: 'super_admin' }), null);
  assert.equal(readRequestedAccountType({ requested_account_type: 'admin_trainer' }), null);
  assert.equal(readRequestedAccountType({ requested_account_type: 'owner' }), null);
  assert.equal(
    readRequestedAccountType({ requested_account_type: 'team_member' }),
    'team_member'
  );
});

test('resolveAuthoritativeRole distinguishes database, unassigned, invalid rows, and lookup_error safely', () => {
  const superAdmin = resolveAuthoritativeRole(
    [
      { workspace_id: 'ws-1', role: 'team_member' },
      { workspace_id: 'ws-2', role: 'super_admin' },
    ],
    false
  );
  assert.equal(superAdmin.role, 'super_admin');
  assert.equal(superAdmin.roleSource, 'database');
  assert.equal(superAdmin.hasMembership, true);
  assert.equal(superAdmin.workspaceId, 'ws-2');

  const invalidRowsOnly = resolveAuthoritativeRole(
    [
      { workspace_id: 'ws-1', role: 'owner' },
      { workspace_id: '', role: 'super_admin' },
      { workspace_id: 'ws-2', role: 'client' },
    ],
    false
  );
  assert.equal(invalidRowsOnly.role, 'student_viewer');
  assert.equal(invalidRowsOnly.roleSource, 'default_unassigned');
  assert.equal(invalidRowsOnly.hasMembership, false);

  const unassigned = resolveAuthoritativeRole([], false);
  assert.equal(unassigned.role, 'student_viewer');
  assert.equal(unassigned.roleSource, 'default_unassigned');
  assert.equal(unassigned.hasMembership, false);
  assert.equal(unassigned.workspaceId, null);

  const lookupErr = resolveAuthoritativeRole(
    [{ workspace_id: 'ws-1', role: 'super_admin' }],
    true
  );
  assert.equal(lookupErr.role, 'student_viewer');
  assert.equal(lookupErr.roleSource, 'lookup_error');
  assert.equal(lookupErr.hasMembership, false);
});

test('selectAuthorizedMembership enforces cross-workspace isolation and least-privilege denial', () => {
  const memberships = [
    { workspaceId: 'ws-alpha', role: 'super_admin' as const },
    { workspaceId: 'ws-beta', role: 'student_viewer' as const },
  ];

  // Unassigned user denied
  const none = selectAuthorizedMembership({
    memberships: [],
    allowedRoles: ALL_WORKSPACE_ROLES,
  });
  assert.equal(none.ok, false);
  if (!none.ok) assert.equal(none.code, 'NO_WORKSPACE_MEMBERSHIP');

  // Cannot use super_admin role from ws-alpha to access ws-beta privileged action
  const crossWs = selectAuthorizedMembership({
    memberships,
    allowedRoles: PRIVILEGED_ROLES,
    requestedWorkspaceId: 'ws-beta',
  });
  assert.equal(crossWs.ok, false);
  if (!crossWs.ok) assert.equal(crossWs.code, 'WORKSPACE_FORBIDDEN');

  // Cannot access unrelated workspace ws-gamma
  const foreignWs = selectAuthorizedMembership({
    memberships,
    allowedRoles: ALL_WORKSPACE_ROLES,
    requestedWorkspaceId: 'ws-gamma',
  });
  assert.equal(foreignWs.ok, false);
  if (!foreignWs.ok) assert.equal(foreignWs.code, 'WORKSPACE_FORBIDDEN');

  // Allowed when requesting ws-alpha where user holds super_admin
  const allowedAlpha = selectAuthorizedMembership({
    memberships,
    allowedRoles: ['super_admin'],
    requestedWorkspaceId: 'ws-alpha',
  });
  assert.equal(allowedAlpha.ok, true);
  if (allowedAlpha.ok) {
    assert.equal(allowedAlpha.membership.workspaceId, 'ws-alpha');
    assert.equal(allowedAlpha.membership.role, 'super_admin');
  }

  // student_viewer denied AI endpoint roles
  const studentDeniedAi = selectAuthorizedMembership({
    memberships: [{ workspaceId: 'ws-beta', role: 'student_viewer' }],
    allowedRoles: ALLOWED_AI_ROLES,
  });
  assert.equal(studentDeniedAi.ok, false);
  if (!studentDeniedAi.ok) assert.equal(studentDeniedAi.code, 'ROLE_FORBIDDEN');
});

test('canChangeMemberRole enforces super_admin only and prevents last-owner lockout and invalid roles', () => {
  for (const nonAdmin of ['admin_trainer', 'team_member', 'student_viewer'] as const) {
    const res = canChangeMemberRole({
      actorRole: nonAdmin,
      actorUserId: 'u1',
      targetUserId: 'u2',
      currentTargetRole: 'student_viewer',
      nextRole: 'team_member',
      superAdminCount: 1,
    });
    assert.equal(res.allowed, false);
    assert.equal(res.code, 'ROLE_FORBIDDEN');
  }

  assert.equal(
    canChangeMemberRole({
      actorRole: 'super_admin',
      actorUserId: 'u1',
      targetUserId: 'u2',
      currentTargetRole: 'student_viewer',
      nextRole: 'owner' as unknown as 'team_member',
      superAdminCount: 1,
    }).code,
    'INVALID_ROLE'
  );

  assert.equal(
    canChangeMemberRole({
      actorRole: 'super_admin',
      actorUserId: 'u1',
      targetUserId: 'u1',
      currentTargetRole: 'super_admin',
      nextRole: 'team_member',
      superAdminCount: 1,
    }).code,
    'LAST_SUPER_ADMIN'
  );

  assert.equal(
    canChangeMemberRole({
      actorRole: 'super_admin',
      actorUserId: 'u1',
      targetUserId: 'u1',
      currentTargetRole: 'super_admin',
      nextRole: 'admin_trainer',
      superAdminCount: 2,
    }).code,
    'SELF_DEMOTION_BLOCKED'
  );

  assert.equal(
    canChangeMemberRole({
      actorRole: 'super_admin',
      actorUserId: 'u1',
      targetUserId: 'u2',
      currentTargetRole: 'student_viewer',
      nextRole: 'team_member',
      superAdminCount: 1,
    }).allowed,
    true
  );
});

test('server endpoints reject privileged signup types, gate protected routes, and filter tools by role', async () => {
  await withTestServer(async (baseUrl) => {
    // Public signup validation accepts only non-privileged preferences
    const okRes = await fetch(`${baseUrl}/api/auth/validate-signup-type`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ requestedAccountType: 'team_member' }),
    });
    assert.equal(okRes.status, 200);
    const okBody = (await okRes.json()) as {
      allowed: boolean;
      grantsRoleImmediately: boolean;
    };
    assert.equal(okBody.allowed, true);
    assert.equal(okBody.grantsRoleImmediately, false);

    for (const forbiddenType of ['super_admin', 'admin_trainer', 'owner', 'trainer', 'client', 'root']) {
      const badRes = await fetch(`${baseUrl}/api/auth/validate-signup-type`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ requestedAccountType: forbiddenType }),
      });
      assert.equal(badRes.status, 400, `Expected 400 for ${forbiddenType}`);
    }

    // Protected endpoints fail closed without a valid Supabase JWT (401 or 503 when unconfigured)
    for (const [method, endpoint] of [
      ['GET', '/api/auth/session-role'],
      ['GET', '/api/workspace/members'],
      ['PATCH', '/api/workspace/members/00000000-0000-0000-0000-000000000001/role'],
      ['GET', '/api/workspace/audit-events'],
      ['GET', '/api/workspace/invitations'],
      ['POST', '/api/workspace/invitations'],
      ['POST', '/api/workspace/signoffs'],
      ['POST', '/api/ai/generate'],
      ['GET', '/api/assessments/quizzes'],
      ['POST', '/api/assessments/quizzes'],
      ['GET', '/api/training/batches'],
      ['POST', '/api/training/batches'],
      ['GET', '/api/training/certificates'],
      ['POST', '/api/training/marks/bulk'],
      ['POST', '/api/validators/fetch-url'],
    ] as const) {
      const res = await fetch(`${baseUrl}${endpoint}`, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: method === 'GET' ? undefined : JSON.stringify({ role: 'super_admin' }),
      });
      assert.ok(
        res.status === 401 || res.status === 503,
        `Expected 401/503 for ${method} ${endpoint}, got ${res.status}`
      );
    }

    // /api/tools summary respects minimumRole + requiredPermission
    const teamToolsRes = await fetch(`${baseUrl}/api/tools?role=team_member`);
    assert.equal(teamToolsRes.status, 200);
    const teamTools = (await teamToolsRes.json()) as {
      summary: { accessibleCount: number; restrictedCount: number };
    };
    assert.equal(teamTools.summary.accessibleCount, 26);
    assert.equal(teamTools.summary.restrictedCount, 7);

    const ownerToolsRes = await fetch(`${baseUrl}/api/tools?role=super_admin`);
    assert.equal(ownerToolsRes.status, 200);
    const ownerTools = (await ownerToolsRes.json()) as {
      summary: { accessibleCount: number; restrictedCount: number };
    };
    assert.equal(ownerTools.summary.accessibleCount, 33);
    assert.equal(ownerTools.summary.restrictedCount, 0);

    // All /api/migrations/* preview endpoints require super_admin authentication
    for (const migPath of [
      '/api/migrations/phase1',
      '/api/migrations/phase2',
      '/api/migrations/phase3',
      '/api/migrations/owner-proposal',
      '/api/migrations/trainer-directory-proposal',
      '/api/migrations/assessments-proposal',
      '/api/migrations/training-proposal',
    ] as const) {
      const migRes = await fetch(`${baseUrl}${migPath}`);
      assert.ok(
        migRes.status === 401 || migRes.status === 503,
        `Expected 401/503 for GET ${migPath}, got ${migRes.status}`
      );
    }
  });
});

test('workspace switcher selects only authorized memberships, builds x-workspace-id headers, and flags WORKSPACE_FORBIDDEN', () => {
  const memberships = [
    { workspaceId: 'ws-1', role: 'student_viewer' as const },
    { workspaceId: 'ws-2', role: 'super_admin' as const },
  ];

  // Honors valid preferred workspace even if lower role
  const picked = resolveSelectedWorkspace(memberships, 'ws-1');
  assert.equal(picked.selected?.workspaceId, 'ws-1');
  assert.equal(picked.selected?.role, 'student_viewer');
  assert.equal(picked.fellBack, false);

  // Rejects unauthorized or stale preferred workspace and falls back safely
  const stale = resolveSelectedWorkspace(memberships, 'ws-unauthorized');
  assert.equal(stale.selected?.workspaceId, 'ws-2');
  assert.equal(stale.selected?.role, 'super_admin');
  assert.equal(stale.fellBack, true);

  // Empty memberships return null safely
  const empty = resolveSelectedWorkspace([], 'ws-1');
  assert.equal(empty.selected, null);
  assert.equal(empty.fellBack, true);

  // Headers include Authorization and x-workspace-id when provided
  const headers = buildWorkspaceHeaders('jwt-token', 'ws-1', { 'X-Custom': 'yes' });
  assert.equal(headers.Authorization, 'Bearer jwt-token');
  assert.equal(headers['x-workspace-id'], 'ws-1');
  assert.equal(headers['X-Custom'], 'yes');

  // Non-super_admin roles are denied super_admin-only routes (e.g., /api/migrations/*)
  for (const role of ['admin_trainer', 'team_member', 'student_viewer'] as const) {
    const decision = selectAuthorizedMembership({
      memberships: [{ workspaceId: 'ws-1', role }],
      allowedRoles: ['super_admin'],
      requestedWorkspaceId: 'ws-1',
    });
    assert.equal(decision.ok, false);
    if (!decision.ok) assert.equal(decision.code, 'WORKSPACE_FORBIDDEN');
  }

  assert.equal(isWorkspaceForbiddenResponse(403, 'WORKSPACE_FORBIDDEN'), true);
  assert.equal(isWorkspaceForbiddenResponse(403, 'ROLE_FORBIDDEN'), false);
  assert.equal(isWorkspaceForbiddenResponse(401, 'WORKSPACE_FORBIDDEN'), false);
});

test('SQL Proposals 008 (last super_admin) and 009 (global tools catalog) are transaction-safe, non-destructive, and reversible', () => {
  const prop008Path = path.resolve(
    process.cwd(),
    'supabase',
    'proposals',
    '008_protect_last_super_admin_proposal.sql'
  );
  assert.ok(fs.existsSync(prop008Path));
  const sql008 = fs.readFileSync(prop008Path, 'utf8');
  const code008 = sql008.replace(/--.*$/gm, '');
  assert.match(code008, /\bbegin;/i);
  assert.match(code008, /\bcommit;/i);
  assert.match(code008, /before\s+update\s+or\s+delete\s+on\s+public\.workspace_members/i);
  assert.match(code008, /pg_advisory_xact_lock/i);
  assert.match(code008, /Cannot remove or demote the last remaining super_admin/i);
  assert.match(code008, /Cannot reassign workspace_id/i);
  assert.match(sql008, /ROLLBACK INSTRUCTIONS/i);
  assert.doesNotMatch(code008, /drop\s+table|truncate|delete\s+from|disable\s+row\s+level\s+security/i);

  const prop009Path = path.resolve(
    process.cwd(),
    'supabase',
    'proposals',
    '009_restrict_global_tools_catalog_proposal.sql'
  );
  assert.ok(fs.existsSync(prop009Path));
  const sql009 = fs.readFileSync(prop009Path, 'utf8');
  const code009 = sql009.replace(/--.*$/gm, '');
  assert.match(code009, /\bbegin;/i);
  assert.match(code009, /\bcommit;/i);
  assert.match(code009, /drop\s+policy\s+if\s+exists\s+"tools_manage_admins"\s+on\s+public\.tools/i);
  assert.match(code009, /tools_insert_super_admin/i);
  assert.match(code009, /tools_update_super_admin/i);
  assert.match(code009, /tools_delete_super_admin/i);
  assert.doesNotMatch(code009, /admin_trainer/i);
  assert.match(sql009, /ROLLBACK INSTRUCTIONS/i);
  assert.doesNotMatch(code009, /drop\s+table|truncate|delete\s+from|disable\s+row\s+level\s+security/i);
});

test('owner proposal SQL is non-destructive, preserves RLS, and contains no hardcoded secrets or owner emails', () => {
  const proposalPath = path.resolve(
    process.cwd(),
    'supabase',
    'proposals',
    '004_owner_provisioning_and_onboarding.sql'
  );
  assert.ok(fs.existsSync(proposalPath));
  const proposalSql = fs.readFileSync(proposalPath, 'utf8');
  const withoutComments = proposalSql.replace(/--.*$/gm, '');

  assert.doesNotMatch(withoutComments, /drop\s+table|truncate|delete\s+from|disable\s+row\s+level\s+security/i);
  assert.doesNotMatch(proposalSql, /eyJ[A-Za-z0-9_-]{20,}|sb_secret_|sbp_|sk-[A-Za-z0-9]{10,}/);
  assert.match(proposalSql, /<OWNER_EMAIL>/);
  assert.match(proposalSql, /DO NOT EXECUTE AUTOMATICALLY/i);
});
