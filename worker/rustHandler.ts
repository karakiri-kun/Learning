import {
  jsonResponse,
  readBoundedJson,
  resolveRustEdition,
  type FetchLike,
  type WorkerEnv,
  type WorkerExecutionContext,
} from './types.ts';

const RUST_PLAYGROUND_URL = 'https://play.rust-lang.org/execute';
const MAX_CODE_CHARS = 32_768;
const MAX_OUTPUT_CHARS = 16_384;
const CACHE_MAX_AGE_SECONDS = 86_400;
const UPSTREAM_TIMEOUT_MS = 12_000;

type CloudflareCacheStorage = CacheStorage & { readonly default?: Cache };

interface RustExecPayload {
  success: boolean;
  stdout: string;
  stderr: string;
  durationMs: number;
  cached: boolean;
  edition: string;
  backend: 'rust-playground';
}

interface PlaygroundUpstreamResponse {
  success?: unknown;
  stdout?: unknown;
  stderr?: unknown;
}

function getEdgeCache(): Cache | null {
  const storage = (globalThis as { caches?: CloudflareCacheStorage }).caches;
  return storage?.default ?? null;
}

function clampOutput(value: unknown): string {
  if (typeof value !== 'string') return '';
  return value.length > MAX_OUTPUT_CHARS ? value.slice(0, MAX_OUTPUT_CHARS) : value;
}

async function computeCacheKeyRequest(edition: string, code: string): Promise<Request> {
  const input = new TextEncoder().encode(`${edition}\n${code}`);
  const digest = await crypto.subtle.digest('SHA-256', input);
  const hashHex = Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  return new Request(`https://cache.internal/rust-execute/${edition}/${hashHex}`, {
    method: 'GET',
  });
}

async function executeWithEdgeCache(params: {
  code: string;
  edition: string;
  ctx?: WorkerExecutionContext;
  fetchImpl: FetchLike;
}): Promise<{ ok: true; payload: RustExecPayload } | { ok: false; status: 502 | 504; error: string }> {
  const { code, edition, ctx, fetchImpl } = params;
  const cache = getEdgeCache();
  const cacheKey = cache ? await computeCacheKeyRequest(edition, code) : null;

  if (cache && cacheKey) {
    try {
      const hit = await cache.match(cacheKey);
      if (hit) {
        const cachedData = (await hit.json()) as Partial<RustExecPayload>;
        if (typeof cachedData.success === 'boolean') {
          return {
            ok: true,
            payload: {
              success: cachedData.success,
              stdout: clampOutput(cachedData.stdout),
              stderr: clampOutput(cachedData.stderr),
              durationMs: 1,
              cached: true,
              edition,
              backend: 'rust-playground',
            },
          };
        }
      }
    } catch {
      // Cache read failure falls through to upstream execution
    }
  }

  const startedAt = Date.now();
  let upstream: Response;
  try {
    upstream = await fetchImpl(RUST_PLAYGROUND_URL, {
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
      signal:
        typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function'
          ? AbortSignal.timeout(UPSTREAM_TIMEOUT_MS)
          : undefined,
    });
  } catch (err) {
    if (err instanceof Error && (err.name === 'TimeoutError' || err.name === 'AbortError')) {
      return {
        ok: false,
        status: 504,
        error: 'Rust Playground timed out after 12s. Try again.',
      };
    }
    return { ok: false, status: 502, error: 'Failed to reach Rust Playground.' };
  }

  if (!upstream.ok) {
    await upstream.body?.cancel().catch(() => {});
    return { ok: false, status: 502, error: `Rust Playground returned HTTP ${upstream.status}.` };
  }

  let raw: PlaygroundUpstreamResponse;
  try {
    raw = (await upstream.json()) as PlaygroundUpstreamResponse;
  } catch {
    return { ok: false, status: 502, error: 'Rust Playground returned invalid JSON.' };
  }

  if (typeof raw.success !== 'boolean') {
    return { ok: false, status: 502, error: 'Rust Playground response missing success status.' };
  }

  const payload: RustExecPayload = {
    success: raw.success,
    stdout: clampOutput(raw.stdout),
    stderr: clampOutput(raw.stderr),
    durationMs: Math.max(1, Date.now() - startedAt),
    cached: false,
    edition,
    backend: 'rust-playground',
  };

  if (cache && cacheKey && ctx) {
    const cacheResponse = jsonResponse(payload, 200, {
      'Cache-Control': `public, max-age=${CACHE_MAX_AGE_SECONDS}`,
    });
    ctx.waitUntil(cache.put(cacheKey, cacheResponse).catch(() => {}));
  }

  return { ok: true, payload };
}

