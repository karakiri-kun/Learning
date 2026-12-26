import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computePlacementRecommendations,
  estimateThetaEap,
  irtFisherInformation,
  irtProbability,
  normalizeModuleDifficulty,
  selectNextCatItem,
  shouldTerminateCat,
  thetaToReadinessPct,
  type CatItem,
  type CatResponse,
  type PlacementModuleInput,
} from './irtCatEngine.ts';

test('irtProbability and irtFisherInformation satisfy 1PL Rasch identities', () => {
  assert.equal(irtProbability(0, 0), 0.5);
  assert.equal(irtProbability(1.2, 1.2), 0.5);
  assert.ok(irtProbability(2.0, 0.0) > 0.88);
  assert.ok(irtProbability(-2.0, 0.0) < 0.12);
  // Symmetry: P(theta, b) + P(b, theta) = 1
  assert.ok(Math.abs(irtProbability(1.5, -0.5) + irtProbability(-0.5, 1.5) - 1) < 1e-12);

  // Fisher info peaks at 0.25 when theta === b and decays symmetrically away from b
  assert.equal(irtFisherInformation(0.7, 0.7), 0.25);
  assert.ok(irtFisherInformation(0.7, 2.0) < 0.25);
  assert.ok(
    Math.abs(irtFisherInformation(1.0, 0.0) - irtFisherInformation(-1.0, 0.0)) < 1e-12,
  );
  // Numerically stable at extreme logits
  assert.equal(irtProbability(1000, 0), 1);
  assert.equal(irtProbability(-1000, 0), 0);
  assert.equal(irtFisherInformation(1000, 0), 0);
});

test('estimateThetaEap separates novice, intermediate, and expert response streaks without diverging', () => {
  const empty = estimateThetaEap([]);
  assert.ok(Math.abs(empty.theta) < 1e-9);
  assert.ok(empty.se > 1.1 && empty.se <= 1.26);

  const noviceResponses: CatResponse[] = [
    { itemId: 'p1', moduleId: 'm1', difficulty: -1.5, correct: false },
    { itemId: 'p2', moduleId: 'm2', difficulty: -0.8, correct: false },
    { itemId: 'p3', moduleId: 'm3', difficulty: 0.0, correct: false },
    { itemId: 'p4', moduleId: 'm4', difficulty: 0.8, correct: false },
    { itemId: 'p5', moduleId: 'm5', difficulty: 1.5, correct: false },
    { itemId: 'p6', moduleId: 'm1', difficulty: -2.0, correct: false },
  ];
  const novice = estimateThetaEap(noviceResponses);
  assert.ok(Number.isFinite(novice.theta) && Number.isFinite(novice.se));
  assert.ok(novice.theta < -1.0, `Expected novice theta < -1, got ${novice.theta}`);
  assert.ok(novice.theta >= -3.5, 'EAP must stay bounded inside quadrature grid');

  const intermediateResponses: CatResponse[] = [
    { itemId: 'p1', moduleId: 'm1', difficulty: -1.2, correct: true },
    { itemId: 'p2', moduleId: 'm2', difficulty: -0.5, correct: true },
    { itemId: 'p3', moduleId: 'm3', difficulty: 0.0, correct: true },
    { itemId: 'p4', moduleId: 'm4', difficulty: 0.0, correct: false },
    { itemId: 'p5', moduleId: 'm5', difficulty: 0.5, correct: false },
    { itemId: 'p6', moduleId: 'm6', difficulty: 1.2, correct: false },
  ];
  const intermediate = estimateThetaEap(intermediateResponses);
  assert.ok(
    Math.abs(intermediate.theta) < 0.35,
    `Expected intermediate theta near 0, got ${intermediate.theta}`,
  );
  assert.ok(intermediate.se < empty.se, 'More responses should shrink posterior SE');

  const expertResponses: CatResponse[] = [
    { itemId: 'p1', moduleId: 'm1', difficulty: -1.5, correct: true },
    { itemId: 'p2', moduleId: 'm2', difficulty: -0.5, correct: true },
    { itemId: 'p3', moduleId: 'm3', difficulty: 0.0, correct: true },
    { itemId: 'p4', moduleId: 'm4', difficulty: 0.8, correct: true },
    { itemId: 'p5', moduleId: 'm5', difficulty: 1.5, correct: true },
    { itemId: 'p6', moduleId: 'm6', difficulty: 2.0, correct: true },
  ];
  const expert = estimateThetaEap(expertResponses);
  assert.ok(Number.isFinite(expert.theta) && Number.isFinite(expert.se));
  assert.ok(expert.theta > 1.0, `Expected expert theta > +1, got ${expert.theta}`);
  assert.ok(expert.theta <= 3.5, 'EAP must stay bounded inside quadrature grid');
});

