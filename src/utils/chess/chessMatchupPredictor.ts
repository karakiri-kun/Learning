/**
 * Pure statistical engine for Side-by-Side Player Comparison & Matchup Prediction.
 * Model: Recency-weighted Elo + Davidson draw parameter + Bayesian Beta-Binomial H2H blend.
 */

import type { LocalChatMessage } from '../ai/localLlmClient.ts';
import { normalizeOpeningText } from './chessPgnParser.ts';
import { computeChessStats, filterGamesByPlayer } from './chessStatsEngine.ts';
import {
  buildUnpredictableReason,
  computeConfoundedStrataWarning,
  computeStratumCounts,
  type StratumCount,
} from './chessStratumHonesty.ts';
import type {
  ChessAggregateStats,
  ChessGameRecord,
  ChessImportSource,
} from './chessTypes.ts';

export type { StratumCount };

export interface PlayerRatingProfile {
  playerName: string;
  stats: ChessAggregateStats;
  effectiveRating: number;
  hasRatings: boolean;
  ratedCount: number;
  ratingSigma: number;
  dominantSource: ChessImportSource | null;
  avgMoveCount: number;
  empiricalDrawRate: number;
}

export interface WdlProbabilities {
  winA: number;
  draw: number;
  winB: number;
}

export interface OpeningClash {
  key: string;
  eco: string;
  openingName: string;
  sideMatchup: 'a-white-vs-b-black' | 'b-white-vs-a-black';
  gamesA: number;
  gamesB: number;
  winRateA: number;
  winRateB: number;
  combinedGames: number;
}

export interface HeadToHeadRecord {
  games: number;
  winsA: number;
  draws: number;
  winsB: number;
  scorePctA: number;
}

export interface ChessMatchupPrediction {
  playerA: string;
  playerB: string;
  timeClass: string | null;
  predictable: boolean;
  unpredictableReason: string | null;
  confoundedStrataWarning: string | null;
  stratumCounts: readonly StratumCount[];
  profileA: PlayerRatingProfile;
  profileB: PlayerRatingProfile;
  symmetric: WdlProbabilities;
  aAsWhite: WdlProbabilities;
  bAsWhite: WdlProbabilities;
  expectedScoreOutOf10: { a: number; b: number };
  uncertaintyMarginPct: number;
  h2h: HeadToHeadRecord;
  openingClashes: OpeningClash[];
  crossPlatformWarning: string | null;
}

const DEFAULT_RATING = 1200;
const BASE_SIGMA = 35;
const MAX_SIGMA = 250;
const WHITE_ELO_ADVANTAGE = 35;
const MAX_COLOR_ELO_ADJ = 40;
const PRIOR_DRAW_RATE = 0.1;
const PRIOR_DRAW_WEIGHT = 12;
const H2H_PRIOR_STRENGTH = 8;
const ELO_LOGISTIC_SLOPE = Math.LN10 / 400;

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function eloExpectedScore(ratingA: number, ratingB: number): number {
  return 1 / (1 + 10 ** ((ratingB - ratingA) / 400));
}

/**
 * Normalizes raw (pA, pD, pB) probabilities to 1 decimal place percentages summing to exactly 100.0.
 */
function normalizeWdlTo100(pA: number, pD: number, pB: number): WdlProbabilities {
  const sum = pA + pD + pB;
  const safeA = sum > 0 ? pA / sum : 0.45;
  const safeD = sum > 0 ? pD / sum : 0.1;

  const winA = round1(safeA * 100);
  const draw = round1(safeD * 100);
  const winB = round1(100 - winA - draw);
  return {
    winA: clamp(winA, 0, 100),
    draw: clamp(draw, 0, 100),
    winB: clamp(winB, 0, 100),
  };
}

/**
 * Davidson draw model: given expected score E_A in (0,1) and target draw probability d in [0, 0.8),
 * solves for (P_A, P_D, P_B) such that P_A + P_D + P_B = 1 and P_A + 0.5 * P_D = E_A.
 * Using Davidson parameterization: P_A = s / Z, P_B = 1/s / Z, P_D = nu / Z.
 */
