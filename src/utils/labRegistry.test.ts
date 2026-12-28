import assert from 'node:assert/strict';
import test from 'node:test';
import {
  INTERACTIVE_LABS,
  loadPinnedLabIds,
  PENDING_CHESS_ROOM_KEY,
  PINNED_LABS_STORAGE_KEY,
  readPendingChessRoom,
  savePendingChessRoom,
  savePinnedLabIds,
  togglePinnedLabId,
} from './labRegistry.ts';
import { buildWorkbenchUrl } from './urlRouter.ts';

test('INTERACTIVE_LABS registers chess-workbench as an Interactive Lab', () => {
  const chess = INTERACTIVE_LABS.find((lab) => lab.id === 'chess-workbench');
  assert.ok(chess);
  assert.equal(chess.path, '/labs/chess');
  assert.equal(chess.badge, 'Interactive Lab');
});

test('togglePinnedLabId adds and removes lab ids cleanly without mutation', () => {
  const initial: readonly 'chess-workbench'[] = [];
  const pinned = togglePinnedLabId(initial, 'chess-workbench');
  assert.deepEqual(pinned, ['chess-workbench']);
  assert.deepEqual(initial, []);

  const unpinned = togglePinnedLabId(pinned, 'chess-workbench');
  assert.deepEqual(unpinned, []);
  assert.deepEqual(pinned, ['chess-workbench']);
});

test('loadPinnedLabIds is SSR-safe when window is undefined', () => {
  assert.deepEqual(loadPinnedLabIds(), []);
});

test('loadPinnedLabIds and savePinnedLabIds round-trip and filter invalid entries', () => {
  const store = new Map<string, string>();
  const prevWindow = (globalThis as { window?: unknown }).window;
  (globalThis as { window?: unknown }).window = {
    localStorage: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v);
      },
    },
  };

  try {
    assert.deepEqual(loadPinnedLabIds(), []);
    savePinnedLabIds(['chess-workbench']);
    assert.equal(store.get(PINNED_LABS_STORAGE_KEY), '["chess-workbench"]');
    assert.deepEqual(loadPinnedLabIds(), ['chess-workbench']);

    store.set(PINNED_LABS_STORAGE_KEY, JSON.stringify(['unknown-lab', 'chess-workbench', 'chess-workbench']));
    assert.deepEqual(loadPinnedLabIds(), ['chess-workbench']);
  } finally {
    if (prevWindow === undefined) {
      delete (globalThis as { window?: unknown }).window;
    } else {
      (globalThis as { window?: unknown }).window = prevWindow;
    }
  }
});

test('savePendingChessRoom and readPendingChessRoom round-trip, clear, and preserve ?room= URL', () => {
  const store = new Map<string, string>();
  const prevWindow = (globalThis as { window?: unknown }).window;
  (globalThis as { window?: unknown }).window = {
    sessionStorage: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => { store.set(k, v); },
      removeItem: (k: string) => { store.delete(k); },
    },
  };

  try {
    assert.equal(readPendingChessRoom(), null);
    savePendingChessRoom('abcd1234');
    assert.equal(store.get(PENDING_CHESS_ROOM_KEY), 'ABCD1234');
    assert.equal(readPendingChessRoom(), 'ABCD1234');
    assert.equal(buildWorkbenchUrl({ labId: 'chess-workbench', chessRoomCode: 'ABCD1234' }), '/labs/chess?room=ABCD1234');
    savePendingChessRoom(null);
    assert.equal(readPendingChessRoom(), null);
  } finally {
    if (prevWindow === undefined) {
      delete (globalThis as { window?: unknown }).window;
    } else {
      (globalThis as { window?: unknown }).window = prevWindow;
    }
  }
});
