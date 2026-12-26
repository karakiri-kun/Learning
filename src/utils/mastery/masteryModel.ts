import { LESSON_META_INDEX } from '../../data/lessonMetaIndex.ts';
import { DIFFICULTY_META, SKILL_FOCUS_META } from '../../data/mastery/metadata.ts';
import { normalizeRustCacheKey, simpleHash } from '../codeCacheKey.ts';
import { stripRustComments } from '../specGuard.ts';
import type {
  ActiveDrillContext,
  DrillDifficulty,
  DrillSkillFocus,
  MasteryStats,
  SkillMasteryEntry,
} from '../../types/workbench.ts';

export const DEFAULT_MASTERY_STATS: MasteryStats = {
  totalAnswered: 0,
  totalCorrect: 0,
  missedQuestionIds: [],
  bySkill: {},
  bestSprintPct: null,
  sprintsCompleted: 0,
  missedProgress: {},
  seenQuestionIds: [],
  passedQuestionIds: [],
  solvedDrillIds: [],
  drillPassHistory: [],
  cumulativeSprintHistory: [],
  taskMastery: {},
};

export const MISSED_CLEARANCE_TARGET = 2;
export const MISSED_INITIAL_COOLDOWN_MS = 10 * 60 * 1000;
export const MISSED_REVIEW_COOLDOWN_MS = 20 * 60 * 1000;
export const RECENT_OUTCOMES_WINDOW = 10;

// Bayesian skeptical prior for small-sample shrinkage (4-choice MC chance floor = 0.25)
export const BAYESIAN_PRIOR_WEIGHT = 2.0;
export const BAYESIAN_PRIOR_MEAN = 0.25;

// Mastery rigor ceilings
export const MC_ONLY_MASTERY_CAP = 85;
export const LOW_BREADTH_MASTERY_CAP = 88;
export const MIN_DISTINCT_ITEMS_FOR_FULL_MASTERY = 3;

// Stability-scaled forgetting curve constants (FSRS/SM-2 inspired)
const BASE_HALF_LIFE_DAYS = 7;
const MAX_HALF_LIFE_BONUS_DAYS = 28;
const MAX_HALF_LIFE_DAYS = 45;
const FORGETTING_RETENTION_FLOOR = 0.3;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

export const NON_AUTO_SKILL_KEYS: readonly Exclude<DrillSkillFocus, 'auto'>[] = (
  Object.keys(SKILL_FOCUS_META) as DrillSkillFocus[]
).filter((key): key is Exclude<DrillSkillFocus, 'auto'> => key !== 'auto');

export const DIFFICULTY_TIER_KEYS: readonly DrillDifficulty[] = Object.keys(
  DIFFICULTY_META
) as DrillDifficulty[];

export const VALID_SKILL_FOCUS_KEYS = new Set<Exclude<DrillSkillFocus, 'auto'>>(
  NON_AUTO_SKILL_KEYS
);

/**
 * Derived directly from `DEFAULT_LESSONS` (`LessonSpec.primarySkill`) so adding or
 * restructuring lessons can never silently fall out of sync with mastery attribution.
 */
export const LESSON_TO_PRIMARY_SKILL: Readonly<Record<number, Exclude<DrillSkillFocus, 'auto'>>> =
  Object.freeze(
    Object.fromEntries(LESSON_META_INDEX.map((lesson) => [lesson.id, lesson.primarySkill])) as Record<
      number,
      Exclude<DrillSkillFocus, 'auto'>
    >
  );

export type SkillMasteryTier =
  | 'untested'
  | 'building'
  | 'developing'
  | 'proficient'
  | 'mastered';

