import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import express from 'express';
import type { GoogleGenAI } from '@google/genai';
import {
  createApiJsonErrorHandler,
  createCompressedStaticMiddleware,
  createCompressionMiddleware,
  createSameOriginApiGuard,
  createSecurityHeadersMiddleware,
} from './middleware/security.ts';
import { createProblemBankRouter } from './routes/problemBankRoute.ts';
import { createRustRouter } from './routes/rustRoutes.ts';
import { createTutorDrillRouter } from './routes/tutorDrillRoute.ts';
import { createTutorStreamRouter } from './routes/tutorStreamRoute.ts';
import { AsyncSemaphore, createRateLimiter } from './rateLimit.ts';
import {
  runCoalescedStreamJob,
  type StreamFanoutEvent,
} from './ai/coalesce.ts';
import {
  MODEL_FAST,
  MODEL_REASONING,
  ModelCircuitBreaker,
} from './ai/routing.ts';
import type { RustExecVerifier } from './ai/rustCandidateVerifier.ts';
import {
  getAiTelemetrySnapshot,
  resetAiTelemetry,
} from './ai/telemetry.ts';
import {
  clearExecCacheForTests,
  executeOnRustPlayground,
  getPlaygroundSemaphoreCounts,
} from './rustPlayground.ts';
import { drainSseRemainder, extractSseEvents } from '../src/utils/sseParser.ts';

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
    assert.equal(scriptDirective, "script-src 'self' https://apis.google.com");
    assert.equal(scriptDirective?.includes('unsafe-inline'), false);
    assert.equal(scriptDirective?.includes('unsafe-eval'), false);
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
  });

  const devApp = express();
  devApp.use(createSecurityHeadersMiddleware(false));
  devApp.get('/ping', (_req, res) => res.json({ ok: true }));

  await withServer(devApp, async (baseUrl) => {
    const res = await fetch(`${baseUrl}/ping`);
    const csp = res.headers.get('content-security-policy') ?? '';
    assert.ok(csp.includes("script-src 'self' 'unsafe-inline' 'unsafe-eval'"));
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

test('POST /api/tutor/stream validates inputs (400) and performs 0-token deterministic short-circuit on failing drill pre-checks', async () => {
  resetAiTelemetry();

  const app = express();
  app.use(express.json({ limit: '100kb' }));
  app.use(
    createTutorStreamRouter({
      maxCodeLength: 32_768,
      tutorLimiter: createRateLimiter({
        windowMs: 60_000,
        maxRequests: 20,
        message: 'Rate limited.',
      }),
    })
  );

  await withServer(app, async (baseUrl) => {
    // 1. Input validation errors
    const badMode = await fetch(`${baseUrl}/api/tutor/stream`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode: 'fix-bug', lessonId: 1 }),
    });
    assert.equal(badMode.status, 400);

    const badLesson = await fetch(`${baseUrl}/api/tutor/stream`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode: 'explain-error', lessonId: 99 }),
    });
    assert.equal(badLesson.status, 400);

    const shortQuirk = await fetch(`${baseUrl}/api/tutor/stream`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode: 'ask-quirk', lessonId: 1, userQuestion: 'a' }),
    });
    assert.equal(shortQuirk.status, 400);

    // 2. Deterministic 0-token short-circuit: unmodified starter template
    const starterCode = 'fn main() {\n    // TODO: print a bool\n}';
    const unmodifiedRes = await fetch(`${baseUrl}/api/tutor/stream`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mode: 'check-code',
        lessonId: 1,
        code: starterCode,
        compiledCleanly: true,
        compilerStdout: '(none)',
        compilerStderr: '',
        activeDrill: {
          mode: 'scratch-challenge',
          title: 'Boolean Print Drill',
          explanation: 'Declare a bool and print it.',
          starterCode,
          requirements: ['Declare a bool variable', 'Print it with println!'],
        },
      }),
    });
    assert.equal(unmodifiedRes.status, 200);
    assert.ok((unmodifiedRes.headers.get('content-type') ?? '').includes('text/event-stream'));

    const rawText1 = await unmodifiedRes.text();
    const parsed1 = extractSseEvents(rawText1);
    const allEvents1 = [...parsed1.events, ...drainSseRemainder(parsed1.remainder)];
    assert.equal(allEvents1.length, 1);
    const donePayload1 = JSON.parse(allEvents1[0]) as {
      type: string;
      response: { verdict: string; title: string; checks?: Array<{ passed: boolean }> };
    };
    assert.equal(donePayload1.type, 'done');
    assert.equal(donePayload1.response.verdict, 'needs-work');
    assert.ok(donePayload1.response.title.includes('Unmodified'));
    assert.ok((donePayload1.response.checks ?? []).some((c) => !c.passed));

    // 3. Deterministic 0-token short-circuit: non-compiling stderr
    const compileErrRes = await fetch(`${baseUrl}/api/tutor/stream`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mode: 'check-code',
        lessonId: 1,
        code: 'fn main() {\n    let flag: bool = 1;\n    println!("{}", flag);\n}',
        compiledCleanly: false,
        compilerStdout: '',
        compilerStderr: 'error[E0308]: mismatched types\n --> src/main.rs:2:22',
        activeDrill: {
          mode: 'fix-bug',
          title: 'Fix Bool Mismatch',
          explanation: 'Fix the mismatched bool value.',
          starterCode: 'fn main() {\n    let flag: bool = 0;\n}',
          requirements: ['Use a valid bool literal'],
        },
      }),
    });
    assert.equal(compileErrRes.status, 200);
    const rawText2 = await compileErrRes.text();
    const parsed2 = extractSseEvents(rawText2);
    const allEvents2 = [...parsed2.events, ...drainSseRemainder(parsed2.remainder)];
    assert.equal(allEvents2.length, 1);
    const donePayload2 = JSON.parse(allEvents2[0]) as {
      type: string;
      response: { verdict: string; title: string };
    };
    assert.equal(donePayload2.type, 'done');
    assert.equal(donePayload2.response.verdict, 'needs-work');
    assert.ok(donePayload2.response.title.includes('Compiler Errors'));

    const telemetry = getAiTelemetrySnapshot();
    assert.equal(telemetry.shortCircuits.deterministicCheck, 2);
    assert.equal(telemetry.tokens.prompt, 0);
    assert.equal(telemetry.tokens.candidates, 0);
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

  // Abort Waiter A while queued
  acA.abort();
  await assert.rejects(() => waiterA, /CLIENT_ABORTED/);
  assert.equal(sem.getQueuedCount(), 1);

  // Releasing Holder 1 transfers permit directly to Waiter B without active count exceeding 1
  release1();
  assert.equal(sem.getActiveCount(), 1);
  assert.equal(sem.getQueuedCount(), 0);

  const releaseB = await waiterB;
  assert.equal(sem.getActiveCount(), 1);

  releaseB();
  assert.equal(sem.getActiveCount(), 0);
  assert.equal(sem.getQueuedCount(), 0);
});

