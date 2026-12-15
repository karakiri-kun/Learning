import type { MathCourseSpec, MathModuleSpec, MathProblem, MathTrapCheck } from '../../../types/course.ts';
import { balanceMathCourseChoices } from '../../../utils/choiceBalance.ts';
import { PROBABILITY_MODULES_1_TO_3 } from './probModules1To3.ts';
import { PROBABILITY_MODULES_4_TO_6 } from './probModules4To6.ts';
import { PROBABILITY_MODULES_7_TO_8 } from './probModules7To8.ts';
import { PROBABILITY_MODULES_9_TO_10 } from './probModules9To10.ts';

export const PROBABILITY_COURSE_SPEC: MathCourseSpec = {
  courseId: 'probability',
  title: 'Probability & Stochastics',
  courseCode: 'ENCE605020',
  textbook: 'R. D. Yates & D. J. Goodman, Probability and Stochastic Processes (3rd ed.)',
  examFocusNote:
    'Build clear intuition for chance, conditional probability, random distributions, large-sample averages, and step-by-step random processes through guided problems.',
  modules: balanceMathCourseChoices(
    [
      ...PROBABILITY_MODULES_1_TO_3,
      ...PROBABILITY_MODULES_4_TO_6,
      ...PROBABILITY_MODULES_7_TO_8,
      ...PROBABILITY_MODULES_9_TO_10,
    ],
    'probability'
  ),
};

export const PROBABILITY_MODULES: readonly MathModuleSpec[] = PROBABILITY_COURSE_SPEC.modules;

export const ALL_PROBABILITY_PROBLEMS: readonly MathProblem[] = PROBABILITY_MODULES.flatMap(
  (m) => m.problems
);

export const ALL_PROBABILITY_TRAPS: readonly MathTrapCheck[] = PROBABILITY_MODULES.flatMap(
  (m) => m.traps
);

export function getProbabilityModuleById(moduleId: string): MathModuleSpec {
  return (
    PROBABILITY_MODULES.find((m) => m.id === moduleId) ?? PROBABILITY_MODULES[0]
  );
}
