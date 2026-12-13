import type { CourseId, MathCourseId, MathCourseProgress } from '../../types/course.ts';
import type { FsrsDeck } from '../../types/fsrs.ts';
import { buildFsrsPlannerReviewBlocks } from '../fsrs/fsrsPlannerBridge.ts';
import { loadFsrsDeckFromStorage } from '../fsrs/fsrsStorage.ts';
import type {
  LessonSpec,
  MasteryStats,
  PlannerSkillFocus,
  ScheduledStudyBlock,
  StudyBlockKind,
  StudyPlanConfig,
} from '../../types/workbench.ts';
import { isStudyBlockVerifiedByProgress } from '../plannerProgressSync.ts';
import {
  addDaysToDateKey,
  addMinutesToTimeString,
  countStudyDaysInRange,
  findNextStudyDateKey,
  MAX_DAILY_STUDY_MINUTES,
} from './plannerDateAndDefaults.ts';

const MINUTES_PER_MINI_TASK = 12;
const MINUTES_PER_MASTERY_GATE = 18;
const MINUTES_PER_SYNTHESIS_CHECKPOINT = 20;
const MINUTES_PER_SPACED_REVIEW = 15;
const SYNTHESIS_MILESTONE_LESSONS = new Set([3, 5, 8, 10, 12, 14]);
const SPACED_REVIEW_OFFSETS = [1, 3, 7] as const;

export interface UnscheduledStudyUnit {
  courseId?: CourseId;
  moduleId?: string;
  kind: StudyBlockKind;
  lessonId: number;
  title: string;
  subtitle: string;
  durationMinutes: number;
  taskIds?: string[];
  skillFocus?: PlannerSkillFocus;
}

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

    if (lessonCompleted && pendingTasks.length === 0) continue;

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

function parseTimeStringToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  const safeH = Number.isFinite(h) ? h : 19;
  const safeM = Number.isFinite(m) ? m : 0;
  return safeH * 60 + safeM;
}

function computeWallOffsetPastBlocks(
  dateBlocks: readonly ScheduledStudyBlock[],
  preferredStartTime: string,
  breakMinutes: number
): number {
  if (dateBlocks.length === 0) return 0;
  const baseMins = parseTimeStringToMinutes(preferredStartTime);
  let maxOffset = 0;
  for (const blk of dateBlocks) {
    const startMins = parseTimeStringToMinutes(blk.startTime);
    const endWithBreak = startMins + blk.durationMinutes + breakMinutes;
    const offset = endWithBreak - baseMins;
    if (offset > maxOffset) maxOffset = offset;
  }
  return maxOffset;
}