test('runCoalescedStreamJob: shares 1 producer across subscribers, replays chunks to late joiners, and aborts upstream only when all disconnect', async () => {
  const state: {
    producerCalls: number;
    capturedSignal: AbortSignal | null;
    emitFn: ((event: StreamFanoutEvent) => void) | null;
    finishProducer: (() => void) | null;
    allAbortSignal: AbortSignal | null;
    resolveSlow: (() => void) | null;
  } = {
    producerCalls: 0,
    capturedSignal: null,
    emitFn: null,
    finishProducer: null,
    allAbortSignal: null,
    resolveSlow: null,
  };

  const key = `stream-test-${Date.now()}`;
  const sub1Events: StreamFanoutEvent[] = [];
  const sub2Events: StreamFanoutEvent[] = [];
  const sub1Abort = new AbortController();
  const sub2Abort = new AbortController();

  const producer = async (
    emit: (event: StreamFanoutEvent) => void,
    sharedSignal: AbortSignal
  ) => {
    state.producerCalls++;
    state.capturedSignal = sharedSignal;
    state.emitFn = emit;
    emit({ type: 'chunk', text: 'Part 1 ' });
    await new Promise<void>((resolve) => {
      state.finishProducer = resolve;
    });
  };

  const p1 = runCoalescedStreamJob(key, (e) => sub1Events.push(e), sub1Abort.signal, producer);

  // Yield a tick so producer runs and emits Part 1
  await Promise.resolve();
  assert.equal(state.producerCalls, 1);

  // Late joiner subscribes mid-stream -> must replay 'Part 1 ' without starting a second producer
  const p2 = runCoalescedStreamJob(key, (e) => sub2Events.push(e), sub2Abort.signal, producer);
  assert.equal(state.producerCalls, 1);
  assert.deepEqual(sub2Events, [{ type: 'chunk', text: 'Part 1 ' }]);

  // Subscriber 1 disconnects -> sharedSignal must STAY active because Subscriber 2 is still connected!
  sub1Abort.abort();
  await p1;
  assert.equal(state.capturedSignal?.aborted, false);

  // Producer emits Part 2 and done -> Subscriber 2 receives both
  state.emitFn?.({ type: 'chunk', text: 'Part 2' });
  state.emitFn?.({ type: 'done', response: { title: 'Done' } });
  state.finishProducer?.();
  await p2;

  assert.equal(sub2Events.length, 3);
  assert.deepEqual(sub2Events[1], { type: 'chunk', text: 'Part 2' });
  assert.equal(sub2Events[2].type, 'done');

  // Second test: when ALL subscribers disconnect, sharedSignal MUST abort
  const key2 = `stream-abort-all-${Date.now()}`;
  const onlyAbort = new AbortController();
  const pOnly = runCoalescedStreamJob(
    key2,
    () => {},
    onlyAbort.signal,
    async (_emit, sig) => {
      state.allAbortSignal = sig;
      await new Promise<void>((resolve) => {
        state.resolveSlow = resolve;
      });
    }
  );
  await Promise.resolve();
  onlyAbort.abort();
  await pOnly;
  assert.equal(state.allAbortSignal?.aborted, true);
  state.resolveSlow?.();
});

