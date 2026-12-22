import { useEffect, useState } from 'react';
import type { MathProblem } from '../../types/course';
import { aliasedFrequency } from '../../utils/math/mathFunctions';

export { SignalOpsVisualizer } from './SignalOpsLab';

export function AdcSamplingVisualizer({ activeProblem }: { activeProblem?: MathProblem } = {}) {
  const [tab, setTab] = useState<'time' | 'replicas'>('time');
  const [fsRatio, setFsRatio] = useState(2.4);
  const [bits, setBits] = useState(3);
  const [toneHz, setToneHz] = useState(700);
  const [sampleHz, setSampleHz] = useState(1000);

  useEffect(() => {
    if (!activeProblem) return;
    const hay = `${activeProblem.id} ${activeProblem.title} ${activeProblem.prompt}`.toLowerCase();
    if (/fold|replica|700|alias/.test(hay) && activeProblem.id === 'sns-m6-p4') {
      setTab('replicas');
    } else if (/bit|quantiz|lsb|sqnr/.test(hay)) {
      setTab('time');
    }
  }, [activeProblem?.id]);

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

  const W = 360;
  const H_ROW = 76;
  const xMap = (t: number) => 22 + (t / 2) * (W - 44);
  const yMapRow = (v: number) => H_ROW / 2 - (v / 4.3) * (H_ROW / 2 - 10);

  const analogPts: string[] = [];
  const aliasPts: string[] = [];
  const aliasFreq = Math.abs(1 - fsRatio);
  for (let i = 0; i <= 140; i++) {
    const t = (i / 140) * 2;
    const v = 3.5 * Math.cos(2 * Math.PI * t);
    analogPts.push(`${i === 0 ? 'M' : 'L'}${xMap(t).toFixed(1)},${yMapRow(v).toFixed(1)}`);
    if (aliased) {
      const va = 3.5 * Math.cos(2 * Math.PI * aliasFreq * t);
      aliasPts.push(`${i === 0 ? 'M' : 'L'}${xMap(t).toFixed(1)},${yMapRow(va).toFixed(1)}`);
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
    const yq = yMapRow(pt.vq);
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
        <div>
          <span className="text-xs font-semibold text-[#ECEEF2]">
            {tab === 'time'
              ? '2-Track Nyquist Sampling vs. B-Bit ADC Quantization'
              : 'Frequency-Domain Spectral Replica Folding (k·fₛ ± f₀)'}
          </span>
          <p className="text-[11px] text-[#9CA3AF]">
            {tab === 'time'
              ? 'Track 1 isolates time-domain sampling & Nyquist aliasing (fₛ vs 2fₘₐₓ). Track 2 isolates B-bit amplitude rounding onto 2ᴮ discrete voltage steps.'
              : 'Sampling at fₛ copies the tone ±f₀ around every multiple k·fₛ. If f₀ > fₛ/2, an outer copy folds inside the dashed Nyquist box [−fₛ/2, +fₛ/2].'}
          </p>
        </div>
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
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs text-[#C5CBD6]">
            <label className="p-2 rounded bg-[#111214] border border-[#262A34] space-y-1">
              <div className="flex justify-between font-mono tabular-nums">
                <span>Input Tone Frequency f₀</span>
                <span className="text-sky-300 font-semibold">{toneHz} Hz</span>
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
            <label className="p-2 rounded bg-[#111214] border border-[#262A34] space-y-1">
              <div className="flex justify-between font-mono tabular-nums">
                <span>Sampling Rate fₛ (Nyquist = fₛ/2 = {nyquistHz.toFixed(0)} Hz)</span>
                <span className={isReplicaAliased ? 'text-amber-300 font-semibold' : 'text-emerald-300 font-semibold'}>
                  {sampleHz} Hz
                </span>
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

          <svg
            viewBox="0 0 320 124"
            className="w-full h-32 rounded bg-[#111214] border border-[#262A34]"
            role="img"
            aria-label="Spectral replica folding across Nyquist baseband window"
          >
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
            <text x={freqToX(-nyquistHz)} y={114} textAnchor="middle" className="fill-[#9CA3AF] text-[9px] font-mono">
              −fₛ/2
            </text>
            <text x={160} y={114} textAnchor="middle" className="fill-[#9CA3AF] text-[9px] font-mono">
              0 Hz
            </text>
            <text x={freqToX(nyquistHz)} y={114} textAnchor="middle" className="fill-[#9CA3AF] text-[9px] font-mono">
              +fₛ/2
            </text>
          </svg>

          <div className="grid grid-cols-3 gap-2 font-mono tabular-nums text-[11px]">
            <div className="p-2 rounded bg-[#111214] border border-[#262A34]">
              <div className="text-[11px] text-[var(--text-muted)]">Nyquist Limit fₛ/2</div>
              <div className="text-[#ECEEF2]">{nyquistHz.toFixed(0)} Hz</div>
            </div>
            <div className="p-2 rounded bg-[#111214] border border-[#262A34]">
              <div className="text-[11px] text-[var(--text-muted)]">Apparent f_alias</div>
              <div className={isReplicaAliased ? 'text-amber-300 font-semibold' : 'text-emerald-300 font-semibold'}>
                {foldedHz.toFixed(0)} Hz
              </div>
            </div>
            <div className="p-2 rounded bg-[#111214] border border-[#262A34]">
              <div className="text-[11px] text-[var(--text-muted)]">Replica Status</div>
              <div className={isReplicaAliased ? 'text-amber-300 font-semibold' : 'text-emerald-300 font-semibold'}>
                {isReplicaAliased ? 'Folded Alias!' : 'Clean Baseband'}
              </div>
            </div>
          </div>
        </>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs text-[#C5CBD6]">
            <label className="p-2 rounded bg-[#111214] border border-[#262A34] space-y-1">
              <div className="flex justify-between font-mono tabular-nums">
                <span>Track 1 · Sampling Ratio fₛ / fₘₐₓ</span>
                <span className={aliased ? 'text-amber-300 font-semibold' : 'text-emerald-300 font-semibold'}>
                  {fsRatio.toFixed(1)}× ({aliased ? 'Aliasing: fₛ < 2fₘₐₓ' : 'Safe: fₛ > 2fₘₐₓ'})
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
            <label className="p-2 rounded bg-[#111214] border border-[#262A34] space-y-1">
              <div className="flex justify-between font-mono tabular-nums">
                <span>Track 2 · ADC Resolution B (2ᴮ levels)</span>
                <span className="text-emerald-300 font-semibold">
                  {bits}-bit ({levels} steps · Δ = {qStep.toFixed(2)}V)
                </span>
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

          {/* 2 Separate Vertically Aligned Tracks: Track 1 Sampling & Aliasing, Track 2 B-Bit Quantization */}
          <div className="space-y-2">
            <div className="rounded-lg bg-[#111214] border border-[#262A34] p-2.5 space-y-1">
              <div className="flex items-center justify-between text-[11px] font-mono">
                <span className="text-sky-300 font-semibold">
                  TRACK 1 · Time Sampling x(nTₛ) {aliased ? '— False Low-Freq Alias Wave Appears!' : '— Nyquist Satisfied'}
                </span>
                <span className="text-[#9CA3AF]">
                  Gray: Analog x(t) · Sky dots: Samples{aliased ? ' · Amber: False Alias' : ''}
                </span>
              </div>
              <svg
                viewBox={`0 0 ${W} ${H_ROW}`}
                className="w-full h-20 rounded bg-[#0B0C0E] border border-white/[0.05]"
                role="img"
                aria-label="Track 1 Nyquist sampling and aliasing waveform"
              >
                <line x1={22} y1={H_ROW / 2} x2={W - 22} y2={H_ROW / 2} stroke="#374151" strokeWidth="1" />
                <path d={analogPts.join(' ')} fill="none" stroke="#64748B" strokeWidth="1.5" />
                {aliased && (
                  <path d={aliasPts.join(' ')} fill="none" stroke="#FBBF24" strokeWidth="2" strokeDasharray="4 3" />
                )}
                {samplePoints.map((pt, idx) => (
                  <g key={idx}>
                    <line
                      x1={xMap(pt.t)}
                      y1={H_ROW / 2}
                      x2={xMap(pt.t)}
                      y2={yMapRow(pt.v)}
                      stroke="rgba(56,189,248,0.45)"
                      strokeWidth="1.2"
                    />
                    <circle cx={xMap(pt.t)} cy={yMapRow(pt.v)} r={2.8} fill="#38BDF8" />
                  </g>
                ))}
              </svg>
            </div>

            <div className="rounded-lg bg-[#111214] border border-[#262A34] p-2.5 space-y-1">
              <div className="flex items-center justify-between text-[11px] font-mono">
                <span className="text-emerald-300 font-semibold">
                  TRACK 2 · {bits}-Bit ADC Quantization Staircase (Δ = V<sub>FSR</sub> / 2<sup>{bits}</sup> = {qStep.toFixed(2)}V)
                </span>
                <span className="text-[#9CA3AF]">
                  Emerald: Digital Staircase · Rose bars: Rounding error e[n] (≤ ±{maxErr.toFixed(2)}V)
                </span>
              </div>
              <svg
                viewBox={`0 0 ${W} ${H_ROW}`}
                className="w-full h-20 rounded bg-[#0B0C0E] border border-white/[0.05]"
                role="img"
                aria-label="Track 2 ADC quantization staircase and rounding error"
              >
                {qGridLines.map((lvl) => (
                  <line key={lvl} x1={22} y1={yMapRow(lvl)} x2={W - 22} y2={yMapRow(lvl)} stroke="#1F2937" strokeWidth="0.8" />
                ))}
                <line x1={22} y1={H_ROW / 2} x2={W - 22} y2={H_ROW / 2} stroke="#374151" strokeWidth="1" />
                <path d={analogPts.join(' ')} fill="none" stroke="#475569" strokeWidth="1.1" strokeDasharray="2 2" />
                <path d={stairPts.join(' ')} fill="none" stroke="#34D399" strokeWidth="1.8" />
                {samplePoints.map((pt, idx) => (
                  <g key={idx}>
                    <line
                      x1={xMap(pt.t)}
                      y1={yMapRow(pt.v)}
                      x2={xMap(pt.t)}
                      y2={yMapRow(pt.vq)}
                      stroke="#FB7185"
                      strokeWidth="1.8"
                    />
                    <circle cx={xMap(pt.t)} cy={yMapRow(pt.vq)} r={2.5} fill="#34D399" />
                  </g>
                ))}
              </svg>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 font-mono tabular-nums text-[11px]">
            <div className="p-2 rounded bg-[#111214] border border-[#262A34]">
              <div className="text-[11px] text-[var(--text-muted)]">Nyquist Check</div>
              <div className={aliased ? 'text-amber-300 font-semibold' : 'text-emerald-300 font-semibold'}>
                {aliased ? 'Aliasing!' : 'No Aliasing'}
              </div>
            </div>
            <div className="p-2 rounded bg-[#111214] border border-[#262A34]">
              <div className="text-[11px] text-[var(--text-muted)]">Step Δ / Max Err</div>
              <div className="text-[#ECEEF2]">
                {qStep.toFixed(2)}V / ±{maxErr.toFixed(2)}V
              </div>
            </div>
            <div className="p-2 rounded bg-[#111214] border border-[#262A34]">
              <div className="text-[11px] text-[var(--text-muted)]">Ideal SQNR (6.02B+1.76)</div>
              <div className="text-emerald-300 font-semibold">{sqnrDb.toFixed(1)} dB</div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
