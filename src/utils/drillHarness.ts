import {
  getCachedRustTokens,
  hasBalancedRustDelimiters,
  stripRustComments,
} from './rustLexer.ts';
import { detectForbiddenRustConcepts, stripCommentsAndPrintlnFormats } from './specGuard.ts';
import type {
  DrillVerificationHarness,
  RustExecuteResult,
  TaskSpecCheck,
} from '../types/workbench.ts';

export const HARNESS_OK_SENTINEL = '__RBW_HARNESS_OK__';
export const MAX_HARNESS_ASSERTIONS = 10;
export const MAX_HARNESS_ASSERTION_LENGTH = 180;
export const MAX_HARNESS_STDOUT_LENGTH = 1200;

export type RustHarnessVerifierExecResult =
  | {
      ok: true;
      success: boolean;
      stdout: string;
      stderr: string;
      cached?: boolean;
    }
  | {
      ok: false;
      error: string;
    };

export type RustHarnessExecFn = (
  code: string,
  timeoutMs?: number,
  priority?: 'high' | 'low',
  abortSignal?: AbortSignal
) => Promise<RustHarnessVerifierExecResult>;

const ALLOWED_ASSERTION_PREFIX_RE = /^(?:assert|assert_eq|assert_ne)!\s*\(([\s\S]+)\)\s*;?$/;

const DISALLOWED_HARNESS_TOKENS_RE =
  /\b(?:unsafe|extern|macro_rules|include|include_str|include_bytes|env|option_env|std|core|alloc|process|command|fs|net|thread|panic|unreachable|unimplemented|todo|return|fn|struct|enum|trait|impl|mod|use|static|const|type|where|pub|crate|super|self|Self|async|await|loop|while|for|match|if|else)\b|#!\[|#\[/;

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
 * Validates and normalizes candidate Rust assertion statements for a drill harness.
 * Allows ONLY single-statement `assert!(...)`, `assert_eq!(...)`, or `assert_ne!(...)`
 * expressions with balanced delimiters, zero blocks/closures/semicolons inside args,
 * zero system/unsafe tokens, and zero curriculum-forbidden constructs.
 */
