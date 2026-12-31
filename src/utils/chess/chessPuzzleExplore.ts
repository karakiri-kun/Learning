/**
 * Pure exploration-mode helpers for post-puzzle board simulation and PV stepping.
 * Allows learners to play legal two-sided continuations, step through engine PV
 * lines, undo moves, and reset to the puzzle position without mutating FSRS state.
 */

import { Chess, type Square } from 'chess.js';
import { formatNumberedPvLine } from './chessDossierCompiler.ts';
import type { ChessBlunderPuzzle } from './chessTypes.ts';
import { formatEvalLabel, type UciEngineClient } from './uciEngineClient.ts';

export interface PuzzleAttemptOutcome {
  readonly accepted: boolean;
  readonly isAlternateWin: boolean;
  readonly feedback: string;
  readonly refutationSan: string | null;
  readonly refutationUci: string | null;
}

export async function evaluatePuzzleAttempt(params: {
  readonly puzzle: ChessBlunderPuzzle;
  readonly moveSan: string;
  readonly playedUci: string;
  readonly afterFen: string;
  readonly isCheckmate: boolean;
  readonly failedOnce: boolean;
  readonly hintUsed: boolean;
  readonly getEngine?: () => UciEngineClient;
}): Promise<PuzzleAttemptOutcome> {
  const matchesBestMove =
    params.puzzle.bestMoveUci.length === 5
      ? params.playedUci === params.puzzle.bestMoveUci
      : params.playedUci.startsWith(params.puzzle.bestMoveUci.slice(0, 4));
  if (matchesBestMove || params.isCheckmate) {
    const tag = params.failedOnce
      ? 'Retry scheduled'
      : params.hintUsed
        ? 'Hard · hint used'
        : 'Good · scheduled with FSRS-6';
    return {
      accepted: true,
      isAlternateWin: false,
      refutationSan: null,
      refutationUci: null,
      feedback: `Best move found: ${params.moveSan}! (${tag})`,
    };
  }

  if (params.getEngine) {
    try {
      const res = await params.getEngine().evaluatePosition(params.afterFen, {
        depth: 8,
        movetimeMs: 120,
      });
      const refutationSan = res.bestMove
        ? (applyExploreUciMove(params.afterFen, res.bestMove)?.san ?? null)
        : null;
      const sign = params.puzzle.sideToMove === 'w' ? 1 : -1;
      const moverMate = res.mate !== null ? res.mate * sign : null;
      const moverCpAfter = res.cp * sign;
      const moverCpBefore = params.puzzle.evalBeforeCp * sign;
      const cpDrop = moverCpBefore - moverCpAfter;
      const isForcedMateForMover = moverMate !== null && moverMate > 0;
      const isEquivalentWin =
        isForcedMateForMover || (cpDrop <= 80 && moverCpAfter >= 150);

      if (isEquivalentWin) {
        return {
          accepted: true,
          isAlternateWin: true,
          refutationSan: null,
          refutationUci: null,
          feedback: `Strong move! ${params.moveSan} also wins (${formatEvalLabel(res.cp, res.mate)}). Engine's #1 was ${params.puzzle.bestMoveSan}.`,
        };
      }

      const beforeLabel = formatEvalLabel(params.puzzle.evalBeforeCp, null);
      const afterLabel = formatEvalLabel(res.cp, res.mate);
      const whyPart = refutationSan
        ? `allows ${refutationSan} (eval ${beforeLabel} → ${afterLabel})`
        : `drops advantage (eval ${beforeLabel} → ${afterLabel})`;
      return {
        accepted: false,
        isAlternateWin: false,
        refutationSan,
        refutationUci: res.bestMove ?? null,
        feedback: `Not quite — ${params.moveSan} ${whyPart}. Try again or show hint.`,
      };
    } catch {
      // Fall through to generic offline/error message
    }
  }

  return {
    accepted: false,
    isAlternateWin: false,
    refutationSan: null,
    refutationUci: null,
    feedback: `Not quite — ${params.moveSan} misses the best continuation. Try again or show hint.`,
  };
}

export interface PuzzleExploreFrame {
  readonly fen: string;
  readonly san: string;
  readonly from: string;
  readonly to: string;
  readonly captured?: string;
  readonly promotion?: string;
}

export function applyExploreMove(
  currentFen: string,
  from: string,
  to: string,
  promotion: string = 'q'
): PuzzleExploreFrame | null {
  try {
    const chess = new Chess(currentFen);
    const moved = chess.move({
      from: from as Square,
      to: to as Square,
      promotion: promotion as 'q' | 'r' | 'b' | 'n',
    });
    if (!moved) return null;
    return {
      fen: chess.fen(),
      san: moved.san,
      from: moved.from,
      to: moved.to,
      captured: moved.captured,
      promotion: moved.promotion,
    };
  } catch {
    return null;
  }
}

export function applyExploreUciMove(
  currentFen: string,
  uci: string
): PuzzleExploreFrame | null {
  const clean = uci.trim();
  if (clean.length < 4) return null;
  const from = clean.slice(0, 2);
  const to = clean.slice(2, 4);
  const promotion = clean[4];
  return applyExploreMove(currentFen, from, to, promotion);
}

