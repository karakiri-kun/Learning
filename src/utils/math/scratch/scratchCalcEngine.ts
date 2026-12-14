import {
  evaluateComplexExpression,
  formatComplexNumber,
} from '../complexMathEvaluator.ts';
import {
  ALL_RESERVED_MATH_IDENTIFIERS,
  KNOWN_MATH_IDENTIFIERS_RE,
} from '../mathFunctions.ts';
import { evaluateMathExpression, formatEvalNumber } from '../safeMathEvaluator.ts';

export interface ScratchCalcLineResult {
  lineNumber: number;
  raw: string;
  varName?: string;
  status: 'empty' | 'comment' | 'ok' | 'error';
  displayValue?: string;
  pasteValue?: string;
  secondaryDisplay?: string;
  error?: string;
}

const RESERVED_IDENTIFIERS = ALL_RESERVED_MATH_IDENTIFIERS;

function formatIeeeSecondaryDisplay(val: number): string | undefined {
  if (!Number.isInteger(val) || val < 0 || val > 0xffffffff) return undefined;
  const hex = `0x${val.toString(16).toUpperCase()}`;
  if (val <= 0xffff) {
    return `${hex} · 0b${val.toString(2)}`;
  }
  return hex;
}

function looksComplex(expr: string): boolean {
  if (/∠|(?<!<)<(?!<)/.test(expr)) return true;
  if (/\btwiddle\s*\(/i.test(expr)) return true;
  const stripped = expr.replace(KNOWN_MATH_IDENTIFIERS_RE, ' ');
  return /(?:^|[^a-zA-Z])[ij](?![a-zA-Z])|(?:\d|\))[ij](?![a-zA-Z])/.test(stripped);
}

const REAL_PROJECTION_FN_RE = /^\s*(?:db|db2mag|mag|phase_deg|abs|cabs|arg|carg|re|real|im|imag|alias)\s*\(/i;

interface BoundValue {
  exprLiteral: string;
  isComplex: boolean;
}

function substituteBindings(
  expr: string,
  vars: ReadonlyMap<string, BoundValue>,
  lineValues: ReadonlyMap<number, BoundValue>,
  lastVal: BoundValue | null
): string {
  // 1) Replace line references $1, $2, ...
  let out = expr.replace(/\$(\d+)/g, (full, numStr: string) => {
    const bound = lineValues.get(Number(numStr));
    return bound ? `(${bound.exprLiteral})` : full;
  });

  // 2) Replace `ans`
  if (lastVal) {
    out = out.replace(/\bans\b/gi, `(${lastVal.exprLiteral})`);
  }

  // 3) Replace user-defined variable identifiers (longest names first, skip function calls `name(`)
  const names = [...vars.keys()].sort((a, b) => b.length - a.length);
  for (const name of names) {
    const bound = vars.get(name)!;
    const re = new RegExp(`(?<![a-zA-Z0-9_])${name}(?![a-zA-Z0-9_(])`, 'g');
    out = out.replace(re, `(${bound.exprLiteral})`);
  }

  return out;
}

/**
 * Evaluates a multi-line math sheet supporting:
 *  - Variable assignments (`p = 0.25`, `lam = 4`, `z = 3 + 4j`)
 *  - `ans` (previous result) and `$1`, `$2`, ... (1-based line references)
 *  - `#` or `//` comments and blank lines
 *  - Real (including `binom_cdf`, `poisson_cdf`, `geom_cdf`, `0x..`, `0b..`, `bias`, `ulp`) and Complex math
 */
export function evaluateScratchSheet(
  text: string,
  options?: { isProbability?: boolean; courseId?: string }
): ScratchCalcLineResult[] {
  const courseId = options?.courseId;
  const isProbability = courseId ? courseId === 'probability' : (options?.isProbability ?? true);
  const isIeee = courseId === 'ieee754' || courseId === 'microprocessor';
  const rawLines = text.split(/\r?\n/);
  const vars = new Map<string, BoundValue>();
  const lineValues = new Map<number, BoundValue>();
  let lastVal: BoundValue | null = null;

  return rawLines.map((raw, idx) => {
    const lineNumber = idx + 1;
    const withoutComment = raw.replace(/(?:\/\/|#).*$/, '').trim();
    if (!raw.trim()) {
      return { lineNumber, raw, status: 'empty' };
    }
    if (!withoutComment) {
      return { lineNumber, raw, status: 'comment' };
    }

    let varName: string | undefined;
    let exprPart = withoutComment;
    const assignMatch = withoutComment.match(/^([a-zA-Z_][a-zA-Z0-9_]*)\s*=(?!=)\s*(.+)$/);
    if (assignMatch) {
      const candidate = assignMatch[1];
      if (!RESERVED_IDENTIFIERS.has(candidate.toLowerCase())) {
        varName = candidate;
        exprPart = assignMatch[2].trim();
      }
    }

    const substituted = substituteBindings(exprPart, vars, lineValues, lastVal);

    if (looksComplex(substituted)) {
      const cRes = evaluateComplexExpression(substituted);
      if (!cRes.ok) {
        return { lineNumber, raw, varName, status: 'error', error: cRes.error };
      }
      const rect = formatComplexNumber(cRes.re, cRes.im);
      const isPurelyRealProjection =
        Math.abs(cRes.im) < 1e-9 && REAL_PROJECTION_FN_RE.test(exprPart);
      const mag = Math.hypot(cRes.re, cRes.im);
      const deg = (Math.atan2(cRes.im, cRes.re) * 180) / Math.PI;
      const polar = isPurelyRealProjection
        ? undefined
        : `${formatEvalNumber(mag)}∠${formatEvalNumber(deg)}°`;
      const bound: BoundValue = {
        exprLiteral: rect,
        isComplex: Math.abs(cRes.im) >= 1e-9,
      };
      if (varName) vars.set(varName, bound);
      lineValues.set(lineNumber, bound);
      lastVal = bound;
      return {
        lineNumber,
        raw,
        varName,
        status: 'ok',
        displayValue: rect,
        pasteValue: rect,
        secondaryDisplay: polar,
      };
    }

    const rRes = evaluateMathExpression(substituted);
    if (!rRes.ok) {
      return { lineNumber, raw, varName, status: 'error', error: rRes.error };
    }
    const formatted = formatEvalNumber(rRes.value);
    const bound: BoundValue = { exprLiteral: String(rRes.value), isComplex: false };
    if (varName) vars.set(varName, bound);
    lineValues.set(lineNumber, bound);
    lastVal = bound;

    const secondaryDisplay = isIeee
      ? formatIeeeSecondaryDisplay(rRes.value)
      : isProbability && rRes.value >= 0 && rRes.value <= 1
        ? `${formatEvalNumber(rRes.value * 100)}%`
        : undefined;

    return {
      lineNumber,
      raw,
      varName,
      status: 'ok',
      displayValue: formatted,
      pasteValue: formatted,
      secondaryDisplay,
    };
  });
}
