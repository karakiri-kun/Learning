/**
 * Central Browser Storage Registry (`src/utils/storageRegistry.ts`).
 *
 * Documents and categorizes browser storage keys across `localStorage` and
 * `sessionStorage` so cache eviction (`useGovernanceRuntime`), diagnostics, and
 * Doctor Check [19] completeness enforcement operate on a single declarative
 * manifest with zero heavy runtime imports.
 */

import type { StorageBackend, StorageCategory } from '../../shared/objectKinds';

export type { StorageBackend, StorageCategory };

export interface StorageKeyDescriptor {
  readonly key: string;
  readonly backend: StorageBackend;
  readonly category: StorageCategory;
  readonly owner: string;
}

export const STORAGE_REGISTRY: readonly StorageKeyDescriptor[] = [
  // Non-essential caches (safe to evict without losing learner progress)
  { key: 'rbw.execCache.v2', backend: 'sessionStorage', category: 'cache', owner: 'useRustRunner' },
  { key: 'rbw.prefetchQueue.v3', backend: 'sessionStorage', category: 'cache', owner: 'useDrillPrefetchAndQuiz' },
  { key: 'rbw.staleChunkReloadAt', backend: 'sessionStorage', category: 'cache', owner: 'chunkLoadRecovery' },
  { key: 'rbw.pendingChessRoom.v1', backend: 'sessionStorage', category: 'cache', owner: 'src/utils/labRegistry.ts' },
  { key: 'mastery-workbench:governance-runtime-cache:v1', backend: 'localStorage', category: 'cache', owner: 'useGovernanceRuntime' },

  // Governance, auth session & curriculum upgrade metadata
  { key: 'mastery-workbench:governance-preview:v1', backend: 'localStorage', category: 'governance', owner: 'useGovernanceRuntime' },
  { key: 'mastery-workbench:seen-course-revisions:v1', backend: 'localStorage', category: 'governance', owner: 'useGovernanceRuntime' },
  { key: 'rbw.curriculumRules.v1', backend: 'localStorage', category: 'governance', owner: 'progressStorageKeys' },
  { key: 'rbw.curriculumVersion.v1', backend: 'localStorage', category: 'governance', owner: 'progressStorageKeys' },
  { key: 'rbw.lessonRevisions.v1', backend: 'localStorage', category: 'governance', owner: 'progressStorageKeys' },
  { key: 'rbw.pendingUpgradeReport.v1', backend: 'localStorage', category: 'governance', owner: 'progressStorageKeys' },
  { key: 'rbw.staleTaskIds.v1', backend: 'localStorage', category: 'governance', owner: 'progressStorageKeys' },
  { key: 'rbw_last_cloud_owner_uid_v1', backend: 'localStorage', category: 'governance', owner: 'cloudSyncPrimitives' },
  { key: 'rbw_supabase_pkce_verifier_v1', backend: 'sessionStorage', category: 'governance', owner: 'supabaseRestPrimitives' },
  { key: 'rbw_supabase_session_v1', backend: 'localStorage', category: 'governance', owner: 'supabaseRestPrimitives' },

  // Retention, BKT, calibration & metacognitive telemetry
  { key: 'rbw.fsrsDeck.v1', backend: 'localStorage', category: 'progress', owner: 'fsrsStorage' },
  { key: 'mw_cram_bkt_v1', backend: 'localStorage', category: 'progress', owner: 'cramBktMastery' },
  { key: 'mw_cram_calibration_v1', backend: 'localStorage', category: 'progress', owner: 'cramAdaptiveCalibration' },
  { key: 'rbw.mockHistory.v1', backend: 'localStorage', category: 'progress', owner: 'mockExamHistory' },
  { key: 'rbw_focus_drift_log_v1', backend: 'localStorage', category: 'progress', owner: 'metacognitiveDiagnostics' },

  // Course hub, enrollment & math course progress
  { key: 'rbw.activeCourseId.v1', backend: 'localStorage', category: 'progress', owner: 'useCourseHub' },
  { key: 'rbw.enrolledCourses.v1', backend: 'localStorage', category: 'progress', owner: 'courseEnrollment' },
  { key: 'rbw.courseProgress.engMath.v1', backend: 'localStorage', category: 'progress', owner: 'mathProgressMerge' },
  { key: 'rbw.courseProgress.german-reading.v1', backend: 'localStorage', category: 'progress', owner: 'mathProgressMerge' },
  { key: 'rbw.courseProgress.ieee754.v1', backend: 'localStorage', category: 'progress', owner: 'mathProgressMerge' },
  { key: 'rbw.courseProgress.linalg.v1', backend: 'localStorage', category: 'progress', owner: 'mathProgressMerge' },
  { key: 'rbw.courseProgress.microprocessor.v1', backend: 'localStorage', category: 'progress', owner: 'mathProgressMerge' },
  { key: 'rbw.courseProgress.probability.v1', backend: 'localStorage', category: 'progress', owner: 'mathProgressMerge' },
  { key: 'rbw.courseProgress.signals.v1', backend: 'localStorage', category: 'progress', owner: 'mathProgressMerge' },

  // Cram schedules & math scratchpad
  { key: 'rbw_em_cram_schedule_v1', backend: 'localStorage', category: 'progress', owner: 'cramScheduleHelpers' },
  { key: 'rbw_ger_cram_schedule_v1', backend: 'localStorage', category: 'progress', owner: 'cramScheduleHelpers' },
  { key: 'rbw_ieee_cram_schedule_v1', backend: 'localStorage', category: 'progress', owner: 'cramScheduleHelpers' },
  { key: 'rbw_la_cram_schedule_v1', backend: 'localStorage', category: 'progress', owner: 'cramScheduleHelpers' },
  { key: 'rbw_mp_cram_schedule_v1', backend: 'localStorage', category: 'progress', owner: 'cramScheduleHelpers' },
  { key: 'rbw_prob_cram_schedule_v1', backend: 'localStorage', category: 'progress', owner: 'cramScheduleHelpers' },
  { key: 'rbw_sns_cram_schedule_v1', backend: 'localStorage', category: 'progress', owner: 'cramScheduleHelpers' },
  { key: 'rbw_math_scratch_v1', backend: 'localStorage', category: 'progress', owner: 'scratchStorage' },

  // Rust workbench progress, drills & mastery state
  { key: 'rbw.activeLessonId.v1', backend: 'localStorage', category: 'progress', owner: 'progressStorageKeys' },
  { key: 'rbw.activeTaskByLesson.v1', backend: 'localStorage', category: 'progress', owner: 'progressStorageKeys' },
  { key: 'rbw.activeDrillByLesson.v1', backend: 'localStorage', category: 'progress', owner: 'progressStorageKeys' },
  { key: 'rbw.codeByLesson.v2', backend: 'localStorage', category: 'progress', owner: 'progressStorageKeys' },
  { key: 'rbw.codeByTaskId.v1', backend: 'localStorage', category: 'progress', owner: 'progressStorageKeys' },
  { key: 'rbw.lastPassingCodeByTaskId.v1', backend: 'localStorage', category: 'progress', owner: 'progressStorageKeys' },
  { key: 'rbw.completedLessons', backend: 'localStorage', category: 'progress', owner: 'courseEnrollment' },
  { key: 'rbw.completedLessons.v1', backend: 'localStorage', category: 'progress', owner: 'progressStorageKeys' },
  { key: 'rbw.completedTasks.v2', backend: 'localStorage', category: 'progress', owner: 'progressStorageKeys' },
  { key: 'rbw.drillResponseByLesson.v1', backend: 'localStorage', category: 'progress', owner: 'progressStorageKeys' },
  { key: 'rbw.errorCountsByLesson.v1', backend: 'localStorage', category: 'progress', owner: 'progressStorageKeys' },
  { key: 'rbw.mastery.v1', backend: 'localStorage', category: 'progress', owner: 'progressStorageKeys' },
  { key: 'rbw.quirkHistoryByLesson.v1', backend: 'localStorage', category: 'progress', owner: 'progressStorageKeys' },
  { key: 'rbw.recentDrillTitlesByLesson.v1', backend: 'localStorage', category: 'progress', owner: 'progressStorageKeys' },
  { key: 'rbw.syntaxHintUsedTasks.v1', backend: 'localStorage', category: 'progress', owner: 'progressStorageKeys' },
  { key: 'rbw.taskAttemptsById.v1', backend: 'localStorage', category: 'progress', owner: 'progressStorageKeys' },
  { key: 'rbw.aiPredictQuestions.v1', backend: 'localStorage', category: 'progress', owner: 'aiPredictStorage' },
  { key: 'rbw.campFrontier.v1', backend: 'localStorage', category: 'progress', owner: 'campTypes' },

  // Session continuity, planner, cloud-sync bank, mentor & restore points
  { key: 'rbw.problemDrafts.v1', backend: 'localStorage', category: 'progress', owner: 'sessionContinuity' },
  { key: 'rbw.lessonProgress.v1', backend: 'localStorage', category: 'progress', owner: 'sessionContinuity' },
  { key: 'rbw.lastActiveSession.v1', backend: 'localStorage', category: 'progress', owner: 'sessionContinuity' },
  { key: 'rbw.topicSessionMemory.v1', backend: 'localStorage', category: 'progress', owner: 'topicFocusMode' },
  { key: 'rbw.studyPlanner.v1', backend: 'localStorage', category: 'progress', owner: 'plannerStorage' },
  { key: 'rbw_study_planner_v1', backend: 'localStorage', category: 'progress', owner: 'workbenchLightSummary' },
  { key: 'rbw_native_calendar_events_v1', backend: 'localStorage', category: 'progress', owner: 'src/utils/planner/nativeCalendarStore.ts' },
  { key: 'rbw_custom_problem_bank_v1', backend: 'localStorage', category: 'progress', owner: 'cloudSyncLocalStore' },
  { key: 'rbw_deleted_custom_problem_ids_v1', backend: 'localStorage', category: 'progress', owner: 'cloudSyncLocalStore' },
  { key: 'rbw_recent_attempts_v1', backend: 'localStorage', category: 'progress', owner: 'cloudSyncLocalStore' },
  { key: 'rbw.lastAutoRestorePointDay.v1', backend: 'localStorage', category: 'progress', owner: 'restorePointDb' },
  { key: 'rbw.restorePointsFallback.v1', backend: 'localStorage', category: 'progress', owner: 'restorePointDb' },
  { key: 'rbw.germanCustomPassages.v1', backend: 'localStorage', category: 'progress', owner: 'customPassageStore' },
  { key: 'rbw.mentorHistory.v1', backend: 'localStorage', category: 'progress', owner: 'useMasteryMentor' },
  { key: 'rbw.mentorMemories.v1', backend: 'localStorage', category: 'progress', owner: 'mentorMemoryStore' },
  { key: 'rbw.mistakeNotebookNotes.v1', backend: 'localStorage', category: 'progress', owner: 'mistakeNotebook' },

  // Preferences & UI layout state
  { key: 'mw_ui_language', backend: 'localStorage', category: 'preference', owner: 'i18n' },
  { key: 'rbw_cloud_sync_enabled_v1', backend: 'localStorage', category: 'preference', owner: 'useCloudSync' },
  { key: 'rbw.aiProviderConfig.v1', backend: 'localStorage', category: 'preference', owner: 'localLlmClient' },
  { key: 'rbw.autoTailorPredict.v1', backend: 'localStorage', category: 'preference', owner: 'usePredictSession' },
  { key: 'rbw.fsrsCalibration.v1', backend: 'localStorage', category: 'preference', owner: 'fsrsCalibration' },
  { key: 'rbw_audio_muted_v1', backend: 'localStorage', category: 'preference', owner: 'audioChime' },
  { key: 'rbw_focus_audio_presets_v1', backend: 'localStorage', category: 'preference', owner: 'focusAudioYoutube' },
  { key: 'rbw.discordIntegration.v1', backend: 'localStorage', category: 'preference', owner: 'discordIntegration' },
  { key: 'rbw.googleCalendarMeta.v1', backend: 'localStorage', category: 'preference', owner: 'plannerStorage' },
  { key: 'rbw.editorSplitPct.v1', backend: 'localStorage', category: 'preference', owner: 'progressStorageKeys' },
  { key: 'rbw.leftPanePct.v1', backend: 'localStorage', category: 'preference', owner: 'workspaceLayout' },
  { key: 'rbw.mentorWidthPx.v1', backend: 'localStorage', category: 'preference', owner: 'workspaceLayout' },
  { key: 'rbw.chessPrefs.v1', backend: 'localStorage', category: 'preference', owner: 'chessStorageDb' },
  { key: 'rbw_chess_training_goal_v1', backend: 'localStorage', category: 'preference', owner: 'src/utils/chess/chessGoals.ts' },
  { key: 'rbw_chess_dossiers_v1', backend: 'localStorage', category: 'progress', owner: 'src/utils/chess/chessDossierStore.ts' },
  { key: 'rbw_finance_drill_progress_v1', backend: 'localStorage', category: 'progress', owner: 'src/utils/finance/financeDrillStore.ts' },
  { key: 'rbw_finance_dossiers_v1', backend: 'localStorage', category: 'progress', owner: 'src/utils/finance/financeDossierStore.ts' },
  { key: 'rbw_ai_capability_metrics_v1', backend: 'localStorage', category: 'progress', owner: 'src/utils/ai/aiCapabilityMetrics.ts' },
  { key: 'rbw.pinnedLabs.v1', backend: 'localStorage', category: 'preference', owner: 'src/utils/labRegistry.ts' },

  // IndexedDB databases
  { key: 'rbw-chess-db', backend: 'indexedDB', category: 'progress', owner: 'chessStorageDb' },
  { key: 'rbw-finance-db', backend: 'indexedDB', category: 'progress', owner: 'financeStorageDb' },
  { key: 'rbw-exec-cache-v1', backend: 'indexedDB', category: 'cache', owner: 'execCacheDb' },
  { key: 'rbw-local-first-v1', backend: 'indexedDB', category: 'progress', owner: 'localFirstOutboxDb' },
  { key: 'mastery_workbench_restore_points_v1', backend: 'indexedDB', category: 'governance', owner: 'restorePointDb' },
] as const;

