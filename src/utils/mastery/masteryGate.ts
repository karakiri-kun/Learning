import { DEFAULT_LESSONS } from '../../data/curriculum.ts';
import { UPGRADED_TASK_REVISIONS } from '../../data/curriculumManifest.ts';
import { MASTERY_PREDICT_BANK, SKILL_FOCUS_META } from '../../data/masteryBank.ts';
import type {
  CurriculumGateSnapshot,
  LessonMasteryGateStatus,
  LessonSpec,
  MasteryGateCriterion,
  MasteryStats,
  PredictQuestion,
} from '../../types/workbench.ts';
import { computeSkillMasteryScore } from './masteryModel.ts';

/**
 * ============================================================================
 * RUST BEGINNER WORKBENCH — MANDATORY DEEP MASTERY GATE STANDARD (v4.0)
 * ============================================================================
 *
 * Every lesson N >= 2 stays LOCKED until Lesson N-1 satisfies the full gate:
 *
 *  Stage A — Guided rustc Proof (Lesson K):
 *    • All 3 guided mini-tasks compiled & verified by rustc at current revision
 *      (no manual check-offs, zero stale upgraded tasks).
 *
 *  Stage B — Lesson K Deep Mastery:
 *    • 0 unresolved missed Predict items targeting Lesson K.
 *    • Pass >= 2 distinct Predict-rustc questions for Lesson K (capped at bank count if < 2).
 *    • Primary skill effective mastery >= 80% (Bayesian-shrunk, coding-coupled, non-stale).
 *    • Pass >= 1 rustc-verified coding drill (Fix-Bug or Write-from-Scratch) covering Lesson K.
 *
 *  Stage C — Cumulative Synthesis Gate (Lessons 1..K, mandatory for every K >= 2):
 *    • 0 unresolved missed Predict items across Lessons 1..K.
 *    • Pass a Combined 1..K Timed Sprint or Training Camp exam with >= 85% accuracy
 *      (>= 4 rounds covering Lesson K AND earlier lesson(s) in 1..K-1, spanning >= min(K, 4) lessons).
 *    • Pass >= 1 rustc-verified Combined Coding Drill uniting Lesson K with earlier lesson(s) in 1..K-1.
 *
 * Progression Chain:
 *   • Unlock L2  <= L1 Guided + L1 Deep Mastery
 *   • Unlock L3  <= L2 Guided + L2 Deep Mastery + Combined (1..2) Synthesis
 *   • Unlock L4  <= L3 Guided + L3 Deep Mastery + Combined (1..3) Synthesis
 *   • ...
 *   • Unlock L(K+1) <= L(K) Guided + L(K) Deep Mastery + Combined (1..K) Synthesis
 *   • 100% Course Complete <= L14 Guided + L14 Deep Mastery + Combined (1..14) Capstone Synthesis
 */

export const MASTERY_GATE_MIN_SKILL_PCT = 80;
export const MASTERY_GATE_MIN_PREDICT_PER_LESSON = 2;
export const MASTERY_GATE_MIN_DRILLS_PER_LESSON = 1;
export const SYNTHESIS_GATE_MIN_SPRINT_PCT = 85;
export const SYNTHESIS_GATE_MIN_SPRINT_ROUNDS = 4;
export const SYNTHESIS_GATE_MIN_COMBINED_DRILLS = 1;

