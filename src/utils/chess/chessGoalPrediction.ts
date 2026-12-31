/**
 * Pure statistical Goal Attainment Prediction model for Chess Analytics.
 *
 * Uses a drifted random-walk approximation on the player's primary (highest-count)
 * rated time-control stratum — never pooling distinct time controls together.
 */

import type { ChessTrainingGoal } from './chessGoals.ts';
import type { ChessGameRecord } from './chessTypes.ts';

export type GoalPredictionConfidence = 'low' | 'medium' | 'high';

export interface ChessGoalPredictionResult {
  readonly predictable: boolean;
  readonly alreadyMet: boolean;
  readonly reason: string | null;
  readonly stratum: string | null;
  readonly sampleGames: number;
  readonly currentRating: number | null;
  readonly targetRating: number | null;
  readonly ratingGap: number | null;
  readonly driftPerGame: number | null;
  readonly volatilityPerGame: number | null;
  readonly gamesPerWeek: number | null;
  readonly horizonWeeks: number;
  readonly probabilityPct: number | null;
  readonly estimatedWeeks: number | null;
  readonly confidence: GoalPredictionConfidence;
  readonly excludedGapJumps: number;
}

const DEFAULT_HORIZON_WEEKS = 12;
const MIN_RATED_GAMES = 8;
const MIN_CLEAN_DELTAS = 4;
const MAX_PLAUSIBLE_JUMP = 45;
const MIN_VOLATILITY = 6;
const MIN_POSITIVE_DRIFT_FOR_ETA = 0.2;

