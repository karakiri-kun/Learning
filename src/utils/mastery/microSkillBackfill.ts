import {
  getMicroSkillById,
  getMicroSkillForTask,
  getMicroSkillGraphSnapshot,
  getMicroSkillsForLesson,
  inferMicroSkillForItem,
  type MicroSkillId,
  type MicroSkillNode,
} from '../../data/rustKcIndex.ts';
import {
  CODING_DRILL_INDEX,
  isCodingDrillRecordSolved,
  PREDICT_BANK_INDEX,
  PREDICT_INDEX_BY_ID,
} from '../../data/mastery/problemBankIndex.ts';
import type {
  ActiveDrillContext,
  DrillPassRecord,
  MasteryStats,
  PredictQuestion,
  SkillMasteryEntry,
  SkillOutcomeSample,
} from '../../types/workbench.ts';
import {
  computeSkillMasteryScore,
  getDrillEvidenceWeight,
  getPredictEvidenceWeight,
  RECENT_OUTCOMES_WINDOW,
} from './masteryModel.ts';

export const VALID_MICRO_SKILL_IDS = new Set<string>(
  getMicroSkillGraphSnapshot().map((n) => n.id)
);

/**
 * Resolves the canonical Atomic Micro-Skill node (`KC 1.1`..`KC 14.3`) for a Predict-rustc question.
 */
export function resolveQuestionMicroSkill(
  question: {
    id: string;
    skillFocus?: PredictQuestion['skillFocus'];
    microSkillId?: string;
    lessons?: readonly number[];
    title?: string;
    code?: string;
    explanation?: string;
    propertyTakeaway?: string;
  }
): MicroSkillNode {
  if (question.microSkillId) {
    const explicit = getMicroSkillById(question.microSkillId);
    if (explicit) return explicit;
  }
  const indexed = PREDICT_INDEX_BY_ID.get(question.id);
  if (indexed) {
    const node = getMicroSkillById(indexed.microSkillId);
    if (node) return node;
  }
  const primaryLessonId =
    question.lessons && question.lessons.length > 0 ? Math.max(...question.lessons) : 1;
  return inferMicroSkillForItem({
    lessonId: primaryLessonId,
    text: `${question.title ?? ''} ${question.code ?? ''} ${question.explanation ?? ''} ${question.propertyTakeaway ?? ''}`,
    fallbackOrdinal: 1,
  });
}

/**
 * Resolves the canonical Atomic Micro-Skill node (`KC 1.1`..`KC 14.3`) for an AI or curated coding drill.
 */
export function resolveDrillMicroSkill(
  drill: Pick<ActiveDrillContext, 'mode' | 'title' | 'lessonIds' | 'skillFocus'> & {
    microSkillId?: string;
    explanation?: string;
  }
): MicroSkillNode {
  if (drill.microSkillId) {
    const explicit = getMicroSkillById(drill.microSkillId);
    if (explicit) return explicit;
  }

  const kcCodeMatch = /\bKC\s*(\d{1,2})\.([1-3])\b/i.exec(drill.title ?? '');
  if (kcCodeMatch) {
    const parsedId = `kc-l${Number(kcCodeMatch[1])}-${Number(kcCodeMatch[2])}` as MicroSkillId;
    const byCode = getMicroSkillById(parsedId);
    if (byCode) return byCode;
  }

  const matchedRecord = CODING_DRILL_INDEX.find(
    (r) =>
      r.id === drill.title ||
      r.solvedDrillKey === drill.title ||
      r.legacySolvedDrillKey === drill.title ||
      r.title.toLowerCase() === (drill.title ?? '').trim().toLowerCase()
  );
  if (matchedRecord) {
    const node = getMicroSkillById(matchedRecord.microSkillId);
    if (node) return node;
  }

  const primaryLessonId =
    drill.lessonIds && drill.lessonIds.length > 0 ? Math.max(...drill.lessonIds) : 1;
  return inferMicroSkillForItem({
    lessonId: primaryLessonId,
    text: `${drill.title ?? ''} ${drill.explanation ?? ''}`,
    fallbackOrdinal: 1,
  });
}

/**
 * Credits a single outcome sample onto a `SkillMasteryEntry` immutably.
 */
