import type { MathDerivationCheckpoint, MathProblem } from '../../types/course.ts';
import { evaluateMathExpression, stripTrailingUnitSuffix } from './mathAnswerVerifier.ts';
import { formatEvalNumber } from './safeMathEvaluator.ts';

export interface CheckpointVerificationResult {
  passed: boolean;
  parsedValue: number | null;
  feedback: string;
}

/**
 * Verifies a single intermediate derivation checkpoint using the safe AST math evaluator.
 * Supports fractions (3/4), radicals (sqrt(3)/2), constants (pi, e), and engineering functions.
 */
export function verifyDerivationCheckpoint(
  checkpoint: MathDerivationCheckpoint,
  rawInput: string
): CheckpointVerificationResult {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return {
      passed: false,
      parsedValue: null,
      feedback: 'Enter a number or math expression for this step.',
    };
  }

  const { cleaned } = stripTrailingUnitSuffix(trimmed);
  const outcome = evaluateMathExpression(cleaned);
  if (!outcome.ok) {
    return {
      passed: false,
      parsedValue: null,
      feedback: outcome.error,
    };
  }

  const tolerance =
    checkpoint.tolerance ?? Math.max(0.005, Math.abs(checkpoint.expected) * 0.005);
  const formatted = formatEvalNumber(outcome.value);
  const unitSuffix = checkpoint.unit ? ` ${checkpoint.unit}` : '';

  if (Math.abs(outcome.value - checkpoint.expected) <= tolerance) {
    return {
      passed: true,
      parsedValue: outcome.value,
      feedback: `Matches (${formatted}${unitSuffix}).`,
    };
  }

  return {
    passed: false,
    parsedValue: outcome.value,
    feedback: `Got ${formatted}${unitSuffix}. ${checkpoint.hint}`,
  };
}

/**
 * Deterministic Doctor audit for multi-step derivation checkpoints:
 * verifies every checkpoint has valid metadata, passes its own `expected` value,
 * and rejects `expected + 999`.
 */
export function auditProblemCheckpoints(
  problems: readonly MathProblem[],
  courseId?: string
): string[] {
  const issues: string[] = [];
  const prefix = courseId ? `[${courseId}] ` : '';

  for (const problem of problems) {
    if (!problem.checkpoints || problem.checkpoints.length === 0) continue;

    const seenIds = new Set<string>();
    for (const cp of problem.checkpoints) {
      if (!cp.id.trim() || seenIds.has(cp.id)) {
        issues.push(
          `${prefix}Problem ${problem.id} has missing or duplicate checkpoint id "${cp.id}"`
        );
      }
      seenIds.add(cp.id);

      if (!cp.label.trim() || !cp.hint.trim()) {
        issues.push(
          `${prefix}Checkpoint ${cp.id} in ${problem.id} is missing label or hint text`
        );
      }

      if (!Number.isFinite(cp.expected)) {
        issues.push(
          `${prefix}Checkpoint ${cp.id} in ${problem.id} has non-finite expected value`
        );
        continue;
      }

      const passResult = verifyDerivationCheckpoint(cp, String(cp.expected));
      if (!passResult.passed) {
        issues.push(
          `${prefix}Checkpoint ${cp.id} in ${problem.id} failed self-verification with "${cp.expected}": ${passResult.feedback}`
        );
      }

      const wrongVal = cp.expected + 999;
      const failResult = verifyDerivationCheckpoint(cp, String(wrongVal));
      if (failResult.passed) {
        issues.push(
          `${prefix}Checkpoint ${cp.id} in ${problem.id} falsely accepted perturbed value ${wrongVal}`
        );
      }
    }
  }

  return issues;
}
