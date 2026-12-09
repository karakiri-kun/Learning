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

/**
 * Evaluates a constant Rust boolean expression (`true`, `false`, `!`, `&&`, `||`, `&`, `|`, `^`, parens)
 * with exact Rust precedence. Returns `null` if the expression contains unknown identifiers or syntax.
 */
export function evaluateRustBoolExpr(
  expr: string,
  env: Partial<Record<'is_admin' | 'has_ticket' | 'is_banned', boolean>> = {}
): boolean | null {
  const tokens = tokenizeGateBoolExpr(expr);
  if (!tokens) return null;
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
    if (peek()?.kind === 'op' && peek()?.value === '!') {
      consume();
      const inner = parseUnary();
      return inner === null ? null : !inner;
    }
    const tok = consume();
    if (!tok) return null;
    if (tok.kind === 'lit') return tok.value;
    if (tok.kind === 'id') return typeof env[tok.value] === 'boolean' ? env[tok.value]! : null;
    if (tok.kind === 'paren' && tok.value === '(') {
      const inner = parseOr();
      const close = consume();
      if (inner === null || close?.kind !== 'paren' || close.value !== ')') return null;
      return inner;
    }
    return null;
  };

  const result = parseOr();
  return pos === tokens.length ? result : null;
}
