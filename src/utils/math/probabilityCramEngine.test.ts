import test from 'node:test';
import assert from 'node:assert/strict';
import '../../data/courseModuleCatalog.ts';
import { PROBABILITY_MODULES } from '../../data/courses/probability/index.ts';
import { SIGNALS_CRAM_PACK } from '../../data/courses/mathCramPacks.ts';
import { buildMathCourseMentorFallback } from '../mentor/mathMentorFallback.ts';
import { stripThinkingTags } from '../ai/localLlmClient.ts';
import {
  loadPersistedMockSession,
  savePersistedMockSession,
} from './probabilityMockStorage.ts';
import { getAllFormulaLatexOverrideIds } from './mathExpressionLatex.ts';
import {
  PROBABILITY_CRAM_STAGES,
  PROBABILITY_DECISION_TREE,
  PROBABILITY_DECISION_TREE_ROOT_ID,
} from '../../data/courses/probability/cramData.ts';
import {
  buildProbabilityMockExam,
  computeProbabilityCramReadiness,
  getDecisionTreeNode,
  pickIntradayRecallItem,
  summarizeMockExamResults,
} from './probabilityCramEngine.ts';
import { DEFAULT_LESSONS } from '../../data/curriculum.ts';
import { DEFAULT_MASTERY_STATS } from '../masteryEngine.ts';
import { buildCourseStudyUnits } from '../planner/coursePlannerAdapter.ts';
import { generateAdaptiveStudyPlan } from '../planner/plannerScheduleGenerator.ts';
import { buildDefaultStudyPlanConfig, MAX_DAILY_STUDY_MINUTES } from '../planner/plannerDateAndDefaults.ts';
import type { MathCourseProgress } from '../../types/course.ts';
import type { StudyPlanConfig } from '../../types/planner.ts';

function createEmptyProgress(): MathCourseProgress {
  return {
    activeModuleId: 'prob-m1',
    completedProblemIds: [],
    passedTrapIds: [],
    attemptsByItemId: {},
  };
}

test('PROBABILITY_CRAM_STAGES references valid Probability modules, anchors, traps, and curated KaTeX formulas', () => {
  assert.equal(PROBABILITY_CRAM_STAGES.length, 5);

  const curatedLatexIds = new Set(getAllFormulaLatexOverrideIds());
  const moduleById = new Map(PROBABILITY_MODULES.map((m) => [m.id, m]));
  const coveredModules = new Set<string>();
  const coveredTraps = new Set<string>();

  for (const stage of PROBABILITY_CRAM_STAGES) {
    assert.ok(stage.anchors.length >= 3, `Stage ${stage.id} must have at least 3 high-ROI anchors`);
    assert.ok(
      curatedLatexIds.has(stage.keyFormulaId),
      `Stage ${stage.id} keyFormulaId "${stage.keyFormulaId}" must exist in FORMULA_LATEX_OVERRIDES`
    );

    for (const moduleId of stage.moduleIds) {
      assert.ok(moduleById.has(moduleId), `Stage ${stage.id} references unknown module "${moduleId}"`);
      coveredModules.add(moduleId);
    }

    for (const anchor of stage.anchors) {
      const mod = moduleById.get(anchor.moduleId);
      assert.ok(mod, `Anchor "${anchor.itemId}" references unknown module "${anchor.moduleId}"`);
      if (anchor.kind === 'problem') {
        assert.ok(
          mod.problems.some((p) => p.id === anchor.itemId),
          `Anchor problem "${anchor.itemId}" missing in ${anchor.moduleId}`
        );
      } else {
        assert.ok(
          mod.traps.some((t) => t.id === anchor.itemId),
          `Anchor trap "${anchor.itemId}" missing in ${anchor.moduleId}`
        );
      }
    }

    for (const trapId of stage.examTrapIds) {
      const owningMod = PROBABILITY_MODULES.find((m) => m.traps.some((t) => t.id === trapId));
      assert.ok(owningMod, `Stage ${stage.id} references unknown exam trap "${trapId}"`);
      coveredTraps.add(trapId);
    }
  }

  // All 10 modules must be covered across the 5 stages
  for (const mod of PROBABILITY_MODULES) {
    assert.ok(coveredModules.has(mod.id), `Module "${mod.id}" is missing from 5-stage cram spine`);
  }
  assert.ok(coveredTraps.size >= 15, 'Cram spine should map exam traps across stages');
});

