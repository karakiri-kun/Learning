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
 * Separating this from React hooks eliminates nested setState calls inside updater callbacks.
 */
export function computeTaskAndLessonCompletion(params: {
  completedTaskIds: string[];
  completedLessons: number[];
  staleTaskIds?: string[];
  activeLesson: LessonSpec;
  passedTaskId: string;
}): {
  nextTaskIds: string[];
  nextCompletedLessons: number[];
  nextStaleTaskIds: string[];
  lessonNewlyCompleted: boolean;
} {
  const {
    completedTaskIds,
    completedLessons,
    staleTaskIds = [],
    activeLesson,
    passedTaskId,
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
  const allStepsPassed =
    !hasRemainingStaleInLesson &&
    activeLesson.miniTasks.every((t) => nextTaskIds.includes(t.id));
  const alreadyDone = completedLessons.includes(activeLesson.id);
  const lessonNewlyCompleted = allStepsPassed && !alreadyDone;
  const nextCompletedLessons = lessonNewlyCompleted
    ? [...completedLessons, activeLesson.id]
    : completedLessons;

  return { nextTaskIds, nextCompletedLessons, nextStaleTaskIds, lessonNewlyCompleted };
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

