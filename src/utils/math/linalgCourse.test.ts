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

test('Phase 1 parity: FSRS Calibration, Crib Sheet, Planner Cram Mode, Mentor Fallback & Backup/Sync cover all 4 math courses', async () => {
  const { computeCalibrationMatrix } = await import('../fsrs/fsrsCalibrationMatrix.ts');
  const { buildPersonalizedCribSheet } = await import('../fsrs/fsrsCribSheet.ts');
  const { buildFsrsPlannerReviewBlocks } = await import('../fsrs/fsrsPlannerBridge.ts');
  const { buildCourseStudyUnits } = await import('../planner/coursePlannerAdapter.ts');
  const { buildMathCourseMentorFallback } = await import('../mentor/mathMentorFallback.ts');
  const { validateProgressBackup } = await import('../progressBackup.ts');
  const { mergeCloudAndLocalWorkbenchState, CLOUD_SCHEMA_VERSION } = await import('../cloudSyncMerge.ts');
  const { DEFAULT_MASTERY_STATS } = await import('../masteryEngine.ts');

  const now = Date.parse('2026-12-13T10:00:00Z');
  const deck = {
    'linear-algebra:la-m7-p1': { s: 1, d: 8.5, due: now - 1000, last: now - 86_400_000, r: 1, l: 1, st: 2 as const },
    'ieee754:ieee-m2-p1': { s: 1, d: 8.0, due: now - 1000, last: now - 86_400_000, r: 1, l: 0, st: 2 as const },
  };
  const mathProgressByCourse = {
    'linear-algebra': {
      activeModuleId: 'la-m7',
      completedProblemIds: ['la-m7-p1'],
      passedTrapIds: [],
      attemptsByItemId: { 'la-m7-p1': 2 },
      masteryTierByItemId: { 'la-m7-p1': 'assisted' as const },
      confidenceByItemId: { 'la-m7-p1': 'solid' as const },
    },
    ieee754: {
      activeModuleId: 'ieee-m2',
      completedProblemIds: ['ieee-m2-p1'],
      passedTrapIds: [],
      attemptsByItemId: { 'ieee-m2-p1': 1 },
      masteryTierByItemId: { 'ieee-m2-p1': 'assisted' as const },
      confidenceByItemId: { 'ieee-m2-p1': 'shaky' as const },
    },
  };

  // 1. FSRS Calibration & Crib Sheet include linear-algebra and ieee754
  const cal = computeCalibrationMatrix({ deck, mathProgressByCourse, nowMs: now });
  assert.equal(cal.counts.illusion, 1);
  assert.equal(cal.illusionItems[0].courseId, 'linear-algebra');
  assert.equal(cal.counts['known-weak'], 1);

  const cribLa = buildPersonalizedCribSheet({ deck, mathProgressByCourse, courseFilter: 'linear-algebra', nowMs: now });
  assert.equal(cribLa.sections.length, 1);
  assert.equal(cribLa.sections[0].courseId, 'linear-algebra');

  const cribIeee = buildPersonalizedCribSheet({ deck, mathProgressByCourse, courseFilter: 'ieee754', nowMs: now });
  assert.equal(cribIeee.sections.length, 1);
  assert.equal(cribIeee.sections[0].courseId, 'ieee754');

  // 2. FSRS Planner Bridge infers moduleId for la-m* and ieee-m*
  const laBlocks = buildFsrsPlannerReviewBlocks({ courseId: 'linear-algebra', deck, todayKey: '2026-12-13', nowMs: now });
  assert.equal(laBlocks[0]?.primaryModuleId, 'la-m7');
  const ieeeBlocks = buildFsrsPlannerReviewBlocks({ courseId: 'ieee754', deck, todayKey: '2026-12-13', nowMs: now });
  assert.equal(ieeeBlocks[0]?.primaryModuleId, 'ieee-m2');

  // 3. Planner Cram Mode works for linear-algebra & ieee754 (not just probability)
  const { loadCramStagesForCourse } = await import('../planner/coursePlannerAdapter.ts');
  const laCramStages = await loadCramStagesForCourse('linear-algebra');
  const laCramUnits = buildCourseStudyUnits({
    courseId: 'linear-algebra',
    focusBlockMinutes: 45,
    rustLessons: [],
    completedLessons: [],
    completedTaskIds: [],
    staleTaskIds: [],
    mathProgressByCourse,
    cramMode: true,
    cramStages: laCramStages,
  });
  assert.equal(laCramUnits.length, 5);
  assert.match(laCramUnits[0].title, /^1-Day Cram Stage 1:/);

  // 4. Shared offline Math Mentor fallback supports Linear Algebra & IEEE 754
  const laMentor = buildMathCourseMentorFallback('Explain KKT and Least Norm in Linear Algebra');
  assert.ok(laMentor && laMentor.specCitations[0].includes('EE-ALIN'));
  const ieeeMentor = buildMathCourseMentorFallback('How do IEEE 754 subnormal numbers work?');
  assert.ok(ieeeMentor && ieeeMentor.specCitations[0].includes('IEEE'));

  // 5. Backup & Cloud Sync preserve fsrsDeck and cramBkt
  const cramBkt = {
    version: 1 as const,
    byConceptId: {
      'la-m7-ls': {
        conceptId: 'la-m7-ls',
        stageId: 'la-cram-s3',
        pMastery: 0.88,
        attempts: 4,
        correctCount: 3,
        consecutiveMisses: 0,
        streak: 2,
        taught: true,
        needsReTeach: false,
        nextSeedCounter: 4,
        lastPracticedAt: now,
      },
    },
  };
  const backupJson = JSON.stringify({
    schema: 'rust-workbench-progress.v2',
    exportedAt: new Date(now).toISOString(),
    activeLessonId: 1,
    completedLessons: [],
    completedTaskIds: [],
    codeByLesson: {},
    quirkHistoryByLesson: {},
    fsrsDeck: deck,
    cramBkt,
  });
  const validated = validateProgressBackup(backupJson);
  assert.equal(validated.ok, true);
  if (validated.ok) {
    assert.ok(validated.data.fsrsDeck?.['linear-algebra:la-m7-p1']);
    assert.equal(validated.data.cramBkt?.byConceptId['la-m7-ls']?.pMastery, 0.88);
  }

  const merged = mergeCloudAndLocalWorkbenchState({
    local: {
      schemaVersion: CLOUD_SCHEMA_VERSION,
      activeLessonId: 1,
      completedLessons: [],
      completedTaskIds: [],
      staleTaskIds: [],
      masteryStats: DEFAULT_MASTERY_STATS,
      fsrsDeck: deck,
      cramBkt,
    },
    cloud: {
      schemaVersion: CLOUD_SCHEMA_VERSION,
      activeLessonId: 1,
      completedLessons: [],
      completedTaskIds: [],
      staleTaskIds: [],
      masteryStats: DEFAULT_MASTERY_STATS,
    },
  });
  assert.equal(merged.cramBkt?.byConceptId['la-m7-ls']?.attempts, 4);
});
