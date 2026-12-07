import type {
  EnforcementMode,
  FocusTimerState,
  LockInGuardViolation,
  PlannerMetrics,
  ScheduledStudyBlock,
  StudySessionLog,
} from '../../types/workbench.ts';
import {
  addDaysToDateKey,
  diffDaysBetweenKeys,
  toLocalDateKey,
} from './plannerDateAndDefaults.ts';
import { markOverdueBlocks } from './plannerScheduleGenerator.ts';

export function computeStudyStreakDays(
  sessionLogs: readonly StudySessionLog[],
  blocks: readonly ScheduledStudyBlock[],
  todayKey: string
): number {
  const activeDates = new Set<string>();
  for (const log of sessionLogs) {
    if (log.focusedSeconds >= 60) {
      activeDates.add(toLocalDateKey(new Date(log.endedAt)));
    }
  }
  for (const blk of blocks) {
    if (blk.status === 'completed') {
      activeDates.add(blk.completedAt ? toLocalDateKey(new Date(blk.completedAt)) : blk.date);
    }
  }
  if (activeDates.size === 0) return 0;

  let streak = 0;
  let cursor = activeDates.has(todayKey) ? todayKey : addDaysToDateKey(todayKey, -1);
  while (activeDates.has(cursor)) {
    streak += 1;
    cursor = addDaysToDateKey(cursor, -1);
  }
  return streak;
}

export function computePlannerMetrics(params: {
  blocks: readonly ScheduledStudyBlock[];
  sessionLogs: readonly StudySessionLog[];
  todayKey: string;
}): PlannerMetrics {
  const { blocks, sessionLogs, todayKey } = params;
  const normalized = markOverdueBlocks(blocks, todayKey);

  let totalRemainingMinutes = 0;
  let remainingScheduledBlocks = 0;
  let completedBlocksCount = 0;
  let overdueBlocksCount = 0;
  let todayBlocksCount = 0;
  let todayCompletedCount = 0;
  let latestPendingDate: string | null = null;
  let nextDueBlock: ScheduledStudyBlock | null = null;

  for (const blk of normalized) {
    if (blk.date === todayKey) {
      todayBlocksCount += 1;
      if (blk.status === 'completed') todayCompletedCount += 1;
    }
    if (blk.status === 'completed') {
      completedBlocksCount += 1;
    } else {
      remainingScheduledBlocks += 1;
      totalRemainingMinutes += blk.durationMinutes;
      if (blk.status === 'missed' || blk.date < todayKey) {
        overdueBlocksCount += 1;
      }
      if (!latestPendingDate || blk.date > latestPendingDate) {
        latestPendingDate = blk.date;
      }
      if (!nextDueBlock) {
        nextDueBlock = blk;
      }
    }
  }

  let todayFocusedSeconds = 0;
  let totalFocusedSeconds = 0;
  for (const log of sessionLogs) {
    totalFocusedSeconds += log.focusedSeconds;
    if (toLocalDateKey(new Date(log.endedAt)) === todayKey) {
      todayFocusedSeconds += log.focusedSeconds;
    }
  }

  const dueSoFar = normalized.filter((b) => b.date <= todayKey);
  const completedDueSoFar = dueSoFar.filter((b) => b.status === 'completed').length;
  const adherencePct =
    dueSoFar.length === 0 ? 100 : Math.round((completedDueSoFar / dueSoFar.length) * 100);

  const timedBlocks = normalized.filter(
    (b) => b.status === 'completed' && typeof b.actualMinutes === 'number' && b.actualMinutes > 0
  );
  let velocityMultiplier = 1;
  if (timedBlocks.length > 0) {
    const plannedSum = timedBlocks.reduce((acc, b) => acc + b.durationMinutes, 0);
    const actualSum = timedBlocks.reduce(
      (acc, b) => acc + (b.actualMinutes ?? b.durationMinutes),
      0
    );
    velocityMultiplier = Math.max(0.5, Math.min(2.5, Number((plannedSum / actualSum).toFixed(2))));
  }

  const daysToFinish = latestPendingDate
    ? Math.max(0, diffDaysBetweenKeys(todayKey, latestPendingDate))
    : remainingScheduledBlocks === 0 && completedBlocksCount > 0
      ? 0
      : null;

  return {
    todayKey,
    totalRemainingMinutes,
    remainingScheduledBlocks,
    completedBlocksCount,
    overdueBlocksCount,
    todayBlocksCount,
    todayCompletedCount,
    todayFocusedMinutes: Math.round(todayFocusedSeconds / 60),
    totalFocusedMinutes: Math.round(totalFocusedSeconds / 60),
    adherencePct,
    currentStreakDays: computeStudyStreakDays(sessionLogs, normalized, todayKey),
    projectedFinishDate: latestPendingDate,
    daysToFinish,
    velocityMultiplier,
    nextDueBlock,
  };
}

