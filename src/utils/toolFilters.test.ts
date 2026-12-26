import test from 'node:test';
import assert from 'node:assert/strict';
import { TOOL_REGISTRY } from '../config/toolRegistry';
import { hasPermission, meetsMinimumRole, ROLE_ORDER } from '../config/roles';
import {
  canRoleAccessTool,
  filterTools,
  summarizeToolRegistry,
  togglePinnedToolId,
} from './toolFilters';
import type { ToolFilterCriteria } from '../types/tools';

const defaultCriteria: ToolFilterCriteria = {
  query: '',
  category: 'all',
  phase: 'all',
  accessScope: 'all',
  onlyPinned: false,
};

test('tool registry contains unique ids and slugs across all 3 tracks', () => {
  const ids = new Set(TOOL_REGISTRY.map((t) => t.id));
  const slugs = new Set(TOOL_REGISTRY.map((t) => t.slug));
  assert.equal(ids.size, TOOL_REGISTRY.length);
  assert.equal(slugs.size, TOOL_REGISTRY.length);

  const summary = summarizeToolRegistry(TOOL_REGISTRY, 'super_admin');
  assert.equal(summary.byCategory.web_dev > 0, true);
  assert.equal(summary.byCategory.marketing > 0, true);
  assert.equal(summary.byCategory.training > 0, true);
  assert.equal(summary.accessibleCount, TOOL_REGISTRY.length);
  assert.equal(summary.restrictedCount, 0);
});

test('RBAC hierarchy and permissions strictly gate restricted tools', () => {
  assert.equal(ROLE_ORDER.length, 4);
  assert.equal(hasPermission('super_admin', 'roles:manage'), true);
  assert.equal(hasPermission('admin_trainer', 'roles:manage'), false);
  assert.equal(hasPermission('admin_trainer', 'courses:manage'), true);
  assert.equal(hasPermission('team_member', 'courses:manage'), false);
  assert.equal(hasPermission('student_viewer', 'tools:web_dev'), false);
  assert.equal(hasPermission('student_viewer', 'tools:marketing'), false);
  assert.equal(hasPermission('student_viewer', 'tools:training'), true);

  assert.equal(meetsMinimumRole('super_admin', 'admin_trainer'), true);
  assert.equal(meetsMinimumRole('student_viewer', 'team_member'), false);

  const quizTool = TOOL_REGISTRY.find((t) => t.id === 'cohort-assessment-builder');
  assert.ok(quizTool);
  assert.equal(canRoleAccessTool('super_admin', quizTool), true);
  assert.equal(canRoleAccessTool('admin_trainer', quizTool), true);
  assert.equal(canRoleAccessTool('team_member', quizTool), false);
  assert.equal(canRoleAccessTool('student_viewer', quizTool), false);
});

test('filterTools filters by bilingual query, category, phase, access, and pinned state', () => {
  const seoMatches = filterTools(
    TOOL_REGISTRY,
    { ...defaultCriteria, query: 'SEO' },
    'super_admin',
    []
  );
  assert.equal(seoMatches.some((t) => t.id === 'seo-keyword-planner'), true);

  const banglaMatches = filterTools(
    TOOL_REGISTRY,
    { ...defaultCriteria, query: 'টাইপিং' },
    'student_viewer',
    []
  );
  assert.equal(banglaMatches.length, 1);
  assert.equal(banglaMatches[0]?.id, 'typing-practice-lab');

  const studentAccessible = filterTools(
    TOOL_REGISTRY,
    { ...defaultCriteria, accessScope: 'accessible' },
    'student_viewer',
    []
  );
  assert.equal(
    studentAccessible.every((t) => t.category === 'training' && t.requiredPermission === 'tools:training'),
    true
  );

  const phase1Only = filterTools(
    TOOL_REGISTRY,
    { ...defaultCriteria, phase: 1 },
    'super_admin',
    []
  );
  assert.equal(phase1Only.length, 2);

  const pinnedOnly = filterTools(
    TOOL_REGISTRY,
    { ...defaultCriteria, onlyPinned: true },
    'super_admin',
    ['json-formatter', 'utm-campaign-builder']
  );
  assert.deepEqual(
    pinnedOnly.map((t) => t.id).sort(),
    ['json-formatter', 'utm-campaign-builder']
  );
});

test('togglePinnedToolId adds and removes cleanly without mutation', () => {
  const initial = ['json-formatter'];
  const added = togglePinnedToolId(initial, 'utm-campaign-builder');
  assert.deepEqual(initial, ['json-formatter']);
  assert.deepEqual(added, ['json-formatter', 'utm-campaign-builder']);
  const removed = togglePinnedToolId(added, 'json-formatter');
  assert.deepEqual(removed, ['utm-campaign-builder']);
});
