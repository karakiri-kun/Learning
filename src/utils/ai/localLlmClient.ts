/**
 * Zero-dependency OpenAI-compatible Local LLM client for Ollama (`http://localhost:11434/v1`),
 * LM Studio (`http://localhost:1234/v1`), or llama.cpp server.
 * Enables $0/token interactive Socratic coaching directly from the browser PWA or local dev.
 */

import {
  executeRoutedAiCascade,
  formatResolvedAiRouteLabel,
  hasCachedWebGpuWeights,
  resolveAutoAiRouteChain,
  type ResolvedAiRoute,
} from './aiCoachRouter.ts';
export type AiProviderMode = 'auto' | 'edge' | 'webgpu' | 'local' | 'offline';
export type LocalThinkingMode = 'auto' | 'off';

export interface LocalAiConfig {
  mode: AiProviderMode;
  baseUrl: string;
  model: string;
  thinkingMode: LocalThinkingMode;
  webGpuTier?: 'e2b' | 'e4b';
  localServerVerified?: boolean;
}

const LOCAL_AI_STORAGE_KEY = 'rbw.aiProviderConfig.v1';
export const LOCAL_AI_CONFIG_CHANGED_EVENT = 'rbw:local-ai-config-changed';

const RETIRED_LOCAL_MODELS = new Set(['phi4', 'qwen2.5-math:7b', 'qwen2.5-coder:7b', 'deepseek-r1:14b', 'qwen2.5-coder:14b']);

export const RECOMMENDED_LOCAL_MODELS = [
  { id: 'gemma4:e4b', label: 'Gemma 4 E4B (8 GB RAM · STEM, Rust & German, Thinking)' },
  { id: 'gemma4:e2b', label: 'Gemma 4 E2B (4 GB RAM · Ultra-fast Edge & Laptops)' },
] as const;

export const DEFAULT_LOCAL_AI_CONFIG: LocalAiConfig = {
  mode: 'auto',
  baseUrl: 'http://localhost:11434/v1',
  model: 'gemma4:e4b',
  thinkingMode: 'auto',
  webGpuTier: 'e2b',
  localServerVerified: false,
};

export function formatLocalAiModelLabel(
  config: LocalAiConfig,
  resolvedRoute?: ResolvedAiRoute
): string {
  if (resolvedRoute) {
    return formatResolvedAiRouteLabel(resolvedRoute, {
      isAuto: config.mode === 'auto',
      localModel: config.model,
      webGpuTier: config.webGpuTier ?? 'e2b',
    });
  }
  if (config.mode === 'auto') return 'Auto · Gemma 4';
  if (config.mode === 'offline') return 'Offline';
  if (config.mode === 'edge') return 'Cloud Edge · Gemma 4';
  if (config.mode === 'webgpu') {
    return config.webGpuTier === 'e4b' ? 'WebGPU · Gemma 4 E4B' : 'WebGPU · Gemma 4 E2B';
  }
  return `Ollama · ${config.model}`;
}

