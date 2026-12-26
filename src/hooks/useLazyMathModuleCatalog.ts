import { useEffect, useState } from 'react';
import {
  CATALOG_MATH_COURSE_IDS,
  FIRST_MATH_MODULE_SUMMARY,
} from '../data/courseSummaryCatalog';
import {
  getCachedCourseModuleCatalog,
  loadCourseModuleCatalog,
  type CourseModuleCatalogApi,
} from '../data/courseModuleCatalogLoader';
import type { MathCourseId, MathCourseProgress } from '../types/course';

/**
 * Loads the 88-module detail catalog lazily off `/` Home only when the learner
 * has active math progress beyond Module 1 or completed items requiring curated filtering.
 */
export function useLazyMathModuleCatalog(
  mathProgressByCourse: Readonly<Record<MathCourseId, MathCourseProgress>>
): CourseModuleCatalogApi | null {
  const [moduleCatalog, setModuleCatalog] = useState<CourseModuleCatalogApi | null>(
    getCachedCourseModuleCatalog
  );

  useEffect(() => {
    if (moduleCatalog) return;
    const hasMathProgress = CATALOG_MATH_COURSE_IDS.some((courseId) => {
      const p = mathProgressByCourse[courseId];
      return Boolean(
        p &&
          (p.completedProblemIds.length > 0 ||
            p.passedTrapIds.length > 0 ||
            (p.activeModuleId && p.activeModuleId !== FIRST_MATH_MODULE_SUMMARY[courseId].id))
      );
    });
    if (!hasMathProgress) return;
    let cancelled = false;
    void loadCourseModuleCatalog().then((api) => {
      if (!cancelled) setModuleCatalog(api);
    });
    return () => {
      cancelled = true;
    };
  }, [mathProgressByCourse, moduleCatalog]);

  return moduleCatalog;
}
