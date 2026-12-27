import assert from 'node:assert/strict';
import test from 'node:test';
import React from 'react';
import type { MathCourseProgress } from '../types/course.ts';
import { renderHtml, noop } from '../testUtils/ssrRender.ts';
import { KnowledgeGraphModal } from '../components/navigation/KnowledgeGraphModal.tsx';
import { MasteryObservatoryModal } from '../components/diagnostics/MasteryObservatoryModal.tsx';
import {
  deriveProgressCourseIds,
  ENROLLED_COURSES_STORAGE_KEY,
  mergeEnrolledCourseIds,
  resolveInitialEnrolledCourseIds,
  sanitizeEnrolledCourseIds,
} from './courseEnrollment.ts';
import { mergeCloudAndLocalWorkbenchState, sanitizeWorkbenchCloudPayload } from './cloudSyncMerge.ts';
import { buildKnowledgeGraphLayout } from './pedagogy/knowledgeGraphLayout.ts';
import { buildMasteryObservatorySnapshot } from './diagnostics/masteryAnalyticsEngine.ts';
import { DEFAULT_MASTERY_STATS } from './mastery/masteryModel.ts';

function makeMathProgress(
  overrides: Partial<MathCourseProgress> = {}
): MathCourseProgress {
  return {
    activeModuleId: 'm1',
    completedProblemIds: [],
    passedTrapIds: [],
    attemptsByItemId: {},
    ...overrides,
  };
}

test('sanitizeEnrolledCourseIds validates, filters invalid values, and deduplicates preserving order', () => {
  assert.deepEqual(sanitizeEnrolledCourseIds(null), []);
  assert.deepEqual(sanitizeEnrolledCourseIds('rust'), []);
  assert.deepEqual(
    sanitizeEnrolledCourseIds(['probability', 'invalid-course', 'rust', 'probability', 42, 'ieee754']),
    ['probability', 'rust', 'ieee754']
  );
});

test('deriveProgressCourseIds returns only courses with saved Rust or math progress', () => {
  assert.deepEqual(deriveProgressCourseIds([], {}), []);

  const derived = deriveProgressCourseIds([1, 2], {
    probability: makeMathProgress({ completedProblemIds: ['p1'] }),
    'linear-algebra': makeMathProgress({ passedTrapIds: ['t1'] }),
    ieee754: makeMathProgress(),
  });

  assert.deepEqual(derived, ['rust', 'probability', 'linear-algebra']);
});

test('resolveInitialEnrolledCourseIds honors explicit storage (including empty) and auto-seeds when absent', () => {
  const mathProgress = {
    probability: makeMathProgress({ completedProblemIds: ['p1'] }),
    ieee754: makeMathProgress({ passedTrapIds: ['t1'] }),
  };

  // Absent key for existing user auto-seeds from progress
  assert.deepEqual(
    resolveInitialEnrolledCourseIds(null, [1], mathProgress),
    ['rust', 'probability', 'ieee754']
  );

  // Absent key for brand-new user starts empty
  assert.deepEqual(resolveInitialEnrolledCourseIds(null, [], {}), []);

  // Explicit empty array is honored even if user has saved progress (explicit unenroll)
  assert.deepEqual(resolveInitialEnrolledCourseIds('[]', [1], mathProgress), []);

  // Explicit list is sanitized and honored without forcing unenrolled progressed courses back in
  assert.deepEqual(
    resolveInitialEnrolledCourseIds(JSON.stringify(['probability', 'bogus', 'probability']), [1], mathProgress),
    ['probability']
  );

  // Corrupted JSON falls back cleanly to progress derivation
  assert.deepEqual(
    resolveInitialEnrolledCourseIds('{bad-json', [1], mathProgress),
    ['rust', 'probability', 'ieee754']
  );

  assert.equal(ENROLLED_COURSES_STORAGE_KEY, 'rbw.enrolledCourses.v1');
});

test('mergeEnrolledCourseIds performs order-preserving union merge', () => {
  assert.deepEqual(
    mergeEnrolledCourseIds(['rust', 'probability'], ['probability', 'ieee754']),
    ['rust', 'probability', 'ieee754']
  );
  assert.deepEqual(mergeEnrolledCourseIds(undefined, ['linear-algebra']), ['linear-algebra']);
  assert.deepEqual(mergeEnrolledCourseIds(['rust'], undefined), ['rust']);
});

