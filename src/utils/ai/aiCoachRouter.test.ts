import assert from 'node:assert/strict';
import test from 'node:test';
import {
  executeRoutedAiCascade,
  formatResolvedAiRouteLabel,
  resolveAutoAiRouteChain,
} from './aiCoachRouter.ts';

test('resolveAutoAiRouteChain enforces deterministic cascade without probing unverified localhost', () => {
  assert.deepEqual(
    resolveAutoAiRouteChain({ isOffline: false, hasVerifiedLocal: false, hasCachedWebGpuReady: false }),
    ['edge']
  );
  assert.deepEqual(
    resolveAutoAiRouteChain({ isOffline: false, hasVerifiedLocal: true, hasCachedWebGpuReady: false }),
    ['local', 'edge']
  );
  assert.deepEqual(
    resolveAutoAiRouteChain({ isOffline: false, hasVerifiedLocal: false, hasCachedWebGpuReady: true }),
    ['webgpu', 'edge']
  );
  assert.deepEqual(
    resolveAutoAiRouteChain({ isOffline: false, hasVerifiedLocal: true, hasCachedWebGpuReady: true }),
    ['local', 'webgpu', 'edge']
  );
  assert.deepEqual(
    resolveAutoAiRouteChain({ isOffline: true, hasVerifiedLocal: false, hasCachedWebGpuReady: true }),
    ['webgpu']
  );
  assert.deepEqual(
    resolveAutoAiRouteChain({ isOffline: true, hasVerifiedLocal: false, hasCachedWebGpuReady: false }),
    ['offline']
  );
});

test('executeRoutedAiCascade falls back in order and returns the winning route', async () => {
  const attempts: string[] = [];
  const res = await executeRoutedAiCascade({
    chain: ['local', 'webgpu', 'edge'],
    tryRoute: async (route) => {
      attempts.push(route);
      if (route === 'local') return { ok: false, error: 'Ollama stopped' };
      if (route === 'webgpu') return { ok: false, error: 'GPU busy' };
      return { ok: true, text: 'Hello from edge' };
    },
  });
  assert.deepEqual(attempts, ['local', 'webgpu', 'edge']);
  assert.deepEqual(res, { ok: true, text: 'Hello from edge', resolvedRoute: 'edge' });

  const failed = await executeRoutedAiCascade({
    chain: ['local', 'edge'],
    tryRoute: async (route) => ({ ok: false, error: `${route} failed` }),
  });
  assert.deepEqual(failed, { ok: false, error: 'edge failed', resolvedRoute: 'edge' });
});

test('formatResolvedAiRouteLabel renders transparent attribution for auto and manual modes', () => {
  assert.equal(
    formatResolvedAiRouteLabel('edge', { isAuto: true, localModel: 'gemma4:e4b', webGpuTier: 'e2b' }),
    'Auto · Cloud Edge (Gemma 4)'
  );
  assert.equal(
    formatResolvedAiRouteLabel('webgpu', { isAuto: true, localModel: 'gemma4:e4b', webGpuTier: 'e2b' }),
    'Auto · WebGPU (Gemma 4 E2B)'
  );
  assert.equal(
    formatResolvedAiRouteLabel('local', { isAuto: true, localModel: 'gemma4:e4b', webGpuTier: 'e2b' }),
    'Auto · Ollama (gemma4:e4b)'
  );
  assert.equal(
    formatResolvedAiRouteLabel('offline', { isAuto: true, localModel: 'gemma4:e4b', webGpuTier: 'e2b' }),
    'Auto · Offline'
  );
  assert.equal(
    formatResolvedAiRouteLabel('edge', { isAuto: false, localModel: 'gemma4:e4b', webGpuTier: 'e2b' }),
    'Cloud Edge · Gemma 4'
  );
  assert.equal(
    formatResolvedAiRouteLabel('webgpu', { isAuto: false, localModel: 'gemma4:e4b', webGpuTier: 'e4b' }),
    'WebGPU · Gemma 4 E4B'
  );
  assert.equal(
    formatResolvedAiRouteLabel('local', { isAuto: false, localModel: 'gemma4:e4b', webGpuTier: 'e2b' }),
    'Ollama · gemma4:e4b'
  );
  assert.equal(
    formatResolvedAiRouteLabel('offline', { isAuto: false, localModel: 'gemma4:e4b', webGpuTier: 'e2b' }),
    'Offline'
  );
});
