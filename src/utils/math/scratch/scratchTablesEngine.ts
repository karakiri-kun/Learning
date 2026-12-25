import { evaluateMathExpression } from '../safeMathEvaluator.ts';

const MAX_MATRIX_DIM = 64;

export interface JointPmfAnalysis {
  valid: boolean;
  totalProb: number;
  isNormalized: boolean;
  hasNegative: boolean;
  rowMarginals: number[];
  colMarginals: number[];
  meanX: number;
  meanY: number;
  varX: number;
  varY: number;
  covXY: number;
  corrXY: number | null;
  isIndependent: boolean;
}

/** Parses a cell string (supports decimals and fractions like `1/6` or `2/3`). */
export function parseTableCell(raw: string): number {
  const trimmed = raw.trim();
  if (!trimmed) return 0;
  const res = evaluateMathExpression(trimmed);
  return res.ok && Number.isFinite(res.value) ? res.value : Number.NaN;
}

/**
 * Analyzes an editable Joint PMF / contingency table:
 * computes row/column marginals, sum-to-1 check, E[X], E[Y], Var, Cov, ρ, and independence.
 */
export function analyzeJointPmfTable(
  xValues: readonly number[],
  yValues: readonly number[],
  grid: readonly (readonly number[])[]
): JointPmfAnalysis {
  const rows = Math.min(MAX_MATRIX_DIM, xValues.length);
  const cols = Math.min(MAX_MATRIX_DIM, yValues.length);
  const rowMarginals = Array.from({ length: rows }, () => 0);
  const colMarginals = Array.from({ length: cols }, () => 0);

  let totalProb = 0;
  let hasNegative = false;
  let valid = rows > 0 && cols > 0;

  for (let i = 0; i < rows; i += 1) {
    if (!Number.isFinite(xValues[i])) valid = false;
    for (let j = 0; j < cols; j += 1) {
      if (i === 0 && !Number.isFinite(yValues[j])) valid = false;
      const p = grid[i]?.[j] ?? Number.NaN;
      if (!Number.isFinite(p)) {
        valid = false;
        continue;
      }
      if (p < -1e-9) hasNegative = true;
      rowMarginals[i] += p;
      colMarginals[j] += p;
      totalProb += p;
    }
  }

  if (!valid) {
    return {
      valid: false,
      totalProb: Number.NaN,
      isNormalized: false,
      hasNegative,
      rowMarginals,
      colMarginals,
      meanX: Number.NaN,
      meanY: Number.NaN,
      varX: Number.NaN,
      varY: Number.NaN,
      covXY: Number.NaN,
      corrXY: null,
      isIndependent: false,
    };
  }

  let meanX = 0;
  let meanY = 0;
  let ex2 = 0;
  let ey2 = 0;
  let exy = 0;

  for (let i = 0; i < rows; i += 1) {
    meanX += xValues[i] * rowMarginals[i];
    ex2 += xValues[i] * xValues[i] * rowMarginals[i];
  }
  for (let j = 0; j < cols; j += 1) {
    meanY += yValues[j] * colMarginals[j];
    ey2 += yValues[j] * yValues[j] * colMarginals[j];
  }
  for (let i = 0; i < rows; i += 1) {
    for (let j = 0; j < cols; j += 1) {
      exy += xValues[i] * yValues[j] * (grid[i]?.[j] ?? 0);
    }
  }

  const varX = Math.max(0, ex2 - meanX * meanX);
  const varY = Math.max(0, ey2 - meanY * meanY);
  const covXY = exy - meanX * meanY;
  const denom = Math.sqrt(varX * varY);
  const corrXY = denom > 1e-12 ? Math.max(-1, Math.min(1, covXY / denom)) : null;

  const isNormalized = !hasNegative && Math.abs(totalProb - 1) < 1e-4;
  let isIndependent = isNormalized;
  if (isIndependent) {
    for (let i = 0; i < rows && isIndependent; i += 1) {
      for (let j = 0; j < cols; j += 1) {
        if (Math.abs((grid[i]?.[j] ?? 0) - rowMarginals[i] * colMarginals[j]) > 1e-4) {
          isIndependent = false;
          break;
        }
      }
    }
  }

  return {
    valid: true,
    totalProb,
    isNormalized,
    hasNegative,
    rowMarginals,
    colMarginals,
    meanX,
    meanY,
    varX,
    varY,
    covXY,
    corrXY,
    isIndependent,
  };
}

export function multiplyMatrices(
  A: readonly (readonly number[])[],
  B: readonly (readonly number[])[]
): number[][] {
  const n = Math.min(MAX_MATRIX_DIM, A.length);
  const m = Math.min(MAX_MATRIX_DIM, B[0]?.length ?? 0);
  const kLen = Math.min(MAX_MATRIX_DIM, B.length);
  const out: number[][] = Array.from({ length: n }, () => Array.from({ length: m }, () => 0));
  for (let i = 0; i < n; i += 1) {
    for (let j = 0; j < m; j += 1) {
      let sum = 0;
      for (let k = 0; k < kLen; k += 1) {
        sum += (A[i]?.[k] ?? 0) * (B[k]?.[j] ?? 0);
      }
      out[i][j] = Math.abs(sum) < 1e-12 ? 0 : sum;
    }
  }
  return out;
}