test('cloudSyncMerge sanitizes and union-merges enrolledCourseIds', () => {
  const base = {
    schemaVersion: 2,
    activeCourseId: 'rust' as const,
    activeLessonId: 1,
    completedLessons: [],
    completedTaskIds: [],
    staleTaskIds: [],
    masteryStats: DEFAULT_MASTERY_STATS,
  };

  const sanitized = sanitizeWorkbenchCloudPayload({
    ...base,
    enrolledCourseIds: ['rust', 'probability', 'rust'] as unknown as ('rust' | 'probability')[],
  });
  assert.deepEqual(sanitized.enrolledCourseIds, ['rust', 'probability']);

  const merged = mergeCloudAndLocalWorkbenchState({
    local: { ...base, enrolledCourseIds: ['rust', 'ieee754'] },
    cloud: { ...base, enrolledCourseIds: ['probability', 'ieee754'] },
  });
  assert.deepEqual(merged.enrolledCourseIds, ['rust', 'ieee754', 'probability']);
});

test('buildKnowledgeGraphLayout with allowedCourseIds scopes nodes, lanes, clusters, and bridges', () => {
  const full = buildKnowledgeGraphLayout({ courseFilter: 'all' });
  const scoped = buildKnowledgeGraphLayout({
    courseFilter: 'all',
    allowedCourseIds: ['rust', 'ieee754'],
  });

  assert.equal(scoped.lanes.length, 2);
  assert.equal(scoped.clusters.length, 2);
  assert.deepEqual(
    scoped.lanes.map((l) => l.courseId),
    ['rust', 'ieee754']
  );
  assert.ok(scoped.nodes.length > 0 && scoped.nodes.length < full.nodes.length);
  for (const node of scoped.nodes) {
    assert.ok(node.courseId === 'rust' || node.courseId === 'ieee754');
    for (const link of node.crossCourseLinks) {
      assert.ok(link.targetCourseId === 'rust' || link.targetCourseId === 'ieee754');
    }
  }
  const nodeIds = new Set(scoped.nodes.map((n) => n.id));
  for (const edge of scoped.edges) {
    assert.ok(nodeIds.has(edge.sourceId) && nodeIds.has(edge.targetId));
  }
});

test('buildMasteryObservatorySnapshot with enrolledCourseIds scopes courseReadiness and overallReadinessPct', () => {
  const full = buildMasteryObservatorySnapshot({
    nowMs: 1_750_000_000_000,
    fsrsDeck: {},
    mockExamHistory: [],
    focusDriftLog: [],
    recentAttempts: [],
    plannerBlocks: [],
    plannerSessionLogs: [],
    completedLessons: [1, 2, 3, 4, 5, 6, 7],
    mathProgressByCourse: {
      probability: makeMathProgress({ completedProblemIds: ['p1'] }),
    },
  });
  assert.equal(full.courseReadiness.length, 8);

  const scoped = buildMasteryObservatorySnapshot({
    nowMs: 1_750_000_000_000,
    fsrsDeck: {},
    mockExamHistory: [],
    focusDriftLog: [],
    recentAttempts: [],
    plannerBlocks: [],
    plannerSessionLogs: [],
    completedLessons: [1, 2, 3, 4, 5, 6, 7],
    mathProgressByCourse: {
      probability: makeMathProgress({ completedProblemIds: ['p1'] }),
    },
    enrolledCourseIds: ['rust'],
  });

  assert.equal(scoped.courseReadiness.length, 1);
  assert.equal(scoped.courseReadiness[0].courseId, 'rust');
  assert.equal(scoped.overallReadinessPct, scoped.courseReadiness[0].readinessPct);
  assert.notEqual(scoped.overallReadinessPct, full.overallReadinessPct);
});

test('KnowledgeGraphModal with enrolledCourseIds=[] renders honest empty state without dumping All Courses (8)', () => {
  const html = renderHtml(
    React.createElement(KnowledgeGraphModal, {
      isOpen: true,
      onClose: noop,
      enrolledCourseIds: [],
      onJumpToTarget: noop,
    })
  );

  assert.match(html, /data-testid="kg-empty-enrolled-state"/);
  assert.match(html, /data-testid="kg-open-manage-courses-btn"/);
  assert.match(html, /data-testid="kg-explore-all-btn"/);
  assert.match(html, /No courses in My Courses yet/);
  assert.doesNotMatch(html, /All Courses \(8\)/);
  assert.doesNotMatch(html, /data-testid="knowledge-graph-canvas"/);
});

test('MasteryObservatoryModal with enrolledCourseIds=[] renders honest empty state without dumping 8 course cards', () => {
  const html = renderHtml(
    React.createElement(MasteryObservatoryModal, {
      isOpen: true,
      onClose: noop,
      enrolledCourseIds: [],
    })
  );

  assert.match(html, /data-testid="observatory-empty-enrolled-state"/);
  assert.match(html, /data-testid="observatory-open-manage-courses-btn"/);
  assert.match(html, /data-testid="observatory-preview-all-btn"/);
  assert.match(html, /No courses in My Courses yet/);
  assert.doesNotMatch(html, /data-testid="observatory-course-rust"/);
});
