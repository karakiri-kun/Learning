import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_LOCAL_AI_CONFIG,
  formatLocalAiModelLabel,
  LOCAL_LLM_JSON_TIMEOUT_MS,
  loadLocalAiConfig,
  RECOMMENDED_LOCAL_MODELS,
  requestLocalLlmJson,
  saveLocalAiConfig,
  streamLocalLlmChat,
  stripThinkingTags,
  testLocalLlmConnection,
} from '../ai/localLlmClient.ts';
import { readOpenAiSseStream, type OpenAiSseDelta } from '../../../shared/openAiStream.ts';
import { withMockLocalStorage } from '../../testUtils/mockStorage.ts';

function makeSseStream(chunks: readonly string[]): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  return new ReadableStream({
    start(controller) {
      for (const c of chunks) controller.enqueue(encoder.encode(c));
      controller.close();
    },
  });
}

test('stripThinkingTags strips DeepSeek/Qwen <think> and Gemma 4 <|channel>thought blocks (complete & unclosed)', () => {
  assert.equal(stripThinkingTags('<think>step 1</think>Answer is 0.25'), 'Answer is 0.25');
  assert.equal(stripThinkingTags('Start <think>partial...'), 'Start ');
  assert.equal(
    stripThinkingTags('<|channel>thought\nLet us derive Bayes rule.\n<channel|>\nAnswer is 0.25'),
    'Answer is 0.25'
  );
  assert.equal(stripThinkingTags('<|channel>thought\nstill reasoning...'), '');
  assert.equal(stripThinkingTags('Intro <|channel>thought\npartial'), 'Intro ');
});

test('readOpenAiSseStream surfaces isThinking for reasoning, reasoning_content, and Gemma 4 channel tags', async () => {
  const reasoningEvents: OpenAiSseDelta[] = [];
  const res1 = await readOpenAiSseStream(
    makeSseStream([
      'data: {"choices":[{"delta":{"reasoning":"Step 1: check borrow"}}]}\n\n',
      'data: {"choices":[{"delta":{"reasoning_content":"Step 2: verify lifetime"}}]}\n\n',
      'data: {"choices":[{"delta":{"content":"Use &str "}}]}\n\n',
      'data: {"choices":[{"delta":{"content":"instead."}}]}\n\ndata: [DONE]\n\n',
    ]),
    (ev) => reasoningEvents.push(ev)
  );
  assert.equal(res1, 'Use &str instead.');
  assert.equal(reasoningEvents.length, 4);
  assert.equal(reasoningEvents[0].isThinking, true);
  assert.equal(reasoningEvents[0].visibleAccumulated, '');
  assert.equal(reasoningEvents[1].isThinking, true);
  assert.equal(reasoningEvents[2].isThinking, false);
  assert.equal(reasoningEvents[2].visibleAccumulated, 'Use &str ');
  assert.equal(reasoningEvents[3].isThinking, false);

  const channelEvents: OpenAiSseDelta[] = [];
  const res2 = await readOpenAiSseStream(
    makeSseStream([
      'data: {"choices":[{"delta":{"content":"<|channel>thought\\ncomputing"}}]}\n\n',
      'data: {"choices":[{"delta":{"content":"...<channel|>\\nDone."}}]}\n\ndata: [DONE]\n\n',
    ]),
    (ev) => channelEvents.push(ev)
  );
  assert.equal(res2, 'Done.');
  assert.equal(channelEvents[0].isThinking, true);
  assert.equal(channelEvents[0].visibleAccumulated, '');
  assert.equal(channelEvents[1].isThinking, false);
  assert.equal(channelEvents[1].visibleAccumulated, 'Done.');
});

test('readOpenAiSseStream reports reasoning exhaustion on finish_reason=length and releases reader lock', async () => {
  const stream = makeSseStream([
    'data: {"choices":[{"delta":{"reasoning":"Long chain of thought..."},"finish_reason":null}]}\n\n',
    'data: {"choices":[{"delta":{},"finish_reason":"length"}]}\n\ndata: [DONE]\n\n',
  ]);
  let summary: { finishReason: string | null; sawReasoning: boolean; visibleLength: number } | undefined;
  const finalText = await readOpenAiSseStream(stream, () => {}, (meta) => {
    summary = meta;
  });
  assert.equal(finalText, '');
  assert.deepEqual(summary, { finishReason: 'length', sawReasoning: true, visibleLength: 0 });
  assert.equal(stream.locked, false);
});

