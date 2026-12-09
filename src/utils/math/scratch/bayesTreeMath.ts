import { parseTableCell } from './scratchTablesEngine.ts';

export interface BayesTreeBranchInput {
  label: string;
  priorStr: string;
  likelihoodStr: string;
}

export interface BayesTreeBranchResult {
  label: string;
  prior: number;
  likelihoodB: number;
  likelihoodNotB: number;
  jointB: number;
  jointNotB: number;
  posteriorGivenB: number | null;
  posteriorGivenNotB: number | null;
}

export interface BayesTreeAnalysis {
  valid: boolean;
  priorSum: number;
  priorsNormalized: boolean;
  totalProbB: number;
  totalProbNotB: number;
  branches: BayesTreeBranchResult[];
}

/**
 * Evaluates a 2- or 3-branch Probability / Bayes Tree:
 * computes joint leaf probabilities P(A_i ∩ B), total probability P(B),
 * and Bayes posteriors P(A_i | B) and P(A_i | B^c).
 */
export function evaluateBayesTree(
  inputs: readonly BayesTreeBranchInput[]
): BayesTreeAnalysis {
  let valid = inputs.length >= 2;
  let priorSum = 0;

  const parsed = inputs.map((b) => {
    const prior = parseTableCell(b.priorStr);
    const likelihoodB = parseTableCell(b.likelihoodStr);
    if (
      !Number.isFinite(prior) ||
      !Number.isFinite(likelihoodB) ||
      prior < -1e-9 ||
      prior > 1 + 1e-9 ||
      likelihoodB < -1e-9 ||
      likelihoodB > 1 + 1e-9
    ) {
      valid = false;
    }
    priorSum += Number.isFinite(prior) ? prior : 0;
    return {
      label: b.label.trim() || 'A',
      prior: Number.isFinite(prior) ? prior : 0,
      likelihoodB: Number.isFinite(likelihoodB) ? likelihoodB : 0,
    };
  });

  const priorsNormalized = valid && Math.abs(priorSum - 1) < 1e-4;
  const totalProbB = parsed.reduce((s, b) => s + b.prior * b.likelihoodB, 0);
  const totalProbNotB = parsed.reduce((s, b) => s + b.prior * (1 - b.likelihoodB), 0);

  const branches: BayesTreeBranchResult[] = parsed.map((b) => {
    const likelihoodNotB = Math.max(0, 1 - b.likelihoodB);
    const jointB = b.prior * b.likelihoodB;
    const jointNotB = b.prior * likelihoodNotB;
    return {
      label: b.label,
      prior: b.prior,
      likelihoodB: b.likelihoodB,
      likelihoodNotB,
      jointB,
      jointNotB,
      posteriorGivenB: totalProbB > 1e-12 ? jointB / totalProbB : null,
      posteriorGivenNotB: totalProbNotB > 1e-12 ? jointNotB / totalProbNotB : null,
    };
  });

  return {
    valid,
    priorSum,
    priorsNormalized,
    totalProbB,
    totalProbNotB,
    branches,
  };
}
