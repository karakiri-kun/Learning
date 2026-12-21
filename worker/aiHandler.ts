import {
  callGeminiJson,
  consumeGeminiSseBody,
  openGeminiSseResponse,
  type GeminiContent,
} from './geminiClient.ts';
import {
  ALLOWED_TUTOR_MODES,
  parseMentorResponse,
  parseTutorResponse,
  type TutorStreamMode,
} from './responseParsers.ts';
import {
  jsonResponse,
  readBoundedJson,
  resolveGeminiModel,
  type FetchLike,
  type WorkerEnv,
} from './types.ts';

const SSE_HEADERS: Record<string, string> = {
  'Content-Type': 'text/event-stream; charset=utf-8',
  'Cache-Control': 'no-cache, no-transform',
  Connection: 'keep-alive',
};

function encodeSseFrame(payload: Record<string, unknown>): Uint8Array {
  return new TextEncoder().encode(`data: ${JSON.stringify(payload)}\n\n`);
}

function buildSseStreamResponse(
  upstreamBody: ReadableStream<Uint8Array>,
  statusMessage: string,
  buildDonePayload: (accumulated: string) => Record<string, unknown>
): Response {
  const readable = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (payload: Record<string, unknown>): void => {
        controller.enqueue(encodeSseFrame(payload));
      };
      send({ type: 'status', message: statusMessage });
      try {
        const accumulated = await consumeGeminiSseBody(upstreamBody, (delta) => {
          send({ type: 'chunk', text: delta });
        });
        send({ type: 'done', response: buildDonePayload(accumulated) });
      } catch {
        send({ type: 'error', error: 'Cloud AI stream interrupted.' });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(readable, { status: 200, headers: SSE_HEADERS });
}

export async function handleSocraticCheck(
  request: Request,
  env: WorkerEnv,
  fetchImpl: FetchLike = fetch
): Promise<Response> {
  const parsed = await readBoundedJson(request, 32_000);
  if (!parsed.ok) {
    return jsonResponse({ ok: false, error: parsed.error }, parsed.status);
  }

  const rawSystem =
    typeof parsed.body.systemPrompt === 'string' ? parsed.body.systemPrompt.trim() : '';
  const rawUser = typeof parsed.body.userPrompt === 'string' ? parsed.body.userPrompt.trim() : '';

  if (rawSystem.length < 10 || rawUser.length < 4) {
    return jsonResponse({ ok: false, error: 'Prompt fields are too short.' }, 400);
  }

  const apiKey = env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return jsonResponse({ ok: false, error: 'Cloud AI unavailable.' }, 200);
  }

  const result = await callGeminiJson({
    apiKey,
    model: resolveGeminiModel(env),
    systemInstruction: rawSystem.slice(0, 900),
    userPrompt: rawUser.slice(0, 1500),
    maxOutputTokens: 320,
    fetchImpl,
  });

  if (!result.ok) {
    return jsonResponse({ ok: false, error: 'Cloud AI unavailable.' }, 200);
  }

  return jsonResponse({ ok: true, data: result.data }, 200);
}

export async function handleMentorStream(
  request: Request,
  env: WorkerEnv,
  fetchImpl: FetchLike = fetch
): Promise<Response> {
  const parsed = await readBoundedJson(request, 100_000);
  if (!parsed.ok) {
    return jsonResponse({ error: parsed.error }, parsed.status);
  }

  const message = typeof parsed.body.message === 'string' ? parsed.body.message.trim() : '';
  if (!message) {
    return jsonResponse({ error: 'Message cannot be empty.' }, 400);
  }

  const apiKey = env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return jsonResponse({ error: 'Cloud AI unavailable.' }, 503);
  }

  const code = typeof parsed.body.code === 'string' ? parsed.body.code.slice(0, 3500) : '';
  const rawHistory = Array.isArray(parsed.body.history) ? parsed.body.history : [];
  const contents: GeminiContent[] = [];

  for (const item of rawHistory.slice(-8)) {
    if (!item || typeof item !== 'object') continue;
    const turn = item as Record<string, unknown>;
    const text = typeof turn.content === 'string' ? turn.content.trim().slice(0, 1000) : '';
    if (!text) continue;
    contents.push({ role: turn.role === 'mentor' ? 'model' : 'user', parts: [{ text }] });
  }

  const snapshotText = parsed.body.snapshot
    ? `Learner snapshot: ${JSON.stringify(parsed.body.snapshot).slice(0, 1800)}\n\n`
    : '';
  const codeBlock = code.trim() ? `Active code:\n\`\`\`rust\n${code}\n\`\`\`\n\n` : '';
  contents.push({
    role: 'user',
    parts: [{ text: `${snapshotText}${codeBlock}Learner question: ${message.slice(0, 2000)}` }],
  });

  const systemInstruction = [
    'You are the concise Mastery Guide for a Rust & engineering math workbench.',
    'Coach Socratically with accurate technical reasoning (90-180 words, inline backticks).',
    'Format output as:',
    'TITLE: <short 3-7 word headline>',
    '<focused coaching prose>',
    '---CITATIONS---',
    '<optional 1-3 short section citations, one per line>',
    '---FOLLOWUPS---',
    '<2 short follow-up questions, one per line>',
  ].join('\n');

  const opened = await openGeminiSseResponse({
    apiKey,
    model: resolveGeminiModel(env),
    systemInstruction,
    contents,
    maxOutputTokens: 700,
    signal: request.signal,
    fetchImpl,
  });

  if (!opened.ok || !opened.response.body) {
    return jsonResponse({ error: 'Cloud AI unavailable.' }, 503);
  }

  return buildSseStreamResponse(
    opened.response.body,
    'Thinking with Gemini Guide...',
    parseMentorResponse
  );
}

