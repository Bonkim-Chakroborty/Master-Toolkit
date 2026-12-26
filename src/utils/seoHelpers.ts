import type { AuditChecklistItem, AuditItemStatus } from '../data/auditChecklists';

export interface MetaPreviewInput {
  pageUrl: string;
  metaTitle: string;
  metaDescription: string;
  ogTitle: string;
  ogDescription: string;
  ogImageUrl: string;
  canonicalUrl: string;
  robots: 'index, follow' | 'noindex, follow' | 'index, nofollow' | 'noindex, nofollow';
}

export interface LengthAssessment {
  length: number;
  status: 'empty' | 'short' | 'good' | 'long';
  idealMin: number;
  idealMax: number;
}

export function assessLength(value: string, idealMin: number, idealMax: number): LengthAssessment {
  const length = value.trim().length;
  if (length === 0) return { length, status: 'empty', idealMin, idealMax };
  if (length < idealMin) return { length, status: 'short', idealMin, idealMax };
  if (length > idealMax) return { length, status: 'long', idealMin, idealMax };
  return { length, status: 'good', idealMin, idealMax };
}

export function validateHttpUrl(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function escapeHtmlAttribute(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}

export function extractDisplayDomain(url: string): string {
  const safe = validateHttpUrl(url);
  if (!safe) return 'example.com';
  try {
    return new URL(safe).hostname.replace(/^www\./i, '');
  } catch {
    return 'example.com';
  }
}

export function buildMetaHtmlSnippet(input: MetaPreviewInput): string {
  const lines: string[] = [];
  const title = input.metaTitle.trim();
  const description = input.metaDescription.trim();
  const ogTitle = (input.ogTitle || title).trim();
  const ogDescription = (input.ogDescription || description).trim();
  const safeCanonical = validateHttpUrl(input.canonicalUrl || input.pageUrl);
  const safeOgImage = validateHttpUrl(input.ogImageUrl);

  if (title) {
    lines.push(`<title>${escapeHtmlAttribute(title)}</title>`);
  }
  if (description) {
    lines.push(`<meta name="description" content="${escapeHtmlAttribute(description)}" />`);
  }
  lines.push(`<meta name="robots" content="${escapeHtmlAttribute(input.robots)}" />`);
  if (safeCanonical) {
    lines.push(`<link rel="canonical" href="${escapeHtmlAttribute(safeCanonical)}" />`);
  }

  lines.push('<meta property="og:type" content="website" />');
  if (ogTitle) {
    lines.push(`<meta property="og:title" content="${escapeHtmlAttribute(ogTitle)}" />`);
  }
  if (ogDescription) {
    lines.push(`<meta property="og:description" content="${escapeHtmlAttribute(ogDescription)}" />`);
  }
  if (safeCanonical) {
    lines.push(`<meta property="og:url" content="${escapeHtmlAttribute(safeCanonical)}" />`);
  }
  if (safeOgImage) {
    lines.push(`<meta property="og:image" content="${escapeHtmlAttribute(safeOgImage)}" />`);
  }

  lines.push('<meta name="twitter:card" content="summary_large_image" />');
  if (ogTitle) {
    lines.push(`<meta name="twitter:title" content="${escapeHtmlAttribute(ogTitle)}" />`);
  }
  if (ogDescription) {
    lines.push(`<meta name="twitter:description" content="${escapeHtmlAttribute(ogDescription)}" />`);
  }
  if (safeOgImage) {
    lines.push(`<meta name="twitter:image" content="${escapeHtmlAttribute(safeOgImage)}" />`);
  }

  return lines.join('\n');
}

export function calculateChecklistScore(
  items: readonly AuditChecklistItem[],
  statuses: Readonly<Record<string, AuditItemStatus>>
): {
  scorePercent: number;
  passedCount: number;
  needsFixCount: number;
  pendingCount: number;
  applicableCount: number;
} {
  let earnedWeight = 0;
  let totalWeight = 0;
  let passedCount = 0;
  let needsFixCount = 0;
  let pendingCount = 0;
  let applicableCount = 0;

  for (const item of items) {
    const status = statuses[item.id] ?? 'pending';
    if (status === 'na') continue;
    applicableCount += 1;
    totalWeight += item.weight;
    if (status === 'pass') {
      passedCount += 1;
      earnedWeight += item.weight;
    } else if (status === 'needs_fix') {
      needsFixCount += 1;
    } else {
      pendingCount += 1;
    }
  }

  const scorePercent = totalWeight > 0 ? Math.round((earnedWeight / totalWeight) * 100) : 0;
  return { scorePercent, passedCount, needsFixCount, pendingCount, applicableCount };
}
