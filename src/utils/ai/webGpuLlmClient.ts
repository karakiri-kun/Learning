/**
 * Zero-dependency In-Browser WebGPU Local AI Hardware Probe & Pluggable Runtime Bridge.
 * Defaults to Qwen3 0.6B (`onnx-community/Qwen3-0.6B-ONNX`, ~540 MB) with recalibrated
 * Gemma 4 E2B/E4B shard-safe hardware gates and a 4,096-token context cap.
 */

import { stripThinkingTags } from '../../../shared/openAiStream.ts';
import type { LocalChatMessage } from './localLlmClient.ts';

export type WebGpuModelTierId = 'lite' | 'e2b' | 'e4b';

export interface WebGpuModelTierSpec {
  readonly id: WebGpuModelTierId;
  readonly modelId: string;
  readonly label: string;
  readonly minBufferMb: number;
  readonly minStorageMb: number;
  readonly requiresShaderF16: boolean;
  readonly maxContextTokens: number;
}

export const WEBGPU_MAX_CONTEXT_TOKENS = 4096;
export const WEBGPU_WEIGHT_CACHE_NAME = 'transformers-cache';

export const WEBGPU_MODEL_TIERS: Readonly<Record<WebGpuModelTierId, WebGpuModelTierSpec>> = {
  lite: {
    id: 'lite',
    modelId: 'onnx-community/Qwen3-0.6B-ONNX',
    label: 'Qwen3 0.6B (Safe · ~540 MB)',
    minBufferMb: 640,
    minStorageMb: 1200,
    requiresShaderF16: false,
    maxContextTokens: WEBGPU_MAX_CONTEXT_TOKENS,
  },
  e2b: {
    id: 'e2b',
    modelId: 'onnx-community/gemma-4-E2B-it-ONNX',
    label: 'Gemma 4 E2B (Balanced · ~3.2 GB)',
    minBufferMb: 2048,
    minStorageMb: 5000,
    requiresShaderF16: true,
    maxContextTokens: WEBGPU_MAX_CONTEXT_TOKENS,
  },
  e4b: {
    id: 'e4b',
    modelId: 'onnx-community/gemma-4-E4B-it-ONNX',
    label: 'Gemma 4 E4B (Deep · ~5.5 GB)',
    minBufferMb: 3072,
    minStorageMb: 8000,
    requiresShaderF16: true,
    maxContextTokens: WEBGPU_MAX_CONTEXT_TOKENS,
  },
};

export const DEFAULT_WEBGPU_MODEL_ID = WEBGPU_MODEL_TIERS.lite.modelId;

const CHARS_PER_TOKEN = 4;
const OPEN_THINK_RE = /<think>|<\|channel>thought/i;
const COMPLETE_THINK_RE = /<think>[\s\S]*?<\/think>|<\|channel>thought[\s\S]*?<channel\|>/gi;

export type WebGpuReadiness = 'ready' | 'limited' | 'unsupported';

export interface WebGpuTierAvailability {
  readonly ready: boolean;
  readonly reason: string;
}

