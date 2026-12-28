import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  clearWebGpuModelCache,
  DEFAULT_WEBGPU_MODEL_ID,
  probeWebGpuCapability,
  registerWebGpuRuntime,
  resolveWebGpuModelId,
  streamWebGpuLlmChat,
  trimMessagesToTokenBudget,
  WEBGPU_MAX_CONTEXT_TOKENS,
  WEBGPU_MODEL_TIERS,
  WEBGPU_WEIGHT_CACHE_NAME,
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
      assert.equal(limited.recommendedTier, null);
      assert.match(limited.reason, /2,048 MB GPU buffer/i);
    }
  );

  // Without shader-f16, even 1024 MB buffer stays limited (Gemma 4 E2B requires >= 2048 MB + shader-f16)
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
      const noF16 = await probeWebGpuCapability();
      assert.equal(noF16.supported, true);
      assert.equal(noF16.readiness, 'limited');
      assert.equal(noF16.maxBufferMb, 1024);
      assert.equal(noF16.freeStorageMb, 5120);
      assert.equal(noF16.shaderF16Supported, false);
      assert.equal(noF16.recommendedTier, null);
      assert.equal(noF16.recommendedModel, WEBGPU_MODEL_TIERS.e2b.modelId);
      assert.equal(noF16.tierAvailability.e2b.ready, false);
      assert.equal(noF16.tierAvailability.e4b.ready, false);
    }
  );

  // E2B unlocked when buffer >= 2048 MB, storage >= 5000 MB, and shader-f16 is present
  await withMockNavigator(
    {
      gpu: {
        requestAdapter: async () => ({
          features: new Set(['shader-f16']),
          limits: {
            maxBufferSize: 2048 * 1024 * 1024,
            maxStorageBufferBindingSize: 2048 * 1024 * 1024,
          },
        }),
      },
      storage: {
        estimate: async () => ({ quota: 6000 * 1024 * 1024, usage: 500 * 1024 * 1024 }),
      },
    },
    async () => {
      const balanced = await probeWebGpuCapability();
      assert.equal(balanced.readiness, 'ready');
      assert.equal(balanced.shaderF16Supported, true);
      assert.equal(balanced.recommendedTier, 'e2b');
      assert.equal(balanced.recommendedModel, WEBGPU_MODEL_TIERS.e2b.modelId);
      assert.equal(balanced.tierAvailability.e2b.ready, true);
      assert.equal(balanced.tierAvailability.e4b.ready, false);
    }
  );

  // Both approved tiers unlocked when buffer >= 3072 MB, storage >= 8000 MB, and shader-f16 is present
  await withMockNavigator(
    {
      gpu: {
        requestAdapter: async () => ({
          features: new Set(['shader-f16']),
          limits: {
            maxBufferSize: 4096 * 1024 * 1024,
            maxStorageBufferBindingSize: 3072 * 1024 * 1024,
          },
        }),
      },
      storage: {
        estimate: async () => ({ quota: 10 * 1024 * 1024 * 1024, usage: 1024 * 1024 * 1024 }),
      },
    },
    async () => {
      const full = await probeWebGpuCapability();
      assert.equal(full.readiness, 'ready');
      assert.equal(full.shaderF16Supported, true);
      assert.equal(full.recommendedTier, 'e4b');
      assert.equal(full.recommendedModel, WEBGPU_MODEL_TIERS.e4b.modelId);
      assert.equal(full.tierAvailability.e2b.ready, true);
      assert.equal(full.tierAvailability.e4b.ready, true);
    }
  );

  // Low storage gates both E2B & E4B and fails closed to limited (no sub-1B downgrade)
  await withMockNavigator(
    {
      gpu: {
        requestAdapter: async () => ({
          features: new Set(['shader-f16']),
          limits: {
            maxBufferSize: 4096 * 1024 * 1024,
            maxStorageBufferBindingSize: 2048 * 1024 * 1024,
          },
        }),
      },
      storage: {
        estimate: async () => ({ quota: 2000 * 1024 * 1024, usage: 500 * 1024 * 1024 }),
      },
    },
    async () => {
      const lowStorage = await probeWebGpuCapability();
      assert.equal(lowStorage.readiness, 'limited');
      assert.equal(lowStorage.recommendedTier, null);
      assert.equal(lowStorage.tierAvailability.e2b.ready, false);
      assert.equal(lowStorage.tierAvailability.e4b.ready, false);
      assert.match(lowStorage.tierAvailability.e2b.reason, /Low browser cache quota/i);
    }
  );
});

