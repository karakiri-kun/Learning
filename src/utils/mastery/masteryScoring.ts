import type {
  ActiveDrillContext,
  CumulativeSprintRecord,
  DrillDifficulty,
  DrillPassRecord,
  DrillSkillFocus,
  MasteryEvidenceModality,
  MasteryStats,
  PredictQuestion,
  SkillMasteryEntry,
  SkillOutcomeSample,
  SprintSummary,
  TaskIndependenceLevel,
  TaskMasteryEvidence,
} from '../../types/workbench.ts';
import {
  buildSolvedDrillId,
  getDrillEvidenceWeight,
  getPredictEvidenceWeight,
  MISSED_CLEARANCE_TARGET,
  MISSED_INITIAL_COOLDOWN_MS,
  MISSED_REVIEW_COOLDOWN_MS,
  RECENT_OUTCOMES_WINDOW,
  resolveDrillSkillFocus,
  resolveTaskSkillFocus,
} from './masteryModel.ts';

function hydrateRecentSamples(entry: SkillMasteryEntry): SkillOutcomeSample[] {
  if (Array.isArray(entry.recentSamples) && entry.recentSamples.length > 0) {
    return entry.recentSamples;
  }
  if (Array.isArray(entry.recentOutcomes) && entry.recentOutcomes.length > 0) {
    return entry.recentOutcomes.map((n) => ({ ok: n > 0 ? 1 : 0, w: 1.0 }));
  }
  return [];
}

/**
 * Idempotently credits a passed AI drill (`scratch-challenge` or `fix-bug`) to `masteryStats`:
 * - Adds the drill to `solvedDrillIds` (preventing double-credit if the learner re-clicks Check My Code).
 * - Credits the drill's skill in `bySkill` with high-weight coding evidence (`1.7` fix-bug / `2.0` scratch-challenge),
 *   adds `drill:${drillId}` to `distinctPassedIds`, and unlocks the coding-independence mastery ceiling.
 */
export function recordDrillPassOutcome(
  stats: MasteryStats,
  drill: Pick<ActiveDrillContext, 'mode' | 'title' | 'lessonIds' | 'skillFocus' | 'difficulty'>,
  now = Date.now(),
  options: { compilerVerified?: boolean } = {}
): { stats: MasteryStats; newlyCredited: boolean; skill: Exclude<DrillSkillFocus, 'auto'> } {
  const drillId = buildSolvedDrillId(drill);
  const skill = resolveDrillSkillFocus(drill);
  const existingSolved = stats.solvedDrillIds ?? [];
  const normalizedLessonIds = [
    ...new Set(
      (drill.lessonIds ?? []).filter(
        (id): id is number => typeof id === 'number' && Number.isInteger(id) && id >= 1
      )
    ),
  ].sort((a, b) => a - b);

  const existingHistory = stats.drillPassHistory ?? [];
  const alreadyRecordedInHistory = existingHistory.some((r) => r.id === drillId);
  const compilerVerified = options.compilerVerified ?? true;

  if (existingSolved.includes(drillId)) {
    // Backfill structured history entry if an older solvedDrillId is re-passed with explicit lesson scope
    if (!alreadyRecordedInHistory && normalizedLessonIds.length > 0) {
      const record: DrillPassRecord = {
        id: drillId,
        mode: drill.mode,
        lessonIds: normalizedLessonIds,
        skillFocus: skill,
        ...(drill.difficulty ? { difficulty: drill.difficulty } : {}),
        passedAt: now,
        compilerVerified,
      };
      return {
        newlyCredited: true,
        skill,
        stats: {
          ...stats,
          drillPassHistory: [...existingHistory, record].slice(-120),
        },
      };
    }
    return { stats, newlyCredited: false, skill };
  }

  const prevSkill = stats.bySkill[skill] ?? { answered: 0, correct: 0 };
  const prevRecent = prevSkill.recentOutcomes ?? [];
  const nextRecent = [...prevRecent, 1].slice(-RECENT_OUTCOMES_WINDOW);
  const itemKey = `drill:${drillId}`.slice(0, 120);
  const weight = getDrillEvidenceWeight(drill.mode, drill.difficulty);
  const nextSamples: SkillOutcomeSample[] = [
    ...hydrateRecentSamples(prevSkill),
    { ok: 1 as const, w: weight, itemId: itemKey, modality: drill.mode },
  ].slice(-RECENT_OUTCOMES_WINDOW);
  const prevDistinct = prevSkill.distinctPassedIds ?? [];
  const nextDistinct = prevDistinct.includes(itemKey)
    ? prevDistinct
    : [...prevDistinct, itemKey].slice(-60);

  const nextDrillRecord: DrillPassRecord = {
    id: drillId,
    mode: drill.mode,
    lessonIds: normalizedLessonIds,
    skillFocus: skill,
    ...(drill.difficulty ? { difficulty: drill.difficulty } : {}),
    passedAt: now,
    compilerVerified,
  };

  return {
    newlyCredited: true,
    skill,
    stats: {
      ...stats,
      solvedDrillIds: [...existingSolved, drillId].slice(-100),
      drillPassHistory: [
        ...existingHistory.filter((r) => r.id !== drillId),
        nextDrillRecord,
      ].slice(-120),
      bySkill: {
        ...stats.bySkill,
        [skill]: {
          ...prevSkill,
          answered: prevSkill.answered + 1,
          correct: prevSkill.correct + 1,
          recentOutcomes: nextRecent,
          recentSamples: nextSamples,
          distinctPassedIds: nextDistinct,
          lastPracticedAt: now,
          drillsPassed: (prevSkill.drillsPassed ?? 0) + 1,
        },
      },
    },
  };
}

