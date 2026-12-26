import {
  getCachedCourseModuleCatalog,
  registerCourseModuleCatalog,
  type CourseModuleCatalogApi,
} from './courseModuleCatalogCache.ts';

export {
  getCachedCourseModuleCatalog,
  registerCourseModuleCatalog,
  type CourseModuleCatalogApi,
};

let inflightLoad: Promise<CourseModuleCatalogApi> | null = null;

/**
 * Lazily loads `src/data/courseModuleCatalog.ts` off `/` Home and caches it
 * in memory so subsequent reads are synchronous and flicker-free.
 */
export function loadCourseModuleCatalog(): Promise<CourseModuleCatalogApi> {
  const existing = getCachedCourseModuleCatalog();
  if (existing) return Promise.resolve(existing);
  if (!inflightLoad) {
    inflightLoad = import('./courseModuleCatalog.ts')
      .then((mod) => {
        const api: CourseModuleCatalogApi = {
          getMathPlannerModules: mod.getMathPlannerModules,
          getMathPlannerModuleById: mod.getMathPlannerModuleById,
          getMathCuratedItemIdSet: mod.getMathCuratedItemIdSet,
        };
        registerCourseModuleCatalog(api);
        inflightLoad = null;
        return api;
      })
      .catch((err) => {
        inflightLoad = null;
        throw err;
      });
  }
  return inflightLoad;
}
