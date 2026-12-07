/**
 * Pure statistical, combinatorics, and signals/EE mathematical helper functions
 * used by the zero-eval scientific expression evaluator.
 */

export function factorial(n: number): number {
  if (!Number.isFinite(n) || n < 0 || !Number.isInteger(n)) return Number.NaN;
  if (n > 170) return Number.POSITIVE_INFINITY;
  let acc = 1;
  for (let i = 2; i <= n; i++) acc *= i;
  return acc;
}

export function combination(n: number, k: number): number {
  if (!Number.isInteger(n) || !Number.isInteger(k) || n < 0 || k < 0 || k > n) {
    return Number.NaN;
  }
  const r = Math.min(k, n - k);
  let res = 1;
  for (let i = 1; i <= r; i++) {
    res = (res * (n - r + i)) / i;
  }
  return Math.round(res);
}

export function permutation(n: number, k: number): number {
  if (!Number.isInteger(n) || !Number.isInteger(k) || n < 0 || k < 0 || k > n) {
    return Number.NaN;
  }
  let res = 1;
  for (let i = 0; i < k; i++) {
    res *= n - i;
  }
  return res;
}

/**
 * Standard Normal CDF Phi(z) using Abramowitz & Stegun 7.1.26 erf approximation
 * (max absolute error < 1.5e-7 across all real z).
 */
export function standardNormalCdf(z: number): number {
  if (!Number.isFinite(z)) return z > 0 ? 1 : 0;
  const sign = z < 0 ? -1 : 1;
  const x = Math.abs(z) / Math.SQRT2;
  const t = 1 / (1 + 0.3275911 * x);
  const a1 = 0.254829592;
  const a2 = -0.284496736;
  const a3 = 1.421413741;
  const a4 = -1.453152027;
  const a5 = 1.061405429;
  const erf = 1 - ((((a5 * t + a4) * t + a3) * t + a2) * t + a1) * t * Math.exp(-x * x);
  return 0.5 * (1 + sign * erf);
}

/**
 * Inverse Standard Normal CDF Phi^{-1}(p) via Peter Acklam's rational approximation
 * (max relative error < 1.15e-9 for 0 < p < 1).
 */
export function standardNormalInv(p: number): number {
  if (!Number.isFinite(p) || p <= 0 || p >= 1) return Number.NaN;
  const a = [-3.969683028665376e1, 2.209460984245205e2, -2.759285104469687e2, 1.38357751867269e2, -3.066479806614716e1, 2.506628277459239];
  const b = [-5.447609879822406e1, 1.615858368580409e2, -1.556989798598866e2, 6.680131188771972e1, -1.328068155288572e1];
  const c = [-7.784894002430293e-3, -3.223964580411365e-1, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783];
  const d = [7.784695709041462e-3, 3.224671290700398e-1, 2.445134137142996, 3.754408661907416];
  const pLow = 0.02425;
  const pHigh = 1 - pLow;

  if (p < pLow) {
    const q = Math.sqrt(-2 * Math.log(p));
    return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) /
      ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
  }
  if (p <= pHigh) {
    const q = p - 0.5;
    const r = q * q;
    return ((((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q) /
      (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
  }
  const q = Math.sqrt(-2 * Math.log(1 - p));
  return -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) /
    ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
}

export function poissonPmf(k: number, lambda: number): number {
  if (!Number.isInteger(k) || k < 0 || !Number.isFinite(lambda) || lambda < 0) return Number.NaN;
  if (lambda === 0) return k === 0 ? 1 : 0;
  return (Math.pow(lambda, k) * Math.exp(-lambda)) / factorial(k);
}

export function binomialPmf(k: number, n: number, p: number): number {
  if (!Number.isInteger(k) || !Number.isInteger(n) || k < 0 || k > n || p < 0 || p > 1) {
    return Number.NaN;
  }
  return combination(n, k) * Math.pow(p, k) * Math.pow(1 - p, n - k);
}

/** Geometric PMF P(X = k) = (1-p)^(k-1) * p for k = 1, 2, 3, ... (Yates & Goodman convention). */
export function geometricPmf(k: number, p: number): number {
  if (!Number.isInteger(k) || k < 1 || !Number.isFinite(p) || p <= 0 || p > 1) {
    return Number.NaN;
  }
  return Math.pow(1 - p, k - 1) * p;
}

export function erlangCdf(x: number, k: number, lambda: number): number {
  if (!Number.isFinite(x) || !Number.isInteger(k) || k < 1 || !Number.isFinite(lambda) || lambda <= 0) {
    return Number.NaN;
  }
  if (x <= 0) return 0;
  const mu = lambda * x;
  let sum = 0;
  for (let j = 0; j < k; j++) {
    sum += (Math.pow(mu, j) * Math.exp(-mu)) / factorial(j);
  }
  return 1 - sum;
}
