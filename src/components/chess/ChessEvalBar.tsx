import { memo } from 'react';
import { formatEvalLabel } from '../../utils/chess/uciEngineClient';

export interface ChessEvalBarProps {
  cp: number;
  mate: number | null;
  winChancePct: number;
  flipped?: boolean;
  className?: string;
}

/**
 * Calm vertical evaluation bar showing White vs. Black win-chance proportion.
 * Always displays White's score readout in font-mono tabular-nums.
 */
export const ChessEvalBar = memo(function ChessEvalBar({
  cp,
  mate,
  winChancePct,
  flipped = false,
  className = '',
}: ChessEvalBarProps) {
  const clampedPct = Math.max(4, Math.min(96, winChancePct));
  const label = formatEvalLabel(cp, mate);
  const whiteWinning = mate !== null ? mate > 0 : cp >= 0;

  return (
    <div
      data-testid="chess-eval-bar"
      aria-label={`Engine evaluation ${label}`}
      className={`relative w-7 shrink-0 self-stretch rounded-lg overflow-hidden border border-subtle bg-surface-canvas flex flex-col justify-between select-none ${className}`}
    >
      {/* Dynamic fill: White portion rises from bottom (or top when flipped) */}
      <div
        className={`w-full bg-surface-elevated transition-[height] duration-300 ${
          flipped ? 'order-first' : 'order-last'
        }`}
        style={{ height: `${clampedPct}%` }}
      />
      <div
        className={`w-full flex-1 bg-black/55 ${flipped ? 'order-last' : 'order-first'}`}
      />
      <span
        className={`pointer-events-none absolute inset-x-0 text-center font-mono text-[11px] font-semibold tabular-nums leading-none ${
          whiteWinning
            ? flipped
              ? 'top-1.5 text-ink-primary'
              : 'bottom-1.5 text-ink-primary'
            : flipped
              ? 'bottom-1.5 text-ink-secondary'
              : 'top-1.5 text-ink-secondary'
        }`}
      >
        {label}
      </span>
    </div>
  );
});
