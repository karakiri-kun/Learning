import { getCachedFullLessons } from '../data/curriculumCache.ts';
import { PLACEHOLDER_LESSON_SPECS } from '../data/lessonMetaIndex.ts';
import { isMathCourseId } from '../data/courses/mathCourseMeta.ts';
import { getMicroSkillById } from '../data/microSkillGraph.ts';
import type { MathCourseId, MathCourseProgress } from '../types/course.ts';
import type {
  CurriculumGateSnapshot,
  LessonMasteryGateStatus,
  LessonSpec,
  ScheduledStudyBlock,
} from '../types/workbench.ts';
import {
  buildNonRustLiveBlockSubtitle,
  isNonRustStudyBlockVerified,
  normalizeBlockCourseId,
} from './planner/coursePlannerAdapter.ts';

export interface StudyBlockVerificationContext {
  lessons?: readonly LessonSpec[];
  completedLessons: readonly number[];
  completedTaskIds: readonly string[];
  staleTaskIds?: readonly string[];
  gateSnapshot?: CurriculumGateSnapshot | null;
  mathProgressByCourse?: Partial<Record<MathCourseId, MathCourseProgress | null>>;
  probabilityProgress?: MathCourseProgress | null;
  signalsProgress?: MathCourseProgress | null;
  linalgProgress?: MathCourseProgress | null;
  ieee754Progress?: MathCourseProgress | null;
  nowMs?: number;
}

/**
 * Determines whether a scheduled study block's underlying curriculum obligation
 * has actually been verified by `rustc`, the Lesson Mastery Gate, or a Math verifier.
 */
export function isStudyBlockVerifiedByProgress(
  block: Pick<
    ScheduledStudyBlock,
    'courseId' | 'moduleId' | 'kind' | 'lessonId' | 'taskIds' | 'status'
  >,
  ctx: StudyBlockVerificationContext
): boolean {
  const nonRustVerified = isNonRustStudyBlockVerified(
    block,
    ctx.probabilityProgress,
    ctx.signalsProgress,
    ctx.linalgProgress,
    ctx.ieee754Progress,
    ctx.mathProgressByCourse
  );
  if (nonRustVerified !== null) {
    return nonRustVerified;
  }

  if (block.kind === 'spaced-review') {
    return block.status === 'completed';
  }

  const lessons = ctx.lessons ?? getCachedFullLessons() ?? PLACEHOLDER_LESSON_SPECS;
  const completedLessonSet = new Set(ctx.completedLessons);
  const completedTaskSet = new Set(ctx.completedTaskIds);
  const staleTaskSet = new Set(ctx.staleTaskIds ?? []);
  const gate: LessonMasteryGateStatus | undefined = ctx.gateSnapshot?.byLessonId[block.lessonId];

  if (block.kind === 'mastery-gate' || block.kind === 'synthesis-sprint') {
    if (gate) {
      return block.kind === 'synthesis-sprint'
        ? Boolean(gate.synthesisPassed && gate.gatePassed)
        : Boolean(gate.gatePassed);
    }
    return completedLessonSet.has(block.lessonId);
  }

  // `lesson-tasks`
  const lesson = lessons.find((l) => l.id === block.lessonId);
  const targetTaskIds =
    block.taskIds && block.taskIds.length > 0
      ? block.taskIds
      : (lesson?.miniTasks.map((t) => t.id) ?? []);

  if (targetTaskIds.length === 0) {
    return completedLessonSet.has(block.lessonId);
  }

  const allTargetsInSet = targetTaskIds.every(
    (id) => completedTaskSet.has(id) && !staleTaskSet.has(id)
  );
  if (!allTargetsInSet) {
    return false;
  }

  // If the block covers the entire lesson's guided tasks and we have gateSnapshot,
  // also verify that `guidedTasksPassed` is true (compiler-verified, not manual).
  if (gate && lesson && targetTaskIds.length >= lesson.miniTasks.length) {
    return gate.guidedTasksPassed;
  }

  return true;
}

/**
 * Builds a live, truthful subtitle for a scheduled study block so Today's Committed Blocks
 * always displays the exact same progress and next action as Your Guide.
 */
