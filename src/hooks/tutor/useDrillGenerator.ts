import { useCallback } from 'react';
import type { MutableRefObject } from 'react';
import { pickCuratedOfflineDrill } from '../../data/mastery/camp/campCuratedCodingDrills';
import { formatRustCode } from '../../utils/rustFormatter';
import { fetchTutorWithRetry } from '../../utils/tutorClientResilience';
import {
  buildDrillConfigPrefetchKey,
  normalizeConfigLessonIds,
  useDrillPrefetchAndQuiz,
} from './useDrillPrefetchAndQuiz';
import type {
  CurriculumRules,
  DrillConfig,
  LearnerProgressContext,
  LessonSpec,
  RustExecuteResult,
  TutorMode,
  TutorResponse,
} from '../../types/workbench';

export interface DrillGeneratorContextSnapshot {
  activeLesson: LessonSpec;
  rules: CurriculumRules;
  rulesFingerprint: string;
  executeResult: RustExecuteResult | null;
  weakErrorCodes: string[];
  recentDrillTitlesByLesson: Record<number, string[]>;
  learnerProgress: LearnerProgressContext;
  onSetDrillResponse: (resp: TutorResponse | null, lessonIds?: number | number[]) => void;
  onRecordDrillTitle: (lessonIds: number | number[], title: string) => void;
}

