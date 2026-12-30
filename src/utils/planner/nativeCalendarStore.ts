/**
 * Native In-App Calendar Event Store (`src/utils/planner/nativeCalendarStore.ts`).
 * Persists custom, study, and Chess Dossier events in `localStorage` and broadcasts
 * same-tab updates via `NATIVE_CALENDAR_CHANGED_EVENT` so views stay in sync.
 */

import {
  computeDrillSessionMinutes,
  getDrillStartDate,
} from '../chess/chessCalendarIcs.ts';
import type { ChessDossierDrill } from '../chess/chessDossierStore.ts';
import { toLocalDateKey } from '../studyPlannerEngine.ts';

export const NATIVE_CALENDAR_STORAGE_KEY = 'rbw_native_calendar_events_v1';
export const NATIVE_CALENDAR_CHANGED_EVENT = 'rbw:native-calendar-changed';
const MAX_NATIVE_CALENDAR_EVENTS = 200;

export type NativeCalendarCategory = 'chess' | 'study' | 'custom';

export interface NativeCalendarEvent {
  readonly id: string;
  readonly dateKey: string;
  readonly startTime: string;
  readonly durationMinutes: number;
  readonly title: string;
  readonly detail: string;
  readonly category: NativeCalendarCategory;
  readonly completed: boolean;
  readonly sourceId?: string;
}

function isValidEvent(value: unknown): value is NativeCalendarEvent {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Record<string, unknown>;
  const categoryOk =
    candidate.category === 'chess' ||
    candidate.category === 'study' ||
    candidate.category === 'custom';
  return (
    typeof candidate.id === 'string' &&
    typeof candidate.dateKey === 'string' &&
    typeof candidate.startTime === 'string' &&
    typeof candidate.durationMinutes === 'number' &&
    Number.isFinite(candidate.durationMinutes) &&
    candidate.durationMinutes > 0 &&
    typeof candidate.title === 'string' &&
    typeof candidate.detail === 'string' &&
    categoryOk &&
    typeof candidate.completed === 'boolean' &&
    (candidate.sourceId === undefined || typeof candidate.sourceId === 'string')
  );
}

function sortEvents(events: readonly NativeCalendarEvent[]): NativeCalendarEvent[] {
  return [...events].sort((a, b) => {
    const byDate = a.dateKey.localeCompare(b.dateKey);
    if (byDate !== 0) return byDate;
    const byTime = a.startTime.localeCompare(b.startTime);
    if (byTime !== 0) return byTime;
    return a.title.localeCompare(b.title);
  });
}

function dispatchChangedEvent(): void {
  if (typeof window === 'undefined' || typeof window.dispatchEvent !== 'function') return;
  try {
    window.dispatchEvent(new CustomEvent(NATIVE_CALENDAR_CHANGED_EVENT));
  } catch {
    // Ignore event dispatch failures in non-browser environments
  }
}

export function loadNativeCalendarEvents(): NativeCalendarEvent[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(NATIVE_CALENDAR_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return sortEvents(parsed.filter(isValidEvent).slice(0, MAX_NATIVE_CALENDAR_EVENTS));
  } catch {
    return [];
  }
}

export function saveNativeCalendarEvents(
  events: readonly NativeCalendarEvent[]
): NativeCalendarEvent[] {
  const capped = sortEvents(events).slice(0, MAX_NATIVE_CALENDAR_EVENTS);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(NATIVE_CALENDAR_STORAGE_KEY, JSON.stringify(capped));
    } catch {
      // Ignore storage quota or access errors
    }
    dispatchChangedEvent();
  }
  return capped;
}

