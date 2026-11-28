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
 * Extracts all simple `let [mut] <name> [: <type>] = <rhs>;` bindings from comment-stripped Rust code.
 */
export function extractLetBindings(cleanCode: string): ParsedLetBinding[] {
  const bindings: ParsedLetBinding[] = [];
  const re =
    /\blet\s+(mut\s+)?([a-zA-Z_][a-zA-Z0-9_]*)\s*(?::\s*([^=;]+?))?\s*=\s*([^;]+);/g;
  for (const match of cleanCode.matchAll(re)) {
    bindings.push({
      name: match[2],
      mutable: Boolean(match[1]),
      typeAnnotation: match[3]?.trim() ?? null,
      rhs: match[4].trim(),
    });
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

