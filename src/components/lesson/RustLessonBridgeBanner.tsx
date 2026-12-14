import { memo, useState } from 'react';
import { ArrowLeft, ArrowRight, Layers, Sparkles } from 'lucide-react';

interface RustLessonBridgeBannerProps {
  lessonId: number;
}

const L11_STEPS = [
  {
    role: 'sign' as const,
    title: 'Step 1 of 3 · Positive or Negative? (Sign Bit 7)',
    copy: 'How does one 8-bit byte store both tiny fractions and larger numbers? It splits into 3 jobs (1 | 3 | 4). Flip bit 7 (rose) to switch between positive (+) and negative (−) without changing the size.',
  },
  {
    role: 'exp' as const,
    title: 'Step 2 of 3 · Choosing the Zoom Level (Exponent Bits 6–4)',
    copy: 'Bits 6–4 pick the power-of-2 zoom level (stored as unsigned E = 0..7 with bias 3, so true zoom is e = E − 3). Flip them to jump powers of 2; E = 0 handles tiny near-zero values (Subnormal) and E = 7 reserves ±∞/NaN.',
  },
  {
    role: 'frac' as const,
    title: 'Step 3 of 3 · Fine Digits & Precision Step (Bits 3–0)',
    copy: 'Bits 3–0 add fine steps (½, ¼, ⅛, ¹⁄₁₆) onto the hidden leading 1. The smallest gap between neighboring numbers — called the quantum (1 ULP, q = e − (p − 1)) — is simply the weight of bit 0.',
  },
] as const;

const L14_STEPS = [
  {
    title: 'Part A (1 of 2) · Handling Overflow & Invalid Math (E = 255)',
    tone: 'text-sky-300',
    body: 'Instead of crashing on 1.0/0.0 or 0.0/0.0, IEEE 754 reserves all-1 exponent bits (E = 255): f = 0 means ±Infinity, while f ≠ 0 means NaN ("Not a Number", with bit 22 separating quiet vs signaling NaN and 22 diagnostic payload bits). Remember NaN != NaN is true, and Rust "as" casts saturate.',
  },
  {
    title: 'Part B (2 of 2) · Exact $0.10 Financial Math (IEEE 754 Decimal64)',
    tone: 'text-emerald-300',
    body: 'Binary floats cannot store 0.10 exactly, which causes rounding pennies in billing and accounting. Base-10 floats (β = 10) store 0.10 exact without stripping trailing zeros, creating equivalent precision cohorts of (p − n + 1) encodings packed into 10-bit DPD declets (3 decimal digits per 10 bits).',
  },
] as const;

/**
 * Atomic Stepper bridge banners for the two steepest jumps in the Rust Track III
 * IEEE 754 curriculum (Lesson 11 8-bit Mini-Float & Lesson 14 Binary→Decimal64).
 */
export const RustLessonBridgeBanner = memo(function RustLessonBridgeBanner({
  lessonId,
}: RustLessonBridgeBannerProps) {
  // Default 8-bit mini-float: s=0, E=5 (e=+2, bias 3), f=1000 (0.5) -> +1.5 × 2^2 = +6.0
  const [miniBits, setMiniBits] = useState(0b0_101_1000);
  const [l11Step, setL11Step] = useState(0);
  const [l14Step, setL14Step] = useState(0);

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

    const active = L11_STEPS[l11Step];
    const toggle = (bit: number) => setMiniBits((b) => b ^ (1 << bit));

    return (
      <section
        data-testid="rust-l11-minifloat-bridge"
        className="rounded-xl border border-sky-400/25 bg-sky-500/[0.05] p-3.5 space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-sky-300 font-semibold">
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{active.title}</span>
          </div>
          <span className="text-xs font-mono font-bold text-emerald-300 tabular-nums">
            Value = {val}
          </span>
        </div>

        <p className="text-[11.5px] text-[var(--text-secondary)] leading-relaxed">
          {active.copy}
        </p>

        <div className="flex items-center gap-1.5 flex-wrap font-mono">
          {[7, 6, 5, 4, 3, 2, 1, 0].map((bit) => {
            const on = ((miniBits >> bit) & 1) === 1;
            const role = bit === 7 ? 'sign' : bit >= 4 ? 'exp' : 'frac';
            const unlocked =
              (role === 'sign') ||
              (role === 'exp' && l11Step >= 1) ||
              (role === 'frac' && l11Step >= 2);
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
                className={`w-7 h-8 rounded border text-xs font-bold transition-opacity ${cls} ${
                  unlocked ? '' : 'opacity-35'
                }`}
              >
                {on ? 1 : 0}
              </button>
            );
          })}
          <span className="text-[11px] text-[var(--text-muted)] ml-1 tabular-nums">
            s={sign}
            {l11Step >= 1 && ` · E=${expRaw} (e=${e >= 0 ? `+${e}` : e})`}
            {l11Step >= 2 && ` · ${isSub ? '0' : '1'}+f=${sig.toFixed(4)}`}
          </span>
        </div>

        <div className="flex items-center justify-between gap-2 pt-1">
          <button
            type="button"
            disabled={l11Step === 0}
            onClick={() => setL11Step((s) => Math.max(0, s - 1))}
            className="px-2.5 py-1 rounded border border-white/10 bg-white/[0.03] hover:bg-white/[0.08] disabled:opacity-35 text-[11px] font-mono text-[var(--text-secondary)] inline-flex items-center gap-1"
          >
            <ArrowLeft className="w-3 h-3" aria-hidden="true" />
            <span>Back</span>
          </button>
          <button
            type="button"
            disabled={l11Step >= L11_STEPS.length - 1}
            onClick={() => setL11Step((s) => Math.min(L11_STEPS.length - 1, s + 1))}
            className="px-2.5 py-1 rounded border border-sky-400/40 bg-sky-500/15 hover:bg-sky-500/25 disabled:opacity-35 text-[11px] font-mono text-sky-100 inline-flex items-center gap-1"
          >
            <span>Next Field ({Math.min(3, l11Step + 2)}/3)</span>
            <ArrowRight className="w-3 h-3" aria-hidden="true" />
          </button>
        </div>
      </section>
    );
  }

  if (lessonId === 14) {
    const active = L14_STEPS[l14Step];
    return (
      <section
        data-testid="rust-l14-twopart-callout"
        className="rounded-xl border border-amber-400/25 bg-amber-500/[0.05] p-3.5 space-y-2.5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-amber-300 font-semibold">
            <Layers className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Lesson 14 Atomic Stepper</span>
          </div>
          <div className="flex items-center gap-1.5">
            {L14_STEPS.map((st, idx) => (
              <button
                key={st.title}
                type="button"
                onClick={() => setL14Step(idx)}
                className={`px-2 py-0.5 rounded text-[10.5px] font-mono border transition-colors ${
                  idx === l14Step
                    ? 'border-amber-400/50 bg-amber-500/20 text-amber-100'
                    : 'border-white/10 bg-white/[0.03] text-[var(--text-muted)] hover:text-white'
                }`}
              >
                {idx === 0 ? 'Part A: Binary' : 'Part B: Decimal64'}
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-lg bg-black/25 border border-white/[0.06] p-3 space-y-1 text-[11.5px]">
          <div className={`font-mono text-[10.5px] font-semibold ${active.tone}`}>
            {active.title}
          </div>
          <p className="text-[var(--text-secondary)] leading-relaxed">
            {active.body}
          </p>
        </div>
      </section>
    );
  }

  return null;
});
