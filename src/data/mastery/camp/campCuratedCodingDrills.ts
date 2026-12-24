/**
 * Curated Coding Drills Registry & Offline Selector (`src/data/mastery/camp/campCuratedCodingDrills.ts`).
 *
 * Derives `ALL_CURATED_CODING_DRILLS`, `CURATED_BUG_SURGERY`, and `CURATED_WRITE_SCRATCH`
 * directly from `CURRICULUM_BUNDLES` (split by track across `scalarCompoundCuratedDrills.ts`,
 * `operatorBitwiseCuratedDrills.ts`, and `ieee754CuratedDrills.ts`).
 */
import type {
  DrillDifficulty,
  DrillSkillFocus,
  TutorResponse,
} from '../../../types/workbench.ts';
import {
  COMPOUND_CURATED_DRILLS,
  SCALAR_CURATED_DRILLS,
  type CampCuratedCodingDrill,
} from './scalarCompoundCuratedDrills.ts';
import {
  BITWISE_PRELIM_CURATED_DRILLS,
  OPERATOR_CURATED_DRILLS,
} from './operatorBitwiseCuratedDrills.ts';
import { IEEE754_CURATED_DRILLS } from './ieee754CuratedDrills.ts';

export type { CampCuratedCodingDrill };
export {
  SCALAR_CURATED_DRILLS,
  COMPOUND_CURATED_DRILLS,
  OPERATOR_CURATED_DRILLS,
  BITWISE_PRELIM_CURATED_DRILLS,
  IEEE754_CURATED_DRILLS,
};

export const ALL_CURATED_CODING_DRILLS: readonly CampCuratedCodingDrill[] = [
  ...SCALAR_CURATED_DRILLS,
  ...COMPOUND_CURATED_DRILLS,
  ...OPERATOR_CURATED_DRILLS,
  ...BITWISE_PRELIM_CURATED_DRILLS,
  ...IEEE754_CURATED_DRILLS,
];

export const CURATED_BUG_SURGERY: readonly CampCuratedCodingDrill[] =
  ALL_CURATED_CODING_DRILLS.filter((d) => d.mode === 'fix-bug');

export const CURATED_WRITE_SCRATCH: readonly CampCuratedCodingDrill[] =
  ALL_CURATED_CODING_DRILLS.filter((d) => d.mode === 'scratch-challenge');

export function pickFallbackCodingDrill(params: {
  mode: 'fix-bug' | 'scratch-challenge';
  nuanceId: string;
  skillFocus: Exclude<DrillSkillFocus, 'auto'>;
  microSkillId?: string;
  usedTitles: readonly string[];
}): TutorResponse {
  const pool = params.mode === 'fix-bug' ? CURATED_BUG_SURGERY : CURATED_WRITE_SCRATCH;
  const used = new Set(params.usedTitles.map((t) => t.trim().toLowerCase()));

  if (params.microSkillId) {
    const exactKcSameMode = ALL_CURATED_CODING_DRILLS.find(
      (item) =>
        item.microSkillId === params.microSkillId &&
        item.drill.mode === params.mode &&
        !used.has(item.drill.title.trim().toLowerCase())
    );
    if (exactKcSameMode) return exactKcSameMode.drill;
    const exactKcAnyMode = ALL_CURATED_CODING_DRILLS.find(
      (item) =>
        item.microSkillId === params.microSkillId &&
        !used.has(item.drill.title.trim().toLowerCase())
    );
    if (exactKcAnyMode) return exactKcAnyMode.drill;
  }

  const exactNuance = pool.find(
    (item) => item.nuanceId === params.nuanceId && !used.has(item.drill.title.trim().toLowerCase())
  );
  if (exactNuance) return exactNuance.drill;

  const bySkill = pool.find(
    (item) =>
      item.skillFocus === params.skillFocus && !used.has(item.drill.title.trim().toLowerCase())
  );
  if (bySkill) return bySkill.drill;

  const anyFresh = pool.find((item) => !used.has(item.drill.title.trim().toLowerCase()));
  if (anyFresh) return anyFresh.drill;

  if (params.microSkillId) {
    const kcEvenIfUsed = ALL_CURATED_CODING_DRILLS.find(
      (item) => item.microSkillId === params.microSkillId
    );
    if (kcEvenIfUsed) return kcEvenIfUsed.drill;
  }

  const exactEvenIfUsed = pool.find((item) => item.nuanceId === params.nuanceId);
  return (exactEvenIfUsed ?? pool[0]).drill;
}

/**
 * Selects an authoritative, `rustc`-verified curated drill for offline / no-API-key progression.
 * Accepts both `{ lessonIds, excludedTitles }` (server signature) and
 * `{ targetLessonIds, activeLessonId, excludeTitles }` (client signature).
 */