export async function handleTutorStream(
  request: Request,
  env: WorkerEnv,
  fetchImpl: FetchLike = fetch
): Promise<Response> {
  const parsed = await readBoundedJson(request, 100_000);
  if (!parsed.ok) {
    return jsonResponse({ error: parsed.error }, parsed.status);
  }

  const rawMode = typeof parsed.body.mode === 'string' ? parsed.body.mode.trim() : '';
  if (!ALLOWED_TUTOR_MODES.has(rawMode as TutorStreamMode)) {
    return jsonResponse(
      { error: 'Streaming endpoint supports explain-error, check-code, and ask-quirk modes.' },
      400
    );
  }
  const mode = rawMode as TutorStreamMode;

  const apiKey = env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return jsonResponse({ error: 'Cloud AI unavailable.' }, 503);
  }

  const code = typeof parsed.body.code === 'string' ? parsed.body.code.slice(0, 6000) : '';
  const stderr =
    typeof parsed.body.compilerStderr === 'string'
      ? parsed.body.compilerStderr.slice(0, 2500)
      : '';
  const stdout =
    typeof parsed.body.compilerStdout === 'string'
      ? parsed.body.compilerStdout.slice(0, 1500)
      : '';
  const userQuestion =
    typeof parsed.body.userQuestion === 'string'
      ? parsed.body.userQuestion.trim().slice(0, 1200)
      : '';

  const promptParts = [
    `Mode: ${mode}`,
    typeof parsed.body.lessonId === 'number' ? `Lesson ID: ${parsed.body.lessonId}` : '',
    userQuestion ? `Learner question: ${userQuestion}` : '',
    code.trim() ? `Code:\n\`\`\`rust\n${code}\n\`\`\`` : '',
    stderr.trim() ? `Compiler stderr:\n${stderr}` : '',
    stdout.trim() ? `Compiler stdout:\n${stdout}` : '',
  ].filter(Boolean);

  const systemInstruction = [
    'You are a concise, accurate Rust Reference tutor.',
    'Format output cleanly in plain text:',
    'TITLE: <short headline>',
    `VERDICT: ${mode === 'check-code' ? 'pass OR needs-work' : 'info'}`,
    'CITATIONS: <optional comma-separated section refs>',
    '<1-2 concise paragraphs of explanation>',
    'HINTS:',
    '- <short hint or takeaway>',
    ...(mode === 'ask-quirk' ? ['FOLLOWUPS:', '- <short follow-up question>'] : []),
  ].join('\n');

  const opened = await openGeminiSseResponse({
    apiKey,
    model: resolveGeminiModel(env),
    systemInstruction,
    contents: [{ role: 'user', parts: [{ text: promptParts.join('\n\n') }] }],
    maxOutputTokens: 700,
    signal: request.signal,
    fetchImpl,
  });

  if (!opened.ok || !opened.response.body) {
    return jsonResponse({ error: 'Cloud AI unavailable.' }, 503);
  }

  return buildSseStreamResponse(opened.response.body, 'Analyzing with Gemini Coach...', (text) =>
    parseTutorResponse(mode, text)
  );
}
