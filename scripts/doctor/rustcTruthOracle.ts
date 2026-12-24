/**
 * Executable Ground-Truth `rustc` Oracle (`scripts/doctor/rustcTruthOracle.ts`).
 *
 * Compiles and executes every snippet across all 7 Rust banks with local
 * `rustc --edition 2021 --error-format=json` to verify outcomes, error codes,
 * fault lines, stdout expectations, and bug-surgery starters against ground truth.
 */
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { DEFAULT_LESSONS } from '../../src/data/curriculum.ts';
import { MASTERY_PREDICT_BANK } from '../../src/data/masteryBank.ts';
import {
  CURATED_BUG_SURGERY,
  CURATED_EXACT_RECALL,
  CURATED_EXPLAIN_WHY,
  CURATED_SPOT_FAULT,
  CURATED_VERDICT_BLITZ,
} from '../../src/data/mastery/campChallengeBank.ts';

const execFileAsync = promisify(execFile);
const COMPILE_TIMEOUT_MS = 15_000;
const RUN_TIMEOUT_MS = 5_000;
const WORKER_CONCURRENCY = 8;

export type RustcOutcome = 'compiles' | 'compile-error' | 'runtime-panic';

export interface ParsedRustcDiagnostics {
  errorCodes: string[];
  primaryLines: number[];
  allErrorSpanLines: number[];
}

export interface RustcExecutionResult {
  outcome: RustcOutcome;
  stdout: string;
  stderr: string;
  errorCodes: string[];
  primaryLines: number[];
  allErrorSpanLines: number[];
}

export interface OracleIssue {
  bank: string;
  id: string;
  message: string;
}

export interface BankSummary {
  bank: string;
  checked: number;
  failed: number;
}

export interface RustcOracleReport {
  summaries: BankSummary[];
  issues: OracleIssue[];
  totalChecked: number;
  elapsedMs: number;
}

interface RustcSpanLike {
  line_start?: unknown;
  is_primary?: unknown;
}

interface RustcMessageLike {
  level?: unknown;
  code?: { code?: unknown } | null;
  spans?: RustcSpanLike[];
  children?: RustcMessageLike[];
}

function collectSpanLinesRecursive(msg: RustcMessageLike, out: Set<number>): void {
  for (const span of Array.isArray(msg.spans) ? msg.spans : []) {
    if (typeof span?.line_start === 'number' && Number.isFinite(span.line_start)) {
      out.add(span.line_start);
    }
  }
  for (const child of Array.isArray(msg.children) ? msg.children : []) {
    collectSpanLinesRecursive(child, out);
  }
}

/**
 * Parses newline-delimited JSON emitted by `rustc --error-format=json`, collecting
 * error codes, primary span `line_start`s, and all span `line_start`s including
 * recursive `help`/`note` suggestion spans.
 */
export function parseRustcJsonDiagnostics(compileStderr: string): ParsedRustcDiagnostics {
  const errorCodes = new Set<string>();
  const primaryLines = new Set<number>();
  const allErrorSpanLines = new Set<number>();

  for (const rawLine of compileStderr.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line.startsWith('{')) continue;
    let msg: RustcMessageLike;
    try {
      msg = JSON.parse(line) as RustcMessageLike;
    } catch {
      continue;
    }
    if (msg.level !== 'error') continue;
    if (typeof msg.code?.code === 'string' && msg.code.code.length > 0) {
      errorCodes.add(msg.code.code);
    }
    for (const span of Array.isArray(msg.spans) ? msg.spans : []) {
      if (span?.is_primary === true && typeof span.line_start === 'number' && Number.isFinite(span.line_start)) {
        primaryLines.add(span.line_start);
      }
    }
    collectSpanLinesRecursive(msg, allErrorSpanLines);
  }

  return {
    errorCodes: [...errorCodes],
    primaryLines: [...primaryLines].sort((a, b) => a - b),
    allErrorSpanLines: [...allErrorSpanLines].sort((a, b) => a - b),
  };
}

