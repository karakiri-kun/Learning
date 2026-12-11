import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import express from 'express';
import {
  buildRuntimeCapabilitiesSnapshot,
  evaluateAdaptiveLoad,
  resolveDynamicRateBudget,
  resolveDynamicRuntimePolicy,
  type AdaptiveInfrastructureSignals,
} from './runtimeConfig.ts';
import { createRateLimiter } from './rateLimit.ts';
import { createRuntimeRouter } from './routes/runtimeRoute.ts';
import { createProblemBankRouter } from './routes/problemBankRoute.ts';
import { createMentorRouter } from './routes/mentorRoute.ts';
import { createTutorDrillRouter } from './routes/tutorDrillRoute.ts';
import { createCampRouter } from './routes/campRoute.ts';
import {
  resolveTrustedCampExplainRubric,
  verifySignedDrillHarness,
} from './ai/harnessSigner.ts';
import {
  buildDeterministicMathMentorFallback,
  resolveMentorCourseContext,
} from './routes/mentorCourseHelper.ts';
import {
  gatewayFetch,
  getLastRateLimitSnapshot,
  resetBackendTransportStateForTests,
} from '../src/utils/apiGateway.ts';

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

const NOMINAL_SIGNALS: AdaptiveInfrastructureSignals = {
  activeSseStreams: 1,
  inFlightCoalescedTotal: 0,
  playgroundCoolingDown: false,
  playgroundActive: 0,
  playgroundQueued: 0,
  aiCircuit: {
    degradedModels: [],
    cooldownRemainingMsByModel: {},
    consecutiveFailureCounts: {},
  },
};

test('Dynamic runtime policy: env overrides are parsed and clamped to safe bounds', () => {
  const custom = resolveDynamicRuntimePolicy({
    MAX_CODE_LENGTH: '999999',
    RATE_LIMIT_WINDOW_MS: '100',
    RATE_LIMIT_TUTOR_MAX: '50',
    RATE_LIMIT_DYNAMIC_BANK_MAX: '140',
    ENABLE_PROCEDURAL_FALLBACK: 'false',
    DYNAMIC_BANK_MAX_COUNT: '12',
  });
  assert.equal(custom.maxCodeLength, 65_536);
  assert.equal(custom.rateLimitWindowMs, 5_000);
  assert.equal(custom.baseLimits.tutor, 50);
  assert.equal(custom.baseLimits.dynamicBank, 140);
  assert.equal(custom.proceduralFallbackEnabled, false);
  assert.equal(custom.dynamicBankMaxCount, 12);
});

