import assert from 'node:assert/strict';
import test from 'node:test';
import { COURSE_CATALOG } from '../../data/courseCatalog.ts';
import { buildDefaultPlannerState } from '../studyPlannerEngine.ts';
import {
  DEFAULT_GOVERNANCE_CONFIG,
  isAppVersionBelowRecommended,
  isCourseVisibleInSwitcher,
  isMaintainerAccount,
  sanitizeGovernanceRuntimeConfig,
} from './governancePolicy.ts';
import {
  isGovernanceCloudWritesPaused,
  setActiveGovernanceFeatureFlags,
} from './governanceFlagRuntime.ts';
import {
  COURSE_RELEASE_MANIFEST,
  detectPendingLearnerUpdates,
  getCurrentSeenCourseRevisions,
  WORKBENCH_APP_VERSION,
} from './releaseManifest.ts';
import { runRuntimeIntegrityAudit } from './runtimeIntegrityAudit.ts';

test('releaseManifest tracks real semver and every registered course in COURSE_CATALOG', () => {
  assert.match(WORKBENCH_APP_VERSION, /^\d+\.\d+\.\d+$/);
  for (const entry of COURSE_CATALOG) {
    const spec = COURSE_RELEASE_MANIFEST[entry.id];
    assert.ok(spec, `Missing COURSE_RELEASE_MANIFEST entry for ${entry.id}`);
    assert.ok(spec.unitCount > 0, `Expected positive unitCount for ${entry.id}`);
    assert.ok(spec.curatedItemCount > 0, `Expected positive curatedItemCount for ${entry.id}`);
    assert.ok(spec.contentRevision >= 1, `Expected contentRevision >= 1 for ${entry.id}`);
  }
});

test('detectPendingLearnerUpdates stays silent for fresh learners and notifies returning Probability v1 learners', () => {
  const emptyPlanner = buildDefaultPlannerState();
  const emptyProb = {
    activeModuleId: 'prob-m1',
    completedProblemIds: [],
    passedTrapIds: [],
    attemptsByItemId: {},
  };

  // Fresh learner: zero banners
  const fresh = detectPendingLearnerUpdates({
    seenRevisions: getCurrentSeenCourseRevisions(),
    hasStoredSeenRevisions: true,
    probabilityProgress: emptyProb,
    plannerState: emptyPlanner,
    rustCompletedCount: 0,
  });
  assert.equal(fresh.length, 0);

  // Returning learner who saw Probability v1 (6 modules) and has 6 scheduled modules in Study Plan
  const legacyPlanner = {
    ...emptyPlanner,
    isConfigured: true,
    blocks: ['prob-m1', 'prob-m2', 'prob-m3', 'prob-m4', 'prob-m5', 'prob-m6'].map((moduleId, idx) => ({
      id: `blk-prob-${idx}`,
      courseId: 'probability' as const,
      moduleId,
      lessonId: idx + 1,
      date: '2026-12-06',
      startTime: '19:00',
      durationMinutes: 30,
      kind: 'lesson-tasks' as const,
      title: `Prob ${idx + 1}`,
      subtitle: 'Legacy block',
      status: 'scheduled' as const,
      taskIds: [],
    })),
  };

  const returning = detectPendingLearnerUpdates({
    seenRevisions: { ...getCurrentSeenCourseRevisions(), probability: 1 },
    hasStoredSeenRevisions: true,
    probabilityProgress: {
      ...emptyProb,
      completedProblemIds: ['prob-m1-p1'],
    },
    plannerState: legacyPlanner,
    rustCompletedCount: 3,
  });

  assert.equal(returning.length, 1);
  assert.equal(returning[0].courseId, 'probability');
  assert.equal(returning[0].fromRevision, 1);
  assert.equal(returning[0].toRevision, COURSE_RELEASE_MANIFEST.probability.contentRevision);
  assert.equal(returning[0].requiresPlannerSync, true);
  assert.equal(returning[0].missingUnitCount, 4);

  // Returning Signals & Systems v1 learner receives v2 update notice
  const returningSignals = detectPendingLearnerUpdates({
    seenRevisions: { ...getCurrentSeenCourseRevisions(), 'signals-systems': 1 },
    hasStoredSeenRevisions: true,
    probabilityProgress: emptyProb,
    signalsProgress: {
      activeModuleId: 'sns-m1',
      completedProblemIds: ['sns-m1-p1'],
      passedTrapIds: [],
      attemptsByItemId: {},
    },
    plannerState: emptyPlanner,
    rustCompletedCount: 0,
  });
  assert.equal(returningSignals.length, 1);
  assert.equal(returningSignals[0].courseId, 'signals-systems');
  assert.equal(returningSignals[0].fromRevision, 1);
  assert.equal(returningSignals[0].toRevision, COURSE_RELEASE_MANIFEST['signals-systems'].contentRevision);
});

