/**
 * Instant 0 ms client-side pre-flight Rust linter for beginner mistakes.
 * Runs locally as you type (zero network wait) and never blocks running real rustc.
 * Handles /* ... *\/ block comments, block scopes, compound assignments, integer bounds,
 * multi-char literals, string-safe semicolon detection, and 1-click CodeMirror quick fixes.
 */
import {
  maskStringAndCharInteriors,
  stripCommentsPreservingColumns,
  type RustLineLexerState as LexerState,
} from './rustLexer.ts';

export interface PreFlightQuickFix {
  label: string;
  line: number; // 1-indexed target line to patch
  fromCol: number; // 1-indexed inclusive
  toCol: number; // 1-indexed exclusive
  insert: string;
}

export interface PreFlightIssue {
  line: number; // 1-indexed
  column: number; // 1-indexed
  endColumn: number; // 1-indexed exclusive
  severity: 'warning' | 'info';
  code: string;
  message: string;
  quickFix?: PreFlightQuickFix;
}

const STATEMENT_START_RE =
  /^\s*(let\s+|println!\s*\(|[a-zA-Z_]\w*(?:\.\d+|\[[^\]]+\])?\s*(?:[+\-*/%&|^]?=(?!=)))/;

const INT_RANGES: Record<string, { min: number; max: number; label: string }> = {
  u8: { min: 0, max: 255, label: '0..=255' },
  i8: { min: -128, max: 127, label: '-128..=127' },
  u16: { min: 0, max: 65_535, label: '0..=65_535' },
  i16: { min: -32_768, max: 32_767, label: '-32_768..=32_767' },
  u32: { min: 0, max: 4_294_967_295, label: '0..=4_294_967_295' },
  i32: { min: -2_147_483_648, max: 2_147_483_647, label: '-2_147_483_648..=2_147_483_647' },
};

/**
 * Counts top-level comma-separated elements inside a flat array literal body (e.g. "1, 2, 3").
 */
function countTopLevelElements(inner: string): number {
  const trimmed = inner.trim();
  if (!trimmed) return 0;

  let count = 1;
  let depth = 0;
  let inString = false;
  let inChar = false;

  for (let i = 0; i < trimmed.length; i++) {
    const ch = trimmed[i];
    if (inString) {
      if (ch === '\\') i++;
      else if (ch === '"') inString = false;
      continue;
    }
    if (inChar) {
      if (ch === '\\') i++;
      else if (ch === "'") inChar = false;
      continue;
    }
    if (ch === '"') {
      inString = true;
      continue;
    }
    if (ch === "'") {
      inChar = true;
      continue;
    }
    if (ch === '(' || ch === '[' || ch === '{') depth++;
    else if (ch === ')' || ch === ']' || ch === '}') depth = Math.max(0, depth - 1);
    else if (ch === ',' && depth === 0) {
      if (trimmed.slice(i + 1).trim().length > 0) {
        count++;
      }
    }
  }
  return count;
}

interface BindingRecord {
  mutable: boolean;
  line: number;
  insertMutCol: number; // 1-indexed column where `mut ` can be inserted
  declaredType?: string;
}

const NON_U8_CHAR_CAST_TYPES = new Set([
  'u16', 'u32', 'u64', 'u128', 'usize', 'i8', 'i16', 'i32', 'i64', 'i128', 'isize', 'f32', 'f64', 'bool',
]);

// # EVOLVE-BLOCK-START: preflight-fast-checks
const TUPLE_DECL_RE = /\blet\s+\(([^)]+)\)\s*(?::|=)/;
const LET_DECL_RE = /\blet\s+(mut\s+)?([a-zA-Z_]\w*)\b(?:\s*:\s*([a-zA-Z_]\w*))?/;
const RHS_SUFFIX_RE =
  /=\s*-?(?:0[xX][0-9a-fA-F_]+|0[bB][01_]+|0[oO][0-7_]+|\d[\d_]*(?:\.\d[\d_]*)?)_?(u8|u16|u32|u64|u128|usize|i8|i16|i32|i64|i128|isize|f32|f64)\b/;
