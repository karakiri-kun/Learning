import { memo, useMemo, useState } from 'react';
import { Activity } from 'lucide-react';
import {
  evaluateAsymptoticBode,
  type BodeSketchParams,
  type LogBodeSample,
} from '../../utils/visualizers/bodeSketchMath';

const W = 380;
const H_MAG = 132;
const H_PHASE = 104;
const PAD_L = 36;
const PAD_R = 12;
const PLOT_W = W - PAD_L - PAD_R;

const logToX = (logOmega: number) => PAD_L + ((logOmega - -1) / 4) * PLOT_W;
const dbToY = (db: number) => {
  const clamped = Math.max(-60, Math.min(40, db));
  return 10 + ((40 - clamped) / 100) * (H_MAG - 26);
};
const degToY = (deg: number) => {
  const clamped = Math.max(-270, Math.min(90, deg));
  return 10 + ((90 - clamped) / 360) * (H_PHASE - 24);
};

function toPoints(samples: readonly LogBodeSample[], yFn: (s: LogBodeSample) => number): string {
  return samples.map((s) => `${logToX(s.logOmega).toFixed(1)},${yFn(s).toFixed(1)}`).join(' ');
}

const PRESETS: ReadonlyArray<{ label: string; params: BodeSketchParams }> = [
  {
    label: 'RC LPF (−20 dB/dec)',
    params: {
      gainDb: 0,
      originOrder: 0,
      hasRealPole: true,
      realPoleOmega: 10,
      hasRealZero: false,
      realZeroOmega: 1,
      hasSecondOrder: false,
      omegaN: 20,
      zeta: 0.25,
    },
  },
  {
    label: 'Lead Comp (Zero + Pole)',
    params: {
      gainDb: 0,
      originOrder: 0,
      hasRealPole: true,
      realPoleOmega: 100,
      hasRealZero: true,
      realZeroOmega: 10,
      hasSecondOrder: false,
      omegaN: 20,
      zeta: 0.5,
    },
  },
  {
    label: '2nd-Order RLC (ζ=0.25)',
    params: {
      gainDb: 0,
      originOrder: 0,
      hasRealPole: false,
      realPoleOmega: 10,
      hasRealZero: false,
      realZeroOmega: 1,
      hasSecondOrder: true,
      omegaN: 20,
      zeta: 0.25,
    },
  },
  {
    label: 'Integrator + Pole',
    params: {
      gainDb: 20,
      originOrder: -1,
      hasRealPole: true,
      realPoleOmega: 10,
      hasRealZero: false,
      realZeroOmega: 1,
      hasSecondOrder: false,
      omegaN: 20,
      zeta: 0.5,
    },
  },
];

