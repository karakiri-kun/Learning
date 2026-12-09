import {
  defineTaskVerifier,
  type DeclarativeTaskCheckSpec,
  type MiniTaskVerifierContext,
  type MiniTaskVerifierFn,
} from './verifierBuilder.ts';
import {
  doesBoolBindingResolveToFalse,
  extractActiveLetBindings,
  extractLetBindings,
  isBindingPrintedInPrintln,
  type ParsedLetBinding,
} from './rustBindingAnalyzer.ts';
import {
  doesActiveBindingMatchSymbolicFormula,
  evaluateRustIntExpr,
} from './intExprEval.ts';

export interface DeclarativeBindingRule {
  /** Human-readable check label shown in the task verification checklist. */
  label: string;
  /** Exact variable identifier or regex to match against active/raw `let` bindings. */
  name?: string | RegExp;
  /** When true, inspects only active (non-dead) bindings; defaults to true unless `requiresShadowing` is set. */
  activeOnly?: boolean;
  /** Require `let mut` (`true`) or immutable `let` (`false`). */
  mutable?: boolean;
  /** Expected explicit type annotation (exact string or regex). */
  typeAnnotation?: string | RegExp;
  /** Regex or predicate tested against the binding's RHS expression. */
  rhsPattern?: RegExp | ((rhs: string, binding: ParsedLetBinding) => boolean);
  /** Expected constant or chained integer value evaluated by `evaluateRustIntExpr`. */
  intValue?: number | bigint;
  /**
   * Symbolic integer formula over prior bindings (e.g. `(env) => (env.high_nibble ?? 0n) << 4n`)
   * or explicit `testCases` for `doesActiveBindingMatchSymbolicFormula`.
   */
  symbolicFormula?: {
    formula?: (env: Readonly<Record<string, bigint>>) => bigint | null;
    requiredRefs?: readonly string[];
    testCases?: ReadonlyArray<{ env: Readonly<Record<string, bigint>>; expected: bigint }>;
  };
  /** Expected boolean resolution (`true` or `false`). */
  resolvesToBool?: boolean;
  /** Require the binding identifier to be passed to `println!` / `print!`. */
  printedInPrintln?: boolean;
  /** Require the variable name to be shadowed (`let x = ...; let x = ...;`) at least twice. */
  requiresShadowing?: boolean;
  /** Require the mutable variable to be reassigned (`x = ...;`) after declaration. */
  requiresReassignment?: boolean;
  /** Require `ctx.compiled` to be true for this check to pass. */
  requiresCompile?: boolean;
  /** Optional diagnostic hint when this check fails. */
  detail?: string;
}

export interface DeclarativeSourcePatternRule {
  label: string;
  /** Regex or predicate evaluated against comment-stripped `ctx.cleanCode`. */
  pattern: RegExp | ((cleanCode: string, ctx: MiniTaskVerifierContext) => boolean);
  /** If false, asserts that the pattern does NOT match (e.g., forbidden literal or construct). Defaults to true. */
  mustMatch?: boolean;
  requiresCompile?: boolean;
  detail?: string;
}

export interface DeclarativeStdoutRule {
  label: string;
  /** Substring, regex, or predicate evaluated against `ctx.stdout`. */
  match: string | RegExp | ((stdout: string, ctx: MiniTaskVerifierContext) => boolean);
  /** Defaults to true for stdout assertions. */
  requiresCompile?: boolean;
  detail?: string;
}

export interface DeclarativeRustTaskVerifierSpec {
  compileLabel?: string;
  bindings?: readonly DeclarativeBindingRule[];
  sourcePatterns?: readonly DeclarativeSourcePatternRule[];
  stdoutChecks?: readonly DeclarativeStdoutRule[];
  customChecks?: readonly DeclarativeTaskCheckSpec[];
  passMessage: string;
  partialMessage: string;
  failMessage: string;
}

function buildIntEnv(bindings: readonly ParsedLetBinding[]): Record<string, bigint> {
  const env: Record<string, bigint> = {};
  for (const b of bindings) {
    const val = evaluateRustIntExpr(b.rhs, env);
    if (val !== null) {
      env[b.name] = val;
    }
  }
  return env;
}

function matchesBindingName(bindingName: string, ruleName?: string | RegExp): boolean {
  if (!ruleName) return true;
  if (typeof ruleName === 'string') return bindingName === ruleName;
  return ruleName.test(bindingName);
}

/**
 * High-level Declarative Mini-Task Verifier DSL (`defineDeclarativeTaskVerifier`).
 *
 * Allows any developer to author a deterministic Rust mini-task verifier by declaring
 * binding invariants (type, mutability, shadowing, integer/symbolic value, boolean evaluation,
 * `println!` usage), comment-stripped source patterns, and stdout assertions without
 * hand-writing token scanners or regex boilerplate.
 */
