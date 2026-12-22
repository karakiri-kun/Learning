import { memo } from 'react';
import { ArrowLeft, ArrowRight, Minus, Plus } from 'lucide-react';

export interface BinarySciState {
  readonly fracMask: number; // 3-bit mask: bit 2 = 1/2, bit 1 = 1/4, bit 0 = 1/8
  readonly exp: number; // unbiased exponent e in [-3, +4]
  /** Stage 0 interactive point-slide step on 6.5 = 110.1₂: 0=110.1, 1=11.01, 2=1.101 (normalized) */
  readonly slideStep?: number;
}

interface BinarySciFoundationsLabProps {
  value: BinarySciState;
  /** Progressive disclosure driven by mission index: 0=Normalize 6.5, 1=Scale 1.fff × 2^e, 2/'full'=Bias +127 */
  progressiveStage?: 0 | 1 | 2 | 'full';
  onChange: (next: BinarySciState) => void;
}

const FRAC_BITS = [
  { bit: 2, label: '½', decimal: 0.5, expLabel: '2⁻¹' },
  { bit: 1, label: '¼', decimal: 0.25, expLabel: '2⁻²' },
  { bit: 0, label: '⅛', decimal: 0.125, expLabel: '2⁻³' },
] as const;

const SLIDE_STEPS = [
  {
    intPart: '110',
    fracPart: '1',
    exp: 0,
    caption: 'Raw mixed binary: 6 (110₂) + 0.5 (0.1₂) = 110.1₂. Three digits sit left of the dot.',
  },
  {
    intPart: '11',
    fracPart: '01',
    exp: 1,
    caption: 'Slid dot 1 place left → multiply by 2¹ so the value stays 6.5. Still 2 digits left of the dot.',
  },
  {
    intPart: '1',
    fracPart: '101',
    exp: 2,
    caption: 'Normalized! Only ONE nonzero digit sits left of the dot — and in binary, that digit is ALWAYS 1.',
  },
] as const;

export function evaluateBinarySci(state: BinarySciState): {
  readonly significand: number;
  readonly scale: number;
  readonly value: number;
  readonly biasedE: number;
  readonly fracBitsStr: string;
} {
  const frac =
    ((state.fracMask >> 2) & 1) * 0.5 +
    ((state.fracMask >> 1) & 1) * 0.25 +
    (state.fracMask & 1) * 0.125;
  const significand = 1 + frac;
  const scale = Math.pow(2, state.exp);
  const value = significand * scale;
  const biasedE = state.exp + 127;
  const fracBitsStr = `${(state.fracMask >> 2) & 1}${(state.fracMask >> 1) & 1}${state.fracMask & 1}`;
  return { significand, scale, value, biasedE, fracBitsStr };
}

/**
 * 3-Stage Progressive Bridge Lab between Binary Fractions and 32-bit IEEE 754:
 *   Stage 0: Base-10 anchor (650 = 6.5 × 10²) + slide the binary point on 6.5 = 110.1₂ → 1.101₂ × 2²
 *   Stage 1: Build numbers with (1.fff)₂ × 2^e (positive & negative exponents; Bias +127 hidden)
 *   Stage 2 / 'full': Unlock Bias +127 (E = e + 127) to store negative e in unsigned 8-bit 0..255
 */