export interface EvaluateMasteryGateInput {
  lessons?: readonly LessonSpec[];
  completedTaskIds: readonly string[];
  staleTaskIds?: readonly string[];
  masteryStats: MasteryStats;
  aiPredictQuestions?: readonly PredictQuestion[];
  now?: number;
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
 * Returns the minimum number of distinct lessons a Combined 1..K Sprint/Camp must cover
 * so that cumulative exams genuinely test earlier foundations alongside Lesson K.
 */
export function getRequiredSynthesisLessonBreadth(lessonId: number): number {
  if (lessonId <= 1) return 1;
  return Math.min(lessonId, 4);
}

/**
 * Evaluates Stage A (Guided rustc Steps), Stage B (Lesson K Deep Mastery), and
 * Stage C (Combined 1..K Synthesis for K >= 2) for a single lesson.
 */
export function evaluateLessonMasteryGate(
  lesson: LessonSpec,
  ctx: {
    completedTaskSet: ReadonlySet<string>;
    staleTaskSet: ReadonlySet<string>;
    masteryStats: MasteryStats;
    allQuestions: readonly PredictQuestion[];
    isUnlocked: boolean;
    now: number;
  }
): LessonMasteryGateStatus {
  const {
    completedTaskSet,
    staleTaskSet,
    masteryStats,
    allQuestions,
    isUnlocked,
    now,
  } = ctx;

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
        ? `Every step in Lesson ${lesson.id} passed real rustc verification at the current revision.`
        : firstUnverifiedTask
          ? `Compile and pass Step ${firstUnverifiedTask.stepNumber} ("${firstUnverifiedTask.title}") with rustc — manual self-marking does not count.`
          : `Compile all ${totalTaskCount} steps in Lesson ${lesson.id} with rustc.`,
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
  const requiredPredictCount = Math.min(
    MASTERY_GATE_MIN_PREDICT_PER_LESSON,
    Math.max(1, lessonQuestions.length)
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
  const primarySkillStale = primarySkillScore.isStaleReviewDue;
  const skillThresholdMet =
    primarySkillPct >= MASTERY_GATE_MIN_SKILL_PCT && !primarySkillStale;

  const verifiedDrills = (masteryStats.drillPassHistory ?? []).filter(
    (d) => d.compilerVerified !== false
  );
  const lessonDrills = verifiedDrills.filter((d) => d.lessonIds.includes(lesson.id));
  const lessonDrillCount = lessonDrills.length;
  const lessonDrillMet = lessonDrillCount >= MASTERY_GATE_MIN_DRILLS_PER_LESSON;

  const predictRecallMet = passedPredictCount >= requiredPredictCount;
  const zeroLessonMissesMet = unresolvedLessonMissCount === 0;
  const lessonMasteryPassed =
    predictRecallMet && zeroLessonMissesMet && skillThresholdMet && lessonDrillMet;

  const skillMeta = SKILL_FOCUS_META[primarySkill];
  const lessonMasteryCriteria: MasteryGateCriterion[] = [
    {
      id: `l${lesson.id}-predict`,
      label: `Lesson ${lesson.id} Predict-rustc recall`,
      detail: predictRecallMet
        ? `Passed ${passedPredictCount} distinct Lesson ${lesson.id} prediction checks cleanly.`
        : `Pass ${requiredPredictCount - passedPredictCount} more distinct Predict-rustc ${requiredPredictCount - passedPredictCount === 1 ? 'problem' : 'problems'} for Lesson ${lesson.id}.`,
      passed: predictRecallMet,
      currentText: `${Math.min(passedPredictCount, requiredPredictCount)}/${requiredPredictCount}`,
      targetText: `${requiredPredictCount}/${requiredPredictCount}`,
      actionKind: 'lesson-predict',
      actionLabel: `Predict L${lesson.id}`,
    },
    {
      id: `l${lesson.id}-skill`,
      label: `${skillMeta.shortLabel} mastery >= ${MASTERY_GATE_MIN_SKILL_PCT}%`,
      detail: primarySkillStale
        ? `Retention review is overdue (${primarySkillPct}%) — refresh ${skillMeta.shortLabel} to restore proficiency.`
        : skillThresholdMet
          ? `Bayesian-shrunk skill score is ${primarySkillPct}% (non-stale).`
          : `Current Bayesian-shrunk score is ${primarySkillPct}% — combine clean Predict recall and coding proof to reach ${MASTERY_GATE_MIN_SKILL_PCT}%.`,
      passed: skillThresholdMet,
      currentText: `${primarySkillPct}%`,
      targetText: `${MASTERY_GATE_MIN_SKILL_PCT}%`,
      actionKind: 'lesson-predict',
      actionLabel: `Practice ${skillMeta.shortLabel}`,
    },
    {
      id: `l${lesson.id}-drill`,
      label: `Lesson ${lesson.id} rustc-verified coding drill`,
      detail: lessonDrillMet
        ? `Verified ${lessonDrillCount} independent coding ${lessonDrillCount === 1 ? 'drill' : 'drills'} covering Lesson ${lesson.id}.`
        : `Solve at least 1 Fix-the-Error or Write-from-Scratch coding drill targeting Lesson ${lesson.id} in rustc.`,
      passed: lessonDrillMet,
      currentText: `${Math.min(lessonDrillCount, MASTERY_GATE_MIN_DRILLS_PER_LESSON)}/${MASTERY_GATE_MIN_DRILLS_PER_LESSON}`,
      targetText: `${MASTERY_GATE_MIN_DRILLS_PER_LESSON}/${MASTERY_GATE_MIN_DRILLS_PER_LESSON}`,
      actionKind: 'lesson-drill',
      actionLabel: `Drill L${lesson.id}`,
    },
  ];

  if (!zeroLessonMissesMet) {
    lessonMasteryCriteria.unshift({
      id: `l${lesson.id}-missed`,
      label: `Clear unresolved Lesson ${lesson.id} missed queue`,
      detail: `${unresolvedLessonMissCount} missed ${unresolvedLessonMissCount === 1 ? 'question' : 'questions'} in Lesson ${lesson.id} must be cleared via clean recall.`,
      passed: false,
      currentText: `${unresolvedLessonMissCount} open`,
      targetText: '0 open',
      actionKind: 'review-missed',
      actionLabel: 'Clear Missed',
    });
  }

  // --- Stage C: Cumulative Synthesis Gate (Lessons 1..K for K >= 2) ---
  const requiresSynthesis = lesson.id >= 2;
  let synthesisBestSprintPct: number | null = null;
  let synthesisSprintPassed = !requiresSynthesis;
  let synthesisCombinedDrillCount = 0;
  let synthesisUnresolvedMissCount = 0;
  let synthesisPassed = !requiresSynthesis;
  const synthesisCriteria: MasteryGateCriterion[] = [];

  if (requiresSynthesis) {
    const minBreadth = getRequiredSynthesisLessonBreadth(lesson.id);

    // Count unresolved misses anywhere in Lessons 1..K
    const cumulativeQuestions = allQuestions.filter((q) =>
      q.lessons.some((lid) => lid >= 1 && lid <= lesson.id)
    );
    synthesisUnresolvedMissCount = cumulativeQuestions.filter((q) =>
      missedQuestionSet.has(q.id)
    ).length;

    // Qualifying cumulative sprints/camps covering Lesson K AND earlier lessons in 1..K-1
    const qualifyingSprints = (masteryStats.cumulativeSprintHistory ?? []).filter((rec) => {
      if (rec.totalCount < SYNTHESIS_GATE_MIN_SPRINT_ROUNDS) return false;
      const inRange = rec.lessonIds.filter((lid) => lid >= 1 && lid <= lesson.id);
      const includesCurrent = inRange.includes(lesson.id);
      const includesEarlier = inRange.some((lid) => lid < lesson.id);
      return includesCurrent && includesEarlier && inRange.length >= minBreadth;
    });

    for (const rec of qualifyingSprints) {
      if (synthesisBestSprintPct === null || rec.accuracyPct > synthesisBestSprintPct) {
        synthesisBestSprintPct = rec.accuracyPct;
      }
    }
    synthesisSprintPassed =
      synthesisBestSprintPct !== null &&
      synthesisBestSprintPct >= SYNTHESIS_GATE_MIN_SPRINT_PCT;

    // Qualifying combined coding drills uniting Lesson K with >= 1 earlier lesson in 1..K-1
    const combinedDrills = verifiedDrills.filter((d) => {
      const includesCurrent = d.lessonIds.includes(lesson.id);
      const includesEarlier = d.lessonIds.some((lid) => lid >= 1 && lid < lesson.id);
      return includesCurrent && includesEarlier;
    });
    synthesisCombinedDrillCount = combinedDrills.length;
    const synthesisDrillPassed =
      synthesisCombinedDrillCount >= SYNTHESIS_GATE_MIN_COMBINED_DRILLS;
    const zeroCumulativeMisses = synthesisUnresolvedMissCount === 0;

    synthesisPassed =
      synthesisSprintPassed && synthesisDrillPassed && zeroCumulativeMisses;

    const rangeLabel = `1–${lesson.id}`;
    if (!zeroCumulativeMisses) {
      synthesisCriteria.push({
        id: `l${lesson.id}-synth-missed`,
        label: `Zero unresolved misses across Lessons ${rangeLabel}`,
        detail: `${synthesisUnresolvedMissCount} missed ${synthesisUnresolvedMissCount === 1 ? 'item' : 'items'} in Lessons ${rangeLabel} must be cleared before unlocking Lesson ${lesson.id + 1}.`,
        passed: false,
        currentText: `${synthesisUnresolvedMissCount} open`,
        targetText: '0 open',
        actionKind: 'review-missed',
        actionLabel: 'Review Missed',
      });
    }

    synthesisCriteria.push(
      {
        id: `l${lesson.id}-synth-sprint`,
        label: `Combined Lessons ${rangeLabel} Exam >= ${SYNTHESIS_GATE_MIN_SPRINT_PCT}%`,
        detail: synthesisSprintPassed
          ? `Best combined Lessons ${rangeLabel} exam score: ${synthesisBestSprintPct}%.`
          : `Pass a Timed Sprint or Training Camp spanning Lessons ${rangeLabel} (>= ${SYNTHESIS_GATE_MIN_SPRINT_ROUNDS} rounds, >= ${minBreadth} lessons including L${lesson.id}) with >= ${SYNTHESIS_GATE_MIN_SPRINT_PCT}% accuracy.`,
        passed: synthesisSprintPassed,
        currentText:
          synthesisBestSprintPct !== null ? `${synthesisBestSprintPct}%` : 'Not passed',
        targetText: `>= ${SYNTHESIS_GATE_MIN_SPRINT_PCT}%`,
        actionKind: 'synthesis-sprint',
        actionLabel: `Exam L${rangeLabel}`,
      },
      {
        id: `l${lesson.id}-synth-drill`,
        label: `Combined Lessons ${rangeLabel} Coding Synthesis Drill`,
        detail: synthesisDrillPassed
          ? `Verified ${synthesisCombinedDrillCount} multi-lesson coding ${synthesisCombinedDrillCount === 1 ? 'drill' : 'drills'} combining Lesson ${lesson.id} with earlier lessons.`
          : `Solve 1 rustc-verified coding drill combining Lesson ${lesson.id} with earlier lessons (1..${lesson.id - 1}).`,
        passed: synthesisDrillPassed,
        currentText: `${Math.min(synthesisCombinedDrillCount, SYNTHESIS_GATE_MIN_COMBINED_DRILLS)}/${SYNTHESIS_GATE_MIN_COMBINED_DRILLS}`,
        targetText: `${SYNTHESIS_GATE_MIN_COMBINED_DRILLS}/${SYNTHESIS_GATE_MIN_COMBINED_DRILLS}`,
        actionKind: 'synthesis-drill',
        actionLabel: `Synthesize L${rangeLabel}`,
      }
    );
  }

  const gatePassed = guidedTasksPassed && lessonMasteryPassed && synthesisPassed;

  const unlockRequirementSummary =
    lesson.id === 1
      ? 'Always unlocked'
      : lesson.id === 2
        ? 'Prove Lesson 1 Deep Mastery to unlock'
        : `Prove Lesson ${lesson.id - 1} Mastery + Combined L1–${lesson.id - 1} Synthesis to unlock`;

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
    primarySkill,
    primarySkillPct,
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
  };
}

/**
 * Evaluates the entire 14-lesson progressive unlock chain sequentially.
 *
 * Contiguous unlock invariant:
 * - Lesson 1 is always unlocked.
 * - Lesson K+1 unlocks if and only if Lesson K is unlocked AND Lesson K's full gate passes
 *   (Guided rustc Steps + Lesson K Deep Mastery + Combined 1..K Synthesis when K >= 2).
 * - `verifiedCompletedLessons` contains strictly the contiguous prefix of lessons whose full
 *   Mastery Gate passed, so the completion bar never over-reports unverified progress.
 */
export function evaluateCurriculumGates(
  input: EvaluateMasteryGateInput
): CurriculumGateSnapshot {
  const lessons = input.lessons ?? DEFAULT_LESSONS;
  const completedTaskSet = new Set(input.completedTaskIds);
  const staleTaskSet = new Set(input.staleTaskIds ?? []);
  const now = input.now ?? Date.now();
  const allQuestions: PredictQuestion[] = [
    ...MASTERY_PREDICT_BANK,
    ...(input.aiPredictQuestions ?? []),
  ];

  const byLessonId: Record<number, LessonMasteryGateStatus> = {};
  const unlockedLessonIds: number[] = [];
  const lockedLessonIds: number[] = [];
  const verifiedCompletedLessons: number[] = [];

  let chainOpen = true;
  for (let i = 0; i < lessons.length; i++) {
    const lesson = lessons[i];
    const isUnlocked = i === 0 ? true : chainOpen;
    const status = evaluateLessonMasteryGate(lesson, {
      completedTaskSet,
      staleTaskSet,
      masteryStats: input.masteryStats,
      allQuestions,
      isUnlocked,
      now,
    });
    byLessonId[lesson.id] = status;

    if (isUnlocked) {
      unlockedLessonIds.push(lesson.id);
    } else {
      lockedLessonIds.push(lesson.id);
    }

    if (isUnlocked && status.gatePassed) {
      verifiedCompletedLessons.push(lesson.id);
    } else {
      chainOpen = false;
    }
  }

  const maxUnlockedLessonId =
    unlockedLessonIds.length > 0 ? unlockedLessonIds[unlockedLessonIds.length - 1] : 1;

  return {
    maxUnlockedLessonId,
    unlockedLessonIds,
    lockedLessonIds,
    verifiedCompletedLessons,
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
 * Builds the canonical cumulative lesson ID array `[1, 2, ..., upToLessonId]`
 * for Combined 1..K Synthesis Sprints and Coding Drills.
 */
export function buildCumulativeLessonRange(upToLessonId: number): number[] {
  const clamped = Math.max(1, Math.floor(upToLessonId));
  const ids: number[] = [];
  for (let i = 1; i <= clamped; i++) {
    ids.push(i);
  }
  return ids;
}
