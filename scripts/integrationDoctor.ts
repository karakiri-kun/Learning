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
import {
  buildContentSecurityPolicy,
  resolveConfiguredFirebaseAuthDomain,
} from '../server/middleware/security.ts';
import {
  getExternalIntegrationSpecs,
  LAZY_QUARANTINED_MODULES,
} from '../shared/externalIntegrations.ts';
import type { ScheduledStudyBlock } from '../src/types/workbench.ts';
import {
  createGoogleCalendarDiffAdapter,
  RBW_CALENDAR_SOURCE_TAG,
  type ExistingGoogleCalendarEvent,
  type GoogleCalendarEventPayload,
} from '../src/utils/googleCalendarSync.ts';
import { verifyIdempotentSyncAdapterConvergence } from '../src/utils/idempotentSyncEngine.ts';

/**
 * Default maximum line count for ANY non-data, non-test `.ts`/`.tsx` file in `src/`, `server/`,
 * or `shared/`. Brand-new files automatically inherit this cap without needing an allowlist entry.
 */
export const GLOBAL_DEFAULT_LINE_CEILING = 500;

/**
 * Tight per-file line ceilings for already-decomposed modules (stricter than the 500-line default).
 */
export const MODULAR_LINE_CEILINGS: ReadonlyArray<readonly [string, number]> = [
  ['src/types/workbench.ts', 40],
  ['src/utils/verifiers/helpers.ts', 40],
  ['src/utils/curriculumMigration.ts', 40],
  ['src/data/mastery/camp/campCuratedCodingDrills.ts', 220],
  ['server/routes/tutorStreamRoute.ts', 350],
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
 * Explicit frozen ceilings for pre-existing files above `GLOBAL_DEFAULT_LINE_CEILING`.
 * No brand-new file may be added here — legacy files may only shrink or be split.
 */
export const LEGACY_LINE_CEILINGS: Readonly<Record<string, number>> = {
  'src/utils/studyPlannerEngine.ts': 850,
  'src/hooks/mastery/useTrainingCampSession.ts': 750,
  'src/utils/curriculumIntegrity.ts': 740,
  'src/hooks/mastery/usePredictSession.ts': 725,
  'server/localRustc.ts': 725,
  'src/utils/migration/migrationMapper.ts': 690,
  'src/components/RustEditorPane.tsx': 680,
  'src/utils/rustPreFlight.ts': 675,
  'src/components/LessonPane.tsx': 660,
  'server/ai/predictGenerator.ts': 625,
  'server/aiRouter.ts': 620,
  'src/components/mastery/DrillLabTab.tsx': 610,
  'src/context/WorkbenchContext.tsx': 585,
  'src/hooks/useWorkbenchProgress.ts': 575,
  'src/utils/verifiers/ieee754Verifiers.ts': 560,
  'src/utils/rustLexer.ts': 550,
  'src/components/lesson/LessonGuideTab.tsx': 545,
  'src/utils/mastery/masteryGate.ts': 540,
  'src/context/workbenchSlices.ts': 540,
  'src/hooks/mastery/useSprintSession.ts': 535,
  'server/rustPlayground.ts': 525,
  'src/components/lesson/CoursesTab.tsx': 520,
  'server/ai/campGenerator.ts': 515,
  'server/prompts/templates.ts': 515,
  'src/utils/mentor/mentorParser.ts': 515,
  'src/utils/drillHarness.ts': 515,
  'scripts/integrationDoctor.ts': 545,
};

const NODE_BUILTIN_IMPORT_RE =
  /(?:from\s+|import\s*\(\s*)['"](?:node:[^'"]+|fs|path|os|crypto|child_process|http|https|url|stream|net|tls|zlib|worker_threads|util)['"]/g;

function collectTestFiles(dir: string): string[] {
  const results: string[] = [];
  if (!fs.existsSync(dir)) return results;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === 'dist') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectTestFiles(full));
    } else if (entry.name.endsWith('.test.ts') || entry.name.endsWith('.test.tsx')) {
      results.push(full);
    }
  }
  return results;
}

