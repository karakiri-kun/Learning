import { getCachedFullLessons } from '../../data/curriculumCache.ts';
import { PLACEHOLDER_LESSON_SPECS } from '../../data/lessonMetaIndex.ts';
import { UPGRADED_TASK_REVISIONS } from '../../data/curriculumManifest.ts';
import { SKILL_FOCUS_META } from '../../data/mastery/metadata.ts';
import { PREDICT_BANK_INDEX, type PredictIndexEntry } from '../../data/mastery/problemBankIndex.ts';
import type {
  CurriculumGateSnapshot,
  LessonMasteryGateStatus,
  LessonSpec,
  MasteryGateCriterion,
  MasteryStats,
  PredictQuestion,
} from '../../types/workbench.ts';
import { computeSkillMasteryScore } from './masteryModel.ts';
import { evaluateLessonAtomicMicroSkillGate } from './microSkillBackfill.ts';
import {
  SYNTHESIS_CHECKPOINT_LESSON_IDS,
  SYNTHESIS_GATE_MIN_COMBINED_DRILLS,
  SYNTHESIS_GATE_MIN_SPRINT_PCT,
  SYNTHESIS_GATE_MIN_SPRINT_ROUNDS,
  evaluateStageCSynthesisGate,
  getRequiredSynthesisLessonBreadth,
  isSynthesisCheckpointLesson,
} from './synthesisGate.ts';

/**
 * RUST BEGINNER WORKBENCH — MANDATORY DEEP MASTERY GATE STANDARD (v4.1 + 42-KC DAG)
 * - Stage A: All 3 guided mini-tasks (`KC k.1`, `KC k.2`, `KC k.3`) compiled & verified by rustc.
 * - Stage B: Lesson K Deep Mastery (0 unresolved misses, >= 2 Predict-rustc passes, >= 80% Bayesian skill score, >= 1 rustc-verified coding drill).
 * - Stage C: Cumulative Synthesis Checkpoint at L3, L5, L8, L10, L12, L14.
 */

export const MASTERY_GATE_MIN_SKILL_PCT = 80;
export const MASTERY_GATE_MIN_PREDICT_PER_LESSON = 2;
export const MASTERY_GATE_MIN_DRILLS_PER_LESSON = 1;
export {
  SYNTHESIS_CHECKPOINT_LESSON_IDS,
  SYNTHESIS_GATE_MIN_COMBINED_DRILLS,
  SYNTHESIS_GATE_MIN_SPRINT_PCT,
  SYNTHESIS_GATE_MIN_SPRINT_ROUNDS,
  getRequiredSynthesisLessonBreadth,
  isSynthesisCheckpointLesson,
};

export interface EvaluateMasteryGateInput {
  lessons?: readonly LessonSpec[];
  completedTaskIds: readonly string[];
  staleTaskIds?: readonly string[];
  masteryStats: MasteryStats;
  aiPredictQuestions?: readonly PredictQuestion[];
  now?: number;
  /** Optional override for tests that explicitly want Stage C on every lesson >= 2. */
  enforceAllLessonsSynthesis?: boolean;
}

function isGuidedTaskCompilerVerified(
  taskId: string,
  completedTaskSet: ReadonlySet<string>,
  staleTaskSet: ReadonlySet<string>,
  masteryStats: MasteryStats
): boolean {
  if (staleTaskSet.has(taskId)) return false;
  if (!completedTaskSet.has(taskId)) return false;
  const ev = masteryStats.taskMastery?.[taskId];
  if (!ev || ev.independence === 'manual') return false;
  const requiredRev = UPGRADED_TASK_REVISIONS[taskId] ?? 1;
  if (requiredRev > 1 && (ev.verifiedRevision ?? 0) < requiredRev) {
    return false;
  }
  return true;
}

/**
 * Evaluates Stage A (Guided rustc Steps), Stage B (Lesson K Deep Mastery), and
 * Stage C (Combined 1..K Synthesis Checkpoint) for a single lesson.
 */