function stripTrailingExplanationParen(text: string): string {
  if (!text.endsWith(')')) return text;
  let depth = 0;
  let openIdx = -1;
  for (let i = text.length - 1; i >= 0; i -= 1) {
    if (text[i] === ')') depth += 1;
    else if (text[i] === '(') {
      depth -= 1;
      if (depth === 0) {
        openIdx = i;
        break;
      }
    }
  }
  if (openIdx <= 0 || !/\s/.test(text[openIdx - 1])) return text;
  const inner = text.slice(openIdx + 1, -1).trim();
  if (inner.length === 0) return text;
  const isRustTupleLiteral =
    /^(?:true|false|-?\d+(?:\.\d+)?|'[^']*')(?:\s*,\s*(?:true|false|-?\d+(?:\.\d+)?|'[^']*'))*,?$/.test(inner);
  return isRustTupleLiteral ? text : text.slice(0, openIdx).trim();
}

/**
 * Extracts the expected stdout string from a Predict choice label, stripping
 * trailing balanced parenthetical explanations (while preserving `()` and tuples)
 * and converting `a then b` to `a\nb`.
 */
export function extractExpectedStdoutPrefix(choiceLabel: string): string | null {
  const match = choiceLabel.match(/prints:\s*(.+)$/i);
  if (!match) return null;
  const stripped = stripTrailingExplanationParen(match[1].trim());
  if (!stripped) return null;
  return /\s+then\s+/i.test(stripped)
    ? stripped.split(/\s+then\s+/i).map((p) => p.trim()).join('\n')
    : stripped;
}

const normalizeStdout = (raw: string): string => raw.replace(/\r\n/g, '\n').trim();

async function compileAndRunRust(
  tmpDir: string,
  index: number,
  code: string
): Promise<RustcExecutionResult> {
  const srcPath = path.join(tmpDir, `item_${index}.rs`);
  const exePath = path.join(tmpDir, process.platform === 'win32' ? `item_${index}.exe` : `item_${index}`);
  await fs.promises.writeFile(srcPath, code, 'utf8');

  try {
    await execFileAsync(
      'rustc',
      ['--edition', '2021', '--error-format=json', srcPath, '-o', exePath],
      { timeout: COMPILE_TIMEOUT_MS, maxBuffer: 8 * 1024 * 1024, windowsHide: true }
    );
  } catch (err) {
    const e = (err ?? {}) as { stdout?: unknown; stderr?: unknown; message?: unknown };
    const stderr = typeof e.stderr === 'string' ? e.stderr : String(e.message ?? '');
    const parsed = parseRustcJsonDiagnostics(stderr);
    return {
      outcome: 'compile-error',
      stdout: typeof e.stdout === 'string' ? normalizeStdout(e.stdout) : '',
      stderr,
      ...parsed,
    };
  }

  try {
    const { stdout, stderr } = await execFileAsync(exePath, [], {
      timeout: RUN_TIMEOUT_MS,
      maxBuffer: 4 * 1024 * 1024,
      windowsHide: true,
    });
    return { outcome: 'compiles', stdout: normalizeStdout(stdout), stderr, errorCodes: [], primaryLines: [], allErrorSpanLines: [] };
  } catch (err) {
    const e = (err ?? {}) as { stdout?: unknown; stderr?: unknown; message?: unknown };
    return {
      outcome: 'runtime-panic',
      stdout: typeof e.stdout === 'string' ? normalizeStdout(e.stdout) : '',
      stderr: typeof e.stderr === 'string' ? e.stderr : String(e.message ?? ''),
      errorCodes: [],
      primaryLines: [],
      allErrorSpanLines: [],
    };
  }
}

interface OracleTask {
  bank: string;
  id: string;
  code: string;
  validate: (res: RustcExecutionResult) => string[];
}

function outcomeMismatchMessage(expected: string, res: RustcExecutionResult): string {
  const codeSuffix = res.errorCodes.length > 0 ? ` [${res.errorCodes.join(', ')}]` : '';
  const stdoutSuffix = res.stdout ? ` stdout="${res.stdout}"` : '';
  return `expected outcome "${expected}" but rustc produced "${res.outcome}"${codeSuffix}${stdoutSuffix}`;
}

