import { useCallback, useMemo, type Dispatch, type SetStateAction } from 'react';
import { LESSON_META_INDEX } from '../../data/lessonMetaIndex';
import { DEFAULT_CAMP_FRONTIER } from '../../utils/mastery/camp/campTypes';
import { DEFAULT_MASTERY_STATS } from '../../utils/mastery/masteryModel';
import { normalizeImportedBackupState } from '../../utils/progressState';
import type { WorkbenchProgressBackup } from '../../utils/progressBackup';
import {
  mergeRestoredCloudCodeDrafts,
  type CloudCodeDraftRecord,
} from '../../utils/cloudSyncMerge';
import type {
  CurriculumRules,
  CurriculumUpgradeReport,
} from '../../types/workbench';
import {
  buildInitialActiveTaskMap,
  buildInitialCodeMap,
} from './storageKeys';
import {
  buildProgressBackupPayload,
  persistImportedExternalStores,
  persistResetExternalStores,
} from './progressPersistenceHelpers';
import type { useCodeBuffers } from './useCodeBuffers';
import type { useLearningTelemetry } from './useLearningTelemetry';

export interface UseProgressImportExportParams {
  activeLessonId: number;
  verifiedCompletedLessons: number[];
  completedTaskIds: string[];
  staleTaskIds: string[];
  rules: CurriculumRules;
  buffers: ReturnType<typeof useCodeBuffers>;
  telemetry: ReturnType<typeof useLearningTelemetry>;
  setRawActiveLessonId: Dispatch<SetStateAction<number>>;
  setCompletedLessons: Dispatch<SetStateAction<number[]>>;
  setCompletedTaskIds: Dispatch<SetStateAction<string[]>>;
  setStaleTaskIds: Dispatch<SetStateAction<string[]>>;
  setRules: Dispatch<SetStateAction<CurriculumRules>>;
  setRawUpgradeReport: Dispatch<SetStateAction<CurriculumUpgradeReport | null>>;
  setIsUpgradeBannerMinimized: Dispatch<SetStateAction<boolean>>;
}

