/**
 * Zero-dependency In-Browser WebGPU Local AI Hardware Probe & Pluggable Runtime Bridge.
 * Targets Gemma 4 E2B (`gemma-4-E2B-it-web.litertlm`, ~1.0 GB) with a 4,096-token context cap.
 */

import { stripThinkingTags } from '../../../shared/openAiStream.ts';
import type { LocalChatMessage } from './localLlmClient.ts';

export const DEFAULT_WEBGPU_MODEL_ID = 'gemma-4-E2B-it-web.litertlm' as const;
export const WEBGPU_MAX_CONTEXT_TOKENS = 4096;

const READY_MIN_BUFFER_MB = 1024;
const READY_MIN_STORAGE_MB = 1500;
const CHARS_PER_TOKEN = 4;
const OPEN_THINK_RE = /<think>|<\|channel>thought/i;
const COMPLETE_THINK_RE = /<think>[\s\S]*?<\/think>|<\|channel>thought[\s\S]*?<channel\|>/gi;

export type WebGpuReadiness = 'ready' | 'limited' | 'unsupported';

export interface WebGpuCapabilityReport {
  readonly supported: boolean;
  readonly maxBufferMb: number;
  readonly freeStorageMb: number | null;
  readonly recommendedModel: typeof DEFAULT_WEBGPU_MODEL_ID;
  readonly readiness: WebGpuReadiness;
  readonly reason: string;
}

export interface WebGpuStreamParams {
  readonly modelId: string;
  readonly messages: readonly LocalChatMessage[];
  readonly maxContextTokens: number;
  readonly signal?: AbortSignal;
  readonly onRawDelta: (chunk: string) => void;
}

export interface WebGpuRuntimeEngine {
  readonly id: string;
  readonly modelId?: string;
  streamChat: (params: WebGpuStreamParams) => Promise<void>;
}

export type WebGpuChatResult =
  | { readonly ok: true; readonly text: string }
  | { readonly ok: false; readonly fallbackToLocalOrOffline: true; readonly error: string };

interface WebGpuAdapterLike {
  readonly limits?: {
    readonly maxBufferSize?: number;
    readonly maxStorageBufferBindingSize?: number;
  };
}

interface WebGpuNavigatorLike {
  readonly gpu?: {
    requestAdapter?: (options?: { powerPreference?: string }) => Promise<WebGpuAdapterLike | null>;
  };
  readonly storage?: {
    estimate?: () => Promise<{ quota?: number; usage?: number }>;
  };
}

let activeRuntimeEngine: WebGpuRuntimeEngine | null = null;

export function registerWebGpuRuntime(engine: WebGpuRuntimeEngine | null): void {
  activeRuntimeEngine = engine;
}

async function estimateFreeStorageMb(nav: WebGpuNavigatorLike | undefined): Promise<number | null> {
  try {
    if (!nav?.storage?.estimate) return null;
    const est = await nav.storage.estimate();
    if (typeof est.quota !== 'number' || !Number.isFinite(est.quota)) return null;
    const usage = typeof est.usage === 'number' && Number.isFinite(est.usage) ? est.usage : 0;
    return Math.max(0, Math.round((est.quota - usage) / (1024 * 1024)));
  } catch {
    return null;
  }
}

export async function probeWebGpuCapability(): Promise<WebGpuCapabilityReport> {
  const nav = (typeof navigator !== 'undefined' ? navigator : undefined) as
    | WebGpuNavigatorLike
    | undefined;
  const freeStorageMb = await estimateFreeStorageMb(nav);

  if (!nav || !('gpu' in nav) || !nav.gpu?.requestAdapter) {
    return {
      supported: false,
      maxBufferMb: 0,
      freeStorageMb,
      recommendedModel: DEFAULT_WEBGPU_MODEL_ID,
      readiness: 'unsupported',
      reason: 'WebGPU is not available in this browser — use local Ollama or Offline Reference.',
    };
  }

  let adapter: WebGpuAdapterLike | null = null;
  try {
    adapter = await nav.gpu.requestAdapter({ powerPreference: 'high-performance' });
  } catch {
    adapter = null;
  }

  if (!adapter) {
    return {
      supported: false,
      maxBufferMb: 0,
      freeStorageMb,
      recommendedModel: DEFAULT_WEBGPU_MODEL_ID,
      readiness: 'unsupported',
      reason: 'No compatible WebGPU graphics adapter was exposed — use local Ollama or Offline Reference.',
    };
  }

  const maxBuffer = adapter.limits?.maxBufferSize;
  const maxStorage = adapter.limits?.maxStorageBufferBindingSize;
  const validLimits = [maxBuffer, maxStorage].filter(
    (v): v is number => typeof v === 'number' && Number.isFinite(v) && v > 0
  );
  const effectiveBytes = validLimits.length > 0 ? Math.min(...validLimits) : 0;
  const maxBufferMb = Math.round(effectiveBytes / (1024 * 1024));

  if (maxBufferMb < READY_MIN_BUFFER_MB) {
    return {
      supported: true,
      maxBufferMb,
      freeStorageMb,
      recommendedModel: DEFAULT_WEBGPU_MODEL_ID,
      readiness: 'limited',
      reason: `Limited GPU buffer (${maxBufferMb} MB < ${READY_MIN_BUFFER_MB} MB recommended for Gemma 4 E2B).`,
    };
  }

  if (freeStorageMb !== null && freeStorageMb < READY_MIN_STORAGE_MB) {
    return {
      supported: true,
      maxBufferMb,
      freeStorageMb,
      recommendedModel: DEFAULT_WEBGPU_MODEL_ID,
      readiness: 'limited',
      reason: `Low browser cache quota (${freeStorageMb} MB free; ~1,500 MB recommended for Gemma 4 E2B weights).`,
    };
  }

  return {
    supported: true,
    maxBufferMb,
    freeStorageMb,
    recommendedModel: DEFAULT_WEBGPU_MODEL_ID,
    readiness: 'ready',
    reason: `Ready for Gemma 4 E2B (~1.0 GB) with ${maxBufferMb} MB max GPU buffer.`,
  };
}

