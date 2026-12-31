import assert from 'node:assert/strict';
import test from 'node:test';
import { clearStoredCloudSyncLocalData } from '../cloudSyncLocalStore';
import { clearPersistentExecCache, deletePersistentExecEntry } from '../execCacheDb';
import { clearLocalFirstOutbox, deleteLocalFirstRecord } from './localFirstOutboxDb';
import { clearRestorePoints } from './restorePointDb';

test('persistence CRUD lifecycle exports are safe to call without browser APIs', async () => {
  assert.doesNotThrow(() => clearStoredCloudSyncLocalData());
  await assert.doesNotReject(() => deletePersistentExecEntry('missing-key'));
  await assert.doesNotReject(() => clearPersistentExecCache());
  await assert.doesNotReject(() => deleteLocalFirstRecord('scratch', 'missing-key'));
  await assert.doesNotReject(() => clearLocalFirstOutbox());
  await assert.doesNotReject(() => clearRestorePoints());
});
