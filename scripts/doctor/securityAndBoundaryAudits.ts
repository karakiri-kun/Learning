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
import type { ScheduledStudyBlock } from '../../src/types/workbench.ts';
import {
  createGoogleCalendarDiffAdapter,
  RBW_CALENDAR_SOURCE_TAG,
  type ExistingGoogleCalendarEvent,
  type GoogleCalendarEventPayload,
} from '../../src/utils/googleCalendarSync.ts';
import { verifyIdempotentSyncAdapterConvergence } from '../../src/utils/idempotentSyncEngine.ts';

const NODE_BUILTIN_IMPORT_RE =
  /(?:from\s+|import\s*\(\s*)['"](?:node:[^'"]+|fs|path|os|crypto|child_process|http|https|url|stream|net|tls|zlib|worker_threads|util)['"]/g;

export function collectTestFiles(dir: string): string[] {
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

export function collectSourceFiles(
  dir: string,
  options: { includeMjs?: boolean } = {}
): string[] {
  const results: string[] = [];
  if (!fs.existsSync(dir)) return results;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectSourceFiles(full, options));
    } else if (
      (entry.name.endsWith('.ts') ||
        entry.name.endsWith('.tsx') ||
        (options.includeMjs && entry.name.endsWith('.mjs'))) &&
      !entry.name.endsWith('.test.ts') &&
      !entry.name.endsWith('.test.tsx')
    ) {
      results.push(full);
    }
  }
  return results;
}

export function stripJsComments(source: string): string {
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
