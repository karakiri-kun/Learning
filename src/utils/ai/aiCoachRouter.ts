/**
 * Dedicated pure AI routing & fallback cascade module.
 * Zero dependency on `localLlmClient.ts` to keep the module graph acyclic.
 */

export type ResolvedAiRoute = 'local' | 'webgpu' | 'edge' | 'offline';

export interface AutoRouteContext {
  readonly isOffline: boolean;
  readonly hasVerifiedLocal: boolean;
  readonly hasCachedWebGpuReady: boolean;
}

/**
 * Deterministic auto-routing cascade:
 *  1. Verified local Ollama/LM Studio (`hasVerifiedLocal`) -> `'local'`
 *  2. Cached & ready WebGPU Gemma 4 (`hasCachedWebGpuReady`) -> `'webgpu'`
 *  3. Online Cloud Edge (`!isOffline`) -> `'edge'`
 *  4. Empty chain falls back to `['offline']`
 *
 * Never probes unverified localhost endpoints to avoid `ERR_CONNECTION_REFUSED` console noise.
 */
export function resolveAutoAiRouteChain(ctx: AutoRouteContext): readonly ResolvedAiRoute[] {
  const chain: ResolvedAiRoute[] = [];
  if (ctx.hasVerifiedLocal) chain.push('local');
  if (ctx.hasCachedWebGpuReady) chain.push('webgpu');
  if (!ctx.isOffline) chain.push('edge');
  return chain.length > 0 ? chain : ['offline'];
}

export async function hasCachedWebGpuWeights(): Promise<boolean> {
  if (typeof caches === 'undefined') return false;
  try {
    const cache = await caches.open('transformers-cache');
    const keys = await cache.keys();
    return keys.some((req) => {
      const url = typeof req === 'string' ? req : req.url;
      return url.includes('gemma-4-E2B') || url.includes('gemma-4-E4B');
    });
  } catch {
    return false;
  }
}

export function formatResolvedAiRouteLabel(
  route: ResolvedAiRoute,
  opts: { isAuto: boolean; localModel: string; webGpuTier: 'e2b' | 'e4b' }
): string {
  const prefix = opts.isAuto ? 'Auto · ' : '';
  if (route === 'offline') return `${prefix}Offline`;
  if (route === 'edge') {
    return opts.isAuto ? 'Auto · Cloud Edge (Gemma 4)' : 'Cloud Edge · Gemma 4';
  }
  if (route === 'webgpu') {
    const tier = opts.webGpuTier === 'e4b' ? 'E4B' : 'E2B';
    return opts.isAuto ? `Auto · WebGPU (Gemma 4 ${tier})` : `WebGPU · Gemma 4 ${tier}`;
  }
  return opts.isAuto ? `Auto · Ollama (${opts.localModel})` : `Ollama · ${opts.localModel}`;
}

export async function executeRoutedAiCascade(params: {
  chain: readonly ResolvedAiRoute[];
  tryRoute: (
    route: ResolvedAiRoute
  ) => Promise<{ ok: true; text: string } | { ok: false; error: string }>;
}): Promise<
  | { ok: true; text: string; resolvedRoute: ResolvedAiRoute }
  | { ok: false; error: string; resolvedRoute: ResolvedAiRoute }
> {
  const { chain, tryRoute } = params;
  let lastError = 'No AI provider route available.';
  let lastRoute: ResolvedAiRoute = 'offline';
  for (const route of chain) {
    lastRoute = route;
    const res = await tryRoute(route);
    if (res.ok) {
      return { ok: true, text: res.text, resolvedRoute: route };
    }
    lastError = res.error;
  }
  return { ok: false, error: lastError, resolvedRoute: lastRoute };
}
