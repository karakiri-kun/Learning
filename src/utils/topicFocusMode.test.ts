import test from 'node:test';
import assert from 'node:assert/strict';
import {
  TOPIC_SESSION_MEMORY_KEY,
  buildTopicMemoryKey,
  createEmptyTopicSessionMemory,
  loadTopicSessionMemory,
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
