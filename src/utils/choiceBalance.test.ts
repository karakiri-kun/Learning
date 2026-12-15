import assert from 'node:assert/strict';
import test from 'node:test';
import { MODULE_BRIDGE_REGISTRY, resolveBridgeSteps } from '../components/math/moduleBridgeRegistry.ts';
import { ALL_MATH_COURSES } from '../data/courses/mathCourses.ts';
import { MATH_CRAM_PACK_LIST } from '../data/courses/mathCramPacks.ts';
import { MASTERY_PREDICT_BANK } from '../data/masteryBank.ts';
import { balanceMathCourseChoices, balancePredictQuestions } from './choiceBalance.ts';

test('Rust MASTERY_PREDICT_BANK distributes correct answers uniformly across a/b/c/d and preserves semantics', () => {
  const counts: Record<string, number> = { a: 0, b: 0, c: 0, d: 0 };
  for (const q of MASTERY_PREDICT_BANK) {
    assert.equal(q.choices.length, 4, `${q.id} should have 4 choices`);
    const correct = q.choices.find((c) => c.id === q.correctChoiceId);
    assert.ok(correct, `${q.id} missing correct choice ${q.correctChoiceId}`);
    assert.equal(correct.category, q.expectedOutcome, `${q.id} category mismatch`);
    counts[q.correctChoiceId] = (counts[q.correctChoiceId] ?? 0) + 1;
  }

  for (const slot of ['a', 'b', 'c', 'd']) {
    assert.ok(
      counts[slot] >= 20 && counts[slot] <= 27,
      `Expected uniform count in [20, 27] for slot ${slot}, got ${counts[slot]} (${JSON.stringify(counts)})`
    );
  }
});

test('All math course exam traps and choice problems avoid option-position bias', () => {
  for (const course of ALL_MATH_COURSES) {
    const trapCounts = [0, 0, 0, 0];
    let trapTotal = 0;
    const choiceCounts = [0, 0, 0, 0];
    let choiceTotal = 0;

    for (const mod of course.modules) {
      for (const trap of mod.traps) {
        const ids = trap.choices.map((c) => c.id);
        const labels = trap.choices.map((c) => c.label);
        assert.equal(new Set(ids).size, ids.length, `${trap.id} duplicate choice IDs`);
        assert.equal(new Set(labels).size, labels.length, `${trap.id} duplicate choice labels`);
        const idx = trap.choices.findIndex((c) => c.id === trap.correctChoiceId);
        assert.ok(idx >= 0, `${trap.id} missing correctChoiceId ${trap.correctChoiceId}`);
        trapCounts[idx] = (trapCounts[idx] ?? 0) + 1;
        trapTotal += 1;
      }

      for (const prob of mod.problems) {
        if (prob.answerSpec.kind !== 'choice') continue;
        const { choices, correctChoiceId } = prob.answerSpec;
        const ids = choices.map((c) => c.id);
        assert.equal(new Set(ids).size, ids.length, `${prob.id} duplicate choice IDs`);
        const idx = choices.findIndex((c) => c.id === correctChoiceId);
        assert.ok(idx >= 0, `${prob.id} missing correctChoiceId ${correctChoiceId}`);
        choiceCounts[idx] = (choiceCounts[idx] ?? 0) + 1;
        choiceTotal += 1;
      }
    }

    assert.ok(trapTotal > 0, `${course.courseId} should contain exam traps`);
    for (let slot = 0; slot < trapCounts.length; slot += 1) {
      const share = trapCounts[slot] / trapTotal;
      assert.ok(
        share <= 0.45,
        `${course.courseId} traps slot ${slot} exceeds 45% (${trapCounts[slot]}/${trapTotal} = ${(share * 100).toFixed(1)}%)`
      );
    }

    if (choiceTotal >= 4) {
      for (let slot = 0; slot < choiceCounts.length; slot += 1) {
        const share = choiceCounts[slot] / choiceTotal;
        assert.ok(
          share <= 0.45,
          `${course.courseId} choice problems slot ${slot} exceeds 45% (${choiceCounts[slot]}/${choiceTotal})`
        );
      }
    }
  }
});

test('Cram Pack static Blitz decks and Module Bridge quickChecks distribute correct answers fairly', () => {
  for (const pack of MATH_CRAM_PACK_LIST) {
    const counts = [0, 0, 0, 0];
    for (const item of pack.blitzItems) {
      const idx = item.choices.indexOf(item.correctModel);
      assert.ok(idx >= 0, `${pack.courseId} blitz ${item.id} missing correctModel in choices`);
      counts[idx] = (counts[idx] ?? 0) + 1;
    }
    if (pack.blitzItems.length >= 4) {
      for (let slot = 0; slot < counts.length; slot += 1) {
        const share = counts[slot] / pack.blitzItems.length;
        assert.ok(
          share <= 0.4,
          `${pack.courseId} blitz slot ${slot} exceeds 40% (${counts[slot]}/${pack.blitzItems.length})`
        );
      }
    }
  }

  const bridgeCounts = [0, 0, 0, 0];
  let bridgeTotal = 0;
  for (const bridge of MODULE_BRIDGE_REGISTRY) {
    for (const step of resolveBridgeSteps(bridge)) {
      if (!step.quickCheck) continue;
      const { choices, correctIndex } = step.quickCheck;
      assert.ok(
        correctIndex >= 0 && correctIndex < choices.length,
        `Bridge ${bridge.moduleId} step ${step.title} out-of-bounds correctIndex`
      );
      bridgeCounts[correctIndex] = (bridgeCounts[correctIndex] ?? 0) + 1;
      bridgeTotal += 1;
    }
  }
  assert.ok(bridgeTotal > 0);
  for (let slot = 0; slot < bridgeCounts.length; slot += 1) {
    const share = bridgeCounts[slot] / bridgeTotal;
    assert.ok(
      share <= 0.45,
      `Bridge quickCheck slot ${slot} exceeds 45% (${bridgeCounts[slot]}/${bridgeTotal})`
    );
  }
});

test('Choice balancing helpers are strictly deterministic across repeated invocations', () => {
  const firstPredict = balancePredictQuestions(MASTERY_PREDICT_BANK.slice(0, 12), 'det-test');
  const secondPredict = balancePredictQuestions(MASTERY_PREDICT_BANK.slice(0, 12), 'det-test');
  assert.deepEqual(firstPredict, secondPredict);

  const sampleModules = ALL_MATH_COURSES[0].modules;
  const firstModules = balanceMathCourseChoices(sampleModules, 'det-course');
  const secondModules = balanceMathCourseChoices(sampleModules, 'det-course');
  assert.deepEqual(firstModules, secondModules);
});
