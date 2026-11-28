import {
  CAMP_NUANCE_BY_ID,
  CURATED_EXACT_RECALL,
  CURATED_EXPLAIN_WHY,
  CURATED_SPOT_FAULT,
  CURATED_VERDICT_BLITZ,
  type CampInteractiveChallenge,
  type CampInteractiveFormat,
} from '../../../data/mastery/campChallengeBank.ts';
import { SKILL_FOCUS_META } from '../../../data/masteryBank.ts';
import type {
  DrillDifficulty,
  DrillSkillFocus,
  MasteryStats,
  PredictQuestion,
} from '../../../types/workbench.ts';
import { selectPriorityNuance } from './campReadiness.ts';
import {
  CAMP_SESSION_ROUNDS,
  DEFAULT_CAMP_FRONTIER,
  getCampRoundDurationSec,
  isActiveProofKind,
  isInteractiveCampKind,
  type CampFrontierProgress,
  type CampRoundKind,
  type CampRoundOutcome,
  type CampRoundPlan,
  type CampSessionState,
} from './campTypes.ts';

const CONCEPT_AXES: readonly {
  lessonId: number;
  tag: string;
  construct: string;
}[] = [
  { lessonId: 1, tag: 'L1:bool-shadow', construct: 'type-changing shadowing vs mut bool' },
  { lessonId: 2, tag: 'L2:num-overflow', construct: 'two’s-complement integer widths & f64 literals' },
  { lessonId: 3, tag: 'L3:char-scalar', construct: '4-byte Unicode scalar char & byte boundaries' },
  { lessonId: 4, tag: 'L4:tuple-unit', construct: '1-tuple (T,), nested tuples, and unit ()' },
  { lessonId: 5, tag: 'L5:array-usize', construct: 'fixed [T; N] repeat arrays & usize indexing' },
  { lessonId: 6, tag: 'L6:as-cast', construct: 'explicit narrowing/saturating as casts' },
  { lessonId: 7, tag: 'L7:cmp-nan', construct: 'lexicographic & IEEE-754 NaN comparisons' },
  { lessonId: 8, tag: 'L8:logic-bitwise', construct: 'short-circuit &&/|| vs eager &/|/^ precedence' },
];

const EDGE_PRESSURE_ANGLES: readonly string[] = [
  'boundary value saturation vs two’s-complement bit truncation',
  'eager right-hand operand evaluation vs lazy short-circuit guard',
  'operator precedence collision between bitwise masks and equality',
  'nested pattern destructuring with selective mutability',
  '1-element tuple trailing comma vs parenthesized scalar grouping',
  'block trailing semicolon unit () suppression inside compound assignment',
  'literal type inference lock across array/tuple elements',
  'Unicode scalar surrogate exclusion (E0604) vs valid u8 byte cast',
];

/**
 * Deterministic 7-round format circuit traversing all 6 formats:
 * R1: verdict-blitz -> R2: exact-recall -> R3: bug-surgery -> R4: spot-fault -> R5: explain-why -> R6: write-scratch -> R7: exact-recall
 */
const SESSION_ROUND_KINDS: readonly CampRoundKind[] = [
  'verdict-blitz',
  'exact-recall',
  'bug-surgery',
  'spot-fault',
  'explain-why',
  'write-scratch',
  'exact-recall',
];

/**
 * Synthesizes an unbounded combinatorial edge target from the 8 foundational lessons
 * and the current `depth`, guaranteeing non-repeating signatures across rounds.
 */
