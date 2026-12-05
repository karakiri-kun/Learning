import type { SupportedRustEdition } from './localRustc.ts';

export type RustExecutionBackend = 'local-rustc' | 'rust-playground';

export interface CachedExecution {
  success: boolean;
  stdout: string;
  stderr: string;
  edition: SupportedRustEdition;
  backend: RustExecutionBackend;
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

export interface CoalescedExecJob {
  promise: Promise<ExecOutcome>;
  controller: AbortController;
  activeWaiters: number;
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

export function delayMs(ms: number, signal?: AbortSignal): Promise<void> {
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

export function waitForCoalescedExec(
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
