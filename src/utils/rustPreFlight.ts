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
import {
  checkLineAsCastIssues,
  checkLineSingleQuoteCharIssues,
  countTopLevelElements,
  INT_RANGES,
  type BindingRecord,
} from './preflight/preflightCastAndCharChecks.ts';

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

  const scopeStack: Array<Map<string, BindingRecord>> = [new Map()];
  const currentScope = () => scopeStack[scopeStack.length - 1];
  const lookupBinding = (name: string): BindingRecord | undefined => {
    for (let s = scopeStack.length - 1; s >= 0; s--) {
      const found = scopeStack[s].get(name);
      if (found) return found;
    }
    return undefined;
  };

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

    let openExprBeforeLine = 0;
    for (let s = 0; s < stack.length; s++) {
      if (stack[s].char === '(' || stack[s].char === '[') openExprBeforeLine++;
    }

    const { masked: maskedLine } = maskStringAndCharInteriors(codePart, startRawHashes);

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

    if (!trimmed || startRawHashes !== null) continue;

    const hasLet = maskedLine.includes('let ');
    const hasColon = maskedLine.includes(':');
    const hasEquals = maskedLine.includes('=');
    const hasSingleQuote = maskedLine.includes("'");
    const hasAsCast = maskedLine.includes(' as ');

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
      checkLineSingleQuoteCharIssues({
        lineNum,
        codePart,
        maskedLine,
        multiCharRe: MULTI_CHAR_RE,
        unicodeEscapeRe: UNICODE_ESCAPE_RE,
        issues,
      });
    }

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
      checkLineAsCastIssues({
        lineNum,
        codePart,
        maskedLine,
        asBoolRe: AS_BOOL_RE,
        asCharRe: AS_CHAR_RE,
        simpleIdentRe: SIMPLE_IDENT_RE,
        lookupBinding,
        issues,
      });
    }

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