function buildOutcomeAndObservedValidator(expectedOutcome: string, observedOutput?: string) {
  return (res: RustcExecutionResult): string[] => {
    if (res.outcome !== expectedOutcome) return [outcomeMismatchMessage(expectedOutcome, res)];
    if (expectedOutcome === 'compiles' && observedOutput !== undefined) {
      const expected = normalizeStdout(observedOutput);
      if (res.stdout !== expected) return [`expected observedOutput "${expected}", but rustc printed "${res.stdout}"`];
    }
    return [];
  };
}

function buildAllOracleTasks(): OracleTask[] {
  const tasks: OracleTask[] = [];

  for (const q of MASTERY_PREDICT_BANK) {
    const label = q.choices.find((c) => c.id === q.correctChoiceId)?.label ?? '';
    tasks.push({
      bank: 'MASTERY_PREDICT_BANK',
      id: q.id,
      code: q.code,
      validate: (res) => {
        if (res.outcome !== q.expectedOutcome) return [outcomeMismatchMessage(q.expectedOutcome, res)];
        const errs: string[] = [];
        const claimedCode = label.match(/\b(E\d{4})\b/)?.[1];
        if (claimedCode && !res.errorCodes.includes(claimedCode)) {
          errs.push(`correct choice claims ${claimedCode}, rustc emitted [${res.errorCodes.join(', ') || 'none'}]`);
        }
        if (q.expectedOutcome === 'compiles') {
          const expectedStdout = extractExpectedStdoutPrefix(label);
          if (expectedStdout !== null && res.stdout !== expectedStdout) {
            errs.push(`correct choice claims stdout "${expectedStdout}", but rustc printed "${res.stdout}"`);
          }
        }
        return errs;
      },
    });
  }

  for (const c of CURATED_VERDICT_BLITZ) {
    tasks.push({
      bank: 'CURATED_VERDICT_BLITZ',
      id: c.id,
      code: c.code,
      validate: buildOutcomeAndObservedValidator(c.expectedOutcome, c.observedOutput),
    });
  }

  for (const c of CURATED_EXACT_RECALL) {
    const expected = normalizeStdout(c.expectedStdout);
    tasks.push({
      bank: 'CURATED_EXACT_RECALL',
      id: c.id,
      code: c.code,
      validate: (res) => {
        if (res.outcome !== 'compiles') return [`expected "compiles" with stdout "${expected}", got "${res.outcome}"`];
        return res.stdout === expected ? [] : [`expected stdout "${expected}", but rustc printed "${res.stdout}"`];
      },
    });
  }

  for (const c of CURATED_SPOT_FAULT) {
    tasks.push({
      bank: 'CURATED_SPOT_FAULT',
      id: c.id,
      code: c.code,
      validate: (res) => {
        if (res.outcome !== 'compile-error') return [`expected "compile-error" on faultLine ${c.faultLine}, got "${res.outcome}"`];
        const errs: string[] = [];
        if (!res.allErrorSpanLines.includes(c.faultLine)) {
          errs.push(`faultLine ${c.faultLine} not in rustc span lines [${res.allErrorSpanLines.join(', ') || 'none'}]`);
        }
        if (c.errorCode && /^E\d{4}$/.test(c.errorCode) && !res.errorCodes.includes(c.errorCode)) {
          errs.push(`expected errorCode ${c.errorCode}, rustc emitted [${res.errorCodes.join(', ') || 'none'}]`);
        }
        return errs;
      },
    });
  }

  for (const c of CURATED_EXPLAIN_WHY) {
    tasks.push({
      bank: 'CURATED_EXPLAIN_WHY',
      id: c.id,
      code: c.code,
      validate: buildOutcomeAndObservedValidator(c.expectedOutcome, c.observedOutput),
    });
  }

  for (const d of CURATED_BUG_SURGERY) {
    const expected = d.drill.verificationHarness?.expectedStdout;
    tasks.push({
      bank: 'CURATED_BUG_SURGERY',
      id: d.id,
      code: d.drill.starterCode ?? '',
      validate: (res) => {
        if (!d.drill.starterCode) return ['missing starterCode on bug-surgery drill'];
        return res.outcome === 'compiles' && expected !== undefined && res.stdout === normalizeStdout(expected)
          ? [`starterCode already compiles cleanly and prints expectedStdout "${normalizeStdout(expected)}"`]
          : [];
      },
    });
  }

  for (const lesson of DEFAULT_LESSONS) {
    tasks.push({
      bank: 'DEFAULT_LESSONS',
      id: `lesson-${lesson.id}`,
      code: lesson.starterCode,
      validate: (res) =>
        res.outcome === 'compiles'
          ? []
          : [`lesson starterCode failed (${res.outcome})${res.errorCodes.length ? ` [${res.errorCodes.join(', ')}]` : ''}`],
    });
    for (const task of lesson.miniTasks ?? []) {
      if (task.level !== 'Fix the Error') continue;
      tasks.push({
        bank: 'DEFAULT_LESSONS',
        id: `lesson-${lesson.id}-${task.id}`,
        code: task.starterCode,
        validate: (res) =>
          res.outcome === 'compile-error'
            ? []
            : [`Fix the Error miniTask starterCode expected "compile-error", got "${res.outcome}"`],
      });
    }
  }

  return tasks;
}

