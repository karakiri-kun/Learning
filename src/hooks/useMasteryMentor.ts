import { useCallback, useEffect, useRef, useState } from 'react';
import type { MutableRefObject } from 'react';
import {
  loadLocalAiConfig,
  streamLocalLlmChat,
  type LocalChatMessage,
} from '../utils/ai/localLlmClient';
import { getAiLanguageDirective } from '../utils/i18n';
import { gatewayFetch } from '../utils/apiGateway';
import { consumeSseStream, createRafTextFlusher } from '../utils/sseParser';
import {
  buildDeterministicMentorFallback,
  cleanMentorStreamingPreview,
  normalizeMentorCitations,
  sanitizeStoredMentorMessages,
  type MentorAction,
  type MentorLearnerSnapshot,
  type MentorMessage,
  type ParsedMentorResponse,
} from '../utils/mentorEngine';
import type { CurriculumRules } from '../types/workbench';

export const MENTOR_HISTORY_KEY = 'rbw.mentorHistory.v1';
const MAX_STORED_MESSAGES = 30;

export function loadStoredMentorMessages(): MentorMessage[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(MENTOR_HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return sanitizeStoredMentorMessages(parsed, MAX_STORED_MESSAGES);
  } catch {
    return [];
  }
}

export function persistMentorMessages(messages: MentorMessage[]): void {
  if (typeof window === 'undefined') return;
  try {
    const trimmed = messages.slice(-MAX_STORED_MESSAGES);
    if (trimmed.length === 0) {
      window.localStorage.removeItem(MENTOR_HISTORY_KEY);
    } else {
      window.localStorage.setItem(MENTOR_HISTORY_KEY, JSON.stringify(trimmed));
    }
  } catch {
    // ignore quota errors
  }
}

interface UseMasteryMentorParams {
  snapshot: MentorLearnerSnapshot;
  rules: CurriculumRules;
  latestCodeRef: MutableRefObject<string>;
}

