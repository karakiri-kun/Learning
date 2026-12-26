import type { CourseId } from '../../types/course.ts';
import { recordFsrsReviewEvent } from '../fsrs/fsrsRuntime.ts';
import { mirrorLocalFirstRecord } from '../storage/localFirstOutboxDb.ts';

export const MOCK_EXAM_HISTORY_STORAGE_KEY = 'rbw.mockHistory.v1';
const MAX_STORED_MOCK_RUNS = 20;

export interface MockExamRunRecord {
  id: string;
  courseId: CourseId;
  finishedAt: number;
  examSize: number;
  presetId?: string;
  durationSeconds?: number;
  passed: number;
  total: number;
  scorePct: number;
  weakModuleIds: string[];
  missedItemIds: string[];
  skippedItemIds: string[];
}

function isValidRun(raw: unknown): raw is MockExamRunRecord {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return false;
  const r = raw as Record<string, unknown>;
  return (
    typeof r.id === 'string' &&
    typeof r.courseId === 'string' &&
    typeof r.finishedAt === 'number' &&
    typeof r.scorePct === 'number' &&
    typeof r.passed === 'number' &&
    typeof r.total === 'number'
  );
}

export function loadMockExamHistory(): MockExamRunRecord[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(MOCK_EXAM_HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isValidRun).slice(-MAX_STORED_MOCK_RUNS);
  } catch {
    return [];
  }
}

function appendMockExamRun(run: MockExamRunRecord): MockExamRunRecord[] {
  const existing = loadMockExamHistory().filter((r) => r.id !== run.id);
  const next = [...existing, run].slice(-MAX_STORED_MOCK_RUNS);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(MOCK_EXAM_HISTORY_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore quota errors
    }
  }
  mirrorLocalFirstRecord('mockHistory', run.id, run, run.finishedAt);
  return next;
}

/**
 * Persists a finished mock exam sprint to localStorage AND logs FSRS lapses for any
 * skipped/timed-out questions so they surface in the retention queue.
 */
export function recordCompletedMockExam(params: {
  courseId: CourseId;
  examSize: number;
  presetId?: string;
  durationSeconds?: number;
  items: ReadonlyArray<{ id: string; moduleId: string }>;
  passedByItemId: Record<string, boolean>;
  answeredIds: Record<string, boolean>;
  weakModuleIds: string[];
  nowMs?: number;
}): MockExamRunRecord {
  const {
    courseId,
    examSize,
    presetId,
    durationSeconds,
    items,
    passedByItemId,
    answeredIds,
    weakModuleIds,
    nowMs = Date.now(),
  } = params;
  const total = items.length;
  const passed = items.filter((it) => passedByItemId[it.id]).length;
  const missedItemIds = items
    .filter((it) => answeredIds[it.id] && !passedByItemId[it.id])
    .map((it) => it.id);
  const skippedItemIds = items
    .filter((it) => !answeredIds[it.id])
    .map((it) => it.id);

  // Skipped or timed-out questions count as FSRS lapses
  for (const skippedId of skippedItemIds) {
    recordFsrsReviewEvent({ courseId, itemId: skippedId, rating: 1, nowMs });
  }

  const run: MockExamRunRecord = {
    id: `mock-${courseId}-${nowMs}`,
    courseId,
    finishedAt: nowMs,
    examSize,
    ...(presetId ? { presetId } : {}),
    ...(typeof durationSeconds === 'number' ? { durationSeconds } : {}),
    passed,
    total,
    scorePct: total > 0 ? Math.round((passed / total) * 100) : 0,
    weakModuleIds,
    missedItemIds,
    skippedItemIds,
  };
  appendMockExamRun(run);
  return run;
}
