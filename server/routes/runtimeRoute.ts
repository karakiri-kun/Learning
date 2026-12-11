import { Router } from 'express';
import {
  buildRuntimeCapabilitiesSnapshot,
  type AdaptiveInfrastructureSignals,
} from '../runtimeConfig.ts';

export interface RuntimeRouterOptions {
  startedAtMs: number;
  getSignals: () => {
    signals: AdaptiveInfrastructureSignals;
    playgroundCooldownRemainingMs: number;
  };
  env?: NodeJS.ProcessEnv;
}

/**
 * Read-only dynamic backend capabilities endpoint (`/api/runtime/capabilities`).
 * Returns strictly non-sensitive operational capabilities derived live from the course catalog,
 * procedural generator registries, circuit breakers, and adaptive rate-limit budgets.
 */
export function createRuntimeRouter({
  startedAtMs,
  getSignals,
  env,
}: RuntimeRouterOptions): Router {
  const router = Router();

  router.get('/api/runtime/capabilities', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const { signals, playgroundCooldownRemainingMs } = getSignals();
    res.json(
      buildRuntimeCapabilitiesSnapshot({
        startedAtMs,
        signals,
        playgroundCooldownRemainingMs,
        env,
      })
    );
  });

  return router;
}