export function useProgressImportExport({
  activeLessonId,
  verifiedCompletedLessons,
  completedTaskIds,
  staleTaskIds,
  rules,
  buffers,
  telemetry,
  setRawActiveLessonId,
  setCompletedLessons,
  setCompletedTaskIds,
  setStaleTaskIds,
  setRules,
  setRawUpgradeReport,
  setIsUpgradeBannerMinimized,
}: UseProgressImportExportParams) {
  const exportProgress = useCallback(async (): Promise<WorkbenchProgressBackup> => {
    return buildProgressBackupPayload({
      activeLessonId,
      verifiedCompletedLessons,
      completedTaskIds,
      staleTaskIds,
      codeByLesson: buffers.codeByLesson,
      codeByTaskId: buffers.codeByTaskId,
      lastPassingCodeByTaskId: buffers.lastPassingCodeByTaskId,
      quirkHistoryByLesson: telemetry.quirkHistoryByLesson,
      activeTaskByLesson: buffers.activeTaskByLesson,
      errorCountsByLesson: telemetry.errorCountsByLesson,
      recentDrillTitlesByLesson: telemetry.recentDrillTitlesByLesson,
      masteryStats: telemetry.masteryStats,
      campFrontier: telemetry.campFrontier,
      rules,
      aiPredictQuestions: telemetry.aiPredictQuestions,
    });
  }, [
    activeLessonId,
    verifiedCompletedLessons,
    completedTaskIds,
    staleTaskIds,
    buffers.codeByLesson,
    buffers.codeByTaskId,
    buffers.lastPassingCodeByTaskId,
    buffers.activeTaskByLesson,
    telemetry.quirkHistoryByLesson,
    telemetry.errorCountsByLesson,
    telemetry.recentDrillTitlesByLesson,
    telemetry.masteryStats,
    telemetry.campFrontier,
    telemetry.aiPredictQuestions,
    rules,
  ]);

  const applyImportedProgress = useCallback(
    (backup: WorkbenchProgressBackup) => {
      const normalized = normalizeImportedBackupState(backup, buildInitialActiveTaskMap());
      setRawActiveLessonId(normalized.activeLessonId);
      setCompletedLessons(normalized.completedLessons);
      setCompletedTaskIds(normalized.completedTaskIds);
      setStaleTaskIds(normalized.staleTaskIds);
      buffers.setCodeByLesson(normalized.codeByLesson);
      buffers.setCodeByTaskId(normalized.codeByTaskId);
      buffers.setLastPassingCodeByTaskId(normalized.lastPassingCodeByTaskId);
      telemetry.setQuirkHistoryByLesson(normalized.quirkHistoryByLesson);
      buffers.setActiveTaskByLesson(normalized.activeTaskByLesson);
      buffers.setActiveDrillByLesson(normalized.activeDrillByLesson);
      buffers.setDrillResponseByLesson(normalized.drillResponseByLesson);
      telemetry.setErrorCountsByLesson(normalized.errorCountsByLesson);
      telemetry.setRecentDrillTitlesByLesson(normalized.recentDrillTitlesByLesson);
      telemetry.setMasteryStats(normalized.masteryStats);
      telemetry.setCampFrontier(normalized.campFrontier);
      telemetry.setAiPredictQuestions(normalized.aiPredictQuestions);
      telemetry.setSyntaxHintUsedTaskIds([]);
      telemetry.setTaskAttemptsById({});
      if (normalized.rules) setRules(normalized.rules);
      if (normalized.upgradeReport) {
        setRawUpgradeReport(normalized.upgradeReport);
        setIsUpgradeBannerMinimized(false);
      }
      persistImportedExternalStores({
        mentorHistory: normalized.mentorHistory,
        aiPredictQuestions: normalized.aiPredictQuestions,
        campFrontier: normalized.campFrontier,
        upgradeReport: normalized.upgradeReport,
      });
    },
    [
      buffers,
      setCompletedLessons,
      setCompletedTaskIds,
      setIsUpgradeBannerMinimized,
      setRawActiveLessonId,
      setRawUpgradeReport,
      setRules,
      setStaleTaskIds,
      telemetry,
    ]
  );

  const resetAllStoredProgress = useCallback(() => {
    setRawActiveLessonId(LESSON_META_INDEX[0].id);
    setCompletedLessons([]);
    setCompletedTaskIds([]);
    setStaleTaskIds([]);
    buffers.setCodeByLesson(buildInitialCodeMap());
    buffers.setCodeByTaskId({});
    buffers.setLastPassingCodeByTaskId({});
    buffers.setActiveTaskByLesson(buildInitialActiveTaskMap());
    buffers.setActiveDrillByLesson({});
    buffers.setDrillResponseByLesson({});
    telemetry.setErrorCountsByLesson({});
    telemetry.setQuirkHistoryByLesson({});
    telemetry.setRecentDrillTitlesByLesson({});
    telemetry.setMasteryStats(DEFAULT_MASTERY_STATS);
    telemetry.setCampFrontier(DEFAULT_CAMP_FRONTIER);
    telemetry.setAiPredictQuestions([]);
    telemetry.setSyntaxHintUsedTaskIds([]);
    telemetry.setTaskAttemptsById({});
    setRawUpgradeReport(null);
    setIsUpgradeBannerMinimized(false);
    persistResetExternalStores();
  }, [
    buffers,
    setCompletedLessons,
    setCompletedTaskIds,
    setIsUpgradeBannerMinimized,
    setRawActiveLessonId,
    setRawUpgradeReport,
    setStaleTaskIds,
    telemetry,
  ]);

  const applyMergedCloudState = useCallback(
    (merged: {
      activeLessonId: number;
      completedLessons: number[];
      completedTaskIds: string[];
      staleTaskIds: string[];
      masteryStats: typeof telemetry.masteryStats;
      campFrontier?: typeof telemetry.campFrontier;
      mergedAiPredictQuestions: typeof telemetry.aiPredictQuestions;
      restoredCodeDrafts?: CloudCodeDraftRecord[];
    }) => {
      setRawActiveLessonId(merged.activeLessonId);
      setCompletedLessons(merged.completedLessons);
      setCompletedTaskIds(merged.completedTaskIds);
      setStaleTaskIds(merged.staleTaskIds);
      telemetry.setMasteryStats(merged.masteryStats);
      if (merged.campFrontier) telemetry.setCampFrontier(merged.campFrontier);
      telemetry.setAiPredictQuestions(merged.mergedAiPredictQuestions);
      if (merged.restoredCodeDrafts && merged.restoredCodeDrafts.length > 0) {
        const draftMerge = mergeRestoredCloudCodeDrafts({}, merged.restoredCodeDrafts);
        buffers.setCodeByTaskId(
          (prev) => mergeRestoredCloudCodeDrafts(prev, merged.restoredCodeDrafts!).mergedByTaskId
        );
        buffers.setLastPassingCodeByTaskId((prev) => ({
          ...draftMerge.restoredPassingByTaskId,
          ...prev,
        }));
      }
    },
    [
      buffers,
      setCompletedLessons,
      setCompletedTaskIds,
      setRawActiveLessonId,
      setStaleTaskIds,
      telemetry,
    ]
  );

  return useMemo(
    () => ({
      exportProgress,
      applyImportedProgress,
      resetAllStoredProgress,
      applyMergedCloudState,
    }),
    [exportProgress, applyImportedProgress, resetAllStoredProgress, applyMergedCloudState]
  );
}
