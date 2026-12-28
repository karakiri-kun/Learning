import assert from 'node:assert/strict';
import test from 'node:test';
import {
  INTERACTIVE_LABS,
  loadPinnedLabIds,
  PINNED_LABS_STORAGE_KEY,
  savePinnedLabIds,
  togglePinnedLabId,
} from './labRegistry.ts';

test('INTERACTIVE_LABS registers chess-workbench as an Interactive Lab', () => {
  const chess = INTERACTIVE_LABS.find((lab) => lab.id === 'chess-workbench');
  assert.ok(chess);
  assert.equal(chess.overlayId, 'chess-workbench');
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