test('selectNextCatItem maximizes Fisher information with mild module-spread tie-breaking', () => {
  const bank: CatItem[] = [
    { id: 'i1', moduleId: 'm1', moduleNumber: 1, difficulty: -1.8 },
    { id: 'i2', moduleId: 'm2', moduleNumber: 2, difficulty: -0.2 },
    { id: 'i3', moduleId: 'm3', moduleNumber: 3, difficulty: 0.05 },
    { id: 'i4', moduleId: 'm4', moduleNumber: 4, difficulty: 1.9 },
  ];

  // At theta = 0, i3 (b = 0.05) has the highest Fisher information
  const first = selectNextCatItem(bank, new Set(), 0);
  assert.equal(first?.id, 'i3');

  // At theta = 1.8, i4 (b = 1.9) has the highest Fisher information
  const high = selectNextCatItem(bank, new Set(['i3']), 1.8);
  assert.equal(high?.id, 'i4');

  // Mild module-spread tie-breaker prefers an unvisited module when difficulties are equal
  const tiedBank: CatItem[] = [
    { id: 'm1-a', moduleId: 'm1', moduleNumber: 1, difficulty: 0.0 },
    { id: 'm1-b', moduleId: 'm1', moduleNumber: 1, difficulty: 0.0 },
    { id: 'm2-a', moduleId: 'm2', moduleNumber: 2, difficulty: 0.0 },
  ];
  const spreadPick = selectNextCatItem(tiedBank, new Set(['m1-a']), 0.0);
  assert.equal(spreadPick?.id, 'm2-a');

  // Exhausted bank returns null
  const exhausted = selectNextCatItem(bank, new Set(bank.map((i) => i.id)), 0);
  assert.equal(exhausted, null);
});

test('shouldTerminateCat respects minItems, maxItems, and seThreshold', () => {
  const makeResp = (n: number): CatResponse[] =>
    Array.from({ length: n }, (_, i) => ({
      itemId: `p${i}`,
      moduleId: `m${i}`,
      difficulty: 0,
      correct: i % 2 === 0,
    }));

  // Below minItems: never terminate even with tiny SE
  assert.equal(shouldTerminateCat(makeResp(4), 0.1, 5, 8, 0.45), false);
  // At minItems with SE <= threshold: terminate
  assert.equal(shouldTerminateCat(makeResp(5), 0.44, 5, 8, 0.45), true);
  // At minItems with SE > threshold: keep testing
  assert.equal(shouldTerminateCat(makeResp(5), 0.62, 5, 8, 0.45), false);
  // At maxItems: always terminate regardless of SE
  assert.equal(shouldTerminateCat(makeResp(8), 0.9, 5, 8, 0.45), true);
});

test('computePlacementRecommendations applies conservative lower bound (theta - 0.5 * se)', () => {
  const modules: PlacementModuleInput[] = [
    { id: 'mod-1', number: 1, title: 'Foundations' },
    { id: 'mod-2', number: 2, title: 'Core Methods' },
    { id: 'mod-3', number: 3, title: 'Intermediate Systems' },
    { id: 'mod-4', number: 4, title: 'Advanced Modeling' },
    { id: 'mod-5', number: 5, title: 'Capstone Synthesis' },
  ];

  // Novice: no place-outs, frontier is Module 1
  const noviceRec = computePlacementRecommendations(modules, -1.4, 0.5);
  assert.deepEqual(noviceRec.placeOutModuleIds, []);
  assert.equal(noviceRec.frontierModuleId, 'mod-1');
  assert.equal(noviceRec.frontierModuleNumber, 1);
  assert.equal(noviceRec.conservativeTheta, -1.65);

  // Conservative bound prevents over-skipping when SE is large:
  // Module 2 threshold is -0.5. With theta = -0.35 and small SE = 0.2 -> conservative = -0.45 >= -0.5 (places out mod-1 & mod-2).
  // With same theta = -0.35 and large SE = 0.8 -> conservative = -0.75 < -0.5 (places out only mod-1).
  const tightSe = computePlacementRecommendations(modules, -0.35, 0.2);
  const wideSe = computePlacementRecommendations(modules, -0.35, 0.8);
  assert.ok(
    wideSe.placeOutModuleIds.length < tightSe.placeOutModuleIds.length,
    'Larger SE must produce a more conservative placement recommendation',
  );

  // Expert: places out foundations but never skips the final capstone module
  const expertRec = computePlacementRecommendations(modules, 2.6, 0.4);
  assert.deepEqual(expertRec.placeOutModuleIds, ['mod-1', 'mod-2', 'mod-3', 'mod-4']);
  assert.equal(expertRec.frontierModuleId, 'mod-5');
  assert.deepEqual(expertRec.remainingModuleIds, ['mod-5']);
  assert.ok(expertRec.readinessPct > 90);

  // Helper sanity checks
  assert.equal(thetaToReadinessPct(0), 50);
  assert.ok(normalizeModuleDifficulty(0, 6) <= -1.9);
  assert.ok(normalizeModuleDifficulty(5, 6) >= 1.9);
});
