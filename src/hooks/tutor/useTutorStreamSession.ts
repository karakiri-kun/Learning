import { useCallback, useRef, useState } from 'react';
import type { MutableRefObject } from 'react';
import {
  buildCheckCodeCacheKey,
  buildExplainCacheKey,
  simpleHash,
} from '../../utils/codeCacheKey';
import { LruCache } from '../../utils/lruCache';
import { executeRustWithFallback } from '../../utils/rustExecuteClient';
import { createRafTextFlusher } from '../../utils/sseParser';
import type {
  ActiveDrillContext,
  ActiveTaskSpecContext,
  CurriculumRules,
  LearnerProgressContext,
  LessonSpec,
  RustExecuteResult,
  TutorMode,
  TutorResponse,
} from '../../types/workbench';

const MAX_CLIENT_EXPLAIN_CACHE = 40;
const MAX_CLIENT_CHECK_CACHE = 40;

export interface CheckCodeOverride {
  code: string;
  execResult: RustExecuteResult;
  activeDrill?: ActiveDrillContext | null;
}

export interface TutorStreamSessionContextSnapshot {
  activeLesson: LessonSpec;
  rules: CurriculumRules;
  rulesFingerprint: string;
  executeResult: RustExecuteResult | null;
  lastCompiledCode: string | null;
  isOutputStale: boolean;
  activeDrill: ActiveDrillContext | null;
  activeTaskSpec: ActiveTaskSpecContext | null;
  learnerProgress: LearnerProgressContext;
  onDrillPassed?: (drill: ActiveDrillContext, codeChecked: string) => void;
  onExecStreamEvent: (codeRan: string, result: RustExecuteResult) => void;
}

