import test from 'node:test';
import assert from 'node:assert/strict';
import {
  loadLocalAiConfig,
  requestLocalLlmJson,
  saveLocalAiConfig,
  streamLocalLlmChat,
  stripThinkingTags,
  testLocalLlmConnection,
} from '../ai/localLlmClient.ts';
import { withMockLocalStorage } from '../../testUtils/mockStorage.ts';

test('localLlmClient parses SSE streams, strips <think> tags, tests connection, and parses structured JSON', async () => {
  assert.equal(stripThinkingTags('<think>step 1</think>Answer is 0.25'), 'Answer is 0.25');
  assert.equal(stripThinkingTags('Start <think>partial...'), 'Start ');

  const origFetch = globalThis.fetch;
  try {
    await withMockLocalStorage(async (memStorage) => {
      const saved = saveLocalAiConfig({
        mode: 'local',
        baseUrl: 'http://localhost:11434/v1///',
        model: 'phi4',
      });
      assert.equal(saved.baseUrl, 'http://localhost:11434/v1');
      assert.deepEqual(loadLocalAiConfig(), saved);
  
      // Legacy 'auto' and 'server' modes migrate cleanly to 'local'
      memStorage.setItem('rbw.aiProviderConfig.v1', JSON.stringify({ mode: 'auto', baseUrl: 'http://localhost:11434/v1', model: 'phi4' }));
      assert.equal(loadLocalAiConfig().mode, 'local');
      memStorage.setItem('rbw.aiProviderConfig.v1', JSON.stringify({ mode: 'server', baseUrl: 'http://localhost:11434/v1', model: 'phi4' }));
      assert.equal(loadLocalAiConfig().mode, 'local');
      memStorage.setItem('rbw.aiProviderConfig.v1', JSON.stringify({ mode: 'offline', baseUrl: 'http://localhost:11434/v1', model: 'phi4' }));
      assert.equal(loadLocalAiConfig().mode, 'offline');
      saveLocalAiConfig(saved);
  
      // 1. Test /models connection probe
      globalThis.fetch = (async () =>
        new Response(JSON.stringify({ data: [{ id: 'phi4' }, { id: 'qwen2.5-math:7b' }] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })) as typeof fetch;
      const probe = await testLocalLlmConnection('http://localhost:11434/v1');
      assert.equal(probe.ok, true);
      assert.deepEqual(probe.models, ['phi4', 'qwen2.5-math:7b']);
  
      // 2. Test SSE streaming with split chunks + <think> tags
      const encoder = new TextEncoder();
      const sseChunks = [
        'data: {"choices":[{"delta":{"content":"<think>hidden</think>"}}]}\n\n',
        'data: {"choices":[{"delta":{"content":"Use Bayes "}}]}\n\n',
        'data: {"choices":[{"delta":{"content":"theorem."}}]}\n\ndata: [DONE]\n\n',
      ];
      globalThis.fetch = (async () =>
        new Response(
          new ReadableStream({
            start(controller) {
              for (const c of sseChunks) controller.enqueue(encoder.encode(c));
              controller.close();
            },
          }),
          { status: 200, headers: { 'Content-Type': 'text/event-stream' } }
        )) as typeof fetch;
  
      const partials: string[] = [];
      const streamed = await streamLocalLlmChat({
        config: saved,
        messages: [{ role: 'user', content: 'Hi' }],
        onToken: (t) => partials.push(t),
      });
      assert.equal(streamed.ok, true);
      if (streamed.ok) {
        assert.equal(streamed.text, 'Use Bayes theorem.');
      }
      assert.ok(partials.some((p) => p.includes('Use Bayes')));
  
      // 3. Test structured JSON extraction
      globalThis.fetch = (async () =>
        new Response(
          JSON.stringify({
            choices: [{ message: { content: '<think>grading</think>{"verdict":"proven","critique":"Exact rule."}' } }],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )) as typeof fetch;
      const jsonRes = await requestLocalLlmJson<{ verdict: string; critique: string }>({
        config: saved,
        messages: [{ role: 'user', content: 'Grade me' }],
      });
      assert.equal(jsonRes.ok, true);
      if (jsonRes.ok) {
        assert.equal(jsonRes.data.verdict, 'proven');
        assert.equal(jsonRes.data.critique, 'Exact rule.');
      }
    });
  } finally {
    globalThis.fetch = origFetch;
  }
});

test('buildMathMentorContext packs active problem/errors/calibration cleanly, containsLatexMath detects formulas, and localLlmClient times out cleanly', async () => {
  const { buildMathMentorContext } = await import('./mathMentorContext.ts');
  const { containsLatexMath } = await import('../../components/guide/GuideChatMessageText.tsx');
  const { requestLocalLlmJson } = await import('../ai/localLlmClient.ts');
  const { getMathCourseSpec } = await import('../../data/courses/mathCourses.ts');

  const spec = getMathCourseSpec('probability');
  const mod = spec.modules[0];
  const prob = mod.problems[0];
  const ctx = buildMathMentorContext({
    courseId: 'probability',
    courseSpec: spec,
    activeModule: mod,
    activeItem: { kind: 'problem', problem: prob },
    progress: {
      activeModuleId: mod.id,
      completedProblemIds: [],
      passedTrapIds: [],
      attemptsByItemId: {},
      confidenceByItemId: { [prob.id]: 'solid', 'other-item': 'shaky' },
    },
    recentAttempts: [
      {
        courseId: 'probability',
        problemId: prob.id,
        passed: false,
        errorCode: 'complement-trap',
      },
    ],
    isCramMode: true,
  });

  assert.match(ctx, /Probability & Stochastics/);
  assert.match(ctx, /Active Problem/);
  assert.match(ctx, /DO NOT spoil final numeric value/);
  assert.match(ctx, /TopErrors: complement-trap×1/);
  assert.match(ctx, /overconfident-misses=1/);
  assert.ok(!ctx.includes('['), 'context must not contain [ or ] so chat bubble strips prefix cleanly');
  assert.ok(!ctx.includes(']'));

  assert.equal(containsLatexMath('Use $P(A \\mid B) = \\frac{P(B\\mid A)P(A)}{P(B)}$ here.'), true);
  assert.equal(containsLatexMath('Plain text with $50 price only'), false);

  // Timeout check: mock fetch that hangs until aborted
  const origFetch = globalThis.fetch;
  globalThis.fetch = ((_url: unknown, init?: RequestInit) =>
    new Promise((_resolve, reject) => {
      init?.signal?.addEventListener('abort', () => {
        const err = new Error('aborted');
        err.name = 'AbortError';
        reject(err);
      });
    })) as typeof fetch;
  try {
    const res = await requestLocalLlmJson({
      config: { mode: 'local', baseUrl: 'http://127.0.0.1:11434/v1', model: 'test' },
      messages: [{ role: 'user', content: 'hi' }],
      timeoutMs: 30,
    });
    assert.equal(res.ok, false);
    if (!res.ok) assert.match(res.error, /timed out/i);
  } finally {
    globalThis.fetch = origFetch;
  }
});
