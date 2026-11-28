import { DIFFICULTY_META, SKILL_FOCUS_META } from '../../data/masteryBank.ts';
import {
  CAMP_NUANCES,
  CAMP_NUANCE_BY_ID,
  CURATED_EXACT_RECALL,
  CURATED_EXPLAIN_WHY,
  CURATED_SPOT_FAULT,
  CURATED_VERDICT_BLITZ,
  pickFallbackCodingDrill,
  type CampInteractiveChallenge,
  type CampInteractiveFormat,
  type CampNuanceSpec,
} from '../../data/mastery/campChallengeBank.ts';
import { VALID_LESSON_IDS } from '../../data/lessonRegistry.ts';
import type {
  DrillConfig,
  DrillDifficulty,
  DrillSkillFocus,
  MasteryStats,
  PredictQuestion,
  TutorResponse,
} from '../../types/workbench.ts';
import { computeAdaptiveProblemTarget } from './adaptiveTarget.ts';
import {
  computeSkillMasteryScore,
  NON_AUTO_SKILL_KEYS,
} from './masteryScoring.ts';

export const CAMP_SESSION_ROUNDS = 7;
export const CAMP_FRONTIER_STORAGE_KEY = 'rbw.campFrontier.v1';

export type CampRoundKind =
  | 'verdict-blitz'
  | 'exact-recall'
  | 'spot-fault'
  | 'explain-why'
  | 'bug-surgery'
  | 'write-scratch';

export function isInteractiveCampKind(kind: CampRoundKind): kind is CampInteractiveFormat {
  return (
    kind === 'verdict-blitz' ||
    kind === 'exact-recall' ||
    kind === 'spot-fault' ||
    kind === 'explain-why'
  );
}

export function isCodingCampKind(kind: CampRoundKind): boolean {
  return kind === 'bug-surgery' || kind === 'write-scratch';
}

export function isActiveProofKind(kind: CampRoundKind): boolean {
  return (
    kind === 'exact-recall' ||
    kind === 'spot-fault' ||
    kind === 'explain-why' ||
    kind === 'bug-surgery' ||
    kind === 'write-scratch'
  );
}

export interface CampFrontierProgress {
  frontierDepth: number;
  sessionsCompleted: number;
  totalRoundsCleared: number;
  bestDepthCleared: number;
  provenNuances: string[];
  shakyNuances: string[];
  recentComboSignatures: string[];
  recentTitles: string[];
}

export const DEFAULT_CAMP_FRONTIER: CampFrontierProgress = {
  frontierDepth: 1,
  sessionsCompleted: 0,
  totalRoundsCleared: 0,
  bestDepthCleared: 0,
  provenNuances: [],
  shakyNuances: [],
  recentComboSignatures: [],
  recentTitles: [],
};

export interface CampFrontierTransition {
  nextFrontier: CampFrontierProgress;
  delta: 'advanced' | 'held' | 'recalibrated';
  previousDepth: number;
  nextDepth: number;
  newlyProvenNuances: string[];
  exposedNuances: string[];
  summaryLine: string;
}

export interface CampReadinessSummary {
  overallMasteryPct: number;
  practicedSkillsCount: number;
  weakestSkill: Exclude<DrillSkillFocus, 'auto'> | null;
  weakestSkillLabel: string | null;
  weakestSkillPct: number | null;
  mcCappedSkills: Exclude<DrillSkillFocus, 'auto'>[];
  dueReviewsCount: number;
  missedQueueCount: number;
  provenNuancesCount: number;
  totalNuancesCount: number;
  shakyNuancesCount: number;
  nextTargetNuance: CampNuanceSpec;
  startingDepth: number;
  depthLabel: string;
  headline: string;
  examinerOpeningWant: string;
}

export interface CampRoundPlan {
  roundNumber: number;
  totalRounds: number;
  kind: CampRoundKind;
  label: string;
  depth: number;
  depthTitle: string;
  durationSec: number;
  drillConfig: DrillConfig;
  nuanceId: string;
  nuanceLabel: string;
  examinerIntent: string;
  rationale: string;
  combinationSignature: string;
  preferAiConstruct: boolean;
  isCapstone: boolean;
  codingMode?: 'fix-bug' | 'scratch-challenge';
  fallbackChallenge?: CampInteractiveChallenge;
  fallbackCodingDrill?: TutorResponse;
}

export interface CampRoundOutcome {
  roundNumber: number;
  kind: CampRoundKind;
  nuanceId?: string;
  title: string;
  skillFocus: Exclude<DrillSkillFocus, 'auto'>;
  lessonIds: number[];
  difficulty: DrillDifficulty;
  passed: boolean;
  timedOut: boolean;
  elapsedSec: number;
  takeaway?: string;
  specRefs?: string[];
  code?: string;
}

export interface CampSessionState {
  totalRounds: number;
  startingDepth: number;
  roundIndex: number;
  streak: number;
  peakStreak: number;
  depth: number;
  peakDepth: number;
  usedChallengeIds: string[];
  usedTitles: string[];
  usedComboSignatures: string[];
  lockedNuanceId: string | null;
  unverifiedPassNuanceId: string | null;
  recentMissedSkill: Exclude<DrillSkillFocus, 'auto'> | null;
  recentMissedLessonIds: number[];
  outcomes: CampRoundOutcome[];
}

export interface CampDebriefSummary {
  totalRounds: number;
  plannedRounds: number;
  completedFullSession: boolean;
  passedRounds: number;
  accuracyPct: number;
  codingCleared: number;
  codingTotal: number;
  activeProofsCleared: number;
  peakStreak: number;
  peakDepth: number;
  peakDepthLabel: string;
  avgElapsedSec: number;
  missedItems: CampRoundOutcome[];
  verdictHeadline: string;
}

interface ConceptAxis {
  lessonId: number;
  shortName: string;
  skill: Exclude<DrillSkillFocus, 'auto'>;
}

/**
 * The 8 foundational Rust concepts (Reference Ch. 8 & 10) whose combinations
 * form an unbounded frontier of edge cases across sessions.
 */
