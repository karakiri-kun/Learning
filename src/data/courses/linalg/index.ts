import type { MathCourseSpec, MathModuleSpec } from '../../../types/course.ts';
import { balanceMathCourseChoices } from '../../../utils/choiceBalance.ts';
import { LINALG_MODULES_1_TO_4 } from './linalgModules1To4.ts';
import { LINALG_MODULES_5_TO_7 } from './linalgModules5To7.ts';
import { LINALG_MODULES_8_TO_10 } from './linalgModules8To10.ts';

export const LINALG_MODULES: readonly MathModuleSpec[] = balanceMathCourseChoices(
  [
    ...LINALG_MODULES_1_TO_4,
    ...LINALG_MODULES_5_TO_7,
    ...LINALG_MODULES_8_TO_10,
  ],
  'linear-algebra'
);

export const LINALG_COURSE_SPEC: MathCourseSpec = {
  courseId: 'linear-algebra',
  title: 'Linear Algebra (VMLS)',
  courseCode: 'EE-ALIN',
  textbook:
    'Stephen Boyd & Lieven Vandenberghe, Introduction to Applied Linear Algebra: Vectors, Matrices, and Least Squares (VMLS) · Aljabar Linear Lanjut',
  examFocusNote:
    'Work comfortably with vectors, angles, matrices, linear systems, and best-fit data models through step-by-step practice and visual intuition.',
  modules: LINALG_MODULES,
};
