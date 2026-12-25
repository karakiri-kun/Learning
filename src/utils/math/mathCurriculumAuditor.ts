import type { MathProblem } from '../../types/course.ts';
import { formatComplexNumber } from './complexMathEvaluator.ts';
import { serializeDesignValues } from './designConstraintVerifier.ts';
import { serializeFlowchartPayload } from './flowchartSimulator.ts';
import { serializeDiagramValues } from './signalFlowEvaluator.ts';
import { verifyMathProblemAnswer } from './mathAnswerVerifier.ts';
import { auditProblemCheckpoints } from './checkpointVerifier.ts';

export interface MathCurriculumAuditInput {
  courseId: string;
  modules: readonly {
    id: string;
    problems: readonly MathProblem[];
    traps: readonly {
      id: string;
      choices: readonly { id: string; label: string }[];
      correctChoiceId: string;
      explanation: string;
    }[];
    formulas: readonly { id: string; expression: string }[];
  }[];
  formulaLatexOverrideIds: ReadonlySet<string>;
}

/**
 * Deterministic Doctor audit for all math courses:
 * verifies every worked problem's canonical answer passes `verifyMathProblemAnswer`,
 * every numeric/complex/design problem rejects an invalid/perturbed attempt, every exam
 * trap points to a valid `correctChoiceId`, and every formula has a curated LaTeX override.
 */
export function auditMathCurriculumSolvability(input: MathCurriculumAuditInput): string[] {
  const issues: string[] = [];
  for (const mod of input.modules) {
    for (const problem of mod.problems) {
      const spec = problem.answerSpec;
      const canonical =
        spec.kind === 'numeric'
          ? String(spec.expected)
          : spec.kind === 'complex'
            ? formatComplexNumber(spec.expectedRe, spec.expectedIm)
            : spec.kind === 'choice'
              ? spec.correctChoiceId
              : spec.kind === 'design'
                ? serializeDesignValues(spec.canonicalSolution)
                : spec.kind === 'flowchart'
                  ? serializeFlowchartPayload(spec.canonicalSolution)
                  : spec.kind === 'diagram'
                    ? serializeDiagramValues(spec.canonicalSolution)
                    : spec.acceptedAliases[0] ?? '';

      const passOutcome = verifyMathProblemAnswer(problem, canonical);
      if (!passOutcome.passed) {
        issues.push(
          `[${input.courseId}] Problem ${problem.id} in ${mod.id} failed canonical self-verification with "${canonical}": ${passOutcome.feedback}`
        );
      }

      if (spec.kind === 'numeric') {
        const wrongOutcome = verifyMathProblemAnswer(problem, String(spec.expected + 999));
        if (wrongOutcome.passed) {
          issues.push(
            `[${input.courseId}] Problem ${problem.id} in ${mod.id} falsely accepted perturbed wrong answer ${spec.expected + 999}`
          );
        }
      } else if (spec.kind === 'complex') {
        const wrongComplex = formatComplexNumber(spec.expectedRe + 999, spec.expectedIm - 999);
        const wrongOutcome = verifyMathProblemAnswer(problem, wrongComplex);
        if (wrongOutcome.passed) {
          issues.push(
            `[${input.courseId}] Problem ${problem.id} in ${mod.id} falsely accepted perturbed wrong complex answer ${wrongComplex}`
          );
        }
      } else if (spec.kind === 'design') {
        const flawedPayload = serializeDesignValues(spec.canonicalFlawedAttempt);
        const wrongOutcome = verifyMathProblemAnswer(problem, flawedPayload);
        if (wrongOutcome.passed) {
          issues.push(
            `[${input.courseId}] Design problem ${problem.id} in ${mod.id} falsely accepted canonicalFlawedAttempt`
          );
        }
      } else if (spec.kind === 'flowchart') {
        const flawedPayload = serializeFlowchartPayload(spec.canonicalFlawedAttempt);
        const wrongOutcome = verifyMathProblemAnswer(problem, flawedPayload);
        if (wrongOutcome.passed) {
          issues.push(
            `[${input.courseId}] Flowchart problem ${problem.id} in ${mod.id} falsely accepted canonicalFlawedAttempt`
          );
        }
      } else if (spec.kind === 'diagram') {
        const flawedPayload = serializeDiagramValues(spec.canonicalFlawedAttempt);
        const wrongOutcome = verifyMathProblemAnswer(problem, flawedPayload);
        if (wrongOutcome.passed) {
          issues.push(
            `[${input.courseId}] Diagram problem ${problem.id} in ${mod.id} falsely accepted canonicalFlawedAttempt`
          );
        }
      }
    }

    issues.push(...auditProblemCheckpoints(mod.problems, input.courseId));

    for (const trap of mod.traps) {
      const hasValidChoice = trap.choices.some((c) => c.id === trap.correctChoiceId);
      if (!hasValidChoice) {
        issues.push(
          `[${input.courseId}] Exam trap ${trap.id} in ${mod.id} has invalid correctChoiceId "${trap.correctChoiceId}"`
        );
      }
      if (!trap.explanation.trim()) {
        issues.push(`[${input.courseId}] Exam trap ${trap.id} in ${mod.id} is missing an explanation`);
      }
    }

    for (const formula of mod.formulas) {
      if (!input.formulaLatexOverrideIds.has(formula.id)) {
        issues.push(
          `[${input.courseId}] Formula ${formula.id} in ${mod.id} is missing a curated LaTeX override in mathExpressionLatex.ts`
        );
      }
    }
  }
  return issues;
}
