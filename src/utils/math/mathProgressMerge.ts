import type {
  MathConfidenceRating,
  MathCourseProgress,
  MathMasteryTier,
} from '../../types/course.ts';
import { PROBABILITY_MODULE_IDS, SIGNALS_MODULE_IDS } from '../../data/courseCatalog.ts';

export const VALID_PROB_MODULE_SET = new Set<string>(PROBABILITY_MODULE_IDS);
export const VALID_SIGNALS_MODULE_SET = new Set<string>(SIGNALS_MODULE_IDS);

const VALID_TIERS = new Set<MathMasteryTier>(['assisted', 'verified']);
const VALID_CONFIDENCE = new Set<MathConfidenceRating>(['guessed', 'shaky', 'solid']);

function sanitizeStringList(raw: unknown, maxLen: number, maxItems: number): string[] {
  if (!Array.isArray(raw)) return [];
  return [
    ...new Set(
      raw.filter((v): v is string => typeof v === 'string' && v.length > 0 && v.length <= maxLen)
    ),
  ].slice(0, maxItems);
}

function sanitizeTierMap(raw: unknown): Record<string, MathMasteryTier> | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const out: Record<string, MathMasteryTier> = {};
  let count = 0;
  for (const [key, val] of Object.entries(raw as Record<string, unknown>).slice(0, 250)) {
    if (key.length > 0 && key.length <= 128 && VALID_TIERS.has(val as MathMasteryTier)) {
      out[key] = val as MathMasteryTier;
      count += 1;
    }
  }
  return count > 0 ? out : undefined;
}

function sanitizeConfidenceMap(raw: unknown): Record<string, MathConfidenceRating> | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const out: Record<string, MathConfidenceRating> = {};
  let count = 0;
  for (const [key, val] of Object.entries(raw as Record<string, unknown>).slice(0, 250)) {
    if (key.length > 0 && key.length <= 128 && VALID_CONFIDENCE.has(val as MathConfidenceRating)) {
      out[key] = val as MathConfidenceRating;
      count += 1;
    }
  }
  return count > 0 ? out : undefined;
}

export function sanitizeMathCourseProgress(
  raw: unknown,
  validModuleSet: ReadonlySet<string> = VALID_PROB_MODULE_SET,
  defaultModuleId: string = PROBABILITY_MODULE_IDS[0] ?? 'prob-m1'
): MathCourseProgress | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Record<string, unknown>;
  const activeModuleId =
    typeof obj.activeModuleId === 'string' && validModuleSet.has(obj.activeModuleId)
      ? obj.activeModuleId
      : defaultModuleId;

  const completedProblemIds = sanitizeStringList(obj.completedProblemIds, 128, 250);
  const passedTrapIds = sanitizeStringList(obj.passedTrapIds, 128, 250);

  const attemptsByItemId: Record<string, number> = {};
  if (obj.attemptsByItemId && typeof obj.attemptsByItemId === 'object') {
    for (const [key, val] of Object.entries(obj.attemptsByItemId as Record<string, unknown>).slice(0, 250)) {
      if (key.length > 0 && key.length <= 128 && typeof val === 'number' && Number.isFinite(val) && val >= 0) {
        attemptsByItemId[key] = Math.min(999, Math.floor(val));
      }
    }
  }

  const masteryTierByItemId = sanitizeTierMap(obj.masteryTierByItemId);
  const confidenceByItemId = sanitizeConfidenceMap(obj.confidenceByItemId);
  const completedGuidedStageIds = sanitizeStringList(obj.completedGuidedStageIds, 64, 32);
  const clearedRecallStageIds = sanitizeStringList(obj.clearedRecallStageIds, 64, 32);
  const pulsedStageIds = sanitizeStringList(obj.pulsedStageIds, 64, 32);

  return {
    activeModuleId,
    completedProblemIds,
    passedTrapIds,
    attemptsByItemId,
    ...(masteryTierByItemId ? { masteryTierByItemId } : {}),
    ...(confidenceByItemId ? { confidenceByItemId } : {}),
    ...(completedGuidedStageIds.length > 0 ? { completedGuidedStageIds } : {}),
    ...(clearedRecallStageIds.length > 0 ? { clearedRecallStageIds } : {}),
    ...(pulsedStageIds.length > 0 ? { pulsedStageIds } : {}),
  };
}