export function generateAdaptiveStudyPlan(params: {
  config: StudyPlanConfig;
  lessons: readonly LessonSpec[];
  completedLessons: readonly number[];
  completedTaskIds: readonly string[];
  staleTaskIds: readonly string[];
  masteryStats: MasteryStats;
  todayKey: string;
  existingCompletedBlocks?: readonly ScheduledStudyBlock[];
  courseId?: CourseId;
  customUnits?: readonly UnscheduledStudyUnit[];
  mathProgressByCourse?: Partial<Record<MathCourseId, MathCourseProgress | null>>;
  probabilityProgress?: MathCourseProgress | null;
  signalsProgress?: MathCourseProgress | null;
  fsrsDeck?: FsrsDeck;
  nowMs?: number;
  /** Optional observed learner velocity (e.g. 1.25 = 25% faster than baseline) used to scale block durations. */
  velocityMultiplier?: number;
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
    courseId = 'rust',
    customUnits,
    mathProgressByCourse,
    probabilityProgress = null,
    signalsProgress = null,
    fsrsDeck,
    nowMs,
    velocityMultiplier,
  } = params;

  const studyDays = config.studyDays.length > 0 ? config.studyDays : [1, 2, 3, 4, 5];
  const rawUnits =
    customUnits ??
    buildRemainingCurriculumUnits({
      lessons,
      completedLessons,
      completedTaskIds,
      staleTaskIds,
      focusBlockMinutes: config.focusBlockMinutes,
    });
  const clampedVelocity =
    typeof velocityMultiplier === 'number' &&
    Number.isFinite(velocityMultiplier) &&
    velocityMultiplier > 0
      ? Math.max(0.65, Math.min(1.5, velocityMultiplier))
      : 1;
  const units =
    clampedVelocity === 1
      ? rawUnits
      : rawUnits.map((u) => ({
          ...u,
          durationMinutes: Math.max(
            10,
            Math.round(u.durationMinutes / clampedVelocity / 5) * 5
          ),
        }));

  const totalCurriculumMinutes = units.reduce((sum, u) => sum + u.durationMinutes, 0);
  let effectiveDailyMinutes = Math.max(
    15,
    Math.min(MAX_DAILY_STUDY_MINUTES, Math.round(config.dailyMinutes))
  );

  if (config.goalMode === 'target-date' && config.targetFinishDate) {
    const availableDays = Math.max(
      1,
      countStudyDaysInRange(todayKey, config.targetFinishDate, studyDays)
    );
    effectiveDailyMinutes = Math.max(
      20,
      Math.min(MAX_DAILY_STUDY_MINUTES, Math.ceil(totalCurriculumMinutes / availableDays / 5) * 5)
    );
  }

  // Keep all existing blocks from OTHER courses untouched so multi-course schedules coexist cleanly
  const otherCourseBlocks = existingCompletedBlocks.filter(
    (b) => (b.courseId ?? 'rust') !== courseId
  );

  const keptCompleted = existingCompletedBlocks.filter(
    (b) =>
      (b.courseId ?? 'rust') === courseId &&
      b.status === 'completed' &&
      isStudyBlockVerifiedByProgress(b, {
        lessons,
        completedLessons,
        completedTaskIds,
        staleTaskIds,
        mathProgressByCourse,
        probabilityProgress,
        signalsProgress,
      })
  );
  const blocks: ScheduledStudyBlock[] = [...otherCourseBlocks, ...keptCompleted];

  const getExistingWallOffsetForDate = (dateKey: string): number =>
    computeWallOffsetPastBlocks(
      blocks.filter((b) => b.date === dateKey),
      config.preferredStartTime,
      config.breakMinutes
    );

  let currentDate = findNextStudyDateKey(todayKey, studyDays);
  let usedStudyMinutesOnDate = keptCompleted
    .filter((b) => b.date === currentDate)
    .reduce((sum, b) => sum + b.durationMinutes, 0);
  let wallOffsetMinutesOnDate = getExistingWallOffsetForDate(currentDate);
  let seq = blocks.length + 1;

  const pushBlockOnDate = (
    dateKey: string,
    offsetMins: number,
    unit: UnscheduledStudyUnit,
    extra?: { reviewIntervalDays?: number }
  ) => {
    const resolvedCourseId = unit.courseId ?? courseId;
    blocks.push({
      id: `blk-${resolvedCourseId}-${dateKey}-${seq++}`,
      courseId: resolvedCourseId,
      ...(unit.moduleId ? { moduleId: unit.moduleId } : {}),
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
    if (usedStudyMinutesOnDate > 0 && usedStudyMinutesOnDate + unit.durationMinutes > effectiveDailyMinutes) {
      currentDate = findNextStudyDateKey(addDaysToDateKey(currentDate, 1), studyDays);
      usedStudyMinutesOnDate = keptCompleted
        .filter((b) => b.date === currentDate)
        .reduce((sum, b) => sum + b.durationMinutes, 0);
      wallOffsetMinutesOnDate = getExistingWallOffsetForDate(currentDate);
    }
    pushBlockOnDate(currentDate, wallOffsetMinutesOnDate, unit);
    usedStudyMinutesOnDate += unit.durationMinutes;
    wallOffsetMinutesOnDate += unit.durationMinutes + config.breakMinutes;
  }

  const isCodeCourse = courseId === 'rust';
  if (config.includeSpacedReviews) {
    const activeDeck = fsrsDeck ?? loadFsrsDeckFromStorage();
    const fsrsReviewSpecs = buildFsrsPlannerReviewBlocks({
      courseId,
      deck: activeDeck,
      todayKey,
      targetFinishDate: config.targetFinishDate ?? undefined,
      fallbackLessonId: lessons[0]?.id ?? 1,
      nowMs,
    });

    if (fsrsReviewSpecs.length > 0) {
      for (const spec of fsrsReviewSpecs) {
        const reviewDate = findNextStudyDateKey(
          addDaysToDateKey(todayKey, spec.offsetDays),
          studyDays
        );
        const dayWallOffset = getExistingWallOffsetForDate(reviewDate);
        pushBlockOnDate(
          reviewDate,
          dayWallOffset,
          {
            courseId,
            moduleId: spec.primaryModuleId,
            kind: 'spaced-review',
            lessonId: spec.primaryLessonId,
            title: spec.title,
            subtitle: spec.subtitle,
            durationMinutes: spec.durationMinutes,
          },
          { reviewIntervalDays: Math.max(1, spec.offsetDays) }
        );
      }
    } else if (isCodeCourse) {
      const weakSkills = findWeakReviewSkills(lessons, masteryStats);
      const hasMissedQueue = (masteryStats.missedQuestionIds?.length ?? 0) > 0;

      if (weakSkills.length > 0) {
        weakSkills.forEach((weak, idx) => {
          const offsetDays = SPACED_REVIEW_OFFSETS[idx] ?? 1;
          const reviewDate = findNextStudyDateKey(addDaysToDateKey(todayKey, offsetDays), studyDays);
          const dayWallOffset = getExistingWallOffsetForDate(reviewDate);
          pushBlockOnDate(
            reviewDate,
            dayWallOffset,
            {
              courseId,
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
        const dayWallOffset = getExistingWallOffsetForDate(reviewDate);
        pushBlockOnDate(
          reviewDate,
          dayWallOffset,
          {
            courseId,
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
  }

  blocks.sort((a, b) => {
    if (a.date !== b.date) return a.date.localeCompare(b.date);
    return a.startTime.localeCompare(b.startTime);
  });

  return { blocks, effectiveDailyMinutes };
}

export function markOverdueBlocks(
  blocks: readonly ScheduledStudyBlock[],
  todayKey: string
): ScheduledStudyBlock[] {
  return blocks.map((b) =>
    b.status === 'scheduled' && b.date < todayKey ? { ...b, status: 'missed' as const } : b
  );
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

  const upcoming = activeOrPending.filter((b) => b.date >= todayKey && b.status !== 'missed');
  const queue = [...overdue, ...upcoming];

  const getCompletedOnDate = (dateKey: string) => completed.filter((b) => b.date === dateKey);

  let cursorDate = findNextStudyDateKey(todayKey, studyDays);
  const initialCompleted = getCompletedOnDate(cursorDate);
  let usedStudyMinutes = initialCompleted.reduce((sum, b) => sum + b.durationMinutes, 0);
  let wallOffsetMinutes = computeWallOffsetPastBlocks(
    initialCompleted,
    config.preferredStartTime,
    config.breakMinutes
  );

  const repacked: ScheduledStudyBlock[] = queue.map((block) => {
    if (usedStudyMinutes > 0 && usedStudyMinutes + block.durationMinutes > dailyCap) {
      cursorDate = findNextStudyDateKey(addDaysToDateKey(cursorDate, 1), studyDays);
      const completedOnCursor = getCompletedOnDate(cursorDate);
      usedStudyMinutes = completedOnCursor.reduce((sum, b) => sum + b.durationMinutes, 0);
      wallOffsetMinutes = computeWallOffsetPastBlocks(
        completedOnCursor,
        config.preferredStartTime,
        config.breakMinutes
      );
    }
    const nextBlock: ScheduledStudyBlock = {
      ...block,
      date: cursorDate,
      startTime: addMinutesToTimeString(config.preferredStartTime, wallOffsetMinutes),
      status: block.status === 'in-progress' ? 'in-progress' : 'scheduled',
    };
    usedStudyMinutes += block.durationMinutes;
    wallOffsetMinutes += block.durationMinutes + config.breakMinutes;
    return nextBlock;
  });

  const merged = [...completed, ...repacked].sort((a, b) => {
    if (a.date !== b.date) return a.date.localeCompare(b.date);
    return a.startTime.localeCompare(b.startTime);
  });

  return { blocks: merged, movedCount: overdue.length };
}
