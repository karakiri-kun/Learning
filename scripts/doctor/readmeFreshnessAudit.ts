/**
 * Automated README Freshness & Auto-Sync Guard (`scripts/doctor/readmeFreshnessAudit.ts`).
 *
 * Prevents `README.md` from ever drifting out of sync with the live codebase by verifying:
 *  1. The `<!-- AUTO-SYNC:STATS-START --> ... <!-- AUTO-SYNC:STATS-END -->` snapshot matches live
 *     curriculum, problem bank, doctor audit, and AlphaEvolve counts byte-for-byte.
 *  2. Every developer script in `package.json` is documented in `README.md`.
 *  3. Retired descriptions (e.g. old tab counts or outdated doctor audit counts) never linger.
 *  4. Active integrations (Cloud Firestore sync & `firestore.rules`) are documented when present.
 */
import fs from 'node:fs';
import path from 'node:path';
import { DEFAULT_LESSONS } from '../../src/data/curriculum.ts';
import { CURRICULUM_BUNDLES } from '../../src/data/curriculumBundles.ts';
import { MASTERY_PREDICT_BANK } from '../../src/data/masteryBank.ts';
import { ALL_CURATED_CODING_DRILLS } from '../../src/data/mastery/camp/campCuratedCodingDrills.ts';
import {
  CURATED_EXACT_RECALL,
  CURATED_EXPLAIN_WHY,
  CURATED_SPOT_FAULT,
  CURATED_VERDICT_BLITZ,
} from '../../src/data/mastery/campChallengeBank.ts';
import { MICRO_SKILL_GRAPH } from '../../src/data/microSkillGraph.ts';
import { PROBLEM_BANK_RECORDS } from '../../src/data/problemBankDb.ts';
import { EVOLVE_BLOCK_REGISTRY } from '../alphaEvolveEngine.ts';

export const README_STATS_START_MARKER = '<!-- AUTO-SYNC:STATS-START -->';
export const README_STATS_END_MARKER = '<!-- AUTO-SYNC:STATS-END -->';

export const DOCTOR_AUDIT_COUNT = 10;

export interface LiveReadmeSnapshot {
  bundlesCount: number;
  lessonCount: number;
  microSkillCount: number;
  totalProblemBankItems: number;
  guidedTaskCount: number;
  predictQuestionCount: number;
  curatedDrillCount: number;
  campDiagnosticCount: number;
  evolveBlockCount: number;
  doctorAuditCount: number;
  documentedScripts: string[];
  hasCloudSync: boolean;
}

const REQUIRED_DOCUMENTED_SCRIPTS = [
  'dev',
  'doctor',
  'evolve',
  'verify',
  'test',
  'test:e2e',
  'lint',
  'build',
  'start',
  'clean',
] as const;

const RETIRED_README_PATTERNS: ReadonlyArray<{ pattern: RegExp; reason: string }> = [
  {
    pattern: /\b5-tab left pane\b/i,
    reason: 'Stale UI description ("5-tab left pane"); workspace now uses 3 primary tabs (Today, Roadmap, Reference).',
  },
  {
    pattern: /\b7-check\b/i,
    reason: `Stale doctor audit count ("7-check"); doctor now runs ${DOCTOR_AUDIT_COUNT} checks.`,
  },
];

export function buildLiveReadmeSnapshot(repoRoot: string): LiveReadmeSnapshot {
  const pkgPath = path.join(repoRoot, 'package.json');
  let scripts: Record<string, string> = {};
  if (fs.existsSync(pkgPath)) {
    const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8')) as {
      scripts?: Record<string, string>;
    };
    scripts = pkg.scripts ?? {};
  }

  const guidedTaskCount = DEFAULT_LESSONS.reduce((sum, l) => sum + l.miniTasks.length, 0);
  const campDiagnosticCount =
    CURATED_SPOT_FAULT.length +
    CURATED_EXACT_RECALL.length +
    CURATED_EXPLAIN_WHY.length +
    CURATED_VERDICT_BLITZ.length;

  const documentedScripts = REQUIRED_DOCUMENTED_SCRIPTS.filter((name) =>
    Object.prototype.hasOwnProperty.call(scripts, name)
  );

  const hasCloudSync =
    fs.existsSync(path.join(repoRoot, 'firestore.rules')) &&
    fs.existsSync(path.join(repoRoot, 'src', 'utils', 'cloudSyncClient.ts'));

  return {
    bundlesCount: CURRICULUM_BUNDLES.length,
    lessonCount: DEFAULT_LESSONS.length,
    microSkillCount: MICRO_SKILL_GRAPH.length,
    totalProblemBankItems: PROBLEM_BANK_RECORDS.length,
    guidedTaskCount,
    predictQuestionCount: MASTERY_PREDICT_BANK.length,
    curatedDrillCount: ALL_CURATED_CODING_DRILLS.length,
    campDiagnosticCount,
    evolveBlockCount: EVOLVE_BLOCK_REGISTRY.length,
    doctorAuditCount: DOCTOR_AUDIT_COUNT,
    documentedScripts,
    hasCloudSync,
  };
}

