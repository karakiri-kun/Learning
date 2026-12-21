import { memo } from 'react';
import type { FoundationLabComponentProps } from './foundationLabRegistry.tsx';

export type IeeeFormatId = 'f16' | 'f32' | 'f64';

export interface NormalBiasMissionState {
  readonly formatId: IeeeFormatId;
  readonly storedE: number;
}

export interface IeeeFormatSpec {
  readonly id: IeeeFormatId;
  readonly name: string;
  readonly shortName: string;
  readonly w: number;
  readonly t: number;
  readonly maxCode: number;
  readonly bias: number;
  readonly eMin: number;
  readonly eMax: number;
  readonly maxNormalCode: number;
  readonly maxSigFormula: string;
  readonly maxFiniteDisplay: string;
}

export const IEEE_FORMAT_SPECS: readonly IeeeFormatSpec[] = [
  {
    id: 'f16',
    name: 'binary16',
    shortName: 'half',
    w: 5,
    t: 10,
    maxCode: 31,
    bias: 15,
    eMin: -14,
    eMax: 15,
    maxNormalCode: 30,
    maxSigFormula: '2 − 2⁻¹⁰',
    maxFiniteDisplay: '65,504',
  },
  {
    id: 'f32',
    name: 'binary32',
    shortName: 'float',
    w: 8,
    t: 23,
    maxCode: 255,
    bias: 127,
    eMin: -126,
    eMax: 127,
    maxNormalCode: 254,
    maxSigFormula: '2 − 2⁻²³',
    maxFiniteDisplay: '≈ 3.4028235 × 10³⁸',
  },
  {
    id: 'f64',
    name: 'binary64',
    shortName: 'double',
    w: 11,
    t: 52,
    maxCode: 2047,
    bias: 1023,
    eMin: -1022,
    eMax: 1023,
    maxNormalCode: 2046,
    maxSigFormula: '2 − 2⁻⁵²',
    maxFiniteDisplay: '≈ 1.7976931 × 10³⁰⁸',
  },
];

export function getIeeeFormatSpec(id: IeeeFormatId): IeeeFormatSpec {
  return IEEE_FORMAT_SPECS.find((f) => f.id === id) ?? IEEE_FORMAT_SPECS[0];
}

export const INITIAL_NORMAL_BIAS_STATE: NormalBiasMissionState = {
  formatId: 'f16',
  storedE: 15,
};

export const NORMAL_BIAS_CHAPTER_SPEC = {
  id: 'found-normal-bias' as const,
  label: 'Normal & Bias',
  shortLabel: 'Normal & Bias',
  headline: 'Normal Numbers, Centered Bias & Max Finite Value',
  subtitle:
    'Explore why IEEE 754 reserves E = 0 and E = 2^w − 1, how bias B = 2^(w−1) − 1 centers zero across binary16/32/64, and why the largest normal value stops at (2 − 2^(−t)) × 2^(e_max).',
  nextCtaLabel: 'Continue',
};

export const NORMAL_BIAS_FOUNDATION_MISSIONS = [
  {
    id: 'normal-reserved-extremes',
    prompt: 'Slide E to 0 or 2^w − 1 (31 on binary16) to inspect a reserved exponent code.',
    ahaText:
      'E = 0 is reserved for zero/subnormals and E = 2^w − 1 is reserved for ±∞/NaN. Every code in between is a normal number with a hidden leading 1.',
    revealValue: { formatId: 'f16' as const, storedE: 31 },
    check: (s: NormalBiasMissionState) =>
      s.storedE === 0 || s.storedE === getIeeeFormatSpec(s.formatId).maxCode,
  },
  {
    id: 'normal-centered-bias',
    prompt: 'Switch to binary32 (w = 8) or binary64 (w = 11) to watch the bias jump from 15 → 127 → 1023.',
    ahaText:
      'Bias is always half of 2^w minus 1 (B = 2^(w−1) − 1), centering zero right in the middle of the unsigned exponent range.',
    revealValue: { formatId: 'f32' as const, storedE: 127 },
    check: (s: NormalBiasMissionState) => s.formatId === 'f32' || s.formatId === 'f64',
  },
  {
    id: 'normal-max-finite',
    prompt: 'Select binary16 (w = 5, t = 10) and set E = 30 (highest normal code, e = +15) to inspect the max finite value.',
    ahaText:
      'Turning all t fraction bits to 1 stops 2^(−t) shy of 2, so the largest normal value is (2 − 2^(−t)) × 2^(e_max) = 65,504 on binary16.',
    revealValue: { formatId: 'f16' as const, storedE: 30 },
    check: (s: NormalBiasMissionState) => s.formatId === 'f16' && s.storedE === 30,
  },
] as const;