test('localLlmClient uses Gemma 4 E4B/E2B defaults, persists thinkingMode, sends token budgets, and parses JSON', async () => {
  assert.equal(DEFAULT_LOCAL_AI_CONFIG.model, 'gemma4:e4b');
  assert.equal(DEFAULT_LOCAL_AI_CONFIG.thinkingMode, 'auto');
  assert.deepEqual(
    RECOMMENDED_LOCAL_MODELS.map((m) => m.id),
    ['gemma4:e4b', 'gemma4:e2b']
  );
  assert.equal(LOCAL_LLM_JSON_TIMEOUT_MS, 15_000);

  const origFetch = globalThis.fetch;
  try {
    await withMockLocalStorage(async (memStorage) => {
      const saved = saveLocalAiConfig({
        mode: 'local',
        baseUrl: 'http://localhost:11434/v1///',
        model: 'gemma4:e4b',
        thinkingMode: 'auto',
      });
      assert.equal(saved.baseUrl, 'http://localhost:11434/v1');
      assert.equal(saved.thinkingMode, 'auto');
      assert.deepEqual(loadLocalAiConfig(), saved);

      const savedOff = saveLocalAiConfig({ ...saved, model: 'gemma4:e2b', thinkingMode: 'off' });
      assert.equal(savedOff.thinkingMode, 'off');
      assert.equal(loadLocalAiConfig().thinkingMode, 'off');

      // Legacy configs lacking thinkingMode or using 'server' migrate cleanly to auto
      memStorage.setItem(
        'rbw.aiProviderConfig.v1',
        JSON.stringify({ mode: 'auto', baseUrl: 'http://localhost:11434/v1', model: 'gemma4:e4b' })
      );
      assert.equal(loadLocalAiConfig().mode, 'auto');
      assert.equal(loadLocalAiConfig().thinkingMode, 'auto');
      memStorage.setItem(
        'rbw.aiProviderConfig.v1',
        JSON.stringify({ mode: 'server', baseUrl: 'http://localhost:11434/v1', model: 'gemma4:e4b' })
      );
      assert.equal(loadLocalAiConfig().mode, 'auto');
      memStorage.setItem(
        'rbw.aiProviderConfig.v1',
        JSON.stringify({ mode: 'offline', baseUrl: 'http://localhost:11434/v1', model: 'gemma4:e4b' })
      );
      assert.equal(loadLocalAiConfig().mode, 'offline');
      saveLocalAiConfig(saved);

      // 1. Test /models connection probe
      globalThis.fetch = (async () =>
        new Response(JSON.stringify({ data: [{ id: 'gemma4:e4b' }, { id: 'gemma4:e2b' }] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })) as typeof fetch;
      const probe = await testLocalLlmConnection('http://localhost:11434/v1');
      assert.equal(probe.ok, true);
      assert.deepEqual(probe.models, ['gemma4:e4b', 'gemma4:e2b']);

      // 2. Test SSE streaming with reasoning + thinkingMode: 'auto' payload verification
      const capturedStreamBodies: Array<Record<string, unknown>> = [];
      globalThis.fetch = (async (_url: unknown, init?: RequestInit) => {
        capturedStreamBodies.push(JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>);
        return new Response(
          makeSseStream([
            'data: {"choices":[{"delta":{"reasoning":"thinking..."}}]}\n\n',
            'data: {"choices":[{"delta":{"content":"<|channel>thought\\nhidden<channel|>"}}]}\n\n',
            'data: {"choices":[{"delta":{"content":"Use Bayes "}}]}\n\n',
            'data: {"choices":[{"delta":{"content":"theorem."}}]}\n\ndata: [DONE]\n\n',
          ]),
          { status: 200, headers: { 'Content-Type': 'text/event-stream' } }
        );
      }) as typeof fetch;

      const partials: string[] = [];
      let thinkingSignals = 0;
      const streamed = await streamLocalLlmChat({
        config: saved,
        messages: [{ role: 'user', content: 'Hi' }],
        onThinking: () => {
          thinkingSignals += 1;
        },
        onToken: (t) => partials.push(t),
      });
      assert.equal(streamed.ok, true);
      if (streamed.ok) {
        assert.equal(streamed.text, 'Use Bayes theorem.');
      }
      assert.ok(thinkingSignals >= 1);
      assert.ok(partials.some((p) => p.includes('Use Bayes')));
      assert.equal(capturedStreamBodies[0]?.max_tokens, 2048);
      assert.equal(capturedStreamBodies[0]?.reasoning_effort, 'medium');

      // Verify thinkingMode: 'off' uses 800 max_tokens and reasoning_effort: 'low'
      await streamLocalLlmChat({
        config: savedOff,
        messages: [{ role: 'user', content: 'Quick answer' }],
        onToken: () => {},
      });
      assert.equal(capturedStreamBodies[1]?.max_tokens, 800);
      assert.equal(capturedStreamBodies[1]?.reasoning_effort, 'low');

      // 3. Test structured JSON extraction + payload verification
      const capturedJsonBodies: Array<Record<string, unknown>> = [];
      globalThis.fetch = (async (_url: unknown, init?: RequestInit) => {
        capturedJsonBodies.push(JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>);
        return new Response(
          JSON.stringify({
            choices: [
              {
                message: {
                  content:
                    '<|channel>thought\ngrading\n<channel|>{"verdict":"proven","critique":"Exact rule."}',
                },
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }) as typeof fetch;
      const jsonRes = await requestLocalLlmJson<{ verdict: string; critique: string }>({
        config: saved,
        messages: [{ role: 'user', content: 'Grade me' }],
      });
      assert.equal(jsonRes.ok, true);
      if (jsonRes.ok) {
        assert.equal(jsonRes.data.verdict, 'proven');
        assert.equal(jsonRes.data.critique, 'Exact rule.');
      }
      assert.equal(capturedJsonBodies[0]?.max_tokens, 1024);
      assert.equal(capturedJsonBodies[0]?.reasoning_effort, 'low');
    });
  } finally {
    globalThis.fetch = origFetch;
  }
});

test('formatLocalAiModelLabel formats modes accurately and streamLocalLlmChat translates raw Failed to fetch errors', async () => {
  assert.equal(DEFAULT_LOCAL_AI_CONFIG.mode, 'auto');
  assert.equal(
    formatLocalAiModelLabel({ ...DEFAULT_LOCAL_AI_CONFIG, mode: 'auto' }),
    'Auto · Gemma 4'
  );
  assert.equal(
    formatLocalAiModelLabel({ ...DEFAULT_LOCAL_AI_CONFIG, mode: 'edge' }),
    'Cloud Edge · Gemma 4'
  );
  assert.equal(formatLocalAiModelLabel({ ...DEFAULT_LOCAL_AI_CONFIG, mode: 'offline' }), 'Offline');
  assert.equal(
    formatLocalAiModelLabel({ ...DEFAULT_LOCAL_AI_CONFIG, mode: 'webgpu' }),
    'WebGPU · Gemma 4 E2B'
  );
  assert.equal(
    formatLocalAiModelLabel({ ...DEFAULT_LOCAL_AI_CONFIG, mode: 'webgpu', webGpuTier: 'e2b' }),
    'WebGPU · Gemma 4 E2B'
  );
  assert.equal(
    formatLocalAiModelLabel({ ...DEFAULT_LOCAL_AI_CONFIG, mode: 'webgpu', webGpuTier: 'e4b' }),
    'WebGPU · Gemma 4 E4B'
  );
  assert.equal(
    formatLocalAiModelLabel({ ...DEFAULT_LOCAL_AI_CONFIG, mode: 'local', model: 'gemma4:e4b' }),
    'Ollama · gemma4:e4b'
  );

  const origFetch = globalThis.fetch;
  globalThis.fetch = (async () => {
    throw new TypeError('Failed to fetch');
  }) as typeof fetch;
  try {
    const res = await streamLocalLlmChat({
      config: { ...DEFAULT_LOCAL_AI_CONFIG, mode: 'local', baseUrl: 'http://localhost:11434/v1' },
      messages: [{ role: 'user', content: 'hi' }],
      onToken: () => {},
    });
    assert.equal(res.ok, false);
    if (!res.ok) {
      assert.ok(!res.error.includes('Failed to fetch'));
      assert.equal(
        res.error,
        'Ollama is not reachable at http://localhost:11434/v1. Start Ollama or switch to Browser WebGPU.'
      );
    }
  } finally {
    globalThis.fetch = origFetch;
  }
});

test('loadLocalAiConfig auto-migrates all retired local model presets to gemma4:e4b while preserving custom models', async () => {
  await withMockLocalStorage(async (memStorage) => {
    const retiredPresets = [
      'phi4',
      'qwen2.5-math:7b',
      'qwen2.5-coder:7b',
      'deepseek-r1:14b',
      'qwen2.5-coder:14b',
      '  Phi4  ',
      'DEEPSEEK-R1:14B',
    ];
    for (const preset of retiredPresets) {
      memStorage.setItem(
        'rbw.aiProviderConfig.v1',
        JSON.stringify({ mode: 'local', baseUrl: 'http://localhost:11434/v1', model: preset })
      );
      assert.equal(
        loadLocalAiConfig().model,
        DEFAULT_LOCAL_AI_CONFIG.model,
        `Expected retired preset "${preset}" to migrate to ${DEFAULT_LOCAL_AI_CONFIG.model}`
      );
    }

    const customModels = ['gemma4:e2b', 'gemma4:26b', 'gemma4:31b', 'my-custom-model:latest'];
    for (const custom of customModels) {
      memStorage.setItem(
        'rbw.aiProviderConfig.v1',
        JSON.stringify({ mode: 'local', baseUrl: 'http://localhost:11434/v1', model: custom })
      );
      assert.equal(
        loadLocalAiConfig().model,
        custom,
        `Expected custom model "${custom}" to be preserved untouched`
      );
    }
  });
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
      config: { mode: 'local', baseUrl: 'http://127.0.0.1:11434/v1', model: 'test', thinkingMode: 'auto' },
      messages: [{ role: 'user', content: 'hi' }],
      timeoutMs: 30,
    });
    assert.equal(res.ok, false);
    if (!res.ok) assert.match(res.error, /timed out/i);
  } finally {
    globalThis.fetch = origFetch;
  }
});

test('formatLocalAiModelLabel formats modes accurately and streamLocalLlmChat translates raw Failed to fetch errors', async () => {
  assert.equal(DEFAULT_LOCAL_AI_CONFIG.mode, 'auto');
  assert.equal(
    formatLocalAiModelLabel({ ...DEFAULT_LOCAL_AI_CONFIG, mode: 'auto' }),
    'Auto · Gemma 4'
  );
  assert.equal(
    formatLocalAiModelLabel({ ...DEFAULT_LOCAL_AI_CONFIG, mode: 'edge' }),
    'Cloud Edge · Gemma 4'
  );
  assert.equal(formatLocalAiModelLabel({ ...DEFAULT_LOCAL_AI_CONFIG, mode: 'offline' }), 'Offline');
  assert.equal(
    formatLocalAiModelLabel({ ...DEFAULT_LOCAL_AI_CONFIG, mode: 'webgpu' }),
    'WebGPU · Gemma 4 E2B'
  );
  assert.equal(
    formatLocalAiModelLabel({ ...DEFAULT_LOCAL_AI_CONFIG, mode: 'webgpu', webGpuTier: 'e2b' }),
    'WebGPU · Gemma 4 E2B'
  );
  assert.equal(
    formatLocalAiModelLabel({ ...DEFAULT_LOCAL_AI_CONFIG, mode: 'webgpu', webGpuTier: 'e4b' }),
    'WebGPU · Gemma 4 E4B'
  );
  assert.equal(
    formatLocalAiModelLabel({ ...DEFAULT_LOCAL_AI_CONFIG, mode: 'local', model: 'gemma4:e4b' }),
    'Ollama · gemma4:e4b'
  );

  const origFetch = globalThis.fetch;
  globalThis.fetch = (async () => {
    throw new TypeError('Failed to fetch');
  }) as typeof fetch;
  try {
    const res = await streamLocalLlmChat({
      config: { ...DEFAULT_LOCAL_AI_CONFIG, mode: 'local', baseUrl: 'http://localhost:11434/v1' },
      messages: [{ role: 'user', content: 'hi' }],
      onToken: () => {},
    });
    assert.equal(res.ok, false);
    if (!res.ok) {
      assert.ok(!res.error.includes('Failed to fetch'));
      assert.equal(
        res.error,
        'Ollama is not reachable at http://localhost:11434/v1. Start Ollama or switch to Browser WebGPU.'
      );
    }
  } finally {
    globalThis.fetch = origFetch;
  }
});