test('Adaptive load scaler: scales rate budgets down under circuit/queue pressure', () => {
  const nominalLoad = evaluateAdaptiveLoad(NOMINAL_SIGNALS);
  assert.equal(nominalLoad.level, 'nominal');
  assert.equal(nominalLoad.multiplier, 1);

  const protectiveSignals: AdaptiveInfrastructureSignals = {
    activeSseStreams: 22,
    inFlightCoalescedTotal: 2,
    playgroundCoolingDown: true,
    playgroundActive: 4,
    playgroundQueued: 5,
    aiCircuit: {
      degradedModels: ['gemini-2.5-flash', 'gemini-2.5-pro'],
      cooldownRemainingMsByModel: {
        'gemini-2.5-flash': 12_000,
        'gemini-2.5-pro': 12_000,
      },
      consecutiveFailureCounts: {
        'gemini-2.5-flash': 2,
        'gemini-2.5-pro': 2,
      },
    },
  };

  const protectiveLoad = evaluateAdaptiveLoad(protectiveSignals);
  assert.equal(protectiveLoad.level, 'protective');
  assert.equal(protectiveLoad.multiplier, 0.5);
  assert.ok(protectiveLoad.reasons.includes('rust-playground-circuit-open'));
  assert.ok(protectiveLoad.reasons.includes('all-ai-models-cooling-down'));

  const nominalWarm = resolveDynamicRateBudget('rustWarm', NOMINAL_SIGNALS, {});
  const protectiveWarm = resolveDynamicRateBudget('rustWarm', protectiveSignals, {});
  assert.ok(
    protectiveWarm.effectiveMax < nominalWarm.effectiveMax,
    `expected warm budget to tighten (${protectiveWarm.effectiveMax} < ${nominalWarm.effectiveMax})`
  );

  // Local CPU dynamicBank stays resilient even when upstream circuits cool down
  const protectiveDynamic = resolveDynamicRateBudget('dynamicBank', protectiveSignals, {});
  assert.ok(protectiveDynamic.effectiveMax >= Math.floor(protectiveDynamic.baseMax * 0.8));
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

test('GET /api/runtime/capabilities exposes all 5 courses, live budgets, and zero secrets', async () => {
  const app = express();
  app.use(
    createRuntimeRouter({
      startedAtMs: Date.now() - 10_000,
      getSignals: () => ({
        signals: NOMINAL_SIGNALS,
        playgroundCooldownRemainingMs: 0,
      }),
      env: { GEMINI_API_KEY: 'AIza-secret-should-never-appear' },
    })
  );

  await withServer(app, async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/runtime/capabilities`);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('cache-control'), 'no-store');
    const raw = await res.text();
    assert.equal(raw.includes('AIza-secret'), false, 'must never leak API keys');

    const data = JSON.parse(raw);
    assert.equal(data.ok, true);
    assert.equal(data.courses.length, 5);
    const ids = data.courses.map((c: { courseId: string }) => c.courseId);
    assert.deepEqual(ids, ['rust', 'ieee754', 'probability', 'linear-algebra', 'signals-systems']);
    assert.ok(data.totalProceduralFamilies >= 40);
    assert.equal(data.load.level, 'nominal');
    assert.ok(data.rateLimits.dynamicBank.effectiveMax >= 10);
  });
});

test('Problem Bank API: multi-course static queries + dynamic procedural synthesis across all 5 courses', async () => {
  const app = express();
  app.use(createProblemBankRouter());

  await withServer(app, async (baseUrl) => {
    // 1. Multi-course stats preserves legacy fields & adds all 5 courses
    const statsRes = await fetch(`${baseUrl}/api/problem-bank/stats`);
    assert.equal(statsRes.status, 200);
    const statsJson = await statsRes.json();
    assert.equal(statsJson.stats.totalMicroSkills, 42);
    assert.equal(statsJson.stats.totalProblems, 260);
    assert.equal(statsJson.courses.length, 5);
    assert.ok(statsJson.procedural.totalFamilies >= 40);

    // 2. Multi-course static query for ieee754 & linear-algebra & all
    const ieeeRes = await fetch(`${baseUrl}/api/problem-bank?courseId=ieee754&limit=5`);
    assert.equal(ieeeRes.status, 200);
    const ieeeJson = await ieeeRes.json();
    assert.equal(ieeeJson.courseId, 'ieee754');
    assert.ok(ieeeJson.records.length > 0 && ieeeJson.records.length <= 5);
    assert.ok(ieeeJson.records.every((r: { courseId: string }) => r.courseId === 'ieee754'));

    const allRes = await fetch(`${baseUrl}/api/problem-bank?courseId=all&limit=10`);
    assert.equal(allRes.status, 200);
    const allJson = await allRes.json();
    assert.equal(allJson.courseId, 'all');
    assert.equal(allJson.records.length, 10);

    // 3. Dynamic procedural synthesis across ALL 5 courses
    for (const courseId of ['rust', 'ieee754', 'probability', 'signals-systems', 'linear-algebra']) {
      const dynRes = await fetch(
        `${baseUrl}/api/problem-bank/dynamic?courseId=${courseId}&count=2&seed=4242`
      );
      assert.equal(dynRes.status, 200, `dynamic bank failed for ${courseId}`);
      const etag = dynRes.headers.get('etag');
      assert.ok(etag?.startsWith('W/"dyn-'), `expected deterministic ETag for seeded ${courseId}`);
      const dynJson = await dynRes.json();
      assert.equal(dynJson.dynamic, true);
      assert.equal(dynJson.courseId, courseId);
      assert.equal(dynJson.items.length, 2);

      // Matching If-None-Match returns 304 Not Modified
      const notMod = await fetch(
        `${baseUrl}/api/problem-bank/dynamic?courseId=${courseId}&count=2&seed=4242`,
        { headers: { 'If-None-Match': etag! } }
      );
      assert.equal(notMod.status, 304);

      // Distinct seed produces distinct items
      const dynOther = await fetch(
        `${baseUrl}/api/problem-bank/dynamic?courseId=${courseId}&count=2&seed=9191`
      );
      const otherJson = await dynOther.json();
      assert.notDeepEqual(dynJson.items[0].id, otherJson.items[0].id);
    }

    // 4. Rust dynamic drill items include HMAC-signed verification harness
    const rustDrillRes = await fetch(
      `${baseUrl}/api/problem-bank/dynamic?courseId=rust&modality=drill&count=1&seed=777`
    );
    const rustDrillJson = await rustDrillRes.json();
    assert.equal(rustDrillJson.items.length, 1);
    const drillItem = rustDrillJson.items[0];
    assert.ok(drillItem.verificationHarness, 'rust dynamic drill should include signed harness');
    assert.ok(
      verifySignedDrillHarness(
        { mode: drillItem.modality, title: drillItem.title },
        drillItem.verificationHarness
      ),
      'dynamic rust drill harness must pass HMAC signature verification'
    );

    // 5. Validation errors return 400
    const badCourse = await fetch(`${baseUrl}/api/problem-bank/dynamic?courseId=bogus`);
    assert.equal(badCourse.status, 400);
    const badSeed = await fetch(`${baseUrl}/api/problem-bank/dynamic?courseId=ieee754&seed=0`);
    assert.equal(badSeed.status, 400);
    const badCount = await fetch(`${baseUrl}/api/problem-bank/dynamic?courseId=ieee754&count=-2`);
    assert.equal(badCount.status, 400);
  });
});

test('Mentor course helper & /api/mentor/stream dynamically handle all 5 courses (including IEEE 754 pure-math & Linear Algebra)', async () => {
  // Pure unit checks on resolveMentorCourseContext
  const laCtx = resolveMentorCourseContext('linear-algebra', 'Find eigenvalues');
  assert.equal(laCtx.courseId, 'linear-algebra');
  assert.equal(laCtx.isMathCourse, true);

  const ieeeCtx = resolveMentorCourseContext(
    undefined,
    '[Course: IEEE Std 754-2019 — Floating-Point Arithmetic] Explain subnormal spacing'
  );
  assert.equal(ieeeCtx.courseId, 'ieee754');
  assert.equal(ieeeCtx.isMathCourse, true);

  const ieeeFallback = buildDeterministicMathMentorFallback('ieee754', 'Why does 0.1 + 0.2 round?');
  assert.ok(ieeeFallback.title.toLowerCase().includes('ieee'));
  assert.equal(
    ieeeFallback.content.includes('```rust'),
    false,
    'IEEE 754 fallback must remain pure math with zero Rust code'
  );

  // Integration check: /api/mentor/stream with no AI key returns course-aware math fallback SSE
  const savedGeminiKey = process.env.GEMINI_API_KEY;
  const savedLocalAi = process.env.LOCAL_AI_URL;
  delete process.env.GEMINI_API_KEY;
  delete process.env.LOCAL_AI_URL;

  try {
    const app = express();
    app.use(express.json());
    app.use(
      createMentorRouter({
        maxCodeLength: 32_768,
        tutorLimiter: (_req, _res, next) => next(),
      })
    );

    await withServer(app, async (baseUrl) => {
      const res = await fetch(`${baseUrl}/api/mentor/stream`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          courseId: 'linear-algebra',
          message: 'How does the rank-nullity theorem relate to column space?',
          history: [],
          snapshot: {
            currentLessonId: 1,
            completedLessons: [],
            miniTasksCompleted: 0,
            currentCode: '',
            skillXp: {},
          },
        }),
      });
      assert.equal(res.status, 200);
      const sseBody = await res.text();
      assert.ok(sseBody.includes('Linear Algebra'), 'expected Linear Algebra mentor fallback');
      assert.ok(sseBody.includes('"type":"done"'), 'expected SSE JSON done payload');
    });
  } finally {
    if (savedGeminiKey !== undefined) process.env.GEMINI_API_KEY = savedGeminiKey;
    if (savedLocalAi !== undefined) process.env.LOCAL_AI_URL = savedLocalAi;
  }
});

