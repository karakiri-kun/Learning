/**
 * Pure state machine for the 1-Day Cram "Intense Intuition Drill" gauntlet.
 *
 * Pedagogical mechanics:
 * - Mastery queue: every unique base concept must be proven cleanly.
 * - Adaptive transfer spawning: missing a base card resets the streak to 0 and
 *   spawns a brand-new, differently worded Transfer Check variant 2 slots later
 *   (when `variantsByCardId` supplies one) so learners cannot just memorize the
 *   previous option letter. If no variant is supplied, the missed card itself
 *   recycles 2 slots later.
 * - Weakness-prioritized ordering: starting a round with `priorWeakCardIds`
 *   places previously missed concepts at the front of the queue.
 */

import { stepLcg32 } from '../seededPrimitives.ts';

export interface CramDrillChoice {
  readonly id: string;
  readonly label: string;
}

export interface CramDrillCard {
  readonly id: string;
  readonly kind: 'intuition' | 'trap' | 'mental-math';
  readonly tag: string;
  readonly prompt: string;
  readonly choices: readonly CramDrillChoice[];
  readonly correctId: string;
  readonly why: string;
  readonly glossaryTip?: string;
  /** Present on spawned transfer-check variants; points back to the base card ID. */
  readonly transferForId?: string;
}

export interface CramDrillState {
  readonly queue: readonly string[];
  readonly masteredIds: readonly string[];
  readonly missedIds: readonly string[];
  readonly clearedTransferIds: readonly string[];
  readonly totalAttempts: number;
  readonly correctAttempts: number;
  readonly streak: number;
  readonly bestStreak: number;
  readonly lastAnswer: {
    readonly cardId: string;
    readonly chosenId: string;
    readonly isCorrect: boolean;
    readonly requeued: boolean;
    readonly spawnedTransferId: string | null;
    readonly isTransferCard: boolean;
  } | null;
  readonly round: number;
}

function prioritizeWeakCards(
  cards: readonly CramDrillCard[],
  priorWeakCardIds?: readonly string[]
): readonly CramDrillCard[] {
  if (!priorWeakCardIds || priorWeakCardIds.length === 0) return cards;
  const rankById = new Map<string, number>();
  priorWeakCardIds.forEach((id, idx) => rankById.set(id, idx));
  return [...cards].sort((a, b) => {
    const ra = rankById.has(a.id) ? rankById.get(a.id)! : Number.MAX_SAFE_INTEGER;
    const rb = rankById.has(b.id) ? rankById.get(b.id)! : Number.MAX_SAFE_INTEGER;
    return ra - rb;
  });
}

export function createDrillState(
  cards: readonly CramDrillCard[],
  round = 1,
  priorWeakCardIds?: readonly string[]
): CramDrillState {
  const ordered = prioritizeWeakCards(cards, priorWeakCardIds);
  return {
    queue: ordered.map((c) => c.id),
    masteredIds: [],
    missedIds: [],
    clearedTransferIds: [],
    totalAttempts: 0,
    correctAttempts: 0,
    streak: 0,
    bestStreak: 0,
    lastAnswer: null,
    round,
  };
}

export function getActiveDrillCard(
  state: CramDrillState,
  cards: readonly CramDrillCard[],
  variantsByCardId?: Readonly<Record<string, CramDrillCard>>
): CramDrillCard | null {
  const activeId = state.queue[0];
  if (!activeId) return null;
  const direct = cards.find((c) => c.id === activeId);
  if (direct) return direct;
  if (variantsByCardId) {
    for (const variant of Object.values(variantsByCardId)) {
      if (variant.id === activeId) return variant;
    }
  }
  return null;
}

export function isDrillComplete(
  state: CramDrillState,
  cards: readonly CramDrillCard[]
): boolean {
  return cards.length > 0 && state.masteredIds.length >= cards.length && state.queue.length === 0;
}

/**
 * Evaluates a learner's choice on the current front card (without advancing yet,
 * so the UI can display instant plain-English feedback before clicking Next).
 */
