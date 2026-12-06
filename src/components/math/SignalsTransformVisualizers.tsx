import { useState } from 'react';

export function LaplaceConvVisualizer() {
  const [preset, setPreset] = useState<'box' | 'exp'>('box');
  const [shiftN, setShiftN] = useState(2);

  const xSeq = preset === 'box' ? [1, 1, 1, 0, 0] : [1, 0.5, 0.25, 0.125, 0];
  const hSeq = preset === 'box' ? [1, 1, 1, 0, 0] : [1, 0.5, 0.25, 0.125, 0];

  const getX = (k: number) => (k >= 0 && k < xSeq.length ? xSeq[k] : 0);
  const getH = (k: number) => (k >= 0 && k < hSeq.length ? hSeq[k] : 0);

  const yValues = Array.from({ length: 7 }, (_, n) => {
    let sum = 0;
    for (let k = -2; k <= 6; k++) sum += getX(k) * getH(n - k);
    return { n, val: sum };
  });
  const currentY = yValues.find((item) => item.n === shiftN)?.val ?? 0;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-medium text-[#C5CBD6]">
          Flip &amp; Slide: y[n] = ∑ x[k]·h[n − k]
        </span>
        <div className="flex gap-1">
          <button
            type="button"
            onClick={() => setPreset('box')}
            className={`px-2 py-0.5 text-[11px] rounded border ${
              preset === 'box'
                ? 'bg-sky-500/20 border-sky-400/50 text-sky-200'
                : 'bg-[#111214] border-[#262A34] text-[#9CA3AF]'
            }`}
          >
            Box * Box
          </button>
          <button
            type="button"
            onClick={() => setPreset('exp')}
            className={`px-2 py-0.5 text-[11px] rounded border ${
              preset === 'exp'
                ? 'bg-sky-500/20 border-sky-400/50 text-sky-200'
                : 'bg-[#111214] border-[#262A34] text-[#9CA3AF]'
            }`}
          >
            (½)ⁿ * (½)ⁿ
          </button>
        </div>
      </div>

      <label className="block space-y-1 text-xs text-[#C5CBD6]">
        <div className="flex justify-between font-mono tabular-nums">
          <span>Evaluation Index n</span>
          <span className="text-sky-300">n = {shiftN} → y[{shiftN}] = {currentY.toFixed(3)}</span>
        </div>
        <input
          type="range"
          min={0}
          max={6}
          step={1}
          value={shiftN}
          onChange={(e) => setShiftN(Number(e.target.value))}
          className="w-full accent-sky-500"
        />
      </label>

      <div className="grid grid-cols-2 gap-2">
        <svg
          viewBox="0 0 180 110"
          className="w-full h-28 rounded bg-[#111214] border border-[#262A34]"
          role="img"
          aria-label="Convolution overlap of x[k] and flipped shifted h[n-k]"
        >
          <line x1={12} y1={84} x2={168} y2={84} stroke="#374151" strokeWidth="1" />
          {[-1, 0, 1, 2, 3, 4, 5].map((k, idx) => {
            const sx = 22 + idx * 22;
            const xv = getX(k);
            const hv = getH(shiftN - k);
            const overlap = xv > 0 && hv > 0;
            return (
              <g key={k}>
                {xv > 0 && (
                  <line
                    x1={sx - 3}
                    y1={84}
                    x2={sx - 3}
                    y2={84 - xv * 52}
                    stroke="#38BDF8"
                    strokeWidth="2"
                  />
                )}
                {hv > 0 && (
                  <line
                    x1={sx + 3}
                    y1={84}
                    x2={sx + 3}
                    y2={84 - hv * 52}
                    stroke={overlap ? '#34D399' : '#FBBF24'}
                    strokeWidth="2"
                  />
                )}
                <text x={sx} y={98} textAnchor="middle" className="fill-[#6B7280] text-[8px] font-mono">
                  {k}
                </text>
              </g>
            );
          })}
          <text x={10} y={14} className="fill-[#8B92A0] text-[8px] font-mono">
            x[k] (blue) &amp; h[{shiftN}−k] (amber/green)
          </text>
        </svg>

        <svg
          viewBox="0 0 180 110"
          className="w-full h-28 rounded bg-[#111214] border border-[#262A34]"
          role="img"
          aria-label="Accumulated convolution output sequence y[n]"
        >
          <line x1={12} y1={84} x2={168} y2={84} stroke="#374151" strokeWidth="1" />
          {yValues.map(({ n, val }) => {
            const sx = 22 + n * 22;
            const active = n === shiftN;
            const barH = (val / 3.1) * 56;
            return (
              <g key={n}>
                <line
                  x1={sx}
                  y1={84}
                  x2={sx}
                  y2={84 - barH}
                  stroke={active ? '#34D399' : '#818CF8'}
                  strokeWidth={active ? '3' : '2'}
                />
                <circle cx={sx} cy={84 - barH} r={active ? 3.5 : 2.5} fill={active ? '#34D399' : '#818CF8'} />
                <text x={sx} y={98} textAnchor="middle" className="fill-[#6B7280] text-[8px] font-mono">
                  {n}
                </text>
              </g>
            );
          })}
          <text x={10} y={14} className="fill-[#8B92A0] text-[8px] font-mono">
            Output y[n] (peak at n = {preset === 'box' ? '2' : '1'})
          </text>
        </svg>
      </div>
    </div>
  );
}

