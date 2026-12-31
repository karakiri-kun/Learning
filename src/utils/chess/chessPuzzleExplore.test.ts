import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  applyExploreMove,
  applyExploreUciMove,
  branchExploreHistory,
  evaluatePuzzleAttempt,
  formatExploreLine,
  inspectTerminalBoardState,
  isEditableKeyboardTarget,
  resolveExploreFenAtCursor,
  resolvePuzzleBoardArrows,
  stepNextPvMove,
  type PuzzleExploreFrame,
} from './chessPuzzleExplore.ts';
import type { ChessBlunderPuzzle } from './chessTypes.ts';
import type { UciEngineClient } from './uciEngineClient.ts';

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

  it('evaluatePuzzleAttempt returns causal refutation feedback on wrong move', async () => {
    const puzzle = {
      id: 'p1',
      fen: '6k1/5ppp/8/8/8/8/5PPP/4K3 w - - 0 1',
      sideToMove: 'w',
      bestMoveUci: 'e1e2',
      bestMoveSan: 'Ke2',
      playedMoveSan: 'Kd1',
      openingName: 'Endgame',
      evalBeforeCp: 200,
      winDropPct: 25,
      pv: ['e1e2'],
      fsrs: { due: 0, stability: 1, difficulty: 5, elapsed_days: 0, scheduled_days: 0, reps: 0, lapses: 0, state: 0, last_review: null },
    } as unknown as ChessBlunderPuzzle;
    const mockEngine = {
      evaluatePosition: async () => ({
        cp: -150,
        mate: null,
        bestMove: 'e1d2',
        depth: 8,
        pv: ['e1d2'],
      }),
    } as unknown as UciEngineClient;

    const outcome = await evaluatePuzzleAttempt({
      puzzle,
      moveSan: 'Ke1',
      playedUci: 'd1e1',
      afterFen: '6k1/5ppp/8/8/8/8/5PPP/4K3 w - - 0 1',
      isCheckmate: false,
      failedOnce: false,
      hintUsed: false,
      getEngine: () => mockEngine,
    });
    assert.equal(outcome.accepted, false);
    assert.equal(outcome.isAlternateWin, false);
    assert.equal(outcome.refutationSan, 'Kd2');
    assert.equal(outcome.refutationUci, 'e1d2');
    assert.match(outcome.feedback, /allows Kd2/);
    assert.match(outcome.feedback, /eval/);
  });

  it('resolvePuzzleBoardArrows renders crimson refutation arrow on wrong move', () => {
    const arrows = resolvePuzzleBoardArrows({
      currentBoardFen: WHITE_FEN,
      puzzleFen: WHITE_FEN,
      puzzleBestMoveUci: 'e2e4',
      exploreMode: false,
      exploreCursor: 0,
      hintUsed: false,
      solveState: 'wrong',
      wrongRefutationUci: 'd3b1',
    });
    assert.deepEqual(arrows, [
      { from: 'd3', to: 'b1', color: 'rgba(248, 113, 113, 0.92)' },
    ]);
  });

  it('evaluatePuzzleAttempt accepts alternate winning move (forced mate or equivalent advantage)', async () => {
    const blackPuzzle = {
      id: 'p2',
      fen: BLACK_FEN,
      sideToMove: 'b',
      bestMoveUci: 'g7g6',
      bestMoveSan: 'g6',
      playedMoveSan: 'h6',
      openingName: 'Endgame',
      evalBeforeCp: -820,
      winDropPct: 30,
      pv: ['g7g6'],
      fsrs: { due: 0, stability: 1, difficulty: 5, elapsed_days: 0, scheduled_days: 0, reps: 0, lapses: 0, state: 0, last_review: null },
    } as unknown as ChessBlunderPuzzle;

    const mateEngine = {
      evaluatePosition: async () => ({ cp: -9999, mate: -2, bestMove: null, depth: 8, pv: [] }),
    } as unknown as UciEngineClient;
    const mateOutcome = await evaluatePuzzleAttempt({
      puzzle: blackPuzzle,
      moveSan: 'g5',
      playedUci: 'g7g5',
      afterFen: BLACK_FEN,
      isCheckmate: false,
      failedOnce: false,
      hintUsed: false,
      getEngine: () => mateEngine,
    });
    assert.equal(mateOutcome.accepted, true);
    assert.equal(mateOutcome.isAlternateWin, true);

    const cpEngine = {
      evaluatePosition: async () => ({ cp: -800, mate: null, bestMove: null, depth: 8, pv: [] }),
    } as unknown as UciEngineClient;
    const cpOutcome = await evaluatePuzzleAttempt({
      puzzle: blackPuzzle,
      moveSan: 'f6',
      playedUci: 'f7f6',
      afterFen: BLACK_FEN,
      isCheckmate: false,
      failedOnce: false,
      hintUsed: false,
      getEngine: () => cpEngine,
    });
    assert.equal(cpOutcome.accepted, true);
    assert.equal(cpOutcome.isAlternateWin, true);
  });

  it('evaluatePuzzleAttempt accepts exact bestMoveUci without calling getEngine', async () => {
    let called = false;
    const puzzle = {
      id: 'p3',
      fen: WHITE_FEN,
      sideToMove: 'w',
      bestMoveUci: 'e2e4',
      bestMoveSan: 'e4',
      playedMoveSan: 'a3',
      openingName: 'Opening',
      evalBeforeCp: 50,
      winDropPct: 20,
      pv: ['e2e4'],
      fsrs: { due: 0, stability: 1, difficulty: 5, elapsed_days: 0, scheduled_days: 0, reps: 0, lapses: 0, state: 0, last_review: null },
    } as unknown as ChessBlunderPuzzle;
    const mockEngine = {
      evaluatePosition: async () => {
        called = true;
        return { cp: 0, mate: null, bestMove: null, depth: 8, pv: [] };
      },
    } as unknown as UciEngineClient;

    const outcome = await evaluatePuzzleAttempt({
      puzzle,
      moveSan: 'e4',
      playedUci: 'e2e4',
      afterFen: WHITE_FEN,
      isCheckmate: false,
      failedOnce: false,
      hintUsed: false,
      getEngine: () => mockEngine,
    });
    assert.equal(outcome.accepted, true);
    assert.equal(outcome.isAlternateWin, false);
    assert.equal(called, false);
  });

  it('evaluatePuzzleAttempt distinguishes underpromotion bestMoveUci from queen promotion', async () => {
    const promoPuzzle = {
      id: 'p-promo',
      fen: '7k/P7/8/8/8/8/8/K7 w - - 0 1',
      sideToMove: 'w',
      bestMoveUci: 'a7a8n',
      bestMoveSan: 'a8=N',
      playedMoveSan: 'Kb1',
      openingName: 'Endgame',
      evalBeforeCp: 500,
      winDropPct: 30,
      pv: ['a7a8n'],
      fsrs: { due: 0, stability: 1, difficulty: 5, elapsed_days: 0, scheduled_days: 0, reps: 0, lapses: 0, state: 0, last_review: null },
    } as unknown as ChessBlunderPuzzle;

    const exact = await evaluatePuzzleAttempt({
      puzzle: promoPuzzle,
      moveSan: 'a8=N',
      playedUci: 'a7a8n',
      afterFen: 'N6k/8/8/8/8/8/8/K7 b - - 0 1',
      isCheckmate: false,
      failedOnce: false,
      hintUsed: false,
    });
    assert.equal(exact.accepted, true);

    const wrongPromo = await evaluatePuzzleAttempt({
      puzzle: promoPuzzle,
      moveSan: 'a8=Q',
      playedUci: 'a7a8q',
      afterFen: 'Q6k/8/8/8/8/8/8/K7 b - - 0 1',
      isCheckmate: false,
      failedOnce: false,
      hintUsed: false,
    });
    assert.equal(wrongPromo.accepted, false);
  });

  it('applyExploreMove preserves promotion and stepNextPvMove enforces 5-char promotion UCI', () => {
    const promoFen = '7k/P7/8/8/8/8/8/K7 w - - 0 1';
    const pv = ['a7a8q', 'h8g7'];

    const queenFrame = applyExploreMove(promoFen, 'a7', 'a8', 'q');
    assert.ok(queenFrame);
    assert.equal(queenFrame.promotion, 'q');

    const knightFrame = applyExploreMove(promoFen, 'a7', 'a8', 'n');
    assert.ok(knightFrame);
    assert.equal(knightFrame.promotion, 'n');

    const nextAfterQueen = stepNextPvMove(promoFen, pv, [queenFrame]);
    assert.ok(nextAfterQueen);
    assert.equal(nextAfterQueen.san, 'Kg7');

    assert.equal(stepNextPvMove(promoFen, pv, [knightFrame]), null);
  });
});
