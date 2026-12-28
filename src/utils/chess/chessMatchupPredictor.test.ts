import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  buildMatchupCoachingMessages,
  computePlayerRatingProfile,
  predictChessMatchup,
} from './chessMatchupPredictor.ts';
import type { ChessGameRecord } from './chessTypes.ts';

function makeGame(overrides: Partial<ChessGameRecord>): ChessGameRecord {
  const userColor = overrides.userColor ?? 'white';
  const result = overrides.result ?? 'win';
  return {
    id: overrides.id ?? `g-${Math.random().toString(36).slice(2)}`,
    source: overrides.source ?? 'chesscom',
    playedAt: overrides.playedAt ?? 1700000000,
    dateLabel: overrides.dateLabel ?? '2024.01.01',
    timeClass: overrides.timeClass ?? 'blitz',
    userColor,
    whiteName: overrides.whiteName ?? (userColor === 'white' ? 'Alice' : 'Opp'),
    whiteRating: 'whiteRating' in overrides ? overrides.whiteRating : 1500,
    blackName: overrides.blackName ?? (userColor === 'black' ? 'Alice' : 'Opp'),
    blackRating: 'blackRating' in overrides ? overrides.blackRating : 1500,
    result,
    pgnResult:
      overrides.pgnResult ??
      (result === 'draw'
        ? '1/2-1/2'
        : (result === 'win') === (userColor === 'white')
          ? '1-0'
          : '0-1'),
    eco: overrides.eco ?? 'C50',
    openingName: overrides.openingName ?? 'Italian Game',
    terminationRaw: overrides.terminationRaw ?? 'won by resignation',
    terminationKind: overrides.terminationKind ?? 'resignation',
    moveCount: overrides.moveCount ?? 30,
    sans: overrides.sans ?? [],
    clocksSec: overrides.clocksSec ?? [120, 60],
    evalsCp: overrides.evalsCp ?? [],
    lowClockHit: overrides.lowClockHit ?? false,
    pgn: overrides.pgn ?? '',
  };
}

