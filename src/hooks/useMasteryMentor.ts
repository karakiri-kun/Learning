import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { MutableRefObject } from 'react';
import type { LocalChatMessage } from '../utils/ai/localLlmClient';
import { getAiLanguageDirective } from '../utils/i18n';
import { createRafTextFlusher } from '../utils/sseParser';
import {
  normalizeMentorCitations,
  sanitizeStoredMentorMessages,
  stripTransientMentorAttachments,
} from '../utils/mentorHistorySanitizer';
import type {
  MentorAction,
  MentorImageAttachmentMeta,
  MentorLearnerSnapshot,
  MentorMessage,
  ParsedMentorResponse,
} from '../utils/mentorEngine';
import type { CurriculumRules } from '../types/workbench';

export interface MentorImageAttachmentInput {
  readonly dataUrl: string;
  readonly label: string;
  readonly width: number;
  readonly height: number;
  readonly byteSize: number;
}

const DEFAULT_VISION_PROMPT =
  'Please inspect this attached image step-by-step and guide me.';
const VISION_SOCRATIC_INSTRUCTION =
  'Inspect the attached image step-by-step; pinpoint the exact line or step where reasoning drifts without giving away the full answer.';

const MENTOR_HISTORY_KEY = 'rbw.mentorHistory.v1';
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
    const trimmed = stripTransientMentorAttachments(messages.slice(-MAX_STORED_MESSAGES));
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
  snapshot: MentorLearnerSnapshot | null;
  buildSnapshotWithEngine?: (mod: typeof import('../utils/mentorEngine')) => MentorLearnerSnapshot;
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
    ...(parsed.toolBadges && parsed.toolBadges.length > 0 ? { toolBadges: parsed.toolBadges } : {}),
    actions: parsed.actions as MentorAction[],
    followUpPrompts: parsed.followUpPrompts,
    fallback: parsed.fallback,
    createdAt: Date.now(),
  };
}

function inferCourseIdFromPrompt(prompt: string): string {
  const match = prompt.match(/^\[Course:\s*([^\]|·]+)/i);
  if (!match) return 'rust';
  const raw = match[1].trim().toLowerCase();
  if (raw.includes('prob')) return 'probability';
  if (raw.includes('ieee')) return 'ieee754';
  if (raw.includes('signal')) return 'signals-systems';
  if (raw.includes('linear')) return 'linear-algebra';
  if (raw.includes('micro')) return 'microprocessor';
  if (raw.includes('german')) return 'german-reading';
  if (raw.includes('eng')) return 'engineering-math';
  return 'rust';
}

const RESOLVED_MISTAKE_RE =
  /\b(got it|makes sense|fixed it|i see now|understood|solved it|that worked|oh!|aha)\b/i;

