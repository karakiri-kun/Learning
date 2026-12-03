import { clampOutputText } from './lruCache';
import { createScopedAbortSignal, gatewayFetch, generateRequestId } from './apiGateway';
import type {
  RustExecuteResult,
  RustExecutionBackend,
  RustRuntimeInfo,
} from '../types/workbench';

export const DEFAULT_RUST_RUNTIME: RustRuntimeInfo = {
  rustEdition: '2021',
  executionBackend: 'rust-playground',
};

export const MAX_CLIENT_CACHED_OUTPUT_CHARS = 16_384;
const RUST_PLAYGROUND_URL = 'https://play.rust-lang.org/execute';
const TOTAL_EXEC_BUDGET_MS = 18_000;
const PROXY_EXEC_BUDGET_MS = 10_000;
const MIN_DIRECT_PLAYGROUND_BUDGET_MS = 4_000;

export function clampClientOutput(text: string): string {
  return clampOutputText(text, MAX_CLIENT_CACHED_OUTPUT_CHARS);
}

function isValidRustExecutePayload(data: unknown): data is RustExecuteResult {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return false;
  const candidate = data as Record<string, unknown>;
  return typeof candidate.success === 'boolean';
}

function parseExecutionBackend(val: unknown): RustExecutionBackend | undefined {
  return val === 'local-rustc' || val === 'rust-playground' ? val : undefined;
}

function normalizeRustExecutePayload(
  data: Partial<RustExecuteResult>,
  fallbackDurationMs: number,
  fallbackMeta?: { edition?: string; backend?: RustExecutionBackend }
): RustExecuteResult {
  const edition =
    typeof data.edition === 'string' && /^\d{4}$/.test(data.edition.trim())
      ? data.edition.trim()
      : fallbackMeta?.edition;
  const backend = parseExecutionBackend(data.backend) ?? fallbackMeta?.backend;

  return {
    success: Boolean(data.success),
    stdout: typeof data.stdout === 'string' ? clampClientOutput(data.stdout) : '',
    stderr: typeof data.stderr === 'string' ? clampClientOutput(data.stderr) : '',
    durationMs:
      typeof data.durationMs === 'number' && Number.isFinite(data.durationMs)
        ? data.durationMs
        : fallbackDurationMs,
    ...(typeof data.cached === 'boolean' ? { cached: data.cached } : {}),
    ...(typeof data.error === 'string' && data.error.trim() ? { error: data.error } : {}),
    ...(edition ? { edition } : {}),
    ...(backend ? { backend } : {}),
  };
}

/**
 * Queries `/api/health` for non-sensitive compiler runtime info (configured Rust edition
 * and whether opt-in local `rustc` or Rust Playground is active).
 */
export async function fetchRustRuntimeInfo(
  signal?: AbortSignal,
  fetchImpl: typeof fetch = fetch
): Promise<RustRuntimeInfo> {
  try {
    const res = await gatewayFetch(
      '/api/health',
      {
        method: 'GET',
        headers: { Accept: 'application/json' },
        signal,
      },
      {
        expectedContentType: 'application/json',
        retryDelaysMs: fetchImpl === fetch ? [350, 900] : [],
        timeoutMs: 5_000,
        fetchImpl,
      }
    );
    const contentType = (res.headers.get('content-type') ?? '').toLowerCase();
    if (!res.ok || !contentType.includes('application/json')) {
      return DEFAULT_RUST_RUNTIME;
    }
    const data = (await res.json().catch(() => null)) as Record<string, unknown> | null;
    if (!data) return DEFAULT_RUST_RUNTIME;
    const rustEdition =
      typeof data.rustEdition === 'string' && /^\d{4}$/.test(data.rustEdition.trim())
        ? data.rustEdition.trim()
        : DEFAULT_RUST_RUNTIME.rustEdition;
    const executionBackend =
      parseExecutionBackend(data.executionBackend) ?? DEFAULT_RUST_RUNTIME.executionBackend;
    return { rustEdition, executionBackend };
  } catch {
    return DEFAULT_RUST_RUNTIME;
  }
}

/**
 * Calls the official Rust Playground API directly from the browser as a resilient fallback
 * when `/api/rust/execute` is unavailable, warming up, or intercepted by a proxy/SPA HTML response.
 */
export async function executeDirectlyOnRustPlayground(
  code: string,
  externalSignal?: AbortSignal,
  fetchImpl: typeof fetch = fetch,
  timeoutMs = 12_000
): Promise<RustExecuteResult> {
  const startedAt = Date.now();
  const { signal, cleanup } = createScopedAbortSignal(timeoutMs, externalSignal);

  try {
    const upstream = await fetchImpl(RUST_PLAYGROUND_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      signal,
      body: JSON.stringify({
        channel: 'stable',
        mode: 'debug',
        edition: '2021',
        crateType: 'bin',
        tests: false,
        code,
        backtrace: false,
      }),
    });

    const contentType = upstream.headers.get('content-type') ?? '';
    if (!upstream.ok || !contentType.includes('application/json')) {
      return {
        success: false,
        stdout: '',
        stderr: '',
        durationMs: Date.now() - startedAt,
        error: `Official Rust Playground returned HTTP ${upstream.status}. Please try again in a moment.`,
      };
    }

    const data = (await upstream.json()) as Partial<RustExecuteResult>;
    return normalizeRustExecutePayload(data, Date.now() - startedAt, {
      edition: '2021',
      backend: 'rust-playground',
    });
  } finally {
    cleanup();
  }
}

