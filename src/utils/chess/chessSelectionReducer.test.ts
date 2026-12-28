import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { Chess } from 'chess.js';
import {
  applyAtomicPieceDrop,
  applySquareSelectionClick,
} from './chessSelectionReducer';

describe('chessSelectionReducer direct-manipulation state machine', () => {
  it('cancels selection when clicking an empty non-legal square', () => {
    const chess = new Chess();
    const res = applySquareSelectionClick(chess, 'e2', 'e5');
    assert.equal(res.nextSelected, null);
    assert.equal(res.moved, undefined);
  });

  it('toggles off selection when clicking the same selected square', () => {
    const chess = new Chess();
    const res = applySquareSelectionClick(chess, 'e2', 'e2');
    assert.equal(res.nextSelected, null);
    assert.equal(res.moved, undefined);
  });

  it('overtakes selection when clicking another own piece', () => {
    const chess = new Chess();
    const res = applySquareSelectionClick(chess, 'e2', 'd2');
    assert.equal(res.nextSelected, 'd2');
    assert.equal(res.moved, undefined);
  });

  it('cancels selection when clicking an opponent piece that is not a legal capture', () => {
    const chess = new Chess();
    const res = applySquareSelectionClick(chess, 'e2', 'a7');
    assert.equal(res.nextSelected, null);
    assert.equal(res.moved, undefined);
  });

  it('executes a legal click move and clears selection', () => {
    const chess = new Chess();
    const res = applySquareSelectionClick(chess, 'e2', 'e4');
    assert.equal(res.nextSelected, null);
    assert.ok(res.moved);
    assert.equal(res.moved.from, 'e2');
    assert.equal(res.moved.to, 'e4');
    assert.equal(res.moved.fen, chess.fen());
  });

  it('executes an atomic drag-drop move from null selection', () => {
    const chess = new Chess();
    const initialFen = chess.fen();
    const res = applyAtomicPieceDrop(chess, 'e2', 'e4');
    assert.equal(res.nextSelected, null);
    assert.ok(res.moved);
    assert.equal(res.moved.from, 'e2');
    assert.equal(res.moved.to, 'e4');
    assert.notEqual(res.moved.fen, initialFen);
    assert.equal(res.moved.fen, chess.fen());
  });

  it('does not mutate board on invalid drag-drop and clears selection', () => {
    const chess = new Chess();
    const initialFen = chess.fen();
    const res = applyAtomicPieceDrop(chess, 'e2', 'e5');
    assert.equal(res.nextSelected, null);
    assert.equal(res.moved, undefined);
    assert.equal(chess.fen(), initialFen);
  });
});
