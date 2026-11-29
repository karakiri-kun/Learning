import type {
  RustExecuteResult,
  TaskSpecCheck,
  TaskVerificationResult,
} from '../../types/workbench.ts';

export interface MiniTaskVerifierContext {
  taskId: string;
  code: string;
  cleanCode: string;
  stdout: string;
  stderr: string;
  compiled: boolean;
  result: RustExecuteResult;
}

export type MiniTaskVerifierFn = (ctx: MiniTaskVerifierContext) => TaskVerificationResult;

export function buildResult(
  taskId: string,
  checks: TaskSpecCheck[],
  passMessage: string,
  partialMessage: string,
  failMessage: string,
  compiledCleanly: boolean
): TaskVerificationResult {
  if (!compiledCleanly) {
    return {
      taskId,
      status: 'fail',
      message: failMessage,
      checks,
    };
  }
  const allPassed = checks.every((c) => c.passed);
  return {
    taskId,
    status: allPassed ? 'pass' : 'partial',
    message: allPassed ? passMessage : partialMessage,
    checks,
  };
}

export interface DeclarativeTaskCheckSpec {
  label: string;
  test: (ctx: MiniTaskVerifierContext) => boolean;
  /** When true, automatically requires `ctx.compiled` in addition to `test(ctx)`. */
  requiresCompile?: boolean;
  /** Optional failure hint shown when `test(ctx)` is false. */
  detail?: string | ((ctx: MiniTaskVerifierContext) => string | undefined);
}

export interface DeclarativeTaskVerifierSpec {
  compileLabel?: string;
  checks: readonly DeclarativeTaskCheckSpec[];
  passMessage: string;
  partialMessage: string;
  failMessage: string;
}

/**
 * Declarative builder for deterministic mini-task verifiers.
 * Eliminates repetitive `compiled` + `TaskSpecCheck[]` + `buildResult(...)` boilerplate
 * while keeping full access to AST/binding helpers and stdout assertions.
 */
export function defineTaskVerifier(spec: DeclarativeTaskVerifierSpec): MiniTaskVerifierFn {
  return (ctx) => {
    const checks: TaskSpecCheck[] = [
      { label: spec.compileLabel ?? 'Compiles cleanly with rustc', passed: ctx.compiled },
      ...spec.checks.map((item) => {
        const rawPassed = item.test(ctx);
        const passed = item.requiresCompile ? ctx.compiled && rawPassed : rawPassed;
        const detail =
          !passed && item.detail
            ? typeof item.detail === 'function'
              ? item.detail(ctx)
              : item.detail
            : undefined;
        return {
          label: item.label,
          passed,
          ...(detail ? { detail } : {}),
        };
      }),
    ];
    return buildResult(
      ctx.taskId,
      checks,
      spec.passMessage,
      spec.partialMessage,
      spec.failMessage,
      ctx.compiled
    );
  };
}

type BoolToken =
  | { kind: 'id'; value: 'is_admin' | 'has_ticket' | 'is_banned' }
  | { kind: 'lit'; value: boolean }
  | { kind: 'op'; value: '!' | '&&' | '||' | '&' | '|' | '^' }
  | { kind: 'paren'; value: '(' | ')' };

