/**
 * Safe, zero-eval recursive-descent scientific expression evaluator for the Math & Theory Lab.
 *
 * Security: Never invokes `eval`, `new Function`, or dynamic code execution.
 * Supports arithmetic (+, -, *, /, ^), implicit multiplication (2pi, 2(3+4)),
 * postfix factorial (5!) and percentages (16.67%), constants (pi, e),
 * probability helpers (comb, perm, fact, phi, phi_inv, poisson, binom, geom, erlang_cdf),
 * and signals/EE helpers (sin, cos, tan, asin, acos, atan, atan2, sinh, cosh, sinc, sinc_norm,
 * db, cabs, carg, deg, rad, log2, log10, ln, exp, sqrt, floor, ceil, abs, round).
 */

import {
  aliasedFrequency,
  binomialCdf,
  binomialPmf,
  combination,
  dbToMag,
  erlangCdf,
  factorial,
  geometricCdf,
  geometricPmf,
  permutation,
  poissonCdf,
  poissonPmf,
  standardNormalCdf,
  standardNormalInv,
  twiddleFactor,
} from './mathFunctions.ts';

export {
  aliasedFrequency,
  binomialPmf,
  combination,
  dbToMag,
  erlangCdf,
  factorial,
  geometricPmf,
  permutation,
  poissonPmf,
  standardNormalCdf,
  standardNormalInv,
  twiddleFactor,
};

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
  | { kind: 'op'; op: '+' | '-' | '*' | '/' | '^' | '<<' | '>>' }
  | { kind: 'lparen' }
  | { kind: 'rparen' }
  | { kind: 'comma' }
  | { kind: 'percent' }
  | { kind: 'bang' };

const MAX_EXPRESSION_LENGTH = 240;
const MAX_RECURSION_DEPTH = 48;

