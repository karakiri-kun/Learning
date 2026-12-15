import type { MathModuleSpec, MathProblem, MathTrapChoice, MathTrapCheck } from '../types/course.ts';
import type { PredictChoice, PredictQuestion } from '../types/workbench.ts';

const SLOT_LETTERS = ['a', 'b', 'c', 'd'] as const;

/** Deterministic FNV-1a 32-bit hash for stable per-bank / per-item seeding. */
export function fnv1a32(input: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0) || 1;
}

/** Deterministic Mulberry32 PRNG returning floats in [0, 1). */
export function createDeterministicRng(seed: number): () => number {
  let state = (seed >>> 0) || 1;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Generates a shuffled list of target slot indices `[0..numChoices-1]` of length `count`
 * so every option slot receives `floor(count / K)` or `ceil(count / K)` correct answers
 * with zero predictable cycling.
 */
export function buildBalancedSlotBag(
  count: number,
  numChoices: number,
  seedKey: string
): number[] {
  if (count <= 0 || numChoices <= 1) {
    return Array.from({ length: Math.max(0, count) }, () => 0);
  }
  const rng = createDeterministicRng(fnv1a32(seedKey));
  const offset = fnv1a32(`${seedKey}:offset`) % numChoices;
  const slots = Array.from({ length: count }, (_, idx) => (idx + offset) % numChoices);
  for (let i = slots.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [slots[i], slots[j]] = [slots[j], slots[i]];
  }
  return slots;
}

/**
 * Shuffles distractors deterministically and places the correct option at `targetSlot`.
 */
export function placeCorrectChoiceAtSlot<T>(
  items: readonly T[],
  correctIndex: number,
  targetSlot: number,
  seedKey: string
): T[] {
  if (items.length <= 1 || correctIndex < 0 || correctIndex >= items.length) {
    return [...items];
  }
  const safeSlot = Math.min(Math.max(0, targetSlot), items.length - 1);
  const correct = items[correctIndex];
  const distractors = items.filter((_, idx) => idx !== correctIndex);
  const rng = createDeterministicRng(fnv1a32(seedKey));
  for (let i = distractors.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [distractors[i], distractors[j]] = [distractors[j], distractors[i]];
  }
  return [...distractors.slice(0, safeSlot), correct, ...distractors.slice(safeSlot)];
}

function usesLetterIds(choices: readonly { id: string }[]): boolean {
  return (
    choices.length <= SLOT_LETTERS.length &&
    choices.every((c) => (SLOT_LETTERS as readonly string[]).includes(c.id))
  );
}

function reorderLabeledChoices<T extends { id: string }>(
  choices: readonly T[],
  correctChoiceId: string,
  targetSlot: number,
  seedKey: string
): { choices: T[]; correctChoiceId: string } {
  const correctIdx = choices.findIndex((c) => c.id === correctChoiceId);
  if (correctIdx < 0 || choices.length <= 1) {
    return { choices: [...choices], correctChoiceId };
  }
  const reordered = placeCorrectChoiceAtSlot(choices, correctIdx, targetSlot, seedKey);
  if (!usesLetterIds(choices)) {
    return { choices: reordered, correctChoiceId };
  }
  const safeSlot = Math.min(Math.max(0, targetSlot), reordered.length - 1);
  return {
    choices: reordered.map((choice, idx) => ({ ...choice, id: SLOT_LETTERS[idx] })),
    correctChoiceId: SLOT_LETTERS[safeSlot],
  };
}

/**
 * Balances `correctChoiceId` across A/B/C/D for Rust `PredictQuestion` banks
 * while keeping choice categories aligned with `expectedOutcome`.
 */
export function balancePredictQuestions(
  questions: readonly PredictQuestion[],
  seedKey = 'rust-predict'
): PredictQuestion[] {
  const cursors = new Map<number, number>();
  const bags = new Map<number, number[]>();
  const counts = new Map<number, number>();
  for (const q of questions) {
    const len = q.choices.length;
    counts.set(len, (counts.get(len) ?? 0) + 1);
  }
  for (const [len, count] of counts) {
    bags.set(len, buildBalancedSlotBag(count, len, `${seedKey}:${len}`));
    cursors.set(len, 0);
  }

  return questions.map((q) => {
    const len = q.choices.length;
    const bag = bags.get(len) ?? [0];
    const cursor = cursors.get(len) ?? 0;
    cursors.set(len, cursor + 1);
    const targetSlot = bag[cursor] ?? 0;
    const { choices, correctChoiceId } = reorderLabeledChoices<PredictChoice>(
      q.choices,
      q.correctChoiceId,
      targetSlot,
      `${seedKey}:${q.id}`
    );
    return { ...q, choices, correctChoiceId };
  });
}

function allocateSlotBags(lengths: readonly number[], seedPrefix: string): number[] {
  const counts = new Map<number, number>();
  for (const len of lengths) counts.set(len, (counts.get(len) ?? 0) + 1);
  const bags = new Map<number, number[]>();
  const cursors = new Map<number, number>();
  for (const [len, count] of counts) {
    bags.set(len, buildBalancedSlotBag(count, len, `${seedPrefix}:${len}`));
    cursors.set(len, 0);
  }
  return lengths.map((len) => {
    const cursor = cursors.get(len) ?? 0;
    cursors.set(len, cursor + 1);
    return bags.get(len)?.[cursor] ?? 0;
  });
}

/**
 * Balances correct-choice positions across all `MathTrapCheck` items and
 * `'choice'`-modality `MathProblem` items across an entire course's modules.
 */
export function balanceMathCourseChoices(
  modules: readonly MathModuleSpec[],
  courseSeed: string
): MathModuleSpec[] {
  const allTraps = modules.flatMap((m) => m.traps);
  const trapSlots = allocateSlotBags(
    allTraps.map((t) => t.choices.length),
    `traps:${courseSeed}`
  );
  const choiceProblems = modules.flatMap((m) =>
    m.problems.filter((p) => p.answerSpec.kind === 'choice')
  );
  const problemSlots = allocateSlotBags(
    choiceProblems.map((p) => (p.answerSpec.kind === 'choice' ? p.answerSpec.choices.length : 0)),
    `problems:${courseSeed}`
  );

  let trapCursor = 0;
  let problemCursor = 0;

  return modules.map((mod) => {
    const traps: MathTrapCheck[] = mod.traps.map((trap) => {
      const targetSlot = trapSlots[trapCursor++] ?? 0;
      const { choices, correctChoiceId } = reorderLabeledChoices<MathTrapChoice>(
        trap.choices,
        trap.correctChoiceId,
        targetSlot,
        `trap:${courseSeed}:${trap.id}`
      );
      return { ...trap, choices, correctChoiceId };
    });

    const problems: MathProblem[] = mod.problems.map((prob) => {
      if (prob.answerSpec.kind !== 'choice') return prob;
      const targetSlot = problemSlots[problemCursor++] ?? 0;
      const { choices, correctChoiceId } = reorderLabeledChoices(
        prob.answerSpec.choices,
        prob.answerSpec.correctChoiceId,
        targetSlot,
        `problem:${courseSeed}:${prob.id}`
      );
      return {
        ...prob,
        answerSpec: { ...prob.answerSpec, choices, correctChoiceId },
      };
    });

    return { ...mod, problems, traps };
  });
}

/**
 * Reorders static Quick-ID Blitz card choices so `correctModel` is evenly distributed
 * across option indices `0..choices.length - 1`.
 */
export function balanceStaticBlitzItems<
  T extends { readonly id: string; readonly choices: readonly string[]; readonly correctModel: string },
>(items: readonly T[], courseSeed: string): T[] {
  const slots = allocateSlotBags(
    items.map((item) => item.choices.length),
    `blitz:${courseSeed}`
  );
  return items.map((item, idx) => {
    const correctIdx = item.choices.indexOf(item.correctModel);
    if (correctIdx < 0) return item;
    const reordered = placeCorrectChoiceAtSlot(
      item.choices,
      correctIdx,
      slots[idx] ?? 0,
      `blitz:${courseSeed}:${item.id}`
    );
    return { ...item, choices: reordered };
  });
}

interface BridgeCheckLike {
  readonly prompt: string;
  readonly choices: readonly string[];
  readonly correctIndex: number;
}

function balanceSingleBridgeCheck<T extends BridgeCheckLike>(
  check: T,
  targetSlot: number,
  seedKey: string
): T {
  if (
    check.choices.length <= 1 ||
    check.correctIndex < 0 ||
    check.correctIndex >= check.choices.length
  ) {
    return check;
  }
  const safeSlot = Math.min(Math.max(0, targetSlot), check.choices.length - 1);
  const reordered = placeCorrectChoiceAtSlot(check.choices, check.correctIndex, safeSlot, seedKey);
  return {
    ...check,
    choices: reordered,
    correctIndex: safeSlot,
  };
}

/**
 * Balances `quickCheck.correctIndex` across resolved Module Bridge cards and micro-steps.
 */
export function balanceModuleBridgeRegistry<
  TCheck extends BridgeCheckLike,
  TStep extends { readonly quickCheck?: TCheck },
  TBridge extends {
    readonly moduleId: string;
    readonly quickCheck: TCheck;
    readonly steps?: readonly TStep[];
  },
>(bridges: readonly TBridge[], seedKey = 'module-bridges'): TBridge[] {
  const effectiveLengths: number[] = [];
  for (const b of bridges) {
    if (b.steps && b.steps.length > 0) {
      for (const s of b.steps) {
        if (s.quickCheck) effectiveLengths.push(s.quickCheck.choices.length);
      }
    } else {
      effectiveLengths.push(b.quickCheck.choices.length);
    }
  }
  const effectiveSlots = allocateSlotBags(effectiveLengths, `${seedKey}:effective`);
  let cursor = 0;

  return bridges.map((bridge) => {
    if (bridge.steps && bridge.steps.length > 0) {
      let lastBalancedCheck: TCheck | null = null;
      const steps = bridge.steps.map((step, stepIdx) => {
        if (!step.quickCheck) return step;
        const slot = effectiveSlots[cursor++] ?? 0;
        const balanced = balanceSingleBridgeCheck(
          step.quickCheck,
          slot,
          `${seedKey}:${bridge.moduleId}:step-${stepIdx}`
        );
        lastBalancedCheck = balanced;
        return { ...step, quickCheck: balanced };
      });
      const topQuickCheck =
        lastBalancedCheck ??
        balanceSingleBridgeCheck(
          bridge.quickCheck,
          fnv1a32(bridge.moduleId) % Math.max(1, bridge.quickCheck.choices.length),
          `${seedKey}:${bridge.moduleId}:top`
        );
      return { ...bridge, quickCheck: topQuickCheck, steps };
    }

    const slot = effectiveSlots[cursor++] ?? 0;
    return {
      ...bridge,
      quickCheck: balanceSingleBridgeCheck(bridge.quickCheck, slot, `${seedKey}:${bridge.moduleId}`),
    };
  });
}
