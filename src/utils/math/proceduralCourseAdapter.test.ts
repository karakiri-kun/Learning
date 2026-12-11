import test from 'node:test';
import assert from 'node:assert/strict';
import { MATH_COURSES_BY_ID } from '../../data/courses/mathCourses.ts';
import type { CourseId, MathModuleSpec } from '../../types/course.ts';
import { recordBktAttemptInStore, type CramBktStore } from './cramBktMastery.ts';
import { ALL_PROCEDURAL_CONCEPT_FAMILIES } from './cramGenerators/index.ts';
import { verifyMathProblemAnswer } from './mathAnswerVerifier.ts';

const emptyStore = (): CramBktStore => ({ version: 1, byConceptId: {} });
import {
  buildProceduralFadedExample,
  buildProceduralLabProblem,
  buildProceduralLabTrap,
  buildProceduralMockExam,
  getProceduralFamiliesForLabItem,
  rebuildProceduralMockItem,
  type ProceduralCramMockExamItem,
} from './proceduralCourseAdapter.ts';
import { loadPersistedMockSession, savePersistedMockSession } from './probabilityMockStorage.ts';

const PROBABILITY_MODULES = MATH_COURSES_BY_ID.probability.modules;
const LINEAR_ALGEBRA_MODULES = MATH_COURSES_BY_ID['linear-algebra'].modules;
const SIGNALS_MODULES = MATH_COURSES_BY_ID['signals-systems'].modules;

const COURSE_SUITES: ReadonlyArray<{
  courseId: CourseId;
  modules: readonly MathModuleSpec[];
  stageIds: readonly string[];
}> = [
  {
    courseId: 'probability',
    modules: PROBABILITY_MODULES,
    stageIds: ['cram-s1', 'cram-s2', 'cram-s3', 'cram-s4', 'cram-s5'],
  },
  {
    courseId: 'linear-algebra',
    modules: LINEAR_ALGEBRA_MODULES,
    stageIds: ['la-cram-s1', 'la-cram-s2', 'la-cram-s3', 'la-cram-s4', 'la-cram-s5'],
  },
  {
    courseId: 'signals-systems',
    modules: SIGNALS_MODULES,
    stageIds: ['sns-cram-s1', 'sns-cram-s2', 'sns-cram-s3', 'sns-cram-s4', 'sns-cram-s5'],
  },
];

test('Practice Lab adapter generates verifiable, distinct variations for every module across all 3 math courses', () => {
  const store = emptyStore();
  for (const { courseId, modules } of COURSE_SUITES) {
    for (const mod of modules) {
      const baseProblem = mod.problems[0];
      assert.ok(baseProblem, `${courseId}/${mod.id} should have at least one problem`);
      const families = getProceduralFamiliesForLabItem(mod.id, baseProblem.id);
      assert.ok(families.length >= 1, `${courseId}/${mod.id} should map to >= 1 procedural family`);

      const prompts = new Set<string>();
      for (let v = 1; v <= 4; v++) {
        const built = buildProceduralLabProblem({
          baseProblem,
          variationIndex: v,
          bktStore: store,
        });
        assert.ok(built, `Expected procedural problem for ${mod.id} variation ${v}`);
        prompts.add(built.problem.prompt);

        const spec = built.problem.answerSpec;
        const canonical =
          spec.kind === 'numeric'
            ? String(spec.expected)
            : spec.kind === 'choice'
              ? spec.correctChoiceId
              : '';
        const passRes = verifyMathProblemAnswer(built.problem, canonical);
        assert.equal(
          passRes.passed,
          true,
          `Canonical answer "${canonical}" failed for ${built.family.conceptId} (${mod.id} v${v}): ${passRes.feedback}`
        );

        const wrongInput =
          spec.kind === 'numeric'
            ? String(spec.expected + 999)
            : spec.kind === 'choice'
              ? (spec.choices.find((c) => c.id !== spec.correctChoiceId)?.id ?? 'z')
              : 'wrong';
        const failRes = verifyMathProblemAnswer(built.problem, wrongInput);
        assert.equal(
          failRes.passed,
          false,
          `Wrong answer "${wrongInput}" unexpectedly passed for ${built.family.conceptId}`
        );
      }

      assert.ok(
        prompts.size >= 2,
        `Expected >= 2 distinct procedural prompts across 4 variations for ${courseId}/${mod.id}, got ${prompts.size}`
      );
    }
  }
});

