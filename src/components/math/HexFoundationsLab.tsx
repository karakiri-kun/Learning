import { memo, useMemo, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import {
  decodeHexByte,
  HEX_DIGITS,
  toggleUint8Bit,
} from '../../utils/math/foundationsEngine';

interface HexFoundationsLabProps {
  byteValue: number;
  onChangeByte: (nextByte: number) => void;
}

/**
 * Ground-zero Hexadecimal (Base 16) lab:
 * Shows two 4-bit nibbles mapping live to two crisp Hex characters (`0x4C`)
 * plus an interactive 0–F reference strip so beginners immediately see why 4 bits = 1 Hex digit.
 */
export const HexFoundationsLab = memo(function HexFoundationsLab({
  byteValue,
  onChangeByte,
}: HexFoundationsLabProps) {
  const [selectedNibble, setSelectedNibble] = useState<'high' | 'low'>('low');
  const breakdown = useMemo(() => decodeHexByte(byteValue), [byteValue]);

  const applyHexDigit = (digitVal: number) => {
    if (selectedNibble === 'high') {
      onChangeByte(((digitVal & 0xf) << 4) | breakdown.low.value);
    } else {
      onChangeByte((breakdown.high.value << 4) | (digitVal & 0xf));
    }
  };

  return (
    <div data-testid="hex-foundations-lab" className="space-y-3.5">
      {/* Top Readout: Hex Shorthand vs Decimal Total */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-3 border-b border-white/[0.08]">
        <div className="space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[11px] font-mono uppercase tracking-wider text-violet-300 font-semibold">
              Base 16 Shorthand · 4 Bits = 1 Hex Digit
            </span>
            {breakdown.byteValue > 0 && (
              <button
                type="button"
                onClick={() => onChangeByte(0)}
                className="text-[11px] font-mono text-[var(--text-muted)] hover:text-white inline-flex items-center gap-1 transition-colors"
              >
                <RotateCcw className="w-3 h-3" aria-hidden="true" />
                <span>Clear</span>
              </button>
            )}
          </div>
          <p className="text-xs sm:text-[13px] text-[var(--text-secondary)]">
            <span className="font-mono text-amber-200">
              {breakdown.high.hexChar !== String(breakdown.high.value)
                ? `${breakdown.high.hexChar} (${breakdown.high.value})`
                : breakdown.high.value}
            </span>{' '}
            × 16<sup className="text-[10px]">1</sup> +{' '}
            <span className="font-mono text-sky-200">
              {breakdown.low.hexChar !== String(breakdown.low.value)
                ? `${breakdown.low.hexChar} (${breakdown.low.value})`
                : breakdown.low.value}
            </span>{' '}
            × 16<sup className="text-[10px]">0</sup> ={' '}
            <strong className="font-mono text-[var(--text-primary)] tabular-nums">
              {breakdown.byteValue}
            </strong>{' '}
            in decimal
          </p>
          <p className="text-[11px] text-[var(--text-muted)]">
            This base-16 system is called <strong className="text-[var(--text-secondary)]">hexadecimal (hex)</strong>. Just like decimal uses ×10 and ×1, hex uses ×16 (16¹) and ×1 (16⁰) because each 4-bit <strong className="text-[var(--text-secondary)]">nibble</strong> holds 16 values (0–15).
          </p>
        </div>

        <div className="sm:text-right shrink-0">
          <div className="text-[10px] font-mono uppercase tracking-widest text-[var(--text-muted)]">
            Hexadecimal Code
          </div>
          <div
            data-testid="hex-found-code"
            title="0x is a prefix meaning base-16 (not part of the number)"
            className="text-2xl sm:text-3xl font-mono font-bold tracking-wider leading-none mt-0.5 tabular-nums"
          >
            <span className="text-[var(--text-muted)] text-xl mr-0.5">0x</span>
            <span className="text-amber-300">{breakdown.high.hexChar}</span>
            <span className="text-sky-300">{breakdown.low.hexChar}</span>
          </div>
          <div className="text-[10px] font-mono text-[var(--text-muted)] mt-1">
            0x = hex prefix (base-16)
          </div>
        </div>
      </div>

      {/* Two Side-by-Side 4-Bit Nibble Chambers */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {(
          [
            {
              key: 'high' as const,
              title: 'High Nibble · Left 4 Bits (×16)',
              nibble: breakdown.high,
              accentText: 'text-amber-300',
              activeCard: 'border-amber-400/50 bg-amber-500/[0.05]',
              bitOn: 'bg-amber-500/30 border-amber-400/80 text-amber-100',
              bitOff: 'bg-amber-500/[0.06] border-amber-500/20 text-amber-300/65 hover:bg-amber-500/15',
            },
            {
              key: 'low' as const,
              title: 'Low Nibble · Right 4 Bits (×1)',
              nibble: breakdown.low,
              accentText: 'text-sky-300',
              activeCard: 'border-sky-400/50 bg-sky-500/[0.05]',
              bitOn: 'bg-sky-500/30 border-sky-400/80 text-sky-100',
              bitOff: 'bg-sky-500/[0.06] border-sky-500/20 text-sky-300/65 hover:bg-sky-500/15',
            },
          ] as const
        ).map(({ key, title, nibble, accentText, activeCard, bitOn, bitOff }) => {
          const isFocused = selectedNibble === key;
          return (
            <div
              key={key}
              onClick={() => setSelectedNibble(key)}
              className={`rounded-xl border p-3 space-y-2.5 transition-colors cursor-pointer ${
                isFocused ? activeCard : 'border-white/[0.08] bg-white/[0.02]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className={`text-[11px] font-mono uppercase tracking-wider font-semibold ${accentText}`}>
                    {title}
                  </div>
                  <div className="text-[11px] font-mono text-[var(--text-muted)] tabular-nums mt-0.5">
                    Sum = {nibble.value} → Hex{' '}
                    <strong className={accentText}>{nibble.hexChar}</strong>
                  </div>
                </div>
                <div
                  data-testid={`hex-nibble-${key}-char`}
                  className={`w-10 h-10 rounded-xl border border-white/[0.1] bg-[#090D14] font-mono text-xl font-bold flex items-center justify-center ${accentText}`}
                >
                  {nibble.hexChar}
                </div>
              </div>

              <div className="grid grid-cols-4 gap-1.5">
                {nibble.bits.map((bit) => (
                  <button
                    key={bit.bitIndex}
                    type="button"
                    data-testid={`hex-bit-${key}-${bit.weight}`}
                    aria-label={`${key} nibble bit weight ${bit.weight}, currently ${bit.value}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedNibble(key);
                      onChangeByte(toggleUint8Bit(breakdown.byteValue, bit.bitIndex));
                    }}
                    className="flex flex-col items-center gap-0.5"
                  >
                    <span
                      className={`w-full h-9 rounded-lg border font-mono text-sm font-bold inline-flex items-center justify-center transition-all duration-150 ${
                        bit.value === 1 ? bitOn : bitOff
                      }`}
                    >
                      {bit.value}
                    </span>
                    <span className="text-[10px] font-mono text-[var(--text-muted)] tabular-nums">
                      {bit.weight}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      {/* Interactive 0–F Cheat Strip (Click Any Digit to Load Its 4 Bits) */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-[var(--text-muted)] flex-wrap">
          <span>
            Tap any Hex digit to load it into the{' '}
            <strong className="text-[var(--text-primary)]">
              {selectedNibble === 'high' ? 'left' : 'right'}
            </strong>{' '}
            4-bit group:
          </span>
          <span>0–9 stay digits · 10–15 become A–F</span>
        </div>

        <div className="grid grid-cols-8 sm:grid-cols-16 gap-1">
          {HEX_DIGITS.map((digit, val) => {
            const activeVal =
              selectedNibble === 'high' ? breakdown.high.value : breakdown.low.value;
            const isCurrent = activeVal === val;
            return (
              <button
                key={digit}
                type="button"
                data-testid={`hex-legend-${digit}`}
                onClick={() => applyHexDigit(val)}
                className={`rounded-lg border py-1 px-1 flex flex-col items-center transition-colors ${
                  isCurrent
                    ? selectedNibble === 'high'
                      ? 'bg-amber-500/25 border-amber-400/80 text-white'
                      : 'bg-sky-500/25 border-sky-400/80 text-white'
                    : val >= 10
                      ? 'bg-violet-500/[0.08] border-violet-400/25 text-violet-200 hover:bg-violet-500/20'
                      : 'bg-white/[0.025] border-white/[0.07] text-[var(--text-secondary)] hover:bg-white/[0.08] hover:text-white'
                }`}
              >
                <span className="text-xs font-mono font-bold leading-tight">{digit}</span>
                <span className="text-[9px] font-mono text-[var(--text-muted)] tabular-nums">
                  {val}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
});