const CONCEPT_AXES: readonly ConceptAxis[] = [
  { lessonId: 1, shortName: 'bool & shadowing', skill: 'mutability-shadowing' },
  { lessonId: 2, shortName: 'integer width & float edge values', skill: 'numeric-overflow-casts' },
  { lessonId: 3, shortName: 'Unicode scalar char semantics', skill: 'unicode-scalars' },
  { lessonId: 4, shortName: 'tuple shapes & unit ()', skill: 'tuple-shape-unit' },
  { lessonId: 5, shortName: 'fixed [T; N] arrays & usize bounds', skill: 'array-types-bounds' },
  { lessonId: 6, shortName: 'explicit as cast rules & truncation', skill: 'numeric-overflow-casts' },
  { lessonId: 7, shortName: 'comparison ordering, NaN & non-chaining', skill: 'operators-precedence-logic' },
  { lessonId: 8, shortName: 'short-circuit &&/|| vs eager bitwise &/|/^', skill: 'operators-precedence-logic' },
];

/**
 * Orthogonal semantic edge mechanisms crossed with subsets of the 8 lessons
 * so every session probes fresh territory along the infinite frontier.
 */
const EDGE_PRESSURE_ANGLES: readonly string[] = [
  'type-changing shadowing across re-declarations without mut',
  'two’s-complement truncation and sign-extension through chained `as` casts',
  'E0604 `u8 as char` vs forbidden `u32 as char` and `char as u32` round-trips',
  'float-to-integer saturating `as` casts with `NaN`, `INFINITY`, and negative boundaries',
  '1-element tuple `(T,)` vs parenthesized `(T)` and trailing-semicolon unit `()` types',
  'compile-time `[T; N]` length invariance paired with runtime `usize` indexing bounds',
  'lexicographic tuple/array comparison and IEEE 754 `NaN != NaN` total-order breaks',
  'short-circuit `&&`/`||` guards vs eager bitwise `&`/`|`/`^` evaluation and precedence',
  'nested compound destructuring (`((a, mut b), [c, d])`) with selective `mut` bindings',
  'integer literal type inference defaults (`i32`/`f64`) colliding with explicit annotations',
  'bitwise `&`/`|`/`^` binding tighter than `==`/`<` (opposite of C precedence)',
  'compound zero-overhead boolean-to-`usize` indexing without `if` branches',
];

/**
 * 7-round multi-format interrogation circuit:
 * R1: Verdict Blitz (instinct check)
 * R2: Exact Recall (zero-choice stdout trace — presses R1 nuance deeper!)
 * R3: Bug Surgery (live rustc fix in editor)
 * R4: Spot Fault Line (clickable compiler triage)
 * R5: Defend Why (Socratic 1-2 sentence defense graded by AI with pushback)
 * R6: Constraint Code (live rustc writing from scratch across combined concepts)
 * R7: Frontier Capstone (Depth + 1 proof)
 */
const SESSION_CADENCE: readonly CampRoundKind[] = [
  'verdict-blitz',
  'exact-recall',
  'bug-surgery',
  'spot-fault',
  'explain-why',
  'write-scratch',
  'exact-recall',
];

const VALID_NUANCE_IDS = new Set<string>(CAMP_NUANCES.map((n) => n.id));

export function sanitizeCampFrontier(raw: unknown): CampFrontierProgress {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_CAMP_FRONTIER };
  const obj = raw as Record<string, unknown>;
  const frontierDepth =
    typeof obj.frontierDepth === 'number' &&
    Number.isFinite(obj.frontierDepth) &&
    obj.frontierDepth >= 1
      ? Math.floor(obj.frontierDepth)
      : 1;
  const sessionsCompleted =
    typeof obj.sessionsCompleted === 'number' &&
    Number.isFinite(obj.sessionsCompleted) &&
    obj.sessionsCompleted >= 0
      ? Math.floor(obj.sessionsCompleted)
      : 0;
  const totalRoundsCleared =
    typeof obj.totalRoundsCleared === 'number' &&
    Number.isFinite(obj.totalRoundsCleared) &&
    obj.totalRoundsCleared >= 0
      ? Math.floor(obj.totalRoundsCleared)
      : 0;
  const bestDepthCleared =
    typeof obj.bestDepthCleared === 'number' &&
    Number.isFinite(obj.bestDepthCleared) &&
    obj.bestDepthCleared >= 0
      ? Math.floor(obj.bestDepthCleared)
      : 0;
  const provenNuances = Array.isArray(obj.provenNuances)
    ? Array.from(
        new Set(
          obj.provenNuances.filter(
            (id): id is string => typeof id === 'string' && VALID_NUANCE_IDS.has(id)
          )
        )
      )
    : [];
  const provenSet = new Set(provenNuances);
  const shakyNuances = Array.isArray(obj.shakyNuances)
    ? Array.from(
        new Set(
          obj.shakyNuances.filter(
            (id): id is string =>
              typeof id === 'string' && VALID_NUANCE_IDS.has(id) && !provenSet.has(id)
          )
        )
      )
    : [];
  const recentComboSignatures = Array.isArray(obj.recentComboSignatures)
    ? obj.recentComboSignatures
        .filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
        .slice(-80)
    : [];
  const recentTitles = Array.isArray(obj.recentTitles)
    ? obj.recentTitles
        .filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
        .slice(-50)
    : [];

  return {
    frontierDepth,
    sessionsCompleted,
    totalRoundsCleared,
    bestDepthCleared,
    provenNuances,
    shakyNuances,
    recentComboSignatures,
    recentTitles,
  };
}

export function loadCampFrontier(): CampFrontierProgress {
  if (typeof window === 'undefined') return { ...DEFAULT_CAMP_FRONTIER };
  try {
    const raw = window.localStorage.getItem(CAMP_FRONTIER_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_CAMP_FRONTIER };
    return sanitizeCampFrontier(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_CAMP_FRONTIER };
  }
}

export function persistCampFrontier(progress: CampFrontierProgress): void {
  if (typeof window === 'undefined') return;
  try {
    const clean = sanitizeCampFrontier(progress);
    window.localStorage.setItem(CAMP_FRONTIER_STORAGE_KEY, JSON.stringify(clean));
  } catch {
    // ignore storage quota failures
  }
}

