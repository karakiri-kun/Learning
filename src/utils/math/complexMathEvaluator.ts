/**
 * Zero-eval recursive-descent complex number & phasor evaluator for Signals & Systems.
 *
 * Supports rectangular (`8 - 4j`, `3 + 4i`, `-4j`), polar (`5∠45°`, `5 < -90 deg`),
 * Euler exponentials (`4*exp(-j*pi/2)`), implicit multiplication (`4j`, `2pi`),
 * and complex arithmetic (+, -, *, /, ^).
 */

import {
  aliasedFrequency,
  dbToMag,
  evaluateMathExpression,
  formatEvalNumber,
  twiddleFactor,
} from './safeMathEvaluator.ts';

export interface ComplexNumber {
  re: number;
  im: number;
}

export type ComplexEvalOutcome =
  | { ok: true; re: number; im: number }
  | { ok: false; error: string };

type CToken =
  | { kind: 'number'; value: number }
  | { kind: 'ident'; name: string }
  | { kind: 'op'; op: '+' | '-' | '*' | '/' | '^' }
  | { kind: 'lparen' }
  | { kind: 'rparen' }
  | { kind: 'comma' };

const MAX_COMPLEX_LENGTH = 240;
const MAX_COMPLEX_DEPTH = 40;

const cAdd = (a: ComplexNumber, b: ComplexNumber): ComplexNumber => ({ re: a.re + b.re, im: a.im + b.im });
const cSub = (a: ComplexNumber, b: ComplexNumber): ComplexNumber => ({ re: a.re - b.re, im: a.im - b.im });
const cMul = (a: ComplexNumber, b: ComplexNumber): ComplexNumber => ({
  re: a.re * b.re - a.im * b.im,
  im: a.re * b.im + a.im * b.re,
});
const cDiv = (a: ComplexNumber, b: ComplexNumber): ComplexNumber | null => {
  const denom = b.re * b.re + b.im * b.im;
  if (denom === 0) return null;
  return {
    re: (a.re * b.re + a.im * b.im) / denom,
    im: (a.im * b.re - a.re * b.im) / denom,
  };
};
const cExp = (z: ComplexNumber): ComplexNumber => {
  const r = Math.exp(z.re);
  return { re: r * Math.cos(z.im), im: r * Math.sin(z.im) };
};
const cPow = (base: ComplexNumber, exp: ComplexNumber): ComplexNumber | null => {
  if (Math.abs(exp.im) < 1e-12 && Number.isInteger(exp.re) && Math.abs(exp.re) <= 32) {
    let res: ComplexNumber = { re: 1, im: 0 };
    const n = Math.abs(exp.re);
    let cur = base;
    for (let i = 0; i < n; i++) res = cMul(res, cur);
    if (exp.re < 0) return cDiv({ re: 1, im: 0 }, res);
    return res;
  }
  const r = Math.hypot(base.re, base.im);
  if (r === 0) {
    return exp.re > 0 && Math.abs(exp.im) < 1e-12 ? { re: 0, im: 0 } : null;
  }
  const theta = Math.atan2(base.im, base.re);
  const lnBase: ComplexNumber = { re: Math.log(r), im: theta };
  return cExp(cMul(exp, lnBase));
};

function tokenizeComplex(raw: string): CToken[] | { error: string } {
  const tokens: CToken[] = [];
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
        if (i === digitStart) i = expPos;
      }
      const val = Number(raw.slice(start, i).replace(/_/g, ''));
      if (!Number.isFinite(val)) return { error: 'Invalid numeric literal.' };
      tokens.push({ kind: 'number', value: val });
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
    if (ch === '÷') { tokens.push({ kind: 'op', op: '/' }); i++; continue; }
    if (ch === '−') { tokens.push({ kind: 'op', op: '-' }); i++; continue; }
    if (ch === '(') { tokens.push({ kind: 'lparen' }); i++; continue; }
    if (ch === ')') { tokens.push({ kind: 'rparen' }); i++; continue; }
    if (ch === ',') { tokens.push({ kind: 'comma' }); i++; continue; }
    return { error: `Unexpected character "${ch}" in complex expression.` };
  }
  return tokens;
}

