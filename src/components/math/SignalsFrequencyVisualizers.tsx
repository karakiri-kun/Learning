import { useState } from 'react';

function sincNorm(x: number): number {
  if (Math.abs(x) < 1e-6) return 1;
  return Math.sin(x) / x;
}

/** Signals M10: CTFT Rectangular Pulse <-> Sinc Duality & Carrier Modulation */
export function CtftSincVisualizer() {
  const [pulseWidth, setPulseWidth] = useState(2.0);
  const [carrierW0, setCarrierW0] = useState(0);

  const W = 210;
  const H = 122;

  // Time-domain x(t) = rect(t / T) * cos(w0 * t) for t in [-3.5, 3.5]
  const tMin = -3.5;
  const tMax = 3.5;
  const tX = (t: number) => 18 + ((t - tMin) / (tMax - tMin)) * (W - 36);
  const tY = (v: number) => 56 - v * 34;
  const timePts: string[] = [];
  for (let i = 0; i <= 180; i++) {
    const t = tMin + (i / 180) * (tMax - tMin);
    const inPulse = Math.abs(t) <= pulseWidth / 2;
    const v = inPulse ? Math.cos(carrierW0 * t) : 0;
    timePts.push(`${i === 0 ? 'M' : 'L'}${tX(t).toFixed(1)},${tY(v).toFixed(1)}`);
  }

  // Frequency-domain X(jw) for w in [-16, 16]
  const wMin = -16;
  const wMax = 16;
  const fX = (w: number) => 18 + ((w - wMin) / (wMax - wMin)) * (W - 36);
  const peakAmp = carrierW0 > 0.05 ? pulseWidth / 2 : pulseWidth;
  const fY = (v: number) => 98 - (v / Math.max(2, pulseWidth)) * 68;
  const freqPts: string[] = [];
  for (let i = 0; i <= 180; i++) {
    const w = wMin + (i / 180) * (wMax - wMin);
    const spec =
      carrierW0 > 0.05
        ? 0.5 * pulseWidth * sincNorm(((w - carrierW0) * pulseWidth) / 2) +
          0.5 * pulseWidth * sincNorm(((w + carrierW0) * pulseWidth) / 2)
        : pulseWidth * sincNorm((w * pulseWidth) / 2);
    freqPts.push(`${i === 0 ? 'M' : 'L'}${fX(w).toFixed(1)},${fY(Math.abs(spec)).toFixed(1)}`);
  }

  const firstNull = (2 * Math.PI) / pulseWidth;
  const mainLobeBw = (4 * Math.PI) / pulseWidth;

  return (
    <div data-testid="ctft-sinc-visualizer" className="space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <span className="text-xs font-semibold text-[#ECEEF2]">
            CTFT Time–Frequency Reciprocity &amp; AM Carrier Modulation
          </span>
          <p className="text-[11px] text-[#9CA3AF]">
            Squeezing pulse width T in time stretches the sinc spectrum wider in frequency (Δt·Δω = const). Multiplying by cos(ω₀t) splits the spectrum in half and shifts copies to ±ω₀.
          </p>
        </div>
        <div className="flex flex-wrap gap-1">
          <button
            type="button"
            onClick={() => { setPulseWidth(3.0); setCarrierW0(0); }}
            className="px-2 py-0.5 text-[10.5px] font-mono rounded bg-[#111214] border border-[#262A34] text-[#C5CBD6] hover:border-sky-400/50"
          >
            Wide T=3 (Narrow Sinc)
          </button>
          <button
            type="button"
            onClick={() => { setPulseWidth(0.75); setCarrierW0(0); }}
            className="px-2 py-0.5 text-[10.5px] font-mono rounded bg-[#111214] border border-[#262A34] text-[#C5CBD6] hover:border-sky-400/50"
          >
            Narrow T=0.75 (Wide Sinc)
          </button>
          <button
            type="button"
            onClick={() => { setPulseWidth(2.0); setCarrierW0(7); }}
            className="px-2 py-0.5 text-[10.5px] font-mono rounded bg-amber-500/15 border border-amber-400/40 text-amber-200 hover:bg-amber-500/25"
          >
            AM Shift ω₀=7
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs text-[#C5CBD6]">
        <label className="p-2 rounded bg-[#111214] border border-[#262A34] space-y-1">
          <div className="flex justify-between font-mono tabular-nums">
            <span>Pulse Width T (on [−T/2, +T/2])</span>
            <span className="text-sky-300 font-semibold">T = {pulseWidth.toFixed(2)} s</span>
          </div>
          <input
            type="range"
            min={0.5}
            max={4.0}
            step={0.25}
            value={pulseWidth}
            onChange={(e) => setPulseWidth(Number(e.target.value))}
            className="w-full accent-sky-500"
          />
        </label>
        <label className="p-2 rounded bg-[#111214] border border-[#262A34] space-y-1">
          <div className="flex justify-between font-mono tabular-nums">
            <span>Carrier Modulation cos(ω₀t)</span>
            <span className="text-amber-300 font-semibold">
              {carrierW0 === 0 ? 'Baseband (ω₀ = 0)' : `ω₀ = ±${carrierW0.toFixed(0)} rad/s`}
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={8}
            step={1}
            value={carrierW0}
            onChange={(e) => setCarrierW0(Number(e.target.value))}
            className="w-full accent-amber-500"
          />
        </label>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <div className="rounded-lg bg-[#111214] border border-[#262A34] p-2 space-y-1">
          <div className="flex justify-between text-[10.5px] font-mono">
            <span className="text-sky-300 font-semibold">Time Domain: x(t)</span>
            <span className="text-[#9CA3AF]">
              rect(t/{pulseWidth.toFixed(1)}){carrierW0 > 0 ? `·cos(${carrierW0}t)` : ''}
            </span>
          </div>
          <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-32 rounded bg-[#0B0C0E]" role="img" aria-label="Time-domain rectangular or cosine-modulated pulse">
            <line x1={18} y1={tY(0)} x2={W - 18} y2={tY(0)} stroke="#374151" strokeWidth="1" />
            <line x1={tX(0)} y1={12} x2={tX(0)} y2={98} stroke="#374151" strokeWidth="1" strokeDasharray="2 2" />
            <path d={timePts.join(' ')} fill="none" stroke="#38BDF8" strokeWidth="2" />
            {[-3, -2, -1, 0, 1, 2, 3].map((tk) => (
              <text key={tk} x={tX(tk)} y={113} textAnchor="middle" className="fill-[#8B92A0] text-[8.5px] font-mono">
                {tk}
              </text>
            ))}
          </svg>
        </div>

        <div className="rounded-lg bg-[#111214] border border-[#262A34] p-2 space-y-1">
          <div className="flex justify-between text-[10.5px] font-mono">
            <span className="text-emerald-300 font-semibold">Frequency Domain: |X(jω)|</span>
            <span className="text-amber-300">
              {carrierW0 === 0 ? `1st null ±${firstNull.toFixed(1)}` : `Peaks at ±${carrierW0}`}
            </span>
          </div>
          <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-32 rounded bg-[#0B0C0E]" role="img" aria-label="CTFT magnitude spectrum showing sinc lobes and time-bandwidth reciprocity">
            <line x1={18} y1={98} x2={W - 18} y2={98} stroke="#374151" strokeWidth="1" />
            <line x1={fX(0)} y1={12} x2={fX(0)} y2={98} stroke="#374151" strokeWidth="1" strokeDasharray="2 2" />
            {carrierW0 === 0 && firstNull <= wMax && (
              <>
                <line x1={fX(firstNull)} y1={18} x2={fX(firstNull)} y2={98} stroke="#F59E0B" strokeWidth="1" strokeDasharray="2 2" />
                <line x1={fX(-firstNull)} y1={18} x2={fX(-firstNull)} y2={98} stroke="#F59E0B" strokeWidth="1" strokeDasharray="2 2" />
              </>
            )}
            <path d={freqPts.join(' ')} fill="none" stroke="#34D399" strokeWidth="2" />
            {[-12, -6, 0, 6, 12].map((wk) => (
              <text key={wk} x={fX(wk)} y={113} textAnchor="middle" className="fill-[#8B92A0] text-[8.5px] font-mono">
                {wk}
              </text>
            ))}
          </svg>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2 font-mono tabular-nums text-[11px]">
        <div className="p-2 rounded bg-[#111214] border border-[#262A34]">
          <div className="text-[10px] text-[var(--text-muted)]">Peak |X| (Area)</div>
          <div className="text-sky-300 font-semibold">{peakAmp.toFixed(2)}</div>
        </div>
        <div className="p-2 rounded bg-[#111214] border border-[#262A34]">
          <div className="text-[10px] text-[var(--text-muted)]">1st Null ±2π/T</div>
          <div className="text-amber-300 font-semibold">±{firstNull.toFixed(2)} rad/s</div>
        </div>
        <div className="p-2 rounded bg-[#111214] border border-[#262A34]">
          <div className="text-[10px] text-[var(--text-muted)]">Main Lobe 4π/T</div>
          <div className="text-emerald-300 font-semibold">{mainLobeBw.toFixed(2)} rad/s</div>
        </div>
      </div>
    </div>
  );
}