export function useTutorStreamSession(params: {
  ctxRef: MutableRefObject<TutorStreamSessionContextSnapshot>;
  latestCodeRef: MutableRefObject<string>;
  tutorAbortRef: MutableRefObject<AbortController | null>;
  setIsTutorLoading: (loading: boolean) => void;
  setTutorLoadingMode: (mode: TutorMode | null) => void;
  setTutorStatusText: (text: string) => void;
  setTutorError: (err: string | null) => void;
}) {
  const {
    ctxRef,
    latestCodeRef,
    tutorAbortRef,
    setIsTutorLoading,
    setTutorLoadingMode,
    setTutorStatusText,
    setTutorError,
  } = params;

  const [streamingText, setStreamingText] = useState<string>('');
  const [errorExplanation, setErrorExplanation] = useState<TutorResponse | null>(null);
  const [drillCheckResult, setDrillCheckResult] = useState<TutorResponse | null>(null);

  const explainCacheRef = useRef<LruCache<string, TutorResponse> | null>(null);
  if (!explainCacheRef.current) {
    explainCacheRef.current = new LruCache({ maxSize: MAX_CLIENT_EXPLAIN_CACHE });
  }
  const checkCodeCacheRef = useRef<LruCache<string, TutorResponse> | null>(null);
  if (!checkCodeCacheRef.current) {
    checkCodeCacheRef.current = new LruCache({ maxSize: MAX_CLIENT_CHECK_CACHE });
  }

  const clearStreamCaches = useCallback(() => {
    explainCacheRef.current?.clear();
    checkCodeCacheRef.current?.clear();
  }, []);

  /**
   * Streaming coach channel for `explain-error` and `check-code`.
   * Stores `check-code` verdicts in dedicated `drillCheckResult` (never overwriting active drill prompt/starterCode!).
   */
  const callTutorStream = useCallback(
    async (mode: 'explain-error' | 'check-code', override?: CheckCodeOverride) => {
      const {
        activeLesson: lesson,
        rulesFingerprint: currFingerprint,
        executeResult: stateExecRes,
        lastCompiledCode: lastCode,
        isOutputStale: stale,
        activeDrill: stateDrill,
        activeTaskSpec: taskSpec,
        onDrillPassed: notifyDrillPassed,
        onExecStreamEvent: onExecEvent,
      } = ctxRef.current;

      const rulesHash = simpleHash(currFingerprint);
      const execRes = override?.execResult ?? stateExecRes;
      const drill = override?.activeDrill !== undefined ? override.activeDrill : stateDrill;

      const codeForRequest =
        override?.code ??
        (mode === 'explain-error' && lastCode !== null ? lastCode : latestCodeRef.current);
      const stderrForRequest = execRes?.stderr ?? '';
      const stdoutForRequest = execRes?.stdout ?? '';
      const needsCompile = mode === 'check-code' && !override && (!execRes || stale);

      // 0 ms client cache hit for identical explain-error requests
      const explainKey =
        mode === 'explain-error'
          ? buildExplainCacheKey({
              lessonId: lesson.id,
              code: codeForRequest,
              compilerStderr: stderrForRequest,
              rulesHash,
            })
          : null;

      if (explainKey) {
        const cached = explainCacheRef.current?.get(explainKey);
        if (cached) {
          tutorAbortRef.current?.abort();
          tutorAbortRef.current = null;
          setIsTutorLoading(false);
          setTutorLoadingMode(null);
          setStreamingText('');
          setTutorStatusText('');
          setTutorError(null);
          setErrorExplanation(cached);
          return;
        }
      }

      // 0 ms client cache hit for identical check-code requests when we already have fresh compiler output
      const targetSpecId = taskSpec
        ? `task:${taskSpec.id}`
        : drill
          ? `drill:${drill.mode}:${drill.title}:${(drill.requirements ?? []).join('|')}:${drill.verificationHarness?.signature ?? ''}`
          : `lesson:${lesson.id}`;

      const checkKey =
        mode === 'check-code' && !needsCompile && execRes
          ? buildCheckCodeCacheKey({
              lessonId: lesson.id,
              code: codeForRequest,
              compilerStdout: stdoutForRequest,
              compilerStderr: stderrForRequest,
              rulesHash,
              targetSpecId,
            })
          : null;

      if (checkKey) {
        const cachedCheck = checkCodeCacheRef.current?.get(checkKey);
        if (cachedCheck) {
          tutorAbortRef.current?.abort();
          tutorAbortRef.current = null;
          setIsTutorLoading(false);
          setTutorLoadingMode(null);
          setStreamingText('');
          setTutorStatusText('');
          setTutorError(null);
          setDrillCheckResult(cachedCheck);
          if (cachedCheck.verdict === 'pass' && drill) {
            notifyDrillPassed?.(drill, codeForRequest);
          }
          return;
        }
      }

      tutorAbortRef.current?.abort();
      const controller = new AbortController();
      tutorAbortRef.current = controller;

      const streamFlusher = createRafTextFlusher(setStreamingText);

      setIsTutorLoading(true);
      setTutorLoadingMode(mode);
      setTutorError(null);
      streamFlusher.flushNow('');
      setTutorStatusText('');

      try {
        // Local-first $0 Ollama/LM Studio model → instant deterministic offline fallback
        if (mode === 'explain-error') {
          const { loadLocalAiConfig, streamLocalLlmChat } = await import(
            '../../utils/ai/localLlmClient'
          );
          const aiCfg = loadLocalAiConfig();
          if (aiCfg.mode === 'local') {
            setTutorStatusText(`Explaining error with local ${aiCfg.model} ($0)...`);
            const localRes = await streamLocalLlmChat({
              config: aiCfg,
              signal: controller.signal,
              messages: [
                {
                  role: 'system',
                  content:
                    'You are a concise Rust compiler tutor. Explain why rustc rejected the code in 2-4 crisp sentences and give 1 concrete fix without rewriting the entire file.',
                },
                {
                  role: 'user',
                  content: `Lesson ${lesson.id} (${lesson.title})\n\nCode:\n\`\`\`rust\n${codeForRequest.slice(0, 2500)}\n\`\`\`\n\nCompiler stderr:\n${stderrForRequest.slice(0, 1500)}`,
                },
              ],
              onThinking: () => {
                setTutorStatusText(`Thinking with local ${aiCfg.model}...`);
              },
              onToken: (visible) => {
                setTutorStatusText(`Explaining error with local ${aiCfg.model} ($0)...`);
                streamFlusher.flushNow(visible);
              },
            });
            if (localRes.ok) {
              const localExplanation: TutorResponse = {
                mode: 'explain-error',
                title: `Local Rust Coach (${aiCfg.model})`,
                explanation: localRes.text,
                specCitations: [...lesson.sections.slice(0, 2), `Local · ${aiCfg.model} ($0)`],
                hints: [],
                fallback: false,
              };
              if (explainKey) {
                explainCacheRef.current?.set(explainKey, localExplanation);
              }
              setErrorExplanation(localExplanation);
              streamFlusher.flushNow('');
              setTutorStatusText('');
              return;
            }
          }
          const { buildClientOfflineExplainFallback } = await import(
            '../../utils/tutorClientResilience'
          );
          setErrorExplanation(buildClientOfflineExplainFallback(lesson, stderrForRequest));
          return;
        }

        // Compile with lean Rust proxy first when output is missing or stale
        let effectiveExecRes = execRes;
        if (needsCompile) {
          setTutorStatusText('Compiling with rustc...');
          const freshExec = await executeRustWithFallback(codeForRequest, controller.signal);
          if (controller.signal.aborted) return;
          effectiveExecRes = freshExec;
          onExecEvent(codeForRequest, freshExec);
        }

        const { buildClientOfflineCheckCodeFallback } = await import(
          '../../utils/tutorClientResilience'
        );
        const offlineCheck = buildClientOfflineCheckCodeFallback({
          lesson,
          code: codeForRequest,
          activeTask: taskSpec,
          activeDrill: drill,
          executeResult: effectiveExecRes,
        });
        const finalCheckKey = buildCheckCodeCacheKey({
          lessonId: lesson.id,
          code: codeForRequest,
          compilerStdout: effectiveExecRes?.stdout ?? stdoutForRequest,
          compilerStderr: effectiveExecRes?.stderr ?? stderrForRequest,
          rulesHash,
          targetSpecId,
        });
        if (!offlineCheck.fallback) {
          checkCodeCacheRef.current?.set(finalCheckKey, offlineCheck);
        }
        setDrillCheckResult(offlineCheck);
        if (offlineCheck.verdict === 'pass' && drill) {
          notifyDrillPassed?.(drill, codeForRequest);
        }
      } catch {
        if (controller.signal.aborted) return;
        if (mode === 'explain-error') {
          const { buildClientOfflineExplainFallback } = await import(
            '../../utils/tutorClientResilience'
          );
          setErrorExplanation(buildClientOfflineExplainFallback(lesson, stderrForRequest));
        } else {
          const { buildClientOfflineCheckCodeFallback } = await import(
            '../../utils/tutorClientResilience'
          );
          const offlineCheck = buildClientOfflineCheckCodeFallback({
            lesson,
            code: codeForRequest,
            activeTask: taskSpec,
            activeDrill: drill,
            executeResult: execRes,
          });
          setDrillCheckResult(offlineCheck);
          if (offlineCheck.verdict === 'pass' && drill) {
            notifyDrillPassed?.(drill, codeForRequest);
          }
        }
      } finally {
        streamFlusher.cancel();
        if (!controller.signal.aborted) {
          setIsTutorLoading(false);
          setTutorLoadingMode(null);
          setStreamingText('');
          setTutorStatusText('');
        }
      }
    },
    [
      ctxRef,
      latestCodeRef,
      setIsTutorLoading,
      setTutorError,
      setTutorLoadingMode,
      setTutorStatusText,
      tutorAbortRef,
    ]
  );

  return {
    streamingText,
    setStreamingText,
    errorExplanation,
    setErrorExplanation,
    drillCheckResult,
    setDrillCheckResult,
    callTutorStream,
    clearStreamCaches,
  };
}
