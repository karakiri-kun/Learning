/**
 * Zero-dependency OpenAI-compatible Local LLM client for Ollama (`http://localhost:11434/v1`),
 * LM Studio (`http://localhost:1234/v1`), or llama.cpp server.
 * Enables $0/token interactive Socratic coaching directly from the browser PWA or local dev.
 */

export type AiProviderMode = 'auto' | 'local' | 'server' | 'offline';

export interface LocalAiConfig {
  mode: AiProviderMode;
  baseUrl: string;
  model: string;
}

export const LOCAL_AI_STORAGE_KEY = 'rbw.aiProviderConfig.v1';

export const RECOMMENDED_LOCAL_MODELS = [
  { id: 'phi4', label: 'Phi-4 (14B · Crisp STEM & Math, fast)' },
  { id: 'qwen2.5-math:7b', label: 'Qwen2.5-Math 7B (8 GB RAM · Dedicated Math)' },
  { id: 'qwen2.5-coder:7b', label: 'Qwen2.5-Coder 7B (8 GB RAM · Rust & Code)' },
  { id: 'deepseek-r1:14b', label: 'DeepSeek-R1 14B (16 GB RAM · Deep Proofs)' },
  { id: 'qwen2.5-coder:14b', label: 'Qwen2.5-Coder 14B (16 GB RAM · Heavy Rust)' },
] as const;

export const DEFAULT_LOCAL_AI_CONFIG: LocalAiConfig = {
  mode: 'auto',
  baseUrl: 'http://localhost:11434/v1',
  model: 'phi4',
};

export function loadLocalAiConfig(): LocalAiConfig {
  if (typeof window === 'undefined') return DEFAULT_LOCAL_AI_CONFIG;
  try {
    const raw = window.localStorage.getItem(LOCAL_AI_STORAGE_KEY);
    if (!raw) return DEFAULT_LOCAL_AI_CONFIG;
    const parsed = JSON.parse(raw) as Partial<LocalAiConfig>;
    const mode: AiProviderMode =
      parsed.mode === 'auto' || parsed.mode === 'local' || parsed.mode === 'server' || parsed.mode === 'offline'
        ? parsed.mode
        : 'auto';
    const baseUrl =
      typeof parsed.baseUrl === 'string' && parsed.baseUrl.trim().length > 0
        ? parsed.baseUrl.trim().replace(/\/+$/, '')
        : DEFAULT_LOCAL_AI_CONFIG.baseUrl;
    const model =
      typeof parsed.model === 'string' && parsed.model.trim().length > 0
        ? parsed.model.trim()
        : DEFAULT_LOCAL_AI_CONFIG.model;
    return { mode, baseUrl, model };
  } catch {
    return DEFAULT_LOCAL_AI_CONFIG;
  }
}

export function saveLocalAiConfig(next: LocalAiConfig): LocalAiConfig {
  const clean: LocalAiConfig = {
    mode: next.mode,
    baseUrl: next.baseUrl.trim().replace(/\/+$/, '') || DEFAULT_LOCAL_AI_CONFIG.baseUrl,
    model: next.model.trim() || DEFAULT_LOCAL_AI_CONFIG.model,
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

/** Strips `<think>...</think>` reasoning blocks emitted by DeepSeek-R1 / Qwen3 thinking models. */
export function stripThinkingTags(raw: string): string {
  const withoutComplete = raw.replace(/<think>[\s\S]*?<\/think>/gi, '');
  const openIdx = withoutComplete.toLowerCase().indexOf('<think>');
  return (openIdx >= 0 ? withoutComplete.slice(0, openIdx) : withoutComplete).trimStart();
}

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

export interface LocalChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export const LOCAL_LLM_CONNECT_TIMEOUT_MS = 3_000;
export const LOCAL_LLM_JSON_TIMEOUT_MS = 6_000;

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
}): Promise<{ ok: true; text: string } | { ok: false; error: string }> {
  const { config, messages, signal, connectTimeoutMs = LOCAL_LLM_CONNECT_TIMEOUT_MS, onToken } = params;
  const endpoint = `${config.baseUrl.replace(/\/+$/, '')}/chat/completions`;
  const linked = createLinkedTimeoutSignal(connectTimeoutMs, signal);

  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: linked.signal,
      body: JSON.stringify({
        model: config.model,
        stream: true,
        temperature: 0.35,
        max_tokens: 700,
        messages,
      }),
    });
    // Headers arrived — clear the connect timeout so streaming can continue naturally
    linked.cleanup();

    if (!res.ok || !res.body) {
      return { ok: false, error: `Local model returned HTTP ${res.status}` };
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let rawAccumulated = '';

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed.startsWith('data:')) continue;
        const payload = trimmed.slice(5).trim();
        if (!payload || payload === '[DONE]') continue;
        try {
          const parsed = JSON.parse(payload) as {
            choices?: Array<{ delta?: { content?: string }; message?: { content?: string } }>;
          };
          const delta = parsed.choices?.[0]?.delta?.content ?? parsed.choices?.[0]?.message?.content ?? '';
          if (delta) {
            rawAccumulated += delta;
            onToken(stripThinkingTags(rawAccumulated));
          }
        } catch {
          // ignore partial SSE JSON frames
        }
      }
    }

    const finalText = stripThinkingTags(rawAccumulated).trim();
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
        max_tokens: 400,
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
