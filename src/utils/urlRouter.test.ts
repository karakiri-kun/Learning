import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildWorkbenchDocumentTitle,
  buildWorkbenchUrl,
  parseWorkbenchUrl,
} from './urlRouter.ts';
import {
  CLOUD_SCHEMA_VERSION,
  mergeCloudAndLocalWorkbenchState,
  sanitizeWorkbenchCloudPayload,
} from './cloudSyncMerge.ts';
import { DEFAULT_MASTERY_STATS } from './masteryEngine.ts';

test('urlRouter parses and builds canonical course, lesson, module, and tab URLs cleanly', () => {
  assert.deepEqual(parseWorkbenchUrl('/', ''), {});
  assert.deepEqual(parseWorkbenchUrl('/labs/chess', ''), { labId: 'chess-workbench' });
  assert.equal(buildWorkbenchUrl({ labId: 'chess-workbench' }), '/labs/chess');
  assert.deepEqual(parseWorkbenchUrl('/labs/chess', '?room= a1b2c3d4 '), {
    labId: 'chess-workbench',
    chessRoomCode: 'A1B2C3D4',
  });
  assert.deepEqual(parseWorkbenchUrl('/labs/chess', '?room=bad!'), {
    labId: 'chess-workbench',
  });
  assert.equal(
    buildWorkbenchUrl({ labId: 'chess-workbench', chessRoomCode: 'ABCD1234' }),
    '/labs/chess?room=ABCD1234'
  );

  assert.deepEqual(parseWorkbenchUrl('/course/rust/lesson/4', '?tab=mastery'), {
    courseId: 'rust',
    lessonId: 4,
    tab: 'mastery',
  });
  assert.deepEqual(parseWorkbenchUrl('/course/rust/lesson/2/mastery', ''), {
    courseId: 'rust',
    lessonId: 2,
    tab: 'mastery',
  });
  assert.deepEqual(parseWorkbenchUrl('/course/rust/courses', ''), {
    courseId: 'rust',
    tab: 'courses',
  });
  assert.deepEqual(parseWorkbenchUrl('/', '?course=probability&module=prob-m2'), {
    courseId: 'probability',
    moduleId: 'prob-m2',
  });

  assert.deepEqual(parseWorkbenchUrl('/course/probability/module/prob-m3', '?tab=cram'), {
    courseId: 'probability',
    moduleId: 'prob-m3',
    mathTab: 'cram',
  });
  assert.deepEqual(parseWorkbenchUrl('/course/probability/module/prob-m3', '?tab=cram&sub=mock'), {
    courseId: 'probability',
    moduleId: 'prob-m3',
    mathTab: 'cram',
    cramSub: 'mock',
  });
  assert.deepEqual(parseWorkbenchUrl('/course/probability/module/prob-m5', '?tab=cram&item=prob-m5-p3'), {
    courseId: 'probability',
    moduleId: 'prob-m5',
    mathTab: 'cram',
    itemId: 'prob-m5-p3',
  });
  assert.equal(
    buildWorkbenchUrl({ courseId: 'probability', moduleId: 'prob-m1', mathTab: 'cram', cramSub: 'tree' }),
    '/course/probability/module/prob-m1?tab=cram&sub=tree'
  );
  assert.equal(
    buildWorkbenchUrl({ courseId: 'probability', moduleId: 'prob-m5', mathTab: 'cram', itemId: 'prob-m5-p3' }),
    '/course/probability/module/prob-m5?tab=cram&item=prob-m5-p3'
  );
  assert.deepEqual(parseWorkbenchUrl('/course/signals-systems/module/sns-m5', '?tab=reference'), {
    courseId: 'signals-systems',
    moduleId: 'sns-m5',
    mathTab: 'reference',
  });
  assert.deepEqual(parseWorkbenchUrl('/course/ieee754/module/ieee-m1', '?tab=home'), {
    courseId: 'ieee754',
    moduleId: 'ieee-m1',
    mathTab: 'home',
  });
  assert.equal(
    buildWorkbenchUrl({ courseId: 'ieee754', moduleId: 'ieee-m1', mathTab: 'home' }),
    '/course/ieee754/module/ieee-m1?tab=home'
  );

  // Invalid or cross-course segments are ignored cleanly
  assert.deepEqual(parseWorkbenchUrl('/course/unknown/lesson/999', '?tab=bogus'), {});
  assert.deepEqual(parseWorkbenchUrl('/course/probability/module/invalid-mod', ''), {
    courseId: 'probability',
  });
  assert.deepEqual(parseWorkbenchUrl('/course/signals-systems/module/prob-m1', ''), {
    courseId: 'signals-systems',
  });

  assert.equal(
    buildWorkbenchUrl({ courseId: 'rust', lessonId: 1, tab: 'lesson' }),
    '/course/rust/lesson/1'
  );
  assert.equal(
    buildWorkbenchUrl({ courseId: 'rust', lessonId: 2, tab: 'courses' }),
    '/course/rust/lesson/2?tab=courses'
  );
  assert.equal(
    buildWorkbenchUrl({ courseId: 'ieee754', moduleId: 'ieee-m1', mathTab: 'today' }),
    '/course/ieee754/module/ieee-m1'
  );
  assert.equal(
    buildWorkbenchUrl({ courseId: 'probability', moduleId: 'prob-m5', tab: 'courses' }),
    '/course/probability/module/prob-m5'
  );
  assert.equal(
    buildWorkbenchUrl({ courseId: 'probability', moduleId: 'prob-m5', mathTab: 'cram' }),
    '/course/probability/module/prob-m5?tab=cram'
  );
  assert.equal(
    buildWorkbenchUrl({ courseId: 'probability', moduleId: 'prob-m5', mathTab: 'today' }),
    '/course/probability/module/prob-m5'
  );
  assert.equal(
    buildWorkbenchUrl({ courseId: 'signals-systems', moduleId: 'sns-m8', tab: 'courses' }),
    '/course/signals-systems/module/sns-m8'
  );
  assert.equal(
    buildWorkbenchUrl({ courseId: 'signals-systems', moduleId: 'sns-m8', mathTab: 'reference' }),
    '/course/signals-systems/module/sns-m8?tab=reference'
  );
  assert.equal(
    buildWorkbenchUrl({ courseId: 'linear-algebra' }),
    '/course/linear-algebra'
  );

  assert.equal(
    buildWorkbenchDocumentTitle({
      courseId: 'rust',
      lessonTitle: 'First Steps in Rust',
      displayLessonNumber: 1,
    }),
    'Topic 1: First Steps in Rust · Rust | Mastery Workbench'
  );
  assert.equal(
    buildWorkbenchDocumentTitle({
      courseId: 'probability',
      moduleTitle: 'Axioms & Bayes',
      moduleNumber: 1,
    }),
    'M1: Axioms & Bayes · Probability | Mastery Workbench'
  );
  assert.equal(
    buildWorkbenchDocumentTitle({
      courseId: 'signals-systems',
      moduleTitle: 'Z-Transform & ROC',
      moduleNumber: 5,
    }),
    'M5: Z-Transform & ROC · Signals & Systems | Mastery Workbench'
  );
});