export function submitDrillChoice(
  state: CramDrillState,
  cards: readonly CramDrillCard[],
  chosenId: string,
  variantsByCardId?: Readonly<Record<string, CramDrillCard>>
): CramDrillState {
  const active = getActiveDrillCard(state, cards, variantsByCardId);
  if (!active) return state;
  // Ignore duplicate submissions on the same card before advancing
  if (state.lastAnswer && state.lastAnswer.cardId === active.id) return state;

  const isCorrect = chosenId === active.correctId;
  const isTransferCard = Boolean(active.transferForId);
  const conceptBaseId = active.transferForId ?? active.id;
  const nextStreak = isCorrect ? state.streak + 1 : 0;
  const nextBest = Math.max(state.bestStreak, nextStreak);

  const nextMastered =
    isCorrect && !state.masteredIds.includes(conceptBaseId)
      ? [...state.masteredIds, conceptBaseId]
      : state.masteredIds;

  const nextMissed =
    !isCorrect && !state.missedIds.includes(conceptBaseId)
      ? [...state.missedIds, conceptBaseId]
      : state.missedIds;

  const nextClearedTransfers =
    isCorrect && isTransferCard && !state.clearedTransferIds.includes(conceptBaseId)
      ? [...state.clearedTransferIds, conceptBaseId]
      : state.clearedTransferIds;

  const spawnedVariant =
    !isCorrect && !isTransferCard ? variantsByCardId?.[active.id] ?? null : null;

  return {
    ...state,
    masteredIds: nextMastered,
    missedIds: nextMissed,
    clearedTransferIds: nextClearedTransfers,
    totalAttempts: state.totalAttempts + 1,
    correctAttempts: state.correctAttempts + (isCorrect ? 1 : 0),
    streak: nextStreak,
    bestStreak: nextBest,
    lastAnswer: {
      cardId: active.id,
      chosenId,
      isCorrect,
      requeued: !isCorrect,
      spawnedTransferId: spawnedVariant ? spawnedVariant.id : null,
      isTransferCard,
    },
  };
}

/**
 * Advances to the next card in the mastery queue.
 * - Correct answer: removes the card from the queue.
 * - Wrong answer on a base card with a transfer variant: replaces it with the
 *   fresh Transfer Check variant 2 slots later so the learner proves true
 *   concept transfer rather than memorizing option letters.
 * - Wrong answer without a variant (or on a transfer card): re-inserts that
 *   card 2 slots later until answered cleanly.
 */
export function advanceDrillQueue(state: CramDrillState): CramDrillState {
  if (!state.lastAnswer || state.queue.length === 0) return state;
  const [frontId, ...rest] = state.queue;
  let nextQueue: string[];
  if (state.lastAnswer.isCorrect) {
    nextQueue = rest;
  } else {
    const requeueId = state.lastAnswer.spawnedTransferId ?? frontId;
    const filteredRest = rest.filter((id) => id !== requeueId);
    const insertIdx = Math.min(2, filteredRest.length);
    nextQueue = [
      ...filteredRest.slice(0, insertIdx),
      requeueId,
      ...filteredRest.slice(insertIdx),
    ];
  }
  return {
    ...state,
    queue: nextQueue,
    lastAnswer: null,
  };
}

/**
 * Deterministic Fisher-Yates shuffle seeded by round number, then front-loads
 * any `priorWeakCardIds` so Round 2+ targets previously missed concepts first.
 */
export function buildNextDrillRound(
  cards: readonly CramDrillCard[],
  nextRound: number,
  priorWeakCardIds?: readonly string[]
): CramDrillState {
  const copy = [...cards];
  let seed = (nextRound * 2654435761) >>> 0;
  for (let i = copy.length - 1; i > 0; i--) {
    seed = stepLcg32(seed);
    const j = seed % (i + 1);
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return createDrillState(copy, nextRound, priorWeakCardIds);
}

export function getDrillAccuracyPct(state: CramDrillState): number {
  if (state.totalAttempts === 0) return 100;
  return Math.round((state.correctAttempts / state.totalAttempts) * 100);
}
