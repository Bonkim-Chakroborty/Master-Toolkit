import { Router, type Request, type Response } from 'express';
import dns from 'node:dns/promises';
import net from 'node:net';
import { z } from 'zod';
import { requireWorkspaceRole } from '../lib/supabaseAuth.ts';
import { validatorUserRateLimiter } from '../lib/rateLimit.ts';
import { ALL_WORKSPACE_ROLES } from '../../src/utils/rolePolicy.ts';

const fetchSchema = z.object({
  url: z.string().url().max(600),
  kind: z.enum(['robots', 'sitemap']),
});

const MAX_RESPONSE_BYTES = 512 * 1024;
const MAX_REDIRECTS = 3;
const FETCH_TIMEOUT_MS = 5000;

/**
 * Checks whether an IPv4/IPv6 address belongs to a private, loopback,
 * link-local, carrier-grade NAT, multicast, or metadata range (SSRF defense).
 */
export function isBlockedIpAddress(ip: string): boolean {
  const normalized = ip.trim().toLowerCase();
  if (!normalized) return true;

  // Handle IPv4-mapped IPv6 addresses (dotted-quad like ::ffff:127.0.0.1 and hex forms like ::ffff:7f00:1)
  const mappedPrefix = '::ffff:';
  if (normalized.startsWith(mappedPrefix)) {
    const v4 = normalized.slice(mappedPrefix.length);
    if (net.isIPv4(v4)) return isBlockedIpAddress(v4);
    // Block hex-encoded or non-standard IPv4-mapped forms outright to prevent SSRF bypass
    return true;
  }

  if (net.isIPv4(normalized)) {
    const parts = normalized.split('.').map(Number);
    if (parts.length !== 4 || parts.some((p) => Number.isNaN(p) || p < 0 || p > 255)) {
      return true;
    }
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true; // link-local & cloud metadata
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
    if (a >= 224) return true; // multicast & reserved
    return false;
  }

  if (net.isIPv6(normalized)) {
    if (normalized === '::' || normalized === '::1') return true;
    if (normalized.startsWith('fc') || normalized.startsWith('fd')) return true; // ULA
    if (normalized.startsWith('fe8') || normalized.startsWith('fe9') || normalized.startsWith('fea') || normalized.startsWith('feb')) {
      return true; // link-local
    }
    if (normalized.startsWith('ff')) return true; // multicast
    if (normalized.startsWith('64:ff9b:') || normalized.startsWith('2002:')) {
      return true; // NAT64 / 6to4 IPv4-embedded ranges
    }
    if (normalized.includes(':ffff:')) {
      return true; // expanded IPv4-mapped IPv6 forms (e.g. 0:0:0:0:0:ffff:7f00:1)
    }
    return false;
  }

  return true;
}

async function assertSafePublicUrl(rawUrl: string): Promise<URL> {
  const parsed = new URL(rawUrl);
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Only http:// and https:// URLs are allowed.');
  }
  const host = parsed.hostname.toLowerCase();
  if (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  ) {
    throw new Error('Local or internal hostnames are blocked.');
  }

  if (net.isIP(host)) {
    if (isBlockedIpAddress(host)) {
      throw new Error('Private or reserved IP addresses are blocked.');
    }
    return parsed;
  }

  const records = await dns.lookup(host, { all: true, verbatim: true });
  if (!records.length) {
    throw new Error('Could not resolve hostname.');
  }
  for (const record of records) {
    if (isBlockedIpAddress(record.address)) {
      throw new Error('Resolved address is private or reserved and cannot be fetched.');
    }
  }
  return parsed;
}

