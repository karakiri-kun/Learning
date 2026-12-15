import type { PredictQuestion } from '../types/workbench.ts';
import { balancePredictQuestions } from '../utils/choiceBalance.ts';
import { CURRICULUM_BUNDLES } from './curriculumBundles.ts';
import { DIFFICULTY_META, SKILL_FOCUS_META } from './mastery/metadata.ts';

export { DIFFICULTY_META, SKILL_FOCUS_META };

export const MASTERY_PREDICT_BANK: PredictQuestion[] = balancePredictQuestions(
  CURRICULUM_BUNDLES.flatMap((bundle) => [...bundle.predictQuestions]),
  'rust-predict'
);