function collectSourceFiles(dir: string): string[] {
  const results: string[] = [];
  if (!fs.existsSync(dir)) return results;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectSourceFiles(full));
    } else if (
      (entry.name.endsWith('.ts') || entry.name.endsWith('.tsx')) &&
      !entry.name.endsWith('.test.ts') &&
      !entry.name.endsWith('.test.tsx')
    ) {
      results.push(full);
    }
  }
  return results;
}

function stripJsComments(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/^\s*\/\/.*$/gm, '');
}

/**
 * 1. Scans `src/` for all external `http(s)://` origins and Firebase Auth usage,
 *    verifying that every origin is registered in `shared/externalIntegrations.ts`
 *    and permitted by production `buildContentSecurityPolicy(true)` with zero wildcards.
 */
export function auditExternalOriginsAgainstCsp(repoRoot: string): string[] {
  const issues: string[] = [];
  const authDomain = resolveConfiguredFirebaseAuthDomain();
  const prodCsp = buildContentSecurityPolicy(true, authDomain);
  const specs = getExternalIntegrationSpecs({ firebaseAuthDomain: authDomain });

  if (authDomain && prodCsp.includes('*')) {
    issues.push(
      `Production CSP contains a wildcard (*) despite configured authDomain "${authDomain}": ${prodCsp}`
    );
  }

  const allowedCspOrigins = new Set<string>();
  const navigationalOrigins = new Set<string>();
  for (const spec of specs) {
    for (const origin of [
      ...(spec.scriptSrc ?? []),
      ...(spec.connectSrc ?? []),
      ...(spec.frameSrc ?? []),
      ...(spec.imgSrc ?? []),
      ...(spec.styleSrc ?? []),
      ...(spec.fontSrc ?? []),
    ]) {
      allowedCspOrigins.add(origin);
      if (!prodCsp.includes(origin)) {
        issues.push(
          `Integration "${spec.id}" declares CSP origin "${origin}" in shared/externalIntegrations.ts, but buildContentSecurityPolicy(true) omitted it.`
        );
      }
    }
    for (const nav of spec.navigationalOrigins ?? []) {
      navigationalOrigins.add(nav);
    }
  }

  const urlOriginRe = /https?:\/\/[a-zA-Z0-9.-]+(?::\d+)?/g;
  const srcFiles = collectSourceFiles(path.join(repoRoot, 'src'));
  let usesFirebaseAuth = false;

  for (const file of srcFiles) {
    const relPath = path.relative(repoRoot, file).replace(/\\/g, '/');
    const raw = fs.readFileSync(file, 'utf8');
    const stripped = stripJsComments(raw);

    if (/from\s+['"]firebase\/auth['"]/.test(stripped)) {
      usesFirebaseAuth = true;
    }

    const matches = stripped.match(urlOriginRe) ?? [];
    for (const origin of matches) {
      if (origin.startsWith('http://localhost') || origin.startsWith('http://127.0.0.1')) {
        continue;
      }
      if (!allowedCspOrigins.has(origin) && !navigationalOrigins.has(origin)) {
        issues.push(
          `${relPath} references unregistered external origin "${origin}". Register it in shared/externalIntegrations.ts so Content-Security-Policy allows it.`
        );
      }
    }
  }

  if (usesFirebaseAuth) {
    const requiredFirebaseOrigins = [
      'https://apis.google.com',
      'https://identitytoolkit.googleapis.com',
      'https://securetoken.googleapis.com',
      'https://accounts.google.com',
    ];
    for (const origin of requiredFirebaseOrigins) {
      if (!prodCsp.includes(origin)) {
        issues.push(
          `src/ uses firebase/auth, but production CSP is missing required Firebase Auth origin "${origin}".`
        );
      }
    }
  }

  return issues;
}

/**
 * 2. Verifies 4-way architectural boundary isolation:
 *    - `server/` production files must never import from `src/`
 *    - `src/` production files must never import from `server/`
 *    - `src/` production files must never import Node.js built-ins (`node:*`, `fs`, `path`, etc.)
 *    - `shared/` files must remain browser-safe (no `node:*`, `src/`, or `server/` imports)
 */
export function auditClientServerBoundaries(repoRoot: string): string[] {
  const issues: string[] = [];

  const serverFiles = collectSourceFiles(path.join(repoRoot, 'server'));
  for (const file of serverFiles) {
    const relPath = path.relative(repoRoot, file).replace(/\\/g, '/');
    const stripped = stripJsComments(fs.readFileSync(file, 'utf8'));
    if (/(?:from\s+|import\s*\(\s*)['"][^'"]*\/src\//.test(stripped)) {
      issues.push(
        `Boundary violation: ${relPath} imports from src/. Move shared code into shared/ instead.`
      );
    }
  }

  const srcFiles = collectSourceFiles(path.join(repoRoot, 'src'));
  for (const file of srcFiles) {
    const relPath = path.relative(repoRoot, file).replace(/\\/g, '/');
    const stripped = stripJsComments(fs.readFileSync(file, 'utf8'));
    if (/(?:from\s+|import\s*\(\s*)['"][^'"]*\/server\//.test(stripped)) {
      issues.push(
        `Reverse boundary violation: ${relPath} imports from server/. Move shared contracts into shared/ or Node tooling into scripts/.`
      );
    }
    NODE_BUILTIN_IMPORT_RE.lastIndex = 0;
    const nodeMatch = NODE_BUILTIN_IMPORT_RE.exec(stripped);
    if (nodeMatch) {
      issues.push(
        `Browser-safety violation: ${relPath} imports Node built-in (${nodeMatch[0]}). Move Node-only tooling to scripts/ or server/.`
      );
    }
    NODE_BUILTIN_IMPORT_RE.lastIndex = 0;
  }

  const sharedFiles = collectSourceFiles(path.join(repoRoot, 'shared'));
  for (const file of sharedFiles) {
    const relPath = path.relative(repoRoot, file).replace(/\\/g, '/');
    const stripped = stripJsComments(fs.readFileSync(file, 'utf8'));
    if (/(?:from\s+|import\s*\(\s*)['"][^'"]*\/server\//.test(stripped)) {
      issues.push(`Shared boundary violation: ${relPath} must not import from server/.`);
    }
    if (
      /(?:from\s+|import\s*\(\s*)['"][^'"]*\/src\/(?:components|hooks|context)\//.test(stripped)
    ) {
      issues.push(
        `Shared UI-leak violation: ${relPath} must only re-export pure domain modules (never React components, hooks, or context).`
      );
    }
    NODE_BUILTIN_IMPORT_RE.lastIndex = 0;
    const nodeMatch = NODE_BUILTIN_IMPORT_RE.exec(stripped);
    if (nodeMatch) {
      issues.push(
        `Shared browser-safety violation: ${relPath} imports Node built-in (${nodeMatch[0]}).`
      );
    }
    NODE_BUILTIN_IMPORT_RE.lastIndex = 0;
  }

  return issues;
}

/**
 * 3. Verifies that heavy optional SDKs listed in `LAZY_QUARANTINED_MODULES` are never
 *    statically imported outside their allowed lazy adapter files, and (when `dist/` exists)
 *    confirms they are emitted as separate lazy chunks and NOT preloaded in `dist/index.html`.
 */
export function auditLazySdkQuarantine(repoRoot: string): string[] {
  const issues: string[] = [];
  const srcFiles = collectSourceFiles(path.join(repoRoot, 'src'));

  for (const file of srcFiles) {
    const relPath = path.relative(repoRoot, file).replace(/\\/g, '/');
    const source = fs.readFileSync(file, 'utf8');

    for (const rule of LAZY_QUARANTINED_MODULES) {
      if (rule.allowedImporterFiles.includes(relPath)) continue;
      rule.forbiddenStaticImportPattern.lastIndex = 0;
      if (rule.forbiddenStaticImportPattern.test(source)) {
        issues.push(
          `Static import violation for [${rule.id}] in ${relPath}. ${rule.remediationHint}`
        );
      }
      rule.forbiddenStaticImportPattern.lastIndex = 0;
    }
  }

  // If production dist/ exists, verify chunk isolation in dist/index.html & dist/assets/
  const distHtmlPath = path.join(repoRoot, 'dist', 'index.html');
  const distAssetsDir = path.join(repoRoot, 'dist', 'assets');
  if (fs.existsSync(distHtmlPath) && fs.existsSync(distAssetsDir)) {
    const html = fs.readFileSync(distHtmlPath, 'utf8');
    const assetFiles = fs.readdirSync(distAssetsDir);

    for (const rule of LAZY_QUARANTINED_MODULES) {
      const matchingChunks = assetFiles.filter(
        (f) => f.startsWith(rule.expectedLazyChunkPrefix) && f.endsWith('.js')
      );
      if (matchingChunks.length === 0) {
        issues.push(
          `Expected lazy chunk "${rule.expectedLazyChunkPrefix}*.js" for [${rule.id}] in dist/assets/, but none was found.`
        );
      }
      for (const chunkName of matchingChunks) {
        if (html.includes(chunkName)) {
          issues.push(
            `Lazy chunk "${chunkName}" ([${rule.id}]) is eagerly referenced in dist/index.html! It must only load on demand.`
          );
        }
      }
    }
  }

  return issues;
}

/**
 * 4. Proves idempotent 2-pass convergence and personal-event isolation for all registered
 *    external sync adapters (`createGoogleCalendarDiffAdapter`).
 */
export function auditIdempotentSyncAdapters(): string[] {
  const sampleBlocks: ScheduledStudyBlock[] = [
    {
      id: 'blk-doc-1',
      lessonId: 1,
      date: '2026-12-03',
      startTime: '19:00',
      durationMinutes: 30,
      kind: 'lesson-tasks',
      title: 'Lesson 1: bool',
      subtitle: '3 guided rustc tasks',
      status: 'scheduled',
      taskIds: ['l1-t1', 'l1-t2', 'l1-t3'],
    },
    {
      id: 'blk-doc-2',
      lessonId: 1,
      date: '2026-12-03',
      startTime: '19:35',
      durationMinutes: 20,
      kind: 'mastery-gate',
      title: 'Lesson 1 Mastery Gate',
      subtitle: '2 Predict checks + 1 coding drill',
      status: 'scheduled',
      taskIds: [],
    },
    {
      id: 'blk-doc-completed',
      lessonId: 1,
      date: '2026-12-02',
      startTime: '19:00',
      durationMinutes: 25,
      kind: 'lesson-tasks',
      title: 'Completed Block',
      subtitle: 'Already finished',
      status: 'completed',
      taskIds: [],
    },
  ];

  const personalEvents: ExistingGoogleCalendarEvent[] = [
    {
      id: 'personal-dentist-appointment',
      summary: 'Dentist Appointment',
      start: { dateTime: '2026-12-03T15:00:00Z' },
      end: { dateTime: '2026-12-03T16:00:00Z' },
    },
  ];

  const projectPayloadToRemote = (
    localKey: string,
    payload: GoogleCalendarEventPayload,
    remoteId: string
  ): ExistingGoogleCalendarEvent => ({
    id: remoteId,
    summary: payload.summary,
    description: payload.description,
    // Simulate Google Calendar normalizing RFC 3339 timestamps to UTC 'Z'
    start: { dateTime: new Date(Date.parse(payload.start.dateTime)).toISOString() },
    end: { dateTime: new Date(Date.parse(payload.end.dateTime)).toISOString() },
    reminders: payload.reminders,
    extendedProperties: {
      private: {
        rbwSource: RBW_CALENDAR_SOURCE_TAG,
        rbwBlockId: localKey,
      },
    },
  });

  const result = verifyIdempotentSyncAdapterConvergence({
    sampleLocalItems: sampleBlocks,
    unownedPersonalRemoteItems: personalEvents,
    adapter: createGoogleCalendarDiffAdapter('UTC'),
    projectPayloadToRemote,
  });

  return result.errors;
}

/**
 * 5. Enforces strict line-count ceilings across the ENTIRE codebase:
 *    - Tight caps for every explicitly modularized file (`MODULAR_LINE_CEILINGS`)
 *    - Frozen ceilings for pre-existing legacy files (`LEGACY_LINE_CEILINGS`)
 *    - Automatic `GLOBAL_DEFAULT_LINE_CEILING` (500 lines) for EVERY other non-data, non-test
 *      `.ts`/`.tsx` file in `src/`, `server/`, and `shared/` so no brand-new god-file can slip in.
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
    ...collectSourceFiles(path.join(repoRoot, 'scripts')),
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
