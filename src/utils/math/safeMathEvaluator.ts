/**
 * Safe, zero-eval recursive-descent scientific expression evaluator for the Math & Theory Lab.
 *
 * Security: Never invokes `eval`, `new Function`, or dynamic code execution.
 * Supports arithmetic (+, -, *, /, ^), percentages (16.67%), constants (pi, e),
 * and probability/combinatorics helpers (comb, perm, fact, exp, ln, log10, sqrt,
 * phi, poisson, binom, erlang_cdf, abs, round).
 */

export interface MathEvalResult {
  ok: true;
  value: number;
  hadPercentSuffix: boolean;
}

export interface MathEvalError {
  ok: false;
  error: string;
}

export type MathEvalOutcome = MathEvalResult | MathEvalError;

type Token =
  | { kind: 'number'; value: number }
  | { kind: 'ident'; name: string }
  | { kind: 'op'; op: '+' | '-' | '*' | '/' | '^' }
  | { kind: 'lparen' }
  | { kind: 'rparen' }
  | { kind: 'comma' }
  | { kind: 'percent' };

const MAX_EXPRESSION_LENGTH = 240;
const MAX_RECURSION_DEPTH = 48;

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

function tokenize(raw: string): Token[] | { error: string } {
  const tokens: Token[] = [];
  let i = 0;

  while (i < raw.length) {
    const ch = raw[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }

    if (/[0-9.]/.test(ch)) {
      const start = i;
      let sawDot = ch === '.';
      i++;
      while (i < raw.length && /[0-9._]/.test(raw[i])) {
        if (raw[i] === '.') {
          if (sawDot) return { error: 'Invalid number with multiple decimal points.' };
          sawDot = true;
        }
        i++;
      }
      if (i < raw.length && (raw[i] === 'e' || raw[i] === 'E')) {
        const expPos = i;
        i++;
        if (i < raw.length && (raw[i] === '+' || raw[i] === '-')) i++;
        const digitStart = i;
        while (i < raw.length && /[0-9]/.test(raw[i])) i++;
        if (i === digitStart) {
          i = expPos;
        }
      }
      const cleaned = raw.slice(start, i).replace(/_/g, '');
      const parsed = Number(cleaned);
      if (!Number.isFinite(parsed)) {
        return { error: `Invalid numeric literal "${cleaned}".` };
      }
      tokens.push({ kind: 'number', value: parsed });
      continue;
    }

    if (/[a-zA-Z_]/.test(ch)) {
      const start = i;
      i++;
      while (i < raw.length && /[a-zA-Z0-9_]/.test(raw[i])) i++;
      tokens.push({ kind: 'ident', name: raw.slice(start, i) });
      continue;
    }

    if (ch === '+' || ch === '-' || ch === '*' || ch === '/' || ch === '^') {
      tokens.push({ kind: 'op', op: ch });
      i++;
      continue;
    }
    if (ch === '×') {
      tokens.push({ kind: 'op', op: '*' });
      i++;
      continue;
    }
    if (ch === '÷') {
      tokens.push({ kind: 'op', op: '/' });
      i++;
      continue;
    }
    if (ch === '−') {
      tokens.push({ kind: 'op', op: '-' });
      i++;
      continue;
    }
    if (ch === '(') {
      tokens.push({ kind: 'lparen' });
      i++;
      continue;
    }
    if (ch === ')') {
      tokens.push({ kind: 'rparen' });
      i++;
      continue;
    }
    if (ch === ',') {
      tokens.push({ kind: 'comma' });
      i++;
      continue;
    }
    if (ch === '%') {
      tokens.push({ kind: 'percent' });
      i++;
      continue;
    }

    return { error: `Unexpected character "${ch}".` };
  }

  return tokens;
}

const CONSTANTS: Readonly<Record<string, number>> = {
  pi: Math.PI,
  e: Math.E,
};

