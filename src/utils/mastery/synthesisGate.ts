import type {
  DrillPassRecord,
  MasteryGateCriterion,
  MasteryStats,
} from '../../types/workbench.ts';

export const SYNTHESIS_GATE_MIN_SPRINT_PCT = 85;
export const SYNTHESIS_GATE_MIN_SPRINT_ROUNDS = 4;
export const SYNTHESIS_GATE_MIN_COMBINED_DRILLS = 1;

/**
 * Natural cognitive & track-boundary checkpoints where Stage C (Combined 1..K Synthesis)
 * is required before advancing to the next concept block.
 */
export const SYNTHESIS_CHECKPOINT_LESSON_IDS: readonly number[] = Object.freeze([
  3, 5, 8, 10, 12, 14,
]);

export function isSynthesisCheckpointLesson(lessonId: number): boolean {
  return SYNTHESIS_CHECKPOINT_LESSON_IDS.includes(lessonId);
}

/**
 * Returns the minimum number of distinct lessons a Combined 1..K Sprint/Camp must cover
 * so that cumulative exams genuinely test earlier foundations alongside Lesson K.
 */
export function getRequiredSynthesisLessonBreadth(
  lessonId: number,
  firstLessonId = 1
): number {
  const start = Math.max(1, Math.floor(firstLessonId));
  const span = lessonId - start + 1;
  if (span <= 1) return 1;
  return Math.min(span, 4);
}

export interface StageCSynthesisEvaluation {
  requiresSynthesis: boolean;
  synthesisBestSprintPct: number | null;
  synthesisSprintPassed: boolean;
  synthesisCombinedDrillCount: number;
  synthesisUnresolvedMissCount: number;
  synthesisPassed: boolean;
  synthesisCriteria: MasteryGateCriterion[];
}

