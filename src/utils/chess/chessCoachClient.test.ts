import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildMoveCoachingMessages,
  buildProfileCoachingMessages,
} from './chessCoachClient.ts';
import {
  extractChessPositionFacts,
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
  assert.match(usr, /Qh5/);
  assert.match(usr, /Nf3/);
});
