/**
 * Automated Test Suite & Dependency Hygiene Audit (`scripts/doctor/testSuiteAudit.ts`).
 *
 * Permanent Doctor Check [16] enforcing 3 positive structural invariants:
 *  1. Positive Unused Dependency Guard — every dependency/devDependency in `package.json`
 *     (excluding `@types/*` and `typescript`) must be actively referenced in the repo.
 *  2. Ratcheting Test File Size Ceiling (`MAX_TEST_FILE_LINES = 600`) — no new test file
 *     may exceed 600 lines, and `LEGACY_OVERSIZED_TEST_ALLOWLIST` must shrink monotonically
 *     to zero as legacy files are split.
 *  3. Stale Test Reference Guard — blocks stale `GEMINI_API_KEY` references and obsolete
 *     cloud-AI route hits outside explicit 404/negative-route contract assertions.
 */
import { createRepoSnapshot, type RepoSnapshot } from './repoSnapshot.ts';

export const MAX_TEST_FILE_LINES = 600;

/**
 * Legacy allowlist of pre-existing `> 600`-line test files.
 * Ratcheted to ZERO in Phase T3: every test file in the repository MUST stay
 * strictly `<= MAX_TEST_FILE_LINES` (600 lines) with zero exemptions.
 */
export const LEGACY_OVERSIZED_TEST_ALLOWLIST: ReadonlySet<string> = new Set();

const SOURCE_SCAN_DIRS = ['src', 'server', 'worker', 'scripts', 'shared'] as const;
const TEST_SCAN_DIRS = ['src', 'server', 'worker', 'scripts'] as const;
const ROOT_SCAN_FILES = ['server.ts', 'vite.config.ts', 'index.html', 'wrangler.jsonc'] as const;
const NON_TEST_SOURCE_EXTS = ['.ts', '.tsx', '.mjs', '.js', '.css'] as const;
const TEST_EXTS = ['.ts', '.tsx', '.mjs'] as const;

