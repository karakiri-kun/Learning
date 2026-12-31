/**
 * Pure exploration-mode helpers for post-puzzle board simulation and PV stepping.
 * Allows learners to play legal two-sided continuations, step through engine PV
 * lines, undo moves, and reset to the puzzle position without mutating FSRS state.
 */

import { Chess, type Square } from 'chess.js';
import { formatNumberedPvLine } from './chessDossierCompiler.ts';

export interface PuzzleExploreFrame {
  readonly fen: string;
  readonly san: string;
  readonly from: string;
  readonly to: string;
  readonly captured?: string;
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
    const expected = pv[i]?.trim().slice(0, 4);
    const actual = `${history[i].from}${history[i].to}`;
    if (!expected || actual !== expected) {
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
}): Array<{ from: string; to: string; color: string }> {
  if (!params.currentBoardFen || inspectTerminalBoardState(params.currentBoardFen).isGameOver) {
    return [];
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
