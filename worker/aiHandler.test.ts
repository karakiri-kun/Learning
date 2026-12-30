import assert from 'node:assert/strict';
import test from 'node:test';
import {
  clearEdgeAiAuthCacheForTests,
  EDGE_AI_MODEL_ID,
  GUEST_MAX_TOKENS,
  AUTH_MAX_TOKENS,
  MAX_BODY_BYTES,
  SUPABASE_AUTH_USER_URL,
} from './aiHandler.ts';
import { createWorkerHandler } from './index.ts';
import type { WorkerEnv, WorkerExecutionContext } from './types.ts';

function makeCtx(): WorkerExecutionContext {
  return { waitUntil() {} };
}

function makeAiRequest(body: unknown, headers: Record<string, string> = {}): Request {
  return new Request('https://workbench.example.com/api/ai/coach', {
    method: 'POST',
    headers: {
      Origin: 'https://workbench.example.com',
      'Content-Type': 'application/json',
      ...headers,
    },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
}

function makeStream(chunks: string[]): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  return new ReadableStream<Uint8Array>({
    start(controller) {
      for (const chunk of chunks) {
        controller.enqueue(encoder.encode(chunk));
      }
      controller.close();
    },
  });
}

function makeEnv(runImpl?: (model: string, input: Record<string, unknown>) => Promise<unknown>): WorkerEnv {
  return {
    ASSETS: { fetch: async () => new Response('asset ok') },
    ...(runImpl ? { AI: { run: runImpl } } : {}),
  };
}

test('POST /api/ai/coach returns 403 for cross-origin requests', async () => {
  const handler = createWorkerHandler();
  const req = new Request('https://workbench.example.com/api/ai/coach', {
    method: 'POST',
    headers: {
      Origin: 'https://evil.example.com',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ messages: [{ role: 'user', content: 'Hi' }] }),
  });

  const res = await handler.fetch(req, makeEnv(async () => ({ response: 'ok' })), makeCtx());
  assert.equal(res.status, 403);
});

test('POST /api/ai/coach returns 503 when env.AI binding is missing', async () => {
  const handler = createWorkerHandler();
  const res = await handler.fetch(
    makeAiRequest({ messages: [{ role: 'user', content: 'Hello' }] }),
    makeEnv(undefined),
    makeCtx()
  );
  assert.equal(res.status, 503);
  const body = (await res.json()) as { fallback?: string };
  assert.equal(body.fallback, 'local-or-offline');
});

test('POST /api/ai/coach returns 413 for oversized payloads', async () => {
  const handler = createWorkerHandler();
  const oversized = JSON.stringify({
    messages: [{ role: 'user', content: 'a'.repeat(MAX_BODY_BYTES + 100) }],
  });
  const res = await handler.fetch(
    makeAiRequest(oversized),
    makeEnv(async () => ({ response: 'ok' })),
    makeCtx()
  );
  assert.equal(res.status, 413);
});

test('POST /api/ai/coach streams SSE response for Guest requests and enforces 2/min limit', async () => {
  clearEdgeAiAuthCacheForTests();
  const seenCalls: Array<{ model: string; input: Record<string, unknown> }> = [];
  const handler = createWorkerHandler();
  const env = makeEnv(async (model, input) => {
    seenCalls.push({ model, input });
    return makeStream(['data: {"response":"Hello"}\n\n', 'data: [DONE]\n\n']);
  });

  const req1 = makeAiRequest(
    { messages: [{ role: 'user', content: 'Explain forks' }] },
    { 'CF-Connecting-IP': '198.51.100.10' }
  );
  const res1 = await handler.fetch(req1, env, makeCtx());
  assert.equal(res1.status, 200);
  assert.equal(res1.headers.get('Content-Type'), 'text/event-stream; charset=utf-8');
  assert.equal(await res1.text(), 'data: {"response":"Hello"}\n\ndata: [DONE]\n\n');
  assert.equal(seenCalls[0].model, EDGE_AI_MODEL_ID);
  assert.ok(
    GUEST_MAX_TOKENS >= 450 && GUEST_MAX_TOKENS <= 800,
    'GUEST_MAX_TOKENS must stay in [450, 800] under Edge AI Token Efficiency Law'
  );
  assert.ok(
    AUTH_MAX_TOKENS >= 600 && AUTH_MAX_TOKENS <= 1024,
    'AUTH_MAX_TOKENS must stay in [600, 1024] under Edge AI Token Efficiency Law'
  );
  assert.equal(seenCalls[0].input.max_tokens, GUEST_MAX_TOKENS);
  assert.deepEqual(seenCalls[0].input.chat_template_kwargs, { enable_thinking: false });

  const res2 = await handler.fetch(
    makeAiRequest(
      { messages: [{ role: 'user', content: 'Explain pins' }] },
      { 'CF-Connecting-IP': '198.51.100.10' }
    ),
    env,
    makeCtx()
  );
  assert.equal(res2.status, 200);

  const res3 = await handler.fetch(
    makeAiRequest(
      { messages: [{ role: 'user', content: 'One more' }] },
      { 'CF-Connecting-IP': '198.51.100.10' }
    ),
    env,
    makeCtx()
  );
  assert.equal(res3.status, 429);
  assert.ok(Number(res3.headers.get('Retry-After')) >= 1);
  const errBody = (await res3.json()) as { error?: string };
  assert.match(errBody.error ?? '', /Guest AI limit reached/i);
});

