import { memo, useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, Minus, Plus } from 'lucide-react';
import {
  decodeIeee754Bits,
  IEEE754_PRESETS,
  toggleBitAt,
  type DecodedIeee754,
  type FloatClassification,
} from '../../utils/visualizers/ieee754Bits';
import { formatIeeeHeroBreakdown } from './lessonMissions';
import type { IeeeFieldRole } from './mathLessonFlow';

interface HeroIeee754StageProps {
  bits: bigint;
  spotlightRole: IeeeFieldRole | null;
  /** Optional progressive disclosure for ieee-m1: 0=Sign only, 1=Sign+Exp, 2/'full'=all 3 chambers */
  progressiveStage?: 0 | 1 | 2 | 'full';
  onChangeBits: (nextBits: bigint, touchedRole: IeeeFieldRole | null) => void;
  onSelectSpotlight: (role: IeeeFieldRole | null) => void;
}

function classificationTone(c: FloatClassification): string {
  switch (c) {
    case 'Normal':
      return 'text-emerald-300 bg-emerald-500/12 border-emerald-400/30';
    case 'Subnormal':
      return 'text-amber-300 bg-amber-500/12 border-amber-400/35';
    case '+0.0':
    case '-0.0':
      return 'text-sky-300 bg-sky-500/12 border-sky-400/30';
    default:
      return 'text-rose-300 bg-rose-500/12 border-rose-400/35';
  }
}

/**
 * Architectural 3-Chamber IEEE 754 binary32 stage built specifically for human intuition:
 * physically separates Sign (1), Exponent (8, weights 128..1), and Fraction (top 8 with
 * human weights 1/2..1/256 + expandable lower 15 bits) instead of slicing across hex nibbles.
 */
