import assert from 'node:assert/strict';
import test from 'node:test';
import {
  formatLocalAiCitation,
  formatLocalAiProviderLabel,
  runLocalAiStreamRequest,
} from './useLocalAiStream.ts';
import {
  DEFAULT_LOCAL_AI_CONFIG,
  saveLocalAiConfig,
  type LocalAiConfig,
} from '../../utils/ai/localLlmClient.ts';
import { registerWebGpuRuntime } from '../../utils/ai/webGpuLlmClient.ts';
import { withMockLocalStorage } from '../../testUtils/mockStorage.ts';

test('runLocalAiStreamRequest short-circuits offline mode without calling streamLocalLlmChat', async () => {
  const offlineCfg: LocalAiConfig = { ...DEFAULT_LOCAL_AI_CONFIG, mode: 'offline' };
  let streamCalled = false;
  const statuses: string[] = [];

  const res = await runLocalAiStreamRequest({
    messages: [{ role: 'user', content: 'Explain borrowing' }],
    onStatus: (status) => statuses.push(status),
    onToken: () => {},
    loadClient: async () => ({
      loadLocalAiConfig: () => offlineCfg,
      streamLocalLlmChat: async () => {
        streamCalled = true;
        return { ok: true, text: 'unexpected' };
      },
    }),
  });

  assert.equal(res.ok, false);
  if (!res.ok) {
    assert.equal(res.offline, true);
    assert.equal(res.config.mode, 'offline');
  }
  assert.equal(streamCalled, false);
  assert.deepEqual(statuses, []);
});

test('runLocalAiStreamRequest streams local mode with uniform onThinking and onToken status', async () => {
  const localCfg: LocalAiConfig = { ...DEFAULT_LOCAL_AI_CONFIG, mode: 'local', model: 'gemma4:e4b' };
  const statuses: string[] = [];
  const thinkingStatuses: string[] = [];
  const tokens: string[] = [];

  const res = await runLocalAiStreamRequest({
    messages: [{ role: 'user', content: 'Why did E0382 trigger?' }],
    onStatus: (status) => statuses.push(status),
    onThinking: (status) => thinkingStatuses.push(status),
    onToken: (visible) => tokens.push(visible),
    loadClient: async () => ({
      loadLocalAiConfig: () => localCfg,
      streamLocalLlmChat: async ({ onThinking, onToken }) => {
        onThinking?.();
        onToken('Ownership ');
        onToken('Ownership moved.');
        return { ok: true, text: 'Ownership moved.' };
      },
    }),
  });

  assert.equal(res.ok, true);
  if (res.ok) {
    assert.equal(res.text, 'Ownership moved.');
    assert.equal(res.config.model, 'gemma4:e4b');
  }
  assert.deepEqual(thinkingStatuses, ['Thinking with gemma4:e4b...']);
  assert.deepEqual(statuses, [
    'Connecting to gemma4:e4b...',
    'Thinking with gemma4:e4b...',
    'Streaming from gemma4:e4b...',
    'Streaming from gemma4:e4b...',
  ]);
  assert.deepEqual(tokens, ['Ownership ', 'Ownership moved.']);
  assert.equal(formatLocalAiCitation(localCfg), 'Local · gemma4:e4b ($0)');
});

test('runLocalAiStreamRequest delegates webgpu mode through real localLlmClient with thought stripping', async () => {
  await withMockLocalStorage(async () => {
    saveLocalAiConfig({ ...DEFAULT_LOCAL_AI_CONFIG, mode: 'webgpu' });
    registerWebGpuRuntime({
      id: 'mock-webgpu-gemma4',
      streamChat: async ({ onRawDelta }) => {
        onRawDelta('<|channel>thought\nCheck borrow rules.');
        onRawDelta('<channel|>Borrow with `&x` ');
        onRawDelta('instead of moving.');
      },
    });

    try {
      const thinkingStatuses: string[] = [];
      const visibleTokens: string[] = [];
      const res = await runLocalAiStreamRequest({
        messages: [{ role: 'user', content: 'Fix E0382?' }],
        onThinking: (status) => thinkingStatuses.push(status),
        onToken: (visible) => visibleTokens.push(visible),
      });

      assert.equal(res.ok, true);
      if (res.ok) {
        assert.equal(res.config.mode, 'webgpu');
        assert.equal(res.text, 'Borrow with `&x` instead of moving.');
        assert.equal(formatLocalAiProviderLabel(res.config), 'Browser WebGPU (Gemma 4 E2B)');
        assert.equal(formatLocalAiCitation(res.config), 'WebGPU · Gemma 4 E2B ($0)');
      }
      assert.deepEqual(thinkingStatuses, ['Thinking with Browser WebGPU (Gemma 4 E2B)...']);
      assert.equal(visibleTokens.length, 2);
      assert.ok(visibleTokens.every((t) => !t.includes('thought')));
    } finally {
      registerWebGpuRuntime(null);
    }
  });
});

test('runLocalAiStreamRequest suppresses AbortError and reports clean error fallback', async () => {
  const localCfg: LocalAiConfig = { ...DEFAULT_LOCAL_AI_CONFIG, mode: 'local' };
  const controller = new AbortController();

  const abortedRes = await runLocalAiStreamRequest({
    messages: [{ role: 'user', content: 'Stream something' }],
    signal: controller.signal,
    onToken: () => {},
    loadClient: async () => ({
      loadLocalAiConfig: () => localCfg,
      streamLocalLlmChat: async () => {
        controller.abort();
        const err = new Error('The operation was aborted.');
        err.name = 'AbortError';
        throw err;
      },
    }),
  });
  assert.equal(abortedRes.ok, false);
  if (!abortedRes.ok) {
    assert.equal(abortedRes.offline, false);
    assert.equal(abortedRes.aborted, true);
  }

  const failedRes = await runLocalAiStreamRequest({
    messages: [{ role: 'user', content: 'Stream something' }],
    onToken: () => {},
    loadClient: async () => ({
      loadLocalAiConfig: () => localCfg,
      streamLocalLlmChat: async () => ({ ok: false, error: 'Connection refused' }),
    }),
  });
  assert.equal(failedRes.ok, false);
  if (!failedRes.ok) {
    assert.equal(failedRes.offline, false);
    assert.equal(failedRes.aborted, undefined);
    assert.equal(failedRes.error, 'Connection refused');
  }
});