test('isMaintainerAccount authorizes only verified admin claims or admin/maintainer roles', () => {
  assert.equal(isMaintainerAccount({ hasAdminClaim: true }), true);
  assert.equal(isMaintainerAccount({ adminDocRole: 'admin' }), true);
  assert.equal(isMaintainerAccount({ adminDocRole: 'maintainer' }), true);
  assert.equal(isMaintainerAccount({ adminDocRole: 'learner' }), false);
  assert.equal(isMaintainerAccount({ hasAdminClaim: false, adminDocRole: null }), false);
  assert.equal(isMaintainerAccount(null), false);
  assert.equal(isMaintainerAccount(undefined), false);
});

test('sanitizeGovernanceRuntimeConfig clamps inputs, strips invalid courses, and protects core Rust course', () => {
  const sanitized = sanitizeGovernanceRuntimeConfig({
    schemaVersion: 999,
    minRecommendedAppVersion: 'invalid-version',
    maintenanceBanner: {
      enabled: true,
      severity: 'nonexistent',
      message: 'A'.repeat(400),
      actionLabel: 'B'.repeat(100),
    },
    featureFlags: {
      aiCoachEnabled: false,
      customBankAuthoringEnabled: true,
      cloudSyncEnabled: true,
      readOnlyMaintenanceMode: true,
    },
    courseOverrides: {
      rust: { status: 'hidden', notice: 'Cannot hide core track' },
      probability: { status: 'maintenance', notice: 'Updating Week 14' },
      'unknown-course': { status: 'hidden' },
    },
  });

  assert.equal(sanitized.schemaVersion, 20);
  assert.equal(sanitized.minRecommendedAppVersion, DEFAULT_GOVERNANCE_CONFIG.minRecommendedAppVersion);
  assert.equal(sanitized.maintenanceBanner.severity, 'info');
  assert.equal(sanitized.maintenanceBanner.message.length, 280);
  assert.equal(sanitized.maintenanceBanner.actionLabel?.length, 48);
  assert.equal(sanitized.featureFlags.aiCoachEnabled, false);
  assert.equal(sanitized.featureFlags.readOnlyMaintenanceMode, true);
  // Core rust course demotes 'hidden' -> 'maintenance'
  assert.equal(sanitized.courseOverrides.rust?.status, 'maintenance');
  assert.equal(sanitized.courseOverrides.probability?.status, 'maintenance');
  assert.equal('unknown-course' in sanitized.courseOverrides, false);

  // Hidden course visibility: hidden for learners, visible for maintainers
  const hiddenConfig = sanitizeGovernanceRuntimeConfig({
    courseOverrides: { 'signals-systems': { status: 'hidden' } },
  });
  assert.equal(isCourseVisibleInSwitcher('signals-systems', hiddenConfig, false), false);
  assert.equal(isCourseVisibleInSwitcher('signals-systems', hiddenConfig, true), true);
});