test('runCoalescedStreamJob: synchronous terminal done event is delivered cleanly to Subscriber 1 without hanging', async () => {
  const received: StreamFanoutEvent[] = [];
  const ac = new AbortController();

  await runCoalescedStreamJob(
    `sync-done-${Date.now()}`,
    (event) => received.push(event),
    ac.signal,
    async (emit) => {
      emit({ type: 'done', response: { title: 'InstantSync' } });
    }
  );

  assert.equal(received.length, 1);
  assert.equal(received[0].type, 'done');
  assert.deepEqual(received[0].response, { title: 'InstantSync' });
});

test('POST /api/tutor: coalesces duplicate requests, caps fallback repair to 1 single-shot call (skipToolLoop), and blocks spoiled scratch starters', async () => {
  const aiCalls: Array<{ model: string; config?: Record<string, unknown> }> = [];
  const execCalls: string[] = [];

  const fakeAi = {
    models: {
      generateContent: async (req: { model: string; config?: Record<string, unknown> }) => {
        const idx = aiCalls.length;
        aiCalls.push(req);
        // Simulate two-turn tool loop returning no tool calls (so it falls through to fallback JSON),
        // then fallback JSON returns a SPOILED scratch starter containing println!
        if (idx === 0) {
          // Turn 1 of tool loop returns no functionCalls -> breaks out of tool loop
          return { text: '', functionCalls: [] };
        }
        if (idx === 1) {
          // Fallback single-shot JSON inside generateStructuredTutorResponse returns spoiled starter
          await new Promise((r) => setTimeout(r, 25));
          return {
            text: JSON.stringify({
              title: 'Spoiled Scratch Attempt',
              explanation: 'Declare a bool and print it.',
              requirements: ['Declare a bool', 'Print it'],
              starterCode:
                'fn main() {\n    let ok: bool = true;\n    println!("{:?}", ok);\n}',
              specCitations: ['§10.1.1'],
              hints: ['Use true or false.'],
              verdict: 'info',
            }),
          };
        }
        // Single-shot repair call from tutorDrillRoute (MUST have skipToolLoop: true -> no tools!)
        return {
          text: JSON.stringify({
            title: 'Clean Repaired Scratch Drill',
            explanation: 'Declare a bool flag and print it.',
            requirements: ['Declare a bool flag', 'Print it with println!'],
            starterCode: 'fn main() {\n    // TODO: declare a bool flag and print it\n}',
            specCitations: ['§10.1.1'],
            hints: ['Use let ok: bool = true;'],
            verdict: 'info',
          }),
        };
      },
    },
  } as unknown as GoogleGenAI;

  const verifyExec: RustExecVerifier = async (code) => {
    execCalls.push(code);
    return { ok: true, success: true, stdout: '', stderr: '', cached: false };
  };

  const app = express();
  app.use(express.json({ limit: '100kb' }));
  app.use(
    createTutorDrillRouter({
      maxCodeLength: 32_768,
      tutorLimiter: createRateLimiter({ windowMs: 60_000, maxRequests: 20, message: 'Limited' }),
      aiClient: fakeAi,
      verifyExec,
      breaker: new ModelCircuitBreaker(60_000, 2),
    })
  );

  await withServer(app, async (baseUrl) => {
    const body = JSON.stringify({
      mode: 'scratch-challenge',
      lessonId: 1,
      code: '',
      previousDrillTitles: [`uniq-${Date.now()}`],
    });

    // Fire 2 concurrent identical HTTP requests -> must coalesce into ONE upstream job!
    const [resA, resB] = await Promise.all([
      fetch(`${baseUrl}/api/tutor`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body,
      }),
      fetch(`${baseUrl}/api/tutor`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body,
      }),
    ]);

    assert.equal(resA.status, 200);
    assert.equal(resB.status, 200);
    const dataA = (await resA.json()) as {
      title: string;
      compilerVerified?: boolean;
      starterCode?: string;
    };
    const dataB = (await resB.json()) as { title: string };

    assert.equal(dataA.title, 'Clean Repaired Scratch Drill');
    assert.equal(dataB.title, 'Clean Repaired Scratch Drill');
    assert.equal(dataA.compilerVerified, true);
    assert.ok(dataA.starterCode?.includes('// TODO'));

    // Exactly 3 AI calls total across BOTH concurrent requests:
    // 1) tool-turn 1 (no functionCalls), 2) initial fallback JSON, 3) 1 single-shot repair (no tools)
    assert.equal(aiCalls.length, 3);
    assert.equal(aiCalls[2].config?.tools, undefined);

    // Spoiled starter was caught locally by validateScratchStarterTemplate -> verifyExec ran ONLY on clean repaired starter!
    assert.equal(execCalls.length, 1);
    assert.ok(execCalls[0].includes('// TODO'));
  });
});