export function loadLocalAiConfig(): LocalAiConfig {
  if (typeof window === 'undefined') return DEFAULT_LOCAL_AI_CONFIG;
  try {
    const raw = window.localStorage.getItem(LOCAL_AI_STORAGE_KEY);
    if (!raw) return DEFAULT_LOCAL_AI_CONFIG;
    const parsed = JSON.parse(raw) as Partial<LocalAiConfig>;
    // Gracefully default unknown/missing values to auto
    const mode: AiProviderMode =
      parsed.mode === 'auto' || parsed.mode === 'edge' || parsed.mode === 'local' || parsed.mode === 'offline' || parsed.mode === 'webgpu'
        ? parsed.mode
        : 'auto';
    const baseUrl = typeof parsed.baseUrl === 'string' && parsed.baseUrl.trim().length > 0 ? parsed.baseUrl.trim().replace(/\/+$/, '') : DEFAULT_LOCAL_AI_CONFIG.baseUrl;
    const rawModel = typeof parsed.model === 'string' && parsed.model.trim().length > 0 ? parsed.model.trim() : DEFAULT_LOCAL_AI_CONFIG.model;
    const model = RETIRED_LOCAL_MODELS.has(rawModel.toLowerCase()) ? DEFAULT_LOCAL_AI_CONFIG.model : rawModel;
    const thinkingMode: LocalThinkingMode = parsed.thinkingMode === 'off' ? 'off' : 'auto';
    const webGpuTier: 'e2b' | 'e4b' = parsed.webGpuTier === 'e4b' ? 'e4b' : 'e2b';
    const localServerVerified = Boolean(parsed.localServerVerified);
    return { mode, baseUrl, model, thinkingMode, webGpuTier, localServerVerified };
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
    webGpuTier: next.webGpuTier === 'e4b' ? 'e4b' : 'e2b',
    localServerVerified: Boolean(next.localServerVerified),
  };
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(LOCAL_AI_STORAGE_KEY, JSON.stringify(clean));
      window.dispatchEvent(new CustomEvent(LOCAL_AI_CONFIG_CHANGED_EVENT, { detail: clean }));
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
    const res = await fetch(`${cleanBase}/models`, { method: 'GET', signal: controller.signal });
    if (!res.ok) return { ok: false, models: [], error: `HTTP ${res.status} from ${cleanBase}/models` };
    const json = (await res.json()) as { data?: Array<{ id?: string }> };
    const models = Array.isArray(json?.data) ? json.data.map((m) => m.id).filter((id): id is string => typeof id === 'string') : [];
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

export interface LocalToolDefinition {
  readonly type: 'function';
  readonly function: { readonly name: string; readonly description: string; readonly parameters: Record<string, unknown> };
}

export interface LocalToolCall {
  readonly id: string;
  readonly type?: 'function';
  readonly function: { readonly name: string; readonly arguments: string };
}

export interface LocalLlmToolTrace {
  readonly name: string;
  readonly args: Record<string, unknown>;
  readonly result: unknown;
}

export type LocalChatMessage =
  | {
      role: 'system' | 'user' | 'assistant';
      content: string | readonly LocalChatContentPart[];
      tool_calls?: readonly LocalToolCall[];
    }
  | {
      role: 'tool';
      tool_call_id: string;
      name?: string;
      content: string;
    };

function hasImageContentParts(messages: readonly LocalChatMessage[]): boolean {
  return messages.some((msg) => Array.isArray(msg.content) && msg.content.some((part) => part.type === 'image_url'));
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

function createLinkedTimeoutSignal(timeoutMs: number, externalSignal?: AbortSignal) {
  const controller = new AbortController();
  let timedOut = false;
  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) controller.abort();
    else externalSignal.addEventListener('abort', onExternalAbort, { once: true });
  }
  const timer = setTimeout(() => { timedOut = true; controller.abort(); }, timeoutMs);
  return {
    signal: controller.signal,
    didTimeout: () => timedOut,
    cleanup: () => { clearTimeout(timer); externalSignal?.removeEventListener('abort', onExternalAbort); },
  };
}

function getOptionalSupabaseAccessToken(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem('rbw_supabase_session_v1');
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { accessToken?: unknown; expiresAtMs?: unknown };
    if (typeof parsed.accessToken !== 'string' || !parsed.accessToken) return null;
    if (typeof parsed.expiresAtMs !== 'number' || parsed.expiresAtMs <= Date.now() + 30_000) return null;
    return parsed.accessToken;
  } catch {
    return null;
  }
}

export async function streamLocalLlmChat(params: {
  config: LocalAiConfig;
  messages: readonly LocalChatMessage[];
  signal?: AbortSignal;
  connectTimeoutMs?: number;
  onToken: (visibleAccumulatedText: string) => void;
  onThinking?: () => void;
}): Promise<
  | { ok: true; text: string; resolvedRoute?: ResolvedAiRoute }
  | { ok: false; error: string; resolvedRoute?: ResolvedAiRoute; fallbackToLocalOrOffline?: boolean }