export function FourierFilterVisualizer() {
  const [wave, setWave] = useState<'square' | 'triangle'>('square');
  const [harmonics, setHarmonics] = useState(7);
  const [omegaRatio, setOmegaRatio] = useState(1.0); // ω₀ / ω_c

  const W = 320;
  const H = 122;
  const xMap = (u: number) => 16 + u * (W - 32);
  const yMap = (v: number) => H / 2 - v * 52;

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
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-medium text-[#C5CBD6]">
          Fourier Series Synthesis &amp; RC LPF Response
        </span>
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
        <label className="space-y-1">
          <div className="flex justify-between font-mono tabular-nums">
            <span>Max Harmonic N</span>
            <span className="text-sky-300">{harmonics}</span>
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
        <label className="space-y-1">
          <div className="flex justify-between font-mono tabular-nums">
            <span>RC Ratio ω₀ / ω_c</span>
            <span className="text-emerald-300">{omegaRatio.toFixed(1)}×</span>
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

      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full h-32 rounded bg-[#111214] border border-[#262A34]"
        role="img"
        aria-label="Fourier series partial sum and RC low-pass filtered waveform"
      >
        <line x1={16} y1={H / 2} x2={W - 16} y2={H / 2} stroke="#374151" strokeWidth="1" />
        <path d={rawPts.join(' ')} fill="none" stroke="#38BDF8" strokeWidth="1.6" />
        <path d={filteredPts.join(' ')} fill="none" stroke="#34D399" strokeWidth="2.1" />
      </svg>

      <div className="grid grid-cols-3 gap-2 font-mono tabular-nums text-[11px]">
        <div className="p-2 rounded bg-[#111214] border border-[#262A34]">
          <div className="text-[11px] text-[var(--text-muted)]">|H(jω₀)|</div>
          <div className="text-emerald-300">{h1Mag.toFixed(3)} ({h1Db.toFixed(1)} dB)</div>
        </div>
        <div className="p-2 rounded bg-[#111214] border border-[#262A34]">
          <div className="text-[11px] text-[var(--text-muted)]">∠H(jω₀)</div>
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

const DFT_PRESETS: Array<{ label: string; seq: [number, number, number, number] }> = [
  { label: 'Slide [8,4,8,0]', seq: [8, 4, 8, 0] },
  { label: 'DC [1,1,1,1]', seq: [1, 1, 1, 1] },
  { label: 'Nyquist [1,0,1,0]', seq: [1, 0, 1, 0] },
];

export function DftFftVisualizer() {
  const [seq, setSeq] = useState<[number, number, number, number]>([8, 4, 8, 0]);
  const [fftLog2N, setFftLog2N] = useState(10); // N = 1024

  // 4-point DFT using W4 = {1, -j, -1, +j}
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
    return { k, re: r, im: i, mag: Math.hypot(r, i) };
  });
  const maxMag = Math.max(1, ...bins.map((b) => b.mag));

  const fftN = Math.pow(2, fftLog2N);
  const dftMults = 4 * fftN * fftN;
  const fftMults = 2 * fftN * fftLog2N;
  const speedup = dftMults / fftMults;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-1.5">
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

      <svg
        viewBox="0 0 320 104"
        className="w-full h-28 rounded bg-[#111214] border border-[#262A34]"
        role="img"
        aria-label="4-point DFT magnitude spectrum bar chart"
      >
        <line x1={24} y1={80} x2={296} y2={80} stroke="#374151" strokeWidth="1" />
        {bins.map((bin, idx) => {
          const x = 52 + idx * 66;
          const barH = (bin.mag / maxMag) * 52;
          const label =
            bin.im === 0
              ? `${bin.re.toFixed(0)}`
              : `${bin.re.toFixed(0)}${bin.im > 0 ? '+' : '−'}${Math.abs(bin.im).toFixed(0)}j`;
          return (
            <g key={bin.k}>
              <rect
                x={x - 14}
                y={80 - barH}
                width={28}
                height={Math.max(2, barH)}
                rx={3}
                fill="#38BDF8"
                fillOpacity={0.85}
              />
              <text x={x} y={Math.max(14, 74 - barH)} textAnchor="middle" className="fill-[#ECEEF2] text-[10px] font-mono">
                {label}
              </text>
              <text x={x} y={95} textAnchor="middle" className="fill-[#8B92A0] text-[10px] font-mono">
                X[{bin.k}]
              </text>
            </g>
          );
        })}
      </svg>

      <label className="block space-y-1 text-xs text-[#C5CBD6]">
        <div className="flex justify-between font-mono tabular-nums">
          <span>Radix-2 FFT Size N = 2^{fftLog2N}</span>
          <span className="text-emerald-300">N = {fftN.toLocaleString()}</span>
        </div>
        <input
          type="range"
          min={6}
          max={16}
          step={1}
          value={fftLog2N}
          onChange={(e) => setFftLog2N(Number(e.target.value))}
          className="w-full accent-emerald-500"
        />
      </label>

      <div className="grid grid-cols-3 gap-2 font-mono tabular-nums text-[11px]">
        <div className="p-2 rounded bg-[#111214] border border-[#262A34]">
          <div className="text-[11px] text-[var(--text-muted)]">Direct DFT (4N²)</div>
          <div className="text-rose-300">{dftMults.toExponential(2)}</div>
        </div>
        <div className="p-2 rounded bg-[#111214] border border-[#262A34]">
          <div className="text-[11px] text-[var(--text-muted)]">FFT (2N log₂N)</div>
          <div className="text-sky-300">{fftMults.toLocaleString()}</div>
        </div>
        <div className="p-2 rounded bg-[#111214] border border-[#262A34]">
          <div className="text-[11px] text-[var(--text-muted)]">Speedup</div>
          <div className="text-emerald-300 font-semibold">{speedup.toFixed(1)}×</div>
        </div>
      </div>
    </div>
  );
}
