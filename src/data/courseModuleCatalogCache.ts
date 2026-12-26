import type { MathCatalogCourseId, MathPlannerModuleMeta } from './courseSummaryCatalog.ts';

export interface CourseModuleCatalogApi {
  getMathPlannerModules: (courseId: MathCatalogCourseId) => readonly MathPlannerModuleMeta[];
  getMathPlannerModuleById: (
    courseId: MathCatalogCourseId,
    moduleId: string
  ) => MathPlannerModuleMeta;
  getMathCuratedItemIdSet: (courseId: MathCatalogCourseId) => ReadonlySet<string>;
}

let cachedCatalog: CourseModuleCatalogApi | null = null;

/**
 * Registers the full 88-module catalog synchronously when `courseModuleCatalog.ts`
 * is evaluated (via dynamic import in the browser or direct import in tests/scripts).
 */
export function registerCourseModuleCatalog(api: CourseModuleCatalogApi): void {
  cachedCatalog = api;
}

export function getCachedCourseModuleCatalog(): CourseModuleCatalogApi | null {
  return cachedCatalog;
}