export async function handleRustExecute(
  request: Request,
  env: WorkerEnv,
  ctx?: WorkerExecutionContext,
  fetchImpl: FetchLike = fetch
): Promise<Response> {
  const parsed = await readBoundedJson(request, 100_000);
  if (!parsed.ok) {
    return jsonResponse({ error: parsed.error }, parsed.status);
  }

  const code = typeof parsed.body.code === 'string' ? parsed.body.code : '';
  if (!code.trim()) {
    return jsonResponse({ error: 'Rust source code cannot be empty.' }, 400);
  }
  if (code.length > MAX_CODE_CHARS) {
    return jsonResponse({ error: 'Code exceeds maximum allowed length (32 KB).' }, 400);
  }

  const edition = resolveRustEdition(env);
  const outcome = await executeWithEdgeCache({ code, edition, ctx, fetchImpl });
  if (!outcome.ok) {
    return jsonResponse(
      {
        success: false,
        stdout: '',
        stderr: '',
        durationMs: 0,
        error: outcome.error,
      },
      outcome.status
    );
  }

  return jsonResponse(outcome.payload, 200, {
    'Cache-Control': 'no-store',
  });
}

export async function handleRustWarm(
  request: Request,
  env: WorkerEnv,
  ctx: WorkerExecutionContext,
  fetchImpl: FetchLike = fetch
): Promise<Response> {
  const parsed = await readBoundedJson(request, 150_000);
  if (!parsed.ok) {
    return jsonResponse({ error: parsed.error }, parsed.status);
  }

  const rawCodes = Array.isArray(parsed.body.codes) ? parsed.body.codes : [];
  const hydrate = parsed.body.hydrate === true;
  const snippets = rawCodes
    .filter(
      (item): item is string =>
        typeof item === 'string' && item.trim().length > 0 && item.length <= MAX_CODE_CHARS
    )
    .slice(0, 4);

  const edition = resolveRustEdition(env);

  if (!hydrate) {
    if (snippets.length > 0) {
      const queue = [...snippets];
      const workers = Array.from({ length: Math.min(2, queue.length) }, async () => {
        while (queue.length > 0) {
          const next = queue.shift();
          if (!next) break;
          await executeWithEdgeCache({ code: next, edition, ctx, fetchImpl });
        }
      });
      ctx.waitUntil(Promise.allSettled(workers));
    }
    return jsonResponse({ queued: snippets.length }, 202);
  }

  const results: Array<{
    code: string;
    success: boolean;
    stdout: string;
    stderr: string;
    cached: boolean;
    edition: string;
    backend: 'rust-playground';
  }> = [];
  const queue = [...snippets];
  const workers = Array.from({ length: Math.min(2, queue.length) }, async () => {
    while (queue.length > 0) {
      const next = queue.shift();
      if (!next) break;
      const outcome = await executeWithEdgeCache({ code: next, edition, ctx, fetchImpl });
      if (outcome.ok) {
        results.push({
          code: next,
          success: outcome.payload.success,
          stdout: outcome.payload.stdout,
          stderr: outcome.payload.stderr,
          cached: outcome.payload.cached,
          edition: outcome.payload.edition,
          backend: outcome.payload.backend,
        });
      }
    }
  });
  await Promise.allSettled(workers);

  return jsonResponse({
    queued: snippets.length,
    hydrated: results.length,
    results,
  });
}
