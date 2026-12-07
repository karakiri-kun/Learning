/**
 * Pure engine for Probability & Stochastics 1-Day Exam Cram Mode:
 * - Readiness calculation across the 5 survival stages (anchors + 26 traps)
 * - Interactive Decision Tree traversal helpers
 * - Cross-module No-Hints Mock Exam builder & post-exam weakness breakdown
 */

import { PROBABILITY_MODULES } from '../../data/courses/probability/index.ts';
import type { MathCourseProgress, MathModuleSpec, MathProblem, MathTrapCheck } from '../../types/course.ts';
import {
  PROBABILITY_CRAM_STAGES,
  PROBABILITY_DECISION_TREE,
  PROBABILITY_DECISION_TREE_ROOT_ID,
  type CramStageAnchor,
  type DecisionTreeNode,
  type ProbabilityCramStage,
} from '../../data/courses/probability/cramData.ts';

export interface StageReadinessSummary {
  readonly stage: ProbabilityCramStage;
  readonly anchorsDone: number;
  readonly anchorsTotal: number;
  readonly trapsDone: number;
  readonly trapsTotal: number;
  readonly completedPct: number;
}

export interface CramNextTarget {
  readonly moduleId: string;
  readonly itemId: string;
  readonly kind: 'problem' | 'trap';
  readonly label: string;
  readonly stageNumber: number;
}

export interface ProbabilityCramReadiness {
  readonly stages: readonly StageReadinessSummary[];
  readonly totalAnchorsDone: number;
  readonly totalAnchors: number;
  readonly totalTrapsDone: number;
  readonly totalTraps: number;
  readonly overallReadinessPct: number;
  readonly nextTarget: CramNextTarget | null;
}

export type CramMockExamItem =
  | {
      readonly id: string;
      readonly kind: 'problem';
      readonly moduleId: string;
      readonly moduleNumber: number;
      readonly moduleShortTitle: string;
      readonly problem: MathProblem;
    }
  | {
      readonly id: string;
      readonly kind: 'trap';
      readonly moduleId: string;
      readonly moduleNumber: number;
      readonly moduleShortTitle: string;
      readonly trap: MathTrapCheck;
    };

export interface MockExamModuleWeakness {
  readonly moduleId: string;
  readonly moduleNumber: number;
  readonly moduleShortTitle: string;
  readonly total: number;
  readonly missed: number;
  readonly firstMissedItemId: string;
  readonly firstMissedKind: 'problem' | 'trap';
}

export interface MockExamSummary {
  readonly total: number;
  readonly passed: number;
  readonly scorePct: number;
  readonly weaknesses: readonly MockExamModuleWeakness[];
}

function isAnchorComplete(anchor: CramStageAnchor, completedProblems: ReadonlySet<string>, passedTraps: ReadonlySet<string>): boolean {
  return anchor.kind === 'trap' ? passedTraps.has(anchor.itemId) : completedProblems.has(anchor.itemId);
}

/** Computes real-time 1-day exam readiness across all 5 survival stages and picks the next highest-ROI item. */
export function computeProbabilityCramReadiness(progress: MathCourseProgress): ProbabilityCramReadiness {
  const completedProblems = new Set(progress.completedProblemIds);
  const passedTraps = new Set(progress.passedTrapIds);

  const allTrapIds: Array<{ moduleId: string; trapId: string; title: string }> = [];
  for (const mod of PROBABILITY_MODULES) {
    for (const trap of mod.traps) {
      allTrapIds.push({ moduleId: mod.id, trapId: trap.id, title: trap.title });
    }
  }
  const totalTrapsDone = allTrapIds.filter((t) => passedTraps.has(t.trapId)).length;

  // Track unique problem anchors separately from traps so trap anchors in Stage 5 are never double-counted
  const uniqueProblemAnchorIds = new Set<string>();
  const uniqueProblemAnchorsDone = new Set<string>();
  let nextTarget: CramNextTarget | null = null;

  const stages: StageReadinessSummary[] = PROBABILITY_CRAM_STAGES.map((stage) => {
    let anchorsDone = 0;
    for (const anchor of stage.anchors) {
      const done = isAnchorComplete(anchor, completedProblems, passedTraps);
      if (anchor.kind === 'problem') {
        uniqueProblemAnchorIds.add(anchor.itemId);
        if (done) uniqueProblemAnchorsDone.add(anchor.itemId);
      }
      if (done) {
        anchorsDone += 1;
      } else if (!nextTarget) {
        nextTarget = {
          moduleId: anchor.moduleId,
          itemId: anchor.itemId,
          kind: anchor.kind,
          label: anchor.label,
          stageNumber: stage.stageNumber,
        };
      }
    }

    const isFullTrapBlitzStage = stage.stageNumber === 5 && stage.examTrapIds.length === 0;
    if (isFullTrapBlitzStage) {
      const trapsTotal = allTrapIds.length;
      const completedPct = trapsTotal === 0 ? 100 : Math.round((totalTrapsDone / trapsTotal) * 100);
      return {
        stage,
        anchorsDone,
        anchorsTotal: stage.anchors.length,
        trapsDone: totalTrapsDone,
        trapsTotal,
        completedPct,
      };
    }

    let trapsDone = 0;
    for (const trapId of stage.examTrapIds) {
      if (passedTraps.has(trapId)) {
        trapsDone += 1;
      }
    }

    const denom = stage.anchors.length + stage.examTrapIds.length;
    const completedPct = denom === 0 ? 100 : Math.round(((anchorsDone + trapsDone) / denom) * 100);
    return {
      stage,
      anchorsDone,
      anchorsTotal: stage.anchors.length,
      trapsDone,
      trapsTotal: stage.examTrapIds.length,
      completedPct,
    };
  });

  // If all stage anchors are cleared, recommend the first remaining unsolved exam trap across M1..M10
  if (!nextTarget) {
    const firstUnsolvedTrap = allTrapIds.find((t) => !passedTraps.has(t.trapId));
    if (firstUnsolvedTrap) {
      nextTarget = {
        moduleId: firstUnsolvedTrap.moduleId,
        itemId: firstUnsolvedTrap.trapId,
        kind: 'trap',
        label: firstUnsolvedTrap.title,
        stageNumber: 5,
      };
    }
  }

  const totalUnits = uniqueProblemAnchorIds.size + allTrapIds.length;
  const doneUnits = uniqueProblemAnchorsDone.size + totalTrapsDone;
  const overallReadinessPct = totalUnits === 0 ? 100 : Math.round((doneUnits / totalUnits) * 100);

  return {
    stages,
    totalAnchorsDone: uniqueProblemAnchorsDone.size,
    totalAnchors: uniqueProblemAnchorIds.size,
    totalTrapsDone,
    totalTraps: allTrapIds.length,
    overallReadinessPct,
    nextTarget,
  };
}

