import {
  getCourseById,
  getMathPlannerModules,
  IEEE_STANDALONE_LESSON_IDS,
} from '../../data/courseCatalog.ts';
import { getMathCourseRegistryEntry } from '../../data/courses/mathCourses.ts';
import { PROBABILITY_CRAM_STAGES } from '../../data/courses/probability/cramData.ts';
import type { CourseId, MathCourseProgress } from '../../types/course.ts';
import type { LessonSpec, ScheduledStudyBlock } from '../../types/workbench.ts';
import {
  buildRemainingCurriculumUnits,
  type UnscheduledStudyUnit,
} from './plannerScheduleGenerator.ts';

export interface CoursePlannerSummary {
  courseId: CourseId;
  courseTitle: string;
  courseCode: string;
  accentColor: string;
  activeUnitLabel: string;
  scheduleSummaryLine: string;
  onboardingQuestion: string;
  autopilotCoverageBullet: string;
}

export function normalizeBlockCourseId(
  block: Pick<ScheduledStudyBlock, 'courseId'>
): CourseId {
  return block.courseId ?? 'rust';
}

export function getCourseBlocks(
  blocks: readonly ScheduledStudyBlock[],
  courseId: CourseId
): ScheduledStudyBlock[] {
  return blocks.filter((b) => normalizeBlockCourseId(b) === courseId);
}

function resolveMathProgressForCourse(
  courseId: 'probability' | 'signals-systems' | 'linear-algebra',
  probabilityProgress?: MathCourseProgress | null,
  signalsProgress?: MathCourseProgress | null,
  linalgProgress?: MathCourseProgress | null
): MathCourseProgress | null | undefined {
  if (courseId === 'signals-systems') return signalsProgress;
  if (courseId === 'linear-algebra') return linalgProgress;
  return probabilityProgress;
}

/**
 * Generates course-specific unscheduled study units for any course in the workbench:
 * - `rust`: all 14 Rust Language lessons (tasks, mastery gates, synthesis checkpoints)
 * - `ieee754`: standalone IEEE Std 754-2019 Lessons 1–4 (internal IDs 11–14, 1-based titles)
 * - `probability`: 10 ENCE605020 exam modules (guided/case-study problems + exam-trap checks)
 * - `signals-systems`: 11 EE-SNS lecture modules (worked problems + exam-trap checks)
 * - `linear-algebra`: 10 EE-ALIN VMLS modules (worked problems + exam-trap checks)
 */
