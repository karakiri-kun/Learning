import assert from 'node:assert/strict';
import test from 'node:test';
import { createDebouncedStorageController } from './useDebouncedStorage.ts';
import { scheduleIdleBackfill } from './useFsrsRetention.ts';
import { backfillFsrsDeckFromProgress } from '../utils/fsrs/fsrsGradeMapper.ts';
import {
  CATALOG_MATH_COURSE_IDS,
  COURSE_CATALOG,
  getMathCourseTotalItems,
  getMathModuleIdSet,
} from '../data/courseSummaryCatalog.ts';
import { loadCourseModuleCatalog } from '../data/courseModuleCatalogLoader.ts';
import { getMicroSkillById, getMicroSkillGraphSnapshot } from '../data/rustKcIndex.ts';

function createMemoryStorage() {
  const store = new Map<string, string>();
  let writes = 0;
  return {
    get writes() {
      return writes;
    },
    getItem(key: string) {
      return store.get(key) ?? null;
    },
    setItem(key: string, value: string) {
      writes += 1;
      store.set(key, value);
    },
  };
}

test('useDebouncedLocalStorage controller defers writes and flushes immediately on pagehide and beforeunload', () => {
  const storage = createMemoryStorage();
  const target = new EventTarget();
  const ctrl = createDebouncedStorageController<{ count: number }>({
    key: 'test.debounced.key',
    initialValue: { count: 0 },
    getStorage: () => storage,
  });
  const detach = ctrl.attachFlushListeners(target as unknown as Window);

  // 1. Scheduled debounced write does NOT block synchronously
  ctrl.schedule({ count: 1 }, 200);
  assert.equal(storage.getItem('test.debounced.key'), null);
  assert.equal(storage.writes, 0);

  // 2. pagehide flushes immediately with zero data loss
  target.dispatchEvent(new Event('pagehide'));
  assert.equal(storage.getItem('test.debounced.key'), JSON.stringify({ count: 1 }));
  assert.equal(storage.writes, 1);

  // 3. Subsequent beforeunload flushes new pending write immediately
  ctrl.schedule({ count: 2 }, 200);
  assert.equal(storage.writes, 1);
  target.dispatchEvent(new Event('beforeunload'));
  assert.equal(storage.getItem('test.debounced.key'), JSON.stringify({ count: 2 }));
  assert.equal(storage.writes, 2);

  // 4. Detach/unmount flushes any remaining pending write and removes listeners
  ctrl.schedule({ count: 3 }, 200);
  detach();
  assert.equal(storage.getItem('test.debounced.key'), JSON.stringify({ count: 3 }));
  assert.equal(storage.writes, 3);
});

test('scheduleIdleBackfill uses requestIdleCallback when available and cancels cleanly on unmount', () => {
  const scheduledCbs: Array<() => void> = [];
  let cancelledId: number | null = null;
  const host = {
    requestIdleCallback(cb: () => void) {
      scheduledCbs.push(cb);
      return 42;
    },
    cancelIdleCallback(id: number) {
      cancelledId = id;
    },
  };

  let backfilledDeckSize = 0;
  const cancel = scheduleIdleBackfill(() => {
    const deck = backfillFsrsDeckFromProgress(
      {},
      {
        probability: {
          activeModuleId: 'prob-m1',
          completedProblemIds: ['prob-m1-p1'],
          passedTrapIds: [],
          confidenceByItemId: {},
          attemptsByItemId: {},
          masteryTierByItemId: {},
        },
      },
      Date.now()
    );
    backfilledDeckSize = Object.keys(deck).length;
  }, host);

  // Must NOT run synchronously before idle callback fires
  assert.equal(backfilledDeckSize, 0);
  assert.equal(scheduledCbs.length, 1, 'Expected requestIdleCallback to be scheduled');

  scheduledCbs[0]();
  assert.equal(backfilledDeckSize, 1);

  // Cancelling before idle fires prevents execution and invokes cancelIdleCallback
  let ranAfterCancel = false;
  const cancelSecond = scheduleIdleBackfill(() => {
    ranAfterCancel = true;
  }, host);
  cancelSecond();
  assert.equal(cancelledId, 42);
  scheduledCbs[1]();
  assert.equal(ranAfterCancel, false);
  cancel();
});

test('scheduleIdleBackfill falls back to setTimeout when requestIdleCallback is unavailable', async () => {
  let ran = false;
  const cancel = scheduleIdleBackfill(
    () => {
      ran = true;
    },
    {},
    15
  );
  assert.equal(ran, false, 'Fallback timer must not run synchronously');
  await new Promise((resolve) => setTimeout(resolve, 40));
  assert.equal(ran, true, 'Fallback timer must execute backfill cleanly');
  cancel();
});

test('courseSummaryCatalog and lazy courseModuleCatalog stay in exact parity with 42-KC rustKcIndex', async () => {
  assert.equal(COURSE_CATALOG.length, 8);
  const api = await loadCourseModuleCatalog();
  for (const cid of CATALOG_MATH_COURSE_IDS) {
    const modules = api.getMathPlannerModules(cid);
    assert.equal(modules.length, getMathModuleIdSet(cid).size, `${cid} module count parity`);
    assert.equal(
      api.getMathCuratedItemIdSet(cid).size,
      getMathCourseTotalItems(cid),
      `${cid} total curated items parity`
    );
  }
  assert.equal(getMicroSkillGraphSnapshot().length, 42);
  assert.equal(getMicroSkillById('kc-l1-1')?.code, 'KC 1.1');
});
