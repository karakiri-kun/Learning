import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  applyExploreMove,
  applyExploreUciMove,
  branchExploreHistory,
  formatExploreLine,
  inspectTerminalBoardState,
  isEditableKeyboardTarget,
  resolveExploreFenAtCursor,
  resolvePuzzleBoardArrows,
  stepNextPvMove,
  type PuzzleExploreFrame,
} from './chessPuzzleExplore.ts';

describe('chessPuzzleExplore', () => {
  const WHITE_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  const BLACK_FEN = '6k1/5ppp/8/8/8/8/5PPP/2R3K1 b - - 0 29';

  it('applyExploreMove plays valid two-sided continuations and rejects illegal moves', () => {
    const f1 = applyExploreMove(WHITE_FEN, 'e2', 'e4');
    assert.ok(f1);
    assert.equal(f1.san, 'e4');
    assert.equal(f1.from, 'e2');
    assert.equal(f1.to, 'e4');

    const f2 = applyExploreMove(f1.fen, 'e7', 'e5');
    assert.ok(f2);
    assert.equal(f2.san, 'e5');

    const illegal = applyExploreMove(f2.fen, 'e2', 'e4');
    assert.equal(illegal, null);
  });

  it('applyExploreUciMove handles valid UCI strings and rejects malformed ones', () => {
    const frame = applyExploreUciMove(WHITE_FEN, 'g1f3');
    assert.equal(frame?.san, 'Nf3');
    assert.equal(applyExploreUciMove(WHITE_FEN, 'z9'), null);
  });

  it('stepNextPvMove walks PV step-by-step and returns null on divergence or end', () => {
    const pv = ['e2e4', 'e7e5', 'g1f3'];
    const history: PuzzleExploreFrame[] = [];

    const step0 = stepNextPvMove(WHITE_FEN, pv, history);
    assert.equal(step0?.san, 'e4');
    history.push(step0!);

    const step1 = stepNextPvMove(WHITE_FEN, pv, history);
    assert.equal(step1?.san, 'e5');
    history.push(step1!);

    const step2 = stepNextPvMove(WHITE_FEN, pv, history);
    assert.equal(step2?.san, 'Nf3');
    history.push(step2!);

    // End of PV
    assert.equal(stepNextPvMove(WHITE_FEN, pv, history), null);

    // Diverged branch
    const alt = applyExploreMove(WHITE_FEN, 'd2', 'd4');
    assert.ok(alt);
    assert.equal(stepNextPvMove(WHITE_FEN, pv, [alt]), null);
  });

  it('formatExploreLine formats exact move numbers for White and Black puzzle FENs', () => {
    const w1 = applyExploreMove(WHITE_FEN, 'e2', 'e4')!;
    const w2 = applyExploreMove(w1.fen, 'e7', 'e5')!;
    const w3 = applyExploreMove(w2.fen, 'g1', 'f3')!;
    assert.equal(formatExploreLine(WHITE_FEN, [w1, w2, w3]), '1. e4 e5 2. Nf3');

    const b1 = applyExploreMove(BLACK_FEN, 'g7', 'g6')!;
    const b2 = applyExploreMove(b1.fen, 'c1', 'c8')!;
    assert.equal(formatExploreLine(BLACK_FEN, [b1, b2]), '29...g6 30. Rc8+');
    assert.equal(formatExploreLine(BLACK_FEN, []), '');
  });

  it('resolveExploreFenAtCursor steps non-destructively forward and backward', () => {
    const f1 = applyExploreMove(WHITE_FEN, 'e2', 'e4')!;
    const f2 = applyExploreMove(f1.fen, 'e7', 'e5')!;
    const history = [f1, f2];

    assert.equal(resolveExploreFenAtCursor(WHITE_FEN, history, 0), WHITE_FEN);
    assert.equal(resolveExploreFenAtCursor(WHITE_FEN, history, 1), f1.fen);
    assert.equal(resolveExploreFenAtCursor(WHITE_FEN, history, 2), f2.fen);
    assert.equal(resolveExploreFenAtCursor(WHITE_FEN, history, 1), f1.fen);
    assert.equal(resolveExploreFenAtCursor(WHITE_FEN, history, 0), WHITE_FEN);
  });

  it('branchExploreHistory replaces the tail when playing from an earlier cursor', () => {
    const f1 = applyExploreMove(WHITE_FEN, 'e2', 'e4')!;
    const f2 = applyExploreMove(f1.fen, 'e7', 'e5')!;
    const f3 = applyExploreMove(f2.fen, 'g1', 'f3')!;
    const alt = applyExploreMove(f1.fen, 'c7', 'c5')!;

    const branched = branchExploreHistory([f1, f2, f3], 1, alt);
    assert.equal(branched.cursor, 2);
    assert.deepEqual(
      branched.history.map((f) => f.san),
      ['e4', 'c5']
    );
  });

  it('isEditableKeyboardTarget ignores inputs, textareas, selects, and contenteditable', () => {
    assert.equal(isEditableKeyboardTarget({ tagName: 'INPUT' } as unknown as EventTarget), true);
    assert.equal(isEditableKeyboardTarget({ tagName: 'textarea' } as unknown as EventTarget), true);
    assert.equal(isEditableKeyboardTarget({ tagName: 'SELECT' } as unknown as EventTarget), true);
    assert.equal(isEditableKeyboardTarget({ tagName: 'DIV', isContentEditable: true } as unknown as EventTarget), true);
    assert.equal(isEditableKeyboardTarget({ tagName: 'DIV', isContentEditable: false } as unknown as EventTarget), false);
    assert.equal(isEditableKeyboardTarget(null), false);
  });

  it('inspectTerminalBoardState detects checkmate and resolvePuzzleBoardArrows returns [] on checkmate', () => {
    const CHECKMATE_FEN = 'rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR w KQkq - 1 3';
    assert.deepEqual(inspectTerminalBoardState(CHECKMATE_FEN), { isGameOver: true, label: 'Checkmate' });
    assert.deepEqual(inspectTerminalBoardState(WHITE_FEN), { isGameOver: false, label: null });

    const arrows = resolvePuzzleBoardArrows({
      currentBoardFen: CHECKMATE_FEN,
      puzzleFen: WHITE_FEN,
      puzzleBestMoveUci: 'd8h4',
      exploreMode: true,
      exploreCursor: 1,
      exploreBestMoveUci: 'e2e4',
      exploreBestMoveSan: 'e4',
      hintUsed: true,
      solveState: 'solved',
    });
    assert.deepEqual(arrows, []);
  });

  it('resolvePuzzleBoardArrows never falls back to puzzle arrow when exploreCursor > 0', () => {
    const f1 = applyExploreMove(WHITE_FEN, 'e2', 'e4')!;
    const arrows = resolvePuzzleBoardArrows({
      currentBoardFen: f1.fen,
      puzzleFen: WHITE_FEN,
      puzzleBestMoveUci: 'e2e4',
      exploreMode: true,
      exploreCursor: 1,
      exploreBestMoveUci: null,
      exploreBestMoveSan: null,
      hintUsed: true,
      solveState: 'solved',
    });
    assert.deepEqual(arrows, []);
  });
});
