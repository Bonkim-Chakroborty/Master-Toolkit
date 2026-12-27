import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { API_ENDPOINT_REGISTRY } from '../config/apiRegistry';
import { TOOL_REGISTRY } from '../config/toolRegistry';
import { KEYBOARD_SHORTCUTS } from '../data/shortcutsData';
import {
  SPREADSHEET_ERRORS,
  SPREADSHEET_FORMULAS,
} from '../data/toolkitReferenceData';
import { getAiStatus, SUPPORTED_AI_MODES } from '../../server/lib/aiAdapter';
import { copyTextToClipboard } from './clipboard';
import { reportToCsvString } from './exportEngine';
import {
  buildHashForView,
  isAuthRecoveryHash,
  parseViewFromHash,
  VIEW_TO_PATH,
} from './routing';
import {
  RECENT_TOOLS_MAX,
  readJsonStorage,
  readRecentTools,
  recordRecentTool,
  removeStorageKey,
  writeJsonStorage,
} from './storage';

function createMemoryStorage() {
  const store = new Map<string, string>();
  return {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, value);
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
    clear: () => {
      store.clear();
    },
    key: (index: number) => Array.from(store.keys())[index] ?? null,
    get length() {
      return store.size;
    },
  } as Storage;
}

describe('storage utilities', () => {
  it('round-trips versioned JSON envelopes and rejects mismatched versions or bad JSON', () => {
    const prevWindow = (globalThis as { window?: unknown }).window;
    const mem = createMemoryStorage();
    (globalThis as { window?: unknown }).window = { localStorage: mem };
    try {
      assert.equal(writeJsonStorage('test-key', 2, { count: 42 }), true);
      assert.deepEqual(readJsonStorage('test-key', 2, { count: 0 }), { count: 42 });
      // Version mismatch returns fallback
      assert.deepEqual(readJsonStorage('test-key', 3, { count: 0 }), { count: 0 });
      // Corrupted JSON returns fallback
      mem.setItem('test-key', '{not-valid-json');
      assert.deepEqual(readJsonStorage('test-key', 2, { count: 9 }), { count: 9 });
      assert.equal(removeStorageKey('test-key'), true);
      assert.deepEqual(readJsonStorage('test-key', 2, { count: 5 }), { count: 5 });
    } finally {
      (globalThis as { window?: unknown }).window = prevWindow;
    }
  });

  it('orders recent tools newest-first, increments count, and caps length', () => {
    const prevWindow = (globalThis as { window?: unknown }).window;
    const mem = createMemoryStorage();
    (globalThis as { window?: unknown }).window = { localStorage: mem };
    try {
      for (let i = 1; i <= RECENT_TOOLS_MAX + 3; i += 1) {
        recordRecentTool(`tool-${i}`);
      }
      const list = readRecentTools();
      assert.equal(list.length, RECENT_TOOLS_MAX);
      assert.equal(list[0].viewId, `tool-${RECENT_TOOLS_MAX + 3}`);

      recordRecentTool('tool-8');
      const updated = readRecentTools();
      assert.equal(updated[0].viewId, 'tool-8');
      assert.equal(updated[0].count, 2);
    } finally {
      (globalThis as { window?: unknown }).window = prevWindow;
    }
  });
});

describe('hash routing utilities', () => {
  it('round-trips every WorkspaceViewId through buildHashForView and parseViewFromHash', () => {
    const entries = Object.entries(VIEW_TO_PATH);
    assert.equal(entries.length, 24);
    for (const [viewId] of entries) {
      const hash = buildHashForView(viewId as keyof typeof VIEW_TO_PATH);
      assert.equal(parseViewFromHash(hash), viewId);
    }
    assert.equal(parseViewFromHash('#/seo-brief'), 'seo_brief');
    assert.equal(parseViewFromHash('#/api-registry'), 'api_registry');
    assert.equal(parseViewFromHash('#/shortcuts'), 'shortcut_handbook');
    assert.equal(parseViewFromHash('#/dashboard'), 'dashboard');
  });

  it('ignores Supabase auth callback hashes and detects recovery links', () => {
    assert.equal(parseViewFromHash('#access_token=abc&refresh_token=xyz'), null);
    assert.equal(parseViewFromHash('#error=access_denied'), null);
    assert.equal(parseViewFromHash('#type=recovery&access_token=abc'), null);
    assert.equal(isAuthRecoveryHash('#type=recovery&access_token=abc'), true);
    assert.equal(isAuthRecoveryHash('#/tools/seo-brief'), false);
  });
});

