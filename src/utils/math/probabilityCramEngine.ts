/**
 * Pure engine for Probability & Stochastics 1-Day Exam Cram Mode:
 * - Readiness calculation across the 5 survival stages (anchors + 26 traps)
 * - Interactive Decision Tree traversal helpers
 * - Cross-module No-Hints Mock Exam builder & post-exam weakness breakdown
 */

import { PROBABILITY_MODULES } from '../../data/courses/probability/index.ts';
import type { CourseId, MathCourseProgress, MathModuleSpec, MathProblem, MathTrapCheck } from '../../types/course.ts';
import type { FsrsDeck } from '../../types/fsrs.ts';
import { getCardRetrievability } from '../fsrs/fsrsEngine.ts';
import { makeFsrsCardKey } from '../fsrs/fsrsGradeMapper.ts';
import { loadFsrsDeckFromStorage } from '../fsrs/fsrsStorage.ts';
import { buildItemWeaknessScoreMap, getRecentMockMissedIds, type SurgicalDrillCourseId } from '../diagnostics/surgicalDrillEngine.ts';
import type { MockExamRunRecord } from '../diagnostics/mockExamHistory.ts';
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

/**
 * Mastery weight per item:
 * - Unsolved -> 0
 * - Passed with hints/solution revealed ('assisted') -> 0.5 (requires a cold Solo Retry for 100%)
 * - Passed cold ('verified') or legacy save without tier -> 1
 */
export function getMathItemMasteryWeight(
  itemId: string,
  completedSet: ReadonlySet<string>,
  masteryTierByItemId?: Readonly<Record<string, 'assisted' | 'verified'>>
): number {
  if (!completedSet.has(itemId)) return 0;
  return masteryTierByItemId?.[itemId] === 'assisted' ? 0.5 : 1;
}

/**
 * Picks a single 60-second Cold Recall Warmup item from an earlier stage (for Stage 3 & Stage 4).
 * Prioritizes: 1) lowest live FSRS-6 same-day retrievability R(t), 2) 'assisted' items needing solo retry,
 * 3) 'guessed'/'shaky' items, 4) completed earlier anchors, 5) Stage 1 fallback.
 */
export function pickIntradayRecallItem(
  stageNumber: number,
  progress: MathCourseProgress,
  stages: readonly ProbabilityCramStage[] = PROBABILITY_CRAM_STAGES,
  options?: { courseId?: CourseId; fsrsDeck?: FsrsDeck; nowMs?: number }
): {
  moduleId: string;
  itemId: string;
  kind: 'problem' | 'trap';
  label: string;
  reason: 'assisted' | 'guessed' | 'recall' | 'fsrs-fading';
  retrievabilityPct?: number;
} | null {
  if (stageNumber < 3 || stageNumber > 4) return null;
  const earlierAnchors = stages.filter((s) => s.stageNumber < stageNumber).flatMap((s) =>
    s.anchors.filter((a) => a.kind === 'problem')
  );
  if (earlierAnchors.length === 0) return null;

  const tiers = progress.masteryTierByItemId ?? {};
  const conf = progress.confidenceByItemId ?? {};
  const completed = new Set(progress.completedProblemIds);

  // Live FSRS-6 same-day retrievability ranking (only triggers when actually fading: R(t) < 0.90)
  const FSRS_FADING_THRESHOLD = 0.9;
  const courseId: CourseId = options?.courseId ?? 'probability';
  const deck = options?.fsrsDeck ?? loadFsrsDeckFromStorage();
  const nowMs = options?.nowMs ?? Date.now();
  let weakestFsrs: { anchor: CramStageAnchor; r: number } | null = null;
  for (const anchor of earlierAnchors) {
    if (!completed.has(anchor.itemId)) continue;
    const card = deck[makeFsrsCardKey(courseId, anchor.itemId)];
    if (!card) continue;
    const r = getCardRetrievability(card, nowMs);
    if (r < FSRS_FADING_THRESHOLD && (!weakestFsrs || r < weakestFsrs.r)) {
      weakestFsrs = { anchor, r };
    }
  }
  if (weakestFsrs) {
    return {
      ...weakestFsrs.anchor,
      reason: 'fsrs-fading',
      retrievabilityPct: Math.round(weakestFsrs.r * 100),
    };
  }

  const assisted = earlierAnchors.find((a) => completed.has(a.itemId) && tiers[a.itemId] === 'assisted');
  if (assisted) return { ...assisted, reason: 'assisted' };

  const shakyOrGuessed = earlierAnchors.find(
    (a) => completed.has(a.itemId) && (conf[a.itemId] === 'guessed' || conf[a.itemId] === 'shaky')
  );
  if (shakyOrGuessed) return { ...shakyOrGuessed, reason: 'guessed' };

  const completedAny = earlierAnchors.find((a) => completed.has(a.itemId));
  if (completedAny) return { ...completedAny, reason: 'recall' };

  return { ...earlierAnchors[0], reason: 'recall' };
}

