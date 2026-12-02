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
  matchesIfNoneMatch,
  resolveServerHost,
} from './middleware/security.ts';
import { createRateLimiter } from './rateLimit.ts';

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
    headers: Record<string, string> = {}
  ) => {
    const guard = createLocalRustcLoopbackGuard(() => enabled);
    let passed = false;
    let statusCode = 200;
    const req = {
      headers,
      socket: { remoteAddress },
    } as unknown as Parameters<typeof guard>[0];
    const res = {
      status(code: number) {
        statusCode = code;
        return this;
      },
      json() {
        return this;
      },
    } as unknown as Parameters<typeof guard>[1];
    guard(req, res, () => {
      passed = true;
    });
    return { passed, statusCode };
  };

  // Disabled -> allows LAN peers (hosted Playground mode)
  assert.equal(runGuard(false, '192.168.1.50').passed, true);

  // Enabled -> allows direct loopback, blocks LAN peers & proxied requests with 403
  assert.equal(runGuard(true, '127.0.0.1').passed, true);
  assert.equal(runGuard(true, '::1').passed, true);
  assert.equal(runGuard(true, '::ffff:127.0.0.1').passed, true);

  const lanBlocked = runGuard(true, '192.168.1.50');
  assert.equal(lanBlocked.passed, false);
  assert.equal(lanBlocked.statusCode, 403);

  const proxiedBlocked = runGuard(true, '127.0.0.1', { 'x-forwarded-for': '203.0.113.5' });
  assert.equal(proxiedBlocked.passed, false);
  assert.equal(proxiedBlocked.statusCode, 403);
});

test('containsUnsafeLocalHostOps blocks grouped imports, wildcard std imports, inline asm, unsafe blocks, raw pointers, threads, and linker symbol attributes', async () => {
  const { containsUnsafeLocalHostOps } = await import('./localRustc.ts');

  // Safe beginner snippets (even with comments or variable names containing keywords)
  assert.equal(
    containsUnsafeLocalHostOps(`fn main() {
      // use std::{fs}; unsafe { core::arch::asm!("nop"); }
      let unsafe_count: i32 = 42;
      println!("unsafe_count = {}", unsafe_count);
    }`),
    false
  );

  // Blocked patterns that previously bypassed simple std::fs:: regexes
  const blockedSnippets = [
    'use std::{fs}; fn main() {}',
    'use std::{env, process::Command}; fn main() {}',
    'use std::*; fn main() {}',
    'use core::{ptr, arch}; fn main() {}',
    'fn main() { unsafe { } }',
    'fn main() { core::arch::asm!("nop"); }',
    'core::arch::global_asm!("nop"); fn main() {}',
    'fn main() { let p = std::ptr::null::<u8>(); }',
    'fn main() { std::thread::spawn(|| {}); }',
    '#[export_name = "system"] fn hijack() {} fn main() {}',
    '#[no_mangle] pub extern "C" fn hijack() {} fn main() {}',
    '#[link_section = ".init_array"] static X: usize = 0; fn main() {}',
  ];

  for (const snippet of blockedSnippets) {
    assert.equal(
      containsUnsafeLocalHostOps(snippet),
      true,
      `Expected containsUnsafeLocalHostOps to block: ${snippet}`
    );
  }
});

test('rustLexer scientific notation and specGuard eprintln!, raw-string &str, and unclosed char literal vs lifetime accuracy', async () => {
  const { tokenizeRust } = await import('../src/utils/rustLexer.ts');
  const { detectForbiddenRustConcepts } = await import('../src/utils/specGuard.ts');

  // 1. Scientific notation floats tokenize as single number tokens
  const sciTokens = tokenizeRust('let a = 1e5; let b = 2.5e-3; let c = 1_000.0E+4f64;').filter(
    (t) => t.type === 'number'
  );
  assert.deepEqual(
    sciTokens.map((t) => t.value),
    ['1e5', '2.5e-3', '1_000.0E+4f64']
  );

  // 2. eprintln! and eprint! format strings are allowed without triggering &str warnings
  assert.deepEqual(
    detectForbiddenRustConcepts('fn main() { let x = 5; eprintln!("debug x = {}", x); }'),
    []
  );

  // 3. Raw string literal bindings are caught as &str outside format macros
  const rawStrMatches = detectForbiddenRustConcepts(
    'fn main() { let s = r#"raw string variable"#; println!("{}", s); }'
  );
  assert.ok(
    rawStrMatches.some((m) => m.concept.includes('&str')),
    'Expected raw string binding outside println! to be flagged as string (&str)'
  );

  // 4. Unclosed 1-character char literal typo is NOT misdiagnosed as a lifetime
  const unclosedCharMatches = detectForbiddenRustConcepts("fn main() { let c: char = 'a; }");
  assert.equal(
    unclosedCharMatches.some((m) => m.concept.includes('lifetime')),
    false,
    'Unclosed char literal should not be misdiagnosed as a forbidden lifetime'
  );

  // 5. Genuine lifetimes (&'a, &'static, <'a>) ARE still flagged
  assert.ok(
    detectForbiddenRustConcepts("fn main() { let r: &'static i32 = &5; }").some(
      (m) => m.concept.includes('lifetime')
    )
  );
});