export function evaluateLessonMasteryGate(
  lesson: LessonSpec,
  ctx: {
    completedTaskSet: ReadonlySet<string>;
    staleTaskSet: ReadonlySet<string>;
    masteryStats: MasteryStats;
    allQuestions: ReadonlyArray<PredictIndexEntry | PredictQuestion>;
    isUnlocked: boolean;
    now: number;
    firstLessonId?: number;
    enforceAllLessonsSynthesis?: boolean;
  }
): LessonMasteryGateStatus {
  const {
    completedTaskSet,
    staleTaskSet,
    masteryStats,
    allQuestions,
    isUnlocked,
    now,
    firstLessonId = 1,
    enforceAllLessonsSynthesis,
  } = ctx;
  const startLessonId = Math.max(1, Math.floor(firstLessonId));
  const displayLessonNum = Math.max(1, lesson.id - startLessonId + 1);
  const formatDisplayKc = (code: string) =>
    startLessonId > 1
      ? code.replace(/\bKC\s*(\d+)\./i, (_m, n) => `KC ${Math.max(1, Number(n) - startLessonId + 1)}.`)
      : code;

  // --- Stage A: Guided rustc steps ---
  const totalTaskCount = lesson.miniTasks.length;
  const verifiedTasks = lesson.miniTasks.filter((t) =>
    isGuidedTaskCompilerVerified(t.id, completedTaskSet, staleTaskSet, masteryStats)
  );
  const verifiedTaskCount = verifiedTasks.length;
  const firstUnverifiedTask = lesson.miniTasks.find(
    (t) => !isGuidedTaskCompilerVerified(t.id, completedTaskSet, staleTaskSet, masteryStats)
  );
  const guidedTasksPassed = totalTaskCount > 0 && verifiedTaskCount >= totalTaskCount;

  const guidedCriteria: MasteryGateCriterion[] = [
    {
      id: `l${lesson.id}-guided`,
      label: `All ${totalTaskCount} Guided Steps verified with rustc`,
      detail: guidedTasksPassed
        ? `Every step in Lesson ${displayLessonNum} passed real rustc verification at the current revision.`
        : firstUnverifiedTask
          ? `Compile and pass Step ${firstUnverifiedTask.stepNumber} ("${firstUnverifiedTask.title}") with rustc — manual self-marking does not count.`
          : `Compile all ${totalTaskCount} steps in Lesson ${displayLessonNum} with rustc.`,
      passed: guidedTasksPassed,
      currentText: `${verifiedTaskCount}/${totalTaskCount}`,
      targetText: `${totalTaskCount}/${totalTaskCount}`,
      ...(firstUnverifiedTask
        ? {
            actionKind: 'load-task' as const,
            actionLabel: `Load Step ${firstUnverifiedTask.stepNumber}`,
            taskId: firstUnverifiedTask.id,
          }
        : {}),
    },
  ];

  // --- Stage B: Lesson K Deep Mastery ---
  const passedQuestionSet = new Set(masteryStats.passedQuestionIds ?? []);
  const missedQuestionSet = new Set(masteryStats.missedQuestionIds ?? []);

  const lessonQuestions = allQuestions.filter((q) => q.lessons.includes(lesson.id));
  const selfContainedLessonQuestions = lessonQuestions.filter((q) =>
    q.lessons.every((lid) => lid <= lesson.id)
  );
  const effectiveBankSize =
    selfContainedLessonQuestions.length > 0
      ? selfContainedLessonQuestions.length
      : lessonQuestions.length;
  const requiredPredictCount = Math.min(
    MASTERY_GATE_MIN_PREDICT_PER_LESSON,
    Math.max(1, effectiveBankSize)
  );
  const passedPredictCount = lessonQuestions.filter(
    (q) => passedQuestionSet.has(q.id) && !missedQuestionSet.has(q.id)
  ).length;
  const unresolvedLessonMissCount = lessonQuestions.filter((q) =>
    missedQuestionSet.has(q.id)
  ).length;

  const primarySkill = lesson.primarySkill;
  const primarySkillScore = computeSkillMasteryScore(
    masteryStats.bySkill[primarySkill],
    now
  );
  const primarySkillPct = primarySkillScore.effectivePct;
  const structuralSkillPct = primarySkillScore.structuralEffectivePct;
  const primarySkillStale = primarySkillScore.isStaleReviewDue;
  const skillThresholdMet =
    primarySkillPct >= MASTERY_GATE_MIN_SKILL_PCT && !primarySkillStale;
  const skillStructuralThresholdMet =
    structuralSkillPct >= MASTERY_GATE_MIN_SKILL_PCT;

  // Anti-cheating invariant (Fix 2.1): require strict `compilerVerified === true`
  const verifiedDrills = (masteryStats.drillPassHistory ?? []).filter(
    (d) => d.compilerVerified === true
  );
  const lessonDrills = verifiedDrills.filter((d) => d.lessonIds.includes(lesson.id));
  const lessonDrillCount = lessonDrills.length;
  const lessonDrillMet = lessonDrillCount >= MASTERY_GATE_MIN_DRILLS_PER_LESSON;

  const atomicKcGate = evaluateLessonAtomicMicroSkillGate({
    lessonId: lesson.id,
    completedTaskSet,
    staleTaskSet,
    masteryStats,
    allQuestions,
  });
  const nextKcDisplayCode = formatDisplayKc(atomicKcGate.nextTargetMicroSkill.code);
  const requiredMicroSkillBreadth = Math.min(
    MASTERY_GATE_MIN_PREDICT_PER_LESSON,
    Math.max(1, atomicKcGate.nodes.length),
    requiredPredictCount
  );
  const stageBVerifiedKcCount = atomicKcGate.stageBVerifiedMicroSkillIds.length;
  const microSkillBreadthMet =
    requiredMicroSkillBreadth <= 1 || stageBVerifiedKcCount >= requiredMicroSkillBreadth;
  const predictRecallMet = passedPredictCount >= requiredPredictCount;
  const zeroLessonMissesMet = unresolvedLessonMissCount === 0;
  const lessonMasteryPassed =
    predictRecallMet && zeroLessonMissesMet && skillStructuralThresholdMet && lessonDrillMet && microSkillBreadthMet;

  const skillMeta = SKILL_FOCUS_META[primarySkill];
  const lessonMasteryCriteria: MasteryGateCriterion[] = [
    {
      id: `l${lesson.id}-predict`,
      label: `Lesson ${displayLessonNum} Predict-rustc recall`,
      detail:
        predictRecallMet && microSkillBreadthMet
          ? `Passed ${passedPredictCount} distinct Lesson ${displayLessonNum} prediction checks across ${stageBVerifiedKcCount}/${atomicKcGate.nodes.length} atomic micro-skills.`
          : !predictRecallMet
            ? `Pass ${requiredPredictCount - passedPredictCount} more distinct Predict-rustc ${requiredPredictCount - passedPredictCount === 1 ? 'problem' : 'problems'} (next: ${nextKcDisplayCode} · ${atomicKcGate.nextTargetMicroSkill.shortLabel}).`
            : `Cover at least ${requiredMicroSkillBreadth} distinct Lesson ${displayLessonNum} micro-skills in Stage B (${stageBVerifiedKcCount}/${requiredMicroSkillBreadth} proven — next: ${nextKcDisplayCode} · ${atomicKcGate.nextTargetMicroSkill.shortLabel}).`,
      passed: predictRecallMet && microSkillBreadthMet,
      currentText:
        predictRecallMet && !microSkillBreadthMet
          ? `${stageBVerifiedKcCount}/${requiredMicroSkillBreadth} KCs`
          : `${Math.min(passedPredictCount, requiredPredictCount)}/${requiredPredictCount}`,
      targetText: `${requiredPredictCount}/${requiredPredictCount}`,
      actionKind: 'lesson-predict',
      actionLabel: `Predict ${nextKcDisplayCode}`,
      microSkillId: atomicKcGate.nextTargetMicroSkill.id,
    },
    {
      id: `l${lesson.id}-skill`,
      label: `${skillMeta.shortLabel} mastery >= ${MASTERY_GATE_MIN_SKILL_PCT}%`,
      detail: primarySkillStale
        ? skillStructuralThresholdMet
          ? `Retention review is due (${primarySkillPct}% active / ${structuralSkillPct}% structural) — unlocked lessons stay open; refresh ${skillMeta.shortLabel} anytime.`
          : `Retention review is overdue (${primarySkillPct}%) — refresh ${skillMeta.shortLabel} to restore proficiency.`
        : skillThresholdMet
          ? `Skill mastery score is ${primarySkillPct}% (80% target reached).`
          : `Current score is ${primarySkillPct}% — pass the Predict Output checks and 1 Coding Drill to reach ${MASTERY_GATE_MIN_SKILL_PCT}%.`,
      passed: skillStructuralThresholdMet,
      currentText: primarySkillStale && skillStructuralThresholdMet
        ? `${structuralSkillPct}% (refresh due)`
        : `${primarySkillPct}%`,
      targetText: `${MASTERY_GATE_MIN_SKILL_PCT}%`,
      actionKind: 'lesson-predict',
      actionLabel: `Practice ${skillMeta.shortLabel}`,
      microSkillId: atomicKcGate.nextTargetMicroSkill.id,
    },
    {
      id: `l${lesson.id}-drill`,
      label: `Lesson ${displayLessonNum} rustc-verified coding drill`,
      detail: lessonDrillMet
        ? `Verified ${lessonDrillCount} independent coding ${lessonDrillCount === 1 ? 'drill' : 'drills'} covering Lesson ${displayLessonNum}.`
        : `Solve at least 1 Fix-the-Error or Write-from-Scratch coding drill targeting Lesson ${displayLessonNum} (${nextKcDisplayCode} · ${atomicKcGate.nextTargetMicroSkill.shortLabel}) in rustc.`,
      passed: lessonDrillMet,
      currentText: `${Math.min(lessonDrillCount, MASTERY_GATE_MIN_DRILLS_PER_LESSON)}/${MASTERY_GATE_MIN_DRILLS_PER_LESSON}`,
      targetText: `${MASTERY_GATE_MIN_DRILLS_PER_LESSON}/${MASTERY_GATE_MIN_DRILLS_PER_LESSON}`,
      actionKind: 'lesson-drill',
      actionLabel: `Drill L${displayLessonNum}`,
      microSkillId: atomicKcGate.nextTargetMicroSkill.id,
    },
  ];

  if (!zeroLessonMissesMet) {
    lessonMasteryCriteria.unshift({
      id: `l${lesson.id}-missed`,
      label: `Clear unresolved Lesson ${displayLessonNum} missed queue`,
      detail: `${unresolvedLessonMissCount} missed ${unresolvedLessonMissCount === 1 ? 'question' : 'questions'} in Lesson ${displayLessonNum} must be cleared via clean recall.`,
      passed: false,
      currentText: `${unresolvedLessonMissCount} open`,
      targetText: '0 open',
      actionKind: 'review-missed',
      actionLabel: 'Clear Missed',
    });
  }

  // --- Stage C: Cumulative Synthesis Checkpoint (Lessons 1..K at cognitive boundaries) ---
  const {
    requiresSynthesis,
    synthesisBestSprintPct,
    synthesisSprintPassed,
    synthesisCombinedDrillCount,
    synthesisUnresolvedMissCount,
    synthesisPassed,
    synthesisCriteria,
  } = evaluateStageCSynthesisGate({
    lessonId: lesson.id,
    firstLessonId: startLessonId,
    enforceAllLessonsSynthesis,
    allQuestions,
    missedQuestionSet,
    masteryStats,
    verifiedDrills,
  });

  const gatePassed = guidedTasksPassed && lessonMasteryPassed && synthesisPassed;
  const structuralGatePassed = gatePassed;

  const prevDisplayNum = displayLessonNum - 1;
  const prevNeedsSynthesis =
    prevDisplayNum >= 2 &&
    (enforceAllLessonsSynthesis || isSynthesisCheckpointLesson(lesson.id - 1));
  const unlockRequirementSummary =
    displayLessonNum === 1
      ? 'Always unlocked'
      : prevNeedsSynthesis
        ? `Prove Lesson ${prevDisplayNum} Mastery + Combined L1–${prevDisplayNum} Synthesis Checkpoint to unlock`
        : `Prove Lesson ${prevDisplayNum} Deep Mastery to unlock`;

  return {
    lessonId: lesson.id,
    isUnlocked,
    guidedTasksPassed,
    verifiedTaskCount,
    totalTaskCount,
    lessonMasteryPassed,
    requiresSynthesis,
    synthesisPassed,
    gatePassed,
    structuralGatePassed,
    primarySkill,
    primarySkillPct,
    structuralSkillPct,
    primarySkillStale,
    passedPredictCount,
    requiredPredictCount,
    unresolvedLessonMissCount,
    lessonDrillCount,
    requiredLessonDrillCount: MASTERY_GATE_MIN_DRILLS_PER_LESSON,
    synthesisBestSprintPct,
    synthesisSprintPassed,
    synthesisCombinedDrillCount,
    synthesisUnresolvedMissCount,
    guidedCriteria,
    lessonMasteryCriteria,
    synthesisCriteria,
    unlockRequirementSummary,
    verifiedMicroSkillIds: atomicKcGate.verifiedMicroSkillIds,
    stageBVerifiedMicroSkillIds: atomicKcGate.stageBVerifiedMicroSkillIds,
    requiredMicroSkillBreadth,
    unverifiedMicroSkillIds: atomicKcGate.unverifiedMicroSkillIds,
    nextTargetMicroSkillId: atomicKcGate.nextTargetMicroSkill.id,
    nextTargetMicroSkillCode: nextKcDisplayCode,
  };
}

