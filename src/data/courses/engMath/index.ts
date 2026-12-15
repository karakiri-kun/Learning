import type { MathCourseSpec, MathModuleSpec } from '../../../types/course.ts';
import { balanceMathCourseChoices } from '../../../utils/choiceBalance.ts';
import { ENG_MATH_MODULES_1_TO_4 } from './emModules1To4.ts';
import { ENG_MATH_MODULES_5_TO_8 } from './emModules5To8.ts';
import { ENG_MATH_MODULES_9_TO_12 } from './emModules9To12.ts';

export const ENG_MATH_MODULES: readonly MathModuleSpec[] = balanceMathCourseChoices(
  [
    ...ENG_MATH_MODULES_1_TO_4,
    ...ENG_MATH_MODULES_5_TO_8,
    ...ENG_MATH_MODULES_9_TO_12,
  ],
  'engineering-math'
);

export const ENG_MATH_COURSE_SPEC: MathCourseSpec = {
  courseId: 'engineering-math',
  title: 'Engineering Mathematics IA',
  courseCode: 'MA2072',
  textbook: 'Erwin Kreyszig, Advanced Engineering Mathematics (10th Ed., Ch. 7–10) · Howard Anton (12th Ed.)',
  examFocusNote:
    'Closed-book, no-calculator MA2072 format: M1–M6 target UTS (RREF consistency, det/cofactor/Cramer, subspaces, rank-nullity, weighted RHKD, eigen-diagonalization); M7–M12 target UAS (grad/div/curl, Jacobians, line/surface integrals, Green, Gauss & Stokes).',
  modules: ENG_MATH_MODULES,
};
