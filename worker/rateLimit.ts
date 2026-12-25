export interface WorkerRateLimitOptions {
  windowMs: number;
  maxRequests: number;
  maxKeys?: number;
}

export interface WorkerRateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  retryAfterSeconds: number;
}

interface BucketEntry {
  windowStart: number;
  count: number;
  prevCount: number;
}

/**
 * Lightweight O(1) in-isolate sliding-window rate limiter for Cloudflare Workers.
 * Uses a bounded Map with oldest-entry eviction so memory stays strictly capped per isolate.
 */
export function createWorkerRateLimiter(options: WorkerRateLimitOptions) {
  const windowMs = Math.max(1_000, options.windowMs);
  const maxRequests = Math.max(1, options.maxRequests);
  const maxKeys = Math.max(64, options.maxKeys ?? 2_048);
  const buckets = new Map<string, BucketEntry>();

  return {
    check(key: string, now = Date.now()): WorkerRateLimitResult {
      const normalizedKey = key.trim() || 'unknown';
      const currentWindowStart = Math.floor(now / windowMs) * windowMs;
      let entry = buckets.get(normalizedKey);

      if (!entry) {
        if (buckets.size >= maxKeys) {
          const oldestKey = buckets.keys().next().value;
          if (oldestKey !== undefined) {
            buckets.delete(oldestKey);
          }
        }
        entry = { windowStart: currentWindowStart, count: 0, prevCount: 0 };
        buckets.set(normalizedKey, entry);
      } else {
        const windowsElapsed = Math.floor((currentWindowStart - entry.windowStart) / windowMs);
        if (windowsElapsed === 1) {
          entry.prevCount = entry.count;
          entry.count = 0;
          entry.windowStart = currentWindowStart;
        } else if (windowsElapsed > 1) {
          entry.prevCount = 0;
          entry.count = 0;
          entry.windowStart = currentWindowStart;
        }
      }

      const elapsedInWindow = now - entry.windowStart;
      const prevWeight = Math.max(0, 1 - elapsedInWindow / windowMs);
      const estimated = entry.count + entry.prevCount * prevWeight;

      if (estimated >= maxRequests) {
        const retryAfterSeconds = Math.max(1, Math.ceil((windowMs - elapsedInWindow) / 1000));
        return {
          allowed: false,
          limit: maxRequests,
          remaining: 0,
          retryAfterSeconds,
        };
      }

      entry.count += 1;
      const remaining = Math.max(0, Math.floor(maxRequests - (estimated + 1)));
      return {
        allowed: true,
        limit: maxRequests,
        remaining,
        retryAfterSeconds: 0,
      };
    },
  };
}
