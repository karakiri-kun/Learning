import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildExecCacheKey,
  clampPlaygroundOutput,
  clearExecCacheForTests,
  executeOnRustPlayground,
  getPlaygroundSemaphoreCounts,
  isPlaygroundCoolingDown,
  parseRetryAfterMs,
  resetPlaygroundCircuitForTests,
} from './rustPlayground.ts';
import {
  buildDockerRustcArgs,
  buildSafeChildEnv,
  containsUnsafeLocalHostOps,
  executeWithLocalRustc,
  isHostEnvironmentFailure,
  isLocalRustcEnabled,
  resolveDockerSandboxImage,
  resolveRustEdition,
} from './localRustc.ts';
import { AsyncSemaphore } from './rateLimit.ts';

test('parseRetryAfterMs parses delta-seconds, HTTP-date, clamps bounds, and rejects invalid headers', () => {
  const now = Date.UTC(2026, 0, 1, 12, 0, 0);

  // Delta-seconds
  assert.equal(parseRetryAfterMs('2', now), 2_000);
  assert.equal(parseRetryAfterMs('0', now), 250); // clamped to min 250ms
  assert.equal(parseRetryAfterMs('30', now), 4_000); // clamped to max 4000ms

  // HTTP-date (RFC 7231 has 1-second resolution)
  const futureDate = new Date(now + 2_000).toUTCString();
  assert.equal(parseRetryAfterMs(futureDate, now), 2_000);
  const farFutureDate = new Date(now + 20_000).toUTCString();
  assert.equal(parseRetryAfterMs(farFutureDate, now), 4_000);
  const pastDate = new Date(now - 5_000).toUTCString();
  assert.equal(parseRetryAfterMs(pastDate, now), null);

  // Invalid / empty
  assert.equal(parseRetryAfterMs(null, now), null);
  assert.equal(parseRetryAfterMs('', now), null);
  assert.equal(parseRetryAfterMs('not-a-date', now), null);
});

