import { memo } from 'react';
import { Minus, Plus } from 'lucide-react';

export interface BinarySciState {
  readonly fracMask: number; // 3-bit mask: bit 2 = 1/2, bit 1 = 1/4, bit 0 = 1/8
  readonly exp: number; // unbiased exponent e in [-3, +4]
}

interface BinarySciFoundationsLabProps {
  value: BinarySciState;
  onChange: (next: BinarySciState) => void;
}

const FRAC_BITS = [
  { bit: 2, label: '½', decimal: 0.5, expLabel: '2⁻¹' },
  { bit: 1, label: '¼', decimal: 0.25, expLabel: '2⁻²' },
  { bit: 0, label: '⅛', decimal: 0.125, expLabel: '2⁻³' },
] as const;

export function evaluateBinarySci(state: BinarySciState): {
  readonly significand: number;
  readonly scale: number;
  readonly value: number;
  readonly biasedE: number;
  readonly fracBitsStr: string;
} {
  const frac = ((state.fracMask >> 2) & 1) * 0.5 + ((state.fracMask >> 1) & 1) * 0.25 + (state.fracMask & 1) * 0.125;
  const significand = 1 + frac;
  const scale = Math.pow(2, state.exp);
  const value = significand * scale;
  const biasedE = state.exp + 127;
  const fracBitsStr = `${(state.fracMask >> 2) & 1}${(state.fracMask >> 1) & 1}${state.fracMask & 1}`;
  return { significand, scale, value, biasedE, fracBitsStr };
}

/**
 * Bridge lab between Hexadecimal and the 32-bit IEEE 754 stage:
 * Introduces base-2 scientific notation (1.xxx × 2^e), the hidden leading 1,
 * and why exponent biasing (E = e + 127) lets negative exponents fit in unsigned 0..255.
 */
export const BinarySciFoundationsLab = memo(function BinarySciFoundationsLab({
  value,
  onChange,
}: BinarySciFoundationsLabProps) {
  const { significand, scale, value: totalVal, biasedE, fracBitsStr } = evaluateBinarySci(value);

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

  return (
    <div data-testid="binary-sci-foundations-lab" className="space-y-4">
      {/* Top Comparison Strip: Familiar Base-10 vs Base-2 Scientific Notation */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-3.5 border-b border-white/[0.08]">
        <div className="space-y-1.5">
          <div className="text-[10.5px] font-mono uppercase tracking-wider text-sky-300 font-semibold">
            Base-2 Scientific Notation · Normalized Form
          </div>
          <div className="flex items-center flex-wrap gap-1.5 font-mono text-xs sm:text-sm tabular-nums">
            <span className="px-2 py-1 rounded-md border border-sky-400/35 bg-sky-500/12 text-sky-200 font-semibold">
              (1.{fracBitsStr})₂ = {formattedSig}
            </span>
            <span className="text-[var(--text-muted)]">×</span>
            <span className="px-2 py-1 rounded-md border border-amber-400/35 bg-amber-500/12 text-amber-200 font-semibold">
              2^({expLabel}) = {scale >= 1 ? scale : `1/${Math.round(1 / scale)}`}
            </span>
            <span className="text-[var(--text-muted)]">=</span>
            <span className="px-2 py-1 rounded-md border border-emerald-400/35 bg-emerald-500/12 text-emerald-200 font-bold">
              {formattedValue}
            </span>
          </div>
        </div>
        <div className="text-right">
          <div className="text-[10px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
            Stored Biased Exponent
          </div>
          <div className="text-lg sm:text-xl font-mono font-bold text-amber-300 tabular-nums">
            E = {value.exp} + 127 = {biasedE}
          </div>
        </div>
      </div>

      {/* Two Interactive Bridge Cards: (1) Hidden Leading 1 + Fraction, (2) Exponent & Bias 127 */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {/* Card 1: Hidden Leading 1 + Fraction Bits */}
        <div className="rounded-xl border border-sky-400/25 bg-sky-500/[0.04] p-3.5 space-y-3">
          <div>
            <div className="text-[10.5px] font-mono uppercase tracking-wider text-sky-300 font-semibold">
              1. Always Starts With &quot;1.&quot; (Implicit Leading 1)
            </div>
            <p className="text-[11.5px] text-[var(--text-secondary)] mt-0.5 leading-relaxed">
              In base 2, the only nonzero digit is <code className="text-sky-200">1</code> — so every normalized number starts with <code className="text-sky-200">1.</code>. Hardware skips storing that locked <code className="text-sky-200">1</code> and only stores the fraction bits after the dot.
            </p>
          </div>

          <div className="flex items-center gap-2">
            {/* Locked Leading 1 */}
            <div className="flex flex-col items-center gap-1">
              <span
                title="Implicit leading 1 — always present for normal numbers, so it does not take a bit!"
                className="w-11 h-10 rounded-lg border border-dashed border-sky-400/50 bg-sky-500/10 text-sky-200/80 font-mono text-base font-bold inline-flex items-center justify-center"
              >
                1.
              </span>
              <span className="text-[9.5px] font-mono text-sky-300/80">free!</span>
            </div>

            {/* 3 Clickable Fraction Switches */}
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

        {/* Card 2: Exponent Scale + Bias 127 Bridge */}
        <div className="rounded-xl border border-amber-400/25 bg-amber-500/[0.04] p-3.5 space-y-3">
          <div>
            <div className="text-[10.5px] font-mono uppercase tracking-wider text-amber-300 font-semibold">
              2. Scaling by 2^e &amp; Why We Add 127 (Bias)
            </div>
            <p className="text-[11.5px] text-[var(--text-secondary)] mt-0.5 leading-relaxed">
              Negative exponents shrink a number below 1, but 8-bit switches only hold <code className="text-amber-200">0–255</code>. Adding <code className="text-amber-200">+127</code> shifts <code className="text-amber-200">e = 0</code> to the middle (<code className="text-amber-200">E = 127</code>) so negative <code className="text-amber-200">e</code> stays positive!
            </p>
          </div>

          <div className="flex items-center justify-between gap-2 bg-black/25 rounded-lg p-2.5 border border-white/[0.06]">
            <div className="space-y-0.5">
              <div className="text-[10px] font-mono uppercase text-[var(--text-muted)]">True Exponent (e)</div>
              <div className="inline-flex items-center gap-1.5 font-mono">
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

            <div className="text-amber-300/70 font-mono text-xs">+ 127 →</div>

            <div className="text-right space-y-0.5">
              <div className="text-[10px] font-mono uppercase text-[var(--text-muted)]">Stored Unsigned E</div>
              <div className="text-sm font-mono font-bold text-amber-200 tabular-nums">
                {biasedE} <span className="text-[10.5px] font-normal text-[var(--text-muted)]">({biasedE.toString(2).padStart(8, '0')}₂)</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
});
