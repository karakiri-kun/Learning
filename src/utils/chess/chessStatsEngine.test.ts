import assert from 'node:assert/strict';
import test from 'node:test';
import { computeChessStats } from './chessStatsEngine.ts';
import type { ChessGameRecord } from './chessTypes.ts';

function makeGame(overrides: Partial<ChessGameRecord>): ChessGameRecord {
  return {
    id: overrides.id ?? 'g1',
    source: 'chesscom',
    playedAt: 1768000000,
    dateLabel: '2026.01.10',
    userColor: 'white',
    whiteName: 'alice',
    blackName: 'bob',
    result: 'win',
    pgnResult: '1-0',
    eco: 'C50',
    openingName: 'Italian Game',
    terminationRaw: 'checkmate',
    terminationKind: 'checkmate',
    moveCount: 20,
    sans: [],
    clocksSec: [300, 120],
    evalsCp: [],
    lowClockHit: false,
    pgn: '',
    ...overrides,
  };
}

test('computeChessStats calculates W/D/L, color split, openings, and clock pressure', () => {
  const stats = computeChessStats([
    makeGame({ id: '1', userColor: 'white', result: 'win', eco: 'C50', openingName: 'Italian Game', terminationKind: 'checkmate', clocksSec: [300, 20], lowClockHit: true }),
    makeGame({ id: '2', userColor: 'white', result: 'loss', eco: 'C50', openingName: 'Italian Game', terminationKind: 'timeout', clocksSec: [300, 0], lowClockHit: true }),
    makeGame({ id: '3', userColor: 'black', result: 'draw', eco: 'B01', openingName: 'Scandinavian Defense', terminationKind: 'draw', clocksSec: [] }),
  ]);

  assert.equal(stats.totalGames, 3);
  assert.equal(stats.wins, 1);
  assert.equal(stats.losses, 1);
  assert.equal(stats.draws, 1);
  assert.equal(stats.white.games, 2);
  assert.equal(stats.white.winRatePct, 50);
  assert.equal(stats.black.games, 1);
  assert.equal(stats.black.draws, 1);
  assert.equal(stats.terminations.checkmate, 1);
  assert.equal(stats.terminations.timeout, 1);
  assert.equal(stats.clockStats.gamesWithClock, 2);
  assert.equal(stats.clockStats.timeoutLosses, 1);
  assert.equal(stats.clockStats.timeoutLossRatePct, 100);
  assert.equal(stats.clockStats.lowClockGames, 2);
  assert.equal(stats.topOpenings[0].eco, 'C50');
  assert.equal(stats.topOpenings[0].games, 2);
});
