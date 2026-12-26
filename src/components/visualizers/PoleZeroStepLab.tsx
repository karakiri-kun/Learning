import { memo, useMemo, useState } from 'react';
import type { PoleZeroStepSpec } from '../math/conceptEngine/types';

export type StabilityState = 'stable' | 'marginal' | 'unstable';
export type DampingRegime =
  | 'overdamped'
  | 'critically-damped'
  | 'underdamped'
  | 'undamped'
  | 'divergent';

export interface ContinuousPoleMetrics {
  readonly sigma: number;
  readonly omegaD: number;
  readonly omegaN: number;
  readonly zeta: number;
  readonly stability: StabilityState;
  readonly regime: DampingRegime;
  readonly overshootPct: number;
  readonly settlingTime: number | null;
}

export interface DiscretePoleMetrics {
  readonly radius: number;
  readonly thetaDeg: number;
  readonly realPart: number;
  readonly imagPart: number;
  readonly stability: StabilityState;
}

export function computeContinuousPoleMetrics(
  sigma: number,
  omegaD: number
): ContinuousPoleMetrics {
  const absOmega = Math.abs(omegaD);
  const omegaN = Math.hypot(sigma, absOmega);
  const zeta = omegaN > 1e-6 ? -sigma / omegaN : 0;

  let stability: StabilityState = 'stable';
  if (sigma > 0.02) stability = 'unstable';
  else if (Math.abs(sigma) <= 0.02) stability = 'marginal';

  let regime: DampingRegime = 'underdamped';
  if (sigma > 0.02) regime = 'divergent';
  else if (Math.abs(sigma) <= 0.02) regime = 'undamped';
  else if (absOmega <= 0.05) regime = 'critically-damped';
  else if (zeta > 1.001) regime = 'overdamped';

  const overshootPct =
    stability === 'stable' && zeta > 0 && zeta < 1
      ? Math.exp((-Math.PI * zeta) / Math.sqrt(1 - zeta * zeta)) * 100
      : stability === 'marginal'
        ? 100
        : 0;

  const settlingTime = stability === 'stable' && sigma < -0.02 ? 4 / Math.abs(sigma) : null;

  return { sigma, omegaD: absOmega, omegaN, zeta, stability, regime, overshootPct, settlingTime };
}

export function computeDiscretePoleMetrics(
  radius: number,
  thetaDeg: number
): DiscretePoleMetrics {
  const rad = (thetaDeg * Math.PI) / 180;
  const realPart = radius * Math.cos(rad);
  const imagPart = radius * Math.sin(rad);
  let stability: StabilityState = 'stable';
  if (radius > 1.01) stability = 'unstable';
  else if (Math.abs(radius - 1) <= 0.01) stability = 'marginal';
  return { radius, thetaDeg, realPart, imagPart, stability };
}

export function sampleContinuousStepResponse(
  sigma: number,
  omegaD: number,
  tMax = 8,
  samples = 96
): readonly { t: number; y: number }[] {
  const absW = Math.abs(omegaD);
  const out: { t: number; y: number }[] = [];
  for (let i = 0; i <= samples; i += 1) {
    const t = (i / samples) * tMax;
    const decay = Math.exp(Math.min(4, Math.max(-12, sigma * t)));
    let raw: number;
    if (absW > 0.08) {
      raw = 1 - decay * (Math.cos(absW * t) - (sigma / absW) * Math.sin(absW * t));
    } else {
      raw = 1 - decay * (1 - sigma * t);
    }
    const y = Math.max(-2.2, Math.min(3.2, raw));
    out.push({ t, y });
  }
  return out;
}

export function sampleDiscreteStepResponse(
  radius: number,
  thetaDeg: number,
  steps = 24
): readonly { n: number; y: number }[] {
  const rad = (thetaDeg * Math.PI) / 180;
  const a1 = 2 * radius * Math.cos(rad);
  const a2 = radius * radius;
  const dcDenom = 1 - a1 + a2;
  const b0 = radius < 0.99 && Math.abs(dcDenom) > 0.05 ? dcDenom : 0.35;
  const out: { n: number; y: number }[] = [];
  let y1 = 0;
  let y2 = 0;
  for (let n = 0; n <= steps; n += 1) {
    const raw = b0 + a1 * y1 - a2 * y2;
    const clamped = Math.max(-2.2, Math.min(3.2, raw));
    out.push({ n, y: clamped });
    y2 = y1;
    y1 = Math.max(-20, Math.min(20, raw));
  }
  return out;
}

interface PoleZeroStepLabProps {
  spec?: PoleZeroStepSpec;
  onInteract?: () => void;
}

