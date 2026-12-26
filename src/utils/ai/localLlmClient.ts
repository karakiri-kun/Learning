/**
 * Zero-dependency OpenAI-compatible Local LLM client for Ollama (`http://localhost:11434/v1`),
 * LM Studio (`http://localhost:1234/v1`), or llama.cpp server.
 * Enables $0/token interactive Socratic coaching directly from the browser PWA or local dev.
 */

export type AiProviderMode = 'local' | 'offline';
export type LocalThinkingMode = 'auto' | 'off';

export interface LocalAiConfig {
  mode: AiProviderMode;
  baseUrl: string;
  model: string;
  thinkingMode: LocalThinkingMode;
}

const LOCAL_AI_STORAGE_KEY = 'rbw.aiProviderConfig.v1';

const RETIRED_LOCAL_MODELS = new Set([
  'phi4',
  'qwen2.5-math:7b',
  'qwen2.5-coder:7b',
  'deepseek-r1:14b',
  'qwen2.5-coder:14b',
]);

export const RECOMMENDED_LOCAL_MODELS = [
  { id: 'gemma4:e4b', label: 'Gemma 4 E4B (8 GB RAM · STEM, Rust & German, Thinking)' },
  { id: 'gemma4:e2b', label: 'Gemma 4 E2B (4 GB RAM · Ultra-fast Edge & Laptops)' },
] as const;

export const DEFAULT_LOCAL_AI_CONFIG: LocalAiConfig = {
  mode: 'local',
  baseUrl: 'http://localhost:11434/v1',
  model: 'gemma4:e4b',
  thinkingMode: 'auto',
};

export function loadLocalAiConfig(): LocalAiConfig {
  if (typeof window === 'undefined') return DEFAULT_LOCAL_AI_CONFIG;
  try {
    const raw = window.localStorage.getItem(LOCAL_AI_STORAGE_KEY);
    if (!raw) return DEFAULT_LOCAL_AI_CONFIG;
    const parsed = JSON.parse(raw) as Partial<LocalAiConfig>;
    // Gracefully migrate legacy 'auto' or 'server' values to 'local'
    const mode: AiProviderMode = parsed.mode === 'offline' ? 'offline' : 'local';
    const baseUrl =
      typeof parsed.baseUrl === 'string' && parsed.baseUrl.trim().length > 0
        ? parsed.baseUrl.trim().replace(/\/+$/, '')
        : DEFAULT_LOCAL_AI_CONFIG.baseUrl;
    const rawModel =
      typeof parsed.model === 'string' && parsed.model.trim().length > 0
        ? parsed.model.trim()
        : DEFAULT_LOCAL_AI_CONFIG.model;
    const model = RETIRED_LOCAL_MODELS.has(rawModel.toLowerCase())
      ? DEFAULT_LOCAL_AI_CONFIG.model
      : rawModel;
    const thinkingMode: LocalThinkingMode = parsed.thinkingMode === 'off' ? 'off' : 'auto';
    return { mode, baseUrl, model, thinkingMode };
  } catch {
    return DEFAULT_LOCAL_AI_CONFIG;
  }
}

export function saveLocalAiConfig(
  next: Omit<LocalAiConfig, 'thinkingMode'> & { thinkingMode?: LocalThinkingMode }
): LocalAiConfig {
  const clean: LocalAiConfig = {
    mode: next.mode,
    baseUrl: next.baseUrl.trim().replace(/\/+$/, '') || DEFAULT_LOCAL_AI_CONFIG.baseUrl,
    model: next.model.trim() || DEFAULT_LOCAL_AI_CONFIG.model,
    thinkingMode: next.thinkingMode === 'off' ? 'off' : 'auto',
  };
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(LOCAL_AI_STORAGE_KEY, JSON.stringify(clean));
    } catch {
      // ignore storage quota errors
    }
  }
  return clean;
}

import { readOpenAiSseStream, stripThinkingTags } from '../../../shared/openAiStream.ts';

export { stripThinkingTags };

export async function testLocalLlmConnection(
  baseUrl: string
): Promise<{ ok: boolean; models: string[]; error?: string }> {
  const cleanBase = baseUrl.trim().replace(/\/+$/, '');
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 3500);
  try {
    const res = await fetch(`${cleanBase}/models`, {
      method: 'GET',
      signal: controller.signal,
    });
    if (!res.ok) {
      return { ok: false, models: [], error: `HTTP ${res.status} from ${cleanBase}/models` };
    }
    const json = (await res.json()) as { data?: Array<{ id?: string }> };
    const models = Array.isArray(json?.data)
      ? json.data.map((m) => m.id).filter((id): id is string => typeof id === 'string')
      : [];
    return { ok: true, models };
  } catch (err) {
    const msg =
      err instanceof Error && err.name === 'AbortError'
        ? 'Timed out connecting to local LLM server (is Ollama / LM Studio running?)'
        : 'Could not reach local endpoint (check Ollama is running & OLLAMA_ORIGINS allows this site)';
    return { ok: false, models: [], error: msg };
  } finally {
    window.clearTimeout(timer);
  }
}

export type LocalChatContentPart =
  | { readonly type: 'text'; readonly text: string }
  | { readonly type: 'image_url'; readonly image_url: { readonly url: string } };

export interface LocalChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string | readonly LocalChatContentPart[];
}

