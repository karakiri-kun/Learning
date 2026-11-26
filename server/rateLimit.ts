import type { Request, Response, NextFunction } from 'express';

interface SlidingCounterBucket {
  windowStart: number;
  prevCount: number;
  currCount: number;
}

/**
 * O(1)-time, O(1)-memory per-IP sliding-window counter rate limiter (zero external dependencies).
 * Uses the standard weighted two-window approximation (previous window overlap + current window)
 * so each IP stores 3 numbers instead of allocating/filtering a timestamp array on every request.
 * Protects Gemini quota and Rust Playground from accidental loops or rapid-fire spam.
 */
export function createRateLimiter(options: {
  windowMs: number;
  maxRequests: number;
  message: string;
  maxBuckets?: number;
}) {
  const { windowMs, maxRequests, message, maxBuckets = 2000 } = options;
  const buckets = new Map<string, SlidingCounterBucket>();

  // Periodic cleanup to keep memory bounded
  const cleanup = setInterval(() => {
    const now = Date.now();
    for (const [ip, bucket] of buckets) {
      if (now - bucket.windowStart >= windowMs * 2) {
        buckets.delete(ip);
      }
    }
  }, Math.max(30_000, windowMs));
  cleanup.unref?.();

  return (req: Request, res: Response, next: NextFunction): void => {
    // Rely on Express's req.ip (respects `app.set('trust proxy', 1)`) instead of raw spoofable X-Forwarded-For
    const ip = req.ip || req.socket?.remoteAddress || 'unknown';
    const now = Date.now();
    const currentWindowStart = Math.floor(now / windowMs) * windowMs;
    const elapsedInWindow = now - currentWindowStart;

    let bucket = buckets.get(ip);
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
      let waitMs = windowMs - elapsedInWindow;
      if (bucket.currCount < maxRequests && bucket.prevCount > 0) {
        // Earliest time when weighted previous-window contribution drops below threshold
        const allowedPrevWeight = (maxRequests - bucket.currCount) / bucket.prevCount;
        const neededElapsed = windowMs * (1 - allowedPrevWeight);
        waitMs = Math.max(0, neededElapsed - elapsedInWindow);
      }
      const retryAfterSec = Math.max(1, Math.ceil(waitMs / 1000));
      res.setHeader('Retry-After', String(retryAfterSec));
      res.status(429).json({ error: message });
      return;
    }

    bucket.currCount += 1;
    // Refresh LRU order and enforce hard bucket cap to block IP-spray memory exhaustion
    if (buckets.has(ip)) {
      buckets.delete(ip);
    }
    buckets.set(ip, bucket);
    while (buckets.size > maxBuckets) {
      const oldestKey = buckets.keys().next().value;
      if (oldestKey === undefined) break;
      buckets.delete(oldestKey);
    }
    next();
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
