export type BackendTransportState = 'ready' | 'waking' | 'offline';

export interface GatewayRateLimitSnapshot {
  readonly limit: number;
  readonly remaining: number;
  readonly resetEpochSec: number;
  readonly updatedAtMs: number;
}

type TransportListener = (state: BackendTransportState) => void;

const DEFAULT_WAKEUP_RETRY_DELAYS_MS = [400, 1000, 2200] as const;
const TRANSIENT_GATEWAY_STATUSES = new Set([502, 503, 504]);

let currentTransportState: BackendTransportState = 'ready';
let staticSpaHostDetected = false;
let lastRateLimitSnapshot: GatewayRateLimitSnapshot | null = null;
const listeners = new Set<TransportListener>();

export function getBackendTransportState(): BackendTransportState {
  return currentTransportState;
}

export function getLastRateLimitSnapshot(): GatewayRateLimitSnapshot | null {
  return lastRateLimitSnapshot;
}

function captureRateLimitHeaders(res: Response): void {
  const limit = Number(res.headers.get('x-ratelimit-limit'));
  const remaining = Number(res.headers.get('x-ratelimit-remaining'));
  const resetEpochSec = Number(res.headers.get('x-ratelimit-reset'));
  if (Number.isFinite(limit) && limit > 0 && Number.isFinite(remaining) && remaining >= 0) {
    lastRateLimitSnapshot = {
      limit,
      remaining,
      resetEpochSec: Number.isFinite(resetEpochSec) ? resetEpochSec : 0,
      updatedAtMs: Date.now(),
    };
  }
}

function resolveAdaptiveRetryDelayMs(res: Response, fallbackDelayMs: number): number {
  const retryAfterRaw = res.headers.get('retry-after')?.trim();
  if (!retryAfterRaw) return fallbackDelayMs;
  const seconds = Number(retryAfterRaw);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(4_000, Math.max(fallbackDelayMs, Math.round(seconds * 1000)));
  }
  return fallbackDelayMs;
}

export function subscribeBackendTransportState(listener: TransportListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function setBackendTransportState(next: BackendTransportState): void {
  if (currentTransportState === next) return;
  currentTransportState = next;
  for (const listener of listeners) {
    try {
      listener(next);
    } catch {
      // isolate subscriber errors
    }
  }
}

export function resetBackendTransportStateForTests(): void {
  currentTransportState = 'ready';
  staticSpaHostDetected = false;
  lastRateLimitSnapshot = null;
}

/**
 * Generates a compact, proxy-safe `X-Request-Id` matching server validation (`[A-Za-z0-9._-]{8,64}`).
 */
export function generateRequestId(): string {
  if (typeof globalThis.crypto?.randomUUID === 'function') {
    return globalThis.crypto.randomUUID();
  }
  const ts = Date.now().toString(36);
  const rand = Math.random().toString(36).slice(2, 10);
  return `rbw-${ts}-${rand}`;
}

/**
 * Creates a bounded AbortSignal combining an optional caller signal and a hard deadline timeout.
 * Always call `cleanup()` in `finally` to avoid leaking timers or event listeners.
 */
export function createScopedAbortSignal(
  timeoutMs: number | undefined,
  externalSignal?: AbortSignal
): { signal: AbortSignal; didTimeout: () => boolean; cleanup: () => void } {
  const controller = new AbortController();
  let timedOut = false;

  const onExternalAbort = () => {
    controller.abort(externalSignal?.reason);
  };

  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort(externalSignal.reason);
    } else {
      externalSignal.addEventListener('abort', onExternalAbort, { once: true });
    }
  }

  let timerId: ReturnType<typeof setTimeout> | null = null;
  if (typeof timeoutMs === 'number' && Number.isFinite(timeoutMs) && timeoutMs > 0) {
    timerId = globalThis.setTimeout(() => {
      timedOut = true;
      controller.abort(new DOMException('Request timed out', 'TimeoutError'));
    }, timeoutMs);
  }

  return {
    signal: controller.signal,
    didTimeout: () => timedOut,
    cleanup: () => {
      if (timerId !== null) {
        globalThis.clearTimeout(timerId);
        timerId = null;
      }
      externalSignal?.removeEventListener('abort', onExternalAbort);
    },
  };
}

