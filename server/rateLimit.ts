import type { Request, Response, NextFunction } from 'express';

interface SlidingCounterBucket {
  windowStart: number;
  prevCount: number;
  currCount: number;
}

export interface RateLimitDecision {
  allowed: boolean;
  retryAfterSec?: number;
  limit?: number;
  remaining?: number;
  resetEpochSec?: number;
}

/**
 * Pluggable storage boundary for sliding-window rate limiting.
 * Defaults to `InMemorySlidingWindowStore` for single-node/local runs;
 * swap in a Redis/Upstash adapter to share quota state across horizontal replicas.
 */
export interface RateLimitStore {
  consume(
    key: string,
    nowMs: number,
    windowMs: number,
    maxRequests: number
  ): RateLimitDecision | Promise<RateLimitDecision>;
}

export class InMemorySlidingWindowStore implements RateLimitStore {
  private readonly buckets = new Map<string, SlidingCounterBucket>();
  private readonly maxBuckets: number;

  constructor(windowMs: number, maxBuckets = 2000) {
    this.maxBuckets = maxBuckets;
    // Periodic cleanup to keep memory bounded
    const cleanup = setInterval(() => {
      const now = Date.now();
      for (const [ip, bucket] of this.buckets) {
        if (now - bucket.windowStart >= windowMs * 2) {
          this.buckets.delete(ip);
        }
      }
    }, Math.max(30_000, windowMs));
    cleanup.unref?.();
  }

  consume(key: string, nowMs: number, windowMs: number, maxRequests: number): RateLimitDecision {
    const safeWindowMs = Math.max(50, windowMs);
    const safeMaxRequests = Math.max(1, Math.floor(maxRequests));
    const currentWindowStart = Math.floor(nowMs / safeWindowMs) * safeWindowMs;
    const elapsedInWindow = nowMs - currentWindowStart;
    const resetEpochSec = Math.ceil((currentWindowStart + safeWindowMs) / 1000);

    let bucket = this.buckets.get(key);
    if (!bucket) {
      bucket = { windowStart: currentWindowStart, prevCount: 0, currCount: 0 };
    } else if (bucket.windowStart !== currentWindowStart) {
      const windowsPassed = Math.floor((currentWindowStart - bucket.windowStart) / safeWindowMs);
      bucket = {
        windowStart: currentWindowStart,
        prevCount: windowsPassed === 1 ? bucket.currCount : 0,
        currCount: 0,
      };
    }

    const prevWeight = Math.max(0, (safeWindowMs - elapsedInWindow) / safeWindowMs);
    const effectiveCount = bucket.currCount + bucket.prevCount * prevWeight;

    if (effectiveCount >= safeMaxRequests) {
      // Refresh LRU order on rejected requests too so blocked IPs cannot be evicted early
      if (this.buckets.has(key)) {
        this.buckets.delete(key);
        this.buckets.set(key, bucket);
      }
      let waitMs = safeWindowMs - elapsedInWindow;
      if (bucket.currCount < safeMaxRequests && bucket.prevCount > 0) {
        // Earliest time when weighted previous-window contribution drops below threshold
        const allowedPrevWeight = (safeMaxRequests - bucket.currCount) / bucket.prevCount;
        const neededElapsed = safeWindowMs * (1 - allowedPrevWeight);
        waitMs = Math.max(0, neededElapsed - elapsedInWindow);
      }
      return {
        allowed: false,
        retryAfterSec: Math.max(1, Math.ceil(waitMs / 1000)),
        limit: safeMaxRequests,
        remaining: 0,
        resetEpochSec,
      };
    }

    bucket.currCount += 1;
    const nextEffective = bucket.currCount + bucket.prevCount * prevWeight;
    const remaining = Math.max(0, Math.floor(safeMaxRequests - nextEffective));

    // Refresh LRU order and enforce hard bucket cap to block IP-spray memory exhaustion
    if (this.buckets.has(key)) {
      this.buckets.delete(key);
    }
    this.buckets.set(key, bucket);
    while (this.buckets.size > this.maxBuckets) {
      const oldestKey = this.buckets.keys().next().value;
      if (oldestKey === undefined) break;
      this.buckets.delete(oldestKey);
    }
    return {
      allowed: true,
      limit: safeMaxRequests,
      remaining,
      resetEpochSec,
    };
  }
}

/**
 * O(1)-time, O(1)-memory per-IP sliding-window counter rate limiter (zero external dependencies).
 * Accepts static limits OR live dynamic resolvers (`() => number`) so quotas scale automatically
 * under circuit-breaker or concurrency pressure, and emits standard `X-RateLimit-*` headers.
 */
