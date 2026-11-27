import { normalizeRustCacheKey } from '../src/utils/codeCacheKey.ts';
import {
  executeWithLocalRustc,
  isLocalRustcEnabled,
  resolveRustEdition,
  type LocalRustcResult,
  type SupportedRustEdition,
} from './localRustc.ts';
import { AsyncSemaphore } from './rateLimit.ts';

const RUST_PLAYGROUND_URL = 'https://play.rust-lang.org/execute';
const MAX_EXEC_CACHE = 100;
const EXEC_CACHE_TTL_MS = 30 * 60 * 1000; // 30 minutes
export const MAX_CACHED_OUTPUT_CHARS = 32_768;

const TRANSIENT_HTTP_STATUSES = new Set([429, 502, 503, 504]);
const PLAYGROUND_CIRCUIT_THRESHOLD = 3;
const PLAYGROUND_CIRCUIT_COOLDOWN_MS = 30_000;

export function clampPlaygroundOutput(
  text: string,
  maxChars = MAX_CACHED_OUTPUT_CHARS
): string {
  if (text.length <= maxChars) return text;
  return `${text.slice(0, maxChars)}\n... [output truncated]`;
}

/**
 * Parses an HTTP `Retry-After` header (delta-seconds or HTTP-date) into a safe
 * retry delay clamped between 250 ms and `maxMs` (default 4 000 ms).
 */
export function parseRetryAfterMs(
  headerValue: string | null | undefined,
  now = Date.now(),
  maxMs = 4_000
): number | null {
  if (!headerValue) return null;
  const trimmed = headerValue.trim();
  if (!trimmed) return null;

  if (/^\d+$/.test(trimmed)) {
    const seconds = Number(trimmed);
    if (Number.isFinite(seconds) && seconds >= 0) {
      return Math.min(maxMs, Math.max(250, seconds * 1000));
    }
  }

  const parsedDate = Date.parse(trimmed);
  if (Number.isFinite(parsedDate)) {
    const delta = parsedDate - now;
    if (delta > 0) {
      return Math.min(maxMs, Math.max(250, delta));
    }
  }

  return null;
}

export type RustExecutionBackend = 'local-rustc' | 'rust-playground';

export interface CachedExecution {
  success: boolean;
  stdout: string;
  stderr: string;
  edition: SupportedRustEdition;
  backend: RustExecutionBackend;
  storedAt: number;
}

export type ExecOutcome =
  | {
      ok: true;
      success: boolean;
      stdout: string;
      stderr: string;
      cached: boolean;
      edition?: SupportedRustEdition;
      backend?: RustExecutionBackend;
    }
  | {
      ok: false;
      error: string;
    };

interface CoalescedExecJob {
  promise: Promise<ExecOutcome>;
  controller: AbortController;
  activeWaiters: number;
}

const execCache = new Map<string, CachedExecution>();
const execInFlight = new Map<string, CoalescedExecJob>();
// Cap outbound Rust Playground concurrency to 4, prioritizing interactive runs and bounding warm-up queue memory
const playgroundSemaphore = new AsyncSemaphore(4, { maxLowQueue: 8 });

// Consecutive-failure circuit breaker protecting play.rust-lang.org during outages
let playgroundConsecutiveFailures = 0;
let playgroundCooldownUntil = 0;

export function isPlaygroundCoolingDown(now = Date.now()): boolean {
  if (!playgroundCooldownUntil) return false;
  if (now >= playgroundCooldownUntil) {
    playgroundCooldownUntil = 0;
    return false;
  }
  return true;
}

function recordPlaygroundFailure(now = Date.now(), retryAfterMs?: number | null): void {
  playgroundConsecutiveFailures++;
  if (playgroundConsecutiveFailures >= PLAYGROUND_CIRCUIT_THRESHOLD) {
    const cooldown = Math.max(PLAYGROUND_CIRCUIT_COOLDOWN_MS, retryAfterMs ?? 0);
    playgroundCooldownUntil = now + cooldown;
    playgroundConsecutiveFailures = 0;
  }
}

function recordPlaygroundSuccess(): void {
  playgroundConsecutiveFailures = 0;
  playgroundCooldownUntil = 0;
}

export function resetPlaygroundCircuitForTests(): void {
  playgroundConsecutiveFailures = 0;
  playgroundCooldownUntil = 0;
}