test('POST /api/ai/coach gives verified Supabase users 10/min per-uid quota on shared IP', async () => {
  clearEdgeAiAuthCacheForTests();
  const tokenA = 'eyJhbGciOiJIUzI1NiJ9.user_a_valid_token_123456';
  const tokenB = 'eyJhbGciOiJIUzI1NiJ9.user_b_valid_token_123456';
  let authVerifyCalls = 0;

  const fetchImpl: typeof fetch = async (input, init) => {
    assert.equal(String(input), SUPABASE_AUTH_USER_URL);
    authVerifyCalls += 1;
    const authHeader = new Headers(init?.headers).get('Authorization');
    if (authHeader === `Bearer ${tokenA}`) {
      return new Response(JSON.stringify({ id: 'uid-alice' }), { status: 200 });
    }
    if (authHeader === `Bearer ${tokenB}`) {
      return new Response(JSON.stringify({ id: 'uid-bob' }), { status: 200 });
    }
    return new Response(JSON.stringify({ error: 'invalid' }), { status: 401 });
  };

  const maxTokensSeen: number[] = [];
  const env = makeEnv(async (_model, input) => {
    maxTokensSeen.push(Number(input.max_tokens));
    return { response: 'Coached response' };
  });

  const handler = createWorkerHandler({ fetchImpl });

  for (let i = 0; i < 10; i += 1) {
    const res = await handler.fetch(
      makeAiRequest(
        { messages: [{ role: 'user', content: `Q${i}` }] },
        { Authorization: `Bearer ${tokenA}`, 'CF-Connecting-IP': '203.0.113.5' }
      ),
      env,
      makeCtx()
    );
    assert.equal(res.status, 200);
  }
  assert.equal(authVerifyCalls, 1); // cached in-isolate after first verification
  assert.equal(maxTokensSeen[0], AUTH_MAX_TOKENS);

  const blockedA = await handler.fetch(
    makeAiRequest(
      { messages: [{ role: 'user', content: 'Q11' }] },
      { Authorization: `Bearer ${tokenA}`, 'CF-Connecting-IP': '203.0.113.5' }
    ),
    env,
    makeCtx()
  );
  assert.equal(blockedA.status, 429);

  // User B on the exact same IP still has full quota
  const resB = await handler.fetch(
    makeAiRequest(
      { messages: [{ role: 'user', content: 'Bob Q1' }] },
      { Authorization: `Bearer ${tokenB}`, 'CF-Connecting-IP': '203.0.113.5' }
    ),
    env,
    makeCtx()
  );
  assert.equal(resB.status, 200);
});

test('POST /api/ai/coach gracefully downgrades invalid JWT to Guest tier', async () => {
  clearEdgeAiAuthCacheForTests();
  const fetchImpl: typeof fetch = async () =>
    new Response(JSON.stringify({ message: 'JWT expired' }), { status: 401 });
  const maxTokensSeen: number[] = [];
  const env = makeEnv(async (_model, input) => {
    maxTokensSeen.push(Number(input.max_tokens));
    return { response: 'Guest fallback response' };
  });

  const handler = createWorkerHandler({ fetchImpl });
  const res = await handler.fetch(
    makeAiRequest(
      { messages: [{ role: 'user', content: 'Hi' }] },
      {
        Authorization: 'Bearer expired_token_01234567890123456789',
        'CF-Connecting-IP': '192.0.2.99',
      }
    ),
    env,
    makeCtx()
  );
  assert.equal(res.status, 200);
  assert.equal(maxTokensSeen[0], GUEST_MAX_TOKENS);
  const sse = await res.text();
  assert.match(sse, /Guest fallback response/);
  assert.match(sse, /\[DONE\]/);
});

test('POST /api/ai/coach maps Workers AI error 3021 to 429 capacity message', async () => {
  clearEdgeAiAuthCacheForTests();
  const handler = createWorkerHandler();
  const env = makeEnv(async () => {
    throw new Error('AiError: 3021: Daily free allocation exceeded');
  });

  const res = await handler.fetch(
    makeAiRequest(
      { messages: [{ role: 'user', content: 'Hi' }] },
      { 'CF-Connecting-IP': '192.0.2.200' }
    ),
    env,
    makeCtx()
  );
  assert.equal(res.status, 429);
  const body = (await res.json()) as { error?: string };
  assert.match(body.error ?? '', /Daily Cloud Edge AI capacity reached/i);
});

test('POST /api/ai/coach surfaces X-Prompt-Truncated header when input exceeds MAX_TOTAL_CHARS', async () => {
  clearEdgeAiAuthCacheForTests();
  const handler = createWorkerHandler();
  const env = makeEnv(async () => ({ response: 'Truncated reply' }));

  const res = await handler.fetch(
    makeAiRequest(
      { messages: [{ role: 'user', content: 'x'.repeat(7000) }] },
      { 'CF-Connecting-IP': '192.0.2.201' }
    ),
    env,
    makeCtx()
  );
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('X-Prompt-Truncated'), '1');
});
