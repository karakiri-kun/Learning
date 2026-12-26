/**
 * Zero-eval, CSP-safe live computational scratchpad engine (Soulver-style).
 * Supports multi-line variables, arithmetic, scientific functions, 0x/0b bitwise ops,
 * IEEE-754 f32bits/fromf32bits, 2x2 & 3x3 vector/matrix helpers, and smart display.
 */

export interface TaggedValue {
  readonly kind: 'tagged'; readonly display: string; readonly copyValue: string;
  readonly hint?: string; readonly numValue?: number;
}
export type ComputeValue = number | number[] | number[][] | TaggedValue;

export interface ScratchComputeLine {
  readonly lineIndex: number; readonly raw: string; readonly expression: string;
  readonly variable?: string; readonly status: 'ok' | 'error'; readonly value?: number;
  readonly display: string; readonly copyValue: string; readonly hint?: string; readonly error?: string;
}

type Token =
  | { kind: 'num'; value: number; isRadix?: boolean }
  | { kind: 'ident'; name: string }
  | { kind: 'op'; op: '+' | '-' | '*' | '/' | '^' | '%' | '!' }
  | { kind: 'lparen' | 'rparen' | 'lbracket' | 'rbracket' | 'comma' };

const MAX_EXPR_LEN = 320;
const MAX_DEPTH = 48;
const CONSTANTS: Record<string, number> = { pi: Math.PI, e: Math.E, tau: Math.PI * 2, inf: Infinity };
const BITWISE_FNS = new Set(['band', 'bor', 'bxor', 'shl', 'shr', 'hex', 'bin']);
const SPECIAL_FNS = new Set(['log', 'min', 'max', 'hex', 'bin', 'f32bits', 'dot', 'norm', 'det', 'trace']);

function factorial(n: number): number {
  if (!Number.isInteger(n) || n < 0 || n > 170) throw new Error('fact() requires an integer in [0, 170].');
  let res = 1;
  for (let i = 2; i <= n; i++) res *= i;
  return res;
}

export function formatF32Bits(x: number): { hex: string; breakdown: string; u32: number } {
  const view = new DataView(new ArrayBuffer(4));
  view.setFloat32(0, x, false);
  const u32 = view.getUint32(0, false);
  const s = (u32 >>> 31) & 1, e = (u32 >>> 23) & 0xff, t = u32 & 0x7fffff;
  return { hex: `0x${u32.toString(16).toUpperCase().padStart(8, '0')}`, breakdown: `S=${s} | E=${e.toString(2).padStart(8, '0')} (${e}) | T=${t.toString(2).padStart(23, '0')}`, u32 };
}

export function fromF32Bits(u32: number): number {
  const view = new DataView(new ArrayBuffer(4)); view.setUint32(0, u32 >>> 0, false); return view.getFloat32(0, false);
}

const UNARY_FNS: Record<string, (x: number) => number> = {
  sin: Math.sin, cos: Math.cos, tan: Math.tan, asin: Math.asin, acos: Math.acos, atan: Math.atan,
  sqrt: Math.sqrt, abs: Math.abs, ln: Math.log, log2: Math.log2, log10: Math.log10,
  exp: Math.exp, floor: Math.floor, ceil: Math.ceil, round: Math.round,
  fact: factorial, factorial, fromf32bits: fromF32Bits,
};

const BINARY_FNS: Record<string, (a: number, b: number) => number> = {
  pow: Math.pow,
  band: (a, b) => ((a | 0) & (b | 0)) >>> 0, bor: (a, b) => ((a | 0) | (b | 0)) >>> 0,
  bxor: (a, b) => ((a | 0) ^ (b | 0)) >>> 0, shl: (a, b) => ((a | 0) << (b | 0)) >>> 0,
  shr: (a, b) => (a >>> (b | 0)) >>> 0,
};

export function approximateFraction(x: number, maxDenom = 64): string | null {
  if (!Number.isFinite(x) || Math.abs(x) > 1e6 || Math.abs(x - Math.round(x)) < 1e-9) return null;
  for (let d = 2; d <= maxDenom; d++) {
    const n = Math.round(x * d);
    if (Math.abs(x - n / d) < 1e-9) return `${n}/${d}`;
  }
  return null;
}

export function formatSmartNumber(n: number): { display: string; copyValue: string; fractionHint?: string } {
  if (Number.isNaN(n)) return { display: 'NaN', copyValue: 'NaN' };
  if (!Number.isFinite(n)) return { display: n > 0 ? '∞' : '-∞', copyValue: n > 0 ? 'inf' : '-inf' };
  const cleaned = Math.abs(n) < 1e-12 ? 0 : Number(n.toPrecision(10));
  const str = Object.is(cleaned, -0) ? '0' : String(cleaned);
  return { display: str, copyValue: str, fractionHint: approximateFraction(cleaned, 64) ?? undefined };
}

