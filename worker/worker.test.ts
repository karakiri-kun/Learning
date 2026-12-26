import assert from 'node:assert/strict';
import test from 'node:test';
import { createWorkerHandler } from './index.ts';
import type { WorkerEnv, WorkerExecutionContext } from './types.ts';

function makeContext() {
  const pending: Promise<unknown>[] = [];
  const ctx: WorkerExecutionContext = {
    waitUntil(promise: Promise<unknown>) {
      pending.push(promise);
    },
  };
  return { ctx, pending };
}

function makeEnv(overrides: Partial<WorkerEnv> = {}): {
  env: WorkerEnv;
  assetCalls: string[];
} {
  const assetCalls: string[] = [];
  const env: WorkerEnv = {
    ASSETS: {
      async fetch(input) {
        const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
        assetCalls.push(url);
        return new Response('<html>SPA</html>', {
          status: 200,
          headers: { 'Content-Type': 'text/html; charset=utf-8' },
        });
      },
    },
    ...overrides,
  };
  return { env, assetCalls };
}

test('GET /api/health reports local-only runtime metadata and respects RUST_EDITION', async () => {
  const handler = createWorkerHandler();
  const { ctx } = makeContext();

  const defaultRes = await handler.fetch(
    new Request('https://mastery.example/api/health'),
    makeEnv().env,
    ctx
  );
  assert.equal(defaultRes.status, 200);
  assert.equal(defaultRes.headers.get('cache-control'), 'no-store');
  assert.deepEqual(await defaultRes.json(), {
    ok: true,
    ready: true,
    runtime: 'cloudflare-worker',
    rustEdition: '2021',
    executionBackend: 'rust-playground',
    aiProvider: 'local-only',
  });

  const editionRes = await handler.fetch(
    new Request('https://mastery.example/api/health'),
    makeEnv({ RUST_EDITION: '2024' }).env,
    ctx
  );
  assert.equal(editionRes.status, 200);
  const editionJson = (await editionRes.json()) as Record<string, unknown>;
  assert.equal(editionJson.aiProvider, 'local-only');
  assert.equal(editionJson.rustEdition, '2024');
});

test('GET /api/runtime/capabilities reports local-only worker runtime metadata', async () => {
  const handler = createWorkerHandler();
  const { ctx } = makeContext();

  const res = await handler.fetch(
    new Request('https://mastery.example/api/runtime/capabilities'),
    makeEnv().env,
    ctx
  );
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('cache-control'), 'public, max-age=300, stale-while-revalidate=3600');
  assert.deepEqual(await res.json(), {
    ok: true,
    runtime: 'cloudflare-worker',
    aiProvider: 'local-only',
    executionBackend: 'rust-playground',
  });
});

test('POST /api/rust/execute proxies valid code, rejects empty code with 400, and blocks cross-origin with 403', async () => {
  let capturedUrl = '';
  let capturedBody: Record<string, unknown> = {};
  const handler = createWorkerHandler({
    fetchImpl: async (input, init) => {
      capturedUrl = String(input);
      capturedBody = JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>;
      return new Response(
        JSON.stringify({ success: true, stdout: 'hello\n', stderr: '' }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    },
  });
  const { env } = makeEnv();
  const { ctx } = makeContext();

  const okRes = await handler.fetch(
    new Request('https://mastery.example/api/rust/execute', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'https://mastery.example',
      },
      body: JSON.stringify({ code: 'fn main() { println!("hello"); }' }),
    }),
    env,
    ctx
  );
  assert.equal(okRes.status, 200);
  assert.equal(capturedUrl, 'https://play.rust-lang.org/execute');
  assert.equal(capturedBody.edition, '2021');
  const okJson = (await okRes.json()) as Record<string, unknown>;
  assert.equal(okJson.success, true);
  assert.equal(okJson.stdout, 'hello\n');
  assert.equal(okJson.cached, false);
  assert.equal(okJson.backend, 'rust-playground');
  assert.equal(okJson.edition, '2021');

  const emptyRes = await handler.fetch(
    new Request('https://mastery.example/api/rust/execute', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'https://mastery.example',
      },
      body: JSON.stringify({ code: '   ' }),
    }),
    env,
    ctx
  );
  assert.equal(emptyRes.status, 400);

  const missingOriginRes = await handler.fetch(
    new Request('https://mastery.example/api/rust/execute', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: 'fn main() {}' }),
    }),
    env,
    ctx
  );
  assert.equal(missingOriginRes.status, 403);

  const crossOriginRes = await handler.fetch(
    new Request('https://mastery.example/api/rust/execute', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'https://evil.example',
      },
      body: JSON.stringify({ code: 'fn main() {}' }),
    }),
    env,
    ctx
  );
  assert.equal(crossOriginRes.status, 403);
});