function hasImageContentParts(messages: readonly LocalChatMessage[]): boolean {
  return messages.some(
    (msg) =>
      Array.isArray(msg.content) &&
      msg.content.some((part) => part.type === 'image_url')
  );
}

function isLocalhostBaseUrl(baseUrl: string): boolean {
  try {
    const parsed = new URL(baseUrl);
    const host = parsed.hostname.toLowerCase();
    return host === 'localhost' || host === '127.0.0.1' || host === '::1' || host === '[::1]';
  } catch {
    return false;
  }
}

const LOCAL_LLM_CONNECT_TIMEOUT_MS = 3_000;
export const LOCAL_LLM_JSON_TIMEOUT_MS = 15_000;

function createLinkedTimeoutSignal(
  timeoutMs: number,
  externalSignal?: AbortSignal
): { signal: AbortSignal; didTimeout: () => boolean; cleanup: () => void } {
  const controller = new AbortController();
  let timedOut = false;

  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort();
    } else {
      externalSignal.addEventListener('abort', onExternalAbort, { once: true });
    }
  }

  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  return {
    signal: controller.signal,
    didTimeout: () => timedOut,
    cleanup: () => {
      clearTimeout(timer);
      externalSignal?.removeEventListener('abort', onExternalAbort);
    },
  };
}

export async function streamLocalLlmChat(params: {
  config: LocalAiConfig;
  messages: readonly LocalChatMessage[];
  signal?: AbortSignal;
  connectTimeoutMs?: number;
  onToken: (visibleAccumulatedText: string) => void;
  onThinking?: () => void;
}): Promise<{ ok: true; text: string } | { ok: false; error: string }> {
  const {
    config,
    messages,
    signal,
    connectTimeoutMs = LOCAL_LLM_CONNECT_TIMEOUT_MS,
    onToken,
    onThinking,
  } = params;
  const endpoint = `${config.baseUrl.replace(/\/+$/, '')}/chat/completions`;
  if (hasImageContentParts(messages) && !isLocalhostBaseUrl(config.baseUrl)) {
    return {
      ok: false,
      error: 'Image attachments are restricted to localhost LLM endpoints for privacy.',
    };
  }
  const linked = createLinkedTimeoutSignal(connectTimeoutMs, signal);
  const thinkingOff = config.thinkingMode === 'off';

  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: linked.signal,
      body: JSON.stringify({
        model: config.model,
        stream: true,
        temperature: 0.35,
        max_tokens: thinkingOff ? 800 : 2048,
        reasoning_effort: thinkingOff ? 'low' : 'medium',
        messages,
      }),
    });
    // Headers arrived — clear the connect timeout so streaming can continue naturally
    linked.cleanup();

    if (!res.ok || !res.body) {
      return { ok: false, error: `Local model returned HTTP ${res.status}` };
    }

    const finalText = await readOpenAiSseStream(
      res.body,
      ({ visibleAccumulated, isThinking }) => {
        if (isThinking && !visibleAccumulated) {
          onThinking?.();
          return;
        }
        if (visibleAccumulated) {
          onToken(visibleAccumulated);
        }
      }
    );
    if (!finalText) {
      return { ok: false, error: 'Local model returned an empty response.' };
    }
    return { ok: true, text: finalText };
  } catch (err) {
    linked.cleanup();
    if (linked.didTimeout()) {
      return { ok: false, error: 'Local LLM connection timed out.' };
    }
    if (err instanceof Error && err.name === 'AbortError') throw err;
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Local LLM request failed.',
    };
  }
}

export async function requestLocalLlmJson<T>(params: {
  config: LocalAiConfig;
  messages: readonly LocalChatMessage[];
  signal?: AbortSignal;
  timeoutMs?: number;
}): Promise<{ ok: true; data: T } | { ok: false; error: string }> {
  const { config, messages, signal, timeoutMs = LOCAL_LLM_JSON_TIMEOUT_MS } = params;
  const endpoint = `${config.baseUrl.replace(/\/+$/, '')}/chat/completions`;
  if (hasImageContentParts(messages) && !isLocalhostBaseUrl(config.baseUrl)) {
    return {
      ok: false,
      error: 'Image attachments are restricted to localhost LLM endpoints for privacy.',
    };
  }
  const linked = createLinkedTimeoutSignal(timeoutMs, signal);
  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: linked.signal,
      body: JSON.stringify({
        model: config.model,
        stream: false,
        temperature: 0.2,
        max_tokens: 1024,
        reasoning_effort: 'low',
        response_format: { type: 'json_object' },
        messages,
      }),
    });
    if (!res.ok) return { ok: false, error: `Local model returned HTTP ${res.status}` };
    const json = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
    const raw = stripThinkingTags(json.choices?.[0]?.message?.content ?? '').trim();
    const jsonMatch = raw.match(/\{[\s\S]*\}/);
    if (!jsonMatch) return { ok: false, error: 'Local model did not return JSON.' };
    return { ok: true, data: JSON.parse(jsonMatch[0]) as T };
  } catch (err) {
    if (linked.didTimeout()) {
      return { ok: false, error: 'Local LLM JSON request timed out.' };
    }
    if (err instanceof Error && err.name === 'AbortError') throw err;
    return { ok: false, error: err instanceof Error ? err.message : 'Local LLM JSON request failed.' };
  } finally {
    linked.cleanup();
  }
}