export function renderReadmeFactsBlock(snapshot: LiveReadmeSnapshot): string {
  const rows: ReadonlyArray<readonly [string, string]> = [
    ['Curriculum', `${snapshot.lessonCount} lessons across ${snapshot.bundlesCount} co-located bundles (${snapshot.microSkillCount} atomic sub-skills, KC 1.1..${snapshot.lessonCount}.3)`],
    ['Verified Problem Bank', `${snapshot.totalProblemBankItems} compiler-verified items (${snapshot.guidedTaskCount} guided tasks · ${snapshot.predictQuestionCount} Predict · ${snapshot.curatedDrillCount} coding drills · ${snapshot.campDiagnosticCount} Training Camp diagnostics)`],
    ['Cloud Sync & Auth', snapshot.hasCloudSync ? 'Unified Google Sign-In + Cloud Firestore persistence (`firestore.rules`) with offline-first local fallback' : 'Local-first storage'],
    ['Automated Guards', `${snapshot.doctorAuditCount}-check Doctor (\`npm run doctor\`) + ${snapshot.evolveBlockCount}-block AlphaEvolve harness (\`npm run evolve -- --check\`)`],
  ];

  return [
    README_STATS_START_MARKER,
    '| Area | Live Verified Snapshot (auto-checked by `npm run doctor`) |',
    '| --- | --- |',
    ...rows.map(([area, value]) => `| **${area}** | ${value} |`),
    README_STATS_END_MARKER,
  ].join('\n');
}

export function auditReadmeFreshness(repoRoot: string): string[] {
  const readmePath = path.join(repoRoot, 'README.md');
  if (!fs.existsSync(readmePath)) {
    return ['README.md is missing at the repository root.'];
  }

  const content = fs.readFileSync(readmePath, 'utf8');
  const snapshot = buildLiveReadmeSnapshot(repoRoot);
  const issues: string[] = [];

  const startIdx = content.indexOf(README_STATS_START_MARKER);
  const endIdx = content.indexOf(README_STATS_END_MARKER);
  const expectedBlock = renderReadmeFactsBlock(snapshot);

  if (startIdx === -1 || endIdx === -1 || endIdx <= startIdx) {
    issues.push(
      `README.md is missing the auto-synced stats markers (${README_STATS_START_MARKER} ... ${README_STATS_END_MARKER}). Run "npm run doctor -- --sync-readme".`
    );
  } else {
    const actualBlock = content
      .slice(startIdx, endIdx + README_STATS_END_MARKER.length)
      .replace(/\r\n/g, '\n');
    if (actualBlock !== expectedBlock) {
      issues.push(
        'README.md live stats table is stale relative to the codebase. Run "npm run doctor -- --sync-readme" to refresh it.'
      );
    }
  }

  for (const scriptName of snapshot.documentedScripts) {
    const expectedCmd = scriptName === 'test' ? 'npm test' : `npm run ${scriptName}`;
    const altCmd = scriptName === 'start' ? 'npm start' : expectedCmd;
    if (!content.includes(expectedCmd) && !content.includes(altCmd)) {
      issues.push(
        `README.md does not document package.json script "${scriptName}" (expected "${altCmd}" in Available Scripts).`
      );
    }
  }

  for (const retired of RETIRED_README_PATTERNS) {
    if (retired.pattern.test(content)) {
      issues.push(`README.md contains outdated copy: ${retired.reason}`);
    }
  }

  if (snapshot.hasCloudSync) {
    if (!/firestore\.rules/i.test(content) || !/Firestore/i.test(content)) {
      issues.push(
        'README.md must document Cloud Firestore persistence and firestore.rules because cloud sync is active in this repo.'
      );
    }
  }

  return issues;
}

/**
 * Rewrites ONLY the `<!-- AUTO-SYNC:STATS-START --> ... <!-- AUTO-SYNC:STATS-END -->`
 * section inside `README.md` with fresh metrics derived from the live codebase.
 */
export function syncReadmeFactsBlock(repoRoot: string): { updated: boolean; message: string } {
  const readmePath = path.join(repoRoot, 'README.md');
  if (!fs.existsSync(readmePath)) {
    return { updated: false, message: 'README.md not found.' };
  }
  const raw = fs.readFileSync(readmePath, 'utf8');
  const lineEnding = raw.includes('\r\n') ? '\r\n' : '\n';
  const normalized = raw.replace(/\r\n/g, '\n');
  const startIdx = normalized.indexOf(README_STATS_START_MARKER);
  const endIdx = normalized.indexOf(README_STATS_END_MARKER);
  if (startIdx === -1 || endIdx === -1 || endIdx <= startIdx) {
    return {
      updated: false,
      message: `README.md is missing ${README_STATS_START_MARKER} ... ${README_STATS_END_MARKER} markers.`,
    };
  }
  const expectedBlock = renderReadmeFactsBlock(buildLiveReadmeSnapshot(repoRoot));
  const nextNormalized =
    normalized.slice(0, startIdx) +
    expectedBlock +
    normalized.slice(endIdx + README_STATS_END_MARKER.length);

  if (nextNormalized === normalized) {
    return { updated: false, message: 'README.md live stats block is already up to date.' };
  }
  fs.writeFileSync(readmePath, nextNormalized.replace(/\n/g, lineEnding), 'utf8');
  return { updated: true, message: 'README.md live stats block refreshed.' };
}
