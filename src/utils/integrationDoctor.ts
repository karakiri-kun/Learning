/**
 * Automated Architecture & Integration Doctor (`src/utils/integrationDoctor.ts`).
 *
 * Permanently prevents the three hardest integration regressions in this repository:
 *  1. Silent CSP blocks when adding external APIs or OAuth popups (`auditExternalOriginsAgainstCsp`)
 *  2. Accidental initial-bundle bloat from static imports of heavy SDKs (`auditLazySdkQuarantine`)
 *  3. Non-idempotent external sync diffs or god-file regressions (`auditIdempotentSyncAdapters`, `auditModularLineCeilings`)
 */
import fs from 'node:fs';
import path from 'node:path';
import {
  buildContentSecurityPolicy,
  resolveConfiguredFirebaseAuthDomain,
} from '../../server/middleware/security.ts';
import {
  getExternalIntegrationSpecs,
  LAZY_QUARANTINED_MODULES,
} from '../../shared/externalIntegrations.ts';
import type { ScheduledStudyBlock } from '../types/workbench.ts';
import {
  createGoogleCalendarDiffAdapter,
  RBW_CALENDAR_SOURCE_TAG,
  type ExistingGoogleCalendarEvent,
  type GoogleCalendarEventPayload,
} from './googleCalendarSync.ts';
import { verifyIdempotentSyncAdapterConvergence } from './idempotentSyncEngine.ts';

export const MODULAR_LINE_CEILINGS: ReadonlyArray<readonly [string, number]> = [
  ['src/types/workbench.ts', 40],
  ['src/utils/verifiers/helpers.ts', 40],
  ['src/utils/curriculumMigration.ts', 40],
  ['src/data/mastery/camp/campCuratedCodingDrills.ts', 220],
  ['server/routes/tutorStreamRoute.ts', 350],
  ['src/hooks/useTutorCoach.ts', 270],
  ['src/hooks/useStudyPlanner.ts', 150],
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
  ['src/components/mastery/SprintTab.tsx', 450],
  ['src/components/MasteryView.tsx', 410],
];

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
 * 2. Verifies that heavy optional SDKs listed in `LAZY_QUARANTINED_MODULES` are never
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
 * 3. Proves idempotent 2-pass convergence and personal-event isolation for all registered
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
 * 4. Verifies that all decomposed modules remain within their strict line-count ceilings.
 */
export function auditModularLineCeilings(repoRoot: string): string[] {
  const issues: string[] = [];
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
  return issues;
}
