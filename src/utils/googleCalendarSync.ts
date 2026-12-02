import type { ScheduledStudyBlock } from '../types/workbench.ts';

export const RBW_CALENDAR_SOURCE_TAG = 'rust-beginner-workbench';
export const GOOGLE_CALENDAR_WEB_URL = 'https://calendar.google.com/calendar/u/0/r';
const MAX_CALENDAR_LIST_PAGES = 20;

export class GoogleCalendarAuthExpiredError extends Error {
  constructor(message = 'Google Calendar session expired. Please sign in with Google again.') {
    super(message);
    this.name = 'GoogleCalendarAuthExpiredError';
  }
}

export interface GoogleCalendarUserSummary {
  uid: string;
  email: string | null;
  displayName: string | null;
}

export interface GoogleCalendarSyncProgress {
  phase: 'checking' | 'listing' | 'applying';
  done: number;
  total: number;
}

export interface GoogleCalendarSyncResult {
  created: number;
  updated: number;
  deleted: number;
  skipped: number;
  totalActive: number;
}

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
  description?: string;
  start?: { dateTime?: string; timeZone?: string };
  end?: { dateTime?: string; timeZone?: string };
  reminders?: {
    useDefault?: boolean;
    overrides?: Array<{ method?: string; minutes?: number }>;
  };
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
  unchanged: Array<{ eventId: string; block: ScheduledStudyBlock }>;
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
 * into an RFC 3339 local wall-clock timestamp with explicit offset,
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

function sameInstant(a?: string, b?: string): boolean {
  if (!a || !b) return false;
  const msA = Date.parse(a);
  const msB = Date.parse(b);
  if (Number.isNaN(msA) || Number.isNaN(msB)) return a === b;
  return msA === msB;
}

function sameReminders(
  existing: ExistingGoogleCalendarEvent['reminders'],
  desired: GoogleCalendarEventPayload['reminders']
): boolean {
  if (!existing) return false;
  if (existing.useDefault !== desired.useDefault) return false;
  const exList = existing.overrides ?? [];
  if (exList.length !== desired.overrides.length) return false;
  const norm = (list: ReadonlyArray<{ method?: string; minutes?: number }>) =>
    list
      .map((r) => `${r.method ?? ''}:${r.minutes ?? -1}`)
      .sort()
      .join('|');
  return norm(exList) === norm(desired.overrides);
}

/**
 * Checks whether an existing Google Calendar event materially differs from the desired payload.
 * Comparing instants in UTC ms avoids false diffs across equivalent RFC 3339 offsets (e.g. `Z` vs `+00:00`).
 */
export function hasGoogleCalendarEventChanged(
  existing: ExistingGoogleCalendarEvent,
  payload: GoogleCalendarEventPayload
): boolean {
  if ((existing.summary ?? '').trim() !== payload.summary.trim()) return true;
  if ((existing.description ?? '').trim() !== payload.description.trim()) return true;
  if (!sameInstant(existing.start?.dateTime, payload.start.dateTime)) return true;
  if (!sameInstant(existing.end?.dateTime, payload.end.dateTime)) return true;
  if (!sameReminders(existing.reminders, payload.reminders)) return true;
  return false;
}

/**
 * Computes an idempotent upsert/cleanup diff between pending study blocks
 * and existing workbench-tagged Google Calendar events.
 * - Unchanged events are placed in `unchanged` (0 write API calls).
 * - Never touches events without `rbwSource === 'rust-beginner-workbench'`.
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
  const unchanged: GoogleCalendarSyncDiff['unchanged'] = [];
  const activeBlockIds = new Set<string>();

  for (const block of pendingBlocks) {
    activeBlockIds.add(block.id);
    const payload = buildGoogleCalendarEventPayload(block, timeZone);
    const existing = existingByBlockId.get(block.id);
    if (!existing) {
      toCreate.push({ block, payload });
    } else if (hasGoogleCalendarEventChanged(existing, payload)) {
      toUpdate.push({ eventId: existing.id, block, payload });
    } else {
      unchanged.push({ eventId: existing.id, block });
    }
  }

  const toDelete: ExistingGoogleCalendarEvent[] = [...duplicatesToDelete];
  for (const [blockId, ev] of existingByBlockId.entries()) {
    if (!activeBlockIds.has(blockId)) {
      toDelete.push(ev);
    }
  }

  return { toCreate, toUpdate, unchanged, toDelete };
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

export interface CalendarFetchRetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  sleepFn?: (ms: number) => Promise<void>;
  onAuthExpired?: () => void;
}

const defaultSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * Executes a Google Calendar API request with fail-fast 401 expiry detection
 * and bounded exponential backoff on transient 429/502/503/504 responses.
 */
