import { useEffect, useState } from 'react';
import type { MathProblem } from '../../types/course';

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
            <span>Track 2 · RC Cutoff Ratio ω₀ / ω_c</span>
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
              TRACK 1 · Raw {harmonics}-Harmonic Input x_N(t)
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
          <div className="text-[10px] text-[var(--text-muted)]">Fundamental |H(jω₀)|</div>
          <div className="text-emerald-300">{h1Mag.toFixed(3)} ({h1Db.toFixed(1)} dB)</div>
        </div>
        <div className="p-2 rounded bg-[#111214] border border-[#262A34]">
          <div className="text-[10px] text-[var(--text-muted)]">Phase Lag ∠H(jω₀)</div>
          <div className="text-sky-300">{h1PhaseDeg.toFixed(1)}°</div>
        </div>
        <div className="p-2 rounded bg-[#111214] border border-[#262A34]">
          <div className="text-[10px] text-[var(--text-muted)]">Gibbs Overshoot</div>
          <div className="text-amber-300">
            {wave === 'square' ? `~${gibbsPct.toFixed(1)}%` : '0% (smooth)'}
          </div>
        </div>
      </div>
    </div>
  );
}

const DFT_PRESETS: Array<{ label: string; seq: [number, number, number, number] }> = [
  { label: '[8,4,8,0]', seq: [8, 4, 8, 0] },
  { label: '[1,2,3,4]', seq: [1, 2, 3, 4] },
  { label: '[1,1,1,1]', seq: [1, 1, 1, 1] },
  { label: '[1,0,1,0]', seq: [1, 0, 1, 0] },
];

