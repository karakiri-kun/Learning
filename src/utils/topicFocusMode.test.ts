import test from 'node:test';
import assert from 'node:assert/strict';
import {
  TOPIC_SESSION_MEMORY_KEY,
  buildTopicMemoryKey,
  createEmptyTopicSessionMemory,
  isTopicLessonUpdated,
  loadTopicSessionMemory,
  markTopicLessonSeenRevision,
  markTopicLessonVisited,
  resolveDefaultTopicEntryMode,
  saveTopicSessionMemory,
  setTopicLessonChapter,
} from './topicFocusMode';

test('buildTopicMemoryKey formats course and string/number topic IDs', () => {
  assert.equal(buildTopicMemoryKey('rust', 1), 'rust:1');
  assert.equal(buildTopicMemoryKey('probability', 'bayes-rule'), 'probability:bayes-rule');
  assert.equal(TOPIC_SESSION_MEMORY_KEY, 'rbw.topicSessionMemory.v1');
});

test('markTopicLessonVisited is immutable, idempotent, and caps at 200 entries', () => {
  const empty = createEmptyTopicSessionMemory();
  const once = markTopicLessonVisited(empty, 'rust:1');
  assert.deepEqual(empty.visitedLessonKeys, []);
  assert.deepEqual(once.visitedLessonKeys, ['rust:1']);

  const twice = markTopicLessonVisited(once, 'rust:1');
  assert.equal(twice, once);
  assert.deepEqual(twice.visitedLessonKeys, ['rust:1']);

  let memory = empty;
  for (let i = 0; i < 205; i++) {
    memory = markTopicLessonVisited(memory, `rust:${i}`);
  }
  assert.equal(memory.visitedLessonKeys.length, 200);
  assert.equal(memory.visitedLessonKeys[0], 'rust:5');
  assert.equal(memory.visitedLessonKeys[199], 'rust:204');
});

test('setTopicLessonChapter is immutable, idempotent, and caps at 200 keys', () => {
  const empty = createEmptyTopicSessionMemory();
  const updated = setTopicLessonChapter(empty, 'probability:t1', 'ch-2');
  assert.deepEqual(empty.lastLessonChapterByKey, {});
  assert.equal(updated.lastLessonChapterByKey['probability:t1'], 'ch-2');

  const same = setTopicLessonChapter(updated, 'probability:t1', 'ch-2');
  assert.equal(same, updated);

  const overwritten = setTopicLessonChapter(updated, 'probability:t1', 'ch-3');
  assert.equal(overwritten.lastLessonChapterByKey['probability:t1'], 'ch-3');

  let memory = empty;
  for (let i = 0; i < 205; i++) {
    memory = setTopicLessonChapter(memory, `math:${i}`, `ch-${i}`);
  }
  const keys = Object.keys(memory.lastLessonChapterByKey);
  assert.equal(keys.length, 200);
  assert.equal(memory.lastLessonChapterByKey['math:0'], undefined);
  assert.equal(memory.lastLessonChapterByKey['math:204'], 'ch-204');
});

test('resolveDefaultTopicEntryMode handles fresh, visited, and solved states', () => {
  const empty = createEmptyTopicSessionMemory();

  // 1. Fresh (unvisited, 0 solved) -> 'lesson'
  assert.equal(
    resolveDefaultTopicEntryMode({
      topicKey: 'rust:1',
      completedCount: 0,
      memory: empty,
    }),
    'lesson',
  );

  // 2. Visited with 0 solved -> 'problem'
  const visited = markTopicLessonVisited(empty, 'rust:1');
  assert.equal(
    resolveDefaultTopicEntryMode({
      topicKey: 'rust:1',
      completedCount: 0,
      memory: visited,
    }),
    'problem',
  );

  // 3. Unvisited with >0 solved -> 'problem'
  assert.equal(
    resolveDefaultTopicEntryMode({
      topicKey: 'rust:2',
      completedCount: 3,
      memory: empty,
    }),
    'problem',
  );
});

test('loadTopicSessionMemory and saveTopicSessionMemory are SSR-safe', () => {
  const memory = loadTopicSessionMemory();
  assert.deepEqual(memory, createEmptyTopicSessionMemory());
  assert.doesNotThrow(() => saveTopicSessionMemory(memory));
});

