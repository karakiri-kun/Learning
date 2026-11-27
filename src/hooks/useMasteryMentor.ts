import { useCallback, useEffect, useRef, useState } from 'react';
import type { MutableRefObject } from 'react';
import { drainSseRemainder, extractSseEvents } from '../utils/sseParser';
import {
  cleanMentorStreamingPreview,
  type MentorAction,
  type MentorLearnerSnapshot,
  type MentorMessage,
  type ParsedMentorResponse,
} from '../utils/mentorEngine';
import type { CurriculumRules } from '../types/workbench';

const MENTOR_HISTORY_KEY = 'rbw.mentorHistory.v1';
const MAX_STORED_MESSAGES = 30;

function loadStoredMentorMessages(): MentorMessage[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(MENTOR_HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (m): m is MentorMessage =>
          Boolean(m) &&
          typeof m === 'object' &&
          (m.role === 'user' || m.role === 'mentor') &&
          typeof m.id === 'string' &&
          typeof m.content === 'string'
      )
      .slice(-MAX_STORED_MESSAGES);
  } catch {
    return [];
  }
}

function persistMentorMessages(messages: MentorMessage[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      MENTOR_HISTORY_KEY,
      JSON.stringify(messages.slice(-MAX_STORED_MESSAGES))
    );
  } catch {
    // ignore quota errors
  }
}

interface UseMasteryMentorParams {
  snapshot: MentorLearnerSnapshot;
  rules: CurriculumRules;
  latestCodeRef: MutableRefObject<string>;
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

  useEffect(() => {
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

      setIsLoading(true);
      setStreamingText('');
      setStatusText('Reading your current progress...');
      setError(null);
      setLastFailedPrompt(null);

      try {
        const response = await fetch('/api/mentor/stream', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            message: trimmed,
            snapshot: ctxRef.current.snapshot,
            rules: ctxRef.current.rules,
            code: latestCodeRef.current,
            history: priorHistory,
          }),
        });

        if (!response.ok) {
          let errMessage = `AI Mentor request failed (HTTP ${response.status}).`;
          try {
            const data = (await response.json()) as { error?: string };
            if (data?.error) errMessage = data.error;
          } catch {
            // non-JSON response
          }
          throw new Error(errMessage);
        }

        if (!response.body) {
          throw new Error('AI Mentor stream did not return a readable body.');
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        let accumulated = '';
        let finalPayload: ParsedMentorResponse | null = null;
        let streamError: string | null = null;

        const handleEvents = (rawEvents: string[]) => {
          for (const rawPayload of rawEvents) {
            let ev: Record<string, unknown>;
            try {
              const parsedJson = JSON.parse(rawPayload);
              if (!parsedJson || typeof parsedJson !== 'object') continue;
              ev = parsedJson as Record<string, unknown>;
            } catch {
              continue;
            }
            if (ev.type === 'reset') {
              accumulated = '';
              setStreamingText('');
            } else if (ev.type === 'status' && typeof ev.message === 'string') {
              setStatusText(ev.message);
            } else if (ev.type === 'chunk' && typeof ev.text === 'string') {
              accumulated += ev.text;
              setStreamingText(cleanMentorStreamingPreview(accumulated));
            } else if (ev.type === 'done' && ev.response && typeof ev.response === 'object') {
              finalPayload = ev.response as ParsedMentorResponse;
            } else if (ev.type === 'error' && typeof ev.error === 'string') {
              streamError = ev.error;
            }
          }
        };

        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          const decoded = decoder.decode(value, { stream: true });
          const extracted = extractSseEvents(buffer + decoded);
          buffer = extracted.remainder;
          handleEvents(extracted.events);
        }

        const trailing = decoder.decode();
        if (trailing || buffer) {
          handleEvents(drainSseRemainder(buffer + trailing));
        }

        if (controller.signal.aborted) return;

        if (streamError) {
          throw new Error(streamError);
        }

        if (!finalPayload) {
          throw new Error('AI Mentor stream ended before completing its guidance.');
        }

        const parsed = finalPayload as ParsedMentorResponse;
        const mentorMsg: MentorMessage = {
          id: `mentor-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          role: 'mentor',
          title: parsed.title,
          content: parsed.content,
          specCitations: parsed.specCitations,
          actions: parsed.actions as MentorAction[],
          followUpPrompts: parsed.followUpPrompts,
          fallback: parsed.fallback,
          createdAt: Date.now(),
        };

        setMessages((prev) => [...prev.slice(-(MAX_STORED_MESSAGES - 1)), mentorMsg]);
        setStreamingText('');
        setStatusText('');
      } catch (err) {
        if (controller.signal.aborted) return;
        const msg =
          err instanceof Error ? err.message : 'Unable to reach AI Mentor right now.';
        setError(msg);
        setLastFailedPrompt(trimmed);
        setStreamingText('');
        setStatusText('');
      } finally {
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
    retryLastPrompt,
  };
}
