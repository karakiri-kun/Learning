import { useState } from 'react';
import { aliasedFrequency } from '../../utils/math/mathFunctions';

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

export function AdcSamplingVisualizer() {
  const [tab, setTab] = useState<'time' | 'replicas'>('time');
  const [fsRatio, setFsRatio] = useState(2.4);
  const [bits, setBits] = useState(3);
  const [toneHz, setToneHz] = useState(700);
  const [sampleHz, setSampleHz] = useState(1000);

  const levels = Math.pow(2, bits);
  const vFs = 8; // ±4 V bipolar input
  const qStep = vFs / levels;
  const maxErr = qStep / 2;
  const sqnrDb = 6.02 * bits + 1.76;
  const aliased = fsRatio < 2.0;

  const nyquistHz = sampleHz / 2;
  const foldedHz = aliasedFrequency(toneHz, sampleHz);
  const isReplicaAliased = toneHz > nyquistHz;
  const replicaMaxAxis = 2600;
  const freqToX = (f: number) => 160 + (f / replicaMaxAxis) * 144;
  const replicaLines: Array<{ f: number; isBase: boolean; inBand: boolean }> = [];
  for (let k = -2; k <= 2; k++) {
    for (const sign of [-1, 1] as const) {
      const f = k * sampleHz + sign * toneHz;
      if (Math.abs(f) <= replicaMaxAxis) {
        replicaLines.push({
          f,
          isBase: k === 0,
          inBand: Math.abs(f) <= nyquistHz + 1e-6,
        });
      }
    }
  }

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
    <div data-testid="adc-sampling-visualizer" className="space-y-3">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <span className="text-[11px] font-medium text-[#C5CBD6]">
          {tab === 'time' ? 'Time-Domain Sampling & Quantization' : 'Spectral Replica Folding (k·fₛ ± f₀)'}
        </span>
        <div className="flex gap-1">
          <button
            type="button"
            data-testid="adc-tab-time"
            onClick={() => setTab('time')}
            className={`px-2 py-0.5 text-[11px] rounded border transition-colors ${
              tab === 'time'
                ? 'bg-sky-500/20 border-sky-400/50 text-sky-200'
                : 'bg-[#111214] border-[#262A34] text-[#9CA3AF]'
            }`}
          >
            Time &amp; ADC
          </button>
          <button
            type="button"
            data-testid="adc-tab-replicas"
            onClick={() => setTab('replicas')}
            className={`px-2 py-0.5 text-[11px] rounded border transition-colors ${
              tab === 'replicas'
                ? 'bg-amber-500/20 border-amber-400/50 text-amber-200'
                : 'bg-[#111214] border-[#262A34] text-[#9CA3AF]'
            }`}
          >
            Spectral Replicas
          </button>
        </div>
      </div>

      {tab === 'replicas' ? (
        <>
          <div className="grid grid-cols-2 gap-3 text-xs text-[#C5CBD6]">
            <label className="space-y-1">
              <div className="flex justify-between font-mono tabular-nums">
                <span>Tone f₀</span>
                <span className="text-sky-300">{toneHz} Hz</span>
              </div>
              <input
                type="range"
                min={100}
                max={2200}
                step={50}
                value={toneHz}
                onChange={(e) => setToneHz(Number(e.target.value))}
                className="w-full accent-sky-500"
              />
            </label>
            <label className="space-y-1">
              <div className="flex justify-between font-mono tabular-nums">
                <span>Sample Rate fₛ</span>
                <span className={isReplicaAliased ? 'text-amber-300' : 'text-emerald-300'}>{sampleHz} Hz</span>
              </div>
              <input
                type="range"
                min={600}
                max={2600}
                step={100}
                value={sampleHz}
                onChange={(e) => setSampleHz(Number(e.target.value))}
                className="w-full accent-amber-500"
              />
            </label>
          </div>

          <svg viewBox="0 0 320 124" className="w-full h-32 rounded bg-[#111214] border border-[#262A34]" role="img" aria-label="Spectral replica folding across Nyquist baseband window">
            {/* Baseband LPF window [-fs/2, +fs/2] */}
            <rect
              x={freqToX(-nyquistHz)}
              y={14}
              width={Math.max(4, freqToX(nyquistHz) - freqToX(-nyquistHz))}
              height={84}
              fill={isReplicaAliased ? 'rgba(251,191,36,0.10)' : 'rgba(52,211,153,0.10)'}
              stroke={isReplicaAliased ? '#FBBF24' : '#34D399'}
              strokeDasharray="3 2"
            />
            <line x1={12} y1={98} x2={308} y2={98} stroke="#374151" strokeWidth="1" />
            <line x1={160} y1={14} x2={160} y2={98} stroke="#4B5563" strokeWidth="1" />
            {replicaLines.map((rl, idx) => {
              const x = freqToX(rl.f);
              const color = rl.isBase ? '#38BDF8' : rl.inBand ? '#FBBF24' : '#8B5CF6';
              const topY = rl.isBase ? 26 : rl.inBand ? 32 : 44;
              return (
                <g key={idx}>
                  <line x1={x} y1={98} x2={x} y2={topY} stroke={color} strokeWidth={rl.inBand ? 2.4 : 1.5} />
                  <circle cx={x} cy={topY} r={rl.inBand ? 3.2 : 2.2} fill={color} />
                </g>
              );
            })}
            <text x={freqToX(-nyquistHz)} y={114} textAnchor="middle" className="fill-[#9CA3AF] text-[9px] font-mono">−fₛ/2</text>
            <text x={160} y={114} textAnchor="middle" className="fill-[#9CA3AF] text-[9px] font-mono">0</text>
            <text x={freqToX(nyquistHz)} y={114} textAnchor="middle" className="fill-[#9CA3AF] text-[9px] font-mono">+fₛ/2</text>
          </svg>

          <div className="grid grid-cols-3 gap-2 font-mono tabular-nums text-[11px]">
            <div className="p-2 rounded bg-[#111214] border border-[#262A34]">
              <div className="text-[10px] text-[var(--text-muted)]">Nyquist fₛ/2</div>
              <div className="text-[#ECEEF2]">{nyquistHz.toFixed(0)} Hz</div>
            </div>
            <div className="p-2 rounded bg-[#111214] border border-[#262A34]">
              <div className="text-[10px] text-[var(--text-muted)]">Folded f_alias</div>
              <div className={isReplicaAliased ? 'text-amber-300 font-semibold' : 'text-emerald-300 font-semibold'}>
                {foldedHz.toFixed(0)} Hz
              </div>
            </div>
            <div className="p-2 rounded bg-[#111214] border border-[#262A34]">
              <div className="text-[10px] text-[var(--text-muted)]">Replica Status</div>
              <div className={isReplicaAliased ? 'text-amber-300 font-semibold' : 'text-emerald-300 font-semibold'}>
                {isReplicaAliased ? 'Aliased!' : 'Clean'}
              </div>
            </div>
          </div>
        </>
      ) : (
        <>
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
        </>
      )}
    </div>
  );
}