export function appendMicroSkillSample(
  existing: SkillMasteryEntry | undefined,
  params: {
    ok: 0 | 1;
    weight: number;
    itemId: string;
    modality: SkillOutcomeSample['modality'];
    now: number;
    isDrillPass?: boolean;
    isIndependentTask?: boolean;
    isAssistedTask?: boolean;
  }
): SkillMasteryEntry {
  const prev = existing ?? { answered: 0, correct: 0 };
  const prevDistinct = prev.distinctPassedIds ?? [];
  const prevSamples = Array.isArray(prev.recentSamples) ? prev.recentSamples : [];
  const prevRecent = Array.isArray(prev.recentOutcomes) ? prev.recentOutcomes : [];

  const nextDistinct =
    params.ok === 1
      ? prevDistinct.includes(params.itemId)
        ? prevDistinct
        : [...prevDistinct, params.itemId].slice(-60)
      : prevDistinct.filter((id) => id !== params.itemId);

  const nextSamples: SkillOutcomeSample[] = [
    ...prevSamples,
    {
      ok: params.ok,
      w: params.weight,
      itemId: params.itemId,
      ...(params.modality ? { modality: params.modality } : {}),
    },
  ].slice(-RECENT_OUTCOMES_WINDOW);

  const nextRecent = [...prevRecent, params.ok].slice(-RECENT_OUTCOMES_WINDOW);
  const drillsPassed = (prev.drillsPassed ?? 0) + (params.isDrillPass ? 1 : 0);
  const independentTasksPassed =
    (prev.independentTasksPassed ?? 0) + (params.isIndependentTask ? 1 : 0);
  const assistedTasksPassed =
    (prev.assistedTasksPassed ?? 0) + (params.isAssistedTask ? 1 : 0);

  return {
    ...prev,
    answered: prev.answered + 1,
    correct: prev.correct + (params.ok === 1 ? 1 : 0),
    recentOutcomes: nextRecent,
    recentSamples: nextSamples,
    distinctPassedIds: nextDistinct,
    lastPracticedAt: Math.max(prev.lastPracticedAt ?? 0, params.now),
    ...(drillsPassed > 0 ? { drillsPassed } : {}),
    ...(independentTasksPassed > 0 ? { independentTasksPassed } : {}),
    ...(assistedTasksPassed > 0 ? { assistedTasksPassed } : {}),
  };
}

/**
 * Idempotently backfills `stats.byMicroSkill` (`kc-l1-1`..`kc-l14-3`) and `drillPassHistory[*].microSkillId`
 * for returning learners upgrading from earlier curriculum versions (`v1..v4`) so none of their historical
 * rustc task completions, Predict passes, or coding drill passes are lost.
 */
export function backfillMicroSkillMastery(
  stats: MasteryStats,
  completedTaskIds?: readonly string[]
): MasteryStats {
  const byMicroSkill: Record<string, SkillMasteryEntry> = {
    ...(stats.byMicroSkill ?? {}),
  };
  let mutated = false;

  const hasDistinctItem = (kcId: string, itemKey: string): boolean => {
    const entry = byMicroSkill[kcId];
    return Boolean(entry?.distinctPassedIds?.includes(itemKey));
  };

  // 1. Backfill from verified `taskMastery` entries (`l1-t1`..`l14-t3` -> `kc-l1-1`..`kc-l14-3`)
  const completedSet = completedTaskIds ? new Set(completedTaskIds) : null;
  for (const [taskId, ev] of Object.entries(stats.taskMastery ?? {})) {
    if (!ev || ev.independence === 'manual') continue;
    if (completedSet && !completedSet.has(taskId)) continue;
    const kc = getMicroSkillForTask(taskId);
    if (!kc) continue;
    const itemKey = `task:${taskId}`;
    if (hasDistinctItem(kc.id, itemKey)) continue;

    const isIndep = ev.independence === 'independent';
    byMicroSkill[kc.id] = appendMicroSkillSample(byMicroSkill[kc.id], {
      ok: 1,
      weight: isIndep ? 1.5 : 0.75,
      itemId: itemKey,
      modality: isIndep ? 'task-independent' : 'task-assisted',
      now: ev.completedAt || Date.now(),
      isIndependentTask: isIndep,
      isAssistedTask: !isIndep,
    });
    mutated = true;
  }

  // 2. Backfill from `passedQuestionIds` (excluding currently open `missedQuestionIds`)
  const missedSet = new Set(stats.missedQuestionIds ?? []);
  for (const qId of stats.passedQuestionIds ?? []) {
    if (missedSet.has(qId)) continue;
    const indexed = PREDICT_INDEX_BY_ID.get(qId);
    const kcId = indexed?.microSkillId;
    if (!kcId) continue;
    if (hasDistinctItem(kcId, qId)) continue;

    byMicroSkill[kcId] = appendMicroSkillSample(byMicroSkill[kcId], {
      ok: 1,
      weight: getPredictEvidenceWeight(indexed.difficulty, 'predict'),
      itemId: qId,
      modality: 'predict',
      now: Date.now(),
    });
    mutated = true;
  }

  // 3. Backfill from `drillPassHistory` (`compilerVerified === true`)
  const nextDrillHistory: DrillPassRecord[] = [];
  let historyMutated = false;
  for (const rec of stats.drillPassHistory ?? []) {
    let resolvedKcId = rec.microSkillId;
    if (!resolvedKcId || !VALID_MICRO_SKILL_IDS.has(resolvedKcId)) {
      const kc = resolveDrillMicroSkill({
        mode: rec.mode,
        title: rec.id,
        lessonIds: rec.lessonIds,
        skillFocus: rec.skillFocus,
      });
      resolvedKcId = kc.id;
      historyMutated = true;
    }
    nextDrillHistory.push(
      rec.microSkillId === resolvedKcId ? rec : { ...rec, microSkillId: resolvedKcId }
    );

    if (rec.compilerVerified && resolvedKcId) {
      const itemKey = `drill:${rec.id}`.slice(0, 120);
      if (!hasDistinctItem(resolvedKcId, itemKey)) {
        byMicroSkill[resolvedKcId] = appendMicroSkillSample(byMicroSkill[resolvedKcId], {
          ok: 1,
          weight: getDrillEvidenceWeight(rec.mode, rec.difficulty),
          itemId: itemKey,
          modality: rec.mode,
          now: rec.passedAt || Date.now(),
          isDrillPass: true,
        });
        mutated = true;
      }
    }
  }

  if (!mutated && !historyMutated) {
    return stats;
  }

  return {
    ...stats,
    byMicroSkill,
    ...(historyMutated ? { drillPassHistory: nextDrillHistory } : {}),
  };
}