export function getDepthTitle(depth: number): string {
  if (depth <= 1) return 'Foundations';
  if (depth === 2) return 'Edge Traps';
  if (depth === 3) return 'Cross-Concept';
  if (depth === 4) return 'Spec Pressure';
  return `Deep Edge · D${depth}`;
}

export function getCampRoundLabel(kind: CampRoundKind): string {
  switch (kind) {
    case 'verdict-blitz':
      return 'Verdict Blitz';
    case 'exact-recall':
      return 'Exact Recall';
    case 'spot-fault':
      return 'Spot the Fault';
    case 'explain-why':
      return 'Defend Why';
    case 'bug-surgery':
      return 'Bug Surgery';
    case 'write-scratch':
      return 'Constraint Code';
  }
}

export function getCampRoundDurationSec(kind: CampRoundKind, depth: number): number {
  const pressureStep = Math.max(0, Math.min(6, depth - 1));
  switch (kind) {
    case 'verdict-blitz':
      return Math.max(14, 24 - pressureStep * 2);
    case 'exact-recall':
      return Math.max(24, 40 - pressureStep * 3);
    case 'spot-fault':
      return Math.max(20, 34 - pressureStep * 2);
    case 'explain-why':
      return Math.max(38, 56 - pressureStep * 3);
    case 'bug-surgery':
      return Math.max(70, 120 - pressureStep * 10);
    case 'write-scratch':
      return Math.max(110, 175 - pressureStep * 12);
  }
}

/**
 * Deterministic comparator for Exact Recall stdout answers:
 * - Normalizes CRLF/LF and trims outer whitespace
 * - Tolerates harmless spacing right after commas inside tuples/arrays (`(3,14)` == `(3, 14)`)
 * - Preserves strict fidelity on values, signs, booleans, quotes, and 1-tuple trailing commas `(true,)`
 */
export function normalizeExactRecallValue(raw: string): string {
  return raw
    .replace(/\r\n/g, '\n')
    .trim()
    .split('\n')
    .map((line) =>
      line
        .trim()
        .replace(/\s+/g, ' ')
        .replace(/,\s+/g, ',')
        .replace(/\(\s+/g, '(')
        .replace(/\s+\)/g, ')')
        .replace(/\[\s+/g, '[')
        .replace(/\s+\]/g, ']')
    )
    .join('\n');
}

export function evaluateExactRecallAnswer(
  userInput: string,
  expectedStdout: string,
  acceptableAnswers?: readonly string[]
): { passed: boolean; normalizedUser: string; normalizedExpected: string } {
  const normalizedUser = normalizeExactRecallValue(userInput);
  const normalizedExpected = normalizeExactRecallValue(expectedStdout);
  if (!normalizedUser) {
    return { passed: false, normalizedUser, normalizedExpected };
  }
  if (normalizedUser === normalizedExpected) {
    return { passed: true, normalizedUser, normalizedExpected };
  }
  if (acceptableAnswers && acceptableAnswers.length > 0) {
    const matched = acceptableAnswers.some(
      (alt) => normalizeExactRecallValue(alt) === normalizedUser
    );
    if (matched) {
      return { passed: true, normalizedUser, normalizedExpected };
    }
  }
  return { passed: false, normalizedUser, normalizedExpected };
}

/**
 * Selects the highest-priority Rust Reference nuance the Examiner currently WANTS
 * to interrogate: shaky nuances first, then nuances matching weak/MC-capped skills,
 * then unproven nuances in curriculum order.
 */
export function selectPriorityNuance(params: {
  frontier: CampFrontierProgress;
  weakestSkill?: Exclude<DrillSkillFocus, 'auto'> | null;
  mcCappedSkills?: readonly Exclude<DrillSkillFocus, 'auto'>[];
  excludeNuanceIds?: readonly string[];
  seed?: number;
}): CampNuanceSpec {
  const {
    frontier,
    weakestSkill = null,
    mcCappedSkills = [],
    excludeNuanceIds = [],
    seed = 0,
  } = params;
  const exclude = new Set(excludeNuanceIds);

  // 1. Shaky nuances (previously missed in camp and not yet proven)
  for (const id of frontier.shakyNuances) {
    if (!exclude.has(id) && CAMP_NUANCE_BY_ID[id]) {
      return CAMP_NUANCE_BY_ID[id];
    }
  }

  const proven = new Set(frontier.provenNuances);
  const unproven = CAMP_NUANCES.filter((n) => !proven.has(n.id) && !exclude.has(n.id));

  // 2. Unproven nuance matching MC-capped skill (needs non-MC proof)
  if (mcCappedSkills.length > 0) {
    const capSet = new Set(mcCappedSkills);
    const hit = unproven.find((n) => capSet.has(n.skillFocus));
    if (hit) return hit;
  }

  // 3. Unproven nuance matching weakest skill
  if (weakestSkill) {
    const hit = unproven.find((n) => n.skillFocus === weakestSkill);
    if (hit) return hit;
  }

  // 4. Any unproven nuance
  if (unproven.length > 0) {
    return unproven[seed % unproven.length];
  }

  // 5. All 12 nuances proven — rotate through full set to keep testing deeper combinations
  const available = CAMP_NUANCES.filter((n) => !exclude.has(n.id));
  const pool = available.length > 0 ? available : CAMP_NUANCES;
  return pool[seed % pool.length];
}

/**
 * Dynamically synthesizes a fresh 2- to 4-concept combination across the 8 lessons
 * crossed with an orthogonal edge-pressure mechanism, avoiding repeats both within
 * the current session and across prior sessions.
 */