function callComplexFn(rawName: string, args: ComplexNumber[]): ComplexNumber | { error: string } {
  const name = rawName.toLowerCase();
  if (name === 'twiddle') {
    if (args.length !== 2) return { error: 'twiddle(N, k) expects 2 arguments.' };
    if (Math.abs(args[0].im) > 1e-10 || Math.abs(args[1].im) > 1e-10) {
      return { error: 'twiddle(N, k) expects real N and k.' };
    }
    const w = twiddleFactor(args[0].re, args[1].re);
    return Number.isFinite(w.re) && Number.isFinite(w.im) ? w : { error: 'Invalid twiddle(N, k) arguments.' };
  }
  if (name === 'alias') {
    if (args.length !== 2) return { error: 'alias(f0, fs) expects 2 arguments.' };
    const val = aliasedFrequency(args[0].re, args[1].re);
    return Number.isFinite(val) ? { re: val, im: 0 } : { error: 'alias(f0, fs) requires fs > 0.' };
  }
  if (args.length !== 1) return { error: `${rawName}() expects 1 argument.` };
  const arg = args[0];
  const isReal = Math.abs(arg.im) < 1e-10;
  switch (name) {
    case 'exp':
      return cExp(arg);
    case 'conj':
      return { re: arg.re, im: -arg.im };
    case 're':
    case 'real':
      return { re: arg.re, im: 0 };
    case 'im':
    case 'imag':
      return { re: arg.im, im: 0 };
    case 'abs':
    case 'cabs':
    case 'mag':
      return { re: Math.hypot(arg.re, arg.im), im: 0 };
    case 'arg':
    case 'carg':
      return { re: Math.atan2(arg.im, arg.re), im: 0 };
    case 'phase_deg':
      return { re: (Math.atan2(arg.im, arg.re) * 180) / Math.PI, im: 0 };
    case 'db': {
      const r = Math.hypot(arg.re, arg.im);
      if (r === 0) return { error: 'db(0) is undefined.' };
      return { re: 20 * Math.log10(r), im: 0 };
    }
    case 'db2mag':
      return { re: dbToMag(arg.re), im: 0 };
    case 'sin':
      return { re: Math.sin(arg.re) * Math.cosh(arg.im), im: Math.cos(arg.re) * Math.sinh(arg.im) };
    case 'cos':
      return { re: Math.cos(arg.re) * Math.cosh(arg.im), im: -Math.sin(arg.re) * Math.sinh(arg.im) };
    case 'sqrt':
      if (isReal && arg.re >= 0) return { re: Math.sqrt(arg.re), im: 0 };
      if (isReal && arg.re < 0) return { re: 0, im: Math.sqrt(-arg.re) };
      return cPow(arg, { re: 0.5, im: 0 }) ?? { error: 'Invalid sqrt() input.' };
    case 'ln':
    case 'log': {
      const r = Math.hypot(arg.re, arg.im);
      if (r === 0) return { error: 'ln(0) is undefined.' };
      return { re: Math.log(r), im: Math.atan2(arg.im, arg.re) };
    }
    default:
      return { error: `Unknown complex function "${rawName}".` };
  }
}

function evalPolarPair(magExpr: string, angleExpr: string): ComplexEvalOutcome {
  const magRes = evaluateMathExpression(magExpr.trim());
  if (!magRes.ok) return { ok: false, error: `Invalid polar magnitude: ${magRes.error}` };
  const rawAngle = angleExpr.trim();
  const explicitRad =
    /\brad\b/i.test(rawAngle) ||
    /(?:^|[^a-zA-Z_])pi(?![a-zA-Z_])/i.test(rawAngle) ||
    rawAngle.includes('π');
  const explicitDeg = /°|\bdeg\b/i.test(rawAngle);
  const cleanedAngle = rawAngle.replace(/°|\bdeg\b|\brad\b/gi, '').trim();
  const angRes = evaluateMathExpression(cleanedAngle);
  if (!angRes.ok) return { ok: false, error: `Invalid polar angle: ${angRes.error}` };
  const useDegrees = explicitDeg || !explicitRad;
  const rad = useDegrees ? (angRes.value * Math.PI) / 180 : angRes.value;
  const re = magRes.value * Math.cos(rad);
  const im = magRes.value * Math.sin(rad);
  if (!Number.isFinite(re) || !Number.isFinite(im)) {
    return { ok: false, error: 'Polar value is out of finite range.' };
  }
  return { ok: true, re, im };
}

