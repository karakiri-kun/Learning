import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clampPlaygroundOutput,
  clearExecCacheForTests,
  executeOnRustPlayground,
  getPlaygroundSemaphoreCounts,
  isPlaygroundCoolingDown,
  parseRetryAfterMs,
  resetPlaygroundCircuitForTests,
} from './rustPlayground.ts';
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

