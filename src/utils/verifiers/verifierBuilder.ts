import type {
  RustExecuteResult,
  TaskSpecCheck,
  TaskVerificationResult,
} from '../../types/rust.ts';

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

export interface DeclarativeTaskCheckSpec {
  label: string;
  test: (ctx: MiniTaskVerifierContext) => boolean;
  /** When true, automatically requires `ctx.compiled` in addition to `test(ctx)`. */
  requiresCompile?: boolean;
  /** Optional failure hint shown when `test(ctx)` is false. */
  detail?: string | ((ctx: MiniTaskVerifierContext) => string | undefined);
}

export interface DeclarativeTaskVerifierSpec {
  compileLabel?: string;
  checks: readonly DeclarativeTaskCheckSpec[];
  passMessage: string;
  partialMessage: string;
  failMessage: string;
}

/**
 * Declarative builder for deterministic mini-task verifiers.
 * Eliminates repetitive `compiled` + `TaskSpecCheck[]` + `buildResult(...)` boilerplate
 * while keeping full access to AST/binding helpers and stdout assertions.
 */
export function defineTaskVerifier(spec: DeclarativeTaskVerifierSpec): MiniTaskVerifierFn {
  return (ctx) => {
    const checks: TaskSpecCheck[] = [
      { label: spec.compileLabel ?? 'Compiles cleanly with rustc', passed: ctx.compiled },
      ...spec.checks.map((item) => {
        const rawPassed = item.test(ctx);
        const passed = item.requiresCompile ? ctx.compiled && rawPassed : rawPassed;
        const detail =
          !passed && item.detail
            ? typeof item.detail === 'function'
              ? item.detail(ctx)
              : item.detail
            : undefined;
        return {
          label: item.label,
          passed,
          ...(detail ? { detail } : {}),
        };
      }),
    ];
    return buildResult(
      ctx.taskId,
      checks,
      spec.passMessage,
      spec.partialMessage,
      spec.failMessage,
      ctx.compiled
    );
  };
}