function davidsonWdl(expectedScoreA: number, targetDrawRate: number): WdlProbabilities {
  const e = clamp(expectedScoreA, 0.01, 0.99);
  const d = clamp(targetDrawRate, 0.01, 0.65);

  // Max feasible draw rate preserving P_A >= 0 and P_B >= 0 for expected score e
  const maxFeasibleDraw = Math.min(2 * e, 2 * (1 - e)) * 0.96;
  const effectiveD = Math.min(d, Math.max(0.01, maxFeasibleDraw));

  // Derive Davidson ratio s = sqrt(P_A / P_B) via the draw-adjusted odds
  const pA = clamp(e - effectiveD / 2, 0.001, 0.999);
  const pB = clamp(1 - e - effectiveD / 2, 0.001, 0.999);
  const ratio = Math.sqrt(pA / pB);
  const nu = effectiveD / Math.sqrt(pA * pB);

  const denom = ratio + 1 / ratio + nu;
  return normalizeWdlTo100(ratio / denom, nu / denom, 1 / ratio / denom);
}

function getDominantSource(games: readonly ChessGameRecord[]): ChessImportSource | null {
  if (games.length === 0) return null;
  const counts: Record<ChessImportSource, number> = { chesscom: 0, lichess: 0, pgn: 0 };
  for (const g of games) counts[g.source] = (counts[g.source] ?? 0) + 1;
  let best: ChessImportSource | null = null;
  let bestCount = -1;
  for (const key of ['chesscom', 'lichess', 'pgn'] as const) {
    if (counts[key] > bestCount) {
      best = key;
      bestCount = counts[key];
    }
  }
  return best;
}

export function computePlayerRatingProfile(
  games: readonly ChessGameRecord[],
  playerName: string
): PlayerRatingProfile {
  const stats = computeChessStats(games);
  const sorted = [...games].sort((a, b) => a.playedAt - b.playedAt);

  const ratedEntries: { rating: number; weight: number }[] = [];
  const totalSorted = sorted.length;
  let moveSum = 0;

  for (let i = 0; i < totalSorted; i += 1) {
    const g = sorted[i];
    moveSum += g.moveCount || 0;
    const rawRating = g.userColor === 'white' ? g.whiteRating : g.blackRating;
    if (typeof rawRating === 'number' && Number.isFinite(rawRating) && rawRating > 0) {
      // Gentle exponential decay so newer games carry slightly higher weight
      const ageFromNewest = totalSorted - 1 - i;
      const weight = Math.exp(-ageFromNewest / 30);
      ratedEntries.push({ rating: rawRating, weight });
    }
  }

  const ratedCount = ratedEntries.length;
  const hasRatings = ratedCount > 0;
  let effectiveRating = DEFAULT_RATING;
  let ratingSigma = MAX_SIGMA;

  if (hasRatings) {
    let wSum = 0;
    let rwSum = 0;
    for (const e of ratedEntries) {
      wSum += e.weight;
      rwSum += e.rating * e.weight;
    }
    effectiveRating = Math.round(rwSum / Math.max(1e-6, wSum));

    let varSum = 0;
    for (const e of ratedEntries) {
      const diff = e.rating - effectiveRating;
      varSum += e.weight * diff * diff;
    }
    const sampleVar = varSum / Math.max(1e-6, wSum);
    ratingSigma = clamp(
      Math.round(Math.sqrt(sampleVar / Math.max(1, ratedCount) + BASE_SIGMA * BASE_SIGMA)),
      BASE_SIGMA,
      MAX_SIGMA
    );
  }

  const avgMoveCount = totalSorted > 0 ? round1(moveSum / totalSorted) : 0;
  const empiricalDrawRate =
    stats.totalGames > 0 ? stats.draws / stats.totalGames : PRIOR_DRAW_RATE;

  return {
    playerName,
    stats,
    effectiveRating,
    hasRatings,
    ratedCount,
    ratingSigma,
    dominantSource: getDominantSource(games),
    avgMoveCount,
    empiricalDrawRate,
  };
}

function computeColorEloAdjustment(stats: ChessAggregateStats, color: 'white' | 'black'): number {
  const split = color === 'white' ? stats.white : stats.black;
  if (split.games < 5 || stats.totalGames < 10) return 0;
  const deltaPct = split.winRatePct - stats.winRatePct;
  return clamp(Math.round(deltaPct * 1.2), -MAX_COLOR_ELO_ADJ, MAX_COLOR_ELO_ADJ);
}