const INDEPENDENCE_RANK: Record<TaskIndependenceLevel, number> = {
  manual: 1,
  'hint-assisted': 2,
  independent: 3,
};

/**
 * Records how a guided lesson task was completed (`independent`, `hint-assisted`, or `manual`),
 * and couples verified coding tasks directly into `bySkill`.
 */
export function recordTaskCompletionEvidence(
  stats: MasteryStats,
  taskId: string,
  evidence: TaskMasteryEvidence,
  lessonId?: number
): MasteryStats {
  const prevMap = stats.taskMastery ?? {};
  const existing = prevMap[taskId];
  const nextIndependence =
    existing && INDEPENDENCE_RANK[existing.independence] > INDEPENDENCE_RANK[evidence.independence]
      ? existing.independence
      : evidence.independence;

  const nextVerifiedRevision =
    evidence.independence !== 'manual' &&
    typeof evidence.verifiedRevision === 'number' &&
    evidence.verifiedRevision > 0
      ? Math.max(existing?.verifiedRevision ?? 0, Math.floor(evidence.verifiedRevision))
      : existing?.verifiedRevision;

  const nextTaskMastery: Record<string, TaskMasteryEvidence> = {
    ...prevMap,
    [taskId]: {
      independence: nextIndependence,
      attempts: Math.max(existing?.attempts ?? 0, evidence.attempts),
      hintsUsed:
        nextIndependence === 'independent'
          ? 0
          : Math.max(existing?.hintsUsed ?? 0, evidence.hintsUsed),
      completedAt: evidence.completedAt,
      ...(nextVerifiedRevision !== undefined ? { verifiedRevision: nextVerifiedRevision } : {}),
    },
  };

  const skill = resolveTaskSkillFocus(taskId, lessonId);
  const prevRank = existing ? INDEPENDENCE_RANK[existing.independence] : 0;
  const nextRank = INDEPENDENCE_RANK[nextIndependence];

  if (!skill || nextIndependence === 'manual' || nextRank <= prevRank) {
    return {
      ...stats,
      taskMastery: nextTaskMastery,
    };
  }

  const prevSkill = stats.bySkill[skill] ?? { answered: 0, correct: 0 };
  const taskItemKey = `task:${taskId.trim()}`.slice(0, 64);
  const prevDistinct = prevSkill.distinctPassedIds ?? [];
  const upgradedFromAssisted = existing?.independence === 'hint-assisted';
  const isNowIndependent = nextIndependence === 'independent';

  const weight = isNowIndependent ? 1.5 : 0.75;
  const modality: MasteryEvidenceModality = isNowIndependent
    ? 'task-independent'
    : 'task-assisted';
  const prevSamples = hydrateRecentSamples(prevSkill);
  const nextSamples: SkillOutcomeSample[] = [
    ...prevSamples.filter((s) => !(upgradedFromAssisted && s.itemId === taskItemKey)),
    { ok: 1 as const, w: weight, itemId: taskItemKey, modality },
  ].slice(-RECENT_OUTCOMES_WINDOW);
  const nextRecent = upgradedFromAssisted
    ? (prevSkill.recentOutcomes ?? [1])
    : [...(prevSkill.recentOutcomes ?? []), 1].slice(-RECENT_OUTCOMES_WINDOW);

  const nextDistinct =
    isNowIndependent && !prevDistinct.includes(taskItemKey)
      ? [...prevDistinct, taskItemKey].slice(-60)
      : prevDistinct;

  const nextIndependentCount =
    (prevSkill.independentTasksPassed ?? 0) + (isNowIndependent ? 1 : 0);
  const nextAssistedCount = Math.max(
    0,
    (prevSkill.assistedTasksPassed ?? 0) +
      (isNowIndependent ? (upgradedFromAssisted ? -1 : 0) : 1)
  );

  return {
    ...stats,
    taskMastery: nextTaskMastery,
    bySkill: {
      ...stats.bySkill,
      [skill]: {
        ...prevSkill,
        answered: prevSkill.answered + (upgradedFromAssisted ? 0 : 1),
        correct: prevSkill.correct + (upgradedFromAssisted ? 0 : 1),
        recentOutcomes: nextRecent,
        recentSamples: nextSamples,
        distinctPassedIds: nextDistinct,
        lastPracticedAt: evidence.completedAt || Date.now(),
        ...(nextIndependentCount > 0 ? { independentTasksPassed: nextIndependentCount } : {}),
        ...(nextAssistedCount > 0 ? { assistedTasksPassed: nextAssistedCount } : {}),
      },
    },
  };
}

