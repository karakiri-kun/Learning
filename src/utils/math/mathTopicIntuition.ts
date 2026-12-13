import type { MathModuleSpec } from '../../types/course.ts';
import {
  MATH_TOPIC_INTUITION_BY_MODULE,
  type MathTopicIntuition,
} from '../../data/courses/mathTopicIntuitionData.ts';

export type { MathTopicIntuition };

export function getMathTopicIntuition(module: MathModuleSpec): MathTopicIntuition {
  const curated = MATH_TOPIC_INTUITION_BY_MODULE[module.id];
  if (curated) return curated;

  const firstFormula = module.formulas[0];
  return {
    coreIdea: module.summary,
    variables: module.bilingualTerms.slice(0, 3).map((t) => ({
      symbol: t.en,
      meaning: t.id,
    })),
    workedRecipe: {
      example: firstFormula
        ? `${firstFormula.label}: ${firstFormula.expression}`
        : module.title,
      result: firstFormula?.note ?? module.textbookRef,
    },
    visualPrompt: `Experiment with the interactive ${module.shortTitle} visual below before solving.`,
  };
}
