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
import { getMicroSkillById, inferMicroSkillForItem } from '../../../data/microSkillGraph.ts';
import type {
  CurriculumTrackId,
  DrillDifficulty,
  DrillSkillFocus,
  MasteryStats,
  PredictQuestion,
} from '../../../types/workbench.ts';
import { getWeakMicroSkills } from '../microSkillBackfill.ts';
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

export interface CampConceptAxis {
  readonly lessonId: number;
  readonly track: CurriculumTrackId;
  readonly tag: string;
  readonly construct: string;
}

export interface CampPressureAngle {
  readonly track: CurriculumTrackId;
  readonly label: string;
}

export const CAMP_CONCEPT_AXES: readonly CampConceptAxis[] = [
  { lessonId: 1, track: 'rust-core', tag: 'L1:bool-shadow', construct: 'type-changing shadowing vs mut bool' },
  { lessonId: 2, track: 'rust-core', tag: 'L2:num-overflow', construct: 'two’s-complement integer widths & f64 literals' },
  { lessonId: 3, track: 'rust-core', tag: 'L3:char-scalar', construct: '4-byte Unicode scalar char & byte boundaries' },
  { lessonId: 4, track: 'rust-core', tag: 'L4:tuple-unit', construct: '1-tuple (T,), nested tuples, and unit ()' },
  { lessonId: 5, track: 'rust-core', tag: 'L5:array-usize', construct: 'fixed [T; N] repeat arrays & usize indexing' },
  { lessonId: 6, track: 'expressions-bits', tag: 'L6:as-cast', construct: 'explicit narrowing/saturating as casts' },
  { lessonId: 7, track: 'expressions-bits', tag: 'L7:cmp-nan', construct: 'lexicographic & IEEE-754 NaN comparisons' },
  { lessonId: 8, track: 'expressions-bits', tag: 'L8:logic-bitwise', construct: 'short-circuit &&/|| vs eager &/|/^ precedence' },
  { lessonId: 9, track: 'expressions-bits', tag: 'L9:nibbles-dyadic', construct: '4-bit nibble-to-hex grouping, dyadic fractions & ^ XOR vs power' },
  { lessonId: 10, track: 'expressions-bits', tag: 'L10:shifts-to-bits', construct: 'bit shifts << / >>, masks & / |, and .to_bits() raw X-ray vs as u32' },
  { lessonId: 11, track: 'ieee-754', tag: 'L11:ieee-precision-cliff', construct: 'IEEE 754 §3.2–3.3 radix-2 precision p, quantum ULP spacing, and 2^24 + 1 cliff' },
  { lessonId: 12, track: 'ieee-754', tag: 'L12:ieee-set-bias', construct: 'IEEE 754 §3.4(c)/§3.6 (S, E, T) bit unpacking, bias 127/1023, and hidden d0 = 1 bit' },
  { lessonId: 13, track: 'ieee-754', tag: 'L13:ieee-subnormal-zero', construct: 'IEEE 754 §3.4(d)–(e) E = 0 subnormal clamped emin (d0 = 0) & signed zeros ±0.0' },
  { lessonId: 14, track: 'ieee-754', tag: 'L14:ieee-nan-inf-cohorts', construct: 'IEEE 754 §3.4(a)–(b)/§3.5 E = 2^w - 1 ±Infinity, qNaN/sNaN d1 payload bit & decimal cohorts' },
];

export const CAMP_EDGE_PRESSURE_ANGLES: readonly CampPressureAngle[] = [
  // Track I — Core Types
  { track: 'rust-core', label: 'nested pattern destructuring with selective mutability' },
  { track: 'rust-core', label: '1-element tuple trailing comma vs parenthesized scalar grouping' },
  { track: 'rust-core', label: 'block trailing semicolon unit () suppression inside compound assignment' },
  { track: 'rust-core', label: 'literal type inference lock across array/tuple elements' },
  { track: 'rust-core', label: 'Unicode scalar surrogate exclusion (E0604) vs valid u8 byte cast' },
  // Track II — Expressions & Bit Foundations
  { track: 'expressions-bits', label: 'boundary value saturation vs two’s-complement bit truncation' },
  { track: 'expressions-bits', label: 'eager right-hand operand evaluation vs lazy short-circuit guard' },
  { track: 'expressions-bits', label: 'operator precedence collision between bitwise masks and equality' },
  { track: 'expressions-bits', label: '4-bit nibble-to-hex grouping vs Rust ^ bitwise XOR (not exponentiation)' },
  { track: 'expressions-bits', label: 'bitfield packing/unpacking with <<, >>, & vs .to_bits() raw reinterpretation' },
  // Track III — IEEE Std 754-2019 Clause 3
  { track: 'ieee-754', label: 'binary32 ULP quantum spacing (2^-23) and roundTiesToEven collapse at 2^24 + 1' },
  { track: 'ieee-754', label: '(S, E, T) biased exponent unpacking (bias 127/1023) with implicit leading d0 = 1 bit' },
  { track: 'ieee-754', label: 'reserved E = 0 subnormal fixed emin = 1 - emax (d0 = 0) vs normal exponent formula' },
  { track: 'ieee-754', label: 'signed zero equality (-0.0 == +0.0) colliding with distinct .to_bits() and 1.0 / ±0.0 signs' },
  { track: 'ieee-754', label: 'reserved E = 2^w - 1 ±Infinity (T = 0) vs qNaN (d1 = 1) / sNaN (d1 = 0) payload extraction' },
  { track: 'ieee-754', label: 'IEEE 754 §3.5 decimal exponent bias (emax + p - 2) and cohort multiplicity (p - n + 1)' },
];

