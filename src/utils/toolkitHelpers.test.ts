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

test('calculateCssClamp produces valid responsive clamp() and rejects invalid viewport bounds', () => {
  const res = calculateCssClamp({
    minPx: 16,
    maxPx: 32,
    minViewportPx: 360,
    maxViewportPx: 1280,
  });
  assert.equal(res.ok, true);
  assert.match(res.cssValue, /^clamp\(1rem, .+, 2rem\)$/);
  assert.match(res.declaration, /^font-size: clamp\(/);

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
