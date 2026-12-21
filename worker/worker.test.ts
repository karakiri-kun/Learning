import assert from 'node:assert/strict';
import test from 'node:test';
import { createWorkerHandler } from './index.ts';
import type { WorkerEnv, WorkerExecutionContext } from './types.ts';

function makeContext() {
  const pending: Promise<unknown>[] = [];
  const ctx: WorkerExecutionContext = {
    waitUntil(promise: Promise<unknown>) {
      pending.push(promise);
    },
  };
  return { ctx, pending };
}

function makeEnv(overrides: Partial<WorkerEnv> = {}): {
  env: WorkerEnv;
  assetCalls: string[];
} {
  const assetCalls: string[] = [];
  const env: WorkerEnv = {
    ASSETS: {
      async fetch(input) {
        const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
        assetCalls.push(url);
        return new Response('<html>SPA</html>', {
          status: 200,
          headers: { 'Content-Type': 'text/html; charset=utf-8' },
        });
      },
    },
    ...overrides,
  };
  return { env, assetCalls };
}

function makeSseStream(chunks: string[]): ReadableStream<Uint8Array> {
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

function parseSseEvents(raw: string): Array<Record<string, unknown>> {
  return raw
    .split('\n\n')
    .map((block) => block.trim())
    .filter((block) => block.startsWith('data:'))
    .map((block) => JSON.parse(block.slice(5).trim()) as Record<string, unknown>);
}

test('GET /api/health reports offline without GEMINI_API_KEY and gemini with key', async () => {
  const handler = createWorkerHandler();
  const { ctx } = makeContext();

  const offlineRes = await handler.fetch(
    new Request('https://mastery.example/api/health'),
    makeEnv().env,
    ctx
  );
  assert.equal(offlineRes.status, 200);
  assert.equal(offlineRes.headers.get('cache-control'), 'no-store');
  const offlineJson = (await offlineRes.json()) as Record<string, unknown>;
  assert.deepEqual(offlineJson, {
    ok: true,
    ready: true,
    runtime: 'cloudflare-worker',
    rustEdition: '2021',
    executionBackend: 'rust-playground',
    aiProvider: 'offline',
  });

  const onlineRes = await handler.fetch(
    new Request('https://mastery.example/api/health'),
    makeEnv({ GEMINI_API_KEY: 'test-key', RUST_EDITION: '2024' }).env,
    ctx
  );
  assert.equal(onlineRes.status, 200);
  const onlineJson = (await onlineRes.json()) as Record<string, unknown>;
  assert.equal(onlineJson.aiProvider, 'gemini');
  assert.equal(onlineJson.rustEdition, '2024');
});

test('GET /api/runtime/capabilities reports worker runtime metadata', async () => {
  const handler = createWorkerHandler();
  const { ctx } = makeContext();

  const res = await handler.fetch(
    new Request('https://mastery.example/api/runtime/capabilities'),
    makeEnv({ GEMINI_API_KEY: 'secret-key' }).env,
    ctx
  );
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), {
    ok: true,
    runtime: 'cloudflare-worker',
    aiProvider: 'gemini',
    executionBackend: 'rust-playground',
  });
});

test('POST /api/rust/execute proxies valid code, rejects empty code with 400, and blocks cross-origin with 403', async () => {
  let capturedUrl = '';
  let capturedBody: Record<string, unknown> = {};
  const handler = createWorkerHandler({
    fetchImpl: async (input, init) => {
      capturedUrl = String(input);
      capturedBody = JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>;
      return new Response(
        JSON.stringify({ success: true, stdout: 'hello\n', stderr: '' }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    },
  });
  const { env } = makeEnv();
  const { ctx } = makeContext();

  const okRes = await handler.fetch(
    new Request('https://mastery.example/api/rust/execute', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'https://mastery.example',
      },
      body: JSON.stringify({ code: 'fn main() { println!("hello"); }' }),
    }),
    env,
    ctx
  );
  assert.equal(okRes.status, 200);
  assert.equal(capturedUrl, 'https://play.rust-lang.org/execute');
  assert.equal(capturedBody.edition, '2021');
  const okJson = (await okRes.json()) as Record<string, unknown>;
  assert.equal(okJson.success, true);
  assert.equal(okJson.stdout, 'hello\n');
  assert.equal(okJson.cached, false);
  assert.equal(okJson.backend, 'rust-playground');
  assert.equal(okJson.edition, '2021');

  const emptyRes = await handler.fetch(
    new Request('https://mastery.example/api/rust/execute', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: '   ' }),
    }),
    env,
    ctx
  );
  assert.equal(emptyRes.status, 400);

  const crossOriginRes = await handler.fetch(
    new Request('https://mastery.example/api/rust/execute', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'https://evil.example',
      },
      body: JSON.stringify({ code: 'fn main() {}' }),
    }),
    env,
    ctx
  );
  assert.equal(crossOriginRes.status, 403);
});

