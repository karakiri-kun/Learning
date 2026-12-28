/**
 * Governance, Multi-Course Release & AI-Developer Contract Audit
 * (`scripts/doctor/governanceAudit.ts`).
 *
 * Enforces machine-verifiable maintenance invariants across future AI and human dev turns:
 *  1. `package.json` version === `WORKBENCH_APP_VERSION` === `RELEASE_CHANGELOG[0].version`.
 *  2. Multi-course content fingerprint guard: live unit/item counts match `releaseSnapshot`
 *     in `COURSE_RELEASE_MANIFEST` (catches unannounced curriculum expansions automatically).
 *  3. Live browser `runRuntimeIntegrityAudit()` passes with 0 failures (Probability parity,
 *     Problem Bank cross-course isolation, 100% KaTeX formula overrides, verifier coverage).
 *  4. Supabase public config (`supabase-public-config.json`) & SQL migrations (`supabase/migrations/*.sql`)
 *     audit: valid config, `governance_runtime` read grant for `anon`/`authenticated`, and zero PII.
 *  5. Root `AGENTS.md` maintainer playbook exists and documents required release workflows.
 */
import path from 'node:path';
import { createRepoSnapshot, type RepoSnapshot } from './repoSnapshot.ts';
import { COURSE_CATALOG } from '../../src/data/courseCatalog.ts';
import type { CourseCatalogEntry, CourseId } from '../../src/types/course.ts';
import { DEFAULT_GOVERNANCE_CONFIG } from '../../src/utils/governance/governancePolicy.ts';
import {
  COURSE_RELEASE_MANIFEST,
  RELEASE_CHANGELOG,
  WORKBENCH_APP_VERSION,
  type CourseReleaseSpec,
  type ReleaseChangelogEntry,
} from '../../src/utils/governance/releaseManifest.ts';
import { CURATED_BANK_BY_COURSE } from '../../src/data/unifiedProblemBankDb.ts';
import { runRuntimeIntegrityAudit } from '../../src/utils/governance/runtimeIntegrityAudit.ts';

const SEMVER_RE = /^\d+\.\d+\.\d+$/;

export interface ManifestConsistencyInput {
  packageVersion: string;
  appVersion: string;
  changelog: readonly ReleaseChangelogEntry[];
  manifest: Readonly<Record<CourseId, CourseReleaseSpec>>;
  courses: readonly CourseCatalogEntry[];
}

export function auditGovernanceManifestConsistency(input: ManifestConsistencyInput): string[] {
  const issues: string[] = [];

  if (!SEMVER_RE.test(input.appVersion) || input.appVersion === '0.0.0') {
    issues.push(
      `WORKBENCH_APP_VERSION ("${input.appVersion}") must be a valid non-zero semver (X.Y.Z) in src/utils/governance/releaseManifest.ts.`
    );
  }

  if (input.packageVersion !== input.appVersion) {
    issues.push(
      `Version drift: package.json version ("${input.packageVersion}") !== WORKBENCH_APP_VERSION ("${input.appVersion}"). Update both together.`
    );
  }

  if (input.changelog.length === 0) {
    issues.push('RELEASE_CHANGELOG in src/utils/governance/releaseManifest.ts must not be empty.');
  } else if (input.changelog[0].version !== input.appVersion) {
    issues.push(
      `Changelog drift: RELEASE_CHANGELOG[0].version ("${input.changelog[0].version}") !== WORKBENCH_APP_VERSION ("${input.appVersion}"). Prepend a changelog entry for v${input.appVersion}.`
    );
  }

  for (const course of input.courses) {
    const spec = input.manifest[course.id];
    if (!spec) {
      issues.push(
        `Course "${course.id}" in COURSE_CATALOG is missing an entry in COURSE_RELEASE_MANIFEST (src/utils/governance/releaseManifest.ts).`
      );
      continue;
    }

    if (course.status === 'active' && spec.contentRevision < 1) {
      issues.push(
        `Active course "${course.id}" must declare contentRevision >= 1 in COURSE_RELEASE_MANIFEST (found ${spec.contentRevision}).`
      );
    }

    if (
      spec.unitCount !== spec.releaseSnapshot.unitCount ||
      spec.curatedItemCount !== spec.releaseSnapshot.curatedItemCount
    ) {
      issues.push(
        `Unannounced content drift in course "${course.id}": live counts (${spec.unitCount} units, ${spec.curatedItemCount} items) !== releaseSnapshot (${spec.releaseSnapshot.unitCount} units, ${spec.releaseSnapshot.curatedItemCount} items). Bump COURSE_RELEASE_MANIFEST.${course.id} (contentRevision, releaseSnapshot, highlights), bump WORKBENCH_APP_VERSION + package.json, and prepend RELEASE_CHANGELOG.`
      );
    }
  }

  return issues;
}