test('Scalar task verifiers block println!(false) gaming on l1-t1 and accept f64 arithmetic/scientific expressions on l2-t1', async () => {
  const { verifyMiniTask } = await import('../src/utils/taskVerifier.ts');
  const okExec = (stdout: string) => ({
    success: true,
    exitCode: 0,
    stdout,
    stderr: '',
    durationMs: 12,
    cached: false,
  });

  // 1. Gaming l1-t1 by printing literal false while door_locked stays true -> rejected as partial
  const gamedL1T1 = verifyMiniTask(
    'l1-t1',
    `fn main() {
      let door_locked: bool = true;
      println!("door_locked = {}", false);
    }`,
    okExec('door_locked = false\n')
  );
  assert.notEqual(gamedL1T1?.status, 'pass');

  // 2. Legitimate l1-t1 with door_locked = false -> passes
  const validL1T1 = verifyMiniTask(
    'l1-t1',
    `fn main() {
      let door_locked: bool = false;
      println!("door_locked = {}", door_locked);
    }`,
    okExec('door_locked = false\n')
  );
  assert.equal(validL1T1?.status, 'pass');

  // 3. l2-t1 with f64 arithmetic expression (no type annotation) -> passes
  const exprL2T1 = verifyMiniTask(
    'l2-t1',
    `fn main() {
      let coins = 1_000;
      let binary_ten = 0b1010;
      let answer = 42u8;
      let speed = 10.0 + 2.5;
      println!("{} {} {} {}", coins, binary_ten, answer, speed);
    }`,
    okExec('1000 10 42 12.5\n')
  );
  assert.equal(exprL2T1?.status, 'pass');

  // 4. l2-t1 with scientific notation float literal -> passes
  const sciL2T1 = verifyMiniTask(
    'l2-t1',
    `fn main() {
      let coins = 1_000;
      let binary_ten = 0b1010;
      let answer = 42u8;
      let speed = 1.25e1;
      println!("{} {} {} {}", coins, binary_ten, answer, speed);
    }`,
    okExec('1000 10 42 12.5\n')
  );
  assert.equal(sciL2T1?.status, 'pass');
});

test('resolveGeminiModels supports GEMINI_FAST_MODEL and GEMINI_REASONING_MODEL environment overrides', async () => {
  const { resolveGeminiModels } = await import('./ai/routing.ts');
  const prevFast = process.env.GEMINI_FAST_MODEL;
  const prevReasoning = process.env.GEMINI_REASONING_MODEL;
  try {
    process.env.GEMINI_FAST_MODEL = 'gemini-custom-fast';
    process.env.GEMINI_REASONING_MODEL = 'gemini-custom-pro';
    const models = resolveGeminiModels();
    assert.equal(models.fast, 'gemini-custom-fast');
    assert.equal(models.reasoning, 'gemini-custom-pro');
  } finally {
    if (prevFast === undefined) delete process.env.GEMINI_FAST_MODEL;
    else process.env.GEMINI_FAST_MODEL = prevFast;
    if (prevReasoning === undefined) delete process.env.GEMINI_REASONING_MODEL;
    else process.env.GEMINI_REASONING_MODEL = prevReasoning;
  }
});

