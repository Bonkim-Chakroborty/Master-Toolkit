import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { inspectSupabaseUrl, normalizeSupabaseUrl } from '../lib/supabase/url.ts';

const migrationPath = path.resolve(process.cwd(), 'supabase', 'migrations', '001_phase1_foundation.sql');
const sql = fs.readFileSync(migrationPath, 'utf8');

const REQUIRED_TABLES = [
  'profiles',
  'workspaces',
  'workspace_members',
  'tools',
  'user_tool_favorites',
  'audit_events',
] as const;

test('SQL migration enables RLS on every Phase 1 table', () => {
  for (const table of REQUIRED_TABLES) {
    assert.match(
      sql,
      new RegExp(`alter\\s+table\\s+public\\.${table}\\s+enable\\s+row\\s+level\\s+security;`, 'i'),
      `Missing RLS enablement for public.${table}`
    );
  }
});

test('SQL migration uses non-recursive SECURITY DEFINER helpers for workspace_members RLS', () => {
  assert.match(sql, /function\s+public\.is_workspace_member\s*\(/i);
  assert.match(sql, /function\s+public\.has_workspace_role\s*\(/i);
  assert.match(sql, /function\s+public\.has_any_workspace_role\s*\(/i);

  const memberSelectBlock = sql.match(
    /create policy "members_select_same_workspace"[\s\S]*?;/i
  );
  assert.ok(memberSelectBlock, 'Missing members_select_same_workspace policy');
  assert.doesNotMatch(
    memberSelectBlock[0],
    /from\s+public\.workspace_members/i,
    'members_select_same_workspace must not query workspace_members directly (42P17 recursion)'
  );
  assert.match(memberSelectBlock[0], /public\.is_workspace_member/i);
});

test('SQL migration is idempotent (drops triggers and policies before creating)', () => {
  const createdPolicies = [...sql.matchAll(/create policy "([^"]+)" on (public\.\w+)/gi)];
  assert.ok(createdPolicies.length >= 9);
  for (const match of createdPolicies) {
    const policyName = match[1];
    const tableName = match[2];
    assert.match(
      sql,
      new RegExp(`drop policy if exists "${policyName}" on ${tableName};`, 'i'),
      `Missing DROP POLICY IF EXISTS for ${policyName}`
    );
  }

  const createdTriggers = [...sql.matchAll(/create trigger (\w+)/gi)];
  for (const match of createdTriggers) {
    const triggerName = match[1];
    assert.match(
      sql,
      new RegExp(`drop trigger if exists ${triggerName}`, 'i'),
      `Missing DROP TRIGGER IF EXISTS for ${triggerName}`
    );
  }
});

test('SQL migration includes WITH CHECK clauses and protects profile columns', () => {
  assert.match(sql, /revoke update on public\.profiles from authenticated;/i);
  assert.match(
    sql,
    /grant update \(full_name, preferred_locale, avatar_url\) on public\.profiles to authenticated;/i
  );
  assert.match(sql, /create policy "workspaces_insert_authenticated"/i);
  assert.match(sql, /create policy "audit_insert_member"/i);
  assert.match(sql, /for all[\s\S]*?with check/i);
});

test('SQL migration does not contain hardcoded secrets or keys', () => {
  assert.doesNotMatch(sql, /eyJ[A-Za-z0-9_-]{20,}/);
  assert.doesNotMatch(sql, /sb_secret_|sbp_|sk-[A-Za-z0-9]{10,}/);
});

test('normalizeSupabaseUrl strips trailing /rest/v1 and trailing slashes safely', () => {
  const expected = 'https://fgsbhelrddaabhzfljry.supabase.co';
  assert.equal(normalizeSupabaseUrl(expected), expected);
  assert.equal(normalizeSupabaseUrl(`${expected}/`), expected);
  assert.equal(normalizeSupabaseUrl(`${expected}///`), expected);
  assert.equal(normalizeSupabaseUrl(`${expected}/rest/v1`), expected);
  assert.equal(normalizeSupabaseUrl(`${expected}/rest/v1/`), expected);
  assert.equal(normalizeSupabaseUrl(`  ${expected}/REST/V1///  `), expected);
  assert.equal(
    normalizeSupabaseUrl('https://abcdefghijkl.supabase.in/rest/v1/'),
    'https://abcdefghijkl.supabase.in'
  );

  const inspected = inspectSupabaseUrl(`${expected}/rest/v1/`);
  assert.equal(inspected.isValid, true);
  assert.equal(inspected.urlShape, 'supabase_cloud');
  assert.equal(inspected.strippedRestSuffix, true);
  assert.equal(inspected.normalizedUrl, expected);
});

test('inspectSupabaseUrl rejects non-HTTPS, invalid hostnames, dashboard URLs, and extra paths', () => {
  const invalidUrls = [
    '',
    '   ',
    'http://fgsbhelrddaabhzfljry.supabase.co',
    'https://supabase.co',
    'https://fgsbhelrddaabhzfljry.supabase.co.evil.com',
    'https://evil.com/rest/v1/',
    'https://fgsbhelrddaabhzfljry.supabase.co/auth/v1',
    'https://fgsbhelrddaabhzfljry.supabase.co/rest/v1/rest/v1/',
    'https://fgsbhelrddaabhzfljry.supabase.co/rest/v1/?apikey=secret',
    'https://fgsbhelrddaabhzfljry.supabase.co/#frag',
    'https://user:pass@fgsbhelrddaabhzfljry.supabase.co',
    'https://fgsbhelrddaabhzfljry.supabase.co:8443',
  ];

  for (const url of invalidUrls) {
    assert.equal(normalizeSupabaseUrl(url), null, `Expected rejection for: ${url}`);
    assert.equal(inspectSupabaseUrl(url).urlShape, 'invalid', `Expected invalid shape for: ${url}`);
  }

  const dashboard = inspectSupabaseUrl('https://supabase.com/dashboard/project/fgsbhelrddaabhzfljry');
  assert.equal(dashboard.isValid, false);
  assert.equal(dashboard.normalizedUrl, null);
  assert.equal(dashboard.urlShape, 'dashboard_url_mistake');
});

