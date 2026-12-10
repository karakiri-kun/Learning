import test from 'node:test';
import assert from 'node:assert/strict';
import {
  advanceDrillQueue,
  buildNextDrillRound,
  createDrillState,
  getActiveDrillCard,
  getDrillAccuracyPct,
  isDrillComplete,
  submitDrillChoice,
  type CramDrillCard,
} from './cramDrillEngine';
import { CRAM_INTENSE_DRILLS } from '../../data/math/cramIntenseDrills';

const SAMPLE_CARDS: readonly CramDrillCard[] = [
  {
    id: 'c1',
    kind: 'intuition',
    tag: 'Core',
    prompt: 'Card 1?',
    choices: [
      { id: 'a', label: 'Wrong' },
      { id: 'b', label: 'Right' },
    ],
    correctId: 'b',
    why: 'Because b.',
  },
  {
    id: 'c2',
    kind: 'trap',
    tag: 'Trap',
    prompt: 'Card 2?',
    choices: [
      { id: 'a', label: 'Right' },
      { id: 'b', label: 'Wrong' },
    ],
    correctId: 'a',
    why: 'Because a.',
  },
  {
    id: 'c3',
    kind: 'mental-math',
    tag: 'Math',
    prompt: 'Card 3?',
    choices: [
      { id: 'a', label: 'Right' },
      { id: 'b', label: 'Wrong' },
    ],
    correctId: 'a',
    why: 'Because a.',
  },
];

test('cramDrillEngine tracks streaks, recycles missed cards 2 slots later, and completes only when all unique cards are mastered', () => {
  let state = createDrillState(SAMPLE_CARDS);
  assert.equal(getActiveDrillCard(state, SAMPLE_CARDS)?.id, 'c1');
  assert.equal(isDrillComplete(state, SAMPLE_CARDS), false);

  // Miss card 1 → streak 0, requeued flag set, NOT mastered
  state = submitDrillChoice(state, SAMPLE_CARDS, 'a');
  assert.equal(state.streak, 0);
  assert.equal(state.masteredIds.length, 0);
  assert.deepEqual(state.missedIds, ['c1']);
  assert.equal(state.lastAnswer?.isCorrect, false);
  assert.equal(state.lastAnswer?.requeued, true);

  // Duplicate submission before advance is ignored
  const dup = submitDrillChoice(state, SAMPLE_CARDS, 'b');
  assert.equal(dup.totalAttempts, 1);

  // Advance places missed c1 2 slots later (after c2 and c3)
  state = advanceDrillQueue(state);
  assert.deepEqual(state.queue, ['c2', 'c3', 'c1']);

  // Nail c2, c3, and recycled c1
  state = advanceDrillQueue(submitDrillChoice(state, SAMPLE_CARDS, 'a'));
  state = advanceDrillQueue(submitDrillChoice(state, SAMPLE_CARDS, 'a'));
  assert.equal(state.streak, 2);
  assert.equal(getActiveDrillCard(state, SAMPLE_CARDS)?.id, 'c1');
  assert.equal(isDrillComplete(state, SAMPLE_CARDS), false);

  state = advanceDrillQueue(submitDrillChoice(state, SAMPLE_CARDS, 'b'));
  assert.equal(state.streak, 3);
  assert.equal(state.bestStreak, 3);
  assert.equal(getDrillAccuracyPct(state), 75);
  assert.equal(isDrillComplete(state, SAMPLE_CARDS), true);

  // Starting round 2 creates a fresh full queue with all unique cards
  const round2 = buildNextDrillRound(SAMPLE_CARDS, 2);
  assert.equal(round2.round, 2);
  assert.equal(round2.queue.length, SAMPLE_CARDS.length);
  assert.deepEqual([...round2.queue].sort(), ['c1', 'c2', 'c3']);
});

test('CRAM_INTENSE_DRILLS covers all 15 stages across Probability, Linear Algebra, and Signals with valid unique cards', () => {
  const expectedStageIds = [
    'cram-s1', 'cram-s2', 'cram-s3', 'cram-s4', 'cram-s5',
    'la-cram-s1', 'la-cram-s2', 'la-cram-s3', 'la-cram-s4', 'la-cram-s5',
    'sns-cram-s1', 'sns-cram-s2', 'sns-cram-s3', 'sns-cram-s4', 'sns-cram-s5',
  ];
  const seenCardIds = new Set<string>();

  for (const stageId of expectedStageIds) {
    const deck = CRAM_INTENSE_DRILLS[stageId];
    assert.ok(deck && deck.length >= 5, `${stageId} must have at least 5 intense drill cards`);
    for (const card of deck) {
      assert.ok(!seenCardIds.has(card.id), `Duplicate drill card ID: ${card.id}`);
      seenCardIds.add(card.id);
      assert.ok(card.choices.length >= 3, `${card.id} should have 3 choices`);
      assert.ok(
        card.choices.some((c) => c.id === card.correctId),
        `${card.id} must include correctId in choices`
      );
      assert.ok(card.why.length >= 30, `${card.id} must have a concrete plain-English explanation`);
    }
  }
  assert.ok(seenCardIds.size >= 75, 'Expected at least 75 total intense drill cards across 15 stages');
});