export function synthesizeCombinatorialEdge(params: {
  roundIndex: number;
  depth: number;
  anchorSkill: Exclude<DrillSkillFocus, 'auto'>;
  usedSignatures?: readonly string[];
}): {
  lessonIds: number[];
  skillFocus: Exclude<DrillSkillFocus, 'auto'>;
  theme: string;
  signature: string;
} {
  const { roundIndex, depth, anchorSkill, usedSignatures = [] } = params;
  const usedSet = new Set(usedSignatures);
  const validAxes = CONCEPT_AXES.filter((a) => VALID_LESSON_IDS.has(a.lessonId));
  const targetCount = depth >= 5 ? 4 : depth >= 3 ? 3 : 2;
  const clampedCount = Math.min(targetCount, validAxes.length);

  const anchorLessons = SKILL_FOCUS_META[anchorSkill]?.lessons ?? [1];
  const anchorLessonId = anchorLessons[(roundIndex + depth) % anchorLessons.length] ?? 1;

  for (let attempt = 0; attempt < 32; attempt++) {
    const seed = roundIndex * 7 + depth * 13 + attempt * 5;
    const picked = new Set<number>();

    if (VALID_LESSON_IDS.has(anchorLessonId)) {
      picked.add(anchorLessonId);
    }

    const stride = attempt % 2 === 0 ? 3 : 5;
    let cursor = (seed + attempt) % validAxes.length;
    while (picked.size < clampedCount) {
      picked.add(validAxes[cursor].lessonId);
      cursor = (cursor + stride) % validAxes.length;
    }

    const lessonIds = [...picked].sort((a, b) => a - b);
    const angleIdx =
      (seed + lessonIds.reduce((acc, id) => acc + id, 0)) % EDGE_PRESSURE_ANGLES.length;
    const angle = EDGE_PRESSURE_ANGLES[angleIdx];
    const signature = `L${lessonIds.join('+')}:A${angleIdx}`;

    if (!usedSet.has(signature) || attempt === 31) {
      const names = lessonIds
        .map((id) => validAxes.find((a) => a.lessonId === id)?.shortName)
        .filter(Boolean)
        .join(' + ');
      return {
        lessonIds,
        skillFocus: anchorSkill,
        theme: `${names} — focusing on ${angle}`,
        signature,
      };
    }
  }

  return {
    lessonIds: [1, 6, 8],
    skillFocus: anchorSkill,
    theme: EDGE_PRESSURE_ANGLES[0],
    signature: `L1+6+8:A0`,
  };
}

/**
 * Computes readiness, Examiner opening want, and effective starting Frontier Depth.
 */
export function computeCampReadiness(params: {
  stats: MasteryStats;
  frontier?: CampFrontierProgress;
  completedLessons?: readonly number[];
  errorCountsByLesson?: Record<number, Record<string, number>>;
  allQuestions?: readonly PredictQuestion[];
  now?: number;
}): CampReadinessSummary {
  const {
    stats,
    frontier = DEFAULT_CAMP_FRONTIER,
    completedLessons = [],
    now = Date.now(),
  } = params;
  const scored = NON_AUTO_SKILL_KEYS.map((skill) => {
    const entry = stats.bySkill[skill];
    const score = computeSkillMasteryScore(entry, now);
    return { skill, score };
  });

  const practiced = scored.filter((item) => item.score.samples > 0);
  const overallMasteryPct =
    practiced.length > 0
      ? Math.round(
          practiced.reduce((sum, item) => sum + item.score.effectivePct, 0) /
            NON_AUTO_SKILL_KEYS.length
        )
      : 0;

  const sortedPracticed = [...practiced].sort(
    (a, b) => a.score.effectivePct - b.score.effectivePct
  );
  const weakest = sortedPracticed[0] ?? null;
  const mcCappedSkills = practiced
    .filter((item) => item.score.cappedByMcOnly)
    .map((item) => item.skill);
  const dueReviewsCount = practiced.filter((item) => item.score.isStaleReviewDue).length;
  const missedQueueCount = stats.missedQuestionIds.length;

  let baselineDepth = 1;
  if (practiced.length >= 4 && overallMasteryPct >= 75 && missedQueueCount === 0) {
    baselineDepth = 3;
  } else if (
    practiced.length >= 2 &&
    (overallMasteryPct >= 45 || completedLessons.length >= 4)
  ) {
    baselineDepth = 2;
  }

  const startingDepth = Math.max(frontier.frontierDepth, baselineDepth);
  const nextTargetNuance = selectPriorityNuance({
    frontier,
    weakestSkill: weakest?.skill ?? null,
    mcCappedSkills,
    seed: frontier.sessionsCompleted,
  });

  let examinerOpeningWant = `First target: prove ${nextTargetNuance.shortLabel} without relying on multiple-choice guesses.`;
  if (frontier.shakyNuances.length > 0) {
    examinerOpeningWant = `Unresolved crack: ${nextTargetNuance.shortLabel} failed last session — pressing it across formats right away.`;
  } else if (mcCappedSkills.length > 0) {
    const meta = SKILL_FOCUS_META[mcCappedSkills[0]];
    examinerOpeningWant = `${meta.shortLabel} is capped at 85% from MC — demanding exact recall and live rustc code to verify real understanding.`;
  } else if (frontier.provenNuances.length >= CAMP_NUANCES.length) {
    examinerOpeningWant = `All ${CAMP_NUANCES.length} core nuances verified — escalating into Depth ${startingDepth} multi-concept collisions.`;
  }

  let headline = `${CAMP_SESSION_ROUNDS} timed rounds across 6 formats: compiler verdict calls, zero-choice output recall, fault-line triage, why-defenses, and live rustc coding.`;
  if (frontier.shakyNuances.length > 0) {
    headline = `${frontier.shakyNuances.length} shaky nuance${frontier.shakyNuances.length === 1 ? '' : 's'} exposed — this circuit locks onto your gaps across multiple formats before testing Depth ${startingDepth + 1}.`;
  } else if (missedQueueCount > 0) {
    headline = `${missedQueueCount} missed rule${missedQueueCount === 1 ? '' : 's'} queued — opening with rapid interrogation before live rustc proof and Depth ${startingDepth + 1} pressure.`;
  }

  return {
    overallMasteryPct,
    practicedSkillsCount: practiced.length,
    weakestSkill: weakest?.skill ?? null,
    weakestSkillLabel: weakest ? SKILL_FOCUS_META[weakest.skill].shortLabel : null,
    weakestSkillPct: weakest ? weakest.score.effectivePct : null,
    mcCappedSkills,
    dueReviewsCount,
    missedQueueCount,
    provenNuancesCount: frontier.provenNuances.length,
    totalNuancesCount: CAMP_NUANCES.length,
    shakyNuancesCount: frontier.shakyNuances.length,
    nextTargetNuance,
    startingDepth,
    depthLabel: getDepthTitle(startingDepth),
    headline,
    examinerOpeningWant,
  };
}

