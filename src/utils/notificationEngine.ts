import type {
  ChimeTone,
  NotificationAction,
  NotificationCategory,
  NotificationPreferences,
  NotificationSeverity,
  PlannerMetrics,
  PlannerNotification,
  PlannerState,
} from '../types/workbench.ts';
import { getCourseById } from '../data/courseSummaryCatalog.ts';

function parseHhmmToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return 0;
  return ((h % 24) + 24) % 24 * 60 + Math.max(0, Math.min(59, m));
}

/**
 * Checks whether `now` falls inside configured quiet hours (supports overnight windows like 22:30 -> 07:30).
 */
export function isWithinQuietHours(prefs: NotificationPreferences, now: Date): boolean {
  if (!prefs.quietHoursEnabled) return false;
  const nowMins = now.getHours() * 60 + now.getMinutes();
  const startMins = parseHhmmToMinutes(prefs.quietHoursStart);
  const endMins = parseHhmmToMinutes(prefs.quietHoursEnd);

  if (startMins === endMins) return false;
  if (startMins < endMins) {
    return nowMins >= startMins && nowMins < endMins;
  }
  // Overnight span (e.g., 22:30 to 07:30)
  return nowMins >= startMins || nowMins < endMins;
}

export function isNotificationsMuted(prefs: NotificationPreferences, nowMs: number): boolean {
  return typeof prefs.mutedUntilMs === 'number' && prefs.mutedUntilMs > nowMs;
}

export function shouldDeliverNotificationChannels(params: {
  prefs: NotificationPreferences;
  severity: NotificationSeverity;
  now: Date;
}): { toast: boolean; sound: boolean; browser: boolean } {
  const { prefs, severity, now } = params;
  const nowMs = now.getTime();
  const muted = isNotificationsMuted(prefs, nowMs);
  const quiet = isWithinQuietHours(prefs, now);

  // Urgent notifications (e.g., strict lock-in violation, focus timer completed) still surface toast even in quiet hours unless explicitly muted
  const allowToast = prefs.inAppToasts && (!muted || severity === 'urgent');
  const allowSound = prefs.soundChimes && !muted && !quiet;
  const allowBrowser = prefs.browserNotifications && !muted && !quiet;

  return {
    toast: allowToast,
    sound: allowSound,
    browser: allowBrowser,
  };
}

export function pickChimeToneForNotification(
  category: NotificationCategory,
  severity: NotificationSeverity
): ChimeTone {
  if (category === 'lockin') return 'lockin';
  if (severity === 'success' || category === 'milestone') return 'complete';
  if (category === 'timer') return 'milestone';
  return 'nudge';
}

export function createPlannerNotification(params: {
  category: NotificationCategory;
  severity: NotificationSeverity;
  title: string;
  message: string;
  dedupeKey?: string;
  action?: NotificationAction;
  nowMs?: number;
}): PlannerNotification {
  const nowMs = params.nowMs ?? Date.now();
  return {
    id: `ntf-${nowMs}-${Math.random().toString(36).slice(2, 7)}`,
    dedupeKey: params.dedupeKey,
    category: params.category,
    severity: params.severity,
    title: params.title,
    message: params.message,
    createdAt: nowMs,
    read: false,
    action: params.action,
  };
}

/**
 * Pure scheduler that inspects current plan state, metrics, and clock to emit deduplicated
 * proactive nudges (overdue recovery, daily scheduled start time, spaced reviews due, streak at risk).
 */
