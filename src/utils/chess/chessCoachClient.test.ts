import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildMoveCoachingMessages,
  buildProfileCoachingMessages,
} from './chessCoachClient.ts';
import type { ChessMoveTelemetry } from './chessMoveTelemetry.ts';
import {
  extractChessPositionFacts,
  extractOpeningLineFacts,
  formatPvToSan,
} from './chessPositionFacts.ts';
import type { ChessAggregateStats, ChessBlunderPuzzle } from './chessTypes.ts';

test('extractChessPositionFacts handles starting position accurately', () => {
  const startFen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  const facts = extractChessPositionFacts(startFen);

  assert.equal(facts.sideToMove, 'white');
  assert.equal(facts.moveNumber, 1);
  assert.equal(facts.phase, 'opening');
  assert.equal(facts.whiteMaterial, 39);
  assert.equal(facts.blackMaterial, 39);
  assert.equal(facts.materialDelta, 0);
  assert.equal(facts.inCheck, false);
  assert.deepEqual(facts.castlingRights, { white: 'KQ', black: 'kq' });
  assert.deepEqual(facts.hangingSquares, []);
});

test('extractChessPositionFacts detects check, endgame, and hanging piece', () => {
  // White queen on d1 is NOT hanging; Black knight on c6 is undefended and attacked by White bishop on b5?
  // Use a clear check position first: Scholar's mate check (Qxf7#)
  const checkFen = 'r1bqkb1r/pppp1Qpp/2n2n2/4p3/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 0 4';
  const checkFacts = extractChessPositionFacts(checkFen);
  assert.equal(checkFacts.sideToMove, 'black');
  assert.equal(checkFacts.inCheck, true);

  // Simple rook + king endgame
  const endgameFen = '4k3/8/8/8/8/8/4R3/4K3 w - - 10 42';
  const endgameFacts = extractChessPositionFacts(endgameFen);
  assert.equal(endgameFacts.phase, 'endgame');
  assert.equal(endgameFacts.whiteMaterial, 5);
  assert.equal(endgameFacts.blackMaterial, 0);
  assert.equal(endgameFacts.materialDelta, 5);
  assert.deepEqual(endgameFacts.castlingRights, { white: '-', black: '-' });

  // Hanging piece: Black rook on e5 attacked by White bishop on c3? No, White queen on e1 attacks undefended Black knight on e5.
  const hangingFen = '4k3/8/8/4n3/8/8/8/4Q2K w - - 0 20';
  const hangingFacts = extractChessPositionFacts(hangingFen);
  assert.ok(hangingFacts.hangingSquares.includes('B:N@e5'));
});

