import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import express from 'express';
import {
  buildContentSecurityPolicy,
  createApiJsonErrorHandler,
  createCompressedStaticMiddleware,
  createCompressionMiddleware,
  createLocalRustcLoopbackGuard,
  createSameOriginApiGuard,
  createSecurityHeadersMiddleware,
  isLoopbackAddress,
  isLoopbackHostHeader,
  matchesIfNoneMatch,
  resolveServerHost,
  resolveTrustProxySetting,
} from './middleware/security.ts';
import { createRateLimiter } from './rateLimit.ts';
import { withServer } from './testHelpers.ts';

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

test('Same-origin API guard enforces Content-Type: application/json (415) and ignores spoofed X-Forwarded-Host without trust proxy', async () => {
  const directApp = express();
  // trust proxy is OFF by default
  directApp.use('/api', createSameOriginApiGuard(true));
  directApp.use(express.json({ limit: '100kb' }));
  directApp.post('/api/test', (req, res) => res.json({ ok: true, body: req.body }));
  directApp.use('/api', createApiJsonErrorHandler());

  await withServer(directApp, async (baseUrl) => {
    // 1. Missing / non-JSON Content-Type -> 415 Unsupported Media Type (blocks HTML <form> CSRF)
    const formPost = await fetch(`${baseUrl}/api/test`, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain' },
      body: 'hello',
    });
    assert.equal(formPost.status, 415);
    const formJson = (await formPost.json()) as { error: string };
    assert.ok(formJson.error.includes('application/json'));

    // 2. Spoofed X-Forwarded-Host when trust proxy is disabled MUST NOT bypass Origin mismatch
    const spoofed = await fetch(`${baseUrl}/api/test`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'https://evil.example',
        'X-Forwarded-Host': 'evil.example',
      },
      body: JSON.stringify({ ping: 1 }),
    });
    assert.equal(spoofed.status, 403);

    // 3. Cross-site Sec-Fetch-Site with mismatched Origin -> 403
    const crossSite = await fetch(`${baseUrl}/api/test`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Sec-Fetch-Site': 'cross-site',
        Origin: 'https://evil.example',
      },
      body: JSON.stringify({ ping: 1 }),
    });
    assert.equal(crossSite.status, 403);

    // 4. Malformed JSON -> 400 structured JSON
    const malformed = await fetch(`${baseUrl}/api/test`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{ bad json',
    });
    assert.equal(malformed.status, 400);
    assert.equal(((await malformed.json()) as { error: string }).error, 'Invalid JSON request body.');

    // 5. >100KB payload -> 413 structured JSON
    const oversized = await fetch(`${baseUrl}/api/test`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ big: 'x'.repeat(120_000) }),
    });
    assert.equal(oversized.status, 413);
  });

  // With trust proxy enabled, legitimate proxied X-Forwarded-Host matching Origin succeeds
  const proxiedApp = express();
  proxiedApp.set('trust proxy', 1);
  proxiedApp.use('/api', createSameOriginApiGuard(true));
  proxiedApp.use(express.json({ limit: '100kb' }));
  proxiedApp.post('/api/test', (_req, res) => res.json({ ok: true }));

  await withServer(proxiedApp, async (baseUrl) => {
    const okProxied = await fetch(`${baseUrl}/api/test`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'https://workbench.example.com',
        'X-Forwarded-Host': 'workbench.example.com',
      },
      body: JSON.stringify({ ok: true }),
    });
    assert.equal(okProxied.status, 200);
  });
});

