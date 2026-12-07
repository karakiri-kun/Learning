import { VALID_LESSON_IDS, VALID_TASK_IDS } from '../data/lessonRegistry';
import type { CourseId, MathCourseProgress } from '../types/course';
import type { MasteryStats, PlannerState } from '../types/workbench';
import type { WorkbenchProgressBackup } from './progressBackup';

/**
 * Canonical domain entity validators shared across LocalStorage hydration,
 * JSON backup import/export, and Firestore cloud-sync merges.
 */
export function isValidStoredLessonId(raw: unknown): raw is number {
  return typeof raw === 'number' && Number.isInteger(raw) && VALID_LESSON_IDS.has(raw);
}

export function clampValidLessonId(raw: unknown, fallback: number | null = null): number | null {
  return isValidStoredLessonId(raw) ? raw : fallback;
}

export function sanitizeValidLessonIdList(raw: unknown): number[] | null {
  if (!Array.isArray(raw)) return null;
  return [...new Set(raw.filter(isValidStoredLessonId))];
}

export function sanitizeValidTaskIdList(raw: unknown): string[] | null {
  if (!Array.isArray(raw)) return null;
  return [
    ...new Set(
      raw.filter((x): x is string => typeof x === 'string' && VALID_TASK_IDS.has(x))
    ),
  ];
}

export function sanitizeEditorSplitPct(
  raw: unknown,
  minPct = 28,
  maxPct = 76
): number | null {
  return typeof raw === 'number' && Number.isFinite(raw) && raw >= minPct && raw <= maxPct
    ? raw
    : null;
}

export function sanitizeMathCourseProgress(
  raw: unknown,
  defaultModuleId: string
): MathCourseProgress | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  const activeModuleId =
    typeof obj.activeModuleId === 'string' && obj.activeModuleId.trim().length > 0
      ? obj.activeModuleId.trim()
      : defaultModuleId;
  const completedProblemIds = Array.isArray(obj.completedProblemIds)
    ? [...new Set(obj.completedProblemIds.filter((id): id is string => typeof id === 'string'))]
    : [];
  const passedTrapIds = Array.isArray(obj.passedTrapIds)
    ? [...new Set(obj.passedTrapIds.filter((id): id is string => typeof id === 'string'))]
    : [];
  const attemptsByItemId: Record<string, number> = {};
  if (obj.attemptsByItemId && typeof obj.attemptsByItemId === 'object') {
    for (const [key, val] of Object.entries(obj.attemptsByItemId as Record<string, unknown>)) {
      if (typeof val === 'number' && Number.isFinite(val) && val >= 0) {
        attemptsByItemId[key] = Math.floor(val);
      }
    }
  }
  return {
    activeModuleId,
    completedProblemIds,
    passedTrapIds,
    attemptsByItemId,
  };
}

export function buildPlannerRestoreBackupPayload(params: {
  activeCourseId?: CourseId;
  activeLessonId: number;
  completedLessons: number[];
  completedTaskIds: string[];
  staleTaskIds: string[];
  masteryStats: MasteryStats;
  mathProgress?: { probability?: MathCourseProgress; signals?: MathCourseProgress };
  plannerState: PlannerState;
}): WorkbenchProgressBackup {
  return {
    schema: 'rust-workbench-progress.v2',
    exportedAt: new Date().toISOString(),
    ...(params.activeCourseId ? { activeCourseId: params.activeCourseId } : {}),
    activeLessonId: params.activeLessonId,
    completedLessons: params.completedLessons,
    completedTaskIds: params.completedTaskIds,
    staleTaskIds: params.staleTaskIds,
    codeByLesson: {},
    quirkHistoryByLesson: {},
    masteryStats: params.masteryStats,
    ...(params.mathProgress ? { mathProgress: params.mathProgress } : {}),
    plannerState: params.plannerState,
  };
}
