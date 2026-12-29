import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { isBlockedIpAddress } from '../../server/routes/validatorRoutes.ts';
import { createApp } from '../../server/app.ts';
import {
  BUILT_IN_SNIPPETS,
  SCHEMA_TYPES,
  buildSchemaJsonLd,
  filterAndSortSnippets,
  generateCssGridCode,
  generateFlexboxCode,
  tokenizeCodeLine,
  validateRobotsTxt,
  validateSitemapXml,
  validateSnippetImportJson,
} from './webDevTools.ts';
import {
  FACEBOOK_AUDIT_ITEMS,
  LANDING_PAGE_CRO_ITEMS,
  buildAuditStructuredReport,
  calculateWeightedAuditScore,
} from './marketingTools.ts';
import {
  calculateAttachmentProgress,
  calculateAttendanceSummary,
  computeMarksheets,
  detectDuplicateAttendance,
  generateAdmitCode,
  generateCertificateCode,
  isUuid,
  isValidHttpUrl,
} from './trainingTools.ts';
import { en } from '../i18n/en.ts';
import { bn } from '../i18n/bn.ts';
import { TOOL_REGISTRY } from '../config/toolRegistry.ts';
import { VIEW_TO_PATH } from './routing.ts';

describe('Web Dev Tools: Snippets, Robots, Sitemap, Schema, Grid, Flexbox', () => {
  it('filters/sorts built-in snippets, validates import JSON, and safely tokenizes code lines', () => {
    assert.ok(BUILT_IN_SNIPPETS.length >= 6);
    const filtered = filterAndSortSnippets(BUILT_IN_SNIPPETS, {
      query: 'debounce',
      language: 'all',
      category: 'all',
      favoritesOnly: false,
      sortBy: 'title',
    });
    assert.ok(filtered.length >= 1);

    const badImport = validateSnippetImportJson('not json');
    assert.equal(badImport.ok, false);

    const goodImport = validateSnippetImportJson(
      JSON.stringify([
        { title: 'Hello', language: 'javascript', code: 'const x = 1;', tags: ['demo'] },
      ])
    );
    assert.equal(goodImport.ok, true);
    assert.equal(goodImport.snippets.length, 1);

    const tokens = tokenizeCodeLine('const x = "hi"; // comment', 'javascript');
    assert.ok(tokens.some((t) => t.kind === 'keyword' && t.text === 'const'));
    assert.ok(tokens.some((t) => t.kind === 'string' && t.text === '"hi"'));

    const commentTokens = tokenizeCodeLine('// comment', 'javascript');
    assert.ok(commentTokens.some((t) => t.kind === 'comment'));
  });

  it('validates robots.txt directives, conflicts, and sitemap URLs', () => {
    const empty = validateRobotsTxt('   ');
    assert.ok(empty.issues.some((i) => i.level === 'warning' || i.level === 'error'));

    const conflict = validateRobotsTxt(
      'User-agent: *\nAllow: /blog\nDisallow: /blog\nSitemap: http://bad-url-space .com\n'
    );
    assert.equal(conflict.valid, false);
    assert.ok(conflict.issues.some((i) => i.message.toLowerCase().includes('conflict')));

    const good = validateRobotsTxt(
      'User-agent: *\nDisallow: /admin\nSitemap: https://example.com/sitemap.xml\n'
    );
    assert.equal(good.valid, true);
  });

  it('validates sitemap XML including duplicates, invalid lastmod/priority, and sitemap index', () => {
    const valid = validateSitemapXml(
      `<?xml version="1.0" encoding="UTF-8"?>
       <urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
         <url><loc>https://example.com/</loc><lastmod>2026-01-15</lastmod><priority>0.8</priority></url>
         <url><loc>https://example.com/about</loc><lastmod>2026-01-16</lastmod><priority>0.5</priority></url>
       </urlset>`
    );
    assert.equal(valid.valid, true);
    assert.equal(valid.urlCount, 2);

    const bad = validateSitemapXml(
      `<urlset>
         <url><loc>https://example.com/a</loc><lastmod>not-a-date</lastmod><priority>2.5</priority></url>
         <url><loc>https://example.com/a</loc></url>
       </urlset>`
    );
    assert.equal(bad.duplicateUrls.length, 1);
    assert.ok(bad.issues.some((i) => i.message.includes('lastmod')));
    assert.ok(bad.issues.some((i) => i.message.includes('priority')));

    const index = validateSitemapXml(
      `<sitemapindex><sitemap><loc>https://example.com/s1.xml</loc></sitemap></sitemapindex>`
    );
    assert.equal(index.type, 'sitemapindex');
    assert.equal(index.nestedSitemaps.length, 1);
  });

  it('supports all 14 Schema.org types without fabricating ratings/reviews', () => {
    assert.equal(SCHEMA_TYPES.length, 14);
    for (const schemaType of SCHEMA_TYPES) {
      const parsed = buildSchemaJsonLd(schemaType, { name: 'Example Item', url: 'https://example.com' });
      assert.equal(parsed['@context'], 'https://schema.org');
      assert.equal(parsed['@type'], schemaType);
      assert.equal('aggregateRating' in parsed, false, `${schemaType} must not fabricate ratings`);
      assert.equal('review' in parsed, false, `${schemaType} must not fabricate reviews`);
    }
  });

  it('generates clean CSS Grid and Flexbox code', () => {
    const grid = generateCssGridCode({
      columns: 3,
      rows: 2,
      colTemplate: 'repeat(3, 1fr)',
      rowTemplate: 'auto',
      gap: 16,
      justifyItems: 'stretch',
      alignItems: 'stretch',
      mobileColumns: 1,
      tabletColumns: 2,
    });
    assert.ok(grid.css.includes('display: grid;'));
    assert.ok(grid.html.includes('custom-grid'));

    const flex = generateFlexboxCode({
      direction: 'row',
      wrap: 'wrap',
      justifyContent: 'space-between',
      alignItems: 'center',
      alignContent: 'stretch',
      gap: 12,
      items: [
        { label: 'One', grow: 1, shrink: 1, basis: 'auto' },
        { label: 'Two', grow: 0, shrink: 1, basis: '200px' },
      ],
    });
    assert.ok(flex.css.includes('display: flex;'));
    assert.ok(flex.html.includes('custom-flex'));
  });
});