function asNum(v: ComputeValue, ctx: string): number {
  if (typeof v === 'number') return v;
  if (!Array.isArray(v) && v.kind === 'tagged' && typeof v.numValue === 'number') return v.numValue;
  throw new Error(`${ctx} expects a number.`);
}

function asVec(v: ComputeValue, ctx: string): number[] {
  if (Array.isArray(v) && v.length > 0 && v.every((x) => typeof x === 'number')) return v as number[];
  throw new Error(`${ctx} expects a non-empty numeric vector.`);
}

function asMat(v: ComputeValue, ctx: string): number[][] {
  if (Array.isArray(v) && v.length > 0 && v.every((r) => Array.isArray(r) && r.length > 0 && r.every((x) => typeof x === 'number'))) {
    const mat = v as number[][];
    if (mat.every((r) => r.length === mat[0].length)) return mat;
  }
  throw new Error(`${ctx} expects a rectangular numeric matrix.`);
}

function tokenize(raw: string): { tokens: Token[]; hasRadixOrBitwise: boolean } | { error: string } {
  if (raw.length > MAX_EXPR_LEN) return { error: 'Expression too long.' };
  const tokens: Token[] = [];
  let hasRadixOrBitwise = false;
  const punct: Record<string, Token['kind']> = { '(': 'lparen', ')': 'rparen', '[': 'lbracket', ']': 'rbracket', ',': 'comma' };
  for (let i = 0; i < raw.length; ) {
    const ch = raw[i];
    if (ch <= ' ') { i++; continue; }
    if (ch === '0' && i + 1 < raw.length && 'xXbB'.includes(raw[i + 1])) {
      const isHex = raw[i + 1] === 'x' || raw[i + 1] === 'X';
      const re = isHex ? /[0-9a-fA-F_]/ : /[01_]/;
      let j = i + 2;
      while (j < raw.length && re.test(raw[j])) j++;
      const digits = raw.slice(i + 2, j).replace(/_/g, '');
      if (!digits) return { error: `Invalid ${isHex ? 'hex' : 'binary'} literal.` };
      tokens.push({ kind: 'num', value: Number.parseInt(digits, isHex ? 16 : 2), isRadix: true });
      hasRadixOrBitwise = true; i = j; continue;
    }
    if ((ch >= '0' && ch <= '9') || ch === '.') {
      let j = i, dots = 0;
      while (j < raw.length && ((raw[j] >= '0' && raw[j] <= '9') || raw[j] === '.')) {
        if (raw[j] === '.' && ++dots > 1) return { error: 'Invalid number.' };
        j++;
      }
      if (j < raw.length && (raw[j] === 'e' || raw[j] === 'E')) {
        let k = j + 1 + (raw[j + 1] === '+' || raw[j + 1] === '-' ? 1 : 0);
        const startExp = k;
        while (k < raw.length && raw[k] >= '0' && raw[k] <= '9') k++;
        if (k > startExp) j = k;
      }
      const val = Number(raw.slice(i, j));
      if (!Number.isFinite(val)) return { error: 'Invalid number.' };
      tokens.push({ kind: 'num', value: val }); i = j; continue;
    }
    if ((ch >= 'a' && ch <= 'z') || (ch >= 'A' && ch <= 'Z') || ch === '_') {
      let j = i + 1;
      while (j < raw.length && /[a-zA-Z0-9_]/.test(raw[j])) j++;
      const name = raw.slice(i, j);
      if (BITWISE_FNS.has(name.toLowerCase())) hasRadixOrBitwise = true;
      tokens.push({ kind: 'ident', name }); i = j; continue;
    }
    if ('+-*/^%!'.includes(ch)) { tokens.push({ kind: 'op', op: ch as '+' }); i++; continue; }
    if (punct[ch]) { tokens.push({ kind: punct[ch] } as Token); i++; continue; }
    return { error: `Unexpected character "${ch}".` };
  }
  return { tokens, hasRadixOrBitwise };
}

