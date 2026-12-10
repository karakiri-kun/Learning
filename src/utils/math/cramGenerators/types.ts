/**
 * Shared contracts & deterministic seeded PRNG helpers for the On-Site
 * Parametric Problem & Concept-Brief Engine.
 */

import type { SurgicalDrillCourseId } from '../../diagnostics/surgicalDrillEngine.ts';
import type { CramDifficultyTier } from '../cramBktMastery.ts';

export interface ConceptSymbolMeaning {
  readonly symbol: string;
  readonly meaning: string;
}

export interface ConceptLessonCard {
  readonly plainEnglish: string;
  readonly formula: string;
  readonly symbolGlossary: readonly ConceptSymbolMeaning[];
  readonly workedExample: string;
  readonly examTrap: string;
}

export interface GeneratedChoiceOption {
  readonly id: 'a' | 'b' | 'c' | 'd';
  readonly label: string;
  /** Specific bug diagnosis shown if the learner picks this wrong distractor */
  readonly diagnosticBug?: string;
}

export interface GeneratedDrillProblem {
  readonly seed: number;
  readonly conceptId: string;
  readonly stageId: string;
  readonly tier: CramDifficultyTier;
  readonly inputMode: 'choice' | 'numeric';
  readonly tag: string;
  readonly prompt: string;
  readonly choices?: readonly GeneratedChoiceOption[];
  readonly correctChoiceId?: 'a' | 'b' | 'c' | 'd';
  readonly expectedNumeric?: number;
  readonly tolerance?: number;
  readonly numericPlaceholder?: string;
  readonly numericUnit?: string;
  readonly canonicalAnswer: string;
  readonly stepByStepSolution: readonly string[];
  readonly why: string;
}

export interface ProceduralConceptFamily {
  readonly conceptId: string;
  readonly stageId: string;
  readonly courseId: SurgicalDrillCourseId;
  readonly relatedItemId: string;
  readonly title: string;
  readonly shortTag: string;
  readonly lesson: ConceptLessonCard;
  readonly generate: (seed: number, tier: CramDifficultyTier) => GeneratedDrillProblem;
}

export interface SeededRng {
  readonly next: () => number;
  readonly int: (min: number, max: number) => number;
  readonly pick: <T>(items: readonly T[]) => T;
}

/**
 * Fast, deterministic Mulberry32 PRNG for reproducible on-site problem generation.
 */
export function createSeededRng(seed: number): SeededRng {
  let state = (seed >>> 0) || 1;
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const int = (min: number, max: number) => min + Math.floor(next() * (max - min + 1));
  const pick = <T>(items: readonly T[]): T => items[Math.floor(next() * items.length)];
  return { next, int, pick };
}

/**
 * Deterministically shuffles raw options and assigns option letters 'a'..'d',
 * returning both the shuffled options and the exact winning letter.
 */
export function buildShuffledChoices(
  rng: SeededRng,
  rawOptions: readonly { label: string; isCorrect: boolean; diagnosticBug?: string }[]
): { choices: readonly GeneratedChoiceOption[]; correctChoiceId: 'a' | 'b' | 'c' | 'd' } {
  const copy = [...rawOptions];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng.next() * (i + 1));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  const letters = ['a', 'b', 'c', 'd'] as const;
  let correctChoiceId: 'a' | 'b' | 'c' | 'd' = 'a';
  const choices: GeneratedChoiceOption[] = copy.slice(0, 4).map((opt, idx) => {
    const id = letters[idx];
    if (opt.isCorrect) correctChoiceId = id;
    return {
      id,
      label: opt.label,
      diagnosticBug: opt.diagnosticBug,
    };
  });
  return { choices, correctChoiceId };
}

export function roundTo(val: number, decimals = 2): number {
  const f = Math.pow(10, decimals);
  return Math.round(val * f) / f;
}