test('executeOnRustPlayground uses injected fetchImpl for caching, coalescing, and Retry-After backoff', async () => {
  clearExecCacheForTests();
  try {
    // 1. 429 with Retry-After retries once and succeeds, then serves cache on repeat
    let calls = 0;
    const fakeFetch: typeof fetch = async () => {
      calls++;
      if (calls === 1) {
        return new Response('Too Many Requests', {
          status: 429,
          headers: { 'Retry-After': '0' },
        });
      }
      return new Response(
        JSON.stringify({ success: true, stdout: 'hello rust\n', stderr: '' }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    };

    const codeA = `fn main() { println!("retry_after_${Date.now()}"); }`;
    const first = await executeOnRustPlayground(codeA, 5_000, 'high', undefined, fakeFetch);
    assert.equal(first.ok, true);
    if (first.ok) {
      assert.equal(first.cached, false);
      assert.equal(first.stdout, 'hello rust\n');
    }
    assert.equal(calls, 2);

    // Normalized equivalent code hits cache with 0 additional fetches
    const cached = await executeOnRustPlayground(`${codeA}   \r\n`, 5_000, 'high', undefined, fakeFetch);
    assert.equal(cached.ok, true);
    if (cached.ok) {
      assert.equal(cached.cached, true);
    }
    assert.equal(calls, 2);

    // 2. Concurrent coalescing: 2 callers -> 1 fetch; Caller A aborts while Caller B finishes
    let sharedFetchCount = 0;
    const gate: { release: (() => void) | null } = { release: null };
    const gatedFetch: typeof fetch = (_url, init) => {
      sharedFetchCount++;
      return new Promise<Response>((resolve, reject) => {
        const sig = init?.signal;
        const onAbort = () => reject(new Error('AbortError'));
        sig?.addEventListener('abort', onAbort, { once: true });
        gate.release = () => {
          sig?.removeEventListener('abort', onAbort);
          resolve(
            new Response(
              JSON.stringify({ success: true, stdout: 'coalesced\n', stderr: '' }),
              { status: 200, headers: { 'Content-Type': 'application/json' } }
            )
          );
        };
      });
    };

    const codeB = `fn main() { println!("coalesce_inj_${Date.now()}"); }`;
    const acA = new AbortController();
    const acB = new AbortController();
    const pA = executeOnRustPlayground(codeB, 5_000, 'high', acA.signal, gatedFetch);
    const pB = executeOnRustPlayground(codeB, 5_000, 'high', acB.signal, gatedFetch);

    await new Promise((r) => setTimeout(r, 10));
    assert.equal(sharedFetchCount, 1);

    acA.abort();
    const rA = await pA;
    assert.equal(rA.ok, false);

    gate.release?.();
    const rB = await pB;
    assert.equal(rB.ok, true);
    if (rB.ok) assert.equal(rB.stdout, 'coalesced\n');
    assert.equal(getPlaygroundSemaphoreCounts().active, 0);
  } finally {
    clearExecCacheForTests();
  }
});

test('executeOnRustPlayground circuit breaker trips after 3 transient failures, pauses warmers, and resets on recovery', async () => {
  clearExecCacheForTests();
  resetPlaygroundCircuitForTests();
  try {
    let failingFetches = 0;
    const always503: typeof fetch = async () => {
      failingFetches++;
      return new Response('Upstream Down', {
        status: 503,
        headers: { 'Retry-After': '0' },
      });
    };

    // Each low-priority call makes 1 attempt -> 3 consecutive failures trip the circuit breaker
    assert.equal(isPlaygroundCoolingDown(), false);
    await executeOnRustPlayground('fn main() { let a = 1; }', 5_000, 'low', undefined, always503);
    assert.equal(isPlaygroundCoolingDown(), false);
    await executeOnRustPlayground('fn main() { let a = 2; }', 5_000, 'low', undefined, always503);
    assert.equal(isPlaygroundCoolingDown(), false);
    await executeOnRustPlayground('fn main() { let a = 3; }', 5_000, 'low', undefined, always503);
    assert.equal(isPlaygroundCoolingDown(), true);
    assert.equal(failingFetches, 3);

    // While cooling down, low-priority warmer MUST short-circuit with 0 outbound fetches
    const paused = await executeOnRustPlayground(
      'fn main() { let a = 4; }',
      5_000,
      'low',
      undefined,
      always503
    );
    assert.equal(paused.ok, false);
    if (!paused.ok) {
      assert.ok(paused.error.toLowerCase().includes('paused'));
    }
    assert.equal(failingFetches, 3);

    // Interactive high-priority probe succeeds and immediately clears the circuit breaker
    let probeCalls = 0;
    const healthyFetch: typeof fetch = async () => {
      probeCalls++;
      return new Response(
        JSON.stringify({ success: true, stdout: 'recovered\n', stderr: '' }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    };
    const recovered = await executeOnRustPlayground(
      'fn main() { let a = 5; }',
      5_000,
      'high',
      undefined,
      healthyFetch
    );
    assert.equal(recovered.ok, true);
    assert.equal(probeCalls, 1);
    assert.equal(isPlaygroundCoolingDown(), false);

    // Output clamping check
    const clamped = clampPlaygroundOutput('A'.repeat(120), 40);
    assert.ok(clamped.startsWith('A'.repeat(40)));
    assert.ok(clamped.includes('[output truncated]'));
  } finally {
    clearExecCacheForTests();
  }
});

test('executeOnRustPlayground treats non-JSON HTTP 200 HTML outage responses as transient and recovers cleanly on retry', async () => {
  clearExecCacheForTests();
  resetPlaygroundCircuitForTests();
  try {
    let calls = 0;
    const htmlThenJsonFetch: typeof fetch = async () => {
      calls++;
      if (calls === 1) {
        return new Response('<html><body>502 Bad Gateway</body></html>', {
          status: 200,
          headers: { 'Content-Type': 'text/html' },
        });
      }
      return new Response(
        JSON.stringify({ success: true, stdout: 'recovered-from-html\n', stderr: '' }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    };

    const res = await executeOnRustPlayground(
      `fn main() { println!("html_outage_${Date.now()}"); }`,
      5_000,
      'high',
      undefined,
      htmlThenJsonFetch
    );
    assert.equal(res.ok, true);
    if (res.ok) {
      assert.equal(res.stdout, 'recovered-from-html\n');
    }
    assert.equal(calls, 2);
    assert.equal(isPlaygroundCoolingDown(), false);
  } finally {
    clearExecCacheForTests();
    resetPlaygroundCircuitForTests();
  }
});

test('AsyncSemaphore enforces maxLowQueue backpressure without blocking high-priority waiters', async () => {
  const sem = new AsyncSemaphore(1, { maxLowQueue: 2 });

  const release1 = await sem.acquire('high');
  const low1 = sem.acquire('low');
  const low2 = sem.acquire('low');
  assert.equal(sem.getLowQueuedCount(), 2);

  // 3rd low-priority waiter exceeds maxLowQueue=2 -> rejected immediately
  await assert.rejects(() => sem.acquire('low'), /LOW_QUEUE_SATURATED/);
  assert.equal(sem.getLowQueuedCount(), 2);

  // High-priority waiter still queues and jumps ahead of low-priority waiters
  const order: string[] = [];
  const highWaiter = sem.acquire('high').then((rel) => {
    order.push('high');
    return rel;
  });
  const low1Done = low1.then((rel) => {
    order.push('low1');
    return rel;
  });
  const low2Done = low2.then((rel) => {
    order.push('low2');
    return rel;
  });

  release1();
  const relHigh = await highWaiter;
  relHigh();
  const relLow1 = await low1Done;
  relLow1();
  const relLow2 = await low2Done;
  relLow2();

  assert.deepEqual(order, ['high', 'low1', 'low2']);
  assert.equal(sem.getActiveCount(), 0);
  assert.equal(sem.getLowQueuedCount(), 0);
});

test('localRustc opt-in gate, edition allowlist, execFile isolation, and Playground fallback', async () => {
  // 1. Disabled by default; only explicit true/1 enables it
  assert.equal(isLocalRustcEnabled({}), false);
  assert.equal(isLocalRustcEnabled({ RUST_LOCAL_EXECUTION: 'false' }), false);
  assert.equal(isLocalRustcEnabled({ RUST_LOCAL_EXECUTION: 'yes' }), false);
  assert.equal(isLocalRustcEnabled({ RUST_LOCAL_EXECUTION: 'true' }), true);
  assert.equal(isLocalRustcEnabled({ RUST_LOCAL_EXECUTION: '1' }), true);

  // 2. Edition allowlist rejects arbitrary/injection strings
  assert.equal(resolveRustEdition({}), '2021');
  assert.equal(resolveRustEdition({ RUST_EDITION: '2018' }), '2018');
  assert.equal(resolveRustEdition({ RUST_EDITION: '2024' }), '2024');
  assert.equal(resolveRustEdition({ RUST_EDITION: '2024; rm -rf /' }), '2021');

  // 3. executeWithLocalRustc in CI-only unsandboxed mode compiles with fixed args and executes binary with empty env
  const calls: Array<{ file: string; args: readonly string[]; env?: NodeJS.ProcessEnv }> = [];
  const mockExecFile = async (
    file: string,
    args: readonly string[],
    options: { env?: NodeJS.ProcessEnv }
  ) => {
    calls.push({ file, args, env: options.env });
    if (file === 'rustc') {
      return { stdout: '', stderr: '' };
    }
    return { stdout: 'from-local-rustc\n', stderr: '' };
  };

  const localOk = await executeWithLocalRustc('fn main() { println!("hi"); }', {
    edition: '2024',
    env: { RUST_LOCAL_UNSANDBOXED_CI_ONLY: 'true' },
    execFileImpl: mockExecFile,
  });
  assert.equal(localOk.available, true);
  assert.equal(localOk.success, true);
  assert.equal(localOk.stdout, 'from-local-rustc\n');
  assert.equal(calls.length, 2);
  assert.equal(calls[0].file, 'rustc');
  assert.equal(calls[0].args[0], '--edition');
  assert.equal(calls[0].args[1], '2024');
  assert.equal(calls[1].env?.PATH, undefined, 'local execution must not inherit executable lookup paths');
  assert.equal(calls[1].env?.HOME, undefined, 'local execution must not inherit user secrets or config');
  assert.ok(Object.keys(calls[1].env ?? {}).every((key) => ['SYSTEMROOT', 'SystemRoot', 'WINDIR'].includes(key)));

  // 4. Missing rustc binary (ENOENT) reports available: false for seamless Playground fallback
  const missingRes = await executeWithLocalRustc('fn main() {}', {
    env: { RUST_LOCAL_UNSANDBOXED_CI_ONLY: 'true' },
    execFileImpl: async () => {
      const err = new Error('spawn rustc ENOENT') as NodeJS.ErrnoException;
      err.code = 'ENOENT';
      throw err;
    },
  });
  assert.equal(missingRes.available, false);

  // 5. executeOnRustPlayground uses local runner when available (0 fetches), and falls back when unavailable
  clearExecCacheForTests();
  try {
    let fetchCalls = 0;
    const mockFetch: typeof fetch = async () => {
      fetchCalls++;
      return new Response(
        JSON.stringify({ success: true, stdout: 'from-playground\n', stderr: '' }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    };

    const localOutcome = await executeOnRustPlayground(
      `fn main() { println!("local_${Date.now()}"); }`,
      5_000,
      'high',
      undefined,
      mockFetch,
      async () => ({
        available: true,
        success: true,
        stdout: 'local-hit\n',
        stderr: '',
      })
    );
    assert.equal(localOutcome.ok, true);
    if (localOutcome.ok) {
      assert.equal(localOutcome.stdout, 'local-hit\n');
      assert.equal(localOutcome.backend, 'local-rustc');
      assert.equal(localOutcome.edition, '2021');
    }
    assert.equal(fetchCalls, 0);

    const fallbackOutcome = await executeOnRustPlayground(
      `fn main() { println!("fallback_${Date.now()}"); }`,
      5_000,
      'high',
      undefined,
      mockFetch,
      async () => ({
        available: false,
        success: false,
        stdout: '',
        stderr: '',
      })
    );
    assert.equal(fallbackOutcome.ok, true);
    if (fallbackOutcome.ok) {
      assert.equal(fallbackOutcome.stdout, 'from-playground\n');
      assert.equal(fallbackOutcome.backend, 'rust-playground');
      assert.equal(fallbackOutcome.edition, '2021');
    }
    assert.equal(fetchCalls, 1);
  } finally {
    clearExecCacheForTests();
  }
});

test('edition-scoped exec cache prevents cross-edition poisoning, and localRustc safely handles Windows env, DLL crashes, and host-escape snippets', async () => {
  // 1. Edition-scoped cache keys differ between 2021 and 2024
  const snippet = 'fn main() { let gen = 1; println!("{}", gen); }';
  assert.notEqual(buildExecCacheKey(snippet, '2021'), buildExecCacheKey(snippet, '2024'));

  clearExecCacheForTests();
  const prevEdition = process.env.RUST_EDITION;
  try {
    const seenEditions: string[] = [];
    const editionFetch: typeof fetch = async (_url, init) => {
      const payload = JSON.parse(String(init?.body ?? '{}')) as { edition?: string };
      seenEditions.push(payload.edition ?? '');
      return new Response(
        JSON.stringify({ success: true, stdout: `ed=${payload.edition}\n`, stderr: '' }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    };

    process.env.RUST_EDITION = '2021';
    const r2021 = await executeOnRustPlayground(snippet, 5_000, 'high', undefined, editionFetch);
    assert.equal(r2021.ok, true);
    if (r2021.ok) assert.equal(r2021.stdout, 'ed=2021\n');

    process.env.RUST_EDITION = '2024';
    const r2024 = await executeOnRustPlayground(snippet, 5_000, 'high', undefined, editionFetch);
    assert.equal(r2024.ok, true);
    if (r2024.ok) {
      assert.equal(r2024.stdout, 'ed=2024\n');
      assert.equal(r2024.cached, false);
    }
    assert.deepEqual(seenEditions, ['2021', '2024']);
  } finally {
    if (prevEdition === undefined) delete process.env.RUST_EDITION;
    else process.env.RUST_EDITION = prevEdition;
    clearExecCacheForTests();
  }

  // 2. buildSafeChildEnv strips all secrets on POSIX & passes ONLY SYSTEMROOT/WINDIR on win32
  const dirtyEnv: NodeJS.ProcessEnv = {
    SECRET_API_KEY: 'super-secret-key',
    PATH: '/usr/bin',
    SYSTEMROOT: 'C:\\Windows',
    WINDIR: 'C:\\Windows',
  };
  assert.deepEqual(buildSafeChildEnv(dirtyEnv, 'linux'), {});
  const winSafe = buildSafeChildEnv(dirtyEnv, 'win32');
  assert.equal(winSafe.SYSTEMROOT, 'C:\\Windows');
  assert.equal(winSafe.WINDIR, 'C:\\Windows');
  assert.equal(winSafe.SECRET_API_KEY, undefined);
  assert.equal(winSafe.PATH, undefined);

  // 3. Windows DLL init crash (0xC0000135 / STATUS_DLL_INIT_FAILED) reports available: false and is NOT cached
  assert.equal(isHostEnvironmentFailure({ code: 3221225781 }), true);
  assert.equal(isHostEnvironmentFailure({ stderr: 'STATUS_DLL_INIT_FAILED' }), true);
  let dllRunCount = 0;
  const dllCrashResult = await executeWithLocalRustc('fn main() { println!("win"); }', {
    platform: 'win32',
    env: { ...dirtyEnv, RUST_LOCAL_UNSANDBOXED_CI_ONLY: 'true' },
    execFileImpl: async (file) => {
      if (file === 'rustc') return { stdout: '', stderr: '' };
      dllRunCount++;
      const err = new Error('STATUS_DLL_INIT_FAILED') as Error & { code?: number };
      err.code = 3221225794;
      throw err;
    },
  });
  assert.equal(dllRunCount, 1);
  assert.equal(dllCrashResult.available, false);

  // 4. Host-escape Rust operations, raw identifiers (`r#fs`), and OOM bombs fall back without invoking local rustc
  assert.equal(containsUnsafeLocalHostOps('fn main() { let _ = std::fs::read_to_string("/etc/passwd"); }'), true);
  assert.equal(containsUnsafeLocalHostOps('fn main() { let _ = std::r#fs::read_to_string("/etc/passwd"); }'), true);
  assert.equal(containsUnsafeLocalHostOps('fn main() { let _v = vec![0u8; 1 << 30]; }'), true);
  assert.equal(containsUnsafeLocalHostOps('fn main() { println!("{}", include_str!("/etc/hosts")); }'), true);
  assert.equal(containsUnsafeLocalHostOps('fn main() { // std::fs comment is fine\n let x = 1; }'), false);

  let hostExecInvoked = false;
  const escapedRes = await executeWithLocalRustc(
    'fn main() { let _ = std::process::Command::new("id").output(); }',
    {
      execFileImpl: async () => {
        hostExecInvoked = true;
        return { stdout: '', stderr: '' };
      },
    }
  );
  assert.equal(escapedRes.available, false);
  assert.equal(hostExecInvoked, false);
});

test('localRustc Docker OS sandbox: buildDockerRustcArgs enforces hardened flags and executeWithLocalRustc fails closed without Docker', async () => {
  // 1. Verify hardened container arguments
  const args = buildDockerRustcArgs({
    workDir: '/tmp/rust-wb-test',
    edition: '2024',
    image: 'rust:1.85-slim',
  });
  assert.equal(args[0], 'run');
  assert.ok(args.includes('--rm'));
  assert.ok(args.includes('--network=none'));
  assert.ok(args.includes('--read-only'));
  assert.ok(args.includes('--cap-drop=ALL'));
  assert.ok(args.includes('--security-opt=no-new-privileges'));
  assert.ok(args.includes('--pids-limit=64'));
  assert.ok(args.includes('--memory=256m'));
  assert.ok(args.includes('--cpus=0.5'));
  assert.ok(args.includes('--user=65534:65534'));
  assert.ok(args.includes('/tmp:rw,nosuid,nodev,size=64m'));
  assert.ok(args.includes('/tmp/rust-wb-test:/work:ro'));
  assert.ok(args.includes('rust:1.85-slim'));
  assert.ok(args[args.length - 1].includes('--edition 2024'));

  // 2. resolveDockerSandboxImage validates image names and falls back safely
  assert.equal(resolveDockerSandboxImage({}), 'rust:1.85-slim');
  assert.equal(resolveDockerSandboxImage({ RUST_SANDBOX_DOCKER_IMAGE: 'rust:1.86-slim' }), 'rust:1.86-slim');
  assert.equal(
    resolveDockerSandboxImage({ RUST_SANDBOX_DOCKER_IMAGE: 'rust:1.85; rm -rf /' }),
    'rust:1.85-slim'
  );

  // 3. Fail-closed when Docker is unavailable (never falls back to unsandboxed host rustc!)
  const invokedFiles: string[] = [];
  const failClosed = await executeWithLocalRustc('fn main() { println!("hi"); }', {
    env: {},
    execFileImpl: async (file) => {
      invokedFiles.push(file);
      const err = new Error('spawn docker ENOENT') as NodeJS.ErrnoException;
      err.code = 'ENOENT';
      throw err;
    },
  });
  assert.equal(failClosed.available, false);
  assert.deepEqual(invokedFiles, ['docker']);

  // 4. Runs inside Docker container when Docker is available
  const dockerCalls: Array<{ file: string; args: readonly string[] }> = [];
  const dockerOk = await executeWithLocalRustc('fn main() { println!("containerized"); }', {
    edition: '2021',
    env: {},
    execFileImpl: async (file, callArgs) => {
      dockerCalls.push({ file, args: callArgs });
      if (file === 'docker' && callArgs[0] === 'info') {
        return { stdout: 'Server Version: 27.0.0\n', stderr: '' };
      }
      return { stdout: 'containerized\n', stderr: '' };
    },
  });
  assert.equal(dockerOk.available, true);
  assert.equal(dockerOk.success, true);
  assert.equal(dockerOk.stdout, 'containerized\n');
  assert.equal(dockerCalls.length, 2);
  assert.equal(dockerCalls[0].file, 'docker');
  assert.equal(dockerCalls[0].args[0], 'info');
  assert.equal(dockerCalls[1].file, 'docker');
  assert.equal(dockerCalls[1].args[0], 'run');
});