export type StrictLockInAction =
  | { type: 'select-lesson'; targetLessonId: number }
  | { type: 'switch-tab'; targetTab: 'lesson' | 'courses' | 'mastery' | 'quirk' | 'plan' }
  | { type: 'switch-course'; targetCourseId: string; activeCourseId: string; targetLabel?: string }
  | { type: 'select-module'; targetModuleId: string; activeModuleId: string; targetLabel?: string };

export function evaluateStrictLockInNavigation(params: {
  enforcementMode: EnforcementMode;
  timer: FocusTimerState;
  action: StrictLockInAction;
}): LockInGuardViolation | null {
  const { enforcementMode, timer, action } = params;
  if (enforcementMode !== 'strict') return null;
  if (timer.phase !== 'focus' || !timer.isRunning || timer.activeLessonId === null) {
    return null;
  }

  const activeTitle = timer.activeBlockTitle ?? `Lesson ${timer.activeLessonId} Focus Block`;

  if (action.type === 'select-lesson') {
    if (action.targetLessonId !== timer.activeLessonId) {
      return {
        attemptedTarget: `Lesson ${action.targetLessonId}`,
        reason: `Strict Lock-In is active for "${activeTitle}" (Lesson ${timer.activeLessonId}). Finish this block or end lock-in early to switch lessons.`,
        activeLessonId: timer.activeLessonId,
        activeBlockTitle: activeTitle,
      };
    }
    return null;
  }

  if (action.type === 'switch-course') {
    if (action.targetCourseId !== action.activeCourseId) {
      return {
        attemptedTarget: action.targetLabel ?? action.targetCourseId,
        reason: `Strict Lock-In is active for "${activeTitle}". Finish this focus block or end lock-in early before switching courses.`,
        activeLessonId: timer.activeLessonId,
        activeBlockTitle: activeTitle,
      };
    }
    return null;
  }

  if (action.type === 'select-module') {
    if (action.targetModuleId !== action.activeModuleId) {
      return {
        attemptedTarget: action.targetLabel ?? action.targetModuleId,
        reason: `Strict Lock-In is active for "${activeTitle}". Finish this focus block or end lock-in early before switching modules.`,
        activeLessonId: timer.activeLessonId,
        activeBlockTitle: activeTitle,
      };
    }
    return null;
  }

  if (action.type === 'switch-tab') {
    const allowedTabs = new Set<'lesson' | 'courses' | 'mastery' | 'quirk' | 'plan'>([
      'plan',
      'lesson',
      'mastery',
    ]);
    if (!allowedTabs.has(action.targetTab)) {
      const label = action.targetTab === 'courses' ? 'Lessons Catalog' : 'Quirks Chat';
      return {
        attemptedTarget: label,
        reason: `Strict Lock-In keeps you focused on "${activeTitle}". Stay in Lesson, Mastery, or Plan until the timer finishes.`,
        activeLessonId: timer.activeLessonId,
        activeBlockTitle: activeTitle,
      };
    }
  }

  return null;
}
