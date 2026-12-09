import type { Request, Response, NextFunction } from 'express';

interface SlidingCounterBucket {
  windowStart: number;
  prevCount: number;
  currCount: number;
}

export interface RateLimitDecision {
  allowed: boolean;
  retryAfterSec?: number;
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
    const currentWindowStart = Math.floor(nowMs / windowMs) * windowMs;
    const elapsedInWindow = nowMs - currentWindowStart;

    let bucket = this.buckets.get(key);
    if (!bucket) {
      bucket = { windowStart: currentWindowStart, prevCount: 0, currCount: 0 };
    } else if (bucket.windowStart !== currentWindowStart) {
      const windowsPassed = Math.floor((currentWindowStart - bucket.windowStart) / windowMs);
      bucket = {
        windowStart: currentWindowStart,
        prevCount: windowsPassed === 1 ? bucket.currCount : 0,
        currCount: 0,
      };
    }

    const prevWeight = Math.max(0, (windowMs - elapsedInWindow) / windowMs);
    const effectiveCount = bucket.currCount + bucket.prevCount * prevWeight;

    if (effectiveCount >= maxRequests) {
      // Refresh LRU order on rejected requests too so blocked IPs cannot be evicted early
      if (this.buckets.has(key)) {
        this.buckets.delete(key);
        this.buckets.set(key, bucket);
      }
      let waitMs = windowMs - elapsedInWindow;
      if (bucket.currCount < maxRequests && bucket.prevCount > 0) {
        // Earliest time when weighted previous-window contribution drops below threshold
        const allowedPrevWeight = (maxRequests - bucket.currCount) / bucket.prevCount;
        const neededElapsed = windowMs * (1 - allowedPrevWeight);
        waitMs = Math.max(0, neededElapsed - elapsedInWindow);
      }
      return {
        allowed: false,
        retryAfterSec: Math.max(1, Math.ceil(waitMs / 1000)),
      };
    }

    bucket.currCount += 1;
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
    return { allowed: true };
  }
}

/**
 * O(1)-time, O(1)-memory per-IP sliding-window counter rate limiter (zero external dependencies).
 * Accepts an optional external `RateLimitStore` (e.g. Redis/Upstash) for multi-instance deployments.
 */
export function createRateLimiter(options: {
  windowMs: number;
  maxRequests: number;
  message: string;
  maxBuckets?: number;
  store?: RateLimitStore;
}) {
  const { windowMs, maxRequests, message, maxBuckets = 2000 } = options;
  const store = options.store ?? new InMemorySlidingWindowStore(windowMs, maxBuckets);

  return (req: Request, res: Response, next: NextFunction): void => {
    // Rely on Express's req.ip (respects `app.set('trust proxy', 1)`) instead of raw spoofable X-Forwarded-For
    const ip = req.ip || req.socket?.remoteAddress || 'unknown';
    const result = store.consume(ip, Date.now(), windowMs, maxRequests);

    const finalize = (decision: RateLimitDecision) => {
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
