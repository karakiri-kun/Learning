import type {
  EnforcementMode,
  FocusTimerState,
  LessonSpec,
  LockInGuardViolation,
  MasteryStats,
  NotificationPreferences,
  PlannerMetrics,
  PlannerSkillFocus,
  PlannerState,
  ScheduledStudyBlock,
  StudyBlockKind,
  StudyPlanConfig,
  StudySessionLog,
} from '../types/workbench';
import {
  buildLiveStudyBlockSubtitle,
  isStudyBlockVerifiedByProgress,
  reconcileBlocksWithCurriculumProgress,
  type StudyBlockVerificationContext,
} from './plannerProgressSync';
export {
  buildLiveStudyBlockSubtitle,
  isStudyBlockVerifiedByProgress,
  reconcileBlocksWithCurriculumProgress,
  type StudyBlockVerificationContext,
};

const MINUTES_PER_MINI_TASK = 12;
const MINUTES_PER_MASTERY_GATE = 18;
const MINUTES_PER_SYNTHESIS_CHECKPOINT = 20;
const MINUTES_PER_SPACED_REVIEW = 15;
const SYNTHESIS_MILESTONE_LESSONS = new Set([3, 5, 8, 10, 12, 14]);
const SPACED_REVIEW_OFFSETS = [1, 3, 7] as const;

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
  const baseMins = ((Number.isFinite(rawH) ? rawH : 9) * 60 + (Number.isFinite(rawM) ? rawM : 0));
  const total = ((baseMins + addMinutes) % 1440 + 1440) % 1440;
  const h = Math.floor(total / 60);
  const m = total % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function buildDefaultStudyPlanConfig(todayKey: string = toLocalDateKey(new Date())): StudyPlanConfig {
  return {
    goalMode: 'daily-budget',
    dailyMinutes: 60,
    targetFinishDate: addDaysToDateKey(todayKey, 14),
    studyDays: [1, 2, 3, 4, 5, 6], // Mon-Sat default for fast mastery
    preferredStartTime: '19:00',
    focusBlockMinutes: 25,
    breakMinutes: 5,
    enforcementMode: 'firm',
    includeSpacedReviews: true,
    pacePreset: 'accelerated',
  };
}

/**
 * Zero-config Maximum Mastery Autopilot profile:
 * 120 min/day across all 7 days, 30m deep focus sprints with 5m breaks,
 * Strict Lock-In enforcement, and automatic 1d/3d/7d spaced-repetition reviews.
 */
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