export function synthesizeCombinatorialEdge(params: {
  roundIndex: number;
  depth: number;
  anchorSkill: Exclude<DrillSkillFocus, 'auto'>;
  anchorLessons?: readonly number[];
  usedSignatures: readonly string[];
}): {
  lessonIds: number[];
  primaryLessonId: number;
  difficulty: DrillDifficulty;
  pressureAngle: string;
  signature: string;
} {
  const {
    roundIndex,
    depth,
    anchorSkill,
    anchorLessons,
    usedSignatures,
  } = params;

  const baseLessons =
    anchorLessons && anchorLessons.length > 0
      ? [...anchorLessons]
      : [...SKILL_FOCUS_META[anchorSkill].lessons];
  const primaryLessonId = baseLessons[0] ?? 1;
  const targetCount = depth <= 1 ? Math.max(2, baseLessons.length) : depth <= 3 ? 3 : 4;
  const usedSet = new Set(usedSignatures);

  let candidateLessons = [...baseLessons];
  let pressureAngle = EDGE_PRESSURE_ANGLES[0];
  let signature = '';

  const totalOffsets = CONCEPT_AXES.length * EDGE_PRESSURE_ANGLES.length;
  for (let attempt = 0; attempt < totalOffsets; attempt++) {
    const axisStart = (depth * 3 + roundIndex * 5 + attempt) % CONCEPT_AXES.length;
    const angleIdx =
      (depth + roundIndex + Math.floor(attempt / 2)) % EDGE_PRESSURE_ANGLES.length;

    const picked = new Set<number>(baseLessons.slice(0, targetCount));
    for (let i = 0; i < CONCEPT_AXES.length && picked.size < targetCount; i++) {
      const axis = CONCEPT_AXES[(axisStart + i) % CONCEPT_AXES.length];
      picked.add(axis.lessonId);
    }

    // If still colliding after cycling angles, vary the secondary lesson subset
    if (attempt >= EDGE_PRESSURE_ANGLES.length) {
      const extraAxis = CONCEPT_AXES[(axisStart + attempt) % CONCEPT_AXES.length];
      picked.add(extraAxis.lessonId);
    }

    candidateLessons = [...picked].sort((a, b) => a - b);
    pressureAngle = EDGE_PRESSURE_ANGLES[angleIdx];
    signature = `${anchorSkill}:L${candidateLessons.join('+')}:A${angleIdx}:D${depth}`;
    if (!usedSet.has(signature)) {
      break;
    }
  }

  if (usedSet.has(signature)) {
    signature = `${signature}:R${roundIndex}`;
  }

  const difficulty: DrillDifficulty =
    depth <= 1 ? 'edge-case' : depth === 2 && roundIndex === 0 ? 'edge-case' : 'spec-deep-dive';

  return {
    lessonIds: candidateLessons,
    primaryLessonId,
    difficulty,
    pressureAngle,
    signature,
  };
}

/**
 * Selects a non-repeating curated challenge matching the requested interactive format and nuance.
 */
export function pickFallbackCampChallenge(params: {
  format: CampInteractiveFormat;
  nuanceId: string;
  usedChallengeIds: readonly string[];
}): CampInteractiveChallenge {
  const { format, nuanceId, usedChallengeIds } = params;
  const used = new Set(usedChallengeIds);

  const pool: readonly CampInteractiveChallenge[] =
    format === 'verdict-blitz'
      ? CURATED_VERDICT_BLITZ
      : format === 'exact-recall'
        ? CURATED_EXACT_RECALL
        : format === 'spot-fault'
          ? CURATED_SPOT_FAULT
          : CURATED_EXPLAIN_WHY;

  const exactUnused = pool.find((c) => c.nuanceId === nuanceId && !used.has(c.id));
  if (exactUnused) return exactUnused;

  const targetNuance = CAMP_NUANCE_BY_ID[nuanceId];
  if (targetNuance) {
    const sameSkillUnused = pool.find(
      (c) => c.skillFocus === targetNuance.skillFocus && !used.has(c.id)
    );
    if (sameSkillUnused) return sameSkillUnused;
  }

  const anyUnused = pool.find((c) => !used.has(c.id));
  if (anyUnused) return anyUnused;

  const exactAny = pool.find((c) => c.nuanceId === nuanceId);
  return exactAny ?? pool[0];
}

/**
 * Plans the next round in the 7-round Training Camp circuit.
 * - If `session.lockedNuanceId` is active (from a prior miss), locks onto that nuance and states "Pressing your miss...".
 * - If `session.unverifiedPassNuanceId` is active (from passing Verdict Blitz), presses that exact nuance with zero choices.
 */
export function planNextCampRound(
  session: CampSessionState,
  ctx: {
    stats: MasteryStats;
    activeLessonId: number;
    completedLessons: readonly number[];
    errorCountsByLesson: Record<number, Record<string, number>>;
    allQuestions?: readonly PredictQuestion[];
    frontier?: CampFrontierProgress;
    now?: number;
  }
): CampRoundPlan {
  const roundIndex = Math.min(
    session.totalRounds - 1,
    Math.max(0, session.currentRoundIndex)
  );
  const roundNumber = roundIndex + 1;
  const kind = SESSION_ROUND_KINDS[roundIndex % SESSION_ROUND_KINDS.length] ?? 'verdict-blitz';
  const frontier = ctx.frontier ?? DEFAULT_CAMP_FRONTIER;

  const recentPassedNuances = session.outcomes
    .filter((o) => o.passed && !o.timedOut && isActiveProofKind(o.kind) && o.nuanceId)
    .map((o) => o.nuanceId as string);

  const nuance = selectPriorityNuance({
    frontier,
    stats: ctx.stats,
    errorCountsByLesson: ctx.errorCountsByLesson,
    completedLessons: ctx.completedLessons,
    allQuestions: ctx.allQuestions,
    activeLessonId: ctx.activeLessonId,
    lockedNuanceId: session.lockedNuanceId,
    unverifiedPassNuanceId: session.unverifiedPassNuanceId,
    excludeNuanceIds:
      session.lockedNuanceId || session.unverifiedPassNuanceId ? [] : recentPassedNuances,
    now: ctx.now,
  });

  const combo = synthesizeCombinatorialEdge({
    roundIndex,
    depth: session.currentDepth,
    anchorSkill: nuance.skillFocus,
    anchorLessons: nuance.lessons,
    usedSignatures: session.usedComboSignatures,
  });

  const durationSec = getCampRoundDurationSec(kind, session.currentDepth);

  let examinerIntent: string;
  if (session.lockedNuanceId === nuance.id) {
    examinerIntent = `Pressing your miss on "${nuance.shortLabel}" (${nuance.specRefs.join(
      ', '
    )}) in a fresh format—prove you own the invariant.`;
  } else if (session.unverifiedPassNuanceId === nuance.id) {
    examinerIntent = `Verdict Blitz passed—now prove "${nuance.shortLabel}" with zero choices under ${combo.pressureAngle}.`;
  } else {
    examinerIntent = `Depth ${session.currentDepth} Probe (L${combo.lessonIds.join(
      '×L'
    )}): Testing "${nuance.shortLabel}" under ${combo.pressureAngle}.`;
  }

  const fallbackChallenge = isInteractiveCampKind(kind)
    ? pickFallbackCampChallenge({
        format: kind,
        nuanceId: nuance.id,
        usedChallengeIds: session.usedChallengeIds,
      })
    : null;

  return {
    roundNumber,
    totalRounds: session.totalRounds,
    kind,
    depth: session.currentDepth,
    durationSec,
    nuanceId: nuance.id,
    nuance,
    drillConfig: {
      lessonIds: combo.lessonIds,
      skillFocus: nuance.skillFocus,
      difficulty: combo.difficulty,
      targetMisconception: `${nuance.label} — ${combo.pressureAngle}`,
    },
    pressureAngle: combo.pressureAngle,
    combinationSignature: combo.signature,
    examinerIntent,
    fallbackChallenge,
  };
}

