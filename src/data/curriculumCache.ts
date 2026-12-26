import type { CurriculumRules, LessonSpec } from '../types/workbench.ts';

export interface LoadedCurriculumPayload {
  lessons: LessonSpec[];
  rules: CurriculumRules;
}

let cachedPayload: LoadedCurriculumPayload | null = null;

/**
 * Registers the full curriculum payload synchronously when `src/data/curriculum.ts`
 * is evaluated (either via dynamic import or direct import in tests/CodeLab).
 */
export function registerFullCurriculum(
  lessons: LessonSpec[],
  rules: CurriculumRules
): void {
  cachedPayload = { lessons, rules };
}

export function getCachedCurriculumPayload(): LoadedCurriculumPayload | null {
  return cachedPayload;
}

export function getCachedFullLessons(): LessonSpec[] | null {
  return cachedPayload?.lessons ?? null;
}

export function getCachedFullRules(): CurriculumRules | null {
  return cachedPayload?.rules ?? null;
}