export function DftFftVisualizer({ activeProblem }: { activeProblem?: MathProblem } = {}) {
  const [labMode, setLabMode] = useState<'dft4' | 'leakage'>('dft4');
  const [seq, setSeq] = useState<[number, number, number, number]>([8, 4, 8, 0]);
  const [viewMode, setViewMode] = useState<'mag' | 'phase'>('mag');
  const [fftLog2N, setFftLog2N] = useState(10);
  const [windowKind, setWindowKind] = useState<'rect' | 'hann'>('rect');
  const [padN, setPadN] = useState<8 | 16 | 32>(16);
  const [toneCycles, setToneCycles] = useState(2.5);

  useEffect(() => {
    if (!activeProblem) return;
    const hay = `${activeProblem.id} ${activeProblem.title} ${activeProblem.prompt}`.toLowerCase();
    if (/window|leakage|zero-pad|circular|l \+ m/.test(hay)) {
      setLabMode('leakage');
    } else {
      setLabMode('dft4');
    }
  }, [activeProblem?.id]);

  // Windowing & Zero-Padding Leakage Computation (L = 8 samples padded to N = 8/16/32)
  const leakageL = 8;
  const leakageBins = Array.from({ length: padN / 2 + 1 }, (_, k) => {
    let re = 0;
    let im = 0;
    for (let n = 0; n < leakageL; n++) {
      const w =
        windowKind === 'hann'
          ? 0.5 * (1 - Math.cos((2 * Math.PI * n) / (leakageL - 1)))
          : 1;
      const sample = Math.cos((2 * Math.PI * toneCycles * n) / leakageL) * w;
      const ang = (-2 * Math.PI * k * n) / padN;
      re += sample * Math.cos(ang);
      im += sample * Math.sin(ang);
    }
    return { k, mag: Math.hypot(re, im) };
  });
  const leakageMax = Math.max(1e-6, ...leakageBins.map((b) => b.mag));
  const isCoherent = Math.abs(toneCycles - Math.round(toneCycles)) < 1e-6;
  const peakIdx = leakageBins.reduce((best, b, i) => (b.mag > leakageBins[best].mag ? i : best), 0);
  const sidelobeMags = leakageBins
    .filter((_, i) => Math.abs(i - peakIdx) >= (padN === 8 ? 2 : padN === 16 ? 3 : 5))
    .map((b) => b.mag);
  const maxSidelobeDb =
    sidelobeMags.length > 0
      ? 20 * Math.log10(Math.max(1e-4, Math.max(...sidelobeMags) / leakageMax))
      : -40;

  const bins = [0, 1, 2, 3].map((k) => {
    let re = 0;
    let im = 0;
    for (let n = 0; n < 4; n++) {
      const phase = (-Math.PI / 2) * ((n * k) % 4);
      re += seq[n] * Math.cos(phase);
      im += seq[n] * Math.sin(phase);
    }
    const r = Math.abs(re) < 1e-9 ? 0 : re;
    const i = Math.abs(im) < 1e-9 ? 0 : im;
    const mag = Math.hypot(r, i);
    const deg = mag < 1e-9 ? 0 : (Math.atan2(i, r) * 180) / Math.PI;
    return { k, re: r, im: i, mag, deg };
  });
  const maxMag = Math.max(1, ...bins.map((b) => b.mag));

  const updateSample = (idx: number, raw: string) => {
    const num = Number(raw);
    if (!Number.isFinite(num)) return;
    setSeq((prev) => {
      const next: [number, number, number, number] = [...prev];
      next[idx] = Math.max(-99, Math.min(99, num));
      return next;
    });
  };

  const fftN = Math.pow(2, fftLog2N);
  const dftMults = 4 * fftN * fftN;
  const fftMults = 2 * fftN * fftLog2N;
  const speedup = dftMults / fftMults;

  return (
    <div data-testid="dft-fft-visualizer" className="space-y-2.5">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div>
          <span className="text-xs font-semibold text-[#ECEEF2]">
            {labMode === 'dft4' ? '4-Point DFT Matrix & Radix-2 FFT Speedup' : 'Spectral Leakage, Windowing & Zero-Padding (N ≥ L + M − 1)'}
          </span>
          <p className="text-[11px] text-[#9CA3AF]">
            {labMode === 'dft4'
              ? 'X[0] is the DC sum, X[2] is the alternating Nyquist sum, and Radix-2 FFT cuts 4N² real multiplications down to 2N·log₂(N).'
              : 'Non-integer cycles leak energy across bins; Hann windowing suppresses sidelobes, and zero-padding to N ≥ L + M − 1 prevents circular wrap-around.'}
          </p>
        </div>
        <div className="flex gap-1">
          <button
            type="button"
            data-testid="dft-tab-4pt"
            onClick={() => setLabMode('dft4')}
            className={`px-2 py-0.5 text-[10.5px] font-mono rounded border ${
              labMode === 'dft4' ? 'bg-sky-500/20 border-sky-400/50 text-sky-200' : 'bg-[#111214] border-[#262A34] text-[#9CA3AF]'
            }`}
          >
            4-pt DFT
          </button>
          <button
            type="button"
            data-testid="dft-tab-leakage"
            onClick={() => setLabMode('leakage')}
            className={`px-2 py-0.5 text-[10.5px] font-mono rounded border ${
              labMode === 'leakage' ? 'bg-amber-500/20 border-amber-400/50 text-amber-200' : 'bg-[#111214] border-[#262A34] text-[#9CA3AF]'
            }`}
          >
            Window &amp; Zero-Pad
          </button>
        </div>
      </div>

      {labMode === 'leakage' ? (
        <>
          <div className="flex items-center justify-between gap-2 flex-wrap text-[10.5px] font-mono">
            <div className="flex gap-1">
              {(['rect', 'hann'] as const).map((wk) => (
                <button
                  key={wk}
                  type="button"
                  data-testid={`dft-window-${wk}`}
                  onClick={() => setWindowKind(wk)}
                  className={`px-2 py-0.5 rounded border ${
                    windowKind === wk ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200' : 'bg-[#111214] border-[#262A34] text-[#9CA3AF]'
                  }`}
                >
                  {wk === 'rect' ? 'Rectangular' : 'Hann Window'}
                </button>
              ))}
            </div>
            <div className="flex gap-1">
              {([8, 16, 32] as const).map((nVal) => (
                <button
                  key={nVal}
                  type="button"
                  data-testid={`dft-pad-${nVal}`}
                  onClick={() => setPadN(nVal)}
                  className={`px-2 py-0.5 rounded border ${
                    padN === nVal ? 'bg-sky-500/20 border-sky-400/50 text-sky-200' : 'bg-[#111214] border-[#262A34] text-[#9CA3AF]'
                  }`}
                >
                  N={nVal}
                </button>
              ))}
            </div>
          </div>

          <label className="block space-y-1 text-xs text-[#C5CBD6]">
            <div className="flex justify-between font-mono tabular-nums">
              <span>Tone Cycles in L = 8 samples</span>
              <span className={isCoherent ? 'text-emerald-300' : 'text-amber-300'}>
                {toneCycles.toFixed(2)} cycles ({isCoherent ? 'Coherent — Zero Leakage' : 'Non-Integer — Spectral Leakage'})
              </span>
            </div>
            <input
              type="range"
              min={1}
              max={3.5}
              step={0.25}
              value={toneCycles}
              onChange={(e) => setToneCycles(Number(e.target.value))}
              className="w-full accent-amber-500"
            />
          </label>

          <svg viewBox="0 0 320 104" className="w-full h-28 rounded bg-[#111214] border border-[#262A34]" role="img" aria-label="Windowed and zero-padded DFT magnitude spectrum">
            <line x1={16} y1={84} x2={304} y2={84} stroke="#374151" strokeWidth="1" />
            {leakageBins.map((b, idx) => {
              const x = 22 + (idx / Math.max(1, leakageBins.length - 1)) * 276;
              const h = (b.mag / leakageMax) * 62;
              return (
                <g key={b.k}>
                  <line x1={x} y1={84} x2={x} y2={84 - h} stroke={idx === peakIdx ? '#34D399' : '#38BDF8'} strokeWidth={padN === 32 ? 2 : 3.2} />
                  <circle cx={x} cy={84 - h} r={padN === 32 ? 1.8 : 2.5} fill={idx === peakIdx ? '#34D399' : '#7DD3FC'} />
                </g>
              );
            })}
            <text x={22} y={98} className="fill-[#8B92A0] text-[9px] font-mono">0</text>
            <text x={160} y={98} textAnchor="middle" className="fill-[#8B92A0] text-[9px] font-mono">π/2</text>
            <text x={298} y={98} textAnchor="end" className="fill-[#8B92A0] text-[9px] font-mono">π (N/2)</text>
          </svg>

          <div className="grid grid-cols-3 gap-2 font-mono tabular-nums text-[11px]">
            <div className="p-2 rounded bg-[#111214] border border-[#262A34]">
              <div className="text-[10px] text-[var(--text-muted)]">Peak Bin k</div>
              <div className="text-emerald-300 font-semibold">k = {peakIdx} / {padN}</div>
            </div>
            <div className="p-2 rounded bg-[#111214] border border-[#262A34]">
              <div className="text-[10px] text-[var(--text-muted)]">Max Sidelobe</div>
              <div className="text-sky-300 font-semibold">{maxSidelobeDb.toFixed(1)} dB</div>
            </div>
            <div className="p-2 rounded bg-[#111214] border border-[#262A34]">
              <div className="text-[10px] text-[var(--text-muted)]">Zero-Padding</div>
              <div className="text-[#ECEEF2]">{padN - leakageL} zeros</div>
            </div>
          </div>
        </>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <div className="flex flex-wrap gap-1">
              {DFT_PRESETS.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => setSeq(p.seq)}
                  className="px-2 py-0.5 text-[11px] font-mono rounded bg-[#111214] border border-[#262A34] text-[#C5CBD6] hover:border-sky-400/50 hover:text-sky-200 transition-colors"
                >
                  {p.label}
                </button>
              ))}
            </div>
            <div className="flex gap-1">
              {(['mag', 'phase'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setViewMode(m)}
                  className={`px-2 py-0.5 text-[10px] font-mono rounded border ${
                    viewMode === m ? 'bg-sky-500/20 border-sky-400/50 text-sky-200' : 'bg-[#111214] border-[#262A34] text-[#9CA3AF]'
                  }`}
                >
                  {m === 'mag' ? '|X[k]|' : '∠X[k]'}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-4 gap-1.5 font-mono text-[11px]">
            {seq.map((val, idx) => (
              <label key={idx} className="flex items-center gap-1 px-1.5 py-1 rounded bg-[#111214] border border-[#262A34]">
                <span className="text-[10px] text-[var(--text-muted)]">x[{idx}]</span>
                <input
                  type="number"
                  value={val}
                  onChange={(e) => updateSample(idx, e.target.value)}
                  className="w-full bg-transparent text-right text-[#ECEEF2] focus:outline-none"
                  aria-label={`DFT input sample x[${idx}]`}
                />
              </label>
            ))}
          </div>

          <svg viewBox="0 0 320 104" className="w-full h-28 rounded bg-[#111214] border border-[#262A34]" role="img" aria-label="4-point DFT magnitude and phase spectrum chart">
            <line x1={24} y1={viewMode === 'mag' ? 80 : 54} x2={296} y2={viewMode === 'mag' ? 80 : 54} stroke="#374151" strokeWidth="1" />
            {bins.map((bin, idx) => {
              const x = 52 + idx * 66;
              const rectLabel =
                bin.im === 0
                  ? `${bin.re.toFixed(0)}`
                  : `${bin.re.toFixed(0)}${bin.im > 0 ? '+' : '−'}${Math.abs(bin.im).toFixed(0)}j`;
              if (viewMode === 'phase') {
                const stemY = 54 - (bin.deg / 180) * 34;
                return (
                  <g key={bin.k}>
                    <line x1={x} y1={54} x2={x} y2={stemY} stroke="#F59E0B" strokeWidth="2.5" />
                    <circle cx={x} cy={stemY} r={3.2} fill="#F59E0B" />
                    <text x={x} y={bin.deg >= 0 ? Math.max(14, stemY - 6) : Math.min(82, stemY + 11)} textAnchor="middle" className="fill-[#ECEEF2] text-[9.5px] font-mono">
                      {bin.deg.toFixed(0)}°
                    </text>
                    <text x={x} y={96} textAnchor="middle" className="fill-[#8B92A0] text-[10px] font-mono">X[{bin.k}]</text>
                  </g>
                );
              }
              const barH = (bin.mag / maxMag) * 52;
              return (
                <g key={bin.k}>
                  <rect x={x - 14} y={80 - barH} width={28} height={Math.max(2, barH)} rx={3} fill="#38BDF8" fillOpacity={0.85} />
                  <text x={x} y={Math.max(14, 74 - barH)} textAnchor="middle" className="fill-[#ECEEF2] text-[10px] font-mono">{rectLabel}</text>
                  <text x={x} y={95} textAnchor="middle" className="fill-[#8B92A0] text-[10px] font-mono">X[{bin.k}]</text>
                </g>
              );
            })}
          </svg>

          <label className="block space-y-1 text-xs text-[#C5CBD6]">
            <div className="flex justify-between font-mono tabular-nums">
              <span>Radix-2 FFT Size N = 2^{fftLog2N}</span>
              <span className="text-emerald-300">N = {fftN.toLocaleString()}</span>
            </div>
            <input type="range" min={6} max={16} step={1} value={fftLog2N} onChange={(e) => setFftLog2N(Number(e.target.value))} className="w-full accent-emerald-500" />
          </label>

          <div className="grid grid-cols-3 gap-2 font-mono tabular-nums text-[11px]">
            <div className="p-2 rounded bg-[#111214] border border-[#262A34]">
              <div className="text-[10px] text-[var(--text-muted)]">Direct DFT (4N²)</div>
              <div className="text-rose-300">{dftMults.toExponential(2)}</div>
            </div>
            <div className="p-2 rounded bg-[#111214] border border-[#262A34]">
              <div className="text-[10px] text-[var(--text-muted)]">FFT (2N log₂N)</div>
              <div className="text-sky-300">{fftMults.toLocaleString()}</div>
            </div>
            <div className="p-2 rounded bg-[#111214] border border-[#262A34]">
              <div className="text-[10px] text-[var(--text-muted)]">Speedup</div>
              <div className="text-emerald-300 font-semibold">{speedup.toFixed(1)}×</div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