test('PROBABILITY_DECISION_TREE has zero broken links, zero orphan nodes, and valid practice targets', () => {
  const curatedLatexIds = new Set(getAllFormulaLatexOverrideIds());
  const root = getDecisionTreeNode(PROBABILITY_DECISION_TREE_ROOT_ID);
  assert.equal(root.kind, 'question');

  // Unknown node IDs safely fall back to root
  assert.equal(getDecisionTreeNode('non-existent-node').id, PROBABILITY_DECISION_TREE_ROOT_ID);

  const moduleById = new Map(PROBABILITY_MODULES.map((m) => [m.id, m]));
  const reachable = new Set<string>();
  const queue = [PROBABILITY_DECISION_TREE_ROOT_ID];

  while (queue.length > 0) {
    const id = queue.shift()!;
    if (reachable.has(id)) continue;
    const node = PROBABILITY_DECISION_TREE[id];
    assert.ok(node, `Decision tree references missing node "${id}"`);
    reachable.add(id);

    if (node.kind === 'question') {
      assert.ok(node.branches.length >= 2, `Question node "${id}" must have >= 2 branches`);
      for (const branch of node.branches) {
        assert.ok(
          PROBABILITY_DECISION_TREE[branch.nextNodeId],
          `Branch "${branch.label}" on "${id}" points to missing node "${branch.nextNodeId}"`
        );
        queue.push(branch.nextNodeId);
      }
    } else {
      assert.ok(node.cueWords.length >= 2, `Leaf "${id}" must list cue words`);
      assert.ok(
        curatedLatexIds.has(node.formulaId),
        `Leaf "${id}" formulaId "${node.formulaId}" must exist in FORMULA_LATEX_OVERRIDES`
      );
      const mod = moduleById.get(node.practiceModuleId);
      assert.ok(mod, `Leaf "${id}" points to unknown module "${node.practiceModuleId}"`);
      if (node.practiceKind === 'problem') {
        assert.ok(
          mod.problems.some((p) => p.id === node.practiceItemId),
          `Leaf "${id}" points to unknown problem "${node.practiceItemId}" in "${node.practiceModuleId}"`
        );
      } else {
        assert.ok(
          mod.traps.some((t) => t.id === node.practiceItemId),
          `Leaf "${id}" points to unknown trap "${node.practiceItemId}" in "${node.practiceModuleId}"`
        );
      }
    }
  }

  const allNodeIds = Object.keys(PROBABILITY_DECISION_TREE);
  for (const id of allNodeIds) {
    assert.ok(reachable.has(id), `Decision tree node "${id}" is unreachable from root`);
  }

  const leaves = allNodeIds.filter((id) => PROBABILITY_DECISION_TREE[id].kind === 'leaf');
  assert.ok(leaves.length >= 15, `Expected at least 15 diagnostic leaves, got ${leaves.length}`);

  // Verify fixed leaf mappings match their exact problem types
  const bayesLeaf = PROBABILITY_DECISION_TREE['leaf-bayes'];
  const binomialLeaf = PROBABILITY_DECISION_TREE['leaf-binomial'];
  const geometricLeaf = PROBABILITY_DECISION_TREE['leaf-geometric'];
  assert.equal(bayesLeaf.kind, 'leaf');
  assert.equal(bayesLeaf.practiceItemId, 'prob-m1-p2');
  assert.equal(binomialLeaf.kind, 'leaf');
  assert.equal(binomialLeaf.practiceItemId, 'prob-m3-p2');
  assert.equal(geometricLeaf.kind, 'leaf');
  assert.equal(geometricLeaf.practiceItemId, 'prob-m3-p1');

  // Verify Joint PDF points to continuous double-integral M5-P3, LMMSE renders m8-f5, and CLT requires independence
  const jointPdfLeaf = PROBABILITY_DECISION_TREE['leaf-joint-pdf'];
  const lmmseLeaf = PROBABILITY_DECISION_TREE['leaf-lmmse'];
  const cltLeaf = PROBABILITY_DECISION_TREE['leaf-clt'];
  assert.equal(jointPdfLeaf.kind, 'leaf');
  assert.equal(jointPdfLeaf.practiceItemId, 'prob-m5-p3');
  assert.equal(PROBABILITY_CRAM_STAGES[2].anchors[0].itemId, 'prob-m5-p3');
  assert.equal(lmmseLeaf.kind, 'leaf');
  assert.equal(lmmseLeaf.formulaId, 'm8-f5');
  assert.equal(cltLeaf.kind, 'leaf');
  assert.equal(cltLeaf.trapWarning.includes('independent/uncorrelated'), false);
});