test('POST /api/tutor/stream: mid-stream 503 emits reset & fails over cleanly, 2nd call hits cache, concurrent uncached calls coalesce', async () => {
  resetAiTelemetry();
  const streamCalls: Array<{ model: string }> = [];
  const breaker = new ModelCircuitBreaker(60_000, 1);

  const fakeAi = {
    models: {
      generateContentStream: async (req: { model: string }) => {
        streamCalls.push({ model: req.model });
        if (req.model === MODEL_FAST && streamCalls.length === 1) {
          // First attempt yields partial output then blows up with 503 mid-stream
          return (async function* () {
            yield { text: 'TITLE: Corrupted Partial\n' };
            throw new Error('503 UNAVAILABLE: stream interrupted');
          })();
        }
        return (async function* () {
          await new Promise((r) => setTimeout(r, 25));
          yield { text: 'TITLE: Clean Failover Answer\nVERDICT: info\nCITATIONS: §10.1.1\n\n' };
          yield {
            text: 'Rust keeps bool distinct from integers.\nHINTS:\n- Use true or false.',
            usageMetadata: { promptTokenCount: 80, candidatesTokenCount: 30 },
          };
        })();
      },
    },
  } as unknown as GoogleGenAI;

  const app = express();
  app.use(express.json({ limit: '100kb' }));
  app.use(
    createTutorStreamRouter({
      maxCodeLength: 32_768,
      tutorLimiter: createRateLimiter({ windowMs: 60_000, maxRequests: 30, message: 'Limited' }),
      aiClient: fakeAi,
      breaker,
    })
  );

  await withServer(app, async (baseUrl) => {
    const uniqueCode = `fn main() { let x_${Date.now()}: bool = 1; }`;
    const reqBody = JSON.stringify({
      mode: 'explain-error',
      lessonId: 1,
      code: uniqueCode,
      compilerStderr: 'error[E0308]: mismatched types\n --> src/main.rs:1:25',
    });

    // 1. First request: mid-stream 503 on MODEL_FAST -> reset -> failover to MODEL_REASONING
    const res1 = await fetch(`${baseUrl}/api/tutor/stream`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: reqBody,
    });
    assert.equal(res1.status, 200);
    const text1 = await res1.text();
    const parsed1 = extractSseEvents(text1);
    const events1 = [...parsed1.events, ...drainSseRemainder(parsed1.remainder)].map((s) =>
      JSON.parse(s) as { type: string; response?: { title: string }; cached?: boolean }
    );
    assert.ok(events1.some((e) => e.type === 'reset'), 'mid-stream failover must emit reset event');
    const done1 = events1.find((e) => e.type === 'done');
    assert.equal(done1?.response?.title, 'Clean Failover Answer');
    assert.equal(streamCalls.length, 2);
    assert.equal(streamCalls[0].model, MODEL_FAST);
    assert.equal(streamCalls[1].model, MODEL_REASONING);

    // 2. Identical 2nd request -> instant server cache hit (0 additional AI calls)
    const res2 = await fetch(`${baseUrl}/api/tutor/stream`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: reqBody,
    });
    const text2 = await res2.text();
    const parsed2 = extractSseEvents(text2);
    const events2 = [...parsed2.events, ...drainSseRemainder(parsed2.remainder)].map((s) =>
      JSON.parse(s) as { type: string; response?: { title: string }; cached?: boolean }
    );
    assert.equal(events2.length, 1);
    assert.equal(events2[0].type, 'done');
    assert.equal(events2[0].cached, true);
    assert.equal(streamCalls.length, 2);

    // 3. Concurrent identical uncached requests -> coalesce into 1 upstream stream
    const coalescedBody = JSON.stringify({
      mode: 'explain-error',
      lessonId: 1,
      code: `fn main() { let y_${Date.now()}: bool = 2; }`,
      compilerStderr: 'error[E0308]: mismatched types\n --> src/main.rs:1:25',
    });
    const [cRes1, cRes2] = await Promise.all([
      fetch(`${baseUrl}/api/tutor/stream`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: coalescedBody,
      }),
      fetch(`${baseUrl}/api/tutor/stream`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: coalescedBody,
      }),
    ]);
    const [cText1, cText2] = await Promise.all([cRes1.text(), cRes2.text()]);
    assert.ok(cText1.includes('Clean Failover Answer'));
    assert.ok(cText2.includes('Clean Failover Answer'));
    assert.equal(streamCalls.length, 3, 'two concurrent uncached SSE streams should share 1 AI call');
  });
});

