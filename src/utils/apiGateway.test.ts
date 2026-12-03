import test from 'node:test';
import assert from 'node:assert/strict';
import {
  gatewayFetch,
  generateRequestId,
  getBackendTransportState,
  resetBackendTransportStateForTests,
  subscribeBackendTransportState,
  type BackendTransportState,
} from './apiGateway';
import { pruneExecCacheRecords, type PersistentExecRecord } from './execCacheDb';
import { executeRustWithFallback } from './rustExecuteClient';

test('gatewayFetch attaches X-Request-Id, retries HTML wake-up & 503 responses with state transitions, and preserves 4xx JSON without retry', async () => {
  resetBackendTransportStateForTests();
  const seenStates: BackendTransportState[] = [];
  const unsubscribe = subscribeBackendTransportState((s) => seenStates.push(s));

  try {
    // 1. HTML wake-up interstitial followed by 503 followed by 200 JSON -> recovers cleanly
    let attempt = 0;
    const seenIds: string[] = [];
    const retryReasons: string[] = [];

    const mockFetch: typeof fetch = async (_url, init) => {
      attempt += 1;
      const reqId = new Headers(init?.headers).get('x-request-id') ?? '';
      seenIds.push(reqId);
      if (attempt === 1) {
        return new Response('<html>Starting Server...</html>', {
          status: 200,
          headers: { 'Content-Type': 'text/html' },
        });
      }
      if (attempt === 2) {
        return new Response('Service Unavailable', {
          status: 503,
          headers: { 'Content-Type': 'text/plain' },
        });
      }
      return new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    };

    const res = await gatewayFetch(
      '/api/tutor',
      { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' },
      {
        expectedContentType: 'application/json',
        retryDelaysMs: [10, 10],
        fetchImpl: mockFetch,
        onWakingRetry: ({ reason }) => retryReasons.push(reason),
      }
    );

    assert.equal(res.status, 200);
    assert.equal(attempt, 3);
    assert.equal(retryReasons.length, 2);
    assert.equal(getBackendTransportState(), 'ready');
    assert.deepEqual(seenStates, ['waking', 'ready']);
    // Same correlation ID reused across every retry of the logical request
    assert.equal(seenIds[0], seenIds[1]);
    assert.equal(seenIds[1], seenIds[2]);
    assert.match(seenIds[0], /^[A-Za-z0-9._-]{8,64}$/);

    // 2. Intentional 400 JSON error MUST NOT be retried
    let badReqCalls = 0;
    const badRes = await gatewayFetch(
      '/api/tutor',
      { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' },
      {
        expectedContentType: 'application/json',
        retryDelaysMs: [10, 10],
        fetchImpl: async () => {
          badReqCalls += 1;
          return new Response(JSON.stringify({ error: 'Invalid input' }), {
            status: 400,
            headers: { 'Content-Type': 'application/json' },
          });
        },
      }
    );
    assert.equal(badRes.status, 400);
    assert.equal(badReqCalls, 1);

    // 3. Persistent network failure transitions state waking -> offline
    const offlineFetch: typeof fetch = async () => {
      throw new TypeError('Failed to fetch');
    };
    await assert.rejects(() =>
      gatewayFetch(
        '/api/mentor/stream',
        { method: 'POST' },
        {
          expectedContentType: 'text/event-stream',
          retryDelaysMs: [5],
          fetchImpl: offlineFetch,
        }
      )
    );
    assert.equal(getBackendTransportState(), 'offline');
  } finally {
    unsubscribe();
    resetBackendTransportStateForTests();
  }
});

test('executeRustWithFallback respects X-Playground-Circuit: open without double-hammering play.rust-lang.org', async () => {
  const calledUrls: string[] = [];
  const mockFetch: typeof fetch = async (input) => {
    const url = typeof input === 'string' ? input : input.toString();
    calledUrls.push(url);
    return new Response(
      JSON.stringify({
        success: false,
        stdout: '',
        stderr: '',
        error: 'Rust Playground cooling down.',
        circuitOpen: true,
      }),
      {
        status: 502,
        headers: {
          'Content-Type': 'application/json',
          'X-Playground-Circuit': 'open',
        },
      }
    );
  };

  const result = await executeRustWithFallback('fn main() {}', undefined, mockFetch);
  assert.equal(result.success, false);
  assert.ok(result.error?.includes('cooling down'));
  // Must NOT call https://play.rust-lang.org/execute when server reports circuit open
  assert.deepEqual(calledUrls, ['/api/rust/execute']);
});

test('pruneExecCacheRecords drops expired entries and evicts oldest records past maxEntries', () => {
  const now = 1_000_000;
  const records: PersistentExecRecord[] = [
    { key: '2021|expired', success: true, stdout: '', stderr: '', updatedAt: now - 5_000 },
    { key: '2021|oldest', success: true, stdout: '1', stderr: '', updatedAt: now - 300 },
    { key: '2021|middle', success: true, stdout: '2', stderr: '', updatedAt: now - 200 },
    { key: '2021|newest', success: true, stdout: '3', stderr: '', updatedAt: now - 100 },
  ];

  const { keep, evictKeys } = pruneExecCacheRecords(records, 2, 1_000, now);
  assert.deepEqual(
    keep.map((r) => r.key),
    ['2021|newest', '2021|middle']
  );
  assert.deepEqual(evictKeys.sort(), ['2021|expired', '2021|oldest']);
  assert.match(generateRequestId(), /^[A-Za-z0-9._-]{8,64}$/);
});