const ASSIGN_RE = /^\s*([a-zA-Z_]\w*)(?:\.\d+|\[[^\]]+\])?\s*(?:[+\-*/%&|^]?=(?!=))/;
const BOOL_NUM_RE = /:\s*bool\s*=\s*(\d+)\s*(?:;|$)/;
const CHAR_STR_RE = /:\s*char\s*=\s*("([^"]*)")/;
const MULTI_CHAR_RE = /'([^'\\\n]{2,})'/g;
const UNICODE_ESCAPE_RE = /'\\u\{([0-9a-fA-F_]+)\}'/g;
const ONE_TUPLE_RE = /:\s*\([^,)]+,\s*\)\s*=\s*(\([^,)]+\))/;
const ARR_REPEAT_RE = /:\s*\[[^;\]]+;\s*(\d+)\s*\]\s*=\s*(\[[^;\]]+;\s*(\d+)\s*\])/;
const ARR_LIST_RE = /:\s*\[[^;\]]+;\s*(\d+)\s*\]\s*=\s*\[([^;\]]*)\]/;
const TYPED_INT_RE =
  /:\s*(u8|i8|u16|i16|u32|i32)\s*=\s*(-?(?:0[xX][0-9a-fA-F_]+|0[bB][01_]+|0[oO][0-7_]+|\d[\d_]*))\s*(?:;|$)/;
const SUFFIXED_INT_RE =
  /(-?(?:0[xX][0-9a-fA-F_]+|0[bB][01_]+|0[oO][0-7_]+|\d[\d_]*))_?(u8|i8|u16|i16|u32|i32)\b/g;
const AS_BOOL_RE =
  /(\([^()\n]+\)|\b(?:[a-zA-Z_]\w*|-?(?:0[xX][0-9a-fA-F_]+|0[bB][01_]+|0[oO][0-7_]+|\d[\d_]*)(?:_?(?:u8|u16|u32|u64|u128|usize|i8|i16|i32|i64|i128|isize))?))\s+as\s+bool\b/g;
const AS_CHAR_RE =
  /(\([^()\n]+\)|\b(?:[a-zA-Z_]\w*|(?:0[xX][0-9a-fA-F_]+|0[bB][01_]+|0[oO][0-7_]+|\d[\d_]*)(?:_?(u16|u32|u64|u128|usize|i8|i16|i32|i64|i128|isize))?))\s+as\s+char\b/g;
const CHAINED_CMP_RE =
  /(-?\b[a-zA-Z0-9_]+(?:\.\d+|\[\d+\])?)\s*(==|!=|<=|>=|<|>)\s*(-?\b[a-zA-Z0-9_]+(?:\.\d+|\[\d+\])?)\s*(==|!=|<=|>=|<|>)\s*(-?\b[a-zA-Z0-9_]+(?:\.\d+|\[\d+\])?)/;
const SIMPLE_IDENT_RE = /^[a-zA-Z_]\w*$/;

function parseRustIntLiteral(raw: string): number {
  const cleaned = raw.replace(/_/g, '');
  const sign = cleaned.startsWith('-') ? -1 : 1;
  const body = sign === -1 ? cleaned.slice(1) : cleaned;
  if (/^0[xX][0-9a-fA-F]+$/.test(body)) return sign * Number.parseInt(body.slice(2), 16);
  if (/^0[bB][01]+$/.test(body)) return sign * Number.parseInt(body.slice(2), 2);
  if (/^0[oO][0-7]+$/.test(body)) return sign * Number.parseInt(body.slice(2), 8);
  return Number(cleaned);
}
// # EVOLVE-BLOCK-END: preflight-fast-checks

