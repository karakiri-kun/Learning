import { getDefaultMathModuleId } from '../data/courses/mathCourseMeta';
import type { MathCourseId, MathCourseProgress } from '../types/course';
import type { MasteryStats } from '../types/workbench';
import { CLOUD_SCHEMA_VERSION, sanitizeCloudId } from './cloudSyncPrimitives';
import type {
  CloudCourseProgressRecord,
  CloudCustomProblemRecord,
  CloudProblemAttemptRecord,
} from './cloudSyncMerge';
import { MATH_COURSE_PROGRESS_SPECS } from './math/mathProgressMerge';

const CUSTOM_PROBLEMS_KEY = 'rbw_custom_problem_bank_v1';
const DELETED_CUSTOM_IDS_KEY = 'rbw_deleted_custom_problem_ids_v1';
const RECENT_ATTEMPTS_KEY = 'rbw_recent_attempts_v1';

export function readStoredCustomProblems(): CloudCustomProblemRecord[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(CUSTOM_PROBLEMS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is CloudCustomProblemRecord =>
        Boolean(item && typeof item === 'object' && typeof item.problemId === 'string')
    );
  } catch {
    return [];
  }
}

export function writeStoredCustomProblems(records: readonly CloudCustomProblemRecord[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CUSTOM_PROBLEMS_KEY, JSON.stringify(records.slice(0, 80)));
  } catch {
    // ignore storage quota
  }
}

export function readDeletedCustomProblemIds(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(DELETED_CUSTOM_IDS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return [
      ...new Set(
        parsed
          .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
          .map((id) => sanitizeCloudId(id, 'deleted'))
      ),
    ].slice(0, 120);
  } catch {
    return [];
  }
}

export function writeDeletedCustomProblemIds(ids: readonly string[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(DELETED_CUSTOM_IDS_KEY, JSON.stringify(ids.slice(0, 120)));
  } catch {
    // ignore storage quota
  }
}

export function readStoredRecentAttempts(): CloudProblemAttemptRecord[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(RECENT_ATTEMPTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is CloudProblemAttemptRecord =>
          Boolean(
            item &&
              typeof item === 'object' &&
              typeof item.problemId === 'string' &&
              typeof item.createdAtMs === 'number'
          )
      )
      .slice(0, 80);
  } catch {
    return [];
  }
}

export function writeStoredRecentAttempts(attempts: readonly CloudProblemAttemptRecord[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(RECENT_ATTEMPTS_KEY, JSON.stringify(attempts.slice(0, 80)));
  } catch {
    // ignore storage quota
  }
}

export function clearStoredCloudSyncLocalData(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(CUSTOM_PROBLEMS_KEY);
    window.localStorage.removeItem(DELETED_CUSTOM_IDS_KEY);
    window.localStorage.removeItem(RECENT_ATTEMPTS_KEY);
  } catch {
    // ignore storage errors
  }
}

/**
 * Builds normalized per-course Firestore progress documents for Rust and all 4 pure-math courses.
 */
export function buildPerCourseProgressDocs(params: {
  activeLessonId: number;
  completedTaskIds: readonly string[];
  masteryStats: MasteryStats;
  mathProgressByCourse?: Partial<Record<MathCourseId, MathCourseProgress>>;
  probabilityProgress?: MathCourseProgress;
  signalsProgress?: MathCourseProgress;
}): CloudCourseProgressRecord[] {
  const {
    activeLessonId,
    completedTaskIds,
    masteryStats,
    mathProgressByCourse,
    probabilityProgress,
    signalsProgress,
  } = params;
  const solvedDrills = masteryStats.solvedDrillIds ?? [];
  const passedQuestions = masteryStats.passedQuestionIds ?? [];

  const resolvedByCourse: Partial<Record<MathCourseId, MathCourseProgress | undefined>> = {
    ...mathProgressByCourse,
    probability: mathProgressByCourse?.probability ?? probabilityProgress,
    'signals-systems': mathProgressByCourse?.['signals-systems'] ?? signalsProgress,
  };

  const docs: CloudCourseProgressRecord[] = [
    {
      courseId: 'rust',
      schemaVersion: CLOUD_SCHEMA_VERSION,
      activeUnitId: `lesson-${activeLessonId}`,
      completedItemIds: [...new Set([...completedTaskIds, ...passedQuestions])].slice(0, 250),
      passedSecondaryIds: solvedDrills.slice(0, 250),
    },
  ];

  for (const spec of MATH_COURSE_PROGRESS_SPECS) {
    const progress = resolvedByCourse[spec.courseId];
    if (!progress) continue;
    docs.push({
      courseId: spec.courseId,
      schemaVersion: CLOUD_SCHEMA_VERSION,
      activeUnitId: progress.activeModuleId || getDefaultMathModuleId(spec.courseId),
      completedItemIds: [...new Set(progress.completedProblemIds)].slice(0, 250),
      passedSecondaryIds: [...new Set(progress.passedTrapIds)].slice(0, 250),
      attemptsByItemId: progress.attemptsByItemId,
    });
  }

  return docs;
}
