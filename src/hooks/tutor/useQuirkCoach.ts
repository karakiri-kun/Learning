import { useCallback, useRef, useState } from 'react';
import type { MutableRefObject } from 'react';
import {
  formatLocalAiCitation,
  formatLocalAiProviderLabel,
  useLocalAiStream,
} from '../ai/useLocalAiStream';
import { buildQuirkCacheKey, simpleHash } from '../../utils/codeCacheKey';
import { isContextDependentQuirk } from '../../utils/specGuard';
import { LruCache } from '../../utils/lruCache';
import { createRafTextFlusher } from '../../utils/sseParser';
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

  const { abort: abortStream, beginRequest, finishRequest, runStream } = useLocalAiStream();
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

  const clearQuirkCache = useCallback(() => {
    quirkCacheRef.current?.clear();
  }, []);

  const abortQuirk = useCallback(() => {
    abortStream();
    setIsQuirkLoading(false);
    setQuirkStreamingText('');
    setQuirkStatusText('');
    setPendingQuirkQuestion('');
  }, [abortStream]);

  const askQuirk = useCallback(
    async (question: string, options?: AskQuirkOptions) => {
      const {
        activeLesson: lesson,
        rulesFingerprint: currFingerprint,
        executeResult: execRes,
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
          abortStream();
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

      const controller = beginRequest();

      const streamFlusher = createRafTextFlusher(setQuirkStreamingText);

      setIsQuirkLoading(true);
      setQuirkError(null);
      streamFlusher.flushNow('');
      setQuirkStatusText('');
      setPendingQuirkQuestion(cleanQuestion);

      const deliverOfflineQuirkFallback = async () => {
        const { buildClientOfflineQuirkFallback } = await import(
          '../../utils/tutorClientResilience'
        );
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
        // Local-first $0 Ollama/LM Studio or Browser WebGPU model → instant deterministic offline reference
        const localRes = await runStream({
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
          connectingLabel: (cfg) => `Answering with ${formatLocalAiProviderLabel(cfg)} ($0)...`,
          streamingLabel: (cfg) => `Answering with ${formatLocalAiProviderLabel(cfg)} ($0)...`,
          onStatus: (status) => setQuirkStatusText(status),
          onToken: (visible) => streamFlusher.flushNow(visible),
        });
        if (localRes.ok) {
          const localResponse: TutorResponse = {
            mode: 'ask-quirk',
            title:
              localRes.config.mode === 'webgpu'
                ? 'Browser WebGPU Rust Reference (Gemma 4 E2B)'
                : `Local Rust Reference (${localRes.config.model})`,
            explanation: localRes.text,
            specCitations: [...lesson.sections.slice(0, 2), formatLocalAiCitation(localRes.config)],
            hints: [],
            followUpSuggestions: [],
            compilerVerified: false,
            fallback: false,
          };
          if (quirkKey) {
            quirkCacheRef.current?.set(quirkKey, localResponse);
          }
          addQuirkQA(lesson.id, {
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            threadId,
            question: cleanQuestion,
            title: localResponse.title,
            answer: localResponse.explanation,
            specCitations: localResponse.specCitations,
            hints: localResponse.hints,
            followUpSuggestions: localResponse.followUpSuggestions,
            compilerVerified: localResponse.compilerVerified,
            fallback: localResponse.fallback,
            createdAt: Date.now(),
          });
          streamFlusher.flushNow('');
          setQuirkStatusText('');
          return;
        }
        if (localRes.aborted) return;
        await deliverOfflineQuirkFallback();
      } catch {
        if (controller.signal.aborted) return;
        await deliverOfflineQuirkFallback();
      } finally {
        streamFlusher.cancel();
        finishRequest(controller);
        if (!controller.signal.aborted) {
          setIsQuirkLoading(false);
          setQuirkStreamingText('');
          setQuirkStatusText('');
          setPendingQuirkQuestion('');
        }
      }
    },
    [abortStream, beginRequest, finishRequest, latestCodeRef, runStream]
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