function waitWithSignal(ms: number, signal?: AbortSignal): Promise<boolean> {
  if (ms <= 0) return Promise.resolve(!signal?.aborted);
  if (signal?.aborted) return Promise.resolve(false);
  return new Promise((resolve) => {
    const onAbort = () => {
      globalThis.clearTimeout(timer);
      resolve(false);
    };
    const timer = globalThis.setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve(true);
    }, ms);
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

function withRequestIdHeader(init: RequestInit, requestId: string): RequestInit {
  const headers = new Headers(init.headers ?? {});
  if (!headers.has('X-Request-Id')) {
    headers.set('X-Request-Id', requestId);
  }
  return { ...init, headers };
}

export interface GatewayFetchOptions {
  expectedContentType?: 'application/json' | 'text/event-stream';
  retryDelaysMs?: readonly number[];
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
  requestId?: string;
  onWakingRetry?: (info: { attempt: number; delayMs: number; reason: string }) => void;
}

/**
 * Unified resilient client transport gateway for all `/api/*` HTTP & SSE requests:
 * - Stamps every request with an end-to-end `X-Request-Id` correlation header.
 * - Detects reverse-proxy cold-start / sleep responses (HTTP 502/503/504 or HTTP 200 HTML
 *   `warmup.html` interstitials) and retries with bounded exponential wake-up backoff.
 * - Preserves intentional 4xx JSON backend responses (400, 403, 413, 415, 429) with 0 retries.
 * - Tracks live backend connectivity (`ready | waking | offline`) across the whole app.
 */
export async function gatewayFetch(
  url: string,
  init: RequestInit = {},
  options: GatewayFetchOptions = {}
): Promise<Response> {
  const fetchFn = options.fetchImpl ?? fetch;
  const expectedContentType = options.expectedContentType;
  const retryDelays = options.retryDelaysMs ?? DEFAULT_WAKEUP_RETRY_DELAYS_MS;
  const requestId = options.requestId ?? generateRequestId();
  const startedAt = Date.now();

  const { signal, cleanup } = createScopedAbortSignal(
    options.timeoutMs,
    init.signal ?? undefined
  );

  const reqInit = withRequestIdHeader({ ...init, signal }, requestId);

  try {
    let lastResponse: Response | null = null;
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= retryDelays.length; attempt++) {
      if (signal.aborted) {
        if (lastResponse) return lastResponse;
        throw signal.reason ?? new DOMException('Aborted', 'AbortError');
      }

      try {
        const res = await fetchFn(url, reqInit);
        lastResponse = res;
        lastError = null;
        captureRateLimitHeaders(res);
        const contentType = (res.headers.get('content-type') ?? '').toLowerCase();

        // 1. Healthy expected response -> mark ready and return immediately
        if (res.ok && (!expectedContentType || contentType.includes(expectedContentType))) {
          setBackendTransportState('ready');
          return res;
        }

        // 2. Intentional 4xx JSON error from our own server -> never retry
        if (
          res.status >= 400 &&
          res.status < 500 &&
          res.status !== 408 &&
          contentType.includes('application/json')
        ) {
          setBackendTransportState('ready');
          return res;
        }

        // 3. Classify proxy wake-up / transient gateway errors
        const isHtmlWakeupInterstitial =
          Boolean(expectedContentType) &&
          (contentType.includes('text/html') ||
            (!contentType.includes(expectedContentType!) &&
              !contentType.includes('application/json')));
        const isTransientGateway = TRANSIENT_GATEWAY_STATUSES.has(res.status);

        // Fail fast on static SPA hosting (e.g., Cloudflare Workers Static Assets fallback to index.html)
        if (isHtmlWakeupInterstitial && contentType.includes('text/html')) {
          if (staticSpaHostDetected) {
            setBackendTransportState('offline');
            return res;
          }
          try {
            const snippet = await res.clone().text();
            if (snippet.includes('id="root"') || snippet.includes("id='root'")) {
              staticSpaHostDetected = true;
              setBackendTransportState('offline');
              return res;
            }
          } catch {
            // ignore clone/text read errors
          }
        }

        if (!isHtmlWakeupInterstitial && !isTransientGateway) {
          return res;
        }

        if (attempt < retryDelays.length) {
          const baseDelay = resolveAdaptiveRetryDelayMs(res, retryDelays[attempt]);
          const remaining =
            typeof options.timeoutMs === 'number'
              ? options.timeoutMs - (Date.now() - startedAt)
              : Number.POSITIVE_INFINITY;
          if (remaining > baseDelay + 250) {
            setBackendTransportState('waking');
            const reason = isHtmlWakeupInterstitial
              ? 'Server is waking up from sleep...'
              : `Reconnecting to server (HTTP ${res.status})...`;
            options.onWakingRetry?.({ attempt: attempt + 1, delayMs: baseDelay, reason });
            const proceeded = await waitWithSignal(baseDelay, signal);
            if (proceeded) continue;
          }
        }

        setBackendTransportState('offline');
        return res;
      } catch (err) {
        lastError = err;
        if (signal.aborted || init.signal?.aborted) {
          throw err;
        }

        if (attempt < retryDelays.length) {
          const baseDelay = retryDelays[attempt];
          const remaining =
            typeof options.timeoutMs === 'number'
              ? options.timeoutMs - (Date.now() - startedAt)
              : Number.POSITIVE_INFINITY;
          if (remaining > baseDelay + 250) {
            setBackendTransportState('waking');
            options.onWakingRetry?.({
              attempt: attempt + 1,
              delayMs: baseDelay,
              reason: 'Reconnecting to Rust Workbench backend...',
            });
            const proceeded = await waitWithSignal(baseDelay, signal);
            if (proceeded) continue;
          }
        }

        setBackendTransportState('offline');
        throw err;
      }
    }

    if (lastResponse) return lastResponse;
    throw lastError ?? new Error('Gateway request failed.');
  } finally {
    cleanup();
  }
}
