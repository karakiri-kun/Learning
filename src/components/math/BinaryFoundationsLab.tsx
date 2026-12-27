import { memo, useMemo } from 'react';
import { Minus, Plus, RotateCcw } from 'lucide-react';
import {
  decodeUint8Binary,
  stepUint8,
  toggleUint8Bit,
} from '../../utils/math/foundationsEngine';
import { Button } from '../ui/Button';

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
      ? '0'
      : `${breakdown.activeWeights.join(' + ')} = ${breakdown.value}`;

  return (
    <div data-testid="binary-foundations-lab" className="space-y-4">
      {/* Unified horizontal readout bar: Decimal (Base 10) + 8-Bit Binary (Base 2) */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-3 border-b border-subtle">
        {/* Left: Decimal value, borderless place-value breakdown, and stepper controls */}
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-baseline gap-3">
            <div>
              <div className="text-[11px] font-mono uppercase tracking-wider text-ink-muted">
                DECIMAL
              </div>
              <div
                data-testid="binary-found-decimal-value"
                className="text-2xl sm:text-3xl font-mono font-bold text-ink-primary tabular-nums leading-none mt-1"
              >
                {breakdown.value}
              </div>
            </div>

            <div
              className="hidden sm:flex items-center gap-2.5 pl-3 border-l border-subtle font-mono tabular-nums"
              aria-label="Decimal place values"
            >
              {breakdown.decimalPlaces.map(({ place, digit }) => (
                <div key={place} className="flex items-baseline gap-0.5">
                  <span
                    className={`text-sm font-semibold ${
                      digit > 0 || place === 1
                        ? 'text-ink-primary'
                        : 'text-ink-muted/40'
                    }`}
                  >
                    {digit}
                  </span>
                  <span className="text-[11px] text-ink-muted/70">×{place}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="inline-flex items-center gap-1.5 font-mono">
            <Button
              variant="secondary"
              size="icon"
              data-testid="binary-found-dec-btn"
              aria-label="Subtract 1"
              onClick={() => onChangeValue(stepUint8(breakdown.value, -1))}
            >
              <Minus className="w-3.5 h-3.5" aria-hidden="true" />
            </Button>
            <Button
              variant="secondary"
              size="sm"
              data-testid="binary-found-inc-btn"
              aria-label="Add 1"
              onClick={() => onChangeValue(stepUint8(breakdown.value, 1))}
              className="h-7 font-mono font-semibold"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>1</span>
            </Button>
          </div>
        </div>

        {/* Right: 8-bit spaced nibbles + quiet Clear ghost button */}
        <div className="flex items-center gap-3">
          <div className="text-left sm:text-right">
            <div className="text-[11px] font-mono uppercase tracking-wider text-tone-info">
              8-BIT BINARY
            </div>
            <div
              data-testid="binary-found-bits-readout"
              className="text-lg sm:text-xl font-mono font-semibold text-sky-200 tracking-wider tabular-nums leading-none mt-1"
            >
              {breakdown.groupedBinary}
            </div>
          </div>

          {breakdown.value > 0 && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onChangeValue(0)}
              className="font-mono text-ink-muted hover:text-ink-primary"
            >
              <RotateCcw className="w-3 h-3" aria-hidden="true" />
              <span>Clear</span>
            </Button>
          )}
        </div>
      </div>

      {/* Tactile 8-Bit Switchboard */}
      <div className="space-y-2">
        <div className="text-[11px] font-mono text-ink-muted">
          Flip switches · MSB 128 → LSB 1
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
                    : 'bg-surface-elevated/50 border-subtle text-ink-secondary hover:bg-surface-interactive/70 hover:border-strong'
                }`}
              >
                <span className="text-[11px] font-mono font-semibold tabular-nums text-ink-muted leading-none">
                  {bit.weight}
                </span>
                <span className="text-[11px] font-mono text-ink-muted/80 leading-none">
                  2<sup>{bit.exponent}</sup>
                </span>
                <span
                  className={`text-lg sm:text-xl font-mono font-bold tabular-nums leading-tight ${
                    isOn ? 'text-ink-primary' : 'text-ink-muted/60'
                  }`}
                >
                  {bit.value}
                </span>
                <span
                  className={`text-[11px] font-mono uppercase tracking-wider ${
                    isOn ? 'text-sky-300 font-semibold' : 'text-ink-muted/60'
                  }`}
                >
                  {isOn ? 'ON' : 'OFF'}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Borderless inline active sum */}
      <div className="flex items-baseline gap-2 pt-0.5 text-xs sm:text-sm font-mono tabular-nums">
        <span className="text-ink-muted">Active sum:</span>
        <span
          data-testid="binary-found-sum"
          className="font-semibold text-sky-200"
        >
          {activeSumText}
        </span>
      </div>
    </div>
  );
});
