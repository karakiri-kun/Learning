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
 *  4. `firebase-blueprint.json` <-> `firestore.rules` <-> `COURSE_CATALOG` parity & zero PII
 *     in public `/governance/runtime`.
 *  5. Root `AGENTS.md` maintainer playbook exists and documents required release workflows.
 */
import fs from 'node:fs';
import path from 'node:path';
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

export interface BlueprintRulesParityInput {
  blueprintRaw: string;
  rulesRaw: string;
  courseIds: readonly CourseId[];
}

export function auditFirestoreBlueprintRulesParity(input: BlueprintRulesParityInput): string[] {
  const issues: string[] = [];

  let blueprint: {
    entities?: Record<string, { properties?: Record<string, { enum?: string[] }> }>;
    firestore?: Record<string, unknown>;
  };
  try {
    blueprint = JSON.parse(input.blueprintRaw) as typeof blueprint;
  } catch (err) {
    return [
      `firebase-blueprint.json is invalid JSON: ${err instanceof Error ? err.message : String(err)}`,
    ];
  }

  // 1. Every Firestore collection path in firebase-blueprint.json must have a matching rule block.
  const firestorePaths = Object.keys(blueprint.firestore ?? {});
  for (const fullPath of firestorePaths) {
    const segments = fullPath.split('/').filter(Boolean);
    const leafSegment =
      segments.length >= 2 ? `/${segments[segments.length - 2]}/${segments[segments.length - 1]}` : fullPath;
    const matchPattern = new RegExp(
      `match\\s+${leafSegment.replace(/[{}]/g, '\\$&')}(?=\\s*\\{)`
    );
    if (!matchPattern.test(input.rulesRaw)) {
      issues.push(
        `Firestore rules parity gap: firebase-blueprint.json declares "${fullPath}", but firestore.rules has no "match ${leafSegment}" block.`
      );
    }
  }

  // 2. Every CourseId in COURSE_CATALOG must be allowed in blueprint enum + firestore.rules allowlists.
  const bpCourseEnum =
    blueprint.entities?.CourseProgressDoc?.properties?.courseId?.enum ?? [];
  const validCourseIdBlock =
    input.rulesRaw.match(/function\s+isValidCourseId\s*\([^)]*\)\s*\{[\s\S]*?\}/)?.[0] ?? '';
  const govOverridesLine =
    input.rulesRaw.match(/data\.courseOverrides\.keys\(\)\.hasOnly\(\[[^\]]*\]\)/)?.[0] ?? '';

  for (const courseId of input.courseIds) {
    if (!bpCourseEnum.includes(courseId)) {
      issues.push(
        `Course "${courseId}" is missing from firebase-blueprint.json CourseProgressDoc.properties.courseId.enum.`
      );
    }
    if (!validCourseIdBlock.includes(`'${courseId}'`)) {
      issues.push(
        `Course "${courseId}" is missing from isValidCourseId() in firestore.rules.`
      );
    }
    if (!govOverridesLine.includes(`'${courseId}'`)) {
      issues.push(
        `Course "${courseId}" is missing from isValidGovernanceRuntimeConfig() courseOverrides allowlist in firestore.rules.`
      );
    }
  }

  // 3. Enforce non-PII contract on public /governance/runtime config.
  const govEntityProps = blueprint.entities?.GovernanceRuntimeConfig?.properties ?? {};
  if ('updatedByEmail' in govEntityProps) {
    issues.push(
      'Privacy violation: GovernanceRuntimeConfig in firebase-blueprint.json must not expose personal email PII (use opaque updatedByUid).'
    );
  }
  const govRuleBlock =
    input.rulesRaw.match(/function\s+isValidGovernanceRuntimeConfig\s*\([^)]*\)\s*\{[\s\S]*?\}/)?.[0] ??
    '';
  if (govRuleBlock.includes('updatedByEmail')) {
    issues.push(
      'Privacy violation: isValidGovernanceRuntimeConfig() in firestore.rules must not permit personal email PII (use opaque updatedByUid).'
    );
  }

  return issues;
}

export function auditAgentsContract(repoRoot: string): string[] {
  const agentsPath = path.join(repoRoot, 'AGENTS.md');
  if (!fs.existsSync(agentsPath)) {
    return [
      'AGENTS.md is missing at the repository root. Maintain AGENTS.md so AI and human developers follow release, schema, and governance playbooks.',
    ];
  }

  const content = fs.readFileSync(agentsPath, 'utf8');
  const issues: string[] = [];
  const requiredTokens = [
    'npm run doctor',
    'npm run verify',
    'releaseManifest.ts',
    'firestore.rules',
    '500',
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
  return issues;
}

/**
 * Full governance & AI-developer contract audit executed by `npm run doctor`.
 */
export function auditGovernanceAndDevContract(repoRoot: string): string[] {
  const issues: string[] = [];

  const pkgPath = path.join(repoRoot, 'package.json');
  let packageVersion = '';
  if (!fs.existsSync(pkgPath)) {
    issues.push('package.json not found when auditing governance version parity.');
  } else {
    const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8')) as { version?: string };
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

  // Verify Firestore blueprint <-> security rules <-> course catalog parity
  const blueprintPath = path.join(repoRoot, 'firebase-blueprint.json');
  const rulesPath = path.join(repoRoot, 'firestore.rules');
  if (!fs.existsSync(blueprintPath)) {
    issues.push('firebase-blueprint.json is missing at the repository root.');
  } else if (!fs.existsSync(rulesPath)) {
    issues.push('firestore.rules is missing at the repository root.');
  } else {
    issues.push(
      ...auditFirestoreBlueprintRulesParity({
        blueprintRaw: fs.readFileSync(blueprintPath, 'utf8'),
        rulesRaw: fs.readFileSync(rulesPath, 'utf8'),
        courseIds: COURSE_CATALOG.map((c) => c.id),
      })
    );
  }

  issues.push(...auditAgentsContract(repoRoot));
  return issues;
}