test('Exam Trap Blitz adapter generates valid multi-choice traps with unique labels across all 3 math courses', () => {
  const store = emptyStore();
  for (const { courseId, modules } of COURSE_SUITES) {
    for (const mod of modules) {
      const baseTrap = mod.traps[0];
      assert.ok(baseTrap, `${courseId}/${mod.id} should have at least one trap`);

      const statements = new Set<string>();
      for (let v = 1; v <= 3; v++) {
        const built = buildProceduralLabTrap({
          baseTrap,
          variationIndex: v,
          bktStore: store,
        });
        assert.ok(built, `Expected procedural trap for ${mod.id} v${v}`);
        statements.add(built.trap.statement);

        assert.ok(built.trap.choices.length >= 3, `${built.family.conceptId} trap must have >= 3 choices`);
        const uniqueLabels = new Set(built.trap.choices.map((c) => c.label.trim()));
        assert.equal(
          uniqueLabels.size,
          built.trap.choices.length,
          `Duplicate choice labels in procedural trap ${built.family.conceptId}`
        );
        assert.ok(
          built.trap.choices.some((c) => c.id === built.trap.correctChoiceId),
          `correctChoiceId missing in procedural trap ${built.family.conceptId}`
        );
        assert.ok(built.trap.explanation.trim().length > 10);
        assert.ok(built.trap.examRule.trim().length > 10);
      }
      assert.ok(statements.size >= 2, `Expected >= 2 distinct trap variations for ${courseId}/${mod.id}`);
    }
  }
});

test('Step 3 Faded Worked Example adapter generates distinct numeric examples for all 15 Cram stages', () => {
  for (const { courseId, stageIds } of COURSE_SUITES) {
    for (const stageId of stageIds) {
      const scenarios = new Set<string>();
      for (let v = 0; v < 4; v++) {
        const faded = buildProceduralFadedExample(stageId, v);
        assert.ok(faded, `Expected procedural faded example for ${courseId}/${stageId} v${v}`);
        assert.equal(faded.stageId, stageId);
        assert.ok(Number.isFinite(faded.expected), `Expected finite number for ${stageId} v${v}`);
        assert.ok(faded.givenSteps.length >= 1, `Expected >= 1 given step for ${stageId} v${v}`);
        assert.ok(faded.scenario.length > 15);
        assert.ok(faded.formula.length > 0);
        scenarios.add(faded.scenario);
      }
      assert.ok(
        scenarios.size >= 2,
        `Expected >= 2 distinct faded scenarios across 4 variations for ${stageId}, got ${scenarios.size}`
      );
    }
  }

  // Verify sessionSeed varies numbers across visits and BKT prioritizes lowest mastery concept
  const s1a = buildProceduralFadedExample('cram-s1', 0, { sessionSeed: 101 });
  const s1b = buildProceduralFadedExample('cram-s1', 0, { sessionSeed: 509 });
  assert.ok(s1a && s1b);
  assert.notEqual(s1a.scenario, s1b.scenario, 'Different sessionSeeds should yield fresh Guided Calc numbers');

  let bkt = emptyStore();
  const s2Fams = ALL_PROCEDURAL_CONCEPT_FAMILIES.filter((f) => f.stageId === 'cram-s2');
  const weakest = s2Fams[s2Fams.length - 1];
  for (const fam of s2Fams) {
    if (fam.conceptId !== weakest.conceptId) {
      for (let i = 0; i < 6; i++) {
        bkt = recordBktAttemptInStore(bkt, { conceptId: fam.conceptId, stageId: fam.stageId, isCorrect: true, isNumericInput: true });
      }
    } else {
      for (let i = 0; i < 4; i++) {
        bkt = recordBktAttemptInStore(bkt, { conceptId: fam.conceptId, stageId: fam.stageId, isCorrect: false, isNumericInput: true });
      }
    }
  }
  const targeted = buildProceduralFadedExample('cram-s2', 0, { sessionSeed: 41, bktStore: bkt });
  assert.ok(targeted);
  assert.equal(targeted.conceptId, weakest.conceptId, 'Guided Calc should land on the stage concept with lowest live BKT mastery');
});

