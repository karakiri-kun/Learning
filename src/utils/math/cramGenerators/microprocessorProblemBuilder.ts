import type { CramDifficultyTier } from '../cramBktMastery.ts';
import { buildNormalizedChoices, type GeneratedDrillProblem, type SeededRng } from './types.ts';
export function buildTieredMpProblem(args: {
  readonly rng: SeededRng;
  readonly seed: number;
  readonly tier: CramDifficultyTier;
  readonly conceptId: string;
  readonly stageId: string;
  readonly tag: string;
  readonly prompt: string;
  readonly expected: number;
  readonly tolerance: number;
  readonly numericPlaceholder: string;
  readonly numericUnit?: string;
  readonly canonicalAnswer: string;
  readonly distractors: readonly { readonly label: string; readonly diagnosticBug: string }[];
  readonly stepByStepSolution: readonly string[];
  readonly why: string;
}): GeneratedDrillProblem {
  if (args.tier === 3) {
    return {
      seed: args.seed,
      conceptId: args.conceptId,
      stageId: args.stageId,
      tier: args.tier,
      inputMode: 'numeric',
      tag: args.tag,
      prompt: args.prompt,
      expectedNumeric: args.expected,
      tolerance: args.tolerance,
      numericPlaceholder: args.numericPlaceholder,
      numericUnit: args.numericUnit,
      canonicalAnswer: args.canonicalAnswer,
      stepByStepSolution: args.stepByStepSolution,
      why: args.why,
    };
  }
  const { choices, correctChoiceId } = buildNormalizedChoices(
    args.rng,
    [
      { label: args.canonicalAnswer, isCorrect: true },
      ...args.distractors.map((d) => ({
        label: d.label,
        isCorrect: false,
        diagnosticBug: d.diagnosticBug,
      })),
    ],
    { padToFour: true, expectedNumeric: args.expected }
  );
  return {
    seed: args.seed,
    conceptId: args.conceptId,
    stageId: args.stageId,
    tier: args.tier,
    inputMode: 'choice',
    tag: args.tag,
    prompt: args.prompt,
    choices,
    correctChoiceId,
    canonicalAnswer: args.canonicalAnswer,
    stepByStepSolution: args.stepByStepSolution,
    why: args.why,
  };
}
