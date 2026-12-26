/**
 * Shared deterministic, zero-eval mathematical compute primitives used by both
 * `safeMathEvaluator` (answer verification) and `scratchMathCompute` (live scratchpad).
 *
 * Security: Pure TypeScript math only — never invokes `eval`, `new Function`, or dynamic code.
 */

export const FACTORIAL_MAX_INPUT = 170;

export const MATH_CONSTANTS: Readonly<Record<string, number>> = {
  pi: Math.PI,
  e: Math.E,
  tau: Math.PI * 2,
  inf: Number.POSITIVE_INFINITY,
};

/**
 * Computes exact integer factorial `n!` for `0 <= n <= 170`.
 * Returns `NaN` for negative, non-integer, or non-finite inputs, and `+Infinity` for `n > 170`.
 */
export function safeFactorial(n: number): number {
  if (!Number.isFinite(n) || n < 0 || !Number.isInteger(n)) return Number.NaN;
  if (n > FACTORIAL_MAX_INPUT) return Number.POSITIVE_INFINITY;
  let acc = 1;
  for (let i = 2; i <= n; i++) acc *= i;
  return acc;
}

const UNARY_SCIENTIFIC_FNS: Readonly<Record<string, (x: number) => number>> = {
  sin: Math.sin,
  cos: Math.cos,
  tan: Math.tan,
  asin: Math.asin,
  acos: Math.acos,
  atan: Math.atan,
  sqrt: Math.sqrt,
  cbrt: Math.cbrt,
  abs: Math.abs,
  ln: Math.log,
  log: Math.log,
  log2: Math.log2,
  log10: Math.log10,
  exp: Math.exp,
  floor: Math.floor,
  ceil: Math.ceil,
  round: Math.round,
  fact: safeFactorial,
  factorial: safeFactorial,
};

const BINARY_SCIENTIFIC_FNS: Readonly<Record<string, (a: number, b: number) => number>> = {
  pow: Math.pow,
  min: Math.min,
  max: Math.max,
};

export const SCIENTIFIC_UNARY_NAMES: ReadonlySet<string> = new Set(Object.keys(UNARY_SCIENTIFIC_FNS));
export const SCIENTIFIC_BINARY_NAMES: ReadonlySet<string> = new Set(Object.keys(BINARY_SCIENTIFIC_FNS));

/**
 * Evaluates a shared 1-argument scientific function by case-insensitive name.
 * Returns `undefined` if `rawName` is not in the shared unary catalog.
 */
export function evalScientificUnary(rawName: string, x: number): number | undefined {
  const name = rawName.toLowerCase();
  if (!Object.prototype.hasOwnProperty.call(UNARY_SCIENTIFIC_FNS, name)) return undefined;
  return UNARY_SCIENTIFIC_FNS[name](x);
}

/**
 * Evaluates a shared 2-argument scientific function (`pow`, `min`, `max`) by case-insensitive name.
 * Returns `undefined` if `rawName` is not in the shared binary catalog.
 */
export function evalScientificBinary(rawName: string, a: number, b: number): number | undefined {
  const name = rawName.toLowerCase();
  if (!Object.prototype.hasOwnProperty.call(BINARY_SCIENTIFIC_FNS, name)) return undefined;
  return BINARY_SCIENTIFIC_FNS[name](a, b);
}

/**
 * Formats a clean small-denominator rational fraction hint (e.g. `0.375` -> `"3/8"`)
 * for non-integer finite values within `[-1e6, 1e6]`, or `null` if no simple fraction matches.
 */
export function formatSimpleRationalHint(x: number, maxDenom = 64): string | null {
  if (!Number.isFinite(x) || Math.abs(x) > 1e6 || Math.abs(x - Math.round(x)) < 1e-9) {
    return null;
  }
  for (let d = 2; d <= maxDenom; d++) {
    const n = Math.round(x * d);
    if (Math.abs(x - n / d) < 1e-9) return `${n}/${d}`;
  }
  return null;
}
