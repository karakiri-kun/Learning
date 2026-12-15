import test from 'node:test';
import assert from 'node:assert/strict';
import { ENG_MATH_MODULES } from '../../data/courses/engMath/index.ts';
import { ENG_MATH_CRAM_PACK } from '../../data/courses/mathCramPacks.ts';
import { ENG_MATH_TOTAL_ITEMS } from '../../data/courseCatalog.ts';
import { CROSS_COURSE_CALLBACKS, resolveActiveCrossCourseCallbacks } from '../../data/pedagogy/crossCourseCallbacks.ts';
import { ALL_PROCEDURAL_CONCEPT_FAMILIES, getModuleConceptFamilies } from './cramGenerators/index.ts';
import { verifyMathProblemAnswer } from './mathAnswerVerifier.ts';
import {
  getAllFormulaLatexOverrideIds,
  getPrimaryFormulaIdForProblem,
} from './mathExpressionLatex.ts';
import { MATH_PROGRESS_SPEC_BY_COURSE } from './mathProgressMerge.ts';
import { buildProceduralBlitzDeck } from './proceduralBlitzGenerator.ts';
import { evaluateMathExpression } from './safeMathEvaluator.ts';

const ALL_PROBLEMS = ENG_MATH_MODULES.flatMap((m) => m.problems);
const ALL_TRAPS = ENG_MATH_MODULES.flatMap((m) => m.traps);

test('Engineering Mathematics IA covers 12 modules, 62 curated items, and 100% KaTeX overrides', () => {
  assert.equal(ENG_MATH_MODULES.length, 12);
  assert.equal(ALL_PROBLEMS.length, 38);
  assert.equal(ALL_TRAPS.length, 24);
  assert.equal(ALL_PROBLEMS.length + ALL_TRAPS.length, ENG_MATH_TOTAL_ITEMS);

  const overrides = new Set(getAllFormulaLatexOverrideIds());
  for (const mod of ENG_MATH_MODULES) {
    assert.ok(mod.formulas.length >= 4, `${mod.id} should have >= 4 formulas`);
    for (const f of mod.formulas) {
      assert.ok(overrides.has(f.id), `missing KaTeX override for ${f.id}`);
    }
  }
  for (const p of ALL_PROBLEMS) {
    const fid = getPrimaryFormulaIdForProblem(p.id);
    assert.ok(fid && overrides.has(fid), `problem ${p.id} lacks primary formula KaTeX override`);
  }
});

test('Engineering Mathematics IA worked problems verify canonical answers, reject common mistakes, and pass flagship labs', () => {
  const tokenPattern = /-?\b\d+(?:\.\d+)?\b/g;
  for (const p of ALL_PROBLEMS) {
    if (p.answerSpec.kind === 'numeric') {
      const { expected, tolerance } = p.answerSpec;
      const res = verifyMathProblemAnswer(p, String(expected));
      assert.equal(res.passed, true, `${p.id} rejects its own expected value`);
      for (const tok of p.inputPlaceholder.match(tokenPattern) ?? []) {
        const ev = evaluateMathExpression(tok);
        if (!ev.ok) continue;
        assert.ok(Math.abs(ev.value - expected) > Math.max(tolerance * 2, 0.005), `${p.id} placeholder spoils`);
      }
      for (const mistake of p.answerSpec.commonMistakes ?? []) {
        const bad = verifyMathProblemAnswer(p, String(mistake.value));
        assert.equal(bad.passed, false, `${p.id} common mistake ${mistake.value} must fail`);
      }
    } else if (p.answerSpec.kind === 'choice') {
      const good = verifyMathProblemAnswer(p, p.answerSpec.correctChoiceId);
      assert.equal(good.passed, true, `${p.id} rejects correct choice ${p.answerSpec.correctChoiceId}`);
    } else if (p.answerSpec.kind === 'keyword') {
      const good = verifyMathProblemAnswer(p, p.answerSpec.canonicalDisplay);
      assert.equal(good.passed, true, `${p.id} rejects canonical keyword display`);
    } else if (p.answerSpec.kind === 'design' || p.answerSpec.kind === 'flowchart') {
      const good = verifyMathProblemAnswer(p, JSON.stringify(p.answerSpec.canonicalSolution));
      assert.equal(good.passed, true, `${p.id} rejects canonical flagship solution`);
      const bad = verifyMathProblemAnswer(p, JSON.stringify(p.answerSpec.canonicalFlawedAttempt));
      assert.equal(bad.passed, false, `${p.id} must reject canonical flawed attempt`);
    }
  }

  for (const t of ALL_TRAPS) {
    assert.ok(t.choices.some((c) => c.id === t.correctChoiceId), `${t.id} bad correctChoiceId`);
  }
});