test('POST /api/rust/execute attaches AbortSignal and returns 504 on timeout or abort', async () => {
  let receivedSignal: AbortSignal | null | undefined;
  const timeoutHandler = createWorkerHandler({
    fetchImpl: async (_input, init) => {
      receivedSignal = init?.signal;
      const err = new Error('The operation was aborted due to timeout');
      err.name = 'TimeoutError';
      throw err;
    },
  });
  const { env } = makeEnv();
  const { ctx } = makeContext();

  const timeoutRes = await timeoutHandler.fetch(
    new Request('https://mastery.example/api/rust/execute', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'https://mastery.example',
      },
      body: JSON.stringify({ code: 'fn main() {}' }),
    }),
    env,
    ctx
  );
  assert.ok(receivedSignal instanceof AbortSignal, 'fetchImpl should receive an AbortSignal');
  assert.equal(timeoutRes.status, 504);
  assert.deepEqual(await timeoutRes.json(), {
    success: false,
    stdout: '',
    stderr: '',
    durationMs: 0,
    error: 'Rust Playground timed out after 12s. Try again.',
  });

  const abortHandler = createWorkerHandler({
    fetchImpl: async () => {
      const err = new Error('The operation was aborted');
      err.name = 'AbortError';
      throw err;
    },
  });
  const abortRes = await abortHandler.fetch(
    new Request('https://mastery.example/api/rust/execute', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'https://mastery.example',
      },
      body: JSON.stringify({ code: 'fn main() {}' }),
    }),
    env,
    ctx
  );
  assert.equal(abortRes.status, 504);

  const networkHandler = createWorkerHandler({
    fetchImpl: async () => {
      throw new TypeError('network down');
    },
  });
  const networkRes = await networkHandler.fetch(
    new Request('https://mastery.example/api/rust/execute', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'https://mastery.example',
      },
      body: JSON.stringify({ code: 'fn main() {}' }),
    }),
    env,
    ctx
  );
  assert.equal(networkRes.status, 502);
  const networkJson = (await networkRes.json()) as Record<string, unknown>;
  assert.equal(networkJson.error, 'Failed to reach Rust Playground.');
});

test('POST /api/rust/warm supports queued 202 mode and hydrate mode', async () => {
  const handler = createWorkerHandler({
    fetchImpl: async () =>
      new Response(JSON.stringify({ success: true, stdout: 'ok\n', stderr: '' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
  });
  const { env } = makeEnv();
  const { ctx, pending } = makeContext();

  const queuedRes = await handler.fetch(
    new Request('https://mastery.example/api/rust/warm', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'https://mastery.example',
      },
      body: JSON.stringify({ codes: ['fn main() {}'] }),
    }),
    env,
    ctx
  );
  assert.equal(queuedRes.status, 202);
  assert.deepEqual(await queuedRes.json(), { queued: 1 });
  assert.equal(pending.length, 1);
  await Promise.all(pending);

  const hydrateRes = await handler.fetch(
    new Request('https://mastery.example/api/rust/warm', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'https://mastery.example',
      },
      body: JSON.stringify({ codes: ['fn main() { println!("ok"); }'], hydrate: true }),
    }),
    env,
    ctx
  );
  assert.equal(hydrateRes.status, 200);
  const hydrateJson = (await hydrateRes.json()) as {
    queued: number;
    hydrated: number;
    results: Array<{ stdout: string; backend: string }>;
  };
  assert.equal(hydrateJson.queued, 1);
  assert.equal(hydrateJson.hydrated, 1);
  assert.equal(hydrateJson.results[0]?.stdout, 'ok\n');
  assert.equal(hydrateJson.results[0]?.backend, 'rust-playground');
});

test('Unknown /api/* returns 404 JSON and non-/api/* paths delegate to env.ASSETS.fetch', async () => {
  const handler = createWorkerHandler();
  const { env, assetCalls } = makeEnv();
  const { ctx } = makeContext();

  for (const path of [
    '/api/does-not-exist',
    '/api/math/socratic-check',
    '/api/mentor/stream',
    '/api/tutor/stream',
  ]) {
    const notFoundRes = await handler.fetch(
      new Request(`https://mastery.example${path}`, {
        method: path === '/api/does-not-exist' ? 'GET' : 'POST',
      }),
      env,
      ctx
    );
    assert.equal(notFoundRes.status, 404);
    assert.deepEqual(await notFoundRes.json(), { error: 'API route not found.' });
  }

  const spaRes = await handler.fetch(
    new Request('https://mastery.example/courses/rust/lesson/1'),
    env,
    ctx
  );
  assert.equal(spaRes.status, 200);
  assert.equal(await spaRes.text(), '<html>SPA</html>');
  assert.deepEqual(assetCalls, ['https://mastery.example/courses/rust/lesson/1']);
});

