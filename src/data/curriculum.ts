/**
 * Curriculum Single Source of Truth (`DEFAULT_LESSONS`).
 * Derived automatically from co-located bundles in `src/data/curriculumBundles.ts`.
 */
import type { CurriculumRules, LessonSpec } from '../types/workbench.ts';
import {
  CORE_RUST_GLOSSARY,
  DEFAULT_ALLOWED_SYNTAX,
  DEFAULT_FORBIDDEN_CONCEPTS,
} from './lessons/rules.ts';
import { CURRICULUM_BUNDLES } from './curriculumBundles.ts';

export { CORE_RUST_GLOSSARY, DEFAULT_ALLOWED_SYNTAX, DEFAULT_FORBIDDEN_CONCEPTS };

export const DEFAULT_LESSONS: LessonSpec[] = CURRICULUM_BUNDLES.flatMap(
  (bundle) => [...bundle.lessons]
);

export const DEFAULT_CURRICULUM_RULES: CurriculumRules = {
  version: 1,
  allowedSyntax: DEFAULT_ALLOWED_SYNTAX,
  forbiddenConcepts: DEFAULT_FORBIDDEN_CONCEPTS,
  lessonNotes: Object.fromEntries(
    DEFAULT_LESSONS.map((lesson) => [lesson.id, lesson.coachNote])
  ) as Record<number, string>,
};