/**
 * Returns the learner's weakest or unverified Atomic Micro-Skills (`KC k.m`) within unlocked lessons,
 * ordered by lowest Bayesian score and curriculum DAG order.
 */
export function getWeakMicroSkills(
  stats: MasteryStats,
  unlockedLessonIds?: readonly number[],
  maxCount = 3,
  now = Date.now()
): MicroSkillNode[] {
  const unlockedSet =
    unlockedLessonIds && unlockedLessonIds.length > 0
      ? new Set(unlockedLessonIds)
      : null;

  const candidates = getMicroSkillGraphSnapshot().filter((node) =>
    unlockedSet ? unlockedSet.has(node.lessonId) : true
  ).map((node) => {
    const entry = stats.byMicroSkill?.[node.id];
    const score = computeSkillMasteryScore(entry, now);
    const hasCodingProof =
      (entry?.drillsPassed ?? 0) > 0 || (entry?.independentTasksPassed ?? 0) > 0;
    return {
      node,
      effectivePct: score.effectivePct,
      isStale: score.isStaleReviewDue,
      hasCodingProof,
      samples: score.samples,
    };
  });

  return candidates
    .filter((c) => c.effectivePct < 80 || !c.hasCodingProof || c.isStale)
    .sort((a, b) => {
      if (a.isStale !== b.isStale) return a.isStale ? -1 : 1;
      if (a.hasCodingProof !== b.hasCodingProof) return a.hasCodingProof ? 1 : -1;
      if (a.effectivePct !== b.effectivePct) return a.effectivePct - b.effectivePct;
      if (a.node.lessonId !== b.node.lessonId) return a.node.lessonId - b.node.lessonId;
      return a.node.ordinal - b.node.ordinal;
    })
    .slice(0, Math.max(1, maxCount))
    .map((c) => c.node);
}

/**
 * Evaluates the 3 sub-lesson atomic micro-skills (`KC k.1`, `KC k.2`, `KC k.3`) for Lesson `lessonId`
 * against `completedTaskSet`, `staleTaskSet`, `masteryStats`, and optional dynamic `allQuestions`.
 *
 * Separates Stage A (`taskVerified`) from independent Stage B proof (`predictVerified || drillVerified`)
 * so passing guided steps alone never marks atomic micro-skills as Stage-B verified.
 */
