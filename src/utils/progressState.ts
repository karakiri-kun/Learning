import {
  DEFAULT_CAMP_FRONTIER,
  DEFAULT_MASTERY_STATS,
  sanitizeCampFrontier,
  sanitizeMasteryStats,
} from './masteryEngine';
import type { LessonSpec } from '../types/workbench';
import type { WorkbenchProgressBackup } from './progressBackup';

/**
 * Pure toggle for a lesson ID in the completed lessons list.
 */
export function toggleLessonInList(completedLessons: number[], lessonId: number): number[] {
  return completedLessons.includes(lessonId)
    ? completedLessons.filter((id) => id !== lessonId)
    : [...completedLessons, lessonId];
}

/**
 * Pure computation of updated task and lesson completion lists when a guided practice step passes.
 * Under v4 Mandatory Mastery Gates, completing all guided steps verifies Stage A and clears any
 * stale upgrade obligation, while `completedLessons` only advances when `gatePassed` is true.
 */
export function computeTaskAndLessonCompletion(params: {
  completedTaskIds: string[];
  completedLessons: number[];
  staleTaskIds?: string[];
  activeLesson: LessonSpec;
  passedTaskId: string;
  gatePassed?: boolean;
}): {
  nextTaskIds: string[];
  nextCompletedLessons: number[];
  nextStaleTaskIds: string[];
  lessonNewlyCompleted: boolean;
  allGuidedStepsPassed: boolean;
} {
  const {
    completedTaskIds,
    completedLessons,
    staleTaskIds = [],
    activeLesson,
    passedTaskId,
    gatePassed = false,
  } = params;
  const nextTaskIds = completedTaskIds.includes(passedTaskId)
    ? completedTaskIds
    : [...completedTaskIds, passedTaskId];

  const nextStaleTaskIds = staleTaskIds.includes(passedTaskId)
    ? staleTaskIds.filter((id) => id !== passedTaskId)
    : staleTaskIds;

  const hasRemainingStaleInLesson = activeLesson.miniTasks.some((t) =>
    nextStaleTaskIds.includes(t.id)
  );
  const allGuidedStepsPassed =
    !hasRemainingStaleInLesson &&
    activeLesson.miniTasks.every((t) => nextTaskIds.includes(t.id));
  const alreadyDone = completedLessons.includes(activeLesson.id);
  const lessonNewlyCompleted = allGuidedStepsPassed && gatePassed && !alreadyDone;
  const nextCompletedLessons = lessonNewlyCompleted
    ? [...completedLessons, activeLesson.id]
    : completedLessons;

  return {
    nextTaskIds,
    nextCompletedLessons,
    nextStaleTaskIds,
    lessonNewlyCompleted,
    allGuidedStepsPassed,
  };
}

/**
 * Normalizes an imported progress backup into a complete session snapshot so stale
 * drills, error counts, or recent drill titles from a previous session never bleed through.
 */
export function normalizeImportedBackupState(
  backup: WorkbenchProgressBackup,
  defaultActiveTaskMap: Record<number, { id: string | null; label: string }>
) {
  return {
    activeLessonId: backup.activeLessonId,
    completedLessons: backup.completedLessons,
    completedTaskIds: backup.completedTaskIds,
    staleTaskIds: backup.staleTaskIds ?? [],
    codeByLesson: backup.codeByLesson,
    codeByTaskId: backup.codeByTaskId ?? {},
    lastPassingCodeByTaskId: backup.lastPassingCodeByTaskId ?? {},
    quirkHistoryByLesson: backup.quirkHistoryByLesson,
    activeTaskByLesson: backup.activeTaskByLesson
      ? { ...defaultActiveTaskMap, ...backup.activeTaskByLesson }
      : defaultActiveTaskMap,
    activeDrillByLesson: {} as Record<number, null>,
    drillResponseByLesson: {} as Record<number, null>,
    errorCountsByLesson: backup.errorCountsByLesson ?? {},
    recentDrillTitlesByLesson: backup.recentDrillTitlesByLesson ?? {},
    masteryStats: backup.masteryStats
      ? sanitizeMasteryStats(backup.masteryStats)
      : DEFAULT_MASTERY_STATS,
    campFrontier: backup.campFrontier
      ? sanitizeCampFrontier(backup.campFrontier)
      : DEFAULT_CAMP_FRONTIER,
    rules: backup.rules ?? null,
    mentorHistory: backup.mentorHistory ?? [],
    aiPredictQuestions: backup.aiPredictQuestions ?? [],
    upgradeReport: backup.upgradeReport ?? null,
  };
}

/**
 * Pure decision helper for loading a guided mini-task into the Rust editor.
 *
 * - In-progress (uncompleted, non-stale) tasks restore any saved draft from `codeByTaskId`.
 * - Completed tasks, steps inside a completed lesson, stale upgraded tasks, or explicit
 *   `forceStarter` requests always reset cleanly to `task.starterCode` (the learner's last
 *   verified solution remains safely accessible via `lastPassingCodeByTaskId` / "Restore Pass").
 */
export function resolveTaskLoadPlan(params: {
  taskId: string;
  targetLessonId: number;
  starterCode: string;
  savedTaskCode?: string;
  completedTaskIds: readonly string[];
  completedLessons: readonly number[];
  staleTaskIds?: readonly string[];
  forceStarter?: boolean;
}): { code: string; resetToStarter: boolean } {
  const {
    taskId,
    targetLessonId,
    starterCode,
    savedTaskCode,
    completedTaskIds,
    completedLessons,
    staleTaskIds = [],
    forceStarter = false,
  } = params;

  const isCompletedTask = completedTaskIds.includes(taskId);
  const isCompletedLesson = completedLessons.includes(targetLessonId);
  const isStaleTask = staleTaskIds.includes(taskId);
  const resetToStarter =
    forceStarter || isCompletedTask || isCompletedLesson || isStaleTask;

  if (resetToStarter) {
    return { code: starterCode, resetToStarter: true };
  }

  return {
    code:
      typeof savedTaskCode === 'string' && savedTaskCode.trim().length > 0
        ? savedTaskCode
        : starterCode,
    resetToStarter: false,
  };
}