test('POST /api/tutor & POST /api/camp/generate synthesize signed procedural items dynamically without upstream AI', async () => {
  const app = express();
  app.use(express.json());
  const noopLimiter: express.RequestHandler = (_req, _res, next) => next();
  app.use(createTutorDrillRouter({ maxCodeLength: 32_768, tutorLimiter: noopLimiter }));
  app.use(createCampRouter({ tutorLimiter: noopLimiter }));

  await withServer(app, async (baseUrl) => {
    // 1. /api/tutor scratch-challenge with preferProcedural: true
    const scratchRes = await fetch(`${baseUrl}/api/tutor`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mode: 'scratch-challenge',
        lessonId: 3,
        code: 'fn main() {}',
        preferProcedural: true,
        seed: 551,
        drillConfig: { lessonIds: [3], skillFocus: 'auto', difficulty: 'standard' },
      }),
    });
    assert.equal(scratchRes.status, 200);
    const scratchJson = await scratchRes.json();
    assert.equal(scratchJson.compilerVerified, true);
    assert.ok(scratchJson.verificationHarness);
    assert.ok(
      verifySignedDrillHarness(
        { mode: 'scratch-challenge', title: scratchJson.title },
        scratchJson.verificationHarness
      )
    );

    // 2. /api/tutor predict-quiz with preferProcedural: true
    const predictRes = await fetch(`${baseUrl}/api/tutor`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mode: 'predict-quiz',
        lessonId: 4,
        code: 'fn main() {}',
        preferProcedural: true,
        seed: 882,
        drillConfig: { lessonIds: [4], skillFocus: 'auto', difficulty: 'standard' },
      }),
    });
    assert.equal(predictRes.status, 200);
    const predictJson = await predictRes.json();
    assert.equal(predictJson.compilerVerified, true);
    assert.ok(Array.isArray(predictJson.predictQuestion?.choices));
    assert.ok(predictJson.predictQuestion.choices.length >= 3);

    // 3. /api/camp/generate across all 4 formats with preferProcedural: true
    for (const format of ['verdict-blitz', 'exact-recall', 'spot-fault', 'explain-why'] as const) {
      const campRes = await fetch(`${baseUrl}/api/camp/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          format,
          skillFocus: 'compound-nesting',
          difficulty: 'standard',
          lessonIds: [3, 4],
          preferProcedural: true,
          seed: 314,
        }),
      });
      assert.equal(campRes.status, 200, `procedural camp failed for ${format}`);
      const campPayload = await campRes.json();
      assert.equal(campPayload.dynamicProcedural, true);
      const campJson = campPayload.challenge;
      assert.equal(campJson.format, format);
      assert.equal(campJson.compilerVerified, true);

      if (format === 'explain-why') {
        assert.ok(campJson.rubricSignature, 'explain-why must include signed rubric');
        const trusted = resolveTrustedCampExplainRubric({
          challengeId: campJson.id,
          code: campJson.code,
          prompt: campJson.prompt,
          canonicalRule: campJson.canonicalRule,
          requiredConcepts: campJson.requiredConcepts,
          rubricSignature: campJson.rubricSignature,
        });
        assert.ok(trusted, 'procedural explain-why rubric must pass HMAC signature check');
      }
    }
  });
});

test('Client apiGateway captures X-RateLimit-* headers and honors Retry-After on transient 503', async () => {
  resetBackendTransportStateForTests();
  let calls = 0;
  const delays: number[] = [];

  const res = await gatewayFetch(
    '/api/problem-bank/dynamic?courseId=ieee754',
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
