import test from 'node:test';
import assert from 'node:assert/strict';
import { LINALG_MODULES } from '../../data/courses/linalg/index.ts';
import { LINEAR_ALGEBRA_CRAM_PACK } from '../../data/courses/mathCramPacks.ts';
import { LINALG_TOTAL_ITEMS } from '../../data/courseCatalog.ts';
import { verifyMathProblemAnswer } from './mathAnswerVerifier.ts';
import {
  getAllFormulaLatexOverrideIds,
  getPrimaryFormulaIdForProblem,
} from './mathExpressionLatex.ts';
import { evaluateMathExpression } from './safeMathEvaluator.ts';
import {
  computeVectorGeometry,
  solveCls2dKkt,
  solveTikhonovLine,
} from '../visualizers/linalgVisualizerMath.ts';

const ALL_PROBLEMS = LINALG_MODULES.flatMap((m) => m.problems);
const ALL_TRAPS = LINALG_MODULES.flatMap((m) => m.traps);

test('Linear Algebra covers 10 modules with full item counts and KaTeX coverage', () => {
  assert.equal(LINALG_MODULES.length, 10);
  assert.equal(ALL_PROBLEMS.length + ALL_TRAPS.length, LINALG_TOTAL_ITEMS);
  const overrides = new Set(getAllFormulaLatexOverrideIds());
  for (const mod of LINALG_MODULES) {
    for (const f of mod.formulas) assert.ok(overrides.has(f.id), `missing KaTeX ${f.id}`);
  }
  for (const p of ALL_PROBLEMS) {
    const fid = getPrimaryFormulaIdForProblem(p.id);
    assert.ok(fid && overrides.has(fid), `problem ${p.id} lacks primary formula`);
  }
});

test('Every Linear Algebra numeric problem verifies its own canonical answer and avoids spoilers', () => {
  const tokenPattern = /-?\b\d+(?:\.\d+)?\b/g;
  for (const p of ALL_PROBLEMS) {
    if (p.answerSpec.kind !== 'numeric') continue;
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
  }
});

test('Linear Algebra traps have a valid correct choice', () => {
  for (const t of ALL_TRAPS) {
    assert.ok(t.choices.some((c) => c.id === t.correctChoiceId), `${t.id} bad correctChoiceId`);
  }
});

test('Linear Algebra Cram Pack: 5 stages, anchors resolve, decision tree and blitz are consistent', () => {
  const pack = LINEAR_ALGEBRA_CRAM_PACK;
  assert.equal(pack.stages.length, 5);
  assert.equal(pack.blitzItems.length, 18);
  const modById = new Map(pack.modules.map((m) => [m.id, m]));
  for (const stage of pack.stages) {
    const lesson = pack.guidedLessons[stage.id];
    assert.ok(lesson, `missing lesson ${stage.id}`);
    assert.ok(lesson.intuitionPrimer?.coreIdea.length, `missing intuitionPrimer.coreIdea on ${stage.id}`);
    assert.ok(lesson.intuitionPrimer?.sandboxGuide.length, `missing intuitionPrimer.sandboxGuide on ${stage.id}`);
    for (const a of stage.anchors) {
      const mod = modById.get(a.moduleId);
      assert.ok(mod?.problems.some((p) => p.id === a.itemId), `broken anchor ${a.itemId}`);
    }
    for (const trapId of stage.examTrapIds) {
      assert.ok(LINALG_MODULES.some((m) => m.traps.some((t) => t.id === trapId)), `broken trap ${trapId}`);
    }
  }
  const nodes = pack.decisionTree;
  assert.ok(nodes[pack.decisionTreeRootId]);
  for (const node of Object.values(nodes)) {
    if (node.kind === 'question') {
      for (const b of node.branches) assert.ok(nodes[b.nextNodeId], `dangling ${b.nextNodeId}`);
    } else {
      assert.ok(modById.has(node.practiceModuleId));
    }
  }
  for (const item of pack.blitzItems) assert.ok(item.choices.includes(item.correctModel));
});

test('Linear Algebra visualizer math matches VMLS worked examples', () => {
  const g = computeVectorGeometry(1, 0, 0, 1);
  assert.ok(Math.abs(g.angleDeg - 90) < 1e-9);
  assert.ok(Math.abs(g.correlationRho + 1) < 1e-9);
  const cls = solveCls2dKkt(4, 0, 1, 1, 2);
  assert.ok(Math.abs(cls.x1 - 3) < 1e-9 && Math.abs(cls.x2 + 1) < 1e-9 && Math.abs(cls.z - 2) < 1e-9);
  const ln = solveCls2dKkt(0, 0, 3, 4, 25);
  assert.ok(Math.abs(ln.x1 - 3) < 1e-9 && Math.abs(ln.x2 - 4) < 1e-9);
  const pts = [{ x: 0, y: 1 }, { x: 1, y: 3 }, { x: 2, y: 5 }];
  const fit = solveTikhonovLine(pts, 0);
  assert.ok(Math.abs(fit.slope - 2) < 1e-9 && Math.abs(fit.intercept - 1) < 1e-9);
  assert.ok(solveTikhonovLine(pts, 10).slope < fit.slope);
});