> {
  const { config, messages, signal, connectTimeoutMs = LOCAL_LLM_CONNECT_TIMEOUT_MS, onToken, onThinking } = params;
  if (config.mode === 'auto') {
    const isOffline = typeof navigator !== 'undefined' && navigator.onLine === false;
    let hasCachedWebGpuReady = false;
    if (await hasCachedWebGpuWeights()) {
      try {
        const { probeWebGpuCapability } = await import('./webGpuLlmClient');
        const cap = await probeWebGpuCapability();
        hasCachedWebGpuReady = Boolean(cap.tierAvailability[config.webGpuTier ?? 'e2b']?.ready);
      } catch { hasCachedWebGpuReady = false; }
    }
    const chain = resolveAutoAiRouteChain({ isOffline, hasVerifiedLocal: Boolean(config.localServerVerified), hasCachedWebGpuReady });
    return executeRoutedAiCascade({
      chain,
      tryRoute: (route) => route === 'offline'
        ? Promise.resolve({ ok: false, error: 'You are offline and no cached local model is ready.' })
        : streamLocalLlmChat({ ...params, config: { ...config, mode: route } }),
    });
  }
  if (config.mode === 'edge') {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      return { ok: false, error: 'You are offline. Reconnect for Cloud Edge AI, or switch to Local Ollama / Offline Reference.' };
    }
    const token = getOptionalSupabaseAccessToken();
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (token) headers.Authorization = `Bearer ${token}`;
    const edgeLinked = createLinkedTimeoutSignal(15_000, signal);
    try {
      const res = await fetch('/api/ai/coach', { method: 'POST', headers, signal: edgeLinked.signal, body: JSON.stringify({ messages }) });
      edgeLinked.cleanup();
      if (!res.ok || !res.body) {
        let errorMsg = `Cloud Edge AI returned HTTP ${res.status}.`;
        try {
          const errJson = (await res.json()) as { error?: unknown };
          if (typeof errJson?.error === 'string' && errJson.error.trim()) errorMsg = errJson.error.trim();
        } catch { /* ignore non-JSON error body */ }
        return { ok: false, error: errorMsg, fallbackToLocalOrOffline: true };
      }
      let edgeSummary = { finishReason: null as string | null, sawReasoning: false };
      const finalText = await readOpenAiSseStream(res.body, ({ visibleAccumulated, isThinking }) => {
        if (isThinking && !visibleAccumulated) { onThinking?.(); return; }
        if (visibleAccumulated) onToken(visibleAccumulated);
      }, (s) => { edgeSummary = s; });
      if (finalText) return { ok: true, text: finalText };
      return {
        ok: false,
        error: edgeSummary.sawReasoning && edgeSummary.finishReason === 'length'
          ? 'Cloud Edge AI exhausted its token budget while reasoning before producing an answer. Try again or shorten the prompt.'
          : 'Cloud Edge AI returned an empty response.',
      };
    } catch (err) {
      edgeLinked.cleanup();
      if (edgeLinked.didTimeout()) return { ok: false, error: 'Cloud Edge AI request timed out. Try again or switch to Local Ollama / WebGPU.' };
      if (err instanceof Error && err.name === 'AbortError') throw err;
      return { ok: false, error: 'Cloud Edge AI is currently unreachable. Switch to Local Ollama or Browser WebGPU.' };
    }
  }
  if (config.mode === 'webgpu') {
    if (typeof Worker !== 'undefined') {
      try {
        const { ensureWebGpuWorkerRegistered } = await import('./webGpuWorkerClient');
        await ensureWebGpuWorkerRegistered();
      } catch {
        // Proceed to streamWebGpuLlmChat graceful fallback
      }
    }
    const { streamWebGpuLlmChat } = await import('./webGpuLlmClient');
    return streamWebGpuLlmChat({ modelId: config.webGpuTier ?? 'e2b', messages, signal, onToken, onThinking });
  }
  const endpoint = `${config.baseUrl.replace(/\/+$/, '')}/chat/completions`;
  if (hasImageContentParts(messages) && !isLocalhostBaseUrl(config.baseUrl)) {
    return { ok: false, error: 'Image attachments are restricted to localhost LLM endpoints for privacy.' };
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

    let localSummary = { finishReason: null as string | null, sawReasoning: false };
    const finalText = await readOpenAiSseStream(res.body, ({ visibleAccumulated, isThinking }) => {
      if (isThinking && !visibleAccumulated) { onThinking?.(); return; }
      if (visibleAccumulated) onToken(visibleAccumulated);
    }, (s) => { localSummary = s; });
    if (finalText) return { ok: true, text: finalText };
    return {
      ok: false,
      error: localSummary.sawReasoning && localSummary.finishReason === 'length'
        ? 'Local model exhausted its token budget while reasoning before producing an answer. Try disabling Thinking Mode or shortening the prompt.'
        : 'Local model returned an empty response.',
    };
  } catch (err) {
    linked.cleanup();
    if (linked.didTimeout()) {
      return { ok: false, error: 'Local LLM connection timed out.' };
    }
    if (err instanceof Error && err.name === 'AbortError') throw err;
    const rawMsg = err instanceof Error ? err.message : 'Local LLM request failed.';
    const isNetworkError = /failed to fetch|networkerror|load failed/i.test(rawMsg);
    return {
      ok: false,
      error: isNetworkError
        ? `Ollama is not reachable at ${config.baseUrl.replace(/\/+$/, '')}. Start Ollama or switch to Browser WebGPU.`
        : rawMsg,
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
    return { ok: false, error: 'Image attachments are restricted to localhost LLM endpoints for privacy.' };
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

function parseToolArguments(raw: string | Record<string, unknown> | undefined): Record<string, unknown> {
  if (!raw) return {};
  if (typeof raw === 'object' && !Array.isArray(raw)) return raw;
  if (typeof raw !== 'string') return {};
  try {
    const p = JSON.parse(raw) as unknown;
    return p && typeof p === 'object' && !Array.isArray(p) ? (p as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

interface ToolCompletionChoice {
  message?: {
    content?: string | null;
    tool_calls?: Array<{ id?: string; type?: 'function'; function?: { name?: string; arguments?: string | Record<string, unknown> } }>;
  };
}

/**
 * Bounded OpenAI-compatible tool-calling helper (max 2 tool rounds).
 * Signals `fallbackToStream: true` when the server returns HTTP 400 for `tools`.
 */
export async function requestLocalLlmWithTools(params: {
  config: LocalAiConfig; messages: readonly LocalChatMessage[]; tools: readonly LocalToolDefinition[];
  executeTool: (name: string, args: Record<string, unknown>) => Promise<unknown>;
  maxRounds?: number; signal?: AbortSignal; timeoutMs?: number; onToolStart?: (toolName: string) => void;
}): Promise<{ ok: true; text: string; toolTraces: LocalLlmToolTrace[] } | { ok: false; error: string; fallbackToStream?: boolean }> {
  const { config, messages, tools, executeTool, signal, timeoutMs = LOCAL_LLM_JSON_TIMEOUT_MS, onToolStart } = params;
  const endpoint = `${config.baseUrl.replace(/\/+$/, '')}/chat/completions`;
  if (hasImageContentParts(messages) && !isLocalhostBaseUrl(config.baseUrl)) {
    return { ok: false, error: 'Image attachments are restricted to localhost LLM endpoints for privacy.' };
  }
  const maxToolRounds = Math.min(2, Math.max(1, Math.floor(params.maxRounds ?? 2)));
  const thinkingOff = config.thinkingMode === 'off';
  const convo: LocalChatMessage[] = [...messages];
  const toolTraces: LocalLlmToolTrace[] = [];

  for (let round = 0; round <= maxToolRounds; round += 1) {
    const allowTools = round < maxToolRounds && tools.length > 0;
    const linked = createLinkedTimeoutSignal(timeoutMs, signal);
    let json: { choices?: ToolCompletionChoice[] };
    try {
      const payload: Record<string, unknown> = {
        model: config.model, stream: false, temperature: 0.3,
        max_tokens: thinkingOff ? 800 : 1536, reasoning_effort: thinkingOff ? 'low' : 'medium',
        messages: convo, ...(allowTools ? { tools, tool_choice: 'auto' } : {}),
      };
      const res = await fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: linked.signal, body: JSON.stringify(payload) });
      if (!res.ok) {
        if (res.status === 400 && toolTraces.length === 0) {
          return { ok: false, error: 'Local model does not support tool calling (HTTP 400).', fallbackToStream: true };
        }
        return { ok: false, error: `Local model returned HTTP ${res.status}` };
      }
      json = (await res.json()) as { choices?: ToolCompletionChoice[] };
    } catch (err) {
      if (linked.didTimeout()) return { ok: false, error: 'Local LLM tool request timed out.' };
      if (err instanceof Error && err.name === 'AbortError') throw err;
      return { ok: false, error: err instanceof Error ? err.message : 'Local LLM tool request failed.' };
    } finally { linked.cleanup(); }

    const msg = json.choices?.[0]?.message;
    const validCalls: LocalToolCall[] = (Array.isArray(msg?.tool_calls) ? msg.tool_calls : [])
      .filter((c) => typeof c?.function?.name === 'string' && c.function.name.trim().length > 0)
      .slice(0, 3)
      .map((c, idx) => ({
        id: typeof c.id === 'string' && c.id.trim() ? c.id.trim() : `call_${round}_${idx}`,
        type: 'function',
        function: {
          name: c.function!.name!.trim(),
          arguments: typeof c.function!.arguments === 'string' ? c.function!.arguments : JSON.stringify(c.function!.arguments ?? {}),
        },
      }));

    if (validCalls.length === 0 || !allowTools) {
      const finalText = stripThinkingTags(msg?.content ?? '').trim();
      if (!finalText) return { ok: false, error: 'Local model returned an empty response.', fallbackToStream: toolTraces.length === 0 };
      return { ok: true, text: finalText, toolTraces };
    }

    convo.push({ role: 'assistant', content: typeof msg?.content === 'string' ? msg.content : '', tool_calls: validCalls });

    for (const call of validCalls) {
      const parsedArgs = parseToolArguments(call.function.arguments);
      onToolStart?.(call.function.name);
      let result: unknown;
      try {
        result = await executeTool(call.function.name, parsedArgs);
      } catch (toolErr) {
        result = { ok: false, error: toolErr instanceof Error ? toolErr.message : 'Tool execution failed.' };
      }
      toolTraces.push({ name: call.function.name, args: parsedArgs, result });
      convo.push({ role: 'tool', tool_call_id: call.id, name: call.function.name, content: JSON.stringify(result) });
    }
  }

  return { ok: false, error: 'Local LLM exceeded maximum tool rounds.' };
}
