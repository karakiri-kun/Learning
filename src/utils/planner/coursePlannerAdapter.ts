import {
  FIRST_MATH_MODULE_SUMMARY,
  getCourseById,
  getMathModuleIdSet,
  type MathCatalogCourseId,
} from '../../data/courseSummaryCatalog.ts';
import { getCachedCourseModuleCatalog } from '../../data/courseModuleCatalogCache.ts';
import { getMathCourseMeta, isMathCourseId } from '../../data/courses/mathCourseMeta.ts';
import type { ProbabilityCramStage } from '../../data/courses/probability/cramData.ts';

const cramStagesCache = new Map<MathCourseId, readonly ProbabilityCramStage[]>();

export async function loadCramStagesForCourse(
  courseId: MathCourseId
): Promise<readonly ProbabilityCramStage[]> {
  const cached = cramStagesCache.get(courseId);
  if (cached) return cached;
  let stages: readonly ProbabilityCramStage[];
  switch (courseId) {
    case 'probability':
      stages = (await import('../../data/courses/probability/cramData.ts')).PROBABILITY_CRAM_STAGES;
      break;
    case 'signals-systems':
      stages = (await import('../../data/courses/signals/cramData.ts')).SIGNALS_CRAM_STAGES;
      break;
    case 'linear-algebra':
      stages = (await import('../../data/courses/linalg/cramData.ts')).LINALG_CRAM_STAGES;
      break;
    case 'engineering-math':
      stages = (await import('../../data/courses/engMath/cramData.ts')).ENG_MATH_CRAM_STAGES;
      break;
    case 'ieee754':
      stages = (await import('../../data/courses/ieee754/cramData.ts')).IEEE754_CRAM_STAGES;
      break;
    case 'microprocessor':
      stages = (await import('../../data/courses/microprocessor/cramData.ts')).MICROPROCESSOR_CRAM_STAGES;
      break;
    case 'german-reading':
      stages = (await import('../../data/courses/germanReading/cramData.ts')).GERMAN_READING_CRAM_STAGES;
      break;
  }
  cramStagesCache.set(courseId, stages);
  return stages;
}
import type { CourseId, MathCourseId, MathCourseProgress } from '../../types/course.ts';
import type { LessonSpec, ScheduledStudyBlock } from '../../types/workbench.ts';
import {
  buildRemainingCurriculumUnits,
  type UnscheduledStudyUnit,
} from './plannerCurriculumUnits.ts';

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
  courseId: MathCatalogCourseId,
  probabilityProgress?: MathCourseProgress | null,
  signalsProgress?: MathCourseProgress | null,
  linalgProgress?: MathCourseProgress | null,
  ieee754Progress?: MathCourseProgress | null,
  mathProgressByCourse?: Partial<Record<MathCourseId, MathCourseProgress | null>>
): MathCourseProgress | null | undefined {
  if (mathProgressByCourse?.[courseId]) return mathProgressByCourse[courseId];
  if (courseId === 'signals-systems') return signalsProgress;
  if (courseId === 'linear-algebra') return linalgProgress;
  if (courseId === 'ieee754') return ieee754Progress;
  return probabilityProgress;
}

