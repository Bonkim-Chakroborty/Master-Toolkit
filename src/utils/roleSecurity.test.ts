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
  parsePublicAccountType,
  readRequestedAccountType,
  resolveAuthoritativeRole,
} from './rolePolicy.ts';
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

  // super_admin: all 10 permissions and all 33 tools
  for (const perm of PERMISSION_CATALOG) {
    assert.equal(hasPermission('super_admin', perm.id), true);
  }
  const superSummary = summarizeToolRegistry(TOOL_REGISTRY, 'super_admin');
  assert.equal(superSummary.accessibleCount, 33);
  assert.equal(superSummary.restrictedCount, 0);

  // admin_trainer: all 33 tools, NO workspace:configure or roles:manage
  assert.equal(hasPermission('admin_trainer', 'workspace:configure'), false);
  assert.equal(hasPermission('admin_trainer', 'roles:manage'), false);
  assert.equal(hasPermission('admin_trainer', 'courses:manage'), true);
  assert.equal(hasPermission('admin_trainer', 'audit:view'), true);
  assert.equal(summarizeToolRegistry(TOOL_REGISTRY, 'admin_trainer').accessibleCount, 33);

  // team_member: 26 tools (must be denied admin_trainer-minimum tools)
  assert.equal(hasPermission('team_member', 'roles:manage'), false);
  assert.equal(hasPermission('team_member', 'workspace:configure'), false);
  assert.equal(hasPermission('team_member', 'audit:view'), false);
  assert.equal(hasPermission('team_member', 'courses:manage'), false);
  const teamSummary = summarizeToolRegistry(TOOL_REGISTRY, 'team_member');
  assert.equal(teamSummary.accessibleCount, 26);
  assert.equal(teamSummary.restrictedCount, 7);
  for (const restrictedId of [
    'performance-checklist',
    'campaign-kpi-sheet',
    'cohort-assessment-builder',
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
});

test('public registration rejects privileged roles and tampered metadata never grants privileges', () => {
  assert.equal(parsePublicAccountType('team_member'), 'team_member');
  assert.equal(parsePublicAccountType('student_viewer'), 'student_viewer');
  assert.equal(parsePublicAccountType('super_admin'), null);
  assert.equal(parsePublicAccountType('admin_trainer'), null);
  assert.equal(parsePublicAccountType('SUPER_ADMIN'), null);
  assert.equal(parsePublicAccountType('owner'), null);
  assert.equal(parsePublicAccountType(''), null);
  assert.equal(parsePublicAccountType(null), null);
  assert.equal(parsePublicAccountType({ role: 'super_admin' }), null);

  assert.equal(readRequestedAccountType({ requested_account_type: 'super_admin' }), null);
  assert.equal(readRequestedAccountType({ requested_account_type: 'admin_trainer' }), null);
  assert.equal(
    readRequestedAccountType({ requested_account_type: 'team_member' }),
    'team_member'
  );
});

test('resolveAuthoritativeRole distinguishes database, unassigned, and lookup_error safely', () => {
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

test('canChangeMemberRole enforces super_admin only and prevents last-owner lockout', () => {
  assert.equal(
    canChangeMemberRole({
      actorRole: 'admin_trainer',
      actorUserId: 'u1',
      targetUserId: 'u2',
      currentTargetRole: 'student_viewer',
      nextRole: 'team_member',
      superAdminCount: 1,
    }).allowed,
    false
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

    for (const forbiddenType of ['super_admin', 'admin_trainer', 'root']) {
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
      ['POST', '/api/ai/generate'],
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

    // Owner SQL proposal endpoint returns 004 proposal safely (read-only)
    const propRes = await fetch(`${baseUrl}/api/migrations/owner-proposal`);
    assert.equal(propRes.status, 200);
    const propBody = (await propRes.json()) as { filename: string; sql: string };
    assert.equal(propBody.filename, '004_owner_provisioning_and_onboarding.sql');
    assert.match(propBody.sql, /super_admin/);
  });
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
