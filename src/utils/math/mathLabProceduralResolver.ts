import type {
  MathModuleSpec,
  MathProblem,
  MathTrapCheck,
} from '../../types/course';
import type { CramBktStore } from '../../utils/math/cramBktMastery';
import {
  buildProceduralLabProblem,
  buildProceduralLabTrap,
  getProceduralFamiliesForLabItem,
} from './proceduralCourseAdapter';
import {
  generateProceduralDesignVariation,
  type ProceduralConceptFamily,
} from './cramGenerators';

export type ActiveMathLabItem =
  | { kind: 'problem'; problem: MathProblem }
  | { kind: 'trap'; trap: MathTrapCheck };

export type ResolvedProceduralItem =
  | {
      kind: 'problem';
      problem: MathProblem;
      family: ProceduralConceptFamily;
      seed: number;
    }
  | {
      kind: 'trap';
      trap: MathTrapCheck;
      family: ProceduralConceptFamily;
      seed: number;
      diagnosticByChoiceId: Record<string, string>;
    };

export function resolveProceduralLabItem(params: {
  activeItem: ActiveMathLabItem;
  useOriginalAnchor: boolean;
  sessionSeed: number;
  variationCount: number;
  itemKey: string;
  generationBkt: CramBktStore;
}): ResolvedProceduralItem | null {
  const {
    activeItem,
    useOriginalAnchor,
    sessionSeed,
    variationCount,
    itemKey,
    generationBkt,
  } = params;
  if (useOriginalAnchor) return null;
  const forcedSeed =
    ((sessionSeed * 131 + variationCount * 53 + itemKey.length * 19) >>> 0) || 7;
  if (activeItem.kind === 'problem') {
    const designVariation = generateProceduralDesignVariation(activeItem.problem, forcedSeed);
    if (designVariation) {
      const family = getProceduralFamiliesForLabItem(activeItem.problem.moduleId, activeItem.problem.id)[0];
      if (family) {
        return {
          kind: 'problem',
          problem: designVariation,
          family,
          seed: forcedSeed,
        };
      }
    }
    const built = buildProceduralLabProblem({
      baseProblem: activeItem.problem,
      variationIndex: variationCount,
      bktStore: generationBkt,
      forcedSeed,
    });
    return built
      ? {
          kind: 'problem',
          problem: built.problem,
          family: built.family,
          seed: built.seed,
        }
      : null;
  }
  const built = buildProceduralLabTrap({
    baseTrap: activeItem.trap,
    variationIndex: variationCount,
    bktStore: generationBkt,
    forcedSeed,
  });
  return built
    ? {
        kind: 'trap',
        trap: built.trap,
        family: built.family,
        seed: built.seed,
        diagnosticByChoiceId: built.diagnosticByChoiceId,
      }
    : null;
}

export function getActiveItemStepLabel(
  activeItem: ActiveMathLabItem,
  module: MathModuleSpec
): { itemLabel: string; topicLabel: string } {
  const itemLabel =
    activeItem.kind === 'problem'
      ? activeItem.problem.category === 'case-study'
        ? 'Case Study'
        : `Problem ${activeItem.problem.stepNumber}`
      : 'Concept Check';
  return {
    itemLabel,
    topicLabel: `Topic ${module.number} · ${module.shortTitle}`,
  };
}