test('POST /api/tutor/stream: 0-token deterministic short-circuit for activeTask pass and compile-fail', async () => {
  resetAiTelemetry();
  let aiInvoked = 0;
  const fakeAi = {
    models: {
      generateContentStream: async () => {
        aiInvoked++;
        throw new Error('Should never be called on deterministic task short-circuit');
      },
    },
  } as unknown as GoogleGenAI;

  const app = express();
  app.use(express.json({ limit: '100kb' }));
  app.use(
    createTutorStreamRouter({
      maxCodeLength: 32_768,
      tutorLimiter: createRateLimiter({ windowMs: 60_000, maxRequests: 20, message: 'Limited' }),
      aiClient: fakeAi,
    })
  );

  await withServer(app, async (baseUrl) => {
    // 1. Passing l1-t1 task -> immediate 0-token pass
    const passRes = await fetch(`${baseUrl}/api/tutor/stream`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mode: 'check-code',
        lessonId: 1,
        code: 'fn main() {\n    let door_locked: bool = false;\n    println!("door_locked = {:?}", door_locked);\n}',
        compiledCleanly: true,
        compilerStdout: 'door_locked = false\n',
        compilerStderr: '',
        activeTask: {
          id: 'l1-t1',
          stepNumber: 1,
          title: 'Run & Flip a Boolean',
          goal: 'Change true to false.',
          expectedCue: 'door_locked = false',
        },
      }),
    });
    const passText = await passRes.text();
    const passEvents = extractSseEvents(passText).events.map((e) => JSON.parse(e));
    assert.equal(passEvents[0].type, 'done');
    assert.equal(passEvents[0].response.verdict, 'pass');
    assert.ok(passEvents[0].response.title.includes('Step 1 Verified'));

    // 2. Failing compile on l1-t3 -> immediate 0-token needs-work
    const failRes = await fetch(`${baseUrl}/api/tutor/stream`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mode: 'check-code',
        lessonId: 1,
        code: 'fn main() {\n    let is_active: bool = 1;\n}',
        compiledCleanly: false,
        compilerStdout: '',
        compilerStderr: 'error[E0308]: mismatched types',
        activeTask: {
          id: 'l1-t3',
          stepNumber: 3,
          title: 'Fix the Boolean Type Error',
          goal: 'Replace 1 with true.',
          expectedCue: 'allowed = true',
        },
      }),
    });
    const failText = await failRes.text();
    const failEvents = extractSseEvents(failText).events.map((e) => JSON.parse(e));
    assert.equal(failEvents[0].type, 'done');
    assert.equal(failEvents[0].response.verdict, 'needs-work');
    assert.ok(failEvents[0].response.title.includes('Fix Compiler Errors'));

    assert.equal(aiInvoked, 0);
    assert.equal(getAiTelemetrySnapshot().shortCircuits.deterministicCheck, 2);
  });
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
      // 1. Malformed JSON -> 400 JSON (never HTML)
      const badJsonRes = await fetch(`${baseUrl}/api/echo`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{ invalid json',
      });
      assert.equal(badJsonRes.status, 400);
      assert.ok((badJsonRes.headers.get('content-type') ?? '').includes('application/json'));
      const badJsonBody = (await badJsonRes.json()) as { error: string };
      assert.equal(badJsonBody.error, 'Invalid JSON request body.');

      // 2. Oversized >100KB payload -> 413 JSON
      const hugeRes = await fetch(`${baseUrl}/api/echo`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ data: 'a'.repeat(120_000) }),
      });
      assert.equal(hugeRes.status, 413);
      const hugeBody = (await hugeRes.json()) as { error: string };
      assert.ok(hugeBody.error.includes('100 KB'));

      // 3. JSON compression negotiates Brotli on >=1KB and skips <1KB & SSE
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

      // 4. Static middleware streams Brotli + immutable cache header for >=1KB assets & skips <1KB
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

      // 5. Path traversal never escapes distDir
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
    // 1. 503 retry -> 200 success + output clamping + cache hit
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

    // 2. Coalesced reference-counted abort: Caller A aborts while Caller B stays alive -> upstream succeeds for B!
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

    // 3. Single caller aborts -> upstream fetch aborts immediately and semaphore returns to 0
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