export function buildLiveStudyBlockSubtitle(
  block: ScheduledStudyBlock,
  ctx: StudyBlockVerificationContext
): string {
  const nonRustSubtitle = buildNonRustLiveBlockSubtitle(
    block,
    ctx.probabilityProgress,
    ctx.signalsProgress,
    ctx.linalgProgress,
    ctx.ieee754Progress,
    ctx.mathProgressByCourse
  );
  if (nonRustSubtitle !== null) {
    return nonRustSubtitle;
  }

  const lessons = ctx.lessons ?? getCachedFullLessons() ?? PLACEHOLDER_LESSON_SPECS;
  const lesson = lessons.find((l) => l.id === block.lessonId);
  const completedTaskSet = new Set(ctx.completedTaskIds);
  const staleTaskSet = new Set(ctx.staleTaskIds ?? []);
  const gate = ctx.gateSnapshot?.byLessonId[block.lessonId];

  if (block.kind === 'lesson-tasks' && lesson) {
    const targetTasks =
      block.taskIds && block.taskIds.length > 0
        ? lesson.miniTasks.filter((t) => block.taskIds?.includes(t.id))
        : lesson.miniTasks;
    const total = targetTasks.length || lesson.miniTasks.length;
    const verifiedCount = targetTasks.filter(
      (t) => completedTaskSet.has(t.id) && !staleTaskSet.has(t.id)
    ).length;
    const nextPending = targetTasks.find(
      (t) => !completedTaskSet.has(t.id) || staleTaskSet.has(t.id)
    );

    if (verifiedCount >= total && total > 0) {
      return `All ${total}/${total} guided steps verified with rustc`;
    }
    if (nextPending) {
      return `${verifiedCount}/${total} steps verified in rustc · Next: Step ${nextPending.stepNumber} (${nextPending.title})`;
    }
  }

  if (block.kind === 'mastery-gate' && gate) {
    if (gate.gatePassed) {
      return `Verified (${gate.primarySkillPct}% mastery) — Lesson ${block.lessonId + 1} unlocked`;
    }

    const stepsDone = gate.verifiedTaskCount;
    const stepsTotal = gate.totalTaskCount;
    const predictDone = Math.min(gate.passedPredictCount, gate.requiredPredictCount);
    const predictReq = gate.requiredPredictCount;
    const drillDone = Math.min(gate.lessonDrillCount, gate.requiredLessonDrillCount);
    const drillReq = gate.requiredLessonDrillCount;
    const nextKc = getMicroSkillById(gate.nextTargetMicroSkillId);
    const kcLabel = nextKc ? `${nextKc.code} (${nextKc.shortLabel})` : '';
    const stageBKcCount = gate.stageBVerifiedMicroSkillIds?.length ?? 0;
    const requiredBreadth = gate.requiredMicroSkillBreadth ?? Math.min(2, predictReq);
    const needsBreadth =
      !gate.lessonMasteryPassed &&
      gate.passedPredictCount >= predictReq &&
      requiredBreadth > 1 &&
      stageBKcCount < requiredBreadth;

    if (!gate.guidedTasksPassed) {
      return `Steps: ${stepsDone}/${stepsTotal} · Finish Guided Steps in rustc first`;
    }
    if (gate.unresolvedLessonMissCount > 0) {
      return `Steps: ${stepsDone}/${stepsTotal} ✓ · Clear ${gate.unresolvedLessonMissCount} missed Predict check${gate.unresolvedLessonMissCount === 1 ? '' : 's'} next`;
    }
    if (gate.passedPredictCount < predictReq) {
      return `Steps: ${stepsDone}/${stepsTotal} ✓ · Predict: ${predictDone}/${predictReq} · Drill: ${drillDone}/${drillReq}${kcLabel ? ` · Next: Predict ${kcLabel}` : ''}`;
    }
    if (needsBreadth) {
      return `Steps: ${stepsDone}/${stepsTotal} ✓ · Sub-skills: ${stageBKcCount}/${requiredBreadth} · Drill: ${drillDone}/${drillReq}${kcLabel ? ` · Next: Predict ${kcLabel}` : ''}`;
    }
    if (gate.lessonDrillCount < drillReq) {
      return `Steps: ${stepsDone}/${stepsTotal} ✓ · Predict: ${predictDone}/${predictReq} ✓ · Next: Pass 1 Coding Drill${kcLabel ? ` (${kcLabel})` : ''}`;
    }
    return `Steps: ${stepsDone}/${stepsTotal} ✓ · Predict: ${predictDone}/${predictReq} ✓ · Drill: ${drillDone}/${drillReq} ✓ · Score: ${gate.primarySkillPct}% / 80% goal`;
  }

  return block.subtitle;
}

/**
 * Reconciles scheduled study blocks against actual verified task, Mastery Gate,
 * and Math course progress.
 */
export function reconcileBlocksWithCurriculumProgress(
  blocks: readonly ScheduledStudyBlock[],
  ctx: StudyBlockVerificationContext
): { blocks: ScheduledStudyBlock[]; changed: boolean } {
  const nowMs = ctx.nowMs ?? Date.now();
  let changed = false;

  const updated: ScheduledStudyBlock[] = [];
  const seenLogicalKeys = new Set<string>();

  for (const blk of blocks) {
    const courseKey = normalizeBlockCourseId(blk);
    const logicalKey =
      blk.kind === 'spaced-review'
        ? `review:${blk.id}`
        : `${courseKey}:${blk.date}:${blk.kind}:${blk.moduleId ?? blk.lessonId}:${(blk.taskIds ?? []).join(',')}`;

    if (seenLogicalKeys.has(logicalKey)) {
      changed = true;
      continue;
    }
    seenLogicalKeys.add(logicalKey);

    const verified = isStudyBlockVerifiedByProgress(blk, ctx);
    const liveSubtitle =
      ctx.gateSnapshot || isMathCourseId(courseKey)
        ? buildLiveStudyBlockSubtitle(blk, ctx)
        : blk.subtitle;

    if (blk.kind !== 'spaced-review') {
      if (verified && blk.status !== 'completed') {
        changed = true;
        updated.push({
          ...blk,
          subtitle: liveSubtitle,
          status: 'completed',
          completedAt: blk.completedAt ?? nowMs,
          actualMinutes: blk.actualMinutes ?? blk.durationMinutes,
        });
        continue;
      }

      if (!verified && blk.status === 'completed') {
        changed = true;
        const { completedAt: _droppedCompletedAt, ...rest } = blk;
        updated.push({
          ...rest,
          subtitle: liveSubtitle,
          status: 'scheduled',
        });
        continue;
      }
    }

    if (liveSubtitle !== blk.subtitle) {
      changed = true;
      updated.push({
        ...blk,
        subtitle: liveSubtitle,
      });
      continue;
    }

    updated.push(blk);
  }

  return { blocks: changed ? updated : (blocks as ScheduledStudyBlock[]), changed };
}