/** Computes real-time 1-day exam readiness across all 5 survival stages and picks the next highest-ROI item. */
export function computeProbabilityCramReadiness(
  progress: MathCourseProgress,
  cramStages: readonly ProbabilityCramStage[] = PROBABILITY_CRAM_STAGES,
  courseModules: readonly MathModuleSpec[] = PROBABILITY_MODULES,
  options?: { fastTrackEnabled?: boolean; courseId?: SurgicalDrillCourseId; mockMissedIds?: ReadonlySet<string> }
): ProbabilityCramReadiness {
  const fastTrackEnabled = Boolean(options?.fastTrackEnabled);
  const firstId = courseModules[0]?.id ?? '';
  const resolvedCourseId: SurgicalDrillCourseId = options?.courseId ?? (firstId.startsWith('sns-') ? 'signals-systems' : firstId.startsWith('la-') ? 'linear-algebra' : firstId.startsWith('ieee-') ? 'ieee754' : 'probability');
  const mockMissedIds = options?.mockMissedIds ?? getRecentMockMissedIds(resolvedCourseId);
  const completedProblems = new Set(progress.completedProblemIds);
  const passedTraps = new Set(progress.passedTrapIds);
  const tiers = progress.masteryTierByItemId;

  const allTrapIds: Array<{ moduleId: string; trapId: string; title: string }> = [];
  for (const mod of courseModules) {
    for (const trap of mod.traps) {
      allTrapIds.push({ moduleId: mod.id, trapId: trap.id, title: trap.title });
    }
  }
  const totalTrapsDone = allTrapIds.filter((t) => passedTraps.has(t.trapId)).length;
  const totalTrapsWeighted = allTrapIds.reduce(
    (sum, t) => sum + getMathItemMasteryWeight(t.trapId, passedTraps, tiers),
    0
  );

  // Track unique problem anchors separately from traps so trap anchors in Stage 5 are never double-counted
  const uniqueProblemAnchorIds = new Set<string>();
  const uniqueProblemAnchorsDone = new Set<string>();
  const uniqueProblemAnchorWeight = new Map<string, number>();
  let nextTarget: CramNextTarget | null = null;

  const stages: StageReadinessSummary[] = cramStages.map((stage) => {
    let anchorsDone = 0;
    let anchorsWeighted = 0;
    let firstAssistedInStage: CramNextTarget | null = null;
    for (const anchor of stage.anchors) {
      const done = isAnchorComplete(anchor, completedProblems, passedTraps);
      const setRef = anchor.kind === 'trap' ? passedTraps : completedProblems;
      const isMockMiss = mockMissedIds.has(anchor.itemId);
      const rawWeight = getMathItemMasteryWeight(anchor.itemId, setRef, tiers);
      const weight = isMockMiss && rawWeight >= 1 ? 0.5 : rawWeight;
      if (anchor.kind === 'problem') {
        uniqueProblemAnchorIds.add(anchor.itemId);
        if (done) uniqueProblemAnchorsDone.add(anchor.itemId);
        uniqueProblemAnchorWeight.set(anchor.itemId, Math.max(uniqueProblemAnchorWeight.get(anchor.itemId) ?? 0, weight));
      }
      anchorsWeighted += weight;
      if (done) {
        anchorsDone += 1;
        if (weight < 1 && !firstAssistedInStage) {
          firstAssistedInStage = {
            moduleId: anchor.moduleId, itemId: anchor.itemId, kind: anchor.kind,
            label: `${anchor.label} (${isMockMiss ? 'Mock Miss Retry' : 'Solo Retry'})`,
            stageNumber: stage.stageNumber,
          };
        }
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

    // Surface assisted items for cold solo retry before leaving the stage (fixes assisted-item deadlock)
    if (!nextTarget && firstAssistedInStage) {
      nextTarget = firstAssistedInStage;
    }

    const isFullTrapBlitzStage = stage.stageNumber === 5 && stage.examTrapIds.length === 0;
    if (isFullTrapBlitzStage) {
      const trapsTotal = allTrapIds.length;
      const completedPct = trapsTotal === 0 ? 100 : Math.round((totalTrapsWeighted / trapsTotal) * 100);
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
    let trapsWeighted = 0;
    const skipStageTraps = fastTrackEnabled && stage.stageNumber < 5;
    for (const trapId of stage.examTrapIds) {
      const weight = getMathItemMasteryWeight(trapId, passedTraps, tiers);
      trapsWeighted += weight;
      if (passedTraps.has(trapId)) {
        trapsDone += 1;
      } else if (!nextTarget && !skipStageTraps) {
        const trapMeta = allTrapIds.find((t) => t.trapId === trapId);
        if (trapMeta) {
          nextTarget = {
            moduleId: trapMeta.moduleId,
            itemId: trapMeta.trapId,
            kind: 'trap',
            label: trapMeta.title,
            stageNumber: stage.stageNumber,
          };
        }
      }
    }

    const denom = skipStageTraps
      ? stage.anchors.length
      : stage.anchors.length + stage.examTrapIds.length;
    const num = skipStageTraps ? anchorsWeighted : anchorsWeighted + trapsWeighted;
    const completedPct = denom === 0 ? 100 : Math.round((num / denom) * 100);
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
  let weightedAnchorsTotal = 0;
  for (const w of uniqueProblemAnchorWeight.values()) weightedAnchorsTotal += w;
  const doneUnits = weightedAnchorsTotal + totalTrapsWeighted;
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

export function getDecisionTreeNode(
  nodeId: string,
  tree: Readonly<Record<string, DecisionTreeNode>> = PROBABILITY_DECISION_TREE,
  rootId: string = PROBABILITY_DECISION_TREE_ROOT_ID
): DecisionTreeNode {
  return tree[nodeId] ?? tree[rootId];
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
  courseId?: SurgicalDrillCourseId;
  fsrsDeck?: FsrsDeck;
  mockHistory?: readonly MockExamRunRecord[];
}): CramMockExamItem[] {
  const { size, seed = 42, progress, modules = PROBABILITY_MODULES } = params;
  const firstModId = modules[0]?.id ?? '';
  const resolvedCourseId: SurgicalDrillCourseId = params.courseId ?? (firstModId.startsWith('sns-') ? 'signals-systems' : firstModId.startsWith('la-') ? 'linear-algebra' : firstModId.startsWith('ieee-') ? 'ieee754' : 'probability');
  const weaknessMap = buildItemWeaknessScoreMap({ courseId: resolvedCourseId, progress, deck: params.fsrsDeck, mockHistory: params.mockHistory });
  const solvedProbs = new Set(progress?.completedProblemIds ?? []);
  const passedTraps = new Set(progress?.passedTrapIds ?? []);
  const selectFromGroup = (indices: number[], count: number): MathModuleSpec[] => {
    const group = indices.map((i) => modules[i]).filter((m): m is MathModuleSpec => Boolean(m));
    const maxWeak = (m: MathModuleSpec) => Math.max(0, ...m.problems.map((p) => weaknessMap[p.id] ?? 0), ...m.traps.map((t) => weaknessMap[t.id] ?? 0));
    const hasUnsolved = (m: MathModuleSpec) => m.problems.some((p) => !solvedProbs.has(p.id)) || m.traps.some((t) => !passedTraps.has(t.id));
    return [...group].sort((a, b) => (maxWeak(b) - maxWeak(a)) || (Number(!hasUnsolved(a)) - Number(!hasUnsolved(b))) || (deterministicHash(seed + 17, a.id) - deterministicHash(seed + 17, b.id))).slice(0, count);
  };
  const selectedModules =
    modules.length <= size
      ? [...modules]
      : size === 10
        ? selectFromGroup(modules.map((_, i) => i), 10)
        : [
            ...selectFromGroup([0, 1], 1),
            ...selectFromGroup([2, 3], 1),
            ...selectFromGroup([4, 5, 6], 2),
            ...selectFromGroup(modules.map((_, i) => i).filter((i) => i >= 7), 2),
          ];
  const trapCountTarget = Math.floor(selectedModules.length / 2);
  const trapModuleIds = new Set(
    [...selectedModules].sort((a, b) => deterministicHash(seed + 313, a.id) - deterministicHash(seed + 313, b.id)).slice(0, trapCountTarget).map((m) => m.id)
  );
  const picked: CramMockExamItem[] = [];
  const pickedIds = new Set<string>();
  const rankItem = (id: string, isSolved: boolean) => ({ w: weaknessMap[id] ?? 0, s: Number(isSolved), h: deterministicHash(seed, id) });
  selectedModules.forEach((mod) => {
    const preferTrap = trapModuleIds.has(mod.id);
    if (preferTrap && mod.traps.length > 0) {
      const trap = [...mod.traps].sort((a, b) => {
        const ra = rankItem(a.id, passedTraps.has(a.id)); const rb = rankItem(b.id, passedTraps.has(b.id));
        return (rb.w - ra.w) || (ra.s - rb.s) || (ra.h - rb.h);
      })[0];
      pickedIds.add(trap.id);
      picked.push({ id: trap.id, kind: 'trap', moduleId: mod.id, moduleNumber: mod.number, moduleShortTitle: mod.shortTitle, trap });
    } else if (mod.problems.length > 0) {
      const problem = [...mod.problems].sort((a, b) => {
        const ra = rankItem(a.id, solvedProbs.has(a.id)); const rb = rankItem(b.id, solvedProbs.has(b.id));
        return (rb.w - ra.w) || (ra.s - rb.s) || (ra.h - rb.h);
      })[0];
      pickedIds.add(problem.id);
      picked.push({ id: problem.id, kind: 'problem', moduleId: mod.id, moduleNumber: mod.number, moduleShortTitle: mod.shortTitle, problem });
    }
  });
  if (modules.length > 1 && picked.length < size) {
    const extras: CramMockExamItem[] = [];
    for (const mod of modules) {
      for (const problem of mod.problems) if (!pickedIds.has(problem.id)) extras.push({ id: problem.id, kind: 'problem', moduleId: mod.id, moduleNumber: mod.number, moduleShortTitle: mod.shortTitle, problem });
      for (const trap of mod.traps) if (!pickedIds.has(trap.id)) extras.push({ id: trap.id, kind: 'trap', moduleId: mod.id, moduleNumber: mod.number, moduleShortTitle: mod.shortTitle, trap });
    }
    extras.sort((a, b) => {
      const ra = rankItem(a.id, a.kind === 'trap' ? passedTraps.has(a.id) : solvedProbs.has(a.id));
      const rb = rankItem(b.id, b.kind === 'trap' ? passedTraps.has(b.id) : solvedProbs.has(b.id));
      return (rb.w - ra.w) || (ra.s - rb.s) || (ra.h - rb.h);
    });
    for (const item of extras) {
      if (picked.length >= size) break;
      picked.push(item);
    }
  }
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
      firstMissedItemId: string | null;
      firstMissedKind: 'problem' | 'trap';
    }
  >();

  for (const item of items) {
    const ok = Boolean(passedByItemId[item.id]);
    if (ok) passed += 1;

    const existing = byModule.get(item.moduleId);
    if (existing) {
      existing.total += 1;
      if (!ok) {
        existing.missed += 1;
        if (!existing.firstMissedItemId) {
          existing.firstMissedItemId = item.id;
          existing.firstMissedKind = item.kind;
        }
      }
    } else {
      byModule.set(item.moduleId, {
        moduleId: item.moduleId,
        moduleNumber: item.moduleNumber,
        moduleShortTitle: item.moduleShortTitle,
        total: 1,
        missed: ok ? 0 : 1,
        firstMissedItemId: ok ? null : item.id,
        firstMissedKind: item.kind,
      });
    }
  }

  const weaknesses: MockExamModuleWeakness[] = Array.from(byModule.values())
    .filter((m): m is MockExamModuleWeakness => m.missed > 0 && m.firstMissedItemId !== null)
    .sort((a, b) => b.missed - a.missed || a.moduleNumber - b.moduleNumber);

  return {
    total,
    passed,
    scorePct: total === 0 ? 0 : Math.round((passed / total) * 100),
    weaknesses,
  };
}