export function addNativeCalendarEvent(
  input: Omit<NativeCalendarEvent, 'id' | 'completed'>
): NativeCalendarEvent[] {
  const current = loadNativeCalendarEvents();
  const id = `cal-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  const nextEvent: NativeCalendarEvent = {
    ...input,
    id,
    title: input.title.trim(),
    detail: input.detail.trim(),
    completed: false,
  };
  return saveNativeCalendarEvents([...current, nextEvent]);
}

export function hasNativeCalendarSource(sourceId: string): boolean {
  if (!sourceId) return false;
  return loadNativeCalendarEvents().some((ev) => ev.sourceId === sourceId);
}

export function replaceNativeCalendarEventsBySource(
  sourceId: string,
  incoming: readonly NativeCalendarEvent[]
): NativeCalendarEvent[] {
  const current = loadNativeCalendarEvents();
  const prefix = `${sourceId}:`;
  const retained = current.filter(
    (ev) => ev.sourceId !== sourceId && !ev.sourceId?.startsWith(prefix)
  );
  return saveNativeCalendarEvents([...retained, ...incoming]);
}

export function summarizeNativeCalendarProgress(
  events: readonly NativeCalendarEvent[],
  sourcePrefix?: string
): {
  readonly totalEvents: number;
  readonly completedEvents: number;
  readonly scheduledMinutes: number;
  readonly completedMinutes: number;
  readonly remainingEvents: number;
} {
  const prefix = sourcePrefix ? `${sourcePrefix}:` : null;
  const matching = sourcePrefix
    ? events.filter((ev) => ev.sourceId === sourcePrefix || (prefix !== null && ev.sourceId?.startsWith(prefix)))
    : events;
  let completedEvents = 0;
  let scheduledMinutes = 0;
  let completedMinutes = 0;
  for (const ev of matching) {
    scheduledMinutes += ev.durationMinutes;
    if (ev.completed) {
      completedEvents += 1;
      completedMinutes += ev.durationMinutes;
    }
  }
  return {
    totalEvents: matching.length,
    completedEvents,
    scheduledMinutes,
    completedMinutes,
    remainingEvents: matching.length - completedEvents,
  };
}

export function pruneRemainingEventsBySource(sourcePrefix: string): NativeCalendarEvent[] {
  const current = loadNativeCalendarEvents();
  const prefix = `${sourcePrefix}:`;
  const retained = current.filter((ev) => {
    const matches = ev.sourceId === sourcePrefix || ev.sourceId?.startsWith(prefix);
    return !matches || ev.completed;
  });
  return saveNativeCalendarEvents(retained);
}

export function toggleNativeCalendarEvent(id: string): NativeCalendarEvent[] {
  const current = loadNativeCalendarEvents();
  const updated = current.map((ev) =>
    ev.id === id ? { ...ev, completed: !ev.completed } : ev
  );
  return saveNativeCalendarEvents(updated);
}

export function deleteNativeCalendarEvent(id: string): NativeCalendarEvent[] {
  const current = loadNativeCalendarEvents();
  const remaining = current.filter((ev) => ev.id !== id);
  return saveNativeCalendarEvents(remaining);
}

export function buildNativeEventsFromChessDrills(params: {
  readonly player: string;
  readonly playerKey: string;
  readonly dossierId?: string;
  readonly weeklyHours: number;
  readonly drills: readonly ChessDossierDrill[];
  readonly startDate?: Date;
}): NativeCalendarEvent[] {
  const baseDate = params.startDate ?? new Date();
  const durationMinutes = computeDrillSessionMinutes(params.weeklyHours, params.drills.length);
  const sourceId = params.dossierId
    ? `chess-dossier:${params.playerKey}:${params.dossierId}`
    : `chess-dossier:${params.playerKey}`;

  return params.drills.map((drill, idx) => {
    const start = getDrillStartDate(idx, baseDate);
    const dateKey = toLocalDateKey(start);
    const drillDuration = drill.timeEstimate?.sessionMinutes
      ? Math.min(120, Math.max(15, drill.timeEstimate.sessionMinutes))
      : durationMinutes;
    return {
      id: `${sourceId}:${drill.id || idx + 1}`,
      dateKey,
      startTime: '19:00',
      durationMinutes: drillDuration,
      title: `Chess Drill (${params.player}): ${drill.title}`,
      detail: drill.detail || drill.title,
      category: 'chess',
      completed: Boolean(drill.completed),
      sourceId,
    };
  });
}