/**
 * Pure state-transition function after a round completes in the 7-round Training Camp.
 */
export function advanceCampAfterRound(
  session: CampSessionState,
  outcome: CampRoundOutcome,
  meta?: {
    challengeId?: string;
    combinationSignature?: string;
  }
): {
  nextState: CampSessionState;
  isComplete: boolean;
} {
  const nextOutcomes = [...session.outcomes, outcome];
  const cleanPass = outcome.passed && !outcome.timedOut;
  const nextStreak = cleanPass ? session.streak + 1 : 0;

  let nextDepth = session.currentDepth;
  if (cleanPass && nextStreak > 0 && nextStreak % 2 === 0) {
    nextDepth = Math.min(99, session.currentDepth + 1);
  } else if (!outcome.passed) {
    const recentTwoMisses =
      nextOutcomes.length >= 2 &&
      nextOutcomes.slice(-2).every((o) => !o.passed);
    if (recentTwoMisses) {
      nextDepth = Math.max(1, session.currentDepth - 1);
    }
  }

  let nextLockedNuanceId = session.lockedNuanceId;
  let nextUnverifiedPassNuanceId = session.unverifiedPassNuanceId;

  if (!outcome.passed) {
    nextLockedNuanceId = outcome.nuanceId ?? session.lockedNuanceId;
    nextUnverifiedPassNuanceId = null;
  } else if (outcome.kind === 'verdict-blitz') {
    nextUnverifiedPassNuanceId = outcome.nuanceId ?? null;
    if (outcome.nuanceId && nextLockedNuanceId === outcome.nuanceId) {
      nextLockedNuanceId = null;
    }
  } else if (isActiveProofKind(outcome.kind)) {
    if (!outcome.nuanceId || nextLockedNuanceId === outcome.nuanceId) {
      nextLockedNuanceId = null;
    }
    if (!outcome.nuanceId || nextUnverifiedPassNuanceId === outcome.nuanceId) {
      nextUnverifiedPassNuanceId = null;
    }
  }

  const usedChallengeIds =
    meta?.challengeId && !session.usedChallengeIds.includes(meta.challengeId)
      ? [...session.usedChallengeIds, meta.challengeId]
      : session.usedChallengeIds;

  const usedTitles =
    outcome.title && !session.usedTitles.includes(outcome.title)
      ? [...session.usedTitles, outcome.title]
      : session.usedTitles;

  const usedComboSignatures =
    meta?.combinationSignature &&
    !session.usedComboSignatures.includes(meta.combinationSignature)
      ? [...session.usedComboSignatures, meta.combinationSignature]
      : session.usedComboSignatures;

  const isComplete = nextOutcomes.length >= (session.totalRounds || CAMP_SESSION_ROUNDS);

  const nextState: CampSessionState = {
    ...session,
    currentRoundIndex: nextOutcomes.length,
    currentDepth: nextDepth,
    streak: nextStreak,
    outcomes: nextOutcomes,
    usedChallengeIds,
    usedTitles,
    usedComboSignatures,
    lockedNuanceId: nextLockedNuanceId,
    unverifiedPassNuanceId: nextUnverifiedPassNuanceId,
  };

  return {
    nextState,
    isComplete,
  };
}
