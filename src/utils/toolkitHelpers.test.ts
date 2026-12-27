import assert from 'node:assert/strict';
import test from 'node:test';
import {
  analyzeEmailSubject,
  artifactRowToStructuredReport,
  buildUtmUrl,
  calculateCssClamp,
  calculateFunnelMetrics,
  calculateTypingMetrics,
  processJsonText,
} from './toolkitHelpers';
import { reportToCsvString, reportToPlainText } from './exportEngine';

test('processJsonText pretty-prints, sorts keys, and reports syntax errors with line/column', () => {
  const pretty = processJsonText('{"b":2,"a":{"z":1,"y":2}}', { mode: 'pretty', indent: 2, sortKeys: true });
  assert.equal(pretty.ok, true);
  assert.match(pretty.output, /"a": \{\n\s+"y": 2,/);
  assert.equal(pretty.stats?.keys, 4);

  const minified = processJsonText('{ "a": 1, "b": 2 }', { mode: 'minify' });
  assert.equal(minified.ok, true);
  assert.equal(minified.output, '{"a":1,"b":2}');

  const invalid = processJsonText('{\n  "a": \n}', { mode: 'pretty' });
  assert.equal(invalid.ok, false);
  assert.ok(invalid.error?.message);
});

test('calculateCssClamp produces accurate clamp() expressions for positive, negative, zero, and inverse intercepts', () => {
  const evalClampPx = (cssValue: string, vwPx: number, rootPx = 16): number => {
    const match = cssValue.match(/^clamp\(([-0-9.]+)rem,\s*([-0-9.]+)rem\s*([+-])\s*([-0-9.]+)vw,\s*([-0-9.]+)rem\)$/);
    assert.ok(match, `Unexpected clamp() format: ${cssValue}`);
    const [, minR, interceptR, op, vwCoeff, maxR] = match;
    const raw =
      Number(interceptR) * rootPx +
      (op === '-' ? -1 : 1) * Number(vwCoeff) * (vwPx / 100);
    return Math.min(Number(maxR) * rootPx, Math.max(Number(minR) * rootPx, raw));
  };

  // Positive intercept (default desktop/mobile heading range)
  const positive = calculateCssClamp({
    minPx: 18,
    maxPx: 36,
    minViewportPx: 360,
    maxViewportPx: 1280,
    rootFontPx: 16,
  });
  assert.equal(positive.ok, true);
  assert.equal(positive.cssValue, 'clamp(1.125rem, 0.6848rem + 1.9565vw, 2.25rem)');
  assert.ok(Math.abs(evalClampPx(positive.cssValue, 360) - 18) < 0.05);
  assert.ok(Math.abs(evalClampPx(positive.cssValue, 1280) - 36) < 0.05);

  // Negative intercept (steep fluid scaling: MUST use '+' before vw term)
  const negative = calculateCssClamp({
    minPx: 20,
    maxPx: 60,
    minViewportPx: 400,
    maxViewportPx: 1000,
    rootFontPx: 16,
  });
  assert.equal(negative.ok, true);
  assert.ok(negative.interceptRem < 0);
  assert.equal(negative.cssValue, 'clamp(1.25rem, -0.4167rem + 6.6667vw, 3.75rem)');
  assert.ok(Math.abs(evalClampPx(negative.cssValue, 400) - 20) < 0.05);
  assert.ok(Math.abs(evalClampPx(negative.cssValue, 700) - 40) < 0.05);
  assert.ok(Math.abs(evalClampPx(negative.cssValue, 1000) - 60) < 0.05);

  // Realistic hero display title with negative intercept (36px @ 640px -> 96px @ 1280px)
  const hero = calculateCssClamp({
    minPx: 36,
    maxPx: 96,
    minViewportPx: 640,
    maxViewportPx: 1280,
    rootFontPx: 16,
  });
  assert.equal(hero.ok, true);
  assert.ok(hero.interceptRem < 0);
  assert.equal(hero.cssValue, 'clamp(2.25rem, -1.5rem + 9.375vw, 6rem)');
  assert.ok(Math.abs(evalClampPx(hero.cssValue, 640) - 36) < 0.05);
  assert.ok(Math.abs(evalClampPx(hero.cssValue, 1280) - 96) < 0.05);

  // Zero intercept (never emits -0rem)
  const zeroIntercept = calculateCssClamp({
    minPx: 16,
    maxPx: 32,
    minViewportPx: 320,
    maxViewportPx: 640,
    rootFontPx: 16,
  });
  assert.equal(zeroIntercept.ok, true);
  assert.equal(zeroIntercept.cssValue, 'clamp(1rem, 0rem + 5vw, 2rem)');

  // Inverse slope (shrinking value across wider viewports)
  const inverse = calculateCssClamp({
    minPx: 32,
    maxPx: 16,
    minViewportPx: 360,
    maxViewportPx: 1280,
    rootFontPx: 16,
  });
  assert.equal(inverse.ok, true);
  assert.equal(inverse.cssValue, 'clamp(1rem, 2.3913rem - 1.7391vw, 2rem)');
  assert.ok(Math.abs(evalClampPx(inverse.cssValue, 360) - 32) < 0.05);
  assert.ok(Math.abs(evalClampPx(inverse.cssValue, 1280) - 16) < 0.05);

  const bad = calculateCssClamp({
    minPx: 16,
    maxPx: 24,
    minViewportPx: 1200,
    maxViewportPx: 600,
  });
  assert.equal(bad.ok, false);
});

test('buildUtmUrl normalizes slugs, warns on http, and rejects non-http protocols', () => {
  const built = buildUtmUrl({
    baseUrl: 'https://example.com/offer',
    source: 'Facebook Ads',
    medium: 'Paid Social',
    campaign: 'Spring Launch 2026',
    content: 'Video A',
  });
  assert.equal(built.ok, true);
  assert.equal(
    built.url,
    'https://example.com/offer?utm_source=facebook_ads&utm_medium=paid_social&utm_campaign=spring_launch_2026&utm_content=video_a'
  );

  const httpWarn = buildUtmUrl({
    baseUrl: 'http://example.com',
    source: 'email',
    medium: 'newsletter',
    campaign: 'weekly',
  });
  assert.equal(httpWarn.ok, true);
  assert.equal(httpWarn.warnings.length, 1);

  const badProto = buildUtmUrl({
    baseUrl: 'javascript:alert(1)',
    source: 'x',
    medium: 'y',
    campaign: 'z',
  });
  assert.equal(badProto.ok, false);
});

test('calculateFunnelMetrics computes accurate CTR, CPC, CVR, CPA, ROAS, and break-even ROAS', () => {
  const metrics = calculateFunnelMetrics({
    spend: 500,
    impressions: 10000,
    clicks: 250,
    conversions: 25,
    revenue: 2500,
    marginPercent: 40,
  });
  assert.equal(metrics.ctrPercent, 2.5);
  assert.equal(metrics.cpc, 2);
  assert.equal(metrics.cvrPercent, 10);
  assert.equal(metrics.cpa, 20);
  assert.equal(metrics.roas, 5);
  assert.equal(metrics.grossProfit, 500);
  assert.equal(metrics.breakEvenRoas, 2.5);

  const zero = calculateFunnelMetrics({
    spend: 0,
    impressions: 0,
    clicks: 0,
    conversions: 0,
    revenue: 0,
    marginPercent: 0,
  });
  assert.equal(zero.roas, null);
  assert.equal(zero.breakEvenRoas, null);
});

test('calculateTypingMetrics calculates net WPM and accuracy deterministically', () => {
  const stats = calculateTypingMetrics('hello world', 'hello worlx', 60);
  assert.equal(stats.correctChars, 10);
  assert.equal(stats.incorrectChars, 1);
  assert.equal(stats.grossWpm, 2);
  assert.equal(stats.netWpm, 2);
  assert.equal(stats.accuracyPercent, 90.9);
});

test('analyzeEmailSubject flags spam terms, excessive punctuation, and length buckets', () => {
  const clean = analyzeEmailSubject('Your Q3 SEO audit report is ready');
  assert.equal(clean.status, 'optimal');
  assert.equal(clean.spamMatches.length, 0);
  assert.equal(clean.hasExcessivePunctuation, false);

  const noisy = analyzeEmailSubject('URGENT!!! ACT NOW 100% FREE');
  assert.equal(noisy.hasExcessivePunctuation, true);
  assert.ok(noisy.spamMatches.includes('urgent'));
  assert.ok(noisy.spamMatches.includes('act now'));
});

test('artifactRowToStructuredReport populates section.body so CSV/TXT exports never drop report text', () => {
  const report = artifactRowToStructuredReport({
    title: 'Q4 Audit',
    artifact_type: 'client_report',
    locale: 'en',
    updated_at: '2026-04-01T12:00:00Z',
    payload: {
      clientName: 'Acme Store',
      executiveSummary: 'Solid growth.',
      sections: [
        { heading: 'Homepage Speed', content: 'Reduced LCP from 4.2s to 2.1s.' },
      ],
    },
  });
  assert.equal(report.sections[0]?.body, 'Reduced LCP from 4.2s to 2.1s.');
  const csv = reportToCsvString(report);
  const txt = reportToPlainText(report);
  assert.match(csv, /Reduced LCP from 4\.2s to 2\.1s\./);
  assert.match(txt, /Reduced LCP from 4\.2s to 2\.1s\./);

  const woo = artifactRowToStructuredReport({
    title: 'Spring Catalog',
    artifact_type: 'woo_catalog',
    locale: 'en',
    updated_at: '2026-04-01T12:00:00Z',
    payload: {
      rows: [{ sku: 'SKU-1', name: 'T-Shirt', type: 'simple', regularPrice: '20', salePrice: '15', categories: 'Apparel', stock: '10' }],
    },
  });
  assert.equal(woo.sections[0]?.table?.rows[0]?.[0], 'SKU-1');
});

test('artifactRowToStructuredReport formats current SeoAuditView payloads and preserves legacy seo_audit compatibility', () => {
  // Current SeoAuditView saved payload shape
  const current = artifactRowToStructuredReport({
    title: 'Acme Store — SEO Audit',
    artifact_type: 'seo_audit',
    locale: 'en',
    updated_at: '2026-12-27T07:00:00Z',
    payload: {
      clientName: 'Acme Store',
      meta: {
        pageUrl: 'https://acme.example/shop',
        metaTitle: 'Acme Shop — Quality Goods',
        metaDescription: 'Browse curated everyday essentials with fast shipping.',
        robots: 'index, follow',
      },
      statuses: {
        'page-h1-single': 'pass',
        'cro-primary-cta': 'needs_fix',
        'custom-check-1': 'pass',
      },
      notes: {
        'page-h1-single': 'Verified on homepage.',
        'cro-primary-cta': 'Increase contrast above the fold.',
      },
      scores: {
        overall: { scorePercent: 62, passedCount: 1, needsFixCount: 1, applicableCount: 17 },
        page_audit: { scorePercent: 80, passedCount: 1, needsFixCount: 0, applicableCount: 6 },
        cro: { scorePercent: 40, passedCount: 0, needsFixCount: 1, applicableCount: 5 },
        technical: { scorePercent: 60, passedCount: 0, needsFixCount: 0, applicableCount: 6 },
      },
    },
  });

  assert.equal(current.clientName, 'Acme Store');
  assert.match(current.executiveSummary ?? '', /62%/);
  const currentCsv = reportToCsvString(current);
  const currentTxt = reportToPlainText(current);
  assert.match(currentTxt, /Meta & URL Details/);
  assert.match(currentTxt, /https:\/\/acme\.example\/shop/);
  assert.match(currentTxt, /Readiness Score Summary/);
  assert.match(currentTxt, /Single clear H1 matching search intent/);
  assert.match(currentTxt, /Increase contrast above the fold\./);
  assert.match(currentTxt, /custom-check-1/);
  assert.doesNotMatch(currentCsv, /\{"pageUrl"/);
  assert.doesNotMatch(currentCsv, /\{"scorePercent"/);
  assert.doesNotMatch(currentTxt, /\{"page-h1-single"/);

  // Bangla localization support for current SeoAuditView payload
  const bnReport = artifactRowToStructuredReport({
    title: 'বাংলা এসইও অডিট',
    artifact_type: 'seo_audit',
    locale: 'bn',
    updated_at: '2026-12-27T07:00:00Z',
    payload: {
      meta: { metaTitle: 'বাংলা শিরোনাম' },
      statuses: { 'page-h1-single': 'pass' },
      notes: {},
      scores: { overall: { scorePercent: 100, passedCount: 1, needsFixCount: 0, applicableCount: 1 } },
    },
  });
  const bnTxt = reportToPlainText(bnReport);
  assert.match(bnTxt, /মেটা ও URL তথ্য/);
  assert.match(bnTxt, /পাস/);

  // Legacy flat seo_audit payload format
  const legacy = artifactRowToStructuredReport({
    title: 'Legacy Audit',
    artifact_type: 'seo_audit',
    locale: 'en',
    updated_at: '2026-01-15T10:00:00Z',
    payload: {
      clientName: 'Old Client',
      pageUrl: 'https://legacy.example',
      metaTitle: 'Legacy Title',
      overallScore: 78,
      notes: 'Executive summary string note.',
      checklist: [
        { label: 'HTTPS enabled', status: 'pass', note: 'Valid TLS cert' },
      ],
    },
  });
  const legacyTxt = reportToPlainText(legacy);
  assert.equal(legacy.clientName, 'Old Client');
  assert.equal(legacy.executiveSummary, 'Executive summary string note.');
  assert.match(legacyTxt, /https:\/\/legacy\.example/);
  assert.match(legacyTxt, /Overall score: 78%/);
  assert.match(legacyTxt, /HTTPS enabled/);
  assert.match(legacyTxt, /Valid TLS cert/);
});
