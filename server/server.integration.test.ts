import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import express from 'express';
import {
  createApiJsonErrorHandler,
  createCompressedStaticMiddleware,
  createCompressionMiddleware,
  createSameOriginApiGuard,
  createSecurityHeadersMiddleware,
} from './middleware/security.ts';
import { createRustRouter } from './routes/rustRoutes.ts';
import { AsyncSemaphore, createRateLimiter } from './rateLimit.ts';
import {
  clearExecCacheForTests,
  executeOnRustPlayground,
  getPlaygroundSemaphoreCounts,
} from './rustPlayground.ts';
import { withServer } from './testHelpers.ts';

test('Security headers: production CSP strips unsafe-inline from script-src while dev keeps it', async () => {
  const prodApp = express();
  prodApp.use(createSecurityHeadersMiddleware(true));
  prodApp.get('/ping', (_req, res) => res.json({ ok: true }));

  await withServer(prodApp, async (baseUrl) => {
    const res = await fetch(`${baseUrl}/ping`);
    const csp = res.headers.get('content-security-policy') ?? '';
    const scriptDirective = csp
      .split(';')
      .map((s) => s.trim())
      .find((s) => s.startsWith('script-src'));
    assert.equal(
      scriptDirective,
      "script-src 'self' 'wasm-unsafe-eval' blob: https://www.youtube.com https://cdn.jsdelivr.net"
    );
    assert.equal(scriptDirective?.includes('unsafe-inline'), false);
    assert.equal(scriptDirective?.includes("'unsafe-eval'"), false);
    assert.equal(scriptDirective?.includes("'wasm-unsafe-eval'"), true);
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
  });

  const devApp = express();
  devApp.use(createSecurityHeadersMiddleware(false));
  devApp.get('/ping', (_req, res) => res.json({ ok: true }));

  await withServer(devApp, async (baseUrl) => {
    const res = await fetch(`${baseUrl}/ping`);
    const csp = res.headers.get('content-security-policy') ?? '';
    assert.ok(csp.includes("script-src 'self' 'wasm-unsafe-eval' blob: 'unsafe-inline' 'unsafe-eval'"));
  });
});

test('Same-origin API guard: prod rejects cross-host localhost Origin with 403 while dev permits localhost', async () => {
  const prodApp = express();
  prodApp.set('trust proxy', 1);
  prodApp.use('/api', createSameOriginApiGuard(true));
  prodApp.post('/api/test', (_req, res) => res.json({ ok: true }));

  await withServer(prodApp, async (baseUrl) => {
    const blocked = await fetch(`${baseUrl}/api/test`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'http://localhost:9999',
        'X-Forwarded-Host': 'app.example.com',
      },
      body: '{}',
    });
    assert.equal(blocked.status, 403);

    const sameHost = await fetch(`${baseUrl}/api/test`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'https://app.example.com',
        'X-Forwarded-Host': 'app.example.com',
      },
      body: '{}',
    });
    assert.equal(sameHost.status, 200);
  });

  const devApp = express();
  devApp.set('trust proxy', 1);
  devApp.use('/api', createSameOriginApiGuard(false));
  devApp.post('/api/test', (_req, res) => res.json({ ok: true }));

  await withServer(devApp, async (baseUrl) => {
    const devLocal = await fetch(`${baseUrl}/api/test`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'http://localhost:5173',
        'X-Forwarded-Host': 'localhost:3000',
      },
      body: '{}',
    });
    assert.equal(devLocal.status, 200);
  });
});

test('POST /api/rust/execute validates empty/oversized code (400) and enforces rate limit (429 + Retry-After)', async () => {
  const app = express();
  app.use(express.json({ limit: '100kb' }));
  app.use(
    createRustRouter({
      maxCodeLength: 32_768,
      executeLimiter: createRateLimiter({
        windowMs: 60_000,
        maxRequests: 2,
        message: 'Too many rustc requests.',
      }),
      warmLimiter: createRateLimiter({
        windowMs: 60_000,
        maxRequests: 10,
        message: 'Too many warm requests.',
      }),
    })
  );

  await withServer(app, async (baseUrl) => {
    const emptyRes = await fetch(`${baseUrl}/api/rust/execute`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: '   ' }),
    });
    assert.equal(emptyRes.status, 400);

    const hugeRes = await fetch(`${baseUrl}/api/rust/execute`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: 'a'.repeat(33_000) }),
    });
    assert.equal(hugeRes.status, 400);

    const limitedRes = await fetch(`${baseUrl}/api/rust/execute`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: 'fn main() {}' }),
    });
    assert.equal(limitedRes.status, 429);
    assert.ok(Number(limitedRes.headers.get('retry-after')) >= 1);
  });
});

