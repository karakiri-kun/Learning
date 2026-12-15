import test from 'node:test';
import assert from 'node:assert/strict';
import { MICROPROCESSOR_MODULES } from '../../data/courses/microprocessor/index.ts';
import { MICROPROCESSOR_CRAM_PACK } from '../../data/courses/mathCramPacks.ts';
import { MICROPROCESSOR_TOTAL_ITEMS } from '../../data/courseCatalog.ts';
import { resolveActiveCrossCourseCallbacks } from '../../data/pedagogy/crossCourseCallbacks.ts';
import { ALL_PROCEDURAL_CONCEPT_FAMILIES, getModuleConceptFamilies } from './cramGenerators/index.ts';
import { verifyMathProblemAnswer } from './mathAnswerVerifier.ts';
import {
  getAllFormulaLatexOverrideIds,
  getPrimaryFormulaIdForProblem,
} from './mathExpressionLatex.ts';
import { MATH_PROGRESS_SPEC_BY_COURSE } from './mathProgressMerge.ts';
import { buildProceduralBlitzDeck } from './proceduralBlitzGenerator.ts';
import { evaluateMathExpression } from './safeMathEvaluator.ts';

const ALL_PROBLEMS = MICROPROCESSOR_MODULES.flatMap((m) => m.problems);
const ALL_TRAPS = MICROPROCESSOR_MODULES.flatMap((m) => m.traps);

test('Microprocessor Systems covers 9 modules, 62 curated items, and 100% KaTeX overrides', () => {
  assert.equal(MICROPROCESSOR_MODULES.length, 9);
  assert.equal(ALL_PROBLEMS.length, 39);
  assert.equal(ALL_TRAPS.length, 23);
  assert.equal(ALL_PROBLEMS.length + ALL_TRAPS.length, MICROPROCESSOR_TOTAL_ITEMS);

  const overrides = new Set(getAllFormulaLatexOverrideIds());
  for (const mod of MICROPROCESSOR_MODULES) {
    assert.ok(mod.formulas.length >= 3, `${mod.id} should have >= 3 formulas`);
    for (const f of mod.formulas) {
      assert.ok(overrides.has(f.id), `missing KaTeX override for ${f.id}`);
    }
  }
  for (const p of ALL_PROBLEMS) {
    const fid = getPrimaryFormulaIdForProblem(p.id);
    assert.ok(fid && overrides.has(fid), `problem ${p.id} lacks primary formula KaTeX override`);
  }
});

test('Microprocessor Systems problems verify canonical answers, reject mistakes, and pass all Design/Flowchart labs', () => {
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

test('Microprocessor Cram Pack, 23 procedural concept families (incl. M9) & 12 Blitz cards pass parity & balance', () => {
  const pack = MICROPROCESSOR_CRAM_PACK;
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

  const mpFamilies = ALL_PROCEDURAL_CONCEPT_FAMILIES.filter((f) => f.courseId === 'microprocessor');
  assert.equal(mpFamilies.length, 23);
  assert.ok(getModuleConceptFamilies('mp-m9').length >= 2, 'mp-m9 needs >= 2 procedural families');
  for (const fam of mpFamilies) {
    for (const seed of [1, 2, 3]) {
      const drill = fam.generate(seed, 2);
      assert.ok(drill.prompt.length > 10 && drill.canonicalAnswer.length > 0, `${fam.conceptId} seed ${seed}`);
    }
  }

  const blitzDeck = buildProceduralBlitzDeck({ courseId: 'microprocessor', seed: 42, count: 12 });
  assert.equal(blitzDeck.length, 12);
  const longestWins = blitzDeck.filter((item) => {
    const maxLen = Math.max(...item.choices.map((c) => c.length));
    return item.correctModel.length === maxLen;
  }).length;
  assert.ok(longestWins <= 6, `anti-length-bias violated: ${longestWins}/12`);
});

test('Signals ↔ Microprocessor cross-course callbacks are strictly recall-only with zero lock-outs', () => {
  const emptySns = MATH_PROGRESS_SPEC_BY_COURSE['signals-systems'].defaultProgress;
  assert.deepEqual(
    resolveActiveCrossCourseCallbacks('mp-m4', { 'signals-systems': emptySns }),
    []
  );
  assert.deepEqual(
    resolveActiveCrossCourseCallbacks('mp-m7', { 'signals-systems': emptySns }),
    []
  );

  const studiedSns = { ...emptySns, completedProblemIds: ['sns-m6-p1', 'sns-m3-p1'] };
  const mp4 = resolveActiveCrossCourseCallbacks('mp-m4', { 'signals-systems': studiedSns });
  const mp7 = resolveActiveCrossCourseCallbacks('mp-m7', { 'signals-systems': studiedSns });
  assert.equal(mp4[0]?.id, 'cb-mp4-from-sns6');
  assert.equal(mp7[0]?.id, 'cb-mp7-from-sns');
});
