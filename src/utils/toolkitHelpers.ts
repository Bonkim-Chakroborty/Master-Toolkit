import { SEO_AUDIT_CHECKLIST } from '../data/auditChecklists';
import type { ReportSection, StructuredReport } from './exportEngine';

export interface JsonProcessResult {
  ok: boolean;
  output: string;
  error?: {
    message: string;
    line: number | null;
    column: number | null;
  };
  stats?: {
    keys: number;
    maxDepth: number;
    bytes: number;
  };
}

function sortJsonKeysDeep(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(sortJsonKeysDeep);
  }
  if (value !== null && typeof value === 'object') {
    const sorted: Record<string, unknown> = {};
    for (const key of Object.keys(value as Record<string, unknown>).sort((a, b) =>
      a.localeCompare(b)
    )) {
      sorted[key] = sortJsonKeysDeep((value as Record<string, unknown>)[key]);
    }
    return sorted;
  }
  return value;
}

function measureJsonStats(value: unknown, depth = 1): { keys: number; maxDepth: number } {
  if (Array.isArray(value)) {
    let keys = 0;
    let maxDepth = depth;
    for (const item of value) {
      const sub = measureJsonStats(item, depth + 1);
      keys += sub.keys;
      if (sub.maxDepth > maxDepth) maxDepth = sub.maxDepth;
    }
    return { keys, maxDepth };
  }
  if (value !== null && typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>);
    let keys = entries.length;
    let maxDepth = depth;
    for (const [, v] of entries) {
      const sub = measureJsonStats(v, depth + 1);
      keys += sub.keys;
      if (sub.maxDepth > maxDepth) maxDepth = sub.maxDepth;
    }
    return { keys, maxDepth };
  }
  return { keys: 0, maxDepth: depth };
}

function extractLineColumn(input: string, message: string): { line: number | null; column: number | null } {
  const posMatch = message.match(/position\s+(\d+)/i);
  if (posMatch) {
    const pos = Math.min(Number(posMatch[1]), input.length);
    const slice = input.slice(0, pos);
    const lines = slice.split('\n');
    return { line: lines.length, column: lines[lines.length - 1].length + 1 };
  }
  const lineColMatch = message.match(/line\s+(\d+)\s+column\s+(\d+)/i);
  if (lineColMatch) {
    return { line: Number(lineColMatch[1]), column: Number(lineColMatch[2]) };
  }
  return { line: null, column: null };
}

export function processJsonText(
  input: string,
  options: { mode: 'pretty' | 'minify'; indent?: number; sortKeys?: boolean }
): JsonProcessResult {
  if (!input.trim()) {
    return {
      ok: false,
      output: '',
      error: { message: 'Enter JSON text to validate or format.', line: null, column: null },
    };
  }
  try {
    const parsed = JSON.parse(input) as unknown;
    const normalized = options.sortKeys ? sortJsonKeysDeep(parsed) : parsed;
    const indent = options.mode === 'minify' ? 0 : options.indent ?? 2;
    const output = JSON.stringify(normalized, null, indent || undefined);
    const stats = measureJsonStats(normalized);
    const bytes = new TextEncoder().encode(output).length;
    return { ok: true, output, stats: { ...stats, bytes } };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Invalid JSON syntax.';
    const { line, column } = extractLineColumn(input, message);
    return {
      ok: false,
      output: '',
      error: { message, line, column },
    };
  }
}

export interface ClampResult {
  ok: boolean;
  cssValue: string;
  declaration: string;
  slope: number;
  interceptRem: number;
  error?: string;
}