function computeHeadToHead(
  allGames: readonly ChessGameRecord[],
  playerA: string,
  playerB: string,
  timeClass: string | null
): HeadToHeadRecord {
  const targetA = playerA.trim().toLowerCase();
  const targetB = playerB.trim().toLowerCase();
  if (!targetA || !targetB || targetA === targetB) {
    return { games: 0, winsA: 0, draws: 0, winsB: 0, scorePctA: 50 };
  }

  const seen = new Set<string>();
  let winsA = 0;
  let draws = 0;
  let winsB = 0;

  for (const g of allGames) {
    if (timeClass && (g.timeClass ?? '').toLowerCase() !== timeClass.toLowerCase()) continue;
    const w = g.whiteName.trim().toLowerCase();
    const b = g.blackName.trim().toLowerCase();
    const aIsWhite = w === targetA && b === targetB;
    const aIsBlack = w === targetB && b === targetA;
    if (!aIsWhite && !aIsBlack) continue;

    const dedupeKey = g.id || `${g.playedAt}|${w}|${b}`;
    const pairKey = `${g.playedAt}|${w}|${b}`;
    if (seen.has(dedupeKey) || seen.has(pairKey)) continue;
    seen.add(dedupeKey);
    seen.add(pairKey);

    if (g.pgnResult === '1/2-1/2') {
      draws += 1;
    } else if (g.pgnResult === '1-0') {
      if (aIsWhite) winsA += 1;
      else winsB += 1;
    } else if (g.pgnResult === '0-1') {
      if (aIsBlack) winsA += 1;
      else winsB += 1;
    }
  }

  const games = winsA + draws + winsB;
  const scorePctA = games > 0 ? round1(((winsA + 0.5 * draws) / games) * 100) : 50;
  return { games, winsA, draws, winsB, scorePctA };
}

function buildOpeningClashes(
  statsA: ChessAggregateStats,
  statsB: ChessAggregateStats
): OpeningClash[] {
  const byFamily = (stats: ChessAggregateStats, color: 'white' | 'black') => {
    const map = new Map<string, { eco: string; openingName: string; games: number; wins: number }>();
    for (const o of stats.topOpenings) {
      if (o.color !== color) continue;
      const name = normalizeOpeningText(o.openingName);
      const key = `${o.eco}|${name.toLowerCase()}`;
      const existing = map.get(key);
      if (existing) {
        existing.games += o.games;
        existing.wins += o.wins;
      } else {
        map.set(key, { eco: o.eco, openingName: name, games: o.games, wins: o.wins });
      }
    }
    return map;
  };

  const clashes: OpeningClash[] = [];
  const pairs: readonly ['white' | 'black', 'white' | 'black', OpeningClash['sideMatchup']][] = [
    ['white', 'black', 'a-white-vs-b-black'],
    ['black', 'white', 'b-white-vs-a-black'],
  ];

  for (const [colorA, colorB, sideMatchup] of pairs) {
    const mapA = byFamily(statsA, colorA);
    const mapB = byFamily(statsB, colorB);
    for (const [key, entryA] of mapA.entries()) {
      const entryB = mapB.get(key);
      if (!entryB) continue;
      clashes.push({
        key: `${sideMatchup}|${key}`,
        eco: entryA.eco,
        openingName: entryA.openingName,
        sideMatchup,
        gamesA: entryA.games,
        gamesB: entryB.games,
        winRateA: round1((entryA.wins / Math.max(1, entryA.games)) * 100),
        winRateB: round1((entryB.wins / Math.max(1, entryB.games)) * 100),
        combinedGames: entryA.games + entryB.games,
      });
    }
  }

  return clashes.sort((a, b) => b.combinedGames - a.combinedGames).slice(0, 6);
}

