import { IEEE_STANDALONE_LESSON_IDS } from '../data/courseCatalog';
import type { MathCourseProgress } from '../types/course';
import type { MasteryStats } from '../types/workbench';
import {
  CLOUD_SCHEMA_VERSION,
  sanitizeCloudId,
  type CloudCourseProgressRecord,
  type CloudCustomProblemRecord,
  type CloudProblemAttemptRecord,
} from './cloudSyncMerge';

const CUSTOM_PROBLEMS_KEY = 'rbw_custom_problem_bank_v1';
const DELETED_CUSTOM_IDS_KEY = 'rbw_deleted_custom_problem_ids_v1';
const RECENT_ATTEMPTS_KEY = 'rbw_recent_attempts_v1';

const IEEE_LESSON_SET = new Set<number>(IEEE_STANDALONE_LESSON_IDS);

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

/**
 * Builds normalized per-course Firestore progress documents for Rust, IEEE 754, Probability, and Signals & Systems.
 */
export function buildPerCourseProgressDocs(params: {
  activeLessonId: number;
  completedTaskIds: readonly string[];
  masteryStats: MasteryStats;
  probabilityProgress: MathCourseProgress;
  signalsProgress?: MathCourseProgress;
}): CloudCourseProgressRecord[] {
  const { activeLessonId, completedTaskIds, masteryStats, probabilityProgress, signalsProgress } =
    params;
  const ieeeTaskIds = completedTaskIds.filter((id) => /^l1[1-4]-/.test(id));
  const rustTaskIds = completedTaskIds.filter((id) => !/^l1[1-4]-/.test(id));
  const solvedDrills = masteryStats.solvedDrillIds ?? [];
  const passedQuestions = masteryStats.passedQuestionIds ?? [];

  const docs: CloudCourseProgressRecord[] = [
    {
      courseId: 'rust',
      schemaVersion: CLOUD_SCHEMA_VERSION,
      activeUnitId: `lesson-${IEEE_LESSON_SET.has(activeLessonId) ? 1 : activeLessonId}`,
      completedItemIds: [...new Set([...rustTaskIds, ...passedQuestions])].slice(
        0,
        250
      ),
      passedSecondaryIds: solvedDrills.slice(0, 250),
    },
    {
      courseId: 'ieee754',
      schemaVersion: CLOUD_SCHEMA_VERSION,
      activeUnitId: `lesson-${IEEE_LESSON_SET.has(activeLessonId) ? activeLessonId : 11}`,
      completedItemIds: [...new Set(ieeeTaskIds)].slice(0, 250),
      passedSecondaryIds: solvedDrills.filter((id) => /l1[1-4]|ieee/i.test(id)).slice(0, 250),
    },
    {
      courseId: 'probability',
      schemaVersion: CLOUD_SCHEMA_VERSION,
      activeUnitId: probabilityProgress.activeModuleId || 'prob-m1',
      completedItemIds: [...new Set(probabilityProgress.completedProblemIds)].slice(0, 250),
      passedSecondaryIds: [...new Set(probabilityProgress.passedTrapIds)].slice(0, 250),
      attemptsByItemId: probabilityProgress.attemptsByItemId,
    },
  ];

  if (signalsProgress) {
    docs.push({
      courseId: 'signals-systems',
      schemaVersion: CLOUD_SCHEMA_VERSION,
      activeUnitId: signalsProgress.activeModuleId || 'sns-m1',
      completedItemIds: [...new Set(signalsProgress.completedProblemIds)].slice(0, 250),
      passedSecondaryIds: [...new Set(signalsProgress.passedTrapIds)].slice(0, 250),
      attemptsByItemId: signalsProgress.attemptsByItemId,
    });
  }

  return docs;
}
