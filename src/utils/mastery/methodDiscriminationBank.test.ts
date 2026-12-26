import test from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import {
  DISCRIMINATION_COURSE_ORDER,
  METHOD_DISCRIMINATION_BANK,
  scoreDiscriminationRound,
  selectDiscriminationRound,
} from './methodDiscriminationBank.ts';
import { MethodDiscriminationModal } from '../../components/mastery/MethodDiscriminationModal.tsx';
import { noop, renderHtml } from '../../testUtils/ssrRender.ts';

test('METHOD_DISCRIMINATION_BANK has >= 5 items per course across all 8 courses with valid structure', () => {
  assert.ok(
    METHOD_DISCRIMINATION_BANK.length >= 40,
    `Expected >= 40 items, got ${METHOD_DISCRIMINATION_BANK.length}`
  );

  const ids = new Set<string>();
  const countsByCourse = new Map<string, number>();

  for (const item of METHOD_DISCRIMINATION_BANK) {
    assert.ok(!ids.has(item.id), `Duplicate item id: ${item.id}`);
    ids.add(item.id);
    assert.equal(item.options.length, 4, `Item ${item.id} must have 4 options`);
    assert.ok(
      Number.isInteger(item.correctIndex) && item.correctIndex >= 0 && item.correctIndex <= 3,
      `Item ${item.id} has invalid correctIndex: ${item.correctIndex}`
    );
    assert.ok(item.stem.trim().length > 10, `Item ${item.id} stem too short`);
    assert.ok(item.structuralCue.trim().length > 10, `Item ${item.id} structuralCue too short`);
    assert.ok(item.distractorTrap.trim().length > 10, `Item ${item.id} distractorTrap too short`);
    countsByCourse.set(item.courseId, (countsByCourse.get(item.courseId) ?? 0) + 1);
  }

  for (const courseId of DISCRIMINATION_COURSE_ORDER) {
    const count = countsByCourse.get(courseId) ?? 0;
    assert.ok(count >= 5, `Course ${courseId} expected >= 5 items, got ${count}`);
  }
});

test('selectDiscriminationRound interleaves across all 8 courses and is deterministic with seed', () => {
  const roundA = selectDiscriminationRound('all', 8, 12345);
  const roundB = selectDiscriminationRound('all', 8, 12345);

  assert.equal(roundA.length, 8);
  assert.deepEqual(
    roundA.map((i) => i.id),
    roundB.map((i) => i.id)
  );

  // Interleaving guarantees all 8 courses appear once in an 8-item 'all' round
  const uniqueCourses = new Set(roundA.map((i) => i.courseId));
  assert.equal(uniqueCourses.size, 8);

  // Single-course filter returns only items from that course
  const signalsRound = selectDiscriminationRound('signals-systems', 5, 42);
  assert.equal(signalsRound.length, 5);
  assert.ok(signalsRound.every((i) => i.courseId === 'signals-systems'));

  assert.equal(selectDiscriminationRound('all', 0, 1).length, 0);
});

test('scoreDiscriminationRound computes accuracy, missedItems, timeouts, and per-course stats', () => {
  const round = selectDiscriminationRound('all', 4, 777);
  const answers: Record<string, number> = {
    [round[0].id]: round[0].correctIndex,
    [round[1].id]: (round[1].correctIndex + 1) % 4,
    [round[2].id]: -1, // timed out
    [round[3].id]: round[3].correctIndex,
  };

  const result = scoreDiscriminationRound(round, answers);
  assert.equal(result.total, 4);
  assert.equal(result.answered, 4);
  assert.equal(result.correct, 2);
  assert.equal(result.missed, 2);
  assert.equal(result.accuracyPct, 50);
  assert.deepEqual(
    result.missedItems.map((i) => i.id),
    [round[1].id, round[2].id]
  );
  assert.equal(result.outcomes[2].timedOut, true);
  assert.equal(result.outcomes[2].selectedIndex, null);
});

test('MethodDiscriminationModal renders cleanly via SSR when open and empty when closed', () => {
  const closedHtml = renderHtml(
    createElement(MethodDiscriminationModal, { isOpen: false, onClose: noop })
  );
  assert.equal(closedHtml, '');

  const openHtml = renderHtml(
    createElement(MethodDiscriminationModal, { isOpen: true, onClose: noop })
  );
  assert.ok(openHtml.includes('data-testid="method-discrimination-modal"'));
  assert.ok(openHtml.includes('Which Method Applies Here?'));
  assert.ok(openHtml.includes('All 8 Courses'));
  assert.ok(openHtml.includes('data-testid="method-drill-timer-toggle"'));
  assert.ok(openHtml.includes('data-testid="method-option-0"'));
});