test('computeProbabilityCramReadiness tracks readiness monotonically without double-counting Stage 5 traps', () => {
  assert.equal(PROBABILITY_CRAM_STAGES[0].anchors[0].itemId, 'prob-m1-p2');

  const empty = computeProbabilityCramReadiness(createEmptyProgress());
  assert.equal(empty.overallReadinessPct, 0);
  assert.equal(empty.totalAnchors, 19);
  assert.equal(empty.totalAnchorsDone, 0);
  assert.equal(empty.totalTrapsDone, 0);
  assert.equal(empty.totalTraps, 26);
  assert.equal(empty.stages[4].trapsTotal, 26);
  assert.equal(empty.stages[4].trapsDone, 0);
  assert.ok(empty.nextTarget);
  assert.equal(empty.nextTarget.itemId, 'prob-m1-p2');

  // Passing only the 4 Stage 5 spotlight trap anchors must NOT increment totalAnchorsDone or complete Stage 5 at 100%
  const stage5TrapIds = PROBABILITY_CRAM_STAGES[4].anchors.map((a) => a.itemId);
  const stage5Partial = computeProbabilityCramReadiness({
    activeModuleId: 'prob-m10',
    completedProblemIds: [],
    passedTrapIds: stage5TrapIds,
    attemptsByItemId: {},
  });
  assert.equal(stage5Partial.totalAnchorsDone, 0);
  assert.equal(stage5Partial.totalTrapsDone, stage5TrapIds.length);
  assert.equal(stage5Partial.stages[4].trapsDone, stage5TrapIds.length);
  assert.equal(stage5Partial.stages[4].trapsTotal, 26);
  assert.ok(stage5Partial.stages[4].completedPct < 100);

  // Solve every problem anchor across all 5 stages -> nextTarget should switch to the first unsolved trap
  const allAnchorProblemIds: string[] = [];
  for (const stage of PROBABILITY_CRAM_STAGES) {
    for (const anchor of stage.anchors) {
      if (anchor.kind === 'problem') allAnchorProblemIds.push(anchor.itemId);
    }
  }

  const anchorsCleared = computeProbabilityCramReadiness({
    activeModuleId: 'prob-m1',
    completedProblemIds: allAnchorProblemIds,
    passedTrapIds: [],
    attemptsByItemId: {},
  });
  assert.equal(anchorsCleared.totalAnchorsDone, 19);
  assert.equal(anchorsCleared.totalAnchorsDone, anchorsCleared.totalAnchors);
  assert.ok(anchorsCleared.overallReadinessPct > 0 && anchorsCleared.overallReadinessPct < 100);
  assert.ok(anchorsCleared.nextTarget);
  assert.equal(anchorsCleared.nextTarget.kind, 'trap');

  // Solve every anchor + every trap -> 100% readiness and null nextTarget
  const allTrapIds = PROBABILITY_MODULES.flatMap((m) => m.traps.map((t) => t.id));
  const full = computeProbabilityCramReadiness({
    activeModuleId: 'prob-m10',
    completedProblemIds: allAnchorProblemIds,
    passedTrapIds: allTrapIds,
    attemptsByItemId: {},
  });
  assert.equal(full.overallReadinessPct, 100);
  assert.equal(full.stages[4].completedPct, 100);
  assert.equal(full.nextTarget, null);
});

test('assisted mastery counts 50% toward stage completion and pickIntradayRecallItem prioritizes assisted/guessed items', () => {
  const stage1 = PROBABILITY_CRAM_STAGES[0];
  const stage1AnchorIds = stage1.anchors.map((a) => a.itemId);
  const allAssisted = computeProbabilityCramReadiness({
    activeModuleId: 'prob-m1',
    completedProblemIds: stage1AnchorIds,
    passedTrapIds: [...stage1.examTrapIds],
    attemptsByItemId: {},
    masteryTierByItemId: Object.fromEntries(
      [...stage1AnchorIds, ...stage1.examTrapIds].map((id) => [id, 'assisted' as const])
    ),
  });
  assert.equal(allAssisted.stages[0].completedPct, 50);

  const recallAssisted = pickIntradayRecallItem(3, {
    activeModuleId: 'prob-m5',
    completedProblemIds: [stage1AnchorIds[0], stage1AnchorIds[1]],
    passedTrapIds: [],
    attemptsByItemId: {},
    masteryTierByItemId: { [stage1AnchorIds[0]]: 'verified', [stage1AnchorIds[1]]: 'assisted' },
    confidenceByItemId: { [stage1AnchorIds[0]]: 'guessed' },
  });
  assert.equal(recallAssisted?.itemId, stage1AnchorIds[1]);
  assert.equal(recallAssisted?.reason, 'assisted');

  const recallGuessed = pickIntradayRecallItem(3, {
    activeModuleId: 'prob-m5',
    completedProblemIds: [stage1AnchorIds[0], stage1AnchorIds[1]],
    passedTrapIds: [],
    attemptsByItemId: {},
    masteryTierByItemId: { [stage1AnchorIds[0]]: 'verified', [stage1AnchorIds[1]]: 'verified' },
    confidenceByItemId: { [stage1AnchorIds[1]]: 'guessed' },
  });
  assert.equal(recallGuessed?.itemId, stage1AnchorIds[1]);
  assert.equal(recallGuessed?.reason, 'guessed');
  assert.equal(pickIntradayRecallItem(1, createEmptyProgress()), null);
});