test('Procedural Mock Exam builder prioritizes lowest BKT mastery and round-trips through sessionStorage identically', () => {
  const memStorage = new Map<string, string>();
  const mockStorage = {
    getItem: (k: string) => memStorage.get(k) ?? null,
    setItem: (k: string, v: string) => {
      memStorage.set(k, v);
    },
    removeItem: (k: string) => {
      memStorage.delete(k);
    },
  };

  // Boost mastery on all probability families except one deliberately weak concept
  let bkt = emptyStore();
  const probFamilies = ALL_PROCEDURAL_CONCEPT_FAMILIES.filter((f) => f.courseId === 'probability');
  const weakTarget = probFamilies[probFamilies.length - 1];
  for (const fam of probFamilies) {
    if (fam.conceptId === weakTarget.conceptId) {
      for (let i = 0; i < 4; i++) {
        bkt = recordBktAttemptInStore(bkt, {
          conceptId: fam.conceptId,
          stageId: fam.stageId,
          isCorrect: false,
          isNumericInput: true,
        });
      }
    } else {
      for (let i = 0; i < 6; i++) {
        bkt = recordBktAttemptInStore(bkt, {
          conceptId: fam.conceptId,
          stageId: fam.stageId,
          isCorrect: true,
          isNumericInput: true,
        });
      }
    }
  }

  const mock6 = buildProceduralMockExam({
    courseId: 'probability',
    modules: PROBABILITY_MODULES,
    size: 6,
    seed: 4242,
    bktStore: bkt,
  });
  assert.equal(mock6.length, 6);
  assert.equal(
    mock6[0].proceduralMeta?.conceptId,
    weakTarget.conceptId,
    'Lowest BKT mastery concept must be prioritized first in procedural mock exams'
  );

  // Every generated item must have unique id and deterministic rebuild parity
  const ids = new Set(mock6.map((item) => item.id));
  assert.equal(ids.size, 6);

  for (const { courseId, modules } of COURSE_SUITES) {
    const items = buildProceduralMockExam({
      courseId,
      modules,
      size: 10,
      seed: 7771,
      bktStore: emptyStore(),
    });
    assert.equal(items.length, 10, `${courseId} 10Q procedural mock should have 10 items`);

    const storageKey = `test_mock_${courseId}`;
    savePersistedMockSession(
      {
        phase: 'active',
        examSize: 10,
        items,
        currentIndex: 2,
        remainingSeconds: 1200,
        passedByItemId: { [items[0].id]: true },
        answeredIds: { [items[0].id]: true },
      },
      storageKey,
      mockStorage
    );

    const restored = loadPersistedMockSession(storageKey, modules, mockStorage);
    assert.ok(restored, `Expected restored procedural session for ${courseId}`);
    assert.equal(restored.items.length, 10);
    assert.equal(restored.currentIndex, 2);
    assert.equal(restored.passedByItemId[items[0].id], true);
    for (let i = 0; i < items.length; i++) {
      const orig: ProceduralCramMockExamItem = items[i];
      const rest: ProceduralCramMockExamItem = restored.items[i];
      assert.equal(rest.id, orig.id);
      assert.equal(rest.kind, orig.kind);
      if (orig.kind === 'problem' && rest.kind === 'problem') {
        assert.equal(rest.problem.prompt, orig.problem.prompt);
        assert.deepEqual(rest.problem.answerSpec, orig.problem.answerSpec);
      } else if (orig.kind === 'trap' && rest.kind === 'trap') {
        assert.equal(rest.trap.statement, orig.trap.statement);
        assert.equal(rest.trap.correctChoiceId, orig.trap.correctChoiceId);
      }
    }

    const rebuilt0 = rebuildProceduralMockItem({
      id: items[0].id,
      kind: items[0].kind,
      mod: modules[0],
      meta: items[0].proceduralMeta!,
      stepNumber: 1,
    });
    assert.ok(rebuilt0);
  }
});
