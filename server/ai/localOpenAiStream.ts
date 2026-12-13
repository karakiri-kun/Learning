/**
 * Zero-dependency server-side OpenAI-compatible SSE streaming client (Ollama / LM Studio / vLLM).
 * Activated when `AI_PROVIDER=ollama` (or `AI_PROVIDER=openai-compatible`) in environment variables.
 */

import { readOpenAiSseStream } from '../../shared/openAiStream.ts';

export function isServerLocalAiEnabled(env: NodeJS.ProcessEnv = process.env): boolean {
  const provider = (env.AI_PROVIDER ?? '').trim().toLowerCase();
  return provider === 'ollama' || provider === 'local' || provider === 'openai-compatible';
}

export function resolveServerLocalAiConfig(env: NodeJS.ProcessEnv = process.env): {
  baseUrl: string;
  model: string;
} {
  const baseUrl = (env.AI_BASE_URL ?? 'http://127.0.0.1:11434/v1').trim().replace(/\/+$/, '');
  const model = (env.AI_MODEL_LOCAL ?? env.AI_MODEL_FAST ?? 'phi4').trim();
  return { baseUrl, model };
}

export async function streamServerLocalCompletion(params: {
  systemInstruction: string;
  userPrompt: string;
  maxOutputTokens: number;
  signal: AbortSignal;
  onChunk: (delta: string) => void;
}): Promise<{ succeeded: boolean; aborted: boolean; fullText: string }> {
  const { baseUrl, model } = resolveServerLocalAiConfig();
  try {
    const res = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: params.signal,
      body: JSON.stringify({
        model,
        stream: true,
        temperature: 0.35,
        max_tokens: params.maxOutputTokens,
        messages: [
          { role: 'system', content: params.systemInstruction },
          { role: 'user', content: params.userPrompt },
        ],
      }),
    });

    if (!res.ok || !res.body) {
      return { succeeded: false, aborted: false, fullText: '' };
    }

    const clean = await readOpenAiSseStream(res.body, ({ delta }) => {
      params.onChunk(delta);
    });
    return { succeeded: clean.length > 0, aborted: false, fullText: clean };
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      return { succeeded: false, aborted: true, fullText: '' };
    }
    return { succeeded: false, aborted: false, fullText: '' };
  }
}
