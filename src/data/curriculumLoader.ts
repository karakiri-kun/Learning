import {
  getCachedCurriculumPayload,
  getCachedFullLessons,
  getCachedFullRules,
  registerFullCurriculum,
  type LoadedCurriculumPayload,
} from './curriculumCache.ts';

export {
  getCachedFullLessons,
  getCachedFullRules,
  registerFullCurriculum,
  type LoadedCurriculumPayload,
};

let inflightLoad: Promise<LoadedCurriculumPayload> | null = null;

/**
 * Lazily loads `src/data/curriculum.ts` (`DEFAULT_LESSONS` + `DEFAULT_CURRICULUM_RULES`)
 * and caches the result in memory so subsequent reads are synchronous and flicker-free.
 */
export function loadFullCurriculum(): Promise<LoadedCurriculumPayload> {
  const existing = getCachedCurriculumPayload();
  if (existing) return Promise.resolve(existing);
  if (!inflightLoad) {
    inflightLoad = import('./curriculum.ts')
      .then((mod) => {
        registerFullCurriculum(mod.DEFAULT_LESSONS, mod.DEFAULT_CURRICULUM_RULES);
        inflightLoad = null;
        return getCachedCurriculumPayload()!;
      })
      .catch((err) => {
        inflightLoad = null;
        throw err;
      });
  }
  return inflightLoad;
}