export function calculateCssClamp(input: {
  minPx: number;
  maxPx: number;
  minViewportPx: number;
  maxViewportPx: number;
  rootFontPx?: number;
  property?: string;
}): ClampResult {
  const root = input.rootFontPx && input.rootFontPx > 0 ? input.rootFontPx : 16;
  const property = input.property?.trim() || 'font-size';

  if (
    !Number.isFinite(input.minPx) ||
    !Number.isFinite(input.maxPx) ||
    !Number.isFinite(input.minViewportPx) ||
    !Number.isFinite(input.maxViewportPx)
  ) {
    return {
      ok: false,
      cssValue: '',
      declaration: '',
      slope: 0,
      interceptRem: 0,
      error: 'All dimensions must be valid numbers.',
    };
  }
  if (input.maxViewportPx <= input.minViewportPx) {
    return {
      ok: false,
      cssValue: '',
      declaration: '',
      slope: 0,
      interceptRem: 0,
      error: 'Maximum viewport width must be larger than minimum viewport width.',
    };
  }

  const minRem = input.minPx / root;
  const maxRem = input.maxPx / root;
  const minVpRem = input.minViewportPx / root;
  const maxVpRem = input.maxViewportPx / root;
  const slope = (maxRem - minRem) / (maxVpRem - minVpRem);
  const interceptRem = minRem - slope * minVpRem;
  const vwPart = slope * 100;

  const fmt = (n: number) => {
    const rounded = Number(n.toFixed(4));
    return (Object.is(rounded, -0) ? 0 : rounded).toString();
  };
  const interceptRounded = Number(interceptRem.toFixed(4));
  const cleanIntercept = Object.is(interceptRounded, -0) ? 0 : interceptRounded;
  const vwRounded = Number(vwPart.toFixed(4));
  const cleanVw = Object.is(vwRounded, -0) ? 0 : vwRounded;

  const interceptPart =
    cleanIntercept < 0 ? `-${fmt(Math.abs(cleanIntercept))}rem` : `${fmt(cleanIntercept)}rem`;
  const vwSign = cleanVw < 0 ? '-' : '+';
  const preferred = `${interceptPart} ${vwSign} ${fmt(Math.abs(cleanVw))}vw`;
  const lower = Math.min(minRem, maxRem);
  const upper = Math.max(minRem, maxRem);
  const cssValue = `clamp(${fmt(lower)}rem, ${preferred}, ${fmt(upper)}rem)`;

  return {
    ok: true,
    cssValue,
    declaration: `${property}: ${cssValue};`,
    slope: Number(slope.toFixed(4)),
    interceptRem: cleanIntercept,
  };
}

export interface UtmInput {
  baseUrl: string;
  source: string;
  medium: string;
  campaign: string;
  term?: string;
  content?: string;
  normalizeSlugs?: boolean;
}

export interface UtmResult {
  ok: boolean;
  url: string;
  warnings: string[];
  error?: string;
}

export function normalizeUtmSlug(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '_')
    .replace(/[^a-z0-9_-]/g, '');
}

export function buildUtmUrl(input: UtmInput): UtmResult {
  const warnings: string[] = [];
  const rawBase = input.baseUrl.trim();
  if (!rawBase) {
    return { ok: false, url: '', warnings, error: 'Enter a destination URL.' };
  }

  let parsed: URL;
  try {
    parsed = new URL(rawBase);
  } catch {
    return { ok: false, url: '', warnings, error: 'Enter a valid URL starting with https:// or http://.' };
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return { ok: false, url: '', warnings, error: 'Only http:// and https:// URLs are supported.' };
  }
  if (parsed.protocol === 'http:') {
    warnings.push('Using http:// instead of https:// is not recommended for live campaigns.');
  }

  const norm = (val: string) => (input.normalizeSlugs !== false ? normalizeUtmSlug(val) : val.trim());
  const source = norm(input.source);
  const medium = norm(input.medium);
  const campaign = norm(input.campaign);
  const term = input.term ? norm(input.term) : '';
  const content = input.content ? norm(input.content) : '';

  if (!source || !medium || !campaign) {
    return {
      ok: false,
      url: '',
      warnings,
      error: 'Source, medium, and campaign are all required.',
    };
  }

  parsed.searchParams.set('utm_source', source);
  parsed.searchParams.set('utm_medium', medium);
  parsed.searchParams.set('utm_campaign', campaign);
  if (term) parsed.searchParams.set('utm_term', term);
  else parsed.searchParams.delete('utm_term');
  if (content) parsed.searchParams.set('utm_content', content);
  else parsed.searchParams.delete('utm_content');

  return { ok: true, url: parsed.toString(), warnings };
}