const STABILITY_BADGE: Record<StabilityState, { label: string; cls: string }> = {
  stable: {
    label: 'Stable',
    cls: 'bg-emerald-500/15 border-emerald-400/50 text-emerald-200',
  },
  marginal: {
    label: 'Marginally Stable',
    cls: 'bg-amber-500/15 border-amber-400/50 text-amber-200',
  },
  unstable: {
    label: 'Unstable',
    cls: 'bg-rose-500/15 border-rose-400/50 text-rose-200',
  },
};

const S_PRESETS = [
  { id: 'under', label: 'Underdamped', sigma: -0.7, omegaD: 2.6 },
  { id: 'crit', label: 'Critically Damped', sigma: -1.6, omegaD: 0 },
  { id: 'marg', label: 'Oscillator (Marginal)', sigma: 0, omegaD: 2.8 },
  { id: 'unstab', label: 'RHP Unstable', sigma: 0.35, omegaD: 2.2 },
] as const;

const Z_PRESETS = [
  { id: 'z-fast', label: 'Fast Decay (r=0.65)', r: 0.65, theta: 45 },
  { id: 'z-ring', label: 'Lightly Damped (r=0.88)', r: 0.88, theta: 38 },
  { id: 'z-marg', label: 'Unit Circle (r=1.00)', r: 1.0, theta: 36 },
  { id: 'z-unstab', label: 'Outside Circle (r=1.08)', r: 1.08, theta: 35 },
] as const;

function PoleCross({ x, y }: { x: number; y: number }) {
  return (
    <>
      <line x1={x - 5} y1={y - 5} x2={x + 5} y2={y + 5} />
      <line x1={x + 5} y1={y - 5} x2={x - 5} y2={y + 5} />
    </>
  );
}

function SliderRow(p: { label: string; display: string; min: number; max: number; step: number; value: number; onChange: (v: number) => void }) {
  return (
    <label className="space-y-1">
      <div className="flex justify-between text-ink-secondary">
        <span>{p.label}</span>
        <span className="text-ink-primary font-semibold">{p.display}</span>
      </div>
      <input type="range" min={p.min} max={p.max} step={p.step} value={p.value} onChange={(e) => p.onChange(Number(e.target.value))} className="w-full accent-sky-400" />
    </label>
  );
}

function MetricCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-surface-elevated border border-subtle px-2.5 py-1.5">
      <div className="text-[11px] text-ink-muted">{label}</div>
      <div className="text-ink-primary font-semibold">{value}</div>
    </div>
  );
}

