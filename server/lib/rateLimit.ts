export interface RateLimitDecision {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

export class SlidingWindowRateLimiter {
  private readonly buckets = new Map<string, number[]>();
  private readonly maxRequests: number;
  private readonly windowMs: number;
  private lastPruneAt = Date.now();

  constructor(maxRequests: number, windowMs: number) {
    this.maxRequests = maxRequests;
    this.windowMs = windowMs;
  }

  check(key: string): RateLimitDecision {
    const now = Date.now();
    this.maybePrune(now);

    const cutoff = now - this.windowMs;
    const recent = (this.buckets.get(key) ?? []).filter((ts) => ts > cutoff);

    if (recent.length >= this.maxRequests) {
      const oldest = recent[0] ?? now;
      const retryAfterMs = Math.max(1000, oldest + this.windowMs - now);
      this.buckets.set(key, recent);
      return {
        allowed: false,
        remaining: 0,
        retryAfterSeconds: Math.ceil(retryAfterMs / 1000),
      };
    }

    recent.push(now);
    this.buckets.set(key, recent);
    return {
      allowed: true,
      remaining: Math.max(0, this.maxRequests - recent.length),
      retryAfterSeconds: 0,
    };
  }

  private maybePrune(now: number): void {
    if (now - this.lastPruneAt < this.windowMs) return;
    this.lastPruneAt = now;
    const cutoff = now - this.windowMs;
    for (const [key, timestamps] of this.buckets.entries()) {
      const valid = timestamps.filter((ts) => ts > cutoff);
      if (valid.length === 0) {
        this.buckets.delete(key);
      } else {
        this.buckets.set(key, valid);
      }
    }
  }
}

// 15 AI generation requests per minute per verified user
export const aiUserRateLimiter = new SlidingWindowRateLimiter(15, 60_000);

// 20 Supabase verification probes per minute per IP to prevent abuse on free tier
export const verifyIpRateLimiter = new SlidingWindowRateLimiter(20, 60_000);

// 20 remote validator fetch requests per minute per verified user
export const validatorUserRateLimiter = new SlidingWindowRateLimiter(20, 60_000);

// 30 public certificate verification lookups per minute per IP
export const certVerifyIpRateLimiter = new SlidingWindowRateLimiter(30, 60_000);