export function buildDefaultPlannerState(todayKey: string = toLocalDateKey(new Date())): PlannerState {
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

interface UnscheduledStudyUnit {
  kind: StudyBlockKind;
  lessonId: number;
  title: string;
  subtitle: string;
  durationMinutes: number;
  taskIds?: string[];
  skillFocus?: PlannerSkillFocus;
}

/**
 * Estimates remaining curriculum units (tasks, mastery gates, synthesis checkpoints)
 * needed to reach 100% verified mastery across all 14 lessons.
 */
export function buildRemainingCurriculumUnits(params: {
  lessons: readonly LessonSpec[];
  completedLessons: readonly number[];
  completedTaskIds: readonly string[];
  staleTaskIds: readonly string[];
  focusBlockMinutes: number;
}): UnscheduledStudyUnit[] {
  const { lessons, completedLessons, completedTaskIds, staleTaskIds, focusBlockMinutes } = params;
  const completedLessonSet = new Set(completedLessons);
  const completedTaskSet = new Set(completedTaskIds);
  const staleTaskSet = new Set(staleTaskIds);
  const units: UnscheduledStudyUnit[] = [];
  const clampedBlock = Math.max(15, Math.min(90, focusBlockMinutes));

  for (const lesson of lessons) {
    const lessonCompleted = completedLessonSet.has(lesson.id);
    const pendingTasks = lesson.miniTasks.filter(
      (task) => staleTaskSet.has(task.id) || !completedTaskSet.has(task.id)
    );

    if (lessonCompleted && pendingTasks.length === 0) {
      continue;
    }

    if (pendingTasks.length > 0) {
      const taskMinutes = pendingTasks.length * MINUTES_PER_MINI_TASK;
      if (taskMinutes <= clampedBlock + 10) {
        units.push({
          kind: 'lesson-tasks',
          lessonId: lesson.id,
          title: `Lesson ${lesson.id}: ${lesson.shortLabel}`,
          subtitle: `${pendingTasks.length} rustc ${pendingTasks.length === 1 ? 'task' : 'tasks'} (${pendingTasks.map((t) => `Step ${t.stepNumber}`).join(', ')})`,
          durationMinutes: Math.max(15, taskMinutes),
          taskIds: pendingTasks.map((t) => t.id),
          skillFocus: lesson.primarySkill,
        });
      } else {
        // Split into crisp focus chunks when user chooses short sprint blocks
        const tasksPerChunk = Math.max(1, Math.floor(clampedBlock / MINUTES_PER_MINI_TASK));
        for (let i = 0; i < pendingTasks.length; i += tasksPerChunk) {
          const slice = pendingTasks.slice(i, i + tasksPerChunk);
          units.push({
            kind: 'lesson-tasks',
            lessonId: lesson.id,
            title: `Lesson ${lesson.id}: ${lesson.shortLabel}`,
            subtitle: `Guided steps ${slice.map((t) => `Step ${t.stepNumber}`).join(', ')}`,
            durationMinutes: Math.max(15, slice.length * MINUTES_PER_MINI_TASK),
            taskIds: slice.map((t) => t.id),
            skillFocus: lesson.primarySkill,
          });
        }
      }
    }

    if (!lessonCompleted) {
      units.push({
        kind: 'mastery-gate',
        lessonId: lesson.id,
        title: `Lesson ${lesson.id} Mastery Gate`,
        subtitle: `Predict proof + coding drill to unlock Lesson ${Math.min(lessons.length, lesson.id + 1)}`,
        durationMinutes: MINUTES_PER_MASTERY_GATE,
        skillFocus: lesson.primarySkill,
      });

      if (SYNTHESIS_MILESTONE_LESSONS.has(lesson.id)) {
        units.push({
          kind: 'synthesis-sprint',
          lessonId: lesson.id,
          title: `Lessons 1–${lesson.id} Synthesis Sprint`,
          subtitle: 'Combined timed sprint + multi-concept mastery checkpoint',
          durationMinutes: MINUTES_PER_SYNTHESIS_CHECKPOINT,
          skillFocus: lesson.primarySkill,
        });
      }
    }
  }

  return units;
}

/**
 * Identifies skills needing spaced-repetition review based on missed questions or sub-85% accuracy.
 */
export function findWeakReviewSkills(
  lessons: readonly LessonSpec[],
  masteryStats: MasteryStats
): Array<{ skillFocus: PlannerSkillFocus; lessonId: number; accuracyPct: number }> {
  const weak: Array<{ skillFocus: PlannerSkillFocus; lessonId: number; accuracyPct: number }> = [];
  const seenSkills = new Set<PlannerSkillFocus>();

  for (const lesson of lessons) {
    const skill = lesson.primarySkill;
    if (seenSkills.has(skill)) continue;
    const entry = masteryStats.bySkill[skill];
    if (!entry || entry.answered === 0) continue;
    const accuracyPct = Math.round((entry.correct / entry.answered) * 100);
    if (accuracyPct < 85) {
      seenSkills.add(skill);
      weak.push({ skillFocus: skill, lessonId: lesson.id, accuracyPct });
    }
  }

  return weak.sort((a, b) => a.accuracyPct - b.accuracyPct).slice(0, 3);
}

/**
 * Finds the next available study date key on or after `startKey` matching `studyDays`.
 */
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

/**
 * Counts how many available study days exist between `fromKey` and `toKey` inclusive.
 */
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

/**
 * Generates an optimal, shortest-path adaptive study plan covering all remaining lessons,
 * Mastery Gates, Synthesis Sprints, and spaced-repetition reviews for weak skills.
 */
export function generateAdaptiveStudyPlan(params: {
  config: StudyPlanConfig;
  lessons: readonly LessonSpec[];
  completedLessons: readonly number[];
  completedTaskIds: readonly string[];
  staleTaskIds: readonly string[];
  masteryStats: MasteryStats;
  todayKey: string;
  existingCompletedBlocks?: readonly ScheduledStudyBlock[];
}): { blocks: ScheduledStudyBlock[]; effectiveDailyMinutes: number } {
  const {
    config,
    lessons,
    completedLessons,
    completedTaskIds,
    staleTaskIds,
    masteryStats,
    todayKey,
    existingCompletedBlocks = [],
  } = params;

  const studyDays = config.studyDays.length > 0 ? config.studyDays : [1, 2, 3, 4, 5];
  const units = buildRemainingCurriculumUnits({
    lessons,
    completedLessons,
    completedTaskIds,
    staleTaskIds,
    focusBlockMinutes: config.focusBlockMinutes,
  });

  const totalCurriculumMinutes = units.reduce((sum, u) => sum + u.durationMinutes, 0);
  let effectiveDailyMinutes = Math.max(15, Math.min(240, Math.round(config.dailyMinutes)));

  if (config.goalMode === 'target-date' && config.targetFinishDate) {
    const availableDays = Math.max(
      1,
      countStudyDaysInRange(todayKey, config.targetFinishDate, studyDays)
    );
    effectiveDailyMinutes = Math.max(
      20,
      Math.min(240, Math.ceil(totalCurriculumMinutes / availableDays / 5) * 5)
    );
  }

  const keptCompleted = existingCompletedBlocks.filter(
    (b) =>
      b.status === 'completed' &&
      isStudyBlockVerifiedByProgress(b, {
        lessons,
        completedLessons,
        completedTaskIds,
        staleTaskIds,
      })
  );
  const blocks: ScheduledStudyBlock[] = [...keptCompleted];

  let currentDate = findNextStudyDateKey(todayKey, studyDays);
  let usedMinutesOnDate = keptCompleted
    .filter((b) => b.date === currentDate)
    .reduce((sum, b) => sum + b.durationMinutes + config.breakMinutes, 0);
  let seq = keptCompleted.length + 1;

  const pushBlockOnDate = (
    dateKey: string,
    offsetMins: number,
    unit: UnscheduledStudyUnit,
    extra?: { reviewIntervalDays?: number }
  ) => {
    blocks.push({
      id: `blk-${dateKey}-${seq++}`,
      date: dateKey,
      startTime: addMinutesToTimeString(config.preferredStartTime, offsetMins),
      durationMinutes: unit.durationMinutes,
      kind: unit.kind,
      lessonId: unit.lessonId,
      title: unit.title,
      subtitle: unit.subtitle,
      taskIds: unit.taskIds,
      skillFocus: unit.skillFocus,
      reviewIntervalDays: extra?.reviewIntervalDays,
      status: 'scheduled',
    });
  };

  for (const unit of units) {
    if (usedMinutesOnDate > 0 && usedMinutesOnDate + unit.durationMinutes > effectiveDailyMinutes) {
      currentDate = findNextStudyDateKey(addDaysToDateKey(currentDate, 1), studyDays);
      usedMinutesOnDate = 0;
    }
    pushBlockOnDate(currentDate, usedMinutesOnDate, unit);
    usedMinutesOnDate += unit.durationMinutes + config.breakMinutes;
  }

  // Inject spaced-repetition reviews (1d / 3d / 7d) for weak/missed skills
  if (config.includeSpacedReviews) {
    const weakSkills = findWeakReviewSkills(lessons, masteryStats);
    const hasMissedQueue = (masteryStats.missedQuestionIds?.length ?? 0) > 0;

    if (weakSkills.length > 0) {
      weakSkills.forEach((weak, idx) => {
        const offsetDays = SPACED_REVIEW_OFFSETS[idx] ?? 1;
        const reviewDate = findNextStudyDateKey(addDaysToDateKey(todayKey, offsetDays), studyDays);
        const dayExistingMinutes = blocks
          .filter((b) => b.date === reviewDate && b.status !== 'completed')
          .reduce((acc, b) => acc + b.durationMinutes + config.breakMinutes, 0);
        pushBlockOnDate(
          reviewDate,
          dayExistingMinutes,
          {
            kind: 'spaced-review',
            lessonId: weak.lessonId,
            title: `Spaced Review (${offsetDays}d): Lesson ${weak.lessonId}`,
            subtitle: `Reinforce weak skill (${weak.accuracyPct}% accuracy) before decay`,
            durationMinutes: MINUTES_PER_SPACED_REVIEW,
            skillFocus: weak.skillFocus,
          },
          { reviewIntervalDays: offsetDays }
        );
      });
    } else if (hasMissedQueue) {
      const reviewDate = findNextStudyDateKey(addDaysToDateKey(todayKey, 1), studyDays);
      const dayExistingMinutes = blocks
        .filter((b) => b.date === reviewDate && b.status !== 'completed')
        .reduce((acc, b) => acc + b.durationMinutes + config.breakMinutes, 0);
      pushBlockOnDate(
        reviewDate,
        dayExistingMinutes,
        {
          kind: 'spaced-review',
          lessonId: lessons[0]?.id ?? 1,
          title: 'Spaced Review (1d): Missed Queue',
          subtitle: `Clear ${masteryStats.missedQuestionIds.length} missed mastery check(s)`,
          durationMinutes: MINUTES_PER_SPACED_REVIEW,
        },
        { reviewIntervalDays: 1 }
      );
    }
  }

  blocks.sort((a, b) => {
    if (a.date !== b.date) return a.date.localeCompare(b.date);
    return a.startTime.localeCompare(b.startTime);
  });

  return { blocks, effectiveDailyMinutes };
}

/**
 * Marks past uncompleted blocks as overdue or shifts all overdue blocks cleanly forward
 * starting from `todayKey` while respecting daily capacity and study days.
 */
export function markOverdueBlocks(
  blocks: readonly ScheduledStudyBlock[],
  todayKey: string
): ScheduledStudyBlock[] {
  return blocks.map((b) => {
    if (b.status === 'scheduled' && b.date < todayKey) {
      return { ...b, status: 'missed' as const };
    }
    return b;
  });
}

export function rebalanceOverdueBlocks(params: {
  blocks: readonly ScheduledStudyBlock[];
  config: StudyPlanConfig;
  todayKey: string;
}): { blocks: ScheduledStudyBlock[]; movedCount: number } {
  const { blocks, config, todayKey } = params;
  const studyDays = config.studyDays.length > 0 ? config.studyDays : [1, 2, 3, 4, 5];
  const dailyCap = Math.max(15, config.dailyMinutes);

  const completed = blocks.filter((b) => b.status === 'completed');
  const activeOrPending = blocks.filter((b) => b.status !== 'completed');
  const overdue = activeOrPending.filter((b) => b.date < todayKey || b.status === 'missed');
  if (overdue.length === 0) {
    return { blocks: [...blocks], movedCount: 0 };
  }

  // Re-pack all non-completed blocks (overdue first, then upcoming) from today forward
  const upcoming = activeOrPending.filter((b) => b.date >= todayKey && b.status !== 'missed');
  const queue = [...overdue, ...upcoming];

  let cursorDate = findNextStudyDateKey(todayKey, studyDays);
  let usedMinutes = 0;

  const repacked: ScheduledStudyBlock[] = queue.map((block) => {
    if (usedMinutes > 0 && usedMinutes + block.durationMinutes > dailyCap) {
      cursorDate = findNextStudyDateKey(addDaysToDateKey(cursorDate, 1), studyDays);
      usedMinutes = 0;
    }
    const nextBlock: ScheduledStudyBlock = {
      ...block,
      date: cursorDate,
      startTime: addMinutesToTimeString(config.preferredStartTime, usedMinutes),
      status: block.status === 'in-progress' ? 'in-progress' : 'scheduled',
    };
    usedMinutes += block.durationMinutes + config.breakMinutes;
    return nextBlock;
  });

  const merged = [...completed, ...repacked].sort((a, b) => {
    if (a.date !== b.date) return a.date.localeCompare(b.date);
    return a.startTime.localeCompare(b.startTime);
  });

  return { blocks: merged, movedCount: overdue.length };
}

/**
 * Computes consecutive study streak days based on completed session logs or completed blocks.
 */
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

  // Compare actual completion time vs planned minutes on completed blocks with actualMinutes
  const timedBlocks = normalized.filter(
    (b) => b.status === 'completed' && typeof b.actualMinutes === 'number' && b.actualMinutes > 0
  );
  let velocityMultiplier = 1;
  if (timedBlocks.length > 0) {
    const plannedSum = timedBlocks.reduce((acc, b) => acc + b.durationMinutes, 0);
    const actualSum = timedBlocks.reduce((acc, b) => acc + (b.actualMinutes ?? b.durationMinutes), 0);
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

/**
 * Pure guardrail for Strict Lock-In mode: prevents off-plan lesson switches or distracting
 * tab detours while a focus block is actively running.
 */
export function evaluateStrictLockInNavigation(params: {
  enforcementMode: EnforcementMode;
  timer: FocusTimerState;
  action:
    | { type: 'select-lesson'; targetLessonId: number }
    | { type: 'switch-tab'; targetTab: 'lesson' | 'courses' | 'mastery' | 'quirk' | 'plan' };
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

function escapeIcsText(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
}

function formatIcsLocalDateTime(dateKey: string, hhmm: string, addMinutes: number = 0): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const [hh, mm] = hhmm.split(':').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1, hh || 19, mm || 0, 0, 0);
  if (addMinutes !== 0) dt.setMinutes(dt.getMinutes() + addMinutes);
  const yyyy = dt.getFullYear();
  const mon = String(dt.getMonth() + 1).padStart(2, '0');
  const day = String(dt.getDate()).padStart(2, '0');
  const hrs = String(dt.getHours()).padStart(2, '0');
  const mins = String(dt.getMinutes()).padStart(2, '0');
  return `${yyyy}${mon}${day}T${hrs}${mins}00`;
}

/**
 * Generates an RFC 5545 iCalendar (.ics) file with 10-minute VALARM reminders
 * compatible with Apple Calendar, Google Calendar, and Outlook.
 */
export function exportStudyPlanToIcs(
  blocks: readonly ScheduledStudyBlock[],
  now: Date = new Date()
): string {
  const stamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
  const activeBlocks = blocks.filter((b) => b.status !== 'completed');

  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Rust Beginner Workbench//Mastery Planner//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'X-WR-CALNAME:Rust Mastery Study Plan',
  ];

  for (const blk of activeBlocks) {
    const dtStart = formatIcsLocalDateTime(blk.date, blk.startTime, 0);
    const dtEnd = formatIcsLocalDateTime(blk.date, blk.startTime, blk.durationMinutes);
    const uid = `${blk.id}@rust-beginner-workbench.local`;
    lines.push(
      'BEGIN:VEVENT',
      `UID:${uid}`,
      `DTSTAMP:${stamp}`,
      `DTSTART:${dtStart}`,
      `DTEND:${dtEnd}`,
      `SUMMARY:${escapeIcsText(`[Rust Mastery] ${blk.title}`)}`,
      `DESCRIPTION:${escapeIcsText(`${blk.subtitle} (${blk.durationMinutes} min focused block)`)}`,
      'BEGIN:VALARM',
      'TRIGGER:-PT10M',
      'ACTION:DISPLAY',
      `DESCRIPTION:${escapeIcsText(`Starting in 10 min: ${blk.title}`)}`,
      'END:VALARM',
      'END:VEVENT'
    );
  }

  lines.push('END:VCALENDAR');
  return `${lines.join('\r\n')}\r\n`;
}

/**
 * Generates an open-format Markdown checklist compatible with Obsidian, Logseq,
 * Notion, GitHub Issues, or any plain-text task manager.
 */
export function exportStudyPlanToMarkdown(
  blocks: readonly ScheduledStudyBlock[],
  config: StudyPlanConfig,
  metrics: PlannerMetrics
): string {
  const byDate = new Map<string, ScheduledStudyBlock[]>();
  const sorted = [...blocks].sort((a, b) =>
    `${a.date}T${a.startTime}`.localeCompare(`${b.date}T${b.startTime}`)
  );
  for (const blk of sorted) {
    const list = byDate.get(blk.date) ?? [];
    list.push(blk);
    byDate.set(blk.date, list);
  }

  const lines: string[] = [
    '# Rust Mastery Study Plan',
    '',
    `- **Daily Budget:** ${config.dailyMinutes} min/day (${config.focusBlockMinutes}m focus / ${config.breakMinutes}m break)`,
    `- **Enforcement:** ${config.enforcementMode === 'strict' ? 'Strict Lock-In' : config.enforcementMode === 'firm' ? 'Firm Accountability' : 'Guided Pace'}`,
    `- **Projected Finish:** ${metrics.projectedFinishDate ?? 'Unscheduled'}`,
    `- **Remaining Focus Work:** ${formatMinutesAsDuration(metrics.totalRemainingMinutes)} (${metrics.remainingScheduledBlocks} blocks)`,
    '',
  ];

  for (const [dateKey, dayBlocks] of byDate.entries()) {
    const dayTotal = dayBlocks.reduce((acc, b) => acc + b.durationMinutes, 0);
    lines.push(`## ${dateKey} (${formatMinutesAsDuration(dayTotal)})`, '');
    for (const blk of dayBlocks) {
      const checked = blk.status === 'completed' ? 'x' : ' ';
      lines.push(
        `- [${checked}] **${blk.startTime}** (${blk.durationMinutes}m) — ${blk.title} · _${blk.subtitle}_`
      );
    }
    lines.push('');
  }

  return `${lines.join('\n')}\n`;
}

export function exportStudyPlanToJson(
  blocks: readonly ScheduledStudyBlock[],
  config: StudyPlanConfig,
  metrics: PlannerMetrics
): string {
  return JSON.stringify(
    {
      schemaVersion: 1,
      source: 'rust-beginner-workbench',
      exportedAt: new Date().toISOString(),
      config,
      metrics,
      blocks,
    },
    null,
    2
  );
}

