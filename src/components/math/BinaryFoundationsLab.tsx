import { memo, useMemo } from 'react';
import { Minus, Plus, RotateCcw } from 'lucide-react';
import {
  decodeUint8Binary,
  stepUint8,
  toggleUint8Bit,
} from '../../utils/math/foundationsEngine';

interface BinaryFoundationsLabProps {
  value: number;
  onChangeValue: (nextValue: number) => void;
}

/**
 * Ground-zero interactive Base-10 vs Base-2 (8-bit) switchboard.
 * Teaches what a bit is, how place-value columns double (128..1), and how
 * binary addition carries over like an odometer — zero prior CS knowledge required.
 */
export const BinaryFoundationsLab = memo(function BinaryFoundationsLab({
  value,
  onChangeValue,
}: BinaryFoundationsLabProps) {
  const breakdown = useMemo(() => decodeUint8Binary(value), [value]);

  const activeSumText =
    breakdown.activeWeights.length === 0
      ? '0 (all switches OFF)'
      : `${breakdown.activeWeights.join(' + ')} = ${breakdown.value}`;

  return (
    <div data-testid="binary-foundations-lab" className="space-y-4">
      {/* Side-by-side mental model: Familiar Decimal (×10) vs Computer Binary (×2) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 pb-3.5 border-b border-white/[0.08]">
        {/* Everyday Decimal Columns */}
        <div className="rounded-xl bg-white/[0.025] border border-white/[0.07] p-3 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
                Everyday Decimal · Base 10
              </div>
              <div className="text-xs text-[var(--text-secondary)]">
                Each column is <strong className="text-[var(--text-primary)]">10×</strong> bigger (digits 0–9)
              </div>
            </div>
            <div className="inline-flex items-center gap-1 font-mono">
              <button
                type="button"
                data-testid="binary-found-dec-btn"
                aria-label="Subtract 1"
                onClick={() => onChangeValue(stepUint8(breakdown.value, -1))}
                className="w-7 h-7 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-[var(--text-secondary)] hover:text-white inline-flex items-center justify-center transition-colors"
              >
                <Minus className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                data-testid="binary-found-inc-btn"
                aria-label="Add 1"
                onClick={() => onChangeValue(stepUint8(breakdown.value, 1))}
                className="px-2.5 h-7 rounded-lg bg-white/[0.08] hover:bg-white/[0.16] text-xs font-semibold text-white inline-flex items-center gap-1 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>1</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            {breakdown.decimalPlaces.map(({ place, digit }) => (
              <div
                key={place}
                className="rounded-lg bg-[#090D14] border border-white/[0.06] py-1.5 px-2 text-center"
              >
                <div
                  className={`text-xl font-mono font-bold tabular-nums ${
                    digit > 0 || place === 1 ? 'text-[var(--text-primary)]' : 'text-[var(--text-muted)]/40'
                  }`}
                >
                  {digit}
                </div>
                <div className="text-[10px] font-mono text-[var(--text-muted)] tabular-nums">
                  × {place}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Live Decimal Value + Binary Readout */}
        <div className="rounded-xl bg-white/[0.025] border border-white/[0.07] p-3 flex flex-col justify-between gap-2">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="text-[11px] font-mono uppercase tracking-wider text-sky-300 font-semibold">
                Same Number in Binary · Base 2
              </div>
              <div className="text-xs text-[var(--text-secondary)]">
                Each wire is a <strong className="text-white">bit</strong> (0 = OFF, 1 = ON) — this base-2 system is called{' '}
                <strong className="text-sky-300">binary</strong>.
              </div>
            </div>
            {breakdown.value > 0 && (
              <button
                type="button"
                onClick={() => onChangeValue(0)}
                className="text-[11px] font-mono text-[var(--text-muted)] hover:text-white inline-flex items-center gap-1 transition-colors shrink-0"
              >
                <RotateCcw className="w-3 h-3" aria-hidden="true" />
                <span>Clear</span>
              </button>
            )}
          </div>

          <div className="flex items-baseline justify-between gap-4 flex-wrap">
            <div>
              <div className="text-[10px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
                8-Bit Pattern (1 Byte = 2 Nibbles)
              </div>
              <div
                data-testid="binary-found-bits-readout"
                className="text-lg sm:text-xl font-mono font-semibold text-sky-200 tracking-wider tabular-nums"
              >
                {breakdown.groupedBinary}
              </div>
            </div>
            <div className="text-right">
              <div className="text-[10px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
                Total Value
              </div>
              <div
                data-testid="binary-found-decimal-value"
                className="text-2xl sm:text-3xl font-mono font-bold text-[var(--text-primary)] tabular-nums leading-none mt-0.5"
              >
                {breakdown.value}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Tactile 8-Bit Switchboard */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <span className="text-xs font-medium text-[var(--text-secondary)]">
            Tap any switch to flip its power of 2 on or off:
          </span>
          <span className="text-[11px] font-mono text-[var(--text-muted)]">
            Bit weights double left (×2): leftmost = MSB (128), rightmost = LSB (1)
          </span>
        </div>

        <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
          {breakdown.bits.map((bit) => {
            const isOn = bit.value === 1;
            return (
              <button
                key={bit.index}
                type="button"
                data-testid={`binary-switch-${bit.weight}`}
                aria-pressed={isOn}
                aria-label={`Bit weight ${bit.weight}, currently ${isOn ? 'ON (1)' : 'OFF (0)'}`}
                onClick={() => onChangeValue(toggleUint8Bit(breakdown.value, bit.index))}
                className={`rounded-xl border py-2 px-2 flex flex-col items-center justify-between gap-1 transition-all duration-150 ${
                  isOn
                    ? 'bg-sky-500/20 border-sky-400/75 text-sky-100 shadow-[0_0_20px_rgba(56,189,248,0.16)]'
                    : 'bg-white/[0.025] border-white/[0.08] text-[var(--text-secondary)] hover:bg-white/[0.06] hover:border-white/[0.18]'
                }`}
              >
                <span className="text-[11px] font-mono font-semibold tabular-nums text-[var(--text-muted)] leading-none">
                  {bit.weight}
                </span>
                <span className="text-[9.5px] font-mono text-[var(--text-muted)]/75 leading-none">
                  2<sup>{7 - bit.index}</sup>
                </span>
                <span
                  className={`text-lg sm:text-xl font-mono font-bold tabular-nums leading-tight ${
                    isOn ? 'text-white' : 'text-[var(--text-muted)]/60'
                  }`}
                >
                  {bit.value}
                </span>
                <span
                  className={`text-[9.5px] font-mono uppercase tracking-wider ${
                    isOn ? 'text-sky-300 font-semibold' : 'text-[var(--text-muted)]/60'
                  }`}
                >
                  {isOn ? 'ON' : 'OFF'}
                </span>
              </button>
            );
          })}
        </div>

        {/* Live Running Addition Strip */}
        <div className="rounded-xl bg-[#090D14] border border-white/[0.06] px-3.5 py-2 flex items-center justify-between gap-3 flex-wrap">
          <span className="text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
            Active sum
          </span>
          <span
            data-testid="binary-found-sum"
            className="text-xs sm:text-sm font-mono font-semibold text-sky-200 tabular-nums"
          >
            {activeSumText}
          </span>
        </div>
      </div>
    </div>
  );
});
