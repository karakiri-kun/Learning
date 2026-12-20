import type { MathCourseSpec, MathModuleSpec } from '../../../types/course.ts';
import { IEEE_MODULES_1_TO_4 } from './ieeeModules1To4.ts';
import { IEEE_MODULES_5_TO_7 } from './ieeeModules5To7.ts';
import { IEEE_MODULES_8_TO_10 } from './ieeeModules8To10.ts';

export const IEEE754_MODULES: readonly MathModuleSpec[] = [
  ...IEEE_MODULES_1_TO_4,
  ...IEEE_MODULES_5_TO_7,
  ...IEEE_MODULES_8_TO_10,
];

export const IEEE754_COURSE_SPEC: MathCourseSpec = {
  courseId: 'ieee754',
  title: 'IEEE Std 754-2019',
  courseCode: 'IEEE-754',
  textbook: 'IEEE Std 754-2019 Clauses 3–11 · Floating-Point Arithmetic Standard',
  examFocusNote:
    'Master binary and decimal floating-point representation, all 5 rounding modes, NaN payloads & totalOrder, single-rounded FMA, IEEE remainder, Pmin round-trip precision, sticky exception flags, DPD decimal cohorts, 2019 augmented arithmetic & min/max, and Clause 10–11 reproducibility.',
  modules: IEEE754_MODULES,
};
