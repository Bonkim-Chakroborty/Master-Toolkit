export type SupportedEmailOtpType =
  | 'signup'
  | 'invite'
  | 'magiclink'
  | 'recovery'
  | 'email_change'
  | 'email';

const VALID_OTP_TYPES = new Set<SupportedEmailOtpType>([
  'signup',
  'invite',
  'magiclink',
  'recovery',
  'email_change',
  'email',
]);

export type ParsedAuthCallback =
  | { kind: 'none' }
  | {
      kind: 'error';
      error: string | null;
      errorCode: string | null;
      errorDescription: string | null;
    }
  | {
      kind: 'pkce_code';
      code: string;
      type: string | null;
    }
  | {
      kind: 'token_hash';
      tokenHash: string;
      type: SupportedEmailOtpType;
    }
  | {
      kind: 'implicit_session';
      accessToken: string;
      refreshToken: string;
      type: string | null;
    };

export const STABLE_EMAIL_CALLBACK_ORIGIN =
  'https://ais-pre-yq5egzdqwegha6ez3vo4hk-1026565223094.asia-east1.run.app';

export const STABLE_EMAIL_CALLBACK_URL = `${STABLE_EMAIL_CALLBACK_ORIGIN}/auth/callback`;

/**
 * Detects AI Studio embedded preview, auth-bridge, and private ais-dev proxy hosts
 * that must never be used as Supabase email confirmation redirect destinations.
 */
export function isAiStudioPreviewHost(hostname: string): boolean {
  const host = hostname.trim().toLowerCase();
  if (!host) return false;
  if (
    host === 'aistudio.google.com' ||
    host.endsWith('.aistudio.google.com') ||
    host === 'makersuite.google.com' ||
    host.endsWith('.makersuite.google.com') ||
    host.endsWith('.googleusercontent.com') ||
    host.endsWith('.usercontent.goog')
  ) {
    return true;
  }
  return /^ais-dev-[a-z0-9-]+(\.[a-z0-9-]+)*\.run\.app$/i.test(host);
}

function isLocalLoopbackOrigin(parsed: URL): boolean {
  return (
    parsed.protocol === 'http:' &&
    (parsed.hostname === 'localhost' ||
      parsed.hostname === '127.0.0.1' ||
      parsed.hostname === '[::1]')
  );
}

/**
 * Builds a validated callback URL (${origin}/auth/callback) for Supabase Auth emails.
 * Allows non-preview HTTPS origins and local development HTTP loopback hosts only.
 */
export function buildEmailCallbackUrl(origin: string): string | null {
  const trimmed = origin.trim();
  if (!trimmed) return null;

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  if (parsed.pathname.includes('applet-auth-bridge') || isAiStudioPreviewHost(parsed.hostname)) {
    return null;
  }

  const isHttps = parsed.protocol === 'https:';
  const isLocalHttp = isLocalLoopbackOrigin(parsed);

  if (!isHttps && !isLocalHttp) {
    return null;
  }

  return `${parsed.origin}/auth/callback`;
}

/**
 * Resolves the emailRedirectTo destination for Supabase signup and resend requests.
 * Uses an explicitly configured non-preview public origin (e.g. VITE_PUBLIC_APP_URL on Vercel)
 * when provided; otherwise uses local loopback on localhost or the stable PRE callback URL.
 */
export function resolveEmailRedirectUrl(
  currentOrigin?: string | null,
  configuredOrigin?: string | null
): string {
  const configuredCallback = configuredOrigin ? buildEmailCallbackUrl(configuredOrigin) : null;
  if (configuredCallback) {
    return configuredCallback;
  }

  const trimmed = currentOrigin?.trim() ?? '';
  if (!trimmed) {
    return STABLE_EMAIL_CALLBACK_URL;
  }

  try {
    const parsed = new URL(trimmed);
    if (isLocalLoopbackOrigin(parsed) && !parsed.pathname.includes('applet-auth-bridge')) {
      return `${parsed.origin}/auth/callback`;
    }
  } catch {
    return STABLE_EMAIL_CALLBACK_URL;
  }

  return STABLE_EMAIL_CALLBACK_URL;
}

