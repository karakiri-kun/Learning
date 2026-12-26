import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  getCachedFullLessons,
  getCachedFullRules,
  loadFullCurriculum,
  type LoadedCurriculumPayload,
} from '../data/curriculumLoader';
import {
  buildWhatsNewCatalogReport,
  reconcileUpgradeReportWithProgress,
} from '../data/curriculumManifest';
import {
  LESSON_META_INDEX,
  PLACEHOLDER_LESSON_SPECS,
} from '../data/lessonMetaIndex';
import { clampLessonIdToUnlocked } from '../utils/mastery/masteryGate';
import { recordTaskCompletionEvidence } from '../utils/mastery/masteryScoring';
import { computeTaskAndLessonCompletion } from '../utils/progressState';
import { parseWorkbenchUrl } from '../utils/urlRouter';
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
  LIGHT_DEFAULT_CURRICULUM_RULES,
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
  const [fullCurriculum, setFullCurriculum] = useState<LoadedCurriculumPayload | null>(() => {
    const lessons = getCachedFullLessons();
    const rules = getCachedFullRules();
    return lessons && rules ? { lessons, rules } : null;
  });

  const ensureFullCurriculumLoaded = useCallback(() => {
    if (fullCurriculum) return;
    void loadFullCurriculum().then((payload) => {
      setFullCurriculum(payload);
    });
  }, [fullCurriculum]);

  useEffect(() => {
    if (activeCourseId !== 'rust' && activeCourseId !== 'ieee754') return;
    if (fullCurriculum) return;
    if (typeof window !== 'undefined') {
      const parsed = parseWorkbenchUrl(window.location.pathname, window.location.search);
      if (!parsed.courseId) return;
    }
    let cancelled = false;
    void loadFullCurriculum().then((payload) => {
      if (!cancelled) setFullCurriculum(payload);
    });
    return () => {
      cancelled = true;
    };
  }, [activeCourseId, fullCurriculum]);

  const allLessons = fullCurriculum?.lessons ?? PLACEHOLDER_LESSON_SPECS;

  const [rawUpgradeReport, setRawUpgradeReport] = useState<CurriculumUpgradeReport | null>(() =>
    runInitialBrowserCurriculumMigration()
  );
  const [isUpgradeBannerMinimized, setIsUpgradeBannerMinimized] = useState<boolean>(true);

  const [rawActiveLessonId, setRawActiveLessonId] = useDebouncedLocalStorage<number>(
    STORAGE_KEYS.activeLessonId,
    LESSON_META_INDEX[0].id,
    { delayMs: 150, parse: parseStoredActiveLessonId }
  );
  const [completedLessons, setCompletedLessons] = useDebouncedLocalStorage<number[]>(
    STORAGE_KEYS.completedLessons,
    [],
    { delayMs: 150, parse: parseStoredLessonIdList }
  );
  const [completedTaskIds, setCompletedTaskIds] = useDebouncedLocalStorage<string[]>(
    STORAGE_KEYS.completedTasks,
    [],
    { delayMs: 150, parse: parseStoredTaskIdList }
  );
  const [staleTaskIds, setStaleTaskIds] = useDebouncedLocalStorage<string[]>(
    STORAGE_KEYS.staleTaskIds,
    [],
    { delayMs: 150, parse: parseStoredTaskIdList }
  );
  const [storedRules, setRules] = useDebouncedLocalStorage<CurriculumRules>(
    STORAGE_KEYS.rules,
    getCachedFullRules() ?? LIGHT_DEFAULT_CURRICULUM_RULES,
    { delayMs: 200, parse: parseStoredCurriculumRules }
  );
  const rules = useMemo<CurriculumRules>(
    () =>
      fullCurriculum
        ? {
            ...storedRules,
            lessonNotes: {
              ...fullCurriculum.rules.lessonNotes,
              ...storedRules.lessonNotes,
            },
          }
        : storedRules,
    [fullCurriculum, storedRules]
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
    () => allLessons.find((l) => l.id === rawActiveLessonId) ?? allLessons[0],
    [allLessons, rawActiveLessonId]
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
    () => getLessonsForCodeCourse(activeCourseId, allLessons),
    [activeCourseId, allLessons]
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
    () => scopedLessons.find((l) => l.id === activeLessonId) ?? scopedLessons[0] ?? allLessons[0],
    [activeLessonId, allLessons, scopedLessons]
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
    ensureFullCurriculumLoaded,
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
    ensureFullCurriculumLoaded,
    courseCompletedLessons, verifiedCompletedLessons.length, ieeeCompletedLessonsCount,
    gateSnapshot, activeLessonGateStatus, completedTaskIds, staleTaskIds,
    buffers, telemetry, rules, setRules, rulesFingerprint, editorSplitPct, setEditorSplitPct,
    toggleLessonComplete, toggleTaskComplete, markTaskAndLessonPassed,
    upgradeReport, pendingUpgradeCount, isUpgradeBannerMinimized, setIsUpgradeBannerMinimized,
    toggleUpgradeBannerMinimized, dismissUpgradeReport, openWhatsNewReport,
    exportProgress, applyImportedProgress, applyMergedCloudState, resetAllStoredProgress,
  ]);
}
