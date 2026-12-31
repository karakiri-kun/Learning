/**
 * Automatic Time-Travel Restore Points & Backup Diff Inspector (`restorePointDb.ts`).
 * Maintains a 7-slot ring buffer of timestamped `WorkbenchProgressBackup` snapshots in
 * IndexedDB (`mastery_workbench_restore_points_v1`), with an automatic in-memory /
 * `localStorage` fallback when `indexedDB` is unavailable.
 */

import type { WorkbenchProgressBackup } from '../progressBackup.ts';

export const RESTORE_POINT_DB_NAME = 'mastery_workbench_restore_points_v1';
export const LAST_AUTO_RESTORE_POINT_DAY_KEY = 'rbw.lastAutoRestorePointDay.v1';
export const MAX_RESTORE_POINTS = 7;

const DB_VERSION = 1;
const STORE_NAME = 'restore_points';
const FALLBACK_STORAGE_KEY = 'rbw.restorePointsFallback.v1';
const MOCK_HISTORY_STORAGE_KEY = 'rbw.mockHistory.v1';

export type RestorePointReason = 'auto-daily' | 'pre-import' | 'pre-reset' | 'manual';

export interface RestorePointSummary {
  rustLessons: number;
  mathItems: number;
  fsrsCards: number;
  exams: number;
}

export interface RestorePointRecord {
  id: string;
  createdAt: number;
  reason: RestorePointReason;
  summary: RestorePointSummary;
  payloadJson: string;
}

export type RestorePointMeta = Omit<RestorePointRecord, 'payloadJson'>;
export interface RestorePointDiffBadge { key: keyof RestorePointSummary; delta: number; label: string; }

const memoryStore = new Map<string, RestorePointRecord>();
let dbPromise: Promise<IDBDatabase | null> | null = null;
let lastCreatedAt = 0;
let lastAutoDayMemory: string | null = null;

const toMeta = (r: RestorePointRecord): RestorePointMeta => ({
  id: r.id, createdAt: r.createdAt, reason: r.reason, summary: { ...r.summary },
});
const sortNewestFirst = (rows: RestorePointRecord[]) => rows.sort((a, b) => b.createdAt - a.createdAt);

function readMockExamCount(): number {
  if (typeof window === 'undefined') return 0;
  try {
    const parsed = JSON.parse(window.localStorage.getItem(MOCK_HISTORY_STORAGE_KEY) ?? '[]');
    return Array.isArray(parsed) ? parsed.length : 0;
  } catch { return 0; }
}

export function summarizeBackupPayload(payload: WorkbenchProgressBackup, examCountOverride?: number): RestorePointSummary {
  const rustLessons = Array.isArray(payload.completedLessons) ? payload.completedLessons.length : 0;
  let mathItems = 0;
  if (payload.mathProgress && typeof payload.mathProgress === 'object') {
    for (const c of Object.values(payload.mathProgress)) {
      if (!c || typeof c !== 'object') continue;
      mathItems += (Array.isArray(c.completedProblemIds) ? c.completedProblemIds.length : 0)
        + (Array.isArray(c.passedTrapIds) ? c.passedTrapIds.length : 0);
    }
  }
  const fsrsCards = payload.fsrsDeck && typeof payload.fsrsDeck === 'object' ? Object.keys(payload.fsrsDeck).length : 0;
  const exams = typeof examCountOverride === 'number' && Number.isFinite(examCountOverride)
    ? Math.max(0, Math.floor(examCountOverride)) : readMockExamCount();
  return { rustLessons, mathItems, fsrsCards, exams };
}

function openRestorePointDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  if (dbPromise) return dbPromise;
  dbPromise = new Promise<IDBDatabase | null>((resolve) => {
    try {
      const req = indexedDB.open(RESTORE_POINT_DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains(STORE_NAME)) {
          req.result.createObjectStore(STORE_NAME, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch { resolve(null); }
  });
  return dbPromise;
}

function hydrateFallbackMemory(): void {
  if (memoryStore.size > 0 || typeof window === 'undefined') return;
  try {
    const parsed = JSON.parse(window.localStorage.getItem(FALLBACK_STORAGE_KEY) ?? '[]');
    if (!Array.isArray(parsed)) return;
    for (const item of parsed) {
      if (item && typeof item === 'object' && typeof item.id === 'string') {
        memoryStore.set(item.id, item as RestorePointRecord);
      }
    }
  } catch { /* ignore fallback errors */ }
}

function persistFallbackMemory(): void {
  if (typeof window === 'undefined') return;
  try {
    const kept = sortNewestFirst(Array.from(memoryStore.values())).slice(0, MAX_RESTORE_POINTS);
    window.localStorage.setItem(FALLBACK_STORAGE_KEY, JSON.stringify(kept));
  } catch { /* ignore quota errors */ }
}

async function readAllRecords(): Promise<RestorePointRecord[]> {
  const db = await openRestorePointDb();
  if (!db) {
    hydrateFallbackMemory();
    return sortNewestFirst(Array.from(memoryStore.values()));
  }
  return new Promise<RestorePointRecord[]>((resolve) => {
    try {
      const req = db.transaction(STORE_NAME, 'readonly').objectStore(STORE_NAME).getAll();
      req.onsuccess = () => resolve(sortNewestFirst(Array.isArray(req.result) ? (req.result as RestorePointRecord[]) : []));
      req.onerror = () => resolve([]);
    } catch { resolve([]); }
  });
}

export async function captureRestorePoint(
  reason: RestorePointReason,
  payload: WorkbenchProgressBackup,
  nowMs?: number
): Promise<RestorePointMeta> {
  const rawNow = typeof nowMs === 'number' && Number.isFinite(nowMs) ? nowMs : Date.now();
  const createdAt = rawNow <= lastCreatedAt ? lastCreatedAt + 1 : rawNow;
  lastCreatedAt = createdAt;

  const record: RestorePointRecord = {
    id: `rp-${createdAt}-${Math.random().toString(36).slice(2, 7)}`,
    createdAt,
    reason,
    summary: summarizeBackupPayload(payload),
    payloadJson: JSON.stringify(payload),
  };

  const db = await openRestorePointDb();
  if (!db) {
    hydrateFallbackMemory();
    memoryStore.set(record.id, record);
    for (const stale of sortNewestFirst(Array.from(memoryStore.values())).slice(MAX_RESTORE_POINTS)) {
      memoryStore.delete(stale.id);
    }
    persistFallbackMemory();
    return toMeta(record);
  }

  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.put(record);
      const getAllReq = store.getAll();
      getAllReq.onsuccess = () => {
        const rows = sortNewestFirst(Array.isArray(getAllReq.result) ? (getAllReq.result as RestorePointRecord[]) : []);
        for (const stale of rows.slice(MAX_RESTORE_POINTS)) store.delete(stale.id);
      };
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch { resolve(); }
  });
  return toMeta(record);
}

function getLocalDayKey(nowMs: number): string {
  const d = new Date(nowMs);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export async function maybeCaptureDailyRestorePoint(
  getPayload: () => WorkbenchProgressBackup | Promise<WorkbenchProgressBackup>,
  nowMs = Date.now()
): Promise<RestorePointMeta | null> {
  const today = getLocalDayKey(nowMs);
  let storedDay: string | null = lastAutoDayMemory;
  if (typeof window !== 'undefined') {
    try { storedDay = window.localStorage.getItem(LAST_AUTO_RESTORE_POINT_DAY_KEY); } catch { /* fallback */ }
  }
  if (storedDay === today) return null;

  const meta = await captureRestorePoint('auto-daily', await getPayload(), nowMs);
  lastAutoDayMemory = today;
  if (typeof window !== 'undefined') {
    try { window.localStorage.setItem(LAST_AUTO_RESTORE_POINT_DAY_KEY, today); } catch { /* ignore */ }
  }
  return meta;
}

export async function listRestorePoints(): Promise<RestorePointMeta[]> {
  return (await readAllRecords()).map(toMeta);
}

export async function getRestorePoint(id: string): Promise<RestorePointRecord | null> {
  const db = await openRestorePointDb();
  if (!db) {
    hydrateFallbackMemory();
    return memoryStore.get(id) ?? null;
  }
  return new Promise<RestorePointRecord | null>((resolve) => {
    try {
      const req = db.transaction(STORE_NAME, 'readonly').objectStore(STORE_NAME).get(id);
      req.onsuccess = () => resolve((req.result as RestorePointRecord | undefined) ?? null);
      req.onerror = () => resolve(null);
    } catch { resolve(null); }
  });
}

export async function deleteRestorePoint(id: string): Promise<boolean> {
  const db = await openRestorePointDb();
  if (!db) {
    hydrateFallbackMemory();
    const removed = memoryStore.delete(id);
    persistFallbackMemory();
    return removed;
  }
  return new Promise<boolean>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    } catch { resolve(false); }
  });
}

const DIFF_FIELDS: ReadonlyArray<{ key: keyof RestorePointSummary; singular: string; plural: string }> = [
  { key: 'rustLessons', singular: 'lesson', plural: 'lessons' },
  { key: 'mathItems', singular: 'math item', plural: 'math items' },
  { key: 'fsrsCards', singular: 'FSRS card', plural: 'FSRS cards' },
  { key: 'exams', singular: 'exam', plural: 'exams' },
];

export function computeRestorePointDiff(
  snapshotSummary: RestorePointSummary,
  currentSummary: RestorePointSummary
): RestorePointDiffBadge[] {
  const badges: RestorePointDiffBadge[] = [];
  for (const field of DIFF_FIELDS) {
    const delta = snapshotSummary[field.key] - currentSummary[field.key];
    if (delta === 0) continue;
    const abs = Math.abs(delta);
    badges.push({ key: field.key, delta, label: `${delta > 0 ? '+' : '-'}${abs} ${abs === 1 ? field.singular : field.plural}` });
  }
  return badges;
}

export async function clearRestorePoints(): Promise<void> {
  memoryStore.clear();
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.removeItem(FALLBACK_STORAGE_KEY);
    } catch { /* ignore storage errors */ }
  }
  const db = await openRestorePointDb();
  if (!db) return;
  return new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    } catch { resolve(); }
  });
}

export function resetRestorePointsForTest(): void {
  memoryStore.clear();
  lastCreatedAt = 0;
  lastAutoDayMemory = null;
}
