import { useCallback, useRef, useState } from 'react';
import type { MutableRefObject } from 'react';
import {
  buildCheckCodeCacheKey,
  buildExplainCacheKey,
  simpleHash,
} from '../../utils/codeCacheKey';
import { LruCache } from '../../utils/lruCache';
import { loadLocalAiConfig, streamLocalLlmChat } from '../../utils/ai/localLlmClient';
import { consumeSseStream, createRafTextFlusher } from '../../utils/sseParser';
import {
  buildClientOfflineCheckCodeFallback,
  buildClientOfflineExplainFallback,
  fetchTutorWithRetry,
} from '../../utils/tutorClientResilience';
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
        rules: currRules,
        rulesFingerprint: currFingerprint,
        executeResult: stateExecRes,
        lastCompiledCode: lastCode,
        isOutputStale: stale,
        activeDrill: stateDrill,
        activeTaskSpec: taskSpec,
        learnerProgress: progress,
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
        // Try user's $0 local Ollama/LM Studio model first for Rust error explanations
        const aiCfg = loadLocalAiConfig();
        if (mode === 'explain-error' && (aiCfg.mode === 'local' || aiCfg.mode === 'auto')) {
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
            onToken: (visible) => streamFlusher.flushNow(visible),
          });
          if (localRes.ok) {
            setErrorExplanation({
              mode: 'explain-error',
              title: `Local Rust Coach (${aiCfg.model})`,
              explanation: localRes.text,
              specCitations: [...lesson.sections.slice(0, 2), `Local · ${aiCfg.model} ($0)`],
              hints: [],
              fallback: false,
            });
            streamFlusher.flushNow('');
            setTutorStatusText('');
            return;
          }
          if (aiCfg.mode === 'local') {
            setErrorExplanation(buildClientOfflineExplainFallback(lesson, stderrForRequest));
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
              mode,
              lessonId: lesson.id,
              code: codeForRequest,
              compilerStderr: needsCompile ? '' : stderrForRequest,
              compilerStdout: needsCompile ? '' : stdoutForRequest,
              compiledCleanly: needsCompile ? undefined : execRes?.success,
              needsCompile,
              activeDrill: mode === 'check-code' ? drill : null,
              activeTask: taskSpec,
              learnerProgress: progress,
              rules: currRules,
            }),
          },
          'text/event-stream',
          {
            onWakingRetry: ({ reason }) => setTutorStatusText(reason),
          }
        );

        const contentType = response.headers.get('content-type') ?? '';
        if (!response.ok || !contentType.includes('text/event-stream') || !response.body) {
          if (contentType.includes('application/json')) {
            const errJson = (await response.json().catch(() => ({}))) as { error?: string };
            setTutorError(errJson.error || `AI Coding Coach returned HTTP ${response.status}.`);
            return;
          }
          const offlineFallback =
            mode === 'explain-error'
              ? buildClientOfflineExplainFallback(lesson, stderrForRequest)
              : buildClientOfflineCheckCodeFallback({
                  lesson,
                  code: codeForRequest,
                  activeTask: taskSpec,
                  activeDrill: drill,
                  executeResult: execRes,
                });
          if (offlineFallback) {
            if (mode === 'explain-error') setErrorExplanation(offlineFallback);
            else {
              setDrillCheckResult(offlineFallback);
              if (offlineFallback.verdict === 'pass' && drill) {
                notifyDrillPassed?.(drill, codeForRequest);
              }
            }
            return;
          }
          setTutorError(
            'The backend AI Coach service is temporarily waking up. Please retry in a moment.'
          );
          return;
        }

        let accumulated = '';
        const streamState: {
          finalResponse: TutorResponse | null;
          freshExecFromStream: RustExecuteResult | null;
          streamError: string | null;
          reconnecting: boolean;
        } = {
          finalResponse: null,
          freshExecFromStream: null,
          streamError: null,
          reconnecting: false,
        };

        const handleTutorPayload = (payloadStr: string): boolean => {
          try {
            const payload = JSON.parse(payloadStr) as {
              type: 'status' | 'reset' | 'exec' | 'chunk' | 'done' | 'error' | 'reconnect';
              message?: string;
              result?: RustExecuteResult;
              text?: string;
              response?: TutorResponse;
              error?: string;
            };
            if (payload.type === 'reconnect') {
              streamState.reconnecting = true;
              setTutorStatusText('Server restarting — switching to instant local verifier...');
              return true;
            }
            if (payload.type === 'status' && payload.message) {
              setTutorStatusText(payload.message);
            } else if (payload.type === 'reset') {
              accumulated = '';
              streamFlusher.flushNow('');
            } else if (payload.type === 'exec' && payload.result) {
              streamState.freshExecFromStream = payload.result;
              onExecEvent(codeForRequest, payload.result);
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
            if (handleTutorPayload(payloadStr)) {
              if (streamState.streamError) {
                setTutorError(streamState.streamError);
              }
              return true;
            }
            return false;
          },
        });
        if (streamState.streamError) return;

        if (controller.signal.aborted) return;
        if (streamState.reconnecting && !streamState.finalResponse) {
          const offlineFallback =
            mode === 'explain-error'
              ? buildClientOfflineExplainFallback(lesson, stderrForRequest)
              : buildClientOfflineCheckCodeFallback({
                  lesson,
                  code: codeForRequest,
                  activeTask: taskSpec,
                  activeDrill: drill,
                  executeResult: execRes,
                });
          if (offlineFallback) {
            if (mode === 'explain-error') setErrorExplanation(offlineFallback);
            else {
              setDrillCheckResult(offlineFallback);
              if (offlineFallback.verdict === 'pass' && drill) {
                notifyDrillPassed?.(drill, codeForRequest);
              }
            }
            return;
          }
        }
        const finalResponse = streamState.finalResponse;
        const freshExecFromStream = streamState.freshExecFromStream;
        if (finalResponse) {
          if (mode === 'explain-error') {
            if (explainKey && !finalResponse.fallback) {
              explainCacheRef.current?.set(explainKey, finalResponse);
            }
            setErrorExplanation(finalResponse);
          } else {
            const effectiveOut = freshExecFromStream?.stdout ?? stdoutForRequest;
            const effectiveErr = freshExecFromStream?.stderr ?? stderrForRequest;
            const finalCheckKey = buildCheckCodeCacheKey({
              lessonId: lesson.id,
              code: codeForRequest,
              compilerStdout: effectiveOut,
              compilerStderr: effectiveErr,
              rulesHash,
              targetSpecId,
            });
            if (!finalResponse.fallback) {
              checkCodeCacheRef.current?.set(finalCheckKey, finalResponse);
            }
            setDrillCheckResult(finalResponse);
            if (finalResponse.verdict === 'pass' && drill) {
              notifyDrillPassed?.(drill, codeForRequest);
            }
          }
        } else if (accumulated.trim()) {
          const fallbackRes: TutorResponse = {
            mode,
            title: mode === 'explain-error' ? 'Beginner Error Breakdown' : 'Code Review',
            explanation: accumulated.trim(),
            specCitations: lesson.sections,
            hints: [],
            verdict: 'info',
          };
          if (mode === 'explain-error') setErrorExplanation(fallbackRes);
          else setDrillCheckResult(fallbackRes);
        }
      } catch (err) {
        if (controller.signal.aborted) return;
        const offlineFallback =
          mode === 'explain-error'
            ? buildClientOfflineExplainFallback(lesson, stderrForRequest)
            : buildClientOfflineCheckCodeFallback({
                lesson,
                code: codeForRequest,
                activeTask: taskSpec,
                activeDrill: drill,
                executeResult: execRes,
              });
        if (offlineFallback) {
          if (mode === 'explain-error') setErrorExplanation(offlineFallback);
          else {
            setDrillCheckResult(offlineFallback);
            if (offlineFallback.verdict === 'pass' && drill) {
              notifyDrillPassed?.(drill, codeForRequest);
            }
          }
          return;
        }
        setTutorError(
          err instanceof Error
            ? `Failed to contact AI Coding Coach: ${err.message}`
            : 'Failed to contact AI Coding Coach.'
        );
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
