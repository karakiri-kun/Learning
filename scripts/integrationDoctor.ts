/**
 * Automated Architecture & Integration Doctor (`scripts/integrationDoctor.ts`).
 *
 * Lives strictly in `scripts/` (never in browser-safe `src/`) and permanently prevents
 * the hardest integration & architectural regressions in this repository:
 *  1. Silent CSP blocks when adding external APIs or OAuth popups (`auditExternalOriginsAgainstCsp`)
 *  2. Accidental initial-bundle bloat from static imports of heavy SDKs (`auditLazySdkQuarantine`)
 *  3. Reverse & forward client/server/shared/node boundary leaks (`auditClientServerBoundaries`)
 *  4. Non-idempotent external sync diffs (`auditIdempotentSyncAdapters`)
 *  5. God-file regressions via a GLOBAL 500-line ceiling + tight decomposed caps (`auditModularLineCeilings`)
 */
import fs from 'node:fs';
import path from 'node:path';
import { auditGovernanceAndDevContract } from './doctor/governanceAudit.ts';
import {
  auditReadmeFreshness,
  syncReadmeFactsBlock,
} from './doctor/readmeFreshnessAudit.ts';
import {
  auditClientServerBoundaries,
  auditExternalOriginsAgainstCsp,
  auditIdempotentSyncAdapters,
  auditLazySdkQuarantine,
  collectSourceFiles,
  collectTestFiles,
} from './doctor/securityAndBoundaryAudits.ts';

export {
  auditClientServerBoundaries,
  auditExternalOriginsAgainstCsp,
  auditGovernanceAndDevContract,
  auditIdempotentSyncAdapters,
  auditLazySdkQuarantine,
  auditReadmeFreshness,
  syncReadmeFactsBlock,
};

/**
 * Default maximum line count for ANY non-data, non-test `.ts`/`.tsx` file in `src/`, `server/`,
 * `shared/`, or `scripts/`. Brand-new files automatically inherit this cap without needing an allowlist entry.
 */
export const GLOBAL_DEFAULT_LINE_CEILING = 500;

/**
 * Tight per-file line ceilings for already-decomposed modules (stricter than the 500-line default).
 */
export const MODULAR_LINE_CEILINGS: ReadonlyArray<readonly [string, number]> = [
  ['src/types/workbench.ts', 40],
  ['src/utils/verifiers/helpers.ts', 40],
  ['src/utils/studyPlannerEngine.ts', 60],
  ['src/data/mastery/camp/campCuratedCodingDrills.ts', 220],
  ['src/hooks/useTutorCoach.ts', 270],
  ['src/hooks/useStudyPlanner.ts', 165],
  ['src/hooks/planner/plannerStorage.ts', 120],
  ['src/hooks/planner/useStrictLockIn.ts', 90],
  ['src/hooks/planner/usePlannerSchedule.ts', 260],
  ['src/hooks/planner/usePlannerNotifications.ts', 300],
  ['src/hooks/planner/useFocusTimer.ts', 440],
  ['src/hooks/planner/useGoogleCalendarSync.ts', 220],
  ['src/utils/idempotentSyncEngine.ts', 300],
  ['src/utils/lazyClientModule.ts', 80],
  ['src/utils/googleCalendarSync.ts', 400],
  ['src/utils/googleCalendarClient.ts', 350],
  ['src/utils/plannerBackup.ts', 400],
  ['src/components/planner/StudyPlannerView.tsx', 210],
  ['src/components/planner/TodayFocusPanel.tsx', 240],
  ['src/components/planner/ScheduleModeBanner.tsx', 220],
  ['src/components/planner/FocusTimerCard.tsx', 250],
  ['src/components/planner/TodayBlockList.tsx', 210],
  ['src/components/planner/PlannerExportBar.tsx', 90],
  ['src/components/planner/PlanCuratorForm.tsx', 410],
  ['src/components/planner/NotificationPrefsSection.tsx', 185],
  ['src/components/planner/PlannerCalendarPanel.tsx', 380],
  ['src/components/planner/GoogleCalendarSyncCard.tsx', 300],
  ['src/components/mastery/SprintTab.tsx', 450],
  ['src/components/MasteryView.tsx', 410],
  ['scripts/alphaEvolveCorpora.ts', 420],
  ['scripts/alphaEvolveEngine.ts', 485],
  ['scripts/alphaEvolveRunner.ts', 450],
];

/**
 * Legacy line-ceiling allowlist — now completely empty (`{}`) after decomposing every
 * production file in `src/`, `server/`, `shared/`, and `scripts/` to `<= 500` lines.
 * No file may be added back here.
 */
export const LEGACY_LINE_CEILINGS: Readonly<Record<string, number>> = {};