test('markTopicLessonSeenRevision marks visited, records positive integer revision, and caps at 200', () => {
  const empty = createEmptyTopicSessionMemory();
  const seen = markTopicLessonSeenRevision(empty, 'probability:prob-m1', 2);
  assert.deepEqual(empty.visitedLessonKeys, []);
  assert.deepEqual(empty.seenLessonRevisionByKey, {});
  assert.deepEqual(seen.visitedLessonKeys, ['probability:prob-m1']);
  assert.equal(seen.seenLessonRevisionByKey['probability:prob-m1'], 2);

  // Idempotent when already visited at the same revision
  assert.equal(markTopicLessonSeenRevision(seen, 'probability:prob-m1', 2), seen);

  // Updates revision when bumped
  const bumped = markTopicLessonSeenRevision(seen, 'probability:prob-m1', 3);
  assert.equal(bumped.seenLessonRevisionByKey['probability:prob-m1'], 3);

  // Invalid revision still marks visited without recording bad revision
  const invalidRev = markTopicLessonSeenRevision(empty, 'rust:1', 0);
  assert.deepEqual(invalidRev.visitedLessonKeys, ['rust:1']);
  assert.equal(invalidRev.seenLessonRevisionByKey['rust:1'], undefined);

  let memory = empty;
  for (let i = 0; i < 205; i++) {
    memory = markTopicLessonSeenRevision(memory, `rust:${i}`, 1);
  }
  assert.equal(Object.keys(memory.seenLessonRevisionByKey).length, 200);
  assert.equal(memory.seenLessonRevisionByKey['rust:0'], undefined);
  assert.equal(memory.seenLessonRevisionByKey['rust:204'], 1);
});

test('isTopicLessonUpdated flags returning learners on older revisions without flagging brand-new topics', () => {
  const empty = createEmptyTopicSessionMemory();

  // Brand-new unstarted, unvisited topic -> false (no noisy badge for new learners)
  assert.equal(
    isTopicLessonUpdated({
      topicKey: 'probability:prob-m1',
      completedCount: 0,
      currentRevision: 2,
      memory: empty,
    }),
    false,
  );

  // Returning learner (completed items) with no seen revision recorded -> true
  assert.equal(
    isTopicLessonUpdated({
      topicKey: 'probability:prob-m1',
      completedCount: 2,
      currentRevision: 2,
      memory: empty,
    }),
    true,
  );

  // Returning learner who saw revision 1, now on revision 2 -> true
  const seenRev1 = markTopicLessonSeenRevision(empty, 'probability:prob-m1', 1);
  assert.equal(
    isTopicLessonUpdated({
      topicKey: 'probability:prob-m1',
      completedCount: 0,
      currentRevision: 2,
      memory: seenRev1,
    }),
    true,
  );

  // Returning learner who already saw current revision 2 -> false
  const seenRev2 = markTopicLessonSeenRevision(seenRev1, 'probability:prob-m1', 2);
  assert.equal(
    isTopicLessonUpdated({
      topicKey: 'probability:prob-m1',
      completedCount: 3,
      currentRevision: 2,
      memory: seenRev2,
    }),
    false,
  );

  // Non-positive currentRevision -> false
  assert.equal(
    isTopicLessonUpdated({
      topicKey: 'probability:prob-m1',
      completedCount: 3,
      currentRevision: 0,
      memory: seenRev1,
    }),
    false,
  );
});

test('loadTopicSessionMemory parses legacy v1 payloads lacking seenLessonRevisionByKey', () => {
  const originalWindow = (globalThis as { window?: unknown }).window;
  const storage = new Map<string, string>();
  storage.set(
    TOPIC_SESSION_MEMORY_KEY,
    JSON.stringify({
      visitedLessonKeys: ['rust:1', 'probability:prob-m1'],
      lastLessonChapterByKey: { 'probability:prob-m1': 'lab' },
    }),
  );
  (globalThis as { window?: unknown }).window = {
    localStorage: {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => {
        storage.set(key, value);
      },
    },
  };
  try {
    const loaded = loadTopicSessionMemory();
    assert.deepEqual(loaded.visitedLessonKeys, ['rust:1', 'probability:prob-m1']);
    assert.deepEqual(loaded.lastLessonChapterByKey, { 'probability:prob-m1': 'lab' });
    assert.deepEqual(loaded.seenLessonRevisionByKey, {});

    // Verify sanitization of invalid entries in seenLessonRevisionByKey
    storage.set(
      TOPIC_SESSION_MEMORY_KEY,
      JSON.stringify({
        visitedLessonKeys: ['rust:1'],
        lastLessonChapterByKey: {},
        seenLessonRevisionByKey: { 'rust:1': 2, badZero: 0, badFloat: 1.5, badStr: '3' },
      }),
    );
    const sanitized = loadTopicSessionMemory();
    assert.deepEqual(sanitized.seenLessonRevisionByKey, { 'rust:1': 2 });
  } finally {
    if (originalWindow === undefined) {
      delete (globalThis as { window?: unknown }).window;
    } else {
      (globalThis as { window?: unknown }).window = originalWindow;
    }
  }
});
