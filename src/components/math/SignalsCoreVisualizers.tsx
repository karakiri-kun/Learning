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
  const [rocMode, setRocMode] = useState<'causal' | 'anticausal'>('causal');
  const [showZero, setShowZero] = useState(true);

  const omega = (angleDeg * Math.PI) / 180;
  const isReal = angleDeg === 0 || angleDeg === 180;
  const px = radius * Math.cos(omega);
  const py = radius * Math.sin(omega);
  const marginal = Math.abs(radius - 1) <= 0.015;
  const stable = rocMode === 'causal' ? radius < 0.999 : radius > 1.001;

  const stems = Array.from({ length: 12 }, (_, idx) => {
    const n = rocMode === 'causal' ? idx : idx - 11;
    const raw = isReal
      ? Math.pow(angleDeg === 180 ? -radius : radius, n)
      : Math.pow(radius, n) * Math.cos(omega * n);
    const val = rocMode === 'causal' ? raw : -raw;
    return { n, val };
  });
  const maxAbs = Math.max(1.2, ...stems.map((s) => Math.abs(s.val)));

  const cx = 64;
  const cy = 62;
  const maxPlaneR = Math.max(1.35, radius + 0.18);
  const unitR = 48 / maxPlaneR;
  const poleX = cx + px * unitR;
  const poleY = cy - py * unitR;
  const conjY = cy + py * unitR;
  const poleColor = stable ? '#38BDF8' : marginal ? '#FBBF24' : '#FB7185';
  const rocRadiusPx = radius * unitR;

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <div className="flex flex-wrap gap-1">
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
        <div className="flex gap-1">
          <button
            type="button"
            onClick={() => setRocMode(rocMode === 'causal' ? 'anticausal' : 'causal')}
            className="px-2 py-0.5 text-[10px] font-mono rounded border bg-sky-500/15 border-sky-400/40 text-sky-200"
          >
            {rocMode === 'causal' ? 'Causal |z|>|p|' : 'Anti |z|<|p|'}
          </button>
          <button
            type="button"
            onClick={() => setShowZero((v) => !v)}
            className={`px-2 py-0.5 text-[10px] font-mono rounded border ${
              showZero ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-200' : 'bg-[#111214] border-[#262A34] text-[#9CA3AF]'
            }`}
          >
            Zero ○
          </button>
        </div>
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
        <svg viewBox="0 0 128 124" className="w-full h-32 rounded bg-[#111214] border border-[#262A34]" role="img" aria-label="z-plane unit circle with poles, optional zero, and ROC shading">
          {rocMode === 'anticausal' ? (
            <circle cx={cx} cy={cy} r={rocRadiusPx} fill={stable ? 'rgba(16,185,129,0.14)' : 'rgba(251,113,133,0.12)'} />
          ) : (
            <>
              <rect x={0} y={0} width={128} height={124} fill={stable ? 'rgba(16,185,129,0.11)' : 'rgba(251,113,133,0.1)'} />
              <circle cx={cx} cy={cy} r={rocRadiusPx} fill="#111214" />
            </>
          )}
          <line x1={10} y1={cy} x2={118} y2={cy} stroke="#374151" strokeWidth="1" />
          <line x1={cx} y1={10} x2={cx} y2={114} stroke="#374151" strokeWidth="1" />
          <circle cx={cx} cy={cy} r={unitR} fill="none" stroke="#34D399" strokeWidth="1.2" strokeDasharray="3 2" />
          <circle cx={cx} cy={cy} r={rocRadiusPx} fill="none" stroke="#38BDF8" strokeWidth="0.9" strokeDasharray="2 2" />
          {showZero && <circle cx={cx} cy={cy} r={3.2} fill="#111214" stroke="#E5E7EB" strokeWidth="1.6" />}
          <g stroke={poleColor} strokeWidth="2" strokeLinecap="round">
            <line x1={poleX - 3.5} y1={poleY - 3.5} x2={poleX + 3.5} y2={poleY + 3.5} />
            <line x1={poleX - 3.5} y1={poleY + 3.5} x2={poleX + 3.5} y2={poleY - 3.5} />
            {!isReal && (
              <>
                <line x1={poleX - 3.5} y1={conjY - 3.5} x2={poleX + 3.5} y2={conjY + 3.5} />
                <line x1={poleX - 3.5} y1={conjY + 3.5} x2={poleX + 3.5} y2={conjY - 3.5} />
              </>
            )}
          </g>
          <text x={8} y={13} className="fill-[#8B92A0] text-[9px] font-mono">z-plane (× pole)</text>
        </svg>

        <svg viewBox="0 0 220 124" className="w-full h-32 rounded bg-[#111214] border border-[#262A34]" role="img" aria-label="Discrete-time impulse response h[n] stem plot">
          <line x1={14} y1={62} x2={208} y2={62} stroke="#374151" strokeWidth="1" />
          {stems.map(({ n, val }, idx) => {
            const sx = 22 + idx * 16.5;
            const sy = 62 - (val / maxAbs) * 46;
            return (
              <g key={n}>
                <line x1={sx} y1={62} x2={sx} y2={sy} stroke={poleColor} strokeWidth="1.8" />
                <circle cx={sx} cy={sy} r={2.6} fill={poleColor} />
              </g>
            );
          })}
          <text x={14} y={14} className="fill-[#8B92A0] text-[9.5px] font-mono">
            h[n] ({rocMode === 'causal' ? 'n = 0..11' : 'n = −11..0'})
          </text>
        </svg>
      </div>

      <div className="flex items-center justify-between text-[11px] font-mono tabular-nums px-2.5 py-1.5 rounded bg-[#111214] border border-[#262A34]">
        <span className="text-[#9CA3AF]">
          ROC: |z| {rocMode === 'causal' ? '>' : '<'} {radius.toFixed(2)}
        </span>
        <span className={stable ? 'text-emerald-300' : marginal ? 'text-amber-300' : 'text-rose-300'}>
          {stable ? 'BIBO Stable (|z|=1 ∈ ROC)' : marginal ? 'Marginally Stable (|z|=1)' : 'Unstable (diverges)'}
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
  const sqnrDb = 6.02 * bits + 1.76;
  const aliased = fsRatio < 2.0;

  const quantize = (v: number) => {
    const idx = Math.max(0, Math.min(levels - 1, Math.floor((v + 4) / qStep)));
    return -4 + (idx + 0.5) * qStep;
  };

  const W = 320;
  const H = 124;
  const xMap = (t: number) => 18 + (t / 2) * (W - 36);
  const yMap = (v: number) => H / 2 - (v / 4.4) * (H / 2 - 14);

  const analogPts: string[] = [];
  const aliasPts: string[] = [];
  const aliasFreq = Math.abs(1 - fsRatio);
  for (let i = 0; i <= 120; i++) {
    const t = (i / 120) * 2;
    const v = 3.5 * Math.cos(2 * Math.PI * t);
    analogPts.push(`${i === 0 ? 'M' : 'L'}${xMap(t).toFixed(1)},${yMap(v).toFixed(1)}`);
    if (aliased) {
      const va = 3.5 * Math.cos(2 * Math.PI * aliasFreq * t);
      aliasPts.push(`${i === 0 ? 'M' : 'L'}${xMap(t).toFixed(1)},${yMap(va).toFixed(1)}`);
    }
  }

  const ts = 1 / fsRatio;
  const samplePoints: Array<{ t: number; v: number; vq: number }> = [];
  for (let t = 0; t <= 2.001; t += ts) {
    const v = 3.5 * Math.cos(2 * Math.PI * t);
    samplePoints.push({ t, v, vq: quantize(v) });
  }

  const stairPts: string[] = [];
  samplePoints.forEach((pt, idx) => {
    const x0 = xMap(pt.t);
    const yq = yMap(pt.vq);
    const x1 = idx < samplePoints.length - 1 ? xMap(samplePoints[idx + 1].t) : xMap(2);
    stairPts.push(`${idx === 0 ? 'M' : 'L'}${x0.toFixed(1)},${yq.toFixed(1)} L${x1.toFixed(1)},${yq.toFixed(1)}`);
  });

  const gridStride = levels <= 8 ? 1 : levels <= 16 ? 2 : levels <= 32 ? 4 : 8;
  const qGridLines: number[] = [];
  for (let i = 0; i < levels; i += gridStride) {
    qGridLines.push(-4 + (i + 0.5) * qStep);
  }

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3 text-xs text-[#C5CBD6]">
        <label className="space-y-1">
          <div className="flex justify-between font-mono tabular-nums">
            <span>Ratio Fₛ / fₘₐₓ</span>
            <span className={aliased ? 'text-amber-300' : 'text-emerald-300'}>{fsRatio.toFixed(1)}×</span>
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

      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-32 rounded bg-[#111214] border border-[#262A34]" role="img" aria-label="ADC sampling, quantization staircase, and Nyquist aliasing waveform plot">
        {qGridLines.map((lvl) => (
          <line key={lvl} x1={18} y1={yMap(lvl)} x2={W - 18} y2={yMap(lvl)} stroke="#1F2937" strokeWidth="0.8" />
        ))}
        <line x1={18} y1={H / 2} x2={W - 18} y2={H / 2} stroke="#374151" strokeWidth="1" />
        <path d={analogPts.join(' ')} fill="none" stroke="#6B7280" strokeWidth="1.4" />
        <path d={stairPts.join(' ')} fill="none" stroke="#34D399" strokeWidth="1.7" />
        {aliased && <path d={aliasPts.join(' ')} fill="none" stroke="#FBBF24" strokeWidth="1.8" strokeDasharray="4 3" />}
        {samplePoints.map((pt, idx) => (
          <g key={idx}>
            <line x1={xMap(pt.t)} y1={yMap(pt.v)} x2={xMap(pt.t)} y2={yMap(pt.vq)} stroke="#FB7185" strokeWidth="1.4" />
            <circle cx={xMap(pt.t)} cy={yMap(pt.vq)} r={2.6} fill="#38BDF8" />
          </g>
        ))}
      </svg>

      <div className="grid grid-cols-3 gap-2 font-mono tabular-nums text-[11px]">
        <div className="p-2 rounded bg-[#111214] border border-[#262A34]">
          <div className="text-[10px] text-[var(--text-muted)]">Nyquist Check</div>
          <div className={aliased ? 'text-amber-300 font-semibold' : 'text-emerald-300 font-semibold'}>
            {aliased ? 'Aliasing!' : 'No Aliasing'}
          </div>
        </div>
        <div className="p-2 rounded bg-[#111214] border border-[#262A34]">
          <div className="text-[10px] text-[var(--text-muted)]">Step q / Max Err</div>
          <div className="text-[#ECEEF2]">{qStep.toFixed(2)}V / ±{maxErr.toFixed(2)}V</div>
        </div>
        <div className="p-2 rounded bg-[#111214] border border-[#262A34]">
          <div className="text-[10px] text-[var(--text-muted)]">Ideal SQNR</div>
          <div className="text-emerald-300 font-semibold">{sqnrDb.toFixed(1)} dB</div>
        </div>
      </div>
    </div>
  );
}

