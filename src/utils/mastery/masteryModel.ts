import { DEFAULT_LESSONS } from '../../data/curriculum.ts';
import { DIFFICULTY_META, SKILL_FOCUS_META } from '../../data/mastery/metadata.ts';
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
    Object.fromEntries(DEFAULT_LESSONS.map((lesson) => [lesson.id, lesson.primarySkill])) as Record<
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
 * Resolves the canonical skill key for a guided lesson task (`l1-t1` .. `l12-t3`) so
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
 * Resolves a concrete skill key for an AI drill so passing a drill always credits the learner's skill profile.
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
  const lessonIds = drill.lessonIds ?? [];
  if (lessonIds.length >= 2) {
    return 'compound-nesting';
  }
  const primaryLesson = lessonIds[0];
  if (typeof primaryLesson === 'number' && LESSON_TO_PRIMARY_SKILL[primaryLesson]) {
    return LESSON_TO_PRIMARY_SKILL[primaryLesson];
  }
  return 'compound-nesting';
}

export function buildSolvedDrillId(
  drill: Pick<ActiveDrillContext, 'mode' | 'title'>
): string {
  return `${drill.mode}:${drill.title.trim().toLowerCase()}`.slice(0, 120);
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
      lifetimePct: 0,
      isStaleReviewDue: false,
      drillsPassed,
      independentTasksPassed,
      distinctItemsPassed: 0,
      samples: 0,
      halfLifeDays: BASE_HALF_LIFE_DAYS,
      retentionFactor: 1,
      cappedByMcOnly: false,
      cappedByLowBreadth: false,
      tier: 'untested',
    };
  }

  const lifetimeRatio = Math.max(0, Math.min(1, entry.correct / entry.answered));
  const lifetimePct = Math.round(lifetimeRatio * 100);

  let recencyCorrectSum = 0;
  let recencyWeightTotal = 0;
  let evidenceWeight = 0;

  if (Array.isArray(entry.recentSamples) && entry.recentSamples.length > 0) {
    const window = entry.recentSamples.slice(-RECENT_OUTCOMES_WINDOW);
    const seenPassItems = new Set<string>();
    for (let i = window.length - 1; i >= 0; i--) {
      const sample = window[i];
      const ageFromLatest = window.length - 1 - i;
      const recencyDecay = Math.pow(0.85, ageFromLatest);
      const baseWeight = Math.max(0.1, Math.min(2.5, sample.w));

      let repeatMultiplier = 1;
      if (sample.ok > 0 && sample.itemId) {
        if (seenPassItems.has(sample.itemId)) {
          repeatMultiplier = 0.25;
        } else {
          seenPassItems.add(sample.itemId);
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

  const shrunkRatio =
    (recencyRatio * evidenceWeight + BAYESIAN_PRIOR_WEIGHT * BAYESIAN_PRIOR_MEAN) /
    (evidenceWeight + BAYESIAN_PRIOR_WEIGHT);

  const hasTrackedDistinct = Array.isArray(entry.distinctPassedIds);
  const distinctItemsPassed = hasTrackedDistinct
    ? entry.distinctPassedIds!.length
    : entry.correct;
  const hasCodingProof = drillsPassed > 0 || independentTasksPassed > 0;

  const stabilityEvidence = Math.max(0, distinctItemsPassed);
  const graceDays = Math.min(
    10,
    3 + Math.floor((stabilityEvidence + drillsPassed * 2 + independentTasksPassed * 1.5) * 0.65)
  );
  const halfLifeDays = Math.min(
    MAX_HALF_LIFE_DAYS,
    BASE_HALF_LIFE_DAYS +
      Math.min(
        MAX_HALF_LIFE_BONUS_DAYS,
        stabilityEvidence * 3 + drillsPassed * 5 + independentTasksPassed * 3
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

  const uncappedPct = Math.max(
    0,
    Math.min(100, Math.round(shrunkRatio * retentionFactor * 100))
  );

  let effectivePct = uncappedPct;
  let cappedByMcOnly = false;
  let cappedByLowBreadth = false;

  if (!hasCodingProof && effectivePct > MC_ONLY_MASTERY_CAP) {
    effectivePct = MC_ONLY_MASTERY_CAP;
    cappedByMcOnly = true;
  }

  if (
    hasTrackedDistinct &&
    distinctItemsPassed < MIN_DISTINCT_ITEMS_FOR_FULL_MASTERY &&
    effectivePct > LOW_BREADTH_MASTERY_CAP
  ) {
    effectivePct = LOW_BREADTH_MASTERY_CAP;
    cappedByLowBreadth = true;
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
    lifetimePct,
    isStaleReviewDue,
    drillsPassed,
    independentTasksPassed,
    distinctItemsPassed,
    samples: entry.answered,
    halfLifeDays,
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
