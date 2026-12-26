import { stripCommentsPreservingColumns, type RustLineLexerState } from '../rustLexer.ts';

export interface RustTraceStep {
  readonly stepIndex: number;
  readonly line: number;
  readonly name: string;
  readonly kind: 'bind' | 'shadow' | 'mutate';
  readonly mutable: boolean;
  readonly typeLabel: string;
  readonly rawExpr: string;
  readonly evaluatedValue: string;
  readonly bitPreview?: string;
}

type EvalValue =
  | { kind: 'int'; value: bigint; typeHint?: string }
  | { kind: 'float'; value: number; isF32: boolean }
  | { kind: 'bool'; value: boolean }
  | { kind: 'char'; raw: string; codePoint: number };

interface BindingState { mutable: boolean; typeLabel: string; value: EvalValue | null }

const INT_TYPES: Record<string, { bits: number; signed: boolean }> = {
  u8: { bits: 8, signed: false }, i8: { bits: 8, signed: true },
  u16: { bits: 16, signed: false }, i16: { bits: 16, signed: true },
  u32: { bits: 32, signed: false }, i32: { bits: 32, signed: true },
  u64: { bits: 64, signed: false }, i64: { bits: 64, signed: true },
  usize: { bits: 64, signed: false }, isize: { bits: 64, signed: true },
};

const LET_RE = /^let\s+(mut\s+)?([a-zA-Z_][a-zA-Z0-9_]*)(?:\s*:\s*([^=]+?))?\s*=\s*(.+?)\s*;$/;
const MUTATE_RE = /^([a-zA-Z_][a-zA-Z0-9_]*)\s*(\+=|-=|\*=|\/=|%=|&=|\|=|\^=|<<=|>>=|=(?!=))\s*(.+?)\s*;$/;
const OP_PRECEDENCE: readonly (readonly string[])[] = [
  ['==', '!=', '<=', '>=', '<', '>'], ['|'], ['^'], ['&'], ['<<', '>>'], ['+', '-'], ['*', '/', '%'],
];

function maskInt(val: bigint, typeLabel: string): bigint {
  const spec = INT_TYPES[typeLabel];
  return !spec ? val : spec.signed ? BigInt.asIntN(spec.bits, val) : BigInt.asUintN(spec.bits, val);
}

function floatToF32Bits(n: number): number {
  const view = new DataView(new ArrayBuffer(4));
  view.setFloat32(0, n, false);
  return view.getUint32(0, false);
}
const groupNibbles = (bin: string): string => bin.replace(/(.{4})(?=.)/g, '$1_');

function formatBitPreview(val: EvalValue | null, typeLabel: string): string | undefined {
  if (!val) return undefined;
  if (val.kind === 'float' && (typeLabel === 'f32' || val.isF32)) {
    const bits = floatToF32Bits(val.value);
    return `0x${bits.toString(16).padStart(8, '0')} · s=${(bits >>> 31) & 1} e=${(bits >>> 23) & 0xff}`;
  }
  if (val.kind === 'char') {
    return `U+${val.codePoint.toString(16).toUpperCase().padStart(4, '0')} · 0x${val.codePoint.toString(16)}`;
  }
  if (val.kind !== 'int') return undefined;

  const width = INT_TYPES[typeLabel]?.bits ?? 32;
  if (width === 8 || width === 16) {
    const u = BigInt.asUintN(width, val.value);
    return `0b${groupNibbles(u.toString(2).padStart(width, '0'))} · 0x${u.toString(16).padStart(width / 4, '0')}`;
  }
  const u32 = BigInt.asUintN(32, val.value);
  if (val.value >= 0n && val.value <= 0xffn) return `0b${groupNibbles(u32.toString(2).padStart(8, '0'))} · 0x${u32.toString(16).padStart(2, '0')}`;
  if (val.value >= 0n && val.value <= 0xffffn) return `0b${groupNibbles(u32.toString(2).padStart(16, '0'))} · 0x${u32.toString(16).padStart(4, '0')}`;
  return `0x${u32.toString(16).padStart(8, '0')}`;
}

function stripOuterParens(expr: string): string {
  let s = expr.trim();
  while (s.startsWith('(') && s.endsWith(')')) {
    let depth = 0, wraps = true;
    for (let i = 0; i < s.length - 1; i++) {
      if (s[i] === '(') depth++;
      else if (s[i] === ')' && --depth === 0) { wraps = false; break; }
    }
    if (!wraps) break;
    s = s.slice(1, -1).trim();
  }
  return s;
}

