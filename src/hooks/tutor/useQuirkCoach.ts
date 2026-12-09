import { useCallback, useEffect, useRef, useState } from 'react';
import type { MutableRefObject } from 'react';
import { buildQuirkCacheKey, simpleHash } from '../../utils/codeCacheKey';
import { isContextDependentQuirk } from '../../utils/specGuard';
import { LruCache } from '../../utils/lruCache';
import { loadLocalAiConfig, streamLocalLlmChat } from '../../utils/ai/localLlmClient';
import { consumeSseStream, createRafTextFlusher } from '../../utils/sseParser';
import {
  buildClientOfflineQuirkFallback,
  fetchTutorWithRetry,
} from '../../utils/tutorClientResilience';
import type {
  ActiveDrillContext,
  ActiveTaskSpecContext,
  CurriculumRules,
  LearnerProgressContext,
  LessonSpec,
  QuirkQAItem,
  RustExecuteResult,
  TutorResponse,
} from '../../types/workbench';

const MAX_CLIENT_QUIRK_CACHE = 40;

export interface AskQuirkOptions {
  threadId?: string;
  threadHistory?: Array<{ question: string; answer: string }>;
}

interface UseQuirkCoachParams {
  activeLesson: LessonSpec;
  rules: CurriculumRules;
  rulesFingerprint: string;
  latestCodeRef: MutableRefObject<string>;
  executeResult: RustExecuteResult | null;
  activeDrill: ActiveDrillContext | null;
  activeTaskSpec: ActiveTaskSpecContext | null;
  learnerProgress: LearnerProgressContext;
  onAddQuirkQA: (lessonId: number, item: QuirkQAItem) => void;
}