function callFunction(rawName: string, args: number[]): number | { error: string } {
  const name = rawName.toLowerCase();
  const requireArgs = (expected: number): { error: string } | null =>
    args.length === expected
      ? null
      : { error: `${rawName}() expects ${expected} argument${expected === 1 ? '' : 's'}.` };

  switch (name) {
    case 'sqrt':
      return requireArgs(1) ?? Math.sqrt(args[0]);
    case 'abs':
      return requireArgs(1) ?? Math.abs(args[0]);
    case 'exp':
      return requireArgs(1) ?? Math.exp(args[0]);
    case 'ln':
    case 'log':
      return requireArgs(1) ?? Math.log(args[0]);
    case 'log10':
      return requireArgs(1) ?? Math.log10(args[0]);
    case 'log2':
      return requireArgs(1) ?? Math.log2(args[0]);
    case 'sin':
      return requireArgs(1) ?? Math.sin(args[0]);
    case 'cos':
      return requireArgs(1) ?? Math.cos(args[0]);
    case 'tan':
      return requireArgs(1) ?? Math.tan(args[0]);
    case 'atan':
      return requireArgs(1) ?? Math.atan(args[0]);
    case 'sinh':
      return requireArgs(1) ?? Math.sinh(args[0]);
    case 'cosh':
      return requireArgs(1) ?? Math.cosh(args[0]);
    case 'floor':
      return requireArgs(1) ?? Math.floor(args[0]);
    case 'ceil':
      return requireArgs(1) ?? Math.ceil(args[0]);
    case 'sinc': {
      const err = requireArgs(1);
      if (err) return err;
      return Math.abs(args[0]) < 1e-12 ? 1 : Math.sin(args[0]) / args[0];
    }
    case 'pow':
      return requireArgs(2) ?? Math.pow(args[0], args[1]);
    case 'fact':
    case 'factorial':
      return requireArgs(1) ?? factorial(args[0]);
    case 'comb':
    case 'c':
    case 'ncr':
      return requireArgs(2) ?? combination(args[0], args[1]);
    case 'perm':
    case 'p':
    case 'npr':
      return requireArgs(2) ?? permutation(args[0], args[1]);
    case 'phi':
    case 'normcdf':
      return requireArgs(1) ?? standardNormalCdf(args[0]);
    case 'poisson':
      return requireArgs(2) ?? poissonPmf(args[0], args[1]);
    case 'binom':
    case 'binomial':
      return requireArgs(3) ?? binomialPmf(args[0], args[1], args[2]);
    case 'erlang_cdf':
    case 'erlangcdf':
      return requireArgs(3) ?? erlangCdf(args[0], args[1], args[2]);
    case 'round': {
      if (args.length === 1) return Math.round(args[0]);
      if (args.length === 2) {
        const factor = Math.pow(10, Math.min(10, Math.max(0, Math.round(args[1]))));
        return Math.round(args[0] * factor) / factor;
      }
      return { error: 'round() expects 1 or 2 arguments.' };
    }
    default:
      return { error: `Unknown function "${rawName}".` };
  }
}

