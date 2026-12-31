import assert from 'node:assert/strict';
import test from 'node:test';
import { computeChessGoalPrediction, formatGoalPredictionSummary } from './chessGoalPrediction.ts';
import type { ChessTrainingGoal } from './chessGoals.ts';
import type { ChessGameRecord } from './chessTypes.ts';

function makeGame(
  index: number,
  rating: number,
  overrides?: Partial<ChessGameRecord>
): ChessGameRecord {
  return {
    id: `g-${index}`,
    source: 'lichess',
    playedAt: 1_700_000_000 + index * 86_400,
    dateLabel: '2026.01.01',
    timeClass: 'rapid',
    rated: true,
    userColor: 'white',
    whiteName: 'Hero',
    whiteRating: rating,
    blackName: 'Opponent',
    blackRating: rating,
    result: 'win',
    pgnResult: '1-0',
    eco: 'C50',
    openingName: 'Italian Game',
    terminationRaw: 'Normal',
    terminationKind: 'checkmate',
    moveCount: 30,
    sans: [],
    clocksSec: [],
    evalsCp: [],
    lowClockHit: false,
    pgn: '',
    ...overrides,
  };
}

const baseGoal: ChessTrainingGoal = {
  focus: 'climb-rating',
  targetRating: 1100,
  weeklyHours: 5,
  customNote: '',
};

test('refuses prediction when targetRating is null', () => {
  const games = Array.from({ length: 12 }, (_, i) => makeGame(i, 1000 + i * 2));
  const result = computeChessGoalPrediction({
    games,
    goal: { ...baseGoal, targetRating: null },
  });
  assert.equal(result.predictable, false);
  assert.equal(result.probabilityPct, null);
  assert.match(result.reason ?? '', /Target Rating/i);
});

test('refuses prediction when primary stratum has fewer than 8 rated games', () => {
  const games = Array.from({ length: 6 }, (_, i) => makeGame(i, 1000 + i * 3));
  const result = computeChessGoalPrediction({ games, goal: baseGoal });
  assert.equal(result.predictable, false);
  assert.equal(result.sampleGames, 6);
  assert.equal(result.stratum, 'rapid');
  assert.match(result.reason ?? '', /at least 8 rated games/i);
});

test('returns alreadyMet true and 100% when current rating >= targetRating', () => {
  const games = Array.from({ length: 10 }, (_, i) => makeGame(i, 1100 + i));
  const result = computeChessGoalPrediction({ games, goal: baseGoal });
  assert.equal(result.predictable, true);
  assert.equal(result.alreadyMet, true);
  assert.equal(result.probabilityPct, 100);
  assert.equal(result.estimatedWeeks, 0);
});

test('computes higher probability for positive drift than negative drift on identical current rating', () => {
  const posRatings = [980, 985, 988, 992, 995, 998, 1002, 1006, 1010, 1015];
  const negRatings = [1050, 1045, 1042, 1038, 1035, 1032, 1028, 1024, 1020, 1015];
  const posResult = computeChessGoalPrediction({
    games: posRatings.map((r, i) => makeGame(i, r)),
    goal: baseGoal,
  });
  const negResult = computeChessGoalPrediction({
    games: negRatings.map((r, i) => makeGame(i, r)),
    goal: baseGoal,
  });
  assert.equal(posResult.predictable, true);
  assert.equal(negResult.predictable, true);
  assert.ok((posResult.probabilityPct ?? 0) > (negResult.probabilityPct ?? 0));
  assert.ok((posResult.driftPerGame ?? 0) > 0);
  assert.ok((negResult.driftPerGame ?? 0) < 0);
  assert.equal(negResult.estimatedWeeks, null);
});

test('excludes >= 45 Elo gap jumps and isolates strata (does not pool blitz + rapid)', () => {
  const rapidGames = [1000, 1004, 1008, 1080, 1084, 1088, 1092, 1095].map((r, i) =>
    makeGame(i, r, { timeClass: 'rapid' })
  );
  const blitzGames = [1400, 1405, 1410, 1415].map((r, i) =>
    makeGame(100 + i, r, { timeClass: 'blitz' })
  );
  const result = computeChessGoalPrediction({
    games: [...rapidGames, ...blitzGames],
    goal: { ...baseGoal, targetRating: 1150 },
  });
  assert.equal(result.predictable, true);
  assert.equal(result.stratum, 'rapid');
  assert.equal(result.sampleGames, 8);
  assert.equal(result.currentRating, 1095);
  assert.equal(result.excludedGapJumps, 1);
  assert.ok((result.driftPerGame ?? 0) < 10);
});

test('formatGoalPredictionSummary formats predictable, already-met, and unpredictable cases', () => {
  const unpredictable = computeChessGoalPrediction({
    games: Array.from({ length: 4 }, (_, i) => makeGame(i, 1000 + i)),
    goal: baseGoal,
  });
  assert.match(formatGoalPredictionSummary(unpredictable) ?? '', /^Goal forecast: Need at least 8 rated games/i);

  const alreadyMet = computeChessGoalPrediction({
    games: Array.from({ length: 10 }, (_, i) => makeGame(i, 1110 + i)),
    goal: baseGoal,
  });
  assert.equal(
    formatGoalPredictionSummary(alreadyMet),
    'Goal forecast (rapid, n=10): Target rating 1100 already reached (currently 1119).'
  );

  const predictable = computeChessGoalPrediction({
    games: [980, 985, 988, 992, 995, 998, 1002, 1006, 1010, 1015].map((r, i) => makeGame(i, r)),
    goal: baseGoal,
  });
  const summary = formatGoalPredictionSummary(predictable) ?? '';
  assert.match(summary, /^Goal forecast \(12-week, rapid, n=10, low confidence\): \d+% chance to reach 1100 from 1015 \(\+85 Elo;/);
  assert.match(summary, /drift \+[\d.]+ Elo\/game, volatility ±[\d.]+, pace ~\d+ games\/wk\)\.$/);
});