test('AsyncSemaphore: aborting a queued waiter rejects immediately, removes it from queue, and hands permit cleanly to next waiter', async () => {
  const sem = new AsyncSemaphore(1);

  const release1 = await sem.acquire('high');
  assert.equal(sem.getActiveCount(), 1);
  assert.equal(sem.getQueuedCount(), 0);

  const acA = new AbortController();
  const waiterA = sem.acquire('high', acA.signal);
  const waiterB = sem.acquire('high');

  assert.equal(sem.getQueuedCount(), 2);

  acA.abort();
  await assert.rejects(() => waiterA, /CLIENT_ABORTED/);
  assert.equal(sem.getQueuedCount(), 1);

  release1();
  assert.equal(sem.getActiveCount(), 1);
  assert.equal(sem.getQueuedCount(), 0);

  const releaseB = await waiterB;
  assert.equal(sem.getActiveCount(), 1);

  releaseB();
  assert.equal(sem.getActiveCount(), 0);
  assert.equal(sem.getQueuedCount(), 0);
});

function rawHttpGet(
  url: string,
  headers: Record<string, string>
): Promise<{ status: number; headers: http.IncomingHttpHeaders; body: Buffer }> {
  return new Promise((resolve, reject) => {
    const req = http.get(url, { headers }, (res) => {
      const chunks: Buffer[] = [];
      res.on('data', (chunk: Buffer) => chunks.push(chunk));
      res.on('end', () =>
        resolve({
          status: res.statusCode ?? 0,
          headers: res.headers,
          body: Buffer.concat(chunks),
        })
      );
    });
    req.on('error', reject);
  });
}

