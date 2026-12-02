import type { ScheduledStudyBlock } from '../types/workbench.ts';

export const RBW_CALENDAR_SOURCE_TAG = 'rust-beginner-workbench';

export interface GoogleCalendarEventPayload {
  summary: string;
  description: string;
  start: {
    dateTime: string;
    timeZone: string;
  };
  end: {
    dateTime: string;
    timeZone: string;
  };
  reminders: {
    useDefault: false;
    overrides: Array<{ method: 'popup'; minutes: number }>;
  };
  extendedProperties: {
    private: {
      rbwSource: string;
      rbwBlockId: string;
    };
  };
}

export interface ExistingGoogleCalendarEvent {
  id: string;
  summary?: string;
  start?: { dateTime?: string };
  end?: { dateTime?: string };
  extendedProperties?: {
    private?: {
      rbwSource?: string;
      rbwBlockId?: string;
    };
  };
}

export interface GoogleCalendarSyncDiff {
  toCreate: Array<{ block: ScheduledStudyBlock; payload: GoogleCalendarEventPayload }>;
  toUpdate: Array<{
    eventId: string;
    block: ScheduledStudyBlock;
    payload: GoogleCalendarEventPayload;
  }>;
  toDelete: ExistingGoogleCalendarEvent[];
}

export interface GoogleCalendarSyncPreview {
  pendingCount: number;
  firstDate: string | null;
  lastDate: string | null;
  totalMinutes: number;
}

/**
 * Formats a local date (YYYY-MM-DD) + local time (HH:MM) + offset minutes
 * into an RFC 3339 local wall-clock timestamp with explicit offset or Z,
 * suitable for Google Calendar API `start.dateTime` / `end.dateTime`.
 */
export function formatLocalRfc3339DateTime(
  dateKey: string,
  hhmm: string,
  addMinutes: number = 0
): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const [hh, mm] = hhmm.split(':').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1, hh || 19, mm || 0, 0, 0);
  if (addMinutes !== 0) {
    dt.setMinutes(dt.getMinutes() + addMinutes);
  }
  const yyyy = dt.getFullYear();
  const mon = String(dt.getMonth() + 1).padStart(2, '0');
  const day = String(dt.getDate()).padStart(2, '0');
  const hrs = String(dt.getHours()).padStart(2, '0');
  const mins = String(dt.getMinutes()).padStart(2, '0');

  const offsetMinutes = -dt.getTimezoneOffset();
  const sign = offsetMinutes >= 0 ? '+' : '-';
  const absOffset = Math.abs(offsetMinutes);
  const offH = String(Math.floor(absOffset / 60)).padStart(2, '0');
  const offM = String(absOffset % 60).padStart(2, '0');
  return `${yyyy}-${mon}-${day}T${hrs}:${mins}:00${sign}${offH}:${offM}`;
}

export function buildGoogleCalendarEventPayload(
  block: ScheduledStudyBlock,
  timeZone: string
): GoogleCalendarEventPayload {
  const kindLabel =
    block.kind === 'mastery-gate'
      ? 'Mastery Gate Proof'
      : block.kind === 'spaced-review'
        ? `Spaced Review (+${block.reviewIntervalDays ?? 1}d)`
        : block.kind === 'synthesis-sprint'
          ? 'Synthesis Sprint'
          : 'Guided rustc Tasks';

  return {
    summary: `[Rust Mastery] ${block.title}`,
    description: [
      `${kindLabel} · Lesson ${block.lessonId}`,
      block.subtitle,
      `Duration: ${block.durationMinutes} min focused sprint.`,
      'Created by Rust Beginner Workbench Mastery Planner.',
    ].join('\n'),
    start: {
      dateTime: formatLocalRfc3339DateTime(block.date, block.startTime, 0),
      timeZone,
    },
    end: {
      dateTime: formatLocalRfc3339DateTime(block.date, block.startTime, block.durationMinutes),
      timeZone,
    },
    reminders: {
      useDefault: false,
      overrides: [
        { method: 'popup', minutes: 10 },
        { method: 'popup', minutes: 1 },
      ],
    },
    extendedProperties: {
      private: {
        rbwSource: RBW_CALENDAR_SOURCE_TAG,
        rbwBlockId: block.id,
      },
    },
  };
}

/**
 * Computes an idempotent upsert/cleanup diff between pending study blocks
 * and existing workbench-tagged Google Calendar events. Never touches events
 * that do not carry `rbwSource === 'rust-beginner-workbench'`.
 */
export function planGoogleCalendarSyncDiff(params: {
  blocks: readonly ScheduledStudyBlock[];
  existingEvents: readonly ExistingGoogleCalendarEvent[];
  timeZone: string;
}): GoogleCalendarSyncDiff {
  const { blocks, existingEvents, timeZone } = params;
  const pendingBlocks = blocks.filter((b) => b.status !== 'completed');

  const ownedEvents = existingEvents.filter(
    (ev) => ev.extendedProperties?.private?.rbwSource === RBW_CALENDAR_SOURCE_TAG
  );

  const existingByBlockId = new Map<string, ExistingGoogleCalendarEvent>();
  const duplicatesToDelete: ExistingGoogleCalendarEvent[] = [];
  for (const ev of ownedEvents) {
    const blockId = ev.extendedProperties?.private?.rbwBlockId;
    if (!blockId) continue;
    if (existingByBlockId.has(blockId)) {
      duplicatesToDelete.push(ev);
    } else {
      existingByBlockId.set(blockId, ev);
    }
  }

  const toCreate: GoogleCalendarSyncDiff['toCreate'] = [];
  const toUpdate: GoogleCalendarSyncDiff['toUpdate'] = [];
  const activeBlockIds = new Set<string>();

  for (const block of pendingBlocks) {
    activeBlockIds.add(block.id);
    const payload = buildGoogleCalendarEventPayload(block, timeZone);
    const existing = existingByBlockId.get(block.id);
    if (existing) {
      toUpdate.push({ eventId: existing.id, block, payload });
    } else {
      toCreate.push({ block, payload });
    }
  }

  const toDelete: ExistingGoogleCalendarEvent[] = [...duplicatesToDelete];
  for (const [blockId, ev] of existingByBlockId.entries()) {
    if (!activeBlockIds.has(blockId)) {
      toDelete.push(ev);
    }
  }

  return { toCreate, toUpdate, toDelete };
}

export function buildGoogleCalendarSyncPreview(
  blocks: readonly ScheduledStudyBlock[]
): GoogleCalendarSyncPreview {
  const pending = blocks
    .filter((b) => b.status !== 'completed')
    .sort((a, b) => `${a.date}T${a.startTime}`.localeCompare(`${b.date}T${b.startTime}`));
  return {
    pendingCount: pending.length,
    firstDate: pending[0]?.date ?? null,
    lastDate: pending[pending.length - 1]?.date ?? null,
    totalMinutes: pending.reduce((sum, b) => sum + b.durationMinutes, 0),
  };
}