/**
 * Compiles and validates all 7 Rust banks in parallel against the real `rustc` binary.
 */
export async function runRustcTruthOracle(): Promise<RustcOracleReport> {
  const startedAt = Date.now();
  const tasks = buildAllOracleTasks();
  const tmpDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'rustc-truth-oracle-'));
  const issues: OracleIssue[] = [];
  const counts = new Map<string, { checked: number; failed: number }>();
  for (const task of tasks) {
    if (!counts.has(task.bank)) counts.set(task.bank, { checked: 0, failed: 0 });
  }

  let cursor = 0;
  const runWorker = async () => {
    while (cursor < tasks.length) {
      const idx = cursor++;
      const task = tasks[idx];
      const res = await compileAndRunRust(tmpDir, idx, task.code);
      const taskErrors = task.validate(res);
      const stat = counts.get(task.bank)!;
      stat.checked += 1;
      if (taskErrors.length > 0) {
        stat.failed += 1;
        for (const message of taskErrors) issues.push({ bank: task.bank, id: task.id, message });
      }
    }
  };

  try {
    await Promise.all(Array.from({ length: Math.min(WORKER_CONCURRENCY, tasks.length) }, () => runWorker()));
  } finally {
    await fs.promises.rm(tmpDir, { recursive: true, force: true });
  }

  const summaries: BankSummary[] = [...counts.entries()].map(([bank, stat]) => ({ bank, ...stat }));
  return { summaries, issues, totalChecked: tasks.length, elapsedMs: Date.now() - startedAt };
}

async function main(): Promise<void> {
  const report = await runRustcTruthOracle();
  console.log('==============================================================');
  console.log(' RUSTC GROUND-TRUTH ORACLE (ALL 7 RUST BANKS)');
  console.log('==============================================================');
  for (const row of report.summaries) {
    const status = row.failed === 0 ? 'PASS' : `FAIL (${row.failed})`;
    console.log(`  ${row.bank.padEnd(24)} : ${String(row.checked).padStart(3)} snippets — ${status}`);
  }
  console.log('--------------------------------------------------------------');
  console.log(`  TOTAL                    : ${report.totalChecked} snippets in ${(report.elapsedMs / 1000).toFixed(2)}s — ${report.issues.length} issues`);
  console.log('==============================================================');

  if (report.issues.length > 0) {
    for (const issue of report.issues) console.error(`  [FAIL] ${issue.bank} :: ${issue.id} — ${issue.message}`);
    process.exit(1);
  }
}

const isDirectCli =
  typeof process.argv[1] === 'string' &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isDirectCli) {
  main().catch((err) => {
    console.error('[rustc-oracle] Fatal error:', err);
    process.exit(1);
  });
}
