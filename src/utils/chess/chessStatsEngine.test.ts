import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeChessStats,
  extractDistinctChessPlayers,
  filterGamesByPlayer,
  resolveComparativeTone,
  resolveDefaultChessPlayerFilter,
  resolveMetricToneClass,
} from './chessStatsEngine.ts';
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

test('extractDistinctChessPlayers deduplicates case-insensitively and sorts by game count', () => {
  const games = [
    makeGame({ id: '1', userColor: 'white', whiteName: 'Hikaru', blackName: 'opp1' }),
    makeGame({ id: '2', userColor: 'black', whiteName: 'opp2', blackName: 'hikaru' }),
    makeGame({ id: '3', userColor: 'white', whiteName: 'alice', blackName: 'bob' }),
    makeGame({ id: '4', userColor: 'white', whiteName: 'Hikaru', blackName: 'opp3' }),
  ];
  assert.deepEqual(extractDistinctChessPlayers(games), ['Hikaru', 'alice']);
});

test('filterGamesByPlayer returns all games when null or filters case-insensitively by tracked user', () => {
  const games = [
    makeGame({ id: '1', userColor: 'white', whiteName: 'Hikaru', blackName: 'alice' }),
    makeGame({ id: '2', userColor: 'black', whiteName: 'opp', blackName: 'hikaru' }),
    makeGame({ id: '3', userColor: 'white', whiteName: 'alice', blackName: 'Hikaru' }),
  ];
  assert.equal(filterGamesByPlayer(games, null).length, 3);
  assert.deepEqual(
    filterGamesByPlayer(games, 'HIKARU').map((g) => g.id),
    ['1', '2']
  );
  assert.deepEqual(
    filterGamesByPlayer(games, 'alice').map((g) => g.id),
    ['3']
  );
});

test('resolveMetricToneClass derives semantic tone from value and polarity', () => {
  assert.equal(resolveMetricToneClass(0, 'lower-is-better'), 'text-tone-ok');
  assert.equal(resolveMetricToneClass(12, 'lower-is-better'), 'text-tone-warn');
  assert.equal(resolveMetricToneClass(25, 'lower-is-better'), 'text-tone-error');

  assert.equal(resolveMetricToneClass(60, 'higher-is-better'), 'text-tone-ok');
  assert.equal(resolveMetricToneClass(48, 'higher-is-better'), 'text-ink-primary');
  assert.equal(resolveMetricToneClass(30, 'higher-is-better'), 'text-tone-warn');
});

test('resolveComparativeTone highlights strictly better row leader and keeps ties/neutral flat', () => {
  assert.deepEqual(resolveComparativeTone(52, 44, 'higher-is-better'), {
    toneA: 'text-tone-ok',
    toneB: 'text-ink-primary',
  });
  assert.deepEqual(resolveComparativeTone(786, 1008, 'higher-is-better'), {
    toneA: 'text-ink-primary',
    toneB: 'text-tone-ok',
  });
  assert.deepEqual(resolveComparativeTone(2, 10, 'lower-is-better'), {
    toneA: 'text-tone-ok',
    toneB: 'text-ink-primary',
  });
  assert.deepEqual(resolveComparativeTone(10, 2, 'lower-is-better'), {
    toneA: 'text-ink-primary',
    toneB: 'text-tone-ok',
  });
  assert.deepEqual(resolveComparativeTone(0, 0, 'lower-is-better'), {
    toneA: 'text-ink-primary',
    toneB: 'text-ink-primary',
  });
  assert.deepEqual(resolveComparativeTone(50, 25, 'neutral'), {
    toneA: 'text-ink-primary',
    toneB: 'text-ink-primary',
  });
  assert.deepEqual(resolveComparativeTone(Number.NaN, 10, 'higher-is-better'), {
    toneA: 'text-ink-primary',
    toneB: 'text-ink-primary',
  });
});

test('resolveDefaultChessPlayerFilter matches case-insensitively and falls back to null', () => {
  assert.equal(resolveDefaultChessPlayerFilter(['Hikaru', 'Alice'], 'alice'), 'Alice');
  assert.equal(resolveDefaultChessPlayerFilter(['Hikaru', 'Alice'], '  HIKARU '), 'Hikaru');
  assert.equal(resolveDefaultChessPlayerFilter(['Hikaru', 'Alice'], 'bob'), null);
  assert.equal(resolveDefaultChessPlayerFilter(['Hikaru', 'Alice'], null), null);
  assert.equal(resolveDefaultChessPlayerFilter(['Hikaru', 'Alice'], '   '), null);
  assert.equal(resolveDefaultChessPlayerFilter([], 'alice'), null);
});

test('computeChessStats populates sampleLineSans from game.sans', () => {
  const stats = computeChessStats([
    makeGame({
      id: '1',
      eco: 'D20',
      openingName: "Queen's Gambit Accepted",
      sans: ['d4', 'd5', 'c4', 'dxc4', 'e4', 'e5'],
    }),
    makeGame({
      id: '2',
      eco: 'D20',
      openingName: "Queen's Gambit Accepted",
      sans: ['d4', 'd5', 'c4', 'dxc4', 'Nf3', 'Nf6'],
    }),
  ]);
  assert.deepEqual(stats.topOpenings[0].sampleLineSans, ['d4', 'd5', 'c4', 'dxc4']);
});