/**
 * 5. Enforces strict line-count ceilings across the ENTIRE codebase:
 *    - Tight caps for every explicitly modularized file (`MODULAR_LINE_CEILINGS`)
 *    - Frozen ceilings for pre-existing legacy files (`LEGACY_LINE_CEILINGS`)
 *    - Automatic `GLOBAL_DEFAULT_LINE_CEILING` (500 lines) for EVERY other non-data, non-test
 *      `.ts`/`.tsx` file in `src/`, `server/`, `shared/`, and `scripts/` so no brand-new god-file can slip in.
 */
export function auditModularLineCeilings(repoRoot: string): string[] {
  const issues: string[] = [];
  const tightCapMap = new Map<string, number>(MODULAR_LINE_CEILINGS);

  for (const [relPath, maxLines] of MODULAR_LINE_CEILINGS) {
    const fullPath = path.join(repoRoot, relPath);
    if (!fs.existsSync(fullPath)) {
      issues.push(`Expected modular file ${relPath} is missing.`);
      continue;
    }
    const lineCount = fs.readFileSync(fullPath, 'utf8').split(/\r?\n/).length;
    if (lineCount > maxLines) {
      issues.push(`Expected ${relPath} to stay <= ${maxLines} lines, found ${lineCount} lines.`);
    }
  }

  const allProductionFiles = [
    ...collectSourceFiles(path.join(repoRoot, 'src')),
    ...collectSourceFiles(path.join(repoRoot, 'server')),
    ...collectSourceFiles(path.join(repoRoot, 'shared')),
    ...collectSourceFiles(path.join(repoRoot, 'scripts'), { includeMjs: true }),
  ];

  for (const fullPath of allProductionFiles) {
    const relPath = path.relative(repoRoot, fullPath).replace(/\\/g, '/');
    if (relPath.startsWith('src/data/')) continue;
    if (tightCapMap.has(relPath)) continue;

    const lineCount = fs.readFileSync(fullPath, 'utf8').split(/\r?\n/).length;
    const legacyCeiling = LEGACY_LINE_CEILINGS[relPath];
    const effectiveCeiling = legacyCeiling ?? GLOBAL_DEFAULT_LINE_CEILING;

    if (lineCount > effectiveCeiling) {
      issues.push(
        legacyCeiling !== undefined
          ? `Legacy file ${relPath} exceeded its frozen ceiling of ${legacyCeiling} lines (found ${lineCount} lines). Decompose it instead of growing it.`
          : `${relPath} exceeded the global ${GLOBAL_DEFAULT_LINE_CEILING}-line default ceiling (found ${lineCount} lines). Split it into focused modules.`
      );
    }
  }

  return issues;
}

/**
 * 6. Scans `src/`, `server/`, `shared/`, and `scripts/` for every `*.test.ts` / `*.test.tsx`
 *    file and verifies that none are silently orphaned from `package.json`'s `"test"` script.
 */
export function auditRegisteredTestFiles(repoRoot: string): string[] {
  const issues: string[] = [];
  const pkgPath = path.join(repoRoot, 'package.json');
  if (!fs.existsSync(pkgPath)) {
    return ['package.json not found when auditing registered test files.'];
  }

  const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8')) as {
    scripts?: Record<string, string>;
  };
  const testScript = pkg.scripts?.test ?? '';
  if (/\bscripts\/run-tests\.mjs\b/.test(testScript)) {
    const runnerPath = path.join(repoRoot, 'scripts', 'run-tests.mjs');
    if (!fs.existsSync(runnerPath)) {
      return ['package.json "scripts.test" invokes scripts/run-tests.mjs, but the runner file is missing.'];
    }
    return [];
  }

  const registeredTokens = new Set(
    testScript
      .split(/\s+/)
      .map((token) => token.replace(/^['"]|['"]$/g, '').replace(/^\.\//, ''))
      .filter((token) => token.endsWith('.test.ts') || token.endsWith('.test.tsx'))
  );

  const discovered = [
    ...collectTestFiles(path.join(repoRoot, 'src')),
    ...collectTestFiles(path.join(repoRoot, 'server')),
    ...collectTestFiles(path.join(repoRoot, 'shared')),
    ...collectTestFiles(path.join(repoRoot, 'scripts')),
  ].map((fullPath) => path.relative(repoRoot, fullPath).replace(/\\/g, '/'));

  for (const relPath of discovered) {
    if (!registeredTokens.has(relPath)) {
      issues.push(
        `Orphaned test suite: "${relPath}" exists in the repo but is NOT listed in package.json "scripts.test".`
      );
    }
  }

  for (const registered of registeredTokens) {
    const fullPath = path.join(repoRoot, registered);
    if (!fs.existsSync(fullPath)) {
      issues.push(
        `Ghost test entry: "${registered}" is listed in package.json "scripts.test" but does not exist on disk.`
      );
    }
  }

  return issues;
}