test('buildProbabilityMockExam builds distinct cross-module sets, prioritizes unsolved items, and summarizes weaknesses', () => {
  const blitz = buildProbabilityMockExam({ size: 6, seed: 101 });
  assert.equal(blitz.length, 6);
  assert.equal(new Set(blitz.map((i) => i.moduleId)).size, 6);
  assert.ok(blitz.some((i) => i.kind === 'problem'));
  assert.ok(blitz.some((i) => i.kind === 'trap'));

  const full = buildProbabilityMockExam({ size: 10, seed: 202 });
  assert.equal(full.length, 10);
  assert.equal(new Set(full.map((i) => i.moduleId)).size, 10);

  // Across multiple seeds, 6Q blitz rotates across all 10 modules (never permanently skipping M2/M5/M7/M9)
  // and 10Q full simulation tests both calculation problems and conceptual traps on M4/M6/M8/M10
  const blitzCoveredModules = new Set<string>();
  const m10Kinds = new Set<string>();
  for (let s = 1; s <= 12; s++) {
    for (const it of buildProbabilityMockExam({ size: 6, seed: s * 37 })) {
      blitzCoveredModules.add(it.moduleId);
    }
    const m10 = buildProbabilityMockExam({ size: 10, seed: s * 37 }).find((i) => i.moduleId === 'prob-m10');
    if (m10) m10Kinds.add(m10.kind);
  }
  assert.ok(blitzCoveredModules.has('prob-m5'), '6Q blitz must rotate in M5 (Joint PDFs)');
  assert.ok(blitzCoveredModules.has('prob-m7'), '6Q blitz must rotate in M7 (Tower Property)');
  assert.ok(blitzCoveredModules.has('prob-m9'), '6Q blitz must rotate in M9 (CLT)');
  assert.deepEqual([...m10Kinds].sort(), ['problem', 'trap']);

  // Prioritizes unsolved problems when one is already completed
  const firstProblemItem = full.find((item) => item.kind === 'problem');
  assert.ok(firstProblemItem);
  const fullAfterSolving = buildProbabilityMockExam({
    size: 10,
    seed: 202,
    progress: {
      activeModuleId: 'prob-m1',
      completedProblemIds: [firstProblemItem.id],
      passedTrapIds: [],
      attemptsByItemId: {},
    },
  });
  assert.ok(
    !fullAfterSolving.some((item) => item.id === firstProblemItem.id),
    'Mock exam should prefer an unsolved item from the same module once the previous pick is solved'
  );

  // Summarize results and check weakness ranking
  const passedMap: Record<string, boolean> = {};
  for (let i = 0; i < blitz.length; i++) {
    passedMap[blitz[i].id] = i < 4; // 4 passed, 2 missed
  }
  const summary = summarizeMockExamResults(blitz, passedMap);
  assert.equal(summary.total, 6);
  assert.equal(summary.passed, 4);
  assert.equal(summary.scorePct, 67);
  assert.equal(summary.weaknesses.length, 2);
  assert.ok(summary.weaknesses.every((w) => w.missed === 1));
});