function parseFragmentParams(hash: string): URLSearchParams {
  const raw = hash.startsWith('#') ? hash.slice(1) : hash;
  // Ignore pure anchor fragments with no key=value pairs
  if (!raw || !raw.includes('=')) {
    return new URLSearchParams();
  }
  return new URLSearchParams(raw);
}

/**
 * Parses Supabase Auth confirmation / callback parameters from both query string
 * and hash fragment without modifying browser history.
 */
export function parseAuthCallback(href: string): ParsedAuthCallback {
  let parsed: URL;
  try {
    parsed = new URL(href);
  } catch {
    return { kind: 'none' };
  }

  const query = parsed.searchParams;
  const fragment = parseFragmentParams(parsed.hash);

  const error = query.get('error') ?? fragment.get('error');
  const errorCode = query.get('error_code') ?? fragment.get('error_code');
  const errorDescription =
    query.get('error_description') ?? fragment.get('error_description');

  if (error || errorCode || errorDescription) {
    return {
      kind: 'error',
      error: error?.trim() || null,
      errorCode: errorCode?.trim() || null,
      errorDescription: errorDescription?.trim() || null,
    };
  }

  const tokenHash = (query.get('token_hash') ?? fragment.get('token_hash') ?? '').trim();
  const rawType = (query.get('type') ?? fragment.get('type') ?? '').trim().toLowerCase();

  if (tokenHash) {
    const normalizedType: SupportedEmailOtpType = VALID_OTP_TYPES.has(
      rawType as SupportedEmailOtpType
    )
      ? (rawType as SupportedEmailOtpType)
      : 'signup';
    return {
      kind: 'token_hash',
      tokenHash,
      type: normalizedType,
    };
  }

  const code = (query.get('code') ?? '').trim();
  if (code) {
    return {
      kind: 'pkce_code',
      code,
      type: rawType || null,
    };
  }

  const accessToken = (fragment.get('access_token') ?? '').trim();
  const refreshToken = (fragment.get('refresh_token') ?? '').trim();
  if (accessToken && refreshToken) {
    return {
      kind: 'implicit_session',
      accessToken,
      refreshToken,
      type: rawType || null,
    };
  }

  return { kind: 'none' };
}

/**
 * Generates a short non-reversible deduplication key (FNV-1a 32-bit hex) so raw
 * tokens or authorization codes are not retained in deduplication caches.
 */
export function buildCallbackSignature(parsed: ParsedAuthCallback): string {
  let raw: string = parsed.kind;
  if (parsed.kind === 'pkce_code') {
    raw = `pkce:${parsed.code}:${parsed.type ?? ''}`;
  } else if (parsed.kind === 'token_hash') {
    raw = `otp:${parsed.tokenHash}:${parsed.type}`;
  } else if (parsed.kind === 'implicit_session') {
    raw = `imp:${parsed.accessToken.slice(-16)}:${parsed.refreshToken.slice(-16)}`;
  } else if (parsed.kind === 'error') {
    raw = `err:${parsed.error ?? ''}:${parsed.errorCode ?? ''}:${parsed.errorDescription ?? ''}`;
  }

  let hash = 0x811c9dc5;
  for (let i = 0; i < raw.length; i++) {
    hash ^= raw.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return `${parsed.kind}:${(hash >>> 0).toString(16)}`;
}

export function isExpiredOrUsedAuthError(
  errorCode: string | null | undefined,
  errorDescription: string | null | undefined
): boolean {
  const combined = `${errorCode ?? ''} ${errorDescription ?? ''}`.toLowerCase();
  return /otp_expired|expired|invalid|already.*(used|confirmed)|token.*not found|used/i.test(
    combined
  );
}

export function isPkceVerifierMissingError(message: string | null | undefined): boolean {
  return /code verifier|both auth code and code verifier/i.test(message ?? '');
}

export function isEmailNotConfirmedError(message: string | null | undefined): boolean {
  return /email not confirmed|confirm your email/i.test(message ?? '');
}

export function isUserEmailConfirmed(
  user: { email_confirmed_at?: string | null; confirmed_at?: string | null } | null | undefined
): boolean {
  if (!user) return false;
  return Boolean(user.email_confirmed_at || user.confirmed_at);
}
