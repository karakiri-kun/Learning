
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

type IntToken =
  | { kind: 'num'; value: bigint }
  | { kind: 'id'; value: string }
  | { kind: 'op'; value: '+' | '-' | '*' | '/' | '%' | '<<' | '>>' | '&' | '^' | '|' | 'as' }
  | { kind: 'paren'; value: '(' | ')' };

function parseRustIntLiteralToken(raw: string): bigint | null {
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