test('Study Planner 1-Day Cram cap (600m) fits the full Probability course into a single day', () => {
  assert.equal(MAX_DAILY_STUDY_MINUTES, 600);
  const todayKey = '2026-12-08';

  const units = buildCourseStudyUnits({
    courseId: 'probability',
    focusBlockMinutes: 25,
    rustLessons: DEFAULT_LESSONS,
    completedLessons: [],
    completedTaskIds: [],
    staleTaskIds: [],
    probabilityProgress: createEmptyProgress(),
  });

  const config: StudyPlanConfig = {
    ...buildDefaultStudyPlanConfig(todayKey),
    goalMode: 'target-date',
    pacePreset: 'custom',
    dailyMinutes: 540,
    focusBlockMinutes: 25,
    preferredStartTime: '08:00',
    studyDays: [0, 1, 2, 3, 4, 5, 6],
    targetFinishDate: todayKey,
  };

  const plan = generateAdaptiveStudyPlan({
    config,
    lessons: DEFAULT_LESSONS,
    completedLessons: [],
    completedTaskIds: [],
    staleTaskIds: [],
    masteryStats: DEFAULT_MASTERY_STATS,
    todayKey,
    courseId: 'probability',
    customUnits: units,
  });

  assert.ok(plan.effectiveDailyMinutes <= MAX_DAILY_STUDY_MINUTES);
  assert.equal(plan.blocks.length, 24);
  assert.ok(
    plan.blocks.every((b) => b.date === todayKey),
    'Every Probability block must fit on the single target cram date'
  );
});

test('Study Planner 1-Day Cram mode generates the 5-Stage 8h Spine (480m) on a single day', () => {
  const todayKey = '2026-12-08';
  const cramUnits = buildCourseStudyUnits({
    courseId: 'probability',
    focusBlockMinutes: 90,
    rustLessons: DEFAULT_LESSONS,
    completedLessons: [],
    completedTaskIds: [],
    staleTaskIds: [],
    probabilityProgress: createEmptyProgress(),
    cramMode: true,
    cramStages: PROBABILITY_CRAM_STAGES,
  });

  assert.equal(cramUnits.length, 5);
  assert.equal(
    cramUnits.reduce((sum, u) => sum + u.durationMinutes, 0),
    480,
    '5-Stage Cram Spine totals exactly 8h (480 minutes)'
  );
  assert.ok(cramUnits[0].title.startsWith('1-Day Cram Stage 1:'));

  const plan = generateAdaptiveStudyPlan({
    config: {
      ...buildDefaultStudyPlanConfig(todayKey),
      goalMode: 'target-date',
      pacePreset: 'custom',
      dailyMinutes: 480,
      focusBlockMinutes: 90,
      preferredStartTime: '08:00',
      studyDays: [0, 1, 2, 3, 4, 5, 6],
      targetFinishDate: todayKey,
    },
    lessons: DEFAULT_LESSONS,
    completedLessons: [],
    completedTaskIds: [],
    staleTaskIds: [],
    masteryStats: DEFAULT_MASTERY_STATS,
    todayKey,
    courseId: 'probability',
    customUnits: cramUnits,
  });

  assert.equal(plan.blocks.length, 5);
  assert.ok(plan.blocks.every((b) => b.date === todayKey));
});

