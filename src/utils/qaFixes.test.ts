import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createApp } from '../../server/app';
import { ConfirmInline } from '../components/ui/ConfirmInline';
import { resolveArtifactEditor } from './artifactRouting';
import {
  buildPdfBlob,
  hasBengaliScript,
  PDF_BANGLA_FONT_WARNING_BN,
  PDF_BANGLA_FONT_WARNING_EN,
  reportContainsBengali,
} from './exportEngine';
import { buildRoasViewData } from './roasFormatting';
import {
  buildPathForView,
  isAuthCallbackHash,
  isAuthRecoveryHash,
  parseViewFromHash,
  parseViewFromPath,
  resolveViewFromLocation,
  VIEW_TO_PATH,
} from './routing';
import { calculateFunnelMetrics } from './toolkitHelpers';

describe('Task 1: direct pathname + hash routing', () => {
  it('resolves all 40 workspace views via direct pathname URLs', () => {
    const entries = Object.entries(VIEW_TO_PATH);
    assert.equal(entries.length, 40);
    for (const [viewId, viewPath] of entries) {
      assert.equal(buildPathForView(viewId as keyof typeof VIEW_TO_PATH), viewPath);
      assert.equal(parseViewFromPath(viewPath), viewId);
      assert.equal(resolveViewFromLocation({ pathname: viewPath, hash: '' }), viewId);
    }
    assert.equal(resolveViewFromLocation({ pathname: '/tools/seo-brief', hash: '' }), 'seo_brief');
    assert.equal(
      resolveViewFromLocation({ pathname: '/tools/json-formatter', hash: '' }),
      'json_formatter'
    );
    assert.equal(
      resolveViewFromLocation({ pathname: '/tools/woocommerce', hash: '' }),
      'woocommerce'
    );
    // Trailing slash tolerance
    assert.equal(resolveViewFromLocation({ pathname: '/tools/seo-brief/', hash: '' }), 'seo_brief');
  });

  it('safely falls back to dashboard for unknown paths while keeping hash links working', () => {
    assert.equal(parseViewFromPath('/does-not-exist'), null);
    assert.equal(resolveViewFromLocation({ pathname: '/does-not-exist', hash: '' }), 'dashboard');
    assert.equal(
      resolveViewFromLocation({ pathname: '/', hash: '#/tools/seo-brief' }),
      'seo_brief'
    );
    assert.equal(parseViewFromHash('#/tools/woocommerce'), 'woocommerce');
  });

  it('preserves Supabase auth callback and recovery hashes without hijacking routing', () => {
    const recoveryHash = '#type=recovery&access_token=tok_123';
    assert.equal(isAuthRecoveryHash(recoveryHash), true);
    assert.equal(isAuthCallbackHash(recoveryHash), true);
    assert.equal(parseViewFromHash(recoveryHash), null);
    assert.equal(
      resolveViewFromLocation({ pathname: '/settings', hash: recoveryHash }),
      'settings'
    );
    assert.equal(isAuthCallbackHash('#access_token=abc&refresh_token=xyz'), true);
    assert.equal(isAuthCallbackHash('#/tools/seo-brief'), false);
  });
});