export interface FunnelInput {
  spend: number;
  impressions: number;
  clicks: number;
  conversions: number;
  revenue: number;
  marginPercent: number;
}

export interface FunnelMetrics {
  ctrPercent: number | null;
  cpc: number | null;
  cvrPercent: number | null;
  cpa: number | null;
  cpm: number | null;
  aov: number | null;
  roas: number | null;
  grossProfit: number | null;
  breakEvenRoas: number | null;
}

export function calculateFunnelMetrics(input: FunnelInput): FunnelMetrics {
  const safeDiv = (num: number, den: number): number | null =>
    Number.isFinite(num) && Number.isFinite(den) && den > 0 ? num / den : null;

  const ctr = safeDiv(input.clicks, input.impressions);
  const cvr = safeDiv(input.conversions, input.clicks);
  const margin = input.marginPercent > 0 && input.marginPercent <= 100 ? input.marginPercent / 100 : null;
  const grossProfit =
    margin !== null && Number.isFinite(input.revenue) && Number.isFinite(input.spend)
      ? input.revenue * margin - input.spend
      : null;

  return {
    ctrPercent: ctr !== null ? ctr * 100 : null,
    cpc: safeDiv(input.spend, input.clicks),
    cvrPercent: cvr !== null ? cvr * 100 : null,
    cpa: safeDiv(input.spend, input.conversions),
    cpm: safeDiv(input.spend * 1000, input.impressions),
    aov: safeDiv(input.revenue, input.conversions),
    roas: safeDiv(input.revenue, input.spend),
    grossProfit,
    breakEvenRoas: margin !== null ? 1 / margin : null,
  };
}

export interface TypingMetrics {
  grossWpm: number;
  netWpm: number;
  accuracyPercent: number;
  correctChars: number;
  incorrectChars: number;
  totalTyped: number;
}

export function calculateTypingMetrics(
  targetText: string,
  typedText: string,
  elapsedSeconds: number
): TypingMetrics {
  const totalTyped = typedText.length;
  let correctChars = 0;
  for (let i = 0; i < totalTyped; i += 1) {
    if (i < targetText.length && typedText[i] === targetText[i]) {
      correctChars += 1;
    }
  }
  const incorrectChars = Math.max(0, totalTyped - correctChars);
  const minutes = Math.max(elapsedSeconds / 60, 1 / 60);
  const grossWpm = totalTyped > 0 ? Math.round(totalTyped / 5 / minutes) : 0;
  const netWpm = totalTyped > 0 ? Math.max(0, Math.round((correctChars / 5) / minutes)) : 0;
  const accuracyPercent = totalTyped > 0 ? Math.round((correctChars / totalTyped) * 1000) / 10 : 100;

  return {
    grossWpm,
    netWpm,
    accuracyPercent,
    correctChars,
    incorrectChars,
    totalTyped,
  };
}

const SPAM_TRIGGER_WORDS = [
  'free!!!',
  'act now',
  'urgent',
  '100% free',
  'guaranteed',
  'buy now',
  'click here',
  'winner',
  'risk-free',
  'limited time only',
  'cash bonus',
];

export interface SubjectCheckResult {
  charCount: number;
  status: 'empty' | 'short' | 'optimal' | 'long';
  allCapsRatio: number;
  spamMatches: string[];
  hasExcessivePunctuation: boolean;
}

export function analyzeEmailSubject(subject: string): SubjectCheckResult {
  const trimmed = subject.trim();
  const charCount = trimmed.length;
  let status: SubjectCheckResult['status'] = 'optimal';
  if (charCount === 0) status = 'empty';
  else if (charCount < 25) status = 'short';
  else if (charCount > 60) status = 'long';

  const letters = trimmed.replace(/[^a-zA-Z]/g, '');
  const upper = letters.replace(/[^A-Z]/g, '');
  const allCapsRatio = letters.length > 0 ? upper.length / letters.length : 0;

  const lower = trimmed.toLowerCase();
  const spamMatches = SPAM_TRIGGER_WORDS.filter((term) => lower.includes(term));
  const hasExcessivePunctuation = /[!?]{2,}/.test(trimmed);

  return {
    charCount,
    status,
    allCapsRatio,
    spamMatches,
    hasExcessivePunctuation,
  };
}

