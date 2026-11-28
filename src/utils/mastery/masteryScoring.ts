import type {
  ActiveDrillContext,
  DrillDifficulty,
  DrillSkillFocus,
  MasteryEvidenceModality,
  MasteryStats,
  MissedQuestionProgress,
  PredictQuestion,
  SkillMasteryEntry,
  SkillOutcomeSample,
  SprintSummary,
  TaskIndependenceLevel,
  TaskMasteryEvidence,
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
  taskMastery: {},
};

export const MISSED_CLEARANCE_TARGET = 2;
export const MISSED_INITIAL_COOLDOWN_MS = 10 * 60 * 1000; // 10 minutes after initial miss before 1st spaced credit
export const MISSED_REVIEW_COOLDOWN_MS = 20 * 60 * 1000; // 20 minutes between 1st & 2nd spaced recalls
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

export const NON_AUTO_SKILL_KEYS: readonly Exclude<DrillSkillFocus, 'auto'>[] = [
  'mutability-shadowing',
  'numeric-overflow-casts',
  'unicode-scalars',
  'tuple-shape-unit',
  'array-types-bounds',
  'operators-precedence-logic',
  'ieee754-formats-bits',
  'compound-nesting',
];

export const DIFFICULTY_TIER_KEYS: readonly DrillDifficulty[] = [
  'standard',
  'edge-case',
  'spec-deep-dive',
];

const VALID_SKILL_FOCUS_KEYS = new Set<Exclude<DrillSkillFocus, 'auto'>>(NON_AUTO_SKILL_KEYS);
const VALID_INDEPENDENCE = new Set<TaskIndependenceLevel>([
  'independent',
  'hint-assisted',
  'manual',
]);
const VALID_MODALITIES = new Set<MasteryEvidenceModality>([
  'predict',
  'sprint',
  'fix-bug',
  'scratch-challenge',
  'task-independent',
  'task-assisted',
]);

