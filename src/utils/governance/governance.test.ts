import assert from 'node:assert/strict';
import test from 'node:test';
import { buildDefaultPlannerState } from '../studyPlannerEngine.ts';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  DEFAULT_GOVERNANCE_CONFIG,
  isCourseVisibleInSwitcher,
  isMaintainerAccount,
  sanitizeGovernanceRuntimeConfig,
} from './governancePolicy.ts';
import {
  COURSE_RELEASE_MANIFEST,
  detectPendingLearnerUpdates,
  getCurrentSeenCourseRevisions,
  WORKBENCH_APP_VERSION,
} from './releaseManifest.ts';
import { runRuntimeIntegrityAudit } from './runtimeIntegrityAudit.ts';

test('releaseManifest tracks real semver and all 5 registered courses', () => {
  assert.match(WORKBENCH_APP_VERSION, /^\d+\.\d+\.\d+$/);
  assert.equal(COURSE_RELEASE_MANIFEST.probability.unitCount, 10);
  assert.equal(COURSE_RELEASE_MANIFEST.probability.curatedItemCount, 59);
  assert.equal(COURSE_RELEASE_MANIFEST.rust.unitCount, 14);
  assert.equal(COURSE_RELEASE_MANIFEST.ieee754.unitCount, 4);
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
    seenRevisions: { rust: 4, ieee754: 2, probability: 1 },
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
  assert.equal(returning[0].toRevision, 2);
  assert.equal(returning[0].requiresPlannerSync, true);
  assert.equal(returning[0].missingUnitCount, 4);
});

test('isMaintainerAccount enforces strict exact email match and rejects lookalikes', () => {
  assert.equal(isMaintainerAccount(BOOTSTRAPPED_ADMIN_EMAIL), true);
  assert.equal(isMaintainerAccount(`  ${BOOTSTRAPPED_ADMIN_EMAIL.toUpperCase()}  `), true);
  assert.equal(isMaintainerAccount('attacker+' + BOOTSTRAPPED_ADMIN_EMAIL), false);
  assert.equal(isMaintainerAccount('fahrezapurnomo162@gmail.com.evil.test'), false);
  assert.equal(isMaintainerAccount(null), false);
  assert.equal(isMaintainerAccount(''), false);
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
  assert.equal(healthyReport.checks.length, 5);
  assert.equal(healthyReport.courseMatrix.length, 5);

  const bloatedReport = runRuntimeIntegrityAudit({
    governanceConfig: DEFAULT_GOVERNANCE_CONFIG,
    staleTaskCount: 0,
    tombstoneCount: 95,
    storageEntries: [{ key: 'rust-workbench-huge', bytes: 3_000_000 }],
  });
  assert.equal(bloatedReport.overallStatus, 'warn');
  assert.equal(bloatedReport.warningCount, 1);
});