export function createInitialCampSession(
  startingDepth = 1,
  frontier: CampFrontierProgress = DEFAULT_CAMP_FRONTIER
): CampSessionState {
  const safeStart = Math.max(1, Math.floor(startingDepth));
  return {
    totalRounds: CAMP_SESSION_ROUNDS,
    startingDepth: safeStart,
    roundIndex: 0,
    streak: 0,
    peakStreak: 0,
    depth: safeStart,
    peakDepth: safeStart,
    usedChallengeIds: [],
    usedTitles: [...frontier.recentTitles],
    usedComboSignatures: [...frontier.recentComboSignatures],
    lockedNuanceId: null,
    unverifiedPassNuanceId: null,
    recentMissedSkill: null,
    recentMissedLessonIds: [],
    outcomes: [],
  };
}

function getCuratedPoolForFormat(
  format: CampInteractiveFormat
): readonly CampInteractiveChallenge[] {
  switch (format) {
    case 'verdict-blitz':
      return CURATED_VERDICT_BLITZ;
    case 'exact-recall':
      return CURATED_EXACT_RECALL;
    case 'spot-fault':
      return CURATED_SPOT_FAULT;
    case 'explain-why':
      return CURATED_EXPLAIN_WHY;
  }
}

export function pickFallbackCampChallenge(params: {
  format: CampInteractiveFormat;
  nuanceId: string;
  skillFocus: Exclude<DrillSkillFocus, 'auto'>;
  lessonIds: readonly number[];
  usedChallengeIds: readonly string[];
}): CampInteractiveChallenge {
  const { format, nuanceId, skillFocus, lessonIds, usedChallengeIds } = params;
  const pool = getCuratedPoolForFormat(format);
  const usedSet = new Set(usedChallengeIds);
  const unused = pool.filter((item) => !usedSet.has(item.id));
  const candidates = unused.length > 0 ? unused : pool;

  const byNuance = candidates.find((c) => c.nuanceId === nuanceId);
  if (byNuance) return byNuance;

  const bySkill = candidates.find((c) => c.skillFocus === skillFocus);
  if (bySkill) return bySkill;

  const lessonSet = new Set(lessonIds);
  const byLesson = candidates.find((c) => c.lessons.some((l) => lessonSet.has(l)));
  if (byLesson) return byLesson;

  return candidates[0];
}

function resolveRoundKind(
  state: CampSessionState,
  mcCappedSkills: readonly Exclude<DrillSkillFocus, 'auto'>[]
): CampRoundKind {
  const idx = state.roundIndex;

  // Capstone (R7): if learner missed an earlier coding round or has MC-capped skills, make Capstone live code!
  if (idx === state.totalRounds - 1) {
    const codingPassed = state.outcomes.filter(
      (o) => isCodingCampKind(o.kind) && o.passed
    ).length;
    if (codingPassed < 2 || mcCappedSkills.length > 0) {
      return 'write-scratch';
    }
    return 'exact-recall';
  }

  return SESSION_CADENCE[idx % SESSION_CADENCE.length];
}

/**
 * Plans the next round of the 7-round Interrogation Circuit:
 * - Rotates all 6 formats (`verdict-blitz`, `exact-recall`, `bug-surgery`,
 *   `spot-fault`, `explain-why`, `write-scratch`, plus Depth+1 Capstone).
 * - Actively presses missed nuances on the very next round through a DIFFERENT format.
 * - Escalates unproven recognition passes (`verdict-blitz`) into zero-choice `exact-recall`.
 * - Synthesizes unbounded multi-concept combinations across all 8 concepts.
 */
