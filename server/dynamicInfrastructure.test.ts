import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { COURSE_CATALOG } from '../src/data/courseCatalog.ts';
import {
  evaluateAdaptiveLoad,
  resolveDynamicRateBudget,
  resolveDynamicRuntimePolicy,
  type AdaptiveInfrastructureSignals,
} from './runtimeConfig.ts';
import { createRateLimiter } from './rateLimit.ts';
import { createRuntimeRouter } from './routes/runtimeRoute.ts';
import {
  gatewayFetch,
  getLastRateLimitSnapshot,
} from '../src/utils/apiGateway.ts';
import { withServer } from './testHelpers.ts';

const NOMINAL_SIGNALS: AdaptiveInfrastructureSignals = {
  playgroundCoolingDown: false,
  playgroundActive: 0,
  playgroundQueued: 0,
};

test('Dynamic runtime policy: env overrides are parsed and clamped to safe bounds', () => {
  const custom = resolveDynamicRuntimePolicy({
    MAX_CODE_LENGTH: '999999',
    RATE_LIMIT_WINDOW_MS: '100',
    RATE_LIMIT_RUST_EXECUTE_MAX: '80',
    RATE_LIMIT_RUST_WARM_MAX: '40',
  });
  assert.equal(custom.maxCodeLength, 65_536);
  assert.equal(custom.rateLimitWindowMs, 5_000);
  assert.equal(custom.baseLimits.rustExecute, 80);
  assert.equal(custom.baseLimits.rustWarm, 40);
});

test('Adaptive load scaler: scales compiler rate budgets down under circuit/queue pressure', () => {
  const nominalLoad = evaluateAdaptiveLoad(NOMINAL_SIGNALS);
  assert.equal(nominalLoad.level, 'nominal');
  assert.equal(nominalLoad.multiplier, 1);

  const protectiveSignals: AdaptiveInfrastructureSignals = {
    playgroundCoolingDown: true,
    playgroundActive: 4,
    playgroundQueued: 5,
  };

  const protectiveLoad = evaluateAdaptiveLoad(protectiveSignals);
  assert.equal(protectiveLoad.level, 'protective');
  assert.equal(protectiveLoad.multiplier, 0.5);
  assert.ok(protectiveLoad.reasons.includes('rust-playground-circuit-open'));

  const nominalWarm = resolveDynamicRateBudget('rustWarm', NOMINAL_SIGNALS, {});
  const protectiveWarm = resolveDynamicRateBudget('rustWarm', protectiveSignals, {});
  assert.ok(
    protectiveWarm.effectiveMax < nominalWarm.effectiveMax,
    `expected warm budget to tighten (${protectiveWarm.effectiveMax} < ${nominalWarm.effectiveMax})`
  );
});

test('Dynamic rate limiter: live resolver adjusts maxRequests without restart and emits X-RateLimit headers', async () => {
  let dynamicLimit = 3;
  const limiter = createRateLimiter({
    windowMs: () => 60_000,
    maxRequests: () => dynamicLimit,
    message: 'Rate limit exceeded in dynamic test.',
  });

  const app = express();
  app.get('/ping', limiter, (_req, res) => res.json({ ok: true }));

  await withServer(app, async (baseUrl) => {
    const r1 = await fetch(`${baseUrl}/ping`);
    assert.equal(r1.status, 200);
    assert.equal(r1.headers.get('x-ratelimit-limit'), '3');
    assert.equal(r1.headers.get('x-ratelimit-remaining'), '2');
    assert.ok(Number(r1.headers.get('x-ratelimit-reset')) > 0);

    // Dynamically tighten limit to 1 mid-flight -> next request immediately gets 429
    dynamicLimit = 1;
    const r2 = await fetch(`${baseUrl}/ping`);
    assert.equal(r2.status, 429);
    assert.equal(r2.headers.get('x-ratelimit-limit'), '1');
    assert.equal(r2.headers.get('x-ratelimit-remaining'), '0');
    assert.ok(Number(r2.headers.get('retry-after')) >= 1);

    // Dynamically raise limit -> requests succeed again immediately
    dynamicLimit = 5;
    const r3 = await fetch(`${baseUrl}/ping`);
    assert.equal(r3.status, 200);
    assert.equal(r3.headers.get('x-ratelimit-limit'), '5');
  });
});

test('GET /api/runtime/capabilities reports local-only runtime, all courses, live compiler budgets, and zero secrets', async () => {
  const app = express();
  app.use(
    createRuntimeRouter({
      startedAtMs: Date.now() - 10_000,
      getSignals: () => ({
        signals: NOMINAL_SIGNALS,
        playgroundCooldownRemainingMs: 0,
      }),
      env: {},
    })
  );

  await withServer(app, async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/runtime/capabilities`);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('cache-control'), 'no-store');
    const data = await res.json();
    assert.equal(data.ok, true);
    assert.equal(data.runtime, 'node-express');
    assert.equal(data.aiProvider, 'local-only');
    assert.equal(data.courses.length, COURSE_CATALOG.length);
    const ids = data.courses.map((c: { courseId: string }) => c.courseId);
    assert.deepEqual(ids, COURSE_CATALOG.map((course) => course.id));
    assert.ok(data.totalProceduralFamilies >= 40);
    assert.equal(data.load.level, 'nominal');
    assert.ok(data.rateLimits.rustExecute.effectiveMax >= 5);
  });
});

test('Client apiGateway captures X-RateLimit-* headers and honors Retry-After on transient 503', async () => {
  let calls = 0;
  const delays: number[] = [];

  const res = await gatewayFetch(
    '/api/rust/execute',
    {},
    {
      expectedContentType: 'application/json',
      retryDelaysMs: [10],
      onWakingRetry: ({ delayMs }) => delays.push(delayMs),
      fetchImpl: async () => {
        calls += 1;
        if (calls === 1) {
          return new Response(JSON.stringify({ error: 'busy' }), {
            status: 503,
            headers: {
              'content-type': 'application/json',
              'retry-after': '0.02',
            },
          });
        }
        return new Response(JSON.stringify({ ok: true }), {
          status: 200,
          headers: {
            'content-type': 'application/json',
            'x-ratelimit-limit': '90',
            'x-ratelimit-remaining': '88',
            'x-ratelimit-reset': '1900000000',
          },
        });
      },
    }
  );

  assert.equal(res.status, 200);
  assert.equal(calls, 2);
  assert.equal(delays.length, 1);
  assert.ok(delays[0] >= 20, `expected Retry-After >= 20ms, got ${delays[0]}`);

  const snap = getLastRateLimitSnapshot();
  assert.ok(snap);
  assert.equal(snap.limit, 90);
  assert.equal(snap.remaining, 88);
  assert.equal(snap.resetEpochSec, 1900000000);
});
