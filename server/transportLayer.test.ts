import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import express from 'express';
import {
  createRequestIdMiddleware,
  resolveTrustProxySetting,
} from './middleware/security.ts';
import {
  createSseSession,
  drainActiveSseSessions,
  getActiveSseSessionCount,
} from './ai/sseSession.ts';

async function withServer(
  app: express.Express,
  fn: (baseUrl: string) => Promise<void>
): Promise<void> {
  const server = http.createServer(app);
  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve());
  });
  const addr = server.address();
  assert.ok(addr && typeof addr === 'object');
  const baseUrl = `http://127.0.0.1:${addr.port}`;
  try {
    await fn(baseUrl);
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  }
}

test('resolveTrustProxySetting accurately handles local-rustc fail-closed, dual-hop Cloud Run/Nginx, and explicit TRUST_PROXY_HOPS', () => {
  // 1. Local rustc ALWAYS disables trust proxy (fail-closed)
  assert.equal(
    resolveTrustProxySetting({ localRustc: true }, { NGINX_PORT: '8080', TRUST_PROXY_HOPS: '2' }),
    false
  );
  // 2. Cloud Run / Nginx container defaults to 2 hops
  assert.equal(resolveTrustProxySetting({ localRustc: false }, { NGINX_PORT: '8080' }), 2);
  assert.equal(resolveTrustProxySetting({ localRustc: false }, { K_SERVICE: 'workbench' }), 2);
  // 3. Explicit TRUST_PROXY_HOPS wins and is clamped 0..5
  assert.equal(resolveTrustProxySetting({ localRustc: false }, { TRUST_PROXY_HOPS: '3' }), 3);
  assert.equal(resolveTrustProxySetting({ localRustc: false }, { TRUST_PROXY_HOPS: '99' }), 5);
  assert.equal(resolveTrustProxySetting({ localRustc: false }, { TRUST_PROXY_HOPS: '0' }), false);
  // 4. Default single-proxy deployment -> 1 hop
  assert.equal(resolveTrustProxySetting({ localRustc: false }, {}), false);
});

test('createRequestIdMiddleware preserves safe X-Request-Id and replaces unsafe/missing values', async () => {
  const app = express();
  app.use(createRequestIdMiddleware());
  app.get('/echo', (_req, res) => res.json({ ok: true }));

  await withServer(app, async (baseUrl) => {
    const echoed = await fetch(`${baseUrl}/echo`, {
      headers: { 'X-Request-Id': 'client-trace-12345' },
    });
    assert.equal(echoed.headers.get('x-request-id'), 'client-trace-12345');

    const sanitized = await fetch(`${baseUrl}/echo`, {
      headers: { 'X-Request-Id': 'bad value with spaces!' },
    });
    const generatedId = sanitized.headers.get('x-request-id') ?? '';
    assert.notEqual(generatedId, 'bad value with spaces!');
    assert.match(generatedId, /^[A-Za-z0-9._-]{8,64}$/);
  });
});

test('createSseSession sends X-Accel-Buffering: no, flushes retry/open comment, numbers frames, and broadcasts reconnect on drain', async () => {
  const app = express();
  app.use(createRequestIdMiddleware());
  app.get('/stream', (_req, res) => {
    const session = createSseSession(res, 60_000);
    session.sendEvent({ type: 'chunk', text: 'hello' });
    // Trigger graceful server drain shortly after opening
    setTimeout(() => {
      drainActiveSseSessions('server-restarting');
    }, 30);
  });

  await withServer(app, async (baseUrl) => {
    const res = await fetch(`${baseUrl}/stream`, {
      headers: { 'X-Request-Id': 'sse-trace-987654' },
    });
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('x-accel-buffering'), 'no');
    assert.equal(res.headers.get('x-request-id'), 'sse-trace-987654');
    assert.ok((res.headers.get('content-type') ?? '').includes('text/event-stream'));

    const body = await res.text();
    assert.ok(body.includes('retry: 2500\n\n: stream-open\n\n'));
    assert.ok(body.includes('data: {"type":"chunk","text":"hello"}\n\n'));
    assert.ok(body.includes('data: {"type":"reconnect","reason":"server-restarting"'));
    assert.equal(getActiveSseSessionCount(), 0);
  });
});