export interface RecordMasteryOutcomeOptions {
  modality?: 'predict' | 'sprint';
}

/**
 * Pure immutable update to persistent MasteryStats when a learner answers a Predict/Sprint question.
 */
export function recordMasteryOutcome(
  stats: MasteryStats,
  question: Pick<PredictQuestion, 'id' | 'skillFocus'> & { difficulty?: DrillDifficulty },
  correct: boolean,
  now = Date.now(),
  options: RecordMasteryOutcomeOptions = {}
): MasteryStats {
  const modality = options.modality ?? 'predict';
  const prevSkill = stats.bySkill[question.skillFocus] ?? { answered: 0, correct: 0 };
  const prevDistinct = prevSkill.distinctPassedIds ?? [];
  const prevSamples = hydrateRecentSamples(prevSkill);
  const wasMissed = stats.missedQuestionIds.includes(question.id);
  const prevMissedProgress = { ...(stats.missedProgress ?? {}) };
  let nextMissed = stats.missedQuestionIds;
  let missedRecallWasDue = false;

  if (!correct) {
    nextMissed = wasMissed
      ? stats.missedQuestionIds
      : [...stats.missedQuestionIds, question.id].slice(-40);
    prevMissedProgress[question.id] = {
      consecutiveCorrect: 0,
      nextReviewAt: now + MISSED_INITIAL_COOLDOWN_MS,
      lastMissedAt: now,
    };
  } else if (wasMissed) {
    const prevProg = prevMissedProgress[question.id];
    const isReviewDue = !prevProg?.nextReviewAt || now >= prevProg.nextReviewAt;
    missedRecallWasDue = isReviewDue;

    if (isReviewDue) {
      const currentStreak = (prevProg?.consecutiveCorrect ?? 0) + 1;
      if (currentStreak >= MISSED_CLEARANCE_TARGET) {
        nextMissed = stats.missedQuestionIds.filter((id) => id !== question.id);
        delete prevMissedProgress[question.id];
      } else {
        prevMissedProgress[question.id] = {
          consecutiveCorrect: currentStreak,
          nextReviewAt: now + MISSED_REVIEW_COOLDOWN_MS,
          lastMissedAt: prevProg?.lastMissedAt ?? now,
        };
      }
    }
  }

  const nextMissedSet = new Set(nextMissed);
  for (const key of Object.keys(prevMissedProgress)) {
    if (!nextMissedSet.has(key)) delete prevMissedProgress[key];
  }

  const prevSeen = stats.seenQuestionIds ?? [];
  const nextSeen = [...prevSeen.filter((id) => id !== question.id), question.id].slice(-80);

  const prevPassed = stats.passedQuestionIds ?? [];
  const nextPassed = correct
    ? [...prevPassed.filter((id) => id !== question.id), question.id].slice(-100)
    : prevPassed.filter((id) => id !== question.id);

  const baseWeight = getPredictEvidenceWeight(question.difficulty, modality);
  const lastSample = prevSamples[prevSamples.length - 1];
  const isEarlyCooldownWarmup = correct && wasMissed && !missedRecallWasDue;
  const isAlreadyPassedRepeat =
    correct && !wasMissed && prevDistinct.includes(question.id);
  const isConsecutiveSamePass =
    isAlreadyPassedRepeat && lastSample?.itemId === question.id && lastSample.ok === 1;

  let nextSamples = prevSamples;
  let nextRecent = prevSkill.recentOutcomes ?? [];

  if (!correct) {
    nextSamples = [
      ...prevSamples,
      { ok: 0 as const, w: baseWeight, itemId: question.id, modality },
    ].slice(-RECENT_OUTCOMES_WINDOW);
    nextRecent = [...nextRecent, 0].slice(-RECENT_OUTCOMES_WINDOW);
  } else if (!isEarlyCooldownWarmup && !isConsecutiveSamePass) {
    const sampleWeight = isAlreadyPassedRepeat
      ? Math.round(baseWeight * 0.25 * 100) / 100
      : baseWeight;
    nextSamples = [
      ...prevSamples,
      { ok: 1 as const, w: sampleWeight, itemId: question.id, modality },
    ].slice(-RECENT_OUTCOMES_WINDOW);
    nextRecent = [...nextRecent, 1].slice(-RECENT_OUTCOMES_WINDOW);
  }

  const nextDistinct = correct
    ? prevDistinct.includes(question.id)
      ? prevDistinct
      : [...prevDistinct, question.id].slice(-60)
    : prevDistinct.filter((id) => id !== question.id);

  return {
    ...stats,
    totalAnswered: stats.totalAnswered + 1,
    totalCorrect: stats.totalCorrect + (correct ? 1 : 0),
    missedQuestionIds: nextMissed,
    missedProgress: prevMissedProgress,
    seenQuestionIds: nextSeen,
    passedQuestionIds: nextPassed,
    bySkill: {
      ...stats.bySkill,
      [question.skillFocus]: {
        ...prevSkill,
        answered: prevSkill.answered + 1,
        correct: prevSkill.correct + (correct ? 1 : 0),
        recentOutcomes: nextRecent,
        recentSamples: nextSamples,
        distinctPassedIds: nextDistinct,
        lastPracticedAt: now,
      },
    },
  };
}

