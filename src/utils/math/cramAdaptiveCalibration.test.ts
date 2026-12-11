import test from 'node:test';
import assert from 'node:assert/strict';
import { CRAM_INTENSE_DRILLS } from '../../data/math/cramIntenseDrills';
import { CRAM_DRILL_VARIANTS } from '../../data/math/cramDrillVariants';
import { PROBABILITY_MODULES } from '../../data/courses/probability/index';
import { LINALG_MODULES } from '../../data/courses/linalg/index';
import { SIGNALS_MODULES } from '../../data/courses/signals/index';
import { IEEE754_MODULES } from '../../data/courses/ieee754/index';
import {
  advanceDrillQueue,
  buildNextDrillRound,
  createDrillState,
  getActiveDrillCard,
  isDrillComplete,
  submitDrillChoice,
  type CramDrillCard,
} from './cramDrillEngine';
import {
  applyDrillOutcomeToStore,
  createEmptyCramCalibrationStore,
  getCourseWeakCalibrationRecords,
  getStageCalibrationSummaryFromStore,
  getWeakDrillItemIdsFromStore,
  inferCourseIdFromStageId,
} from './cramAdaptiveCalibration';
import {
  buildItemWeaknessScoreMap,
  buildSurgicalDrillSet,
} from '../diagnostics/surgicalDrillEngine';

test('missing a base drill card spawns a fresh Transfer Check variant 2 slots later and requires passing it to master', () => {
  const deck = CRAM_INTENSE_DRILLS['cram-s1'];
  const variantsByCardId: Record<string, CramDrillCard> = {};
  for (const card of deck) {
    variantsByCardId[card.id] = CRAM_DRILL_VARIANTS[card.id].transferCard;
  }

  let state = createDrillState(deck, 1);
  const firstCard = getActiveDrillCard(state, deck, variantsByCardId)!;
  assert.equal(firstCard.id, 'ps1-d1');

  // Deliberately choose wrong option on ps1-d1
  const wrongChoice = firstCard.choices.find((c) => c.id !== firstCard.correctId)!.id;
  state = submitDrillChoice(state, deck, wrongChoice, variantsByCardId);
  assert.equal(state.lastAnswer?.isCorrect, false);
  assert.equal(state.lastAnswer?.spawnedTransferId, 'ps1-d1__transfer');
  assert.equal(state.masteredIds.includes('ps1-d1'), false);

  // Advance: ps1-d1__transfer is inserted 2 slots ahead (after ps1-d2 and ps1-d3)
  state = advanceDrillQueue(state);
  assert.equal(state.queue[0], 'ps1-d2');
  assert.equal(state.queue[1], 'ps1-d3');
  assert.equal(state.queue[2], 'ps1-d1__transfer');

  // Pass ps1-d2 and ps1-d3 cleanly
  for (let i = 0; i < 2; i++) {
    const active = getActiveDrillCard(state, deck, variantsByCardId)!;
    state = advanceDrillQueue(submitDrillChoice(state, deck, active.correctId, variantsByCardId));
  }

  // Next active card is the BRAND-NEW Transfer Check scenario with a different prompt!
  const transferCard = getActiveDrillCard(state, deck, variantsByCardId)!;
  assert.equal(transferCard.id, 'ps1-d1__transfer');
  assert.equal(transferCard.transferForId, 'ps1-d1');
  assert.notEqual(transferCard.prompt, firstCard.prompt);

  // Pass the Transfer Check → marks base concept ps1-d1 mastered & records transfer cleared
  state = submitDrillChoice(state, deck, transferCard.correctId, variantsByCardId);
  assert.equal(state.lastAnswer?.isCorrect, true);
  assert.equal(state.lastAnswer?.isTransferCard, true);
  assert.ok(state.masteredIds.includes('ps1-d1'));
  assert.ok(state.clearedTransferIds.includes('ps1-d1'));
  state = advanceDrillQueue(state);

  // Finish remaining base cards
  while (state.queue.length > 0) {
    const active = getActiveDrillCard(state, deck, variantsByCardId)!;
    state = advanceDrillQueue(submitDrillChoice(state, deck, active.correctId, variantsByCardId));
  }
  assert.equal(isDrillComplete(state, deck), true);

  // Starting Round 2 with priorWeakCardIds front-loads missed concepts first
  const round2 = buildNextDrillRound(deck, 2, ['ps1-d6', 'ps1-d1']);
  assert.equal(round2.queue[0], 'ps1-d6');
  assert.equal(round2.queue[1], 'ps1-d1');
});