test('runCoalescedStreamJob emits SSE error event on uncaught producer crash, and API routes return dynamic 1..8 lessonId error + JSON 404 for unknown /api paths', async () => {
  // 1. Producer throws unexpectedly before emitting done/error -> subscriber receives structured error event
  const received: Array<Record<string, unknown>> = [];
  const ac = new AbortController();
  await runCoalescedStreamJob(
    `crash-key-${Date.now()}`,
    (evt) => received.push(evt),
    ac.signal,
    async () => {
      throw new Error('Unexpected upstream crash');
    }
  );
  assert.equal(received.length, 1);
  assert.equal(received[0].type, 'error');
  assert.match(String(received[0].error), /Unexpected upstream crash/);

  // 2. Express API routes report 1 to 8 for invalid lessonId and return JSON 404 for unmatched /api/*
  const app = express();
  app.use(express.json());
  const noopLimiter = createRateLimiter({ windowMs: 60_000, maxRequests: 100, message: 'limit' });
  app.use(createTutorStreamRouter({ maxCodeLength: 32_768, tutorLimiter: noopLimiter }));
  app.use(createTutorDrillRouter({ maxCodeLength: 32_768, tutorLimiter: noopLimiter }));
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API route not found.' });
  });
  app.use('/api', createApiJsonErrorHandler());

  await withServer(app, async (baseUrl) => {
    const badStream = await fetch(`${baseUrl}/api/tutor/stream`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode: 'explain-error', lessonId: 99, code: '' }),
    });
    assert.equal(badStream.status, 400);
    const badStreamJson = (await badStream.json()) as { error: string };
    assert.match(badStreamJson.error, /1 to 14/);

    const badDrill = await fetch(`${baseUrl}/api/tutor`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode: 'fix-bug', lessonId: 99, code: '' }),
    });
    assert.equal(badDrill.status, 400);
    const badDrillJson = (await badDrill.json()) as { error: string };
    assert.match(badDrillJson.error, /1 to 14/);

    const missingApi = await fetch(`${baseUrl}/api/does-not-exist`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{}',
    });
    assert.equal(missingApi.status, 404);
    assert.match(missingApi.headers.get('content-type') ?? '', /application\/json/);
    const missingJson = (await missingApi.json()) as { error: string };
    assert.equal(missingJson.error, 'API route not found.');
  });
});

