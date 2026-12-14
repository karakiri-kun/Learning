import type { MathCourseProgress, MathProblem, MathTrapCheck } from '../../types/course.ts';
import type { MathCramPack } from '../../types/mathCramPack.ts';

export type StagePlacement = 'test-out' | 'drill-only' | 'full-guided';

export interface CramDiagnosticProbe {
  stageNumber: number;
  stageId: string;
  stageTitle: string;
  autoVerified: boolean;
  kind: 'trap' | 'problem';
  moduleId: string;
  itemId: string;
  title: string;
  prompt: string;
  trap?: MathTrapCheck;
  problem?: MathProblem;
}

export interface DynamicBudgetParams {
  baseStageMinutes: Readonly<Record<number, number>>;
  targetFinishMs?: number | null;
  sessionStartMs?: number | null;
  nowMs?: number;
  stagePlacements?: Readonly<Partial<Record<number, StagePlacement>>>;
  stageCompletedPctByNum?: Readonly<Partial<Record<number, number>>>;
  stageElapsedMs?: Readonly<Partial<Record<number, number>>>;
}

export interface TimeBankSummary {
  bankedMinutes: number;
  completedCount: number;
}

/**
 * Computes net minutes saved (positive = ahead, negative = behind) across all 100%-completed stages.
 */
export function computeTimeBankSummary(params: {
  baseStageMinutes: Readonly<Record<number, number>>;
  stageCompletedPctByNum?: Readonly<Partial<Record<number, number>>>;
  stageElapsedMs?: Readonly<Partial<Record<number, number>>>;
}): TimeBankSummary {
  const { baseStageMinutes, stageCompletedPctByNum = {}, stageElapsedMs = {} } = params;
  let banked = 0;
  let completedCount = 0;
  for (const n of [1, 2, 3, 4]) {
    if ((stageCompletedPctByNum[n] ?? 0) >= 100) {
      completedCount += 1;
      const base = baseStageMinutes[n] ?? 60;
      const spent = Math.round(Math.max(0, stageElapsedMs[n] ?? 0) / 60_000);
      banked += base - spent;
    }
  }
  return { bankedMinutes: Math.round(banked), completedCount };
}

/**
 * Builds 1 rapid diagnostic probe per cram stage (Stages 1-4), automatically
 * marking stages whose problem anchors are already cold-verified in Lab as autoVerified.
 */
export function buildCramDiagnosticProbes(
  pack: MathCramPack,
  progress: MathCourseProgress
): CramDiagnosticProbe[] {
  const completedSet = new Set(progress.completedProblemIds);
  const tiers = progress.masteryTierByItemId ?? {};

  const trapById = new Map<string, { moduleId: string; trap: MathTrapCheck }>();
  const problemById = new Map<string, { moduleId: string; problem: MathProblem }>();
  for (const mod of pack.modules) {
    for (const t of mod.traps) trapById.set(t.id, { moduleId: mod.id, trap: t });
    for (const p of mod.problems) problemById.set(p.id, { moduleId: mod.id, problem: p });
  }

  const probes: CramDiagnosticProbe[] = [];
  for (const stage of pack.stages) {
    if (stage.stageNumber >= 5) continue;
    const problemAnchors = stage.anchors.filter((a) => a.kind === 'problem');
    const autoVerified =
      problemAnchors.length > 0 &&
      problemAnchors.every((a) => completedSet.has(a.itemId) && tiers[a.itemId] !== 'assisted');

    // Prefer an exam trap (fast 4-choice recognition), fall back to the first problem anchor
    let chosenTrap: { moduleId: string; trap: MathTrapCheck } | undefined;
    for (const tid of stage.examTrapIds) {
      const hit = trapById.get(tid);
      if (hit) {
        chosenTrap = hit;
        break;
      }
    }

    if (chosenTrap) {
      probes.push({
        stageNumber: stage.stageNumber,
        stageId: stage.id,
        stageTitle: stage.title,
        autoVerified,
        kind: 'trap',
        moduleId: chosenTrap.moduleId,
        itemId: chosenTrap.trap.id,
        title: chosenTrap.trap.title,
        prompt: chosenTrap.trap.statement,
        trap: chosenTrap.trap,
      });
      continue;
    }

    const firstAnchor = problemAnchors[0];
    const hitProb = firstAnchor ? problemById.get(firstAnchor.itemId) : undefined;
    if (hitProb) {
      probes.push({
        stageNumber: stage.stageNumber,
        stageId: stage.id,
        stageTitle: stage.title,
        autoVerified,
        kind: 'problem',
        moduleId: hitProb.moduleId,
        itemId: hitProb.problem.id,
        title: hitProb.problem.title,
        prompt: hitProb.problem.prompt,
        problem: hitProb.problem,
      });
    }
  }

  return probes;
}