export function validateRustAssertions(raw: unknown): {
  valid: boolean;
  assertions: string[];
  rejected: string[];
} {
  if (!Array.isArray(raw)) {
    return { valid: false, assertions: [], rejected: ['rustAssertions must be an array'] };
  }

  const assertions: string[] = [];
  const rejected: string[] = [];

  for (const item of raw.slice(0, MAX_HARNESS_ASSERTIONS)) {
    if (typeof item !== 'string') {
      rejected.push('non-string assertion');
      continue;
    }
    const trimmed = item.trim();
    if (!trimmed) continue;

    if (trimmed.length > MAX_HARNESS_ASSERTION_LENGTH) {
      rejected.push(`assertion exceeds ${MAX_HARNESS_ASSERTION_LENGTH} chars`);
      continue;
    }
    if (/[\r\n\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/.test(trimmed)) {
      rejected.push('assertion must be a single line');
      continue;
    }

    const prefixMatch = ALLOWED_ASSERTION_PREFIX_RE.exec(trimmed);
    if (!prefixMatch) {
      rejected.push(`disallowed statement form: ${trimmed.slice(0, 60)}`);
      continue;
    }

    const argsText = prefixMatch[1].trim();
    if (!argsText) {
      rejected.push('empty assertion arguments');
      continue;
    }

    const normalized = trimmed.endsWith(';') ? trimmed : `${trimmed};`;
    if (!hasBalancedRustDelimiters(normalized)) {
      rejected.push('unbalanced delimiters in assertion');
      continue;
    }

    // Ensure there is only ONE top-level macro invocation (no trailing code after closing `)`)
    const tokens = getCachedRustTokens(normalized);
    let parenDepth = 0;
    let bracketDepth = 0;
    let sawOpenParen = false;
    let closedTopLevel = false;
    let hasDisallowedStructure = false;

    for (const tok of tokens) {
      if (tok.type === 'comment' || tok.type === 'string') {
        hasDisallowedStructure = true;
        break;
      }
      if (tok.type === 'char') {
        if (closedTopLevel) {
          hasDisallowedStructure = true;
          break;
        }
        continue;
      }
      for (const ch of tok.value) {
        if (closedTopLevel) {
          if (ch !== ';' && !/\s/.test(ch)) {
            hasDisallowedStructure = true;
            break;
          }
          continue;
        }
        if (ch === '(') {
          parenDepth += 1;
          sawOpenParen = true;
        } else if (ch === ')') {
          parenDepth -= 1;
          if (parenDepth < 0) {
            hasDisallowedStructure = true;
            break;
          }
          if (sawOpenParen && parenDepth === 0) {
            closedTopLevel = true;
          }
        } else if (ch === '[') {
          bracketDepth += 1;
        } else if (ch === ']') {
          bracketDepth -= 1;
          if (bracketDepth < 0) {
            hasDisallowedStructure = true;
            break;
          }
        } else if (ch === '{' || ch === '}') {
          hasDisallowedStructure = true;
          break;
        } else if (ch === ';' && bracketDepth === 0) {
          hasDisallowedStructure = true;
          break;
        }
      }
      if (hasDisallowedStructure) break;
    }

    if (
      hasDisallowedStructure ||
      !sawOpenParen ||
      parenDepth !== 0 ||
      bracketDepth !== 0 ||
      !closedTopLevel
    ) {
      rejected.push(`unsafe structure in assertion: ${trimmed.slice(0, 60)}`);
      continue;
    }

    // Reject disallowed keywords / paths / attributes outside char literals
    const strippedForKeywordCheck = stripRustComments(argsText).replace(
      /'(?:\\u\{[0-9a-fA-F_]{1,6}\}|\\x[0-9a-fA-F]{2}|\\.|[^'\\\n])'/g,
      '__CHAR__'
    );
    if (DISALLOWED_HARNESS_TOKENS_RE.test(strippedForKeywordCheck)) {
      rejected.push(`disallowed keyword or path in assertion: ${trimmed.slice(0, 60)}`);
      continue;
    }

    // Reject any `::` path other than safe primitive numeric associated items (`f32::`, `f64::`, `u8::`, etc.)
    const pathMatches = [...strippedForKeywordCheck.matchAll(/\b([a-zA-Z_][a-zA-Z0-9_]*)\s*::/g)];
    const allowedPathPrefixes = new Set([
      'f32',
      'f64',
      'u8',
      'u16',
      'u32',
      'u64',
      'u128',
      'usize',
      'i8',
      'i16',
      'i32',
      'i64',
      'i128',
      'isize',
      'char',
      'bool',
    ]);
    if (pathMatches.some((m) => !allowedPathPrefixes.has(m[1]))) {
      rejected.push(`disallowed path qualifier in assertion: ${trimmed.slice(0, 60)}`);
      continue;
    }

    const forbidden = detectForbiddenRustConcepts(`fn main() { ${normalized} }`);
    if (forbidden.length > 0) {
      rejected.push(
        `forbidden syntax (${forbidden.map((f) => f.concept).join(', ')}) in assertion`
      );
      continue;
    }

    assertions.push(normalized);
  }

  return {
    valid: rejected.length === 0,
    assertions,
    rejected,
  };
}

/**
 * Checks whether comment/string-stripped learner code contains an early `return`
 * statement that could bypass trailing harness assertions inside `fn main()`.
 */
export function hasEarlyReturnInCode(code: string): boolean {
  const cleaned = stripCommentsAndPrintlnFormats(code);
  return /\breturn\b/.test(cleaned);
}

/**
 * Finds the exact character offset of `fn main()`'s closing `}` using the Rust lexer
 * (immune to comments, strings, raw strings, and char literals) and injects the
 * validated assertions + completion sentinel immediately before that `}`.
 */