const LESSON_TO_PRIMARY_SKILL: Record<number, Exclude<DrillSkillFocus, 'auto'>> = {
  1: 'mutability-shadowing',
  2: 'numeric-overflow-casts',
  3: 'unicode-scalars',
  4: 'tuple-shape-unit',
  5: 'array-types-bounds',
  6: 'numeric-overflow-casts',
  7: 'operators-precedence-logic',
  8: 'operators-precedence-logic',
  9: 'ieee754-formats-bits',
  10: 'ieee754-formats-bits',
  11: 'ieee754-formats-bits',
  12: 'ieee754-formats-bits',
};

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
 * Resolves the canonical skill key for a guided lesson task (`l1-t1` .. `l8-t3`) so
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

  // 1. Build recency-weighted accuracy AND true anti-farming evidence volume.
  //    Separating recency weighting (0.85^age) from evidenceWeight prevents geometric decay
  //    from artificially capping effective sample size below 80-90% for seasoned learners.
  let recencyCorrectSum = 0;
  let recencyWeightTotal = 0;
  let evidenceWeight = 0;

  if (Array.isArray(entry.recentSamples) && entry.recentSamples.length > 0) {
    const window = entry.recentSamples.slice(-RECENT_OUTCOMES_WINDOW);
    // Track seen passing itemIds from newest -> oldest so farming the exact same question
    // cannot flood the rolling window and inflate mastery to 100%.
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

  // 2. Apply Bayesian skeptical prior shrinkage so 1/1 never claims 100% mastery
  //    (e.g. 1/1 -> 50%, 3/3 -> 70%, 5/5 -> 79%, 8/8 -> 85%, hard + coding proof -> 90-96%)
  const shrunkRatio =
    (recencyRatio * evidenceWeight + BAYESIAN_PRIOR_WEIGHT * BAYESIAN_PRIOR_MEAN) /
    (evidenceWeight + BAYESIAN_PRIOR_WEIGHT);

  // 3. Determine breadth & coding-independence evidence
  const hasTrackedDistinct = Array.isArray(entry.distinctPassedIds);
  const distinctItemsPassed = hasTrackedDistinct
    ? entry.distinctPassedIds!.length
    : entry.correct;
  const hasCodingProof = drillsPassed > 0 || independentTasksPassed > 0;

  // 4. Stability-scaled forgetting curve (FSRS/SM-2 inspired)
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

  // 5. Enforce coding-independence & distinct-item breadth ceilings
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
 * Validates, clamps, and sanitizes an untrusted MasteryStats object from localStorage or an imported backup.
 * Guarantees `totalCorrect <= totalAnswered`, `skill.correct <= skill.answered`, and bounded arrays.
 * Fully backwards-compatible with v1 MasteryStats objects that omit newer optional fields.
 */
export function sanitizeMasteryStats(raw: unknown): MasteryStats {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return DEFAULT_MASTERY_STATS;
  }
  const obj = raw as Record<string, unknown>;
  const clampInt = (val: unknown, max: number) =>
    typeof val === 'number' && Number.isFinite(val)
      ? Math.max(0, Math.min(max, Math.floor(val)))
      : 0;
  const clampTs = (val: unknown): number | undefined =>
    typeof val === 'number' && Number.isFinite(val) && val > 0 ? Math.floor(val) : undefined;

  const totalAnswered = clampInt(obj.totalAnswered, 10_000);
  const totalCorrect = Math.min(totalAnswered, clampInt(obj.totalCorrect, 10_000));

  const missedQuestionIds = Array.isArray(obj.missedQuestionIds)
    ? [
        ...new Set(
          obj.missedQuestionIds
            .filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
            .map((id) => id.trim().slice(0, 64))
        ),
      ].slice(-40)
    : [];

  const bySkill: Record<string, SkillMasteryEntry> = {};
  if (obj.bySkill && typeof obj.bySkill === 'object' && !Array.isArray(obj.bySkill)) {
    for (const [key, entry] of Object.entries(obj.bySkill as Record<string, unknown>)) {
      if (
        !VALID_SKILL_FOCUS_KEYS.has(key as Exclude<DrillSkillFocus, 'auto'>) ||
        !entry ||
        typeof entry !== 'object' ||
        Array.isArray(entry)
      ) {
        continue;
      }
      const rec = entry as Record<string, unknown>;
      const answered = clampInt(rec.answered, 10_000);
      const correct = Math.min(answered, clampInt(rec.correct, 10_000));
      if (answered > 0) {
        const cleanEntry: SkillMasteryEntry = { answered, correct };
        if (Array.isArray(rec.recentOutcomes)) {
          const outcomes = rec.recentOutcomes
            .filter((n): n is number => typeof n === 'number' && Number.isFinite(n))
            .map((n) => (n > 0 ? 1 : 0))
            .slice(-RECENT_OUTCOMES_WINDOW);
          if (outcomes.length > 0) cleanEntry.recentOutcomes = outcomes;
        }
        if (Array.isArray(rec.recentSamples)) {
          const samples: SkillOutcomeSample[] = [];
          for (const rawSample of rec.recentSamples.slice(-RECENT_OUTCOMES_WINDOW)) {
            if (!rawSample || typeof rawSample !== 'object' || Array.isArray(rawSample)) {
              continue;
            }
            const s = rawSample as Record<string, unknown>;
            const ok: 0 | 1 = typeof s.ok === 'number' && s.ok > 0 ? 1 : 0;
            const rawW = typeof s.w === 'number' && Number.isFinite(s.w) ? s.w : 1.0;
            const w = Math.round(Math.max(0.1, Math.min(2.5, rawW)) * 100) / 100;
            const itemId =
              typeof s.itemId === 'string' && s.itemId.trim().length > 0
                ? s.itemId.trim().slice(0, 120)
                : undefined;
            const modality =
              typeof s.modality === 'string' &&
              VALID_MODALITIES.has(s.modality as MasteryEvidenceModality)
                ? (s.modality as MasteryEvidenceModality)
                : undefined;
            samples.push({
              ok,
              w,
              ...(itemId ? { itemId } : {}),
              ...(modality ? { modality } : {}),
            });
          }
          if (samples.length > 0) cleanEntry.recentSamples = samples;
        }
        if (Array.isArray(rec.distinctPassedIds)) {
          const distinct = [
            ...new Set(
              rec.distinctPassedIds
                .filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
                .map((id) => id.trim().slice(0, 120))
            ),
          ].slice(-60);
          if (distinct.length > 0) cleanEntry.distinctPassedIds = distinct;
        }
        const lastPracticedAt = clampTs(rec.lastPracticedAt);
        if (lastPracticedAt !== undefined) cleanEntry.lastPracticedAt = lastPracticedAt;
        const drillsPassed = clampInt(rec.drillsPassed, 1_000);
        if (drillsPassed > 0) cleanEntry.drillsPassed = drillsPassed;
        const independentTasksPassed = clampInt(rec.independentTasksPassed, 200);
        if (independentTasksPassed > 0) cleanEntry.independentTasksPassed = independentTasksPassed;
        const assistedTasksPassed = clampInt(rec.assistedTasksPassed, 200);
        if (assistedTasksPassed > 0) cleanEntry.assistedTasksPassed = assistedTasksPassed;
        bySkill[key] = cleanEntry;
      }
    }
  }

  const missedSet = new Set(missedQuestionIds);
  const missedProgress: Record<string, MissedQuestionProgress> = {};
  if (
    obj.missedProgress &&
    typeof obj.missedProgress === 'object' &&
    !Array.isArray(obj.missedProgress)
  ) {
    for (const [qId, rawProg] of Object.entries(obj.missedProgress as Record<string, unknown>)) {
      if (!missedSet.has(qId) || !rawProg || typeof rawProg !== 'object' || Array.isArray(rawProg)) {
        continue;
      }
      const rec = rawProg as Record<string, unknown>;
      missedProgress[qId] = {
        consecutiveCorrect: clampInt(rec.consecutiveCorrect, MISSED_CLEARANCE_TARGET),
        nextReviewAt: clampTs(rec.nextReviewAt) ?? 0,
        lastMissedAt: clampTs(rec.lastMissedAt) ?? 0,
      };
    }
  }

  const seenQuestionIds = Array.isArray(obj.seenQuestionIds)
    ? [
        ...new Set(
          obj.seenQuestionIds
            .filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
            .map((id) => id.trim().slice(0, 64))
        ),
      ].slice(-80)
    : [];

  const passedQuestionIds = Array.isArray(obj.passedQuestionIds)
    ? [
        ...new Set(
          obj.passedQuestionIds
            .filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
            .map((id) => id.trim().slice(0, 64))
        ),
      ].slice(-100)
    : [];

  const solvedDrillIds = Array.isArray(obj.solvedDrillIds)
    ? [
        ...new Set(
          obj.solvedDrillIds
            .filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
            .map((id) => id.trim().slice(0, 120))
        ),
      ].slice(-100)
    : [];

  const taskMastery: Record<string, TaskMasteryEvidence> = {};
  if (obj.taskMastery && typeof obj.taskMastery === 'object' && !Array.isArray(obj.taskMastery)) {
    for (const [taskId, rawEv] of Object.entries(obj.taskMastery as Record<string, unknown>)) {
      if (!taskId.trim() || !rawEv || typeof rawEv !== 'object' || Array.isArray(rawEv)) {
        continue;
      }
      const rec = rawEv as Record<string, unknown>;
      const independence = VALID_INDEPENDENCE.has(rec.independence as TaskIndependenceLevel)
        ? (rec.independence as TaskIndependenceLevel)
        : 'manual';
      taskMastery[taskId.trim().slice(0, 48)] = {
        independence,
        attempts: clampInt(rec.attempts, 500),
        hintsUsed: clampInt(rec.hintsUsed, 50),
        completedAt: clampTs(rec.completedAt) ?? 0,
      };
    }
  }

  const bestSprintPct =
    typeof obj.bestSprintPct === 'number' && Number.isFinite(obj.bestSprintPct)
      ? Math.max(0, Math.min(100, Math.round(obj.bestSprintPct)))
      : null;

  const sprintsCompleted = clampInt(obj.sprintsCompleted, 10_000);

  return {
    totalAnswered,
    totalCorrect,
    missedQuestionIds,
    bySkill,
    bestSprintPct,
    sprintsCompleted,
    missedProgress,
    seenQuestionIds,
    passedQuestionIds,
    solvedDrillIds,
    taskMastery,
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
  now = Date.now()
): { stats: MasteryStats; newlyCredited: boolean; skill: Exclude<DrillSkillFocus, 'auto'> } {
  const drillId = buildSolvedDrillId(drill);
  const skill = resolveDrillSkillFocus(drill);
  const existingSolved = stats.solvedDrillIds ?? [];
  if (existingSolved.includes(drillId)) {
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

  return {
    newlyCredited: true,
    skill,
    stats: {
      ...stats,
      solvedDrillIds: [...existingSolved, drillId].slice(-100),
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
 * and couples verified coding tasks directly into `bySkill`:
 * - `independent` (0 hints, verified by rustc): credits `bySkill[skill]` (`w = 1.5`), increments
 *   `independentTasksPassed` (unlocking the MC-only cap), and adds `task:${taskId}` to `distinctPassedIds`.
 * - `hint-assisted`: gives partial practice credit (`w = 0.75`) without unlocking the coding-independence ceiling.
 * - `manual`: records checkbox completion only — zero skill mastery inflation.
 * - Never downgrades an already-earned `independent` pass if toggled or re-run later.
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
    },
  };

  const skill = resolveTaskSkillFocus(taskId, lessonId);
  const prevRank = existing ? INDEPENDENCE_RANK[existing.independence] : 0;
  const nextRank = INDEPENDENCE_RANK[nextIndependence];

  // Only credit bySkill when a task newly reaches hint-assisted or independent (never on manual toggles or redundant re-runs)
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
 * - Enforces spaced-clearance cooldown: a missed question only advances `consecutiveCorrect` when
 *   `!prev?.nextReviewAt || now >= prev.nextReviewAt` (blocking short-term cramming from clearing it).
 * - Stores difficulty- and modality-weighted evidence (`recentSamples`) and tracks `distinctPassedIds`
 *   per skill while preventing repeated farming of the exact same question from inflating mastery.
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
    // If answered early during cooldown: leave consecutiveCorrect & nextReviewAt intact
  }

  // Prune any missedProgress entries for questions that rotated out of the 40-item missed cap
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

  // Anti-farming guard:
  // - Answering a missed question early during cooldown is a warm-up (does not push a fresh win into recentSamples).
  // - Re-answering the exact same already-passed question consecutively refreshes recency timestamp
  //   without pushing duplicate wins that flush out older misses or inflate mastery.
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

/**
 * Pure immutable update to persistent MasteryStats when a Timed Mastery Sprint finishes.
 */
export function recordCompletedSprint(
  stats: MasteryStats,
  summary: SprintSummary
): MasteryStats {
  const bestSprintPct =
    stats.bestSprintPct === null
      ? summary.accuracyPct
      : Math.max(stats.bestSprintPct, summary.accuracyPct);
  return {
    ...stats,
    bestSprintPct,
    sprintsCompleted: stats.sprintsCompleted + 1,
  };
}
