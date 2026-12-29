import { getActiveSessionAccessToken } from './artifacts';

export interface ApiResult<T> {
  ok: boolean;
  data?: T;
  error?: string;
  code?: string;
  proposalFile?: string;
}

export async function callApi<T>(
  path: string,
  options: { method?: 'GET' | 'POST' | 'PATCH' | 'DELETE'; body?: unknown; requireAuth?: boolean } = {}
): Promise<ApiResult<T>> {
  const token = await getActiveSessionAccessToken();
  if (options.requireAuth !== false && !token) {
    return {
      ok: false,
      error: 'Sign in required to sync with Supabase.',
      code: 'AUTH_REQUIRED',
    };
  }
  try {
    const res = await fetch(path, {
      method: options.method ?? 'GET',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });
    const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    if (!res.ok) {
      return {
        ok: false,
        error: String(json.error ?? `Request failed (${res.status}).`),
        code: typeof json.code === 'string' ? json.code : undefined,
        proposalFile: typeof json.proposalFile === 'string' ? json.proposalFile : undefined,
      };
    }
    return { ok: true, data: json as T };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Network request failed.',
      code: 'NETWORK_ERROR',
    };
  }
}

export function fetchPublicValidatorUrl(url: string, kind: 'robots' | 'sitemap') {
  return callApi<{
    ok: boolean;
    finalUrl: string;
    status: number;
    contentType: string;
    body: string;
    truncated: boolean;
  }>('/api/validators/fetch-url', {
    method: 'POST',
    body: { url, kind },
  });
}

export function checkMetaGraphApiStatus() {
  return callApi<{ configured: boolean; mode: string; message: string }>(
    '/api/validators/meta-page-status',
    { method: 'GET', requireAuth: false }
  );
}
