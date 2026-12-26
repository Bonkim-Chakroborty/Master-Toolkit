export type SupabaseUrlShape =
  | 'supabase_cloud'
  | 'dashboard_url_mistake'
  | 'invalid';

export interface SupabaseUrlInspection {
  normalizedUrl: string | null;
  isValid: boolean;
  urlShape: SupabaseUrlShape;
  strippedRestSuffix: boolean;
}

const SUPABASE_PROJECT_HOSTNAME_RE = /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.supabase\.(?:co|in)$/i;
const TRAILING_REST_PATH_RE = /\/rest\/v1$/i;

/**
 * Validates that a hostname is a Supabase project host (e.g. <ref>.supabase.co).
 * Rejects bare supabase.co, dashboard URLs, IP literals, localhost, and spoofed suffixes.
 */
export function isValidSupabaseHostname(hostname: string): boolean {
  const normalizedHost = hostname.trim().toLowerCase();
  return SUPABASE_PROJECT_HOSTNAME_RE.test(normalizedHost);
}

/**
 * Parses, validates, and normalizes a Supabase project URL.
 * - Requires HTTPS with no credentials, port override, query string, or fragment.
 * - Validates a strict Supabase project hostname (*.supabase.co / *.supabase.in).
 * - Safely strips trailing slashes and a single trailing /rest/v1 suffix.
 * - Rejects any other non-empty path segment.
 */
export function inspectSupabaseUrl(raw: string | undefined | null): SupabaseUrlInspection {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) {
    return {
      normalizedUrl: null,
      isValid: false,
      urlShape: 'invalid',
      strippedRestSuffix: false,
    };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return {
      normalizedUrl: null,
      isValid: false,
      urlShape: 'invalid',
      strippedRestSuffix: false,
    };
  }

  const hostLower = parsed.hostname.toLowerCase();
  if (hostLower.includes('supabase.com') && parsed.pathname.includes('/dashboard')) {
    return {
      normalizedUrl: null,
      isValid: false,
      urlShape: 'dashboard_url_mistake',
      strippedRestSuffix: false,
    };
  }

  if (
    parsed.protocol !== 'https:' ||
    parsed.username !== '' ||
    parsed.password !== '' ||
    parsed.port !== '' ||
    parsed.search !== '' ||
    parsed.hash !== '' ||
    !isValidSupabaseHostname(hostLower)
  ) {
    return {
      normalizedUrl: null,
      isValid: false,
      urlShape: 'invalid',
      strippedRestSuffix: false,
    };
  }

  const withoutTrailingSlashes = parsed.pathname.replace(/\/+$/, '');
  const strippedRestSuffix = TRAILING_REST_PATH_RE.test(withoutTrailingSlashes);
  const cleanedPath = withoutTrailingSlashes
    .replace(TRAILING_REST_PATH_RE, '')
    .replace(/\/+$/, '');

  if (cleanedPath !== '') {
    return {
      normalizedUrl: null,
      isValid: false,
      urlShape: 'invalid',
      strippedRestSuffix: false,
    };
  }

  return {
    normalizedUrl: parsed.origin,
    isValid: true,
    urlShape: 'supabase_cloud',
    strippedRestSuffix,
  };
}

/**
 * Returns the normalized HTTPS Supabase project origin (without /rest/v1 or trailing slashes),
 * or null if the input is missing or invalid.
 */
export function normalizeSupabaseUrl(raw: string | undefined | null): string | null {
  return inspectSupabaseUrl(raw).normalizedUrl;
}