export const HeroIeee754Stage = memo(function HeroIeee754Stage({
  bits,
  spotlightRole,
  progressiveStage = 'full',
  onChangeBits,
  onSelectSpotlight,
}: HeroIeee754StageProps) {
  const [showLowBits, setShowLowBits] = useState(false);
  const [showPresets, setShowPresets] = useState(false);

  const expUnlocked = progressiveStage === 'full' || progressiveStage >= 1;
  const fracUnlocked = progressiveStage === 'full' || progressiveStage >= 2;
  const showAdvancedMeta = progressiveStage === 'full';

  const decoded: DecodedIeee754 = useMemo(() => decodeIeee754Bits(bits, 'f32'), [bits]);
  const chamber = useMemo(() => formatIeeeHeroBreakdown(decoded), [decoded]);

  const stepExponent = (delta: number) => {
    const nextExp = Math.max(0, Math.min(255, decoded.exponentRaw + delta));
    if (nextExp === decoded.exponentRaw) return;
    const expMask = 0xffn << 23n;
    const nextBits = (bits & ~expMask) | (BigInt(nextExp) << 23n);
    onChangeBits(nextBits, 'exp');
  };

  const chamberFrame = (role: IeeeFieldRole) => {
    const isSpot = spotlightRole === role;
    const isDimmed = spotlightRole !== null && spotlightRole !== role;
    const accentRing =
      role === 'sign'
        ? 'border-rose-400/55 bg-rose-500/[0.06]'
        : role === 'exp'
          ? 'border-amber-400/55 bg-amber-500/[0.06]'
          : 'border-sky-400/55 bg-sky-500/[0.06]';
    return `rounded-xl border p-3 transition-all duration-200 ${
      isSpot
        ? accentRing
        : isDimmed
          ? 'border-white/[0.05] bg-white/[0.01] opacity-55'
          : 'border-white/[0.08] bg-white/[0.02]'
    }`;
  };

  const expProgressPct = Math.max(2, Math.min(98, (decoded.exponentRaw / 255) * 100));
  const lowBitsExpanded = showLowBits || chamber.lowFracNonZeroCount > 0;

  return (
    <div data-testid="hero-ieee754-stage" className="space-y-3.5">
      {/* Top Hero Readout: Live Interactive Equation + Big Numeric Output */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-3.5 border-b border-white/[0.08]">
        <div className="space-y-2 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            {showAdvancedMeta && (
              <span
                className={`px-2 py-0.5 rounded-md text-[10.5px] font-mono font-semibold border ${classificationTone(
                  decoded.classification
                )}`}
              >
                {decoded.classification}
              </span>
            )}
            <span className="text-[11px] font-mono text-[var(--text-muted)] tabular-nums">
              {showAdvancedMeta
                ? `IEEE 754 single precision (binary32) · ${decoded.hex}`
                : 'IEEE 754 binary32 · Guided 3-Chamber Build'}
            </span>
            {showAdvancedMeta && (
              <button
                type="button"
                data-testid="hero-ieee-presets-toggle"
                aria-expanded={showPresets}
                onClick={() => setShowPresets((v) => !v)}
                className="text-[11px] font-mono text-[var(--text-muted)] hover:text-white inline-flex items-center gap-1 ml-1 transition-colors"
              >
                <span>Presets</span>
                {showPresets ? (
                  <ChevronUp className="w-3 h-3" aria-hidden="true" />
                ) : (
                  <ChevronDown className="w-3 h-3" aria-hidden="true" />
                )}
              </button>
            )}
          </div>

          <div
            data-testid="hero-live-equation"
            className="flex items-center flex-wrap gap-1.5 sm:gap-2 font-mono text-xs sm:text-sm tabular-nums"
          >
            <button
              type="button"
              data-testid="hero-eq-sign"
              onClick={() => onSelectSpotlight(spotlightRole === 'sign' ? null : 'sign')}
              className={`px-2.5 py-1 rounded-md border transition-colors ${
                spotlightRole === 'sign'
                  ? 'bg-rose-500/25 border-rose-400/70 text-rose-100'
                  : 'bg-rose-500/10 border-rose-500/25 text-rose-200 hover:bg-rose-500/20'
              }`}
            >
              {chamber.signSymbol}1
            </button>
            {!expUnlocked && (
              <span className="text-[11px] font-sans text-[var(--text-muted)]">
                · Step 1: Sign bit sets + or −
              </span>
            )}
            {expUnlocked && (
              <>
                <span className="text-[var(--text-muted)]">×</span>
                <button
                  type="button"
                  data-testid="hero-eq-exp"
                  onClick={() => onSelectSpotlight(spotlightRole === 'exp' ? null : 'exp')}
                  className={`px-2.5 py-1 rounded-md border transition-colors ${
                    spotlightRole === 'exp'
                      ? 'bg-amber-500/25 border-amber-400/70 text-amber-100'
                      : 'bg-amber-500/10 border-amber-500/25 text-amber-200 hover:bg-amber-500/20'
                  }`}
                >
                  {decoded.exponentRaw === 255 ? (
                    'E = 255'
                  ) : decoded.exponentRaw === 0 ? (
                    <>2<sup>−126</sup></>
                  ) : (
                    <>2<sup>{decoded.exponentRaw}−127</sup></>
                  )}
                </button>
              </>
            )}
            {fracUnlocked && (
              <>
                <span className="text-[var(--text-muted)]">×</span>
                <button
                  type="button"
                  data-testid="hero-eq-frac"
                  onClick={() => onSelectSpotlight(spotlightRole === 'frac' ? null : 'frac')}
                  className={`px-2.5 py-1 rounded-md border transition-colors ${
                    spotlightRole === 'frac'
                      ? 'bg-sky-500/25 border-sky-400/70 text-sky-100'
                      : 'bg-sky-500/10 border-sky-500/25 text-sky-200 hover:bg-sky-500/20'
                  }`}
                >
                  {chamber.significandLabel}
                </button>
              </>
            )}
          </div>
        </div>

        <div className="sm:text-right shrink-0">
          <div className="text-[10px] font-mono uppercase tracking-widest text-[var(--text-muted)]">
            Decoded Value
          </div>
          <div
            data-testid="hero-ieee-value"
            className="text-2xl sm:text-3xl font-mono font-bold text-[var(--text-primary)] tracking-tight tabular-nums leading-none mt-0.5"
            title={decoded.decimalDisplay}
          >
            {decoded.decimalDisplay}
          </div>
        </div>
      </div>

      {/* Optional Quick Presets Row */}
      {showPresets && (
        <div className="flex items-center gap-1.5 flex-wrap pb-1">
          {IEEE754_PRESETS.slice(0, 8).map((preset) => (
            <button
              key={preset.id}
              type="button"
              title={preset.note}
              onClick={() => onChangeBits(preset.bits32, null)}
              className="px-2.5 py-1 rounded-md text-xs font-mono bg-white/[0.04] hover:bg-white/[0.1] border border-white/[0.08] text-[var(--text-secondary)] hover:text-white transition-colors"
            >
              {preset.label}
            </button>
          ))}
        </div>
      )}

      {/* Three Physical Bit Chambers: Sign | Exponent (128..1) | Fraction (½..¹⁄₂₅₆) */}
      <div className="grid grid-cols-1 md:grid-cols-[112px_minmax(0,1fr)_minmax(0,1.15fr)] gap-3 items-stretch">
        {/* Chamber 1: Sign */}
        <div className={`${chamberFrame('sign')} flex flex-row md:flex-col items-center justify-between gap-2.5`}>
          <div className="md:text-center">
            <div className="text-[10.5px] font-mono uppercase tracking-wider text-rose-300 font-semibold">
              Sign
            </div>
            <div className="text-[11px] font-mono text-[var(--text-muted)]">1 bit (0=+, 1=−)</div>
          </div>

          <button
            type="button"
            data-testid="hero-sign-bit-btn"
            aria-label={`Sign bit ${chamber.signBit} (${chamber.signBit === 1 ? 'negative' : 'positive'}). Click to flip`}
            onClick={() => onChangeBits(toggleBitAt(bits, 31), 'sign')}
            className={`w-11 h-11 rounded-xl font-mono text-lg font-bold border transition-all duration-150 ${
              chamber.signBit === 1
                ? 'bg-rose-500/30 border-rose-400 text-rose-100 shadow-[0_0_20px_rgba(244,63,94,0.2)]'
                : 'bg-rose-500/10 border-rose-400/35 text-rose-200 hover:bg-rose-500/20'
            }`}
          >
            {chamber.signBit}
          </button>

          <div className="text-xs font-mono text-rose-200 font-semibold">
            {chamber.signBit === 1 ? '− neg' : '+ pos'}
          </div>
        </div>

        {/* Chamber 2: Exponent (8 bits with 128..1 place values) */}
        <div className={`${chamberFrame('exp')} flex flex-col justify-between gap-2.5 ${!expUnlocked ? 'opacity-45 pointer-events-none select-none' : ''}`}>
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div>
              <div className="text-[10.5px] font-mono uppercase tracking-wider text-amber-300 font-semibold">
                Biased Exponent (E) · 8 bits {!expUnlocked && '· Unlocks in Step 2'}
              </div>
              <div
                className="text-[11px] font-mono text-[var(--text-muted)] tabular-nums"
                title="Stored E is shifted by +127 so E = 127 means 2⁰ = 1"
              >
                {!expUnlocked
                  ? 'Complete Step 1 (Sign) to unlock exponent scaling'
                  : decoded.exponentRaw === 255
                    ? 'All 1s (∞ or NaN)'
                    : decoded.exponentRaw === 0
                      ? 'E = 0 (subnormal) → fixed e = −126'
                      : `e = ${decoded.exponentRaw} − 127 = ${decoded.unbiasedExponent >= 0 ? `+${decoded.unbiasedExponent}` : decoded.unbiasedExponent} (bias 127)`}
              </div>
            </div>

            <div className="inline-flex items-center gap-1 font-mono">
              <button
                type="button"
                data-testid="hero-exp-dec-btn"
                aria-label="Decrease exponent E by 1"
                onClick={() => stepExponent(-1)}
                className="w-7 h-7 rounded-md bg-amber-500/15 hover:bg-amber-500/30 text-amber-200 inline-flex items-center justify-center transition-colors"
              >
                <Minus className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
              <strong
                data-testid="hero-exp-raw-value"
                className="text-xs text-amber-200 tabular-nums min-w-[3ch] text-center"
              >
                {decoded.exponentRaw}
              </strong>
              <button
                type="button"
                data-testid="hero-exp-inc-btn"
                aria-label="Increase exponent E by 1"
                onClick={() => stepExponent(1)}
                className="w-7 h-7 rounded-md bg-amber-500/15 hover:bg-amber-500/30 text-amber-200 inline-flex items-center justify-center transition-colors"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-8 gap-1.5">
            {chamber.expBits.map((bit) => (
              <button
                key={bit.bitIndex}
                type="button"
                aria-label={`Exponent weight ${bit.weightLabel}, currently ${bit.value}`}
                onClick={() => onChangeBits(toggleBitAt(bits, bit.bitIndex), 'exp')}
                className="flex flex-col items-center gap-1 group"
              >
                <span
                  className={`w-full h-9 rounded-lg border font-mono text-sm font-bold inline-flex items-center justify-center transition-all duration-150 ${
                    bit.value === 1
                      ? 'bg-amber-500/30 border-amber-400/80 text-amber-100'
                      : 'bg-amber-500/[0.07] border-amber-500/25 text-amber-300/70 group-hover:bg-amber-500/18'
                  }`}
                >
                  {bit.value}
                </span>
                <span className="text-[9.5px] font-mono text-[var(--text-muted)] tabular-nums">
                  {bit.weightLabel}
                </span>
              </button>
            ))}
          </div>

          <div className="h-1 w-full rounded-full bg-white/[0.07] overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-200"
              style={{
                width: `${expProgressPct}%`,
                backgroundColor:
                  decoded.exponentRaw === 0
                    ? '#F59E0B'
                    : decoded.exponentRaw === 255
                      ? '#FB7185'
                      : '#FBBF24',
              }}
            />
          </div>
        </div>

        {/* Chamber 3: Fraction (Top 8 weighted bits + expandable 15 low-precision bits) */}
        <div className={`${chamberFrame('frac')} flex flex-col justify-between gap-2.5 ${!fracUnlocked ? 'opacity-45 pointer-events-none select-none' : ''}`}>
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div>
              <div className="text-[10.5px] font-mono uppercase tracking-wider text-sky-300 font-semibold">
                Fraction (1 + f) · 23 bits {!fracUnlocked && '· Unlocks in Step 3'}
              </div>
              <div className="text-[11px] font-mono text-[var(--text-muted)] tabular-nums">
                {!fracUnlocked
                  ? 'Complete Step 2 (Exponent) to unlock fraction bits'
                  : chamber.leadingBitLabel === 'special'
                    ? decoded.fractionBits === 0n
                      ? 'All fraction bits 0 → ±∞ (Infinity)'
                      : 'Nonzero fraction bits → NaN (Not a Number)'
                    : chamber.leadingBitLabel === '0'
                      ? `No leading 1 (subnormal) → 0 + f = ${chamber.significandLabel}`
                      : `Implicit 1 + f (significand) = ${chamber.significandLabel}`}
              </div>
            </div>

            {showAdvancedMeta && (
              <span
                title="ULP (Unit in the Last Place) = gap to the very next representable float"
                className="text-[10.5px] font-mono text-[var(--text-muted)] tabular-nums"
              >
                Step (ULP) {decoded.ulpDisplay.split(' ')[0]}
              </span>
            )}
          </div>

          <div className="grid grid-cols-8 gap-1.5">
            {chamber.topFracBits.map((bit, idx) => (
              <button
                key={bit.bitIndex}
                type="button"
                data-testid={idx === 0 ? 'hero-frac-half-btn' : undefined}
                aria-label={`Fraction weight ${bit.weightLabel}, currently ${bit.value}`}
                onClick={() => onChangeBits(toggleBitAt(bits, bit.bitIndex), 'frac')}
                className="flex flex-col items-center gap-1 group"
              >
                <span
                  className={`w-full h-9 rounded-lg border font-mono text-sm font-bold inline-flex items-center justify-center transition-all duration-150 ${
                    bit.value === 1
                      ? 'bg-sky-500/30 border-sky-400/80 text-sky-100'
                      : 'bg-sky-500/[0.07] border-sky-500/25 text-sky-300/70 group-hover:bg-sky-500/18'
                  }`}
                >
                  {bit.value}
                </span>
                <span className="text-[9.5px] font-mono text-[var(--text-muted)] tabular-nums">
                  {bit.weightLabel}
                </span>
              </button>
            ))}
          </div>

          {showAdvancedMeta && (
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => setShowLowBits((v) => !v)}
                className="text-[10.5px] font-mono text-[var(--text-muted)] hover:text-white inline-flex items-center gap-1 transition-colors"
              >
                <span>
                  15 finer bits ({chamber.lowFracNonZeroCount} set)
                </span>
                {lowBitsExpanded ? (
                  <ChevronUp className="w-3 h-3" aria-hidden="true" />
                ) : (
                  <ChevronDown className="w-3 h-3" aria-hidden="true" />
                )}
              </button>

              {lowBitsExpanded && (
                <div className="flex flex-wrap gap-1">
                  {chamber.lowFracBits.map((bit) => (
                    <button
                      key={bit.bitIndex}
                      type="button"
                      title={`Bit ${bit.bitIndex} (${bit.weightLabel})`}
                      onClick={() => onChangeBits(toggleBitAt(bits, bit.bitIndex), 'frac')}
                      className={`w-5 h-6 rounded text-[10px] font-mono font-bold border transition-colors ${
                        bit.value === 1
                          ? 'bg-sky-500/30 border-sky-400/75 text-sky-100'
                          : 'bg-sky-500/[0.06] border-sky-500/20 text-sky-300/65 hover:bg-sky-500/18'
                      }`}
                    >
                      {bit.value}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
});
