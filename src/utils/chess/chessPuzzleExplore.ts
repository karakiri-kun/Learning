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
