import type { MathCourseSpec } from '../../../types/course.ts';
import { GERMAN_READING_MODULES as GER_M1_TO_M5_MODULES } from './gerM1ToM5Modules.ts';
import { GER_M6_TO_M12_MODULES } from './gerM6ToM12Modules.ts';

export const GERMAN_READING_MODULES = [
  ...GER_M1_TO_M5_MODULES,
  ...GER_M6_TO_M12_MODULES,
];

export const GERMAN_READING_COURSE_SPEC: MathCourseSpec = {
  courseId: 'german-reading',
  title: 'German for Reading',
  courseCode: 'GER-101',
  textbook:
    'April Wilson, German Quickly (Ch. 1–36) · Karl C. Sandberg & John R. Wendel, German for Reading (Ch. 1–24, §§1–80)',
  examFocusNote:
    'Complete 12-topic mechanical reading-comprehension track built for parsing Freud, Nietzsche, and humanities prose: cognates & consonant shifts, V2 & verb-final brackets, four-case disambiguation, adjectives/prepositions, verb prefixes & modals, past tenses, relative clauses, reflexives/da-wo traps, overloaded adjectives, passive & werden, and Konjunktiv I/II.',
  modules: GERMAN_READING_MODULES,
};
