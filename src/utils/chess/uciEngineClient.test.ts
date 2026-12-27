import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  cpToWinChance,
  fenSideToMove,
  formatEvalLabel,
  parseUciInfoLine,
} from './uciEngineClient.ts';

describe('cpToWinChance', () => {
  it('returns 50% at 0 cp', () => {
    assert.ok(Math.abs(cpToWinChance(0) - 50) < 0.1);
  });

  it('is strictly monotonic across [-600, 600]', () => {
    const vals = [-600, -300, -100, 0, 100, 300, 600].map(cpToWinChance);
    for (let i = 1; i < vals.length; i += 1) {
      assert.ok(vals[i] > vals[i - 1], `expected ${vals[i]} > ${vals[i - 1]}`);
    }
  });

  it('stays bounded within [0, 100]', () => {
    assert.ok(cpToWinChance(50000) <= 100);
    assert.ok(cpToWinChance(-50000) >= 0);
  });
});

describe('fenSideToMove', () => {
  it('detects white and black to move', () => {
    assert.equal(fenSideToMove('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'), 'w');
    assert.equal(fenSideToMove('rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1'), 'b');
  });
});

describe('parseUciInfoLine', () => {
  it('parses centipawn score and PV from White POV', () => {
    const line = 'info depth 10 seldepth 14 score cp 135 nodes 12345 pv e2e4 e7e5 g1f3';
    const info = parseUciInfoLine(line, 'w');
    assert.ok(info !== null);
    assert.equal(info.depth, 10);
    assert.equal(info.cp, 135);
    assert.equal(info.mate, null);
    assert.deepEqual(info.pv, ['e2e4', 'e7e5', 'g1f3']);
    assert.ok(info.winChancePct > 50);
  });

  it('flips centipawn score to White POV when Black is to move', () => {
    const line = 'info depth 8 score cp 200 pv d7d5 e4d5';
    const info = parseUciInfoLine(line, 'b');
    assert.equal(info?.cp, -200);
    assert.ok((info?.winChancePct ?? 50) < 50);
  });

  it('parses positive and negative mate scores with POV normalization', () => {
    const whiteMate = parseUciInfoLine('info depth 12 score mate 3 pv h5f7', 'w');
    assert.equal(whiteMate?.mate, 3);
    assert.equal(whiteMate?.winChancePct, 100);

    const blackMateForBlackToMove = parseUciInfoLine('info depth 12 score mate 2 pv h4f2', 'b');
    assert.equal(blackMateForBlackToMove?.mate, -2);
    assert.equal(blackMateForBlackToMove?.winChancePct, 0);

    const whiteMatingOnBlackTurn = parseUciInfoLine('info depth 12 score mate -1 pv g8h8', 'b');
    assert.equal(whiteMatingOnBlackTurn?.mate, 1);
    assert.equal(whiteMatingOnBlackTurn?.winChancePct, 100);
  });

  it('ignores non-score info lines', () => {
    assert.equal(parseUciInfoLine('info string hashfull 12', 'w'), null);
    assert.equal(parseUciInfoLine('bestmove e2e4', 'w'), null);
  });
});

describe('formatEvalLabel', () => {
  it('formats cp and mate scores cleanly', () => {
    assert.equal(formatEvalLabel(0, null), '0.0');
    assert.equal(formatEvalLabel(142, null), '+1.4');
    assert.equal(formatEvalLabel(-280, null), '-2.8');
    assert.equal(formatEvalLabel(9970, 3), 'M3');
    assert.equal(formatEvalLabel(-9980, -2), '-M2');
  });
});