export interface SupabaseSchemaConfigInput {
  configRaw: string;
  migrationSqlFiles: ReadonlyArray<{ name: string; content: string }>;
  defaultGovernanceConfig?: Record<string, unknown>;
}

export function auditSupabaseSchemaAndConfig(input: SupabaseSchemaConfigInput): string[] {
  const issues: string[] = [];

  let config: { url?: unknown; publishableKey?: unknown; anonKey?: unknown; backend?: unknown };
  try {
    config = JSON.parse(input.configRaw) as typeof config;
  } catch (err) {
    return [
      `supabase-public-config.json is invalid JSON: ${err instanceof Error ? err.message : String(err)}`,
    ];
  }

  const url = typeof config.url === 'string' ? config.url.trim() : '';
  const apiKey =
    typeof config.publishableKey === 'string' && config.publishableKey.trim()
      ? config.publishableKey.trim()
      : typeof config.anonKey === 'string'
        ? config.anonKey.trim()
        : '';

  if (!url.startsWith('https://')) {
    issues.push('supabase-public-config.json must define a valid https:// "url".');
  }
  if (!apiKey) {
    issues.push('supabase-public-config.json must define a non-empty "publishableKey" (or "anonKey").');
  }
  if (config.backend !== 'supabase') {
    issues.push(
      `supabase-public-config.json "backend" must be "supabase" (found ${JSON.stringify(config.backend)}).`
    );
  }

  if (input.migrationSqlFiles.length === 0) {
    issues.push('supabase/migrations/ must contain at least one .sql migration file.');
  } else {
    const combinedSql = input.migrationSqlFiles.map((f) => f.content).join('\n');
    if (!/create\s+table\s+if\s+not\s+exists\s+public\.governance_runtime\b/i.test(combinedSql)) {
      issues.push(
        'Supabase migrations must define the public.governance_runtime table.'
      );
    }
    if (!/grant\s+select\s+on\s+table\s+public\.governance_runtime\s+to\s+anon\s*,\s*authenticated/i.test(combinedSql)) {
      issues.push(
        'Supabase migrations must grant SELECT on public.governance_runtime to anon, authenticated.'
      );
    }
    if (/updated_by_email/i.test(combinedSql)) {
      issues.push(
        'Privacy violation: public.governance_runtime in Supabase migrations must not expose email PII (use opaque updated_by_uid).'
      );
    }
  }

  if (input.defaultGovernanceConfig && 'updatedByEmail' in input.defaultGovernanceConfig) {
    issues.push(
      'Privacy violation: DEFAULT_GOVERNANCE_CONFIG must not expose personal email PII (use opaque updatedByUid).'
    );
  }

  return issues;
}