export async function executeCalendarFetchWithRetry(
  fetchFn: typeof fetch,
  url: string,
  init: RequestInit,
  options: CalendarFetchRetryOptions = {}
): Promise<Response> {
  const maxRetries = options.maxRetries ?? 3;
  const baseDelayMs = options.baseDelayMs ?? 300;
  const sleep = options.sleepFn ?? defaultSleep;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const res = await fetchFn(url, init);
    if (res.status === 401) {
      options.onAuthExpired?.();
      throw new GoogleCalendarAuthExpiredError();
    }
    const isRetryable =
      res.status === 429 || res.status === 502 || res.status === 503 || res.status === 504;
    if (!isRetryable || attempt === maxRetries) {
      return res;
    }
    const retryAfterRaw = res.headers?.get?.('retry-after');
    const retryAfterSec = retryAfterRaw ? Number.parseInt(retryAfterRaw, 10) : Number.NaN;
    const delayMs =
      Number.isFinite(retryAfterSec) && retryAfterSec > 0
        ? Math.min(retryAfterSec * 1_000, 10_000)
        : baseDelayMs * Math.pow(2, attempt);
    await sleep(delayMs);
  }

  throw new Error('Google Calendar request exhausted retries.');
}

/**
 * Lists all workbench-tagged events across every `nextPageToken` page
 * (bounded by MAX_CALENDAR_LIST_PAGES to guard against malformed loops).
 */
export async function listAllWorkbenchCalendarEvents(params: {
  fetchFn: typeof fetch;
  accessToken: string;
  baseUrl: string;
  retryOptions?: CalendarFetchRetryOptions;
}): Promise<ExistingGoogleCalendarEvent[]> {
  const { fetchFn, accessToken, baseUrl, retryOptions } = params;
  const allEvents: ExistingGoogleCalendarEvent[] = [];
  let pageToken: string | undefined;

  for (let page = 0; page < MAX_CALENDAR_LIST_PAGES; page++) {
    const url = new URL(baseUrl);
    url.searchParams.set('privateExtendedProperty', `rbwSource=${RBW_CALENDAR_SOURCE_TAG}`);
    url.searchParams.set('maxResults', '250');
    url.searchParams.set('singleEvents', 'true');
    if (pageToken) {
      url.searchParams.set('pageToken', pageToken);
    }

    const res = await executeCalendarFetchWithRetry(
      fetchFn,
      url.toString(),
      { headers: { Authorization: `Bearer ${accessToken}` } },
      retryOptions
    );
    if (!res.ok) {
      const body = await res.text().catch(() => '');
      throw new Error(`Could not read Google Calendar events (${res.status}): ${body.slice(0, 140)}`);
    }
    const data = (await res.json()) as {
      items?: ExistingGoogleCalendarEvent[];
      nextPageToken?: string;
    };
    if (Array.isArray(data.items)) {
      allEvents.push(...data.items);
    }
    if (!data.nextPageToken) break;
    pageToken = data.nextPageToken;
  }

  return allEvents;
}

/**
 * Pre-flight token verification before any Calendar writes so an expired OAuth token
 * fails cleanly up front instead of leaving a half-synced calendar.
 */
export async function verifyGoogleCalendarTokenPreflight(params: {
  fetchFn: typeof fetch;
  accessToken: string;
  baseUrl: string;
  retryOptions?: CalendarFetchRetryOptions;
}): Promise<void> {
  const url = new URL(params.baseUrl);
  url.searchParams.set('maxResults', '1');
  const res = await executeCalendarFetchWithRetry(
    params.fetchFn,
    url.toString(),
    { headers: { Authorization: `Bearer ${params.accessToken}` } },
    params.retryOptions
  );
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`Google Calendar pre-flight check failed (${res.status}): ${body.slice(0, 140)}`);
  }
}