/**
 * Classifies Stages 1-4 into Test-Out, Drill Only, or Full Guided from diagnostic
 * probe outcomes + existing verified Lab progress.
 */
export function classifyStagePlacements(
  probePassedByStage: Readonly<Record<number, boolean>>,
  probes: readonly CramDiagnosticProbe[],
  progress: MathCourseProgress,
  pack: MathCramPack
): Record<number, StagePlacement> {
  const completedSet = new Set(progress.completedProblemIds);
  const placements: Record<number, StagePlacement> = {};

  for (const probe of probes) {
    if (probe.autoVerified) {
      placements[probe.stageNumber] = 'test-out';
      continue;
    }
    const passed = Boolean(probePassedByStage[probe.stageNumber]);
    if (!passed) {
      placements[probe.stageNumber] = 'full-guided';
      continue;
    }
    const stage = pack.stages.find((s) => s.stageNumber === probe.stageNumber);
    const problemAnchors = (stage?.anchors ?? []).filter((a) => a.kind === 'problem');
    const solvedCount = problemAnchors.filter((a) => completedSet.has(a.itemId)).length;
    const alreadyHalfDone = problemAnchors.length > 0 && solvedCount / problemAnchors.length >= 0.5;
    placements[probe.stageNumber] = alreadyHalfDone ? 'test-out' : 'drill-only';
  }

  return placements;
}

/**
 * Dynamically scales stage minute budgets to fit `targetFinishMs` (when set)
 * and redistributes saved minutes from Test-Out / mastered stages to Full Guided weak stages.
 */
export function computeDynamicStageBudgets({
  baseStageMinutes,
  targetFinishMs,
  sessionStartMs,
  nowMs,
  stagePlacements = {},
  stageCompletedPctByNum = {},
  stageElapsedMs = {},
}: DynamicBudgetParams): Record<number, number> {
  const stageNums = [1, 2, 3, 4, 5];
  const baseTotal = stageNums.reduce((sum, n) => sum + (baseStageMinutes[n] ?? 60), 0);

  let targetActiveTotal = baseTotal;
  let useLiveRemainingWindow = false;
  if (
    typeof targetFinishMs === 'number' &&
    typeof sessionStartMs === 'number' &&
    targetFinishMs > sessionStartMs + 30 * 60_000
  ) {
    if (typeof nowMs === 'number' && nowMs > sessionStartMs && nowMs < targetFinishMs) {
      // Live wall-clock compression: anchor remaining stages directly to (targetFinishMs - nowMs)
      useLiveRemainingWindow = true;
    } else {
      const wallMinutes = (targetFinishMs - sessionStartMs) / 60_000;
      targetActiveTotal = Math.max(120, Math.min(720, Math.round(wallMinutes * 0.9)));
    }
  }

  // Completed stages lock to their actual elapsed minutes (freeing 100% of unused minutes into the Time Bank!)
  const result: Record<number, number> = {};
  let spentOnCompleted = 0;
  const remainingStages: number[] = [];

  for (const n of stageNums) {
    const pct = stageCompletedPctByNum[n] ?? 0;
    if (n < 5 && pct >= 100) {
      const actualMin = Math.max(5, Math.round(Math.max(0, stageElapsedMs[n] ?? 0) / 60_000));
      result[n] = actualMin;
      spentOnCompleted += actualMin;
    } else {
      remainingStages.push(n);
    }
  }

  const remainingActiveBudget =
    useLiveRemainingWindow && typeof targetFinishMs === 'number' && typeof nowMs === 'number'
      ? Math.max(
          remainingStages.length * 10,
          Math.min(720, Math.round(((targetFinishMs - nowMs) / 60_000) * 0.9))
        )
      : Math.max(
          remainingStages.length * 10,
          targetActiveTotal - spentOnCompleted
        );

  const weights: Record<number, number> = {};
  let weightSum = 0;

  for (const n of remainingStages) {
    const base = baseStageMinutes[n] ?? 60;
    const placement = stagePlacements[n];

    let mult = 1;
    if (n === 5) {
      mult = 1.1;
    } else if (placement === 'test-out') {
      mult = 0.25;
    } else if (placement === 'drill-only') {
      mult = 0.65;
    } else if (placement === 'full-guided') {
      mult = 1.35;
    }

    const w = Math.max(5, base * mult);
    weights[n] = w;
    weightSum += w;
  }

  for (const n of remainingStages) {
    const base = baseStageMinutes[n] ?? 60;
    const raw =
      weightSum > 0
        ? (weights[n] / weightSum) * remainingActiveBudget
        : base;
    const maxStageMin = Math.max(30, Math.round((base * 1.5) / 5) * 5);
    result[n] = Math.min(maxStageMin, Math.max(10, Math.round(raw / 5) * 5));
  }
  return result;
}
