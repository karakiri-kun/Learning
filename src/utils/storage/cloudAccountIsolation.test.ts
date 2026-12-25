import assert from 'node:assert/strict';
import test from 'node:test';
import { withMockLocalStorage } from '../../testUtils/mockStorage.ts';
import { CLOUD_SCHEMA_VERSION, type CloudWorkbenchPayload } from '../cloudSyncMerge.ts';
import { DEFAULT_MASTERY_STATS } from '../masteryEngine.ts';
import {
  LAST_CLOUD_OWNER_UID_KEY,
  readLastCloudOwnerUid,
  resolveAccountScopedHydration,
  writeLastCloudOwnerUid,
} from './cloudAccountIsolation.ts';

function makeUserAPayload(): CloudWorkbenchPayload {
  return {
    schemaVersion: CLOUD_SCHEMA_VERSION,
    activeCourseId: 'rust',
    activeLessonId: 5,
    completedLessons: [1, 2, 3, 4],
    completedTaskIds: ['l1-t1', 'l2-t1', 'l3-t1'],
    staleTaskIds: [],
    deletedCustomProblemIds: ['user-a-deleted'],
    masteryStats: {
      ...DEFAULT_MASTERY_STATS,
      totalAnswered: 42,
      totalCorrect: 38,
      passedQuestionIds: ['q-user-a'],
      solvedDrillIds: ['drill-user-a'],
    },
    fsrsDeck: {
      'rust:kc-l1-1': { s: 10, d: 4, due: 9000, last: 5000, r: 5, l: 0, st: 2 },
    },
    cramBkt: {
      version: 1,
      byConceptId: {
        'concept-a': {
          conceptId: 'concept-a',
          stageId: 's1',
          pMastery: 0.91,
          attempts: 6,
          correctCount: 6,
          consecutiveMisses: 0,
          streak: 6,
          taught: true,
          needsReTeach: false,
          nextSeedCounter: 7,
          lastPracticedAt: 5000,
        },
      },
    },
    focusAudioPresets: [],
  };
}

function makeUserBCloudPayload(): CloudWorkbenchPayload {
  return {
    schemaVersion: CLOUD_SCHEMA_VERSION,
    activeCourseId: 'probability',
    activeLessonId: 2,
    completedLessons: [1],
    completedTaskIds: ['l1-t1'],
    staleTaskIds: [],
    deletedCustomProblemIds: [],
    masteryStats: {
      ...DEFAULT_MASTERY_STATS,
      totalAnswered: 7,
      totalCorrect: 6,
      passedQuestionIds: ['q-user-b'],
      solvedDrillIds: ['drill-user-b'],
    },
    fsrsDeck: {
      'probability:prob-m1-p1': { s: 3, d: 5, due: 4000, last: 2000, r: 1, l: 0, st: 2 },
    },
    cramBkt: { version: 1, byConceptId: {} },
    focusAudioPresets: [],
  };
}

test('same-user and first-time sign-in preserve monotonic local + cloud progress merge', () => {
  const local = makeUserAPayload();
  const cloud = makeUserBCloudPayload();

  for (const previousOwnerUid of [null, 'uid-user-a']) {
    const res = resolveAccountScopedHydration({
      previousOwnerUid,
      signedInUid: 'uid-user-a',
      localPayload: local,
      cloudState: cloud,
      localCustomProblems: [
        {
          problemId: 'local-p1',
          modality: 'predict-rustc',
          lessonId: 1,
          microSkillId: 'kc-l1-1',
          title: 'Local P1',
          difficulty: 'foundation',
          payload: {},
          updatedAtMs: 1000,
        },
      ],
      cloudProblems: [],
      localAttempts: [
        {
          id: 'att-local',
          problemId: 'p1',
          microSkillId: 'kc-l1-1',
          modality: 'predict-rustc',
          lessonId: 1,
          passed: true,
          durationMs: 1000,
          createdAtMs: 2000,
        },
      ],
      cloudAttempts: [],
      localAiPredictQuestions: [],
    });

    assert.equal(res.isDifferentAccount, false);
    assert.deepEqual(res.mergedPayload.completedLessons, [1, 2, 3, 4]);
    assert.ok(res.mergedPayload.masteryStats.passedQuestionIds?.includes('q-user-a'));
    assert.ok(res.mergedPayload.masteryStats.passedQuestionIds?.includes('q-user-b'));
    assert.equal(res.mergedCustomRecords.length, 1);
    assert.equal(res.mergedAttempts.length, 1);
  }
});