export const AsymptoticBodeLab = memo(function AsymptoticBodeLab() {
  const [params, setParams] = useState<BodeSketchParams>(PRESETS[0].params);

  const analysis = useMemo(() => evaluateAsymptoticBode(params), [params]);

  const update = <K extends keyof BodeSketchParams>(key: K, value: BodeSketchParams[K]) => {
    setParams((prev) => ({ ...prev, [key]: value }));
  };

  const decades = [
    { log: -1, label: '0.1' },
    { log: 0, label: '1' },
    { log: 1, label: '10' },
    { log: 2, label: '100' },
    { log: 3, label: '1k' },
  ];

  return (
    <div
      data-testid="asymptotic-bode-lab"
      className="rounded-xl bg-[#10131C] border border-white/[0.08] p-4 space-y-3"
    >
      {/* Header + Presets */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <Activity className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
          <span className="text-xs font-semibold text-[#ECEEF2]">
            Log-Frequency Asymptotic Bode Sketcher
          </span>
          <span className="px-2 py-0.5 rounded-full text-[11px] font-mono bg-amber-500/15 text-amber-200 border border-amber-500/30">
            Roll-Off: {analysis.highFreqSlopeDbPerDec >= 0 ? '+' : ''}
            {analysis.highFreqSlopeDbPerDec} dB/dec
          </span>
        </div>
        <div className="flex items-center gap-1 flex-wrap">
          {PRESETS.map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => setParams(p.params)}
              className="px-2 py-0.5 rounded text-[11px] font-mono bg-white/[0.06] hover:bg-white/[0.12] text-ink-primary"
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      <p className="text-[11px] text-[#9CA3AF]">
        On a Bode plot, ω<sub>p</sub> and ω<sub>z</sub> are corner (break) frequencies (cutoff at −3 dB): each real pole bends the roll-off down −20 dB/dec (−90° phase), each real zero bends up +20 dB/dec (+90°), and underdamped 2nd-order poles (ζ &lt; 0.71) create a resonant peak near ω<sub>n</sub>.
      </p>

      {/* Live Readout Badges */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] font-mono">
        <div className="rounded-md bg-black/30 border border-white/[0.07] px-2.5 py-1.5">
          <div className="text-ink-muted">DC Gain K</div>
          <div className="text-white font-semibold">{params.gainDb >= 0 ? '+' : ''}{params.gainDb} dB</div>
        </div>
        <div className="rounded-md bg-black/30 border border-white/[0.07] px-2.5 py-1.5">
          <div className="text-ink-muted">−3 dB Cutoff</div>
          <div className="text-emerald-300 font-semibold">
            {analysis.cutoff3DbOmega !== null ? `${analysis.cutoff3DbOmega.toFixed(2)} rad/s` : 'N/A'}
          </div>
        </div>
        <div className="rounded-md bg-black/30 border border-white/[0.07] px-2.5 py-1.5">
          <div className="text-ink-muted">Phase @ −3 dB</div>
          <div className="text-violet-300 font-semibold">
            {analysis.phaseAtCutoffDeg !== null ? `${analysis.phaseAtCutoffDeg.toFixed(1)}°` : 'N/A'}
          </div>
        </div>
        <div className="rounded-md bg-black/30 border border-white/[0.07] px-2.5 py-1.5">
          <div className="text-ink-muted">Resonant Peak</div>
          <div className="text-amber-300 font-semibold">
            {analysis.resonantPeakDb !== null
              ? `+${analysis.resonantPeakDb.toFixed(1)} dB`
              : !params.hasSecondOrder
                ? 'N/A (1st-order)'
                : 'None (ζ≥0.71)'}
          </div>
        </div>
      </div>

      {/* Magnitude Plot (dB vs log10 omega) */}
      <div className="rounded-lg bg-black/30 border border-white/[0.07] p-2 space-y-1">
        <div className="flex items-center justify-between text-[11px] font-mono text-ink-muted">
          <span>Magnitude |H(jω)| (dB · log₁₀ ω)</span>
          <span className="flex items-center gap-3">
            <span className="text-amber-300">── Exact</span>
            <span className="text-sky-300">- - Asymptote</span>
          </span>
        </div>
        <svg viewBox={`0 0 ${W} ${H_MAG}`} className="w-full h-auto block">
          {[-60, -40, -20, 0, 20, 40].map((db) => (
            <g key={db}>
              <line
                x1={PAD_L}
                y1={dbToY(db)}
                x2={W - PAD_R}
                y2={dbToY(db)}
                stroke={db === 0 ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.07)'}
              />
              <text x={PAD_L - 4} y={dbToY(db) + 3} fill="#6b7280" fontSize={8} textAnchor="end" fontFamily="monospace">
                {db}
              </text>
            </g>
          ))}
          {decades.map((d) => (
            <g key={d.log}>
              <line x1={logToX(d.log)} y1={10} x2={logToX(d.log)} y2={H_MAG - 16} stroke="rgba(255,255,255,0.07)" />
              <text x={logToX(d.log)} y={H_MAG - 4} fill="#9ca3af" fontSize={8} textAnchor="middle" fontFamily="monospace">
                {d.label}
              </text>
            </g>
          ))}
          {analysis.cornerFrequencies.map((cf) => {
            const x = logToX(Math.log10(cf.omega));
            return (
              <line
                key={cf.label}
                x1={x}
                y1={10}
                x2={x}
                y2={H_MAG - 16}
                stroke={cf.kind === 'zero' ? 'rgba(56,189,248,0.45)' : 'rgba(244,63,94,0.45)'}
                strokeDasharray="2 2"
              />
            );
          })}
          <polyline
            fill="none"
            stroke="#38bdf8"
            strokeWidth={1.5}
            strokeDasharray="4 3"
            points={toPoints(analysis.samples, (s) => dbToY(s.asymMagDb))}
          />
          <polyline
            fill="none"
            stroke="#fbbf24"
            strokeWidth={2}
            points={toPoints(analysis.samples, (s) => dbToY(s.exactMagDb))}
          />
          {analysis.cutoff3DbOmega !== null && (
            <circle
              cx={logToX(Math.log10(analysis.cutoff3DbOmega))}
              cy={dbToY(params.gainDb - 3.01)}
              r={3.5}
              fill="#34d399"
              stroke="#0a0d14"
              strokeWidth={1.2}
            />
          )}
        </svg>
      </div>

      {/* Phase Plot (deg vs log10 omega) */}
      <div className="rounded-lg bg-black/30 border border-white/[0.07] p-2 space-y-1">
        <div className="flex items-center justify-between text-[11px] font-mono text-ink-muted">
          <span>Phase ∠H(jω) (deg · log₁₀ ω)</span>
          <span className="text-violet-300">── Exact · - - ±45°/dec Asymptote</span>
        </div>
        <svg viewBox={`0 0 ${W} ${H_PHASE}`} className="w-full h-auto block">
          {[90, 0, -90, -180, -270].map((deg) => (
            <g key={deg}>
              <line
                x1={PAD_L}
                y1={degToY(deg)}
                x2={W - PAD_R}
                y2={degToY(deg)}
                stroke={deg === 0 ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.07)'}
              />
              <text x={PAD_L - 4} y={degToY(deg) + 3} fill="#6b7280" fontSize={8} textAnchor="end" fontFamily="monospace">
                {deg}°
              </text>
            </g>
          ))}
          {decades.map((d) => (
            <line key={d.log} x1={logToX(d.log)} y1={10} x2={logToX(d.log)} y2={H_PHASE - 14} stroke="rgba(255,255,255,0.07)" />
          ))}
          <polyline
            fill="none"
            stroke="#38bdf8"
            strokeWidth={1.4}
            strokeDasharray="4 3"
            points={toPoints(analysis.samples, (s) => degToY(s.asymPhaseDeg))}
          />
          <polyline
            fill="none"
            stroke="#a78bfa"
            strokeWidth={2}
            points={toPoints(analysis.samples, (s) => degToY(s.exactPhaseDeg))}
          />
        </svg>
      </div>

      {/* Interactive Factor Controls */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-[11px] font-mono text-ink-secondary">
        <label className="flex items-center gap-2">
          <span className="w-20 shrink-0">Gain {params.gainDb} dB</span>
          <input
            type="range"
            min={-20}
            max={40}
            step={2}
            value={params.gainDb}
            onChange={(e) => update('gainDb', Number(e.target.value))}
            className="flex-1 accent-amber-400"
          />
        </label>

        <div className="flex items-center justify-between gap-2">
          <span className="text-ink-muted">Origin</span>
          <div className="inline-flex rounded bg-white/[0.04] border border-white/[0.08] p-0.5 text-[11px]">
            {(
              [
                [-1, '1/s (−20)'],
                [0, 'None'],
                [1, 's (+20)'],
              ] as const
            ).map(([ord, lbl]) => (
              <button
                key={ord}
                type="button"
                onClick={() => update('originOrder', ord)}
                className={`px-2 py-0.5 rounded ${
                  params.originOrder === ord ? 'bg-amber-500/20 text-amber-200 font-semibold' : 'text-ink-muted hover:text-white'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <label className="inline-flex items-center gap-1.5 w-36 shrink-0 cursor-pointer" title="Corner frequency where filter starts cutting high frequencies">
            <input
              type="checkbox"
              checked={params.hasRealPole}
              onChange={(e) => update('hasRealPole', e.target.checked)}
              className="accent-rose-400"
            />
            <span>Pole ωp={params.realPoleOmega} rad/s</span>
          </label>
          <input
            type="range"
            aria-label="Real pole corner frequency omega p in rad/s"
            disabled={!params.hasRealPole}
            min={-0.5}
            max={2.7}
            step={0.1}
            value={Math.log10(params.realPoleOmega)}
            onChange={(e) => update('realPoleOmega', Math.round(Math.pow(10, Number(e.target.value)) * 10) / 10)}
            className="flex-1 accent-rose-400 disabled:opacity-35"
          />
        </div>

        <div className="flex items-center gap-2">
          <label className="inline-flex items-center gap-1.5 w-36 shrink-0 cursor-pointer" title="Corner frequency where gain starts rising (+20 dB/dec)">
            <input
              type="checkbox"
              checked={params.hasRealZero}
              onChange={(e) => update('hasRealZero', e.target.checked)}
              className="accent-sky-400"
            />
            <span>Zero ωz={params.realZeroOmega} rad/s</span>
          </label>
          <input
            type="range"
            aria-label="Real zero corner frequency omega z in rad/s"
            disabled={!params.hasRealZero}
            min={-0.5}
            max={2.7}
            step={0.1}
            value={Math.log10(params.realZeroOmega)}
            onChange={(e) => update('realZeroOmega', Math.round(Math.pow(10, Number(e.target.value)) * 10) / 10)}
            className="flex-1 accent-sky-400 disabled:opacity-35"
          />
        </div>

        <div className="flex items-center gap-3 sm:col-span-2 flex-wrap">
          <label className="inline-flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={params.hasSecondOrder}
              onChange={(e) => update('hasSecondOrder', e.target.checked)}
              className="accent-violet-400"
            />
            <span>2nd-Order Filter</span>
          </label>
          {params.hasSecondOrder && (
            <>
              <label className="inline-flex items-center gap-1.5 text-violet-200">
                <span>Resonance ωn={params.omegaN}</span>
                <input
                  type="range"
                  aria-label="Natural frequency omega n"
                  min={0}
                  max={2.5}
                  step={0.1}
                  value={Math.log10(params.omegaN)}
                  onChange={(e) => update('omegaN', Math.round(Math.pow(10, Number(e.target.value)) * 10) / 10)}
                  className="w-20 accent-violet-400"
                />
              </label>
              <label className="inline-flex items-center gap-1.5 text-emerald-200" title="Low damping ζ creates a sharp resonant peak; ζ ≥ 1 has no overshoot">
                <span>Damping ζ={params.zeta.toFixed(2)}</span>
                <input
                  type="range"
                  aria-label="Damping ratio zeta"
                  min={0.08}
                  max={1.4}
                  step={0.02}
                  value={params.zeta}
                  onChange={(e) => update('zeta', Number(e.target.value))}
                  className="w-20 accent-emerald-400"
                />
              </label>
            </>
          )}
        </div>
      </div>
    </div>
  );
});