export function injectHarnessIntoFnMain(
  code: string,
  assertions: readonly string[]
): { ok: boolean; instrumentedCode?: string; reason?: string } {
  if (hasEarlyReturnInCode(code)) {
    return {
      ok: false,
      reason: 'Remove early `return` from `fn main()` so all drill invariants execute.',
    };
  }

  // Build a length-preserving masked code string where comments, strings, and char literals
  // are replaced with spaces so character offsets match `code` 1:1 while ignoring braces inside literals/comments.
  const tokens = getCachedRustTokens(code);
  const maskedCode = tokens
    .map((tok) =>
      tok.type === 'comment' || tok.type === 'string' || tok.type === 'char'
        ? ' '.repeat(tok.value.length)
        : tok.value
    )
    .join('');

  const mainSigMatch = /\bfn\s+main\s*\(/.exec(maskedCode);
  if (!mainSigMatch) {
    return { ok: false, reason: 'Could not locate `fn main() { ... }` block to verify invariants.' };
  }

  let cursor = mainSigMatch.index + mainSigMatch[0].length;
  let parenDepth = 1;
  while (cursor < maskedCode.length && parenDepth > 0) {
    const ch = maskedCode[cursor];
    if (ch === '(') parenDepth += 1;
    else if (ch === ')') parenDepth -= 1;
    cursor += 1;
  }
  if (parenDepth !== 0) {
    return { ok: false, reason: 'Unbalanced parentheses in `fn main()` signature.' };
  }

  let openBraceOffset = -1;
  while (cursor < maskedCode.length) {
    const ch = maskedCode[cursor];
    if (ch === '{') {
      openBraceOffset = cursor;
      break;
    }
    if (ch === ';') break;
    cursor += 1;
  }

  if (openBraceOffset === -1) {
    return { ok: false, reason: 'Could not locate `fn main() { ... }` block to verify invariants.' };
  }

  let braceDepth = 0;
  let mainCloseBraceOffset = -1;
  for (let idx = openBraceOffset; idx < maskedCode.length; idx++) {
    const ch = maskedCode[idx];
    if (ch === '{') {
      braceDepth += 1;
    } else if (ch === '}') {
      braceDepth -= 1;
      if (braceDepth === 0) {
        mainCloseBraceOffset = idx;
        break;
      }
    }
  }

  if (mainCloseBraceOffset === -1) {
    return { ok: false, reason: 'Unbalanced braces in `fn main()`.' };
  }

  const injectedBlock = [
    '',
    '    // __RBW_COMPILER_HARNESS__',
    ...assertions.map((stmt) => `    ${stmt}`),
    `    println!("${HARNESS_OK_SENTINEL}");`,
    '',
  ].join('\n');

  const instrumentedCode =
    code.slice(0, mainCloseBraceOffset) + injectedBlock + code.slice(mainCloseBraceOffset);

  return { ok: true, instrumentedCode };
}

/**
 * Extracts a concise, learner-friendly reason from rustc stderr when an injected
 * assertion fails at compile-time (missing binding / wrong static type) or runtime (assertion panic).
 */
export function formatHarnessFailureDetail(stderr: string): string {
  const clean = stderr.trim();
  if (!clean) return 'One or more compiler-checked drill invariants did not pass.';

  const notFound = clean.match(/cannot find value `([^`]+)` in this scope/);
  if (notFound) {
    return `Missing required binding \`${notFound[1]}\` in \`fn main()\` scope.`;
  }

  const mismatch = clean.match(
    /mismatched types[\s\S]{0,240}?expected `([^`]+)`, found `([^`]+)`/
  );
  if (mismatch) {
    return `Type invariant mismatch: expected \`${mismatch[1]}\`, found \`${mismatch[2]}\`.`;
  }

  const assertEqPanic = clean.match(
    /assertion `left == right` failed[\s\S]{0,160}?left:\s*([^\n]+)\n\s*right:\s*([^\n]+)/
  );
  if (assertEqPanic) {
    return `Assertion failed: got ${assertEqPanic[1].trim()}, expected ${assertEqPanic[2].trim()}.`;
  }

  const assertNePanic = clean.match(
    /assertion `left != right` failed[\s\S]{0,160}?left:\s*([^\n]+)\n\s*right:\s*([^\n]+)/
  );
  if (assertNePanic) {
    return `Inequality assertion failed: both sides evaluated to ${assertNePanic[1].trim()}.`;
  }

  const assertFail = clean.match(/assertion failed:\s*([^\n]+)/);
  if (assertFail) {
    return `Assertion failed: \`${assertFail[1].trim()}\`.`;
  }

  const firstErrorLine = clean
    .split('\n')
    .find((line) => /^\s*error(?:\[E\d{4}\])?:/i.test(line));
  if (firstErrorLine) {
    return firstErrorLine.trim().slice(0, 180);
  }

  return 'One or more rustc assertion invariants failed on your solution.';
}

export interface EvaluateDrillHarnessResult {
  passed: boolean;
  checks: TaskSpecCheck[];
  harnessCompilerFailed: boolean;
  harnessErrorSummary?: string;
}

/**
 * Evaluates a learner's compiling drill submission against a server-trusted
 * `DrillVerificationHarness` using real `rustc` assertion execution.
 */