const NON_ESSENTIAL_CACHE_KEYS: readonly StorageKeyDescriptor[] = STORAGE_REGISTRY.filter(
  (entry) => entry.category === 'cache'
);

/**
 * Evicts all registered non-essential cache keys across both `localStorage` and
 * `sessionStorage` (plus any legacy `exec-cache`/`runtime-cache` keys) without
 * touching learner progress or preferences.
 */
export function clearNonEssentialStorageCaches(): number {
  if (typeof window === 'undefined') return 0;
  let cleared = 0;

  for (const entry of NON_ESSENTIAL_CACHE_KEYS) {
    if (entry.backend === 'indexedDB') continue;
    try {
      const store = entry.backend === 'sessionStorage' ? window.sessionStorage : window.localStorage;
      if (store && store.getItem(entry.key) !== null) {
        store.removeItem(entry.key);
        cleared += 1;
      }
    } catch {
      // Ignore storage access errors
    }
  }

  try {
    const legacyKeys: string[] = [];
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const key = window.localStorage.key(i);
      if (key && (key.includes('exec-cache') || key.includes('runtime-cache'))) {
        legacyKeys.push(key);
      }
    }
    for (const key of legacyKeys) {
      window.localStorage.removeItem(key);
      cleared += 1;
    }
  } catch {
    // Ignore storage access errors
  }

  return cleared;
}
