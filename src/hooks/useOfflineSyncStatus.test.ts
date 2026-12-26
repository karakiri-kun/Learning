import test from 'node:test';
import assert from 'node:assert/strict';
import { formatSyncConfidenceLabel } from './useOfflineSyncStatus';

test('formatSyncConfidenceLabel handles offline state with zero queued changes', () => {
  assert.deepEqual(
    formatSyncConfidenceLabel({ isSignedIn: true, isOnline: false, pendingCount: 0 }),
    { label: 'Offline · saving locally', tone: 'amber' }
  );
  assert.deepEqual(
    formatSyncConfidenceLabel({ isSignedIn: false, isOnline: false, pendingCount: 0 }),
    { label: 'Offline · saving locally', tone: 'amber' }
  );
});

test('formatSyncConfidenceLabel handles offline state with N queued changes', () => {
  assert.deepEqual(
    formatSyncConfidenceLabel({ isSignedIn: true, isOnline: false, pendingCount: 1 }),
    { label: 'Offline · 1 queued locally', tone: 'amber' }
  );
  assert.deepEqual(
    formatSyncConfidenceLabel({ isSignedIn: false, isOnline: false, pendingCount: 4 }),
    { label: 'Offline · 4 queued locally', tone: 'amber' }
  );
});

test('formatSyncConfidenceLabel handles online signed-out state', () => {
  assert.deepEqual(
    formatSyncConfidenceLabel({ isSignedIn: false, isOnline: true, pendingCount: 0 }),
    { label: 'Local browser storage', tone: 'neutral' }
  );
  assert.deepEqual(
    formatSyncConfidenceLabel({ isSignedIn: false, isOnline: true, pendingCount: 3 }),
    { label: 'Local browser storage', tone: 'neutral' }
  );
});

test('formatSyncConfidenceLabel handles online signed-in state with pending changes', () => {
  assert.deepEqual(
    formatSyncConfidenceLabel({ isSignedIn: true, isOnline: true, pendingCount: 1 }),
    { label: '1 change queued to sync', tone: 'amber' }
  );
  assert.deepEqual(
    formatSyncConfidenceLabel({ isSignedIn: true, isOnline: true, pendingCount: 5 }),
    { label: '5 changes queued to sync', tone: 'amber' }
  );
});

test('formatSyncConfidenceLabel handles online signed-in state with zero pending changes', () => {
  assert.deepEqual(
    formatSyncConfidenceLabel({ isSignedIn: true, isOnline: true, pendingCount: 0 }),
    { label: 'All changes synced', tone: 'emerald' }
  );
});
