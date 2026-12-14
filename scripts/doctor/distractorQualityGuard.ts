import { MATH_COURSE_IDS } from '../../src/data/courses/mathCourses.ts';
import { ALL_PROCEDURAL_CONCEPT_FAMILIES } from '../../src/utils/math/cramGenerators/index.ts';
import { CONFESSIONAL_LABEL_RE } from '../../src/utils/math/cramGenerators/choiceNormalizer.ts';
import { buildProceduralBlitzDeck } from '../../src/utils/math/proceduralBlitzGenerator.ts';

const PROBE_SEEDS = [11, 23, 37, 53, 71, 89, 107, 131] as const;

function matchesExpectedPlaceholder(placeholder: string | undefined, expected: number | undefined): boolean {
  if (!placeholder || typeof expected !== 'number' || !Number.isFinite(expected)) return false;
  const trimmed = placeholder.trim();
  const match = trimmed.match(/^e\.g\.?,?\s*(-?\d+(?:\.\d+)?)/i);
  if (!match) return false;
  return Number(match[1]) === expected;
}

/**
 * Automated Anti-Guessing & Distractor-Quality Guard wired into Doctor Check [12].
 * Enforces:
 *   1. Zero confessional / formula-leaking choice labels across all procedural families.
 *   2. Zero dynamic `e.g. ${expectedNumeric}` answer leaks in numeric placeholders.
 *   3. Zero duplicate choice labels (case-insensitive) in any generated choice problem.
 *   4. Quick-ID Blitz anti-length-bias: `correctModel` strictly longest in <= 55% of cards per course.
 */
export function auditDistractorQuality(issues: string[]): void {
  for (const fam of ALL_PROCEDURAL_CONCEPT_FAMILIES) {
    let confessionalReported = false;
    let duplicateReported = false;
    const leakingExpectedValues = new Set<number>();

    for (const tier of [1, 2, 3] as const) {
      for (const seed of PROBE_SEEDS) {
        const problem = fam.generate(seed, tier);

        if (problem.inputMode === 'choice' && problem.choices) {
          const seenLabels = new Set<string>();
          for (const ch of problem.choices) {
            CONFESSIONAL_LABEL_RE.lastIndex = 0;
            if (!confessionalReported && CONFESSIONAL_LABEL_RE.test(ch.label)) {
              issues.push(
                `Distractor leak in "${fam.conceptId}" (tier ${tier}, seed ${seed}): confessional label "${ch.label}".`
              );
              confessionalReported = true;
            }
            const normalized = ch.label.trim().toLowerCase();
            if (!duplicateReported && seenLabels.has(normalized)) {
              issues.push(
                `Duplicate choice label in "${fam.conceptId}" (tier ${tier}, seed ${seed}): "${ch.label}".`
              );
              duplicateReported = true;
            }
            seenLabels.add(normalized);
          }
        }

        if (
          problem.inputMode === 'numeric' &&
          matchesExpectedPlaceholder(problem.numericPlaceholder, problem.expectedNumeric)
        ) {
          leakingExpectedValues.add(problem.expectedNumeric!);
        }
      }
    }

    if (leakingExpectedValues.size >= 3) {
      issues.push(
        `Placeholder answer leak in "${fam.conceptId}": numericPlaceholder echoed exact expectedNumeric across ${leakingExpectedValues.size} distinct values.`
      );
    }
  }

  for (const courseId of MATH_COURSE_IDS) {
    const deck = buildProceduralBlitzDeck({ courseId, seed: 42, count: 10 });
    let strictlyLongestCount = 0;
    for (const card of deck) {
      const correctLen = card.correctModel.trim().length;
      const maxOtherLen = Math.max(
        ...card.choices
          .filter((c) => c !== card.correctModel)
          .map((c) => c.trim().length)
      );
      if (correctLen > maxOtherLen) {
        strictlyLongestCount++;
      }
    }
    const ratio = deck.length > 0 ? strictlyLongestCount / deck.length : 0;
    if (ratio > 0.55) {
      issues.push(
        `Quick-ID Blitz length bias in "${courseId}": correctModel is strictly longest in ${strictlyLongestCount}/${deck.length} cards (${Math.round(ratio * 100)}% > 55%).`
      );
    }
  }
}
