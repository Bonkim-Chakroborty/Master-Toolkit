import type { WorkspaceViewId } from '../types/navigation';

/**
 * Dual pathname + hash view routing:
 * - Direct pathname URLs (e.g. /tools/seo-brief) open the requested view reliably
 *   on load, refresh, Back, and Forward.
 * - Existing #/ hash URLs remain supported for backwards compatibility and
 *   sandboxed iframe fallback.
 * - Supabase auth callback / recovery hashes are preserved untouched.
 */
export const VIEW_TO_PATH: Record<WorkspaceViewId, string> = {
  dashboard: '/',
  web_dev: '/tracks/web-dev',
  marketing: '/tracks/marketing',
  training: '/tracks/training',
  ai_copy: '/tools/ai-copy',
  seo_audit: '/tools/seo-audit',
  seo_brief: '/tools/seo-brief',
  woocommerce: '/tools/woocommerce',
  exports: '/exports',
  roles: '/roles',
  roadmap: '/roadmap',
  settings: '/settings',
  json_formatter: '/tools/json-formatter',
  breakpoint_lab: '/tools/breakpoint-lab',
  api_registry: '/tools/api-registry',
  web_vitals: '/tools/web-vitals',
  utm_builder: '/tools/utm-builder',
  email_sequence: '/tools/email-sequence',
  roas_calc: '/tools/roas-calculator',
  shortcut_handbook: '/tools/shortcuts',
  typing_lab: '/tools/typing-lab',
  formula_studio: '/tools/formula-studio',
  fundamentals_syllabus: '/tools/fundamentals-syllabus',
  quiz_builder: '/tools/quiz-builder',
  snippet_hub: '/tools/snippet-hub',
  live_preview: '/tools/live-preview',
  robots_validator: '/tools/robots-validator',
  sitemap_validator: '/tools/sitemap-validator',
  schema_generator: '/tools/schema-generator',
  css_grid_gen: '/tools/css-grid-generator',
  flexbox_gen: '/tools/flexbox-generator',
  fb_page_audit: '/tools/facebook-page-audit',
  landing_cro: '/tools/landing-page-cro',
  attendance_tracker: '/tools/attendance-tracker',
  homework_tracker: '/tools/homework-tracker',
  certificate_generator: '/tools/certificate-generator',
  admit_card_generator: '/tools/admit-card-generator',
  marksheet_generator: '/tools/marksheet-generator',
  batch_manager: '/tools/batch-cohort-manager',
  attachment_log: '/tools/industrial-attachment-log',
};

const PATH_TO_VIEW = new Map<string, WorkspaceViewId>();
for (const [viewId, path] of Object.entries(VIEW_TO_PATH) as Array<[WorkspaceViewId, string]>) {
  PATH_TO_VIEW.set(path, viewId);
}

// Convenient aliases for direct links
PATH_TO_VIEW.set('/seo-brief', 'seo_brief');
PATH_TO_VIEW.set('/api-registry', 'api_registry');
PATH_TO_VIEW.set('/shortcuts', 'shortcut_handbook');
PATH_TO_VIEW.set('/dashboard', 'dashboard');

export function normalizeRoutePath(rawHashOrPath: string): string {
  const withoutHash = rawHashOrPath.replace(/^#/, '');
  // Ignore Supabase auth callback hashes (e.g. access_token=..., type=recovery)
  if (/^(?:\/)?(?:access_token|refresh_token|error|type)=/i.test(withoutHash)) {
    return '';
  }
  const pathOnly = withoutHash.split('?')[0].trim();
  if (!pathOnly || pathOnly === '/') return '/';
  const withLeading = pathOnly.startsWith('/') ? pathOnly : `/${pathOnly}`;
  return withLeading.replace(/\/+$/, '') || '/';
}

export function isAuthCallbackHash(hash: string): boolean {
  return /(?:^#|&|\?)(?:access_token|refresh_token|error|type)=/i.test(hash);
}

export function parseViewFromHash(hash: string): WorkspaceViewId | null {
  if (!hash) return null;
  const normalized = normalizeRoutePath(hash);
  if (!normalized) return null;
  return PATH_TO_VIEW.get(normalized) ?? null;
}

export function parseViewFromPath(pathname: string): WorkspaceViewId | null {
  if (!pathname) return null;
  const normalized = normalizeRoutePath(pathname);
  if (!normalized) return null;
  return PATH_TO_VIEW.get(normalized) ?? null;
}

/**
 * Resolves the active view from both window.location.hash and window.location.pathname.
 * Priority:
 * 1. Explicit hash route (e.g. #/tools/seo-brief) if valid — preserves legacy links.
 * 2. Direct pathname route (e.g. /tools/seo-brief) — even during auth callback hashes.
 * 3. Safe fallback to 'dashboard' for unknown paths.
 */
export function resolveViewFromLocation(location: {
  pathname: string;
  hash: string;
}): WorkspaceViewId {
  const hashView = parseViewFromHash(location.hash);
  if (hashView) return hashView;
  const pathView = parseViewFromPath(location.pathname);
  if (pathView) return pathView;
  return 'dashboard';
}

export function buildPathForView(view: WorkspaceViewId): string {
  return VIEW_TO_PATH[view] ?? '/';
}

export function buildHashForView(view: WorkspaceViewId): string {
  const path = VIEW_TO_PATH[view] ?? '/';
  return `#${path}`;
}

export function isAuthRecoveryHash(hash: string): boolean {
  return /(?:^#|&|\?)type=recovery(?:&|$)/i.test(hash);
}
