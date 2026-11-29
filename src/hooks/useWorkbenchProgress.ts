import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { DEFAULT_CURRICULUM_RULES, DEFAULT_LESSONS } from '../data/curriculum';
import {
  buildWhatsNewCatalogReport,
  reconcileUpgradeReportWithProgress,
} from '../data/curriculumManifest';
import {
  getDefaultLesson,
  VALID_LESSON_IDS,
  VALID_TASK_IDS,
} from '../data/lessonRegistry';
import { runLocalStorageCurriculumMigration } from '../utils/curriculumMigration';
import {
  DEFAULT_CAMP_FRONTIER,
  DEFAULT_MASTERY_STATS,
  clampLessonIdToUnlocked,
  evaluateCurriculumGates,
  persistAiPredictQuestions,
  persistCampFrontier,
  recordTaskCompletionEvidence,
} from '../utils/masteryEngine';
import {
  computeTaskAndLessonCompletion,
  normalizeImportedBackupState,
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

  const [rawActiveLessonId, setRawActiveLessonId] = useDebouncedLocalStorage<number>(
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

  const gateSnapshot = useMemo(
    () =>
      evaluateCurriculumGates({
        lessons: DEFAULT_LESSONS,
        completedTaskIds,
        staleTaskIds,
        masteryStats: telemetry.masteryStats,
        aiPredictQuestions: telemetry.aiPredictQuestions,
      }),
    [completedTaskIds, staleTaskIds, telemetry.masteryStats, telemetry.aiPredictQuestions]
  );

  const gateSnapshotRef = useRef(gateSnapshot);
  gateSnapshotRef.current = gateSnapshot;

  const verifiedCompletedLessons = gateSnapshot.verifiedCompletedLessons;
  const activeLessonId = clampLessonIdToUnlocked(rawActiveLessonId, gateSnapshot);
  const activeLesson = useMemo(
    () => DEFAULT_LESSONS.find((l) => l.id === activeLessonId) ?? DEFAULT_LESSONS[0],
    [activeLessonId]
  );
  const activeLessonGateStatus = gateSnapshot.byLessonId[activeLesson.id];

  // Keep persisted completedLessons strictly synchronized with v4 verified Mastery Gate completions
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

  // Manual lesson & task completion toggles are disabled under v4 Mandatory Mastery Gates:
  // every step and lesson completion requires real rustc & Mastery Gate proof.
  const toggleLessonComplete = useCallback((_targetLessonId?: number) => {
    // Intentionally disabled — completion is strictly computed from verified Mastery Gates.
  }, []);

  const toggleTaskComplete = useCallback((_taskId: string) => {
    // Intentionally disabled — guided steps require real rustc verification.
  }, []);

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
      ...buildBackupCurriculumMetadata(verifiedCompletedLessons, completedTaskIds),
      exportedAt: new Date().toISOString(),
      activeLessonId,
      completedLessons: verifiedCompletedLessons,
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
    persistMentorMessages([]);
    persistAiPredictQuestions([]);
    persistCampFrontier(DEFAULT_CAMP_FRONTIER);
    setRawUpgradeReport(null);
    setIsUpgradeBannerMinimized(false);
    persistPendingUpgradeReport(null);
  }, [
    buffers,
    setRawActiveLessonId,
    setCompletedLessons,
    setCompletedTaskIds,
    setStaleTaskIds,
    telemetry,
  ]);

  return {
    activeLessonId,
    setActiveLessonId,
    activeLesson,
    completedLessons: verifiedCompletedLessons,
    gateSnapshot,
    activeLessonGateStatus,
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