test('drill calibration store persists misses, weights Surgical Drills & Mock Exam map, and clears once transfer is proven', () => {
  let store = createEmptyCramCalibrationStore();

  // Log a miss on Probability Stage 1 card ps1-d1 -> linked to prob-m1-p1
  store = applyDrillOutcomeToStore(store, {
    courseId: 'probability',
    stageId: 'cram-s1',
    cardId: 'ps1-d1',
    conceptLabel: 'Sample Space Conditioning',
    relatedItemId: 'prob-m1-p1',
    isCorrect: false,
    isTransfer: false,
    nowMs: 1_000,
  });

  const summary = getStageCalibrationSummaryFromStore(store, 'probability', 'cram-s1');
  assert.deepEqual(summary.priorWeakCardIds, ['ps1-d1']);
  assert.equal(summary.activeWeakConcepts.length, 1);
  assert.equal(summary.activeWeakConcepts[0].conceptLabel, 'Sample Space Conditioning');

  const weakMap = getWeakDrillItemIdsFromStore(store, 'probability');
  assert.equal(weakMap.get('prob-m1-p1')?.missCount, 1);

  // Surgical Drill & Mock Exam weakness map immediately boost prob-m1-p1
  const surgicalWithMiss = buildSurgicalDrillSet({
    deck: {},
    cramCalibration: store,
    courseFilter: 'probability',
    limit: 20,
    nowMs: 2_000,
  });
  const boosted = surgicalWithMiss.find((i) => i.itemId === 'prob-m1-p1');
  assert.ok(boosted, 'Expected prob-m1-p1 in surgical drill set');
  assert.ok(boosted.score >= 45, `Expected boosted score >= 45, got ${boosted.score}`);
  assert.equal(boosted.reasonBadge, 'Drill Miss · Verify Cold');

  const weaknessMap = buildItemWeaknessScoreMap({
    courseId: 'probability',
    deck: {},
    cramCalibration: store,
    mockHistory: [],
    nowMs: 2_000,
  });
  assert.ok((weaknessMap['prob-m1-p1'] ?? 0) >= 45);

  // Clearing the Transfer Check removes active remediation flag
  store = applyDrillOutcomeToStore(store, {
    courseId: 'probability',
    stageId: 'cram-s1',
    cardId: 'ps1-d1',
    conceptLabel: 'Sample Space Conditioning',
    relatedItemId: 'prob-m1-p1',
    isCorrect: true,
    isTransfer: true,
    nowMs: 3_000,
  });

  assert.equal(getCourseWeakCalibrationRecords(store, 'probability').length, 0);
  const clearedSummary = getStageCalibrationSummaryFromStore(store, 'probability', 'cram-s1');
  assert.equal(clearedSummary.clearedTransferCount, 1);
  // Prior missed ID is still remembered for optional Round 2 adaptive targeting
  assert.deepEqual(clearedSummary.priorWeakCardIds, ['ps1-d1']);
});

test('every card across all 15 Cram Stages has a distinct Transfer Variant linked to a real course item ID', () => {
  const validIdsByCourse = {
    probability: new Set(
      PROBABILITY_MODULES.flatMap((m) => [
        ...m.problems.map((p) => p.id),
        ...m.traps.map((t) => t.id),
      ])
    ),
    'linear-algebra': new Set(
      LINALG_MODULES.flatMap((m) => [
        ...m.problems.map((p) => p.id),
        ...m.traps.map((t) => t.id),
      ])
    ),
    'signals-systems': new Set(
      SIGNALS_MODULES.flatMap((m) => [
        ...m.problems.map((p) => p.id),
        ...m.traps.map((t) => t.id),
      ])
    ),
    ieee754: new Set(
      IEEE754_MODULES.flatMap((m) => [
        ...m.problems.map((p) => p.id),
        ...m.traps.map((t) => t.id),
      ])
    ),
  };

  let checkedCount = 0;
  for (const [stageId, deck] of Object.entries(CRAM_INTENSE_DRILLS)) {
    const courseId = inferCourseIdFromStageId(stageId);
    const validIds = validIdsByCourse[courseId];

    for (const card of deck) {
      const spec = CRAM_DRILL_VARIANTS[card.id];
      assert.ok(spec, `Missing transfer variant spec for ${card.id} (${stageId})`);
      assert.ok(
        validIds.has(spec.relatedItemId),
        `Invalid relatedItemId "${spec.relatedItemId}" for ${card.id} in ${courseId}`
      );
      assert.equal(spec.transferCard.transferForId, card.id);
      assert.notEqual(
        spec.transferCard.prompt.trim(),
        card.prompt.trim(),
        `Transfer variant for ${card.id} must have a distinct scenario prompt`
      );
      assert.ok(
        spec.transferCard.choices.length >= 3,
        `Transfer variant for ${card.id} must have at least 3 choices`
      );
      assert.ok(
        spec.transferCard.choices.some((c) => c.id === spec.transferCard.correctId),
        `Transfer variant for ${card.id} must include correctId in choices`
      );
      checkedCount++;
    }
  }
  assert.ok(checkedCount >= 76, `Expected >= 76 verified transfer variants, got ${checkedCount}`);
});