export function useMasteryMentor({
  snapshot,
  buildSnapshotWithEngine,
  rules,
}: UseMasteryMentorParams) {
  const [messages, setMessages] = useState<MentorMessage[]>(() => loadStoredMentorMessages());
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [streamingText, setStreamingText] = useState<string>('');
  const [statusText, setStatusText] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [lastFailedPrompt, setLastFailedPrompt] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const ctxRef = useRef({ snapshot, buildSnapshotWithEngine, rules, messages });
  ctxRef.current = { snapshot, buildSnapshotWithEngine, rules, messages };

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
    async (
      rawText: string,
      options?: { isRetry?: boolean; attachment?: MentorImageAttachmentInput | null }
    ) => {
      const attachment = options?.attachment ?? null;
      const rawTrimmed = rawText.trim();
      const trimmed =
        rawTrimmed.length >= 2
          ? rawTrimmed
          : attachment
            ? DEFAULT_VISION_PROMPT
            : '';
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
      const priorHistory = historyBase.slice(-8).map((m) => ({
        role: m.role,
        content: m.attachment
          ? `[Attached image: ${m.attachment.label}] ${m.content}`
          : m.content,
      }));

      if (!reuseTrailingUserBubble) {
        const attachmentMeta: MentorImageAttachmentMeta | undefined = attachment
          ? {
              label: attachment.label,
              width: attachment.width,
              height: attachment.height,
              byteSize: attachment.byteSize,
            }
          : undefined;
        const userMsg: MentorMessage = {
          id: `user-${now}-${Math.random().toString(36).slice(2, 6)}`,
          role: 'user',
          content: trimmed,
          ...(attachmentMeta ? { attachment: attachmentMeta } : {}),
          ...(attachment ? { transientImageDataUrl: attachment.dataUrl } : {}),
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

      const deliverLocalFallback = async () => {
        const [mentorMod, mathFallback] = await Promise.all([
          import('../utils/mentorEngine'),
          import('../utils/mentor/mathMentorFallback')
            .then((mod) => mod.buildMathCourseMentorFallback(trimmed))
            .catch(() => null),
        ]);
        const activeSnapshot =
          ctxRef.current.snapshot ?? ctxRef.current.buildSnapshotWithEngine?.(mentorMod);
        if (!activeSnapshot) {
          streamFlusher.flushNow('');
          setStatusText('');
          return;
        }
        const fallback = mentorMod.buildDeterministicMentorFallback(
          activeSnapshot,
          trimmed,
          mathFallback
        );
        const mentorMsg = toMentorMessage(fallback);
        setMessages((prev) => [...prev.slice(-(MAX_STORED_MESSAGES - 1)), mentorMsg]);
        streamFlusher.flushNow('');
        setStatusText('');
      };

      const tryLocalLlmStream = async (): Promise<boolean> => {
        const [{ loadLocalAiConfig, requestLocalLlmWithTools, streamLocalLlmChat }, toolsMod, memMod] =
          await Promise.all([
            import('../utils/ai/localLlmClient'),
            import('../utils/ai/mentorTools'),
            import('../utils/mentor/mentorMemoryStore'),
          ]);
        const aiCfg = loadLocalAiConfig();
        if (aiCfg.mode === 'offline') return false;
        const isWebGpu = aiCfg.mode === 'webgpu';
        setStatusText(
          isWebGpu
            ? 'Connecting to Browser WebGPU (Gemma 4 E2B)...'
            : `Connecting to local ${aiCfg.model}...`
        );

        const courseId = inferCourseIdFromPrompt(trimmed);
        const memories = await memMod.retrieveHybridMentorMemories(trimmed, courseId, 3).catch(() => []);
        const memoryBlock =
          memories.length > 0
            ? `Relevant learner memories from prior sessions:\n${memories
                .map((m) => `- [${m.topicTag}] ${m.summary}`)
                .join('\n')}`
            : '';

        const systemPrompt = [
          'You are a concise, Socratic STEM & Rust mastery coach.',
          'Never spoil the final numeric answer unprompted; explain intuition in 2-4 crisp sentences using inline LaTeX ($...$) for math, highlight the #1 exam trap, and ask 1 short guiding question.',
          'If asked for a 3-question recap, ask ONE question at a time and wait for the student’s reply. Reply in the student’s language (English or Bahasa Indonesia).',
          'Use your verification tools (`verify_math_expression`, `check_rust_snippet`, `inspect_learner_weaknesses`, `schedule_review_block`) whenever checking calculations, Rust code, weak FSRS topics, or proposing a study block.',
          ...(memoryBlock ? [memoryBlock] : []),
          ...(attachment ? [VISION_SOCRATIC_INSTRUCTION] : []),
        ].join('\n') + getAiLanguageDirective();

        const userContent: LocalChatMessage['content'] = attachment
          ? [
              { type: 'text', text: trimmed },
              { type: 'image_url', image_url: { url: attachment.dataUrl } },
            ]
          : trimmed;
        const localMessages: LocalChatMessage[] = [
          { role: 'system', content: systemPrompt },
          ...priorHistory.slice(-6).map((m) => ({
            role: (m.role === 'mentor' ? 'assistant' : 'user') as 'user' | 'assistant',
            content: m.content,
          })),
          { role: 'user', content: userContent },
        ];

        let finalText = '';
        let toolBadges: string[] = [];
        let toolActions: MentorAction[] = [];

        const toolResult = isWebGpu
          ? { ok: false as const, error: 'WebGPU uses direct streaming.', fallbackToStream: true }
          : await requestLocalLlmWithTools({
              config: aiCfg,
              messages: localMessages,
              tools: toolsMod.MENTOR_TOOL_DEFINITIONS,
              maxRounds: 2,
              signal: controller.signal,
              onToolStart: (toolName) => {
                setStatusText(`Running ${toolName.replace(/_/g, ' ')}...`);
              },
              executeTool: (name, args) =>
                toolsMod.executeMentorTool(name, args, { signal: controller.signal }),
            });

        if (toolResult.ok) {
          finalText = toolResult.text;
          toolBadges = toolsMod.buildToolVerificationBadges(toolResult.toolTraces);
          toolActions = toolsMod.buildToolMentorActions(toolResult.toolTraces);
        } else if (toolResult.fallbackToStream) {
          const streamed = await streamLocalLlmChat({
            config: aiCfg,
            messages: localMessages,
            signal: controller.signal,
            onThinking: () => {
              setStatusText(
                isWebGpu
                  ? 'Thinking with Browser WebGPU (Gemma 4 E2B)...'
                  : `Thinking with local ${aiCfg.model}...`
              );
            },
            onToken: (visible) => {
              setStatusText(
                isWebGpu
                  ? 'Streaming from Browser WebGPU (Gemma 4 E2B)...'
                  : `Streaming from local ${aiCfg.model}...`
              );
              streamFlusher.flushNow(visible);
            },
          });
          if (!streamed.ok) return false;
          finalText = streamed.text;
        } else {
          return false;
        }

        const localMsg = toMentorMessage({
          title: isWebGpu ? 'Browser WebGPU Coach (Gemma 4 E2B)' : `Local Coach (${aiCfg.model})`,
          content: finalText,
          specCitations: [isWebGpu ? 'WebGPU · Gemma 4 E2B ($0)' : `Local · ${aiCfg.model} ($0)`],
          toolBadges,
          actions: toolActions,
          followUpPrompts: [],
          fallback: false,
        });
        setMessages((prev) => [...prev.slice(-(MAX_STORED_MESSAGES - 1)), localMsg]);
        streamFlusher.flushNow('');
        setStatusText('');

        if (RESOLVED_MISTAKE_RE.test(trimmed)) {
          const distilled = memMod.distillMentorInsight(finalText);
          if (distilled.length >= 12) {
            const saved = memMod.saveMentorMemory({
              courseId,
              topicTag: ctxRef.current.snapshot?.activeLessonTitle?.slice(0, 32) || courseId,
              summary: distilled,
            });
            void memMod.saveCloudMentorMemory(saved).catch(() => {});
          }
        }
        return true;
      };

      try {
        const servedLocally = await tryLocalLlmStream();
        if (servedLocally) return;
        await deliverLocalFallback();
      } catch (err) {
        if (controller.signal.aborted) return;
        const msg = err instanceof Error ? err.message : '';
        if (
          /failed to fetch|networkerror|load failed|timeout|abort/i.test(msg) ||
          !msg
        ) {
          await deliverLocalFallback();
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
    []
  );

  const retryLastPrompt = useCallback(() => {
    if (!lastFailedPrompt) return;
    void sendMessage(lastFailedPrompt, { isRetry: true });
  }, [lastFailedPrompt, sendMessage]);

  return useMemo(
    () => ({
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
    }),
    [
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
    ]
  );
}