/** Abramowitz–Stegun approximation of the standard normal CDF (max error < 1.5e-7). */
function normalCdf(z: number): number {
  const x = z / Math.SQRT2;
  const sign = x < 0 ? -1 : 1;
  const absX = Math.abs(x);
  const t = 1 / (1 + 0.3275911 * absX);
  const y =
    1 -
    (((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) *
      t) *
      Math.exp(-absX * absX);
  return 0.5 * (1 + sign * y);
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function makeUnpredictable(
  horizonWeeks: number,
  reason: string,
  partial?: Partial<ChessGoalPredictionResult>
): ChessGoalPredictionResult {
  return {
    predictable: false,
    alreadyMet: false,
    reason,
    stratum: null,
    sampleGames: 0,
    currentRating: null,
    targetRating: null,
    ratingGap: null,
    driftPerGame: null,
    volatilityPerGame: null,
    gamesPerWeek: null,
    horizonWeeks,
    probabilityPct: null,
    estimatedWeeks: null,
    confidence: 'low',
    excludedGapJumps: 0,
    ...partial,
  };
}

export function computeChessGoalPrediction(params: {
  games: readonly ChessGameRecord[];
  goal: ChessTrainingGoal;
  horizonWeeks?: number;
}): ChessGoalPredictionResult {
  const horizonWeeks = params.horizonWeeks ?? DEFAULT_HORIZON_WEEKS;
  const targetRating = params.goal.targetRating;

  if (targetRating === null || !Number.isFinite(targetRating)) {
    return makeUnpredictable(
      horizonWeeks,
      'Set a Target Rating in your Training Goal to estimate goal attainment odds.'
    );
  }

  // Group rated games with valid player rating and timestamp by normalized timeClass
  const strata = new Map<string, Array<{ playedAt: number; rating: number }>>();
  for (const g of params.games) {
    if (g.rated === false) continue;
    const rating = g.userColor === 'white' ? g.whiteRating : g.blackRating;
    if (typeof rating !== 'number' || !Number.isFinite(rating) || rating <= 0) continue;
    if (typeof g.playedAt !== 'number' || !Number.isFinite(g.playedAt) || g.playedAt <= 0) continue;
    const stratum = (g.timeClass?.trim().toLowerCase() || 'rated');
    const bucket = strata.get(stratum);
    if (bucket) {
      bucket.push({ playedAt: g.playedAt, rating });
    } else {
      strata.set(stratum, [{ playedAt: g.playedAt, rating }]);
    }
  }

  // Pick primary (highest-count) stratum — never pool different time controls
  let primaryStratum: string | null = null;
  let primaryGames: Array<{ playedAt: number; rating: number }> = [];
  for (const [key, list] of strata.entries()) {
    if (list.length > primaryGames.length) {
      primaryStratum = key;
      primaryGames = list;
    }
  }

  const n = primaryGames.length;
  if (n < MIN_RATED_GAMES) {
    return makeUnpredictable(
      horizonWeeks,
      `Need at least ${MIN_RATED_GAMES} rated games in your primary time control to estimate goal probability reliably (currently ${n}).`,
      { stratum: primaryStratum, sampleGames: n, targetRating }
    );
  }

  const sorted = [...primaryGames].sort((a, b) => a.playedAt - b.playedAt);
  const currentRating = sorted[sorted.length - 1].rating;
  const ratingGap = targetRating - currentRating;

  if (ratingGap <= 0) {
    return {
      predictable: true,
      alreadyMet: true,
      reason: null,
      stratum: primaryStratum,
      sampleGames: n,
      currentRating,
      targetRating,
      ratingGap,
      driftPerGame: 0,
      volatilityPerGame: 0,
      gamesPerWeek: null,
      horizonWeeks,
      probabilityPct: 100,
      estimatedWeeks: 0,
      confidence: n >= 60 ? 'high' : n >= 20 ? 'medium' : 'low',
      excludedGapJumps: 0,
    };
  }

  // Compute consecutive rating deltas, excluding impossible data-gap jumps
  const cleanDeltas: number[] = [];
  let excludedGapJumps = 0;
  for (let i = 1; i < sorted.length; i += 1) {
    const delta = sorted[i].rating - sorted[i - 1].rating;
    if (Math.abs(delta) >= MAX_PLAUSIBLE_JUMP) {
      excludedGapJumps += 1;
    } else {
      cleanDeltas.push(delta);
    }
  }

  if (cleanDeltas.length < MIN_CLEAN_DELTAS) {
    return makeUnpredictable(
      horizonWeeks,
      'Too many unrecorded rating jumps between saved games to estimate drift reliably — sync deeper history.',
      { stratum: primaryStratum, sampleGames: n, currentRating, targetRating, ratingGap, excludedGapJumps }
    );
  }

  const rawDrift = cleanDeltas.reduce((sum, d) => sum + d, 0) / cleanDeltas.length;
  const variance =
    cleanDeltas.reduce((sum, d) => sum + (d - rawDrift) ** 2, 0) / Math.max(1, cleanDeltas.length - 1);
  const rawVolatility = Math.max(MIN_VOLATILITY, Math.sqrt(variance));

  // Estimate weekly pace from observed span, blended gently with weeklyHours if span < 7 days
  const spanDays = (sorted[sorted.length - 1].playedAt - sorted[0].playedAt) / 86_400;
  const observedGamesPerWeek = n / Math.max(1, spanDays / 7);
  const budgetGamesPerWeek = Math.max(3, Math.round(params.goal.weeklyHours * 2.5));
  const rawPace = spanDays < 7 ? (observedGamesPerWeek + budgetGamesPerWeek) / 2 : observedGamesPerWeek;
  const gamesPerWeek = Math.min(40, Math.max(2, Math.round(rawPace)));

  const projectedGames = Math.max(12, Math.round(gamesPerWeek * horizonWeeks));
  const z = (ratingGap - projectedGames * rawDrift) / (rawVolatility * Math.sqrt(projectedGames));
  const rawProb = (1 - normalCdf(z)) * 100;
  const probabilityPct = Math.min(99, Math.max(1, Math.round(rawProb)));

  const estimatedWeeks =
    rawDrift > MIN_POSITIVE_DRIFT_FOR_ETA
      ? Math.max(1, Math.ceil(ratingGap / (rawDrift * gamesPerWeek)))
      : null;

  const confidence: GoalPredictionConfidence =
    n >= 60 && excludedGapJumps === 0 ? 'high' : n >= 20 ? 'medium' : 'low';

  return {
    predictable: true,
    alreadyMet: false,
    reason: null,
    stratum: primaryStratum,
    sampleGames: n,
    currentRating,
    targetRating,
    ratingGap,
    driftPerGame: round1(rawDrift),
    volatilityPerGame: round1(rawVolatility),
    gamesPerWeek,
    horizonWeeks,
    probabilityPct,
    estimatedWeeks,
    confidence,
    excludedGapJumps,
  };
}

export function formatGoalPredictionSummary(prediction: ChessGoalPredictionResult): string | null {
  if (!prediction.predictable) {
    return prediction.reason ? `Goal forecast: ${prediction.reason}` : null;
  }
  const stratum = prediction.stratum ?? 'rated';
  if (prediction.alreadyMet) {
    return `Goal forecast (${stratum}, n=${prediction.sampleGames}): Target rating ${prediction.targetRating} already reached (currently ${prediction.currentRating}).`;
  }
  const driftVal = prediction.driftPerGame ?? 0;
  const driftStr = `${driftVal >= 0 ? '+' : ''}${driftVal}`;
  const timeline =
    prediction.estimatedWeeks !== null
      ? `~${prediction.estimatedWeeks} weeks at current pace`
      : 'current trend is flat/negative';
  return `Goal forecast (${prediction.horizonWeeks}-week, ${stratum}, n=${prediction.sampleGames}, ${prediction.confidence} confidence): ${prediction.probabilityPct}% chance to reach ${prediction.targetRating} from ${prediction.currentRating} (+${prediction.ratingGap} Elo; ${timeline}; drift ${driftStr} Elo/game, volatility ±${prediction.volatilityPerGame}, pace ~${prediction.gamesPerWeek} games/wk).`;
}