export function planNextCampRound(
  state: CampSessionState,
  context: {
    stats: MasteryStats;
    frontier?: CampFrontierProgress;
    activeLessonId: number;
    completedLessons?: readonly number[];
    errorCountsByLesson?: Record<number, Record<string, number>>;
    allQuestions: readonly PredictQuestion[];
    now?: number;
  }
): CampRoundPlan {
  const {
    stats,
    frontier = DEFAULT_CAMP_FRONTIER,
    activeLessonId,
    completedLessons = [],
    errorCountsByLesson = {},
    allQuestions,
    now = Date.now(),
  } = context;

  const readiness = computeCampReadiness({
    stats,
    frontier,
    completedLessons,
    errorCountsByLesson,
    allQuestions,
    now,
  });

  const roundNumber = state.roundIndex + 1;
  const isCapstone = roundNumber === state.totalRounds;
  const kind = resolveRoundKind(state, readiness.mcCappedSkills);
  const isCodingRound = isCodingCampKind(kind);
  const effectiveDepth = isCapstone ? Math.max(state.depth, state.startingDepth + 1) : state.depth;
  const durationSec = getCampRoundDurationSec(kind, effectiveDepth);
  const depthTitle = getDepthTitle(effectiveDepth);

  const adaptive = computeAdaptiveProblemTarget({
    stats,
    activeLessonId,
    completedLessons,
    errorCountsByLesson,
    allQuestions,
    now,
  });

  const recentlyTestedNuances = state.outcomes
    .map((o) => o.nuanceId)
    .filter((id): id is string => Boolean(id));

  let chosenNuance = selectPriorityNuance({
    frontier,
    weakestSkill: readiness.weakestSkill,
    mcCappedSkills: readiness.mcCappedSkills,
    excludeNuanceIds: recentlyTestedNuances,
    seed: state.roundIndex + frontier.sessionsCompleted * CAMP_SESSION_ROUNDS,
  });

  let lessonIds = chosenNuance.lessons;
  let skillFocus: Exclude<DrillSkillFocus, 'auto'> = chosenNuance.skillFocus;
  let difficulty: DrillDifficulty =
    effectiveDepth >= 3 || kind === 'explain-why' || isCapstone
      ? 'spec-deep-dive'
      : effectiveDepth >= 2 || kind === 'exact-recall'
        ? 'edge-case'
        : adaptive.config.difficulty;
  let targetMisconception = chosenNuance.invariant;
  let examinerIntent = '';
  let rationale = '';
  let combinationSignature = `N:${chosenNuance.id}:${kind}:D${effectiveDepth}`;

  // Priority 1: Lock-on press after a miss on the previous round!
  if (!isCapstone && state.lockedNuanceId && CAMP_NUANCE_BY_ID[state.lockedNuanceId]) {
    chosenNuance = CAMP_NUANCE_BY_ID[state.lockedNuanceId];
    lessonIds =
      state.recentMissedLessonIds.length > 0
        ? state.recentMissedLessonIds.slice(0, 3)
        : chosenNuance.lessons;
    skillFocus = chosenNuance.skillFocus;
    difficulty = effectiveDepth >= 3 ? 'spec-deep-dive' : 'edge-case';
    targetMisconception = `Lock-on press after miss: prove ${chosenNuance.label} via ${getCampRoundLabel(kind)}`;
    examinerIntent = `Pressing your miss on ${chosenNuance.shortLabel} — prove it via ${getCampRoundLabel(kind)} now.`;
    rationale = examinerIntent;
    combinationSignature = `lock:${chosenNuance.id}:${kind}:R${roundNumber}`;
  } else if (
    // Priority 2: Escalate a quick Verdict Blitz pass into zero-choice Exact Recall to ensure they didn't guess
    !isCapstone &&
    kind === 'exact-recall' &&
    state.unverifiedPassNuanceId &&
    CAMP_NUANCE_BY_ID[state.unverifiedPassNuanceId]
  ) {
    chosenNuance = CAMP_NUANCE_BY_ID[state.unverifiedPassNuanceId];
    lessonIds = chosenNuance.lessons;
    skillFocus = chosenNuance.skillFocus;
    difficulty = effectiveDepth >= 2 ? 'spec-deep-dive' : 'edge-case';
    targetMisconception = `Verify zero-guess understanding of ${chosenNuance.label} by tracing exact stdout`;
    examinerIntent = `You called the verdict on ${chosenNuance.shortLabel} — now trace exact stdout with zero choices.`;
    rationale = examinerIntent;
    combinationSignature = `verify:${chosenNuance.id}:exact-recall:R${roundNumber}`;
  } else if (isCodingRound && readiness.mcCappedSkills.length > 0 && !isCapstone) {
    // Priority 3: Break MC-only ceiling with live rustc code
    skillFocus = readiness.mcCappedSkills[0];
    const skillMeta = SKILL_FOCUS_META[skillFocus];
    const matchedNuance =
      CAMP_NUANCES.find((n) => n.skillFocus === skillFocus) ?? chosenNuance;
    chosenNuance = matchedNuance;
    lessonIds = skillMeta.lessons.slice(0, 2);
    difficulty = effectiveDepth >= 3 ? 'spec-deep-dive' : 'edge-case';
    targetMisconception = `Break the 85% MC cap on ${skillMeta.label} (${chosenNuance.invariant}) in verified rustc code`;
    examinerIntent = `${skillMeta.shortLabel} is capped at 85% without code — prove ${chosenNuance.shortLabel} in live rustc.`;
    rationale = examinerIntent;
    combinationSignature = `mccap:${skillFocus}:${kind}:R${roundNumber}`;
  } else if (isCapstone || effectiveDepth >= 2 || kind === 'write-scratch') {
    // Priority 4: Multi-concept combinatorial edge synthesis across the 8 lessons
    const anchorSkill =
      effectiveDepth >= 2
        ? (NON_AUTO_SKILL_KEYS[
            (state.roundIndex + effectiveDepth + frontier.sessionsCompleted) %
              NON_AUTO_SKILL_KEYS.length
          ] ?? skillFocus)
        : skillFocus;
    const combo = synthesizeCombinatorialEdge({
      roundIndex: state.roundIndex + frontier.sessionsCompleted * CAMP_SESSION_ROUNDS,
      depth: effectiveDepth,
      anchorSkill,
      usedSignatures: state.usedComboSignatures,
    });
    lessonIds = combo.lessonIds;
    skillFocus = combo.skillFocus;
    if (chosenNuance.skillFocus !== skillFocus) {
      const alignedNuance = CAMP_NUANCES.find(
        (n) => n.skillFocus === skillFocus && !recentlyTestedNuances.includes(n.id)
      ) ?? CAMP_NUANCES.find((n) => n.skillFocus === skillFocus);
      if (alignedNuance) {
        chosenNuance = alignedNuance;
      }
    }
    difficulty = isCapstone || effectiveDepth >= 3 ? 'spec-deep-dive' : 'edge-case';
    targetMisconception = `${isCapstone ? `Frontier Depth ${effectiveDepth} capstone` : `Depth ${effectiveDepth} multi-concept edge`} (L${lessonIds.join('+L')}): ${combo.theme}`;
    examinerIntent = isCapstone
      ? `Depth ${effectiveDepth} promotion gate (L${lessonIds.join('+L')}): prove cross-concept mastery under pressure.`
      : `Stress-testing L${lessonIds.join('+L')} collision via ${getCampRoundLabel(kind)}.`;
    rationale = `${isCapstone ? 'Capstone' : 'Edge combo'} (L${lessonIds.join('+L')}): ${combo.theme}`;
    combinationSignature = combo.signature;
  } else {
    // Priority 5: Depth 1 targeted nuance probe
    examinerIntent =
      kind === 'verdict-blitz'
        ? `Rapid check on ${chosenNuance.shortLabel} — call the compiler verdict cleanly.`
        : kind === 'spot-fault'
          ? `Pinpoint the exact faulting line for ${chosenNuance.shortLabel}.`
          : kind === 'explain-why'
            ? `No guessing — defend the exact rustc invariant behind ${chosenNuance.shortLabel}.`
            : `Prove ${chosenNuance.shortLabel} directly via ${getCampRoundLabel(kind)}.`;
    rationale = `${chosenNuance.shortLabel}: ${chosenNuance.invariant}`;
  }

  const drillConfig: DrillConfig = {
    lessonIds: lessonIds.length > 0 ? lessonIds : [activeLessonId],
    difficulty,
    skillFocus,
    targetMisconception,
  };

  const fallbackChallenge = isInteractiveCampKind(kind)
    ? pickFallbackCampChallenge({
        format: kind,
        nuanceId: chosenNuance.id,
        skillFocus,
        lessonIds: drillConfig.lessonIds,
        usedChallengeIds: state.usedChallengeIds,
      })
    : undefined;

  // Serve unused exact-nuance curated challenges at Depth 1-2 in 0ms; synthesize via AI when exhausted, missing, Depth >= 3, Capstone, or coding rounds
  const hasFreshExactCurated =
    Boolean(fallbackChallenge) &&
    fallbackChallenge!.nuanceId === chosenNuance.id &&
    !state.usedChallengeIds.includes(fallbackChallenge!.id);
  const preferAiConstruct =
    isCodingRound ||
    isCapstone ||
    effectiveDepth >= 3 ||
    !hasFreshExactCurated;

  const codingMode: 'fix-bug' | 'scratch-challenge' | undefined =
    kind === 'bug-surgery'
      ? 'fix-bug'
      : kind === 'write-scratch'
        ? 'scratch-challenge'
        : undefined;

  const fallbackCodingDrill = codingMode
    ? pickFallbackCodingDrill({
        mode: codingMode,
        nuanceId: chosenNuance.id,
        skillFocus,
        usedTitles: state.usedTitles,
      })
    : undefined;

  return {
    roundNumber,
    totalRounds: state.totalRounds,
    kind,
    label: isCapstone
      ? isCodingRound
        ? 'Capstone Code'
        : 'Capstone Trace'
      : getCampRoundLabel(kind),
    depth: effectiveDepth,
    depthTitle,
    durationSec,
    drillConfig,
    nuanceId: chosenNuance.id,
    nuanceLabel: chosenNuance.shortLabel,
    examinerIntent,
    rationale,
    combinationSignature,
    preferAiConstruct,
    isCapstone,
    codingMode,
    fallbackChallenge,
    fallbackCodingDrill,
  };
}

