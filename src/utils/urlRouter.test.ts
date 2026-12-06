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

  assert.deepEqual(parseWorkbenchUrl('/course/rust/lesson/4', '?tab=mastery'), {
    courseId: 'rust',
    lessonId: 4,
    tab: 'mastery',
  });

  assert.deepEqual(parseWorkbenchUrl('/course/probability/module/prob-m3', ''), {
    courseId: 'probability',
    moduleId: 'prob-m3',
  });

  // Invalid segments are ignored cleanly
  assert.deepEqual(parseWorkbenchUrl('/course/unknown/lesson/999', '?tab=bogus'), {});
  assert.deepEqual(parseWorkbenchUrl('/course/probability/module/invalid-mod', ''), {
    courseId: 'probability',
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
    buildWorkbenchUrl({ courseId: 'ieee754', lessonId: 11, tab: 'lesson' }),
    '/course/ieee754/lesson/11'
  );
  assert.equal(
    buildWorkbenchUrl({ courseId: 'probability', moduleId: 'prob-m5', tab: 'courses' }),
    '/course/probability/module/prob-m5'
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
    'L1: First Steps in Rust · Rust Language | Mastery Workbench'
  );
  assert.equal(
    buildWorkbenchDocumentTitle({
      courseId: 'probability',
      moduleTitle: 'Axioms & Bayes',
      moduleNumber: 1,
    }),
    'M1: Axioms & Bayes · Probability | Mastery Workbench'
  );
});

test('cloudSyncMerge sanitizes and union-merges multi-course activeCourseId and probability mathProgress', () => {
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
      },
    },
    cloud: {
      schemaVersion: CLOUD_SCHEMA_VERSION,
      activeCourseId: 'probability',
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
      },
    },
  });

  assert.equal(merged.activeCourseId, 'probability');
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
    },
  });

  assert.equal(sanitized.activeCourseId, undefined);
  assert.equal(sanitized.mathProgress?.probability?.activeModuleId, 'prob-m1');
  assert.equal(sanitized.mathProgress?.probability?.attemptsByItemId['prob-m1-p1'], undefined);
});