export function defineDeclarativeTaskVerifier(
  spec: DeclarativeRustTaskVerifierSpec
): MiniTaskVerifierFn {
  const checks: DeclarativeTaskCheckSpec[] = [];

  for (const rule of spec.bindings ?? []) {
    checks.push({
      label: rule.label,
      requiresCompile: rule.requiresCompile,
      detail: rule.detail,
      test: (ctx) => {
        const rawBindings = extractLetBindings(ctx.cleanCode);
        const activeBindings = extractActiveLetBindings(ctx.cleanCode);
        const useActive = rule.activeOnly ?? !rule.requiresShadowing;
        const pool = useActive ? activeBindings : rawBindings;
        const candidates = pool.filter((b) => matchesBindingName(b.name, rule.name));
        if (candidates.length === 0) return false;

        if (rule.requiresShadowing) {
          const counts = new Map<string, number>();
          for (const b of rawBindings) {
            if (matchesBindingName(b.name, rule.name)) {
              counts.set(b.name, (counts.get(b.name) ?? 0) + 1);
            }
          }
          const hasShadow = [...counts.values()].some((count) => count >= 2);
          if (!hasShadow) return false;
        }

        const intEnv = buildIntEnv(activeBindings);

        return candidates.some((b) => {
          if (rule.mutable !== undefined && b.mutable !== rule.mutable) {
            return false;
          }
          if (rule.typeAnnotation !== undefined) {
            if (!b.typeAnnotation) return false;
            if (typeof rule.typeAnnotation === 'string') {
              if (b.typeAnnotation.replace(/\s+/g, '') !== rule.typeAnnotation.replace(/\s+/g, '')) {
                return false;
              }
            } else if (!rule.typeAnnotation.test(b.typeAnnotation)) {
              return false;
            }
          }
          if (rule.rhsPattern !== undefined) {
            if (typeof rule.rhsPattern === 'function') {
              if (!rule.rhsPattern(b.rhs, b)) return false;
            } else if (!rule.rhsPattern.test(b.rhs)) {
              return false;
            }
          }
          if (rule.intValue !== undefined) {
            const expected = typeof rule.intValue === 'bigint' ? rule.intValue : BigInt(rule.intValue);
            const actual = Object.prototype.hasOwnProperty.call(intEnv, b.name)
              ? intEnv[b.name]
              : evaluateRustIntExpr(b.rhs, intEnv);
            if (actual !== expected) return false;
          }
          if (rule.symbolicFormula !== undefined) {
            for (const refName of rule.symbolicFormula.requiredRefs ?? []) {
              const escapedRef = refName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
              if (!new RegExp(`\\b${escapedRef}\\b`).test(b.rhs)) {
                return false;
              }
            }
            if (rule.symbolicFormula.testCases && rule.symbolicFormula.testCases.length > 0) {
              const allMatchForBinding = rule.symbolicFormula.testCases.every(
                (tc) => evaluateRustIntExpr(b.rhs, tc.env) === tc.expected
              );
              if (
                !allMatchForBinding &&
                !doesActiveBindingMatchSymbolicFormula(ctx.cleanCode, rule.symbolicFormula.testCases)
              ) {
                return false;
              }
              if (!allMatchForBinding) {
                return false;
              }
            }
            if (rule.symbolicFormula.formula) {
              const expectedActual = rule.symbolicFormula.formula(intEnv);
              const actualVal = evaluateRustIntExpr(b.rhs, intEnv);
              if (expectedActual === null || actualVal !== expectedActual) {
                return false;
              }
              // Perturb referenced variables to ensure `b.rhs` is a genuine symbolic expression, not a constant literal
              if ((rule.symbolicFormula.requiredRefs ?? []).length > 0) {
                const perturbedEnv: Record<string, bigint> = { ...intEnv };
                for (const refName of rule.symbolicFormula.requiredRefs ?? []) {
                  perturbedEnv[refName] = (perturbedEnv[refName] ?? 1n) + 1n;
                }
                const expectedPerturbed = rule.symbolicFormula.formula(perturbedEnv);
                const actualPerturbed = evaluateRustIntExpr(b.rhs, perturbedEnv);
                if (expectedPerturbed !== null && actualPerturbed !== expectedPerturbed) {
                  return false;
                }
              }
            }
          }

          if (rule.resolvesToBool !== undefined) {
            const isFalse = doesBoolBindingResolveToFalse(ctx.cleanCode, b.name);
            if (rule.resolvesToBool === false && !isFalse) return false;
            if (rule.resolvesToBool === true && isFalse) return false;
          }
          if (rule.requiresReassignment) {
            const escaped = b.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            const reassignRe = new RegExp(`(?:^|[;{]\\s*)${escaped}\\s*=\\s*([^;=][^;]*);`, 'm');
            if (!reassignRe.test(ctx.cleanCode)) return false;
          }
          if (rule.printedInPrintln && !isBindingPrintedInPrintln(ctx.cleanCode, b.name)) {
            return false;
          }
          return true;
        });
      },
    });
  }

  for (const rule of spec.sourcePatterns ?? []) {
    const mustMatch = rule.mustMatch ?? true;
    checks.push({
      label: rule.label,
      requiresCompile: rule.requiresCompile,
      detail: rule.detail,
      test: (ctx) => {
        const matched =
          typeof rule.pattern === 'function'
            ? rule.pattern(ctx.cleanCode, ctx)
            : rule.pattern.test(ctx.cleanCode);
        return mustMatch ? matched : !matched;
      },
    });
  }

  for (const rule of spec.stdoutChecks ?? []) {
    checks.push({
      label: rule.label,
      requiresCompile: rule.requiresCompile ?? true,
      detail: rule.detail,
      test: (ctx) => {
        if (typeof rule.match === 'string') {
          return ctx.stdout.includes(rule.match);
        }
        if (typeof rule.match === 'function') {
          return rule.match(ctx.stdout, ctx);
        }
        return rule.match.test(ctx.stdout);
      },
    });
  }

  for (const custom of spec.customChecks ?? []) {
    checks.push(custom);
  }

  return defineTaskVerifier({
    compileLabel: spec.compileLabel,
    checks,
    passMessage: spec.passMessage,
    partialMessage: spec.partialMessage,
    failMessage: spec.failMessage,
  });
}