/**
 * Transitions the session after a completed round:
 * - On miss: locks `lockedNuanceId` so the next round presses that exact nuance in a different format!
 * - On Verdict Blitz pass: sets `unverifiedPassNuanceId` so Exact Recall can press it without choices!
 * - On active proof pass (`exact-recall`, `spot-fault`, `explain-why`, coding): clears the lock!
 */
export function advanceCampAfterRound(
  state: CampSessionState,
  outcome: CampRoundOutcome,
  extra?: {
    challengeId?: string;
    questionId?: string;
    drillTitle?: string;
    combinationSignature?: string;
  }
): { nextState: CampSessionState; isComplete: boolean } {
  const nextStreak = outcome.passed ? state.streak + 1 : 0;
  const nextPeakStreak = Math.max(state.peakStreak, nextStreak);

  let nextDepth = state.depth;
  if (outcome.passed) {
    if (
      nextStreak >= 2 ||
      outcome.kind === 'write-scratch' ||
      outcome.kind === 'explain-why'
    ) {
      nextDepth = state.depth + 1;
    }
  } else {
    nextDepth = Math.max(1, state.depth - 1);
  }

  const idToTrack = extra?.challengeId ?? extra?.questionId;
  const nextUsedChallenges =
    idToTrack && !state.usedChallengeIds.includes(idToTrack)
      ? [...state.usedChallengeIds, idToTrack]
      : state.usedChallengeIds;

  const titleToRemember = extra?.drillTitle ?? outcome.title;
  const nextUsedTitles =
    titleToRemember && !state.usedTitles.includes(titleToRemember)
      ? [...state.usedTitles, titleToRemember].slice(-50)
      : state.usedTitles;

  const nextUsedCombos =
    extra?.combinationSignature &&
    !state.usedComboSignatures.includes(extra.combinationSignature)
      ? [...state.usedComboSignatures, extra.combinationSignature].slice(-80)
      : state.usedComboSignatures;

  const activeProof = isActiveProofKind(outcome.kind);

  const nextLockedNuanceId = !outcome.passed
    ? outcome.nuanceId ?? state.lockedNuanceId
    : activeProof
      ? null
      : state.lockedNuanceId;

  const nextUnverifiedPassNuanceId =
    outcome.passed && outcome.kind === 'verdict-blitz' && outcome.nuanceId
      ? outcome.nuanceId
      : outcome.kind === 'exact-recall' || !outcome.passed
        ? null
        : state.unverifiedPassNuanceId;

  const nextState: CampSessionState = {
    ...state,
    roundIndex: state.roundIndex + 1,
    streak: nextStreak,
    peakStreak: nextPeakStreak,
    depth: nextDepth,
    peakDepth: Math.max(state.peakDepth, nextDepth),
    usedChallengeIds: nextUsedChallenges,
    usedTitles: nextUsedTitles,
    usedComboSignatures: nextUsedCombos,
    lockedNuanceId: nextLockedNuanceId,
    unverifiedPassNuanceId: nextUnverifiedPassNuanceId,
    recentMissedSkill: !outcome.passed
      ? outcome.skillFocus
      : activeProof
        ? null
        : state.recentMissedSkill,
    recentMissedLessonIds: !outcome.passed
      ? outcome.lessonIds
      : activeProof
        ? []
        : state.recentMissedLessonIds,
    outcomes: [...state.outcomes, outcome],
  };

  const isComplete = nextState.outcomes.length >= state.totalRounds;
  return { nextState, isComplete };
}