export function useDrillGenerator(params: {
  activeLesson: LessonSpec;
  rules: CurriculumRules;
  rulesFingerprint: string;
  weakErrorCodes: string[];
  errorCountsByLesson: Record<number, Record<string, number>>;
  recentDrillTitlesByLesson: Record<number, string[]>;
  learnerProgress: LearnerProgressContext;
  ctxRef: MutableRefObject<DrillGeneratorContextSnapshot>;
  latestCodeRef: MutableRefObject<string>;
  tutorAbortRef: MutableRefObject<AbortController | null>;
  setIsTutorLoading: (loading: boolean) => void;
  setTutorLoadingMode: (mode: TutorMode | null) => void;
  setTutorStatusText: (text: string) => void;
  setTutorError: (err: string | null) => void;
  setDrillCheckResult: (res: TutorResponse | null) => void;
}) {
  const {
    activeLesson,
    rules,
    rulesFingerprint,
    weakErrorCodes,
    errorCountsByLesson,
    recentDrillTitlesByLesson,
    learnerProgress,
    ctxRef,
    latestCodeRef,
    tutorAbortRef,
    setIsTutorLoading,
    setTutorLoadingMode,
    setTutorStatusText,
    setTutorError,
    setDrillCheckResult,
  } = params;

  const {
    prefetchSingleDrill,
    takePrefetchedDrill,
    awaitInFlightPrefetch,
    clearPrefetchQueue,
    abortInFlightPrefetch,
    generatePredictQuiz,
  } = useDrillPrefetchAndQuiz({
    activeLesson,
    rules,
    rulesFingerprint,
    weakErrorCodes,
    errorCountsByLesson,
    recentDrillTitlesByLesson,
    learnerProgress,
  });

  const generateCodingDrill = useCallback(
    async (mode: 'scratch-challenge' | 'fix-bug', drillConfig?: DrillConfig) => {
      const {
        activeLesson: lesson,
        rules: currRules,
        rulesFingerprint: currFingerprint,
        executeResult: execRes,
        weakErrorCodes: weakCodes,
        recentDrillTitlesByLesson: recentMap,
        learnerProgress: progress,
        onSetDrillResponse: setDrillResp,
        onRecordDrillTitle: recordTitle,
      } = ctxRef.current;

      const targetLessonIds = normalizeConfigLessonIds(drillConfig, lesson.id);
      const syncLessonIds = [...new Set([...targetLessonIds, lesson.id])];
      const key = buildDrillConfigPrefetchKey(lesson.id, mode, drillConfig);
      const prefetched = takePrefetchedDrill(key, currFingerprint);
      if (prefetched) {
        setTutorError(null);
        setDrillCheckResult(null);
        setDrillResp(prefetched, syncLessonIds);
        recordTitle(syncLessonIds, prefetched.title);
        return;
      }

      tutorAbortRef.current?.abort();
      const controller = new AbortController();
      tutorAbortRef.current = controller;

      setIsTutorLoading(true);
      setTutorLoadingMode(mode);
      setTutorError(null);
      setTutorStatusText('');

      const applyOfflineDrillFallback = (combinedPrevTitles: string[]) => {
        const offlineDrill = pickCuratedOfflineDrill({
          mode,
          lessonIds: targetLessonIds,
          skillFocus: drillConfig?.skillFocus,
          microSkillId: drillConfig?.microSkillId,
          excludedTitles: combinedPrevTitles,
        });
        const formattedFallback: TutorResponse = {
          ...offlineDrill,
          starterCode: offlineDrill.starterCode
            ? formatRustCode(offlineDrill.starterCode)
            : undefined,
          compilerVerified: true,
          fallback: true,
        };
        setDrillCheckResult(null);
        setDrillResp(formattedFallback, syncLessonIds);
        if (formattedFallback.title) {
          recordTitle(syncLessonIds, formattedFallback.title);
        }
      };

      try {
        const awaited = await awaitInFlightPrefetch(key, currFingerprint);
        if (controller.signal.aborted) return;
        if (awaited) {
          setDrillCheckResult(null);
          setDrillResp(awaited, syncLessonIds);
          recordTitle(syncLessonIds, awaited.title);
          return;
        }

        const primaryLessonId = targetLessonIds[0] ?? lesson.id;
        const combinedPrevTitles = [
          ...new Set(syncLessonIds.flatMap((id) => recentMap[id] ?? [])),
        ].slice(-10);

        const response = await fetchTutorWithRetry(
          '/api/tutor',
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
            signal: controller.signal,
            body: JSON.stringify({
              mode,
              lessonId: primaryLessonId,
              code: latestCodeRef.current,
              compilerStderr: execRes?.stderr ?? '',
              compilerStdout: execRes?.stdout ?? '',
              previousDrillTitles: combinedPrevTitles,
              weakErrorCodes: weakCodes,
              learnerProgress: progress,
              rules: currRules,
              drillConfig,
            }),
          },
          'application/json'
        );

        const contentType = response.headers.get('content-type') ?? '';
        if (!contentType.includes('application/json')) {
          applyOfflineDrillFallback(combinedPrevTitles);
          return;
        }

        const data = (await response.json()) as TutorResponse & { error?: string };
        if (controller.signal.aborted) return;
        if (!response.ok || data.error) {
          applyOfflineDrillFallback(combinedPrevTitles);
          return;
        }

        const formattedResponse: TutorResponse = {
          ...data,
          starterCode: data.starterCode ? formatRustCode(data.starterCode) : undefined,
        };
        setDrillCheckResult(null);
        setDrillResp(formattedResponse, syncLessonIds);

        if (formattedResponse.title) {
          recordTitle(syncLessonIds, formattedResponse.title);
        }
      } catch {
        if (controller.signal.aborted) return;
        const combinedPrevTitles = [
          ...new Set(syncLessonIds.flatMap((id) => recentMap[id] ?? [])),
        ].slice(-10);
        applyOfflineDrillFallback(combinedPrevTitles);
      } finally {
        if (!controller.signal.aborted) {
          setIsTutorLoading(false);
          setTutorLoadingMode(null);
          setTutorStatusText('');
        }
      }
    },
    [
      awaitInFlightPrefetch,
      ctxRef,
      latestCodeRef,
      setDrillCheckResult,
      setIsTutorLoading,
      setTutorError,
      setTutorLoadingMode,
      setTutorStatusText,
      takePrefetchedDrill,
      tutorAbortRef,
    ]
  );

  return {
    generateCodingDrill,
    prefetchSingleDrill,
    clearPrefetchQueue,
    abortInFlightPrefetch,
    generatePredictQuiz,
  };
}