export const BinarySciFoundationsLab = memo(function BinarySciFoundationsLab({
  value,
  progressiveStage = 'full',
  onChange,
}: BinarySciFoundationsLabProps) {
  const { significand, scale, value: totalVal, biasedE, fracBitsStr } = evaluateBinarySci(value);
  const slideStep = Math.max(0, Math.min(2, value.slideStep ?? 0));
  const slideView = SLIDE_STEPS[slideStep];

  const showScalingStage = progressiveStage === 'full' || progressiveStage >= 1;
  const showBiasStage = progressiveStage === 'full' || progressiveStage >= 2;

  const setSlideStep = (nextSlide: number) => {
    const clamped = Math.max(0, Math.min(2, nextSlide));
    if (clamped === slideStep) return;
    onChange({ ...value, slideStep: clamped });
  };

  const toggleFracBit = (bit: number) => {
    onChange({ ...value, fracMask: value.fracMask ^ (1 << bit) });
  };

  const stepExp = (delta: number) => {
    const nextExp = Math.max(-3, Math.min(4, value.exp + delta));
    if (nextExp === value.exp) return;
    onChange({ ...value, exp: nextExp });
  };

  const formattedValue = Number.isInteger(totalVal)
    ? String(totalVal)
    : String(Number(totalVal.toFixed(6)));
  const formattedSig = Number.isInteger(significand)
    ? `${significand}.0`
    : String(Number(significand.toFixed(3)));
  const expLabel = value.exp >= 0 ? `+${value.exp}` : `${value.exp}`;

  // Stage 0: Pure Normalization Discovery (Base-10 anchor + Slide the Binary Point on 6.5)
  if (!showScalingStage) {
    const isNormalized = slideStep === 2;
    return (
      <div data-testid="binary-sci-foundations-lab" className="space-y-4">
        {/* Familiar Base-10 Scientific Notation Anchor */}
        <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
            Familiar Base-10 Scientific Notation
          </div>
          <div className="font-mono text-xs sm:text-sm text-[var(--text-secondary)] tabular-nums">
            650 <span className="text-[var(--text-muted)]">→ slide dot left 2 →</span>{' '}
            <span className="text-emerald-300 font-semibold">6.5 × 10²</span>
          </div>
        </div>

        {/* Interactive Binary Point Slider on 6.5 = 110.1₂ */}
        <div
          data-testid="sci2-stage0-normalize"
          className="rounded-xl border border-sky-400/30 bg-sky-500/[0.05] p-4 space-y-3.5"
        >
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="text-[10.5px] font-mono uppercase tracking-wider text-sky-300 font-semibold">
              Step 1 of 2 · Move the Binary Point
            </div>
            <span
              className={`px-2 py-0.5 rounded-md text-[10.5px] font-mono border ${
                isNormalized
                  ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200 font-semibold'
                  : 'border-white/10 bg-white/[0.04] text-[var(--text-muted)]'
              }`}
            >
              {isNormalized ? 'Normalized (starts with 1.)' : `Shifts left: ${slideStep} / 2`}
            </span>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-black/25 rounded-lg p-3.5 border border-white/[0.07]">
            <div data-testid="sci2-binary-equation" aria-live="polite" className="flex flex-wrap items-center gap-1.5 font-mono text-xl sm:text-2xl font-bold tabular-nums">
              <span className={isNormalized ? 'text-emerald-300' : 'text-sky-200'}>
                {slideView.intPart}
              </span>
              <span className="text-amber-300">.</span>
              <span className="text-sky-200/85">{slideView.fracPart}</span>
              <span className="text-xs font-normal text-[var(--text-muted)] self-end mb-0.5">₂</span>
              <span className="text-sm font-normal text-[var(--text-muted)] mx-1">×</span>
              <span className="px-2 py-0.5 rounded-md border border-amber-400/35 bg-amber-500/12 text-amber-200 text-base">
                2<sup>{slideView.exp}</sup>
              </span>
              <span className="text-sm font-normal text-[var(--text-muted)] mx-1">=</span>
              <span data-testid="sci2-invariant-value" aria-label="Same decimal value at every step: 6.5" className="text-emerald-300">6.5</span>
            </div>

            <div className="inline-flex items-center gap-1.5">
              <button
                type="button"
                data-testid="sci2-slide-left"
                disabled={slideStep >= 2}
                onClick={() => setSlideStep(slideStep + 1)}
                className="px-3 py-1.5 rounded-lg border border-sky-400/40 bg-sky-500/15 hover:bg-sky-500/25 disabled:opacity-35 text-xs font-mono text-sky-100 inline-flex items-center gap-1.5 transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Slide Dot Left</span>
              </button>
              <button
                type="button"
                data-testid="sci2-slide-right"
                disabled={slideStep <= 0}
                onClick={() => setSlideStep(slideStep - 1)}
                className="px-2.5 py-1.5 rounded-lg border border-white/10 bg-white/[0.04] hover:bg-white/[0.09] disabled:opacity-35 text-xs font-mono text-[var(--text-secondary)] inline-flex items-center gap-1 transition-colors"
              >
                <span>Right</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
            The decimal value stays 6.5; sliding the point changes the binary form and its power of 2. {slideView.caption}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div data-testid="binary-sci-foundations-lab" className="space-y-4">
      {/* Top Readout: Normalized Form (Bias readout stays hidden until Stage 2) */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-3.5 border-b border-white/[0.08]">
        <div className="space-y-1.5">
          <div className="text-[10.5px] font-mono uppercase tracking-wider text-sky-300 font-semibold">
            {showBiasStage
              ? 'Step 3 of 3 · Base-2 Scientific Notation + Bias 127'
              : 'Step 2 of 2 · Scaling (1.fff)₂ by Powers of 2'}
          </div>
          <div className="flex items-center flex-wrap gap-1.5 font-mono text-xs sm:text-sm tabular-nums">
            <span className="px-2 py-1 rounded-md border border-sky-400/35 bg-sky-500/12 text-sky-200 font-semibold">
              (1.{fracBitsStr})₂ = {formattedSig}
            </span>
            <span className="text-[var(--text-muted)]">×</span>
            <span className="px-2 py-1 rounded-md border border-amber-400/35 bg-amber-500/12 text-amber-200 font-semibold">
              2<sup>{expLabel}</sup> = {scale >= 1 ? scale : `1/${Math.round(1 / scale)}`}
            </span>
            <span className="text-[var(--text-muted)]">=</span>
            <span className="px-2 py-1 rounded-md border border-emerald-400/35 bg-emerald-500/12 text-emerald-200 font-bold">
              {formattedValue}
            </span>
          </div>
        </div>
        {showBiasStage && (
          <div data-testid="sci2-bias-readout" className="text-right">
            <div className="text-[10px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
              Stored Biased Exponent
            </div>
            <div className="text-lg sm:text-xl font-mono font-bold text-amber-300 tabular-nums">
              E = {value.exp} + 127 = {biasedE}
            </div>
          </div>
        )}
      </div>

      {/* Stage 1 Core Controls: Locked Leading 1 + Fraction Switches + True Exponent e */}
      <div className="rounded-xl border border-sky-400/25 bg-sky-500/[0.04] p-3.5 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="text-[10.5px] font-mono uppercase tracking-wider text-sky-300 font-semibold">
            Hidden Leading &quot;1.&quot; + Fraction Switches &amp; Exponent e
          </div>
          <div className="inline-flex items-center gap-1.5 font-mono bg-black/25 px-2.5 py-1 rounded-lg border border-white/[0.06]">
            <span className="text-[10.5px] text-[var(--text-muted)] mr-1">True e:</span>
            <button
              type="button"
              data-testid="sci2-exp-dec"
              aria-label="Decrease exponent e"
              onClick={() => stepExp(-1)}
              className="w-7 h-7 rounded-md bg-amber-500/15 hover:bg-amber-500/30 text-amber-200 inline-flex items-center justify-center"
            >
              <Minus className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            <span className="text-sm font-bold text-amber-200 min-w-[3ch] text-center tabular-nums">
              {expLabel}
            </span>
            <button
              type="button"
              data-testid="sci2-exp-inc"
              aria-label="Increase exponent e"
              onClick={() => stepExp(1)}
              className="w-7 h-7 rounded-md bg-amber-500/15 hover:bg-amber-500/30 text-amber-200 inline-flex items-center justify-center"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex flex-col items-center gap-1">
            <span
              title="Implicit leading 1 — every normalized binary number starts with 1., so hardware skips storing it!"
              className="w-11 h-10 rounded-lg border border-dashed border-sky-400/50 bg-sky-500/10 text-sky-200/85 font-mono text-base font-bold inline-flex items-center justify-center"
            >
              1.
            </span>
            <span className="text-[9.5px] font-mono text-sky-300/80">free!</span>
          </div>

          <div className="grid grid-cols-3 gap-2 flex-1">
            {FRAC_BITS.map(({ bit, label, expLabel: el }) => {
              const isOn = ((value.fracMask >> bit) & 1) === 1;
              return (
                <button
                  key={bit}
                  type="button"
                  data-testid={`sci2-frac-bit-${bit}`}
                  onClick={() => toggleFracBit(bit)}
                  className="flex flex-col items-center gap-1 group"
                >
                  <span
                    className={`w-full h-10 rounded-lg border font-mono text-base font-bold inline-flex items-center justify-center transition-all ${
                      isOn
                        ? 'bg-sky-500/30 border-sky-400 text-sky-100'
                        : 'bg-sky-500/[0.06] border-sky-500/25 text-sky-300/70 group-hover:bg-sky-500/15'
                    }`}
                  >
                    {isOn ? 1 : 0}
                  </span>
                  <span className="text-[10px] font-mono text-[var(--text-muted)] tabular-nums">
                    +{label} ({el})
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Stage 2 Only: Bias +127 Bridge (unlocked after learner hits negative e) */}
      {showBiasStage && (
        <div
          data-testid="sci2-stage2-bias"
          className="rounded-xl border border-amber-400/25 bg-amber-500/[0.04] p-3.5 space-y-2.5"
        >
          <div className="text-[10.5px] font-mono uppercase tracking-wider text-amber-300 font-semibold">
            Why We Add +127 (Exponent Bias)
          </div>
          <p className="text-[11.5px] text-[var(--text-secondary)] leading-relaxed">
            You just saw negative exponents like <code className="text-amber-200">e = −2</code> shrink numbers below 1 — but 8 unsigned switches only hold <code className="text-amber-200">0–255</code>. Adding <code className="text-amber-200">+127</code> shifts <code className="text-amber-200">e = 0</code> to the middle (<code className="text-amber-200">127</code>) so negative <code className="text-amber-200">e</code> stays positive!
          </p>
          <div className="flex items-center justify-between gap-2 bg-black/25 rounded-lg px-3 py-2 border border-white/[0.06] font-mono text-xs tabular-nums">
            <span className="text-amber-200">e = {expLabel}</span>
            <span className="text-amber-300/70">+ 127 →</span>
            <span className="text-amber-200 font-bold">
              E = {biasedE}{' '}
              <span className="text-[10.5px] font-normal text-[var(--text-muted)]">
                ({biasedE.toString(2).padStart(8, '0')}₂)
              </span>
            </span>
          </div>
        </div>
      )}
    </div>
  );
});
