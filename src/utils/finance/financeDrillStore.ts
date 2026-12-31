export const FINANCE_DRILL_PROGRESS_KEY = 'rbw_finance_drill_progress_v1';

export interface FinanceDrillProgress {
  completedDrillIds: string[];
  attemptsByDrillId: Record<string, number>;
  correctByDrillId: Record<string, boolean>;
  updatedAtIso: string;
}

export function createEmptyDrillProgress(): FinanceDrillProgress {
  return {
    completedDrillIds: [],
    attemptsByDrillId: {},
    correctByDrillId: {},
    updatedAtIso: new Date().toISOString(),
  };
}

function getStorage(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
    if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis) {
      return (globalThis as { localStorage?: Storage }).localStorage ?? null;
    }
  } catch {
    return null;
  }
  return null;
}

export function loadFinanceDrillProgress(): FinanceDrillProgress {
  const storage = getStorage();
  if (!storage) return createEmptyDrillProgress();
  try {
    const raw = storage.getItem(FINANCE_DRILL_PROGRESS_KEY);
    if (!raw) return createEmptyDrillProgress();
    const parsed = JSON.parse(raw) as Partial<FinanceDrillProgress>;
    return {
      completedDrillIds: Array.isArray(parsed.completedDrillIds)
        ? parsed.completedDrillIds.filter((id): id is string => typeof id === 'string')
        : [],
      attemptsByDrillId:
        parsed.attemptsByDrillId && typeof parsed.attemptsByDrillId === 'object'
          ? (parsed.attemptsByDrillId as Record<string, number>)
          : {},
      correctByDrillId:
        parsed.correctByDrillId && typeof parsed.correctByDrillId === 'object'
          ? (parsed.correctByDrillId as Record<string, boolean>)
          : {},
      updatedAtIso:
        typeof parsed.updatedAtIso === 'string'
          ? parsed.updatedAtIso
          : new Date().toISOString(),
    };
  } catch {
    return createEmptyDrillProgress();
  }
}

export function saveFinanceDrillProgress(progress: FinanceDrillProgress): void {
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.setItem(FINANCE_DRILL_PROGRESS_KEY, JSON.stringify(progress));
  } catch {
    // Ignore quota or restricted storage errors.
  }
}

export function recordFinanceDrillAttempt(
  drillId: string,
  isCorrect: boolean
): FinanceDrillProgress {
  const current = loadFinanceDrillProgress();
  const nextAttempts = (current.attemptsByDrillId[drillId] ?? 0) + 1;
  const completedSet = new Set(current.completedDrillIds);
  if (isCorrect) {
    completedSet.add(drillId);
  }
  const next: FinanceDrillProgress = {
    completedDrillIds: Array.from(completedSet),
    attemptsByDrillId: {
      ...current.attemptsByDrillId,
      [drillId]: nextAttempts,
    },
    correctByDrillId: {
      ...current.correctByDrillId,
      [drillId]: isCorrect || Boolean(current.correctByDrillId[drillId]),
    },
    updatedAtIso: new Date().toISOString(),
  };
  saveFinanceDrillProgress(next);
  return next;
}

export function clearFinanceDrillProgress(): FinanceDrillProgress {
  const empty = createEmptyDrillProgress();
  const storage = getStorage();
  if (storage) {
    try {
      storage.removeItem(FINANCE_DRILL_PROGRESS_KEY);
    } catch {
      // Ignore storage access errors.
    }
  }
  return empty;
}