test('POST /api/rust/warm supports queued 202 mode and hydrate mode', async () => {
  const handler = createWorkerHandler({
    fetchImpl: async () =>
      new Response(JSON.stringify({ success: true, stdout: 'ok\n', stderr: '' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
  });
  const { env } = makeEnv();
  const { ctx, pending } = makeContext();

  const queuedRes = await handler.fetch(
    new Request('https://mastery.example/api/rust/warm', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ codes: ['fn main() {}'] }),
    }),
    env,
    ctx
  );
  assert.equal(queuedRes.status, 202);
  assert.deepEqual(await queuedRes.json(), { queued: 1 });
  assert.equal(pending.length, 1);
  await Promise.all(pending);

  const hydrateRes = await handler.fetch(
    new Request('https://mastery.example/api/rust/warm', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ codes: ['fn main() { println!("ok"); }'], hydrate: true }),
    }),
    env,
    ctx
  );
  assert.equal(hydrateRes.status, 200);
  const hydrateJson = (await hydrateRes.json()) as {
    queued: number;
    hydrated: number;
    results: Array<{ stdout: string; backend: string }>;
  };
  assert.equal(hydrateJson.queued, 1);
  assert.equal(hydrateJson.hydrated, 1);
  assert.equal(hydrateJson.results[0]?.stdout, 'ok\n');
  assert.equal(hydrateJson.results[0]?.backend, 'rust-playground');
});

test('POST /api/math/socratic-check degrades gracefully without key and returns parsed JSON with mocked Gemini', async () => {
  const handler = createWorkerHandler({
    fetchImpl: async (_input, init) => {
      const headers = new Headers(init?.headers);
      assert.equal(headers.get('x-goog-api-key'), 'gemini-test-key');
      return new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      verdict: 'on-track',
                      feedback: 'Correct setup for the integral bounds.',
                      nextQuestion: 'What happens when you evaluate the upper limit?',
                    }),
                  },
                ],
              },
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    },
  });
  const { ctx } = makeContext();

  const missingKeyRes = await handler.fetch(
    new Request('https://mastery.example/api/math/socratic-check', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemPrompt: 'You are a strict Socratic math tutor.',
        userPrompt: 'I factored out x.',
      }),
    }),
    makeEnv().env,
    ctx
  );
  assert.equal(missingKeyRes.status, 200);
  assert.deepEqual(await missingKeyRes.json(), {
    ok: false,
    error: 'Cloud AI unavailable.',
  });

  const okRes = await handler.fetch(
    new Request('https://mastery.example/api/math/socratic-check', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemPrompt: 'You are a strict Socratic math tutor.',
        userPrompt: 'I set u = x^2.',
      }),
    }),
    makeEnv({ GEMINI_API_KEY: 'gemini-test-key' }).env,
    ctx
  );
  assert.equal(okRes.status, 200);
  const okJson = (await okRes.json()) as {
    ok: boolean;
    data: { verdict: string; feedback: string; nextQuestion: string };
  };
  assert.equal(okJson.ok, true);
  assert.equal(okJson.data.verdict, 'on-track');
  assert.equal(okJson.data.feedback, 'Correct setup for the integral bounds.');
});