function findTopLevelOp(expr: string, ops: readonly string[]): { idx: number; op: string } | null {
  let depth = 0, quote: string | null = null;
  for (let i = expr.length - 1; i >= 0; i--) {
    const ch = expr[i];
    if (quote) { if (ch === quote && expr[i - 1] !== '\\') quote = null; continue; }
    if (ch === '"' || ch === "'") { quote = ch; continue; }
    if (')]}'.includes(ch)) depth++;
    else if ('([{'.includes(ch)) depth--;
    if (depth !== 0) continue;

    for (const op of ops) {
      const start = i - op.length + 1;
      if (start <= 0 || expr.slice(start, i + 1) !== op) continue;
      if ((op === '-' || op === '+') && (!expr.slice(0, start).trimEnd() || /[+\-*/%&|^<>=(,!eE]$/.test(expr.slice(0, start).trimEnd()))) continue;
      if (op.length === 1 && '<>&|'.includes(op) && (expr[start - 1] === op || expr[i + 1] === op || expr[i + 1] === '=')) continue;
      return { idx: start, op };
    }
  }
  return null;
}

function applyBinary(op: string, a: EvalValue, b: EvalValue): EvalValue | null {
  if (a.kind === 'int' && b.kind === 'int') {
    const h = a.typeHint ?? b.typeHint;
    if (op === '+') return { kind: 'int', value: a.value + b.value, typeHint: h };
    if (op === '-') return { kind: 'int', value: a.value - b.value, typeHint: h };
    if (op === '*') return { kind: 'int', value: a.value * b.value, typeHint: h };
    if (op === '/' || op === '%') return b.value === 0n ? null : { kind: 'int', value: op === '/' ? a.value / b.value : a.value % b.value, typeHint: h };
    if (op === '&') return { kind: 'int', value: a.value & b.value, typeHint: h };
    if (op === '|') return { kind: 'int', value: a.value | b.value, typeHint: h };
    if (op === '^') return { kind: 'int', value: a.value ^ b.value, typeHint: h };
    if (op === '<<' || op === '>>') return { kind: 'int', value: op === '<<' ? a.value << b.value : a.value >> b.value, typeHint: a.typeHint };
    const cmp: Record<string, boolean> = { '==': a.value === b.value, '!=': a.value !== b.value, '<': a.value < b.value, '<=': a.value <= b.value, '>': a.value > b.value, '>=': a.value >= b.value };
    return op in cmp ? { kind: 'bool', value: cmp[op] } : null;
  }
  if (a.kind === 'float' && b.kind === 'float') {
    const isF32 = a.isF32 || b.isF32;
    const arith: Record<string, number> = { '+': a.value + b.value, '-': a.value - b.value, '*': a.value * b.value, '/': a.value / b.value };
    if (op in arith) return { kind: 'float', value: arith[op], isF32 };
    const cmp: Record<string, boolean> = { '<': a.value < b.value, '<=': a.value <= b.value, '>': a.value > b.value, '>=': a.value >= b.value };
    return op in cmp ? { kind: 'bool', value: cmp[op] } : null;
  }
  return null;
}

function evaluateExpr(raw: string, env: Map<string, BindingState>): EvalValue | null {
  const expr = stripOuterParens(raw);
  if (!expr) return null;
  if (expr === 'true' || expr === 'false') return { kind: 'bool', value: expr === 'true' };

  if (expr.endsWith('.to_bits()')) {
    const inner = evaluateExpr(expr.slice(0, -10), env);
    return inner?.kind === 'float' && inner.isF32 ? { kind: 'int', value: BigInt(floatToF32Bits(inner.value)), typeHint: 'u32' } : null;
  }

  const castMatch = expr.match(/^(.+)\s+as\s+([iu](?:8|16|32|64|size)|f32|f64)$/);
  if (castMatch) {
    const inner = evaluateExpr(castMatch[1], env);
    const target = castMatch[2];
    if (!inner) return null;
    if (target === 'f32' || target === 'f64') {
      const n = inner.kind === 'int' ? Number(inner.value) : inner.kind === 'float' ? inner.value : NaN;
      return Number.isNaN(n) ? null : { kind: 'float', value: n, isF32: target === 'f32' };
    }
    const rawInt = inner.kind === 'int' ? inner.value : inner.kind === 'char' ? BigInt(inner.codePoint) : inner.kind === 'float' ? BigInt(Math.trunc(inner.value)) : inner.value ? 1n : 0n;
    return { kind: 'int', value: maskInt(rawInt, target), typeHint: target };
  }

  for (const ops of OP_PRECEDENCE) {
    const found = findTopLevelOp(expr, ops);
    if (found) {
      const lhs = evaluateExpr(expr.slice(0, found.idx), env);
      const rhs = evaluateExpr(expr.slice(found.idx + found.op.length), env);
      return lhs && rhs ? applyBinary(found.op, lhs, rhs) : null;
    }
  }

  if (expr.startsWith('!') || expr.startsWith('-')) {
    const inner = evaluateExpr(expr.slice(1), env);
    if (!inner) return null;
    if (expr[0] === '!') return inner.kind === 'bool' ? { kind: 'bool', value: !inner.value } : inner.kind === 'int' ? { kind: 'int', value: ~inner.value, typeHint: inner.typeHint } : null;
    return inner.kind === 'int' ? { kind: 'int', value: -inner.value, typeHint: inner.typeHint } : inner.kind === 'float' ? { kind: 'float', value: -inner.value, isF32: inner.isF32 } : null;
  }

  if (expr.startsWith("'") && expr.endsWith("'") && expr.length >= 3) {
    const inner = expr.slice(1, -1);
    const cp = inner.codePointAt(0);
    if (cp !== undefined && (inner.length === 1 || (cp > 0xffff && inner.length === 2))) return { kind: 'char', raw: expr, codePoint: cp };
  }

  const numMatch = expr.match(/^(0x[0-9a-fA-F_]+|0b[01_]+|0o[0-7_]+|\d[\d_]*(?:\.\d[\d_]*)?(?:[eE][+-]?[\d_]+)?)(?:_?([iu](?:8|16|32|64|size)|f32|f64))?$/);
  if (numMatch) {
    const clean = numMatch[1].replace(/_/g, '');
    const suffix = numMatch[2];
    if (suffix === 'f32' || suffix === 'f64' || clean.includes('.') || /[eE]/.test(clean)) {
      const parsed = Number(clean);
      return Number.isNaN(parsed) ? null : { kind: 'float', value: parsed, isF32: suffix === 'f32' };
    }
    try { return { kind: 'int', value: BigInt(clean), typeHint: suffix }; } catch { return null; }
  }

  return /^[a-zA-Z_][a-zA-Z0-9_]*$/.test(expr) ? (env.get(expr)?.value ?? null) : null;
}

const inferType = (explicitType: string | undefined, val: EvalValue | null): string =>
  explicitType ? explicitType.trim() : !val ? 'inferred' : val.kind === 'bool' ? 'bool' : val.kind === 'char' ? 'char' : val.kind === 'float' ? (val.isF32 ? 'f32' : 'f64') : (val.typeHint ?? 'i32');

const formatEvalValue = (val: EvalValue | null, fallback: string): string =>
  !val ? fallback : val.kind === 'int' ? val.value.toString() : val.kind === 'bool' ? (val.value ? 'true' : 'false') : val.kind === 'char' ? val.raw : (Object.is(val.value, -0) ? '-0.0' : String(val.value));

/** Pure deterministic Rust variable & bit-state trace analyzer (0ms offline execution). */
export function analyzeRustVariableTrace(code: string): RustTraceStep[] {
  const lines = code.split(/\r?\n/);
  const steps: RustTraceStep[] = [];
  const env = new Map<string, BindingState>();
  let lexerState: RustLineLexerState = { blockCommentDepth: 0, inRawStringHashes: null };

  for (let idx = 0; idx < lines.length; idx++) {
    const { cleaned, state } = stripCommentsPreservingColumns(lines[idx], lexerState);
    lexerState = state;
    const stmt = cleaned.trim();
    if (!stmt) continue;

    const letMatch = LET_RE.exec(stmt);
    if (letMatch) {
      const mutable = Boolean(letMatch[1]), name = letMatch[2], rawExpr = letMatch[4].trim();
      const kind: 'bind' | 'shadow' = env.has(name) ? 'shadow' : 'bind';
      let val = evaluateExpr(rawExpr, env);
      const typeLabel = inferType(letMatch[3]?.trim(), val);
      if (val?.kind === 'int' && typeLabel in INT_TYPES) val = { ...val, value: maskInt(val.value, typeLabel), typeHint: typeLabel };
      else if (val?.kind === 'float' && typeLabel === 'f32') val = { ...val, isF32: true };
      env.set(name, { mutable, typeLabel, value: val });
      steps.push({ stepIndex: steps.length, line: idx + 1, name, kind, mutable, typeLabel, rawExpr, evaluatedValue: formatEvalValue(val, rawExpr), bitPreview: formatBitPreview(val, typeLabel) });
      continue;
    }

    const mutMatch = MUTATE_RE.exec(stmt);
    if (!mutMatch) continue;
    const [, name, op, rhsRaw] = mutMatch;
    const prev = env.get(name);
    if (!prev) continue;

    const rawExpr = rhsRaw.trim(), rhs = evaluateExpr(rawExpr, env);
    let nextVal = op === '=' ? rhs : prev.value && rhs ? applyBinary(op.slice(0, -1), prev.value, rhs) : null;
    if (nextVal?.kind === 'int' && prev.typeLabel in INT_TYPES) nextVal = { ...nextVal, value: maskInt(nextVal.value, prev.typeLabel), typeHint: prev.typeLabel };
    const displayExpr = op === '=' ? rawExpr : `${name} ${op} ${rawExpr}`;
    env.set(name, { ...prev, value: nextVal });
    steps.push({ stepIndex: steps.length, line: idx + 1, name, kind: 'mutate', mutable: prev.mutable, typeLabel: prev.typeLabel, rawExpr: displayExpr, evaluatedValue: formatEvalValue(nextVal, displayExpr), bitPreview: formatBitPreview(nextVal, prev.typeLabel) });
  }
  return steps;
}
