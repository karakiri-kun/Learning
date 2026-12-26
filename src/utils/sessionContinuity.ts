/**
 * Session Continuity Persistence (`src/utils/sessionContinuity.ts`).
 * Pure browser-safe `localStorage` helpers (zero React imports):
 * - Math problem/trap drafts (LRU cap: 30 items)
 * - Math lesson chapter & discovery mission progress (LRU cap: 40 modules)
 * - Last active session checkpoint for 1-click resume from Home
 */

import type { CourseId } from '../types/course.ts';

export const PROBLEM_DRAFTS_STORAGE_KEY = 'rbw.problemDrafts.v1';
export const LESSON_PROGRESS_STORAGE_KEY = 'rbw.lessonProgress.v1';
export const LAST_ACTIVE_SESSION_KEY = 'rbw.lastActiveSession.v1';

const MAX_PROBLEM_DRAFTS = 30;
const MAX_LESSON_PROGRESS = 40;
const DEFAULT_SESSION_MAX_AGE_MS = 24 * 60 * 60_000;

export interface SavedMathProblemDraft {
  answerText: string;
  selectedChoiceId: string | null;
  hintStage: 0 | 1 | 2 | 3;
  revealedSteps: number;
  updatedAt: number;
}

export interface SavedLessonStageProgress {
  chapterId: string;
  completedChapters: string[];
  labMissionIdx: number;
  labMissionComplete: boolean;
  updatedAt: number;
}

export interface LastActiveSessionCheckpoint {
  url: string;
  courseId: CourseId;
  label: string;
  updatedAt: number;
}

function getLocalStorage(): Storage | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage ?? null;
  } catch {
    return null;
  }
}

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return Boolean(v && typeof v === 'object' && !Array.isArray(v));
}

export function readJsonRecord<T = unknown>(storageKey: string): Record<string, T> {
  const store = getLocalStorage();
  if (!store) return {};
  try {
    const raw = store.getItem(storageKey);
    const parsed: unknown = raw ? JSON.parse(raw) : null;
    return isPlainObject(parsed) ? (parsed as Record<string, T>) : {};
  } catch {
    return {};
  }
}

function writeJsonValue(storageKey: string, value: unknown): void {
  const store = getLocalStorage();
  if (!store) return;
  try {
    store.setItem(storageKey, JSON.stringify(value));
  } catch {
    // Ignore quota or storage security errors.
  }
}

function enforceLruCap<T extends { updatedAt: number }>(
  map: Record<string, T>,
  maxEntries: number
): Record<string, T> {
  const entries = Object.entries(map);
  if (entries.length <= maxEntries) return map;
  entries.sort(([, a], [, b]) => (a?.updatedAt ?? 0) - (b?.updatedAt ?? 0));
  return Object.fromEntries(entries.slice(entries.length - maxEntries));
}

function isValidHintStage(value: unknown): value is 0 | 1 | 2 | 3 {
  return value === 0 || value === 1 || value === 2 || value === 3;
}

function isEmptyDraft(draft: Omit<SavedMathProblemDraft, 'updatedAt'>): boolean {
  return draft.answerText.trim() === '' && !draft.selectedChoiceId && draft.hintStage === 0 && draft.revealedSteps <= 1;
}

export function loadMathProblemDraft(itemKey: string): SavedMathProblemDraft | null {
  if (!itemKey) return null;
  const rec = readJsonRecord<unknown>(PROBLEM_DRAFTS_STORAGE_KEY)[itemKey];
  if (!isPlainObject(rec)) return null;
  if (
    typeof rec.answerText !== 'string' ||
    (rec.selectedChoiceId !== null && typeof rec.selectedChoiceId !== 'string') ||
    !isValidHintStage(rec.hintStage) ||
    typeof rec.revealedSteps !== 'number' || !Number.isFinite(rec.revealedSteps) ||
    typeof rec.updatedAt !== 'number' || !Number.isFinite(rec.updatedAt)
  ) {
    return null;
  }
  return {
    answerText: rec.answerText,
    selectedChoiceId: rec.selectedChoiceId,
    hintStage: rec.hintStage,
    revealedSteps: Math.max(0, Math.floor(rec.revealedSteps)),
    updatedAt: rec.updatedAt,
  };
}