export function sanitizeMathProgressBundle(
  raw: unknown
): { probability?: MathCourseProgress; signals?: MathCourseProgress } | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const obj = raw as Record<string, unknown>;
  const probability = sanitizeMathCourseProgress(
    obj.probability,
    VALID_PROB_MODULE_SET,
    PROBABILITY_MODULE_IDS[0] ?? 'prob-m1'
  );
  const signals = sanitizeMathCourseProgress(
    obj.signals ?? obj['signals-systems'],
    VALID_SIGNALS_MODULE_SET,
    SIGNALS_MODULE_IDS[0] ?? 'sns-m1'
  );
  return probability || signals
    ? { ...(probability ? { probability } : {}), ...(signals ? { signals } : {}) }
    : undefined;
}

export function mergeMathCourseProgress(
  local?: MathCourseProgress,
  cloud?: MathCourseProgress,
  validModuleSet: ReadonlySet<string> = VALID_PROB_MODULE_SET,
  defaultModuleId: string = PROBABILITY_MODULE_IDS[0] ?? 'prob-m1'
): MathCourseProgress | undefined {
  const cleanLocal = sanitizeMathCourseProgress(local, validModuleSet, defaultModuleId);
  const cleanCloud = sanitizeMathCourseProgress(cloud, validModuleSet, defaultModuleId);
  if (!cleanLocal) return cleanCloud;
  if (!cleanCloud) return cleanLocal;

  const attemptsByItemId: Record<string, number> = { ...cleanCloud.attemptsByItemId };
  for (const [id, count] of Object.entries(cleanLocal.attemptsByItemId)) {
    attemptsByItemId[id] = Math.max(attemptsByItemId[id] ?? 0, count);
  }

  // Verified mastery always wins over assisted across devices.
  const masteryTierByItemId: Record<string, MathMasteryTier> = {
    ...(cleanCloud.masteryTierByItemId ?? {}),
  };
  for (const [id, tier] of Object.entries(cleanLocal.masteryTierByItemId ?? {})) {
    if (tier === 'verified' || !masteryTierByItemId[id]) {
      masteryTierByItemId[id] = tier;
    }
  }

  // Preserve ratings from both devices; prefer local's latest self-rating on overlap.
  const confidenceByItemId: Record<string, MathConfidenceRating> = {
    ...(cleanCloud.confidenceByItemId ?? {}),
    ...(cleanLocal.confidenceByItemId ?? {}),
  };

  return sanitizeMathCourseProgress(
    {
      activeModuleId: cleanCloud.activeModuleId || cleanLocal.activeModuleId,
      completedProblemIds: [...cleanLocal.completedProblemIds, ...cleanCloud.completedProblemIds],
      passedTrapIds: [...cleanLocal.passedTrapIds, ...cleanCloud.passedTrapIds],
      attemptsByItemId,
      masteryTierByItemId,
      confidenceByItemId,
      completedGuidedStageIds: [
        ...(cleanLocal.completedGuidedStageIds ?? []),
        ...(cleanCloud.completedGuidedStageIds ?? []),
      ],
      clearedRecallStageIds: [
        ...(cleanLocal.clearedRecallStageIds ?? []),
        ...(cleanCloud.clearedRecallStageIds ?? []),
      ],
      pulsedStageIds: [
        ...(cleanLocal.pulsedStageIds ?? []),
        ...(cleanCloud.pulsedStageIds ?? []),
      ],
    },
    validModuleSet,
    defaultModuleId
  );
}