export function buildCourseStudyUnits(params: {
  courseId: CourseId;
  focusBlockMinutes: number;
  rustLessons: readonly LessonSpec[];
  completedLessons: readonly number[];
  completedTaskIds: readonly string[];
  staleTaskIds: readonly string[];
  probabilityProgress?: MathCourseProgress | null;
  signalsProgress?: MathCourseProgress | null;
  linalgProgress?: MathCourseProgress | null;
  cramMode?: boolean;
}): UnscheduledStudyUnit[] {
  const {
    courseId,
    focusBlockMinutes,
    rustLessons,
    completedLessons,
    completedTaskIds,
    staleTaskIds,
    probabilityProgress,
    signalsProgress,
    linalgProgress,
    cramMode = false,
  } = params;
  const clampedBlock = Math.max(15, Math.min(90, focusBlockMinutes));

  if (courseId === 'rust') {
    return buildRemainingCurriculumUnits({
      lessons: rustLessons,
      completedLessons,
      completedTaskIds,
      staleTaskIds,
      focusBlockMinutes: clampedBlock,
    }).map((unit) => ({ ...unit, courseId: 'rust' }));
  }

  if (courseId === 'ieee754') {
    const ieeeLessons = rustLessons.filter((l) => IEEE_STANDALONE_LESSON_IDS.includes(l.id));
    return buildRemainingCurriculumUnits({
      lessons: ieeeLessons,
      completedLessons,
      completedTaskIds,
      staleTaskIds,
      focusBlockMinutes: clampedBlock,
    }).map((unit) => {
      const displayIdx = Math.max(1, IEEE_STANDALONE_LESSON_IDS.indexOf(unit.lessonId) + 1);
      const nextIdx = Math.min(IEEE_STANDALONE_LESSON_IDS.length, displayIdx + 1);
      const lesson = ieeeLessons.find((l) => l.id === unit.lessonId);
      const shortLabel = lesson?.shortLabel ?? `Lesson ${displayIdx}`;
      if (unit.kind === 'lesson-tasks') {
        return {
          ...unit,
          courseId: 'ieee754',
          title: `IEEE 754 Lesson ${displayIdx}: ${shortLabel}`,
        };
      }
      if (unit.kind === 'mastery-gate') {
        return {
          ...unit,
          courseId: 'ieee754',
          title: `IEEE 754 Lesson ${displayIdx} Mastery Gate`,
          subtitle: `Predict proof + coding drill to unlock IEEE 754 Lesson ${nextIdx}`,
        };
      }
      if (unit.kind === 'synthesis-sprint') {
        return {
          ...unit,
          courseId: 'ieee754',
          title: `IEEE 754 Lessons 1–${displayIdx} Synthesis Sprint`,
        };
      }
      return { ...unit, courseId: 'ieee754' };
    });
  }

  if (courseId === 'probability' && cramMode) {
    const completedProblems = new Set(probabilityProgress?.completedProblemIds ?? []);
    const passedTraps = new Set(probabilityProgress?.passedTrapIds ?? []);
    const cramUnits: UnscheduledStudyUnit[] = [];
    for (const stage of PROBABILITY_CRAM_STAGES) {
      const pendingAnchorIds = stage.anchors
        .filter((a) => (a.kind === 'trap' ? !passedTraps.has(a.itemId) : !completedProblems.has(a.itemId)))
        .map((a) => a.itemId);
      const pendingTrapIds = stage.examTrapIds.filter((id) => !passedTraps.has(id));
      const allPending = [...new Set([...pendingAnchorIds, ...pendingTrapIds])];
      if (allPending.length === 0 && stage.stageNumber < 5) continue;
      const firstModId = stage.moduleIds[0] ?? 'prob-m1';
      const parsedModNum = Number(firstModId.replace(/^prob-m/, ''));
      cramUnits.push({
        courseId: 'probability',
        moduleId: firstModId,
        kind: stage.stageNumber === 5 ? 'synthesis-sprint' : 'lesson-tasks',
        lessonId: Number.isFinite(parsedModNum) && parsedModNum > 0 ? parsedModNum : stage.stageNumber,
        title: `1-Day Cram Stage ${stage.stageNumber}: ${stage.title}`,
        subtitle: `${stage.timeWindow} · ${pendingAnchorIds.length}/${stage.anchors.length} anchors${stage.examTrapIds.length > 0 ? ` · ${pendingTrapIds.length}/${stage.examTrapIds.length} traps` : ''}`,
        durationMinutes: stage.durationMinutes,
        taskIds: allPending,
      });
    }
    return cramUnits;
  }

  if (
    courseId === 'probability' ||
    courseId === 'signals-systems' ||
    courseId === 'linear-algebra'
  ) {
    const mathProgress = resolveMathProgressForCourse(
      courseId,
      probabilityProgress,
      signalsProgress,
      linalgProgress
    );
    const completedProblems = new Set(mathProgress?.completedProblemIds ?? []);
    const passedTraps = new Set(mathProgress?.passedTrapIds ?? []);
    const modules = getMathPlannerModules(courseId);
    const units: UnscheduledStudyUnit[] = [];

    for (const mod of modules) {
      const pendingProblems = mod.problemIds.filter((id) => !completedProblems.has(id));
      const pendingTraps = mod.trapIds.filter((id) => !passedTraps.has(id));

      if (pendingProblems.length > 0) {
        units.push({
          courseId,
          moduleId: mod.id,
          kind: 'lesson-tasks',
          lessonId: mod.number,
          title: `Module ${mod.number} (${mod.weekLabel}): ${mod.shortTitle}`,
          subtitle: `${pendingProblems.length}/${mod.problemIds.length} guided & case-study problems remaining`,
          durationMinutes: Math.max(20, Math.min(clampedBlock + 10, pendingProblems.length * 12)),
          taskIds: [...pendingProblems],
        });
      }

      if (pendingTraps.length > 0) {
        units.push({
          courseId,
          moduleId: mod.id,
          kind: 'mastery-gate',
          lessonId: mod.number,
          title: `Module ${mod.number} Exam-Trap Check (${mod.weekLabel})`,
          subtitle: `Clear ${pendingTraps.length}/${mod.trapIds.length} exam-trap verification checks`,
          durationMinutes: 15,
          taskIds: [...pendingTraps],
        });
      }

      const midpointNumber =
        getMathCourseRegistryEntry(courseId)?.midpointModuleNumber ?? Math.ceil(modules.length / 2);
      const isCheckpoint = mod.number === midpointNumber || mod.number === modules.length;
      if (isCheckpoint) {
        const rangeStart = mod.number === midpointNumber ? 1 : midpointNumber + 1;
        const rangeModules = modules.filter(
          (m) => m.number >= rangeStart && m.number <= mod.number
        );
        const pendingRangeTraps = rangeModules.flatMap((m) =>
          m.trapIds.filter((id) => !passedTraps.has(id))
        );
        const label = mod.number === midpointNumber ? 'Midterm' : 'Final';

        if (pendingRangeTraps.length > 0) {
          units.push({
            courseId,
            moduleId: mod.id,
            kind: 'synthesis-sprint',
            lessonId: mod.number,
            title: `${label} Synthesis (Modules ${rangeStart}–${mod.number})`,
            subtitle: `Cross-module exam-trap synthesis (${pendingRangeTraps.length} checks remaining)`,
            durationMinutes: 25,
            taskIds: pendingRangeTraps,
          });
        }

        units.push({
          courseId,
          moduleId: mod.id,
          kind: 'spaced-review',
          lessonId: mod.number,
          title: `${label} Formula & Trap Spaced Review (M${rangeStart}–M${mod.number})`,
          subtitle: `Active recall of key identities, bounds & common exam traps across Modules ${rangeStart}–${mod.number}`,
          durationMinutes: 20,
        });
      }
    }

    return units;
  }

  // Coming-soon math/theory tracks: schedule self-paced syllabus blocks using plannedTopics
  const course = getCourseById(courseId);
  const topics = course.plannedTopics ?? [`${course.title} Core Review`];
  return topics.map((topic, idx) => ({
    courseId,
    moduleId: `${courseId}-t${idx + 1}`,
    kind: 'spaced-review' as const,
    lessonId: idx + 1,
    title: `${course.shortTitle} Topic ${idx + 1}`,
    subtitle: topic,
    durationMinutes: clampedBlock,
  }));
}