test('POST /api/mentor/stream emits SSE status, chunk, and done frames matching ParsedMentorResponse', async () => {
  const handler = createWorkerHandler({
    fetchImpl: async () =>
      new Response(
        makeSseStream([
          `data: ${JSON.stringify({ candidates: [{ content: { parts: [{ text: 'TITLE: Check Your Types\n' }] } }] })}\n\n`,
          `data: ${JSON.stringify({ candidates: [{ content: { parts: [{ text: 'Bind `let x: i32` explicitly.\n---CITATIONS---\n§8.2.4\n---FOLLOWUPS---\nWhy does Rust avoid implicit widening?' }] } }] })}\n\n`,
        ]),
        { status: 200, headers: { 'Content-Type': 'text/event-stream' } }
      ),
  });
  const { ctx } = makeContext();

  const missingKeyRes = await handler.fetch(
    new Request('https://mastery.example/api/mentor/stream', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: 'Help me' }),
    }),
    makeEnv().env,
    ctx
  );
  assert.equal(missingKeyRes.status, 503);

  const streamRes = await handler.fetch(
    new Request('https://mastery.example/api/mentor/stream', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: 'Why did E0308 fire?' }),
    }),
    makeEnv({ GEMINI_API_KEY: 'gemini-test-key' }).env,
    ctx
  );
  assert.equal(streamRes.status, 200);
  assert.match(streamRes.headers.get('content-type') ?? '', /text\/event-stream/);

  const events = parseSseEvents(await streamRes.text());
  assert.equal(events[0]?.type, 'status');
  const chunks = events.filter((ev) => ev.type === 'chunk');
  assert.equal(chunks.length, 2);
  const doneEvent = events.find((ev) => ev.type === 'done') as {
    type: string;
    response: {
      title: string;
      content: string;
      specCitations: string[];
      actions: unknown[];
      followUpPrompts: string[];
      fallback: boolean;
    };
  };
  assert.ok(doneEvent);
  assert.equal(doneEvent.response.title, 'Check Your Types');
  assert.equal(doneEvent.response.content, 'Bind `let x: i32` explicitly.');
  assert.deepEqual(doneEvent.response.specCitations, ['§8.2.4']);
  assert.deepEqual(doneEvent.response.actions, []);
  assert.deepEqual(doneEvent.response.followUpPrompts, ['Why does Rust avoid implicit widening?']);
  assert.equal(doneEvent.response.fallback, false);
});

test('POST /api/tutor/stream streams TutorResponse events and returns 503 when key is unset', async () => {
  const handler = createWorkerHandler({
    fetchImpl: async () =>
      new Response(
        makeSseStream([
          `data: ${JSON.stringify({ candidates: [{ content: { parts: [{ text: 'TITLE: Fix Mismatch\nVERDICT: info\nCITATIONS: §10.1.1\nCheck the integer type.\nHINTS:\n- Compare left and right types.' }] } }] })}\n\n`,
        ]),
        { status: 200, headers: { 'Content-Type': 'text/event-stream' } }
      ),
  });
  const { ctx } = makeContext();

  const missingKeyRes = await handler.fetch(
    new Request('https://mastery.example/api/tutor/stream', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode: 'explain-error', compilerStderr: 'E0308' }),
    }),
    makeEnv().env,
    ctx
  );
  assert.equal(missingKeyRes.status, 503);

  const okRes = await handler.fetch(
    new Request('https://mastery.example/api/tutor/stream', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode: 'explain-error', compilerStderr: 'E0308' }),
    }),
    makeEnv({ GEMINI_API_KEY: 'gemini-test-key' }).env,
    ctx
  );
  assert.equal(okRes.status, 200);
  const events = parseSseEvents(await okRes.text());
  const doneEvent = events.find((ev) => ev.type === 'done') as {
    type: string;
    response: {
      mode: string;
      title: string;
      explanation: string;
      specCitations: string[];
      hints: string[];
      verdict: string;
      fallback: boolean;
    };
  };
  assert.ok(doneEvent);
  assert.equal(doneEvent.response.mode, 'explain-error');
  assert.equal(doneEvent.response.title, 'Fix Mismatch');
  assert.equal(doneEvent.response.explanation, 'Check the integer type.');
  assert.deepEqual(doneEvent.response.specCitations, ['§10.1.1']);
  assert.deepEqual(doneEvent.response.hints, ['Compare left and right types.']);
  assert.equal(doneEvent.response.verdict, 'info');
  assert.equal(doneEvent.response.fallback, false);
});

test('Unknown /api/* returns 404 JSON and non-/api/* paths delegate to env.ASSETS.fetch', async () => {
  const handler = createWorkerHandler();
  const { env, assetCalls } = makeEnv();
  const { ctx } = makeContext();

  const notFoundRes = await handler.fetch(
    new Request('https://mastery.example/api/does-not-exist'),
    env,
    ctx
  );
  assert.equal(notFoundRes.status, 404);
  assert.deepEqual(await notFoundRes.json(), { error: 'API route not found.' });

  const spaRes = await handler.fetch(
    new Request('https://mastery.example/courses/rust/lesson/1'),
    env,
    ctx
  );
  assert.equal(spaRes.status, 200);
  assert.equal(await spaRes.text(), '<html>SPA</html>');
  assert.deepEqual(assetCalls, ['https://mastery.example/courses/rust/lesson/1']);
});