function estimateMessageTokens(msg: LocalChatMessage): number {
  if (typeof msg.content === 'string') {
    return Math.ceil(msg.content.length / CHARS_PER_TOKEN) + 4;
  }
  let total = 4;
  for (const part of msg.content) {
    total += part.type === 'text' ? Math.ceil(part.text.length / CHARS_PER_TOKEN) : 256;
  }
  return total;
}

function truncateMessageText(msg: LocalChatMessage, maxTokens: number): LocalChatMessage {
  const maxChars = Math.max(32, (maxTokens - 4) * CHARS_PER_TOKEN);
  if (typeof msg.content === 'string') {
    return msg.content.length <= maxChars ? msg : { ...msg, content: msg.content.slice(0, maxChars) };
  }
  const textOnly = msg.content
    .filter((p): p is { readonly type: 'text'; readonly text: string } => p.type === 'text')
    .map((p) => p.text)
    .join('\n')
    .slice(0, maxChars);
  return { ...msg, content: textOnly };
}

/**
 * Enforces the strict browser-tab context cap (`WEBGPU_MAX_CONTEXT_TOKENS = 4096`),
 * preserving the leading system prompt and latest user turn while trimming oldest history first.
 */
export function trimMessagesToTokenBudget(
  messages: readonly LocalChatMessage[],
  maxTokens: number = WEBGPU_MAX_CONTEXT_TOKENS
): LocalChatMessage[] {
  const budget = Math.max(64, Math.min(WEBGPU_MAX_CONTEXT_TOKENS, Math.floor(maxTokens)));
  if (messages.length === 0) return [];

  const hasLeadingSystem = messages[0].role === 'system';
  const systemMsg = hasLeadingSystem ? messages[0] : null;
  const rest = hasLeadingSystem ? messages.slice(1) : [...messages];

  if (rest.length === 0) {
    return systemMsg ? [truncateMessageText(systemMsg, budget)] : [];
  }

  const latestMsg = rest[rest.length - 1];
  const history = rest.slice(0, -1);

  const systemBudget = systemMsg ? Math.min(estimateMessageTokens(systemMsg), Math.floor(budget * 0.4)) : 0;
  const fittedSystem = systemMsg ? truncateMessageText(systemMsg, systemBudget) : null;
  const remainingAfterSystem = budget - (fittedSystem ? estimateMessageTokens(fittedSystem) : 0);

  const fittedLatest = truncateMessageText(latestMsg, Math.max(32, remainingAfterSystem));
  let remaining = remainingAfterSystem - estimateMessageTokens(fittedLatest);

  const keptHistory: LocalChatMessage[] = [];
  for (let i = history.length - 1; i >= 0; i -= 1) {
    const cost = estimateMessageTokens(history[i]);
    if (cost <= remaining) {
      keptHistory.unshift(history[i]);
      remaining -= cost;
    } else {
      break;
    }
  }

  return [...(fittedSystem ? [fittedSystem] : []), ...keptHistory, fittedLatest];
}

function hasUnclosedThinkingTag(raw: string): boolean {
  return OPEN_THINK_RE.test(raw.replace(COMPLETE_THINK_RE, ''));
}

export async function streamWebGpuLlmChat(params: {
  modelId?: string;
  messages: readonly LocalChatMessage[];
  signal?: AbortSignal;
  maxContextTokens?: number;
  onToken: (visibleAccumulatedText: string) => void;
  onThinking?: () => void;
}): Promise<WebGpuChatResult> {
  const { messages, signal, maxContextTokens = WEBGPU_MAX_CONTEXT_TOKENS, onToken, onThinking } = params;
  const modelId =
    params.modelId && params.modelId.includes('litertlm')
      ? params.modelId
      : DEFAULT_WEBGPU_MODEL_ID;

  const engine = activeRuntimeEngine;
  if (!engine) {
    const cap = await probeWebGpuCapability();
    const error = cap.supported
      ? `In-browser WebGPU runtime is not loaded yet for ${modelId}. Falling back to Local LLM / Offline Reference.`
      : cap.reason;
    return { ok: false, fallbackToLocalOrOffline: true, error };
  }

  const trimmedMessages = trimMessagesToTokenBudget(messages, maxContextTokens);
  let rawAccumulated = '';

  try {
    await engine.streamChat({
      modelId: engine.modelId ?? modelId,
      messages: trimmedMessages,
      maxContextTokens: Math.min(WEBGPU_MAX_CONTEXT_TOKENS, Math.max(64, Math.floor(maxContextTokens))),
      signal,
      onRawDelta: (chunk) => {
        if (!chunk) return;
        rawAccumulated += chunk;
        const visible = stripThinkingTags(rawAccumulated);
        if (hasUnclosedThinkingTag(rawAccumulated) && !visible) {
          onThinking?.();
          return;
        }
        if (visible) {
          onToken(visible);
        }
      },
    });
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') throw err;
    return {
      ok: false,
      fallbackToLocalOrOffline: true,
      error: err instanceof Error ? err.message : 'In-browser WebGPU inference failed.',
    };
  }

  const finalText = stripThinkingTags(rawAccumulated).trim();
  if (!finalText) {
    return {
      ok: false,
      fallbackToLocalOrOffline: true,
      error: 'In-browser WebGPU model returned an empty response.',
    };
  }

  return { ok: true, text: finalText };
}