test('formatPvToSan converts valid UCI PV and stops cleanly on invalid moves', () => {
  const startFen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  const san = formatPvToSan(startFen, ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1b5', 'a7a6'], 5);
  assert.deepEqual(san, ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5']);

  const partial = formatPvToSan(startFen, ['e2e4', 'e7e5', 'h1h8', 'b8c6'], 5);
  assert.deepEqual(partial, ['e4', 'e5']);
});

test('buildMoveCoachingMessages grounds prompt in eval delta, SAN moves, and anti-hallucination rules', () => {
  const msgs = buildMoveCoachingMessages({
    fenBefore: 'rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq - 1 2',
    playedMoveSan: 'f6',
    bestMoveSan: 'Nc6',
    classification: 'blunder',
    evalBeforeCp: 25,
    evalAfterCp: 340,
    winDropPct: 24.6,
    pvSan: ['Nxe5', 'Qe7', 'd4'],
    userColor: 'black',
    openingName: 'Damiano Defense',
    clockSec: 42,
  });

  assert.equal(msgs.length, 2);
  assert.equal(msgs[0].role, 'system');
  assert.equal(msgs[1].role, 'user');
  const sys = String(msgs[0].content);
  const usr = String(msgs[1].content);

  assert.match(sys, /NEVER invent illegal moves/i);
  assert.match(usr, /\+0\.25 -> \+3\.40/);
  assert.match(usr, /24\.6%/);
  assert.match(usr, /f6/);
  assert.match(usr, /Nc6/);
  assert.match(usr, /Nxe5 Qe7 d4/);
  assert.match(usr, /Damiano Defense/);
});

test('buildProfileCoachingMessages includes W/D/L, openings, clock pressure, and blunders', () => {
  const stats: ChessAggregateStats = {
    totalGames: 20,
    wins: 10,
    draws: 2,
    losses: 8,
    winRatePct: 50,
    white: { games: 10, wins: 6, draws: 1, losses: 3, winRatePct: 60 },
    black: { games: 10, wins: 4, draws: 1, losses: 5, winRatePct: 40 },
    terminations: { checkmate: 6, resignation: 9, timeout: 3, draw: 2, other: 0 },
    clockStats: { gamesWithClock: 18, lowClockGames: 7, timeoutLosses: 3, timeoutLossRatePct: 15 },
    topOpenings: [
      {
        key: 'C50-white',
        eco: 'C50',
        openingName: 'Italian Game',
        color: 'white',
        games: 8,
        wins: 5,
        draws: 1,
        losses: 2,
        winRatePct: 63,
      },
    ],
  };

  const blunders: ChessBlunderPuzzle[] = [
    {
      id: 'b1',
      gameId: 'g1',
      fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
      sideToMove: 'w',
      bestMoveUci: 'g1f3',
      bestMoveSan: 'Nf3',
      playedMoveSan: 'Qh5',
      pv: ['g1f3', 'b8c6'],
      evalBeforeCp: 20,
      evalAfterCp: -210,
      winDropPct: 22.4,
      openingName: 'Italian Game',
      fsrs: { s: 1, d: 5, due: 0, last: 0, r: 0, l: 0, st: 0 },
      createdAt: 0,
    },
  ];

  const msgs = buildProfileCoachingMessages(stats, blunders);
  assert.equal(msgs.length, 2);
  const usr = String(msgs[1].content);
  assert.match(usr, /10W \/ 2D \/ 8L/);
  assert.match(usr, /Italian Game/);
  assert.match(usr, /15% timeout loss rate/);
  assert.match(usr, /\[As White\] Italian Game/);
  assert.match(usr, /Qh5/);
  assert.match(usr, /Nf3/);
});

test('buildProfileCoachingMessages partitions Black B23 Closed Sicilian strictly under Black sections with PERSPECTIVE LOCK', () => {
  const stats: ChessAggregateStats = {
    totalGames: 6,
    wins: 2,
    draws: 0,
    losses: 4,
    winRatePct: 33,
    white: { games: 4, wins: 2, draws: 0, losses: 2, winRatePct: 50 },
    black: { games: 2, wins: 0, draws: 0, losses: 2, winRatePct: 0 },
    terminations: { checkmate: 1, resignation: 3, timeout: 0, draw: 0, other: 0 },
    clockStats: { gamesWithClock: 6, lowClockGames: 0, timeoutLosses: 0, timeoutLossRatePct: 0 },
    topOpenings: [
      {
        key: 'C50-white',
        eco: 'C50',
        openingName: 'Italian Game',
        color: 'white',
        games: 4,
        wins: 2,
        draws: 0,
        losses: 2,
        winRatePct: 50,
      },
      {
        key: 'B23-black',
        eco: 'B23',
        openingName: 'Closed Sicilian',
        color: 'black',
        games: 2,
        wins: 0,
        draws: 0,
        losses: 2,
        winRatePct: 0,
      },
    ],
  };

  const blunders: ChessBlunderPuzzle[] = [
    {
      id: 'b2',
      gameId: 'g2',
      fen: 'r1bqkbnr/pp1ppppp/2n5/2p5/4P3/2N5/PPPP1PPP/R1BQKBNR b KQkq - 2 3',
      sideToMove: 'b',
      bestMoveUci: 'g7g6',
      bestMoveSan: 'g6',
      playedMoveSan: 'e6',
      pv: ['g7g6', 'g2g3'],
      evalBeforeCp: 10,
      evalAfterCp: 95,
      winDropPct: 12.1,
      openingName: 'Closed Sicilian',
      fsrs: { s: 1, d: 5, due: 0, last: 0, r: 0, l: 0, st: 0 },
      createdAt: 0,
    },
  ];

  const msgs = buildProfileCoachingMessages(stats, blunders);
  const sys = String(msgs[0].content);
  const usr = String(msgs[1].content);

  assert.match(sys, /PERSPECTIVE LOCK \(CRITICAL\): Never invert White and Black/);

  const lines = usr.split('\n');
  const playingWhite = lines.find((l) => l.startsWith('PLAYING AS WHITE')) ?? '';
  const playingBlack = lines.find((l) => l.startsWith('PLAYING AS BLACK')) ?? '';
  const leakiestWhite = lines.find((l) => l.startsWith('LEAKIEST AS WHITE')) ?? '';
  const leakiestBlack = lines.find((l) => l.startsWith('LEAKIEST AS BLACK')) ?? '';

  assert.doesNotMatch(playingWhite, /B23|Closed Sicilian/);
  assert.match(playingBlack, /B23 Closed Sicilian/);
  assert.doesNotMatch(leakiestWhite, /B23|Closed Sicilian/);
  assert.match(leakiestBlack, /B23 Closed Sicilian/);
  assert.match(usr, /\[As Black\] Closed Sicilian/);
});

test('extractOpeningLineFacts verifies QGA captured c-pawn and avoids hallucinating it on c4 for White', () => {
  const facts = extractOpeningLineFacts(['d4', 'd5', 'c4', 'dxc4']);
  assert.ok(facts);
  assert.equal(facts.moveLine, '1. d4 d5 2. c4 dxc4');
  assert.ok(!facts.whiteCenterPawns.includes('c4'));
  assert.ok(facts.absentKeyPawns.includes('White c-pawn captured'));
});

test('buildProfileCoachingMessages emits verified lines, captured pawn facts, and ORACLE GROUNDING', () => {
  const stats: ChessAggregateStats = {
    totalGames: 4,
    wins: 2,
    draws: 0,
    losses: 2,
    winRatePct: 50,
    white: { games: 2, wins: 1, draws: 0, losses: 1, winRatePct: 50 },
    black: { games: 2, wins: 1, draws: 0, losses: 1, winRatePct: 50 },
    terminations: { checkmate: 1, resignation: 3, timeout: 0, draw: 0, other: 0 },
    clockStats: { gamesWithClock: 4, lowClockGames: 0, timeoutLosses: 0, timeoutLossRatePct: 0 },
    topOpenings: [
      {
        key: 'D20-white',
        eco: 'D20',
        openingName: "Queen's Gambit Accepted",
        color: 'white',
        games: 2,
        wins: 1,
        draws: 0,
        losses: 1,
        winRatePct: 50,
        sampleLineSans: ['d4', 'd5', 'c4', 'dxc4'],
      },
      {
        key: 'B23-black',
        eco: 'B23',
        openingName: 'Closed Sicilian',
        color: 'black',
        games: 2,
        wins: 1,
        draws: 0,
        losses: 1,
        winRatePct: 50,
        sampleLineSans: ['e4', 'c5', 'Nc3', 'Nc6', 'Nf3', 'g6', 'Bc4', 'Bg7'],
      },
    ],
  };

  const msgs = buildProfileCoachingMessages(stats, []);
  const sys = String(msgs[0].content);
  const usr = String(msgs[1].content);

  assert.match(sys, /ORACLE GROUNDING \(CRITICAL\)/);
  assert.match(usr, /Verified line: 1\. d4 d5 2\. c4 dxc4/);
  assert.match(usr, /White c-pawn captured/);
  assert.match(usr, /Verified line: 1\. e4 c5 2\. Nc3 Nc6 3\. Nf3 g6 4\. Bc4 Bg7/);
});

test('extractOpeningLineFacts returns unambiguous capture glosses for dxc4', () => {
  const facts = extractOpeningLineFacts(['d4', 'd5', 'c4', 'dxc4']);
  assert.ok(facts);
  assert.ok(facts.captures.includes('2...dxc4 (Black d5-pawn takes White c4-pawn)'));
});

test('buildProfileCoachingMessages ranks leaks by loss volume, tags small samples, emits PROPORTIONAL BUDGET, and includes Captures gloss', () => {
  const stats: ChessAggregateStats = {
    totalGames: 12,
    wins: 5,
    draws: 0,
    losses: 7,
    winRatePct: 42,
    white: { games: 12, wins: 5, draws: 0, losses: 7, winRatePct: 42 },
    black: { games: 0, wins: 0, draws: 0, losses: 0, winRatePct: 0 },
    terminations: { checkmate: 2, resignation: 5, timeout: 0, draw: 0, other: 0 },
    clockStats: { gamesWithClock: 12, lowClockGames: 0, timeoutLosses: 0, timeoutLossRatePct: 0 },
    topOpenings: [
      {
        key: 'D20-white',
        eco: 'D20',
        openingName: "Queen's Gambit Accepted",
        color: 'white',
        games: 2,
        wins: 0,
        draws: 0,
        losses: 2,
        winRatePct: 0,
        sampleLineSans: ['d4', 'd5', 'c4', 'dxc4'],
      },
      {
        key: 'C50-white',
        eco: 'C50',
        openingName: 'Italian Game',
        color: 'white',
        games: 10,
        wins: 5,
        draws: 0,
        losses: 5,
        winRatePct: 50,
      },
    ],
  };

  const msgs = buildProfileCoachingMessages(stats, []);
  const sys = String(msgs[0].content);
  const usr = String(msgs[1].content);

  assert.match(sys, /PROPORTIONAL BUDGET \(CRITICAL\)/);
  assert.match(usr, /Captures: 2\.\.\.dxc4 \(Black d5-pawn takes White c4-pawn\)/);
  assert.match(usr, /2\/12 = 17% of White games, small sample/);
  assert.match(usr, /10\/12 = 83% of White games/);

  const leakiestWhite =
    usr.split('\n').find((l) => l.startsWith('LEAKIEST AS WHITE')) ?? '';
  const italianIdx = leakiestWhite.indexOf('C50 Italian Game');
  const qgaIdx = leakiestWhite.indexOf("D20 Queen's Gambit Accepted");
  assert.ok(italianIdx !== -1 && qgaIdx !== -1 && italianIdx < qgaIdx, leakiestWhite);
});

test('buildProfileCoachingMessages injects PREVIOUS DOSSIER CONTEXT when previousDossier is provided', () => {
  const stats: ChessAggregateStats = {
    totalGames: 25,
    wins: 14,
    draws: 1,
    losses: 10,
    winRatePct: 56,
    white: { games: 13, wins: 8, draws: 1, losses: 4, winRatePct: 62 },
    black: { games: 12, wins: 6, draws: 0, losses: 6, winRatePct: 50 },
    terminations: { checkmate: 6, resignation: 15, timeout: 3, draw: 1, other: 0 },
    clockStats: { gamesWithClock: 25, lowClockGames: 4, timeoutLosses: 3, timeoutLossRatePct: 12 },
    topOpenings: [],
  };
  const msgs = buildProfileCoachingMessages(stats, [], undefined, {
    id: 'prev-1',
    playerKey: 'alice',
    createdAtIso: '2026-12-20T09:00:00.000Z',
    modelLabel: 'gemma4:e4b',
    goalSummary: 'Endgames',
    targetRating: 1500,
    weeklyHours: 3,
    snapshot: { totalGames: 20, winRatePct: 50, whiteWinRatePct: 55, blackWinRatePct: 45 },
    markdown: '',
    drills: [
      { id: 'drill-1', title: 'Rook Activity', detail: '10 games', completed: true },
      { id: 'drill-2', title: 'Clock Discipline', detail: 'No flagging', completed: false },
    ],
  });
  const usr = String(msgs[1].content);
  assert.match(usr, /PREVIOUS DOSSIER CONTEXT \(2026-12-20\):/);
  assert.match(usr, /\+5 games/);
  assert.match(usr, /50% -> 56%/);
  assert.match(usr, /1\/2 drills completed/);
  assert.match(usr, /Rook Activity/);
  assert.match(usr, /Clock Discipline/);
  assert.match(usr, /Build on progress and adjust drills rather than repeating already-completed advice/);
});

test('buildProfileCoachingMessages declares weekly budget as a maximum ceiling, not a quota', () => {
  const stats: ChessAggregateStats = {
    totalGames: 10,
    wins: 5,
    draws: 0,
    losses: 5,
    winRatePct: 50,
    white: { games: 5, wins: 3, draws: 0, losses: 2, winRatePct: 60 },
    black: { games: 5, wins: 2, draws: 0, losses: 3, winRatePct: 40 },
    terminations: { checkmate: 2, resignation: 3, timeout: 0, draw: 0, other: 0 },
    clockStats: { gamesWithClock: 10, lowClockGames: 1, timeoutLosses: 0, timeoutLossRatePct: 0 },
    topOpenings: [],
  };
  const msgs = buildProfileCoachingMessages(stats, [], undefined, null, 45);
  const sys = String(msgs[0].content);
  assert.match(sys, /MAXIMUM CEILING \(<= budget\), NOT a quota to fill/i);
});

test('buildProfileCoachingMessages cold-start with empty puzzles still supplies move telemetry and verified blunders', () => {
  const stats: ChessAggregateStats = {
    totalGames: 12,
    wins: 5,
    draws: 0,
    losses: 7,
    winRatePct: 42,
    white: { games: 6, wins: 3, draws: 0, losses: 3, winRatePct: 50 },
    black: { games: 6, wins: 2, draws: 0, losses: 4, winRatePct: 33 },
    terminations: { checkmate: 3, resignation: 4, timeout: 0, draw: 0, other: 0 },
    clockStats: { gamesWithClock: 12, lowClockGames: 2, timeoutLosses: 0, timeoutLossRatePct: 0 },
    topOpenings: [],
  };
  const moveTelemetry: ChessMoveTelemetry = {
    gamesScanned: 12,
    lossPhases: { opening: 2, middlegame: 4, endgame: 1 },
    avgLossMoves: 26.4,
    avgWinMoves: 31.2,
    castling: {
      castledGames: 8,
      castledWinRatePct: 63,
      uncastledGames: 4,
      uncastledWinRatePct: 0,
      uncastledLosses: 4,
      avgCastleMove: 7.5,
    },
    blunderCounts: {
      total: 5,
      hangingPieces: 4,
      mateInOne: 1,
      opening: 1,
      middlegame: 3,
      endgame: 1,
      lowClock: 2,
    },
    topBlunders: [
      {
        kind: 'hanging_piece',
        gameId: 'g-1',
        openingName: "Queen's Gambit Accepted",
        eco: 'D20',
        userColor: 'white',
        moveNumber: 14,
        playedMoveSan: 'Nd5',
        punishmentSan: 'Qxd5',
        materialLost: 3,
        phase: 'middlegame',
        clockSec: 18,
      },
    ],
  };
  const msgs = buildProfileCoachingMessages(stats, [], undefined, null, 0, moveTelemetry);
  const usr = String(msgs[1].content);
  assert.match(usr, /MOVE-LEVEL GAME TELEMETRY \(chess\.js full-game scan of 12 games\)/);
  assert.match(usr, /PGN-VERIFIED TACTICAL BLUNDERS \(from actual moves played\):/);
  assert.match(usr, /played Nd5, punished by Qxd5 \(-3 material\), clock 18s/);
});

test('buildProfileCoachingMessages pre-computes telemetry ratios, emits Verified line on leaky openings, and enforces zero-arithmetic/agency/pre-move rules', () => {
  const stats: ChessAggregateStats = {
    totalGames: 40,
    wins: 18,
    draws: 2,
    losses: 20,
    winRatePct: 45,
    white: { games: 10, wins: 5, draws: 0, losses: 5, winRatePct: 50 },
    black: { games: 30, wins: 13, draws: 2, losses: 15, winRatePct: 43 },
    terminations: { checkmate: 8, resignation: 10, timeout: 2, draw: 2, other: 0 },
    clockStats: { gamesWithClock: 40, lowClockGames: 5, timeoutLosses: 2, timeoutLossRatePct: 5 },
    topOpenings: [
      { key: 'B01-black', eco: 'B01', openingName: 'Scandinavian Defense', color: 'black', games: 8, wins: 6, draws: 0, losses: 2, winRatePct: 75 },
      { key: 'C50-black', eco: 'C50', openingName: 'Italian Game', color: 'black', games: 7, wins: 5, draws: 0, losses: 2, winRatePct: 71 },
      { key: 'B20-black', eco: 'B20', openingName: 'Sicilian Defense', color: 'black', games: 6, wins: 4, draws: 0, losses: 2, winRatePct: 67 },
      { key: 'C42-black', eco: 'C42', openingName: 'Petrov Defense', color: 'black', games: 5, wins: 3, draws: 0, losses: 2, winRatePct: 60 },
      {
        key: 'D00-black',
        eco: 'D00',
        openingName: 'Englund Gambit',
        color: 'black',
        games: 4,
        wins: 0,
        draws: 0,
        losses: 4,
        winRatePct: 0,
        sampleLineSans: ['d4', 'e5', 'dxe5', 'Nc6'],
      },
    ],
  };
  const moveTelemetry: ChessMoveTelemetry = {
    gamesScanned: 40,
    lossPhases: { opening: 4, middlegame: 12, endgame: 4 },
    avgLossMoves: 28,
    avgWinMoves: 32,
    castling: {
      castledGames: 30,
      castledWinRatePct: 55,
      uncastledGames: 10,
      uncastledWinRatePct: 20,
      uncastledLosses: 8,
      avgCastleMove: 8,
    },
    blunderCounts: {
      total: 54,
      hangingPieces: 47,
      mateInOne: 7,
      opening: 10,
      middlegame: 27,
      endgame: 17,
      lowClock: 9,
    },
    topBlunders: [],
  };

  const msgs = buildProfileCoachingMessages(stats, [], undefined, null, 0, moveTelemetry);
  const sys = String(msgs[0].content);
  const usr = String(msgs[1].content);

  assert.match(sys, /ZERO ARITHMETIC/);
  assert.match(sys, /OPENING AGENCY/);
  assert.match(sys, /PRE-MOVE/);
  assert.match(sys, /min\/day/);
  assert.match(sys, /puzzles\/day/);
  assert.match(sys, /never an unscheduled one-off micro-count/i);
  assert.match(sys, /attacked or threatened/i);

  assert.match(usr, /hanging pieces: 47\/54 = 87%/);
  assert.match(usr, /allowed mate-in-1: 7\/54 = 13%/);
  assert.match(usr, /middlegame 27\/54 = 50%/);

  const leakiestBlack =
    usr.split('\n').find((l) => l.startsWith('LEAKIEST AS BLACK')) ?? '';
  assert.match(leakiestBlack, /D00 Englund Gambit.*Verified line: 1\. d4 e5 2\. dxe5 Nc6/);
});

test('buildProfileCoachingMessages uses color-scoped denominators, repertoire families, vacant d-file, and macro/conflation/reconciliation rules', () => {
  const qga = extractOpeningLineFacts(['d4', 'd5', 'c4', 'dxc4']);
  assert.ok(qga?.absentKeyPawns.includes('Black d-file vacant (no Black d-pawn)'));

  const stats: ChessAggregateStats = {
    totalGames: 50,
    wins: 24,
    draws: 2,
    losses: 24,
    winRatePct: 48,
    white: { games: 25, wins: 14, draws: 1, losses: 10, winRatePct: 56 },
    black: { games: 25, wins: 10, draws: 1, losses: 14, winRatePct: 40 },
    terminations: { checkmate: 8, resignation: 14, timeout: 2, draw: 2, other: 0 },
    clockStats: { gamesWithClock: 50, lowClockGames: 6, timeoutLosses: 2, timeoutLossRatePct: 4 },
    topOpenings: [
      { key: 'B27-a', eco: 'B27', openingName: 'Sicilian Dragon', color: 'black', games: 5, wins: 2, draws: 0, losses: 3, winRatePct: 40, sampleLineSans: ['e4', 'g6'] },
      { key: 'B27-b', eco: 'B27', openingName: 'Modern Defense', color: 'black', games: 9, wins: 4, draws: 1, losses: 4, winRatePct: 44, sampleLineSans: ['d4', 'g6'] },
    ],
  };
  const msgs = buildProfileCoachingMessages(stats, []);
  const sys = String(msgs[0].content);
  const usr = String(msgs[1].content);

  assert.match(usr, /5\/25 = 20% of Black games/);
  assert.match(usr, /REPERTOIRE FAMILIES AS BLACK: 1\.\.\.g6 Dragon\/Modern family: 14\/25 = 56% of Black games; B27 family: 14\/25 = 56% of Black games/);
  assert.match(sys, /MACRO-BEFORE-MICRO/i);
  assert.match(sys, /NO CROSS-OPENING CONFLATION/i);
  assert.match(sys, /Weekly total:/i);
});
