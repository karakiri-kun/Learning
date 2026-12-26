/**
 * Curriculum Single Source of Truth (`DEFAULT_LESSONS`).
 * Directly concatenates the 5 lesson modules in exact `CURRICULUM_BUNDLES` order
 * so lesson consumers do not pull task verifiers, Predict questions, or coding drills.
 */
import type { CurriculumRules, LessonSpec } from '../types/workbench.ts';
import {
  CORE_RUST_GLOSSARY,
  DEFAULT_ALLOWED_SYNTAX,
  DEFAULT_FORBIDDEN_CONCEPTS,
} from './lessons/rules.ts';
import { SCALAR_LESSONS } from './lessons/scalarLessons.ts';
import { COMPOUND_LESSONS } from './lessons/compoundLessons.ts';
import { OPERATOR_LESSONS } from './lessons/operatorLessons.ts';
import { IEEE754_PRELIM_LESSONS } from './lessons/ieee754PrelimLessons.ts';
import { IEEE754_LESSONS } from './lessons/ieee754Lessons.ts';
import { registerFullCurriculum } from './curriculumCache.ts';

export { CORE_RUST_GLOSSARY, DEFAULT_ALLOWED_SYNTAX, DEFAULT_FORBIDDEN_CONCEPTS };

export const DEFAULT_LESSONS: LessonSpec[] = [
  ...SCALAR_LESSONS,
  ...COMPOUND_LESSONS,
  ...OPERATOR_LESSONS,
  ...IEEE754_PRELIM_LESSONS,
  ...IEEE754_LESSONS,
];

export const DEFAULT_CURRICULUM_RULES: CurriculumRules = {
  version: 1,
  allowedSyntax: DEFAULT_ALLOWED_SYNTAX,
  forbiddenConcepts: DEFAULT_FORBIDDEN_CONCEPTS,
  lessonNotes: Object.fromEntries(
    DEFAULT_LESSONS.map((lesson) => [lesson.id, lesson.coachNote])
  ) as Record<number, string>,
};

registerFullCurriculum(DEFAULT_LESSONS, DEFAULT_CURRICULUM_RULES);
