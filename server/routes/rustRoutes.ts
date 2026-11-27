import { Router, type RequestHandler } from 'express';
import { createLocalRustcLoopbackGuard } from '../middleware/security.ts';
import {
  executeOnRustPlayground,
  hasCachedOrInFlightExec,
} from '../rustPlayground.ts';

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
  router.post('/api/rust/execute', executeLimiter, async (req, res) => {
    const code = typeof req.body?.code === 'string' ? req.body.code : '';
    if (!code.trim()) {
      res.status(400).json({ error: 'Rust source code cannot be empty.' });
      return;
    }
    if (code.length > maxCodeLength) {
      res.status(400).json({ error: 'Code exceeds maximum allowed length (32 KB).' });
      return;
    }

    const callerAbort = new AbortController();
    res.on('close', () => {
      if (!res.writableEnded) {
        callerAbort.abort();
      }
    });

    const startedAt = Date.now();
    const result = await executeOnRustPlayground(code, 15_000, 'high', callerAbort.signal);
    if (callerAbort.signal.aborted || res.writableEnded) {
      return;
    }

    if (!result.ok) {
      res.status(502).json({
        success: false,
        stdout: '',
        stderr: '',
        durationMs: Date.now() - startedAt,
        error: result.error,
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
  });

  // 2. Low-priority concurrency-2 cache warmer for built-in unmodified lesson/task snippets
  router.post('/api/rust/warm', warmLimiter, (req, res) => {
    const rawCodes = Array.isArray(req.body?.codes) ? req.body.codes : [];
    const snippets = rawCodes
      .filter(
        (c: unknown): c is string =>
          typeof c === 'string' && c.trim().length > 0 && c.length <= maxCodeLength
      )
      .slice(0, 4);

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
  });

  return router;
}