test('clearWebGpuModelCache safely deletes named weight cache without throwing', async () => {
  const prevCaches = Object.getOwnPropertyDescriptor(globalThis, 'caches');
  try {
    Object.defineProperty(globalThis, 'caches', {
      value: undefined,
      configurable: true,
      writable: true,
    });
    const missing = await clearWebGpuModelCache();
    assert.deepEqual(missing, { cleared: false, deletedEntries: 0 });

    const deletedNames: string[] = [];
    Object.defineProperty(globalThis, 'caches', {
      value: {
        has: async (name: string) => name === WEBGPU_WEIGHT_CACHE_NAME,
        open: async () => ({ keys: async () => [{}, {}, {}] }),
        delete: async (name: string) => {
          deletedNames.push(name);
          return true;
        },
      },
      configurable: true,
      writable: true,
    });
    const cleared = await clearWebGpuModelCache();
    assert.deepEqual(cleared, { cleared: true, deletedEntries: 3 });
    assert.deepEqual(deletedNames, [WEBGPU_WEIGHT_CACHE_NAME]);
  } finally {
    if (prevCaches) {
      Object.defineProperty(globalThis, 'caches', prevCaches);
    } else {
      delete (globalThis as { caches?: unknown }).caches;
    }
  }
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

test('resolveWebGpuModelId maps tier ids and preserves valid model ids', () => {
  assert.equal(resolveWebGpuModelId(), WEBGPU_MODEL_TIERS.e2b.modelId);
  assert.equal(resolveWebGpuModelId('e2b'), WEBGPU_MODEL_TIERS.e2b.modelId);
  assert.equal(resolveWebGpuModelId('e4b'), WEBGPU_MODEL_TIERS.e4b.modelId);
  assert.equal(resolveWebGpuModelId('E4B'), WEBGPU_MODEL_TIERS.e4b.modelId);
  assert.equal(
    resolveWebGpuModelId('onnx-community/gemma-4-E2B-it-ONNX'),
    'onnx-community/gemma-4-E2B-it-ONNX'
  );
  assert.equal(
    resolveWebGpuModelId('onnx-community/gemma-4-E4B-it-ONNX'),
    'onnx-community/gemma-4-E4B-it-ONNX'
  );
  assert.equal(resolveWebGpuModelId('unknown-model'), DEFAULT_WEBGPU_MODEL_ID);
});

test('saveLocalAiConfig and loadLocalAiConfig persist mode: webgpu and webGpuTier', async () => {
  await withMockLocalStorage(() => {
    const saved = saveLocalAiConfig({
      ...DEFAULT_LOCAL_AI_CONFIG,
      mode: 'webgpu',
      webGpuTier: 'e4b',
    });
    assert.equal(saved.mode, 'webgpu');
    assert.equal(saved.webGpuTier, 'e4b');
    const loaded = loadLocalAiConfig();
    assert.equal(loaded.mode, 'webgpu');
    assert.equal(loaded.webGpuTier, 'e4b');
  });
});

test('webGpuInference.worker.ts loads transformers via jsDelivr +esm endpoint', () => {
  const workerSource = fs.readFileSync(
    new URL('./webGpuInference.worker.ts', import.meta.url),
    'utf8'
  );
  assert.match(workerSource, /cdn\.jsdelivr\.net\/npm\/@huggingface\/transformers@4\.3\.2\/\+esm/);
  assert.doesNotMatch(workerSource, /\/dist\/transformers\.web\.min\.js/);
  assert.doesNotMatch(workerSource, /TRANSFORMERS_WASM_CDN_BASE/);
});