/**
 * Evaluates the entire progressive unlock chain sequentially.
 */
export function evaluateCurriculumGates(
  input: EvaluateMasteryGateInput
): CurriculumGateSnapshot {
  const lessons = input.lessons ?? getCachedFullLessons() ?? PLACEHOLDER_LESSON_SPECS;
  const firstLessonId = lessons[0]?.id ?? 1;
  const completedTaskSet = new Set(input.completedTaskIds);
  const staleTaskSet = new Set(input.staleTaskIds ?? []);
  const now = input.now ?? Date.now();
  const allQuestions: ReadonlyArray<PredictIndexEntry | PredictQuestion> = [
    ...PREDICT_BANK_INDEX,
    ...(input.aiPredictQuestions ?? []),
  ];

  const byLessonId: Record<number, LessonMasteryGateStatus> = {};
  const unlockedLessonIds: number[] = [];
  const lockedLessonIds: number[] = [];
  const verifiedCompletedLessons: number[] = [];
  const staleReviewLessonIds: number[] = [];

  let structuralChainOpen = true;
  for (let i = 0; i < lessons.length; i++) {
    const lesson = lessons[i];
    const isUnlocked = i === 0 ? true : structuralChainOpen;
    const status = evaluateLessonMasteryGate(lesson, {
      completedTaskSet,
      staleTaskSet,
      masteryStats: input.masteryStats,
      allQuestions,
      isUnlocked,
      now,
      firstLessonId,
      enforceAllLessonsSynthesis: input.enforceAllLessonsSynthesis,
    });
    byLessonId[lesson.id] = status;

    if (isUnlocked) {
      unlockedLessonIds.push(lesson.id);
    } else {
      lockedLessonIds.push(lesson.id);
    }

    if (isUnlocked && status.structuralGatePassed) {
      verifiedCompletedLessons.push(lesson.id);
      if (status.primarySkillStale) {
        staleReviewLessonIds.push(lesson.id);
      }
    } else {
      structuralChainOpen = false;
    }
  }

  const maxUnlockedLessonId =
    unlockedLessonIds.length > 0 ? unlockedLessonIds[unlockedLessonIds.length - 1] : firstLessonId;

  return {
    maxUnlockedLessonId,
    unlockedLessonIds,
    lockedLessonIds,
    verifiedCompletedLessons,
    staleReviewLessonIds,
    byLessonId,
  };
}

