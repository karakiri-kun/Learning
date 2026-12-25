import type {
  ActiveDrillContext,
  RustExecuteResult,
  TaskSpecCheck,
} from '../types/workbench.ts';
import { detectForbiddenRustConcepts, stripRustComments } from './specGuard.ts';
import { normalizeRustCacheKey } from './codeCacheKey.ts';

/**
 * Normalizes stdout for deterministic harness comparison (CRLF -> LF, trims trailing
 * spaces per line and leading/trailing blank lines).
 */
export function normalizeStdoutForHarness(stdout: string): string {
  return stdout
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((line) => line.replace(/[ \t]+$/g, ''))
    .join('\n')
    .trim();
}

/**
 * Counts top-level Rust statement terminators (`;`) while ignoring semicolons inside
 * comments, string/char literals, array repeat expressions (`[7; 4]`), and parenthesized expressions.
 */
export function countRustStatements(code: string): number {
  let cleaned = stripRustComments(code)
    .replace(/"(?:\\.|[^"\\])*"/g, '""')
    .replace(/'(?:\\u\{[0-9a-fA-F_]+\}|\\x[0-9a-fA-F]{2}|\\.|[^'\\])'/g, "''");

  // Strip balanced [...] and (...) groups so `[7; 4]` and `([i32; 3])` don't inflate counts
  let prev = '';
  while (cleaned !== prev) {
    prev = cleaned;
    cleaned = cleaned.replace(/\[[^[\]()]*\]|\([^[\]()]*\)/g, '');
  }

  return (cleaned.match(/;/g) ?? []).length;
}

/**
 * Runs fast, 0-token deterministic pre-checks on learner code for an active AI Drill
 * (`scratch-challenge` or `fix-bug`) before or alongside AI requirement grading.
 */
export function runDeterministicDrillPreChecks(params: {
  activeDrill: ActiveDrillContext;
  code: string;
  result: RustExecuteResult;
}): {
  checks: TaskSpecCheck[];
  isUnmodifiedStarter: boolean;
  allPreChecksPassed: boolean;
} {
  const { activeDrill, code, result } = params;
  const checks: TaskSpecCheck[] = [];

  const compiled = Boolean(result.success) && !result.error;
  checks.push({
    label: 'Compiles and runs cleanly with rustc',
    passed: compiled,
    detail: compiled ? undefined : 'Resolve the rustc compiler error first',
  });

  const violations = detectForbiddenRustConcepts(code);
  checks.push({
    label: 'Uses only approved beginner Rust syntax',
    passed: violations.length === 0,
    detail:
      violations.length > 0
        ? `Avoid forbidden concept: ${violations[0].concept}`
        : undefined,
  });

  const cleanCode = normalizeRustCacheKey(stripRustComments(code));
  const cleanStarter = activeDrill.starterCode
    ? normalizeRustCacheKey(stripRustComments(activeDrill.starterCode))
    : '';
  const isUnmodifiedStarter = Boolean(cleanStarter) && cleanCode === cleanStarter;

  if (activeDrill.mode === 'scratch-challenge') {
    const hasStatements = /\blet\b|\bprintln!\b/.test(cleanCode);
    const implemented = !isUnmodifiedStarter && hasStatements;
    checks.push({
      label: 'Implements solution beyond starter // TODO stub',
      passed: implemented,
      detail: isUnmodifiedStarter
        ? 'Code still matches the starter template — fill in the challenge requirements'
        : !hasStatements
          ? 'Add the required Rust variables and println! statements inside fn main()'
          : undefined,
    });
  } else if (activeDrill.mode === 'fix-bug') {
    const hasCoreBody = /\blet\b/.test(cleanCode) || /\bprintln!\b/.test(cleanCode);
    const starterStatements = countRustStatements(activeDrill.starterCode ?? '');
    const learnerStatements = countRustStatements(code);
    const deletedTooMuch =
      starterStatements >= 3 && learnerStatements < Math.max(2, starterStatements - 1);
    const genuinelyFixed = !isUnmodifiedStarter && compiled && hasCoreBody && !deletedTooMuch;
    checks.push({
      label: 'Fixes the bug while keeping the program logic intact',
      passed: genuinelyFixed,
      detail: isUnmodifiedStarter
        ? 'Starter bug has not been edited yet'
        : !compiled
          ? 'Fix the type, mutability, literal, or bounds bug so rustc compiles'
          : !hasCoreBody
            ? 'Keep the drill variables and println! statements instead of emptying fn main()'
            : deletedTooMuch
              ? 'Keep the starter statements intact instead of commenting out or deleting the failing lines'
              : undefined,
    });
  }

  const specText = `${activeDrill.explanation} ${(activeDrill.requirements ?? []).join(' ')}`;
  const expectsStdout =
    /\b(?:println!?|prints?|stdout)\b/i.test(specText) ||
    /\b(?:display|displays|show|shows)\s+(?:the|your|each|both|all|its|a)\b/i.test(specText) ||
    (/\boutput\b/i.test(specText) && !/\bcompiler\s+output\b/i.test(specText));
  if (expectsStdout) {
    const hasStdout = result.stdout.trim().length > 0;
    checks.push({
      label: 'Produces program output in stdout',
      passed: compiled && hasStdout,
      detail:
        compiled && !hasStdout
          ? 'Program ran with empty stdout — make sure you print the required result with println!'
          : undefined,
    });
  }

  return {
    checks,
    isUnmodifiedStarter,
    allPreChecksPassed: checks.every((c) => c.passed),
  };
}
