import { memo, useMemo } from 'react';
import { RotateCcw } from 'lucide-react';
import {
  decodeBinaryFraction,
  toggleFractionBit,
} from '../../utils/math/foundationsEngine';

interface FractionFoundationsLabProps {
  mask: number;
  targetValue: number;
  targetLabel: string;
  onChangeMask: (nextMask: number) => void;
}

const SLICE_COLORS = [
  'bg-sky-400',
  'bg-cyan-400',
  'bg-teal-400',
  'bg-emerald-400',
  'bg-amber-400',
  'bg-violet-400',
] as const;

/**
 * Ground-zero Binary Fractions sandbox (`0. b1 b2 b3 b4 b5 b6` -> ½, ¼, ⅛, ¹⁄₁₆, ¹⁄₃₂, ¹⁄₆₄).
 * Uses a proportional 0..1.0 bar with a visible target marker so learners physically SEE
 * why 0.75 lands exact (½ + ¼) while 0.10 always leaves a tiny residual gap.
 */
export const FractionFoundationsLab = memo(function FractionFoundationsLab({
  mask,
  targetValue,
  targetLabel,
  onChangeMask,
}: FractionFoundationsLabProps) {
  const breakdown = useMemo(() => decodeBinaryFraction(mask), [mask]);
  const delta = breakdown.value - targetValue;
  const isExactHit = Math.abs(delta) < 1e-9;
  const targetPct = Math.min(100, Math.max(0, targetValue * 100));

  const decimalText =
    breakdown.value === 0
      ? '0.0'
      : Number(breakdown.value.toFixed(6)).toString();

  return (
    <div data-testid="fraction-foundations-lab" className="space-y-4">
      {/* Top Readout: Binary Fractional Notation vs Exact Decimal Value */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-3.5 border-b border-white/[0.08]">
        <div className="space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[11px] font-mono uppercase tracking-wider text-sky-300 font-semibold">
              Right of the Binary Point · Base 2 Fractions
            </span>
            {breakdown.mask > 0 && (
              <button
                type="button"
                onClick={() => onChangeMask(0)}
                className="text-[11px] font-mono text-[var(--text-muted)] hover:text-white inline-flex items-center gap-1 transition-colors"
              >
                <RotateCcw className="w-3 h-3" aria-hidden="true" />
                <span>Reset</span>
              </button>
            )}
          </div>
          <div className="flex items-baseline gap-3 flex-wrap">
            <span
              data-testid="fraction-found-binary"
              title="Subscript ₂ means base-2 (binary)"
              className="text-xl sm:text-2xl font-mono font-semibold text-sky-200 tabular-nums"
            >
              {breakdown.binaryString}
              <sub className="text-xs text-[var(--text-muted)] ml-0.5">2</sub>
            </span>
            <span className="text-xs font-mono text-[var(--text-muted)]">
              {breakdown.activeTerms.length > 0
                ? `= ${breakdown.activeTerms.join(' + ')}`
                : '= 0 (flip a fraction switch below)'}
            </span>
          </div>
          <p className="text-[11px] text-[var(--text-muted)]">
            That dot is called the <strong className="text-[var(--text-secondary)]">binary point</strong> (base-2’s decimal point). Subscript <span className="font-mono">₂</span> = binary · Negative powers of 2 divide by 2 (2⁻¹ = ½, 2⁻² = ¼).
          </p>
        </div>

        <div className="sm:text-right shrink-0">
          <div className="text-[10px] font-mono uppercase tracking-widest text-[var(--text-muted)]">
            Decimal Value
          </div>
          <div
            data-testid="fraction-found-decimal"
            className="text-2xl sm:text-3xl font-mono font-bold text-[var(--text-primary)] tabular-nums leading-none mt-0.5"
          >
            {decimalText}
          </div>
        </div>
      </div>

      {/* Visual Proportional Bar (0.0 to 1.0) with Target Line */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2 text-xs font-mono flex-wrap">
          <span className="text-[var(--text-secondary)]">
            Filled fraction of 1.0
          </span>
          <span
            className={`tabular-nums font-medium ${
              isExactHit ? 'text-emerald-300' : 'text-amber-300'
            }`}
          >
            {targetLabel}: {targetValue}{' '}
            {isExactHit
              ? '(Exact dyadic match!)'
              : `(${delta >= 0 ? '+' : ''}${delta.toFixed(5)} representation error)`}
          </span>
        </div>

        <div className="relative pt-5 pb-1">
          {/* Target Marker Flag */}
          <div
            className="absolute top-0 -translate-x-1/2 flex flex-col items-center pointer-events-none transition-all duration-200"
            style={{ left: `${targetPct}%` }}
          >
            <span className="text-[10px] font-mono font-semibold text-amber-300 whitespace-nowrap">
              {targetValue}
            </span>
            <span className="w-0.5 h-2.5 bg-amber-300/80" />
          </div>

          {/* 0..1 Track */}
          <div className="relative h-8 w-full rounded-xl bg-[#090D14] border border-white/[0.09] overflow-hidden flex">
            {breakdown.bits.map((bit, idx) =>
              bit.value === 1 ? (
                <div
                  key={bit.index}
                  style={{ width: `${bit.decimalValue * 100}%` }}
                  className={`${SLICE_COLORS[idx]} h-full border-r border-[#090D14]/60 flex items-center justify-center text-[11px] font-mono font-bold text-[#071018] transition-all duration-200 overflow-hidden`}
                  title={`${bit.label} (${bit.decimalValue})`}
                >
                  {bit.decimalValue >= 0.125 ? bit.label : ''}
                </div>
              ) : null
            )}

            {/* Vertical Target Line across the bar */}
            <div
              aria-hidden="true"
              className="absolute top-0 bottom-0 w-0.5 bg-amber-300 shadow-[0_0_10px_rgba(252,211,77,0.75)] transition-all duration-200"
              style={{ left: `${targetPct}%` }}
            />
          </div>

          <div className="flex items-center justify-between text-[10px] font-mono text-[var(--text-muted)] mt-1.5 tabular-nums">
            <span>0.0</span>
            <span>0.25</span>
            <span>0.50</span>
            <span>0.75</span>
            <span>1.0</span>
          </div>
        </div>
      </div>

      {/* 6 Tactile Fractional Switches */}
      <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
        {breakdown.bits.map((bit) => {
          const isOn = bit.value === 1;
          return (
            <button
              key={bit.index}
              type="button"
              data-testid={`fraction-switch-${bit.denominator}`}
              aria-pressed={isOn}
              aria-label={`Fraction ${bit.label} (${bit.decimalValue}), currently ${isOn ? 'ON' : 'OFF'}`}
              onClick={() => onChangeMask(toggleFractionBit(breakdown.mask, bit.index))}
              className={`rounded-xl border p-2 sm:p-2.5 flex flex-col items-center gap-1 transition-all duration-150 ${
                isOn
                  ? 'bg-sky-500/20 border-sky-400/75 text-white'
                  : 'bg-white/[0.025] border-white/[0.08] text-[var(--text-secondary)] hover:bg-white/[0.06] hover:border-white/[0.16]'
              }`}
            >
              <span className="text-xs sm:text-sm font-mono font-bold text-sky-200 leading-none">
                {bit.label}
              </span>
              <span className="text-[9.5px] font-mono text-[var(--text-muted)]/80 leading-none">
                2<sup>−{Math.abs(bit.exponent)}</sup>
              </span>
              <span
                className={`text-lg sm:text-xl font-mono font-bold tabular-nums leading-tight ${
                  isOn ? 'text-white' : 'text-[var(--text-muted)]/60'
                }`}
              >
                {bit.value}
              </span>
              <span className="text-[10px] font-mono text-[var(--text-muted)] tabular-nums">
                {bit.decimalValue}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
});