function evalFunction(rawName: string, args: ComputeValue[]): ComputeValue {
  const fn = rawName.toLowerCase();
  const n = (idx: number) => asNum(args[idx], `${fn}()`);
  const need = (c: number) => { if (args.length !== c) throw new Error(`${fn}() expects ${c} arg${c === 1 ? '' : 's'}.`); };
  if (Object.prototype.hasOwnProperty.call(UNARY_FNS, fn)) { need(1); return UNARY_FNS[fn](n(0)); }
  if (Object.prototype.hasOwnProperty.call(BINARY_FNS, fn)) { need(2); return BINARY_FNS[fn](n(0), n(1)); }
  if (fn === 'log') {
    if (args.length === 1) return Math.log(n(0));
    if (args.length === 2) return Math.log(n(0)) / Math.log(n(1));
    throw new Error('log() expects 1 or 2 args.');
  }
  if (fn === 'min' || fn === 'max') {
    if (!args.length) throw new Error(`${fn}() needs args.`);
    return fn === 'min' ? Math.min(...args.map((_, i) => n(i))) : Math.max(...args.map((_, i) => n(i)));
  }
  if (fn === 'hex' || fn === 'bin') {
    need(1);
    const u = Math.trunc(n(0)) >>> 0;
    const out = fn === 'hex' ? `0x${u.toString(16).toUpperCase()}` : `0b${u.toString(2)}`;
    return { kind: 'tagged', display: out, copyValue: out, hint: `dec ${u}`, numValue: u };
  }
  if (fn === 'f32bits') {
    need(1);
    const f = formatF32Bits(n(0));
    return { kind: 'tagged', display: f.hex, copyValue: f.hex, hint: f.breakdown, numValue: f.u32 };
  }
  if (fn === 'dot') {
    need(2);
    const a = asVec(args[0], 'dot()'), b = asVec(args[1], 'dot()');
    if (a.length !== b.length) throw new Error('dot() vectors must have equal length.');
    return a.reduce((s, v, i) => s + v * b[i], 0);
  }
  if (fn === 'norm') { need(1); return Math.hypot(...asVec(args[0], 'norm()')); }
  if (fn === 'det') {
    need(1);
    const m = asMat(args[0], 'det()');
    if (m.length !== m[0].length) throw new Error('det() requires a square matrix.');
    if (m.length === 1) return m[0][0];
    if (m.length === 2) return m[0][0] * m[1][1] - m[0][1] * m[1][0];
    if (m.length === 3) return m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
    throw new Error('det() supports 1x1, 2x2, and 3x3 matrices.');
  }
  if (fn === 'trace') { need(1); const m = asMat(args[0], 'trace()'); if (m.length !== m[0].length) throw new Error('trace() requires a square matrix.'); return m.reduce((s, r, i) => s + r[i], 0); }
  throw new Error(`Unknown function "${rawName}".`);
}

function parseTokens(tokens: Token[], vars: Record<string, ComputeValue>): ComputeValue {
  let pos = 0, depth = 0;
  const peek = () => tokens[pos];
  const guard = <T>(fn: () => T): T => { if (++depth > MAX_DEPTH) throw new Error('Nesting too deep.'); try { return fn(); } finally { depth--; } };
  const parseList = (end: 'rparen' | 'rbracket', label: string): ComputeValue[] => {
    const items: ComputeValue[] = [];
    if (peek()?.kind !== end) { items.push(parseAdd()); while (peek()?.kind === 'comma') { pos++; items.push(parseAdd()); } }
    if (peek()?.kind !== end) throw new Error(`Missing closing "${label}".`);
    pos++; return items;
  };
  const parseAdd = (): ComputeValue => guard(() => {
    let left = parseMul();
    while (peek()?.kind === 'op' && ((peek() as { op: string }).op === '+' || (peek() as { op: string }).op === '-')) {
      const op = (tokens[pos++] as { kind: 'op'; op: '+' | '-' }).op;
      left = op === '+' ? asNum(left, '+') + asNum(parseMul(), '+') : asNum(left, '-') - asNum(parseMul(), '-');
    }
    return left;
  });
  const parseMul = (): ComputeValue => guard(() => {
    let left = parseUnary();
    while (peek()?.kind === 'op' && '*/%'.includes((peek() as { op: string }).op)) {
      const op = (tokens[pos++] as { kind: 'op'; op: '*' | '/' | '%' }).op;
      const a = asNum(left, op), b = asNum(parseUnary(), op);
      if ((op === '/' || op === '%') && b === 0) throw new Error('Division by zero.');
      left = op === '*' ? a * b : op === '/' ? a / b : a % b;
    }
    return left;
  });
  const parseUnary = (): ComputeValue => guard(() => {
    if (peek()?.kind === 'op' && ((peek() as { op: string }).op === '+' || (peek() as { op: string }).op === '-')) {
      const op = (tokens[pos++] as { kind: 'op'; op: '+' | '-' }).op;
      const val = asNum(parseUnary(), op);
      return op === '-' ? -val : val;
    }
    return parsePow();
  });
  const parsePow = (): ComputeValue => guard(() => {
    let base = parsePrimary();
    while (peek()?.kind === 'op' && (peek() as { op: string }).op === '!') { pos++; base = factorial(asNum(base, '!')); }
    if (peek()?.kind === 'op' && (peek() as { op: string }).op === '^') { pos++; return Math.pow(asNum(base, '^'), asNum(parseUnary(), '^')); }
    return base;
  });
  const parsePrimary = (): ComputeValue => guard(() => {
    const tok = peek();
    if (!tok) throw new Error('Unexpected end of expression.');
    if (tok.kind === 'num') { pos++; return tok.value; }
    if (tok.kind === 'lparen') { pos++; const v = parseAdd(); if (peek()?.kind !== 'rparen') throw new Error('Missing ")".'); pos++; return v; }
    if (tok.kind === 'lbracket') {
      pos++;
      const items = parseList('rbracket', ']');
      if (!items.length) throw new Error('Empty array literal.');
      if (items.every((x) => typeof x === 'number')) return items as number[];
      if (items.every((x) => Array.isArray(x) && x.every((y) => typeof y === 'number'))) return items as number[][];
      throw new Error('Arrays must contain numbers or numeric rows.');
    }
    if (tok.kind === 'ident') {
      pos++;
      if (peek()?.kind === 'lparen') { pos++; return evalFunction(tok.name, parseList('rparen', ')')); }
      if (Object.prototype.hasOwnProperty.call(vars, tok.name)) return vars[tok.name];
      const lower = tok.name.toLowerCase();
      if (Object.prototype.hasOwnProperty.call(CONSTANTS, lower)) return CONSTANTS[lower];
      throw new Error(`Unknown identifier "${tok.name}".`);
    }
    throw new Error('Unexpected token.');
  });
  const res = parseAdd();
  if (pos < tokens.length) throw new Error('Unexpected trailing tokens.');
  return res;
}

