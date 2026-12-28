import type { Chess, Square } from 'chess.js';

export interface ChessMoveOutcome {
  from: string;
  to: string;
  fen: string;
}

export interface ChessSelectionTransition {
  nextSelected: string | null;
  moved?: ChessMoveOutcome;
}

/**
 * Pure state-machine transition for clicking a square on a direct-manipulation chess board.
 *
 * Enforces the 4 direct-manipulation transitions:
 * 1. Move execution: selected(A) + legal target B -> move & null
 * 2. Same-target toggle cancellation: selected(A) + click A -> null
 * 3. State overtake / fresh selection: click own piece B -> selected(B)
 * 4. Empty-space / opponent-piece cancellation: otherwise -> null
 */
export function applySquareSelectionClick(
  chess: Chess,
  selectedSquare: string | null,
  clickedSquare: string,
  allowedColor?: 'w' | 'b'
): ChessSelectionTransition {
  const activeColor = allowedColor ?? chess.turn();
  if (chess.turn() !== activeColor) {
    return { nextSelected: null };
  }

  // 1. Move execution
  if (selectedSquare && selectedSquare !== clickedSquare) {
    try {
      const moved = chess.move({
        from: selectedSquare as Square,
        to: clickedSquare as Square,
        promotion: 'q',
      });
      if (moved) {
        return {
          nextSelected: null,
          moved: { from: moved.from, to: moved.to, fen: chess.fen() },
        };
      }
    } catch {
      // Fall through to cancellation / state overtake checks
    }
  }

  // 2. Same-square toggle cancellation
  if (selectedSquare === clickedSquare) {
    return { nextSelected: null };
  }

  // 3. State overtake / fresh selection
  const piece = chess.get(clickedSquare as Square);
  if (piece && piece.color === activeColor) {
    return { nextSelected: clickedSquare };
  }

  // 4. Empty-space / opponent-piece cancellation
  return { nextSelected: null };
}

/**
 * Atomic drag-and-drop move transition.
 *
 * Executes directly against the chess engine without relying on stale async click state,
 * and always returns `nextSelected: null`.
 */
export function applyAtomicPieceDrop(
  chess: Chess,
  from: string,
  to: string,
  allowedColor?: 'w' | 'b'
): { nextSelected: null; moved?: ChessMoveOutcome } {
  const activeColor = allowedColor ?? chess.turn();
  if (chess.turn() !== activeColor || from === to) {
    return { nextSelected: null };
  }

  try {
    const moved = chess.move({
      from: from as Square,
      to: to as Square,
      promotion: 'q',
    });
    if (moved) {
      return {
        nextSelected: null,
        moved: { from: moved.from, to: moved.to, fen: chess.fen() },
      };
    }
  } catch {
    // Invalid drop cancels cleanly
  }

  return { nextSelected: null };
}