export function predictChessMatchup(
  allGames: readonly ChessGameRecord[],
  playerA: string,
  playerB: string,
  opts?: { timeClass?: string | null }
): ChessMatchupPrediction {
  const timeClass = opts?.timeClass ?? null;
  const byTime = (list: ChessGameRecord[]) =>
    timeClass
      ? list.filter((g) => (g.timeClass ?? '').toLowerCase() === timeClass.toLowerCase())
      : list;

  const allGamesA = filterGamesByPlayer(allGames, playerA);
  const allGamesB = filterGamesByPlayer(allGames, playerB);
  const stratumCounts = computeStratumCounts(allGamesA, allGamesB);
  const confoundedStrataWarning = computeConfoundedStrataWarning(stratumCounts, playerA, playerB, timeClass);

  const gamesA = byTime(allGamesA);
  const gamesB = byTime(allGamesB);

  const profileA = computePlayerRatingProfile(gamesA, playerA);
  const profileB = computePlayerRatingProfile(gamesB, playerB);
  const h2h = computeHeadToHead(allGames, playerA, playerB, timeClass);
  const openingClashes = buildOpeningClashes(profileA.stats, profileB.stats);

  const zeroA = profileA.stats.totalGames === 0;
  const zeroB = profileB.stats.totalGames === 0;
  if (zeroA || zeroB) {
    const z: WdlProbabilities = { winA: 0, draw: 0, winB: 0 };
    return {
      playerA, playerB, timeClass, predictable: false,
      unpredictableReason: buildUnpredictableReason(playerA, playerB, zeroA, zeroB, timeClass),
      confoundedStrataWarning, stratumCounts, profileA, profileB,
      symmetric: z, aAsWhite: z, bAsWhite: z,
      expectedScoreOutOf10: { a: 0, b: 0 }, uncertaintyMarginPct: 0,
      h2h, openingClashes, crossPlatformWarning: null,
    };
  }

  const combinedGames = profileA.stats.totalGames + profileB.stats.totalGames;
  const combinedDraws = profileA.stats.draws + profileB.stats.draws;
  const shrunkDrawRate =
    (combinedDraws + PRIOR_DRAW_RATE * PRIOR_DRAW_WEIGHT) /
    (combinedGames + PRIOR_DRAW_WEIGHT);

  const adjAWhite = computeColorEloAdjustment(profileA.stats, 'white');
  const adjBBlack = computeColorEloAdjustment(profileB.stats, 'black');
  const adjBWhite = computeColorEloAdjustment(profileB.stats, 'white');
  const adjABlack = computeColorEloAdjustment(profileA.stats, 'black');

  const eAAsWhite = eloExpectedScore(
    profileA.effectiveRating + WHITE_ELO_ADVANTAGE + adjAWhite,
    profileB.effectiveRating + adjBBlack
  );
  const eBAsWhite = eloExpectedScore(
    profileA.effectiveRating - WHITE_ELO_ADVANTAGE + adjABlack,
    profileB.effectiveRating + adjBWhite
  );

  const aAsWhite = davidsonWdl(eAAsWhite, shrunkDrawRate);
  const bAsWhite = davidsonWdl(eBAsWhite, shrunkDrawRate);

  const rawSymmetricScore = (eAAsWhite + eBAsWhite) / 2;
  const h2hScorePoints = h2h.winsA + 0.5 * h2h.draws;
  const blendedScore =
    h2h.games > 0
      ? (rawSymmetricScore * H2H_PRIOR_STRENGTH + h2hScorePoints) /
        (H2H_PRIOR_STRENGTH + h2h.games)
      : rawSymmetricScore;

  const symmetric = davidsonWdl(blendedScore, shrunkDrawRate);
  const expectedA10 = round1(clamp(blendedScore * 10, 0, 10));
  const expectedScoreOutOf10 = { a: expectedA10, b: round1(10 - expectedA10) };

  // Propagate rating uncertainty through the Elo logistic slope (95% CI half-width)
  const combinedSigma = Math.sqrt(profileA.ratingSigma ** 2 + profileB.ratingSigma ** 2);
  const logisticDerivative = ELO_LOGISTIC_SLOPE * blendedScore * (1 - blendedScore);
  const uncertaintyMarginPct = round1(
    clamp(1.96 * logisticDerivative * combinedSigma * 100, 1.5, 32)
  );

  const srcA = profileA.dominantSource;
  const srcB = profileB.dominantSource;
  const crossPlatformWarning =
    (srcA === 'chesscom' && srcB === 'lichess') ||
    (srcA === 'lichess' && srcB === 'chesscom')
      ? 'Cross-platform comparison: Chess.com and Lichess ratings use different pools and scales, so treat the predicted odds as directional.'
      : null;

  return {
    playerA,
    playerB,
    timeClass,
    predictable: true,
    unpredictableReason: null,
    confoundedStrataWarning,
    stratumCounts,
    profileA,
    profileB,
    symmetric,
    aAsWhite,
    bAsWhite,
    expectedScoreOutOf10,
    uncertaintyMarginPct,
    h2h,
    openingClashes,
    crossPlatformWarning,
  };
}

