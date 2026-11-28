import type { PredictQuestion } from '../types/workbench.ts';
import { DIFFICULTY_META, SKILL_FOCUS_META } from './mastery/metadata.ts';
import { SCALAR_PREDICT_QUESTIONS } from './mastery/scalarQuestions.ts';
import { COMPOUND_PREDICT_QUESTIONS } from './mastery/compoundQuestions.ts';
import { OPERATOR_PREDICT_QUESTIONS } from './mastery/operatorQuestions.ts';
import { IEEE754_PREDICT_QUESTIONS } from './mastery/ieee754Questions.ts';

export { DIFFICULTY_META, SKILL_FOCUS_META };

export const MASTERY_PREDICT_BANK: PredictQuestion[] = [
  ...SCALAR_PREDICT_QUESTIONS,
  ...COMPOUND_PREDICT_QUESTIONS,
  ...OPERATOR_PREDICT_QUESTIONS,
  ...IEEE754_PREDICT_QUESTIONS,
];