test('createCompressedStaticMiddleware supports ETag 304 Not Modified, Brotli memory cache hits, and strict path confinement', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rbw-sec-static-'));
  const assetsDir = path.join(tmpDir, 'assets');
  fs.mkdirSync(assetsDir, { recursive: true });
  const jsPayload = `export const msg = "${'rust-beginner-workbench-'.repeat(140)}";`;
  fs.writeFileSync(path.join(assetsDir, 'app.js'), jsPayload, 'utf8');

  try {
    const app = express();
    app.use(createSecurityHeadersMiddleware(true));
    app.use(createCompressionMiddleware());
    app.use(createCompressedStaticMiddleware(tmpDir));
    app.use(express.static(tmpDir));

    await withServer(app, async (baseUrl) => {
      // 1. First request compresses with Brotli and returns ETag + immutable Cache-Control
      const first = await rawHttpGet(`${baseUrl}/assets/app.js`, {
        'Accept-Encoding': 'br, gzip',
      });
      assert.equal(first.status, 200);
      assert.equal(first.headers['content-encoding'], 'br');
      assert.equal(first.headers['cache-control'], 'public, max-age=31536000, immutable');
      const etag = String(first.headers.etag ?? '');
      assert.ok(etag.startsWith('W/"'));
      assert.equal(zlib.brotliDecompressSync(first.body).toString('utf8'), jsPayload);

      // 2. Conditional request with matching If-None-Match -> 304 Not Modified with empty body
      const notModified = await rawHttpGet(`${baseUrl}/assets/app.js`, {
        'Accept-Encoding': 'br, gzip',
        'If-None-Match': etag,
      });
      assert.equal(notModified.status, 304);
      assert.equal(notModified.body.length, 0);
      assert.equal(notModified.headers.etag, etag);

      // 3. Repeat unconditional request serves from in-memory compressed LRU cache cleanly
      const cachedHit = await rawHttpGet(`${baseUrl}/assets/app.js`, {
        'Accept-Encoding': 'br, gzip',
      });
      assert.equal(cachedHit.status, 200);
      assert.equal(cachedHit.headers['content-encoding'], 'br');
      assert.equal(zlib.brotliDecompressSync(cachedHit.body).toString('utf8'), jsPayload);

      // 4. Encoded path traversal blocked (never escapes rootDir)
      const traversal = await rawHttpGet(`${baseUrl}/..%2F..%2Fetc%2Fpasswd`, {
        'Accept-Encoding': 'br',
      });
      assert.equal(traversal.status, 404);

      // 5. Multi-ETag If-None-Match list & strong/weak comparison -> 304 Not Modified
      const strongVersion = etag.replace(/^W\//, '');
      const multiNotModified = await rawHttpGet(`${baseUrl}/assets/app.js`, {
        'Accept-Encoding': 'br, gzip',
        'If-None-Match': `"other-1", ${strongVersion}, "other-2"`,
      });
      assert.equal(multiNotModified.status, 304);
      assert.equal(multiNotModified.body.length, 0);

      // 6. Concurrent cold asset requests coalesce compression cleanly and return identical Brotli bodies
      const coldPayload = `export const cold = "${'concurrent-cold-coalesce-'.repeat(120)}";`;
      fs.writeFileSync(path.join(assetsDir, 'cold.js'), coldPayload, 'utf8');
      const burst = await Promise.all(
        Array.from({ length: 5 }, () =>
          rawHttpGet(`${baseUrl}/assets/cold.js`, { 'Accept-Encoding': 'br, gzip' })
        )
      );
      for (const resp of burst) {
        assert.equal(resp.status, 200);
        assert.equal(resp.headers['content-encoding'], 'br');
        assert.equal(zlib.brotliDecompressSync(resp.body).toString('utf8'), coldPayload);
      }
    });
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('matchesIfNoneMatch follows RFC 9110 weak comparison and O(1) sliding-window rate limiter enforces limits and Retry-After', async () => {
  assert.equal(matchesIfNoneMatch('*', 'W/"abc-123"'), true);
  assert.equal(matchesIfNoneMatch('W/"abc-123"', 'W/"abc-123"'), true);
  assert.equal(matchesIfNoneMatch('"abc-123"', 'W/"abc-123"'), true);
  assert.equal(matchesIfNoneMatch('"old-1", W/"abc-123", "old-2"', 'W/"abc-123"'), true);
  assert.equal(matchesIfNoneMatch('"old-1", "old-2"', 'W/"abc-123"'), false);
  assert.equal(matchesIfNoneMatch(undefined, 'W/"abc-123"'), false);

  const limiter = createRateLimiter({
    windowMs: 120,
    maxRequests: 2,
    message: 'Rate limit exceeded',
  });

  const hit = () => {
    let passed = false;
    let statusCode = 200;
    let retryAfter = '';
    const req = { ip: '127.0.0.99', socket: { remoteAddress: '127.0.0.99' } } as unknown as Parameters<
      typeof limiter
    >[0];
    const res = {
      setHeader(name: string, val: string) {
        if (name.toLowerCase() === 'retry-after') retryAfter = String(val);
      },
      status(code: number) {
        statusCode = code;
        return this;
      },
      json() {
        return this;
      },
    } as unknown as Parameters<typeof limiter>[1];
    limiter(req, res, () => {
      passed = true;
    });
    return { passed, statusCode, retryAfter };
  };

  assert.equal(hit().passed, true);
  assert.equal(hit().passed, true);
  const blocked = hit();
  assert.equal(blocked.passed, false);
  assert.equal(blocked.statusCode, 429);
  assert.ok(Number(blocked.retryAfter) >= 1);

  // After two windows elapse, weighted sliding counter fully resets in O(1)
  await new Promise((r) => setTimeout(r, 260));
  assert.equal(hit().passed, true);
});

test('resolveServerHost binds 127.0.0.1 by default when RUST_LOCAL_EXECUTION=true and createLocalRustcLoopbackGuard blocks LAN/proxied peers', () => {
  // 1. Default host resolution
  assert.deepEqual(resolveServerHost([], {}), {
    host: '0.0.0.0',
    explicit: false,
    localRustc: false,
  });
  assert.deepEqual(resolveServerHost([], { RUST_LOCAL_EXECUTION: 'true' }), {
    host: '127.0.0.1',
    explicit: false,
    localRustc: true,
  });
  assert.deepEqual(resolveServerHost(['--host', '127.0.0.1'], {}), {
    host: '127.0.0.1',
    explicit: true,
    localRustc: false,
  });
  assert.deepEqual(resolveServerHost([], { RUST_LOCAL_EXECUTION: 'true', HOST: '0.0.0.0' }), {
    host: '0.0.0.0',
    explicit: true,
    localRustc: true,
  });

  // 2. Loopback address matcher
  assert.equal(isLoopbackAddress('127.0.0.1'), true);
  assert.equal(isLoopbackAddress('::1'), true);
  assert.equal(isLoopbackAddress('::ffff:127.0.0.1'), true);
  assert.equal(isLoopbackAddress('192.168.1.42'), false);
  assert.equal(isLoopbackAddress('::ffff:10.0.0.8'), false);
  assert.equal(isLoopbackAddress(undefined), false);

  // 3. Loopback guard middleware behavior
  const runGuard = (
    enabled: boolean,
    remoteAddress: string | undefined,
    headers: Record<string, string> = { host: '127.0.0.1:3000' }
  ) => {
    const guard = createLocalRustcLoopbackGuard(() => enabled);
    let passed = false;
    let statusCode = 200;
    let body: unknown = null;
    const req = {
      headers,
      socket: { remoteAddress },
    } as unknown as Parameters<typeof guard>[0];
    const res = {
      status(code: number) {
        statusCode = code;
        return this;
      },
      json(payload: unknown) {
        body = payload;
        return this;
      },
    } as unknown as Parameters<typeof guard>[1];
    guard(req, res, () => {
      passed = true;
    });
    return { passed, statusCode, body };
  };

  // Disabled -> allows LAN peers (hosted Playground mode)
  assert.equal(runGuard(false, '192.168.1.50').passed, true);

  // Enabled -> allows direct loopback with loopback Host, blocks LAN peers, proxied requests, and DNS rebinding Host
  assert.equal(runGuard(true, '127.0.0.1', { host: 'localhost:3000' }).passed, true);
  assert.equal(runGuard(true, '127.0.0.1', { host: '127.0.0.1:3000' }).passed, true);
  assert.equal(runGuard(true, '::1', { host: '[::1]:3000' }).passed, true);
  assert.equal(runGuard(true, '::ffff:127.0.0.1', { host: '127.0.0.1' }).passed, true);

  const lanBlocked = runGuard(true, '192.168.1.50');
  assert.equal(lanBlocked.passed, false);
  assert.equal(lanBlocked.statusCode, 403);

  const proxiedBlocked = runGuard(true, '127.0.0.1', {
    host: '127.0.0.1:3000',
    'x-forwarded-for': '203.0.113.5',
  });
  assert.equal(proxiedBlocked.passed, false);
  assert.equal(proxiedBlocked.statusCode, 403);

  const rebindBlocked = runGuard(true, '127.0.0.1', {
    host: 'attacker.example:3000',
    origin: 'http://attacker.example:3000',
  });
  assert.equal(rebindBlocked.passed, false);
  assert.equal(rebindBlocked.statusCode, 403);
});

test('isLoopbackHostHeader blocks DNS rebinding in createSameOriginApiGuard and resolveTrustProxySetting distinguishes K_SERVICE vs NGINX_PORT', async () => {
  // 1. Pure loopback Host header validator
  assert.equal(isLoopbackHostHeader('localhost'), true);
  assert.equal(isLoopbackHostHeader('localhost:3000'), true);
  assert.equal(isLoopbackHostHeader('localhost:3000', 3000), true);
  assert.equal(isLoopbackHostHeader('localhost:3000', 4000), false);
  assert.equal(isLoopbackHostHeader('127.0.0.1'), true);
  assert.equal(isLoopbackHostHeader('127.0.0.1:3000'), true);
  assert.equal(isLoopbackHostHeader('[::1]'), true);
  assert.equal(isLoopbackHostHeader('[::1]:3000'), true);
  assert.equal(isLoopbackHostHeader('attacker.example'), false);
  assert.equal(isLoopbackHostHeader('attacker.example:3000'), false);
  assert.equal(isLoopbackHostHeader('localhost.attacker.example:3000'), false);
  assert.equal(isLoopbackHostHeader(''), false);
  assert.equal(isLoopbackHostHeader(undefined), false);

  // 2. Simulated DNS rebinding (Host: attacker.example, Origin: http://attacker.example) blocked with 403 when local rustc enabled
  const rebindGuard = createSameOriginApiGuard(true, () => true);
  const runSameOrigin = (headers: Record<string, string>) => {
    let passed = false;
    let statusCode = 200;
    const req = {
      method: 'POST',
      headers,
      app: { get: () => false },
    } as unknown as Parameters<typeof rebindGuard>[0];
    const res = {
      status(code: number) {
        statusCode = code;
        return this;
      },
      json() {
        return this;
      },
    } as unknown as Parameters<typeof rebindGuard>[1];
    rebindGuard(req, res, () => {
      passed = true;
    });
    return { passed, statusCode };
  };

  const rebindRes = runSameOrigin({
    'content-type': 'application/json',
    host: 'attacker.example:3000',
    origin: 'http://attacker.example:3000',
  });
  assert.equal(rebindRes.passed, false);
  assert.equal(rebindRes.statusCode, 403);

  const loopbackRes = runSameOrigin({
    'content-type': 'application/json',
    host: 'localhost:3000',
    origin: 'http://localhost:3000',
  });
  assert.equal(loopbackRes.passed, true);

  // 3. Trust proxy hops: K_SERVICE alone -> 1, NGINX_PORT -> 2, TRUST_PROXY_HOPS overrides, localRustc -> false
  assert.equal(resolveTrustProxySetting({ localRustc: false }, { K_SERVICE: 'workbench' }), 1);
  assert.equal(resolveTrustProxySetting({ localRustc: false }, { NGINX_PORT: '8080' }), 2);
  assert.equal(
    resolveTrustProxySetting({ localRustc: false }, { K_SERVICE: 'workbench', NGINX_PORT: '8080' }),
    2
  );
  assert.equal(
    resolveTrustProxySetting({ localRustc: false }, { K_SERVICE: 'workbench', TRUST_PROXY_HOPS: '3' }),
    3
  );
  assert.equal(
    resolveTrustProxySetting({ localRustc: true }, { K_SERVICE: 'workbench', NGINX_PORT: '8080' }),
    false
  );
});

test('buildContentSecurityPolicy permits minimal Supabase, Rust Playground, and Google Calendar origins while preserving strict production CSP', async () => {
  const prodCsp = buildContentSecurityPolicy(true);
  const devCsp = buildContentSecurityPolicy(false);

  const directives = (csp: string) =>
    Object.fromEntries(
      csp.split(';').map((part) => {
        const trimmed = part.trim();
        const spaceIdx = trimmed.indexOf(' ');
        return spaceIdx === -1
          ? [trimmed, '']
          : [trimmed.slice(0, spaceIdx), trimmed.slice(spaceIdx + 1)];
      })
    );

  const prod = directives(prodCsp);
  const dev = directives(devCsp);

  // Required Supabase, Rust Playground, Google Calendar, and Local LLM loopback origins present in both prod and dev
  for (const d of [prod, dev]) {
    assert.ok(d['connect-src'].includes('https://barlmjebqylivgtqsury.supabase.co'));
    assert.ok(d['connect-src'].includes('https://play.rust-lang.org'));
    assert.ok(d['connect-src'].includes('https://www.googleapis.com'));
    assert.ok(d['connect-src'].includes('http://localhost:11434'));
    assert.ok(d['connect-src'].includes('http://127.0.0.1:11434'));
    assert.ok(d['connect-src'].includes('http://localhost:1234'));
    assert.ok(d['connect-src'].includes('http://127.0.0.1:1234'));
    assert.ok(d['connect-src'].includes('blob:'));
    assert.ok(d['connect-src'].includes('data:'));
    assert.ok(d['script-src'].includes('https://www.youtube.com'));
    assert.ok(d['script-src'].includes('blob:'));
    assert.equal(d['worker-src'], "'self' blob:");
    assert.equal(d['frame-src'], "'self' https://www.youtube-nocookie.com https://www.youtube.com");
    assert.equal(d['object-src'], "'none'");
    assert.equal(d['base-uri'], "'self'");
  }

  // Production CSP stays strictly hardened: only wasm-unsafe-eval (never unsafe-eval), no unsafe-inline in script-src, unquoted blob:, and ZERO wildcards
  assert.equal(prod['script-src'].includes("'unsafe-eval'"), false);
  assert.equal(prod['script-src'].includes("'wasm-unsafe-eval'"), true);
  assert.equal(prod['script-src'].includes('unsafe-inline'), false);
  assert.equal(prodCsp.includes("'blob:'"), false);
  assert.equal(prodCsp.includes('*'), false);

  // Verify middleware actually attaches the updated CSP header over HTTP
  const app = express();
  app.use(createSecurityHeadersMiddleware(true));
  app.get('/csp-check', (_req, res) => res.json({ ok: true }));
  await withServer(app, async (baseUrl) => {
    const res = await fetch(`${baseUrl}/csp-check`);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('content-security-policy'), prodCsp);
  });
});
