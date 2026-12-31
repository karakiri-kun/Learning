import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { Chess } from 'chess.js';
import {
  applyAtomicPieceDrop,
  applySquareSelectionClick,
  inspectKingThreat,
  isPawnPromotionMove,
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

  it('isPawnPromotionMove detects White and Black pawn promotions only', () => {
    const whitePromoFen = '7k/P7/8/8/8/8/8/K7 w - - 0 1';
    const blackPromoFen = '7k/8/8/8/8/8/7p/K7 b - - 0 1';
    assert.equal(isPawnPromotionMove(whitePromoFen, 'a7', 'a8'), true);
    assert.equal(isPawnPromotionMove(blackPromoFen, 'h2', 'h1'), true);
    assert.equal(isPawnPromotionMove(whitePromoFen, 'a1', 'a2'), false);
    assert.equal(isPawnPromotionMove(new Chess().fen(), 'e2', 'e4'), false);
  });

  it('applyAtomicPieceDrop promotes to requested underpromotion piece', () => {
    const chess = new Chess('7k/P7/8/8/8/8/8/K7 w - - 0 1');
    const res = applyAtomicPieceDrop(chess, 'a7', 'a8', 'w', 'n');
    assert.equal(res.nextSelected, null);
    assert.ok(res.moved);
    assert.equal(chess.get('a8')?.type, 'n');
  });

  it('inspectKingThreat returns null for normal positions and detects check and checkmate', () => {
    assert.equal(inspectKingThreat(new Chess().fen()), null);
    assert.equal(inspectKingThreat('invalid-fen'), null);

    // Check position (1. e4 f5 2. Qh5+): White queen on h5 checks Black king on e8 (2...g6 blocks)
    const checkFen = 'rnbqkbnr/ppppp1pp/8/5p1Q/4P3/8/PPPP1PPP/RNB1KBNR b KQkq - 1 2';
    assert.deepEqual(inspectKingThreat(checkFen), { square: 'e8', kind: 'check' });

    // Fool's Mate: Black queen on h4 checkmates White king on e1
    const foolsMateFen = 'rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR w KQkq - 1 3';
    assert.deepEqual(inspectKingThreat(foolsMateFen), { square: 'e1', kind: 'checkmate' });
  });
});