test('cloudSyncMerge sanitizes and union-merges multi-course activeCourseId, probability, and signals mathProgress', () => {
  const merged = mergeCloudAndLocalWorkbenchState({
    local: {
      schemaVersion: CLOUD_SCHEMA_VERSION,
      activeCourseId: 'rust',
      activeLessonId: 2,
      completedLessons: [1],
      completedTaskIds: ['l1-t1'],
      staleTaskIds: [],
      masteryStats: DEFAULT_MASTERY_STATS,
      mathProgress: {
        probability: {
          activeModuleId: 'prob-m2',
          completedProblemIds: ['prob-m1-p1', 'prob-m2-p1'],
          passedTrapIds: ['prob-m1-t1'],
          attemptsByItemId: { 'prob-m1-p1': 2, 'prob-m2-p1': 1 },
        },
        signals: {
          activeModuleId: 'sns-m2',
          completedProblemIds: ['sns-m1-p1'],
          passedTrapIds: ['sns-m1-t1'],
          attemptsByItemId: { 'sns-m1-p1': 2 },
        },
      },
    },
    cloud: {
      schemaVersion: CLOUD_SCHEMA_VERSION,
      activeCourseId: 'signals-systems',
      activeLessonId: 3,
      completedLessons: [1, 2],
      completedTaskIds: ['l1-t1', 'l2-t1'],
      staleTaskIds: [],
      masteryStats: DEFAULT_MASTERY_STATS,
      mathProgress: {
        probability: {
          activeModuleId: 'prob-m3',
          completedProblemIds: ['prob-m1-p1', 'prob-m1-p2'],
          passedTrapIds: ['prob-m1-t2'],
          attemptsByItemId: { 'prob-m1-p1': 1, 'prob-m1-p2': 3 },
        },
        signals: {
          activeModuleId: 'sns-m5',
          completedProblemIds: ['sns-m1-p1', 'sns-m5-p1'],
          passedTrapIds: ['sns-m5-t1'],
          attemptsByItemId: { 'sns-m1-p1': 1, 'sns-m5-p1': 4 },
        },
      },
    },
  });

  assert.equal(merged.activeCourseId, 'signals-systems');
  assert.equal(merged.activeLessonId, 3);
  assert.deepEqual(merged.mathProgress?.probability?.activeModuleId, 'prob-m3');
  assert.deepEqual(
    merged.mathProgress?.probability?.completedProblemIds.sort(),
    ['prob-m1-p1', 'prob-m1-p2', 'prob-m2-p1']
  );
  assert.deepEqual(
    merged.mathProgress?.probability?.passedTrapIds.sort(),
    ['prob-m1-t1', 'prob-m1-t2']
  );
  assert.equal(merged.mathProgress?.probability?.attemptsByItemId['prob-m1-p1'], 2);
  assert.equal(merged.mathProgress?.probability?.attemptsByItemId['prob-m1-p2'], 3);
  assert.equal(merged.mathProgress?.signals?.activeModuleId, 'sns-m5');
  assert.deepEqual(
    merged.mathProgress?.signals?.completedProblemIds.sort(),
    ['sns-m1-p1', 'sns-m5-p1']
  );
  assert.deepEqual(
    merged.mathProgress?.signals?.passedTrapIds.sort(),
    ['sns-m1-t1', 'sns-m5-t1']
  );
  assert.equal(merged.mathProgress?.signals?.attemptsByItemId['sns-m1-p1'], 2);
  assert.equal(merged.mathProgress?.signals?.attemptsByItemId['sns-m5-p1'], 4);

  // Sanitization rejects invalid courseId and invalid moduleId
  const sanitized = sanitizeWorkbenchCloudPayload({
    schemaVersion: CLOUD_SCHEMA_VERSION,
    activeCourseId: 'not-a-real-course' as 'rust',
    activeLessonId: 1,
    completedLessons: [],
    completedTaskIds: [],
    staleTaskIds: [],
    masteryStats: DEFAULT_MASTERY_STATS,
    mathProgress: {
      probability: {
        activeModuleId: 'invalid-mod',
        completedProblemIds: ['prob-m1-p1'],
        passedTrapIds: [],
        attemptsByItemId: { 'prob-m1-p1': -5 },
      },
      signals: {
        activeModuleId: 'prob-m1',
        completedProblemIds: ['sns-m1-p1'],
        passedTrapIds: [],
        attemptsByItemId: { 'sns-m1-p1': -2 },
      },
    },
  });

  assert.equal(sanitized.activeCourseId, undefined);
  assert.equal(sanitized.mathProgress?.probability?.activeModuleId, 'prob-m1');
  assert.equal(sanitized.mathProgress?.probability?.attemptsByItemId['prob-m1-p1'], undefined);
  assert.equal(sanitized.mathProgress?.signals?.activeModuleId, 'sns-m1');
  assert.equal(sanitized.mathProgress?.signals?.attemptsByItemId['sns-m1-p1'], undefined);
});

