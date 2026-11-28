import type { RustExecuteResult, TaskVerificationResult } from '../types/workbench.ts';
import { detectForbiddenRustConcepts, stripRustComments } from './specGuard.ts';
import type { MiniTaskVerifierContext, MiniTaskVerifierFn } from './verifiers/helpers.ts';
import { SCALAR_TASK_VERIFIERS } from './verifiers/scalarVerifiers.ts';
import { COMPOUND_TASK_VERIFIERS } from './verifiers/compoundVerifiers.ts';
import { OPERATOR_TASK_VERIFIERS } from './verifiers/operatorVerifiers.ts';
import { IEEE754_TASK_VERIFIERS } from './verifiers/ieee754Verifiers.ts';

export type { MiniTaskVerifierContext, MiniTaskVerifierFn };

const CUSTOM_TASK_VERIFIERS = new Map<string, MiniTaskVerifierFn>();

/**
 * Single source of truth for all built-in deterministic mini-task verifiers.
 * Adding a new built-in verifier key here automatically updates BUILT_IN_TASK_VERIFIER_IDS,
 * hasMiniTaskVerifier(), and curriculum integrity validation.
 */
export const BUILT_IN_TASK_VERIFIERS: Record<string, MiniTaskVerifierFn> = {
  ...SCALAR_TASK_VERIFIERS,
  ...COMPOUND_TASK_VERIFIERS,
  ...OPERATOR_TASK_VERIFIERS,
  ...IEEE754_TASK_VERIFIERS,
};

export const BUILT_IN_TASK_VERIFIER_IDS: readonly string[] = Object.keys(BUILT_IN_TASK_VERIFIERS);

/**
 * Registers a deterministic verifier for a newly added or custom mini-task ID
 * without having to edit BUILT_IN_TASK_VERIFIERS directly.
 */
export function registerMiniTaskVerifier(taskId: string, verifier: MiniTaskVerifierFn): void {
  CUSTOM_TASK_VERIFIERS.set(taskId, verifier);
}

/**
 * Unregisters a previously registered custom mini-task verifier (primarily useful in tests).
 */
export function unregisterMiniTaskVerifier(taskId: string): boolean {
  return CUSTOM_TASK_VERIFIERS.delete(taskId);
}

/**
 * Returns true if a built-in or registered custom verifier exists for `taskId`.
 */
export function hasMiniTaskVerifier(taskId: string): boolean {
  return (
    CUSTOM_TASK_VERIFIERS.has(taskId) ||
    Object.prototype.hasOwnProperty.call(BUILT_IN_TASK_VERIFIERS, taskId)
  );
}

/**
 * Returns every registered built-in + custom task verifier ID for automated curriculum integrity checks.
 */
export function getRegisteredMiniTaskVerifierIds(): string[] {
  return [...new Set([...Object.keys(BUILT_IN_TASK_VERIFIERS), ...CUSTOM_TASK_VERIFIERS.keys()])];
}

/**
 * Deterministic specification verifier for all guided progressive mini-tasks across the curriculum.
 * Verifies EVERY requirement stated in each step's problem specification against comment-stripped
 * Rust source + real rustc stdout, and returns an itemized pass/fail checklist.
 */
export function verifyMiniTask(
  taskId: string,
  code: string,
  result: RustExecuteResult
): TaskVerificationResult | null {
  if (result.error) return null;

  const cleanCode = stripRustComments(code);
  const out = result.stdout;
  const compiled = result.success;

  const violations = detectForbiddenRustConcepts(code);
  if (violations.length > 0) {
    return {
      taskId,
      status: 'partial',
      message: `Stay inside the approved beginner syntax (avoid ${violations[0].concept}).`,
      checks: [
        { label: 'Compiles cleanly with rustc', passed: compiled },
        {
          label: 'Uses only approved beginner syntax',
          passed: false,
          detail: `Found forbidden concept: ${violations[0].concept}`,
        },
      ],
    };
  }

  const verifier =
    CUSTOM_TASK_VERIFIERS.get(taskId) ??
    (Object.prototype.hasOwnProperty.call(BUILT_IN_TASK_VERIFIERS, taskId)
      ? BUILT_IN_TASK_VERIFIERS[taskId]
      : undefined);

  if (!verifier) return null;

  return verifier({
    taskId,
    code,
    cleanCode,
    stdout: out,
    stderr: result.stderr,
    compiled,
    result,
  });
}
