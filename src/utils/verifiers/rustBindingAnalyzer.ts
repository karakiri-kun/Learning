import { evaluateRustBoolExpr } from './boolExprEval.ts';
import { evaluateRustIntExpr } from './rustIntExpressionEvaluator.ts';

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
  const allBindings = extractLetBindings(cleanCode);
  const bindings = allBindings.filter((b) => b.name === varName);
  if (bindings.length === 0) return false;

  // Track boolean values of bindings in declaration order so shadowing like `let flag = true; let flag = !flag;` resolves accurately
  const boolEnv: Record<string, boolean> = {};
  const resolveExpr = (raw: string): boolean | null => {
    const norm = raw.trim().replace(/\s+/g, '');
    if (norm === 'true' || norm === '!false') return true;
    if (norm === 'false' || norm === '!true' || norm === '!!false') return false;
    if (norm.startsWith('!') && norm.slice(1) in boolEnv) return !boolEnv[norm.slice(1)];
    if (norm in boolEnv) return boolEnv[norm];
    const evalBool = evaluateRustBoolExpr(raw, {});
    if (evalBool !== null) return evalBool;
    const cmpMatch = raw.trim().match(/^(.+?)\s*(==|!=|<=|>=|<|>)\s*(.+)$/);
    if (cmpMatch) {
      const lhs = evaluateRustIntExpr(cmpMatch[1], {});
      const rhs = evaluateRustIntExpr(cmpMatch[3], {});
      if (lhs !== null && rhs !== null) {
        const op = cmpMatch[2];
        return op === '=='
          ? lhs === rhs
          : op === '!='
            ? lhs !== rhs
            : op === '<='
              ? lhs <= rhs
              : op === '>='
                ? lhs >= rhs
                : op === '<'
                  ? lhs < rhs
                  : lhs > rhs;
      }
    }
    return null;
  };

  for (const b of allBindings) {
    const v = resolveExpr(b.rhs);
    if (v !== null) boolEnv[b.name] = v;
  }

  let latestExpr = bindings[bindings.length - 1].rhs.trim();
  let hadReassignment = false;
  const escaped = varName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const reassignRe = new RegExp(`(?:^|[;{]\\s*)${escaped}\\s*=\\s*([^;=][^;]*);`, 'gm');
  for (const match of cleanCode.matchAll(reassignRe)) {
    latestExpr = match[1].trim();
    hadReassignment = true;
  }

  if (hadReassignment) {
    const v = resolveExpr(latestExpr);
    if (v !== null) return !v;
  } else if (varName in boolEnv) {
    return !boolEnv[varName];
  }

  const normalized = latestExpr.replace(/\s+/g, '');
  if (normalized.includes('&&false') || normalized.startsWith('false&&')) return true;
  return false;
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

/**
 * Extracts active (non-dead) `let` bindings from comment-stripped Rust code.
 * If a binding `x` is shadowed or reassigned before its previous value is referenced by
 * any subsequent statement or output macro, the dead definition is discarded.
 */
export function extractActiveLetBindings(cleanCode: string): ParsedLetBinding[] {
  const rawBindings = extractLetBindings(cleanCode);
  if (rawBindings.length <= 1) return rawBindings;

  const active: ParsedLetBinding[] = [];

  for (let i = 0; i < rawBindings.length; i++) {
    const current = { ...rawBindings[i] };
    const escaped = current.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const identRe = new RegExp(`\\b${escaped}\\b`);

    const prevIdx = active.findIndex((b) => b.name === current.name);
    if (prevIdx !== -1) {
      active.splice(prevIdx, 1);
    }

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