describe('SSRF Guard for Validator Fetch Route', () => {
  it('blocks loopback, RFC1918, link-local, metadata, and IPv6-mapped private IPs while allowing public IPs', () => {
    const blocked = [
      '127.0.0.1',
      '127.0.0.2',
      '10.0.0.1',
      '172.16.0.1',
      '192.168.1.1',
      '169.254.169.254',
      '0.0.0.0',
      '::1',
      '::ffff:127.0.0.1',
      '::ffff:7f00:1',
      '0:0:0:0:0:ffff:7f00:1',
      '64:ff9b::7f00:1',
      '2002:7f00:1::',
      'fc00::1',
      'fe80::1',
    ];
    for (const ip of blocked) {
      assert.equal(isBlockedIpAddress(ip), true, `Expected blocked IP: ${ip}`);
    }
    assert.equal(isBlockedIpAddress('93.184.216.34'), false);
    assert.equal(isBlockedIpAddress('8.8.8.8'), false);
  });
});

describe('Marketing Audit Tools: Facebook Page Audit & Landing Page CRO', () => {
  it('computes weighted audit scores accurately for pass/fail/na and builds structured reports', () => {
    assert.ok(FACEBOOK_AUDIT_ITEMS.length >= 9);
    assert.ok(LANDING_PAGE_CRO_ITEMS.length >= 13);

    const sampleItems = [
      { id: 'a', category: 'Cat', label: { en: 'A', bn: 'A' }, recommendation: { en: 'R', bn: 'R' }, weight: 3 },
      { id: 'b', category: 'Cat', label: { en: 'B', bn: 'B' }, recommendation: { en: 'R', bn: 'R' }, weight: 2 },
      { id: 'c', category: 'Cat', label: { en: 'C', bn: 'C' }, recommendation: { en: 'R', bn: 'R' }, weight: 5 },
    ];
    const score = calculateWeightedAuditScore(sampleItems, { a: 'pass', b: 'fail', c: 'na' });
    assert.equal(score.scorePercent, 60);
    assert.equal(score.passCount, 1);
    assert.equal(score.failCount, 1);
    assert.equal(score.naCount, 1);

    const report = buildAuditStructuredReport({
      title: 'FB Audit',
      locale: 'en',
      targetUrl: 'https://facebook.com/example',
      modeLabel: 'Manual Audit',
      items: FACEBOOK_AUDIT_ITEMS.slice(0, 2),
      states: { [FACEBOOK_AUDIT_ITEMS[0].id]: 'pass', [FACEBOOK_AUDIT_ITEMS[1].id]: 'fail' },
      notes: 'Checked manually',
    });
    assert.equal(report.title, 'FB Audit');
    assert.ok(report.sections.length >= 2);
  });
});

