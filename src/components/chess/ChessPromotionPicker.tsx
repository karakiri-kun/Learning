import { memo, useEffect } from 'react';
import type { ChessPromotionPiece } from '../../utils/chess/chessSelectionReducer';

export interface ChessPromotionPickerProps {
  color: 'w' | 'b';
  onSelect: (piece: ChessPromotionPiece) => void;
  onCancel: () => void;
}

const PROMOTION_OPTIONS: readonly { piece: ChessPromotionPiece; code: string; label: string }[] = [
  { piece: 'q', code: 'Q', label: 'Queen' },
  { piece: 'r', code: 'R', label: 'Rook' },
  { piece: 'b', code: 'B', label: 'Bishop' },
  { piece: 'n', code: 'N', label: 'Knight' },
];

export const ChessPromotionPicker = memo(function ChessPromotionPicker({
  color,
  onSelect,
  onCancel,
}: ChessPromotionPickerProps) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        onCancel();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onCancel]);

  return (
    <div
      role="dialog"
      aria-label="Choose promotion piece"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) {
          e.stopPropagation();
          onCancel();
        }
      }}
      className="absolute inset-0 z-20 flex items-center justify-center rounded-xl bg-surface-canvas/70 backdrop-blur-[2px]"
    >
      <div
        onPointerDown={(e) => e.stopPropagation()}
        className="flex flex-col items-center gap-2 rounded-xl border border-strong bg-surface-elevated p-3 shadow-lg"
      >
        <span className="text-xs font-medium text-ink-primary">Promote pawn</span>
        <div className="flex items-center gap-2">
          {PROMOTION_OPTIONS.map(({ piece, code, label }) => (
            <button
              key={piece}
              type="button"
              aria-label={`Promote to ${label}`}
              onClick={() => onSelect(piece)}
              className="flex flex-col items-center gap-1 rounded-lg border border-subtle bg-surface-panel p-2 text-ink-primary transition-colors hover:border-strong hover:bg-surface-interactive cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
            >
              <img src={`/chess-pieces/${color}${code}.svg`} alt="" aria-hidden="true" className="h-9 w-9 select-none pointer-events-none" />
              <span className="text-[11px] font-medium">{label}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
});