export interface WebGpuCapabilityReport {
  readonly supported: boolean;
  readonly maxBufferMb: number;
  readonly freeStorageMb: number | null;
  readonly shaderF16Supported: boolean;
  readonly recommendedModel: string;
  readonly recommendedTier: WebGpuModelTierId | null;
  readonly tierAvailability: Record<WebGpuModelTierId, WebGpuTierAvailability>;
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
  readonly features?: {
    readonly has?: (feature: string) => boolean;
  };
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

function evaluateTier(
  tier: WebGpuModelTierSpec,
  maxBufferMb: number,
  freeStorageMb: number | null,
  shaderF16Supported: boolean
): WebGpuTierAvailability {
  if (maxBufferMb < tier.minBufferMb) {
    return {
      ready: false,
      reason: `Limited GPU buffer (${maxBufferMb} MB < ${tier.minBufferMb} MB recommended for ${tier.label}).`,
    };
  }
  if (tier.requiresShaderF16 && !shaderF16Supported) {
    return {
      ready: false,
      reason: `Missing WebGPU shader-f16 feature required for ${tier.label}.`,
    };
  }
  if (freeStorageMb !== null && freeStorageMb < tier.minStorageMb) {
    return {
      ready: false,
      reason: `Low browser cache quota (${freeStorageMb} MB free; ~${tier.minStorageMb} MB recommended for ${tier.label}).`,
    };
  }
  return {
    ready: true,
    reason: `Ready for ${tier.label} with ${maxBufferMb} MB max GPU buffer.`,
  };
}

export async function clearWebGpuModelCache(): Promise<{ cleared: boolean; deletedEntries: number }> {
  if (typeof caches === 'undefined' || !caches?.open || !caches?.delete) {
    return { cleared: false, deletedEntries: 0 };
  }
  try {
    let deletedEntries = 0;
    const hasCache = typeof caches.has === 'function' ? await caches.has(WEBGPU_WEIGHT_CACHE_NAME) : true;
    if (hasCache) {
      const cache = await caches.open(WEBGPU_WEIGHT_CACHE_NAME);
      const keys = typeof cache?.keys === 'function' ? await cache.keys() : [];
      deletedEntries = keys.length;
    }
    const deleted = await caches.delete(WEBGPU_WEIGHT_CACHE_NAME);
    return { cleared: deleted, deletedEntries };
  } catch {
    return { cleared: false, deletedEntries: 0 };
  }
}

export async function probeWebGpuCapability(): Promise<WebGpuCapabilityReport> {
  const nav = (typeof navigator !== 'undefined' ? navigator : undefined) as
    | WebGpuNavigatorLike
    | undefined;
  const freeStorageMb = await estimateFreeStorageMb(nav);

  const unavailableTiers = (reason: string): Record<WebGpuModelTierId, WebGpuTierAvailability> => ({
    lite: { ready: false, reason },
    e2b: { ready: false, reason },
    e4b: { ready: false, reason },
  });

  if (!nav || !('gpu' in nav) || !nav.gpu?.requestAdapter) {
    const reason = 'WebGPU is not available in this browser — use local Ollama or Offline Reference.';
    return {
      supported: false,
      maxBufferMb: 0,
      freeStorageMb,
      shaderF16Supported: false,
      recommendedModel: DEFAULT_WEBGPU_MODEL_ID,
      recommendedTier: null,
      tierAvailability: unavailableTiers(reason),
      readiness: 'unsupported',
      reason,
    };
  }

  let adapter: WebGpuAdapterLike | null = null;
  try {
    adapter = await nav.gpu.requestAdapter({ powerPreference: 'high-performance' });
  } catch {
    adapter = null;
  }

  if (!adapter) {
    const reason = 'No compatible WebGPU graphics adapter was exposed — use local Ollama or Offline Reference.';
    return {
      supported: false,
      maxBufferMb: 0,
      freeStorageMb,
      shaderF16Supported: false,
      recommendedModel: DEFAULT_WEBGPU_MODEL_ID,
      recommendedTier: null,
      tierAvailability: unavailableTiers(reason),
      readiness: 'unsupported',
      reason,
    };
  }

  const maxBuffer = adapter.limits?.maxBufferSize;
  const maxStorage = adapter.limits?.maxStorageBufferBindingSize;
  const validLimits = [maxBuffer, maxStorage].filter(
    (v): v is number => typeof v === 'number' && Number.isFinite(v) && v > 0
  );
  const effectiveBytes = validLimits.length > 0 ? Math.min(...validLimits) : 0;
  const maxBufferMb = Math.round(effectiveBytes / (1024 * 1024));
  const shaderF16Supported = Boolean(adapter.features?.has?.('shader-f16'));

  const tierAvailability: Record<WebGpuModelTierId, WebGpuTierAvailability> = {
    lite: evaluateTier(WEBGPU_MODEL_TIERS.lite, maxBufferMb, freeStorageMb, shaderF16Supported),
    e2b: evaluateTier(WEBGPU_MODEL_TIERS.e2b, maxBufferMb, freeStorageMb, shaderF16Supported),
    e4b: evaluateTier(WEBGPU_MODEL_TIERS.e4b, maxBufferMb, freeStorageMb, shaderF16Supported),
  };

  const recommendedTier: WebGpuModelTierId | null = tierAvailability.e4b.ready
    ? 'e4b'
    : tierAvailability.e2b.ready
      ? 'e2b'
      : tierAvailability.lite.ready
        ? 'lite'
        : null;

  if (!recommendedTier) {
    return {
      supported: true,
      maxBufferMb,
      freeStorageMb,
      shaderF16Supported,
      recommendedModel: DEFAULT_WEBGPU_MODEL_ID,
      recommendedTier: null,
      tierAvailability,
      readiness: tierAvailability.lite.ready ? 'ready' : 'limited',
      reason: tierAvailability.lite.reason,
    };
  }

  return {
    supported: true,
    maxBufferMb,
    freeStorageMb,
    shaderF16Supported,
    recommendedModel: WEBGPU_MODEL_TIERS[recommendedTier].modelId,
    recommendedTier,
    tierAvailability,
    readiness: tierAvailability.lite.ready ? 'ready' : 'limited',
    reason: tierAvailability[recommendedTier].reason,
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

export function resolveWebGpuTierId(tierOrModelId?: string): WebGpuModelTierId {
  if (!tierOrModelId) return 'lite';
  const normalized = tierOrModelId.trim().toLowerCase();
  if (normalized === 'e4b' || normalized.includes('gemma-4-e4b')) return 'e4b';
  if (normalized === 'e2b' || normalized.includes('gemma-4-e2b')) return 'e2b';
  return 'lite';
}

export function resolveWebGpuModelId(tierOrModelId?: string): string {
  if (!tierOrModelId) return DEFAULT_WEBGPU_MODEL_ID;
  const normalized = tierOrModelId.trim().toLowerCase();
  if (normalized === 'e4b') return WEBGPU_MODEL_TIERS.e4b.modelId;
  if (normalized === 'e2b') return WEBGPU_MODEL_TIERS.e2b.modelId;
  if (normalized === 'lite') return WEBGPU_MODEL_TIERS.lite.modelId;
  if (
    tierOrModelId.includes('onnx-community/Qwen3-') ||
    tierOrModelId.includes('onnx-community/gemma-4-') ||
    tierOrModelId.includes('litertlm')
  ) {
    return tierOrModelId;
  }
  return DEFAULT_WEBGPU_MODEL_ID;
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
  const modelId = resolveWebGpuModelId(params.modelId);

  let engine = activeRuntimeEngine;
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