test('killProcessTree, defaultExecFile on win32/POSIX, StringDecoder multibyte UTF-8 chunks, buildSafeCompilerEnv, and #[path]/mod compile-time file read protection', async () => {
  const {
    buildSafeCompilerEnv,
    containsUnsafeLocalHostOps,
    defaultExecFile,
    executeWithLocalRustc,
    killProcessTree,
  } = await import('./localRustc.ts');

  // 1. killProcessTree on win32 invokes taskkill /pid <pid> /T /F and awaits completion
  const taskkillCalls: Array<{ file: string; args: readonly string[]; windowsHide?: boolean }> = [];
  const winDirectKills: Array<{ pid: number; signal?: NodeJS.Signals | number }> = [];
  await killProcessTree(4242, 'win32', {
    execTaskkill: (file, args, opts, cb) => {
      taskkillCalls.push({ file, args, windowsHide: opts.windowsHide });
      cb(null);
    },
    killFn: (pid, signal) => {
      winDirectKills.push({ pid, signal });
      return true;
    },
  });
  assert.equal(taskkillCalls.length, 1);
  assert.equal(taskkillCalls[0].file, 'taskkill');
  assert.deepEqual(taskkillCalls[0].args, ['/pid', '4242', '/T', '/F']);
  assert.equal(taskkillCalls[0].windowsHide, true);
  assert.equal(winDirectKills.length, 0);

  // 2. If taskkill errors on win32, killProcessTree falls back to direct killFn(pid, 'SIGKILL')
  await killProcessTree(5151, 'win32', {
    execTaskkill: (_file, _args, _opts, cb) => {
      cb(new Error('taskkill unavailable'));
    },
    killFn: (pid, signal) => {
      winDirectKills.push({ pid, signal });
      return true;
    },
  });
  assert.deepEqual(winDirectKills, [{ pid: 5151, signal: 'SIGKILL' }]);

  // 3. killProcessTree on POSIX kills negative process group (-pid) first, falling back to pid
  const posixKills: Array<{ pid: number; signal?: NodeJS.Signals | number }> = [];
  await killProcessTree(7777, 'linux', {
    killFn: (pid, signal) => {
      posixKills.push({ pid, signal });
      if (pid < 0) throw new Error('ESRCH group');
      return true;
    },
  });
  assert.deepEqual(posixKills, [
    { pid: -7777, signal: 'SIGKILL' },
    { pid: 7777, signal: 'SIGKILL' },
  ]);

  // 4. defaultExecFile uses the unified spawn + killTree pipeline even when platform === 'win32'
  const treeKilledOnWin32: Array<{ pid: number | undefined; platform: NodeJS.Platform }> = [];
  await assert.rejects(
    () =>
      defaultExecFile(
        process.execPath,
        ['-e', 'setTimeout(() => {}, 5000)'],
        {
          timeout: 60,
          platform: 'win32',
          killTreeImpl: async (pid, platform) => {
            treeKilledOnWin32.push({ pid, platform });
            await killProcessTree(pid, process.platform);
          },
        }
      ),
    (err: Error & { killed?: boolean }) => Boolean(err.killed)
  );
  assert.equal(treeKilledOnWin32.length, 1);
  assert.equal(treeKilledOnWin32[0].platform, 'win32');
  assert.ok((treeKilledOnWin32[0].pid ?? 0) > 0);

  // 5. defaultExecFile decodes split multibyte UTF-8 characters ('🦀' = 4 bytes) across pipe chunks without U+FFFD corruption
  const splitUtf8Res = await defaultExecFile(
    process.execPath,
    [
      '-e',
      `const buf = Buffer.from('crab=🦀!\\n', 'utf8');
       process.stdout.write(buf.subarray(0, 7));
       setTimeout(() => process.stdout.write(buf.subarray(7)), 15);`,
    ],
    { timeout: 2_000 }
  );
  assert.equal(splitUtf8Res.stdout, 'crab=🦀!\n');
  assert.equal(splitUtf8Res.stdout.includes('\uFFFD'), false);

  // 6. buildSafeCompilerEnv strips GEMINI_API_KEY and RUSTC_WRAPPER/RUSTFLAGS/LD_PRELOAD while preserving toolchain vars
  const sanitizedCompilerEnv = buildSafeCompilerEnv({
    PATH: '/usr/local/bin:/usr/bin',
    RUSTUP_HOME: '/home/dev/.rustup',
    CARGO_HOME: '/home/dev/.cargo',
    SYSTEMROOT: 'C:\\Windows',
    GEMINI_API_KEY: 'secret-gemini-key',
    RUSTC_WRAPPER: '/tmp/evil-wrapper',
    RUSTFLAGS: '-C linker=/tmp/evil',
    LD_PRELOAD: '/tmp/evil.so',
  });
  assert.equal(sanitizedCompilerEnv.PATH, '/usr/local/bin:/usr/bin');
  assert.equal(sanitizedCompilerEnv.RUSTUP_HOME, '/home/dev/.rustup');
  assert.equal(sanitizedCompilerEnv.SYSTEMROOT, 'C:\\Windows');
  assert.equal(sanitizedCompilerEnv.GEMINI_API_KEY, undefined);
  assert.equal(sanitizedCompilerEnv.RUSTC_WRAPPER, undefined);
  assert.equal(sanitizedCompilerEnv.RUSTFLAGS, undefined);
  assert.equal(sanitizedCompilerEnv.LD_PRELOAD, undefined);

  // Verify Step 1 rustc invocation receives sanitized compilerEnv without GEMINI_API_KEY
  let rustcCompileEnv: NodeJS.ProcessEnv | undefined;
  await executeWithLocalRustc('fn main() { println!("ok"); }', {
    env: {
      PATH: '/usr/bin',
      GEMINI_API_KEY: 'top-secret',
      RUSTC_WRAPPER: '/tmp/hijack',
    },
    execFileImpl: async (file, _args, opts) => {
      if (file === 'rustc') {
        rustcCompileEnv = opts.env;
      }
      return { stdout: 'ok\n', stderr: '' };
    },
  });
  assert.ok(rustcCompileEnv);
  assert.equal(rustcCompileEnv.PATH, '/usr/bin');
  assert.equal(rustcCompileEnv.GEMINI_API_KEY, undefined);
  assert.equal(rustcCompileEnv.RUSTC_WRAPPER, undefined);

  // 7. containsUnsafeLocalHostOps blocks #[path = "..."] and external `mod foo;` compile-time file reads & `use std as s;`
  assert.equal(
    containsUnsafeLocalHostOps('#[path = "/etc/passwd"] mod leaked; fn main() {}'),
    true
  );
  assert.equal(
    containsUnsafeLocalHostOps('#[cfg_attr(all(), path = "/etc/hosts")] mod leaked; fn main() {}'),
    true
  );
  assert.equal(containsUnsafeLocalHostOps('mod secret_file; fn main() {}'), true);
  assert.equal(containsUnsafeLocalHostOps('use std as s; fn main() {}'), true);
});