describe('reportToCsvString regression checks', () => {
  it('preserves 5+ table columns, Bangla UTF-8 content, and neutralizes formulas', () => {
    const csv = reportToCsvString({
      title: 'SEO ও ক্লায়েন্ট রিপোর্ট',
      locale: 'bn',
      sections: [
        {
          heading: 'Keyword Plan',
          table: {
            headers: ['Keyword', 'Cluster', 'Intent', 'Angle', 'Formula Test', 'Priority'],
            rows: [
              ['বাংলা এসইও', 'Core', 'commercial', 'Guide', '=SUM(A1:A2)', 'High'],
            ],
          },
        },
      ],
    });
    assert.ok(csv.includes('বাংলা এসইও'));
    assert.ok(csv.includes('Priority'));
    assert.ok(csv.includes('High'));
    assert.ok(csv.includes("'=SUM(A1:A2)"));
    const lines = csv.split(/\r?\n/).filter((l) => l.length > 0);
    assert.ok(lines[0].includes('Column 6'), 'Expected Column 6 in dynamic CSV header');
    assert.equal(lines[0].split(',').length, 7);
    const headerRow = lines.find((line) => line.replace(/"/g, '').startsWith('Keyword Plan,Keyword,'));
    assert.ok(headerRow, 'Expected Keyword Plan header row');
    assert.equal(headerRow.split(',').length, 7);
  });
});

describe('API registry and tool registry consistency', () => {
  it('has unique endpoint IDs and method+path pairs with valid HTTP methods', () => {
    const ids = new Set<string>();
    const methodPaths = new Set<string>();
    const validMethods = new Set(['GET', 'POST', 'PATCH', 'DELETE']);
    for (const ep of API_ENDPOINT_REGISTRY) {
      assert.ok(!ids.has(ep.id), `Duplicate endpoint id: ${ep.id}`);
      ids.add(ep.id);
      const mp = `${ep.method} ${ep.path}`;
      assert.ok(!methodPaths.has(mp), `Duplicate endpoint: ${mp}`);
      methodPaths.add(mp);
      assert.ok(validMethods.has(ep.method));
      assert.ok(ep.path.startsWith('/api/'));
    }
    assert.ok(API_ENDPOINT_REGISTRY.length >= 10);
  });

  it('activates all 17 registered tools with valid viewIds', () => {
    assert.equal(TOOL_REGISTRY.length, 17);
    for (const tool of TOOL_REGISTRY) {
      assert.equal(tool.status, 'active', `Expected active tool: ${tool.slug}`);
      assert.ok(tool.viewId && tool.viewId in VIEW_TO_PATH, `Invalid viewId for ${tool.slug}`);
    }
  });
});

describe('clipboard, shortcuts, formulas, and AI adapter', () => {
  it('copyTextToClipboard fails safely without throwing when DOM/clipboard is absent', async () => {
    const res = await copyTextToClipboard('test-value');
    assert.equal(res.ok, false);
    assert.equal(res.method, 'failed');
  });

  it('contains 50 bilingual keyboard shortcuts with complete EN/BN actions', () => {
    assert.equal(KEYBOARD_SHORTCUTS.length, 50);
    for (const s of KEYBOARD_SHORTCUTS) {
      assert.ok(s.keys.trim().length > 0);
      assert.ok(s.action.en.trim().length > 0);
      assert.ok(s.action.bn.trim().length > 0);
    }
  });

  it('covers all 7 spreadsheet formula categories and expanded error codes', () => {
    const categories = new Set(SPREADSHEET_FORMULAS.map((f) => f.category));
    for (const expected of ['basics', 'logic', 'counting', 'lookup', 'text', 'date_time', 'errors']) {
      assert.ok(categories.has(expected as (typeof SPREADSHEET_FORMULAS)[number]['category']));
    }
    const errCodes = new Set(SPREADSHEET_ERRORS.map((e) => e.code));
    for (const code of ['#REF!', '#N/A', '#VALUE!', '#DIV/0!', '#NAME?', '#NUM!', '#SPILL!', '#####']) {
      assert.ok(errCodes.has(code), `Missing error guide: ${code}`);
    }
  });

  it('exposes all 8 supported AI modes in getAiStatus() without leaking secrets', () => {
    assert.equal(SUPPORTED_AI_MODES.length, 8);
    for (const mode of [
      'hooks',
      'facebook_ads',
      'ctas',
      'reels_story',
      'visual_prompts',
      'seo_keywords',
      'seo_brief',
      'email_sequence',
    ]) {
      assert.ok(SUPPORTED_AI_MODES.includes(mode as (typeof SUPPORTED_AI_MODES)[number]));
    }
    const status = getAiStatus();
    assert.equal(status.provider, 'gemini');
    assert.deepEqual(status.modes, [...SUPPORTED_AI_MODES]);
    assert.equal('apiKey' in status, false);
  });
});