function tokenizeGateBoolExpr(expr: string): BoolToken[] | null {
  const tokens: BoolToken[] = [];
  let i = 0;
  while (i < expr.length) {
    const ch = expr[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (expr.startsWith('&&', i)) {
      tokens.push({ kind: 'op', value: '&&' });
      i += 2;
      continue;
    }
    if (expr.startsWith('||', i)) {
      tokens.push({ kind: 'op', value: '||' });
      i += 2;
      continue;
    }
    if (ch === '!' || ch === '&' || ch === '|' || ch === '^') {
      tokens.push({ kind: 'op', value: ch });
      i++;
      continue;
    }
    if (ch === '(' || ch === ')') {
      tokens.push({ kind: 'paren', value: ch });
      i++;
      continue;
    }
    if (/[a-zA-Z_]/.test(ch)) {
      let j = i + 1;
      while (j < expr.length && /[a-zA-Z0-9_]/.test(expr[j])) j++;
      const word = expr.slice(i, j);
      if (word === 'true' || word === 'false') {
        tokens.push({ kind: 'lit', value: word === 'true' });
      } else if (word === 'is_admin' || word === 'has_ticket' || word === 'is_banned') {
        tokens.push({ kind: 'id', value: word });
      } else {
        return null;
      }
      i = j;
      continue;
    }
    return null;
  }
  return tokens.length > 0 ? tokens : null;
}

/**
 * Evaluates a Rust boolean expression over `(is_admin, has_ticket, is_banned)` using exact
 * Rust operator precedence: `!` > `&` > `^` > `|` > `&&` > `||`, checking all 8 truth-table rows
 * against `is_admin || (has_ticket && !is_banned)`.
 */
export function verifyGateOpenTruthTable(
  expr: string
): { matches: boolean; detail?: string } {
  const tokens = tokenizeGateBoolExpr(expr);
  if (!tokens) {
    return {
      matches: false,
      detail:
        'Write `gate_open` using only `is_admin`, `has_ticket`, `is_banned`, `!`, `&&`, `||`, and parentheses.',
    };
  }

  const evalWith = (env: {
    is_admin: boolean;
    has_ticket: boolean;
    is_banned: boolean;
  }): boolean | null => {
    let pos = 0;
    const peek = () => tokens[pos];
    const consume = () => tokens[pos++];

    const parseOr = (): boolean | null => {
      let left = parseAnd();
      if (left === null) return null;
      while (peek()?.kind === 'op' && peek()?.value === '||') {
        consume();
        const right = parseAnd();
        if (right === null) return null;
        left = left || right;
      }
      return left;
    };

    const parseAnd = (): boolean | null => {
      let left = parseBitOr();
      if (left === null) return null;
      while (peek()?.kind === 'op' && peek()?.value === '&&') {
        consume();
        const right = parseBitOr();
        if (right === null) return null;
        left = left && right;
      }
      return left;
    };

    const parseBitOr = (): boolean | null => {
      let left = parseBitXor();
      if (left === null) return null;
      while (peek()?.kind === 'op' && peek()?.value === '|') {
        consume();
        const right = parseBitXor();
        if (right === null) return null;
        left = left || right;
      }
      return left;
    };

    const parseBitXor = (): boolean | null => {
      let left = parseBitAnd();
      if (left === null) return null;
      while (peek()?.kind === 'op' && peek()?.value === '^') {
        consume();
        const right = parseBitAnd();
        if (right === null) return null;
        left = left !== right;
      }
      return left;
    };

    const parseBitAnd = (): boolean | null => {
      let left = parseUnary();
      if (left === null) return null;
      while (peek()?.kind === 'op' && peek()?.value === '&') {
        consume();
        const right = parseUnary();
        if (right === null) return null;
        left = left && right;
      }
      return left;
    };

    const parseUnary = (): boolean | null => {
      const tok = peek();
      if (tok?.kind === 'op' && tok.value === '!') {
        consume();
        const inner = parseUnary();
        return inner === null ? null : !inner;
      }
      return parsePrimary();
    };

    const parsePrimary = (): boolean | null => {
      const tok = consume();
      if (!tok) return null;
      if (tok.kind === 'id') return env[tok.value];
      if (tok.kind === 'lit') return tok.value;
      if (tok.kind === 'paren' && tok.value === '(') {
        const inner = parseOr();
        const close = consume();
        if (inner === null || close?.kind !== 'paren' || close.value !== ')') {
          return null;
        }
        return inner;
      }
      return null;
    };

    const result = parseOr();
    return pos === tokens.length ? result : null;
  };

  for (const is_admin of [false, true]) {
    for (const has_ticket of [false, true]) {
      for (const is_banned of [false, true]) {
        const actual = evalWith({ is_admin, has_ticket, is_banned });
        if (actual === null) {
          return {
            matches: false,
            detail:
              'Could not parse `gate_open` boolean expression — write `is_admin || (has_ticket && !is_banned)`.',
          };
        }
        const expected = is_admin || (has_ticket && !is_banned);
        if (actual !== expected) {
          return {
            matches: false,
            detail: `Wrong precedence/logic: when is_admin=${is_admin}, has_ticket=${has_ticket}, is_banned=${is_banned}, your expression gives ${actual} instead of ${expected}.`,
          };
        }
      }
    }
  }

  return { matches: true };
}

export interface ParsedLetBinding {
  name: string;
  mutable: boolean;
  typeAnnotation: string | null;
  rhs: string;
}

/**
 * Scans forward from `start` until one of `stopChars` is encountered at delimiter depth 0
 * outside string/char literals. Returns the index of the stop char, or -1 if not found.
 */
function findTopLevelDelimiter(code: string, start: number, stopChars: string): number {
  let depthParen = 0;
  let depthBracket = 0;
  let depthBrace = 0;
  let i = start;
  while (i < code.length) {
    const ch = code[i];
    if (ch === '"') {
      i++;
      while (i < code.length) {
        if (code[i] === '\\') {
          i += 2;
          continue;
        }
        if (code[i] === '"') {
          i++;
          break;
        }
        i++;
      }
      continue;
    }
    if (ch === "'" && i + 1 < code.length) {
      // Char literal ('a', '\n', '\u{1F980}') — skip to matching quote on same line
      let j = i + 1;
      if (code[j] === '\\') {
        j += 2;
      }
      while (j < code.length && code[j] !== "'" && code[j] !== '\n') {
        j++;
      }
      if (j < code.length && code[j] === "'") {
        i = j + 1;
        continue;
      }
    }
    if (ch === '(') depthParen++;
    else if (ch === ')' && depthParen > 0) depthParen--;
    else if (ch === '[') depthBracket++;
    else if (ch === ']' && depthBracket > 0) depthBracket--;
    else if (ch === '{') depthBrace++;
    else if (ch === '}' && depthBrace > 0) depthBrace--;
    else if (
      depthParen === 0 &&
      depthBracket === 0 &&
      depthBrace === 0 &&
      stopChars.includes(ch)
    ) {
      return i;
    }
    i++;
  }
  return -1;
}

/**
 * Extracts all simple `let [mut] <name> [: <type>] = <rhs>;` bindings from comment-stripped Rust code.
 * Delimiter-aware so array type annotations (`[i32; 4]`) and repeat expressions (`[7; 4]`) parse cleanly.
 */
export function extractLetBindings(cleanCode: string): ParsedLetBinding[] {
  const bindings: ParsedLetBinding[] = [];
  const headRe = /\blet\s+(mut\s+)?([a-zA-Z_][a-zA-Z0-9_]*)\s*/g;
  let match: RegExpExecArray | null;

  while ((match = headRe.exec(cleanCode)) !== null) {
    const mutable = Boolean(match[1]);
    const name = match[2];
    let pos = headRe.lastIndex;
    let typeAnnotation: string | null = null;

    if (cleanCode[pos] === ':') {
      const eqIdx = findTopLevelDelimiter(cleanCode, pos + 1, '=;');
      if (eqIdx === -1 || cleanCode[eqIdx] !== '=') {
        continue;
      }
      typeAnnotation = cleanCode.slice(pos + 1, eqIdx).trim();
      pos = eqIdx;
    }

    while (pos < cleanCode.length && /\s/.test(cleanCode[pos])) pos++;
    if (cleanCode[pos] !== '=' || cleanCode[pos + 1] === '=') {
      continue;
    }

    const semiIdx = findTopLevelDelimiter(cleanCode, pos + 1, ';');
    if (semiIdx === -1) continue;

    const rhs = cleanCode.slice(pos + 1, semiIdx).trim();
    if (!rhs) continue;

    bindings.push({
      name,
      mutable,
      typeAnnotation,
      rhs,
    });
    headRe.lastIndex = semiIdx + 1;
  }

  return bindings;
}

/**
 * Checks whether an identifier (and NOT a hardcoded literal like `false`) is passed as a value argument
 * after the format string in `println!(..., <ident>)` or interpolated via `{<ident>:?}` / `{<ident>}`.
 */
export function isBindingPrintedInPrintln(cleanCode: string, varName: string): boolean {
  if (!varName) return false;
  const escaped = varName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  // Either passed as an argument after the comma: `println!("...", ..., varName)`
  // or interpolated directly in the format string: `println!("... {varName} ...")`
  const argRe = new RegExp(
    `\\b(?:println|print)!\\s*\\(\\s*"[^"]*"\\s*,[^;)]*\\b${escaped}\\b`
  );
  const interpRe = new RegExp(
    `\\b(?:println|print)!\\s*\\(\\s*"[^"]*\\{\\s*${escaped}(?::[^}]*)?\\}[^"]*"`
  );
  return argRe.test(cleanCode) || interpRe.test(cleanCode);
}

/**
 * Determines whether a boolean binding's initial RHS (or subsequent reassignment `<name> = <rhs>;`)
 * evaluates to `false` (e.g. `false`, `!true`, `true && false`, `5 < 3`, etc.) rather than `true`.
 */
export function doesBoolBindingResolveToFalse(cleanCode: string, varName: string): boolean {
  const bindings = extractLetBindings(cleanCode).filter((b) => b.name === varName);
  if (bindings.length === 0) return false;

  let latestExpr = bindings[bindings.length - 1].rhs.trim();
  const escaped = varName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const reassignRe = new RegExp(`(?:^|[;{]\\s*)${escaped}\\s*=\\s*([^;=][^;]*);`, 'gm');
  for (const match of cleanCode.matchAll(reassignRe)) {
    latestExpr = match[1].trim();
  }

  const normalized = latestExpr.replace(/\s+/g, '');
  if (normalized === 'true' || normalized === '!false') return false;
  if (
    normalized === 'false' ||
    normalized === '!true' ||
    normalized === '!!false' ||
    normalized.includes('&&false') ||
    normalized.startsWith('false&&')
  ) {
    return true;
  }
  // If it's another non-true boolean expression (and stdout confirmed false), accept it
  return normalized !== 'true';
}

/**
 * Finds any `f64` binding declared via:
 * 1. Explicit `: f64` annotation (`let speed: f64 = 10.0 + 2.5;`), OR
 * 2. Inferred float expression containing a decimal literal (`12.5`, `10.0 + 2.5`),
 *    scientific notation (`1e2`, `2.5e-3`), `f64` suffix (`42f64`, `100_f64`), or `as f64` cast.
 */
export function findInferredOrAnnotatedF64Binding(cleanCode: string): ParsedLetBinding | null {
  const starterNames = new Set(['coins', 'binary_ten', 'answer']);
  const bindings = extractLetBindings(cleanCode);

  for (const b of bindings) {
    if (starterNames.has(b.name)) continue;
    if (b.typeAnnotation === 'f64') {
      return b;
    }
    if (b.typeAnnotation && b.typeAnnotation !== 'f64') {
      continue;
    }
    const rhs = b.rhs;
    const hasDecimalFloat =
      /(?:^|[^.\w])\d[\d_]*\.\d[\d_]*(?:[eE][+-]?[\d_]+)?(?:_?f64)?\b/.test(rhs);
    const hasScientificFloat =
      /\b\d[\d_]*(?:\.\d[\d_]*)?[eE][+-]?[\d_]+(?:_?f64)?\b/.test(rhs) &&
      !/f32\b/.test(rhs);
    const hasF64Suffix = /\b\d[\d_]*(?:\.\d[\d_]*)?_?f64\b/.test(rhs);
    const hasAsF64Cast = /\bas\s+f64\b/.test(rhs);

    if (hasDecimalFloat || hasScientificFloat || hasF64Suffix || hasAsF64Cast) {
      return b;
    }
  }
  return null;
}

const RUST_INT_TYPES = new Set([
  'u8',
  'u16',
  'u32',
  'u64',
  'u128',
  'usize',
  'i8',
  'i16',
  'i32',
  'i64',
  'i128',
  'isize',
]);

/**
 * Extracts active (non-dead) `let` bindings from comment-stripped Rust code.
 * If a binding `x` is shadowed or reassigned before its previous value is referenced by
 * any subsequent statement or output macro, the dead definition is discarded.
 */
export function extractActiveLetBindings(cleanCode: string): ParsedLetBinding[] {
  const rawBindings = extractLetBindings(cleanCode);
  if (rawBindings.length <= 1) return rawBindings;

  // Track where each binding name is defined and whether it is referenced before a later redefinition.
  // Also fold simple mutable reassignments `<name> = <rhs>;` into the active binding.
  const active: ParsedLetBinding[] = [];

  for (let i = 0; i < rawBindings.length; i++) {
    const current = { ...rawBindings[i] };
    const escaped = current.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const identRe = new RegExp(`\\b${escaped}\\b`);

    // Check if an existing active binding with the same name was ever referenced
    // by any binding between its introduction and this new shadowing declaration.
    const prevIdx = active.findIndex((b) => b.name === current.name);
    if (prevIdx !== -1) {
      active.splice(prevIdx, 1);
    }

    // Check if this binding is later shadowed without being used in any subsequent binding's RHS
    const laterShadowIdx = rawBindings.findIndex((b, idx) => idx > i && b.name === current.name);
    if (laterShadowIdx !== -1) {
      let usedBeforeShadow = false;
      for (let k = i + 1; k <= laterShadowIdx; k++) {
        if (identRe.test(rawBindings[k].rhs)) {
          usedBeforeShadow = true;
          break;
        }
      }
      if (!usedBeforeShadow) {
        continue;
      }
    }

    active.push(current);
  }

  // Apply any top-level reassignments (`name = rhs;`) to the latest active binding of `name`
  for (const b of active) {
    if (!b.mutable) continue;
    const escaped = b.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const reassignRe = new RegExp(`(?:^|[;{]\\s*)${escaped}\\s*=\\s*([^;=][^;]*);`, 'gm');
    for (const match of cleanCode.matchAll(reassignRe)) {
      b.rhs = match[1].trim();
    }
  }

  return active;
}

type IntToken =
  | { kind: 'num'; value: bigint }
  | { kind: 'id'; value: string }
  | { kind: 'op'; value: '+' | '-' | '*' | '/' | '%' | '<<' | '>>' | '&' | '^' | '|' | 'as' }
  | { kind: 'paren'; value: '(' | ')' };

function parseRustIntLiteralToken(raw: string): bigint | null {
  // Strip optional integer type suffix (e.g. `_u32`, `u64`, `i32`)
  const suffixMatch = raw.match(
    /^(0x[0-9a-fA-F_]+|0b[01_]+|0o[0-7_]+|[0-9][0-9_]*?)(?:_?(u8|u16|u32|u64|u128|usize|i8|i16|i32|i64|i128|isize))?$/
  );
  if (!suffixMatch) return null;
  const digitsPart = suffixMatch[1].replace(/_/g, '');
  if (!digitsPart || digitsPart === '0x' || digitsPart === '0b' || digitsPart === '0o') {
    return null;
  }
  try {
    return BigInt(digitsPart);
  } catch {
    return null;
  }
}

function tokenizeRustIntExpr(expr: string): IntToken[] | null {
  const tokens: IntToken[] = [];
  let i = 0;
  while (i < expr.length) {
    const ch = expr[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (expr.startsWith('<<', i)) {
      tokens.push({ kind: 'op', value: '<<' });
      i += 2;
      continue;
    }
    if (expr.startsWith('>>', i)) {
      tokens.push({ kind: 'op', value: '>>' });
      i += 2;
      continue;
    }
    if (
      ch === '+' ||
      ch === '-' ||
      ch === '*' ||
      ch === '/' ||
      ch === '%' ||
      ch === '&' ||
      ch === '^' ||
      ch === '|'
    ) {
      // Reject compound operators like `&&`, `||`, `==`
      if (expr[i + 1] === ch || expr[i + 1] === '=') return null;
      tokens.push({ kind: 'op', value: ch });
      i++;
      continue;
    }
    if (ch === '(' || ch === ')') {
      tokens.push({ kind: 'paren', value: ch });
      i++;
      continue;
    }
    if (/[0-9]/.test(ch)) {
      let j = i + 1;
      while (j < expr.length && /[0-9a-zA-Z_]/.test(expr[j])) j++;
      // Reject float literals like `1.0`
      if (expr[j] === '.' && /[0-9]/.test(expr[j + 1] ?? '')) {
        return null;
      }
      const lit = parseRustIntLiteralToken(expr.slice(i, j));
      if (lit === null) return null;
      tokens.push({ kind: 'num', value: lit });
      i = j;
      continue;
    }
    if (/[a-zA-Z_]/.test(ch)) {
      let j = i + 1;
      while (j < expr.length && /[a-zA-Z0-9_]/.test(expr[j])) j++;
      const word = expr.slice(i, j);
      if (word === 'as') {
        tokens.push({ kind: 'op', value: 'as' });
      } else {
        tokens.push({ kind: 'id', value: word });
      }
      i = j;
      continue;
    }
    return null;
  }
  return tokens.length > 0 ? tokens : null;
}

/**
 * Evaluates a pure Rust integer/bitmask expression using exact Rust operator precedence:
 * `as` > unary `+`/`-` > `*`/`/`/`%` > `+`/`-` > `<<`/`>>` > `&` > `^` > `|`.
 * Supports hex (`0x..`), binary (`0b..`), octal (`0o..`), decimal with `_` and integer suffixes,
 * type casts (`as i32`, `as u64`), and symbolic identifier lookup from `env`.
 */
export function evaluateRustIntExpr(
  expr: string,
  env: Readonly<Record<string, bigint>> = {}
): bigint | null {
  const tokens = tokenizeRustIntExpr(expr);
  if (!tokens) return null;

  let pos = 0;
  const peek = () => tokens[pos];
  const consume = () => tokens[pos++];

  const parseBitOr = (): bigint | null => {
    let left = parseBitXor();
    if (left === null) return null;
    while (peek()?.kind === 'op' && peek()?.value === '|') {
      consume();
      const right = parseBitXor();
      if (right === null) return null;
      left = left | right;
    }
    return left;
  };

  const parseBitXor = (): bigint | null => {
    let left = parseBitAnd();
    if (left === null) return null;
    while (peek()?.kind === 'op' && peek()?.value === '^') {
      consume();
      const right = parseBitAnd();
      if (right === null) return null;
      left = left ^ right;
    }
    return left;
  };

  const parseBitAnd = (): bigint | null => {
    let left = parseShift();
    if (left === null) return null;
    while (peek()?.kind === 'op' && peek()?.value === '&') {
      consume();
      const right = parseShift();
      if (right === null) return null;
      left = left & right;
    }
    return left;
  };

  const parseShift = (): bigint | null => {
    let left = parseAdditive();
    if (left === null) return null;
    while (peek()?.kind === 'op' && (peek()?.value === '<<' || peek()?.value === '>>')) {
      const op = consume()!.value;
      const right = parseAdditive();
      if (right === null || right < 0n || right > 128n) return null;
      left = op === '<<' ? left << right : left >> right;
    }
    return left;
  };

  const parseAdditive = (): bigint | null => {
    let left = parseMultiplicative();
    if (left === null) return null;
    while (peek()?.kind === 'op' && (peek()?.value === '+' || peek()?.value === '-')) {
      const op = consume()!.value;
      const right = parseMultiplicative();
      if (right === null) return null;
      left = op === '+' ? left + right : left - right;
    }
    return left;
  };

  const parseMultiplicative = (): bigint | null => {
    let left = parseUnary();
    if (left === null) return null;
    while (
      peek()?.kind === 'op' &&
      (peek()?.value === '*' || peek()?.value === '/' || peek()?.value === '%')
    ) {
      const op = consume()!.value;
      const right = parseUnary();
      if (right === null) return null;
      if ((op === '/' || op === '%') && right === 0n) return null;
      left = op === '*' ? left * right : op === '/' ? left / right : left % right;
    }
    return left;
  };

  const parseUnary = (): bigint | null => {
    const tok = peek();
    if (tok?.kind === 'op' && (tok.value === '-' || tok.value === '+')) {
      consume();
      const inner = parseUnary();
      if (inner === null) return null;
      return tok.value === '-' ? -inner : inner;
    }
    return parseCast();
  };

  const parseCast = (): bigint | null => {
    let val = parsePrimary();
    if (val === null) return null;
    while (peek()?.kind === 'op' && peek()?.value === 'as') {
      consume();
      const typeTok = consume();
      if (!typeTok || typeTok.kind !== 'id' || !RUST_INT_TYPES.has(typeTok.value)) {
        return null;
      }
    }
    return val;
  };

  const parsePrimary = (): bigint | null => {
    const tok = consume();
    if (!tok) return null;
    if (tok.kind === 'num') return tok.value;
    if (tok.kind === 'id') {
      return Object.prototype.hasOwnProperty.call(env, tok.value) ? env[tok.value] : null;
    }
    if (tok.kind === 'paren' && tok.value === '(') {
      const inner = parseBitOr();
      const close = consume();
      if (inner === null || close?.kind !== 'paren' || close.value !== ')') {
        return null;
      }
      return inner;
    }
    return null;
  };

  const result = parseBitOr();
  return pos === tokens.length ? result : null;
}

/**
 * Checks whether an active `let` binding in `cleanCode` (that is actually used downstream or printed)
 * evaluates to `expected` across every symbolic test environment in `testCases`.
 * This proves the learner wrote an algebraically valid symbolic formula rather than a hardcoded constant
 * or a dead overwritten variable.
 */
export function doesActiveBindingMatchSymbolicFormula(
  cleanCode: string,
  testCases: ReadonlyArray<{ env: Readonly<Record<string, bigint>>; expected: bigint }>
): boolean {
  if (testCases.length === 0) return false;
  const activeBindings = extractActiveLetBindings(cleanCode);

  for (let i = 0; i < activeBindings.length; i++) {
    const candidate = activeBindings[i];
    // Candidate must be referenced in println!/print! or in a later active binding
    const escaped = candidate.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const identRe = new RegExp(`\\b${escaped}\\b`);
    const usedDownstream =
      isBindingPrintedInPrintln(cleanCode, candidate.name) ||
      activeBindings.slice(i + 1).some((later) => identRe.test(later.rhs));
    if (!usedDownstream) continue;

    let matchesAll = true;
    for (const tc of testCases) {
      const runningEnv: Record<string, bigint> = { ...tc.env };
      for (let j = 0; j < i; j++) {
        const prev = activeBindings[j];
        if (Object.prototype.hasOwnProperty.call(tc.env, prev.name)) continue;
        const val = evaluateRustIntExpr(prev.rhs, runningEnv);
        if (val !== null) {
          runningEnv[prev.name] = val;
        }
      }
      const actual = evaluateRustIntExpr(candidate.rhs, runningEnv);
      if (actual !== tc.expected) {
        matchesAll = false;
        break;
      }
    }
    if (matchesAll) return true;
  }

  return false;
}

/**
 * Semantic bitmask / integer constant checker:
 * Evaluates active bindings and bitwise `& <expr>` / `from_bits(<expr>)` sub-expressions
 * via `evaluateRustIntExpr` to verify whether active (non-dead) code uses an expression
 * evaluating to `targetMask` (e.g. `0x7ff`, `2047`, `(1u64 << 11) - 1`, `0b111_1111_1111`).
 */
export function doesActiveCodeContainIntMask(cleanCode: string, targetMask: bigint): boolean {
  const activeBindings = extractActiveLetBindings(cleanCode);
  const env: Record<string, bigint> = {};

  for (let i = 0; i < activeBindings.length; i++) {
    const b = activeBindings[i];
    const escaped = b.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const identRe = new RegExp(`\\b${escaped}\\b`);
    const isUsed =
      isBindingPrintedInPrintln(cleanCode, b.name) ||
      activeBindings.slice(i + 1).some((later) => identRe.test(later.rhs));

    const val = evaluateRustIntExpr(b.rhs, env);
    if (val !== null) {
      env[b.name] = val;
      if (isUsed && val === targetMask) {
        return true;
      }
    }

    if (!isUsed) continue;

    // Check operands of bitwise `&` inside this active binding's RHS
    const ampParts = b.rhs.split('&');
    if (ampParts.length > 1) {
      for (const part of ampParts) {
        const trimmed = part.trim();
        const directVal = evaluateRustIntExpr(trimmed, env);
        if (directVal === targetMask) return true;
        // Also try stripping one outer unmatched closing paren if the `&` was inside `((x >> k) & mask)`
        const stripped = trimmed.replace(/\)+$/, '').replace(/^\(+/, '').trim();
        if (stripped && evaluateRustIntExpr(stripped, env) === targetMask) {
          return true;
        }
      }
    }

    // Check `from_bits(<arg>)` calls inside this active binding's RHS
    const fromBitsMatch = b.rhs.match(/from_bits\s*\((.+)\)/);
    if (fromBitsMatch) {
      const argVal = evaluateRustIntExpr(fromBitsMatch[1].trim(), env);
      if (argVal === targetMask) return true;
    }
  }

  return false;
}