export function matrixPower(A: readonly (readonly number[])[], exponent: number): number[][] {
  const n = Math.min(MAX_MATRIX_DIM, A.length);
  const exp = Math.max(0, Math.min(50, Math.floor(exponent)));
  let result: number[][] = Array.from({ length: n }, (_, i) =>
    Array.from({ length: n }, (_, j) => (i === j ? 1 : 0))
  );
  let base: number[][] = A.slice(0, n).map((row) => row.slice(0, n));
  let e = exp;
  while (e > 0) {
    if (e & 1) result = multiplyMatrices(result, base);
    e >>= 1;
    if (e > 0) base = multiplyMatrices(base, base);
  }
  return result;
}

/** Determinant via Gaussian elimination with partial pivoting (supports 2x2..4x4). */
export function matrixDeterminant(A: readonly (readonly number[])[]): number {
  const n = Math.min(MAX_MATRIX_DIM, A.length);
  if (n === 0) return Number.NaN;
  const M = A.slice(0, n).map((row) => row.slice(0, n));
  let det = 1;
  for (let col = 0; col < n; col += 1) {
    let pivotRow = col;
    for (let r = col + 1; r < n; r += 1) {
      if (Math.abs(M[r][col]) > Math.abs(M[pivotRow][col])) pivotRow = r;
    }
    if (Math.abs(M[pivotRow][col]) < 1e-12) return 0;
    if (pivotRow !== col) {
      [M[col], M[pivotRow]] = [M[pivotRow], M[col]];
      det = -det;
    }
    det *= M[col][col];
    for (let r = col + 1; r < n; r += 1) {
      const factor = M[r][col] / M[col][col];
      for (let c = col; c < n; c += 1) {
        M[r][c] -= factor * M[col][c];
      }
    }
  }
  return Math.abs(det) < 1e-12 ? 0 : det;
}

/** Matrix inverse via Gauss-Jordan elimination with partial pivoting. Returns null if singular. */
export function matrixInverse(A: readonly (readonly number[])[]): number[][] | null {
  const n = Math.min(MAX_MATRIX_DIM, A.length);
  if (n === 0) return null;
  const aug = A.slice(0, n).map((row, i) => [
    ...row.slice(0, n),
    ...Array.from({ length: n }, (_, j) => (i === j ? 1 : 0)),
  ]);

  for (let col = 0; col < n; col += 1) {
    let pivotRow = col;
    for (let r = col + 1; r < n; r += 1) {
      if (Math.abs(aug[r][col]) > Math.abs(aug[pivotRow][col])) pivotRow = r;
    }
    if (Math.abs(aug[pivotRow][col]) < 1e-12) return null;
    if (pivotRow !== col) {
      [aug[col], aug[pivotRow]] = [aug[pivotRow], aug[col]];
    }
    const pivotVal = aug[col][col];
    for (let c = 0; c < 2 * n; c += 1) aug[col][c] /= pivotVal;
    for (let r = 0; r < n; r += 1) {
      if (r === col) continue;
      const factor = aug[r][col];
      for (let c = 0; c < 2 * n; c += 1) aug[r][c] -= factor * aug[col][c];
    }
  }

  return aug.map((row) =>
    row.slice(n).map((v) => (Math.abs(v) < 1e-12 ? 0 : v))
  );
}

/**
 * Solves for the unique Markov stationary distribution πP = π, Σπ_i = 1
 * on a row-stochastic transition matrix P. Returns null if rows don't sum to 1 or singular.
 */
export function solveMarkovStationary(
  P: readonly (readonly number[])[]
): { ok: true; pi: number[] } | { ok: false; error: string } {
  const n = P.length;
  if (n < 2) return { ok: false, error: 'Matrix must be at least 2×2.' };
  if (n > MAX_MATRIX_DIM) {
    return { ok: false, error: `Matrix cannot exceed ${MAX_MATRIX_DIM}×${MAX_MATRIX_DIM}.` };
  }

  for (let i = 0; i < n; i += 1) {
    const rowSum = P[i].reduce((s, v) => s + v, 0);
    if (P[i].some((v) => !Number.isFinite(v) || v < -1e-9)) {
      return { ok: false, error: `Row ${i + 1} has negative or invalid entries.` };
    }
    if (Math.abs(rowSum - 1) > 1e-3) {
      return { ok: false, error: `Row ${i + 1} sums to ${rowSum.toFixed(3)} (must equal 1).` };
    }
  }

  // Solve (P^T - I) * pi = 0 with last equation replaced by sum(pi) = 1
  const M: number[][] = Array.from({ length: n }, (_, i) => {
    if (i === n - 1) return Array.from({ length: n }, () => 1);
    return Array.from({ length: n }, (_, j) => P[j][i] - (i === j ? 1 : 0));
  });
  const rhs = Array.from({ length: n }, (_, i) => (i === n - 1 ? 1 : 0));
  const inv = matrixInverse(M);
  if (!inv) {
    return { ok: false, error: 'Chain does not have a unique stationary vector (reducible/singular).' };
  }
  const pi = inv.map((row) => {
    const val = row.reduce((s, v, idx) => s + v * rhs[idx], 0);
    return Math.abs(val) < 1e-12 ? 0 : val;
  });
  return { ok: true, pi };
}