export interface SkillMasteryScore {
  /** Bayesian-shrunk, weighted, coding-coupled, and forgetting-decayed mastery percentage (0-100). */
  effectivePct: number;
  /** Non-decayed structural mastery percentage (0-100) before forgetting-curve time decay. */
  structuralEffectivePct: number;
  /** Raw lifetime correct/answered percentage (0-100). */
  lifetimePct: number;
  /** True when elapsed time since lastPracticedAt exceeds the skill's stability grace window. */
  isStaleReviewDue: boolean;
  drillsPassed: number;
  independentTasksPassed: number;
  distinctItemsPassed: number;
  samples: number;
  /** Stability-scaled forgetting half-life in days (7–45 days). */
  halfLifeDays: number;
  /** Stability-scaled grace period in days before forgetting decay begins (4–21 days). */
  graceDays: number;
  /** Active retention multiplier after forgetting decay (0.30–1.0). */
  retentionFactor: number;
  /** True when capped at 85% because no coding drill or independent guided task is verified yet. */
  cappedByMcOnly: boolean;
  /** True when capped below 90% because fewer than 3 distinct items have been passed. */
  cappedByLowBreadth: boolean;
  tier: SkillMasteryTier;
}

export function getPredictEvidenceWeight(
  difficulty: DrillDifficulty | undefined,
  modality: 'predict' | 'sprint' = 'predict'
): number {
  const base =
    difficulty === 'spec-deep-dive' ? 1.6 : difficulty === 'edge-case' ? 1.3 : 1.0;
  return modality === 'sprint' ? Math.round((base + 0.15) * 100) / 100 : base;
}

export function getDrillEvidenceWeight(
  mode: ActiveDrillContext['mode'],
  difficulty?: DrillDifficulty
): number {
  const base = mode === 'scratch-challenge' ? 2.0 : 1.7;
  const diffBonus =
    difficulty === 'spec-deep-dive' ? 0.2 : difficulty === 'edge-case' ? 0.1 : 0;
  return Math.round((base + diffBonus) * 100) / 100;
}

/**
 * Resolves the canonical skill key for a guided lesson task (`l1-t1` .. `l14-t3`) so
 * verified independent coding tasks couple directly into skill mastery.
 */
export function resolveTaskSkillFocus(
  taskId: string,
  lessonId?: number
): Exclude<DrillSkillFocus, 'auto'> | null {
  if (typeof lessonId === 'number' && LESSON_TO_PRIMARY_SKILL[lessonId]) {
    return LESSON_TO_PRIMARY_SKILL[lessonId];
  }
  const match = /^l(\d+)-/i.exec(taskId.trim());
  if (match) {
    const parsedLesson = Number.parseInt(match[1], 10);
    if (LESSON_TO_PRIMARY_SKILL[parsedLesson]) {
      return LESSON_TO_PRIMARY_SKILL[parsedLesson];
    }
  }
  return null;
}

/**
 * Resolves a concrete primary skill key for an AI/curated drill.
 * When `skillFocus === 'auto'` (including Combined L1..K Synthesis Drills), attributes primary
 * credit to the frontier lesson (`Math.max(...lessonIds)`) rather than hardcoding `'compound-nesting'`.
 */
export function resolveDrillSkillFocus(
  drill: Pick<ActiveDrillContext, 'skillFocus' | 'lessonIds'>
): Exclude<DrillSkillFocus, 'auto'> {
  if (
    drill.skillFocus &&
    drill.skillFocus !== 'auto' &&
    VALID_SKILL_FOCUS_KEYS.has(drill.skillFocus)
  ) {
    return drill.skillFocus;
  }
  const validLessonIds = (drill.lessonIds ?? []).filter(
    (id): id is number => typeof id === 'number' && Boolean(LESSON_TO_PRIMARY_SKILL[id])
  );
  if (validLessonIds.length > 0) {
    const frontierLesson = Math.max(...validLessonIds);
    return LESSON_TO_PRIMARY_SKILL[frontierLesson] ?? 'compound-nesting';
  }
  return 'compound-nesting';
}

/**
 * Returns all distinct primary skills covered by a drill's `lessonIds` (plus its primary `skillFocus`),
 * allowing Combined Synthesis Drills to refresh forgetting-curve timestamps across constituent skills.
 */
export function resolveDrillConstituentSkills(
  drill: Pick<ActiveDrillContext, 'skillFocus' | 'lessonIds'>
): Array<Exclude<DrillSkillFocus, 'auto'>> {
  const primary = resolveDrillSkillFocus(drill);
  const skills = new Set<Exclude<DrillSkillFocus, 'auto'>>([primary]);
  for (const lid of drill.lessonIds ?? []) {
    const mapped = LESSON_TO_PRIMARY_SKILL[lid];
    if (mapped) {
      skills.add(mapped);
    }
  }
  return [...skills];
}