function tokenize(raw: string): Token[] | { error: string } {
  const tokens: Token[] = [];
  let i = 0;

  while (i < raw.length) {
    const ch = raw[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }

    if (raw[i] === '0' && i + 1 < raw.length && (raw[i + 1] === 'x' || raw[i + 1] === 'X')) {
      const start = i + 2;
      i = start;
      while (i < raw.length && /[0-9a-fA-F_]/.test(raw[i])) i++;
      const digits = raw.slice(start, i).replace(/_/g, '');
      if (!digits) return { error: 'Invalid hexadecimal literal "0x".' };
      const parsed = Number.parseInt(digits, 16);
      if (!Number.isFinite(parsed)) return { error: `Invalid hexadecimal literal "0x${digits}".` };
      tokens.push({ kind: 'number', value: parsed });
      continue;
    }

    if (raw[i] === '0' && i + 1 < raw.length && (raw[i + 1] === 'b' || raw[i + 1] === 'B')) {
      const start = i + 2;
      i = start;
      while (i < raw.length && /[01_]/.test(raw[i])) i++;
      const digits = raw.slice(start, i).replace(/_/g, '');
      if (!digits) return { error: 'Invalid binary literal "0b".' };
      const parsed = Number.parseInt(digits, 2);
      if (!Number.isFinite(parsed)) return { error: `Invalid binary literal "0b${digits}".` };
      tokens.push({ kind: 'number', value: parsed });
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
    if (ch === '×') { tokens.push({ kind: 'op', op: '*' }); i++; continue; }
    if (ch === '<' && raw[i + 1] === '<') { tokens.push({ kind: 'op', op: '<<' }); i += 2; continue; }
    if (ch === '>' && raw[i + 1] === '>') { tokens.push({ kind: 'op', op: '>>' }); i += 2; continue; }
    if (ch === '÷') { tokens.push({ kind: 'op', op: '/' }); i++; continue; }
    if (ch === '−') { tokens.push({ kind: 'op', op: '-' }); i++; continue; }
    if (ch === '(') { tokens.push({ kind: 'lparen' }); i++; continue; }
    if (ch === ')') { tokens.push({ kind: 'rparen' }); i++; continue; }
    if (ch === ',') { tokens.push({ kind: 'comma' }); i++; continue; }
    if (ch === '%') { tokens.push({ kind: 'percent' }); i++; continue; }
    if (ch === '!') { tokens.push({ kind: 'bang' }); i++; continue; }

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
    case 'sqrt': return requireArgs(1) ?? Math.sqrt(args[0]);
    case 'cbrt': return requireArgs(1) ?? Math.cbrt(args[0]);
    case 'hypot': return requireArgs(2) ?? Math.hypot(args[0], args[1]);
    case 'bitand': return requireArgs(2) ?? (((args[0] >>> 0) & (args[1] >>> 0)) >>> 0);
    case 'bitor': return requireArgs(2) ?? (((args[0] >>> 0) | (args[1] >>> 0)) >>> 0);
    case 'bitxor': return requireArgs(2) ?? (((args[0] >>> 0) ^ (args[1] >>> 0)) >>> 0);
    case 'shl': return requireArgs(2) ?? ((args[0] * Math.pow(2, args[1])) >>> 0);
    case 'shr': return requireArgs(2) ?? ((args[0] >>> 0) >>> (args[1] & 31));
    case 'abs': return requireArgs(1) ?? Math.abs(args[0]);
    case 'exp': return requireArgs(1) ?? Math.exp(args[0]);
    case 'exp2': return requireArgs(1) ?? Math.pow(2, args[0]);
    case 'bias': {
      const err = requireArgs(1);
      if (err) return err;
      return Math.pow(2, args[0] - 1) - 1;
    }
    case 'ulp': {
      if (args.length === 1) return Math.pow(2, args[0] - 23);
      if (args.length === 2) return Math.pow(2, args[0] - args[1]);
      return { error: 'ulp(e) or ulp(e, t) expects 1 or 2 arguments.' };
    }
    case 'ulp32': return requireArgs(1) ?? Math.pow(2, args[0] - 23);
    case 'ulp64': return requireArgs(1) ?? Math.pow(2, args[0] - 52);
    case 'ln':
    case 'log': return requireArgs(1) ?? Math.log(args[0]);
    case 'log10': return requireArgs(1) ?? Math.log10(args[0]);
    case 'log2': return requireArgs(1) ?? Math.log2(args[0]);
    case 'sin': return requireArgs(1) ?? Math.sin(args[0]);
    case 'cos': return requireArgs(1) ?? Math.cos(args[0]);
    case 'tan': return requireArgs(1) ?? Math.tan(args[0]);
    case 'asin': return requireArgs(1) ?? Math.asin(args[0]);
    case 'acos': return requireArgs(1) ?? Math.acos(args[0]);
    case 'atan': return requireArgs(1) ?? Math.atan(args[0]);
    case 'atan2': return requireArgs(2) ?? Math.atan2(args[0], args[1]);
    case 'sinh': return requireArgs(1) ?? Math.sinh(args[0]);
    case 'cosh': return requireArgs(1) ?? Math.cosh(args[0]);
    case 'floor': return requireArgs(1) ?? Math.floor(args[0]);
    case 'ceil': return requireArgs(1) ?? Math.ceil(args[0]);
    case 'db': {
      const err = requireArgs(1);
      if (err) return err;
      return args[0] === 0 ? Number.NaN : 20 * Math.log10(Math.abs(args[0]));
    }
    case 'db2mag': return requireArgs(1) ?? dbToMag(args[0]);
    case 'mag': {
      if (args.length === 1) return Math.abs(args[0]);
      if (args.length === 2) return Math.hypot(args[0], args[1]);
      return { error: 'mag() expects 1 or 2 arguments.' };
    }
    case 'phase_deg': {
      if (args.length === 1) return args[0] < 0 ? 180 : 0;
      if (args.length === 2) return (Math.atan2(args[1], args[0]) * 180) / Math.PI;
      return { error: 'phase_deg() expects 1 or 2 arguments.' };
    }
    case 'alias': return requireArgs(2) ?? aliasedFrequency(args[0], args[1]);
    case 'cabs': return requireArgs(2) ?? Math.hypot(args[0], args[1]);
    case 'carg': return requireArgs(2) ?? Math.atan2(args[1], args[0]);
    case 'deg': return requireArgs(1) ?? (args[0] * 180) / Math.PI;
    case 'rad': return requireArgs(1) ?? (args[0] * Math.PI) / 180;
    case 'sinc': {
      const err = requireArgs(1);
      if (err) return err;
      return Math.abs(args[0]) < 1e-12 ? 1 : Math.sin(args[0]) / args[0];
    }
    case 'sinc_norm': {
      const err = requireArgs(1);
      if (err) return err;
      const x = Math.PI * args[0];
      return Math.abs(x) < 1e-12 ? 1 : Math.sin(x) / x;
    }
    case 'pow': return requireArgs(2) ?? Math.pow(args[0], args[1]);
    case 'fact':
    case 'factorial': return requireArgs(1) ?? factorial(args[0]);
    case 'comb':
    case 'c':
    case 'ncr': return requireArgs(2) ?? combination(args[0], args[1]);
    case 'perm':
    case 'p':
    case 'npr': return requireArgs(2) ?? permutation(args[0], args[1]);
    case 'phi':
    case 'normcdf': return requireArgs(1) ?? standardNormalCdf(args[0]);
    case 'qfunc':
    case 'q': return requireArgs(1) ?? (1 - standardNormalCdf(args[0]));
    case 'phi_inv':
    case 'invphi':
    case 'norminv': return requireArgs(1) ?? standardNormalInv(args[0]);
    case 'poisson': return requireArgs(2) ?? poissonPmf(args[0], args[1]);
    case 'poisson_cdf':
    case 'poissoncdf': return requireArgs(2) ?? poissonCdf(args[0], args[1]);
    case 'binom':
    case 'binomial': return requireArgs(3) ?? binomialPmf(args[0], args[1], args[2]);
    case 'binom_cdf':
    case 'binomcdf': return requireArgs(3) ?? binomialCdf(args[0], args[1], args[2]);
    case 'geom':
    case 'geometric': return requireArgs(2) ?? geometricPmf(args[0], args[1]);
    case 'geom_cdf':
    case 'geomcdf': return requireArgs(2) ?? geometricCdf(args[0], args[1]);
    case 'erlang_cdf':
    case 'erlangcdf': return requireArgs(3) ?? erlangCdf(args[0], args[1], args[2]);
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
  if (!trimmed) return { ok: false, error: 'Enter a number or math expression.' };
  if (trimmed.length > MAX_EXPRESSION_LENGTH) return { ok: false, error: 'Expression is too long.' };

  // Normalize Indonesian/European comma decimal only when expression is a plain single decimal like "16,67" or "0,5"
  const normalized = /^-?\d+,\d+%?$/.test(trimmed) ? trimmed.replace(',', '.') : trimmed;

  const tokenized = tokenize(normalized);
  if (!Array.isArray(tokenized)) return { ok: false, error: tokenized.error };
  const tokens = tokenized;
  if (tokens.length === 0) return { ok: false, error: 'Enter a number or math expression.' };

  let pos = 0;
  let depth = 0;
  let hadPercentSuffix = false;

  const peek = (): Token | undefined => tokens[pos];
  const consume = (): Token | undefined => tokens[pos++];

  const parseExpression = (): number | { error: string } => {
    depth++;
    if (depth > MAX_RECURSION_DEPTH) return { error: 'Expression nesting is too deep.' };
    try {
      let left = parseAdditive();
      if (typeof left !== 'number') return left;
      while (true) {
        const tok = peek();
        if (tok?.kind === 'op' && (tok.op === '<<' || tok.op === '>>')) {
          consume();
          const right = parseAdditive();
          if (typeof right !== 'number') return right;
          left = tok.op === '<<' ? Math.trunc(left) * Math.pow(2, Math.trunc(right)) : (Math.trunc(left) >>> 0) >>> (Math.trunc(right) & 31);
        } else {
          break;
        }
      }
      return left;
    } finally {
      depth--;
    }
  };

  const parseAdditive = (): number | { error: string } => {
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
      } else if (tok && (tok.kind === 'lparen' || tok.kind === 'ident')) {
        // Implicit multiplication: 2pi, 2(3+4), (1+2)(3+4), 3sqrt(2), 2e^(-1)
        const right = parsePower();
        if (typeof right !== 'number') return right;
        left = left * right;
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
    while (true) {
      const next = peek();
      if (next?.kind === 'percent') {
        consume();
        hadPercentSuffix = true;
        value = value / 100;
      } else if (next?.kind === 'bang') {
        consume();
        value = factorial(value);
        if (!Number.isFinite(value)) return { error: 'Factorial requires a non-negative integer ≤ 170.' };
      } else {
        break;
      }
    }
    return value;
  };

  const parsePrimary = (): number | { error: string } => {
    const tok = consume();
    if (!tok) return { error: 'Unexpected end of expression.' };

    if (tok.kind === 'number') return tok.value;

    if (tok.kind === 'lparen') {
      const inner = parseExpression();
      if (typeof inner !== 'number') return inner;
      if (consume()?.kind !== 'rparen') return { error: 'Missing closing parenthesis ")".' };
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
        if (consume()?.kind !== 'rparen') return { error: `Missing closing ")" in ${tok.name}().` };
        return callFunction(tok.name, args);
      }
      const lowerIdent = tok.name.toLowerCase();
      if (Object.prototype.hasOwnProperty.call(CONSTANTS, lowerIdent)) {
        return CONSTANTS[lowerIdent];
      }
      return { error: `Unknown identifier "${tok.name}".` };
    }

    return { error: 'Unexpected token in expression.' };
  };

  const result = parseExpression();
  if (typeof result !== 'number') return { ok: false, error: result.error };
  if (pos < tokens.length) return { ok: false, error: 'Unexpected extra tokens after expression.' };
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