test('different-user sign-in with remote snapshot isolates accounts and never merges User A progress', () => {
  const userALocal = makeUserAPayload();
  const userBCloud = makeUserBCloudPayload();

  const res = resolveAccountScopedHydration({
    previousOwnerUid: 'uid-user-a',
    signedInUid: 'uid-user-b',
    localPayload: userALocal,
    cloudState: userBCloud,
    localCustomProblems: [
      {
        problemId: 'user-a-problem',
        modality: 'predict-rustc',
        lessonId: 1,
        microSkillId: 'kc-l1-1',
        title: 'User A Problem',
        difficulty: 'foundation',
        payload: {},
        updatedAtMs: 1000,
      },
    ],
    cloudProblems: [
      {
        problemId: 'user-b-problem',
        modality: 'predict-rustc',
        lessonId: 1,
        microSkillId: 'kc-l1-1',
        title: 'User B Problem',
        difficulty: 'foundation',
        payload: {},
        updatedAtMs: 1000,
      },
    ],
    localAttempts: [
      {
        id: 'att-user-a',
        problemId: 'p-a',
        microSkillId: 'kc-l1-1',
        modality: 'predict-rustc',
        lessonId: 1,
        passed: true,
        durationMs: 1000,
        createdAtMs: 2000,
      },
    ],
    cloudAttempts: [],
    localAiPredictQuestions: [],
  });

  assert.equal(res.isDifferentAccount, true);
  assert.deepEqual(res.mergedPayload.completedLessons, [1]);
  assert.equal(res.mergedPayload.activeCourseId, 'probability');
  assert.equal(res.mergedPayload.masteryStats.totalAnswered, 7);
  assert.equal(res.mergedPayload.masteryStats.passedQuestionIds?.includes('q-user-a'), false);
  assert.equal(res.mergedPayload.masteryStats.passedQuestionIds?.includes('q-user-b'), true);
  assert.equal(res.mergedPayload.fsrsDeck?.['rust:kc-l1-1'], undefined);
  assert.ok(res.mergedPayload.fsrsDeck?.['probability:prob-m1-p1']);
  assert.deepEqual(
    res.mergedCustomRecords.map((r) => r.problemId),
    ['user-b-problem']
  );
  assert.deepEqual(res.mergedAttempts, []);
});

test('different-user sign-in with NO remote snapshot starts from clean default progress', () => {
  const userALocal = makeUserAPayload();

  const res = resolveAccountScopedHydration({
    previousOwnerUid: 'uid-user-a',
    signedInUid: 'uid-user-new',
    localPayload: userALocal,
    cloudState: null,
    localCustomProblems: [
      {
        problemId: 'user-a-problem',
        modality: 'predict-rustc',
        lessonId: 1,
        microSkillId: 'kc-l1-1',
        title: 'User A Problem',
        difficulty: 'foundation',
        payload: {},
        updatedAtMs: 1000,
      },
    ],
    cloudProblems: [],
    localAttempts: [
      {
        id: 'att-user-a',
        problemId: 'p-a',
        microSkillId: 'kc-l1-1',
        modality: 'predict-rustc',
        lessonId: 1,
        passed: true,
        durationMs: 1000,
        createdAtMs: 2000,
      },
    ],
    cloudAttempts: [],
    localAiPredictQuestions: [],
  });

  assert.equal(res.isDifferentAccount, true);
  assert.equal(res.mergedPayload.activeLessonId, 1);
  assert.deepEqual(res.mergedPayload.completedLessons, []);
  assert.deepEqual(res.mergedPayload.completedTaskIds, []);
  assert.equal(res.mergedPayload.masteryStats.totalAnswered, 0);
  assert.deepEqual(res.mergedPayload.fsrsDeck, {});
  assert.deepEqual(res.mergedPayload.cramBkt, { version: 1, byConceptId: {} });
  assert.deepEqual(res.mergedCustomRecords, []);
  assert.deepEqual(res.mergedAttempts, []);
  assert.deepEqual(res.mergedAiPredictQuestions, []);
});

test('LAST_CLOUD_OWNER_UID_KEY persists and reads last cloud owner UID cleanly', async () => {
  await withMockLocalStorage((localStorage) => {
    assert.equal(readLastCloudOwnerUid(), null);
    writeLastCloudOwnerUid('uid-owner-1');
    assert.equal(localStorage.getItem(LAST_CLOUD_OWNER_UID_KEY), 'uid-owner-1');
    assert.equal(readLastCloudOwnerUid(), 'uid-owner-1');
  });
});
