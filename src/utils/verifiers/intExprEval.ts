import {
  extractActiveLetBindings,
  isBindingPrintedInPrintln,
} from './rustBindingAnalyzer.ts';
import { evaluateRustIntExpr } from './rustIntExpressionEvaluator.ts';
export { evaluateRustIntExpr } from './rustIntExpressionEvaluator.ts';
export function doesActiveBindingMatchSymbolicFormula(
  cleanCode: string,
  testCases: ReadonlyArray<{ env: Readonly<Record<string, bigint>>; expected: bigint }>
): boolean {
  if (testCases.length === 0) return false;
  const activeBindings = extractActiveLetBindings(cleanCode);

  for (let i = 0; i < activeBindings.length; i++) {
    const candidate = activeBindings[i];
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

    const ampParts = b.rhs.split('&');
    if (ampParts.length > 1) {
      for (const part of ampParts) {
        const trimmed = part.trim();
        const directVal = evaluateRustIntExpr(trimmed, env);
        if (directVal === targetMask) return true;
        const stripped = trimmed.replace(/\)+$/, '').replace(/^\(+/, '').trim();
        if (stripped && evaluateRustIntExpr(stripped, env) === targetMask) {
          return true;
        }
      }
    }

    const fromBitsMatch = b.rhs.match(/from_bits\s*\((.+)\)/);
    if (fromBitsMatch) {
      const argVal = evaluateRustIntExpr(fromBitsMatch[1].trim(), env);
      if (argVal === targetMask) return true;
    }
  }

  return false;
}