export function saveMathProblemDraft(itemKey: string, draft: Omit<SavedMathProblemDraft, 'updatedAt'>): void {
  if (!itemKey) return;
  if (isEmptyDraft(draft)) {
    clearMathProblemDraft(itemKey);
    return;
  }
  const map = readJsonRecord<SavedMathProblemDraft>(PROBLEM_DRAFTS_STORAGE_KEY);
  // Delete and re-insert so equal-timestamp saves stay oldest-first for LRU eviction.
  delete map[itemKey];
  map[itemKey] = {
    answerText: draft.answerText,
    selectedChoiceId: draft.selectedChoiceId,
    hintStage: draft.hintStage,
    revealedSteps: Math.max(0, Math.floor(draft.revealedSteps)),
    updatedAt: Date.now(),
  };
  writeJsonValue(PROBLEM_DRAFTS_STORAGE_KEY, enforceLruCap(map, MAX_PROBLEM_DRAFTS));
}

export function clearMathProblemDraft(itemKey: string): void {
  if (!itemKey) return;
  const map = readJsonRecord<SavedMathProblemDraft>(PROBLEM_DRAFTS_STORAGE_KEY);
  if (!(itemKey in map)) return;
  delete map[itemKey];
  writeJsonValue(PROBLEM_DRAFTS_STORAGE_KEY, map);
}

export function loadLessonStageProgress(moduleId: string): SavedLessonStageProgress | null {
  if (!moduleId) return null;
  const rec = readJsonRecord<unknown>(LESSON_PROGRESS_STORAGE_KEY)[moduleId];
  if (!isPlainObject(rec)) return null;
  if (
    typeof rec.chapterId !== 'string' || rec.chapterId.length === 0 ||
    !Array.isArray(rec.completedChapters) ||
    typeof rec.labMissionIdx !== 'number' || !Number.isFinite(rec.labMissionIdx) ||
    typeof rec.labMissionComplete !== 'boolean' ||
    typeof rec.updatedAt !== 'number' || !Number.isFinite(rec.updatedAt)
  ) {
    return null;
  }
  return {
    chapterId: rec.chapterId,
    completedChapters: rec.completedChapters.filter((id): id is string => typeof id === 'string' && id.length > 0),
    labMissionIdx: Math.max(0, Math.floor(rec.labMissionIdx)),
    labMissionComplete: rec.labMissionComplete,
    updatedAt: rec.updatedAt,
  };
}

export function saveLessonStageProgress(moduleId: string, progress: Omit<SavedLessonStageProgress, 'updatedAt'>): void {
  if (!moduleId || !progress.chapterId) return;
  const map = readJsonRecord<SavedLessonStageProgress>(LESSON_PROGRESS_STORAGE_KEY);
  delete map[moduleId];
  map[moduleId] = {
    chapterId: progress.chapterId,
    completedChapters: Array.from(new Set(progress.completedChapters)),
    labMissionIdx: Math.max(0, Math.floor(progress.labMissionIdx)),
    labMissionComplete: progress.labMissionComplete,
    updatedAt: Date.now(),
  };
  writeJsonValue(LESSON_PROGRESS_STORAGE_KEY, enforceLruCap(map, MAX_LESSON_PROGRESS));
}

export function loadLastActiveSession(maxAgeMs = DEFAULT_SESSION_MAX_AGE_MS): LastActiveSessionCheckpoint | null {
  const store = getLocalStorage();
  if (!store) return null;
  try {
    const raw = store.getItem(LAST_ACTIVE_SESSION_KEY);
    const rec: unknown = raw ? JSON.parse(raw) : null;
    if (!isPlainObject(rec)) return null;
    if (
      typeof rec.url !== 'string' || !rec.url.startsWith('/') || rec.url === '/' ||
      typeof rec.courseId !== 'string' || rec.courseId.length === 0 ||
      typeof rec.label !== 'string' || rec.label.length === 0 ||
      typeof rec.updatedAt !== 'number' || !Number.isFinite(rec.updatedAt) ||
      Date.now() - rec.updatedAt > maxAgeMs
    ) {
      return null;
    }
    return { url: rec.url, courseId: rec.courseId as CourseId, label: rec.label, updatedAt: rec.updatedAt };
  } catch {
    return null;
  }
}

export function saveLastActiveSession(checkpoint: Omit<LastActiveSessionCheckpoint, 'updatedAt'>): void {
  if (!checkpoint.url || !checkpoint.url.startsWith('/') || checkpoint.url === '/') return;
  writeJsonValue(LAST_ACTIVE_SESSION_KEY, { ...checkpoint, updatedAt: Date.now() } satisfies LastActiveSessionCheckpoint);
}

export function clearLastActiveSession(): void {
  const store = getLocalStorage();
  if (!store) return;
  try {
    store.removeItem(LAST_ACTIVE_SESSION_KEY);
  } catch {
    // Ignore storage access errors.
  }
}
