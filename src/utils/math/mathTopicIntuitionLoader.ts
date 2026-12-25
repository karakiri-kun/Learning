import type { MathModuleSpec } from '../../types/course.ts';
import type { MathTopicIntuition } from '../../data/courses/mathTopicIntuitionData.ts';

export type { MathTopicIntuition };

let cachedIntuitions: Readonly<Record<string, MathTopicIntuition>> | null = null;
let inflightIntuitions: Promise<Readonly<Record<string, MathTopicIntuition>>> | null = null;

export function buildFallbackMathTopicIntuition(module: MathModuleSpec): MathTopicIntuition {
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

export function isMathTopicIntuitionsLoaded(): boolean {
  return cachedIntuitions !== null;
}

export function getCachedMathTopicIntuition(moduleId: string): MathTopicIntuition | null {
  return cachedIntuitions?.[moduleId] ?? null;
}

export function loadMathTopicIntuitions(): Promise<Readonly<Record<string, MathTopicIntuition>>> {
  if (cachedIntuitions) return Promise.resolve(cachedIntuitions);
  if (inflightIntuitions) return inflightIntuitions;
  inflightIntuitions = import('../../data/courses/mathTopicIntuitionData.ts')
    .then((mod) => {
      cachedIntuitions = mod.MATH_TOPIC_INTUITION_BY_MODULE;
      inflightIntuitions = null;
      return cachedIntuitions;
    })
    .catch((err) => {
      inflightIntuitions = null;
      throw err;
    });
  return inflightIntuitions;
}

export async function loadMathTopicIntuition(module: MathModuleSpec): Promise<MathTopicIntuition> {
  const intuitions = await loadMathTopicIntuitions();
  return intuitions[module.id] ?? buildFallbackMathTopicIntuition(module);
}
