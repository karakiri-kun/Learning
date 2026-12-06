import { useState } from 'react';

function baseTriPulse(t: number): number {
  if (t < 0 || t > 2) return 0;
  if (t <= 1) return t;
  return 2 - t;
}

export function SignalOpsVisualizer() {
  const [mode, setMode] = useState<'transform' | 'evenodd'>('transform');
  const [scaleA, setScaleA] = useState(2);
  const [shiftB, setShiftB] = useState(1);

  const tMin = -3;
  const tMax = 3;
  const samples = 121;
  const W = 320;
  const H = 124;
  const xMap = (t: number) => 20 + ((t - tMin) / (tMax - tMin)) * (W - 40);
  const yMap = (v: number) => H - 22 - v * 78;

  const buildPath = (fn: (t: number) => number) => {
    const pts: string[] = [];
    for (let i = 0; i < samples; i++) {
      const t = tMin + (i / (samples - 1)) * (tMax - tMin);
      pts.push(`${i === 0 ? 'M' : 'L'}${xMap(t).toFixed(1)},${yMap(fn(t)).toFixed(1)}`);
    }
    return pts.join(' ');
  };

  const origPath = buildPath(baseTriPulse);
  const transPath = buildPath((t) => baseTriPulse(scaleA * t - shiftB));
  const evenPath = buildPath((t) => 0.5 * (baseTriPulse(t) + baseTriPulse(-t)));
  const oddPath = buildPath((t) => 0.5 * (baseTriPulse(t) - baseTriPulse(-t)));

  const startT = shiftB / scaleA;
  const peakT = (1 + shiftB) / scaleA;
  const endT = (2 + shiftB) / scaleA;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-medium text-[#C5CBD6]">
          {mode === 'transform' ? 'Precedence Rule: y(t) = x(at − b)' : 'Even & Odd Decomposition'}
        </span>
        <div className="flex gap-1">
          <button
            type="button"
            onClick={() => setMode('transform')}
            className={`px-2 py-0.5 text-[11px] rounded border transition-colors ${
              mode === 'transform'
                ? 'bg-sky-500/20 border-sky-400/50 text-sky-200'
                : 'bg-[#111214] border-[#262A34] text-[#9CA3AF]'
            }`}
          >
            Shift &amp; Scale
          </button>
          <button
            type="button"
            onClick={() => setMode('evenodd')}
            className={`px-2 py-0.5 text-[11px] rounded border transition-colors ${
              mode === 'evenodd'
                ? 'bg-sky-500/20 border-sky-400/50 text-sky-200'
                : 'bg-[#111214] border-[#262A34] text-[#9CA3AF]'
            }`}
          >
            Even / Odd
          </button>
        </div>
      </div>

      {mode === 'transform' && (
        <div className="grid grid-cols-2 gap-3 text-xs text-[#C5CBD6]">
          <label className="space-y-1">
            <div className="flex justify-between font-mono tabular-nums">
              <span>Scale a</span>
              <span className="text-sky-300">{scaleA.toFixed(1)}</span>
            </div>
            <input
              type="range"
              min={0.5}
              max={2.5}
              step={0.5}
              value={scaleA}
              onChange={(e) => setScaleA(Number(e.target.value))}
              className="w-full accent-sky-500"
            />
          </label>
          <label className="space-y-1">
            <div className="flex justify-between font-mono tabular-nums">
              <span>Shift b</span>
              <span className="text-amber-300">{shiftB >= 0 ? `+${shiftB.toFixed(1)}` : shiftB.toFixed(1)}</span>
            </div>
            <input
              type="range"
              min={-2}
              max={2}
              step={0.5}
              value={shiftB}
              onChange={(e) => setShiftB(Number(e.target.value))}
              className="w-full accent-amber-500"
            />
          </label>
        </div>
      )}

      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full h-32 rounded bg-[#111214] border border-[#262A34]"
        role="img"
        aria-label="Signal transformation and even-odd decomposition waveform plot"
      >
        <line x1={20} y1={yMap(0)} x2={W - 20} y2={yMap(0)} stroke="#374151" strokeWidth="1" />
        <line x1={xMap(0)} y1={12} x2={xMap(0)} y2={H - 12} stroke="#374151" strokeWidth="1" />
        {[-2, -1, 0, 1, 2].map((tick) => (
          <text
            key={tick}
            x={xMap(tick)}
            y={H - 6}
            textAnchor="middle"
            className="fill-[#6B7280] text-[10px] font-mono"
          >
            {tick}
          </text>
        ))}
        <path d={origPath} fill="none" stroke="#6B7280" strokeWidth="1.5" strokeDasharray="4 3" />
        {mode === 'transform' ? (
          <path d={transPath} fill="none" stroke="#38BDF8" strokeWidth="2.2" />
        ) : (
          <>
            <path d={evenPath} fill="none" stroke="#34D399" strokeWidth="2" />
            <path d={oddPath} fill="none" stroke="#FBBF24" strokeWidth="1.8" />
          </>
        )}
      </svg>

      {mode === 'transform' ? (
        <div className="grid grid-cols-3 gap-2 font-mono tabular-nums text-[11px]">
          <div className="p-2 rounded bg-[#111214] border border-[#262A34]">
            <div className="text-[11px] text-[var(--text-muted)]">Support</div>
            <div className="text-sky-300">[{startT.toFixed(2)}, {endT.toFixed(2)}]</div>
          </div>
          <div className="p-2 rounded bg-[#111214] border border-[#262A34]">
            <div className="text-[11px] text-[var(--text-muted)]">Peak at t</div>
            <div className="text-amber-300">{peakT.toFixed(2)}</div>
          </div>
          <div className="p-2 rounded bg-[#111214] border border-[#262A34]">
            <div className="text-[11px] text-[var(--text-muted)]">Order</div>
            <div className="text-[#ECEEF2]">Shift b → Scale a</div>
          </div>
        </div>
      ) : (
        <p className="text-[11px] text-[#9CA3AF]">
          Dashed gray: <span className="font-mono text-[#ECEEF2]">x(t)</span> · Emerald:{' '}
          <span className="font-mono text-emerald-300">xₑ(t)</span> (symmetric) · Amber:{' '}
          <span className="font-mono text-amber-300">xₒ(t)</span> (anti-symmetric, xₒ(0) = 0).
        </p>
      )}
    </div>
  );
}

export function PoleZeroModesVisualizer() {
  const [radius, setRadius] = useState(0.8);
  const [angleDeg, setAngleDeg] = useState(60);

  const omega = (angleDeg * Math.PI) / 180;
  const isReal = angleDeg === 0 || angleDeg === 180;
  const px = radius * Math.cos(omega);
  const py = radius * Math.sin(omega);
  const stable = radius < 0.999;
  const marginal = Math.abs(radius - 1) <= 0.015;

  const stems = Array.from({ length: 12 }, (_, n) => {
    const val = isReal
      ? Math.pow(angleDeg === 180 ? -radius : radius, n)
      : Math.pow(radius, n) * Math.cos(omega * n);
    return { n, val };
  });
  const maxAbs = Math.max(1.2, ...stems.map((s) => Math.abs(s.val)));

  const cx = 64;
  const cy = 62;
  const unitR = 38;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-1.5">
        {[
          { label: 'Decay 0.7', r: 0.7, a: 0 },
          { label: 'Alt −0.8', r: 0.8, a: 180 },
          { label: 'Osc π/3', r: 0.85, a: 60 },
          { label: 'Fibonacci φ', r: 1.62, a: 0 },
        ].map((preset) => (
          <button
            key={preset.label}
            type="button"
            onClick={() => {
              setRadius(preset.r);
              setAngleDeg(preset.a);
            }}
            className="px-2 py-0.5 text-[11px] font-mono rounded bg-[#111214] border border-[#262A34] text-[#C5CBD6] hover:border-sky-400/50 hover:text-sky-200 transition-colors"
          >
            {preset.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-3 text-xs text-[#C5CBD6]">
        <label className="space-y-1">
          <div className="flex justify-between font-mono tabular-nums">
            <span>Pole radius |p|</span>
            <span className={stable ? 'text-emerald-300' : marginal ? 'text-amber-300' : 'text-rose-300'}>
              {radius.toFixed(2)}
            </span>
          </div>
          <input
            type="range"
            min={0.3}
            max={1.65}
            step={0.05}
            value={radius}
            onChange={(e) => setRadius(Number(e.target.value))}
            className="w-full accent-sky-500"
          />
        </label>
        <label className="space-y-1">
          <div className="flex justify-between font-mono tabular-nums">
            <span>Pole angle Ω</span>
            <span className="text-sky-300">{angleDeg}°</span>
          </div>
          <input
            type="range"
            min={0}
            max={180}
            step={15}
            value={angleDeg}
            onChange={(e) => setAngleDeg(Number(e.target.value))}
            className="w-full accent-indigo-500"
          />
        </label>
      </div>

      <div className="grid grid-cols-[128px_1fr] gap-2">
        <svg
          viewBox="0 0 128 124"
          className="w-full h-32 rounded bg-[#111214] border border-[#262A34]"
          role="img"
          aria-label="z-plane unit circle with causal pole locations"
        >
          <line x1={12} y1={cy} x2={116} y2={cy} stroke="#374151" strokeWidth="1" />
          <line x1={cx} y1={10} x2={cx} y2={114} stroke="#374151" strokeWidth="1" />
          <circle
            cx={cx}
            cy={cy}
            r={unitR}
            fill="none"
            stroke="#34D399"
            strokeWidth="1.2"
            strokeDasharray="3 2"
          />
          <circle
            cx={cx + Math.max(-1.45, Math.min(1.45, px)) * unitR}
            cy={cy - Math.max(-1.45, Math.min(1.45, py)) * unitR}
            r={3.5}
            fill={stable ? '#38BDF8' : '#FB7185'}
          />
          {!isReal && (
            <circle
              cx={cx + Math.max(-1.45, Math.min(1.45, px)) * unitR}
              cy={cy + Math.max(-1.45, Math.min(1.45, py)) * unitR}
              r={3.5}
              fill={stable ? '#38BDF8' : '#FB7185'}
            />
          )}
          <text x={8} y={14} className="fill-[#8B92A0] text-[10px] font-mono">
            z-plane
          </text>
        </svg>

        <svg
          viewBox="0 0 220 124"
          className="w-full h-32 rounded bg-[#111214] border border-[#262A34]"
          role="img"
          aria-label="Discrete-time impulse response h[n] stem plot"
        >
          <line x1={14} y1={62} x2={208} y2={62} stroke="#374151" strokeWidth="1" />
          {stems.map(({ n, val }) => {
            const sx = 22 + n * 16.5;
            const sy = 62 - (val / maxAbs) * 46;
            const color = stable ? '#38BDF8' : marginal ? '#FBBF24' : '#FB7185';
            return (
              <g key={n}>
                <line x1={sx} y1={62} x2={sx} y2={sy} stroke={color} strokeWidth="1.8" />
                <circle cx={sx} cy={sy} r={2.8} fill={color} />
              </g>
            );
          })}
          <text x={14} y={14} className="fill-[#8B92A0] text-[10px] font-mono">
            h[n] (n = 0..11)
          </text>
        </svg>
      </div>

      <div className="flex items-center justify-between text-[11px] font-mono tabular-nums px-2.5 py-1.5 rounded bg-[#111214] border border-[#262A34]">
        <span className="text-[#9CA3AF]">Causal ROC: |z| &gt; {radius.toFixed(2)}</span>
        <span className={stable ? 'text-emerald-300' : marginal ? 'text-amber-300' : 'text-rose-300'}>
          {stable ? 'BIBO Stable (inside |z|=1)' : marginal ? 'Marginally Stable (|z|=1)' : 'Unstable (diverges)'}
        </span>
      </div>
    </div>
  );
}

export function AdcSamplingVisualizer() {
  const [fsRatio, setFsRatio] = useState(2.4);
  const [bits, setBits] = useState(3);

  const levels = Math.pow(2, bits);
  const vFs = 8; // ±4 V bipolar input
  const qStep = vFs / levels;
  const maxErr = qStep / 2;
  const aliased = fsRatio < 2.0;

  const W = 320;
  const H = 120;
  const xMap = (t: number) => 18 + (t / 2) * (W - 36);
  const yMap = (v: number) => H / 2 - (v / 4.4) * (H / 2 - 14);

  const analogPts: string[] = [];
  const aliasPts: string[] = [];
  const aliasFreq = Math.abs(1 - fsRatio);
  for (let i = 0; i <= 120; i++) {
    const t = (i / 120) * 2;
    const v = 3.5 * Math.cos(2 * Math.PI * 1 * t);
    analogPts.push(`${i === 0 ? 'M' : 'L'}${xMap(t).toFixed(1)},${yMap(v).toFixed(1)}`);
    if (aliased) {
      const va = 3.5 * Math.cos(2 * Math.PI * aliasFreq * t);
      aliasPts.push(`${i === 0 ? 'M' : 'L'}${xMap(t).toFixed(1)},${yMap(va).toFixed(1)}`);
    }
  }

  const ts = 1 / fsRatio;
  const samplePoints: Array<{ t: number; v: number }> = [];
  for (let t = 0; t <= 2.001; t += ts) {
    samplePoints.push({ t, v: 3.5 * Math.cos(2 * Math.PI * t) });
  }

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3 text-xs text-[#C5CBD6]">
        <label className="space-y-1">
          <div className="flex justify-between font-mono tabular-nums">
            <span>Ratio Fₛ / fₘₐₓ</span>
            <span className={aliased ? 'text-amber-300' : 'text-emerald-300'}>
              {fsRatio.toFixed(1)}×
            </span>
          </div>
          <input
            type="range"
            min={1.2}
            max={4.0}
            step={0.2}
            value={fsRatio}
            onChange={(e) => setFsRatio(Number(e.target.value))}
            className="w-full accent-sky-500"
          />
        </label>
        <label className="space-y-1">
          <div className="flex justify-between font-mono tabular-nums">
            <span>ADC Bits (B)</span>
            <span className="text-sky-300">{bits}-bit ({levels} lvl)</span>
          </div>
          <input
            type="range"
            min={2}
            max={6}
            step={1}
            value={bits}
            onChange={(e) => setBits(Number(e.target.value))}
            className="w-full accent-emerald-500"
          />
        </label>
      </div>

      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full h-32 rounded bg-[#111214] border border-[#262A34]"
        role="img"
        aria-label="ADC sampling and Nyquist aliasing waveform plot"
      >
        <line x1={18} y1={H / 2} x2={W - 18} y2={H / 2} stroke="#374151" strokeWidth="1" />
        <path d={analogPts.join(' ')} fill="none" stroke="#6B7280" strokeWidth="1.5" />
        {aliased && (
          <path
            d={aliasPts.join(' ')}
            fill="none"
            stroke="#FBBF24"
            strokeWidth="2"
            strokeDasharray="4 3"
          />
        )}
        {samplePoints.map((pt, idx) => (
          <g key={idx}>
            <line
              x1={xMap(pt.t)}
              y1={H / 2}
              x2={xMap(pt.t)}
              y2={yMap(pt.v)}
              stroke="#38BDF8"
              strokeWidth="1.4"
            />
            <circle cx={xMap(pt.t)} cy={yMap(pt.v)} r={2.8} fill="#38BDF8" />
          </g>
        ))}
      </svg>

      <div className="grid grid-cols-3 gap-2 font-mono tabular-nums text-[11px]">
        <div className="p-2 rounded bg-[#111214] border border-[#262A34]">
          <div className="text-[11px] text-[var(--text-muted)]">Nyquist Check</div>
          <div className={aliased ? 'text-amber-300 font-semibold' : 'text-emerald-300 font-semibold'}>
            {aliased ? 'Aliasing!' : 'No Aliasing'}
          </div>
        </div>
        <div className="p-2 rounded bg-[#111214] border border-[#262A34]">
          <div className="text-[11px] text-[var(--text-muted)]">Step q (±4V)</div>
          <div className="text-[#ECEEF2]">{qStep.toFixed(3)} V</div>
        </div>
        <div className="p-2 rounded bg-[#111214] border border-[#262A34]">
          <div className="text-[11px] text-[var(--text-muted)]">Max Err q/2</div>
          <div className="text-sky-300">±{maxErr.toFixed(3)} V</div>
        </div>
      </div>
    </div>
  );
}
