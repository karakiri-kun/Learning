import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CHESS_IMPORT_DEPTH_OPTIONS,
  extractSavedSyncUsernames,
  resolveChessComMaxMonths,
} from './chessImportClient.ts';
import type { ChessGameRecord } from './chessTypes.ts';

function makeGame(
  overrides: Partial<ChessGameRecord> & Pick<ChessGameRecord, 'id' | 'source' | 'userColor' | 'whiteName' | 'blackName' | 'playedAt'>
): ChessGameRecord {
  return {
    dateLabel: '2026.01.01',
    timeControl: '600',
    timeClass: 'rapid',
    result: 'win',
    pgnResult: '1-0',
    eco: 'B00',
    openingName: 'Test Opening',
    terminationRaw: 'Won by checkmate',
    terminationKind: 'checkmate',
    moveCount: 20,
    sans: [],
    clocksSec: [],
    evalsCp: [],
    lowClockHit: false,
    pgn: '',
    ...overrides,
  };
}

test('CHESS_IMPORT_DEPTH_OPTIONS exposes expected depth presets', () => {
  assert.deepEqual(CHESS_IMPORT_DEPTH_OPTIONS, [50, 100, 250, 500]);
});

test('resolveChessComMaxMonths scales archive lookback window with depth', () => {
  assert.equal(resolveChessComMaxMonths(50), 3);
  assert.equal(resolveChessComMaxMonths(100), 6);
  assert.equal(resolveChessComMaxMonths(250), 12);
  assert.equal(resolveChessComMaxMonths(500), 24);
  assert.equal(resolveChessComMaxMonths(1000), 24);
});

test('extractSavedSyncUsernames filters by source, deduplicates case-insensitively, sorts, and respects maxCount', () => {
  const games: ChessGameRecord[] = [
    makeGame({ id: '1', source: 'chesscom', userColor: 'white', whiteName: 'Hikaru', blackName: 'Opp1', playedAt: 100 }),
    makeGame({ id: '2', source: 'chesscom', userColor: 'black', whiteName: 'Opp2', blackName: 'hikaru', playedAt: 200 }),
    makeGame({ id: '3', source: 'chesscom', userColor: 'white', whiteName: 'GothamChess', blackName: 'Opp3', playedAt: 500 }),
    makeGame({ id: '4', source: 'chesscom', userColor: 'white', whiteName: 'Alireza', blackName: 'Opp4', playedAt: 300 }),
    makeGame({ id: '5', source: 'lichess', userColor: 'white', whiteName: 'DrNykterstein', blackName: 'Opp5', playedAt: 900 }),
    makeGame({ id: '6', source: 'pgn', userColor: 'white', whiteName: 'LocalPlayer', blackName: 'Opp6', playedAt: 999 }),
  ];

  assert.deepEqual(extractSavedSyncUsernames(games, 'chesscom'), ['Hikaru', 'GothamChess', 'Alireza']);
  assert.deepEqual(extractSavedSyncUsernames(games, 'chesscom', 2), ['Hikaru', 'GothamChess']);
  assert.deepEqual(extractSavedSyncUsernames(games, 'lichess'), ['DrNykterstein']);
});