test('urlRouter preserves recognized deep-link query params losslessly on round-trip', () => {
  const cases: Array<{ path: string; search: string; expected: string }> = [
    { path: '/labs/chess', search: '', expected: '/labs/chess' },
    { path: '/labs/chess', search: '?room=A1B2C3D4', expected: '/labs/chess?room=A1B2C3D4' },
    { path: '/labs/chess', search: '?tab=analytics', expected: '/labs/chess?tab=analytics' },
    {
      path: '/labs/chess',
      search: '?tab=analytics&sub=compare',
      expected: '/labs/chess?tab=analytics&sub=compare',
    },
    { path: '/labs/chess', search: '?tab=board', expected: '/labs/chess?tab=board' },
    { path: '/labs/chess', search: '?tab=puzzles', expected: '/labs/chess?tab=puzzles' },
    {
      path: '/labs/chess',
      search: '?tab=pvp&room=AB12CD',
      expected: '/labs/chess?tab=pvp&room=AB12CD',
    },
    { path: '/labs/chess', search: '?tab=bogus', expected: '/labs/chess' },
    { path: '/course/rust/lesson/3', search: '', expected: '/course/rust/lesson/3' },
    {
      path: '/course/ieee754/module/ieee-m1',
      search: '?view=lesson',
      expected: '/course/ieee754/module/ieee-m1?view=lesson',
    },
    {
      path: '/course/probability',
      search: '?tab=cram&sub=tree',
      expected: '/course/probability?tab=cram&sub=tree',
    },
    { path: '/labs/finance', search: '', expected: '/labs/finance' },
    { path: '/labs/finance', search: '?tab=ledger', expected: '/labs/finance?tab=ledger' },
    { path: '/labs/finance', search: '?tab=goals', expected: '/labs/finance?tab=goals' },
    { path: '/labs/finance', search: '?tab=debt', expected: '/labs/finance?tab=debt' },
    { path: '/labs/finance', search: '?tab=forecast', expected: '/labs/finance?tab=forecast' },
    { path: '/labs/finance', search: '?tab=stress', expected: '/labs/finance?tab=stress' },
    { path: '/labs/finance', search: '?tab=dossier', expected: '/labs/finance?tab=dossier' },
    { path: '/labs/finance', search: '?tab=overview', expected: '/labs/finance' },
    { path: '/labs/finance', search: '?tab=bogus', expected: '/labs/finance' },
    { path: '/labs/schedule', search: '', expected: '/labs/schedule' },
    { path: '/labs/schedule', search: '?tab=today', expected: '/labs/schedule' },
    { path: '/labs/schedule', search: '?tab=calendar', expected: '/labs/schedule?tab=calendar' },
    { path: '/labs/schedule', search: '?tab=plan', expected: '/labs/schedule?tab=plan' },
    { path: '/labs/schedule', search: '?tab=bogus', expected: '/labs/schedule' },
  ];

  for (const { path, search, expected } of cases) {
    assert.equal(buildWorkbenchUrl(parseWorkbenchUrl(path, search)), expected);
  }
});