export function useQuirkCoach({
  activeLesson,
  rules,
  rulesFingerprint,
  latestCodeRef,
  executeResult,
  activeDrill,
  activeTaskSpec,
  learnerProgress,
  onAddQuirkQA,
}: UseQuirkCoachParams) {
  const [isQuirkLoading, setIsQuirkLoading] = useState<boolean>(false);
  const [quirkStreamingText, setQuirkStreamingText] = useState<string>('');
  const [quirkStatusText, setQuirkStatusText] = useState<string>('');
  const [pendingQuirkQuestion, setPendingQuirkQuestion] = useState<string>('');
  const [quirkError, setQuirkError] = useState<string | null>(null);

  const quirkAbortRef = useRef<AbortController | null>(null);
  const quirkCacheRef = useRef<LruCache<string, TutorResponse> | null>(null);
  if (!quirkCacheRef.current) {
    quirkCacheRef.current = new LruCache({ maxSize: MAX_CLIENT_QUIRK_CACHE });
  }

  const ctxRef = useRef({
    activeLesson,
    rules,
    rulesFingerprint,
    executeResult,
    activeDrill,
    activeTaskSpec,
    learnerProgress,
    onAddQuirkQA,
  });
  ctxRef.current = {
    activeLesson,
    rules,
    rulesFingerprint,
    executeResult,
    activeDrill,
    activeTaskSpec,
    learnerProgress,
    onAddQuirkQA,
  };

  useEffect(() => {
    return () => {
      quirkAbortRef.current?.abort();
    };
  }, []);

  const clearQuirkCache = useCallback(() => {
    quirkCacheRef.current?.clear();
  }, []);

  const abortQuirk = useCallback(() => {
    if (quirkAbortRef.current) {
      quirkAbortRef.current.abort();
      quirkAbortRef.current = null;
    }
    setIsQuirkLoading(false);
    setQuirkStreamingText('');
    setQuirkStatusText('');
    setPendingQuirkQuestion('');
  }, []);

  const askQuirk = useCallback(
    async (question: string, options?: AskQuirkOptions) => {
      const {
        activeLesson: lesson,
        rules: currRules,
        rulesFingerprint: currFingerprint,
        executeResult: execRes,
        activeDrill: drill,
        activeTaskSpec: taskSpec,
        learnerProgress: progress,
        onAddQuirkQA: addQuirkQA,
      } = ctxRef.current;

      const cleanQuestion = question.trim();
      if (cleanQuestion.length < 2) return;

      const rulesHash = simpleHash(currFingerprint);
      const threadTurns = (options?.threadHistory ?? []).slice(-6);
      const threadId =
        options?.threadId || `thread-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const codeForRequest = latestCodeRef.current;
      const stderrForRequest = execRes?.stderr ?? '';
      const stdoutForRequest = execRes?.stdout ?? '';

      const contextDependent = isContextDependentQuirk(cleanQuestion);
      const quirkKey = buildQuirkCacheKey({
        lessonId: lesson.id,
        question: cleanQuestion,
        code: codeForRequest,
        compilerStderr: stderrForRequest,
        rulesHash,
        contextDependent,
        historyLength: threadTurns.length,
      });

      if (quirkKey) {
        const cachedQuirk = quirkCacheRef.current?.get(quirkKey);
        if (cachedQuirk) {
          quirkAbortRef.current?.abort();
          quirkAbortRef.current = null;
          setIsQuirkLoading(false);
          setQuirkStreamingText('');
          setQuirkStatusText('');
          setPendingQuirkQuestion('');
          setQuirkError(null);
          addQuirkQA(lesson.id, {
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            threadId,
            question: cleanQuestion,
            title: cachedQuirk.title,
            answer: cachedQuirk.explanation,
            specCitations: cachedQuirk.specCitations,
            hints: cachedQuirk.hints,
            followUpSuggestions: cachedQuirk.followUpSuggestions,
            compilerVerified: cachedQuirk.compilerVerified,
            fallback: cachedQuirk.fallback,
            createdAt: Date.now(),
          });
          return;
        }
      }

      quirkAbortRef.current?.abort();
      const controller = new AbortController();
      quirkAbortRef.current = controller;

      const streamFlusher = createRafTextFlusher(setQuirkStreamingText);

      setIsQuirkLoading(true);
      setQuirkError(null);
      streamFlusher.flushNow('');
      setQuirkStatusText('');
      setPendingQuirkQuestion(cleanQuestion);

      const deliverOfflineQuirkFallback = () => {
        const offlineQuirk = buildClientOfflineQuirkFallback(lesson, cleanQuestion, codeForRequest);
        addQuirkQA(lesson.id, {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          threadId,
          question: cleanQuestion,
          title: offlineQuirk.title,
          answer: offlineQuirk.explanation,
          specCitations: offlineQuirk.specCitations,
          hints: offlineQuirk.hints,
          followUpSuggestions: offlineQuirk.followUpSuggestions,
          compilerVerified: offlineQuirk.compilerVerified,
          fallback: true,
          createdAt: Date.now(),
        });
      };

      try {
        // Try user's $0 local Ollama/LM Studio model first for Rust quirk Q&A
        const aiCfg = loadLocalAiConfig();
        if (aiCfg.mode === 'offline') {
          deliverOfflineQuirkFallback();
          return;
        }
        if (aiCfg.mode === 'local' || aiCfg.mode === 'auto') {
          setQuirkStatusText(`Answering with local ${aiCfg.model} ($0)...`);
          const localRes = await streamLocalLlmChat({
            config: aiCfg,
            signal: controller.signal,
            messages: [
              {
                role: 'system',
                content:
                  'You are a concise Rust Reference tutor. Answer the learner question in 2-4 crisp sentences grounded in Rust semantics, mentioning the key edge case or trap.',
              },
              {
                role: 'user',
                content: `Lesson ${lesson.id} (${lesson.title}): ${cleanQuestion}${codeForRequest ? `\n\nActive code:\n\`\`\`rust\n${codeForRequest.slice(0, 1500)}\n\`\`\`` : ''}`,
              },
            ],
            onToken: (visible) => streamFlusher.flushNow(visible),
          });
          if (localRes.ok) {
            addQuirkQA(lesson.id, {
              id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
              threadId,
              question: cleanQuestion,
              title: `Local Rust Reference (${aiCfg.model})`,
              answer: localRes.text,
              specCitations: [...lesson.sections.slice(0, 2), `Local · ${aiCfg.model} ($0)`],
              hints: [],
              followUpSuggestions: [],
              compilerVerified: false,
              fallback: false,
              createdAt: Date.now(),
            });
            streamFlusher.flushNow('');
            setQuirkStatusText('');
            return;
          }
          if (aiCfg.mode === 'local') {
            deliverOfflineQuirkFallback();
            return;
          }
        }

        const response = await fetchTutorWithRetry(
          '/api/tutor/stream',
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream' },
            signal: controller.signal,
            body: JSON.stringify({
              mode: 'ask-quirk',
              lessonId: lesson.id,
              code: codeForRequest,
              compilerStderr: stderrForRequest,
              compilerStdout: stdoutForRequest,
              activeDrill: drill,
              activeTask: taskSpec,
              userQuestion: cleanQuestion,
              quirkHistory: threadTurns,
              learnerProgress: progress,
              rules: currRules,
            }),
          },
          'text/event-stream',
          {
            onWakingRetry: ({ reason }) => setQuirkStatusText(reason),
          }
        );

        const contentType = response.headers.get('content-type') ?? '';
        if (!response.ok || !contentType.includes('text/event-stream') || !response.body) {
          if (
            response.status >= 400 &&
            response.status < 500 &&
            contentType.includes('application/json')
          ) {
            const errJson = (await response.json().catch(() => ({}))) as { error?: string };
            setQuirkError(errJson.error || `AI Coding Coach returned HTTP ${response.status}.`);
          } else {
            deliverOfflineQuirkFallback();
          }
          return;
        }

        let accumulated = '';
        const streamState: {
          finalResponse: TutorResponse | null;
          streamError: string | null;
          reconnecting: boolean;
        } = {
          finalResponse: null,
          streamError: null,
          reconnecting: false,
        };

        const handleQuirkPayload = (payloadStr: string): boolean => {
          try {
            const payload = JSON.parse(payloadStr) as {
              type: 'status' | 'reset' | 'chunk' | 'done' | 'error' | 'reconnect';
              message?: string;
              text?: string;
              response?: TutorResponse;
              error?: string;
            };
            if (payload.type === 'reconnect') {
              streamState.reconnecting = true;
              return true;
            }
            if (payload.type === 'status' && payload.message) {
              setQuirkStatusText(payload.message);
            } else if (payload.type === 'reset') {
              accumulated = '';
              streamFlusher.flushNow('');
            } else if (payload.type === 'chunk' && payload.text) {
              accumulated += payload.text;
              streamFlusher.schedule(accumulated);
            } else if (payload.type === 'done' && payload.response) {
              streamState.finalResponse = payload.response;
            } else if (payload.type === 'error' && payload.error) {
              streamState.streamError = payload.error;
              return true;
            }
          } catch {
            // ignore partial JSON chunks
          }
          return false;
        };

        await consumeSseStream({
          body: response.body,
          signal: controller.signal,
          onFrame: (payloadStr) => {
            if (handleQuirkPayload(payloadStr)) {
              if (streamState.streamError) {
                setQuirkError(streamState.streamError);
              }
              return true;
            }
            return false;
          },
        });
        if (streamState.streamError) return;

        if (controller.signal.aborted) return;
        const finalResponse = streamState.finalResponse;
        if (finalResponse) {
          if (quirkKey && !finalResponse.fallback) {
            quirkCacheRef.current?.set(quirkKey, finalResponse);
          }
          addQuirkQA(lesson.id, {
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            threadId,
            question: cleanQuestion,
            title: finalResponse.title,
            answer: finalResponse.explanation,
            specCitations: finalResponse.specCitations,
            hints: finalResponse.hints,
            followUpSuggestions: finalResponse.followUpSuggestions,
            compilerVerified: finalResponse.compilerVerified,
            fallback: finalResponse.fallback,
            createdAt: Date.now(),
          });
        } else if (accumulated.trim()) {
          addQuirkQA(lesson.id, {
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            threadId,
            question: cleanQuestion,
            title: 'Rust Quirk Explained',
            answer: accumulated.trim(),
            specCitations: lesson.sections,
            hints: [],
            createdAt: Date.now(),
          });
        } else if (streamState.reconnecting) {
          deliverOfflineQuirkFallback();
        }
      } catch {
        if (controller.signal.aborted) return;
        deliverOfflineQuirkFallback();
      } finally {
        streamFlusher.cancel();
        if (!controller.signal.aborted) {
          setIsQuirkLoading(false);
          setQuirkStreamingText('');
          setQuirkStatusText('');
          setPendingQuirkQuestion('');
        }
      }
    },
    [latestCodeRef]
  );

  return {
    isQuirkLoading,
    quirkStreamingText,
    quirkStatusText,
    pendingQuirkQuestion,
    quirkError,
    setQuirkError,
    askQuirk,
    abortQuirk,
    clearQuirkCache,
  };
}