export function buildCampDebrief(state: CampSessionState): CampDebriefSummary {
  const outcomes = state.outcomes;
  const totalRounds = outcomes.length;
  const completedFullSession = totalRounds >= state.totalRounds;
  const passedRounds = outcomes.filter((o) => o.passed).length;
  const accuracyPct = totalRounds > 0 ? Math.round((passedRounds / totalRounds) * 100) : 0;

  const codingOutcomes = outcomes.filter((o) => isCodingCampKind(o.kind));
  const codingTotal = codingOutcomes.length;
  const codingCleared = codingOutcomes.filter((o) => o.passed).length;
  const activeProofsCleared = outcomes.filter(
    (o) => isActiveProofKind(o.kind) && o.passed
  ).length;

  const avgElapsedSec =
    totalRounds > 0
      ? Math.round(outcomes.reduce((sum, o) => sum + o.elapsedSec, 0) / totalRounds)
      : 0;

  const missedItems = outcomes.filter((o) => !o.passed);
  const peakDepthLabel = getDepthTitle(state.peakDepth);

  let verdictHeadline = 'Session Complete';
  if (totalRounds === 0 || !completedFullSession) {
    verdictHeadline = 'Session Ended Early';
  } else if (accuracyPct === 100 && codingCleared === codingTotal) {
    verdictHeadline = 'Flawless Proof — Frontier Pushed';
  } else if (passedRounds >= 5 && codingCleared >= 2) {
    verdictHeadline = 'Frontier Pushed Under Pressure';
  } else if (passedRounds >= 4) {
    verdictHeadline = 'Frontier Held — Sharpen Exposed Edges';
  } else {
    verdictHeadline = 'Cracks Exposed — Press & Rebuild';
  }

  return {
    totalRounds,
    plannedRounds: state.totalRounds,
    completedFullSession,
    passedRounds,
    accuracyPct,
    codingCleared,
    codingTotal,
    activeProofsCleared,
    peakStreak: state.peakStreak,
    peakDepth: state.peakDepth,
    peakDepthLabel,
    avgElapsedSec,
    missedItems,
    verdictHeadline,
  };
}

/**
 * Evaluates a finished (or ended-early) 7-round session against persistent Frontier Depth
 * AND updates the Examiner's Nuance Ledger:
 * - Only active non-recognition proofs (`exact-recall`, `spot-fault`, `explain-why`,
 *   `bug-surgery`, `write-scratch`) can promote a nuance to `provenNuances`.
 * - Any miss adds the nuance to `shakyNuances` (and revokes `provenNuances` until re-proven).
 * - Clearing >= 5/7 rounds with >= 2 coding proofs advances `frontierDepth` without cap.
 */
export function applyCampSessionToFrontier(
  frontier: CampFrontierProgress,
  session: CampSessionState
): CampFrontierTransition {
  const debrief = buildCampDebrief(session);
  const previousDepth = Math.max(frontier.frontierDepth, session.startingDepth);

  let delta: 'advanced' | 'held' | 'recalibrated' = 'held';
  let nextDepth = previousDepth;

  if (debrief.completedFullSession) {
    if (debrief.passedRounds >= 5 && debrief.codingCleared >= 2) {
      delta = 'advanced';
      nextDepth = previousDepth + 1;
    } else if (debrief.passedRounds < 3 && previousDepth > 1) {
      delta = 'recalibrated';
      nextDepth = previousDepth - 1;
    }
  }

  const provenSet = new Set(frontier.provenNuances);
  const shakySet = new Set(frontier.shakyNuances);
  const newlyProvenNuances: string[] = [];
  const exposedNuances: string[] = [];

  for (const outcome of session.outcomes) {
    if (!outcome.nuanceId || !VALID_NUANCE_IDS.has(outcome.nuanceId)) continue;
    if (outcome.passed && isActiveProofKind(outcome.kind)) {
      if (!provenSet.has(outcome.nuanceId)) {
        newlyProvenNuances.push(outcome.nuanceId);
      }
      provenSet.add(outcome.nuanceId);
      shakySet.delete(outcome.nuanceId);
    } else if (!outcome.passed) {
      provenSet.delete(outcome.nuanceId);
      shakySet.add(outcome.nuanceId);
      if (!exposedNuances.includes(outcome.nuanceId)) {
        exposedNuances.push(outcome.nuanceId);
      }
    }
  }

  const mergedCombos = Array.from(
    new Set([...frontier.recentComboSignatures, ...session.usedComboSignatures])
  ).slice(-80);
  const mergedTitles = Array.from(
    new Set([...frontier.recentTitles, ...session.usedTitles])
  ).slice(-50);

  const nextFrontier: CampFrontierProgress = {
    frontierDepth: nextDepth,
    sessionsCompleted: frontier.sessionsCompleted + (debrief.completedFullSession ? 1 : 0),
    totalRoundsCleared: frontier.totalRoundsCleared + debrief.passedRounds,
    bestDepthCleared:
      delta === 'advanced'
        ? Math.max(frontier.bestDepthCleared, previousDepth)
        : frontier.bestDepthCleared,
    provenNuances: [...provenSet],
    shakyNuances: [...shakySet],
    recentComboSignatures: mergedCombos,
    recentTitles: mergedTitles,
  };

  let summaryLine = `Frontier held at Depth ${nextDepth} (${getDepthTitle(nextDepth)})`;
  if (delta === 'advanced') {
    summaryLine = `Frontier advanced: Depth ${previousDepth} → Depth ${nextDepth} (${getDepthTitle(nextDepth)})`;
  } else if (delta === 'recalibrated') {
    summaryLine = `Frontier recalibrated: Depth ${previousDepth} → Depth ${nextDepth} to seal exposed cracks`;
  } else if (!debrief.completedFullSession) {
    summaryLine = `Ended early (${debrief.totalRounds}/${debrief.plannedRounds}) — Frontier remains at Depth ${nextDepth}`;
  }

  return {
    nextFrontier,
    delta,
    previousDepth,
    nextDepth,
    newlyProvenNuances,
    exposedNuances,
    summaryLine,
  };
}

export function formatCampDifficultyBadge(difficulty: DrillDifficulty): string {
  return DIFFICULTY_META[difficulty]?.shortLabel ?? difficulty;
}