export function buildLegacySolvedDrillId(
  drillOrMode: Pick<ActiveDrillContext, 'mode' | 'title'> | ActiveDrillContext['mode'],
  maybeTitle?: string
): string {
  const mode = typeof drillOrMode === 'string' ? drillOrMode : drillOrMode.mode;
  const rawTitle = typeof drillOrMode === 'string' ? (maybeTitle ?? '') : (drillOrMode.title ?? '');
  return `${mode}:${rawTitle.trim().toLowerCase()}`.slice(0, 120);
}

export function buildSolvedDrillId(
  drillOrMode:
    | (Pick<ActiveDrillContext, 'mode' | 'title'> & {
        starterCode?: string;
        lessonIds?: readonly number[];
      })
    | ActiveDrillContext['mode'],
  maybeTitle?: string,
  maybeOpts?: {
    starterCode?: string;
    lessonIds?: readonly number[];
  }
): string {
  const drill =
    typeof drillOrMode === 'string'
      ? {
          mode: drillOrMode,
          title: maybeTitle ?? '',
          starterCode: maybeOpts?.starterCode,
          lessonIds: maybeOpts?.lessonIds,
        }
      : drillOrMode;
  const base = buildLegacySolvedDrillId(drill);
  const rawStarter = typeof drill.starterCode === 'string' ? drill.starterCode.trim() : '';
  if (!rawStarter) {
    return base;
  }
  const normalizedCode = normalizeRustCacheKey(stripRustComments(rawStarter));
  const sortedLessons = [...new Set(drill.lessonIds ?? [])]
    .filter((id): id is number => typeof id === 'number' && Number.isInteger(id))
    .sort((a, b) => a - b)
    .join(',');
  const fingerprint = simpleHash(`${normalizedCode}|${sortedLessons}`).slice(0, 10);
  return `${base.slice(0, 108)}#${fingerprint}`;
}

/**
 * Returns remaining spaced-review cooldown in ms for a missed question (0 when due now).
 */
export function getMissedRecallCooldownRemainingMs(
  stats: Pick<MasteryStats, 'missedQuestionIds' | 'missedProgress'>,
  questionId: string,
  now = Date.now()
): number {
  if (!stats.missedQuestionIds.includes(questionId)) return 0;
  const prog = stats.missedProgress?.[questionId];
  if (!prog || !prog.nextReviewAt) return 0;
  return Math.max(0, prog.nextReviewAt - now);
}

/**
 * Computes Bayesian-shrunk, difficulty/modality-weighted, anti-farming, coding-coupled,
 * and stability-scaled forgetting-decayed mastery for a single skill.
 */