function toMentorMessage(parsed: ParsedMentorResponse): MentorMessage {
  return {
    id: `mentor-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    role: 'mentor',
    title: parsed.title,
    content: parsed.content,
    specCitations: normalizeMentorCitations(parsed.specCitations),
    actions: parsed.actions as MentorAction[],
    followUpPrompts: parsed.followUpPrompts,
    fallback: parsed.fallback,
    createdAt: Date.now(),
  };
}

export function useMasteryMentor({
  snapshot,
  rules,
  latestCodeRef,
}: UseMasteryMentorParams) {
  const [messages, setMessages] = useState<MentorMessage[]>(() => loadStoredMentorMessages());
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [streamingText, setStreamingText] = useState<string>('');
  const [statusText, setStatusText] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [lastFailedPrompt, setLastFailedPrompt] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const ctxRef = useRef({ snapshot, rules, messages });
  ctxRef.current = { snapshot, rules, messages };

  const isFirstMountRef = useRef<boolean>(true);
  useEffect(() => {
    if (isFirstMountRef.current) {
      isFirstMountRef.current = false;
      return;
    }
    persistMentorMessages(messages);
  }, [messages]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const cancelMentor = useCallback(() => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
    setIsLoading(false);
    setStreamingText('');
    setStatusText('');
  }, []);

  const clearHistory = useCallback(() => {
    cancelMentor();
    setMessages([]);
    setError(null);
    setLastFailedPrompt(null);
    persistMentorMessages([]);
  }, [cancelMentor]);

  const replaceHistory = useCallback(
    (incoming: unknown) => {
      cancelMentor();
      const sanitized = sanitizeStoredMentorMessages(incoming, MAX_STORED_MESSAGES);
      setMessages(sanitized);
      setError(null);
      setLastFailedPrompt(null);
      persistMentorMessages(sanitized);
    },
    [cancelMentor]
  );

  const sendMessage = useCallback(
    async (rawText: string, options?: { isRetry?: boolean }) => {
      const trimmed = rawText.trim();
      if (trimmed.length < 2) return;

      // Cancel any previous in-flight mentor turn cleanly
      if (abortRef.current) {
        abortRef.current.abort();
      }
      const controller = new AbortController();
      abortRef.current = controller;

      const now = Date.now();
      const existing = ctxRef.current.messages;
      const isRetry = Boolean(options?.isRetry);
      const lastMsg = existing[existing.length - 1];
      const reuseTrailingUserBubble =
        isRetry && lastMsg?.role === 'user' && lastMsg.content === trimmed;

      const historyBase = reuseTrailingUserBubble ? existing.slice(0, -1) : existing;
      const priorHistory = historyBase
        .slice(-8)
        .map((m) => ({ role: m.role, content: m.content }));

      if (!reuseTrailingUserBubble) {
        const userMsg: MentorMessage = {
          id: `user-${now}-${Math.random().toString(36).slice(2, 6)}`,
          role: 'user',
          content: trimmed,
          createdAt: now,
        };
        setMessages((prev) => [...prev.slice(-(MAX_STORED_MESSAGES - 1)), userMsg]);
      }

      const streamFlusher = createRafTextFlusher(setStreamingText);

      setIsLoading(true);
      streamFlusher.flushNow('');
      setStatusText('Reading your current progress...');
      setError(null);
      setLastFailedPrompt(null);

      const deliverLocalFallback = () => {
        const fallback = buildDeterministicMentorFallback(ctxRef.current.snapshot, trimmed);
        const mentorMsg = toMentorMessage(fallback);
        setMessages((prev) => [...prev.slice(-(MAX_STORED_MESSAGES - 1)), mentorMsg]);
        streamFlusher.flushNow('');
        setStatusText('');
      };

      const tryLocalLlmStream = async (): Promise<boolean> => {
        const aiCfg = loadLocalAiConfig();
        if (aiCfg.mode !== 'local' && aiCfg.mode !== 'auto') return false;
        setStatusText(`Connecting to local ${aiCfg.model}...`);
        const systemPrompt = [
          'You are a concise, Socratic STEM & Rust mastery coach.',
          'Never spoil the final numeric answer unprompted; explain intuition in 2-4 crisp sentences using inline LaTeX ($...$) for math, highlight the #1 exam trap, and ask 1 short guiding question.',
          'If asked for a 3-question recap, ask ONE question at a time and wait for the student’s reply. Reply in the student’s language (English or Bahasa Indonesia).',
        ].join('\n') + getAiLanguageDirective();
        const localMessages: LocalChatMessage[] = [
          { role: 'system', content: systemPrompt },
          ...priorHistory.slice(-6).map((m) => ({
            role: (m.role === 'mentor' ? 'assistant' : 'user') as 'user' | 'assistant',
            content: m.content,
          })),
          { role: 'user', content: trimmed },
        ];
        const result = await streamLocalLlmChat({
          config: aiCfg,
          messages: localMessages,
          signal: controller.signal,
          onToken: (visible) => {
            setStatusText(`Streaming from local ${aiCfg.model}...`);
            streamFlusher.flushNow(visible);
          },
        });
        if (!result.ok) return false;
        const localMsg = toMentorMessage({
          title: `Local Coach (${aiCfg.model})`,
          content: result.text,
          specCitations: [`Local · ${aiCfg.model} ($0)`],
          actions: [],
          followUpPrompts: [],
          fallback: false,
        });
        setMessages((prev) => [...prev.slice(-(MAX_STORED_MESSAGES - 1)), localMsg]);
        streamFlusher.flushNow('');
        setStatusText('');
        return true;
      };

      const executeStreamAttempt = async (allowReconnectRetry: boolean): Promise<void> => {
        const aiCfg = loadLocalAiConfig();
        if (aiCfg.mode === 'offline') {
          deliverLocalFallback();
          return;
        }
        if (aiCfg.mode === 'local' || aiCfg.mode === 'auto') {
          const servedLocally = await tryLocalLlmStream();
          if (servedLocally) return;
          if (aiCfg.mode === 'local') {
            deliverLocalFallback();
            return;
          }
        }

        const response = await gatewayFetch(
          '/api/mentor/stream',
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream' },
            signal: controller.signal,
            body: JSON.stringify({
              message: trimmed,
              snapshot: ctxRef.current.snapshot,
              rules: ctxRef.current.rules,
              code: latestCodeRef.current,
              history: priorHistory,
            }),
          },
          {
            expectedContentType: 'text/event-stream',
            onWakingRetry: ({ reason }) => setStatusText(reason),
          }
        );

        const contentType = (response.headers.get('content-type') ?? '').toLowerCase();

        // Preserve intentional 4xx JSON backend errors (e.g. 400 validation, 429 rate limit)
        if (
          response.status >= 400 &&
          response.status < 500 &&
          contentType.includes('application/json')
        ) {
          let errMessage = `Guide request failed (HTTP ${response.status}).`;
          try {
            const data = (await response.json()) as { error?: string };
            if (data?.error) errMessage = data.error;
          } catch {
            // ignore JSON parse errors
          }
          throw new Error(errMessage);
        }

        // Server waking/5xx/HTML interstitial -> seamless local-first Guide fallback
        if (!response.ok || !contentType.includes('text/event-stream') || !response.body) {
          deliverLocalFallback();
          return;
        }

        let accumulated = '';
        let finalPayload: ParsedMentorResponse | null = null;
        let streamError: string | null = null;
        let reconnectDelayMs: number | null = null;

        await consumeSseStream({
          body: response.body,
          signal: controller.signal,
          onFrame: (rawPayload) => {
            let ev: Record<string, unknown>;
            try {
              const parsedJson = JSON.parse(rawPayload);
              if (!parsedJson || typeof parsedJson !== 'object') return;
              ev = parsedJson as Record<string, unknown>;
            } catch {
              return;
            }
            if (ev.type === 'reconnect') {
              const rawDelay = typeof ev.retryAfterMs === 'number' ? ev.retryAfterMs : 1200;
              reconnectDelayMs = Math.min(2500, Math.max(300, rawDelay));
              return true;
            }
            if (ev.type === 'reset') {
              accumulated = '';
              streamFlusher.flushNow('');
            } else if (ev.type === 'status' && typeof ev.message === 'string') {
              setStatusText(ev.message);
            } else if (ev.type === 'chunk' && typeof ev.text === 'string') {
              accumulated += ev.text;
              streamFlusher.schedule(cleanMentorStreamingPreview(accumulated));
            } else if (ev.type === 'done' && ev.response && typeof ev.response === 'object') {
              finalPayload = ev.response as ParsedMentorResponse;
            } else if (ev.type === 'error' && typeof ev.error === 'string') {
              streamError = ev.error;
              return true;
            }
          },
        });

        if (controller.signal.aborted) return;

        // Graceful server restart handoff: wait briefly and auto-resume once
        if (reconnectDelayMs !== null && allowReconnectRetry) {
          setStatusText('Server restarted — reconnecting your Guide...');
          await new Promise<void>((resolve) => {
            const t = window.setTimeout(resolve, reconnectDelayMs!);
            controller.signal.addEventListener(
              'abort',
              () => {
                window.clearTimeout(t);
                resolve();
              },
              { once: true }
            );
          });
          if (controller.signal.aborted) return;
          await executeStreamAttempt(false);
          return;
        }

        if (streamError) {
          throw new Error(streamError);
        }

        if (!finalPayload) {
          deliverLocalFallback();
          return;
        }

        const mentorMsg = toMentorMessage(finalPayload);
        setMessages((prev) => [...prev.slice(-(MAX_STORED_MESSAGES - 1)), mentorMsg]);
        streamFlusher.flushNow('');
        setStatusText('');
      };

      try {
        await executeStreamAttempt(true);
      } catch (err) {
        if (controller.signal.aborted) return;
        const msg = err instanceof Error ? err.message : '';
        // Network/offline failures degrade smoothly to our deterministic local Guide
        if (
          /failed to fetch|networkerror|load failed|timeout|abort|502|503|504/i.test(msg) ||
          !msg
        ) {
          deliverLocalFallback();
          return;
        }
        setError(msg);
        setLastFailedPrompt(trimmed);
        streamFlusher.flushNow('');
        setStatusText('');
      } finally {
        streamFlusher.cancel();
        if (abortRef.current === controller) {
          abortRef.current = null;
        }
        setIsLoading(false);
      }
    },
    [latestCodeRef]
  );

  const retryLastPrompt = useCallback(() => {
    if (!lastFailedPrompt) return;
    void sendMessage(lastFailedPrompt, { isRetry: true });
  }, [lastFailedPrompt, sendMessage]);

  return {
    messages,
    isLoading,
    streamingText,
    statusText,
    error,
    lastFailedPrompt,
    sendMessage,
    cancelMentor,
    clearHistory,
    replaceHistory,
    retryLastPrompt,
  };
}
