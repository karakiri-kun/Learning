import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { DEFAULT_CURRICULUM_RULES, DEFAULT_LESSONS } from '../data/curriculum';
import {
  buildWhatsNewCatalogReport,
  reconcileUpgradeReportWithProgress,
} from '../data/curriculumManifest';
import { getDefaultLesson } from '../data/lessonRegistry';
import {
  DEFAULT_CAMP_FRONTIER,
  DEFAULT_MASTERY_STATS,
  clampLessonIdToUnlocked,
  recordTaskCompletionEvidence,
} from '../utils/masteryEngine';
import {
  computeTaskAndLessonCompletion,
  normalizeImportedBackupState,
} from '../utils/progressState';
import { useDebouncedLocalStorage } from './useDebouncedStorage';
import type { WorkbenchProgressBackup } from '../utils/progressBackup';
import {
  mergeRestoredCloudCodeDrafts,
  type CloudCodeDraftRecord,
} from '../utils/cloudSyncMerge';
import {
  evaluateCodeCourseGates,
  getLessonsForCodeCourse,
} from './progress/courseLessonScope';
import type { CourseId } from '../types/course';
import type {
  CurriculumRules,
  CurriculumUpgradeReport,
  ReconciledUpgradeReport,
  TaskMasteryEvidence,
} from '../types/workbench';
import {
  buildInitialActiveTaskMap,
  buildInitialCodeMap,
  STORAGE_KEYS,
} from './progress/storageKeys';
import {
  buildProgressBackupPayload,
  evictDisposableLocalStorage,
  parseStoredActiveLessonId,
  parseStoredCurriculumRules,
  parseStoredEditorSplitPct,
  parseStoredLessonIdList,
  parseStoredTaskIdList,
  persistImportedExternalStores,
  persistPendingUpgradeReport,
  persistResetExternalStores,
  runInitialBrowserCurriculumMigration,
} from './progress/progressPersistenceHelpers';
import { useCodeBuffers } from './progress/useCodeBuffers';
import { useLearningTelemetry } from './progress/useLearningTelemetry';

export { buildInitialActiveTaskMap, buildInitialCodeMap };

