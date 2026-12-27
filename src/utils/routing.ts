import type { WorkspaceViewId } from '../types/navigation';

/**
 * Lightweight hash-based view routing so browser refresh, Back/Forward, and direct
 * deep links work reliably inside both standard hosts and sandboxed iframes
 * without interfering with static asset paths.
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

export function parseViewFromHash(hash: string): WorkspaceViewId | null {
  const normalized = normalizeRoutePath(hash);
  if (!normalized) return null;
  return PATH_TO_VIEW.get(normalized) ?? null;
}

export function buildHashForView(view: WorkspaceViewId): string {
  const path = VIEW_TO_PATH[view] ?? '/';
  return `#${path}`;
}

export function isAuthRecoveryHash(hash: string): boolean {
  return /(?:^#|&|\?)type=recovery(?:&|$)/i.test(hash);
}
