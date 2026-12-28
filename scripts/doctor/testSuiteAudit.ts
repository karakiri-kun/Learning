/**
 * Automated Test Suite & Dependency Hygiene Audit (`scripts/doctor/testSuiteAudit.ts`).
 *
 * Permanent Doctor Check [16] enforcing 5 positive structural invariants:
 *  1. Positive Unused Dependency Guard — every dependency/devDependency in `package.json`
 *     (excluding `@types/*` and `typescript`) must be actively referenced in the repo.
 *  2. Ratcheting Test File Size Ceiling (`MAX_TEST_FILE_LINES = 600`) — no new test file
 *     may exceed 600 lines, and `LEGACY_OVERSIZED_TEST_ALLOWLIST` must shrink monotonically
 *     to zero as legacy files are split.
 *  3. Stale Test Reference Guard — blocks stale `GEMINI_API_KEY` references and obsolete
 *     cloud-AI route hits outside explicit 404/negative-route contract assertions.
 *  4. 1-to-1 Standard-to-Test Alignment (`STANDARD_TEST_COVERAGE_MANIFEST`) — every
 *     `docs/*_STANDARD.md` must map to existing automated test file(s) on disk.
 *  5. Zero-Bypass Test Integrity — permanently 0 `.skip`, `.only`, `.todo`, and
 *     assertion-free test files across all discovered tests.
 */
import { createRepoSnapshot, type RepoSnapshot } from './repoSnapshot.ts';

export const MAX_TEST_FILE_LINES = 600;

/**
 * Legacy allowlist of pre-existing `> 600`-line test files.
 * Ratcheted to ZERO in Phase T3: every test file in the repository MUST stay
 * strictly `<= MAX_TEST_FILE_LINES` (600 lines) with zero exemptions.
 */
export const LEGACY_OVERSIZED_TEST_ALLOWLIST: ReadonlySet<string> = new Set();

export const STANDARD_TEST_COVERAGE_MANIFEST: Readonly<Record<string, readonly string[]>> = {
  'docs/DESIGN_STANDARD.md': [
    'scripts/doctor/productDesignAudit.test.ts',
    'src/components/math/CourseTopicsBentoGrid.test.tsx',
    'src/utils/courseEnrollment.test.ts',
  ],
  'docs/STYLING_STANDARD.md': ['scripts/doctor/stylingAudit.test.ts'],
  'docs/LAYOUT_STANDARD.md': [
    'scripts/doctor/productDesignAudit.test.ts',
    'src/components/math/CourseTopicsBentoGrid.test.tsx',
  ],
  'docs/PLATFORM_RUNTIME_STANDARD.md': [
    'scripts/doctor/platformRuntimeAudit.test.ts',
    'worker/worker.test.ts',
  ],
  'docs/CODE_ARCHITECTURE_STANDARD.md': [
    'src/utils/architectureBoundaries.test.ts',
    'scripts/doctor/circularDependencyAudit.test.ts',
    'scripts/doctor/runtimeStabilityAudit.test.ts',
  ],
  'docs/TESTING_STANDARD.md': [
    'scripts/doctor/testSuiteAudit.test.ts',
    'scripts/run-tests.test.mjs',
  ],
  'docs/SECURITY_STANDARD.md': [
    'scripts/doctor/securityGuards.test.ts',
    'src/utils/storage/supabaseRlsMigrations.test.ts',
  ],
  'docs/DEVELOPMENT_STANDARD.md': [
    'scripts/doctor/docsStandardAudit.test.ts',
    'scripts/doctor/gitHygieneAudit.test.ts',
  ],
};

const SOURCE_SCAN_DIRS = ['src', 'server', 'worker', 'scripts', 'shared'] as const;
const TEST_SCAN_DIRS = ['src', 'server', 'worker', 'shared', 'scripts'] as const;
const ROOT_SCAN_FILES = ['server.ts', 'vite.config.ts', 'index.html', 'wrangler.jsonc'] as const;
const NON_TEST_SOURCE_EXTS = ['.ts', '.tsx', '.mjs', '.js', '.css'] as const;
const TEST_EXTS = ['.ts', '.tsx', '.mjs'] as const;

