import assert from 'node:assert/strict';
import test from 'node:test';
import {
  branchSequence,
  clampSequenceCursor,
  stepSequenceCursor,
} from './sequenceHistory.ts';

test('clampSequenceCursor bounds cursor safely to [0, length - 1]', () => {
  assert.equal(clampSequenceCursor(0, 0), 0);
  assert.equal(clampSequenceCursor(-3, 5), 0);
  assert.equal(clampSequenceCursor(2, 5), 2);
  assert.equal(clampSequenceCursor(9, 5), 4);
  assert.equal(clampSequenceCursor(Number.NaN, 5), 0);
});

test('stepSequenceCursor steps forward and backward within bounds', () => {
  assert.equal(stepSequenceCursor(0, -1, 4), 0);
  assert.equal(stepSequenceCursor(0, 1, 4), 1);
  assert.equal(stepSequenceCursor(3, 1, 4), 3);
  assert.equal(stepSequenceCursor(3, -1, 4), 2);
});

test('branchSequence truncates future tail and appends next item', () => {
  const appended = branchSequence(['a', 'b', 'c'], 2, 'd');
  assert.deepEqual(appended, { items: ['a', 'b', 'c', 'd'], cursor: 3 });

  const branched = branchSequence(['a', 'b', 'c'], 1, 'x');
  assert.deepEqual(branched, { items: ['a', 'b', 'x'], cursor: 2 });
});