export function stepNextPvMove(
  puzzleFen: string,
  pv: readonly string[],
  history: readonly PuzzleExploreFrame[]
): PuzzleExploreFrame | null {
  if (pv.length === 0 || history.length >= pv.length) return null;
  for (let i = 0; i < history.length; i++) {
    const expected = pv[i]?.trim().toLowerCase();
    const actual = `${history[i].from}${history[i].to}${history[i].promotion ?? ''}`.toLowerCase();
    if (!expected) return null;
    if (expected.length === 5) {
      if (actual !== expected) return null;
    } else if (!actual.startsWith(expected.slice(0, 4))) {
      return null;
    }
  }
  const latestFen = history.length > 0 ? history[history.length - 1].fen : puzzleFen;
  return applyExploreUciMove(latestFen, pv[history.length]);
}

export function formatExploreLine(
  puzzleFen: string,
  history: readonly PuzzleExploreFrame[]
): string {
  if (history.length === 0) return '';
  return formatNumberedPvLine(
    puzzleFen,
    history.map((h) => h.san)
  );
}

export function isEditableKeyboardTarget(target: EventTarget | null): boolean {
  if (!target || typeof target !== 'object') return false;
  const el = target as { tagName?: string; isContentEditable?: boolean };
  const tag = typeof el.tagName === 'string' ? el.tagName.toUpperCase() : '';
  return (
    tag === 'INPUT' ||
    tag === 'TEXTAREA' ||
    tag === 'SELECT' ||
    el.isContentEditable === true
  );
}

export function branchExploreHistory(
  history: readonly PuzzleExploreFrame[],
  cursor: number,
  nextFrame: PuzzleExploreFrame
): { readonly history: PuzzleExploreFrame[]; readonly cursor: number } {
  const clamped = Math.max(0, Math.min(cursor, history.length));
  const next = [...history.slice(0, clamped), nextFrame];
  return { history: next, cursor: next.length };
}

export function resolveExploreFenAtCursor(
  puzzleFen: string,
  history: readonly PuzzleExploreFrame[],
  cursor: number
): string {
  if (cursor <= 0) return puzzleFen;
  const idx = Math.min(cursor, history.length) - 1;
  return history[idx]?.fen ?? puzzleFen;
}

export function inspectTerminalBoardState(
  fen: string
): { readonly isGameOver: boolean; readonly label: string | null } {
  if (!fen) return { isGameOver: false, label: null };
  try {
    const chess = new Chess(fen);
    if (chess.isCheckmate()) return { isGameOver: true, label: 'Checkmate' };
    if (chess.isStalemate()) return { isGameOver: true, label: 'Stalemate' };
    if (chess.isDraw()) return { isGameOver: true, label: 'Draw' };
    return { isGameOver: false, label: null };
  } catch {
    return { isGameOver: false, label: null };
  }
}

export function resolvePuzzleBoardArrows(params: {
  readonly currentBoardFen: string;
  readonly puzzleFen: string;
  readonly puzzleBestMoveUci: string;
  readonly exploreMode: boolean;
  readonly exploreCursor: number;
  readonly exploreBestMoveUci?: string | null;
  readonly exploreBestMoveSan?: string | null;
  readonly hintUsed: boolean;
  readonly solveState: 'playing' | 'solved' | 'wrong';
  readonly wrongRefutationUci?: string | null;
}): Array<{ from: string; to: string; color: string }> {
  if (!params.currentBoardFen || inspectTerminalBoardState(params.currentBoardFen).isGameOver) {
    return [];
  }
  if (!params.exploreMode && params.solveState === 'wrong' && params.wrongRefutationUci && params.wrongRefutationUci.length >= 4) {
    return [
      {
        from: params.wrongRefutationUci.slice(0, 2),
        to: params.wrongRefutationUci.slice(2, 4),
        color: 'rgba(248, 113, 113, 0.92)',
      },
    ];
  }
  const puzzleArrowColor =
    params.solveState === 'solved' ? 'rgba(52, 211, 153, 0.85)' : 'rgba(56, 189, 248, 0.85)';
  if (params.exploreMode) {
    if (params.exploreBestMoveUci && params.exploreBestMoveSan) {
      return [
        {
          from: params.exploreBestMoveUci.slice(0, 2),
          to: params.exploreBestMoveUci.slice(2, 4),
          color: 'rgba(56, 189, 248, 0.85)',
        },
      ];
    }
    if (params.exploreCursor > 0) return [];
    if (params.hintUsed || params.solveState === 'solved') {
      return [
        {
          from: params.puzzleBestMoveUci.slice(0, 2),
          to: params.puzzleBestMoveUci.slice(2, 4),
          color: puzzleArrowColor,
        },
      ];
    }
    return [];
  }
  if ((params.hintUsed || params.solveState === 'solved') && params.currentBoardFen === params.puzzleFen) {
    return [
      {
        from: params.puzzleBestMoveUci.slice(0, 2),
        to: params.puzzleBestMoveUci.slice(2, 4),
        color: puzzleArrowColor,
      },
    ];
  }
  return [];
}