const LESSON_TRACK_BY_ID = new Map<number, CurriculumTrackId>(
  CAMP_CONCEPT_AXES.map((a) => [a.lessonId, a.track])
);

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
 * Synthesizes an unbounded combinatorial edge target across all 3 tracks / 14 lessons
 * and the current `depth`, guaranteeing track-coherent pressure angles and non-repeating signatures.
 */
export function synthesizeCombinatorialEdge(params: {
  roundIndex: number;
  depth: number;
  anchorSkill: Exclude<DrillSkillFocus, 'auto'>;
  anchorLessons?: readonly number[];
  usedSignatures: readonly string[];
  /** Highest lesson ID the learner has reached (defaults to all 14 lessons). */
  unlockedMaxLessonId?: number;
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
    unlockedMaxLessonId,
  } = params;

  const baseLessons =
    anchorLessons && anchorLessons.length > 0
      ? [...anchorLessons]
      : [...SKILL_FOCUS_META[anchorSkill].lessons];
  const primaryLessonId = baseLessons[0] ?? 1;
  const maxAnchorLesson = Math.max(...baseLessons, primaryLessonId);

  // Determine the dominant track for the anchor skill/lessons so cross-pollination stays sharp
  const anchorTracks = new Set<CurriculumTrackId>(
    baseLessons.map((id) => LESSON_TRACK_BY_ID.get(id) ?? 'rust-core')
  );
  const isIeeeAnchor = anchorSkill === 'ieee754-formats-bits' || anchorTracks.has('ieee-754');
  const isBitsAnchor = !isIeeeAnchor && (anchorTracks.has('expressions-bits') || maxAnchorLesson >= 6);

  // Respect learner frontier so early Track I learners aren't blindsided by IEEE 754 bit-unpacking,
  // while Track II/III learners unlock full cross-track synthesis across Lessons 1..14.
  const effectiveCeiling = unlockedMaxLessonId
    ? Math.max(unlockedMaxLessonId, maxAnchorLesson)
    : CAMP_CONCEPT_AXES[CAMP_CONCEPT_AXES.length - 1].lessonId;

  const eligibleAxes = CAMP_CONCEPT_AXES.filter((axis) => {
    if (axis.lessonId > effectiveCeiling) return false;
    if (isIeeeAnchor) {
      // IEEE 754 rounds combine best with Track III (11–14) + Track II casts/comparisons/bits (6–10) + L2 numbers
      return axis.track === 'ieee-754' || axis.track === 'expressions-bits' || axis.lessonId === 2;
    }
    return true;
  });
  const activeAxes = eligibleAxes.length >= 2 ? eligibleAxes : CAMP_CONCEPT_AXES;

  const eligibleAngles = CAMP_EDGE_PRESSURE_ANGLES.filter((angle) => {
    if (isIeeeAnchor) return angle.track === 'ieee-754' || angle.track === 'expressions-bits';
    if (isBitsAnchor) return angle.track === 'expressions-bits' || angle.track === 'rust-core';
    if (effectiveCeiling >= 11) return true;
    if (effectiveCeiling >= 6) return angle.track !== 'ieee-754';
    return angle.track === 'rust-core';
  });
  const activeAngles = eligibleAngles.length > 0 ? eligibleAngles : CAMP_EDGE_PRESSURE_ANGLES;

  const targetCount = depth <= 1 ? Math.max(2, baseLessons.length) : depth <= 3 ? 3 : 4;
  const usedSet = new Set(usedSignatures);

  let candidateLessons = [...baseLessons];
  let pressureAngle = activeAngles[0].label;
  let signature = '';

  const totalOffsets = activeAxes.length * activeAngles.length;
  for (let attempt = 0; attempt < totalOffsets; attempt++) {
    const axisStart = (depth * 3 + roundIndex * 5 + attempt) % activeAxes.length;
    const angleIdx =
      (depth + roundIndex + Math.floor(attempt / 2)) % activeAngles.length;

    const picked = new Set<number>(baseLessons.slice(0, targetCount));
    for (let i = 0; i < activeAxes.length && picked.size < targetCount; i++) {
      const axis = activeAxes[(axisStart + i) % activeAxes.length];
      picked.add(axis.lessonId);
    }

    // If still colliding after cycling angles, vary the secondary lesson subset
    if (attempt >= activeAngles.length) {
      const extraAxis = activeAxes[(axisStart + attempt) % activeAxes.length];
      picked.add(extraAxis.lessonId);
    }

    candidateLessons = [...picked].sort((a, b) => a - b);
    pressureAngle = activeAngles[angleIdx].label;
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
  microSkillId?: string;
  usedChallengeIds: readonly string[];
}): CampInteractiveChallenge {
  const { format, nuanceId, microSkillId, usedChallengeIds } = params;
  const used = new Set(usedChallengeIds);

  const pool: readonly CampInteractiveChallenge[] =
    format === 'verdict-blitz'
      ? CURATED_VERDICT_BLITZ
      : format === 'exact-recall'
        ? CURATED_EXACT_RECALL
        : format === 'spot-fault'
          ? CURATED_SPOT_FAULT
          : CURATED_EXPLAIN_WHY;

  // # EVOLVE-BLOCK-START: camp-kc-selector
  const targetKc = microSkillId ? getMicroSkillById(microSkillId) : undefined;
  if (microSkillId) {
    const exactKcAndNuance = pool.find(
      (c) => c.microSkillId === microSkillId && c.nuanceId === nuanceId && !used.has(c.id)
    );
    if (exactKcAndNuance) return exactKcAndNuance;

    const exactKcUnused = pool.find((c) => c.microSkillId === microSkillId && !used.has(c.id));
    if (exactKcUnused) return exactKcUnused;

    if (targetKc) {
      const sameLessonUnused = pool.find(
        (c) => c.lessons.includes(targetKc.lessonId) && !used.has(c.id)
      );
      if (sameLessonUnused) return sameLessonUnused;

      const sameParentSkillUnused = pool.find(
        (c) => c.skillFocus === targetKc.parentSkill && !used.has(c.id)
      );
      if (sameParentSkillUnused) return sameParentSkillUnused;
    }
  }

  const exactUnused = pool.find((c) => c.nuanceId === nuanceId && !used.has(c.id));
  if (exactUnused) return exactUnused;

  const targetNuance = CAMP_NUANCE_BY_ID[nuanceId];
  if (targetNuance) {
    const sameSkillUnused = pool.find(
      (c) => c.skillFocus === targetNuance.skillFocus && !used.has(c.id)
    );
    if (sameSkillUnused) return sameSkillUnused;
  }

  if (microSkillId) {
    const exactKcAny = pool.find((c) => c.microSkillId === microSkillId);
    if (exactKcAny) return exactKcAny;
    if (targetKc) {
      const sameLessonAny = pool.find((c) => c.lessons.includes(targetKc.lessonId));
      if (sameLessonAny) return sameLessonAny;
    }
  }

  const anyUnused = pool.find((c) => !used.has(c.id));
  if (anyUnused) return anyUnused;

  const exactAny = pool.find((c) => c.nuanceId === nuanceId);
  return exactAny ?? pool[0];
  // # EVOLVE-BLOCK-END: camp-kc-selector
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

  const unlockedMaxLessonId = Math.max(ctx.activeLessonId, ...ctx.completedLessons, 1);
  const combo = synthesizeCombinatorialEdge({
    roundIndex,
    depth: session.currentDepth,
    anchorSkill: nuance.skillFocus,
    anchorLessons: nuance.lessons,
    usedSignatures: session.usedComboSignatures,
    unlockedMaxLessonId,
  });

  const durationSec = getCampRoundDurationSec(kind, session.currentDepth);
  const weakKcInNuance = getWeakMicroSkills(ctx.stats, nuance.lessons, 1, ctx.now)[0];
  const targetKc =
    weakKcInNuance ??
    inferMicroSkillForItem({
      lessonId: nuance.lessons[0] ?? ctx.activeLessonId,
      text: `${nuance.label} ${nuance.shortLabel}`,
      fallbackOrdinal: ((roundIndex % 3) + 1) as 1 | 2 | 3,
    });

  let examinerIntent: string;
  if (session.lockedNuanceId === nuance.id) {
    examinerIntent = `Pressing your miss on "${nuance.shortLabel}" (${targetKc.code} · ${nuance.specRefs.join(
      ', '
    )}) in a fresh format—prove you own the invariant.`;
  } else if (session.unverifiedPassNuanceId === nuance.id) {
    examinerIntent = `Verdict Blitz passed—now prove "${nuance.shortLabel}" (${targetKc.code}) with zero choices under ${combo.pressureAngle}.`;
  } else {
    examinerIntent = `Depth ${session.currentDepth} Probe (L${combo.lessonIds.join(
      '×L'
    )} · ${targetKc.code}): Testing "${nuance.shortLabel}" under ${combo.pressureAngle}.`;
  }

  const fallbackChallenge = isInteractiveCampKind(kind)
    ? pickFallbackCampChallenge({
        format: kind,
        nuanceId: nuance.id,
        microSkillId: targetKc.id,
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
      microSkillId: targetKc.id,
      difficulty: combo.difficulty,
      targetMisconception: `${targetKc.code} (${targetKc.shortLabel}): ${nuance.label} — ${combo.pressureAngle}`,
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