export function evaluateScheduledNudges(params: {
  state: PlannerState;
  metrics: PlannerMetrics;
  now: Date;
}): PlannerNotification[] {
  const { state, metrics, now } = params;
  if (!state.isConfigured) return [];

  const nowMs = now.getTime();
  const todayKey = metrics.todayKey;
  const emitted = state.emittedDedupeKeys;
  const out: PlannerNotification[] = [];

  // 1. Overdue blocks warning (once per day)
  if (metrics.overdueBlocksCount > 0) {
    const dedupeKey = `overdue:${todayKey}:${metrics.overdueBlocksCount}`;
    if (!emitted[dedupeKey]) {
      out.push(
        createPlannerNotification({
          category: 'schedule',
          severity: 'warning',
          title: `${metrics.overdueBlocksCount} overdue study ${metrics.overdueBlocksCount === 1 ? 'block' : 'blocks'}`,
          message:
            'Missed blocks stall your shortest-path mastery date. Auto-rebalance them into upcoming days or tackle one right now.',
          dedupeKey,
          nowMs,
          action: {
            label: 'Auto-Rebalance',
            kind: 'rebalance-overdue',
          },
        })
      );
    }
  }

  // 2. Daily scheduled session window reminder (once per day when past preferredStartTime and today still has incomplete blocks)
  const remainingToday = metrics.todayBlocksCount - metrics.todayCompletedCount;
  if (remainingToday > 0 && state.timer.phase === 'idle') {
    const startMins = parseHhmmToMinutes(state.config.preferredStartTime);
    const nowMins = now.getHours() * 60 + now.getMinutes();
    if (nowMins >= startMins) {
      const dedupeKey = `daily-start:${todayKey}`;
      if (!emitted[dedupeKey]) {
        const nextToday = state.blocks.find(
          (b) => b.date === todayKey && b.status !== 'completed'
        );
        const courseLabel = nextToday?.courseId
          ? getCourseById(nextToday.courseId).shortTitle
          : 'Study';
        out.push(
          createPlannerNotification({
            category: 'schedule',
            severity: state.config.enforcementMode === 'strict' ? 'urgent' : 'warning',
            title: `Scheduled ${courseLabel} focus window is open`,
            message: nextToday
              ? `Next up: ${nextToday.title} (${nextToday.durationMinutes} min). Start now to keep your ${metrics.projectedFinishDate ?? 'target'} mastery date.`
              : `You have ${remainingToday} planned block(s) scheduled today.`,
            dedupeKey,
            nowMs,
            action: {
              label: 'Start Block',
              kind: 'start-next-block',
              blockId: nextToday?.id,
              lessonId: nextToday?.lessonId,
            },
          })
        );
      }
    }
  }

  // 3. Spaced-repetition review block due today (once per day)
  const dueReview = state.blocks.find(
    (b) => b.kind === 'spaced-review' && b.date <= todayKey && b.status !== 'completed'
  );
  if (dueReview) {
    const dedupeKey = `review-due:${todayKey}:${dueReview.id}`;
    if (!emitted[dedupeKey]) {
      out.push(
        createPlannerNotification({
          category: 'review',
          severity: 'info',
          title: 'Spaced-repetition review due',
          message: `${dueReview.title} is scheduled today to lock in retention before memory decay.`,
          dedupeKey,
          nowMs,
          action: {
            label: 'Launch Review',
            kind: 'start-next-block',
            blockId: dueReview.id,
            lessonId: dueReview.lessonId,
          },
        })
      );
    }
  }

  // 4. Streak protection warning in the evening (>= 20:00) if user has an active streak but 0 focused minutes today
  if (
    metrics.currentStreakDays >= 2 &&
    metrics.todayFocusedMinutes === 0 &&
    now.getHours() >= 20 &&
    state.timer.phase === 'idle'
  ) {
    const dedupeKey = `streak-risk:${todayKey}`;
    if (!emitted[dedupeKey]) {
      out.push(
        createPlannerNotification({
          category: 'pacing',
          severity: 'warning',
          title: `${metrics.currentStreakDays}-day mastery streak at risk`,
          message: 'Log at least one focused sprint tonight to preserve your streak and velocity.',
          dedupeKey,
          nowMs,
          action: {
            label: 'Open Plan',
            kind: 'open-plan',
          },
        })
      );
    }
  }

  return out;
}
