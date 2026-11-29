import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { DEFAULT_CURRICULUM_RULES, DEFAULT_LESSONS } from '../data/curriculum';
import {
  buildWhatsNewCatalogReport,
  reconcileUpgradeReportWithProgress,
} from '../data/curriculumManifest';
import {
  getDefaultLesson,
  LESSON_BY_ID,
  VALID_LESSON_IDS,
  VALID_TASK_IDS,
} from '../data/lessonRegistry';
import { runLocalStorageCurriculumMigration } from '../utils/curriculumMigration';
import {
  DEFAULT_CAMP_FRONTIER,
  DEFAULT_MASTERY_STATS,
  persistAiPredictQuestions,
  persistCampFrontier,
  recordTaskCompletionEvidence,
} from '../utils/masteryEngine';
import {
  computeTaskAndLessonCompletion,
  normalizeImportedBackupState,
  toggleLessonInList,
} from '../utils/progressState';
import { loadStoredMentorMessages, persistMentorMessages } from './useMasteryMentor';
import { useDebouncedLocalStorage } from './useDebouncedStorage';
import {
  buildBackupCurriculumMetadata,
  type WorkbenchProgressBackup,
} from '../utils/progressBackup';
import type {
  CurriculumRules,
  CurriculumUpgradeReport,
  QuirkQAItem,
  ReconciledUpgradeReport,
  TaskMasteryEvidence,
} from '../types/workbench';
import {
  buildInitialActiveTaskMap,
  buildInitialCodeMap,
  STORAGE_KEYS,
} from './progress/storageKeys';
import { useCodeBuffers } from './progress/useCodeBuffers';
import { useLearningTelemetry } from './progress/useLearningTelemetry';

export { buildInitialActiveTaskMap, buildInitialCodeMap };

function runInitialBrowserCurriculumMigration(): CurriculumUpgradeReport | null {
  if (typeof window === 'undefined' || !window.localStorage) return null;
  try {
    return runLocalStorageCurriculumMigration(window.localStorage, STORAGE_KEYS);
  } catch {
    return null;
  }
}

function persistPendingUpgradeReport(report: CurriculumUpgradeReport | null): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    if (!report || report.manualPreview) {
      window.localStorage.removeItem(STORAGE_KEYS.pendingUpgradeReport);
    } else {
      window.localStorage.setItem(STORAGE_KEYS.pendingUpgradeReport, JSON.stringify(report));
    }
  } catch {
    // ignore storage write restrictions
  }
}