export function createRateLimiter(options: {
  windowMs: number | (() => number);
  maxRequests: number | (() => number);
  message: string;
  maxBuckets?: number;
  store?: RateLimitStore;
}) {
  const { message, maxBuckets = 2000 } = options;
  const resolveWindowMs =
    typeof options.windowMs === 'function' ? options.windowMs : () => options.windowMs as number;
  const resolveMaxRequests =
    typeof options.maxRequests === 'function'
      ? options.maxRequests
      : () => options.maxRequests as number;
  const initialWindowMs = Math.max(50, resolveWindowMs());
  const store = options.store ?? new InMemorySlidingWindowStore(initialWindowMs, maxBuckets);

  return (req: Request, res: Response, next: NextFunction): void => {
    // Rely on Express's req.ip (respects `app.set('trust proxy', 1)`) instead of raw spoofable X-Forwarded-For
    const ip = req.ip || req.socket?.remoteAddress || 'unknown';
    const liveWindowMs = Math.max(50, resolveWindowMs());
    const liveMaxRequests = Math.max(1, Math.floor(resolveMaxRequests()));
    const result = store.consume(ip, Date.now(), liveWindowMs, liveMaxRequests);

    const finalize = (decision: RateLimitDecision) => {
      if (typeof decision.limit === 'number') {
        res.setHeader('X-RateLimit-Limit', String(decision.limit));
      }
      if (typeof decision.remaining === 'number') {
        res.setHeader('X-RateLimit-Remaining', String(decision.remaining));
      }
      if (typeof decision.resetEpochSec === 'number') {
        res.setHeader('X-RateLimit-Reset', String(decision.resetEpochSec));
      }
      if (!decision.allowed) {
        res.setHeader('Retry-After', String(decision.retryAfterSec ?? 1));
        res.status(429).json({ error: message });
        return;
      }
      next();
    };

    if (result instanceof Promise) {
      result.then(finalize).catch(() => next());
    } else {
      finalize(result);
    }
  };
}

/**
 * Priority-aware AsyncSemaphore so interactive user runs jump ahead of background warmers
 * while capping total concurrent upstream requests and bounding low-priority queue memory.
 */
export class AsyncSemaphore {
  private active = 0;
  private readonly highQueue: Array<() => void> = [];
  private readonly lowQueue: Array<() => void> = [];
  private readonly limit: number;
  private readonly maxLowQueue: number;

  constructor(limit: number, options?: { maxLowQueue?: number }) {
    this.limit = Math.max(1, limit);
    this.maxLowQueue = options?.maxLowQueue ?? Number.POSITIVE_INFINITY;
  }

  getActiveCount(): number {
    return this.active;
  }

  getQueuedCount(): number {
    return this.highQueue.length + this.lowQueue.length;
  }

  getLowQueuedCount(): number {
    return this.lowQueue.length;
  }

  async acquire(priority: 'high' | 'low' = 'high', signal?: AbortSignal): Promise<() => void> {
    if (signal?.aborted) {
      throw new Error('CLIENT_ABORTED');
    }

    if (this.active < this.limit) {
      this.active++;
      return this.createRelease();
    }

    if (priority === 'low' && this.lowQueue.length >= this.maxLowQueue) {
      throw new Error('LOW_QUEUE_SATURATED');
    }

    await new Promise<void>((resolve, reject) => {
      const queue = priority === 'high' ? this.highQueue : this.lowQueue;
      let settled = false;

      const onAbort = () => {
        if (settled) return;
        settled = true;
        const idx = queue.indexOf(grant);
        if (idx !== -1) queue.splice(idx, 1);
        reject(new Error('CLIENT_ABORTED'));
      };

      const grant = () => {
        if (settled) return;
        settled = true;
        if (signal) signal.removeEventListener('abort', onAbort);
        resolve();
      };

      if (signal) {
        signal.addEventListener('abort', onAbort, { once: true });
      }
      queue.push(grant);
    });

    return this.createRelease();
  }

  private createRelease(): () => void {
    let released = false;
    return () => {
      if (released) return;
      released = true;
      const next = this.highQueue.shift() ?? this.lowQueue.shift();
      if (next) {
        // Direct permit handoff: active count stays unchanged with zero microtask gap
        next();
      } else {
        this.active = Math.max(0, this.active - 1);
      }
    };
  }
}
