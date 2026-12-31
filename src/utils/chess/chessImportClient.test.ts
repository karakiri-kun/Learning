import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CHESS_IMPORT_DEPTH_OPTIONS,
  resolveChessComMaxMonths,
} from './chessImportClient.ts';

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
