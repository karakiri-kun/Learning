import { handleMentorStream, handleSocraticCheck, handleTutorStream } from './aiHandler.ts';
import { handleRustExecute, handleRustWarm } from './rustHandler.ts';
import {
  hasGeminiKey,
  isSameOriginRequest,
  jsonResponse,
  resolveRustEdition,
  type FetchLike,
  type WorkerEnv,
  type WorkerExecutionContext,
} from './types.ts';

export interface WorkerHandlerDeps {
  fetchImpl?: FetchLike;
}

export function createWorkerHandler(deps: WorkerHandlerDeps = {}) {
  const fetchImpl = deps.fetchImpl ?? fetch;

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
              aiProvider: hasGeminiKey(env) ? 'gemini' : 'offline',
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
              aiProvider: hasGeminiKey(env) ? 'gemini' : 'offline',
              executionBackend: 'rust-playground',
            },
            200,
            { 'Cache-Control': 'no-store' }
          );
        }

        if (method === 'POST') {
          if (!isSameOriginRequest(request)) {
            return jsonResponse({ error: 'Cross-origin request denied.' }, 403);
          }

          if (pathname === '/api/rust/execute') {
            return await handleRustExecute(request, env, ctx, fetchImpl);
          }
          if (pathname === '/api/rust/warm') {
            return await handleRustWarm(request, env, ctx, fetchImpl);
          }
          if (pathname === '/api/math/socratic-check') {
            return await handleSocraticCheck(request, env, fetchImpl);
          }
          if (pathname === '/api/mentor/stream') {
            return await handleMentorStream(request, env, fetchImpl);
          }
          if (pathname === '/api/tutor/stream') {
            return await handleTutorStream(request, env, fetchImpl);
          }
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
