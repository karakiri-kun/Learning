import type {
  MathConfidenceRating,
  MathCourseId,
  MathCourseProgress,
  MathMasteryTier,
} from '../../types/course.ts';
import {
  ENG_MATH_MODULE_IDS,
  GERMAN_READING_MODULE_IDS,
  IEEE754_MODULE_IDS,
  LINALG_MODULE_IDS,
  MICROPROCESSOR_MODULE_IDS,
  PROBABILITY_MODULE_IDS,
  SIGNALS_MODULE_IDS,
} from '../../data/courseSummaryCatalog.ts';

export type MathProgressBundleKey =
  | 'probability'
  | 'signals'
  | 'linear-algebra'
  | 'engineering-math'
  | 'ieee754'
  | 'microprocessor'
  | 'german-reading';

export type CloudMathProgressBundle = Partial<
  Record<MathProgressBundleKey, MathCourseProgress>
>;

export const VALID_PROB_MODULE_SET = new Set<string>(PROBABILITY_MODULE_IDS);
export const VALID_SIGNALS_MODULE_SET = new Set<string>(SIGNALS_MODULE_IDS);
export const VALID_LINALG_MODULE_SET = new Set<string>(LINALG_MODULE_IDS);
export const VALID_IEEE754_MODULE_SET = new Set<string>(IEEE754_MODULE_IDS);
export const VALID_MICROPROCESSOR_MODULE_SET = new Set<string>(MICROPROCESSOR_MODULE_IDS);
export const VALID_ENG_MATH_MODULE_SET = new Set<string>(ENG_MATH_MODULE_IDS);
export const VALID_GERMAN_READING_MODULE_SET = new Set<string>(GERMAN_READING_MODULE_IDS);

export interface MathCourseProgressSpec {
  readonly courseId: MathCourseId;
  readonly bundleKey: MathProgressBundleKey;
  readonly aliasBundleKeys?: readonly string[];
  readonly storageKey: string;
  readonly moduleIds: readonly string[];
  readonly validModuleSet: ReadonlySet<string>;
  readonly defaultModuleId: string;
  readonly defaultProgress: MathCourseProgress;
}

const makeDefaultProgress = (activeModuleId: string): MathCourseProgress => ({
  activeModuleId,
  completedProblemIds: [],
  passedTrapIds: [],
  attemptsByItemId: {},
});

export const MATH_COURSE_PROGRESS_SPECS: readonly MathCourseProgressSpec[] = [
  {
    courseId: 'probability',
    bundleKey: 'probability',
    storageKey: 'rbw.courseProgress.probability.v1',
    moduleIds: PROBABILITY_MODULE_IDS,
    validModuleSet: VALID_PROB_MODULE_SET,
    defaultModuleId: PROBABILITY_MODULE_IDS[0] ?? 'prob-m1',
    defaultProgress: makeDefaultProgress(PROBABILITY_MODULE_IDS[0] ?? 'prob-m1'),
  },
  {
    courseId: 'signals-systems',
    bundleKey: 'signals',
    aliasBundleKeys: ['signals-systems'],
    storageKey: 'rbw.courseProgress.signals.v1',
    moduleIds: SIGNALS_MODULE_IDS,
    validModuleSet: VALID_SIGNALS_MODULE_SET,
    defaultModuleId: SIGNALS_MODULE_IDS[0] ?? 'sns-m1',
    defaultProgress: makeDefaultProgress(SIGNALS_MODULE_IDS[0] ?? 'sns-m1'),
  },
  {
    courseId: 'linear-algebra',
    bundleKey: 'linear-algebra',
    storageKey: 'rbw.courseProgress.linalg.v1',
    moduleIds: LINALG_MODULE_IDS,
    validModuleSet: VALID_LINALG_MODULE_SET,
    defaultModuleId: LINALG_MODULE_IDS[0] ?? 'la-m1',
    defaultProgress: makeDefaultProgress(LINALG_MODULE_IDS[0] ?? 'la-m1'),
  },
  {
    courseId: 'ieee754',
    bundleKey: 'ieee754',
    storageKey: 'rbw.courseProgress.ieee754.v1',
    moduleIds: IEEE754_MODULE_IDS,
    validModuleSet: VALID_IEEE754_MODULE_SET,
    defaultModuleId: IEEE754_MODULE_IDS[0] ?? 'ieee-m1',
    defaultProgress: makeDefaultProgress(IEEE754_MODULE_IDS[0] ?? 'ieee-m1'),
  },
  {
    courseId: 'microprocessor',
    bundleKey: 'microprocessor',
    storageKey: 'rbw.courseProgress.microprocessor.v1',
    moduleIds: MICROPROCESSOR_MODULE_IDS,
    validModuleSet: VALID_MICROPROCESSOR_MODULE_SET,
    defaultModuleId: MICROPROCESSOR_MODULE_IDS[0] ?? 'mp-m1',
    defaultProgress: makeDefaultProgress(MICROPROCESSOR_MODULE_IDS[0] ?? 'mp-m1'),
  },
  {
    courseId: 'engineering-math',
    bundleKey: 'engineering-math',
    storageKey: 'rbw.courseProgress.engMath.v1',
    moduleIds: ENG_MATH_MODULE_IDS,
    validModuleSet: VALID_ENG_MATH_MODULE_SET,
    defaultModuleId: ENG_MATH_MODULE_IDS[0] ?? 'em-m1',
    defaultProgress: makeDefaultProgress(ENG_MATH_MODULE_IDS[0] ?? 'em-m1'),
  },
  {
    courseId: 'german-reading',
    bundleKey: 'german-reading',
    storageKey: 'rbw.courseProgress.german-reading.v1',
    moduleIds: GERMAN_READING_MODULE_IDS,
    validModuleSet: VALID_GERMAN_READING_MODULE_SET,
    defaultModuleId: GERMAN_READING_MODULE_IDS[0] ?? 'ger-m1',
    defaultProgress: makeDefaultProgress(GERMAN_READING_MODULE_IDS[0] ?? 'ger-m1'),
  },
] as const;