describe('chessMatchupPredictor', () => {
  it('computes rating profile with default 1200 when unrated', () => {
    const games = [
      makeGame({
        id: 'u1',
        userColor: 'white',
        whiteName: 'UnratedPlayer',
        whiteRating: undefined,
        blackRating: undefined,
      }),
    ];
    const profile = computePlayerRatingProfile(games, 'UnratedPlayer');
    assert.equal(profile.hasRatings, false);
    assert.equal(profile.effectiveRating, 1200);
    assert.equal(profile.dominantSource, 'chesscom');
  });

  it('guarantees W/D/L probabilities sum to 100.0 and favors higher-rated player', () => {
    const games = [
      ...Array.from({ length: 12 }, (_, i) =>
        makeGame({
          id: `a-${i}`,
          playedAt: 1700000000 + i * 100,
          userColor: i % 2 === 0 ? 'white' : 'black',
          whiteName: i % 2 === 0 ? 'Alice' : 'Pool',
          blackName: i % 2 === 0 ? 'Pool' : 'Alice',
          whiteRating: i % 2 === 0 ? 1800 : 1750,
          blackRating: i % 2 === 0 ? 1750 : 1800,
          result: i % 5 === 0 ? 'draw' : 'win',
        })
      ),
      ...Array.from({ length: 12 }, (_, i) =>
        makeGame({
          id: `b-${i}`,
          playedAt: 1700000000 + i * 100,
          userColor: i % 2 === 0 ? 'white' : 'black',
          whiteName: i % 2 === 0 ? 'Bob' : 'Pool',
          blackName: i % 2 === 0 ? 'Pool' : 'Bob',
          whiteRating: i % 2 === 0 ? 1500 : 1500,
          blackRating: i % 2 === 0 ? 1500 : 1500,
          result: i % 2 === 0 ? 'win' : 'loss',
        })
      ),
    ];

    const pred = predictChessMatchup(games, 'Alice', 'Bob');
    const symSum = Math.round((pred.symmetric.winA + pred.symmetric.draw + pred.symmetric.winB) * 10) / 10;
    const wSum = Math.round((pred.aAsWhite.winA + pred.aAsWhite.draw + pred.aAsWhite.winB) * 10) / 10;
    const bSum = Math.round((pred.bAsWhite.winA + pred.bAsWhite.draw + pred.bAsWhite.winB) * 10) / 10;

    assert.equal(symSum, 100);
    assert.equal(wSum, 100);
    assert.equal(bSum, 100);
    assert.ok(pred.symmetric.winA > pred.symmetric.winB);
    assert.ok(pred.expectedScoreOutOf10.a > pred.expectedScoreOutOf10.b);
    assert.equal(
      Math.round((pred.expectedScoreOutOf10.a + pred.expectedScoreOutOf10.b) * 10) / 10,
      10
    );
  });

  it('applies White first-move advantage (aAsWhite.winA > bAsWhite.winA)', () => {
    const games = [
      makeGame({ id: 'a1', userColor: 'white', whiteName: 'Alice', whiteRating: 1600, blackName: 'Pool' }),
      makeGame({ id: 'b1', userColor: 'white', whiteName: 'Bob', whiteRating: 1600, blackName: 'Pool' }),
    ];
    const pred = predictChessMatchup(games, 'Alice', 'Bob');
    assert.ok(pred.aAsWhite.winA > pred.bAsWhite.winA);
  });

  it('shifts symmetric odds via Bayesian H2H blend when direct games exist', () => {
    const baseGames = [
      makeGame({ id: 'a1', userColor: 'white', whiteName: 'Alice', whiteRating: 1600, blackName: 'Pool' }),
      makeGame({ id: 'b1', userColor: 'white', whiteName: 'Bob', whiteRating: 1600, blackName: 'Pool' }),
    ];
    const h2hGames = Array.from({ length: 6 }, (_, i) =>
      makeGame({
        id: `h2h-${i}`,
        playedAt: 1700010000 + i * 60,
        userColor: 'white',
        whiteName: 'Alice',
        blackName: 'Bob',
        whiteRating: 1600,
        blackRating: 1600,
        result: 'win',
        pgnResult: '1-0',
      })
    );
    const baseline = predictChessMatchup(baseGames, 'Alice', 'Bob');
    const withH2h = predictChessMatchup([...baseGames, ...h2hGames], 'Alice', 'Bob');

    assert.equal(withH2h.h2h.games, 6);
    assert.equal(withH2h.h2h.winsA, 6);
    assert.ok(withH2h.symmetric.winA > baseline.symmetric.winA);
  });

  it('produces smaller uncertainty margin with larger consistent sample size', () => {
    const small = [
      makeGame({ id: 's1', whiteName: 'Alice', whiteRating: 1200, blackName: 'P1' }),
      makeGame({ id: 's2', whiteName: 'Alice', whiteRating: 1800, blackName: 'P2' }),
      makeGame({ id: 's3', whiteName: 'Bob', whiteRating: 1500, blackName: 'P3' }),
    ];
    const large = [
      ...Array.from({ length: 30 }, (_, i) =>
        makeGame({ id: `la-${i}`, whiteName: 'Alice', whiteRating: 1500 + (i % 2) * 10, blackName: 'P1' })
      ),
      ...Array.from({ length: 30 }, (_, i) =>
        makeGame({ id: `lb-${i}`, whiteName: 'Bob', whiteRating: 1500 + (i % 2) * 10, blackName: 'P2' })
      ),
    ];

    const predSmall = predictChessMatchup(small, 'Alice', 'Bob');
    const predLarge = predictChessMatchup(large, 'Alice', 'Bob');
    assert.ok(predLarge.uncertaintyMarginPct < predSmall.uncertaintyMarginPct);
  });

  it('warns on cross-platform Chess.com vs Lichess comparisons and detects opening clashes', () => {
    const games = [
      makeGame({
        id: 'c1',
        source: 'chesscom',
        userColor: 'white',
        whiteName: 'Alice',
        blackName: 'Pool1',
        eco: 'B20',
        openingName: 'Sicilian Defense',
        result: 'win',
      }),
      makeGame({
        id: 'l1',
        source: 'lichess',
        userColor: 'black',
        whiteName: 'Pool2',
        blackName: 'Bob',
        eco: 'B20',
        openingName: 'Sicilian Defense',
        result: 'loss',
      }),
    ];

    const pred = predictChessMatchup(games, 'Alice', 'Bob');
    assert.ok(pred.crossPlatformWarning !== null);
    assert.equal(pred.openingClashes.length, 1);
    assert.equal(pred.openingClashes[0].eco, 'B20');
    assert.equal(pred.openingClashes[0].sideMatchup, 'a-white-vs-b-black');

    const msgs = buildMatchupCoachingMessages(pred);
    assert.equal(msgs.length, 2);
    assert.equal(msgs[0].role, 'system');
    assert.equal(msgs[1].role, 'user');
    assert.equal(typeof msgs[1].content, 'string');
    assert.ok(String(msgs[1].content).includes('Sicilian Defense'));
  });

  it('refuses to predict when either player has N = 0 games in selected timeClass', () => {
    const games = [
      makeGame({
        id: 'r1',
        timeClass: 'rapid',
        userColor: 'white',
        whiteName: 'Alice',
        whiteRating: 1600,
        blackName: 'Pool',
      }),
      makeGame({
        id: 'b1',
        timeClass: 'blitz',
        userColor: 'white',
        whiteName: 'Bob',
        whiteRating: 1500,
        blackName: 'Pool',
      }),
    ];

    const pred = predictChessMatchup(games, 'Alice', 'Bob', { timeClass: 'rapid' });
    assert.equal(pred.predictable, false);
    assert.ok(pred.unpredictableReason !== null);
    assert.ok(pred.unpredictableReason.includes('Bob'));
    assert.equal(pred.symmetric.winA, 0);
    assert.equal(pred.symmetric.draw, 0);
    assert.equal(pred.symmetric.winB, 0);
    assert.equal(pred.expectedScoreOutOf10.a, 0);
    assert.equal(pred.expectedScoreOutOf10.b, 0);

    const msgs = buildMatchupCoachingMessages(pred);
    assert.equal(msgs.length, 2);
    assert.ok(String(msgs[1].content).includes('Bob'));
  });

  it('flags confounded time controls (Simpson\'s paradox) when strata are disjoint under All', () => {
    const games = [
      makeGame({ id: 'r1', timeClass: 'rapid', whiteName: 'Alice', blackName: 'Pool' }),
      makeGame({ id: 'b1', timeClass: 'blitz', whiteName: 'Bob', blackName: 'Pool' }),
    ];

    const pred = predictChessMatchup(games, 'Alice', 'Bob');
    assert.ok(pred.confoundedStrataWarning !== null);
    assert.ok(pred.confoundedStrataWarning.includes("Simpson's paradox"));
    assert.ok(pred.confoundedStrataWarning.includes('Rapid'));
    assert.ok(pred.confoundedStrataWarning.includes('Blitz'));
    assert.deepEqual(pred.stratumCounts, [
      { timeClass: 'blitz', countA: 0, countB: 1 },
      { timeClass: 'rapid', countA: 1, countB: 0 },
    ]);
  });

  it('does not flag confounded strata when both players overlap in the same time control', () => {
    const games = [
      makeGame({ id: 'r1', timeClass: 'rapid', whiteName: 'Alice', blackName: 'Pool' }),
      makeGame({ id: 'r2', timeClass: 'rapid', whiteName: 'Bob', blackName: 'Pool' }),
    ];

    const pred = predictChessMatchup(games, 'Alice', 'Bob');
    assert.equal(pred.confoundedStrataWarning, null);
    assert.deepEqual(pred.stratumCounts, [
      { timeClass: 'rapid', countA: 1, countB: 1 },
    ]);
  });
});
