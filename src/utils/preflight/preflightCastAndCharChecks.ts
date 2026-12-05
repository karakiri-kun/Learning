import type { PreFlightIssue } from '../rustPreFlight.ts';

export interface BindingRecord {
  mutable: boolean;
  line: number;
  insertMutCol: number; // 1-indexed column where `mut ` can be inserted
  declaredType?: string;
}

export const INT_RANGES: Record<string, { min: number; max: number; label: string }> = {
  u8: { min: 0, max: 255, label: '0..=255' },
  i8: { min: -128, max: 127, label: '-128..=127' },
  u16: { min: 0, max: 65_535, label: '0..=65_535' },
  i16: { min: -32_768, max: 32_767, label: '-32_768..=32_767' },
  u32: { min: 0, max: 4_294_967_295, label: '0..=4_294_967_295' },
  i32: { min: -2_147_483_648, max: 2_147_483_647, label: '-2_147_483_648..=2_147_483_647' },
};

const NON_U8_CHAR_CAST_TYPES = new Set([
  'u16', 'u32', 'u64', 'u128', 'usize', 'i8', 'i16', 'i32', 'i64', 'i128', 'isize', 'f32', 'f64', 'bool',
]);

/**
 * Counts top-level comma-separated elements inside a flat array literal body (e.g. "1, 2, 3").
 */
export function countTopLevelElements(inner: string): number {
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

export function checkLineSingleQuoteCharIssues(params: {
  lineNum: number;
  codePart: string;
  maskedLine: string;
  multiCharRe: RegExp;
  unicodeEscapeRe: RegExp;
  issues: PreFlightIssue[];
}): void {
  const { lineNum, codePart, maskedLine, multiCharRe, unicodeEscapeRe, issues } = params;

  multiCharRe.lastIndex = 0;
  let multiCharMatch: RegExpExecArray | null;
  while ((multiCharMatch = multiCharRe.exec(codePart)) !== null) {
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

  if (codePart.includes('\\u{')) {
    unicodeEscapeRe.lastIndex = 0;
    let uniMatch: RegExpExecArray | null;
    while ((uniMatch = unicodeEscapeRe.exec(codePart)) !== null) {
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

export function checkLineAsCastIssues(params: {
  lineNum: number;
  codePart: string;
  maskedLine: string;
  asBoolRe: RegExp;
  asCharRe: RegExp;
  simpleIdentRe: RegExp;
  lookupBinding: (name: string) => BindingRecord | undefined;
  issues: PreFlightIssue[];
}): void {
  const {
    lineNum,
    codePart,
    maskedLine,
    asBoolRe,
    asCharRe,
    simpleIdentRe,
    lookupBinding,
    issues,
  } = params;

  for (const asBoolMatch of maskedLine.matchAll(asBoolRe)) {
    if (asBoolMatch.index === undefined) continue;
    const expr = codePart.slice(
      asBoolMatch.index,
      asBoolMatch.index + asBoolMatch[1].length
    );
    const isParenExpr = expr.startsWith('(') && expr.endsWith(')');
    const innerTrim = isParenExpr ? expr.slice(1, -1).trim() : expr;
    const binding = simpleIdentRe.test(innerTrim) ? lookupBinding(innerTrim) : undefined;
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

  for (const asCharMatch of maskedLine.matchAll(asCharRe)) {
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
    } else if (!offendingType && simpleIdentRe.test(rawExpr)) {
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
