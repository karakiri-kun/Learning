import test from 'node:test';
import assert from 'node:assert/strict';
import { getMathCourseSpec } from '../../data/courses/mathCourses.ts';
import {
  BKT_MASTERY_THRESHOLD,
  computeNextBktMastery,
  createEmptyBktStore,
  deriveVariationSeed,
  getStageBktStats,
  getTierForMastery,
  isConceptMastered,
  markConceptTaughtInStore,
  recordBktAttemptInStore,
  selectNextAdaptiveStep,
} from './cramBktMastery.ts';
import {
  ALL_PROCEDURAL_CONCEPT_FAMILIES,
  getConceptFamilyById,
  getStageConceptFamilies,
} from './cramGenerators/index.ts';

const ALL_20_STAGES = [
  'cram-s1',
  'cram-s2',
  'cram-s3',
  'cram-s4',
  'cram-s5',
  'la-cram-s1',
  'la-cram-s2',
  'la-cram-s3',
  'la-cram-s4',
  'la-cram-s5',
  'sns-cram-s1',
  'sns-cram-s2',
  'sns-cram-s3',
  'sns-cram-s4',
  'sns-cram-s5',
  'ieee-cram-s1',
  'ieee-cram-s2',
  'ieee-cram-s3',
  'ieee-cram-s4',
  'ieee-cram-s5',
] as const;

test('BKT posterior updates reward numeric proofs more than MC and penalize misses', () => {
  const afterMcCorrect = computeNextBktMastery(0.25, true, false);
  const afterNumericCorrect = computeNextBktMastery(0.25, true, true);
  const afterMcMiss = computeNextBktMastery(0.65, false, false);

  assert.ok(afterMcCorrect > 0.25, `Expected MC correct to raise mastery, got ${afterMcCorrect}`);
  assert.ok(
    afterNumericCorrect > afterMcCorrect,
    `Expected numeric cold proof (${afterNumericCorrect}) to raise mastery more than MC (${afterMcCorrect})`
  );
  assert.ok(afterMcMiss < 0.65, `Expected miss to lower mastery, got ${afterMcMiss}`);
  assert.ok(afterMcMiss >= 0.05 && afterNumericCorrect <= 0.99);
});

test('Teach-Before-Quiz and Struggle-Rescue invariants hold in selectNextAdaptiveStep', () => {
  const concepts = ['c1', 'c2', 'c3'];
  let store = createEmptyBktStore();

  // First unseen concept MUST show Concept Brief before quizzing
  const step0 = selectNextAdaptiveStep(concepts, 'cram-s1', store, null, 0);
  assert.ok(step0);
  assert.equal(step0.conceptId, 'c1');
  assert.equal(step0.mode, 'teach');
  assert.equal(step0.reason, 'first-intro');

  // Mark c1 taught and miss twice -> must trigger struggle-remediation brief
  store = markConceptTaughtInStore(store, 'c1', 'cram-s1');
  store = recordBktAttemptInStore(store, {
    conceptId: 'c1',
    stageId: 'cram-s1',
    isCorrect: false,
    isNumericInput: false,
    nowMs: 1000,
  });
  assert.equal(store.byConceptId['c1'].needsReTeach, false);

  store = recordBktAttemptInStore(store, {
    conceptId: 'c1',
    stageId: 'cram-s1',
    isCorrect: false,
    isNumericInput: false,
    nowMs: 2000,
  });
  assert.equal(store.byConceptId['c1'].needsReTeach, true);

  const rescue = selectNextAdaptiveStep(concepts, 'cram-s1', store, 'c1', 1);
  assert.ok(rescue);
  assert.equal(rescue.conceptId, 'c1');
  assert.equal(rescue.mode, 'teach');
  assert.equal(rescue.reason, 'struggle-remediation');

  // Completing the remediation brief clears needsReTeach
  store = markConceptTaughtInStore(store, 'c1', 'cram-s1');
  assert.equal(store.byConceptId['c1'].needsReTeach, false);
});

test('BKT escalates through Tiers 1 -> 2 -> 3 to mastery and enforces interleaving', () => {
  const concepts = ['c1', 'c2'];
  let store = createEmptyBktStore();
  store = markConceptTaughtInStore(store, 'c1', 'cram-s1');
  store = markConceptTaughtInStore(store, 'c2', 'cram-s1');

  // Interleaving: after practicing c1, scheduler must pick c2 while both are unmastered
  const nextAfterC1 = selectNextAdaptiveStep(concepts, 'cram-s1', store, 'c1', 0);
  assert.ok(nextAfterC1);
  assert.equal(nextAfterC1.conceptId, 'c2');
  assert.equal(nextAfterC1.mode, 'drill');

  // Repeated correct answers escalate c1 from Tier 1 -> Tier 2 -> Tier 3 -> mastered (>= 0.90)
  let seenTiers = new Set<number>();
  for (let i = 0; i < 6; i++) {
    const rec = store.byConceptId['c1'];
    const tier = getTierForMastery(rec.pMastery);
    seenTiers.add(tier);
    store = recordBktAttemptInStore(store, {
      conceptId: 'c1',
      stageId: 'cram-s1',
      isCorrect: true,
      isNumericInput: tier === 3,
      nowMs: 1000 + i * 100,
    });
    if (isConceptMastered(store.byConceptId['c1'])) break;
  }

  assert.ok(seenTiers.has(1), 'Should start at Tier 1');
  assert.ok(seenTiers.has(2) || seenTiers.has(3), 'Should escalate beyond Tier 1');
  assert.ok(
    store.byConceptId['c1'].pMastery >= BKT_MASTERY_THRESHOLD,
    `Expected c1 mastery >= ${BKT_MASTERY_THRESHOLD}, got ${store.byConceptId['c1'].pMastery}`
  );
  assert.equal(isConceptMastered(store.byConceptId['c1']), true);

  const stats = getStageBktStats(concepts, 'cram-s1', store);
  assert.equal(stats.masteredConcepts, 1);
  assert.equal(stats.totalConcepts, 2);
  assert.equal(stats.allMastered, false);
});

