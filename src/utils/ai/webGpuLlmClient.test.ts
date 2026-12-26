import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_WEBGPU_MODEL_ID,
  probeWebGpuCapability,
  registerWebGpuRuntime,
  streamWebGpuLlmChat,
  trimMessagesToTokenBudget,
  WEBGPU_MAX_CONTEXT_TOKENS,
} from './webGpuLlmClient.ts';
import {
  DEFAULT_LOCAL_AI_CONFIG,
  loadLocalAiConfig,
  saveLocalAiConfig,
  streamLocalLlmChat,
  type LocalChatMessage,
} from './localLlmClient.ts';
import { withMockLocalStorage } from '../../testUtils/mockStorage.ts';

async function withMockNavigator<T>(mockValue: unknown, fn: () => Promise<T>): Promise<T> {
  const prevDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  Object.defineProperty(globalThis, 'navigator', {
    value: mockValue,
    configurable: true,
    writable: true,
  });
  try {
    return await fn();
  } finally {
    if (prevDescriptor) {
      Object.defineProperty(globalThis, 'navigator', prevDescriptor);
    } else {
      delete (globalThis as { navigator?: unknown }).navigator;
    }
  }
}

test('probeWebGpuCapability classifies unsupported, limited-buffer, and ready adapters', async () => {
  await withMockNavigator({}, async () => {
    const unsupported = await probeWebGpuCapability();
    assert.equal(unsupported.supported, false);
    assert.equal(unsupported.readiness, 'unsupported');
    assert.equal(unsupported.maxBufferMb, 0);
    assert.equal(unsupported.recommendedModel, DEFAULT_WEBGPU_MODEL_ID);
  });

  await withMockNavigator(
    {
      gpu: {
        requestAdapter: async () => ({
          limits: {
            maxBufferSize: 256 * 1024 * 1024,
            maxStorageBufferBindingSize: 256 * 1024 * 1024,
          },
        }),
      },
      storage: {
        estimate: async () => ({ quota: 4 * 1024 * 1024 * 1024, usage: 512 * 1024 * 1024 }),
      },
    },
    async () => {
      const limited = await probeWebGpuCapability();
      assert.equal(limited.supported, true);
      assert.equal(limited.readiness, 'limited');
      assert.equal(limited.maxBufferMb, 256);
      assert.equal(limited.freeStorageMb, 3584);
      assert.match(limited.reason, /Limited GPU buffer/i);
    }
  );

  await withMockNavigator(
    {
      gpu: {
        requestAdapter: async () => ({
          limits: {
            maxBufferSize: 2048 * 1024 * 1024,
            maxStorageBufferBindingSize: 1024 * 1024 * 1024,
          },
        }),
      },
      storage: {
        estimate: async () => ({ quota: 6 * 1024 * 1024 * 1024, usage: 1024 * 1024 * 1024 }),
      },
    },
    async () => {
      const ready = await probeWebGpuCapability();
      assert.equal(ready.supported, true);
      assert.equal(ready.readiness, 'ready');
      assert.equal(ready.maxBufferMb, 1024);
      assert.equal(ready.freeStorageMb, 5120);
      assert.equal(ready.recommendedModel, 'gemma-4-E2B-it-web.litertlm');
    }
  );
});

test('trimMessagesToTokenBudget enforces WEBGPU_MAX_CONTEXT_TOKENS by trimming oldest history', () => {
  const longTurn = 'x'.repeat(6000); // ~1500 tokens each
  const messages: LocalChatMessage[] = [
    { role: 'system', content: 'You are a concise Socratic tutor.' },
    { role: 'user', content: `OLD-1 ${longTurn}` },
    { role: 'assistant', content: `OLD-2 ${longTurn}` },
    { role: 'user', content: `RECENT-3 ${longTurn}` },
    { role: 'user', content: 'Explain Bayes theorem briefly.' },
  ];

  const trimmed = trimMessagesToTokenBudget(messages, WEBGPU_MAX_CONTEXT_TOKENS);
  assert.equal(trimmed[0].role, 'system');
  assert.equal(trimmed[trimmed.length - 1].content, 'Explain Bayes theorem briefly.');
  assert.ok(trimmed.length < messages.length, 'should drop oldest history turns');
  assert.ok(
    !trimmed.some((m) => typeof m.content === 'string' && m.content.startsWith('OLD-1')),
    'oldest turn must be trimmed first'
  );
  const totalChars = trimmed.reduce(
    (sum, m) => sum + (typeof m.content === 'string' ? m.content.length : 0),
    0
  );
  assert.ok(totalChars <= WEBGPU_MAX_CONTEXT_TOKENS * 4, 'trimmed payload must stay within token cap');
});

test('streamWebGpuLlmChat strips Gemma 4 thought channels and streamLocalLlmChat delegates webgpu mode', async () => {
  const receivedModels: string[] = [];
  registerWebGpuRuntime({
    id: 'mock-litert-webgpu',
    streamChat: async ({ modelId, onRawDelta }) => {
      receivedModels.push(modelId);
      onRawDelta('<|channel>thought\nCompute P(A|B) first');
      onRawDelta(' before answering.<channel|>Use Bayes rule: ');
      onRawDelta('$P(A|B) = P(B|A)P(A)/P(B)$.');
    },
  });

  try {
    let thinkingCalls = 0;
    const visibleSnapshots: string[] = [];
    const res = await streamLocalLlmChat({
      config: { ...DEFAULT_LOCAL_AI_CONFIG, mode: 'webgpu' },
      messages: [{ role: 'user', content: 'Hint for Bayes rule?' }],
      onThinking: () => {
        thinkingCalls += 1;
      },
      onToken: (visible) => {
        visibleSnapshots.push(visible);
      },
    });

    assert.equal(res.ok, true);
    if (res.ok) {
      assert.equal(res.text, 'Use Bayes rule: $P(A|B) = P(B|A)P(A)/P(B)$.');
    }
    assert.equal(thinkingCalls, 1);
    assert.equal(visibleSnapshots.length, 2);
    assert.ok(visibleSnapshots.every((s) => !s.includes('thought') && !s.includes('<|channel>')));
    assert.deepEqual(receivedModels, [DEFAULT_WEBGPU_MODEL_ID]);
  } finally {
    registerWebGpuRuntime(null);
  }
});

test('streamWebGpuLlmChat returns graceful fallback signal when no runtime is attached', async () => {
  registerWebGpuRuntime(null);
  await withMockNavigator({}, async () => {
    const res = await streamWebGpuLlmChat({
      messages: [{ role: 'user', content: 'Hello?' }],
      onToken: () => {},
    });
    assert.equal(res.ok, false);
    if (!res.ok) {
      assert.equal(res.fallbackToLocalOrOffline, true);
      assert.match(res.error, /WebGPU/i);
    }
  });
});

test('saveLocalAiConfig and loadLocalAiConfig persist mode: webgpu', async () => {
  await withMockLocalStorage(() => {
    const saved = saveLocalAiConfig({
      ...DEFAULT_LOCAL_AI_CONFIG,
      mode: 'webgpu',
    });
    assert.equal(saved.mode, 'webgpu');
    const loaded = loadLocalAiConfig();
    assert.equal(loaded.mode, 'webgpu');
  });
});
