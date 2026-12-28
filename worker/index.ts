import { handleEdgeAiCoach } from './aiHandler.ts';
import { handleChessImport } from './chessHandler.ts';
import { createWorkerRateLimiter } from './rateLimit.ts';
import { handleRustExecute, handleRustWarm } from './rustHandler.ts';
import {
  isSameOriginRequest,
  jsonResponse,
  resolveRustEdition,
  type FetchLike,
  type WorkerEnv,
  type WorkerExecutionContext,
} from './types.ts';

export interface WorkerHandlerDeps {
  fetchImpl?: FetchLike;
  executeRateLimit?: { windowMs: number; maxRequests: number };
  warmRateLimit?: { windowMs: number; maxRequests: number };
  chessImportRateLimit?: { windowMs: number; maxRequests: number };
  edgeAiGuestRateLimit?: { windowMs: number; maxRequests: number };
  edgeAiAuthRateLimit?: { windowMs: number; maxRequests: number };
}

export function createWorkerHandler(deps: WorkerHandlerDeps = {}) {
  const fetchImpl = deps.fetchImpl ?? fetch;
  const executeLimiter = createWorkerRateLimiter(
    deps.executeRateLimit ?? { windowMs: 60_000, maxRequests: 30 }
  );
  const warmLimiter = createWorkerRateLimiter(
    deps.warmRateLimit ?? { windowMs: 60_000, maxRequests: 15 }
  );
  const chessImportLimiter = createWorkerRateLimiter(
    deps.chessImportRateLimit ?? { windowMs: 60_000, maxRequests: 12 }
  );
  const edgeAiGuestLimiter = createWorkerRateLimiter(
    deps.edgeAiGuestRateLimit ?? { windowMs: 60_000, maxRequests: 2 }
  );
  const edgeAiAuthLimiter = createWorkerRateLimiter(
    deps.edgeAiAuthRateLimit ?? { windowMs: 60_000, maxRequests: 10 }
  );

  return {
    async fetch(
      request: Request,
      env: WorkerEnv,
      ctx: WorkerExecutionContext
    ): Promise<Response> {
      const url = new URL(request.url);
      const pathname = url.pathname;
      const method = request.method.toUpperCase();

      if (!pathname.startsWith('/api/')) {
        return env.ASSETS.fetch(request);
      }

      try {
        if (method === 'GET' && pathname === '/api/health') {
          return jsonResponse(
            {
              ok: true,
              ready: true,
              runtime: 'cloudflare-worker',
              rustEdition: resolveRustEdition(env),
              executionBackend: 'rust-playground',
              aiProvider: 'local-only',
            },
            200,
            { 'Cache-Control': 'no-store' }
          );
        }

        if (method === 'GET' && pathname === '/api/runtime/capabilities') {
          return jsonResponse(
            {
              ok: true,
              runtime: 'cloudflare-worker',
              aiProvider: 'local-only',
              executionBackend: 'rust-playground',
            },
            200,
            { 'Cache-Control': 'public, max-age=300, stale-while-revalidate=3600' }
          );
        }

        if (method === 'POST' && pathname === '/api/ai/coach') {
          if (!isSameOriginRequest(request)) {
            return jsonResponse(
              { error: 'Same-origin Origin header is required for Cloud Edge AI requests.' },
              403
            );
          }

          return await handleEdgeAiCoach(request, env, fetchImpl, {
            guestLimiter: edgeAiGuestLimiter,
            authLimiter: edgeAiAuthLimiter,
          });
        }

        if (method === 'POST' && pathname === '/api/chess/import') {
          if (!isSameOriginRequest(request)) {
            return jsonResponse(
              { error: 'Same-origin Origin header is required for Chess import requests.' },
              403
            );
          }

          const clientKey = request.headers.get('CF-Connecting-IP') || 'unknown';
          const rate = chessImportLimiter.check(clientKey);
          if (!rate.allowed) {
            return jsonResponse(
              { error: 'Rate limit exceeded. Please pause a few seconds and try again.' },
              429,
              {
                'Retry-After': String(rate.retryAfterSeconds),
                'X-RateLimit-Limit': String(rate.limit),
                'X-RateLimit-Remaining': '0',
              }
            );
          }

          return await handleChessImport(request, fetchImpl);
        }

        if (method === 'POST' && (pathname === '/api/rust/execute' || pathname === '/api/rust/warm')) {
          if (!isSameOriginRequest(request)) {
            return jsonResponse(
              { error: 'Same-origin Origin header is required for Rust API requests.' },
              403
            );
          }

          const clientKey = request.headers.get('CF-Connecting-IP') || 'unknown';
          const limiter = pathname === '/api/rust/execute' ? executeLimiter : warmLimiter;
          const rate = limiter.check(clientKey);
          if (!rate.allowed) {
            return jsonResponse(
              { error: 'Rate limit exceeded. Please pause a few seconds and try again.' },
              429,
              {
                'Retry-After': String(rate.retryAfterSeconds),
                'X-RateLimit-Limit': String(rate.limit),
                'X-RateLimit-Remaining': '0',
              }
            );
          }

          if (pathname === '/api/rust/execute') {
            return await handleRustExecute(request, env, ctx, fetchImpl);
          }
          return await handleRustWarm(request, env, ctx, fetchImpl);
        }

        return jsonResponse({ error: 'API route not found.' }, 404);
      } catch (err) {
        console.error(
          JSON.stringify({
            message: 'Unhandled worker error',
            path: pathname,
            error: err instanceof Error ? err.message : 'Unknown error',
          })
        );
        return jsonResponse({ error: 'Internal server error.' }, 500);
      }
    },
  };
}

export default createWorkerHandler();