const STALE_ROUTE_RE = /\/api\/(?:tutor|mentor|camp|telemetry|problem-bank)(?:[/"'`?#\s]|$)/g;
const STALE_ENV_KEY = 'GEMINI_API_KEY';
const SELF_AUDIT_TEST = 'scripts/doctor/testSuiteAudit.test.ts';

export interface TestSuiteAuditOptions {
  allowlist?: ReadonlySet<string>;
  maxTestFileLines?: number;
  snapshot?: RepoSnapshot;
}

export interface TestSuiteAuditResult {
  issues: string[];
  testFileCount: number;
  dependencyCount: number;
  oversizedLegacyCount: number;
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function isDependencyReferenced(pkgName: string, sourceCorpus: string, scriptsCorpus: string): boolean {
  const escaped = escapeRegex(pkgName);
  const specifierRe = new RegExp(
    `(?:from\\s+|import\\s*\\(\\s*|import\\s+|require\\s*\\(\\s*|@import\\s+)['"]${escaped}(?:/[^'"]*)?['"]`
  );
  if (specifierRe.test(sourceCorpus)) return true;

  const nodeModulesRe = new RegExp(`node_modules/${escaped}(?:['"/]|$)`);
  if (nodeModulesRe.test(sourceCorpus)) return true;

  const scriptTokenRe = new RegExp(`(?:^|[\\s'";&|])(?:\\.\\/)?(?:node_modules/\\.bin/)?${escaped}(?:$|[\\s'";&|])`);
  if (scriptTokenRe.test(scriptsCorpus)) return true;

  return false;
}

function auditUnusedDependencies(snapshot: RepoSnapshot): { issues: string[]; checkedCount: number } {
  const pkgFile = snapshot.getFile('package.json');
  if (!pkgFile) {
    return { issues: ['package.json not found when auditing dependencies.'], checkedCount: 0 };
  }

  const pkg = JSON.parse(pkgFile.content) as {
    dependencies?: Record<string, string>;
    devDependencies?: Record<string, string>;
    scripts?: Record<string, string>;
  };

  const allDeps = new Set([
    ...Object.keys(pkg.dependencies ?? {}),
    ...Object.keys(pkg.devDependencies ?? {}),
  ]);

  const toCheck = [...allDeps]
    .filter((dep) => !dep.startsWith('@types/') && dep !== 'typescript')
    .sort((a, b) => a.localeCompare(b));

  const sourceRels = [
    ...snapshot.getRelPaths({
      dirs: SOURCE_SCAN_DIRS,
      exts: NON_TEST_SOURCE_EXTS,
      includeTests: false,
    }),
    ...ROOT_SCAN_FILES.filter((rel) => snapshot.hasFile(rel)),
  ];

  const sourceCorpus = sourceRels
    .map((relPath) => {
      if (relPath.endsWith('.html') || relPath.endsWith('.jsonc')) {
        return snapshot.getFile(relPath)?.content ?? '';
      }
      return snapshot.getStrippedContent(relPath) ?? '';
    })
    .join('\n');
  const scriptsCorpus = Object.values(pkg.scripts ?? {}).join('\n');

  const issues: string[] = [];
  for (const dep of toCheck) {
    if (!isDependencyReferenced(dep, sourceCorpus, scriptsCorpus)) {
      issues.push(
        `Unused dependency: "${dep}" is declared in package.json but is not actively referenced in src/, server/, worker/, scripts/, shared/, root config files, or package.json scripts.`
      );
    }
  }

  return { issues, checkedCount: toCheck.length };
}

function extractTestBlock(lines: readonly string[], targetLineIndex: number): string {
  let start = 0;
  for (let i = targetLineIndex; i >= 0; i--) {
    if (/^\s*test\s*\(/.test(lines[i])) {
      start = i;
      break;
    }
  }
  let end = lines.length;
  for (let i = targetLineIndex + 1; i < lines.length; i++) {
    if (/^\s*test\s*\(/.test(lines[i])) {
      end = i;
      break;
    }
  }
  return lines.slice(start, end).join('\n');
}

function isNegative404ContractBlock(block: string): boolean {
  const mentions404 = /\b404\b/.test(block);
  const assertsMissing =
    /not[\s_-]*found/i.test(block) ||
    /status\s*,\s*404|status\s*===?\s*404|toBe\(\s*404\s*\)/i.test(block);
  return mentions404 && assertsMissing;
}

function auditStaleTestReferences(snapshot: RepoSnapshot, testFiles: string[]): string[] {
  const issues: string[] = [];

  for (const relPath of testFiles) {
    if (relPath === SELF_AUDIT_TEST) continue;
    const file = snapshot.getFile(relPath);
    if (!file) continue;
    const lines = file.lines;

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (line.includes(STALE_ENV_KEY)) {
        issues.push(
          `Stale test reference: ${relPath}:${i + 1} still references "${STALE_ENV_KEY}". Replace with a generic secret fixture name.`
        );
      }

      STALE_ROUTE_RE.lastIndex = 0;
      const routeMatch = STALE_ROUTE_RE.exec(line);
      if (routeMatch) {
        const block = extractTestBlock(lines, i);
        if (!isNegative404ContractBlock(block)) {
          issues.push(
            `Stale route reference: ${relPath}:${i + 1} hits obsolete route "${routeMatch[0].replace(/[/"'`?#\s]+$/, '')}" outside an explicit 404 negative-route contract test.`
          );
        }
      }
      STALE_ROUTE_RE.lastIndex = 0;
    }
  }

  return issues;
}

function auditTestFileSizeCeiling(
  snapshot: RepoSnapshot,
  testFiles: string[],
  allowlist: ReadonlySet<string>,
  maxLines: number
): string[] {
  const issues: string[] = [];
  const lineCounts = new Map<string, number>();

  for (const relPath of testFiles) {
    const file = snapshot.getFile(relPath);
    if (!file) continue;
    const lineCount = file.lines.length;
    lineCounts.set(relPath, lineCount);
    if (lineCount > maxLines && !allowlist.has(relPath)) {
      issues.push(
        `Oversized test file: ${relPath} has ${lineCount} lines (ceiling: ${maxLines}). Split it into domain-scoped test files.`
      );
    }
  }

  for (const legacyPath of allowlist) {
    const lineCount = lineCounts.get(legacyPath);
    if (lineCount === undefined) {
      issues.push(
        `Stale test allowlist entry: "${legacyPath}" no longer exists. Remove it from LEGACY_OVERSIZED_TEST_ALLOWLIST.`
      );
    } else if (lineCount <= maxLines) {
      issues.push(
        `Ratchet win ready: "${legacyPath}" is now ${lineCount} lines (<= ${maxLines}). Remove it from LEGACY_OVERSIZED_TEST_ALLOWLIST.`
      );
    }
  }

  return issues;
}

/**
 * Runs all 3 permanent test-suite & dependency hygiene invariants for Doctor Check [16].
 */
export function runTestSuiteAudit(
  rootDir: string,
  options: TestSuiteAuditOptions = {}
): TestSuiteAuditResult {
  const snap = options.snapshot ?? createRepoSnapshot(rootDir);
  const allowlist = options.allowlist ?? LEGACY_OVERSIZED_TEST_ALLOWLIST;
  const maxLines = options.maxTestFileLines ?? MAX_TEST_FILE_LINES;
  const testFiles = snap.getRelPaths({
    dirs: TEST_SCAN_DIRS,
    exts: TEST_EXTS,
    onlyTests: true,
  });

  const depResult = auditUnusedDependencies(snap);
  const sizeIssues = auditTestFileSizeCeiling(snap, testFiles, allowlist, maxLines);
  const staleIssues = auditStaleTestReferences(snap, testFiles);

  return {
    issues: [...depResult.issues, ...sizeIssues, ...staleIssues],
    testFileCount: testFiles.length,
    dependencyCount: depResult.checkedCount,
    oversizedLegacyCount: allowlist.size,
  };
}