test('All 20 Cram stages have complete procedural concept families with valid course links', () => {
  const validItemIds = new Set<string>();
  for (const courseId of ['probability', 'linear-algebra', 'signals-systems', 'ieee754'] as const) {
    const spec = getMathCourseSpec(courseId);
    for (const mod of spec.modules) {
      for (const p of mod.problems) validItemIds.add(p.id);
      for (const t of mod.traps) validItemIds.add(t.id);
    }
  }

  const seenConceptIds = new Set<string>();
  for (const stageId of ALL_20_STAGES) {
    const families = getStageConceptFamilies(stageId);
    assert.ok(
      families.length >= 2,
      `Stage ${stageId} must have >= 2 procedural concept families, found ${families.length}`
    );
    for (const fam of families) {
      assert.equal(fam.stageId, stageId);
      assert.ok(!seenConceptIds.has(fam.conceptId), `Duplicate conceptId: ${fam.conceptId}`);
      seenConceptIds.add(fam.conceptId);
      assert.equal(getConceptFamilyById(fam.conceptId), fam);

      assert.ok(
        validItemIds.has(fam.relatedItemId),
        `Concept ${fam.conceptId} has unknown relatedItemId "${fam.relatedItemId}"`
      );
      assert.ok(fam.lesson.plainEnglish.length > 20, `${fam.conceptId} missing plainEnglish`);
      assert.ok(fam.lesson.formula.length > 2, `${fam.conceptId} missing formula`);
      assert.ok(fam.lesson.symbolGlossary.length >= 2, `${fam.conceptId} missing symbolGlossary`);
      assert.ok(fam.lesson.workedExample.length > 15, `${fam.conceptId} missing workedExample`);
      assert.ok(fam.lesson.examTrap.length > 15, `${fam.conceptId} missing examTrap`);
    }
  }
  assert.equal(seenConceptIds.size, ALL_PROCEDURAL_CONCEPT_FAMILIES.length);
});

test('On-site procedural engine generates clean, non-NaN, genuinely varying problems across all families, 30 seeds x 3 tiers', () => {
  for (const fam of ALL_PROCEDURAL_CONCEPT_FAMILIES) {
    const tier1Prompts = new Set<string>();
    for (const tier of [1, 2, 3] as const) {
      for (let i = 0; i < 30; i++) {
        const seed = deriveVariationSeed(fam.conceptId, i + 1, tier * 17);
        const prob = fam.generate(seed, tier);

        assert.equal(prob.conceptId, fam.conceptId);
        assert.equal(prob.tier, tier);
        assert.ok(prob.prompt.length > 15, `${fam.conceptId} T${tier} prompt too short`);
        const isIeee = fam.courseId === 'ieee754';
        const hasLeak = (s: string) => s.includes('undefined') || (!isIeee && s.includes('NaN'));
        assert.ok(
          !hasLeak(prob.prompt),
          `${fam.conceptId} T${tier} seed=${seed} leaked NaN/undefined in prompt: ${prob.prompt}`
        );
        assert.ok(prob.stepByStepSolution.length >= 2, `${fam.conceptId} missing stepByStepSolution`);
        for (const step of prob.stepByStepSolution) {
          assert.ok(
            !hasLeak(step),
            `${fam.conceptId} leaked NaN/undefined in solution: ${step}`
          );
        }

        if (prob.inputMode === 'choice') {
          assert.ok(prob.choices && prob.choices.length >= 3, `${fam.conceptId} needs >=3 choices`);
          const matchingCorrect = prob.choices.filter((c) => c.id === prob.correctChoiceId);
          assert.equal(matchingCorrect.length, 1, `${fam.conceptId} invalid correctChoiceId`);
          const labels = new Set(prob.choices.map((c) => c.label));
          assert.equal(
            labels.size,
            prob.choices.length,
            `${fam.conceptId} seed=${seed} produced duplicate choice labels: ${JSON.stringify(
              prob.choices.map((c) => c.label)
            )}`
          );
          for (const c of prob.choices) {
            assert.ok(
              !hasLeak(c.label),
              `${fam.conceptId} choice leaked NaN/undefined: ${c.label}`
            );
          }
          if (fam.conceptId === 'prob-s1-sample-space') {
            const leadingFracs = new Set(prob.choices.map((c) => c.label.split(' ')[0]));
            assert.equal(
              leadingFracs.size,
              prob.choices.length,
              `prob-s1-sample-space seed=${seed} had colliding fraction values: ${JSON.stringify(
                prob.choices.map((c) => c.label)
              )}`
            );
          }
        } else {
          assert.equal(prob.inputMode, 'numeric');
          assert.ok(
            typeof prob.expectedNumeric === 'number' && Number.isFinite(prob.expectedNumeric),
            `${fam.conceptId} T${tier} seed=${seed} expected finite numeric answer`
          );
          assert.ok(prob.canonicalAnswer.length > 0);
        }

        if (tier === 1) tier1Prompts.add(prob.prompt);
      }
    }

    assert.ok(
      tier1Prompts.size >= 3,
      `Expected ${fam.conceptId} to produce >= 3 distinct on-site variations across 30 seeds, got ${tier1Prompts.size}`
    );
  }
});
