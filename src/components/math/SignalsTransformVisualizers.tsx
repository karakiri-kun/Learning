import { useState } from 'react';

export { DftFftVisualizer } from './SignalsDftVisualizer';

export function FourierFilterVisualizer() {
  const [wave, setWave] = useState<'square' | 'triangle'>('square');
  const [harmonics, setHarmonics] = useState(7);
  const [omegaRatio, setOmegaRatio] = useState(1.0); // ω₀ / ω_c

  const W = 360;
  const H_ROW = 74;
  const xMap = (u: number) => 18 + u * (W - 36);
  const yMap = (v: number) => H_ROW / 2 - v * 28;

  const rawPts: string[] = [];
  const filteredPts: string[] = [];
  let maxRaw = 0;

  for (let i = 0; i <= 160; i++) {
    const u = i / 160; // t / T ∈ [0, 1]
    const theta = 2 * Math.PI * u;
    let raw = 0;
    let filt = 0;
    for (let k = 1; k <= harmonics; k += 2) {
      const wRC = k * omegaRatio;
      const gain = 1 / Math.sqrt(1 + wRC * wRC);
      const phase = -Math.atan(wRC);
      if (wave === 'square') {
        const amp = 2 / (Math.PI * k);
        raw += amp * Math.sin(k * theta);
        filt += amp * gain * Math.sin(k * theta + phase);
      } else {
        const amp = 4 / (Math.PI * Math.PI * k * k);
        raw += amp * Math.cos(k * theta);
        filt += amp * gain * Math.cos(k * theta + phase);
      }
    }
    if (Math.abs(raw) > maxRaw) maxRaw = Math.abs(raw);
    rawPts.push(`${i === 0 ? 'M' : 'L'}${xMap(u).toFixed(1)},${yMap(raw).toFixed(1)}`);
    filteredPts.push(`${i === 0 ? 'M' : 'L'}${xMap(u).toFixed(1)},${yMap(filt).toFixed(1)}`);
  }

  const h1Mag = 1 / Math.sqrt(1 + omegaRatio * omegaRatio);
  const h1Db = 20 * Math.log10(h1Mag);
  const h1PhaseDeg = (-Math.atan(omegaRatio) * 180) / Math.PI;
  const gibbsPct = wave === 'square' ? Math.max(0, ((maxRaw - 0.5) / 1.0) * 100) : 0;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div>
          <span className="text-xs font-semibold text-[#ECEEF2]">
            2-Track Fourier Harmonic Synthesis &amp; RC Low-Pass Filtering
          </span>
          <p className="text-[11px] text-[#9CA3AF]">
            Track 1 builds the periodic input from N odd harmonics (notice the ~9% Gibbs ears on square jumps). Track 2 passes each harmonic k·ω₀ through the RC filter H(jkω₀).
          </p>
        </div>
        <div className="flex gap-1">
          <button
            type="button"
            onClick={() => setWave('square')}
            className={`px-2 py-0.5 text-[11px] rounded border ${
              wave === 'square'
                ? 'bg-sky-500/20 border-sky-400/50 text-sky-200'
                : 'bg-[#111214] border-[#262A34] text-[#9CA3AF]'
            }`}
          >
            Square (1/k)
          </button>
          <button
            type="button"
            onClick={() => setWave('triangle')}
            className={`px-2 py-0.5 text-[11px] rounded border ${
              wave === 'triangle'
                ? 'bg-sky-500/20 border-sky-400/50 text-sky-200'
                : 'bg-[#111214] border-[#262A34] text-[#9CA3AF]'
            }`}
          >
            Triangle (1/k²)
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 text-xs text-[#C5CBD6]">
        <label className="p-2 rounded bg-[#111214] border border-[#262A34] space-y-1">
          <div className="flex justify-between font-mono tabular-nums">
            <span>Track 1 · Harmonics Summed N</span>
            <span className="text-sky-300 font-semibold">k = 1..{harmonics}</span>
          </div>
          <input
            type="range"
            min={1}
            max={25}
            step={2}
            value={harmonics}
            onChange={(e) => setHarmonics(Number(e.target.value))}
            className="w-full accent-sky-500"
          />
        </label>
        <label className="p-2 rounded bg-[#111214] border border-[#262A34] space-y-1">
          <div className="flex justify-between font-mono tabular-nums">
            <span>Track 2 · RC Cutoff Ratio ω₀ / ω<sub>c</sub></span>
            <span className="text-emerald-300 font-semibold">{omegaRatio.toFixed(1)}×</span>
          </div>
          <input
            type="range"
            min={0.2}
            max={5.0}
            step={0.2}
            value={omegaRatio}
            onChange={(e) => setOmegaRatio(Number(e.target.value))}
            className="w-full accent-emerald-500"
          />
        </label>
      </div>

      <div className="space-y-2">
        <div className="rounded-lg bg-[#111214] border border-[#262A34] p-2.5 space-y-1">
          <div className="flex items-center justify-between text-[11px] font-mono">
            <span className="text-sky-300 font-semibold">
              TRACK 1 · Raw {harmonics}-Harmonic Input x<sub>N</sub>(t)
            </span>
            <span className="text-amber-300">
              {wave === 'square' ? `Gibbs jump overshoot: ~${gibbsPct.toFixed(1)}%` : 'Continuous triangle (0% Gibbs)'}
            </span>
          </div>
          <svg
            viewBox={`0 0 ${W} ${H_ROW}`}
            className="w-full h-18 rounded bg-[#0B0C0E] border border-white/[0.05]"
            role="img"
            aria-label="Track 1 Fourier series partial sum input waveform"
          >
            <line x1={18} y1={H_ROW / 2} x2={W - 18} y2={H_ROW / 2} stroke="#374151" strokeWidth="1" />
            <path d={rawPts.join(' ')} fill="none" stroke="#38BDF8" strokeWidth="1.9" />
          </svg>
        </div>

        <div className="rounded-lg bg-[#111214] border border-[#262A34] p-2.5 space-y-1">
          <div className="flex items-center justify-between text-[11px] font-mono">
            <span className="text-emerald-300 font-semibold">
              TRACK 2 · RC Low-Pass Output y(t) (High Harmonics Smoothed Out)
            </span>
            <span className="text-[#9CA3AF]">
              1st harmonic gain |H(jω₀)| = {h1Mag.toFixed(2)} ({h1Db.toFixed(1)} dB)
            </span>
          </div>
          <svg
            viewBox={`0 0 ${W} ${H_ROW}`}
            className="w-full h-18 rounded bg-[#0B0C0E] border border-white/[0.05]"
            role="img"
            aria-label="Track 2 RC low-pass filtered output waveform"
          >
            <line x1={18} y1={H_ROW / 2} x2={W - 18} y2={H_ROW / 2} stroke="#374151" strokeWidth="1" />
            <path d={rawPts.join(' ')} fill="none" stroke="#475569" strokeWidth="1.1" strokeDasharray="3 3" />
            <path d={filteredPts.join(' ')} fill="none" stroke="#34D399" strokeWidth="2.1" />
          </svg>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2 font-mono tabular-nums text-[11px]">
        <div className="p-2 rounded bg-[#111214] border border-[#262A34]">
          <div className="text-[11px] text-[var(--text-muted)]">Fundamental |H(jω₀)|</div>
          <div className="text-emerald-300">{h1Mag.toFixed(3)} ({h1Db.toFixed(1)} dB)</div>
        </div>
        <div className="p-2 rounded bg-[#111214] border border-[#262A34]">
          <div className="text-[11px] text-[var(--text-muted)]">Phase Lag ∠H(jω₀)</div>
          <div className="text-sky-300">{h1PhaseDeg.toFixed(1)}°</div>
        </div>
        <div className="p-2 rounded bg-[#111214] border border-[#262A34]">
          <div className="text-[11px] text-[var(--text-muted)]">Gibbs Overshoot</div>
          <div className="text-amber-300">
            {wave === 'square' ? `~${gibbsPct.toFixed(1)}%` : '0% (smooth)'}
          </div>
        </div>
      </div>
    </div>
  );
}
