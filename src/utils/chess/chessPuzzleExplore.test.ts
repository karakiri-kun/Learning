import { describe, expect, it } from 'vitest';
import {
  applyExploreMove,
  applyExploreUciMove,
  formatExploreLine,
  stepNextPvMove,
  type PuzzleExploreFrame,
} from './chessPuzzleExplore.ts';

describe('chessPuzzleExplore', () => {
  const WHITE_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  const BLACK_FEN = '6k1/5ppp/8/8/8/8/5PPP/2R3K1 b - - 0 29';

  it('applyExploreMove plays valid two-sided continuations and rejects illegal moves', () => {
    const f1 = applyExploreMove(WHITE_FEN, 'e2', 'e4');
    expect(f1).not.toBeNull();
    expect(f1?.san).toBe('e4');
    expect(f1?.from).toBe('e2');
    expect(f1?.to).toBe('e4');

    const f2 = applyExploreMove(f1!.fen, 'e7', 'e5');
    expect(f2).not.toBeNull();
    expect(f2?.san).toBe('e5');

    const illegal = applyExploreMove(f2!.fen, 'e2', 'e4');
    expect(illegal).toBeNull();
  });

  it('applyExploreUciMove handles valid UCI strings and rejects malformed ones', () => {
    const frame = applyExploreUciMove(WHITE_FEN, 'g1f3');
    expect(frame?.san).toBe('Nf3');
    expect(applyExploreUciMove(WHITE_FEN, 'z9')).toBeNull();
  });

  it('stepNextPvMove walks PV step-by-step and returns null on divergence or end', () => {
    const pv = ['e2e4', 'e7e5', 'g1f3'];
    const history: PuzzleExploreFrame[] = [];

    const step0 = stepNextPvMove(WHITE_FEN, pv, history);
    expect(step0?.san).toBe('e4');
    history.push(step0!);

    const step1 = stepNextPvMove(WHITE_FEN, pv, history);
    expect(step1?.san).toBe('e5');
    history.push(step1!);

    const step2 = stepNextPvMove(WHITE_FEN, pv, history);
    expect(step2?.san).toBe('Nf3');
    history.push(step2!);

    // End of PV
    expect(stepNextPvMove(WHITE_FEN, pv, history)).toBeNull();

    // Diverged branch
    const alt = applyExploreMove(WHITE_FEN, 'd2', 'd4');
    expect(alt).not.toBeNull();
    expect(stepNextPvMove(WHITE_FEN, pv, [alt!])).toBeNull();
  });

  it('formatExploreLine formats exact move numbers for White and Black puzzle FENs', () => {
    const w1 = applyExploreMove(WHITE_FEN, 'e2', 'e4')!;
    const w2 = applyExploreMove(w1.fen, 'e7', 'e5')!;
    const w3 = applyExploreMove(w2.fen, 'g1', 'f3')!;
    expect(formatExploreLine(WHITE_FEN, [w1, w2, w3])).toBe('1. e4 e5 2. Nf3');

    const b1 = applyExploreMove(BLACK_FEN, 'g7', 'g6')!;
    const b2 = applyExploreMove(b1.fen, 'c1', 'c8')!;
    expect(formatExploreLine(BLACK_FEN, [b1, b2])).toBe('29...g6 30. Rc8+');
    expect(formatExploreLine(BLACK_FEN, [])).toBe('');
  });
});