function formatComputed(val: ComputeValue, hasRadixOrBitwise: boolean): { value?: number; display: string; copyValue: string; hint?: string } {
  if (typeof val === 'number') {
    const fmt = formatSmartNumber(val);
    const hint = hasRadixOrBitwise && Number.isInteger(val) && val >= 0 && val <= 0xffffffff
      ? `0x${val.toString(16).toUpperCase()} · 0b${val.toString(2)}` : fmt.fractionHint;
    return { value: val, display: fmt.display, copyValue: fmt.copyValue, hint };
  }
  if (!Array.isArray(val) && val.kind === 'tagged') return { value: val.numValue, display: val.display, copyValue: val.copyValue, hint: val.hint };
  const vecStr = JSON.stringify(val);
  return { display: vecStr, copyValue: vecStr };
}

export function evaluateScratchText(text: string): ScratchComputeLine[] {
  const vars: Record<string, ComputeValue> = Object.create(null) as Record<string, ComputeValue>;
  const results: ScratchComputeLine[] = [];
  const lines = text.split(/\r?\n/);
  for (let lineIndex = 0; lineIndex < lines.length; lineIndex++) {
    const raw = lines[lineIndex].trim();
    if (!raw || raw.startsWith('#') || raw.startsWith('//') || raw.includes('$') || raw.includes('\\')) continue;
    let explicit = false, variable: string | undefined, expr = raw;
    if (raw.startsWith('=')) { explicit = true; expr = raw.slice(1).trim(); }
    else {
      const eqIdx = raw.indexOf('=');
      if (eqIdx !== -1) {
        const lhs = raw.slice(0, eqIdx).trim(), rhs = raw.slice(eqIdx + 1).trim();
        if (rhs === '' && lhs.length > 0) { explicit = true; expr = lhs; }
        else if (/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(lhs) && rhs.length > 0) {
          variable = lhs; expr = rhs.endsWith('=') ? rhs.slice(0, -1).trim() : rhs; explicit = true;
        } else continue;
      }
    }
    if (!expr) { if (explicit) results.push({ lineIndex, raw, expression: expr, variable, status: 'error', display: 'Error', copyValue: '', error: 'Empty expression.' }); continue; }
    const tokRes = tokenize(expr);
    if ('error' in tokRes) { if (explicit) results.push({ lineIndex, raw, expression: expr, variable, status: 'error', display: 'Error', copyValue: '', error: tokRes.error }); continue; }
    const { tokens, hasRadixOrBitwise } = tokRes;
    if (!explicit && tokens.length === 1 && tokens[0].kind === 'num' && !tokens[0].isRadix) continue;
    const hasKnownFn = tokens.some((t, i) => t.kind === 'ident' && tokens[i + 1]?.kind === 'lparen' && (Object.prototype.hasOwnProperty.call(UNARY_FNS, t.name.toLowerCase()) || Object.prototype.hasOwnProperty.call(BINARY_FNS, t.name.toLowerCase()) || SPECIAL_FNS.has(t.name.toLowerCase())));
    try {
      const val = parseTokens(tokens, vars);
      if (variable) vars[variable] = val;
      results.push({ lineIndex, raw, expression: expr, variable, status: 'ok', ...formatComputed(val, hasRadixOrBitwise) });
    } catch (err) {
      if (explicit || hasKnownFn) results.push({ lineIndex, raw, expression: expr, variable, status: 'error', display: 'Error', copyValue: '', error: err instanceof Error ? err.message : 'Invalid expression.' });
    }
  }
  return results;
}