export function buildMatchupCoachingMessages(
  prediction: ChessMatchupPrediction
): LocalChatMessage[] {
  if (!prediction.predictable) {
    return [
      { role: 'system', content: 'You are a pragmatic chess second. Be honest when there is insufficient data in the selected time control and do not invent odds or games.' },
      { role: 'user', content: prediction.unpredictableReason ?? `Insufficient data to scout ${prediction.playerA} vs ${prediction.playerB} in this stratum.` },
    ];
  }
  const { profileA, profileB, symmetric, h2h, openingClashes } = prediction;
  const clashSummary =
    openingClashes.length > 0
      ? openingClashes
          .slice(0, 4)
          .map(
            (c) =>
              `${c.eco} ${c.openingName} (${c.sideMatchup === 'a-white-vs-b-black' ? `${prediction.playerA} W vs ${prediction.playerB} B` : `${prediction.playerB} W vs ${prediction.playerA} B`}): ${prediction.playerA} ${c.winRateA}% (${c.gamesA}g) vs ${prediction.playerB} ${c.winRateB}% (${c.gamesB}g)`
          )
          .join('; ')
      : 'no shared opening clashes yet';

  const systemPrompt = [
    'You are a pragmatic chess second preparing a concise pre-match scouting report.',
    'Rules:',
    '- Output exactly 3 crisp bullet points grounded strictly in the provided stats.',
    '- Do not invent games, ratings, or opening results not listed.',
    '- Highlight concrete edges (rating/color splits, clock discipline, and shared opening clashes).',
  ].join('\n');

  const userLines = [
    `Matchup: ${prediction.playerA} (${profileA.effectiveRating} ±${profileA.ratingSigma}, ${profileA.stats.totalGames}g) vs ${prediction.playerB} (${profileB.effectiveRating} ±${profileB.ratingSigma}, ${profileB.stats.totalGames}g)${prediction.timeClass ? ` [${prediction.timeClass}]` : ''}.`,
    `Elo-Davidson odds: ${prediction.playerA} ${symmetric.winA}% / Draw ${symmetric.draw}% / ${prediction.playerB} ${symmetric.winB}% (±${prediction.uncertaintyMarginPct}% CI).`,
    `10-game projection: ${prediction.expectedScoreOutOf10.a.toFixed(1)} - ${prediction.expectedScoreOutOf10.b.toFixed(1)}.`,
    `Color splits: ${prediction.playerA} W ${profileA.stats.white.winRatePct}% / B ${profileA.stats.black.winRatePct}%; ${prediction.playerB} W ${profileB.stats.white.winRatePct}% / B ${profileB.stats.black.winRatePct}%.`,
    `Clock pressure: ${prediction.playerA} timeout loss ${profileA.stats.clockStats.timeoutLossRatePct}% (${profileA.stats.clockStats.lowClockGames} low-clock g); ${prediction.playerB} timeout loss ${profileB.stats.clockStats.timeoutLossRatePct}% (${profileB.stats.clockStats.lowClockGames} low-clock g).`,
    h2h.games > 0
      ? `Direct H2H: ${h2h.games}g (${prediction.playerA} ${h2h.winsA}W / ${h2h.draws}D / ${h2h.winsB}L).`
      : 'Direct H2H: 0 games.',
    `Shared opening clashes: ${clashSummary}.`,
    `Give a 3-bullet match plan for ${prediction.playerA} facing ${prediction.playerB}.`,
  ];

  return [
    { role: 'system', content: systemPrompt },
    { role: 'user', content: userLines.join('\n') },
  ];
}
