import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  assessLength,
  buildMetaHtmlSnippet,
  calculateChecklistScore,
  validateHttpUrl,
} from './seoHelpers.ts';
import {
  formatWooProductsToCsv,
  parseWooCsvText,
  sanitizeCsvCell,
  validateWooProducts,
  type WooProductRow,
} from './wooCsvFormatter.ts';
import {
  buildDocxBlob,
  reportToCsvString,
  reportToPlainText,
  slugifyFilename,
  type StructuredReport,
} from './exportEngine.ts';
import { SEO_AUDIT_CHECKLIST } from '../data/auditChecklists.ts';

test('SEO helpers validate URLs, escape HTML, assess length, and score checklists', () => {
  assert.equal(validateHttpUrl('https://example.com/page'), 'https://example.com/page');
  assert.equal(validateHttpUrl('javascript:alert(1)'), null);
  assert.equal(validateHttpUrl('data:text/html,<script>'), null);
  assert.equal(assessLength('Short title', 50, 60).status, 'short');
  assert.equal(assessLength('A'.repeat(55), 50, 60).status, 'good');
  assert.equal(assessLength('A'.repeat(72), 50, 60).status, 'long');

  const snippet = buildMetaHtmlSnippet({
    pageUrl: 'https://example.com/landing',
    metaTitle: 'Master Toolkit "Pro" <Beta>',
    metaDescription: 'Build faster & smarter.',
    ogTitle: '',
    ogDescription: '',
    ogImageUrl: 'javascript:alert(1)',
    canonicalUrl: '',
    robots: 'index, follow',
  });
  assert.match(snippet, /&quot;Pro&quot;/);
  assert.match(snippet, /&lt;Beta&gt;/);
  assert.match(snippet, /&amp; smarter/);
  assert.doesNotMatch(snippet, /javascript:/);

  const pageItems = SEO_AUDIT_CHECKLIST.filter((i) => i.group === 'page_audit');
  const statuses: Record<string, 'pass' | 'needs_fix' | 'na'> = {};
  pageItems.forEach((item, idx) => {
    statuses[item.id] = idx === 0 ? 'na' : 'pass';
  });
  const score = calculateChecklistScore(pageItems, statuses);
  assert.equal(score.scorePercent, 100);
  assert.equal(score.applicableCount, pageItems.length - 1);
});

test('WooCommerce CSV formatter neutralizes formulas, validates SKUs/prices, and parses CSV', () => {
  assert.equal(sanitizeCsvCell('=SUM(A1:A2)'), `"'=SUM(A1:A2)"`);
  assert.equal(sanitizeCsvCell('+cmd|calc'), `"'+cmd|calc"`);
  assert.equal(sanitizeCsvCell('Normal "Item"'), `"Normal ""Item"""`);

  const rows: WooProductRow[] = [
    {
      id: '1',
      sku: 'SKU-01',
      name: 'Cotton Panjabi',
      type: 'simple',
      regularPrice: '1500',
      salePrice: '1200',
      categories: 'Apparel',
      stock: '12',
      published: '1',
      shortDescription: 'Premium cotton',
    },
    {
      id: '2',
      sku: 'SKU-01',
      name: '',
      type: 'simple',
      regularPrice: '100',
      salePrice: '150',
      categories: 'Apparel',
      stock: '-2',
      published: '1',
      shortDescription: '=HYPERLINK("bad")',
    },
  ];

  const issues = validateWooProducts(rows);
  assert.ok(issues.some((i) => i.field === 'SKU'));
  assert.ok(issues.some((i) => i.field === 'Name'));
  assert.ok(issues.some((i) => i.field === 'Sale price'));
  assert.ok(issues.some((i) => i.field === 'Stock'));

  const csv = formatWooProductsToCsv(rows);
  assert.match(csv, /"'=HYPERLINK\(""bad""\)"/);

  const reparsed = parseWooCsvText(
    `SKU,Name,Type,Regular price,Sale price,Categories,Stock\nTST-1,Test Shirt,simple,900,750,Clothing,5`
  );
  assert.equal(reparsed.length, 1);
  assert.equal(reparsed[0]?.sku, 'TST-1');
  assert.equal(reparsed[0]?.regularPrice, '900');
});

test('parseWooCsvText handles multiline rows, quoted newlines, empty rows, and invalid input', () => {
  // Multiple rows with CRLF, blank lines, comma-only empty rows, and quoted comma/newline
  const multiline = [
    '\uFEFFSKU,Title,Type,Price,Sale_Price,Category,Quantity,Short description',
    'SKU-101,"Cotton Shirt, Blue",simple,1200,990,"Men > Shirts",15,"Soft cotton\nBreathable fabric"',
    '',
    '   ,  ,  ,  ',
    'SKU-102,Course Bundle,virtual,3500,,Training,99,Online access',
  ].join('\r\n');

  const parsed = parseWooCsvText(multiline);
  assert.equal(parsed.length, 2);
  assert.equal(parsed[0]?.sku, 'SKU-101');
  assert.equal(parsed[0]?.name, 'Cotton Shirt, Blue');
  assert.equal(parsed[0]?.regularPrice, '1200');
  assert.equal(parsed[0]?.salePrice, '990');
  assert.equal(parsed[0]?.shortDescription, 'Soft cotton\nBreathable fabric');
  assert.equal(parsed[1]?.sku, 'SKU-102');
  assert.equal(parsed[1]?.type, 'virtual');
  assert.equal(parsed[1]?.stock, '99');

  // Invalid / incomplete inputs must return empty array
  assert.deepEqual(parseWooCsvText(''), []);
  assert.deepEqual(parseWooCsvText('   \n  \n  '), []);
  assert.deepEqual(parseWooCsvText('SKU,Name,Regular price'), []);
  assert.deepEqual(parseWooCsvText('SKU,Name,Regular price\n   \n,,,'), []);
  assert.deepEqual(parseWooCsvText('foo,bar,baz\n1,2,3'), []);
  assert.deepEqual(parseWooCsvText('just some random text\nnot csv headers'), []);
});