export interface ExecuteRustOptions {
  totalBudgetMs?: number;
  proxyBudgetMs?: number;
}

/**
 * Executes Rust code through the backend `/api/rust/execute` proxy (gaining server-side LRU
 * caching, coalescing, and `X-Request-Id` tracing) under a **unified deadline budget** so a slow
 * proxy never stacks into a 30-second double hang:
 * - Respects `X-Playground-Circuit: open` from the server instead of hammering a confirmed-down upstream.
 * - Preserves intentional 4xx JSON errors from our backend (400, 403, 415, 429).
 * - Transparently falls back to the official Rust Playground within the remaining deadline budget
 *   when the proxy is waking up, returns HTML/5xx, or is unreachable.
 */
export async function executeRustWithFallback(
  code: string,
  externalSignal?: AbortSignal,
  fetchImpl: typeof fetch = fetch,
  options: ExecuteRustOptions = {}
): Promise<RustExecuteResult> {
  const startedAt = Date.now();
  const totalBudgetMs = options.totalBudgetMs ?? TOTAL_EXEC_BUDGET_MS;
  const proxyBudgetMs = Math.min(options.proxyBudgetMs ?? PROXY_EXEC_BUDGET_MS, totalBudgetMs);
  let proxyFailureDetail: string | null = null;

  const proxyScope = createScopedAbortSignal(proxyBudgetMs, externalSignal);

  try {
    const response = await fetchImpl('/api/rust/execute', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'X-Request-Id': generateRequestId(),
      },
      signal: proxyScope.signal,
      body: JSON.stringify({ code }),
    });

    const contentType = (response.headers.get('content-type') ?? '').toLowerCase();
    const circuitHeader = (response.headers.get('x-playground-circuit') ?? '').toLowerCase();

    if (contentType.includes('application/json')) {
      const data = (await response.json().catch(() => null)) as
        | (Partial<RustExecuteResult> & { circuitOpen?: boolean })
        | null;

      if (response.ok && isValidRustExecutePayload(data)) {
        return normalizeRustExecutePayload(data, Date.now() - startedAt);
      }

      // Preserve intentional client-facing 4xx JSON errors from our backend (400 validation, 429 rate limit)
      if (
        response.status >= 400 &&
        response.status < 500 &&
        response.status !== 404 &&
        response.status !== 405
      ) {
        return {
          success: false,
          stdout: '',
          stderr: '',
          durationMs: Date.now() - startedAt,
          error:
            typeof data?.error === 'string' && data.error.trim()
              ? data.error
              : `Compiler endpoint returned HTTP ${response.status}.`,
        };
      }

      // Honor server circuit breaker: if Rust Playground is already in outage cooldown, fail fast
      // rather than burning another 12s hammering the same downed upstream from the browser.
      if (circuitHeader === 'open' || data?.circuitOpen === true) {
        return {
          success: false,
          stdout: '',
          stderr: '',
          durationMs: Date.now() - startedAt,
          error:
            typeof data?.error === 'string' && data.error.trim()
              ? data.error
              : 'Rust Playground is briefly cooling down after upstream errors. Please retry in a few seconds.',
        };
      }

      proxyFailureDetail =
        typeof data?.error === 'string' && data.error.trim()
          ? data.error
          : `Compiler proxy returned HTTP ${response.status}.`;
    } else {
      // Some proxies strip Content-Type headers; check if the response body is still valid JSON
      const rawText = await response.text().catch(() => '');
      const trimmed = rawText.trim();
      if (response.ok && trimmed.startsWith('{')) {
        try {
          const parsed = JSON.parse(trimmed) as unknown;
          if (isValidRustExecutePayload(parsed)) {
            return normalizeRustExecutePayload(parsed, Date.now() - startedAt);
          }
        } catch {
          // Non-JSON payload (e.g., HTML SPA fallback or proxy wake-up interstitial) -> fall back directly
        }
      }
      proxyFailureDetail = `Compiler proxy returned non-JSON HTTP ${response.status}.`;
    }
  } catch (err) {
    if (externalSignal?.aborted) {
      throw err;
    }
    proxyFailureDetail = proxyScope.didTimeout()
      ? 'Compiler proxy timed out; switching to direct Rust Playground...'
      : err instanceof Error
        ? err.message
        : 'Unable to reach compiler proxy.';
  } finally {
    proxyScope.cleanup();
  }

  if (externalSignal?.aborted) {
    throw new DOMException('Aborted', 'AbortError');
  }

  const remainingBudgetMs = Math.max(
    MIN_DIRECT_PLAYGROUND_BUDGET_MS,
    totalBudgetMs - (Date.now() - startedAt)
  );

  try {
    return await executeDirectlyOnRustPlayground(
      code,
      externalSignal,
      fetchImpl,
      remainingBudgetMs
    );
  } catch (directErr) {
    if (externalSignal?.aborted) {
      throw directErr;
    }
    return {
      success: false,
      stdout: '',
      stderr: '',
      durationMs: Date.now() - startedAt,
      error:
        directErr instanceof Error
          ? `Unable to reach the Rust compiler service: ${directErr.message}`
          : proxyFailureDetail || 'Unable to reach the Rust compiler service.',
    };
  }
}