export function useWorkbenchProgress() {
  // Run synchronous, idempotent curriculum migration BEFORE reading any localStorage hooks
  // so legacy v2 IEEE 754 IDs (9-12 -> 11-14) and stale upgraded tasks are normalized on first render.
  const [rawUpgradeReport, setRawUpgradeReport] = useState<CurriculumUpgradeReport | null>(() =>
    runInitialBrowserCurriculumMigration()
  );
  const [isUpgradeBannerMinimized, setIsUpgradeBannerMinimized] = useState<boolean>(false);

  const [activeLessonId, setActiveLessonId] = useDebouncedLocalStorage<number>(
    STORAGE_KEYS.activeLessonId,
    getDefaultLesson().id,
    {
      parse: (raw) => (typeof raw === 'number' && VALID_LESSON_IDS.has(raw) ? raw : null),
    }
  );

  const [completedLessons, setCompletedLessons] = useDebouncedLocalStorage<number[]>(
    STORAGE_KEYS.completedLessons,
    [],
    {
      parse: (raw) =>
        Array.isArray(raw)
          ? [...new Set(raw.filter((x): x is number => typeof x === 'number' && VALID_LESSON_IDS.has(x)))]
          : null,
    }
  );

  const [completedTaskIds, setCompletedTaskIds] = useDebouncedLocalStorage<string[]>(
    STORAGE_KEYS.completedTasks,
    [],
    {
      parse: (raw) =>
        Array.isArray(raw)
          ? [...new Set(raw.filter((x): x is string => typeof x === 'string' && VALID_TASK_IDS.has(x)))]
          : null,
    }
  );

  const [staleTaskIds, setStaleTaskIds] = useDebouncedLocalStorage<string[]>(
    STORAGE_KEYS.staleTaskIds,
    [],
    {
      parse: (raw) =>
        Array.isArray(raw)
          ? [...new Set(raw.filter((x): x is string => typeof x === 'string' && VALID_TASK_IDS.has(x)))]
          : null,
    }
  );

  const [rules, setRules] = useDebouncedLocalStorage<CurriculumRules>(
    STORAGE_KEYS.rules,
    DEFAULT_CURRICULUM_RULES,
    {
      parse: (raw) => {
        if (!raw || typeof raw !== 'object') return null;
        const obj = raw as Partial<CurriculumRules>;
        if (!Array.isArray(obj.allowedSyntax) || !Array.isArray(obj.forbiddenConcepts)) return null;
        return {
          version: typeof obj.version === 'number' ? obj.version : 1,
          allowedSyntax: obj.allowedSyntax,
          forbiddenConcepts: obj.forbiddenConcepts,
          lessonNotes: {
            ...DEFAULT_CURRICULUM_RULES.lessonNotes,
            ...(obj.lessonNotes ?? {}),
          },
        };
      },
    }
  );

  const [editorSplitPct, setEditorSplitPct] = useDebouncedLocalStorage<number>(
    STORAGE_KEYS.editorSplitPct,
    55,
    {
      delayMs: 150,
      parse: (raw) => (typeof raw === 'number' && raw >= 28 && raw <= 76 ? raw : null),
    }
  );

  const trimQuirkHistoryStateRef = useRef<() => void>(() => {});
  const evictDisposableStorage = useCallback(() => {
    try {
      window.localStorage.removeItem(STORAGE_KEYS.drillResponseByLesson);
      const existingRaw = window.localStorage.getItem(STORAGE_KEYS.quirkHistoryByLesson);
      if (existingRaw) {
        const parsed = JSON.parse(existingRaw) as Record<string, QuirkQAItem[]>;
        const trimmed: Record<string, QuirkQAItem[]> = {};
        for (const [lessonKey, items] of Object.entries(parsed)) {
          if (Array.isArray(items) && items.length > 0) {
            trimmed[lessonKey] = items.slice(Math.floor(items.length / 2));
          }
        }
        window.localStorage.setItem(STORAGE_KEYS.quirkHistoryByLesson, JSON.stringify(trimmed));
      }
    } catch {
      // ignore nested storage failures
    }
    trimQuirkHistoryStateRef.current();
  }, []);

  const activeLesson = useMemo(
    () => DEFAULT_LESSONS.find((l) => l.id === activeLessonId) ?? DEFAULT_LESSONS[0],
    [activeLessonId]
  );

  const rulesFingerprint = useMemo(() => JSON.stringify(rules), [rules]);

  const buffers = useCodeBuffers({
    activeLesson,
    onQuotaExceeded: evictDisposableStorage,
  });

  const telemetry = useLearningTelemetry({
    activeLesson,
    completedLessons,
    completedTaskIds,
    onQuotaExceeded: evictDisposableStorage,
    trimQuirkHistoryStateRef,
  });

  const upgradeReport = useMemo<ReconciledUpgradeReport | null>(() => {
    if (!rawUpgradeReport) return null;
    return reconcileUpgradeReportWithProgress(rawUpgradeReport, {
      completedLessons,
      completedTaskIds,
      staleTaskIds,
      masteryStats: telemetry.masteryStats,
    });
  }, [rawUpgradeReport, completedLessons, completedTaskIds, staleTaskIds, telemetry.masteryStats]);

  const pendingUpgradeCount =
    upgradeReport && !upgradeReport.manualPreview ? upgradeReport.remainingCount : 0;

  // Once every real upgrade obligation is genuinely verified in rustc, clear the persisted
  // pending report from localStorage while letting the learner see the live "Verified!" state now.
  useEffect(() => {
    if (upgradeReport && !upgradeReport.manualPreview && upgradeReport.allSatisfied) {
      persistPendingUpgradeReport(null);
    }
  }, [upgradeReport]);

  const completionStateRef = useRef({ completedTaskIds, completedLessons, staleTaskIds });
  completionStateRef.current = { completedTaskIds, completedLessons, staleTaskIds };

  const toggleLessonComplete = useCallback(
    (targetLessonId?: number) => {
      const idToToggle = typeof targetLessonId === 'number' ? targetLessonId : activeLesson.id;
      const targetLesson = LESSON_BY_ID.get(idToToggle);
      const hasStaleTask = Boolean(
        targetLesson?.miniTasks.some((t) => completionStateRef.current.staleTaskIds.includes(t.id))
      );
      const isCurrentlyDone = completionStateRef.current.completedLessons.includes(idToToggle);
      // Refuse manual bypass when upgraded v3 steps in this lesson still require rustc verification
      if (hasStaleTask && !isCurrentlyDone) {
        return;
      }
      setCompletedLessons((prev) => toggleLessonInList(prev, idToToggle));
    },
    [activeLesson.id, setCompletedLessons]
  );

  const toggleTaskComplete = useCallback(
    (taskId: string) => {
      // Stale upgraded v3 tasks CANNOT be manually checked off — require real rustc verification
      if (completionStateRef.current.staleTaskIds.includes(taskId)) {
        return;
      }
      const wasDone = completionStateRef.current.completedTaskIds.includes(taskId);
      setCompletedTaskIds((prev) =>
        prev.includes(taskId) ? prev.filter((id) => id !== taskId) : [...prev, taskId]
      );
      if (!wasDone) {
        telemetry.setMasteryStats((prev) =>
          recordTaskCompletionEvidence(prev, taskId, {
            independence: 'manual',
            attempts: 0,
            hintsUsed: 0,
            completedAt: Date.now(),
          })
        );
      }
    },
    [setCompletedTaskIds, telemetry]
  );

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
    const storedMentor = loadStoredMentorMessages();
    return {
      ...buildBackupCurriculumMetadata(completedLessons, completedTaskIds),
      exportedAt: new Date().toISOString(),
      activeLessonId,
      completedLessons,
      completedTaskIds,
      ...(staleTaskIds.length > 0 ? { staleTaskIds } : {}),
      codeByLesson: buffers.codeByLesson,
      codeByTaskId: buffers.codeByTaskId,
      ...(Object.keys(buffers.lastPassingCodeByTaskId).length > 0
        ? { lastPassingCodeByTaskId: buffers.lastPassingCodeByTaskId }
        : {}),
      quirkHistoryByLesson: telemetry.quirkHistoryByLesson,
      activeTaskByLesson: buffers.activeTaskByLesson,
      errorCountsByLesson: telemetry.errorCountsByLesson,
      recentDrillTitlesByLesson: telemetry.recentDrillTitlesByLesson,
      masteryStats: telemetry.masteryStats,
      campFrontier: telemetry.campFrontier,
      rules,
      ...(storedMentor.length > 0 ? { mentorHistory: storedMentor } : {}),
      ...(telemetry.aiPredictQuestions.length > 0
        ? { aiPredictQuestions: telemetry.aiPredictQuestions }
        : {}),
    };
  }, [
    activeLessonId,
    completedLessons,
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
      setActiveLessonId(normalized.activeLessonId);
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
      persistMentorMessages(normalized.mentorHistory);
      persistAiPredictQuestions(normalized.aiPredictQuestions);
      persistCampFrontier(normalized.campFrontier);
      if (normalized.rules) {
        setRules(normalized.rules);
      }
      if (normalized.upgradeReport) {
        setRawUpgradeReport(normalized.upgradeReport);
        setIsUpgradeBannerMinimized(false);
        persistPendingUpgradeReport(normalized.upgradeReport);
      }
    },
    [
      buffers,
      setActiveLessonId,
      setCompletedLessons,
      setCompletedTaskIds,
      setRules,
      setStaleTaskIds,
      telemetry,
    ]
  );

  const resetAllStoredProgress = useCallback(() => {
    setActiveLessonId(getDefaultLesson().id);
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
    persistMentorMessages([]);
    persistAiPredictQuestions([]);
    persistCampFrontier(DEFAULT_CAMP_FRONTIER);
    setRawUpgradeReport(null);
    setIsUpgradeBannerMinimized(false);
    persistPendingUpgradeReport(null);
  }, [buffers, setActiveLessonId, setCompletedLessons, setCompletedTaskIds, setStaleTaskIds, telemetry]);

  return {
    activeLessonId,
    setActiveLessonId,
    activeLesson,
    completedLessons,
    completedTaskIds,
    staleTaskIds,
    codeByLesson: buffers.codeByLesson,
    setCodeByLesson: buffers.setCodeByLesson,
    codeByTaskId: buffers.codeByTaskId,
    setCodeByTaskId: buffers.setCodeByTaskId,
    lastPassingCodeByTaskId: buffers.lastPassingCodeByTaskId,
    recordPassingSnippet: buffers.recordPassingSnippet,
    currentCode: buffers.currentCode,
    activeTaskByLesson: buffers.activeTaskByLesson,
    setActiveTaskByLesson: buffers.setActiveTaskByLesson,
    activeTaskMeta: buffers.activeTaskMeta,
    activeDrill: buffers.activeDrill,
    setActiveDrill: buffers.setActiveDrill,
    drillResponse: buffers.drillResponse,
    setDrillResponse: buffers.setDrillResponse,
    errorCountsByLesson: telemetry.errorCountsByLesson,
    activeLessonErrorCounts: telemetry.activeLessonErrorCounts,
    weakErrorCodes: telemetry.weakErrorCodes,
    rules,
    setRules,
    rulesFingerprint,
    editorSplitPct,
    setEditorSplitPct,
    quirkHistory: telemetry.quirkHistory,
    allQuirkHistory: telemetry.allQuirkHistory,
    recentDrillTitlesByLesson: telemetry.recentDrillTitlesByLesson,
    masteryStats: telemetry.masteryStats,
    setMasteryStats: telemetry.setMasteryStats,
    campFrontier: telemetry.campFrontier,
    setCampFrontier: telemetry.setCampFrontier,
    aiPredictQuestions: telemetry.aiPredictQuestions,
    addAiPredictQuestion: telemetry.addAiPredictQuestion,
    syntaxHintUsedTaskIds: telemetry.syntaxHintUsedTaskIds,
    taskAttemptsById: telemetry.taskAttemptsById,
    learnerProgress: telemetry.learnerProgress,
    progressSummary: telemetry.progressSummary,
    addQuirkQA: telemetry.addQuirkQA,
    clearQuirkHistory: telemetry.clearQuirkHistory,
    recordDrillTitle: telemetry.recordDrillTitle,
    recordDrillPass: telemetry.recordDrillPass,
    markSyntaxHintUsed: telemetry.markSyntaxHintUsed,
    incrementTaskAttempt: telemetry.incrementTaskAttempt,
    clearTaskAttemptMeta: telemetry.clearTaskAttemptMeta,
    recordDiagnosticsForAdaptiveDrills: telemetry.recordDiagnosticsForAdaptiveDrills,
    decayResolvedErrorCounts: telemetry.decayResolvedErrorCounts,
    clearErrorCounts: telemetry.clearErrorCounts,
    toggleLessonComplete,
    toggleTaskComplete,
    markTaskAndLessonPassed,
    upgradeReport,
    pendingUpgradeCount,
    isUpgradeBannerMinimized,
    setIsUpgradeBannerMinimized,
    toggleUpgradeBannerMinimized,
    dismissUpgradeReport,
    openWhatsNewReport,
    exportProgress,
    applyImportedProgress,
    resetAllStoredProgress,
  };
}