const STALE_ROUTE_RE = /\/api\/(?:tutor|mentor|camp|telemetry|problem-bank)(?:[/"'`?#\s]|$)/g;
const STALE_ENV_KEY = 'GEMINI_API_KEY';
const SELF_AUDIT_TEST = 'scripts/doctor/testSuiteAudit.test.ts';
const SKIP_BYPASS_RE = /(?:\b(?:test|it|describe)\s*\.\s*skip\s*\(|\{\s*[^}]*\bskip\s*:\s*true\b)/;
const ONLY_BYPASS_RE = /(?:\b(?:test|it|describe)\s*\.\s*only\s*\(|\{\s*[^}]*\bonly\s*:\s*true\b)/;
const TODO_BYPASS_RE = /(?:\b(?:test|it|describe)\s*\.\s*todo\s*\(|\{\s*[^}]*\btodo\s*:\s*true\b)/;
const DOCTOR_UTILITY_TEST_ALLOWLIST: ReadonlySet<string> = new Set([
  'scripts/doctor/repoSnapshot.test.ts',
]);
const NEGATIVE_PROOF_ASSERTION_RE =
  /(?:\bissues\s*\.\s*some\s*\(|\bissues\s*\.\s*length\s*(?:>|>=|!==?)|assert\s*\.\s*equal\s*\([^,]*\bissues\s*\.\s*length\s*,\s*[1-9]|assert\s*\.\s*match\s*\([^)]*\bissues\b|assert\s*\.\s*throws\s*\(|assert\s*\.\s*equal\s*\([^,]*\.ok\s*,\s*false\b|\bviolationCount\b|\bfailed\b)/;

export interface TestSuiteAuditOptions {
  allowlist?: ReadonlySet<string>;
  maxTestFileLines?: number;
  standardTestManifest?: Readonly<Record<string, readonly string[]>>;
  snapshot?: RepoSnapshot;
}

export interface TestSuiteAuditResult {
  issues: string[];
  testFileCount: number;
  dependencyCount: number;
  oversizedLegacyCount: number;
  coveredStandardCount: number;
  bypassViolationCount: number;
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

function auditStandardTestCoverage(
  snapshot: RepoSnapshot,
  manifest: Readonly<Record<string, readonly string[]>>
): { issues: string[]; coveredStandardCount: number } {
  const issues: string[] = [];
  const discoveredStandards = snapshot
    .getRelPaths({ dir: 'docs', exts: ['.md'], shallow: true })
    .filter((rel) => /_STANDARD\.md$/.test(rel));

  let coveredStandardCount = 0;
  for (const standardDoc of discoveredStandards) {
    const mappedTests = manifest[standardDoc];
    if (!mappedTests || mappedTests.length === 0) {
      issues.push(
        `Unmapped Standard doc: "${standardDoc}" has no automated test mapping in STANDARD_TEST_COVERAGE_MANIFEST.`
      );
      continue;
    }

    let allMappedExist = true;
    for (const testRelPath of mappedTests) {
      if (!snapshot.hasFile(testRelPath)) {
        allMappedExist = false;
        issues.push(
          `Missing mapped test file: "${testRelPath}" (required by "${standardDoc}" in STANDARD_TEST_COVERAGE_MANIFEST) does not exist on disk.`
        );
      }
    }
    if (allMappedExist) coveredStandardCount += 1;
  }
  return { issues, coveredStandardCount };
}

function auditZeroBypassTestIntegrity(
  snapshot: RepoSnapshot,
  testFiles: string[]
): { issues: string[]; bypassViolationCount: number } {
  const issues: string[] = [];

  for (const relPath of testFiles) {
    if (relPath === SELF_AUDIT_TEST) continue;
    const stripped = snapshot.getStrippedContent(relPath);
    if (stripped === null) continue;

    if (SKIP_BYPASS_RE.test(stripped)) {
      issues.push(`Test bypass violation (.skip): ${relPath} contains a skipped test (.skip or { skip: true }).`);
    }
    if (ONLY_BYPASS_RE.test(stripped)) {
      issues.push(`Test bypass violation (.only): ${relPath} contains a focused test (.only or { only: true }).`);
    }
    if (TODO_BYPASS_RE.test(stripped)) {
      issues.push(`Test bypass violation (.todo): ${relPath} contains a placeholder test (.todo or { todo: true }).`);
    }
    if (!/\bassert\./.test(stripped)) {
      issues.push(`Test bypass violation (zero assertions): ${relPath} contains zero assert.* calls.`);
    }
    if (
      relPath.startsWith('scripts/doctor/') &&
      relPath.endsWith('.test.ts') &&
      !DOCTOR_UTILITY_TEST_ALLOWLIST.has(relPath) &&
      !NEGATIVE_PROOF_ASSERTION_RE.test(stripped)
    ) {
      issues.push(
        `Test bypass violation (missing negative-proof): ${relPath} has no negative-case assertion proving the Doctor guard fires on violations.`
      );
    }
  }

  return { issues, bypassViolationCount: issues.length };
}

/**
 * Runs all 5 permanent test-suite, standard-coverage & dependency hygiene invariants for Doctor Check [16].
 */
export function runTestSuiteAudit(
  rootDir: string,
  options: TestSuiteAuditOptions = {}
): TestSuiteAuditResult {
  const snap = options.snapshot ?? createRepoSnapshot(rootDir);
  const allowlist = options.allowlist ?? LEGACY_OVERSIZED_TEST_ALLOWLIST;
  const maxLines = options.maxTestFileLines ?? MAX_TEST_FILE_LINES;
  const manifest = options.standardTestManifest ?? STANDARD_TEST_COVERAGE_MANIFEST;
  const testFiles = snap.getRelPaths({
    dirs: TEST_SCAN_DIRS,
    exts: TEST_EXTS,
    onlyTests: true,
  });

  const depResult = auditUnusedDependencies(snap);
  const sizeIssues = auditTestFileSizeCeiling(snap, testFiles, allowlist, maxLines);
  const staleIssues = auditStaleTestReferences(snap, testFiles);
  const coverageResult = auditStandardTestCoverage(snap, manifest);
  const bypassResult = auditZeroBypassTestIntegrity(snap, testFiles);

  return {
    issues: [
      ...depResult.issues,
      ...sizeIssues,
      ...staleIssues,
      ...coverageResult.issues,
      ...bypassResult.issues,
    ],
    testFileCount: testFiles.length,
    dependencyCount: depResult.checkedCount,
    oversizedLegacyCount: allowlist.size,
    coveredStandardCount: coverageResult.coveredStandardCount,
    bypassViolationCount: bypassResult.bypassViolationCount,
  };
}