export async function evaluateDrillWithRustcHarness(params: {
  code: string;
  baseResult: RustExecuteResult;
  harness: DrillVerificationHarness;
  verifyExec: RustHarnessExecFn;
  timeoutMs?: number;
  abortSignal?: AbortSignal;
}): Promise<EvaluateDrillHarnessResult> {
  const { code, baseResult, harness, verifyExec, timeoutMs = 8_000, abortSignal } = params;
  const checks: TaskSpecCheck[] = [];
  const cleanedCode = stripCommentsAndPrintlnFormats(code);

  // 1. Structural constraint: forbidMut
  if (harness.forbidMut) {
    const usesMut = /\bmut\b/.test(cleanedCode);
    checks.push({
      label: 'Avoids `mut` (uses shadowing / immutable bindings only)',
      passed: !usesMut,
      ...(usesMut
        ? { detail: 'Remove `mut` and use shadowing (`let`) or immutable bindings instead.' }
        : {}),
    });
  }

  // 2. Structural constraint: requireExplicitCast
  if (harness.requireExplicitCast) {
    const usesCast = /\bas\s+(?:u8|u16|u32|u64|u128|usize|i8|i16|i32|i64|i128|isize|f32|f64|char|bool)\b/.test(
      cleanedCode
    );
    checks.push({
      label: 'Uses an explicit `as` type cast',
      passed: usesCast,
      ...(!usesCast
        ? { detail: 'Include an explicit `as <type>` cast expression rather than hardcoding the result.' }
        : {}),
    });
  }

  // 3. Exact normalized stdout check
  if (typeof harness.expectedStdout === 'string' && harness.expectedStdout.trim().length > 0) {
    const actualNorm = normalizeStdoutForHarness(baseResult.stdout);
    const expectedNorm = normalizeStdoutForHarness(harness.expectedStdout);
    const stdoutMatches = actualNorm === expectedNorm;
    checks.push({
      label: `Prints exact expected output (${expectedNorm.replace(/\n/g, ' ↵ ').slice(0, 64)})`,
      passed: stdoutMatches,
      ...(!stdoutMatches
        ? {
            detail: actualNorm
              ? `Got "${actualNorm.replace(/\n/g, ' ↵ ').slice(0, 80)}", expected "${expectedNorm
                  .replace(/\n/g, ' ↵ ')
                  .slice(0, 80)}".`
              : `No stdout printed; expected "${expectedNorm.replace(/\n/g, ' ↵ ').slice(0, 80)}".`,
          }
        : {}),
    });
  }

  // 4. Real rustc assertion harness execution
  let harnessCompilerFailed = false;
  let harnessErrorSummary: string | undefined;

  const validated = validateRustAssertions(harness.rustAssertions ?? []);
  if (validated.assertions.length > 0) {
    const injected = injectHarnessIntoFnMain(code, validated.assertions);
    if (!injected.ok || !injected.instrumentedCode) {
      harnessCompilerFailed = true;
      harnessErrorSummary = injected.reason;
      checks.push({
        label: `Passes all ${validated.assertions.length} rustc binding & type invariants`,
        passed: false,
        detail: injected.reason,
      });
    } else {
      const exec = await verifyExec(injected.instrumentedCode, timeoutMs, 'high', abortSignal);
      const sentinelReached = exec.ok && exec.success && exec.stdout.includes(HARNESS_OK_SENTINEL);
      if (!exec.ok) {
        harnessCompilerFailed = true;
        harnessErrorSummary = exec.error || 'Compiler harness service unavailable.';
        checks.push({
          label: `Passes all ${validated.assertions.length} rustc binding & type invariants`,
          passed: false,
          detail: harnessErrorSummary,
        });
      } else if (!sentinelReached) {
        harnessCompilerFailed = true;
        harnessErrorSummary = formatHarnessFailureDetail(exec.stderr);
        checks.push({
          label: `Passes all ${validated.assertions.length} rustc binding & type invariants`,
          passed: false,
          detail: harnessErrorSummary,
        });
      } else {
        checks.push({
          label: `Passes all ${validated.assertions.length} rustc binding & type invariants`,
          passed: true,
        });
      }
    }
  }

  const passed = checks.length > 0 && checks.every((c) => c.passed);
  return {
    passed,
    checks,
    harnessCompilerFailed,
    harnessErrorSummary,
  };
}
