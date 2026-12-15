import type {
  MathCourseSpec,
  MathModuleSpec,
  MathProblem,
  MathTrapCheck,
} from '../../../types/course.ts';
import { balanceMathCourseChoices } from '../../../utils/choiceBalance.ts';
import { SIGNALS_MODULES_1_TO_3 } from './snsModules1To3.ts';
import { SIGNALS_MODULES_4_TO_6 } from './snsModules4To6.ts';
import { SIGNALS_MODULES_7_TO_9 } from './snsModules7To9.ts';
import { SIGNALS_MODULES_10_TO_11 } from './snsModules10To11.ts';

export const SIGNALS_COURSE_SPEC: MathCourseSpec = {
  courseId: 'signals-systems',
  title: 'Signals & Systems',
  courseCode: 'EE-SNS',
  textbook: 'S. Haykin & B. Van Veen, Signals and Systems; MIT 6.003 Lecture Notes',
  examFocusNote:
    'Learn how signals behave in time and frequency, how analog audio becomes digital samples, and how filters shape real-world engineering systems.',
  modules: balanceMathCourseChoices(
    [
      ...SIGNALS_MODULES_1_TO_3,
      ...SIGNALS_MODULES_4_TO_6,
      ...SIGNALS_MODULES_7_TO_9,
      ...SIGNALS_MODULES_10_TO_11,
    ],
    'signals-systems'
  ),
};

export const SIGNALS_MODULES: readonly MathModuleSpec[] = SIGNALS_COURSE_SPEC.modules;

export const ALL_SIGNALS_PROBLEMS: readonly MathProblem[] = SIGNALS_MODULES.flatMap(
  (m) => m.problems
);

export const ALL_SIGNALS_TRAPS: readonly MathTrapCheck[] = SIGNALS_MODULES.flatMap(
  (m) => m.traps
);

export function getSignalsModuleById(moduleId: string): MathModuleSpec {
  return (
    SIGNALS_MODULES.find((m) => m.id === moduleId) ?? SIGNALS_MODULES[0]
  );
}
