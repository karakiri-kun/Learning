import type { MathCourseSpec } from '../../../types/course.ts';
import { GERMAN_READING_MODULES } from './gerM1ToM5Modules.ts';

export { GERMAN_READING_MODULES };

export const GERMAN_READING_COURSE_SPEC: MathCourseSpec = {
  courseId: 'german-reading',
  title: 'German for Reading',
  courseCode: 'GER-101',
  textbook:
    'April Wilson, German Quickly (Ch. 1–6, pp. 1–63) · Karl C. Sandberg & John R. Wendel, German for Reading (Ch. 1–3, pp. 1–42)',
  examFocusNote:
    'Mechanical reading-comprehension track built for parsing Freud and humanities prose: cognates & consonant shifts, V2 & verb-final brackets, four-case disambiguation, adjective vs. adverb signals, and preposition case shortcuts.',
  modules: GERMAN_READING_MODULES,
};
