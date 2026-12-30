import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeChessMoveTelemetry,
  filterPuzzlesByGames,
} from './chessMoveTelemetry.ts';
import type { ChessBlunderPuzzle, ChessGameRecord } from './chessTypes.ts';

function makeGame(
  overrides: Partial<ChessGameRecord> & { id: string; sans: string[] }
): ChessGameRecord {
  return {
    source: 'chesscom',
    playedAt: 1700000000,
    dateLabel: '2026.12.01',
    timeClass: 'rapid',
    userColor: 'white',
    whiteName: 'Alice',
    blackName: 'Bob',
    result: 'loss',
    pgnResult: '0-1',
    eco: 'C65',
    openingName: 'Ruy Lopez',
    terminationRaw: 'Bob won by resignation',
    terminationKind: 'resignation',
    moveCount: Math.ceil(overrides.sans.length / 2),
    clocksSec: [],
    evalsCp: [],
    lowClockHit: false,
    pgn: '',
    ...overrides,
  };
}

test('computeChessMoveTelemetry produces zero false-positive blunders for equal exchange', () => {
  const game = makeGame({
    id: 'g-exchange',
    sans: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'a6', 'Bxc6', 'dxc6'],
    result: 'draw',
    pgnResult: '1/2-1/2',
    terminationRaw: 'Game drawn by agreement',
    terminationKind: 'draw',
  });
  const t = computeChessMoveTelemetry([game]);
  assert.equal(t.gamesScanned, 1);
  assert.equal(t.blunderCounts.total, 0);
  assert.equal(t.blunderCounts.hangingPieces, 0);
  assert.equal(t.blunderCounts.mateInOne, 0);
  assert.equal(t.topBlunders.length, 0);
});

test('computeChessMoveTelemetry detects clean hanging piece with exact fields', () => {
  // White plays 2. Qg4?? leaving queen attacked by nothing? Better: 2. Qe2 Nc6 3. Qd3? No, 1. e4 e5 2. Qh5 Nc6 3. Qxe5+ Nxe5 hangs queen!
  const game = makeGame({
    id: 'g-hang-queen',
    eco: 'C20',
    openingName: 'Wayward Queen',
    sans: ['e4', 'e5', 'Qh5', 'Nc6', 'Qxe5+', 'Nxe5'],
    clocksSec: [600, 600, 590, 590, 25, 580],
    result: 'loss',
  });
  const t = computeChessMoveTelemetry([game]);
  assert.equal(t.gamesScanned, 1);
  assert.equal(t.blunderCounts.hangingPieces, 1);
  assert.equal(t.blunderCounts.lowClock, 1);
  assert.equal(t.topBlunders.length, 1);
  const b = t.topBlunders[0];
  assert.equal(b.kind, 'hanging_piece');
  assert.equal(b.moveNumber, 3);
  assert.equal(b.playedMoveSan, 'Qxe5+');
  assert.equal(b.punishmentSan, 'Nxe5');
  assert.equal(b.materialLost, 8); // captured pawn (+1), lost queen (-9) = -8
  assert.equal(b.phase, 'opening');
  assert.equal(b.clockSec, 25);
  assert.ok(b.fenBefore && b.fenBefore.includes(' w '));
});

test('computeChessMoveTelemetry detects allowed mate-in-one (Fools Mate)', () => {
  const game = makeGame({
    id: 'g-fools-mate',
    eco: 'A00',
    openingName: "Fool's Mate",
    sans: ['f3', 'e5', 'g4', 'Qh4#'],
    result: 'loss',
    pgnResult: '0-1',
    terminationRaw: 'Bob won by checkmate',
    terminationKind: 'checkmate',
  });
  const t = computeChessMoveTelemetry([game]);
  assert.equal(t.gamesScanned, 1);
  assert.equal(t.blunderCounts.mateInOne, 1);
  assert.equal(t.blunderCounts.total, 1);
  assert.equal(t.topBlunders.length, 1);
  const b = t.topBlunders[0];
  assert.equal(b.kind, 'mate_in_one');
  assert.equal(b.moveNumber, 2);
  assert.equal(b.playedMoveSan, 'g4');
  assert.equal(b.punishmentSan, 'Qh4#');
  assert.equal(b.materialLost, 100);
  assert.equal(b.phase, 'opening');
  assert.ok(b.fenBefore && b.fenBefore.includes(' w '));
});

test('computeChessMoveTelemetry tracks castled vs uncastled win rates and loss phases', () => {
  const castledWin = makeGame({
    id: 'g-castled-win',
    result: 'win',
    sans: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'O-O', 'Nf6'],
  });
  const uncastledLoss = makeGame({
    id: 'g-uncastled-loss',
    result: 'loss',
    sans: ['e4', 'e5', 'd4', 'd5'],
  });
  const t = computeChessMoveTelemetry([castledWin, uncastledLoss]);
  assert.equal(t.gamesScanned, 2);
  assert.equal(t.castling.castledGames, 1);
  assert.equal(t.castling.castledWinRatePct, 100);
  assert.equal(t.castling.avgCastleMove, 4);
  assert.equal(t.castling.uncastledGames, 1);
  assert.equal(t.castling.uncastledWinRatePct, 0);
  assert.equal(t.castling.uncastledLosses, 1);
  assert.equal(t.lossPhases.opening, 1);
  assert.equal(t.lossPhases.middlegame, 0);
  assert.equal(t.lossPhases.endgame, 0);
  assert.equal(t.avgWinMoves, 4);
  assert.equal(t.avgLossMoves, 2);
});

test('filterPuzzlesByGames filters out puzzles from other players games', () => {
  const scoped = [makeGame({ id: 'g-1', sans: ['e4', 'e5'] })];
  const puzzles: ChessBlunderPuzzle[] = [
    {
      id: 'p1',
      gameId: 'g-1',
      fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
      sideToMove: 'w',
      bestMoveUci: 'e2e4',
      bestMoveSan: 'e4',
      playedMoveSan: 'a3',
      pv: ['e2e4'],
      evalBeforeCp: 20,
      evalAfterCp: -100,
      winDropPct: 12,
      openingName: 'Test',
      fsrs: { s: 1, d: 5, due: 0, last: 0, r: 0, l: 0, st: 0 },
      createdAt: 0,
    },
    {
      id: 'p2',
      gameId: 'g-other',
      fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
      sideToMove: 'w',
      bestMoveUci: 'd2d4',
      bestMoveSan: 'd4',
      playedMoveSan: 'h3',
      pv: ['d2d4'],
      evalBeforeCp: 20,
      evalAfterCp: -100,
      winDropPct: 12,
      openingName: 'Other',
      fsrs: { s: 1, d: 5, due: 0, last: 0, r: 0, l: 0, st: 0 },
      createdAt: 0,
    },
  ];
  const filtered = filterPuzzlesByGames(puzzles, scoped);
  assert.equal(filtered.length, 1);
  assert.equal(filtered[0].id, 'p1');
});