type ExpZone = 'zero-subnormal' | 'normal' | 'inf-nan';

function classifyExponent(storedE: number, maxCode: number): ExpZone {
  if (storedE <= 0) return 'zero-subnormal';
  if (storedE >= maxCode) return 'inf-nan';
  return 'normal';
}

/**
 * Tactile foundation lab for IEEE 754 normal numbers, reserved exponent codes,
 * centered bias B = 2^(w−1) − 1, and maximum normal finite value (2 − 2^(−t)) × 2^(e_max).
 */
export const NormalBiasFoundationsLab = memo(function NormalBiasFoundationsLab({
  ctrl,
}: FoundationLabComponentProps<NormalBiasMissionState>) {
  const { formatId, storedE } = ctrl.value;
  const spec = getIeeeFormatSpec(formatId);
  const clampedE = Math.min(spec.maxCode, Math.max(0, Math.trunc(storedE)));
  const zone = classifyExponent(clampedE, spec.maxCode);
  const trueExp = clampedE - spec.bias;
  const sliderPct = (clampedE / spec.maxCode) * 100;

  const handleSelectFormat = (nextId: IeeeFormatId) => {
    if (nextId === formatId) return;
    const nextSpec = getIeeeFormatSpec(nextId);
    let nextE = nextSpec.bias;
    if (clampedE === 0) nextE = 0;
    else if (clampedE === spec.maxCode) nextE = nextSpec.maxCode;
    else if (clampedE === spec.maxNormalCode) nextE = nextSpec.maxNormalCode;
    ctrl.onChange({ formatId: nextId, storedE: nextE });
  };

  const setE = (nextE: number) => {
    ctrl.onChange({
      formatId,
      storedE: Math.min(spec.maxCode, Math.max(0, Math.trunc(nextE))),
    });
  };

  const zoneMeta =
    zone === 'zero-subnormal'
      ? {
          badge: 'Reserved · Zero / Subnormal',
          tone: 'bg-amber-500/15 border-amber-400/45 text-amber-200',
          detail: 'No hidden leading 1. (uses 0.f with fixed subnormal exponent).',
        }
      : zone === 'inf-nan'
        ? {
            badge: 'Reserved · ±∞ / NaN',
            tone: 'bg-rose-500/15 border-rose-400/45 text-rose-200',
            detail: 'Fraction = 0 encodes ±∞; any nonzero fraction encodes NaN.',
          }
        : {
            badge: 'Normal Number',
            tone: 'bg-cyan-500/15 border-cyan-400/45 text-cyan-200',
            detail: `Hidden leading 1. active → value = (−1)ˢ × (1 + f) × 2^(${trueExp >= 0 ? `+${trueExp}` : trueExp}).`,
          };

  return (
    <div data-testid="normal-bias-foundations-lab" className="space-y-4">
      {/* Format Switcher Pills */}
      <div className="space-y-2 pb-3.5 border-b border-white/[0.08]">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <span className="text-[11px] font-mono uppercase tracking-wider text-cyan-300 font-semibold">
            IEEE 754 Format · B = 2^(w−1) − 1
          </span>
          <span className="text-[11px] font-mono text-[var(--text-muted)] tabular-nums">
            Biases: 15 → 127 → 1023
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {IEEE_FORMAT_SPECS.map((fmt) => {
            const active = fmt.id === formatId;
            return (
              <button
                key={fmt.id}
                type="button"
                data-testid={`normal-bias-format-${fmt.id}`}
                aria-pressed={active}
                onClick={() => handleSelectFormat(fmt.id)}
                className={`rounded-xl border px-3 py-2 text-left transition-colors ${
                  active
                    ? 'bg-cyan-500/15 border-cyan-400/70 text-white shadow-[0_0_18px_rgba(34,211,238,0.14)]'
                    : 'bg-white/[0.025] border-white/[0.08] text-[var(--text-secondary)] hover:bg-white/[0.06] hover:text-white'
                }`}
              >
                <div className="flex items-center justify-between gap-2 font-mono text-xs font-semibold">
                  <span>{fmt.name}</span>
                  <span className={active ? 'text-cyan-300' : 'text-[var(--text-muted)]'}>
                    B = {fmt.bias}
                  </span>
                </div>
                <div className="text-[10.5px] font-mono text-[var(--text-muted)] mt-0.5 tabular-nums">
                  w={fmt.w}, t={fmt.t} · 0..{fmt.maxCode}
                </div>
              </button>
            );
          })}
        </div>

        {/* Live Format Metrics */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 font-mono">
          <div className="rounded-lg bg-[#090D14] border border-white/[0.07] px-2.5 py-1.5">
            <div className="text-[9.5px] uppercase tracking-wider text-[var(--text-muted)]">Width (w)</div>
            <div className="text-sm font-bold text-white tabular-nums">{spec.w} bits</div>
          </div>
          <div className="rounded-lg bg-[#090D14] border border-white/[0.07] px-2.5 py-1.5">
            <div className="text-[9.5px] uppercase tracking-wider text-[var(--text-muted)]">Unsigned E</div>
            <div className="text-sm font-bold text-white tabular-nums">0 .. {spec.maxCode}</div>
          </div>
          <div className="rounded-lg bg-[#090D14] border border-white/[0.07] px-2.5 py-1.5">
            <div className="text-[9.5px] uppercase tracking-wider text-[var(--text-muted)]">Bias B = 2^(w−1)−1</div>
            <div data-testid="normal-bias-value" className="text-sm font-bold text-cyan-300 tabular-nums">
              {spec.bias}
            </div>
          </div>
          <div className="rounded-lg bg-[#090D14] border border-white/[0.07] px-2.5 py-1.5">
            <div className="text-[9.5px] uppercase tracking-wider text-[var(--text-muted)]">Normal e range</div>
            <div className="text-sm font-bold text-white tabular-nums">
              [{spec.eMin}, +{spec.eMax}]
            </div>
          </div>
        </div>
      </div>

      {/* 3-Zone Stored Exponent Bar & Interactive Slider */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2 text-xs font-mono flex-wrap">
          <span className="text-[var(--text-secondary)]">
            Stored exponent <strong className="text-white">E = {clampedE}</strong>
          </span>
          <span className="text-[var(--text-muted)] tabular-nums">
            1 ≤ E ≤ {spec.maxNormalCode} → Normal
          </span>
        </div>

        <div className="relative h-7 rounded-xl overflow-hidden border border-white/[0.1] bg-[#090D14] flex text-[10px] font-mono font-semibold">
          <div
            className={`w-[14%] h-full flex items-center justify-center border-r border-[#090D14] transition-colors ${
              zone === 'zero-subnormal' ? 'bg-amber-400/35 text-amber-100' : 'bg-amber-500/15 text-amber-300/80'
            }`}
          >
            E=0
          </div>
          <div
            className={`flex-1 h-full flex items-center justify-center border-r border-[#090D14] transition-colors ${
              zone === 'normal' ? 'bg-cyan-400/30 text-cyan-50' : 'bg-cyan-500/10 text-cyan-300/80'
            }`}
          >
            Normal (1 .. {spec.maxNormalCode}) · hidden 1.
          </div>
          <div
            className={`w-[16%] h-full flex items-center justify-center transition-colors ${
              zone === 'inf-nan' ? 'bg-rose-400/35 text-rose-100' : 'bg-rose-500/15 text-rose-300/80'
            }`}
          >
            E={spec.maxCode}
          </div>
          <span
            aria-hidden="true"
            className="absolute top-0 bottom-0 w-0.5 bg-white shadow-[0_0_8px_rgba(255,255,255,0.8)] pointer-events-none"
            style={{ left: `${Math.min(99, Math.max(1, sliderPct))}%` }}
          />
        </div>

        <input
          type="range"
          min={0}
          max={spec.maxCode}
          step={1}
          value={clampedE}
          aria-label={`Stored exponent E for ${spec.name}`}
          data-testid="normal-bias-slider"
          onChange={(e) => setE(Number(e.target.value))}
          className="w-full accent-cyan-400 cursor-pointer"
        />

        <div className="flex flex-wrap gap-1.5 font-mono text-[11px]">
          {[
            { label: 'E = 0', val: 0, testId: 'normal-jump-zero' },
            { label: `E = B (${spec.bias}) · e=0`, val: spec.bias, testId: 'normal-jump-bias' },
            { label: `E = ${spec.maxNormalCode} (e_max)`, val: spec.maxNormalCode, testId: 'normal-jump-emax' },
            { label: `E = ${spec.maxCode}`, val: spec.maxCode, testId: 'normal-jump-max' },
          ].map((btn) => (
            <button
              key={btn.testId}
              type="button"
              data-testid={btn.testId}
              onClick={() => setE(btn.val)}
              className={`px-2.5 py-1 rounded-lg border transition-colors ${
                clampedE === btn.val
                  ? 'bg-cyan-500/20 border-cyan-400/60 text-white'
                  : 'bg-white/[0.03] border-white/[0.08] text-[var(--text-secondary)] hover:bg-white/[0.08] hover:text-white'
              }`}
            >
              {btn.label}
            </button>
          ))}
        </div>
      </div>

      {/* Live Classification & Max Normal Finite Readout */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div className={`rounded-xl border p-3 space-y-1 ${zoneMeta.tone}`}>
          <div className="text-[11px] font-mono uppercase tracking-wider font-semibold">
            {zoneMeta.badge}
          </div>
          <div className="text-xs font-mono text-white/95 tabular-nums">
            {zone === 'normal'
              ? `e = E − B = ${clampedE} − ${spec.bias} = ${trueExp >= 0 ? `+${trueExp}` : trueExp}`
              : `Code E = ${clampedE} is reserved (outside 1..${spec.maxNormalCode})`}
          </div>
          <p className="text-[11px] text-white/75 leading-relaxed">{zoneMeta.detail}</p>
        </div>

        <div className="rounded-xl border border-white/[0.08] bg-[#090D14] p-3 space-y-1">
          <div className="text-[11px] font-mono uppercase tracking-wider text-emerald-300 font-semibold">
            Max Normal Finite ({spec.name}, all t={spec.t} bits = 1)
          </div>
          <div className="text-xs font-mono text-white tabular-nums">
            ({spec.maxSigFormula}) × 2^{spec.eMax} ={' '}
            <strong data-testid="normal-bias-max-finite" className="text-emerald-300">
              {spec.maxFiniteDisplay}
            </strong>
          </div>
          <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
            {zone === 'normal' && clampedE === spec.maxNormalCode
              ? 'You are at e_max right now! Turning all fraction bits ON lands 2^(−t) shy of 2.'
              : `Jump to E = ${spec.maxNormalCode} (e = +${spec.eMax}) to reach the ceiling before +∞.`}
          </p>
        </div>
      </div>
    </div>
  );
});