describe('Task 2: inline confirmation UI replaces native window.confirm()', () => {
  it('renders accessible Confirm and Cancel controls in English and Bangla', () => {
    const enHtml = renderToStaticMarkup(
      React.createElement(ConfirmInline, {
        message: 'Clear all history?',
        confirmLabel: 'Confirm',
        cancelLabel: 'Cancel',
        onConfirm: () => {},
        onCancel: () => {},
      })
    );
    assert.ok(enHtml.includes('role="group"'));
    assert.ok(enHtml.includes('Clear all history?'));
    assert.ok(enHtml.includes('Confirm'));
    assert.ok(enHtml.includes('Cancel'));

    const bnHtml = renderToStaticMarkup(
      React.createElement(ConfirmInline, {
        message: 'সব ইতিহাস মুছে ফেলবেন?',
        confirmLabel: 'নিশ্চিত মুছুন',
        cancelLabel: 'বাতিল',
        onConfirm: () => {},
        onCancel: () => {},
      })
    );
    assert.ok(bnHtml.includes('সব ইতিহাস মুছে ফেলবেন?'));
    assert.ok(bnHtml.includes('নিশ্চিত মুছুন'));
    assert.ok(bnHtml.includes('বাতিল'));
  });

  it('has zero window.confirm() calls anywhere in src/views', () => {
    const filesToCheck = [
      'src/views/tools/TypingLabWorkbench.tsx',
      'src/views/tools/JsonFormatterWorkbench.tsx',
      'src/views/tools/UtmBuilderWorkbench.tsx',
      'src/views/tools/EmailSequenceWorkbench.tsx',
      'src/views/tools/SeoBriefView.tsx',
    ];
    for (const relPath of filesToCheck) {
      const content = fs.readFileSync(path.resolve(process.cwd(), relPath), 'utf8');
      assert.equal(
        /\bwindow\.confirm\s*\(/.test(content),
        false,
        `Found forbidden window.confirm() in ${relPath}`
      );
      assert.ok(content.includes('ConfirmInline'), `Expected ConfirmInline in ${relPath}`);
    }
  });
});

describe('Task 3: client-side PDF export generation', () => {
  it('builds a valid binary PDF blob with %PDF- header for English reports', async () => {
    const result = await buildPdfBlob({
      title: 'Quarterly SEO Audit Report',
      subtitle: 'Prepared for Example Client',
      clientName: 'Example Corp',
      preparedBy: 'Master Toolkit QA',
      generatedAt: '2026-12-27',
      locale: 'en',
      executiveSummary: 'Overall technical score improved after metadata fixes.',
      sections: [
        {
          heading: 'Key Findings',
          bullets: ['Title tags optimized', 'Canonical URLs verified'],
          table: {
            headers: ['Check', 'Status', 'Notes'],
            rows: [
              ['Meta Title', 'Pass', '56 characters'],
              ['Meta Description', 'Pass', '148 characters'],
            ],
          },
        },
      ],
    });

    assert.equal(result.blob.type, 'application/pdf');
    assert.ok(result.blob.size > 1000, `PDF blob too small: ${result.blob.size}`);
    assert.equal(result.pageCount, 1);
    assert.equal(result.containsBangla, false);
    assert.equal(result.banglaWarning, undefined);

    const bytes = new Uint8Array(await result.blob.arrayBuffer());
    const header = new TextDecoder().decode(bytes.slice(0, 5));
    assert.equal(header, '%PDF-');
  });

  it('paginates long tables across multiple pages', async () => {
    const rows = Array.from({ length: 65 }, (_, idx) => [
      `Row ${idx + 1}`,
      `https://example.com/page-${idx + 1}`,
      idx % 2 === 0 ? 'PASS' : 'REVIEW',
      'Detailed audit finding verifying automatic table pagination and repeating headers.',
    ]);
    const result = await buildPdfBlob({
      title: 'Extended Multi-Page Audit Report',
      locale: 'en',
      sections: [
        {
          heading: 'Full URL Matrix',
          table: {
            headers: ['#', 'URL', 'Status', 'Notes'],
            rows,
          },
        },
      ],
    });
    assert.ok(result.pageCount > 1, `Expected multi-page PDF, got ${result.pageCount} page(s)`);
    assert.ok(result.blob.size > 3000);
  });

  it('detects Bangla script and returns an honest font limitation warning', async () => {
    assert.equal(hasBengaliScript('English only'), false);
    assert.equal(hasBengaliScript('বাংলা রিপোর্ট'), true);

    const bnReport = {
      title: 'বাংলা এসইও রিপোর্ট',
      locale: 'bn' as const,
      sections: [{ heading: 'ফলাফল', body: 'সব মেটা ট্যাগ যাচাই করা হয়েছে।' }],
    };
    assert.equal(reportContainsBengali(bnReport), true);

    const bnPdf = await buildPdfBlob(bnReport);
    assert.equal(bnPdf.containsBangla, true);
    assert.equal(bnPdf.banglaWarning, PDF_BANGLA_FONT_WARNING_BN);

    const enLocaleWithBn = await buildPdfBlob({ ...bnReport, locale: 'en' });
    assert.equal(enLocaleWithBn.banglaWarning, PDF_BANGLA_FONT_WARNING_EN);
  });
});

describe('Task 5A: ROAS calculator bilingual formatting', () => {
  it('translates formulas, labels, summary, and export headers in Bangla while preserving English', () => {
    const inputs = {
      spend: '1000',
      impressions: '50000',
      clicks: '1000',
      conversions: '20',
      revenue: '4000',
      marginPercent: '50',
    };
    const metrics = calculateFunnelMetrics({
      spend: 1000,
      impressions: 50000,
      clicks: 1000,
      conversions: 20,
      revenue: 4000,
      marginPercent: 50,
    });

    const en = buildRoasViewData('en', inputs, metrics);
    assert.equal(en.statCards[0].formula, 'Revenue ÷ Ad Spend');
    assert.deepEqual(en.report.sections[0].table?.headers, ['Metric', 'Input']);
    assert.deepEqual(en.report.sections[1].table?.headers, ['KPI', 'Value', 'Formula']);
    assert.ok(en.summaryText.includes('Spend: $1000'));

    const bn = buildRoasViewData('bn', inputs, metrics);
    assert.equal(bn.statCards[0].formula, 'মোট আয় ÷ বিজ্ঞাপন খরচ');
    assert.deepEqual(bn.report.sections[0].table?.headers, ['মেট্রিক', 'ইনপুট']);
    assert.deepEqual(bn.report.sections[1].table?.headers, ['KPI', 'মান', 'সূত্র']);
    assert.ok(bn.summaryText.includes('খরচ: $1000'));
    assert.ok(hasBengaliScript(bn.statCards[0].formula));
    assert.equal(bn.summaryText.includes('Spend:'), false);
    assert.equal(bn.summaryText.includes('Break-even:'), false);
  });
});

describe('Task 5B: artifact editor routing', () => {
  it('routes specialized client_report artifacts back to their matching editors', () => {
    assert.equal(
      resolveArtifactEditor({ artifact_type: 'seo_audit', tool_slug: 'seo-audit', payload: {} }).view,
      'seo_audit'
    );
    assert.equal(
      resolveArtifactEditor({ artifact_type: 'woo_catalog', tool_slug: 'woo', payload: {} }).view,
      'woocommerce'
    );
    assert.equal(
      resolveArtifactEditor({ artifact_type: 'ai_copy', tool_slug: 'ai', payload: {} }).view,
      'ai_copy'
    );
    assert.equal(
      resolveArtifactEditor({
        artifact_type: 'client_report',
        tool_slug: 'seo-brief-keyword-planner',
        payload: { kind: 'seo_brief', briefData: { topic: 'SEO' } },
      }).view,
      'seo_brief'
    );
    assert.equal(
      resolveArtifactEditor({
        artifact_type: 'client_report',
        tool_slug: 'trainer-quiz-rubric',
        payload: { kind: 'quiz_rubric', questions: [{ id: 'q1' }] },
      }).view,
      'quiz_builder'
    );
    assert.equal(
      resolveArtifactEditor({
        artifact_type: 'client_report',
        tool_slug: 'launch-web-vitals-audit',
        payload: { kind: 'checklist', filenameBase: 'web-vitals-launch-audit', items: [] },
      }).view,
      'web_vitals'
    );
    assert.equal(
      resolveArtifactEditor({
        artifact_type: 'client_report',
        tool_slug: 'computer-fundamentals-syllabus',
        payload: { kind: 'checklist', filenameBase: 'computer-fundamentals-syllabus', items: [] },
      }).view,
      'fundamentals_syllabus'
    );
    const quick = resolveArtifactEditor({
      artifact_type: 'client_report',
      tool_slug: 'export-report-center',
      payload: { sections: [{ heading: 'A', content: 'B' }] },
    });
    assert.equal(quick.supported, true);
    assert.equal(quick.opensInQuickBuilder, true);
  });

  it('rejects incompatible/unknown artifact payloads with an honest bilingual reason', () => {
    const missingBriefData = resolveArtifactEditor({
      artifact_type: 'client_report',
      tool_slug: 'seo-brief-keyword-planner',
      payload: { kind: 'seo_brief' },
    });
    assert.equal(missingBriefData.supported, false);
    assert.equal(missingBriefData.view, null);
    assert.ok(missingBriefData.reason?.en);
    assert.ok(missingBriefData.reason?.bn);

    const unknown = resolveArtifactEditor({
      artifact_type: 'legacy_blob',
      tool_slug: 'unknown',
      payload: {},
    });
    assert.equal(unknown.supported, false);
    assert.ok(unknown.reason?.en);
    assert.ok(unknown.reason?.bn);
  });
});

describe('Task 4 & 5C & 5D: API tool access metadata and vercel.json hardening', () => {
  it('returns per-tool access metadata on GET /api/tools for student_viewer and super_admin', async () => {
    const app = createApp();
    const server = await new Promise<ReturnType<typeof app.listen>>((resolve) => {
      const s = app.listen(0, () => resolve(s));
    });
    try {
      const addr = server.address();
      const port = typeof addr === 'object' && addr ? addr.port : 0;

      const studentRes = await fetch(`http://127.0.0.1:${port}/api/tools?role=student_viewer`);
      assert.equal(studentRes.status, 200);
      const studentBody = (await studentRes.json()) as {
        items: Array<{
          slug: string;
          accessible: boolean;
          access: {
            accessible: boolean;
            minimumRole: string;
            requiredPermission: string;
            evaluatedForRole: string;
          };
        }>;
        summary: { total: number; accessibleCount: number; restrictedCount: number };
      };
      assert.equal(studentBody.items.length, 33);
      assert.equal(studentBody.summary.accessibleCount, 7);
      assert.equal(studentBody.summary.restrictedCount, 26);
      assert.equal(studentBody.items.filter((i) => i.accessible).length, 7);
      assert.equal(studentBody.items.filter((i) => i.access.accessible).length, 7);
      for (const item of studentBody.items) {
        assert.equal(item.access.evaluatedForRole, 'student_viewer');
        assert.equal(item.access.accessible, item.accessible);
        assert.ok(item.access.minimumRole);
        assert.ok(item.access.requiredPermission);
      }

      const adminRes = await fetch(`http://127.0.0.1:${port}/api/tools?role=super_admin`);
      const adminBody = (await adminRes.json()) as {
        items: Array<{ accessible: boolean }>;
        summary: { accessibleCount: number; restrictedCount: number };
      };
      assert.equal(adminBody.items.length, 33);
      assert.equal(adminBody.summary.accessibleCount, 33);
      assert.equal(adminBody.summary.restrictedCount, 0);
      assert.equal(adminBody.items.filter((i) => i.accessible).length, 33);
    } finally {
      await new Promise<void>((resolve, reject) =>
        server.close((err) => (err ? reject(err) : resolve()))
      );
    }
  });

  it('configures defensive security headers and read-only SQL includeFiles in vercel.json', () => {
    const raw = fs.readFileSync(path.resolve(process.cwd(), 'vercel.json'), 'utf8');
    const cfg = JSON.parse(raw) as {
      functions: { 'api/index.js': { includeFiles: string } };
      headers: Array<{ source: string; headers: Array<{ key: string; value: string }> }>;
    };
    assert.equal(cfg.functions['api/index.js'].includeFiles, 'supabase/**/*.sql');
    const rootRule = cfg.headers.find(
      (h) => h.source === '/((?!api/sandbox-frame).*)' || h.source === '/(.*)'
    );
    assert.ok(rootRule, 'Expected root headers rule');
    const headerMap = new Map(rootRule.headers.map((h) => [h.key.toLowerCase(), h.value]));
    assert.equal(headerMap.get('x-content-type-options'), 'nosniff');
    assert.equal(headerMap.get('referrer-policy'), 'strict-origin-when-cross-origin');
    assert.ok(headerMap.get('strict-transport-security')?.includes('max-age='));
    assert.equal(headerMap.get('x-frame-options'), 'SAMEORIGIN');
    const csp = headerMap.get('content-security-policy') ?? '';
    assert.ok(csp.includes("default-src 'self'"));
    assert.ok(csp.includes("script-src 'self'"));
    assert.ok(csp.includes("frame-ancestors 'self'"));
    assert.ok(csp.includes('https://*.supabase.co'));
    assert.ok(csp.includes('https://fonts.googleapis.com'));

    const sandboxRule = cfg.headers.find((h) => h.source === '/api/sandbox-frame');
    assert.ok(sandboxRule, 'Expected isolated /api/sandbox-frame headers rule');
    const sbMap = new Map(sandboxRule.headers.map((h) => [h.key.toLowerCase(), h.value]));
    assert.ok((sbMap.get('content-security-policy') ?? '').includes("connect-src 'none'"));
  });
});