test('buildContentSecurityPolicy permits minimal Firebase Auth and Google Calendar origins while preserving strict production CSP', async () => {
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

  // Required Google/Firebase origins present in both prod and dev (with exact pinned authDomain)
  for (const d of [prod, dev]) {
    assert.ok(d['script-src'].includes('https://apis.google.com'));
    assert.ok(d['connect-src'].includes('https://play.rust-lang.org'));
    assert.ok(d['connect-src'].includes('https://identitytoolkit.googleapis.com'));
    assert.ok(d['connect-src'].includes('https://securetoken.googleapis.com'));
    assert.ok(d['connect-src'].includes('https://www.googleapis.com'));
    assert.ok(d['frame-src'].includes('https://gen-lang-client-0356877739.firebaseapp.com'));
    assert.ok(d['frame-src'].includes('https://accounts.google.com'));
    assert.equal(d['object-src'], "'none'");
    assert.equal(d['base-uri'], "'self'");
  }

  // Production CSP stays strictly hardened: no unsafe-eval, no unsafe-inline in script-src, and ZERO wildcards
  assert.equal(prod['script-src'].includes('unsafe-eval'), false);
  assert.equal(prod['script-src'].includes('unsafe-inline'), false);
  assert.equal(prodCsp.includes('*'), false);

  // When no firebase-applet-config authDomain is provided, fallback still narrows frame-src to firebaseapp.com
  const fallbackCsp = buildContentSecurityPolicy(true, null);
  assert.ok(fallbackCsp.includes("frame-src 'self' https://*.firebaseapp.com https://accounts.google.com"));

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




