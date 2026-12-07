import test from 'node:test';
import assert from 'node:assert/strict';
import { PROBABILITY_MODULES } from '../../data/courses/probability/index.ts';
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
});

test('computeProbabilityCramReadiness tracks readiness monotonically without double-counting Stage 5 traps', () => {
  assert.equal(PROBABILITY_CRAM_STAGES[0].anchors[0].itemId, 'prob-m1-p2');

  const empty = computeProbabilityCramReadiness(createEmptyProgress());
  assert.equal(empty.overallReadinessPct, 0);
  assert.equal(empty.totalAnchors, 17);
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
  assert.equal(anchorsCleared.totalAnchorsDone, 17);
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

test('buildProbabilityMockExam builds distinct cross-module sets, prioritizes unsolved items, and summarizes weaknesses', () => {
  const blitz = buildProbabilityMockExam({ size: 6, seed: 101 });
  assert.equal(blitz.length, 6);
  assert.equal(new Set(blitz.map((i) => i.moduleId)).size, 6);
  assert.ok(blitz.some((i) => i.kind === 'problem'));
  assert.ok(blitz.some((i) => i.kind === 'trap'));

  const full = buildProbabilityMockExam({ size: 10, seed: 202 });
  assert.equal(full.length, 10);
  assert.equal(new Set(full.map((i) => i.moduleId)).size, 10);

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