test('Export engine produces safe filenames, TXT, CSV, and valid DOCX blobs', async () => {
  assert.equal(slugifyFilename('Client Audit: Q4 / 2026!'), 'client-audit-q4-2026');

  const report: StructuredReport = {
    title: 'Client SEO Audit',
    subtitle: 'Phase 2 Export Test',
    clientName: 'Example Store',
    preparedBy: 'Toolkit Team',
    generatedAt: '2026-12-26',
    locale: 'bn',
    executiveSummary: 'বাংলা ও ইংরেজি সারসংক্ষেপ।',
    sections: [
      {
        heading: 'Checklist Results',
        bullets: ['H1 verified', 'HTTPS active'],
        table: {
          headers: ['Metric', 'Value'],
          rows: [['Score', '90%'], ['Formula', '=1+1']],
        },
      },
    ],
  };

  const txt = reportToPlainText(report);
  assert.match(txt, /Client SEO Audit/);
  assert.match(txt, /বাংলা ও ইংরেজি সারসংক্ষেপ/);

  const csv = reportToCsvString(report);
  assert.match(csv, /"'=1\+1"/);

  const blob = await buildDocxBlob(report);
  assert.ok(blob.size > 500, 'Expected non-empty DOCX binary blob');
});

test('Phase 2 SQL migration exists, enables RLS, protects timestamps/ownership, and revokes anon', () => {
  const migrationPath = path.resolve(
    process.cwd(),
    'supabase',
    'migrations',
    '002_phase2_workspace_artifacts.sql'
  );
  assert.ok(fs.existsSync(migrationPath), 'Missing 002_phase2_workspace_artifacts.sql');
  const sql = fs.readFileSync(migrationPath, 'utf8');
  const sqlWithoutComments = sql.replace(/--.*$/gm, '');

  // Core additive schema & RLS
  assert.match(sqlWithoutComments, /create table if not exists public\.workspace_artifacts/i);
  assert.match(
    sqlWithoutComments,
    /alter table public\.workspace_artifacts enable row level security;/i
  );
  assert.doesNotMatch(sqlWithoutComments, /drop\s+table|truncate|delete\s+from/i);
  assert.doesNotMatch(sqlWithoutComments, /to\s+anon/i);

  // TIMESTAMPTZ correctness: use now(), never timezone('utc', now())
  assert.doesNotMatch(sqlWithoutComments, /timezone\s*\(\s*'utc'\s*,\s*now\(\)\s*\)/i);
  assert.match(sqlWithoutComments, /created_at\s+timestamptz\s+not\s+null\s+default\s+now\(\)/i);
  assert.match(sqlWithoutComments, /updated_at\s+timestamptz\s+not\s+null\s+default\s+now\(\)/i);

  // BEFORE INSERT OR UPDATE protection & immutability
  assert.match(sqlWithoutComments, /before insert or update on public\.workspace_artifacts/i);
  assert.match(sqlWithoutComments, /if\s+tg_op\s*=\s*'INSERT'/i);
  assert.match(sqlWithoutComments, /new\.created_at\s*:=\s*now\(\)/i);
  assert.match(sqlWithoutComments, /new\.updated_at\s*:=\s*now\(\)/i);
  assert.match(sqlWithoutComments, /new\.id\s+is\s+distinct\s+from\s+old\.id/i);
  assert.match(sqlWithoutComments, /new\.workspace_id\s+is\s+distinct\s+from\s+old\.workspace_id/i);
  assert.match(sqlWithoutComments, /new\.created_by\s+is\s+distinct\s+from\s+old\.created_by/i);
  assert.match(sqlWithoutComments, /new\.created_at\s+is\s+distinct\s+from\s+old\.created_at/i);

  // Privilege hardening & split workspace-scoped UPDATE policies
  assert.match(sqlWithoutComments, /revoke all on table public\.workspace_artifacts from anon/i);
  assert.match(
    sqlWithoutComments,
    /grant update\s*\(\s*tool_slug,\s*artifact_type,\s*title,\s*locale,\s*payload\s*\)/i
  );
  assert.match(sqlWithoutComments, /create policy "workspace_artifacts_update_owner"/i);
  assert.match(sqlWithoutComments, /create policy "workspace_artifacts_update_admin"/i);

  // Idempotency: every created trigger and policy is dropped first
  for (const match of sqlWithoutComments.matchAll(/create trigger\s+(\w+)/gi)) {
    assert.match(sqlWithoutComments, new RegExp(`drop trigger if exists ${match[1]}\\b`, 'i'));
  }
  for (const match of sqlWithoutComments.matchAll(/create policy\s+"([^"]+)"/gi)) {
    assert.match(sqlWithoutComments, new RegExp(`drop policy if exists "${match[1]}"`, 'i'));
  }
});
