import { useCallback } from 'react';
import type { MutableRefObject } from 'react';
import { formatRustCode } from '../../utils/rustFormatter';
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
    latestCodeRef: _latestCodeRef,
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
        rulesFingerprint: currFingerprint,
        recentDrillTitlesByLesson: recentMap,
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

      const applyOfflineDrillFallback = async (combinedPrevTitles: string[]) => {
        const { pickCuratedOfflineDrill } = await import(
          '../../data/mastery/camp/campCuratedCodingDrills'
        );
        if (controller.signal.aborted) return;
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

        const combinedPrevTitles = [
          ...new Set(syncLessonIds.flatMap((id) => recentMap[id] ?? [])),
        ].slice(-10);

        await applyOfflineDrillFallback(combinedPrevTitles);
      } catch {
        if (controller.signal.aborted) return;
        const combinedPrevTitles = [
          ...new Set(syncLessonIds.flatMap((id) => recentMap[id] ?? [])),
        ].slice(-10);
        await applyOfflineDrillFallback(combinedPrevTitles);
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