test('Worker enforces per-IP sliding-window rate limits on /api/rust/execute and /api/rust/warm with 429 + Retry-After', async () => {
  const handler = createWorkerHandler({
    fetchImpl: async () =>
      new Response(JSON.stringify({ success: true, stdout: 'ok\n', stderr: '' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    executeRateLimit: { windowMs: 60_000, maxRequests: 2 },
    warmRateLimit: { windowMs: 60_000, maxRequests: 1 },
  });
  const { env } = makeEnv();
  const { ctx } = makeContext();

  const makeExecReq = (ip: string) =>
    new Request('https://mastery.example/api/rust/execute', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'https://mastery.example',
        'CF-Connecting-IP': ip,
      },
      body: JSON.stringify({ code: 'fn main() {}' }),
    });

  assert.equal((await handler.fetch(makeExecReq('203.0.113.10'), env, ctx)).status, 200);
  assert.equal((await handler.fetch(makeExecReq('203.0.113.10'), env, ctx)).status, 200);
  const limitedExec = await handler.fetch(makeExecReq('203.0.113.10'), env, ctx);
  assert.equal(limitedExec.status, 429);
  assert.ok(Number(limitedExec.headers.get('retry-after')) >= 1);

  // Separate client IP has its own independent bucket
  assert.equal((await handler.fetch(makeExecReq('203.0.113.11'), env, ctx)).status, 200);

  // Warm endpoint also enforces its own rate limit and requires Origin
  const missingOriginWarm = await handler.fetch(
    new Request('https://mastery.example/api/rust/warm', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ codes: ['fn main() {}'] }),
    }),
    env,
    ctx
  );
  assert.equal(missingOriginWarm.status, 403);

  const makeWarmReq = () =>
    new Request('https://mastery.example/api/rust/warm', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'https://mastery.example',
        'CF-Connecting-IP': '198.51.100.5',
      },
      body: JSON.stringify({ codes: ['fn main() {}'] }),
    });
  assert.equal((await handler.fetch(makeWarmReq(), env, ctx)).status, 202);
  const limitedWarm = await handler.fetch(makeWarmReq(), env, ctx);
  assert.equal(limitedWarm.status, 429);
  assert.ok(Number(limitedWarm.headers.get('retry-after')) >= 1);
});

test('POST /api/rust/execute caches deterministic Playground responses for 24h in edge cache', async () => {
  const store = new Map<string, Response>();
  const mockCache = {
    async match(req: RequestInfo | URL) {
      const key = typeof req === 'string' ? req : req instanceof URL ? req.href : req.url;
      const hit = store.get(key);
      return hit ? hit.clone() : undefined;
    },
    async put(req: RequestInfo | URL, res: Response) {
      const key = typeof req === 'string' ? req : req instanceof URL ? req.href : req.url;
      store.set(key, res.clone());
    },
  };

  const originalCaches = (globalThis as { caches?: unknown }).caches;
  Object.defineProperty(globalThis, 'caches', {
    value: { default: mockCache },
    configurable: true,
    writable: true,
  });

  try {
    let upstreamCalls = 0;
    const handler = createWorkerHandler({
      fetchImpl: async () => {
        upstreamCalls += 1;
        return new Response(
          JSON.stringify({ success: true, stdout: 'cached-ok\n', stderr: '' }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      },
    });
    const { env } = makeEnv();
    const { ctx, pending } = makeContext();

    const makeReq = () =>
      new Request('https://mastery.example/api/rust/execute', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Origin: 'https://mastery.example',
        },
        body: JSON.stringify({ code: 'fn main() { println!("cached-ok"); }' }),
      });

    const firstRes = await handler.fetch(makeReq(), env, ctx);
    assert.equal(firstRes.status, 200);
    await Promise.all(pending);
    assert.equal(upstreamCalls, 1);
    assert.equal(store.size, 1);

    const cachedEntry = Array.from(store.values())[0];
    assert.equal(cachedEntry.headers.get('cache-control'), 'public, max-age=86400');

    const secondRes = await handler.fetch(makeReq(), env, ctx);
    assert.equal(secondRes.status, 200);
    const secondJson = (await secondRes.json()) as Record<string, unknown>;
    assert.equal(secondJson.cached, true);
    assert.equal(secondJson.stdout, 'cached-ok\n');
    assert.equal(upstreamCalls, 1);
  } finally {
    if (originalCaches === undefined) {
      delete (globalThis as { caches?: unknown }).caches;
    } else {
      Object.defineProperty(globalThis, 'caches', {
        value: originalCaches,
        configurable: true,
        writable: true,
      });
    }
  }
});