async function fetchPublicTextSafely(rawUrl: string, kind: 'robots' | 'sitemap') {
  let currentUrl = rawUrl;
  let redirects = 0;

  while (redirects <= MAX_REDIRECTS) {
    const safeUrl = await assertSafePublicUrl(currentUrl);
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

    try {
      const response = await fetch(safeUrl.toString(), {
        method: 'GET',
        redirect: 'manual',
        signal: controller.signal,
        headers: {
          'User-Agent': 'MasterToolkit-Validator/1.0 (+read-only)',
          Accept: kind === 'robots' ? 'text/plain,*/*;q=0.5' : 'application/xml,text/xml,*/*;q=0.5',
        },
      });

      if (response.status >= 300 && response.status < 400) {
        const location = response.headers.get('location');
        if (!location) {
          throw new Error('Redirect response did not specify a Location header.');
        }
        redirects += 1;
        currentUrl = new URL(location, safeUrl).toString();
        continue;
      }

      if (!response.ok) {
        throw new Error(`Remote server returned HTTP ${response.status}.`);
      }

      const contentType = (response.headers.get('content-type') || '').toLowerCase();
      const allowed =
        kind === 'robots'
          ? contentType.includes('text/plain') || contentType === '' || contentType.includes('octet-stream')
          : contentType.includes('xml') || contentType.includes('text/plain') || contentType === '';
      if (!allowed) {
        throw new Error(`Unsupported content-type "${contentType}" for ${kind} validation.`);
      }

      const reader = response.body?.getReader();
      if (!reader) {
        const text = (await response.text()).slice(0, MAX_RESPONSE_BYTES);
        return { finalUrl: safeUrl.toString(), status: response.status, contentType, body: text, truncated: false };
      }

      const chunks: Uint8Array[] = [];
      let totalBytes = 0;
      let truncated = false;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (!value) continue;
        totalBytes += value.byteLength;
        if (totalBytes > MAX_RESPONSE_BYTES) {
          const allowedLen = value.byteLength - (totalBytes - MAX_RESPONSE_BYTES);
          if (allowedLen > 0) chunks.push(value.slice(0, allowedLen));
          truncated = true;
          await reader.cancel();
          break;
        }
        chunks.push(value);
      }

      const merged = new Uint8Array(Math.min(totalBytes, MAX_RESPONSE_BYTES));
      let offset = 0;
      for (const c of chunks) {
        merged.set(c, offset);
        offset += c.byteLength;
      }
      const decoder = new TextDecoder('utf-8', { fatal: false });
      return {
        finalUrl: safeUrl.toString(),
        status: response.status,
        contentType,
        body: decoder.decode(merged),
        truncated,
      };
    } finally {
      clearTimeout(timeout);
    }
  }

  throw new Error('Too many redirects.');
}

export function createValidatorRouter(): Router {
  const router = Router();

  router.post(
    '/fetch-url',
    requireWorkspaceRole(ALL_WORKSPACE_ROLES),
    async (req: Request, res: Response) => {
      const userId = req.workspaceUser?.userId || req.ip || 'anonymous';
      const limit = validatorUserRateLimiter.check(userId);
      if (!limit.allowed) {
        res.setHeader('Retry-After', String(limit.retryAfterSeconds));
        res.status(429).json({
          error: `Too many fetch requests. Retry in ${limit.retryAfterSeconds} seconds.`,
          code: 'RATE_LIMITED',
        });
        return;
      }
      const parsed = fetchSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid URL or validator kind.', code: 'VALIDATION_ERROR' });
        return;
      }
      try {
        const result = await fetchPublicTextSafely(parsed.data.url, parsed.data.kind);
        res.json({ ok: true, ...result });
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unable to fetch remote URL.';
        const blocked = /blocked|private|reserved|local|only http/i.test(msg);
        res.status(blocked ? 403 : 502).json({
          error: msg,
          code: blocked ? 'SSRF_BLOCKED' : 'FETCH_FAILED',
        });
      }
    }
  );

  router.get('/meta-page-status', (_req: Request, res: Response) => {
    const tokenConfigured = Boolean((process.env.META_GRAPH_ACCESS_TOKEN || '').trim());
    res.json({
      configured: tokenConfigured,
      mode: tokenConfigured ? 'graph_api_available' : 'manual_only',
      message: tokenConfigured
        ? 'Official Meta Graph API credentials are configured server-side.'
        : 'Official Meta Graph API credentials are not configured. Use manual audit mode; no Facebook data is scraped or fabricated.',
    });
  });

  return router;
}