export function isNonRustStudyBlockVerified(
  block: Pick<ScheduledStudyBlock, 'courseId' | 'moduleId' | 'kind' | 'lessonId' | 'taskIds' | 'status'>,
  probabilityProgress?: MathCourseProgress | null,
  signalsProgress?: MathCourseProgress | null
): boolean | null {
  const courseId = normalizeBlockCourseId(block);
  if (courseId === 'rust' || courseId === 'ieee754') {
    return null; // delegate to rustc verifier
  }

  if (courseId === 'probability' || courseId === 'signals-systems') {
    if (block.kind === 'spaced-review') {
      return block.status === 'completed';
    }
    const modules = getMathPlannerModules(courseId);
    const mod =
      modules.find((m) => m.id === block.moduleId) ??
      modules.find((m) => m.number === block.lessonId);
    const mathProgress = resolveMathProgressForCourse(
      courseId,
      probabilityProgress,
      signalsProgress
    );
    const completedProblems = new Set(mathProgress?.completedProblemIds ?? []);
    const passedTraps = new Set(mathProgress?.passedTrapIds ?? []);

    if (block.kind === 'mastery-gate' || block.kind === 'synthesis-sprint') {
      const targetTraps =
        block.taskIds && block.taskIds.length > 0 ? block.taskIds : (mod?.trapIds ?? []);
      return targetTraps.length > 0 && targetTraps.every((id) => passedTraps.has(id));
    }

    const targetProblems =
      block.taskIds && block.taskIds.length > 0 ? block.taskIds : (mod?.problemIds ?? []);
    return targetProblems.length > 0 && targetProblems.every((id) => completedProblems.has(id));
  }

  // Self-paced coming-soon study blocks are manually checkable
  return block.status === 'completed';
}

export function buildNonRustLiveBlockSubtitle(
  block: ScheduledStudyBlock,
  probabilityProgress?: MathCourseProgress | null,
  signalsProgress?: MathCourseProgress | null
): string | null {
  const courseId = normalizeBlockCourseId(block);
  if (courseId === 'rust' || courseId === 'ieee754') {
    return null;
  }

  if (
    (courseId !== 'probability' && courseId !== 'signals-systems') ||
    block.kind === 'spaced-review'
  ) {
    return block.subtitle;
  }

  const modules = getMathPlannerModules(courseId);
  const mod =
    modules.find((m) => m.id === block.moduleId) ??
    modules.find((m) => m.number === block.lessonId);
  if (!mod) return block.subtitle;

  const mathProgress = resolveMathProgressForCourse(
    courseId,
    probabilityProgress,
    signalsProgress
  );
  const completedProblems = new Set(mathProgress?.completedProblemIds ?? []);
  const passedTraps = new Set(mathProgress?.passedTrapIds ?? []);

  if (block.kind === 'mastery-gate' || block.kind === 'synthesis-sprint') {
    const targetTraps =
      block.taskIds && block.taskIds.length > 0 ? block.taskIds : mod.trapIds;
    const cleared = targetTraps.filter((id) => passedTraps.has(id)).length;
    if (cleared >= targetTraps.length && targetTraps.length > 0) {
      return `All ${cleared}/${targetTraps.length} exam traps cleared (${mod.weekLabel})`;
    }
    return `${cleared}/${targetTraps.length} exam traps cleared · ${mod.weekLabel}`;
  }

  const targetProblems =
    block.taskIds && block.taskIds.length > 0 ? block.taskIds : mod.problemIds;
  const solved = targetProblems.filter((id) => completedProblems.has(id)).length;
  if (solved >= targetProblems.length && targetProblems.length > 0) {
    return `All ${solved}/${targetProblems.length} problems verified (${mod.weekLabel})`;
  }
  return `${solved}/${targetProblems.length} problems verified · ${mod.weekLabel}`;
}