export function auditAgentsContract(
  repoRoot: string,
  snapshot?: RepoSnapshot
): string[] {
  const snap = snapshot ?? createRepoSnapshot(repoRoot);
  const agentsFile = snap.getFile('AGENTS.md');
  if (!agentsFile) {
    return [
      'AGENTS.md is missing at the repository root. Maintain AGENTS.md so AI and human developers follow release, schema, and governance playbooks.',
    ];
  }

  const content = agentsFile.content;
  const issues: string[] = [];
  const requiredTokens = [
    'docs/APP_CONSTITUTION.md',
    'docs/DEVELOPMENT_STANDARD.md',
    'npm run doctor',
    'npm run verify',
  ];
  for (const token of requiredTokens) {
    if (!content.includes(token)) {
      issues.push(`AGENTS.md is missing required developer contract reference "${token}".`);
    }
  }
  if (/planned tracks for `Linear Algebra` and `Signals & Systems`/i.test(content)) {
    issues.push(
      'AGENTS.md contains stale course status ("planned tracks for `Linear Algebra` and `Signals & Systems`"); Signals & Systems is active.'
    );
  }

  const devStandardFile = snap.getFile('docs/DEVELOPMENT_STANDARD.md');
  if (!devStandardFile) {
    issues.push(
      'docs/DEVELOPMENT_STANDARD.md is missing. Maintain docs/DEVELOPMENT_STANDARD.md for release, migration, pedagogy, and oracle laws.'
    );
  } else {
    for (const token of ['releaseManifest.ts', 'supabase/migrations']) {
      if (!devStandardFile.content.includes(token)) {
        issues.push(
          `docs/DEVELOPMENT_STANDARD.md is missing required developer workflow reference "${token}".`
        );
      }
    }
  }
  return issues;
}

/**
 * Full governance & AI-developer contract audit executed by `npm run doctor`.
 */
export function auditGovernanceAndDevContract(
  repoRoot: string,
  snapshot?: RepoSnapshot
): string[] {
  const snap = snapshot ?? createRepoSnapshot(repoRoot);
  const issues: string[] = [];

  const pkgFile = snap.getFile('package.json');
  let packageVersion = '';
  if (!pkgFile) {
    issues.push('package.json not found when auditing governance version parity.');
  } else {
    const pkg = JSON.parse(pkgFile.content) as { version?: string };
    packageVersion = pkg.version ?? '';
  }

  issues.push(
    ...auditGovernanceManifestConsistency({
      packageVersion,
      appVersion: WORKBENCH_APP_VERSION,
      changelog: RELEASE_CHANGELOG,
      manifest: COURSE_RELEASE_MANIFEST,
      courses: COURSE_CATALOG,
    })
  );

  // Cross-verify live problem bank counts directly (since releaseManifest.ts stays lightweight for browser bundle hygiene)
  for (const course of COURSE_CATALOG) {
    const bankItems = (CURATED_BANK_BY_COURSE as Partial<Record<string, readonly unknown[]>>)[course.id];
    const liveBankCount = bankItems?.length ?? 0;
    const spec = COURSE_RELEASE_MANIFEST[course.id];
    if (spec && liveBankCount !== spec.curatedItemCount) {
      issues.push(
        `Problem bank count drift in course "${course.id}": CURATED_BANK_BY_COURSE has ${liveBankCount} items, but COURSE_RELEASE_MANIFEST declares ${spec.curatedItemCount}.`
      );
    }
  }

  // Execute the same pure runtime integrity audit used inside the browser Maintainer Console
  const runtimeReport = runRuntimeIntegrityAudit({
    governanceConfig: DEFAULT_GOVERNANCE_CONFIG,
  });
  for (const check of runtimeReport.checks) {
    if (check.status === 'fail') {
      issues.push(
        `Runtime integrity check "${check.id}" failed: ${check.summary}${
          check.details.length > 0 ? ` (${check.details.join('; ')})` : ''
        }`
      );
    }
  }

  // Verify Supabase public config, SQL migrations, governance_runtime grant & zero PII
  const configFile = snap.getFile('supabase-public-config.json');
  const migrationFiles = snap.getFiles({ dir: 'supabase/migrations', exts: ['.sql'], shallow: true });
  if (!configFile) {
    issues.push('supabase-public-config.json is missing at the repository root.');
  } else if (migrationFiles.length === 0) {
    issues.push('supabase/migrations/ directory is missing at the repository root.');
  } else {
    const migrationSqlFiles = migrationFiles.map((file) => ({
      name: path.basename(file.relPath),
      content: file.content,
    }));
    issues.push(
      ...auditSupabaseSchemaAndConfig({
        configRaw: configFile.content,
        migrationSqlFiles,
        defaultGovernanceConfig: DEFAULT_GOVERNANCE_CONFIG as unknown as Record<string, unknown>,
      })
    );
  }

  issues.push(...auditAgentsContract(repoRoot, snap));
  return issues;
}