export function evaluateLessonAtomicMicroSkillGate(params: {
  lessonId: number;
  completedTaskSet: ReadonlySet<string>;
  staleTaskSet: ReadonlySet<string>;
  masteryStats: MasteryStats;
  allQuestions?: ReadonlyArray<{
    id: string;
    lessons: readonly number[];
    microSkillId?: string;
    skillFocus?: PredictQuestion['skillFocus'];
    title?: string;
    code?: string;
    explanation?: string;
    propertyTakeaway?: string;
  }>;
}): {
  nodes: readonly MicroSkillNode[];
  taskVerifiedMicroSkillIds: MicroSkillId[];
  stageBVerifiedMicroSkillIds: MicroSkillId[];
  verifiedMicroSkillIds: MicroSkillId[];
  unverifiedMicroSkillIds: MicroSkillId[];
  nextTargetMicroSkill: MicroSkillNode;
} {
  const { lessonId, completedTaskSet, staleTaskSet, masteryStats, allQuestions } = params;
  const nodes = getMicroSkillsForLesson(lessonId);
  const passedQuestions = new Set(masteryStats.passedQuestionIds ?? []);
  const missedQuestions = new Set(masteryStats.missedQuestionIds ?? []);
  const solvedDrills = new Set(masteryStats.solvedDrillIds ?? []);
  const verifiedDrills = (masteryStats.drillPassHistory ?? []).filter(
    (d) => d.compilerVerified === true && d.lessonIds.includes(lessonId)
  );

  const predictVerifiedKcs = new Set<string>();
  for (const r of PREDICT_BANK_INDEX) {
    if (passedQuestions.has(r.id) && !missedQuestions.has(r.id)) {
      predictVerifiedKcs.add(r.microSkillId);
    }
  }
  if (allQuestions) {
    let fallbackOrd = 0;
    for (const q of allQuestions) {
      if (!passedQuestions.has(q.id) || missedQuestions.has(q.id)) continue;
      if (!q.lessons.includes(lessonId)) continue;
      const resolved = resolveQuestionMicroSkill(q);
      if (resolved.lessonId === lessonId) {
        predictVerifiedKcs.add(resolved.id);
      } else {
        fallbackOrd += 1;
        const lessonResolved = inferMicroSkillForItem({
          lessonId,
          text: `${q.title ?? ''} ${q.code ?? ''} ${q.explanation ?? ''} ${q.propertyTakeaway ?? ''}`,
          fallbackOrdinal: (((fallbackOrd - 1) % 3) + 1) as 1 | 2 | 3,
        });
        predictVerifiedKcs.add(lessonResolved.id);
      }
    }
  }

  const drillVerifiedKcs = new Set<string>();
  let drillFallbackOrd = 0;
  for (const d of verifiedDrills) {
    const resolvedNode =
      d.microSkillId && VALID_MICRO_SKILL_IDS.has(d.microSkillId)
        ? getMicroSkillById(d.microSkillId)
        : resolveDrillMicroSkill({
            mode: d.mode,
            title: d.id,
            lessonIds: d.lessonIds,
            skillFocus: d.skillFocus,
          });
    if (resolvedNode && resolvedNode.lessonId === lessonId) {
      drillVerifiedKcs.add(resolvedNode.id);
    } else {
      drillFallbackOrd += 1;
      const lessonDrillNode = inferMicroSkillForItem({
        lessonId,
        text: d.id,
        fallbackOrdinal: (((drillFallbackOrd - 1) % 3) + 1) as 1 | 2 | 3,
      });
      drillVerifiedKcs.add(lessonDrillNode.id);
    }
  }
  for (const r of CODING_DRILL_INDEX) {
    if (r.lessons.includes(lessonId) && isCodingDrillRecordSolved(r, solvedDrills)) {
      drillVerifiedKcs.add(r.microSkillId);
    }
  }

  const taskVerifiedMicroSkillIds: MicroSkillId[] = [];
  const stageBVerifiedMicroSkillIds: MicroSkillId[] = [];
  const verifiedMicroSkillIds: MicroSkillId[] = [];
  const unverifiedMicroSkillIds: MicroSkillId[] = [];

  for (const node of nodes) {
    const taskEv = masteryStats.taskMastery?.[node.guidedTaskId];
    const taskVerified =
      completedTaskSet.has(node.guidedTaskId) &&
      !staleTaskSet.has(node.guidedTaskId) &&
      Boolean(taskEv && taskEv.independence !== 'manual');
    const predictVerified = predictVerifiedKcs.has(node.id);
    const drillVerified = drillVerifiedKcs.has(node.id);
    const stageBVerified = predictVerified || drillVerified;
    const isFullyVerified = (taskVerified && stageBVerified) || drillVerified;

    if (taskVerified) taskVerifiedMicroSkillIds.push(node.id);
    if (stageBVerified) stageBVerifiedMicroSkillIds.push(node.id);
    if (isFullyVerified) {
      verifiedMicroSkillIds.push(node.id);
    } else {
      unverifiedMicroSkillIds.push(node.id);
    }
  }

  const nextTargetMicroSkill =
    nodes.find((n) => !stageBVerifiedMicroSkillIds.includes(n.id)) ??
    nodes.find((n) => !drillVerifiedKcs.has(n.id)) ??
    nodes.find((n) => !verifiedMicroSkillIds.includes(n.id)) ??
    nodes[0];

  return {
    nodes,
    taskVerifiedMicroSkillIds,
    stageBVerifiedMicroSkillIds,
    verifiedMicroSkillIds,
    unverifiedMicroSkillIds,
    nextTargetMicroSkill,
  };
}