test('runRuntimeIntegrityAudit passes 100% on live curriculum and warns on oversized storage', () => {
  const healthyReport = runRuntimeIntegrityAudit({
    governanceConfig: DEFAULT_GOVERNANCE_CONFIG,
    staleTaskCount: 0,
    tombstoneCount: 2,
    storageEntries: [{ key: 'rust-workbench-progress', bytes: 18_400 }],
  });

  assert.equal(healthyReport.overallStatus, 'pass');
  assert.equal(healthyReport.failedCount, 0);
  assert.equal(healthyReport.warningCount, 0);
  assert.equal(healthyReport.checks.length, 6);
  const cramCheck = healthyReport.checks.find((c) => c.id === 'math-cram-packs-integrity');
  assert.ok(cramCheck, 'math-cram-packs-integrity check should be present');
  assert.equal(cramCheck.status, 'pass');
  assert.equal(healthyReport.courseMatrix.length, COURSE_CATALOG.length);

  // Version & runtime write-pause enforcement
  assert.equal(isAppVersionBelowRecommended('2.7.0', '2.7.0'), false);
  assert.equal(isAppVersionBelowRecommended('2.6.9', '2.7.0'), true);
  assert.equal(isAppVersionBelowRecommended('2.7.0', '2.8.0'), true);
  setActiveGovernanceFeatureFlags({
    ...DEFAULT_GOVERNANCE_CONFIG.featureFlags,
    readOnlyMaintenanceMode: true,
  });
  assert.equal(isGovernanceCloudWritesPaused(), true);
  setActiveGovernanceFeatureFlags({
    ...DEFAULT_GOVERNANCE_CONFIG.featureFlags,
    cloudSyncEnabled: false,
  });
  assert.equal(isGovernanceCloudWritesPaused(), true);
  setActiveGovernanceFeatureFlags(DEFAULT_GOVERNANCE_CONFIG.featureFlags);
  assert.equal(isGovernanceCloudWritesPaused(), false);

  const bloatedReport = runRuntimeIntegrityAudit({
    governanceConfig: DEFAULT_GOVERNANCE_CONFIG,
    staleTaskCount: 0,
    tombstoneCount: 95,
    storageEntries: [{ key: 'rust-workbench-huge', bytes: 3_000_000 }],
  });
  assert.equal(bloatedReport.overallStatus, 'warn');
  assert.equal(bloatedReport.warningCount, 1);
});

test('auditGovernanceAndDevContract passes on live repo and catches version, fingerprint, changelog, and Firestore parity drift', async () => {
  const path = await import('node:path');
  const { fileURLToPath } = await import('node:url');
  const { COURSE_CATALOG } = await import('../../data/courseCatalog.ts');
  const { RELEASE_CHANGELOG } = await import('./releaseManifest.ts');
  const {
    auditFirestoreBlueprintRulesParity,
    auditGovernanceAndDevContract,
    auditGovernanceManifestConsistency,
  } = await import('../../../scripts/doctor/governanceAudit.ts');

  const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');

  // 1. Live repo passes all governance & AI-dev contract invariants
  assert.deepEqual(auditGovernanceAndDevContract(repoRoot), []);

  // 2. Detects package.json version drift, missing changelog entry, and unannounced course content growth
  const driftedManifest = {
    ...COURSE_RELEASE_MANIFEST,
    probability: {
      ...COURSE_RELEASE_MANIFEST.probability,
      unitCount: 11,
      curatedItemCount: 65,
    },
  };
  const driftIssues = auditGovernanceManifestConsistency({
    packageVersion: '2.3.0',
    appVersion: WORKBENCH_APP_VERSION,
    changelog: RELEASE_CHANGELOG.slice(1),
    manifest: driftedManifest,
    courses: COURSE_CATALOG,
  });
  assert.ok(driftIssues.some((i) => i.includes('Version drift')));
  assert.ok(driftIssues.some((i) => i.includes('Changelog drift')));
  assert.ok(driftIssues.some((i) => i.includes('Unannounced content drift in course "probability"')));

  // 3. Detects Firestore blueprint <-> rules parity gaps & PII leakage in /governance/runtime
  const brokenParity = auditFirestoreBlueprintRulesParity({
    blueprintRaw: JSON.stringify({
      entities: {
        CourseProgressDoc: { properties: { courseId: { enum: ['rust'] } } },
        GovernanceRuntimeConfig: { properties: { updatedByEmail: { type: 'string' } } },
      },
      firestore: {
        '/governance/{docId}': {},
        '/auditLogs/{logId}': {},
      },
    }),
    rulesRaw: `
      function isValidCourseId(cid) { return cid in ['rust']; }
      function isValidGovernanceRuntimeConfig(data) {
        return data.courseOverrides.keys().hasOnly(['rust']) && 'updatedByEmail' in data;
      }
      match /governance/{docId} { allow get: if true; }
    `,
    courseIds: ['rust', 'probability'],
  });
  assert.ok(brokenParity.some((i) => i.includes('/auditLogs/{logId}')));
  assert.ok(brokenParity.some((i) => i.includes('Course "probability" is missing from firebase-blueprint.json')));
  assert.ok(brokenParity.some((i) => i.includes('Course "probability" is missing from isValidCourseId()')));
  assert.ok(brokenParity.some((i) => i.includes('Privacy violation')));
});