describe('Training Tools: Attendance, Marksheet, Certificates, Admit Cards, Attachment', () => {
  it('detects duplicate attendance keys and calculates monthly percentage excluding excused', () => {
    const recs = [
      { studentId: 's1', batchId: 'b1', attendanceDate: '2026-03-01', status: 'present' as const },
      { studentId: 's1', batchId: 'b1', attendanceDate: '2026-03-01', status: 'late' as const },
      { studentId: 's1', batchId: 'b1', attendanceDate: '2026-03-02', status: 'absent' as const },
      { studentId: 's1', batchId: 'b1', attendanceDate: '2026-03-03', status: 'excused' as const },
    ];
    assert.equal(detectDuplicateAttendance(recs).length, 1);
    const summary = calculateAttendanceSummary(recs);
    assert.equal(summary.present, 1);
    assert.equal(summary.late, 1);
    assert.equal(summary.absent, 1);
    assert.equal(summary.excused, 1);
    assert.equal(summary.attendancePercent, 66.7);
  });

  it('handles marksheet pass, fail, absent, incomplete, invalid marks, and opt-in ranking with ties', () => {
    const subjects = [
      { id: 'm1', subjectName: 'Word', maxMarks: 100, passMarks: 40 },
      { id: 'm2', subjectName: 'Excel', maxMarks: 100, passMarks: 40 },
    ];
    const entries = [
      { studentId: 'a', studentName: 'Alice', marksBySubject: { m1: { obtained: 85 }, m2: { obtained: 85 } } },
      { studentId: 'b', studentName: 'Bob', marksBySubject: { m1: { obtained: 90 }, m2: { obtained: 80 } } },
      { studentId: 'c', studentName: 'Cara', marksBySubject: { m1: { obtained: 30 }, m2: { obtained: 80 } } },
      { studentId: 'd', studentName: 'Dan', marksBySubject: { m1: { obtained: null, isAbsent: true }, m2: { obtained: 90 } } },
      { studentId: 'e', studentName: 'Eve', marksBySubject: { m1: { obtained: null, isIncomplete: true }, m2: { obtained: 90 } } },
      { studentId: 'f', studentName: 'Fay', marksBySubject: { m1: { obtained: 120 }, m2: { obtained: 50 } } },
    ];

    const noRank = computeMarksheets(subjects, entries, { enableRanking: false });
    assert.equal(noRank[0].rank, undefined);

    const ranked = computeMarksheets(subjects, entries, { enableRanking: true });
    assert.equal(ranked[0].status, 'pass');
    assert.equal(ranked[0].grade, 'A+');
    assert.equal(ranked[0].rank, 1);
    assert.equal(ranked[1].rank, 1);
    assert.equal(ranked[2].status, 'fail');
    assert.equal(ranked[2].rank, undefined);
    assert.equal(ranked[3].status, 'fail');
    assert.equal(ranked[4].status, 'incomplete');
    assert.equal(ranked[5].status, 'invalid');
  });

  it('generates formatted certificate and admit card IDs and calculates attachment progress', () => {
    assert.match(generateCertificateCode('MT'), /^MT-\d{4}-[A-Z0-9]+$/);
    assert.match(generateAdmitCode('EX'), /^EX-\d{4}-[A-Z0-9]+$/);
    assert.equal(calculateAttachmentProgress(5, 20), 25);
    assert.equal(calculateAttachmentProgress(30, 20), 100);
    assert.equal(calculateAttachmentProgress(5, 0), 0);
  });
});

