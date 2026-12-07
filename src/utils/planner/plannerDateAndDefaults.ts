import type {
  FocusTimerState,
  NotificationPreferences,
  PlannerState,
  StudyPlanConfig,
} from '../../types/workbench.ts';

export const MAX_DAILY_STUDY_MINUTES = 600;

export function toLocalDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function parseLocalDateKey(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0, 0);
}

export function addDaysToDateKey(dateKey: string, days: number): string {
  const dt = parseLocalDateKey(dateKey);
  dt.setDate(dt.getDate() + days);
  return toLocalDateKey(dt);
}

export function diffDaysBetweenKeys(fromKey: string, toKey: string): number {
  const a = parseLocalDateKey(fromKey).getTime();
  const b = parseLocalDateKey(toKey).getTime();
  return Math.round((b - a) / 86_400_000);
}

export function formatMinutesAsDuration(minutes: number): string {
  const safe = Math.max(0, Math.round(minutes));
  if (safe < 60) return `${safe}m`;
  const hrs = Math.floor(safe / 60);
  const rem = safe % 60;
  return rem === 0 ? `${hrs}h` : `${hrs}h ${rem}m`;
}

export function formatSecondsClock(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function addMinutesToTimeString(hhmm: string, addMinutes: number): string {
  const [rawH, rawM] = hhmm.split(':').map(Number);
  const baseMins = (Number.isFinite(rawH) ? rawH : 9) * 60 + (Number.isFinite(rawM) ? rawM : 0);
  const total = (((baseMins + addMinutes) % 1440) + 1440) % 1440;
  const h = Math.floor(total / 60);
  const m = total % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function findNextStudyDateKey(startKey: string, studyDays: readonly number[]): string {
  const allowed = new Set(studyDays.length > 0 ? studyDays : [0, 1, 2, 3, 4, 5, 6]);
  let cursor = startKey;
  for (let i = 0; i < 14; i++) {
    const dayOfWeek = parseLocalDateKey(cursor).getDay();
    if (allowed.has(dayOfWeek)) return cursor;
    cursor = addDaysToDateKey(cursor, 1);
  }
  return startKey;
}

export function countStudyDaysInRange(
  fromKey: string,
  toKey: string,
  studyDays: readonly number[]
): number {
  const totalDays = diffDaysBetweenKeys(fromKey, toKey);
  if (totalDays < 0) return 0;
  const allowed = new Set(studyDays.length > 0 ? studyDays : [0, 1, 2, 3, 4, 5, 6]);
  let count = 0;
  for (let i = 0; i <= totalDays; i++) {
    const key = addDaysToDateKey(fromKey, i);
    if (allowed.has(parseLocalDateKey(key).getDay())) {
      count += 1;
    }
  }
  return count;
}

export function buildDefaultStudyPlanConfig(
  todayKey: string = toLocalDateKey(new Date())
): StudyPlanConfig {
  return {
    goalMode: 'daily-budget',
    dailyMinutes: 60,
    targetFinishDate: addDaysToDateKey(todayKey, 14),
    studyDays: [1, 2, 3, 4, 5, 6],
    preferredStartTime: '19:00',
    focusBlockMinutes: 25,
    breakMinutes: 5,
    enforcementMode: 'firm',
    includeSpacedReviews: true,
    pacePreset: 'accelerated',
  };
}

export function buildMaxVelocityStudyPlanConfig(
  todayKey: string = toLocalDateKey(new Date())
): StudyPlanConfig {
  return {
    goalMode: 'daily-budget',
    dailyMinutes: 120,
    targetFinishDate: addDaysToDateKey(todayKey, 10),
    studyDays: [0, 1, 2, 3, 4, 5, 6],
    preferredStartTime: '19:00',
    focusBlockMinutes: 30,
    breakMinutes: 5,
    enforcementMode: 'strict',
    includeSpacedReviews: true,
    pacePreset: 'intensive',
  };
}

export function buildDefaultNotificationPrefs(): NotificationPreferences {
  return {
    inAppToasts: true,
    soundChimes: true,
    browserNotifications: false,
    tabTitleTimer: true,
    idleReminderMinutes: 5,
    quietHoursEnabled: false,
    quietHoursStart: '22:30',
    quietHoursEnd: '07:30',
    mutedUntilMs: null,
  };
}

export function buildMaxVelocityNotificationPrefs(): NotificationPreferences {
  return {
    inAppToasts: true,
    soundChimes: true,
    browserNotifications: false,
    tabTitleTimer: true,
    idleReminderMinutes: 4,
    quietHoursEnabled: true,
    quietHoursStart: '23:00',
    quietHoursEnd: '07:00',
    mutedUntilMs: null,
  };
}

export function buildIdleTimerState(dailyCheckInDate: string | null = null): FocusTimerState {
  return {
    phase: 'idle',
    activeBlockId: null,
    activeLessonId: null,
    activeBlockTitle: null,
    activeBlockKind: null,
    plannedSeconds: 25 * 60,
    remainingSeconds: 25 * 60,
    elapsedSeconds: 0,
    isRunning: false,
    startedAtMs: null,
    lastTickMs: null,
    halfwayNudged: false,
    finalStretchNudged: false,
    idleNudged: false,
    dailyCheckInDate,
  };
}

export function buildDefaultPlannerState(
  todayKey: string = toLocalDateKey(new Date())
): PlannerState {
  return {
    isConfigured: false,
    createdAt: null,
    updatedAt: null,
    config: buildDefaultStudyPlanConfig(todayKey),
    blocks: [],
    sessionLogs: [],
    timer: buildIdleTimerState(null),
    notificationPrefs: buildDefaultNotificationPrefs(),
    notifications: [],
    emittedDedupeKeys: {},
  };
}
