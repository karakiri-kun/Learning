import { useCallback, useEffect, useRef } from 'react';
import type { MutableRefObject } from 'react';
import type { LocalAiConfig, LocalChatMessage } from '../../utils/ai/localLlmClient';

export type LocalAiClientModule = Pick<
  typeof import('../../utils/ai/localLlmClient'),
  'loadLocalAiConfig' | 'streamLocalLlmChat'
>;

export type LocalAiStreamResult =
  | { ok: true; text: string; config: LocalAiConfig }
  | { ok: false; offline: boolean; aborted?: boolean; error?: string; config: LocalAiConfig };

export interface RunLocalAiStreamOptions {
  messages: readonly LocalChatMessage[];
  signal?: AbortSignal;
  config?: LocalAiConfig;
  connectTimeoutMs?: number;
  onStatus?: (status: string, config: LocalAiConfig) => void;
  onThinking?: (status: string, config: LocalAiConfig) => void;
  onToken: (visibleText: string, config: LocalAiConfig) => void;
  connectingLabel?: (config: LocalAiConfig) => string;
  streamingLabel?: (config: LocalAiConfig) => string;
  loadClient?: () => Promise<LocalAiClientModule>;
}

export function formatLocalAiProviderLabel(config: LocalAiConfig): string {
  return config.mode === 'webgpu' ? 'Browser WebGPU (Gemma 4 E2B)' : config.model;
}

export function formatLocalAiCitation(config: LocalAiConfig): string {
  return config.mode === 'webgpu'
    ? 'WebGPU · Gemma 4 E2B ($0)'
    : `Local · ${config.model} ($0)`;
}

/**
 * Shared local-AI & Browser WebGPU streaming runner.
 * Lazy-loads `localLlmClient`, short-circuits `'offline'`, handles `'local'` and `'webgpu'`
 * uniformly, emits uniform `onThinking` status updates, and suppresses `AbortError`.
 */
export async function runLocalAiStreamRequest(
  options: RunLocalAiStreamOptions
): Promise<LocalAiStreamResult> {
  const client = await (options.loadClient
    ? options.loadClient()
    : import('../../utils/ai/localLlmClient'));
  const config = options.config ?? client.loadLocalAiConfig();

  if (config.mode === 'offline') {
    return { ok: false, offline: true, config };
  }
  if (options.signal?.aborted) {
    return { ok: false, offline: false, aborted: true, config };
  }

  const label = formatLocalAiProviderLabel(config);
  const connectingStatus = options.connectingLabel?.(config) ?? `Connecting to ${label}...`;
  const streamingStatus = options.streamingLabel?.(config) ?? `Streaming from ${label}...`;
  const thinkingStatus = `Thinking with ${label}...`;

  options.onStatus?.(connectingStatus, config);

  try {
    const res = await client.streamLocalLlmChat({
      config,
      messages: options.messages,
      signal: options.signal,
      connectTimeoutMs: options.connectTimeoutMs,
      onThinking: () => {
        options.onStatus?.(thinkingStatus, config);
        options.onThinking?.(thinkingStatus, config);
      },
      onToken: (visible) => {
        options.onStatus?.(streamingStatus, config);
        options.onToken(visible, config);
      },
    });
    if (options.signal?.aborted) {
      return { ok: false, offline: false, aborted: true, config };
    }
    return res.ok
      ? { ok: true, text: res.text, config }
      : { ok: false, offline: false, error: res.error, config };
  } catch (err) {
    if (options.signal?.aborted || (err instanceof Error && err.name === 'AbortError')) {
      return { ok: false, offline: false, aborted: true, config };
    }
    return {
      ok: false,
      offline: false,
      error: err instanceof Error ? err.message : 'Local AI stream request failed.',
      config,
    };
  }
}

export interface UseLocalAiStreamOptions {
  /** Optional externally-owned AbortController ref shared across sibling channels. */
  abortRef?: MutableRefObject<AbortController | null>;
}

/**
 * Single-flight local-AI / WebGPU streaming lifecycle hook.
 * Manages AbortController creation, cancellation, and unmount cleanup.
 */
export function useLocalAiStream(options?: UseLocalAiStreamOptions) {
  const internalAbortRef = useRef<AbortController | null>(null);
  const activeAbortRef = options?.abortRef ?? internalAbortRef;
  const ownsAbortRef = !options?.abortRef;

  useEffect(() => {
    if (!ownsAbortRef) return;
    return () => {
      activeAbortRef.current?.abort();
      activeAbortRef.current = null;
    };
  }, [activeAbortRef, ownsAbortRef]);

  const abort = useCallback(() => {
    activeAbortRef.current?.abort();
    activeAbortRef.current = null;
  }, [activeAbortRef]);

  const beginRequest = useCallback((): AbortController => {
    activeAbortRef.current?.abort();
    const controller = new AbortController();
    activeAbortRef.current = controller;
    return controller;
  }, [activeAbortRef]);

  const finishRequest = useCallback(
    (controller: AbortController) => {
      if (activeAbortRef.current === controller) activeAbortRef.current = null;
    },
    [activeAbortRef]
  );

  const runStream = useCallback(
    async (
      req: Omit<RunLocalAiStreamOptions, 'signal'> & { signal?: AbortSignal }
    ): Promise<LocalAiStreamResult> => {
      if (req.signal) return runLocalAiStreamRequest(req);
      const controller = beginRequest();
      try {
        return await runLocalAiStreamRequest({ ...req, signal: controller.signal });
      } finally {
        finishRequest(controller);
      }
    },
    [beginRequest, finishRequest]
  );

  return { abort, beginRequest, finishRequest, runStream };
}