/**
 * Formats any persisted workspace_artifacts row into a StructuredReport using
 * `section.body` (the exact field read by exportEngine CSV/TXT/DOCX writers).
 */
export function artifactRowToStructuredReport(row: {
  title: string;
  artifact_type: string;
  locale: 'en' | 'bn';
  updated_at: string;
  payload: unknown;
}): StructuredReport {
  const payload =
    row.payload && typeof row.payload === 'object' && !Array.isArray(row.payload)
      ? (row.payload as Record<string, unknown>)
      : {};
  const generatedAt = row.updated_at.slice(0, 10);

  if (row.artifact_type === 'client_report' && Array.isArray(payload.sections)) {
    const sections: ReportSection[] = payload.sections
      .filter((s): s is Record<string, unknown> => Boolean(s) && typeof s === 'object')
      .map((s) => ({
        heading: typeof s.heading === 'string' && s.heading.trim() ? s.heading : 'Section',
        body:
          typeof s.content === 'string' && s.content.trim()
            ? s.content.trim()
            : typeof s.body === 'string' && s.body.trim()
              ? s.body.trim()
              : undefined,
        bullets: Array.isArray(s.bullets)
          ? s.bullets.filter((b): b is string => typeof b === 'string' && b.trim().length > 0)
          : undefined,
      }));
    return {
      title: row.title,
      clientName: typeof payload.clientName === 'string' && payload.clientName.trim() ? payload.clientName : undefined,
      preparedBy: typeof payload.preparedBy === 'string' && payload.preparedBy.trim() ? payload.preparedBy : undefined,
      generatedAt,
      locale: row.locale,
      executiveSummary:
        typeof payload.executiveSummary === 'string' && payload.executiveSummary.trim()
          ? payload.executiveSummary
          : undefined,
      sections,
    };
  }

  if (row.artifact_type === 'ai_copy' && Array.isArray(payload.items)) {
    const items = payload.items.filter(
      (entry): entry is Record<string, unknown> => Boolean(entry) && typeof entry === 'object'
    );
    const headers = items.length > 0 ? Object.keys(items[0] ?? {}) : ['Value'];
    return {
      title: row.title,
      generatedAt,
      locale: row.locale,
      executiveSummary: typeof payload.summary === 'string' ? payload.summary : undefined,
      sections: [
        {
          heading: typeof payload.mode === 'string' ? payload.mode : 'AI Copy',
          table: {
            headers,
            rows: items.map((item) => headers.map((k) => String(item[k] ?? ''))),
          },
        },
      ],
    };
  }

  if (row.artifact_type === 'seo_audit') {
    const sections: ReportSection[] = [];
    const isRecord = (v: unknown): v is Record<string, unknown> =>
      Boolean(v) && typeof v === 'object' && !Array.isArray(v);
    const metaSource = isRecord(payload.meta) ? payload.meta : payload;

    const metaLabels: ReadonlyArray<[string, string]> = [
      ['pageUrl', 'Page URL'],
      ['metaTitle', 'Meta Title'],
      ['metaDescription', 'Meta Description'],
      ['ogTitle', 'OG Title'],
      ['ogDescription', 'OG Description'],
      ['ogImageUrl', 'OG Image URL'],
      ['canonicalUrl', 'Canonical URL'],
      ['robots', 'Robots'],
    ];
    const metaFields = metaLabels
      .filter(([k]) => typeof metaSource[k] === 'string' && String(metaSource[k]).trim())
      .map(([k, label]) => [label, String(metaSource[k]).trim()]);
    if (metaFields.length > 0) {
      sections.push({
        heading: row.locale === 'bn' ? 'মেটা ও URL তথ্য' : 'Meta & URL Details',
        table: { headers: ['Field', 'Value'], rows: metaFields },
      });
    }

    const scoreSummaryRows: string[][] = [];
    let executiveSummary: string | undefined =
      typeof payload.notes === 'string' && payload.notes.trim() ? payload.notes.trim() : undefined;

    if (isRecord(payload.scores)) {
      const scoreLabels: ReadonlyArray<[string, string]> = [
        ['overall', row.locale === 'bn' ? 'সামগ্রিক স্কোর' : 'Overall Score'],
        ['page_audit', row.locale === 'bn' ? 'পেজ অডিট' : 'Page Audit'],
        ['cro', row.locale === 'bn' ? 'CRO চেকলিস্ট' : 'CRO Checklist'],
        ['technical', row.locale === 'bn' ? 'টেকনিক্যাল এসইও' : 'Technical SEO'],
      ];
      for (const [key, label] of scoreLabels) {
        const entry = payload.scores[key];
        if (isRecord(entry) && typeof entry.scorePercent === 'number') {
          const detail =
            typeof entry.passedCount === 'number' && typeof entry.applicableCount === 'number'
              ? `${entry.passedCount}/${entry.applicableCount} passed${
                  typeof entry.needsFixCount === 'number' ? `, ${entry.needsFixCount} needs fix` : ''
                }`
              : '';
          scoreSummaryRows.push([label, `${entry.scorePercent}%`, detail]);
        }
      }
      const overall = payload.scores.overall;
      if (!executiveSummary && isRecord(overall) && typeof overall.scorePercent === 'number') {
        const counts =
          typeof overall.passedCount === 'number' && typeof overall.applicableCount === 'number'
            ? ` (${overall.passedCount}/${overall.applicableCount} passed${
                typeof overall.needsFixCount === 'number'
                  ? `, ${overall.needsFixCount} needs fix`
                  : ''
              })`
            : '';
        executiveSummary =
          row.locale === 'bn'
            ? `সামগ্রিক স্কোর: ${overall.scorePercent}%${counts}`
            : `Overall score: ${overall.scorePercent}%${counts}`;
      }
    }

    if (scoreSummaryRows.length > 0) {
      sections.push({
        heading: row.locale === 'bn' ? 'অডিট স্কোর সারসংক্ষেপ' : 'Readiness Score Summary',
        table: { headers: ['Category', 'Score', 'Details'], rows: scoreSummaryRows },
      });
    } else if (typeof payload.overallScore === 'number') {
      sections.push({
        heading: row.locale === 'bn' ? 'রেডিনেস স্কোর' : 'Readiness Score',
        body: `Overall score: ${payload.overallScore}%`,
      });
      if (!executiveSummary) {
        executiveSummary = `Overall score: ${payload.overallScore}%`;
      }
    }

    // Legacy array checklist format
    if (Array.isArray(payload.checklist)) {
      const rows = payload.checklist
        .filter((item): item is Record<string, unknown> => isRecord(item))
        .map((item) => [
          String(item.label ?? item.id ?? 'Item'),
          String(item.status ?? ''),
          String(item.note ?? ''),
        ]);
      if (rows.length > 0) {
        sections.push({
          heading: row.locale === 'bn' ? 'অডিট চেকলিস্ট' : 'Audit Checklist',
          table: { headers: ['Item', 'Status', 'Notes'], rows },
        });
      }
    } else if (isRecord(payload.statuses) || isRecord(payload.notes)) {
      // Current SeoAuditView shape: statuses: Record<id, status>, notes: Record<id, string>
      const statusMap = isRecord(payload.statuses) ? payload.statuses : {};
      const notesMap = isRecord(payload.notes) ? payload.notes : {};
      const statusLabels: Record<string, string> =
        row.locale === 'bn'
          ? { pass: 'পাস', needs_fix: 'সংশোধন প্রয়োজন', pending: 'অপেক্ষমাণ', na: 'প্রযোজ্য নয়' }
          : { pass: 'Pass', needs_fix: 'Needs Fix', pending: 'Pending', na: 'N/A' };

      const knownIds = new Set(SEO_AUDIT_CHECKLIST.map((item) => item.id));
      const groupMeta: ReadonlyArray<{
        id: 'page_audit' | 'cro' | 'technical';
        heading: string;
      }> = [
        {
          id: 'page_audit',
          heading: row.locale === 'bn' ? 'পেজ অডিট চেকলিস্ট' : 'Page Audit Checklist',
        },
        {
          id: 'cro',
          heading: row.locale === 'bn' ? 'CRO চেকলিস্ট' : 'CRO Checklist',
        },
        {
          id: 'technical',
          heading: row.locale === 'bn' ? 'টেকনিক্যাল এসইও চেকলিস্ট' : 'Technical SEO Checklist',
        },
      ];

      const hasAnySavedEntry =
        Object.keys(statusMap).length > 0 ||
        Object.values(notesMap).some((v) => typeof v === 'string' && v.trim().length > 0);

      if (hasAnySavedEntry) {
        for (const group of groupMeta) {
          const items = SEO_AUDIT_CHECKLIST.filter((item) => item.group === group.id);
          const rows = items.map((item) => {
            const rawStatus = typeof statusMap[item.id] === 'string' ? String(statusMap[item.id]) : 'pending';
            const rawNote = typeof notesMap[item.id] === 'string' ? String(notesMap[item.id]).trim() : '';
            return [item.title[row.locale], statusLabels[rawStatus] ?? rawStatus, rawNote];
          });
          if (rows.length > 0) {
            sections.push({
              heading: group.heading,
              table: { headers: ['Check', 'Status', 'Notes'], rows },
            });
          }
        }

        const customIds = Array.from(
          new Set([...Object.keys(statusMap), ...Object.keys(notesMap)])
        ).filter((id) => !knownIds.has(id));
        if (customIds.length > 0) {
          sections.push({
            heading: row.locale === 'bn' ? 'অতিরিক্ত চেক আইটেম' : 'Additional Checklist Items',
            table: {
              headers: ['Check', 'Status', 'Notes'],
              rows: customIds.map((id) => {
                const rawStatus = typeof statusMap[id] === 'string' ? String(statusMap[id]) : 'pending';
                const rawNote = typeof notesMap[id] === 'string' ? String(notesMap[id]).trim() : '';
                return [id, statusLabels[rawStatus] ?? rawStatus, rawNote];
              }),
            },
          });
        }
      }
    }

    if (sections.length === 0) {
      const scalarRows = Object.entries(payload)
        .filter(([, v]) => typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean')
        .map(([k, v]) => [k, String(v)]);
      sections.push({
        heading: row.locale === 'bn' ? 'এসইও অডিট' : 'SEO Audit',
        table: {
          headers: ['Field', 'Value'],
          rows:
            scalarRows.length > 0
              ? scalarRows
              : [[row.locale === 'bn' ? 'অবস্থা' : 'Status', row.locale === 'bn' ? 'কোনো চেকলিস্ট ডেটা সংরক্ষিত নেই' : 'No audit items recorded']],
        },
      });
    }
    return {
      title: row.title,
      clientName:
        typeof payload.clientName === 'string' && payload.clientName.trim()
          ? payload.clientName.trim()
          : undefined,
      generatedAt,
      locale: row.locale,
      executiveSummary,
      sections,
    };
  }

  if (row.artifact_type === 'woo_catalog' && Array.isArray(payload.rows)) {
    const productRows = payload.rows.filter(
      (entry): entry is Record<string, unknown> => Boolean(entry) && typeof entry === 'object'
    );
    const headers = ['sku', 'name', 'type', 'regularPrice', 'salePrice', 'categories', 'stock'];
    return {
      title: row.title,
      generatedAt,
      locale: row.locale,
      sections: [
        {
          heading: 'WooCommerce Product Catalog',
          table: {
            headers: ['SKU', 'Name', 'Type', 'Regular Price', 'Sale Price', 'Categories', 'Stock'],
            rows: productRows.map((p) => headers.map((h) => String(p[h] ?? ''))),
          },
        },
      ],
    };
  }

  const flatRows = Object.entries(payload).map(([k, v]) => [
    k,
    typeof v === 'string' ? v : JSON.stringify(v),
  ]);
  return {
    title: row.title,
    generatedAt,
    locale: row.locale,
    sections: [
      {
        heading: row.artifact_type,
        table: {
          headers: ['Field', 'Value'],
          rows: flatRows.length > 0 ? flatRows : [['data', '{}']],
        },
      },
    ],
  };
}