test('Engineering Mathematics IA Cram Pack, 24 procedural concept families & Disguised Blitz pass parity checks', () => {
  const pack = ENG_MATH_CRAM_PACK;
  assert.equal(pack.stages.length, 5);
  const modById = new Map(pack.modules.map((m) => [m.id, m]));

  for (const stage of pack.stages) {
    assert.ok(pack.guidedLessons[stage.id], `missing guided lesson ${stage.id}`);
    for (const a of stage.anchors) {
      const mod = modById.get(a.moduleId);
      assert.ok(mod?.problems.some((p) => p.id === a.itemId), `broken anchor ${a.itemId}`);
    }
    for (const trapId of stage.examTrapIds) {
      assert.ok(ALL_TRAPS.some((t) => t.id === trapId), `broken trap ${trapId}`);
    }
  }

  const nodes = pack.decisionTree;
  assert.ok(nodes[pack.decisionTreeRootId]);
  for (const node of Object.values(nodes)) {
    if (node.kind === 'question') {
      for (const b of node.branches) assert.ok(nodes[b.nextNodeId], `dangling branch ${b.nextNodeId}`);
    } else {
      assert.ok(modById.has(node.practiceModuleId), `dangling leaf module ${node.practiceModuleId}`);
    }
  }

  const emFamilies = ALL_PROCEDURAL_CONCEPT_FAMILIES.filter((f) => f.courseId === 'engineering-math');
  assert.equal(emFamilies.length, 24);
  for (const mod of ENG_MATH_MODULES) {
    assert.ok(getModuleConceptFamilies(mod.id).length >= 2, `${mod.id} needs >= 2 procedural families`);
  }
  for (const fam of emFamilies) {
    for (const seed of [1, 2, 3]) {
      const drill = fam.generate(seed, 2);
      assert.ok(drill.prompt.length > 10 && drill.canonicalAnswer.length > 0, `${fam.conceptId} seed ${seed}`);
    }
  }

  const blitzDeck = buildProceduralBlitzDeck({ courseId: 'engineering-math', seed: 42, count: 12 });
  assert.equal(blitzDeck.length, 12);
  const longestWins = blitzDeck.filter((item) => {
    const maxLen = Math.max(...item.choices.map((c) => c.length));
    return item.correctModel.length === maxLen;
  }).length;
  assert.ok(longestWins <= 6, `anti-length-bias violated: ${longestWins}/12`);
});

test('Cross-Course Callbacks are strictly recall-only and require zero lock-outs', () => {
  assert.ok(CROSS_COURSE_CALLBACKS.length >= 6);
  const emptyLa = MATH_PROGRESS_SPEC_BY_COURSE['linear-algebra'].defaultProgress;
  const emptyEm = MATH_PROGRESS_SPEC_BY_COURSE['engineering-math'].defaultProgress;

  assert.deepEqual(
    resolveActiveCrossCourseCallbacks('em-m5', { 'linear-algebra': emptyLa, 'engineering-math': emptyEm }),
    []
  );
  assert.deepEqual(
    resolveActiveCrossCourseCallbacks('la-m7', { 'engineering-math': emptyEm }),
    []
  );

  const studiedLa = { ...emptyLa, completedProblemIds: ['la-m3-p1'] };
  const em5Callbacks = resolveActiveCrossCourseCallbacks('em-m5', { 'linear-algebra': studiedLa });
  assert.equal(em5Callbacks.length, 1);
  assert.equal(em5Callbacks[0].id, 'cb-em5-from-la');

  const studiedEm = { ...emptyEm, completedProblemIds: ['em-m1-p1', 'em-m9-p1'] };
  const la7Callbacks = resolveActiveCrossCourseCallbacks('la-m7', { 'engineering-math': studiedEm });
  assert.equal(la7Callbacks[0]?.id, 'cb-la7-from-em');
  const prob5Callbacks = resolveActiveCrossCourseCallbacks('prob-m5', { 'engineering-math': studiedEm });
  assert.equal(prob5Callbacks[0]?.id, 'cb-prob5-from-em9');
});