test('createApiJsonErrorHandler returns clean JSON for 400/413 and compression middlewares negotiate br/gzip safely', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rbw-static-test-'));
  const assetsDir = path.join(tmpDir, 'assets');
  fs.mkdirSync(assetsDir, { recursive: true });
  const bigJs = `console.log("${'rust-workbench-'.repeat(160)}");`;
  const tinyJs = 'console.log("tiny");';
  fs.writeFileSync(path.join(assetsDir, 'bundle.js'), bigJs, 'utf8');
  fs.writeFileSync(path.join(assetsDir, 'tiny.js'), tinyJs, 'utf8');

  try {
    const app = express();
    app.use(createCompressionMiddleware());
    app.use(express.json({ limit: '100kb' }));

    app.post('/api/echo', (req, res) => res.json({ received: req.body }));
    app.get('/api/big-json', (_req, res) =>
      res.json({ payload: 'hello-rust-'.repeat(200) })
    );
    app.get('/api/tiny-json', (_req, res) => res.json({ ok: true }));
    app.get('/api/sse', (_req, res) => {
      res.setHeader('Content-Type', 'text/event-stream');
      res.send(`data: ${'x'.repeat(2000)}\n\n`);
    });
    app.use('/api', createApiJsonErrorHandler());

    app.use(createCompressedStaticMiddleware(tmpDir));
    app.use(express.static(tmpDir));

    await withServer(app, async (baseUrl) => {
      const badJsonRes = await fetch(`${baseUrl}/api/echo`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{ invalid json',
      });
      assert.equal(badJsonRes.status, 400);
      assert.ok((badJsonRes.headers.get('content-type') ?? '').includes('application/json'));
      const badJsonBody = (await badJsonRes.json()) as { error: string };
      assert.equal(badJsonBody.error, 'Invalid JSON request body.');

      const hugeRes = await fetch(`${baseUrl}/api/echo`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ data: 'a'.repeat(120_000) }),
      });
      assert.equal(hugeRes.status, 413);
      const hugeBody = (await hugeRes.json()) as { error: string };
      assert.ok(hugeBody.error.includes('100 KB'));

      const brJson = await rawHttpGet(`${baseUrl}/api/big-json`, {
        'Accept-Encoding': 'br, gzip',
      });
      assert.equal(brJson.status, 200);
      assert.equal(brJson.headers['content-encoding'], 'br');
      const decompressedJson = JSON.parse(zlib.brotliDecompressSync(brJson.body).toString('utf8'));
      assert.equal(decompressedJson.payload, 'hello-rust-'.repeat(200));

      const tinyJson = await rawHttpGet(`${baseUrl}/api/tiny-json`, {
        'Accept-Encoding': 'br, gzip',
      });
      assert.equal(tinyJson.headers['content-encoding'], undefined);

      const sseRes = await rawHttpGet(`${baseUrl}/api/sse`, {
        'Accept-Encoding': 'br, gzip',
      });
      assert.equal(sseRes.headers['content-encoding'], undefined);

      const brAsset = await rawHttpGet(`${baseUrl}/assets/bundle.js`, {
        'Accept-Encoding': 'br, gzip',
      });
      assert.equal(brAsset.status, 200);
      assert.equal(brAsset.headers['content-encoding'], 'br');
      assert.equal(brAsset.headers['cache-control'], 'public, max-age=31536000, immutable');
      assert.equal(zlib.brotliDecompressSync(brAsset.body).toString('utf8'), bigJs);

      const tinyAsset = await rawHttpGet(`${baseUrl}/assets/tiny.js`, {
        'Accept-Encoding': 'br, gzip',
      });
      assert.equal(tinyAsset.status, 200);
      assert.equal(tinyAsset.headers['content-encoding'], undefined);
      assert.equal(tinyAsset.body.toString('utf8'), tinyJs);

      const traversal = await rawHttpGet(`${baseUrl}/..%2Fpackage.json`, {
        'Accept-Encoding': 'br',
      });
      assert.equal(traversal.status, 404);
    });
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('executeOnRustPlayground: retries 503, caches results, clamps output, coalesces safely, and releases semaphore on abort', async () => {
  clearExecCacheForTests();
  const originalFetch = globalThis.fetch;

  try {
    let fetchCalls = 0;
    globalThis.fetch = (async () => {
      fetchCalls++;
      if (fetchCalls === 1) {
        return new Response('Service Unavailable', { status: 503 });
      }
      return new Response(
        JSON.stringify({
          success: true,
          stdout: 'Z'.repeat(40_000),
          stderr: '',
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }) as typeof fetch;

    const code1 = `fn main() { println!("retry_${Date.now()}"); }`;
    const first = await executeOnRustPlayground(code1, 5_000, 'high');
    assert.equal(first.ok, true);
    assert.equal(first.success, true);
    assert.equal(first.cached, false);
    assert.ok(first.stdout.includes('[output truncated]'));
    assert.equal(fetchCalls, 2);

    const second = await executeOnRustPlayground(code1, 5_000, 'high');
    assert.equal(second.ok, true);
    assert.equal(second.cached, true);
    assert.equal(fetchCalls, 2);

    let sharedFetches = 0;
    const fetchGate: { release: (() => void) | null } = { release: null };
    globalThis.fetch = ((_url: unknown, init?: RequestInit) => {
      sharedFetches++;
      return new Promise<Response>((resolve, reject) => {
        const sig = init?.signal;
        const onAbort = () => reject(new Error('AbortError'));
        sig?.addEventListener('abort', onAbort, { once: true });
        fetchGate.release = () => {
          sig?.removeEventListener('abort', onAbort);
          resolve(
            new Response(
              JSON.stringify({ success: true, stdout: 'shared-ok\n', stderr: '' }),
              { status: 200, headers: { 'Content-Type': 'application/json' } }
            )
          );
        };
      });
    }) as typeof fetch;

    const code2 = `fn main() { println!("coalesce_${Date.now()}"); }`;
    const abortA = new AbortController();
    const abortB = new AbortController();
    const pA = executeOnRustPlayground(code2, 5_000, 'high', abortA.signal);
    const pB = executeOnRustPlayground(code2, 5_000, 'high', abortB.signal);

    await new Promise((r) => setTimeout(r, 10));
    assert.equal(sharedFetches, 1);

    abortA.abort();
    const resA = await pA;
    assert.equal(resA.ok, false);
    assert.equal(resA.error, 'Request canceled by client.');

    fetchGate.release?.();
    const resB = await pB;
    assert.equal(resB.ok, true);
    assert.equal(resB.stdout, 'shared-ok\n');
    assert.equal(getPlaygroundSemaphoreCounts().active, 0);

    const abortState: { upstreamAborted: boolean } = { upstreamAborted: false };
    globalThis.fetch = ((_url: unknown, init?: RequestInit) => {
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener(
          'abort',
          () => {
            abortState.upstreamAborted = true;
            reject(new Error('AbortError'));
          },
          { once: true }
        );
      });
    }) as typeof fetch;

    const abortSolo = new AbortController();
    const pSolo = executeOnRustPlayground(
      `fn main() { println!("abort_solo_${Date.now()}"); }`,
      5_000,
      'high',
      abortSolo.signal
    );
    await new Promise((r) => setTimeout(r, 10));
    abortSolo.abort();
    const resSolo = await pSolo;
    assert.equal(resSolo.ok, false);
    assert.equal(resSolo.error, 'Request canceled by client.');
    await new Promise((r) => setTimeout(r, 15));
    assert.equal(abortState.upstreamAborted, true);
    assert.equal(getPlaygroundSemaphoreCounts().active, 0);
  } finally {
    globalThis.fetch = originalFetch;
    clearExecCacheForTests();
  }
});

test('Unknown /api/* routes return JSON 404 including purged AI and problem-bank endpoints', async () => {
  const app = express();
  app.use(express.json());
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API route not found.' });
  });
  app.use('/api', createApiJsonErrorHandler());

  await withServer(app, async (baseUrl) => {
    for (const route of [
      '/api/does-not-exist',
      '/api/tutor/stream',
      '/api/mentor/stream',
      '/api/camp/generate',
      '/api/problem-bank/dynamic',
    ]) {
      const missingApi = await fetch(`${baseUrl}${route}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{}',
      });
      assert.equal(missingApi.status, 404, `Expected 404 for ${route}`);
      assert.match(missingApi.headers.get('content-type') ?? '', /application\/json/);
      const missingJson = (await missingApi.json()) as { error: string };
      assert.equal(missingJson.error, 'API route not found.');
    }
  });
});