/**
 * Generates course-specific unscheduled study units for any course in the workbench:
 * - `rust`: all 14 Rust Language lessons (tasks, mastery gates, synthesis checkpoints)
 * - `ieee754`: 4 IEEE Std 754-2019 modules (worked problems + exam-trap checks)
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
  mathProgressByCourse?: Partial<Record<MathCourseId, MathCourseProgress | null>>;
  probabilityProgress?: MathCourseProgress | null;
  signalsProgress?: MathCourseProgress | null;
  linalgProgress?: MathCourseProgress | null;
  ieee754Progress?: MathCourseProgress | null;
  cramMode?: boolean;
  cramStages?: readonly ProbabilityCramStage[];
}): UnscheduledStudyUnit[] {
  const {
    courseId,
    focusBlockMinutes,
    rustLessons,
    completedLessons,
    completedTaskIds,
    staleTaskIds,
    mathProgressByCourse,
    probabilityProgress,
    signalsProgress,
    linalgProgress,
    ieee754Progress,
    cramMode = false,
    cramStages,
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

  if (cramMode && isMathCourseId(courseId)) {
    const resolvedCramStages = cramStages ?? cramStagesCache.get(courseId);
    if (resolvedCramStages && resolvedCramStages.length > 0) {
      const mathProgress = resolveMathProgressForCourse(
        courseId,
        probabilityProgress,
        signalsProgress,
        linalgProgress,
        ieee754Progress,
        mathProgressByCourse
      );
      const idPrefix = getMathCourseMeta(courseId).idPrefix;
      const completedProblems = new Set(mathProgress?.completedProblemIds ?? []);
      const passedTraps = new Set(mathProgress?.passedTrapIds ?? []);
      const cramUnits: UnscheduledStudyUnit[] = [];
      for (const stage of resolvedCramStages) {
        const pendingAnchorIds = stage.anchors
          .filter((a) => (a.kind === 'trap' ? !passedTraps.has(a.itemId) : !completedProblems.has(a.itemId)))
          .map((a) => a.itemId);
        const pendingTrapIds = stage.examTrapIds.filter((id) => !passedTraps.has(id));
        const allPending = [...new Set([...pendingAnchorIds, ...pendingTrapIds])];
        if (allPending.length === 0 && stage.stageNumber < 5) continue;
        const firstModId = stage.moduleIds[0] ?? `${idPrefix}-m1`;
        const parsedModNum = Number(firstModId.replace(new RegExp(`^${idPrefix}-m`), ''));
        cramUnits.push({
          courseId,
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
  }

  if (isMathCourseId(courseId)) {
    const mathProgress = resolveMathProgressForCourse(
      courseId,
      probabilityProgress,
      signalsProgress,
      linalgProgress,
      ieee754Progress,
      mathProgressByCourse
    );
    const completedProblems = new Set(mathProgress?.completedProblemIds ?? []);
    const passedTraps = new Set(mathProgress?.passedTrapIds ?? []);
    const modules = getCachedCourseModuleCatalog()?.getMathPlannerModules(courseId) ?? [];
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
        getMathCourseMeta(courseId)?.midpointModuleNumber ?? Math.ceil(modules.length / 2);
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
  signalsProgress?: MathCourseProgress | null,
  linalgProgress?: MathCourseProgress | null,
  ieee754Progress?: MathCourseProgress | null,
  mathProgressByCourse?: Partial<Record<MathCourseId, MathCourseProgress | null>>
): boolean | null {
  const courseId = normalizeBlockCourseId(block);
  if (courseId === 'rust') {
    return null; // delegate to rustc verifier
  }

  if (isMathCourseId(courseId)) {
    if (block.kind === 'spaced-review') {
      return block.status === 'completed';
    }
    const modules = getCachedCourseModuleCatalog()?.getMathPlannerModules(courseId) ?? [];
    const mod =
      modules.find((m) => m.id === block.moduleId) ??
      modules.find((m) => m.number === block.lessonId);
    const mathProgress = resolveMathProgressForCourse(
      courseId,
      probabilityProgress,
      signalsProgress,
      linalgProgress,
      ieee754Progress,
      mathProgressByCourse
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

  return block.status === 'completed';
}

export function buildNonRustLiveBlockSubtitle(
  block: ScheduledStudyBlock,
  probabilityProgress?: MathCourseProgress | null,
  signalsProgress?: MathCourseProgress | null,
  linalgProgress?: MathCourseProgress | null,
  ieee754Progress?: MathCourseProgress | null,
  mathProgressByCourse?: Partial<Record<MathCourseId, MathCourseProgress | null>>
): string | null {
  const courseId = normalizeBlockCourseId(block);
  if (courseId === 'rust') {
    return null;
  }

  if (!isMathCourseId(courseId) || block.kind === 'spaced-review') {
    return block.subtitle;
  }

  const modules = getCachedCourseModuleCatalog()?.getMathPlannerModules(courseId) ?? [];
  const mod =
    modules.find((m) => m.id === block.moduleId) ??
    modules.find((m) => m.number === block.lessonId);
  if (!mod) return block.subtitle;

  const mathProgress = resolveMathProgressForCourse(
    courseId,
    probabilityProgress,
    signalsProgress,
    linalgProgress,
    ieee754Progress,
    mathProgressByCourse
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
  mathProgressByCourse?: Partial<Record<MathCourseId, MathCourseProgress | null>>;
  probabilityProgress?: MathCourseProgress | null;
  signalsProgress?: MathCourseProgress | null;
  linalgProgress?: MathCourseProgress | null;
  ieee754Progress?: MathCourseProgress | null;
}): CoursePlannerSummary {
  const {
    courseId,
    activeLessonId,
    activeLessonLabel,
    mathProgressByCourse,
    probabilityProgress,
    signalsProgress,
    linalgProgress,
    ieee754Progress,
  } = params;
  const course = getCourseById(courseId);

  if (isMathCourseId(courseId)) {
    const modules = getCachedCourseModuleCatalog()?.getMathPlannerModules(courseId);
    const mathProgress = resolveMathProgressForCourse(
      courseId,
      probabilityProgress,
      signalsProgress,
      linalgProgress,
      ieee754Progress,
      mathProgressByCourse
    );
    const moduleCount = modules ? modules.length : getMathModuleIdSet(courseId).size;
    const activeMod = modules
      ? modules.find((m) => m.id === mathProgress?.activeModuleId) ?? modules[0]
      : FIRST_MATH_MODULE_SUMMARY[courseId];
    return {
      courseId,
      courseTitle: course.title,
      courseCode: course.courseCode,
      accentColor: course.accentColor,
      activeUnitLabel: `Module ${activeMod.number} (${activeMod.weekLabel}): ${activeMod.shortTitle}`,
      scheduleSummaryLine: `${course.title} (${course.courseCode}) · ${moduleCount} exam modules into daily study blocks`,
      onboardingQuestion: `How do you want to schedule your ${moduleCount} ${course.title} modules?`,
      autopilotCoverageBullet: `all ${moduleCount} exam modules, trap checks, synthesis & spaced reviews`,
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
  return block.kind === 'spaced-review';
}

export function getUnverifiedBlockNotice(
  block: Pick<ScheduledStudyBlock, 'courseId' | 'kind' | 'lessonId'>
): string {
  const courseId = normalizeBlockCourseId(block);
  if (isMathCourseId(courseId)) {
    return block.kind === 'mastery-gate'
      ? `Clear all Exam-Trap Rapid Checks for Module ${block.lessonId} to verify and check off this block.`
      : `Solve and verify all Guided & Case-Study problems for Module ${block.lessonId} to check off this block.`;
  }
  return block.kind === 'mastery-gate'
    ? `Pass Lesson ${block.lessonId}'s Predict Output checks and 1 Coding Drill to verify and check off this block.`
    : `Compile and pass all Guided Steps for Lesson ${block.lessonId} in rustc to verify and check off this block.`;
}
