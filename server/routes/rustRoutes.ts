import { Router, type RequestHandler } from 'express';
import { createLocalRustcLoopbackGuard } from '../middleware/security.ts';
import {
  executeOnRustPlayground,
  hasCachedOrInFlightExec,
  isPlaygroundCoolingDown,
} from '../rustPlayground.ts';
import { asyncHandler, createRequestAbortSignal } from './routeHelpers.ts';

export interface RustRouterOptions {
  maxCodeLength: number;
  executeLimiter: RequestHandler;
  warmLimiter: RequestHandler;
  isLocalRustcEnabledFn?: () => boolean;
}

export function createRustRouter({
  maxCodeLength,
  executeLimiter,
  warmLimiter,
  isLocalRustcEnabledFn,
}: RustRouterOptions): Router {
  const router = Router();

  // Restrict /api/rust/* strictly to direct loopback peers whenever local host rustc is enabled
  router.use('/api/rust', createLocalRustcLoopbackGuard(isLocalRustcEnabledFn));

  // 1. Real Rust compiler proxy via official Rust Playground API
  router.post('/api/rust/execute', executeLimiter, asyncHandler(async (req, res) => {
    const code = typeof req.body?.code === 'string' ? req.body.code : '';
    if (!code.trim()) {
      res.status(400).json({ error: 'Rust source code cannot be empty.' });
      return;
    }
    if (code.length > maxCodeLength) {
      res.status(400).json({ error: 'Code exceeds maximum allowed length (32 KB).' });
      return;
    }

    const callerSignal = createRequestAbortSignal(res);

    const startedAt = Date.now();
    const result = await executeOnRustPlayground(code, 15_000, 'high', callerSignal);
    if (callerSignal.aborted || res.writableEnded) {
      return;
    }

    if (!result.ok) {
      if (isPlaygroundCoolingDown()) {
        res.setHeader('X-Playground-Circuit', 'open');
        res.setHeader('Retry-After', '10');
      }
      res.status(502).json({
        success: false,
        stdout: '',
        stderr: '',
        durationMs: Date.now() - startedAt,
        error: result.error,
        circuitOpen: isPlaygroundCoolingDown(),
      });
      return;
    }

    res.json({
      success: result.success,
      stdout: result.stdout,
      stderr: result.stderr,
      durationMs: result.cached ? 1 : Date.now() - startedAt,
      cached: result.cached,
      edition: result.edition,
      backend: result.backend,
    });
  }));

  // 2. Low-priority concurrency-2 cache warmer for built-in unmodified lesson/task snippets.
  //    Supports `hydrate: true` to push compiled results directly back into the client's
  //    persistent IndexedDB compile cache in one round-trip!
  router.post('/api/rust/warm', warmLimiter, asyncHandler(async (req, res) => {
    const rawCodes = Array.isArray(req.body?.codes) ? req.body.codes : [];
    const hydrate = req.body?.hydrate === true;
    const snippets = rawCodes
      .filter(
        (c: unknown): c is string =>
          typeof c === 'string' && c.trim().length > 0 && c.length <= maxCodeLength
      )
      .slice(0, 4);

    if (!hydrate) {
      res.status(202).json({ queued: snippets.length });

      const queue = snippets.filter((s: string) => !hasCachedOrInFlightExec(s));
      if (queue.length === 0) return;

      const workerCount = Math.min(2, queue.length);
      for (let w = 0; w < workerCount; w++) {
        void (async () => {
          while (queue.length > 0) {
            const next = queue.shift();
            if (!next) break;
            await executeOnRustPlayground(next, 9_000, 'low');
          }
        })();
      }
      return;
    }

    // Push-back hydration mode: compile/read cached snippets concurrently (max 2) within a 6.5s budget
    const callerSignal = createRequestAbortSignal(res);
    const results: Array<{
      code: string;
      success: boolean;
      stdout: string;
      stderr: string;
      cached: boolean;
      edition?: string;
      backend?: string;
    }> = [];
    const queue = [...snippets];
    const workerCount = Math.min(2, queue.length);

    await Promise.all(
      Array.from({ length: workerCount }, async () => {
        while (queue.length > 0 && !callerSignal.aborted) {
          const next = queue.shift();
          if (!next) break;
          const outcome = await executeOnRustPlayground(next, 6_500, 'low', callerSignal);
          if (outcome.ok) {
            results.push({
              code: next,
              success: outcome.success,
              stdout: outcome.stdout,
              stderr: outcome.stderr,
              cached: outcome.cached,
              edition: outcome.edition,
              backend: outcome.backend,
            });
          }
        }
      })
    );

    if (callerSignal.aborted || res.writableEnded) {
      return;
    }

    res.status(200).json({
      queued: snippets.length,
      hydrated: results.length,
      results,
    });
  }));

  return router;
}
