import { Chess, type Square } from 'chess.js';

export type ChessPromotionPiece = 'q' | 'r' | 'b' | 'n';

export interface ChessMoveOutcome {
  from: string;
  to: string;
  fen: string;
}

export interface ChessSelectionTransition {
  nextSelected: string | null;
  moved?: ChessMoveOutcome;
}

export type KingThreatState = { readonly square: string; readonly kind: 'check' | 'checkmate' } | null;

/**
 * Inspects a FEN position and returns the threatened King's square and severity
 * (`check` or `checkmate`), or `null` if the side to move is not in check.
 */
export function inspectKingThreat(fen: string): KingThreatState {
  try {
    const chess = new Chess(fen);
    if (!chess.inCheck()) return null;
    const turn = chess.turn();
    const board = chess.board();
    for (let r = 0; r < 8; r += 1) {
      for (let f = 0; f < 8; f += 1) {
        const piece = board[r][f];
        if (piece && piece.type === 'k' && piece.color === turn) {
          return { square: piece.square, kind: chess.isCheckmate() ? 'checkmate' : 'check' };
        }
      }
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Returns true iff moving from `from` to `to` in `fen` is a legal pawn promotion.
 */
export function isPawnPromotionMove(fen: string, from: string, to: string): boolean {
  try {
    const chess = new Chess(fen);
    return chess
      .moves({ square: from as Square, verbose: true })
      .some((m) => m.to === to && Boolean(m.promotion));
  } catch {
    return false;
  }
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
  allowedColor?: 'w' | 'b',
  promotion: ChessPromotionPiece = 'q'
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
        promotion,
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
  allowedColor?: 'w' | 'b',
  promotion: ChessPromotionPiece = 'q'
): { nextSelected: null; moved?: ChessMoveOutcome } {
  const activeColor = allowedColor ?? chess.turn();
  if (chess.turn() !== activeColor || from === to) {
    return { nextSelected: null };
  }

  try {
    const moved = chess.move({
      from: from as Square,
      to: to as Square,
      promotion,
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