/**
 * Evaluates a complex expression in rectangular (`8 - 4j`, `3 + 4i`),
 * polar (`5∠45°`, `4 < -90 deg`, `(5∠45°) + (3∠-30°)`), or Euler (`4*exp(-j*pi/2)`) form.
 */
export function evaluateComplexExpression(input: string): ComplexEvalOutcome {
  let trimmed = input.trim();
  if (!trimmed) return { ok: false, error: 'Enter a complex number (e.g. 8 - 4j or 4*exp(-j*pi/2)).' };
  if (trimmed.length > MAX_COMPLEX_LENGTH) return { ok: false, error: 'Expression is too long.' };

  // Expand parenthesized compound polar terms such as `(5∠45°) + (3∠-30°)` or `2*(4∠90°)`
  if (/[∠<]/.test(trimmed) && /\([^()]*[∠<][^()]*\)/.test(trimmed)) {
    let polarErr: string | null = null;
    trimmed = trimmed.replace(/\(([^()∠<]+)[∠<]([^()∠<]+)\)/g, (_m, mag: string, ang: string) => {
      const res = evalPolarPair(mag, ang);
      if (!res.ok) {
        polarErr = res.error;
        return '0';
      }
      return `((${res.re})+(${res.im})*j)`;
    });
    if (polarErr) return { ok: false, error: polarErr };
  }

  // Support top-level single polar shorthand (e.g. `2*sqrt(2)∠135°` or `5∠2pi`) before inline expansion
  const singlePolarMatch = trimmed.match(/^(.+?)\s*(?:∠|<)\s*(.+)$/);
  if (
    singlePolarMatch &&
    !/[∠<]/.test(singlePolarMatch[2]) &&
    !/[+\-*/()]/.test(trimmed.replace(/\([^()]*\)/g, ''))
  ) {
    return evalPolarPair(singlePolarMatch[1], singlePolarMatch[2]);
  }

  // Expand bare inline polar literals such as `5∠45° + 3∠-30°` or `2 * 5∠45°`
  if (/[∠<]/.test(trimmed)) {
    let barePolarErr: string | null = null;
    trimmed = trimmed.replace(
      /(\d+(?:\.\d+)?)\s*(?:∠|<)\s*([+-]?\d+(?:\.\d+)?(?:\s*(?:°|deg|rad|pi|π))?)/gi,
      (_m, mag: string, ang: string) => {
        const res = evalPolarPair(mag, ang);
        if (!res.ok) {
          barePolarErr = res.error;
          return '0';
        }
        return `((${res.re})+(${res.im})*j)`;
      }
    );
    if (barePolarErr) return { ok: false, error: barePolarErr };
  }

  // Support single complex-expression polar shorthand fallback (`2*sqrt(2)∠135°`, `5∠2pi`)
  const polarMatch = trimmed.match(/^(.+?)\s*(?:∠|<)\s*(.+)$/);
  if (polarMatch && !/[∠<]/.test(polarMatch[2])) {
    return evalPolarPair(polarMatch[1], polarMatch[2]);
  }

  const tokenized = tokenizeComplex(trimmed);
  if (!Array.isArray(tokenized)) return { ok: false, error: tokenized.error };
  const tokens = tokenized;
  if (tokens.length === 0) return { ok: false, error: 'Enter a complex number.' };

  let pos = 0;
  let depth = 0;
  const peek = (): CToken | undefined => tokens[pos];
  const consume = (): CToken | undefined => tokens[pos++];

  const parseExpr = (): ComplexNumber | { error: string } => {
    depth++;
    if (depth > MAX_COMPLEX_DEPTH) return { error: 'Expression nesting is too deep.' };
    try {
      let left = parseTerm();
      if ('error' in left) return left;
      while (true) {
        const tok = peek();
        if (tok?.kind === 'op' && (tok.op === '+' || tok.op === '-')) {
          consume();
          const right = parseTerm();
          if ('error' in right) return right;
          left = tok.op === '+' ? cAdd(left, right) : cSub(left, right);
        } else {
          break;
        }
      }
      return left;
    } finally {
      depth--;
    }
  };

  const parseTerm = (): ComplexNumber | { error: string } => {
    let left = parseUnary();
    if ('error' in left) return left;
    while (true) {
      const tok = peek();
      if (tok?.kind === 'op' && (tok.op === '*' || tok.op === '/')) {
        consume();
        const right = parseUnary();
        if ('error' in right) return right;
        if (tok.op === '*') {
          left = cMul(left, right);
        } else {
          const div = cDiv(left, right);
          if (!div) return { error: 'Division by zero.' };
          left = div;
        }
      } else if (tok && (tok.kind === 'ident' || tok.kind === 'lparen')) {
        // Implicit multiplication: 4j, 2pi, 2(1+j), j(1-j)
        const right = parsePower();
        if ('error' in right) return right;
        left = cMul(left, right);
      } else {
        break;
      }
    }
    return left;
  };

  const parseUnary = (): ComplexNumber | { error: string } => {
    const tok = peek();
    if (tok?.kind === 'op' && (tok.op === '+' || tok.op === '-')) {
      consume();
      const val = parseUnary();
      if ('error' in val) return val;
      return tok.op === '-' ? { re: -val.re, im: -val.im } : val;
    }
    return parsePower();
  };

  const parsePower = (): ComplexNumber | { error: string } => {
    const base = parsePrimary();
    if ('error' in base) return base;
    const tok = peek();
    if (tok?.kind === 'op' && tok.op === '^') {
      consume();
      const exp = parseUnary();
      if ('error' in exp) return exp;
      return cPow(base, exp) ?? { error: 'Invalid complex exponentiation.' };
    }
    return base;
  };

  const parsePrimary = (): ComplexNumber | { error: string } => {
    const tok = consume();
    if (!tok) return { error: 'Unexpected end of expression.' };
    if (tok.kind === 'number') return { re: tok.value, im: 0 };
    if (tok.kind === 'lparen') {
      const inner = parseExpr();
      if ('error' in inner) return inner;
      if (consume()?.kind !== 'rparen') return { error: 'Missing closing parenthesis ")".' };
      return inner;
    }
    if (tok.kind === 'ident') {
      if (peek()?.kind === 'lparen') {
        consume();
        const args: ComplexNumber[] = [];
        if (peek()?.kind !== 'rparen') {
          while (true) {
            const arg = parseExpr();
            if ('error' in arg) return arg;
            args.push(arg);
            if (peek()?.kind === 'comma') {
              consume();
              continue;
            }
            break;
          }
        }
        if (consume()?.kind !== 'rparen') return { error: `Missing closing ")" in ${tok.name}().` };
        return callComplexFn(tok.name, args);
      }
      const lower = tok.name.toLowerCase();
      if (lower === 'j' || lower === 'i') return { re: 0, im: 1 };
      if (lower === 'pi') return { re: Math.PI, im: 0 };
      if (lower === 'e') return { re: Math.E, im: 0 };
      return { error: `Unknown identifier "${tok.name}". Use j/i for imaginary unit.` };
    }
    return { error: 'Unexpected token in complex expression.' };
  };

  const res = parseExpr();
  if ('error' in res) return { ok: false, error: res.error };
  if (pos < tokens.length) return { ok: false, error: 'Unexpected extra tokens in complex expression.' };
  if (!Number.isFinite(res.re) || !Number.isFinite(res.im)) {
    return { ok: false, error: 'Complex result is out of finite numeric range.' };
  }
  return { ok: true, re: Math.abs(res.re) < 1e-12 ? 0 : res.re, im: Math.abs(res.im) < 1e-12 ? 0 : res.im };
}

export function formatComplexNumber(re: number, im: number): string {
  const cleanRe = Math.abs(re) < 1e-9 ? 0 : re;
  const cleanIm = Math.abs(im) < 1e-9 ? 0 : im;
  if (cleanIm === 0) return formatEvalNumber(cleanRe);
  const absImText = Math.abs(Math.abs(cleanIm) - 1) < 1e-9 ? '' : formatEvalNumber(Math.abs(cleanIm));
  if (cleanRe === 0) return `${cleanIm < 0 ? '-' : ''}${absImText}j`;
  return `${formatEvalNumber(cleanRe)} ${cleanIm < 0 ? '-' : '+'} ${absImText}j`;
}