export function evaluateStageCSynthesisGate(params: {
  lessonId: number;
  firstLessonId?: number;
  enforceAllLessonsSynthesis?: boolean;
  allQuestions: ReadonlyArray<{ id: string; lessons: readonly number[] }>;
  missedQuestionSet: ReadonlySet<string>;
  masteryStats: MasteryStats;
  verifiedDrills: readonly DrillPassRecord[];
}): StageCSynthesisEvaluation {
  const {
    lessonId,
    firstLessonId = 1,
    enforceAllLessonsSynthesis,
    allQuestions,
    missedQuestionSet,
    masteryStats,
    verifiedDrills,
  } = params;

  const startLessonId = Math.max(1, Math.floor(firstLessonId));
  const displayLessonNum = Math.max(1, lessonId - startLessonId + 1);
  const requiresSynthesis = enforceAllLessonsSynthesis
    ? displayLessonNum >= 2
    : isSynthesisCheckpointLesson(lessonId) && displayLessonNum >= 2;

  if (!requiresSynthesis) {
    return {
      requiresSynthesis: false,
      synthesisBestSprintPct: null,
      synthesisSprintPassed: true,
      synthesisCombinedDrillCount: 0,
      synthesisUnresolvedMissCount: 0,
      synthesisPassed: true,
      synthesisCriteria: [],
    };
  }

  const minBreadth = getRequiredSynthesisLessonBreadth(lessonId, startLessonId);
  const cumulativeQuestions = allQuestions.filter((q) =>
    q.lessons.some((lid) => lid >= startLessonId && lid <= lessonId)
  );
  const synthesisUnresolvedMissCount = cumulativeQuestions.filter((q) =>
    missedQuestionSet.has(q.id)
  ).length;

  const qualifyingSprints = (masteryStats.cumulativeSprintHistory ?? []).filter((rec) => {
    if (rec.totalCount < SYNTHESIS_GATE_MIN_SPRINT_ROUNDS) return false;
    const inRange = rec.lessonIds.filter((lid) => lid >= startLessonId && lid <= lessonId);
    const includesCurrent = inRange.includes(lessonId);
    const includesEarlier = inRange.some((lid) => lid >= startLessonId && lid < lessonId);
    return includesCurrent && includesEarlier && inRange.length >= minBreadth;
  });

  let synthesisBestSprintPct: number | null = null;
  for (const rec of qualifyingSprints) {
    if (synthesisBestSprintPct === null || rec.accuracyPct > synthesisBestSprintPct) {
      synthesisBestSprintPct = rec.accuracyPct;
    }
  }
  const synthesisSprintPassed =
    synthesisBestSprintPct !== null &&
    synthesisBestSprintPct >= SYNTHESIS_GATE_MIN_SPRINT_PCT;

  const combinedDrills = verifiedDrills.filter((d) => {
    const includesCurrent = d.lessonIds.includes(lessonId);
    const includesEarlier = d.lessonIds.some((lid) => lid >= startLessonId && lid < lessonId);
    return includesCurrent && includesEarlier;
  });
  const synthesisCombinedDrillCount = combinedDrills.length;
  const synthesisDrillPassed =
    synthesisCombinedDrillCount >= SYNTHESIS_GATE_MIN_COMBINED_DRILLS;
  const zeroCumulativeMisses = synthesisUnresolvedMissCount === 0;
  const synthesisPassed =
    synthesisSprintPassed && synthesisDrillPassed && zeroCumulativeMisses;

  const synthesisCriteria: MasteryGateCriterion[] = [];
  const rangeLabel = `1–${displayLessonNum}`;
  if (!zeroCumulativeMisses) {
    synthesisCriteria.push({
      id: `l${lessonId}-synth-missed`,
      label: `Zero unresolved misses across Lessons ${rangeLabel}`,
      detail: `${synthesisUnresolvedMissCount} missed ${synthesisUnresolvedMissCount === 1 ? 'item' : 'items'} in Lessons ${rangeLabel} must be cleared before unlocking Lesson ${displayLessonNum + 1}.`,
      passed: false,
      currentText: `${synthesisUnresolvedMissCount} open`,
      targetText: '0 open',
      actionKind: 'review-missed',
      actionLabel: 'Review Missed',
    });
  }

  synthesisCriteria.push(
    {
      id: `l${lessonId}-synth-sprint`,
      label: `Combined Lessons ${rangeLabel} Exam >= ${SYNTHESIS_GATE_MIN_SPRINT_PCT}%`,
      detail: synthesisSprintPassed
        ? `Best combined Lessons ${rangeLabel} exam score: ${synthesisBestSprintPct}%.`
        : `Pass a Timed Sprint or Training Camp spanning Lessons ${rangeLabel} (>= ${SYNTHESIS_GATE_MIN_SPRINT_ROUNDS} rounds, >= ${minBreadth} lessons including L${displayLessonNum}) with >= ${SYNTHESIS_GATE_MIN_SPRINT_PCT}% accuracy.`,
      passed: synthesisSprintPassed,
      currentText:
        synthesisBestSprintPct !== null ? `${synthesisBestSprintPct}%` : 'Not passed',
      targetText: `>= ${SYNTHESIS_GATE_MIN_SPRINT_PCT}%`,
      actionKind: 'synthesis-sprint',
      actionLabel: `Exam L${rangeLabel}`,
    },
    {
      id: `l${lessonId}-synth-drill`,
      label: `Combined Lessons ${rangeLabel} Coding Synthesis Drill`,
      detail: synthesisDrillPassed
        ? `Verified ${synthesisCombinedDrillCount} multi-lesson coding ${synthesisCombinedDrillCount === 1 ? 'drill' : 'drills'} combining Lesson ${displayLessonNum} with earlier lessons.`
        : `Solve 1 rustc-verified coding drill combining Lesson ${displayLessonNum} with earlier lessons (1..${displayLessonNum - 1}).`,
      passed: synthesisDrillPassed,
      currentText: `${Math.min(synthesisCombinedDrillCount, SYNTHESIS_GATE_MIN_COMBINED_DRILLS)}/${SYNTHESIS_GATE_MIN_COMBINED_DRILLS}`,
      targetText: `${SYNTHESIS_GATE_MIN_COMBINED_DRILLS}/${SYNTHESIS_GATE_MIN_COMBINED_DRILLS}`,
      actionKind: 'synthesis-drill',
      actionLabel: `Synthesize L${rangeLabel}`,
    }
  );

  return {
    requiresSynthesis: true,
    synthesisBestSprintPct,
    synthesisSprintPassed,
    synthesisCombinedDrillCount,
    synthesisUnresolvedMissCount,
    synthesisPassed,
    synthesisCriteria,
  };
}