export function getPlaygroundSemaphoreCounts(): { active: number; queued: number } {
  return {
    active: playgroundSemaphore.getActiveCount(),
    queued: playgroundSemaphore.getQueuedCount(),
  };
}

export function clearExecCacheForTests(): void {
  execCache.clear();
  resetPlaygroundCircuitForTests();
}

export function pruneExpiredExecCache(now = Date.now()): number {
  let removed = 0;
  for (const [key, entry] of execCache) {
    if (now - entry.storedAt > EXEC_CACHE_TTL_MS) {
      execCache.delete(key);
      removed++;
    }
  }
  return removed;
}

// Proactive low-overhead TTL sweep so idle servers release expired cache buffers
const execSweepTimer = setInterval(() => {
  pruneExpiredExecCache();
}, 5 * 60 * 1000);
execSweepTimer.unref();

export function buildExecCacheKey(
  code: string,
  edition: SupportedRustEdition = resolveRustEdition()
): string {
  return `${edition}|${normalizeRustCacheKey(code)}`;
}

export function hasCachedOrInFlightExec(
  code: string,
  edition: SupportedRustEdition = resolveRustEdition()
): boolean {
  const key = buildExecCacheKey(code, edition);
  const hit = execCache.get(key);
  if (hit && Date.now() - hit.storedAt <= EXEC_CACHE_TTL_MS) {
    return true;
  }
  return execInFlight.has(key);
}

function getCachedExec(cacheKey: string): CachedExecution | null {
  const hit = execCache.get(cacheKey);
  if (!hit) return null;
  if (Date.now() - hit.storedAt > EXEC_CACHE_TTL_MS) {
    execCache.delete(cacheKey);
    return null;
  }
  // Refresh LRU recency
  execCache.delete(cacheKey);
  execCache.set(cacheKey, hit);
  return hit;
}

function setCachedExec(cacheKey: string, result: Omit<CachedExecution, 'storedAt'>): void {
  if (execCache.has(cacheKey)) execCache.delete(cacheKey);
  execCache.set(cacheKey, { ...result, storedAt: Date.now() });
  if (execCache.size > MAX_EXEC_CACHE) {
    const oldestKey = execCache.keys().next().value;
    if (oldestKey !== undefined) execCache.delete(oldestKey);
  }
}

