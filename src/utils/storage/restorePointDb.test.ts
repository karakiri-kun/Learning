import test from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { WorkbenchProgressBackup } from '../progressBackup.ts';
import {
  captureRestorePoint,
  computeRestorePointDiff,
  deleteRestorePoint,
  getRestorePoint,
  LAST_AUTO_RESTORE_POINT_DAY_KEY,
  listRestorePoints,
  MAX_RESTORE_POINTS,
  maybeCaptureDailyRestorePoint,
  resetRestorePointsForTest,
  summarizeBackupPayload,
} from './restorePointDb.ts';
import { TimeTravelSnapshotsPanel } from '../../components/rules/TimeTravelSnapshotsPanel.tsx';

function makeBackup(overrides: Partial<WorkbenchProgressBackup> = {}): WorkbenchProgressBackup {
  return {
    schema: 'rust-workbench-progress.v2',
    exportedAt: '2026-12-26T10:00:00.000Z',
    activeLessonId: 1,
    completedLessons: [1, 2],
    completedTaskIds: ['l1-t1'],
    codeByLesson: {},
    quirkHistoryByLesson: {},
    mathProgress: {
      probability: {
        activeModuleId: 'prob-m1',
        completedProblemIds: ['p1', 'p2'],
        passedTrapIds: ['t1'],
        attemptsByItemId: {},
      },
    },
    fsrsDeck: {
      'probability:p1': { s: 4, d: 5, due: 2000, last: 1000, r: 1, l: 0, st: 2 },
    },
    ...overrides,
  };
}

test('restorePointDb enforces 7-snapshot ring buffer cap, sorts newest-first, and supports delete', async () => {
  resetRestorePointsForTest();

  const capturedIds: string[] = [];
  for (let i = 1; i <= 9; i += 1) {
    const meta = await captureRestorePoint(
      i % 2 === 0 ? 'manual' : 'pre-import',
      makeBackup({ completedLessons: Array.from({ length: i }, (_, idx) => idx + 1) }),
      1_700_000_000_000 + i * 1_000
    );
    capturedIds.push(meta.id);
  }

  const list = await listRestorePoints();
  assert.equal(list.length, MAX_RESTORE_POINTS);
  assert.equal(list[0].id, capturedIds[8], 'Newest snapshot must be first');
  assert.equal(list[6].id, capturedIds[2], 'Oldest surviving snapshot must be #3');
  assert.equal(list[0].summary.rustLessons, 9);
  assert.equal(list[0].summary.mathItems, 3);
  assert.equal(list[0].summary.fsrsCards, 1);

  assert.equal(await getRestorePoint(capturedIds[0]), null, 'Snapshot #1 must be evicted');
  assert.equal(await getRestorePoint(capturedIds[1]), null, 'Snapshot #2 must be evicted');
  assert.ok(await getRestorePoint(capturedIds[8]), 'Newest snapshot payload must be retrievable');

  const deleted = await deleteRestorePoint(capturedIds[8]);
  assert.equal(deleted, true);
  assert.equal((await listRestorePoints()).length, MAX_RESTORE_POINTS - 1);

  resetRestorePointsForTest();
});

test('computeRestorePointDiff emits crisp singular/plural deltas and empty array when identical', () => {
  const snapshot = { rustLessons: 12, mathItems: 21, fsrsCards: 6, exams: 3 };
  const current = { rustLessons: 10, mathItems: 20, fsrsCards: 20, exams: 4 };

  const diffs = computeRestorePointDiff(snapshot, current);
  assert.deepEqual(diffs, [
    { key: 'rustLessons', delta: 2, label: '+2 lessons' },
    { key: 'mathItems', delta: 1, label: '+1 math item' },
    { key: 'fsrsCards', delta: -14, label: '-14 FSRS cards' },
    { key: 'exams', delta: -1, label: '-1 exam' },
  ]);

  assert.deepEqual(computeRestorePointDiff(current, current), []);

  const summary = summarizeBackupPayload(makeBackup(), 2);
  assert.deepEqual(summary, { rustLessons: 2, mathItems: 3, fsrsCards: 1, exams: 2 });
});

test('maybeCaptureDailyRestorePoint runs at most once per local calendar day', async () => {
  resetRestorePointsForTest();

  const store = new Map<string, string>();
  const originalWindow = (globalThis as { window?: unknown }).window;
  (globalThis as { window?: unknown }).window = {
    localStorage: {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => {
        store.set(key, value);
      },
      removeItem: (key: string) => {
        store.delete(key);
      },
    },
  };

  try {
    let payloadCalls = 0;
    const getPayload = () => {
      payloadCalls += 1;
      return makeBackup();
    };

    const day1Morning = new Date(2026, 11, 26, 9, 0, 0).getTime();
    const day1Evening = new Date(2026, 11, 26, 21, 30, 0).getTime();
    const day2Morning = new Date(2026, 11, 27, 8, 15, 0).getTime();

    const first = await maybeCaptureDailyRestorePoint(getPayload, day1Morning);
    assert.ok(first, 'First daily call must capture a restore point');
    assert.equal(first.reason, 'auto-daily');
    assert.equal(payloadCalls, 1);
    assert.equal(store.get(LAST_AUTO_RESTORE_POINT_DAY_KEY), '2026-12-26');

    const second = await maybeCaptureDailyRestorePoint(getPayload, day1Evening);
    assert.equal(second, null, 'Second call on same day must be skipped');
    assert.equal(payloadCalls, 1, 'getPayload must not be invoked when already captured today');

    const third = await maybeCaptureDailyRestorePoint(getPayload, day2Morning);
    assert.ok(third, 'Next calendar day must capture a fresh auto-daily restore point');
    assert.equal(payloadCalls, 2);
    assert.equal(store.get(LAST_AUTO_RESTORE_POINT_DAY_KEY), '2026-12-27');
  } finally {
    if (originalWindow === undefined) {
      delete (globalThis as { window?: unknown }).window;
    } else {
      (globalThis as { window?: unknown }).window = originalWindow;
    }
    resetRestorePointsForTest();
  }
});

test('TimeTravelSnapshotsPanel renders cleanly in SSR without window or indexedDB', () => {
  const html = renderToStaticMarkup(
    createElement(TimeTravelSnapshotsPanel, {
      onExportProgress: () => makeBackup(),
      onRestoreBackupJson: () => {},
    })
  );

  assert.ok(html.includes('time-travel-snapshots-panel'));
  assert.ok(html.includes('Create Snapshot Now'));
  assert.ok(html.includes('snapshots stored'));
});
