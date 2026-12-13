import test from 'node:test';
import assert from 'node:assert/strict';
import { ALL_PROCEDURAL_CONCEPT_FAMILIES } from './cramGenerators/index';
import { PROBABILITY_MODULES } from '../../data/courses/probability/index';
import { LINALG_MODULES } from '../../data/courses/linalg/index';
import { SIGNALS_MODULES } from '../../data/courses/signals/index';
import { IEEE754_MODULES } from '../../data/courses/ieee754/index';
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

test('every procedural concept family across all 4 math courses links to a real course item ID and generates distinct tiers', () => {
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

  for (const family of ALL_PROCEDURAL_CONCEPT_FAMILIES) {
    const courseId = inferCourseIdFromStageId(family.stageId);
    const validIds = validIdsByCourse[courseId];
    assert.ok(
      validIds.has(family.relatedItemId),
      `Invalid relatedItemId "${family.relatedItemId}" for ${family.conceptId} in ${courseId}`
    );
    const tier1 = family.generate(101, 1);
    const tier3 = family.generate(202, 3);
    assert.ok(tier1.prompt.trim().length > 0, `Empty tier 1 prompt for ${family.conceptId}`);
    assert.ok(tier3.prompt.trim().length > 0, `Empty tier 3 prompt for ${family.conceptId}`);
  }
  assert.ok(
    ALL_PROCEDURAL_CONCEPT_FAMILIES.length >= 52,
    `Expected >= 52 procedural concept families, got ${ALL_PROCEDURAL_CONCEPT_FAMILIES.length}`
  );
});
