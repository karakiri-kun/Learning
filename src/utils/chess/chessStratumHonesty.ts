/**
 * Stratum Honesty & Common-Support helpers for Chess Matchup Prediction.
 * Guards against Zero-Sample Phantom Priors and Simpson's Paradox across time controls.
 */

import { auditTemporalContinuity, type TemporalContinuityReport } from '../temporalContinuity.ts';
import type { ChessGameRecord } from './chessTypes.ts';

export interface StratumCount {
  timeClass: string;
  countA: number;
  countB: number;
}

export function capitalizeLabel(value: string): string {
  return value ? value[0].toUpperCase() + value.slice(1) : value;
}

export function computeStratumCounts(
  allGamesA: readonly ChessGameRecord[],
  allGamesB: readonly ChessGameRecord[]
): StratumCount[] {
  const countsA = new Map<string, number>();
  const countsB = new Map<string, number>();
  const keys = new Set<string>();

  for (const g of allGamesA) {
    const tc = (g.timeClass ?? '').trim().toLowerCase();
    if (!tc) continue;
    keys.add(tc);
    countsA.set(tc, (countsA.get(tc) ?? 0) + 1);
  }
  for (const g of allGamesB) {
    const tc = (g.timeClass ?? '').trim().toLowerCase();
    if (!tc) continue;
    keys.add(tc);
    countsB.set(tc, (countsB.get(tc) ?? 0) + 1);
  }

  return Array.from(keys)
    .sort()
    .map((tc) => ({
      timeClass: tc,
      countA: countsA.get(tc) ?? 0,
      countB: countsB.get(tc) ?? 0,
    }));
}

export function computeConfoundedStrataWarning(
  stratumCounts: readonly StratumCount[],
  playerA: string,
  playerB: string,
  timeClass: string | null
): string | null {
  if (timeClass !== null) return null;
  const totalA = stratumCounts.reduce((acc, s) => acc + s.countA, 0);
  const totalB = stratumCounts.reduce((acc, s) => acc + s.countB, 0);
  if (totalA < 1 || totalB < 1) return null;

  let overlap = 0;
  let topA = stratumCounts[0];
  let topB = stratumCounts[0];
  for (const s of stratumCounts) {
    overlap += Math.min(s.countA / totalA, s.countB / totalB);
    if (s.countA > topA.countA) topA = s;
    if (s.countB > topB.countB) topB = s;
  }

  if (overlap < 0.25) {
    return `Confounded time controls (Simpson's paradox): ${playerA} plays mostly ${capitalizeLabel(topA.timeClass)} while ${playerB} plays mostly ${capitalizeLabel(topB.timeClass)}. Rating pools differ across time controls, so pooled "All" odds are approximate.`;
  }
  return null;
}

export function buildUnpredictableReason(
  playerA: string,
  playerB: string,
  zeroA: boolean,
  zeroB: boolean,
  timeClass: string | null
): string {
  const label = timeClass ? capitalizeLabel(timeClass) : 'selected';
  if (zeroA && zeroB) {
    return `Neither ${playerA} nor ${playerB} has any ${label} games — cannot predict a ${label} matchup.`;
  }
  return zeroA
    ? `${playerA} has 0 ${label} games — cannot predict a ${label} matchup.`
    : `${playerB} has 0 ${label} games — cannot predict a ${label} matchup.`;
}

export function auditChessGameContinuity(
  games: readonly ChessGameRecord[]
): TemporalContinuityReport {
  return auditTemporalContinuity(
    games.map((g) => ({
      timestampSec: g.playedAt,
      stratum: g.timeClass || 'all',
      metric: g.rated !== false ? (g.userColor === 'white' ? g.whiteRating : g.blackRating) : null,
      dateLabel: g.dateLabel,
    })),
    { maxSingleStepDelta: 45, maxGapDays: 21, metricUnit: 'Elo' }
  );
}