export function computeSkillMasteryScore(
  entry: SkillMasteryEntry | undefined,
  now = Date.now()
): SkillMasteryScore {
  const drillsPassed = entry?.drillsPassed ?? 0;
  const independentTasksPassed = entry?.independentTasksPassed ?? 0;

  if (!entry || entry.answered <= 0) {
    return {
      effectivePct: 0,
      structuralEffectivePct: 0,
      lifetimePct: 0,
      isStaleReviewDue: false,
      drillsPassed,
      independentTasksPassed,
      distinctItemsPassed: 0,
      samples: 0,
      halfLifeDays: BASE_HALF_LIFE_DAYS,
      graceDays: 4,
      retentionFactor: 1,
      cappedByMcOnly: false,
      cappedByLowBreadth: false,
      tier: 'untested',
    };
  }

  const lifetimeRatio = Math.max(0, Math.min(1, entry.correct / entry.answered));
  const lifetimePct = Math.round(lifetimeRatio * 100);
  const hasTrackedDistinct = Array.isArray(entry.distinctPassedIds);
  const distinctPassedSet = new Set<string>(hasTrackedDistinct ? entry.distinctPassedIds! : []);

  let recencyCorrectSum = 0;
  let recencyWeightTotal = 0;
  let evidenceWeight = 0;

  if (Array.isArray(entry.recentSamples) && entry.recentSamples.length > 0) {
    const window = entry.recentSamples.slice(-RECENT_OUTCOMES_WINDOW);
    // Pick the highest-weight (tie-broken by newest) passing sample per itemId as the primary
    // 1.0x evidence sample; duplicate passes on the same item receive 0.25x marginal evidence.
    const primaryPassIdxByItem = new Map<string, number>();
    for (let i = 0; i < window.length; i++) {
      const sample = window[i];
      if (sample.ok > 0 && sample.itemId) {
        const prevIdx = primaryPassIdxByItem.get(sample.itemId);
        if (prevIdx === undefined || sample.w >= window[prevIdx].w) {
          primaryPassIdxByItem.set(sample.itemId, i);
        }
      }
    }
    const seenPassItems = new Set<string>();
    for (let i = window.length - 1; i >= 0; i--) {
      const sample = window[i];
      const ageFromLatest = window.length - 1 - i;
      const recencyDecay = Math.pow(0.85, ageFromLatest);
      const baseWeight = Math.max(0.1, Math.min(2.5, sample.w));

      let repeatMultiplier = 1;
      if (sample.ok > 0 && sample.itemId) {
        seenPassItems.add(sample.itemId);
        if (primaryPassIdxByItem.get(sample.itemId) !== i) {
          repeatMultiplier = 0.25;
        }
      } else if (sample.ok === 0 && sample.itemId) {
        // If this previously missed item has since been mastered/cleared into distinctPassedIds
        // (or passed more recently in the window), discount the stale historical miss penalty
        // so clearing a miss on a small 2-3 item lesson bank recovers above 80% cleanly.
        if (distinctPassedSet.has(sample.itemId) || seenPassItems.has(sample.itemId)) {
          repeatMultiplier = 0.25;
        }
      }

      const itemEvidence = baseWeight * repeatMultiplier;
      const recencyWeight = recencyDecay * itemEvidence;
      recencyCorrectSum += (sample.ok > 0 ? 1 : 0) * recencyWeight;
      recencyWeightTotal += recencyWeight;
      evidenceWeight += itemEvidence;
    }
  } else if (Array.isArray(entry.recentOutcomes) && entry.recentOutcomes.length > 0) {
    const window = entry.recentOutcomes.slice(-RECENT_OUTCOMES_WINDOW);
    for (let i = 0; i < window.length; i++) {
      const ageFromLatest = window.length - 1 - i;
      const recencyDecay = Math.pow(0.85, ageFromLatest);
      recencyCorrectSum += (window[i] > 0 ? 1 : 0) * recencyDecay;
      recencyWeightTotal += recencyDecay;
      evidenceWeight += 1;
    }
  } else {
    recencyCorrectSum = entry.correct;
    recencyWeightTotal = entry.answered;
    evidenceWeight = entry.answered;
  }

  const recencyRatio =
    recencyWeightTotal > 0 ? recencyCorrectSum / recencyWeightTotal : lifetimeRatio;

  const hasFullHandsOnProof = drillsPassed > 0 && independentTasksPassed >= 2;
  const effectivePriorMean = hasFullHandsOnProof ? 0.5 : BAYESIAN_PRIOR_MEAN;
  const effectivePriorWeight = hasFullHandsOnProof ? 1.5 : BAYESIAN_PRIOR_WEIGHT;

  const shrunkRatio =
    (recencyRatio * evidenceWeight + effectivePriorWeight * effectivePriorMean) /
    (evidenceWeight + effectivePriorWeight);

  const distinctItemsPassed = hasTrackedDistinct
    ? entry.distinctPassedIds!.length
    : entry.correct;
  const hasCodingProof = drillsPassed > 0 || independentTasksPassed > 0;

  const stabilityEvidence = Math.max(0, distinctItemsPassed);
  const halfLifeDays = Math.min(
    MAX_HALF_LIFE_DAYS,
    BASE_HALF_LIFE_DAYS +
      Math.min(
        MAX_HALF_LIFE_BONUS_DAYS,
        stabilityEvidence * 3 + drillsPassed * 5 + independentTasksPassed * 3
      )
  );
  // Scale graceDays with stability & halfLifeDays (up to 21 days for deeply stabilized skills)
  const graceDays = Math.min(
    21,
    Math.max(
      4,
      Math.round(halfLifeDays * 0.32) +
        Math.floor((drillsPassed * 1.5 + independentTasksPassed) * 0.6)
    )
  );

  let retentionFactor = 1;
  let isStaleReviewDue = false;
  if (typeof entry.lastPracticedAt === 'number' && Number.isFinite(entry.lastPracticedAt)) {
    const elapsedDays = Math.max(0, (now - entry.lastPracticedAt) / MS_PER_DAY);
    if (elapsedDays > graceDays) {
      isStaleReviewDue = true;
      const decayDays = elapsedDays - graceDays;
      const decayProgress = 1 - Math.pow(0.5, decayDays / halfLifeDays);
      retentionFactor = 1 - (1 - FORGETTING_RETENTION_FLOOR) * decayProgress;
    }
  }

  const rawStructuralPct = Math.max(0, Math.min(100, Math.round(shrunkRatio * 100)));
  const uncappedPct = Math.max(
    0,
    Math.min(100, Math.round(shrunkRatio * retentionFactor * 100))
  );

  let structuralEffectivePct = rawStructuralPct;
  let effectivePct = uncappedPct;
  let cappedByMcOnly = false;
  let cappedByLowBreadth = false;

  if (!hasCodingProof) {
    if (structuralEffectivePct > MC_ONLY_MASTERY_CAP) {
      structuralEffectivePct = MC_ONLY_MASTERY_CAP;
    }
    if (effectivePct > MC_ONLY_MASTERY_CAP) {
      effectivePct = MC_ONLY_MASTERY_CAP;
      cappedByMcOnly = true;
    }
  }

  if (hasTrackedDistinct && distinctItemsPassed < MIN_DISTINCT_ITEMS_FOR_FULL_MASTERY) {
    if (structuralEffectivePct > LOW_BREADTH_MASTERY_CAP) {
      structuralEffectivePct = LOW_BREADTH_MASTERY_CAP;
    }
    if (effectivePct > LOW_BREADTH_MASTERY_CAP) {
      effectivePct = LOW_BREADTH_MASTERY_CAP;
      cappedByLowBreadth = true;
    }
  }

  const tier: SkillMasteryTier =
    effectivePct >= 90 && hasCodingProof && !isStaleReviewDue
      ? 'mastered'
      : effectivePct >= 80 && !isStaleReviewDue
        ? 'proficient'
        : effectivePct >= 60
          ? 'developing'
          : 'building';

  return {
    effectivePct,
    structuralEffectivePct,
    lifetimePct,
    isStaleReviewDue,
    drillsPassed,
    independentTasksPassed,
    distinctItemsPassed,
    samples: entry.answered,
    halfLifeDays,
    graceDays,
    retentionFactor: Math.round(retentionFactor * 1000) / 1000,
    cappedByMcOnly,
    cappedByLowBreadth,
    tier,
  };
}