test('SIGNALS_CRAM_PACK has valid modules, anchors, traps, decision tree links, readiness, and mock exams', () => {
  const modMap = new Map(SIGNALS_CRAM_PACK.modules.map((m) => [m.id, m]));
  assert.equal(SIGNALS_CRAM_PACK.stages.length, 5);

  for (const stage of SIGNALS_CRAM_PACK.stages) {
    assert.ok(SIGNALS_CRAM_PACK.guidedLessons[stage.id], `Missing guided lesson for ${stage.id}`);
    for (const modId of stage.moduleIds) {
      assert.ok(modMap.has(modId), `Unknown Signals module ${modId}`);
    }
    for (const anchor of stage.anchors) {
      const mod = modMap.get(anchor.moduleId);
      assert.ok(mod, `Unknown anchor module ${anchor.moduleId}`);
      if (anchor.kind === 'problem') {
        assert.ok(mod.problems.some((p) => p.id === anchor.itemId), `Missing problem ${anchor.itemId}`);
      } else {
        assert.ok(mod.traps.some((t) => t.id === anchor.itemId), `Missing trap ${anchor.itemId}`);
      }
    }
    for (const trapId of stage.examTrapIds) {
      assert.ok(
        SIGNALS_CRAM_PACK.modules.some((m) => m.traps.some((t) => t.id === trapId)),
        `Missing stage trap ${trapId}`
      );
    }
  }

  // Decision tree link integrity
  const visited = new Set<string>();
  const queue = [SIGNALS_CRAM_PACK.decisionTreeRootId];
  while (queue.length > 0) {
    const id = queue.shift()!;
    if (visited.has(id)) continue;
    visited.add(id);
    const node = SIGNALS_CRAM_PACK.decisionTree[id];
    assert.ok(node, `Broken Signals decision tree link: ${id}`);
    if (node.kind === 'question') {
      for (const b of node.branches) queue.push(b.nextNodeId);
    } else {
      const mod = modMap.get(node.practiceModuleId);
      assert.ok(mod, `Unknown Signals leaf module ${node.practiceModuleId}`);
      assert.ok(mod.problems.some((p) => p.id === node.practiceItemId), `Missing leaf problem ${node.practiceItemId}`);
    }
  }
  assert.equal(visited.size, Object.keys(SIGNALS_CRAM_PACK.decisionTree).length);

  // Readiness & Mock Exam
  const empty = computeProbabilityCramReadiness(
    { activeModuleId: 'sns-m1', completedProblemIds: [], passedTrapIds: [], attemptsByItemId: {} },
    SIGNALS_CRAM_PACK.stages,
    SIGNALS_CRAM_PACK.modules
  );
  assert.equal(empty.overallReadinessPct, 0);

  const snsMock6 = buildProbabilityMockExam({ size: 6, seed: 42, modules: SIGNALS_CRAM_PACK.modules });
  assert.equal(snsMock6.length, 6);
  assert.equal(new Set(snsMock6.map((i) => i.moduleId)).size, 6);

  const snsMock10 = buildProbabilityMockExam({ size: 10, seed: 42, modules: SIGNALS_CRAM_PACK.modules });
  assert.equal(snsMock10.length, 10);
  assert.equal(new Set(snsMock10.map((i) => i.moduleId)).size, 10);
});

test('course-aware math offline mentor fallback & local LLM thinking-tag stripper work accurately', () => {
  const probResp = buildMathCourseMentorFallback(
    '[Course: Probability & Stochastics (ENCE605020), Module 1: Foundations] Help me with Bayes'
  );
  assert.ok(probResp);
  assert.match(probResp.title, /M1/);
  assert.match(probResp.content, /Probability & Stochastics/);

  const snsResp = buildMathCourseMentorFallback(
    '[Course: Signals & Systems (EE-SNS), Module 7: Laplace] Final Value Theorem check'
  );
  assert.ok(snsResp);
  assert.match(snsResp.title, /M7/);
  assert.match(snsResp.content, /Signals & Systems/);

  assert.equal(buildMathCourseMentorFallback('Why does my Rust borrow checker fail on mut ref?'), null);
  assert.equal(stripThinkingTags('<think>internal reasoning</think>\nFinal answer is 0.5.'), 'Final answer is 0.5.');
  assert.equal(stripThinkingTags('Hello <think>still streaming'), 'Hello ');
});

test('mock exam storage isolates Probability and Signals sessions without cross-contamination', () => {
  const mem = new Map<string, string>();
  const mockStore = {
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => { mem.set(k, v); },
    removeItem: (k: string) => { mem.delete(k); },
  };

  const probItems = buildProbabilityMockExam({ size: 6, seed: 7 });
  const snsItems = buildProbabilityMockExam({ size: 6, seed: 7, modules: SIGNALS_CRAM_PACK.modules });

  savePersistedMockSession(
    { phase: 'active', examSize: 6, items: probItems, currentIndex: 1, remainingSeconds: 800, passedByItemId: {}, answeredIds: {} },
    'rbw_prob_cram_mock_session_v1',
    mockStore
  );
  savePersistedMockSession(
    { phase: 'active', examSize: 6, items: snsItems, currentIndex: 2, remainingSeconds: 750, passedByItemId: {}, answeredIds: {} },
    'rbw_sns_cram_mock_session_v1',
    mockStore
  );

  const loadedProb = loadPersistedMockSession('rbw_prob_cram_mock_session_v1', PROBABILITY_MODULES, mockStore);
  const loadedSns = loadPersistedMockSession('rbw_sns_cram_mock_session_v1', SIGNALS_CRAM_PACK.modules, mockStore);

  assert.equal(loadedProb?.items.length, 6);
  assert.ok(loadedProb?.items.every((it) => it.moduleId.startsWith('prob-m')));
  assert.equal(loadedSns?.items.length, 6);
  assert.ok(loadedSns?.items.every((it) => it.moduleId.startsWith('sns-m')));
  assert.equal(loadedSns?.currentIndex, 2);
});
