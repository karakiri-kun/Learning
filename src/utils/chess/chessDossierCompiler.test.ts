import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildDeterministicDossierPlan,
  buildDossierProseMessages,
  compileValidatedDossierMarkdown,
  formatNumberedPvLine,
  validateLlmProseSlot,
} from './chessDossierCompiler.ts';
import { parseDossierDrills } from './chessDossierStore.ts';
import type { EngineVerifiedOpeningLine } from './chessDossierEngine.ts';
import type { ChessMoveTelemetry } from './chessMoveTelemetry.ts';
import type { ChessAggregateStats, ChessGameRecord } from './chessTypes.ts';
import { computeChessGoalPrediction } from './chessGoalPrediction.ts';

function makeStats(): ChessAggregateStats {
  return {
    totalGames: 50,
    wins: 20,
    draws: 5,
    losses: 25,
    winRatePct: 40,
    white: { games: 25, wins: 12, draws: 3, losses: 10, winRatePct: 48 },
    black: { games: 25, wins: 8, draws: 2, losses: 15, winRatePct: 32 },
    topOpenings: [
      {
        key: 'white:D20',
        eco: 'D20',
        openingName: "Queen's Gambit Accepted",
        color: 'white',
        games: 3,
        wins: 0,
        draws: 0,
        losses: 3,
        winRatePct: 0,
        sampleLineSans: ['d4', 'd5', 'c4', 'dxc4'],
      },
      {
        key: 'black:B06',
        eco: 'B06',
        openingName: 'Modern Defense',
        color: 'black',
        games: 10,
        wins: 3,
        draws: 1,
        losses: 6,
        winRatePct: 30,
        sampleLineSans: ['e4', 'g6', 'd4', 'Bg7'],
      },
    ],
    terminations: { checkmate: 5, resignation: 18, timeout: 2, draw: 5, other: 0 },
    clockStats: { gamesWithClock: 50, timeoutLosses: 2, timeoutLossRatePct: 4, lowClockGames: 4 },
  };
}

function makeTelemetry(): ChessMoveTelemetry {
  return {
    gamesScanned: 50,
    lossPhases: { opening: 4, middlegame: 16, endgame: 5 },
    avgLossMoves: 28,
    avgWinMoves: 34,
    castling: {
      castledGames: 30,
      castledWinRatePct: 50,
      uncastledGames: 20,
      uncastledWinRatePct: 25,
      uncastledLosses: 14,
      avgCastleMove: 9,
    },
    blunderCounts: {
      total: 54,
      hangingPieces: 47,
      mateInOne: 3,
      opening: 6,
      middlegame: 40,
      endgame: 8,
      lowClock: 5,
    },
    topBlunders: [
      {
        kind: 'hanging_piece',
        gameId: 'g1',
        openingName: 'Modern Defense',
        eco: 'B06',
        userColor: 'black',
        moveNumber: 14,
        playedMoveSan: 'Qh4',
        punishmentSan: 'Nxh4',
        materialLost: 9,
        phase: 'opening',
      },
    ],
  };
}

function makeEngineLines(): EngineVerifiedOpeningLine[] {
  return [
    {
      color: 'white',
      eco: 'D20',
      openingName: "Queen's Gambit Accepted",
      games: 3,
      sideTotal: 25,
      colorSharePct: 12,
      winRatePct: 0,
      losses: 3,
      playedLine: '1. d4 d5 2. c4 dxc4',
      playedSans: ['d4', 'd5', 'c4', 'dxc4'],
      engineBestMoveSan: 'Nf3',
      enginePvSan: ['Nf3', 'Nf6', 'e3'],
      evalLabel: '+0.4',
    },
    {
      color: 'black',
      eco: 'B06',
      openingName: 'Modern Defense',
      games: 10,
      sideTotal: 25,
      colorSharePct: 40,
      winRatePct: 30,
      losses: 6,
      playedLine: '1. e4 g6 2. d4 Bg7',
      playedSans: ['e4', 'g6', 'd4', 'Bg7'],
      engineBestMoveSan: 'dxe5',
      enginePvSan: ['dxe5', 'Nc6'],
      evalLabel: '+1.6',
    },
  ];
}

test('exact weekly budget math holds across 2h, 5h, and 10h budgets', () => {
  const stats = makeStats();
  const telemetry = makeTelemetry();
  for (const weeklyHours of [2, 5, 10] as const) {
    const plan = buildDeterministicDossierPlan({
      stats,
      moveTelemetry: telemetry,
      engineLines: makeEngineLines(),
      goal: { focus: 'climb-rating', targetRating: 1500, weeklyHours, customNote: '' },
    });
    assert.equal(plan.totalDrillMinutes + plan.remainingMinutes, plan.budgetMinutes);
    assert.equal(plan.budgetMinutes, weeklyHours * 60);
    assert.ok(plan.totalDrillMinutes <= plan.budgetMinutes);
  }
});

