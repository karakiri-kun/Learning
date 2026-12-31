import { useEffect, useState } from 'react';
import type { MathProblem } from '../../types/course';
import { NumericDraftInput } from '../ui/NumericDraftInput';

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
  const safePadN = Math.min(512, Math.max(2, Math.floor(padN)));
  const leakageBins = Array.from({ length: Math.floor(safePadN / 2) + 1 }, (_, k) => {
    let re = 0;
    let im = 0;
    for (let n = 0; n < leakageL; n++) {
      const w =
        windowKind === 'hann'
          ? 0.5 * (1 - Math.cos((2 * Math.PI * n) / (leakageL - 1)))
          : 1;
      const sample = Math.cos((2 * Math.PI * toneCycles * n) / leakageL) * w;
      const ang = (-2 * Math.PI * k * n) / safePadN;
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
            className={`px-2 py-0.5 text-[11px] font-mono rounded border ${
              labMode === 'dft4' ? 'bg-sky-500/20 border-sky-400/50 text-sky-200' : 'bg-[#111214] border-[#262A34] text-[#9CA3AF]'
            }`}
          >
            4-pt DFT
          </button>
          <button
            type="button"
            data-testid="dft-tab-leakage"
            onClick={() => setLabMode('leakage')}
            className={`px-2 py-0.5 text-[11px] font-mono rounded border ${
              labMode === 'leakage' ? 'bg-amber-500/20 border-amber-400/50 text-amber-200' : 'bg-[#111214] border-[#262A34] text-[#9CA3AF]'
            }`}
          >
            Window &amp; Zero-Pad
          </button>
        </div>
      </div>

      {labMode === 'leakage' ? (
        <>
          <div className="flex items-center justify-between gap-2 flex-wrap text-[11px] font-mono">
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
            <text x={22} y={98} className="fill-[#8B92A0] text-[11px] font-mono">0</text>
            <text x={160} y={98} textAnchor="middle" className="fill-[#8B92A0] text-[11px] font-mono">π/2</text>
            <text x={298} y={98} textAnchor="end" className="fill-[#8B92A0] text-[11px] font-mono">π (N/2)</text>
          </svg>

          <div className="grid grid-cols-3 gap-2 font-mono tabular-nums text-[11px]">
            <div className="p-2 rounded bg-[#111214] border border-[#262A34]">
              <div className="text-[11px] text-ink-muted">Peak Bin k</div>
              <div className="text-emerald-300 font-semibold">k = {peakIdx} / {padN}</div>
            </div>
            <div className="p-2 rounded bg-[#111214] border border-[#262A34]">
              <div className="text-[11px] text-ink-muted">Max Sidelobe</div>
              <div className="text-sky-300 font-semibold">{maxSidelobeDb.toFixed(1)} dB</div>
            </div>
            <div className="p-2 rounded bg-[#111214] border border-[#262A34]">
              <div className="text-[11px] text-ink-muted">Zero-Padding</div>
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
                  className={`px-2 py-0.5 text-[11px] font-mono rounded border ${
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
                <span className="text-[11px] text-ink-muted">x[{idx}]</span>
                <NumericDraftInput
                  value={val}
                  onCommit={(next) => updateSample(idx, String(next))}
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
                    <text x={x} y={bin.deg >= 0 ? Math.max(14, stemY - 6) : Math.min(82, stemY + 11)} textAnchor="middle" className="fill-[#ECEEF2] text-[11px] font-mono">
                      {bin.deg.toFixed(0)}°
                    </text>
                    <text x={x} y={96} textAnchor="middle" className="fill-[#8B92A0] text-[11px] font-mono">X[{bin.k}]</text>
                  </g>
                );
              }
              const barH = (bin.mag / maxMag) * 52;
              return (
                <g key={bin.k}>
                  <rect x={x - 14} y={80 - barH} width={28} height={Math.max(2, barH)} rx={3} fill="#38BDF8" fillOpacity={0.85} />
                  <text x={x} y={Math.max(14, 74 - barH)} textAnchor="middle" className="fill-[#ECEEF2] text-[11px] font-mono">{rectLabel}</text>
                  <text x={x} y={95} textAnchor="middle" className="fill-[#8B92A0] text-[11px] font-mono">X[{bin.k}]</text>
                </g>
              );
            })}
          </svg>

          <label className="block space-y-1 text-xs text-[#C5CBD6]">
            <div className="flex justify-between font-mono tabular-nums">
              <span>Radix-2 FFT Size N = 2<sup>{fftLog2N}</sup></span>
              <span className="text-emerald-300">N = {fftN.toLocaleString()}</span>
            </div>
            <input type="range" min={6} max={16} step={1} value={fftLog2N} onChange={(e) => setFftLog2N(Number(e.target.value))} className="w-full accent-emerald-500" />
          </label>

          <div className="grid grid-cols-3 gap-2 font-mono tabular-nums text-[11px]">
            <div className="p-2 rounded bg-[#111214] border border-[#262A34]">
              <div className="text-[11px] text-ink-muted">Direct DFT (4N²)</div>
              <div className="text-rose-300">{dftMults.toExponential(2)}</div>
            </div>
            <div className="p-2 rounded bg-[#111214] border border-[#262A34]">
              <div className="text-[11px] text-ink-muted">FFT (2N log₂N)</div>
              <div className="text-sky-300">{fftMults.toLocaleString()}</div>
            </div>
            <div className="p-2 rounded bg-[#111214] border border-[#262A34]">
              <div className="text-[11px] text-ink-muted">Speedup</div>
              <div className="text-emerald-300 font-semibold">{speedup.toFixed(1)}×</div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