export const MATH_PROGRESS_SPEC_BY_COURSE: Readonly<Record<MathCourseId, MathCourseProgressSpec>> = {
  probability: MATH_COURSE_PROGRESS_SPECS[0],
  'signals-systems': MATH_COURSE_PROGRESS_SPECS[1],
  'linear-algebra': MATH_COURSE_PROGRESS_SPECS[2],
  ieee754: MATH_COURSE_PROGRESS_SPECS[3],
  microprocessor: MATH_COURSE_PROGRESS_SPECS[4],
  'engineering-math': MATH_COURSE_PROGRESS_SPECS[5],
  'german-reading': MATH_COURSE_PROGRESS_SPECS[6],
};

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
  validModuleSet?: ReadonlySet<string>,
  defaultModuleId: string = PROBABILITY_MODULE_IDS[0] ?? 'prob-m1'
): MathCourseProgress | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const obj = raw as Record<string, unknown>;
  const rawModuleId = typeof obj.activeModuleId === 'string' ? obj.activeModuleId.trim() : '';
  const activeModuleId =
    rawModuleId.length > 0 && (!validModuleSet || validModuleSet.has(rawModuleId))
      ? rawModuleId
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

export function parseMathCourseProgressOrFallback(
  raw: unknown,
  courseId: MathCourseId
): MathCourseProgress {
  const spec = MATH_PROGRESS_SPEC_BY_COURSE[courseId];
  return (
    sanitizeMathCourseProgress(raw, spec.validModuleSet, spec.defaultModuleId) ??
    spec.defaultProgress
  );
}

export function sanitizeMathProgressBundle(
  raw: unknown
): CloudMathProgressBundle | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const obj = raw as Record<string, unknown>;
  const bundle: CloudMathProgressBundle = {};
  let hasAny = false;

  for (const spec of MATH_COURSE_PROGRESS_SPECS) {
    let rawCourse = obj[spec.bundleKey];
    if (rawCourse === undefined && spec.aliasBundleKeys) {
      for (const aliasKey of spec.aliasBundleKeys) {
        if (obj[aliasKey] !== undefined) {
          rawCourse = obj[aliasKey];
          break;
        }
      }
    }
    const clean = sanitizeMathCourseProgress(rawCourse, spec.validModuleSet, spec.defaultModuleId);
    if (clean) {
      bundle[spec.bundleKey] = clean;
      hasAny = true;
    }
  }

  return hasAny ? bundle : undefined;
}

export function toCloudMathProgressBundle(
  byCourse: Partial<Record<MathCourseId, MathCourseProgress | undefined>>
): CloudMathProgressBundle | undefined {
  const bundle: CloudMathProgressBundle = {};
  let hasAny = false;
  for (const spec of MATH_COURSE_PROGRESS_SPECS) {
    const progress = byCourse[spec.courseId];
    if (progress) {
      bundle[spec.bundleKey] = progress;
      hasAny = true;
    }
  }
  return hasAny ? bundle : undefined;
}

export function mergeMathCourseProgress(
  local?: MathCourseProgress,
  cloud?: MathCourseProgress,
  validModuleSet?: ReadonlySet<string>,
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

export function mergeMathProgressBundles(
  local?: CloudMathProgressBundle,
  cloud?: CloudMathProgressBundle
): CloudMathProgressBundle | undefined {
  const mergedBundle: CloudMathProgressBundle = {};
  let hasAny = false;

  for (const spec of MATH_COURSE_PROGRESS_SPECS) {
    const merged = mergeMathCourseProgress(
      local?.[spec.bundleKey],
      cloud?.[spec.bundleKey],
      spec.validModuleSet,
      spec.defaultModuleId
    );
    if (merged) {
      mergedBundle[spec.bundleKey] = merged;
      hasAny = true;
    }
  }

  return hasAny ? mergedBundle : undefined;
}

export function extractMathProgressByCourseFromBundle(
  bundle?: CloudMathProgressBundle
): Partial<Record<MathCourseId, MathCourseProgress>> {
  const out: Partial<Record<MathCourseId, MathCourseProgress>> = {};
  if (!bundle) return out;
  const rawMap = bundle as Record<string, MathCourseProgress | undefined>;
  for (const spec of MATH_COURSE_PROGRESS_SPECS) {
    let found = bundle[spec.bundleKey];
    if (!found && spec.aliasBundleKeys) {
      for (const alias of spec.aliasBundleKeys) {
        if (rawMap[alias]) {
          found = rawMap[alias];
          break;
        }
      }
    }
    if (found) out[spec.courseId] = found;
  }
  return out;
}