test('POST /api/tutor/stream: 0-token deterministic short-circuit for free-editor check-code on compile errors and forbidden concepts', async () => {
  resetAiTelemetry();
  let aiInvoked = 0;
  const fakeAi = {
    models: {
      generateContentStream: async () => {
        aiInvoked++;
        throw new Error('AI should never be called for free-editor compile errors or forbidden concepts');
      },
    },
  } as unknown as GoogleGenAI;

  const app = express();
  app.use(express.json({ limit: '100kb' }));
  app.use(
    createTutorStreamRouter({
      maxCodeLength: 32_768,
      tutorLimiter: createRateLimiter({ windowMs: 60_000, maxRequests: 20, message: 'Limited' }),
      aiClient: fakeAi,
    })
  );

  await withServer(app, async (baseUrl) => {
    // 1. Free-editor code with compile error -> 0-token short-circuit
    const compileFailRes = await fetch(`${baseUrl}/api/tutor/stream`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mode: 'check-code',
        lessonId: 2,
        code: 'fn main() {\n    let x: u8 = 300;\n}',
        compiledCleanly: false,
        compilerStdout: '',
        compilerStderr: 'error: literal out of range for `u8`',
      }),
    });
    assert.equal(compileFailRes.status, 200);
    const compileEvents = extractSseEvents(await compileFailRes.text()).events.map((e) =>
      JSON.parse(e)
    );
    assert.equal(compileEvents[0].type, 'done');
    assert.equal(compileEvents[0].response.verdict, 'needs-work');
    assert.ok(compileEvents[0].response.title.includes('Fix Compiler Errors'));

    // 2. Free-editor code compiling cleanly but using forbidden String::new() -> 0-token short-circuit
    const forbiddenRes = await fetch(`${baseUrl}/api/tutor/stream`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mode: 'check-code',
        lessonId: 2,
        code: 'fn main() {\n    let s = String::new();\n    println!("{:?}", s);\n}',
        compiledCleanly: true,
        compilerStdout: '""\n',
        compilerStderr: '',
      }),
    });
    assert.equal(forbiddenRes.status, 200);
    const forbiddenEvents = extractSseEvents(await forbiddenRes.text()).events.map((e) =>
      JSON.parse(e)
    );
    assert.equal(forbiddenEvents[0].type, 'done');
    assert.equal(forbiddenEvents[0].response.verdict, 'needs-work');
    assert.ok(forbiddenEvents[0].response.title.includes('Beginner Syntax'));
    assert.ok(
      (forbiddenEvents[0].response.specViolationsFound ?? []).some((v: string) =>
        v.includes('String')
      )
    );

    assert.equal(aiInvoked, 0);
    assert.equal(getAiTelemetrySnapshot().shortCircuits.deterministicCheck, 2);
  });
});

test('Fix 1.3: /api/problem-bank omits duplicate items payload and serves public Cache-Control with weak ETag/304', async () => {
  const app = express();
  app.use(createProblemBankRouter());

  await withServer(app, async (baseUrl) => {
    const res1 = await fetch(`${baseUrl}/api/problem-bank?lessonId=1&limit=10`);
    assert.equal(res1.status, 200);
    assert.equal(
      res1.headers.get('cache-control'),
      'public, max-age=300, stale-while-revalidate=600'
    );
    const etag = res1.headers.get('etag');
    assert.ok(etag && etag.startsWith('W/"pb-'), `Expected weak problem-bank ETag, got ${etag}`);
    const body1 = (await res1.json()) as Record<string, unknown>;
    assert.ok(Array.isArray(body1.records));
    assert.equal('items' in body1, false, 'Response must NOT duplicate records under an items alias');

    const res304 = await fetch(`${baseUrl}/api/problem-bank?lessonId=1&limit=10`, {
      headers: { 'If-None-Match': etag },
    });
    assert.equal(res304.status, 304);

    const statsRes = await fetch(`${baseUrl}/api/problem-bank/stats`);
    assert.equal(statsRes.status, 200);
    assert.equal(
      statsRes.headers.get('cache-control'),
      'public, max-age=300, stale-while-revalidate=600'
    );
    const statsEtag = statsRes.headers.get('etag');
    assert.ok(statsEtag && statsEtag.startsWith('W/"pb-'));
    const statsBody = (await statsRes.json()) as { stats: { totalProblems: number; totalMicroSkills: number } };
    assert.equal(statsBody.stats.totalMicroSkills, 42);
    assert.equal(statsBody.stats.totalProblems, 190);
  });
});


