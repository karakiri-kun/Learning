/**
 * Automated README Freshness & Auto-Sync Guard (`scripts/doctor/readmeFreshnessAudit.ts`).
 *
 * Derives ALL active courses from `COURSE_CATALOG` and the live Doctor check count from
 * `scripts/curriculum-doctor.mjs` so `README.md` stays synced with zero hardcoded course lists
 * or stale check counts.
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRepoSnapshot, type RepoSnapshot } from './repoSnapshot.ts';
import {
  COURSE_CATALOG,
  getMathPlannerModules,
  isCatalogMathCourseId,
} from '../../src/data/courseCatalog.ts';
import { DEFAULT_LESSONS } from '../../src/data/curriculum.ts';
import { CURRICULUM_BUNDLES } from '../../src/data/curriculumBundles.ts';
import { MICRO_SKILL_GRAPH } from '../../src/data/microSkillGraph.ts';
import { PROBLEM_BANK_RECORDS } from '../../src/data/problemBankDb.ts';
import { CURATED_BANK_BY_COURSE } from '../../src/data/unifiedProblemBankDb.ts';
import {
  WORKBENCH_APP_VERSION,
  WORKBENCH_SCHEMA_VERSION,
} from '../../src/utils/governance/releaseManifest.ts';
import { EVOLVE_BLOCK_REGISTRY } from '../alphaEvolveRegistry.ts';

export const README_STATS_START_MARKER = '<!-- AUTO-SYNC:STATS-START -->';
export const README_STATS_END_MARKER = '<!-- AUTO-SYNC:STATS-END -->';

export interface CourseSnapshotEntry {
  id: string;
  shortTitle: string;
  unitCount: number;
  unitLabel: 'lessons' | 'modules';
  itemCount: number;
}

export interface LiveReadmeSnapshot {
  appVersion: string;
  schemaVersion: number;
  bundlesCount: number;
  lessonCount: number;
  microSkillCount: number;
  totalProblemBankItems: number;
  courses: CourseSnapshotEntry[];
  evolveBlockCount: number;
  doctorAuditCount: number;
  documentedScripts: string[];
  hasCloudSync: boolean;
  hasAgentsPlaybook: boolean;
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

export function countRegisteredDoctorChecks(
  repoRoot: string,
  snapshot?: RepoSnapshot
): number {
  const snap = snapshot ?? createRepoSnapshot(repoRoot);
  const doctorFile = snap.getFile('scripts/curriculum-doctor.mjs');
  if (!doctorFile) return 0;
  const source = doctorFile.content;
  const ids = new Set<number>();
  const checkRe = /\[(\d+)\]\s+[^:\n`]+:/g;
  let match: RegExpExecArray | null;
  while ((match = checkRe.exec(source)) !== null) {
    ids.add(Number(match[1]));
  }
  return ids.size;
}

export function buildLiveReadmeSnapshot(
  repoRoot: string,
  snapshot?: RepoSnapshot
): LiveReadmeSnapshot {
  const snap = snapshot ?? createRepoSnapshot(repoRoot);
  const pkgFile = snap.getFile('package.json');
  let scripts: Record<string, string> = {};
  if (pkgFile) {
    const pkg = JSON.parse(pkgFile.content) as {
      scripts?: Record<string, string>;
    };
    scripts = pkg.scripts ?? {};
  }

  const courses: CourseSnapshotEntry[] = COURSE_CATALOG.filter(
    (course) => course.status === 'active'
  ).map((course) => {
    if (course.labMode === 'rustc' || !isCatalogMathCourseId(course.id)) {
      return {
        id: course.id,
        shortTitle: course.shortTitle,
        unitCount: DEFAULT_LESSONS.length,
        unitLabel: 'lessons',
        itemCount: PROBLEM_BANK_RECORDS.length,
      };
    }
    return {
      id: course.id,
      shortTitle: course.shortTitle,
      unitCount: getMathPlannerModules(course.id).length,
      unitLabel: 'modules',
      itemCount: CURATED_BANK_BY_COURSE[course.id]?.length ?? 0,
    };
  });

  const documentedScripts = REQUIRED_DOCUMENTED_SCRIPTS.filter((name) =>
    Object.prototype.hasOwnProperty.call(scripts, name)
  );

  const hasCloudSync =
    snap.hasFile('supabase-public-config.json') &&
    snap.hasFile('src/utils/storage/supabaseCloudAdapter.ts');
  const hasAgentsPlaybook = snap.hasFile('AGENTS.md');

  return {
    appVersion: WORKBENCH_APP_VERSION,
    schemaVersion: WORKBENCH_SCHEMA_VERSION,
    bundlesCount: CURRICULUM_BUNDLES.length,
    lessonCount: DEFAULT_LESSONS.length,
    microSkillCount: MICRO_SKILL_GRAPH.length,
    totalProblemBankItems: PROBLEM_BANK_RECORDS.length,
    courses,
    evolveBlockCount: EVOLVE_BLOCK_REGISTRY.length,
    doctorAuditCount: countRegisteredDoctorChecks(repoRoot, snap),
    documentedScripts,
    hasCloudSync,
    hasAgentsPlaybook,
  };
}

export function renderReadmeFactsBlock(snapshot: LiveReadmeSnapshot): string {
  const courseSummary = snapshot.courses
    .map((c) => `${c.shortTitle}: ${c.unitCount} ${c.unitLabel} / ${c.itemCount} items`)
    .join(' · ');

  const rows: ReadonlyArray<readonly [string, string]> = [
    [
      'Release & Schema',
      `v${snapshot.appVersion} · Schema v${snapshot.schemaVersion} (\`AGENTS.md\` engineering contract)`,
    ],
    [
      `Active Courses (${snapshot.courses.length})`,
      courseSummary,
    ],
    [
      'Rust Core Graph',
      `${snapshot.lessonCount} lessons across ${snapshot.bundlesCount} bundles (${snapshot.microSkillCount} KCs, ${snapshot.totalProblemBankItems} items)`,
    ],
    [
      'Cloud Sync & Governance',
      snapshot.hasCloudSync
        ? 'Google Sign-In + Supabase PostgreSQL RLS & `governance_runtime` (`supabase/migrations/`)'
        : 'Local-first storage',
    ],
    [
      'Automated Guards',
      `${snapshot.doctorAuditCount}-check Doctor (\`npm run doctor\`) + ${snapshot.evolveBlockCount}-block AlphaEvolve (\`npm run evolve -- --check\`)`,
    ],
  ];

  return [
    README_STATS_START_MARKER,
    '| Area | Live Verified Snapshot (auto-checked by `npm run doctor`) |',
    '| --- | --- |',
    ...rows.map(([area, value]) => `| **${area}** | ${value} |`),
    README_STATS_END_MARKER,
  ].join('\n');
}

export function auditReadmeFreshness(
  repoRoot: string,
  snapshot?: RepoSnapshot
): string[] {
  const snap = snapshot ?? createRepoSnapshot(repoRoot);
  const readmeFile = snap.getFile('README.md');
  if (!readmeFile) {
    return ['README.md is missing at the repository root.'];
  }

  const content = readmeFile.content;
  const liveSnapshot = buildLiveReadmeSnapshot(repoRoot, snap);
  const issues: string[] = [];

  const startIdx = content.indexOf(README_STATS_START_MARKER);
  const endIdx = content.indexOf(README_STATS_END_MARKER);
  const expectedBlock = renderReadmeFactsBlock(liveSnapshot);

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

  for (const scriptName of liveSnapshot.documentedScripts) {
    const expectedCmd = scriptName === 'test' ? 'npm test' : `npm run ${scriptName}`;
    const altCmd = scriptName === 'start' ? 'npm start' : expectedCmd;
    if (!content.includes(expectedCmd) && !content.includes(altCmd)) {
      issues.push(
        `README.md does not document package.json script "${scriptName}" (expected "${altCmd}" in Available Scripts).`
      );
    }
  }

  if (liveSnapshot.hasCloudSync) {
    if (!/supabase/i.test(content) || !/supabase\/migrations/i.test(content)) {
      issues.push(
        'README.md must document Supabase persistence and supabase/migrations because cloud sync is active in this repo.'
      );
    }
  }

  if (liveSnapshot.hasAgentsPlaybook && !content.includes('AGENTS.md')) {
    issues.push(
      'README.md must reference AGENTS.md so AI and human contributors discover the engineering & release contract.'
    );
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