export function getCoursePlannerSummary(params: {
  courseId: CourseId;
  activeLessonId: number;
  activeLessonLabel: string;
  probabilityProgress?: MathCourseProgress | null;
  signalsProgress?: MathCourseProgress | null;
}): CoursePlannerSummary {
  const {
    courseId,
    activeLessonId,
    activeLessonLabel,
    probabilityProgress,
    signalsProgress,
  } = params;
  const course = getCourseById(courseId);

  if (courseId === 'probability' || courseId === 'signals-systems') {
    const modules = getMathPlannerModules(courseId);
    const mathProgress = resolveMathProgressForCourse(
      courseId,
      probabilityProgress,
      signalsProgress
    );
    const activeMod =
      modules.find((m) => m.id === mathProgress?.activeModuleId) ?? modules[0];
    return {
      courseId,
      courseTitle: course.title,
      courseCode: course.courseCode,
      accentColor: course.accentColor,
      activeUnitLabel: `Module ${activeMod.number} (${activeMod.weekLabel}): ${activeMod.shortTitle}`,
      scheduleSummaryLine: `${course.title} (${course.courseCode}) · ${modules.length} exam modules into daily study blocks`,
      onboardingQuestion: `How do you want to schedule your ${modules.length} ${course.title} modules?`,
      autopilotCoverageBullet: `all ${modules.length} exam modules, trap checks, synthesis & spaced reviews`,
    };
  }

  if (courseId === 'ieee754') {
    const displayIdx = Math.max(1, IEEE_STANDALONE_LESSON_IDS.indexOf(activeLessonId) + 1);
    return {
      courseId,
      courseTitle: course.title,
      courseCode: course.courseCode,
      accentColor: course.accentColor,
      activeUnitLabel: `IEEE 754 Lesson ${displayIdx}: ${activeLessonLabel}`,
      scheduleSummaryLine: `${course.title} · Lesson ${displayIdx}/4 (${activeLessonLabel}) · Schedule 4 standalone lessons`,
      onboardingQuestion: 'How do you want to schedule your 4 IEEE 754 lessons?',
      autopilotCoverageBullet: 'all 4 IEEE 754 lessons + 1d/3d/7d spaced reviews',
    };
  }

  if (courseId === 'linear-algebra') {
    const topicCount = course.plannedTopics?.length ?? 4;
    return {
      courseId,
      courseTitle: course.title,
      courseCode: course.courseCode,
      accentColor: course.accentColor,
      activeUnitLabel: `${course.shortTitle} Focus Session`,
      scheduleSummaryLine: `${course.title} (${course.courseCode}) · ${topicCount} planned syllabus sprints`,
      onboardingQuestion: `How do you want to schedule your ${course.title} study blocks?`,
      autopilotCoverageBullet: `${topicCount} structured syllabus focus blocks`,
    };
  }

  return {
    courseId: 'rust',
    courseTitle: course.title,
    courseCode: course.courseCode,
    accentColor: course.accentColor,
    activeUnitLabel: `Lesson ${activeLessonId}: ${activeLessonLabel}`,
    scheduleSummaryLine: `Active lesson: Lesson ${activeLessonId} (${activeLessonLabel}) · Schedule 14 lessons into daily blocks`,
    onboardingQuestion: 'How do you want to schedule your 14 Rust lessons?',
    autopilotCoverageBullet: 'all 14 lessons + 1d/3d/7d spaced reviews',
  };
}

export function isSelfCheckableStudyBlock(
  block: Pick<ScheduledStudyBlock, 'courseId' | 'kind'>
): boolean {
  const courseId = normalizeBlockCourseId(block);
  return block.kind === 'spaced-review' || courseId === 'linear-algebra';
}

export function getUnverifiedBlockNotice(
  block: Pick<ScheduledStudyBlock, 'courseId' | 'kind' | 'lessonId'>
): string {
  const courseId = normalizeBlockCourseId(block);
  if (courseId === 'probability' || courseId === 'signals-systems') {
    return block.kind === 'mastery-gate'
      ? `Clear all Exam-Trap Rapid Checks for Module ${block.lessonId} to verify and check off this block.`
      : `Solve and verify all Guided & Case-Study problems for Module ${block.lessonId} to check off this block.`;
  }
  return block.kind === 'mastery-gate'
    ? `Pass Lesson ${block.lessonId}'s Predict Output checks and 1 Coding Drill to verify and check off this block.`
    : `Compile and pass all Guided Steps for Lesson ${block.lessonId} in rustc to verify and check off this block.`;
}