export function evaluateMathExpression(input: string): MathEvalOutcome {
  const trimmed = input.trim();
  if (!trimmed) {
    return { ok: false, error: 'Enter a number or math expression.' };
  }
  if (trimmed.length > MAX_EXPRESSION_LENGTH) {
    return { ok: false, error: 'Expression is too long.' };
  }

  // Normalize Indonesian/European comma decimal only when expression is a plain single decimal like "16,67" or "0,5"
  const normalized = /^-?\d+,\d+%?$/.test(trimmed) ? trimmed.replace(',', '.') : trimmed;

  const tokenized = tokenize(normalized);
  if (!Array.isArray(tokenized)) {
    return { ok: false, error: tokenized.error };
  }
  const tokens = tokenized;
  if (tokens.length === 0) {
    return { ok: false, error: 'Enter a number or math expression.' };
  }

  let pos = 0;
  let depth = 0;
  let hadPercentSuffix = false;

  const peek = (): Token | undefined => tokens[pos];
  const consume = (): Token | undefined => tokens[pos++];

  const parseExpression = (): number | { error: string } => {
    depth++;
    if (depth > MAX_RECURSION_DEPTH) return { error: 'Expression nesting is too deep.' };
    try {
      let left = parseTerm();
      if (typeof left !== 'number') return left;

      while (true) {
        const tok = peek();
        if (tok?.kind === 'op' && (tok.op === '+' || tok.op === '-')) {
          consume();
          const right = parseTerm();
          if (typeof right !== 'number') return right;
          left = tok.op === '+' ? left + right : left - right;
        } else {
          break;
        }
      }
      return left;
    } finally {
      depth--;
    }
  };

  const parseTerm = (): number | { error: string } => {
    let left = parseUnary();
    if (typeof left !== 'number') return left;

    while (true) {
      const tok = peek();
      if (tok?.kind === 'op' && (tok.op === '*' || tok.op === '/')) {
        consume();
        const right = parseUnary();
        if (typeof right !== 'number') return right;
        if (tok.op === '/' && right === 0) return { error: 'Division by zero.' };
        left = tok.op === '*' ? left * right : left / right;
      } else {
        break;
      }
    }
    return left;
  };

  const parseUnary = (): number | { error: string } => {
    const tok = peek();
    if (tok?.kind === 'op' && (tok.op === '+' || tok.op === '-')) {
      consume();
      const val = parseUnary();
      if (typeof val !== 'number') return val;
      return tok.op === '-' ? -val : val;
    }
    return parsePower();
  };

  const parsePower = (): number | { error: string } => {
    const base = parsePostfix();
    if (typeof base !== 'number') return base;
    const tok = peek();
    if (tok?.kind === 'op' && tok.op === '^') {
      consume();
      const exponent = parseUnary();
      if (typeof exponent !== 'number') return exponent;
      return Math.pow(base, exponent);
    }
    return base;
  };

  const parsePostfix = (): number | { error: string } => {
    let value = parsePrimary();
    if (typeof value !== 'number') return value;
    while (peek()?.kind === 'percent') {
      consume();
      hadPercentSuffix = true;
      value = value / 100;
    }
    return value;
  };

  const parsePrimary = (): number | { error: string } => {
    const tok = consume();
    if (!tok) return { error: 'Unexpected end of expression.' };

    if (tok.kind === 'number') {
      return tok.value;
    }

    if (tok.kind === 'lparen') {
      const inner = parseExpression();
      if (typeof inner !== 'number') return inner;
      if (consume()?.kind !== 'rparen') {
        return { error: 'Missing closing parenthesis ")".' };
      }
      return inner;
    }

    if (tok.kind === 'ident') {
      if (peek()?.kind === 'lparen') {
        consume();
        const args: number[] = [];
        if (peek()?.kind !== 'rparen') {
          while (true) {
            const arg = parseExpression();
            if (typeof arg !== 'number') return arg;
            args.push(arg);
            if (peek()?.kind === 'comma') {
              consume();
              continue;
            }
            break;
          }
        }
        if (consume()?.kind !== 'rparen') {
          return { error: `Missing closing ")" in ${tok.name}().` };
        }
        return callFunction(tok.name, args);
      }
      const constant = CONSTANTS[tok.name.toLowerCase()];
      if (constant !== undefined) return constant;
      return { error: `Unknown identifier "${tok.name}".` };
    }

    return { error: 'Unexpected token in expression.' };
  };

  const result = parseExpression();
  if (typeof result !== 'number') {
    return { ok: false, error: result.error };
  }
  if (pos < tokens.length) {
    return { ok: false, error: 'Unexpected extra tokens after expression.' };
  }
  if (!Number.isFinite(result)) {
    return { ok: false, error: 'Result is undefined or out of finite numeric range.' };
  }
  return { ok: true, value: result, hadPercentSuffix };
}

export function formatEvalNumber(value: number): string {
  if (!Number.isFinite(value)) return 'NaN';
  if (Math.abs(value) >= 1e9 || (Math.abs(value) > 0 && Math.abs(value) < 1e-5)) {
    return value.toExponential(6);
  }
  const rounded = Number(value.toFixed(6));
  return String(rounded);
}
