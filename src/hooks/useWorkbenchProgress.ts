import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { DEFAULT_CURRICULUM_RULES, DEFAULT_LESSONS } from '../data/curriculum';
import {
  buildWhatsNewCatalogReport,
  reconcileUpgradeReportWithProgress,
} from '../data/curriculumManifest';
import { getDefaultLesson } from '../data/lessonRegistry';
import { clampLessonIdToUnlocked } from '../utils/mastery/masteryGate';
import { recordTaskCompletionEvidence } from '../utils/mastery/masteryScoring';
import { computeTaskAndLessonCompletion } from '../utils/progressState';
import { useDebouncedLocalStorage } from './useDebouncedStorage';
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
  evictDisposableLocalStorage,
  parseStoredActiveLessonId,
  parseStoredCurriculumRules,
  parseStoredEditorSplitPct,
  parseStoredLessonIdList,
  parseStoredTaskIdList,
  persistPendingUpgradeReport,
  runInitialBrowserCurriculumMigration,
} from './progress/progressPersistenceHelpers';
import { useCodeBuffers } from './progress/useCodeBuffers';
import { useLearningTelemetry } from './progress/useLearningTelemetry';
import { useProgressImportExport } from './progress/useProgressImportExport';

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

  const {
    exportProgress,
    applyImportedProgress,
    resetAllStoredProgress,
    applyMergedCloudState,
  } = useProgressImportExport({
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
  });

  return useMemo(() => ({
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
  }), [
    activeLessonId, setActiveLessonId, activeLesson, scopedLessons,
    courseCompletedLessons, verifiedCompletedLessons.length, ieeeCompletedLessonsCount,
    gateSnapshot, activeLessonGateStatus, completedTaskIds, staleTaskIds,
    buffers, telemetry, rules, setRules, rulesFingerprint, editorSplitPct, setEditorSplitPct,
    toggleLessonComplete, toggleTaskComplete, markTaskAndLessonPassed,
    upgradeReport, pendingUpgradeCount, isUpgradeBannerMinimized, setIsUpgradeBannerMinimized,
    toggleUpgradeBannerMinimized, dismissUpgradeReport, openWhatsNewReport,
    exportProgress, applyImportedProgress, applyMergedCloudState, resetAllStoredProgress,
  ]);
}