/**
 * Extracts the learner's weakest or stale Mastery skills (effective mastery < 80% or overdue for review)
 * using Bayesian shrinkage, weighted evidence, and stability-scaled forgetting decay.
 */
export function getWeakMasterySkills(
  stats: MasteryStats,
  maxCount = 2,
  now = Date.now()
): Array<Exclude<DrillSkillFocus, 'auto'>> {
  const candidates: Array<{
    skill: Exclude<DrillSkillFocus, 'auto'>;
    effectivePct: number;
    isStale: boolean;
    missedCount: number;
  }> = [];

  for (const [key, entry] of Object.entries(stats.bySkill)) {
    if (!VALID_SKILL_FOCUS_KEYS.has(key as Exclude<DrillSkillFocus, 'auto'>)) continue;
    if (!entry || entry.answered <= 0) continue;
    const score = computeSkillMasteryScore(entry, now);
    const missedCount = entry.answered - entry.correct;
    if (score.effectivePct < 80 || score.isStaleReviewDue) {
      candidates.push({
        skill: key as Exclude<DrillSkillFocus, 'auto'>,
        effectivePct: score.effectivePct,
        isStale: score.isStaleReviewDue,
        missedCount,
      });
    }
  }

  return candidates
    .sort(
      (a, b) =>
        a.effectivePct - b.effectivePct ||
        Number(b.isStale) - Number(a.isStale) ||
        b.missedCount - a.missedCount
    )
    .slice(0, Math.max(1, maxCount))
    .map((c) => c.skill);
}