/**
 * Retracts any previously marked lessons that do not meet the v4 Mastery Gate Standard,
 * returning both the honest verified list and the sorted list of retracted lesson IDs.
 */
export function reconcileGatedCompletedLessons(
  previousCompletedLessons: readonly number[],
  gateSnapshot: CurriculumGateSnapshot
): {
  nextCompletedLessons: number[];
  retractedLessonIds: number[];
} {
  const verifiedSet = new Set(gateSnapshot.verifiedCompletedLessons);
  const retractedLessonIds = [
    ...new Set(previousCompletedLessons.filter((id) => !verifiedSet.has(id))),
  ].sort((a, b) => a - b);

  return {
    nextCompletedLessons: [...gateSnapshot.verifiedCompletedLessons],
    retractedLessonIds,
  };
}

/**
 * Clamps any requested or persisted lesson ID into the learner's unlocked frontier.
 */
export function clampLessonIdToUnlocked(
  requestedLessonId: number,
  gateSnapshot: CurriculumGateSnapshot
): number {
  if (gateSnapshot.unlockedLessonIds.includes(requestedLessonId)) {
    return requestedLessonId;
  }
  return gateSnapshot.maxUnlockedLessonId;
}

/**
 * Builds the canonical cumulative lesson ID array `[firstLessonId, ..., upToLessonId]`
 * for Combined Synthesis Sprints and Coding Drills.
 */
export function buildCumulativeLessonRange(
  upToLessonId: number,
  firstLessonId = 1
): number[] {
  const start = Math.max(1, Math.floor(firstLessonId));
  const clamped = Math.max(start, Math.floor(upToLessonId));
  const ids: number[] = [];
  for (let i = start; i <= clamped; i++) {
    ids.push(i);
  }
  return ids;
}