export const PoleZeroStepLab = memo(function PoleZeroStepLab({
  spec,
  onInteract,
}: PoleZeroStepLabProps) {
  const [domain, setDomain] = useState<'s' | 'z'>(spec?.defaultDomain ?? 's');
  const [sigma, setSigma] = useState(spec?.defaultSigma ?? -0.7);
  const [omegaD, setOmegaD] = useState(spec?.defaultOmegaD ?? 2.6);
  const [radius, setRadius] = useState(spec?.defaultRadius ?? 0.85);
  const [thetaDeg, setThetaDeg] = useState(spec?.defaultThetaDeg ?? 42);

  const sMetrics = useMemo(() => computeContinuousPoleMetrics(sigma, omegaD), [sigma, omegaD]);
  const zMetrics = useMemo(() => computeDiscretePoleMetrics(radius, thetaDeg), [radius, thetaDeg]);
  const sCurve = useMemo(() => sampleContinuousStepResponse(sigma, omegaD), [sigma, omegaD]);
  const zStems = useMemo(() => sampleDiscreteStepResponse(radius, thetaDeg), [radius, thetaDeg]);

  const stability = domain === 's' ? sMetrics.stability : zMetrics.stability;
  const badge = STABILITY_BADGE[stability];

  // s-plane SVG coordinates (220x180, origin at x=150, y=90)
  const sOx = 150;
  const sOy = 90;
  const sScaleX = 36;
  const sScaleY = 13;
  const sPx = Math.max(14, Math.min(206, sOx + sigma * sScaleX));
  const sPyTop = Math.max(14, Math.min(166, sOy - omegaD * sScaleY));
  const sPyBot = Math.max(14, Math.min(166, sOy + omegaD * sScaleY));

  // z-plane SVG coordinates (220x180, center at 110,90, unit radius=56)
  const zOx = 110;
  const zOy = 90;
  const zR = 56;
  const zPx = Math.max(12, Math.min(208, zOx + zMetrics.realPart * zR));
  const zPyTop = Math.max(12, Math.min(168, zOy - zMetrics.imagPart * zR));
  const zPyBot = Math.max(12, Math.min(168, zOy + zMetrics.imagPart * zR));

  // Step response SVG coordinates (280x180, y=0 at 136, y=1 at 88, scale 48 px/unit)
  const mapY = (y: number) => Math.max(12, Math.min(168, 136 - y * 48));
  const sPath = sCurve
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'}${(22 + (p.t / 8) * 244).toFixed(1)},${mapY(p.y).toFixed(1)}`)
    .join(' ');

  const touch = () => onInteract?.();

  return (
    <div
      data-testid="pole-zero-step-lab"
      className="rounded-xl bg-surface-panel border border-subtle p-4 space-y-3.5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded-lg bg-surface-elevated border border-subtle p-0.5 text-xs font-mono">
          {([
            ['s', 's-Plane (Continuous)'],
            ['z', 'z-Plane (Discrete)'],
          ] as const).map(([id, label]) => (
            <button
              key={id}
              type="button"
              data-testid={`pz-mode-${id}`}
              onClick={() => { setDomain(id); touch(); }}
              className={`px-2.5 py-1 rounded-md transition-colors ${
                domain === id ? 'bg-sky-500/25 text-ink-primary font-semibold' : 'text-ink-secondary hover:text-ink-primary'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <span data-testid="pz-stability-badge" className={`px-2.5 py-1 rounded-full border text-xs font-mono font-semibold ${badge.cls}`}>
          {badge.label}
        </span>
      </div>

      {/* Presets */}
      <div className="flex flex-wrap gap-1.5">
        {domain === 's'
          ? S_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => { setSigma(p.sigma); setOmegaD(p.omegaD); touch(); }}
                className="px-2.5 py-1 rounded-lg border border-subtle bg-surface-elevated hover:bg-surface-interactive text-[11px] font-mono text-ink-secondary hover:text-ink-primary transition-colors"
              >
                {p.label}
              </button>
            ))
          : Z_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => { setRadius(p.r); setThetaDeg(p.theta); touch(); }}
                className="px-2.5 py-1 rounded-lg border border-subtle bg-surface-elevated hover:bg-surface-interactive text-[11px] font-mono text-ink-secondary hover:text-ink-primary transition-colors"
              >
                {p.label}
              </button>
            ))}
      </div>

      {/* Dual SVG: Pole Plane + Step Response */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div className="rounded-lg bg-surface-elevated border border-subtle p-2.5">
          <div className="text-[11px] font-mono text-ink-muted mb-1">
            {domain === 's' ? 's-Plane Pole Location (σ ± jωd)' : 'z-Plane Pole Location (r·e±jθ)'}
          </div>
          <svg viewBox="0 0 220 180" className="w-full h-44" role="img" aria-label="Pole-zero plane">
            {domain === 's' ? (
              <>
                <rect x="8" y="8" width={sOx - 8} height="164" className="fill-emerald-500/10" />
                <rect x={sOx} y="8" width={212 - sOx} height="164" className="fill-rose-500/10" />
                <line x1="8" y1={sOy} x2="212" y2={sOy} className="stroke-ink-muted/40" strokeWidth="1" />
                <line x1={sOx} y1="8" x2={sOx} y2="172" className="stroke-amber-400/70" strokeWidth="1.5" strokeDasharray="4 3" />
                <text x="14" y="22" className="fill-emerald-300 text-[11px] font-mono">LHP Stable</text>
                <text x={sOx + 5} y="22" className="fill-rose-300 text-[11px] font-mono">RHP</text>
                <line x1={sOx} y1={sOy} x2={sPx} y2={sPyTop} className="stroke-sky-400/50" strokeWidth="1" strokeDasharray="3 3" />
                <g className="stroke-sky-300" strokeWidth="2.2">
                  <PoleCross x={sPx} y={sPyTop} />
                  {omegaD > 0.05 && <PoleCross x={sPx} y={sPyBot} />}
                </g>
              </>
            ) : (
              <>
                <rect x="8" y="8" width="204" height="164" className="fill-rose-500/5" />
                <circle cx={zOx} cy={zOy} r={zR} className="fill-emerald-500/15 stroke-amber-400/75" strokeWidth="1.5" strokeDasharray="4 3" />
                <line x1="14" y1={zOy} x2="206" y2={zOy} className="stroke-ink-muted/40" strokeWidth="1" />
                <line x1={zOx} y1="12" x2={zOx} y2="168" className="stroke-ink-muted/40" strokeWidth="1" />
                <text x="16" y="22" className="fill-emerald-300 text-[11px] font-mono">|z| &lt; 1 Stable</text>
                <line x1={zOx} y1={zOy} x2={zPx} y2={zPyTop} className="stroke-sky-400/60" strokeWidth="1.2" strokeDasharray="3 3" />
                <g className="stroke-sky-300" strokeWidth="2.2">
                  <PoleCross x={zPx} y={zPyTop} />
                  {thetaDeg > 1 && thetaDeg < 179 && <PoleCross x={zPx} y={zPyBot} />}
                </g>
              </>
            )}
          </svg>
        </div>

        <div className="rounded-lg bg-surface-elevated border border-subtle p-2.5">
          <div className="text-[11px] font-mono text-ink-muted mb-1">
            {domain === 's' ? 'Live Step Response y(t)' : 'Live Discrete Step Response y[n]'}
          </div>
          <svg viewBox="0 0 280 180" className="w-full h-44" role="img" aria-label="Step response waveform">
            <line x1="22" y1="136" x2="266" y2="136" className="stroke-ink-muted/45" strokeWidth="1" />
            <line x1="22" y1="88" x2="266" y2="88" className="stroke-emerald-400/50" strokeWidth="1" strokeDasharray="4 3" />
            <line x1="22" y1="12" x2="22" y2="168" className="stroke-ink-muted/45" strokeWidth="1" />
            <text x="6" y="91" className="fill-emerald-300 text-[11px] font-mono">1</text>
            <text x="6" y="139" className="fill-ink-muted text-[11px] font-mono">0</text>
            {domain === 's' ? (
              <path
                d={sPath}
                fill="none"
                className={
                  stability === 'unstable'
                    ? 'stroke-rose-400'
                    : stability === 'marginal'
                      ? 'stroke-amber-300'
                      : 'stroke-sky-400'
                }
                strokeWidth="2.2"
              />
            ) : (
              zStems.map((pt) => {
                const x = 26 + (pt.n / 24) * 236;
                const y = mapY(pt.y);
                const strokeCls =
                  stability === 'unstable'
                    ? 'stroke-rose-400 fill-rose-400'
                    : stability === 'marginal'
                      ? 'stroke-amber-300 fill-amber-300'
                      : 'stroke-sky-400 fill-sky-400';
                return (
                  <g key={pt.n} className={strokeCls}>
                    <line x1={x} y1="136" x2={x} y2={y} strokeWidth="1.4" />
                    <circle cx={x} cy={y} r="2.6" />
                  </g>
                );
              })
            )}
          </svg>
        </div>
      </div>

      {/* Sliders */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-mono">
        {domain === 's' ? (
          <>
            <SliderRow label="Real part σ (decay/growth)" display={sigma.toFixed(2)} min={-3} max={0.8} step={0.05} value={sigma} onChange={(v) => { setSigma(v); touch(); }} />
            <SliderRow label="Imag freq ωd (oscillation)" display={`${omegaD.toFixed(2)} rad/s`} min={0} max={5.5} step={0.1} value={omegaD} onChange={(v) => { setOmegaD(v); touch(); }} />
          </>
        ) : (
          <>
            <SliderRow label="Pole radius r = |z|" display={radius.toFixed(2)} min={0.2} max={1.2} step={0.02} value={radius} onChange={(v) => { setRadius(v); touch(); }} />
            <SliderRow label="Pole angle θ (digital freq)" display={`${thetaDeg.toFixed(0)}°`} min={0} max={180} step={2} value={thetaDeg} onChange={(v) => { setThetaDeg(v); touch(); }} />
          </>
        )}
      </div>

      {/* Live Readout Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-mono">
        {domain === 's' ? (
          <>
            <MetricCard label="Damping ζ" value={sMetrics.zeta.toFixed(2)} />
            <MetricCard label="Natural ωn" value={sMetrics.omegaN.toFixed(2)} />
            <MetricCard label="Overshoot" value={`${sMetrics.overshootPct.toFixed(1)}%`} />
            <MetricCard label="2% Settling" value={sMetrics.settlingTime !== null ? `${sMetrics.settlingTime.toFixed(1)}s` : '∞'} />
          </>
        ) : (
          <>
            <MetricCard label="Re(z)" value={zMetrics.realPart.toFixed(2)} />
            <MetricCard label="Im(z)" value={`±${zMetrics.imagPart.toFixed(2)}`} />
            <MetricCard label="Radius |z|" value={zMetrics.radius.toFixed(2)} />
            <MetricCard
              label="Region"
              value={zMetrics.stability === 'stable' ? '|z| < 1' : zMetrics.stability === 'marginal' ? '|z| = 1' : '|z| > 1'}
            />
          </>
        )}
      </div>

      {spec?.focusCaption && (
        <p className="text-xs text-ink-secondary leading-relaxed">{spec.focusCaption}</p>
      )}
    </div>
  );
});

export default PoleZeroStepLab;