describe('Bilingual Nav Keys, Registry Coverage & Proposal 007 Static SQL Security', () => {
  it('ensures all 16 new views have EN and BN nav labels and valid routes', () => {
    const newMappings = [
      ['snippet_hub', 'snippetHub'],
      ['live_preview', 'livePreview'],
      ['robots_validator', 'robotsValidator'],
      ['sitemap_validator', 'sitemapValidator'],
      ['schema_generator', 'schemaGenerator'],
      ['css_grid_gen', 'cssGridGen'],
      ['flexbox_gen', 'flexboxGen'],
      ['fb_page_audit', 'fbPageAudit'],
      ['landing_cro', 'landingCro'],
      ['attendance_tracker', 'attendanceTracker'],
      ['homework_tracker', 'homeworkTracker'],
      ['certificate_generator', 'certificateGenerator'],
      ['admit_card_generator', 'admitCardGenerator'],
      ['marksheet_generator', 'marksheetGenerator'],
      ['batch_manager', 'batchManager'],
      ['attachment_log', 'attachmentLog'],
    ] as const;
    assert.equal(TOOL_REGISTRY.length, 33);
    for (const [viewId, navKey] of newMappings) {
      assert.ok(viewId in VIEW_TO_PATH, `Missing route for ${viewId}`);
      assert.ok(en.nav[navKey], `Missing EN nav label for ${navKey}`);
      assert.ok(bn.nav[navKey], `Missing BN nav label for ${navKey}`);
    }
  });

  it('verifies SQL Proposal 007 static safety invariants and audit hardening', () => {
    const p = path.resolve(process.cwd(), 'supabase/proposals/007_training_operations_proposal.sql');
    assert.ok(fs.existsSync(p));
    const sql = fs.readFileSync(p, 'utf8');
    const noComments = sql.replace(/--.*$/gm, '');
    assert.match(noComments, /^\s*begin\s*;/im);
    assert.match(noComments, /commit\s*;\s*$/im);
    assert.equal((noComments.match(/\$\$/g) ?? []).length % 2, 0);

    // Balanced parentheses across uncommented SQL
    let parenDepth = 0;
    for (const ch of noComments) {
      if (ch === '(') parenDepth += 1;
      else if (ch === ')') parenDepth -= 1;
      assert.ok(parenDepth >= 0, 'Unmatched closing parenthesis in Proposal 007');
    }
    assert.equal(parenDepth, 0, 'Unclosed parenthesis in Proposal 007');

    // Audit hardening invariants
    assert.match(noComments, /set\s+search_path\s*=\s*public,\s*pg_temp/i);
    assert.doesNotMatch(noComments, /set\s+search_path\s*=\s*public\s*(?!,)/i, 'All functions must include pg_temp in search_path');
    assert.match(noComments, /is_workspace_member\(workspace_id\)/i);
    assert.match(noComments, /results_released/i);
    assert.match(noComments, /chk_training_marks_exclusive_flags/i);
    assert.match(noComments, /chk_training_marks_null_when_flagged/i);
    assert.match(noComments, /idx_training_certificates_code_ci/i);
    assert.match(noComments, /idx_training_admit_cards_code_ci/i);
    assert.match(noComments, /idx_training_attendance_unique_ci/i);
    assert.match(sql, /safe_training_path_uuid/i);
    assert.doesNotMatch(sql, /training_attachment_logs/i, 'Nonexistent table name must not appear');
    assert.doesNotMatch(noComments, /drop\s+table|truncate|delete\s+from|service_role/i);
    assert.doesNotMatch(sql, /eyJ[A-Za-z0-9_-]{20,}|sb_secret_|sbp_|sk-[A-Za-z0-9]{10,}/);
  });

  it('validates CSPRNG certificate/admit codes, UUID helper, and http(s) URL guard', () => {
    const certCodes = new Set<string>();
    const admitCodes = new Set<string>();
    for (let i = 0; i < 50; i += 1) {
      const c = generateCertificateCode('MT');
      const a = generateAdmitCode('EX');
      assert.match(c, /^MT-\d{4}-[A-HJ-NP-Z2-9]{10}$/);
      assert.match(a, /^EX-\d{4}-[A-HJ-NP-Z2-9]{10}$/);
      certCodes.add(c);
      admitCodes.add(a);
    }
    assert.equal(certCodes.size, 50);
    assert.equal(admitCodes.size, 50);

    assert.equal(isUuid('550e8400-e29b-41d4-a716-446655440000'), true);
    assert.equal(isUuid('stu-12345'), false);
    assert.equal(isUuid(''), false);

    assert.equal(isValidHttpUrl('https://example.com/file.pdf'), true);
    assert.equal(isValidHttpUrl('http://example.com/work'), true);
    assert.equal(isValidHttpUrl('javascript:alert(1)'), false);
    assert.equal(isValidHttpUrl('data:text/html,<script>alert(1)</script>'), false);
    assert.equal(isValidHttpUrl('not a url'), false);
  });

  it('ensures hardened Express endpoints fail closed without JWT and reject short verify codes', async () => {
    const app = createApp();
    const server = await new Promise<import('node:http').Server>((resolve) => {
      const s = app.listen(0, '127.0.0.1', () => resolve(s));
    });
    try {
      const addr = server.address();
      assert.ok(addr && typeof addr === 'object');
      const base = `http://127.0.0.1:${addr.port}`;
      const dummyId = '550e8400-e29b-41d4-a716-446655440000';

      const resubmitRes = await fetch(`${base}/api/training/homework/${dummyId}/resubmit`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: 'Updated work' }),
      });
      assert.ok([401, 503].includes(resubmitRes.status), `Expected 401/503, got ${resubmitRes.status}`);

      const certStatusRes = await fetch(`${base}/api/training/certificates/${dummyId}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'revoked' }),
      });
      assert.ok([401, 503].includes(certStatusRes.status), `Expected 401/503, got ${certStatusRes.status}`);

      const releaseRes = await fetch(`${base}/api/training/exams/${dummyId}/release`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ resultsReleased: true }),
      });
      assert.ok([401, 503].includes(releaseRes.status), `Expected 401/503, got ${releaseRes.status}`);

      const verifyShortRes = await fetch(`${base}/api/training/certificates/verify/short`);
      assert.equal(verifyShortRes.status, 400);
      const verifyJson = (await verifyShortRes.json()) as { code?: string };
      assert.equal(verifyJson.code, 'VALIDATION_ERROR');

      const fetchUrlRes = await fetch(`${base}/api/validators/fetch-url`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: 'https://example.com/robots.txt', kind: 'robots' }),
      });
      assert.ok([401, 503].includes(fetchUrlRes.status), `Expected 401/503, got ${fetchUrlRes.status}`);

      const sandboxRes = await fetch(`${base}/api/sandbox-frame`);
      assert.equal(sandboxRes.status, 200);
      assert.match(sandboxRes.headers.get('content-type') ?? '', /text\/html/i);
      const sandboxCsp = sandboxRes.headers.get('content-security-policy') ?? '';
      assert.match(sandboxCsp, /default-src 'none'/);
      assert.match(sandboxCsp, /connect-src 'none'/);
      assert.match(sandboxCsp, /script-src 'unsafe-inline'/);
      assert.match(sandboxCsp, /frame-ancestors 'self'/);
      assert.match(sandboxCsp, /base-uri 'none'/);
      assert.match(sandboxCsp, /form-action 'none'/);
      const sandboxHtml = await sandboxRes.text();
      assert.match(sandboxHtml, /mt-sandbox-ready/);

      const vercelCfg = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), 'vercel.json'), 'utf8')) as {
        headers: Array<{ source: string; headers: Array<{ key: string; value: string }> }>;
      };
      const parentRule = vercelCfg.headers.find((h) => h.source.includes('?!api/sandbox-frame'));
      const sandboxRule = vercelCfg.headers.find((h) => h.source === '/api/sandbox-frame');
      assert.ok(parentRule, 'Strict parent CSP rule must exclude /api/sandbox-frame');
      assert.ok(sandboxRule, 'Dedicated /api/sandbox-frame header rule must exist');
      const parentCsp = parentRule.headers.find((h) => h.key === 'Content-Security-Policy')?.value ?? '';
      assert.match(parentCsp, /script-src 'self'/);
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });
});
