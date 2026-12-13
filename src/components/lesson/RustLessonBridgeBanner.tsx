import { memo, useState } from 'react';
import { Layers, Sparkles } from 'lucide-react';

interface RustLessonBridgeBannerProps {
  lessonId: number;
}

/**
 * Targeted pedagogical bridge cards for the two steepest jumps in the Rust Track III
 * IEEE 754 curriculum:
 * - Lesson 11: Interactive 8-bit Mini-Float (1 | 3 bias-3 | 4) bridging L10 nibbles to 32-bit f32.
 * - Lesson 14: Clear 2-part split separating Binary Special Values (±Inf/NaN) from Decimal64 Cohorts/DPD.
 */
export const RustLessonBridgeBanner = memo(function RustLessonBridgeBanner({
  lessonId,
}: RustLessonBridgeBannerProps) {
  // Default 8-bit mini-float: s=0, E=5 (e=+2, bias 3), f=1000 (0.5) -> +1.5 × 2^2 = +6.0
  const [miniBits, setMiniBits] = useState(0b0_101_1000);

  if (lessonId === 11) {
    const sign = (miniBits >> 7) & 1;
    const expRaw = (miniBits >> 4) & 0b111;
    const fracRaw = miniBits & 0b1111;
    const isSub = expRaw === 0;
    const isSpec = expRaw === 7;
    const e = isSub ? -2 : expRaw - 3;
    const sig = (isSub ? 0 : 1) + fracRaw / 16;
    const val = isSpec
      ? fracRaw === 0
        ? sign ? '−∞' : '+∞'
        : 'NaN'
      : `${sign ? '−' : '+'}${Number((sig * Math.pow(2, e)).toFixed(4))}`;

    const toggle = (bit: number) => setMiniBits((b) => b ^ (1 << bit));

    return (
      <section
        data-testid="rust-l11-minifloat-bridge"
        className="rounded-xl border border-sky-400/25 bg-sky-500/[0.05] p-3.5 space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-sky-300 font-semibold">
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Bridge From L10: 8-Bit Mini-Float (1 | 3 | 4) → 32-Bit f32</span>
          </div>
          <span className="text-xs font-mono font-bold text-emerald-300 tabular-nums">
            Value = {val}
          </span>
        </div>

        <p className="text-[11.5px] text-[var(--text-secondary)] leading-relaxed">
          Before jumping into 32-bit <code className="text-sky-200">f32</code> (1 | 8 | 23, bias 127), try the exact same IEEE 754 layout packed into a single Lesson-10 byte: 1 sign bit, 3 exponent bits (bias 3), and 4 fraction bits. Notice how <code className="text-sky-200">q = e − (p − 1)</code> is simply the weight of the rightmost fraction bit (1 ULP)!
        </p>

        <div className="flex items-center gap-2 flex-wrap font-mono">
          {[7, 6, 5, 4, 3, 2, 1, 0].map((bit) => {
            const on = ((miniBits >> bit) & 1) === 1;
            const role = bit === 7 ? 'sign' : bit >= 4 ? 'exp' : 'frac';
            const cls =
              role === 'sign'
                ? on
                  ? 'bg-rose-500/30 border-rose-400 text-rose-100'
                  : 'bg-rose-500/10 border-rose-400/30 text-rose-200'
                : role === 'exp'
                  ? on
                    ? 'bg-amber-500/30 border-amber-400 text-amber-100'
                    : 'bg-amber-500/10 border-amber-400/30 text-amber-200'
                  : on
                    ? 'bg-sky-500/30 border-sky-400 text-sky-100'
                    : 'bg-sky-500/10 border-sky-400/30 text-sky-200';
            return (
              <button
                key={bit}
                type="button"
                data-testid={`minifloat-bit-${bit}`}
                onClick={() => toggle(bit)}
                className={`w-7 h-8 rounded border text-xs font-bold ${cls}`}
              >
                {on ? 1 : 0}
              </button>
            );
          })}
          <span className="text-[11px] text-[var(--text-muted)] ml-1 tabular-nums">
            s={sign} · E={expRaw} (e={e >= 0 ? `+${e}` : e}) · {isSub ? '0' : '1'}+f={sig.toFixed(4)}
          </span>
        </div>
      </section>
    );
  }

  if (lessonId === 14) {
    return (
      <section
        data-testid="rust-l14-twopart-callout"
        className="rounded-xl border border-amber-400/25 bg-amber-500/[0.05] p-3.5 space-y-2.5"
      >
        <div className="flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-amber-300 font-semibold">
          <Layers className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Lesson 14 Two-Part Roadmap (Binary Sentinels → Decimal64)</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-[11.5px]">
          <div className="rounded-lg bg-black/25 border border-white/[0.06] p-2.5 space-y-1">
            <div className="font-mono text-[10.5px] font-semibold text-sky-300">
              Part A · Binary32 Special Values (E = 255)
            </div>
            <p className="text-[var(--text-secondary)] leading-relaxed">
              ±Infinity (f = 0), quiet vs signaling NaN (MSB bit 22), 22-bit diagnostic payloads, unordered comparisons, and Rust saturating <code className="text-sky-200">as</code> casts.
            </p>
          </div>
          <div className="rounded-lg bg-black/25 border border-white/[0.06] p-2.5 space-y-1">
            <div className="font-mono text-[10.5px] font-semibold text-emerald-300">
              Part B · IEEE 754 §3.5 Decimal64 (β = 10)
            </div>
            <p className="text-[var(--text-secondary)] leading-relaxed">
              Base-10 floats store 0.1 exactly without normalization, creating equivalent cohorts (<code className="text-emerald-200">p − n + 1</code> members) packed in 10-bit DPD declets.
            </p>
          </div>
        </div>
      </section>
    );
  }

  return null;
});