export interface CompletedSprintScope {
  lessonIds: number[];
  source?: 'sprint' | 'camp';
  now?: number;
}

/**
 * Pure immutable update to persistent MasteryStats when a Timed Mastery Sprint or Training Camp finishes.
 */
export function recordCompletedSprint(
  stats: MasteryStats,
  summary: SprintSummary,
  scope?: CompletedSprintScope
): MasteryStats {
  const bestSprintPct =
    stats.bestSprintPct === null
      ? summary.accuracyPct
      : Math.max(stats.bestSprintPct, summary.accuracyPct);

  const coveredLessons = scope
    ? [
        ...new Set(
          scope.lessonIds.filter(
            (id): id is number => typeof id === 'number' && Number.isInteger(id) && id >= 1
          )
        ),
      ].sort((a, b) => a - b)
    : [];

  let nextCumulativeHistory = stats.cumulativeSprintHistory ?? [];
  if (coveredLessons.length > 0 && summary.totalCount > 0) {
    const passedAt = scope?.now ?? Date.now();
    const record: CumulativeSprintRecord = {
      id: `${scope?.source ?? 'sprint'}-${passedAt}-${coveredLessons.join('_')}`.slice(0, 80),
      lessonIds: coveredLessons,
      accuracyPct: Math.max(0, Math.min(100, Math.round(summary.accuracyPct))),
      correctCount: Math.max(0, Math.floor(summary.correctCount)),
      totalCount: Math.max(1, Math.floor(summary.totalCount)),
      source: scope?.source ?? 'sprint',
      passedAt,
    };
    nextCumulativeHistory = [...nextCumulativeHistory, record].slice(-80);
  }

  return {
    ...stats,
    bestSprintPct,
    sprintsCompleted: stats.sprintsCompleted + 1,
    cumulativeSprintHistory: nextCumulativeHistory,
  };
}
