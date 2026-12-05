import { buildDefaultPlannerState } from '../../utils/studyPlannerEngine';
import type { GoogleCalendarSyncResult, GoogleCalendarUserSummary } from '../../utils/googleCalendarSync';
import type { PlannerState } from '../../types/workbench';

export const PLANNER_STORAGE_KEY = 'rbw.studyPlanner.v1';
export const GCAL_META_STORAGE_KEY = 'rbw.googleCalendarMeta.v1';
export const MAX_NOTIFICATIONS = 40;
export const MAX_SESSION_LOGS = 120;

export interface StoredGoogleCalendarSyncMeta extends GoogleCalendarSyncResult {
  syncedAt: number;
}
export interface StoredGoogleCalendarMeta {
  user: GoogleCalendarUserSummary | null;
  lastSync: StoredGoogleCalendarSyncMeta | null;
}

/** Loads non-secret Google Calendar profile & lastSync stats (OAuth access token is never persisted). */
export function loadStoredGoogleCalendarMeta(): StoredGoogleCalendarMeta {
  if (typeof window === 'undefined' || !window.localStorage) return { user: null, lastSync: null };
  try {
    const raw = window.localStorage.getItem(GCAL_META_STORAGE_KEY);
    if (!raw) return { user: null, lastSync: null };
    const parsed = JSON.parse(raw) as Partial<StoredGoogleCalendarMeta>;
    const u = parsed?.user;
    const user: GoogleCalendarUserSummary | null =
      u && typeof u === 'object' && typeof u.uid === 'string' && u.uid.length > 0
        ? { uid: u.uid, email: typeof u.email === 'string' ? u.email : null, displayName: typeof u.displayName === 'string' ? u.displayName : null }
        : null;
    const ls = parsed?.lastSync;
    const lastSync: StoredGoogleCalendarSyncMeta | null =
      ls && typeof ls === 'object' && typeof ls.syncedAt === 'number' && typeof ls.totalActive === 'number'
        ? { created: Number(ls.created) || 0, updated: Number(ls.updated) || 0, deleted: Number(ls.deleted) || 0, skipped: Number(ls.skipped) || 0, totalActive: Number(ls.totalActive) || 0, syncedAt: Number(ls.syncedAt) }
        : null;
    return { user, lastSync };
  } catch {
    return { user: null, lastSync: null };
  }
}

export function saveStoredGoogleCalendarMeta(meta: StoredGoogleCalendarMeta): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    if (!meta.user && !meta.lastSync) window.localStorage.removeItem(GCAL_META_STORAGE_KEY);
    else window.localStorage.setItem(GCAL_META_STORAGE_KEY, JSON.stringify(meta));
  } catch {
    // Ignore storage quota restrictions
  }
}

export function loadStoredPlannerState(): PlannerState {
  const fallback = buildDefaultPlannerState();
  if (typeof window === 'undefined' || !window.localStorage) return fallback;
  try {
    const raw = window.localStorage.getItem(PLANNER_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<PlannerState>;
    if (!parsed || typeof parsed !== 'object') return fallback;

    const merged: PlannerState = {
      ...fallback,
      ...parsed,
      config: { ...fallback.config, ...(parsed.config ?? {}) },
      timer: { ...fallback.timer, ...(parsed.timer ?? {}) },
      notificationPrefs: { ...fallback.notificationPrefs, ...(parsed.notificationPrefs ?? {}) },
      blocks: Array.isArray(parsed.blocks) ? parsed.blocks : [],
      sessionLogs: Array.isArray(parsed.sessionLogs) ? parsed.sessionLogs : [],
      notifications: Array.isArray(parsed.notifications) ? parsed.notifications : [],
      emittedDedupeKeys:
        parsed.emittedDedupeKeys && typeof parsed.emittedDedupeKeys === 'object' ? parsed.emittedDedupeKeys : {},
    };

    if (merged.timer.isRunning && merged.timer.lastTickMs && merged.timer.phase !== 'idle') {
      const deltaSec = Math.max(0, Math.floor((Date.now() - merged.timer.lastTickMs) / 1000));
      merged.timer = {
        ...merged.timer,
        remainingSeconds: Math.max(0, merged.timer.remainingSeconds - deltaSec),
        elapsedSeconds: merged.timer.elapsedSeconds + deltaSec,
        lastTickMs: Date.now(),
      };
    }
    return merged;
  } catch {
    return fallback;
  }
}

export function savePlannerState(state: PlannerState): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(PLANNER_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota restrictions
  }
}

export function triggerTextFileDownload(content: string, filename: string, mime: string): void {
  if (typeof document === 'undefined' || typeof URL === 'undefined') return;
  const url = URL.createObjectURL(new Blob([content], { type: mime }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1_000);
}
