import type { FetchLike } from './types.ts';

const GEMINI_API_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';

export const DEFAULT_GEMINI_MODEL = 'gemini-2.5-flash-lite';

export interface GeminiContentPart {
  text: string;
}

export interface GeminiContent {
  role: 'user' | 'model';
  parts: GeminiContentPart[];
}

export interface CallGeminiJsonParams {
  apiKey: string;
  model?: string;
  systemInstruction: string;
  userPrompt: string;
  maxOutputTokens?: number;
  signal?: AbortSignal;
  fetchImpl?: FetchLike;
}

export interface OpenGeminiSseParams {
  apiKey: string;
  model?: string;
  systemInstruction: string;
  contents: GeminiContent[];
  maxOutputTokens?: number;
  signal?: AbortSignal;
  fetchImpl?: FetchLike;
}

export interface StreamGeminiSseParams extends OpenGeminiSseParams {
  onDelta: (delta: string) => void;
}

interface GeminiResponsePayload {
  candidates?: Array<{
    content?: {
      parts?: Array<{ text?: string }>;
    };
  }>;
}

function extractTextFromCandidate(payload: GeminiResponsePayload): string {
  const parts = payload.candidates?.[0]?.content?.parts;
  if (!Array.isArray(parts)) return '';
  let text = '';
  for (const part of parts) {
    if (typeof part?.text === 'string') {
      text += part.text;
    }
  }
  return text;
}

function stripJsonCodeFences(raw: string): string {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return fenced ? fenced[1].trim() : trimmed;
}

export async function callGeminiJson(
  params: CallGeminiJsonParams
): Promise<{ ok: true; data: Record<string, unknown> } | { ok: false; error: string }> {
  const {
    apiKey,
    model = DEFAULT_GEMINI_MODEL,
    systemInstruction,
    userPrompt,
    maxOutputTokens = 512,
    signal,
    fetchImpl = fetch,
  } = params;

  const url = `${GEMINI_API_BASE}/${encodeURIComponent(model)}:generateContent`;

  let response: Response;
  try {
    response = await fetchImpl(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      signal,
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemInstruction }] },
        contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
        generationConfig: {
          temperature: 0.2,
          maxOutputTokens,
          responseMimeType: 'application/json',
        },
      }),
    });
  } catch {
    return { ok: false, error: 'Cloud AI request failed.' };
  }

  if (!response.ok) {
    await response.body?.cancel().catch(() => {});
    return { ok: false, error: `Cloud AI returned HTTP ${response.status}.` };
  }

  let payload: GeminiResponsePayload;
  try {
    payload = (await response.json()) as GeminiResponsePayload;
  } catch {
    return { ok: false, error: 'Cloud AI returned malformed JSON.' };
  }

  const rawText = extractTextFromCandidate(payload);
  if (!rawText.trim()) {
    return { ok: false, error: 'Cloud AI returned an empty response.' };
  }

  try {
    const parsed: unknown = JSON.parse(stripJsonCodeFences(rawText));
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { ok: false, error: 'Cloud AI returned a non-object JSON payload.' };
    }
    return { ok: true, data: parsed as Record<string, unknown> };
  } catch {
    return { ok: false, error: 'Cloud AI returned unparseable JSON.' };
  }
}

export async function openGeminiSseResponse(
  params: OpenGeminiSseParams
): Promise<{ ok: true; response: Response } | { ok: false; status: number; error: string }> {
  const {
    apiKey,
    model = DEFAULT_GEMINI_MODEL,
    systemInstruction,
    contents,
    maxOutputTokens = 1024,
    signal,
    fetchImpl = fetch,
  } = params;

  const url = `${GEMINI_API_BASE}/${encodeURIComponent(model)}:streamGenerateContent?alt=sse`;

  let response: Response;
  try {
    response = await fetchImpl(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'text/event-stream',
        'x-goog-api-key': apiKey,
      },
      signal,
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemInstruction }] },
        contents,
        generationConfig: {
          temperature: 0.4,
          maxOutputTokens,
        },
      }),
    });
  } catch {
    return { ok: false, status: 503, error: 'Cloud AI unavailable.' };
  }

  if (!response.ok || !response.body) {
    await response.body?.cancel().catch(() => {});
    return { ok: false, status: 503, error: 'Cloud AI unavailable.' };
  }

  return { ok: true, response };
}

export async function consumeGeminiSseBody(
  body: ReadableStream<Uint8Array>,
  onDelta: (delta: string) => void
): Promise<string> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let accumulated = '';

  const processEventBlock = (block: string): void => {
    const lines = block.split('\n');
    const dataLines: string[] = [];
    for (const line of lines) {
      if (line.startsWith('data:')) {
        dataLines.push(line.slice(5).trimStart());
      }
    }
    if (dataLines.length === 0) return;

    const rawData = dataLines.join('\n').trim();
    if (!rawData || rawData === '[DONE]') return;

    try {
      const parsed = JSON.parse(rawData) as GeminiResponsePayload;
      const delta = extractTextFromCandidate(parsed);
      if (delta) {
        accumulated += delta;
        onDelta(delta);
      }
    } catch {
      // Ignore malformed SSE chunks
    }
  };

  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true }).replace(/\r\n/g, '\n');

      let separatorIndex = buffer.indexOf('\n\n');
      while (separatorIndex !== -1) {
        const block = buffer.slice(0, separatorIndex);
        buffer = buffer.slice(separatorIndex + 2);
        processEventBlock(block);
        separatorIndex = buffer.indexOf('\n\n');
      }
    }

    buffer += decoder.decode().replace(/\r\n/g, '\n');
    if (buffer.trim()) {
      processEventBlock(buffer);
    }
  } finally {
    reader.releaseLock();
  }

  return accumulated;
}

export async function streamGeminiSse(
  params: StreamGeminiSseParams
): Promise<{ ok: true; text: string } | { ok: false; status: number; error: string }> {
  const opened = await openGeminiSseResponse(params);
  if (!opened.ok) {
    return opened;
  }
  const body = opened.response.body;
  if (!body) {
    return { ok: false, status: 503, error: 'Cloud AI unavailable.' };
  }
  const text = await consumeGeminiSseBody(body, params.onDelta);
  return { ok: true, text };
}
