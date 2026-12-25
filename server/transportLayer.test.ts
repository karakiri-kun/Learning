import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import {
  createRequestIdMiddleware,
  resolveTrustProxySetting,
} from './middleware/security.ts';
import { withServer } from './testHelpers.ts';

test('resolveTrustProxySetting accurately handles local-rustc fail-closed, dual-hop Cloud Run/Nginx, and explicit TRUST_PROXY_HOPS', () => {
  // 1. Local rustc ALWAYS disables trust proxy (fail-closed)
  assert.equal(
    resolveTrustProxySetting({ localRustc: true }, { NGINX_PORT: '8080', TRUST_PROXY_HOPS: '2' }),
    false
  );
  // 2. Cloud Run + Nginx dual-hop container defaults to 2 hops; Cloud Run alone defaults to 1 hop
  assert.equal(resolveTrustProxySetting({ localRustc: false }, { NGINX_PORT: '8080' }), 2);
  assert.equal(resolveTrustProxySetting({ localRustc: false }, { K_SERVICE: 'workbench' }), 1);
  // 3. Explicit TRUST_PROXY_HOPS wins and is clamped 0..5
  assert.equal(resolveTrustProxySetting({ localRustc: false }, { TRUST_PROXY_HOPS: '3' }), 3);
  assert.equal(resolveTrustProxySetting({ localRustc: false }, { TRUST_PROXY_HOPS: '99' }), 5);
  assert.equal(resolveTrustProxySetting({ localRustc: false }, { TRUST_PROXY_HOPS: '0' }), false);
  // 4. Default single-proxy deployment -> 0 (false)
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