export function runRustPreFlightLint(code: string): PreFlightIssue[] {
  const issues: PreFlightIssue[] = [];
  const lines = code.split('\n');

  // Block-scoped binding stack so inner `{ ... }` shadowing doesn't leak outward
  const scopeStack: Array<Map<string, BindingRecord>> = [new Map()];
  const currentScope = () => scopeStack[scopeStack.length - 1];
  const lookupBinding = (name: string): BindingRecord | undefined => {
    for (let s = scopeStack.length - 1; s >= 0; s--) {
      const found = scopeStack[s].get(name);
      if (found) return found;
    }
    return undefined;
  };

  // Track delimiter balance across the file (outside comments/strings/chars)
  const stack: Array<{ char: string; line: number; col: number }> = [];
  const pairs: Record<string, string> = { '{': '}', '(': ')', '[': ']' };
  const closers: Record<string, string> = { '}': '{', ')': '(', ']': '[' };

  let lexerState: LexerState = { blockCommentDepth: 0, inRawStringHashes: null };

  for (let idx = 0; idx < lines.length; idx++) {
    const lineNum = idx + 1;
    const rawLine = lines[idx];
    const startRawHashes = lexerState.inRawStringHashes;
    const stripped = stripCommentsPreservingColumns(rawLine, lexerState);
    lexerState = stripped.state;
    const codePart = stripped.cleaned;
    const trimmed = codePart.trim();

    // Track whether this line starts inside an open multi-line expression `(` or `[`
    let openExprBeforeLine = 0;
    for (let s = 0; s < stack.length; s++) {
      if (stack[s].char === '(' || stack[s].char === '[') openExprBeforeLine++;
    }

    // Mask normal strings, raw strings, and char interiors once per line
    const { masked: maskedLine } = maskStringAndCharInteriors(codePart, startRawHashes);

    // Delimiter & scope scan on this line (using already string/raw-string-masked text)
    for (let c = 0; c < maskedLine.length; c++) {
      const ch = maskedLine[c];
      if (pairs[ch]) {
        stack.push({ char: ch, line: lineNum, col: c + 1 });
        if (ch === '{') scopeStack.push(new Map());
      } else if (closers[ch]) {
        if (stack.length > 0 && stack[stack.length - 1].char === closers[ch]) {
          stack.pop();
          if (ch === '}' && scopeStack.length > 1) scopeStack.pop();
        } else {
          issues.push({
            line: lineNum,
            column: c + 1,
            endColumn: c + 2,
            severity: 'warning',
            code: 'pre-flight',
            message: `Unmatched closing '${ch}' — check your opening delimiters.`,
          });
        }
      }
    }

    let openExprAfterLine = 0;
    for (let s = 0; s < stack.length; s++) {
      if (stack[s].char === '(' || stack[s].char === '[') openExprAfterLine++;
    }

    // Skip semantic checks for empty lines or interior lines of multi-line raw strings
    if (!trimmed || startRawHashes !== null) continue;

    const hasLet = maskedLine.includes('let ');
    const hasColon = maskedLine.includes(':');
    const hasEquals = maskedLine.includes('=');
    const hasSingleQuote = maskedLine.includes("'");
    const hasAsCast = maskedLine.includes(' as ');

    // 1a/1b. Track tuple destructuring or standard `let` / `let mut` declarations
    if (hasLet) {
      const tupleDeclMatch = maskedLine.match(TUPLE_DECL_RE);
      if (tupleDeclMatch) {
        let offset = maskedLine.indexOf('(') + 1;
        for (const rawBinding of tupleDeclMatch[1].split(',')) {
          const bMatch = rawBinding.trim().match(/^(mut\s+)?([a-zA-Z_]\w*)$/);
          if (bMatch && bMatch[2] !== '_') {
            const name = bMatch[2];
            const nameCol = codePart.indexOf(name, offset) + 1;
            currentScope().set(name, {
              mutable: Boolean(bMatch[1]),
              line: lineNum,
              insertMutCol: Math.max(1, nameCol),
            });
          }
          offset += rawBinding.length + 1;
        }
      } else {
        const declMatch = maskedLine.match(LET_DECL_RE);
        if (declMatch) {
          const isMut = Boolean(declMatch[1]);
          const name = declMatch[2];
          let declaredType = declMatch[3];
          if (!declaredType && hasEquals) {
            const rhsSuffixMatch = maskedLine.match(RHS_SUFFIX_RE);
            if (rhsSuffixMatch) declaredType = rhsSuffixMatch[1];
          }
          const letIdx = maskedLine.indexOf(declMatch[0]);
          const nameCol = codePart.indexOf(name, letIdx + 3) + 1;
          currentScope().set(name, {
            mutable: isMut,
            line: lineNum,
            insertMutCol: Math.max(1, nameCol),
            ...(declaredType ? { declaredType } : {}),
          });
        }
      }
    } else if (hasEquals) {
      // 2. Catch reassigning OR compound-assigning (`+=`, `-=`, etc.) an immutable variable
      const assignMatch = maskedLine.match(ASSIGN_RE);
      if (assignMatch) {
        const varName = assignMatch[1];
        const binding = lookupBinding(varName);
        if (binding && !binding.mutable) {
          const col = codePart.indexOf(varName) + 1;
          issues.push({
            line: lineNum,
            column: col,
            endColumn: col + varName.length,
            severity: 'warning',
            code: 'E0384-hint',
            message: `'${varName}' is immutable by default. Add 'mut' (let mut ${varName}) on line ${binding.line} to change it.`,
            quickFix: {
              label: `Add mut on line ${binding.line}`,
              line: binding.line,
              fromCol: binding.insertMutCol,
              toCol: binding.insertMutCol,
              insert: 'mut ',
            },
          });
        }
      }
    }

    if (hasColon && hasEquals) {
      // 3. Catch assigning a standalone number literal (0 or 1) to a bool variable (§10.1.1)
      const boolNumMatch = maskedLine.match(BOOL_NUM_RE);
      if (boolNumMatch) {
        const badVal = boolNumMatch[1];
        const matchStart = maskedLine.indexOf(boolNumMatch[0]);
        const valIdx = maskedLine.indexOf(badVal, matchStart + 6);
        const suggestedBool = badVal === '0' ? 'false' : 'true';
        issues.push({
          line: lineNum,
          column: valIdx + 1,
          endColumn: valIdx + 1 + badVal.length,
          severity: 'warning',
          code: 'E0308-hint',
          message: `Rust bool (§10.1.1) only accepts true or false—never a number like ${badVal}.`,
          quickFix: {
            label: `Use ${suggestedBool}`,
            line: lineNum,
            fromCol: valIdx + 1,
            toCol: valIdx + 1 + badVal.length,
            insert: suggestedBool,
          },
        });
      }

      // 4a. Catch assigning double quotes "..." to a : char variable (§10.1.3)
      const charStrMatch = /:\s*char\s*=/.test(maskedLine) ? codePart.match(CHAR_STR_RE) : null;
      if (charStrMatch) {
        const badLiteral = charStrMatch[1];
        const inner = charStrMatch[2];
        const valIdx = codePart.indexOf(badLiteral);
        const chars = Array.from(inner);
        issues.push({
          line: lineNum,
          column: valIdx + 1,
          endColumn: valIdx + 1 + badLiteral.length,
          severity: 'warning',
          code: 'E0308-hint',
          message: `A char literal (§10.1.3) uses single quotes like 'R', not double quotes ${badLiteral}.`,
          ...(chars.length === 1
            ? {
                quickFix: {
                  label: `Use '${chars[0]}'`,
                  line: lineNum,
                  fromCol: valIdx + 1,
                  toCol: valIdx + 1 + badLiteral.length,
                  insert: `'${chars[0]}'`,
                },
              }
            : {}),
        });
      }

      // 5. Catch missing trailing comma on a 1-element tuple (§10.1.6): `let x: (i32,) = (99);`
      const oneTupleMatch = maskedLine.match(ONE_TUPLE_RE);
      if (oneTupleMatch) {
        const badTuple = oneTupleMatch[1];
        const valIdx = maskedLine.indexOf(badTuple, maskedLine.indexOf('='));
        const rawTuple = codePart.slice(valIdx, valIdx + badTuple.length);
        const fixedTuple = `${rawTuple.slice(0, -1)},)`;
        issues.push({
          line: lineNum,
          column: valIdx + 1,
          endColumn: valIdx + 1 + rawTuple.length,
          severity: 'warning',
          code: 'E0308-hint',
          message: `A 1-element tuple (§10.1.6) requires a trailing comma inside the parentheses—for example, ${fixedTuple}.`,
          quickFix: {
            label: `Use ${fixedTuple}`,
            line: lineNum,
            fromCol: valIdx + 1,
            toCol: valIdx + 1 + rawTuple.length,
            insert: fixedTuple,
          },
        });
      }

      // 6. Catch fixed-size array length mismatches (§10.1.7)
      const arrRepeatMatch = maskedLine.match(ARR_REPEAT_RE);
      if (arrRepeatMatch) {
        const expectedLen = Number.parseInt(arrRepeatMatch[1], 10);
        const actualLen = Number.parseInt(arrRepeatMatch[3], 10);
        if (
          Number.isFinite(expectedLen) &&
          Number.isFinite(actualLen) &&
          expectedLen !== actualLen
        ) {
          const expr = arrRepeatMatch[2];
          const valIdx = maskedLine.indexOf(expr, maskedLine.indexOf('='));
          issues.push({
            line: lineNum,
            column: valIdx + 1,
            endColumn: valIdx + 1 + expr.length,
            severity: 'warning',
            code: 'E0308-hint',
            message: `Array length mismatch (§10.1.7): type expects ${expectedLen} elements, but repeat expression creates ${actualLen}.`,
          });
        }
      } else {
        const arrListMatch = maskedLine.match(ARR_LIST_RE);
        if (arrListMatch) {
          const expectedLen = Number.parseInt(arrListMatch[1], 10);
          const actualCount = countTopLevelElements(arrListMatch[2]);
          if (Number.isFinite(expectedLen) && expectedLen !== actualCount) {
            const valIdx = maskedLine.indexOf('[', maskedLine.indexOf('='));
            issues.push({
              line: lineNum,
              column: valIdx + 1,
              endColumn: valIdx + arrListMatch[2].length + 3,
              severity: 'warning',
              code: 'E0308-hint',
              message: `Array length mismatch (§10.1.7): type expects ${expectedLen} elements, but literal has ${actualCount}.`,
            });
          }
        }
      }

      // 7a. Catch integer literal overflow on typed declarations (decimal, 0x hex, 0b binary, 0o octal)
      const typedIntMatch = maskedLine.match(TYPED_INT_RE);
      if (typedIntMatch) {
        const intType = typedIntMatch[1];
        const rawNum = typedIntMatch[2];
        const range = INT_RANGES[intType];
        const numVal = parseRustIntLiteral(rawNum);
        if (range && Number.isFinite(numVal) && (numVal < range.min || numVal > range.max)) {
          const valIdx = maskedLine.indexOf(rawNum, maskedLine.indexOf(':'));
          issues.push({
            line: lineNum,
            column: valIdx + 1,
            endColumn: valIdx + 1 + rawNum.length,
            severity: 'warning',
            code: 'overflow-hint',
            message: `${rawNum} (${numVal}) is outside ${intType} range (${range.label}, §10.1.2). Consider a wider or signed type.`,
          });
        }
      }
    }

    if (hasSingleQuote) {
      // 4b. Catch multi-character single-quoted char literals like 'AB' (§10.1.3)
      MULTI_CHAR_RE.lastIndex = 0;
      let multiCharMatch: RegExpExecArray | null;
      while ((multiCharMatch = MULTI_CHAR_RE.exec(codePart)) !== null) {
        if (maskedLine[multiCharMatch.index] !== "'") continue;
        const graphemes = Array.from(multiCharMatch[1]);
        if (graphemes.length > 1) {
          const startCol = multiCharMatch.index + 1;
          issues.push({
            line: lineNum,
            column: startCol,
            endColumn: startCol + multiCharMatch[0].length,
            severity: 'warning',
            code: 'char-len-hint',
            message: `A char literal (§10.1.3) can hold only ONE Unicode scalar value, not ${graphemes.length} characters (${multiCharMatch[0]}).`,
          });
        }
      }

      // 4c. Catch forbidden Unicode surrogate (0xD800..=0xDFFF) or > 0x10FFFF char escapes (§10.1.3)
      if (codePart.includes('\\u{')) {
        UNICODE_ESCAPE_RE.lastIndex = 0;
        let uniMatch: RegExpExecArray | null;
        while ((uniMatch = UNICODE_ESCAPE_RE.exec(codePart)) !== null) {
          if (maskedLine[uniMatch.index] !== "'") continue;
          const hexClean = uniMatch[1].replace(/_/g, '');
          const codePoint = Number.parseInt(hexClean, 16);
          const isSurrogate = codePoint >= 0xd800 && codePoint <= 0xdfff;
          const isOutOfRange = !Number.isFinite(codePoint) || codePoint > 0x10ffff;
          if (isSurrogate || isOutOfRange) {
            const startCol = uniMatch.index + 1;
            issues.push({
              line: lineNum,
              column: startCol,
              endColumn: startCol + uniMatch[0].length,
              severity: 'warning',
              code: 'char-surrogate-hint',
              message: isSurrogate
                ? `U+${hexClean.toUpperCase()} is in the forbidden Unicode surrogate range (0xD800..=0xDFFF, §10.1.3). Pick a valid scalar value like '\\u{1F680}'.`
                : `U+${hexClean.toUpperCase()} exceeds the maximum Unicode scalar value 0x10FFFF (§10.1.3).`,
              quickFix: {
                label: "Use '\\u{1F680}' (🚀)",
                line: lineNum,
                fromCol: startCol,
                toCol: startCol + uniMatch[0].length,
                insert: "'\\u{1F680}'",
              },
            });
          }
        }
      }
    }

    // 7b. Catch integer literal overflow on suffixed literals (`300u8`, `0x1FF_u8`, `0b1_0000_0000u8`)
    SUFFIXED_INT_RE.lastIndex = 0;
    let sufMatch: RegExpExecArray | null;
    while ((sufMatch = SUFFIXED_INT_RE.exec(maskedLine)) !== null) {
      const rawNum = sufMatch[1];
      const intType = sufMatch[2];
      const range = INT_RANGES[intType];
      const numVal = parseRustIntLiteral(rawNum);
      if (range && Number.isFinite(numVal) && (numVal < range.min || numVal > range.max)) {
        const startCol = sufMatch.index + 1;
        issues.push({
          line: lineNum,
          column: startCol,
          endColumn: startCol + sufMatch[0].length,
          severity: 'warning',
          code: 'overflow-hint',
          message: `${sufMatch[0]} (${numVal}) is outside ${intType} range (${range.label}, §10.1.2).`,
        });
      }
    }

    if (hasAsCast) {
      // 7c. Catch forbidden `as bool` casts (E0054, §8.2.15)
      for (const asBoolMatch of maskedLine.matchAll(AS_BOOL_RE)) {
        if (asBoolMatch.index === undefined) continue;
        const expr = codePart.slice(
          asBoolMatch.index,
          asBoolMatch.index + asBoolMatch[1].length
        );
        const isParenExpr = expr.startsWith('(') && expr.endsWith(')');
        const innerTrim = isParenExpr ? expr.slice(1, -1).trim() : expr;
        const binding = SIMPLE_IDENT_RE.test(innerTrim) ? lookupBinding(innerTrim) : undefined;
        const isAlreadyBoolExpr =
          binding?.declaredType === 'bool' ||
          innerTrim === 'true' ||
          innerTrim === 'false' ||
          (isParenExpr && /(?:==|!=|<=|>=|<|>|&&|\|\|)/.test(innerTrim));
        if (!isAlreadyBoolExpr) {
          const startCol = asBoolMatch.index + 1;
          const endCol = startCol + asBoolMatch[0].length;
          const replacement = `${expr} != 0`;
          issues.push({
            line: lineNum,
            column: startCol,
            endColumn: endCol,
            severity: 'warning',
            code: 'E0054-hint',
            message: `Cannot cast '${expr}' as bool (E0054, §8.2.15). Compare against zero with '${replacement}' instead.`,
            quickFix: {
              label: `Use ${replacement}`,
              line: lineNum,
              fromCol: startCol,
              toCol: endCol,
              insert: replacement,
            },
          });
        }
      }

      // 7d. Catch forbidden non-u8 `as char` casts (E0604, §8.2.15)
      for (const asCharMatch of maskedLine.matchAll(AS_CHAR_RE)) {
        if (asCharMatch.index === undefined) continue;
        const rawExpr = codePart.slice(
          asCharMatch.index,
          asCharMatch.index + asCharMatch[1].length
        );
        const literalSuffix = asCharMatch[2];
        let offendingType: string | null = literalSuffix ?? null;

        if (!offendingType && rawExpr.startsWith('(') && rawExpr.endsWith(')')) {
          const inner = rawExpr.slice(1, -1).trim();
          if (!/\bas\s+u8\b/.test(inner)) {
            const explicitNonU8Cast = inner.match(
              /\bas\s+(u16|u32|u64|u128|usize|i8|i16|i32|i64|i128|isize|f32|f64|bool)\b/
            );
            if (explicitNonU8Cast) {
              offendingType = explicitNonU8Cast[1];
            } else {
              const innerSuffix = inner.match(
                /\b(?:0[xX][0-9a-fA-F_]+|0[bB][01_]+|0[oO][0-7_]+|\d[\d_]*)_?(u16|u32|u64|u128|usize|i8|i16|i32|i64|i128|isize|f32|f64)\b/
              );
              if (innerSuffix) {
                offendingType = innerSuffix[1];
              } else {
                const idents = inner.match(/\b[a-zA-Z_]\w*\b/g) ?? [];
                for (const ident of idents) {
                  const b = lookupBinding(ident);
                  if (b?.declaredType && NON_U8_CHAR_CAST_TYPES.has(b.declaredType)) {
                    offendingType = b.declaredType;
                    break;
                  }
                }
              }
            }
          }
        } else if (!offendingType && SIMPLE_IDENT_RE.test(rawExpr)) {
          const binding = lookupBinding(rawExpr);
          if (binding?.declaredType && NON_U8_CHAR_CAST_TYPES.has(binding.declaredType)) {
            offendingType = binding.declaredType;
          }
        }

        if (offendingType) {
          const startCol = asCharMatch.index + 1;
          const endCol = startCol + asCharMatch[0].length;
          const replacement = `(${rawExpr} as u8) as char`;
          issues.push({
            line: lineNum,
            column: startCol,
            endColumn: endCol,
            severity: 'warning',
            code: 'E0604-hint',
            message: `Only 'u8' can be cast directly as 'char' (E0604, §8.2.15); '${rawExpr}' has type '${offendingType}'. Cast to 'u8' first: '${replacement}'.`,
            quickFix: {
              label: `Use ${replacement}`,
              line: lineNum,
              fromCol: startCol,
              toCol: endCol,
              insert: replacement,
            },
          });
        }
      }
    }

    // 7e. Catch chained comparisons like `10 < temp < 30` (§8.2.8) with 1-click quickFix to `10 < temp && temp < 30`
    const chainedCmpMatch = maskedLine.match(CHAINED_CMP_RE);
    if (chainedCmpMatch && chainedCmpMatch.index !== undefined) {
      const startCol = chainedCmpMatch.index + 1;
      const endCol = startCol + chainedCmpMatch[0].length;
      const left = chainedCmpMatch[1];
      const op1 = chainedCmpMatch[2];
      const mid = chainedCmpMatch[3];
      const op2 = chainedCmpMatch[4];
      const right = chainedCmpMatch[5];
      const replacement = `${left} ${op1} ${mid} && ${mid} ${op2} ${right}`;
      issues.push({
        line: lineNum,
        column: startCol,
        endColumn: endCol,
        severity: 'warning',
        code: 'chained-cmp-hint',
        message: `Comparison operators cannot be chained in Rust (§8.2.8) because '${left} ${op1} ${mid}' produces a bool. Join two comparisons with '&&': '${replacement}'.`,
        quickFix: {
          label: `Use ${replacement}`,
          line: lineNum,
          fromCol: startCol,
          toCol: endCol,
          insert: replacement,
        },
      });
    }

    // 8. Catch missing semicolon on complete single-line statements (raw-string & multi-line safe)
    if (
      openExprBeforeLine === 0 &&
      openExprAfterLine === 0 &&
      lexerState.inRawStringHashes === null &&
      STATEMENT_START_RE.test(codePart) &&
      !/[;{\[(,=+\-*/]$|&&$|\|\|$/.test(trimmed)
    ) {
      const trimmedEnd = codePart.trimEnd().length;
      issues.push({
        line: lineNum,
        column: Math.max(1, trimmedEnd),
        endColumn: trimmedEnd + 1,
        severity: 'info',
        code: 'semicolon-hint',
        message: 'Rust statements usually end with a semicolon `;`.',
        quickFix: {
          label: 'Add `;`',
          line: lineNum,
          fromCol: trimmedEnd + 1,
          toCol: trimmedEnd + 1,
          insert: ';',
        },
      });
    }
  }

  // Flag unclosed opening delimiters
  for (const unclosed of stack) {
    issues.push({
      line: unclosed.line,
      column: unclosed.col,
      endColumn: unclosed.col + 1,
      severity: 'warning',
      code: 'pre-flight',
      message: `Unclosed '${unclosed.char}' — missing matching '${pairs[unclosed.char]}'.`,
    });
  }

  return issues;
}