export function getDecisionTreeNode(nodeId: string): DecisionTreeNode {
  return PROBABILITY_DECISION_TREE[nodeId] ?? PROBABILITY_DECISION_TREE[PROBABILITY_DECISION_TREE_ROOT_ID];
}

function deterministicHash(seed: number, key: string): number {
  let h = (seed ^ 0x811c9dc5) >>> 0;
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h;
}

/**
 * Builds a balanced, no-module-hint cross-module mock exam spanning M1–M10.
 * Mixes worked problems and exam traps, prioritizes unsolved items first, and orders
 * items deterministically by `seed` so chapter order never leaks the topic!
 */
export function buildProbabilityMockExam(params: {
  size: 6 | 10;
  seed?: number;
  progress?: MathCourseProgress;
  modules?: readonly MathModuleSpec[];
}): CramMockExamItem[] {
  const { size, seed = 42, progress, modules = PROBABILITY_MODULES } = params;
  const solvedProbs = new Set(progress?.completedProblemIds ?? []);
  const passedTraps = new Set(progress?.passedTrapIds ?? []);

  // Select which modules to cover: all 10 for 10-item exam, or 6 evenly spread across M1..M10
  const selectedModules =
    size === 10
      ? [...modules]
      : [0, 2, 3, 5, 7, 9].map((idx) => modules[idx]).filter((m): m is MathModuleSpec => Boolean(m));

  const picked: CramMockExamItem[] = [];
  selectedModules.forEach((mod, idx) => {
    // Alternate between worked problems and exam traps so the exam tests both conceptual traps & calculation
    const preferTrap = idx % 2 === 1;
    if (preferTrap && mod.traps.length > 0) {
      const sortedTraps = [...mod.traps].sort((a, b) => {
        const solvedDiff = Number(passedTraps.has(a.id)) - Number(passedTraps.has(b.id));
        if (solvedDiff !== 0) return solvedDiff;
        return deterministicHash(seed, a.id) - deterministicHash(seed, b.id);
      });
      const trap = sortedTraps[0];
      picked.push({
        id: trap.id,
        kind: 'trap',
        moduleId: mod.id,
        moduleNumber: mod.number,
        moduleShortTitle: mod.shortTitle,
        trap,
      });
    } else if (mod.problems.length > 0) {
      const sortedProblems = [...mod.problems].sort((a, b) => {
        const solvedDiff = Number(solvedProbs.has(a.id)) - Number(solvedProbs.has(b.id));
        if (solvedDiff !== 0) return solvedDiff;
        return deterministicHash(seed, a.id) - deterministicHash(seed, b.id);
      });
      const problem = sortedProblems[0];
      picked.push({
        id: problem.id,
        kind: 'problem',
        moduleId: mod.id,
        moduleNumber: mod.number,
        moduleShortTitle: mod.shortTitle,
        problem,
      });
    }
  });

  // Shuffle order across modules so module number cannot be inferred from question index
  return picked.sort((a, b) => deterministicHash(seed + 997, a.id) - deterministicHash(seed + 997, b.id));
}

export function summarizeMockExamResults(
  items: readonly CramMockExamItem[],
  passedByItemId: Readonly<Record<string, boolean>>
): MockExamSummary {
  const total = items.length;
  let passed = 0;
  const byModule = new Map<
    string,
    {
      moduleId: string;
      moduleNumber: number;
      moduleShortTitle: string;
      total: number;
      missed: number;
      firstMissedItemId: string;
      firstMissedKind: 'problem' | 'trap';
    }
  >();

  for (const item of items) {
    const ok = Boolean(passedByItemId[item.id]);
    if (ok) {
      passed += 1;
    } else {
      const existing = byModule.get(item.moduleId);
      if (existing) {
        existing.total += 1;
        existing.missed += 1;
      } else {
        byModule.set(item.moduleId, {
          moduleId: item.moduleId,
          moduleNumber: item.moduleNumber,
          moduleShortTitle: item.moduleShortTitle,
          total: 1,
          missed: 1,
          firstMissedItemId: item.id,
          firstMissedKind: item.kind,
        });
      }
    }
  }

  const weaknesses = Array.from(byModule.values()).sort(
    (a, b) => b.missed - a.missed || a.moduleNumber - b.moduleNumber
  );

  return {
    total,
    passed,
    scorePct: total === 0 ? 0 : Math.round((passed / total) * 100),
    weaknesses,
  };
}