export function useWorkbenchProgress(activeCourseId: CourseId = 'rust') {
  const [rawUpgradeReport, setRawUpgradeReport] = useState<CurriculumUpgradeReport | null>(() =>
    runInitialBrowserCurriculumMigration()
  );
  const [isUpgradeBannerMinimized, setIsUpgradeBannerMinimized] = useState<boolean>(true);

  const [rawActiveLessonId, setRawActiveLessonId] = useDebouncedLocalStorage<number>(
    STORAGE_KEYS.activeLessonId,
    getDefaultLesson().id,
    { parse: parseStoredActiveLessonId }
  );
  const [completedLessons, setCompletedLessons] = useDebouncedLocalStorage<number[]>(
    STORAGE_KEYS.completedLessons,
    [],
    { parse: parseStoredLessonIdList }
  );
  const [completedTaskIds, setCompletedTaskIds] = useDebouncedLocalStorage<string[]>(
    STORAGE_KEYS.completedTasks,
    [],
    { parse: parseStoredTaskIdList }
  );
  const [staleTaskIds, setStaleTaskIds] = useDebouncedLocalStorage<string[]>(
    STORAGE_KEYS.staleTaskIds,
    [],
    { parse: parseStoredTaskIdList }
  );
  const [rules, setRules] = useDebouncedLocalStorage<CurriculumRules>(
    STORAGE_KEYS.rules,
    DEFAULT_CURRICULUM_RULES,
    { parse: parseStoredCurriculumRules }
  );
  const [editorSplitPct, setEditorSplitPct] = useDebouncedLocalStorage<number>(
    STORAGE_KEYS.editorSplitPct,
    55,
    { delayMs: 150, parse: parseStoredEditorSplitPct }
  );

  const trimQuirkHistoryStateRef = useRef<() => void>(() => {});
  const evictDisposableStorage = useCallback(() => {
    evictDisposableLocalStorage();
    trimQuirkHistoryStateRef.current();
  }, []);

  const rawActiveLesson = useMemo(
    () => DEFAULT_LESSONS.find((l) => l.id === rawActiveLessonId) ?? DEFAULT_LESSONS[0],
    [rawActiveLessonId]
  );

  const rulesFingerprint = useMemo(() => JSON.stringify(rules), [rules]);

  const buffers = useCodeBuffers({
    activeLesson: rawActiveLesson,
    onQuotaExceeded: evictDisposableStorage,
  });

  const telemetry = useLearningTelemetry({
    activeLesson: rawActiveLesson,
    completedLessons,
    completedTaskIds,
    onQuotaExceeded: evictDisposableStorage,
    trimQuirkHistoryStateRef,
  });

  const scopedLessons = useMemo(
    () => getLessonsForCodeCourse(activeCourseId),
    [activeCourseId]
  );

  const { fullGateSnapshot, ieeeGateSnapshot, activeGateSnapshot: gateSnapshot } = useMemo(
    () =>
      evaluateCodeCourseGates({
        activeCourseId,
        completedTaskIds,
        staleTaskIds,
        masteryStats: telemetry.masteryStats,
        aiPredictQuestions: telemetry.aiPredictQuestions,
      }),
    [activeCourseId, completedTaskIds, staleTaskIds, telemetry.masteryStats, telemetry.aiPredictQuestions]
  );

  const gateSnapshotRef = useRef(gateSnapshot);
  gateSnapshotRef.current = gateSnapshot;

  const verifiedCompletedLessons = fullGateSnapshot.verifiedCompletedLessons;
  const courseCompletedLessons = gateSnapshot.verifiedCompletedLessons;
  const ieeeCompletedLessonsCount = ieeeGateSnapshot.verifiedCompletedLessons.length;
  const activeLessonId = clampLessonIdToUnlocked(rawActiveLessonId, gateSnapshot);
  const activeLesson = useMemo(
    () => scopedLessons.find((l) => l.id === activeLessonId) ?? scopedLessons[0] ?? DEFAULT_LESSONS[0],
    [activeLessonId, scopedLessons]
  );
  const activeLessonGateStatus =
    gateSnapshot.byLessonId[activeLesson.id] ?? fullGateSnapshot.byLessonId[activeLesson.id];

  useEffect(() => {
    const sameLength = completedLessons.length === verifiedCompletedLessons.length;
    const isSame =
      sameLength && completedLessons.every((id, idx) => id === verifiedCompletedLessons[idx]);
    if (!isSame) {
      setCompletedLessons(verifiedCompletedLessons);
    }
  }, [completedLessons, setCompletedLessons, verifiedCompletedLessons]);

  // Keep persisted activeLessonId strictly clamped within unlocked lessons
  useEffect(() => {
    if (rawActiveLessonId !== activeLessonId) {
      setRawActiveLessonId(activeLessonId);
    }
  }, [activeLessonId, rawActiveLessonId, setRawActiveLessonId]);

  const setActiveLessonId = useCallback(
    (nextId: number) => {
      if (!gateSnapshotRef.current.unlockedLessonIds.includes(nextId)) {
        return;
      }
      setRawActiveLessonId(nextId);
    },
    [setRawActiveLessonId]
  );

  const upgradeReport = useMemo<ReconciledUpgradeReport | null>(() => {
    if (!rawUpgradeReport) return null;
    return reconcileUpgradeReportWithProgress(rawUpgradeReport, {
      completedLessons: verifiedCompletedLessons,
      completedTaskIds,
      staleTaskIds,
      masteryStats: telemetry.masteryStats,
      gateSnapshot,
    });
  }, [
    rawUpgradeReport,
    verifiedCompletedLessons,
    completedTaskIds,
    staleTaskIds,
    telemetry.masteryStats,
    gateSnapshot,
  ]);

  const pendingUpgradeCount =
    upgradeReport && !upgradeReport.manualPreview ? upgradeReport.remainingCount : 0;

  // Once every real upgrade obligation is genuinely verified in rustc, clear the persisted
  // pending report from localStorage while letting the learner see the live "Verified!" state now.
  useEffect(() => {
    if (upgradeReport && !upgradeReport.manualPreview && upgradeReport.allSatisfied) {
      persistPendingUpgradeReport(null);
    }
  }, [upgradeReport]);

  const completionStateRef = useRef({
    completedTaskIds,
    completedLessons: verifiedCompletedLessons,
    staleTaskIds,
  });
  completionStateRef.current = {
    completedTaskIds,
    completedLessons: verifiedCompletedLessons,
    staleTaskIds,
  };

  const toggleLessonComplete = useCallback((_targetLessonId?: number) => {}, []);
  const toggleTaskComplete = useCallback((_taskId: string) => {}, []);

  const markTaskAndLessonPassed = useCallback(
    (
      taskId: string,
      evidence?: Omit<TaskMasteryEvidence, 'completedAt'>,
      passingCode?: string
    ) => {
      const { nextTaskIds, nextCompletedLessons, nextStaleTaskIds, lessonNewlyCompleted } =
        computeTaskAndLessonCompletion({
          completedTaskIds: completionStateRef.current.completedTaskIds,
          completedLessons: completionStateRef.current.completedLessons,
          staleTaskIds: completionStateRef.current.staleTaskIds,
          activeLesson,
          passedTaskId: taskId,
        });

      if (nextTaskIds !== completionStateRef.current.completedTaskIds) {
        completionStateRef.current.completedTaskIds = nextTaskIds;
        setCompletedTaskIds(nextTaskIds);
      }
      if (nextStaleTaskIds !== completionStateRef.current.staleTaskIds) {
        completionStateRef.current.staleTaskIds = nextStaleTaskIds;
        setStaleTaskIds(nextStaleTaskIds);
      }
      if (lessonNewlyCompleted) {
        completionStateRef.current.completedLessons = nextCompletedLessons;
        setCompletedLessons(nextCompletedLessons);
      }
      if (passingCode && passingCode.trim().length > 0) {
        buffers.setLastPassingCodeByTaskId((prev) =>
          prev[taskId] === passingCode ? prev : { ...prev, [taskId]: passingCode }
        );
      }
      if (evidence) {
        telemetry.setMasteryStats((prev) =>
          recordTaskCompletionEvidence(
            prev,
            taskId,
            {
              ...evidence,
              completedAt: Date.now(),
              ...(evidence.independence !== 'manual'
                ? { verifiedRevision: activeLesson.contentRevision }
                : {}),
            },
            activeLesson.id
          )
        );
      }
    },
    [activeLesson, buffers, setCompletedLessons, setCompletedTaskIds, setStaleTaskIds, telemetry]
  );

  const upgradeReportRef = useRef<ReconciledUpgradeReport | null>(upgradeReport);
  upgradeReportRef.current = upgradeReport;

  const dismissUpgradeReport = useCallback(() => {
    const current = upgradeReportRef.current;
    // Never permanently drop real pending upgrade obligations — collapse instead until verified
    if (current && !current.manualPreview && !current.allSatisfied) {
      setIsUpgradeBannerMinimized(true);
      return;
    }
    setRawUpgradeReport(null);
    setIsUpgradeBannerMinimized(false);
    persistPendingUpgradeReport(null);
  }, []);

  const toggleUpgradeBannerMinimized = useCallback(() => {
    setIsUpgradeBannerMinimized((prev) => !prev);
  }, []);

  const openWhatsNewReport = useCallback(() => {
    const current = upgradeReportRef.current;
    if (current && !current.manualPreview && !current.allSatisfied) {
      setIsUpgradeBannerMinimized(false);
      return;
    }
    setRawUpgradeReport(buildWhatsNewCatalogReport());
    setIsUpgradeBannerMinimized(false);
  }, []);

  const exportProgress = useCallback((): WorkbenchProgressBackup => {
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
      setRawActiveLessonId,
      setCompletedLessons,
      setCompletedTaskIds,
      setRules,
      setStaleTaskIds,
      telemetry,
    ]
  );

  const resetAllStoredProgress = useCallback(() => {
    setRawActiveLessonId(getDefaultLesson().id);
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
    setRawActiveLessonId,
    setCompletedLessons,
    setCompletedTaskIds,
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
        buffers.setCodeByTaskId((prev) =>
          mergeRestoredCloudCodeDrafts(prev, merged.restoredCodeDrafts!).mergedByTaskId
        );
        buffers.setLastPassingCodeByTaskId((prev) => ({
          ...mergeRestoredCloudCodeDrafts({}, merged.restoredCodeDrafts!).restoredPassingByTaskId,
          ...prev,
        }));
      }
    },
    [buffers, setRawActiveLessonId, setCompletedLessons, setCompletedTaskIds, setStaleTaskIds, telemetry]
  );

  return {
    activeLessonId, setActiveLessonId, activeLesson, scopedLessons,
    completedLessons: courseCompletedLessons,
    rustCompletedLessonsCount: verifiedCompletedLessons.length,
    ieeeCompletedLessonsCount,
    gateSnapshot, activeLessonGateStatus,
    completedTaskIds, staleTaskIds,
    codeByLesson: buffers.codeByLesson, setCodeByLesson: buffers.setCodeByLesson,
    codeByTaskId: buffers.codeByTaskId, setCodeByTaskId: buffers.setCodeByTaskId,
    lastPassingCodeByTaskId: buffers.lastPassingCodeByTaskId,
    recordPassingSnippet: buffers.recordPassingSnippet,
    currentCode: buffers.currentCode,
    activeTaskByLesson: buffers.activeTaskByLesson,
    setActiveTaskByLesson: buffers.setActiveTaskByLesson,
    activeTaskMeta: buffers.activeTaskMeta,
    activeDrill: buffers.activeDrill, setActiveDrill: buffers.setActiveDrill,
    drillResponse: buffers.drillResponse, setDrillResponse: buffers.setDrillResponse,
    errorCountsByLesson: telemetry.errorCountsByLesson,
    activeLessonErrorCounts: telemetry.activeLessonErrorCounts,
    weakErrorCodes: telemetry.weakErrorCodes,
    rules, setRules, rulesFingerprint,
    editorSplitPct, setEditorSplitPct,
    quirkHistory: telemetry.quirkHistory, allQuirkHistory: telemetry.allQuirkHistory,
    recentDrillTitlesByLesson: telemetry.recentDrillTitlesByLesson,
    masteryStats: telemetry.masteryStats, setMasteryStats: telemetry.setMasteryStats,
    campFrontier: telemetry.campFrontier, setCampFrontier: telemetry.setCampFrontier,
    aiPredictQuestions: telemetry.aiPredictQuestions,
    addAiPredictQuestion: telemetry.addAiPredictQuestion,
    syntaxHintUsedTaskIds: telemetry.syntaxHintUsedTaskIds,
    taskAttemptsById: telemetry.taskAttemptsById,
    learnerProgress: telemetry.learnerProgress, progressSummary: telemetry.progressSummary,
    addQuirkQA: telemetry.addQuirkQA, clearQuirkHistory: telemetry.clearQuirkHistory,
    recordDrillTitle: telemetry.recordDrillTitle, recordDrillPass: telemetry.recordDrillPass,
    markSyntaxHintUsed: telemetry.markSyntaxHintUsed,
    incrementTaskAttempt: telemetry.incrementTaskAttempt,
    clearTaskAttemptMeta: telemetry.clearTaskAttemptMeta,
    recordDiagnosticsForAdaptiveDrills: telemetry.recordDiagnosticsForAdaptiveDrills,
    decayResolvedErrorCounts: telemetry.decayResolvedErrorCounts,
    clearErrorCounts: telemetry.clearErrorCounts,
    toggleLessonComplete, toggleTaskComplete, markTaskAndLessonPassed,
    upgradeReport, pendingUpgradeCount,
    isUpgradeBannerMinimized, setIsUpgradeBannerMinimized,
    toggleUpgradeBannerMinimized, dismissUpgradeReport, openWhatsNewReport,
    exportProgress, applyImportedProgress, applyMergedCloudState, resetAllStoredProgress,
  };
}
