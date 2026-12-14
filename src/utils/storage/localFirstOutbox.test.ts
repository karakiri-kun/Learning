import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveCloudBackendProvider } from './cloudPersistenceAdapter.ts';
import {
  acknowledgeOutboxKeys,
  listDirtyOutboxKeys,
  loadLocalFirstRecord,
  makeDirtyKey,
  mirrorLocalFirstRecord,
  resetLocalFirstOutboxForTest,
} from './localFirstOutboxDb.ts';

test('resolveCloudBackendProvider defaults to firebase and switches cleanly via 1 flag', () => {
  assert.equal(resolveCloudBackendProvider(''), 'firebase');
  assert.equal(resolveCloudBackendProvider('firebase'), 'firebase');
  assert.equal(resolveCloudBackendProvider('supabase'), 'supabase');
  assert.equal(resolveCloudBackendProvider('  SUPABASE '), 'supabase');
});

test('localFirstOutboxDb mirrors heavy local stores, deduplicates dirty keys, and drains on acknowledge', async () => {
  resetLocalFirstOutboxForTest();

  mirrorLocalFirstRecord('scratch', 'microprocessor:mp-m3-p1', { calcText: '100', updatedAt: 10 }, 10);
  mirrorLocalFirstRecord('scratch', 'microprocessor:mp-m3-p1', { calcText: '120', updatedAt: 20 }, 20);
  mirrorLocalFirstRecord('mockHistory', 'run-1', { scorePct: 85 }, 15);
  mirrorLocalFirstRecord('cramSchedules', 'rbw_mp_cram_schedule_v1', { paceMode: 'balanced' }, 25);
  mirrorLocalFirstRecord('fsrsDeck', 'deck', { 'mp:m1': { s: 4 } }, 30);

  const allDirty = listDirtyOutboxKeys();
  assert.equal(allDirty.length, 4, 'Duplicate scratch key writes must collapse into 1 dirty entry');
  assert.equal(allDirty[0].dirtyKey, makeDirtyKey('mockHistory', 'run-1'));
  assert.equal(allDirty[1].dirtyKey, makeDirtyKey('scratch', 'microprocessor:mp-m3-p1'));

  const loadedScratch = await loadLocalFirstRecord<{ calcText: string }>('scratch', 'microprocessor:mp-m3-p1');
  assert.equal(loadedScratch?.calcText, '120');

  acknowledgeOutboxKeys([
    makeDirtyKey('scratch', 'microprocessor:mp-m3-p1'),
    makeDirtyKey('mockHistory', 'run-1'),
  ]);

  const remaining = listDirtyOutboxKeys();
  assert.equal(remaining.length, 2);
  assert.deepEqual(
    remaining.map((r) => r.namespace),
    ['cramSchedules', 'fsrsDeck']
  );

  resetLocalFirstOutboxForTest();
});