test('macro-before-micro places Piece Safety (47/54 = 87%) as Drill #1, never QGA', () => {
  const plan = buildDeterministicDossierPlan({
    stats: makeStats(),
    moveTelemetry: makeTelemetry(),
    engineLines: makeEngineLines(),
    goal: { focus: 'tactics-blunders', targetRating: null, weeklyHours: 10, customNote: '' },
  });
  assert.match(plan.drills[0].title, /Piece Safety/i);
  assert.match(plan.drills[0].rationale, /47\/54 = 87%/);
  assert.doesNotMatch(plan.drills[0].title, /Queen's Gambit|QGA/i);
});

test('hard validator rejects hallucinated SAN moves, percentages, and post-move wording', () => {
  const allowedMoves = new Set(['d4', 'd5', 'c4', 'dxc4']);
  const allowedPcts = new Set([40, 48, 32]);
  const fallback = 'Fallback safe coaching note.';

  assert.equal(validateLlmProseSlot('Play 2. c4 and 3. Nc3 early.', allowedMoves, allowedPcts, fallback), fallback);
  assert.equal(validateLlmProseSlot('Prepare for 3. Bc4 and 4. Ng5.', allowedMoves, allowedPcts, fallback), fallback);
  assert.equal(validateLlmProseSlot('You lose 72% of your games.', allowedMoves, allowedPcts, fallback), fallback);
  assert.equal(validateLlmProseSlot('Do a post-move blunder check.', allowedMoves, allowedPcts, fallback), fallback);
  assert.equal(
    validateLlmProseSlot('Stay patient and scan incoming threats before moving.', allowedMoves, allowedPcts, fallback),
    'Stay patient and scan incoming threats before moving.'
  );
});

test('compiled Markdown includes Lozza engine continuation and rejects bad LLM JSON slots', () => {
  const plan = buildDeterministicDossierPlan({
    stats: makeStats(),
    moveTelemetry: makeTelemetry(),
    engineLines: makeEngineLines(),
    goal: { focus: 'climb-rating', targetRating: 1600, weeklyHours: 10, customNote: '' },
  });
  const badLlm = JSON.stringify({
    executiveTone: 'Win 72% of games by playing 3. Bc4 and 4. Ng5!',
    drillTips: ['Use a post-move check.', 'Stay calm.', 'Prepare 3. Qh5.'],
  });
  const md = compileValidatedDossierMarkdown(plan, badLlm);

  assert.match(md, /Lozza engine continuation \(\+1\.6\): dxe5 Nc6/);
  assert.doesNotMatch(md, /72%/);
  assert.doesNotMatch(md, /Bc4|Ng5|Qh5/);
  assert.doesNotMatch(md, /post-move/i);
  assert.match(md, /Stay calm\./);
});

test('buildDossierProseMessages stays strictly under 3,000 characters', () => {
  const input = {
    stats: makeStats(),
    moveTelemetry: makeTelemetry(),
    engineLines: makeEngineLines(),
    goal: { focus: 'climb-rating' as const, targetRating: 1500, weeklyHours: 10 as const, customNote: 'Focus on rapid' },
  };
  const plan = buildDeterministicDossierPlan(input);
  const messages = buildDossierProseMessages(plan, input);
  const totalChars = messages.reduce((sum, m) => sum + m.content.length, 0);
  assert.ok(totalChars < 3000, `Expected < 3000 chars, got ${totalChars}`);
  const systemContent = typeof messages[0].content === 'string' ? messages[0].content : '';
  assert.match(systemContent, /monarch/i);
  assert.match(systemContent, /redundant/i);
});

test('Drill 1 separates hanging_piece from mate_in_one blunder examples', () => {
  const telemetry: ChessMoveTelemetry = {
    ...makeTelemetry(),
    topBlunders: [
      {
        kind: 'mate_in_one',
        gameId: 'g-mate',
        openingName: 'Modern Defense',
        eco: 'B06',
        userColor: 'black',
        moveNumber: 19,
        playedMoveSan: 'Kf8',
        punishmentSan: 'Bxd5#',
        materialLost: 0,
        phase: 'middlegame',
      },
      {
        kind: 'hanging_piece',
        gameId: 'g-hang',
        openingName: 'Modern Defense',
        eco: 'B06',
        userColor: 'black',
        moveNumber: 14,
        playedMoveSan: 'Qh4',
        punishmentSan: 'Nxh4',
        materialLost: 9,
        phase: 'middlegame',
      },
    ],
  };

  const plan = buildDeterministicDossierPlan({
    stats: makeStats(),
    moveTelemetry: telemetry,
    engineLines: makeEngineLines(),
    goal: { focus: 'tactics-blunders', targetRating: null, weeklyHours: 10, customNote: '' },
  });

  assert.match(plan.drills[0].rationale, /Example: move 14: Qh4 punished by Nxh4\./);
  assert.match(plan.drills[0].rationale, /Also allowed 3 mate-in-1 \(e\.g\., move 19: Kf8 -> Bxd5#\)\./);
});

test('formatNumberedPvLine adds exact move numbers for Black- and White-to-move PVs', () => {
  assert.equal(
    formatNumberedPvLine('rnbqkbnr/pppppppp/8/8/3PP3/8/PPP2PPP/RNBQKBNR b KQkq - 0 4', ['c5', 'd5', 'Nf6', 'Nc3']),
    '4...c5 5. d5 Nf6 6. Nc3'
  );
  assert.equal(
    formatNumberedPvLine('rnbqkbnr/pppppppp/8/8/3PP3/8/PPP2PPP/RNBQKBNR w KQkq - 0 5', ['d3', 'Ne7', 'O-O', 'O-O']),
    '5. d3 Ne7 6. O-O O-O'
  );
});

test('weekly budget line appears exactly once and opening rows show small sample + 1...g6 family', () => {
  const stats = makeStats();
  stats.topOpenings.push({
    key: 'black:B07',
    eco: 'B07',
    openingName: 'Pirc Defense',
    color: 'black',
    games: 4,
    wins: 1,
    draws: 0,
    losses: 3,
    winRatePct: 25,
    sampleLineSans: ['e4', 'd6', 'd4', 'Nf6'],
  });

  const plan = buildDeterministicDossierPlan({
    stats,
    moveTelemetry: makeTelemetry(),
    engineLines: makeEngineLines(),
    goal: { focus: 'climb-rating', targetRating: 1500, weeklyHours: 10, customNote: '' },
  });
  const md = compileValidatedDossierMarkdown(plan, null);

  const budgetMatches = md.match(/Weekly (?:total|budget):/g) ?? [];
  assert.equal(budgetMatches.length, 1, `Expected 1 weekly budget line, found ${budgetMatches.length}`);
  assert.match(plan.whitePlan, /small sample/);
  assert.match(plan.blackPlan, /part of 14\/25 \(56%\) 1\.\.\.g6 family/);
});

test('compiled drills are objective-first with dynamic pace ceiling and valid parsed time estimates', () => {
  const plan = buildDeterministicDossierPlan({
    stats: makeStats(),
    moveTelemetry: makeTelemetry(),
    engineLines: makeEngineLines(),
    goal: { focus: 'climb-rating', targetRating: 1500, weeklyHours: 10, customNote: '' },
  });
  const md = compileValidatedDossierMarkdown(plan, null);
  const drills = parseDossierDrills(md);

  assert.equal(drills.length, 3);
  for (const drill of drills) {
    assert.match(drill.detail, /^Objective:/);
    assert.match(drill.detail, /Pace ceiling: up to /);
    assert.match(drill.detail, /retires early once met/);
    assert.ok(drill.timeEstimate, `Expected valid timeEstimate for ${drill.title}`);
  }

  const parsedTotal = drills.reduce((sum, d) => sum + (d.timeEstimate?.weeklyMinutes ?? 0), 0);
  assert.equal(parsedTotal, plan.totalDrillMinutes);
});

test('buildDeterministicDossierPlan injects deterministic goal forecast into summaryFacts and allowedPercentages', () => {
  const games: ChessGameRecord[] = [980, 985, 988, 992, 995, 998, 1002, 1006, 1010, 1015].map((rating, i) => ({
    id: `g-${i}`,
    source: 'lichess',
    playedAt: 1_700_000_000 + i * 86_400,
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
  }));
  const goal = { focus: 'climb-rating' as const, targetRating: 1100, weeklyHours: 5 as const, customNote: '' };
  const expected = computeChessGoalPrediction({ games, goal });
  const plan = buildDeterministicDossierPlan({ stats: makeStats(), games, goal });
  const forecastFact = plan.summaryFacts.find((f) => f.startsWith('Goal forecast ('));

  assert.ok(forecastFact, 'Expected summaryFacts to contain Goal forecast (');
  assert.ok(forecastFact.includes(`${expected.probabilityPct}%`));
  assert.ok(forecastFact.includes(`drift +${expected.driftPerGame} Elo/game`));
  assert.ok(forecastFact.includes(`volatility ±${expected.volatilityPerGame}`));
  assert.ok(forecastFact.includes(`pace ~${expected.gamesPerWeek} games/wk`));
  assert.ok(expected.probabilityPct !== null && plan.allowedPercentages.has(expected.probabilityPct));
});