function delayMs(ms: number, signal?: AbortSignal): Promise<void> {
  if (signal?.aborted) return Promise.resolve();
  return new Promise((resolve) => {
    const onAbort = () => {
      clearTimeout(timer);
      resolve();
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

function waitForCoalescedExec(
  job: CoalescedExecJob,
  callerSignal?: AbortSignal
): Promise<ExecOutcome> {
  if (callerSignal?.aborted) {
    return Promise.resolve({ ok: false, error: 'Request canceled by client.' });
  }

  job.activeWaiters++;

  if (!callerSignal) {
    return job.promise.finally(() => {
      job.activeWaiters = Math.max(0, job.activeWaiters - 1);
    });
  }

  return new Promise<ExecOutcome>((resolve) => {
    let settled = false;

    const onAbort = () => {
      if (settled) return;
      settled = true;
      job.activeWaiters = Math.max(0, job.activeWaiters - 1);
      // Only abort upstream fetch & semaphore slot when ALL listeners have disconnected
      if (job.activeWaiters === 0) {
        job.controller.abort();
      }
      resolve({ ok: false, error: 'Request canceled by client.' });
    };

    callerSignal.addEventListener('abort', onAbort, { once: true });

    job.promise.then((outcome) => {
      if (settled) return;
      settled = true;
      callerSignal.removeEventListener('abort', onAbort);
      job.activeWaiters = Math.max(0, job.activeWaiters - 1);
      resolve(outcome);
    });
  });
}

export type LocalRustcExecutor = (
  code: string,
  options?: {
    edition?: SupportedRustEdition;
    compileTimeoutMs?: number;
    runTimeoutMs?: number;
    signal?: AbortSignal;
  }
) => Promise<LocalRustcResult>;

export async function executeOnRustPlayground(
  code: string,
  timeoutMs = 15_000,
  priority: 'high' | 'low' = 'high',
  callerSignal?: AbortSignal,
  fetchImpl: typeof fetch = globalThis.fetch,
  localExecImpl?: LocalRustcExecutor
): Promise<ExecOutcome> {
  if (callerSignal?.aborted) {
    return { ok: false, error: 'Request canceled by client.' };
  }

  const edition = resolveRustEdition();
  const cacheKey = buildExecCacheKey(code, edition);
  const hit = getCachedExec(cacheKey);
  if (hit) {
    return {
      ok: true,
      success: hit.success,
      stdout: hit.stdout,
      stderr: hit.stderr,
      cached: true,
      edition: hit.edition,
      backend: hit.backend,
    };
  }

  // Never hammer play.rust-lang.org with background warmers during an active outage cooldown
  // (skipped when opt-in local rustc is active).
  const shouldTryLocal =
    Boolean(localExecImpl) || (isLocalRustcEnabled() && fetchImpl === globalThis.fetch);
  const coolingDown = isPlaygroundCoolingDown();
  if (!shouldTryLocal && coolingDown && priority === 'low') {
    return {
      ok: false,
      error: 'Rust Playground warm-up paused briefly while upstream recovers.',
    };
  }

  // Reference-counted coalescing: duplicate callers share one outbound fetch;
  // upstream aborts and frees its semaphore slot only when EVERY caller cancels.
  const existing = execInFlight.get(cacheKey);
  if (existing) {
    return waitForCoalescedExec(existing, callerSignal);
  }

  const controller = new AbortController();
  const sharedSignal = controller.signal;
  const deadline = Date.now() + timeoutMs;
  // During cooldown, allow 1 fast probe for interactive runs instead of 2 retries
  const maxAttempts = priority === 'high' && !coolingDown ? 2 : 1;

  const job: CoalescedExecJob = {
    controller,
    activeWaiters: 0,
    promise: undefined as unknown as Promise<ExecOutcome>,
  };

  job.promise = (async (): Promise<ExecOutcome> => {
    let release: (() => void) | null = null;
    try {
      const waitRemaining = deadline - Date.now();
      if (waitRemaining <= 500) {
        return {
          ok: false,
          error: `Rust Playground API timed out after ${Math.round(timeoutMs / 1000)} seconds. Please try again.`,
        };
      }

      const acquireSignal = AbortSignal.any([
        sharedSignal,
        AbortSignal.timeout(waitRemaining),
      ]);
      try {
        release = await playgroundSemaphore.acquire(priority, acquireSignal);
      } catch (err) {
        if (err instanceof Error && err.message === 'LOW_QUEUE_SATURATED') {
          return {
            ok: false,
            error: 'Rust Playground warm-up queue is busy; skipping background warm-up.',
          };
        }
        return sharedSignal.aborted
          ? { ok: false, error: 'Request canceled by client.' }
          : {
              ok: false,
              error: `Rust Playground API timed out after ${Math.round(timeoutMs / 1000)} seconds. Please try again.`,
            };
      }

      if (shouldTryLocal) {
        const localRunner = localExecImpl ?? executeWithLocalRustc;
        const remainingForLocal = Math.max(1_000, deadline - Date.now());
        try {
          const localRes = await localRunner(code, {
            edition,
            compileTimeoutMs: Math.min(10_000, remainingForLocal),
            runTimeoutMs: Math.min(4_000, remainingForLocal),
            signal: sharedSignal,
          });
          if (localRes.available) {
            const normalized = {
              success: localRes.success,
              stdout: clampPlaygroundOutput(localRes.stdout),
              stderr: clampPlaygroundOutput(localRes.stderr),
              edition,
              backend: 'local-rustc' as const,
            };
            if (!localRes.timedOut) {
              setCachedExec(cacheKey, normalized);
            }
            return { ok: true, ...normalized, cached: false };
          }
          // Local rustc unavailable (e.g. ENOENT, unsafe host op, or OS DLL crash) -> fall through to play.rust-lang.org
          if (coolingDown && priority === 'low') {
            return {
              ok: false,
              error: 'Rust Playground warm-up paused briefly while upstream recovers.',
            };
          }
        } catch (err) {
          if (sharedSignal.aborted || (err instanceof Error && err.name === 'AbortError')) {
            return { ok: false, error: 'Request canceled by client.' };
          }
          // Unexpected local runner error -> fall through cleanly to play.rust-lang.org
        }
      }

      let lastFailure: ExecOutcome = {
        ok: false,
        error: 'Failed to reach Rust Playground API.',
      };

      for (let attempt = 0; attempt < maxAttempts; attempt++) {
        if (sharedSignal.aborted) {
          return { ok: false, error: 'Request canceled by client.' };
        }
        const remainingMs = deadline - Date.now();
        if (remainingMs <= 500) {
          return {
            ok: false,
            error: `Rust Playground API timed out after ${Math.round(timeoutMs / 1000)} seconds. Please try again.`,
          };
        }

        try {
          const attemptSignal = AbortSignal.any([
            sharedSignal,
            AbortSignal.timeout(remainingMs),
          ]);
          const upstream = await fetchImpl(RUST_PLAYGROUND_URL, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Accept: 'application/json',
            },
            body: JSON.stringify({
              channel: 'stable',
              mode: 'debug',
              edition,
              crateType: 'bin',
              tests: false,
              code,
              backtrace: false,
            }),
            signal: attemptSignal,
          });

          if (!upstream.ok) {
            const text = await upstream.text().catch(() => '');
            const retryAfterHeader = upstream.headers?.get?.('retry-after');
            const retryAfterMs = parseRetryAfterMs(retryAfterHeader);
            lastFailure = {
              ok: false,
              error: `Rust Playground API returned HTTP ${upstream.status}${text ? `: ${text.slice(0, 200)}` : ''}`,
            };
            if (TRANSIENT_HTTP_STATUSES.has(upstream.status)) {
              recordPlaygroundFailure(Date.now(), retryAfterMs);
              if (attempt + 1 < maxAttempts) {
                const backoff = retryAfterMs ?? 350 + Math.floor(Math.random() * 250);
                if (!sharedSignal.aborted && deadline - Date.now() > backoff + 1000) {
                  await delayMs(backoff, sharedSignal);
                  if (sharedSignal.aborted) {
                    return { ok: false, error: 'Request canceled by client.' };
                  }
                  continue;
                }
              }
            }
            return lastFailure;
          }

          const rawBody = await upstream.text();
          let data: {
            success?: boolean;
            stdout?: string;
            stderr?: string;
          } | null = null;
          try {
            const parsed = JSON.parse(rawBody) as unknown;
            if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
              data = parsed as { success?: boolean; stdout?: string; stderr?: string };
            }
          } catch {
            data = null;
          }

          if (!data) {
            recordPlaygroundFailure(Date.now());
            lastFailure = {
              ok: false,
              error: 'Rust Playground API temporarily returned a non-JSON response. Please retry in a moment.',
            };
            if (attempt + 1 < maxAttempts) {
              const backoff = 350 + Math.floor(Math.random() * 250);
              if (!sharedSignal.aborted && deadline - Date.now() > backoff + 1000) {
                await delayMs(backoff, sharedSignal);
                if (sharedSignal.aborted) {
                  return { ok: false, error: 'Request canceled by client.' };
                }
                continue;
              }
            }
            return lastFailure;
          }

          const normalized = {
            success: Boolean(data.success),
            stdout: typeof data.stdout === 'string' ? clampPlaygroundOutput(data.stdout) : '',
            stderr: typeof data.stderr === 'string' ? clampPlaygroundOutput(data.stderr) : '',
            edition,
            backend: 'rust-playground' as const,
          };
          recordPlaygroundSuccess();
          setCachedExec(cacheKey, normalized);
          return { ok: true, ...normalized, cached: false };
        } catch (err) {
          if (sharedSignal.aborted) {
            return { ok: false, error: 'Request canceled by client.' };
          }
          recordPlaygroundFailure();
          const isTimeout = err instanceof Error && err.name === 'TimeoutError';
          lastFailure = {
            ok: false,
            error: isTimeout
              ? `Rust Playground API timed out after ${Math.round(timeoutMs / 1000)} seconds. Please try again.`
              : err instanceof Error
                ? `Failed to reach Rust Playground API: ${err.message}`
                : 'Failed to reach Rust Playground API.',
          };
          if (!isTimeout && attempt + 1 < maxAttempts && deadline - Date.now() > 2000) {
            await delayMs(400, sharedSignal);
            if (sharedSignal.aborted) {
              return { ok: false, error: 'Request canceled by client.' };
            }
            continue;
          }
          return lastFailure;
        }
      }

      return lastFailure;
    } finally {
      release?.();
      if (execInFlight.get(cacheKey) === job) {
        execInFlight.delete(cacheKey);
      }
    }
  })();

  execInFlight.set(cacheKey, job);
  return waitForCoalescedExec(job, callerSignal);
}