export function pickCuratedOfflineDrill(params: {
  mode?: 'fix-bug' | 'scratch-challenge';
  lessonIds?: readonly number[];
  targetLessonIds?: readonly number[];
  activeLessonId?: number;
  skillFocus?: DrillSkillFocus;
  microSkillId?: string;
  difficulty?: DrillDifficulty;
  excludedTitles?: readonly string[];
  excludeTitles?: readonly string[];
}): TutorResponse & { mode: 'fix-bug' | 'scratch-challenge' } {
  const mode = params.mode ?? 'scratch-challenge';
  const rawLessonIds =
    params.lessonIds ??
    params.targetLessonIds ??
    (typeof params.activeLessonId === 'number' ? [params.activeLessonId] : [1]);
  const cleanIds = rawLessonIds.filter(
    (id): id is number => typeof id === 'number' && Number.isInteger(id) && id >= 1 && id <= 14
  );
  const targetLesson =
    cleanIds.length > 0
      ? Math.max(...cleanIds)
      : typeof params.activeLessonId === 'number'
        ? params.activeLessonId
        : 1;
  const isCombinedRequest = cleanIds.length >= 2 && cleanIds.some((id) => id < targetLesson);
  const rawExcluded = params.excludedTitles ?? params.excludeTitles ?? [];
  const used = new Set(rawExcluded.map((t) => t.trim().toLowerCase()));

  const preferredPool = mode === 'fix-bug' ? CURATED_BUG_SURGERY : CURATED_WRITE_SCRATCH;
  const secondaryPool = mode === 'fix-bug' ? CURATED_WRITE_SCRATCH : CURATED_BUG_SURGERY;
  const combinedPool = [...preferredPool, ...secondaryPool];

  const isFresh = (entry: CampCuratedCodingDrill) =>
    !used.has(entry.drill.title.trim().toLowerCase());
  const withinScope = (entry: CampCuratedCodingDrill) =>
    entry.lessons.includes(targetLesson) && entry.lessons.every((id) => id <= targetLesson);

  const toResult = (entry: CampCuratedCodingDrill) => ({
    ...entry.drill,
    mode: entry.mode,
    fallback: true,
  });

  if (params.microSkillId) {
    const exactFreshPreferred = preferredPool.find(
      (e) => e.microSkillId === params.microSkillId && withinScope(e) && isFresh(e)
    );
    if (exactFreshPreferred) return toResult(exactFreshPreferred);

    const exactFreshAny = combinedPool.find(
      (e) => e.microSkillId === params.microSkillId && withinScope(e) && isFresh(e)
    );
    if (exactFreshAny) return toResult(exactFreshAny);

    const exactAny = combinedPool.find(
      (e) => e.microSkillId === params.microSkillId && withinScope(e)
    );
    if (exactAny) return toResult(exactAny);
  }

  if (isCombinedRequest) {
    const isMultiLesson = (entry: CampCuratedCodingDrill) =>
      withinScope(entry) && entry.lessons.some((id) => id < targetLesson);

    const freshMultiPreferred = preferredPool.find((e) => isMultiLesson(e) && isFresh(e));
    if (freshMultiPreferred) return toResult(freshMultiPreferred);

    const freshMultiAny = combinedPool.find((e) => isMultiLesson(e) && isFresh(e));
    if (freshMultiAny) return toResult(freshMultiAny);

    const anyMulti = combinedPool.find(isMultiLesson);
    if (anyMulti) return toResult(anyMulti);
  } else {
    const isSingleLesson = (entry: CampCuratedCodingDrill) =>
      entry.lessons.length === 1 && entry.lessons[0] === targetLesson;

    const freshSinglePreferred = preferredPool.find((e) => isSingleLesson(e) && isFresh(e));
    if (freshSinglePreferred) return toResult(freshSinglePreferred);

    const freshSingleAny = combinedPool.find((e) => isSingleLesson(e) && isFresh(e));
    if (freshSingleAny) return toResult(freshSingleAny);

    const anySingle = combinedPool.find(isSingleLesson);
    if (anySingle) return toResult(anySingle);
  }

  const freshScoped = combinedPool.find((e) => withinScope(e) && isFresh(e));
  if (freshScoped) return toResult(freshScoped);

  const anyScoped = combinedPool.find(withinScope);
  if (anyScoped) return toResult(anyScoped);

  return toResult(preferredPool[0]);
}

export function toOfflineTutorDrillResponse(
  drillOrEntry: CampCuratedCodingDrill | (TutorResponse & { mode?: 'fix-bug' | 'scratch-challenge' })
): TutorResponse {
  if ('drill' in drillOrEntry && drillOrEntry.drill) {
    return {
      ...drillOrEntry.drill,
      mode: drillOrEntry.mode,
      compilerVerified: true,
      fallback: true,
    };
  }
  return {
    ...(drillOrEntry as TutorResponse),
    compilerVerified: true,
    fallback: true,
  };
}
