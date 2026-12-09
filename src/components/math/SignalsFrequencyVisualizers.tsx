import { useState } from 'react';

function sincNorm(x: number): number {
  if (Math.abs(x) < 1e-6) return 1;
  return Math.sin(x) / x;
}

/** Signals M10: CTFT Rectangular Pulse <-> Sinc Duality & Carrier Modulation */
export function CtftSincVisualizer() {
  const [pulseWidth, setPulseWidth] = useState(2.0);
  const [carrierW0, setCarrierW0] = useState(0);

  const W = 176;
  const H = 114;

  // Time-domain x(t) = rect(t / T) * cos(w0 * t) for t in [-3.5, 3.5]
  const tMin = -3.5;
  const tMax = 3.5;
  const tX = (t: number) => 12 + ((t - tMin) / (tMax - tMin)) * (W - 24);
  const tY = (v: number) => H / 2 - v * 36;
  const timePts: string[] = [];
  for (let i = 0; i <= 140; i++) {
    const t = tMin + (i / 140) * (tMax - tMin);
    const inPulse = Math.abs(t) <= pulseWidth / 2;
    const v = inPulse ? Math.cos(carrierW0 * t) : 0;
    timePts.push(`${i === 0 ? 'M' : 'L'}${tX(t).toFixed(1)},${tY(v).toFixed(1)}`);
  }

  // Frequency-domain X(jw) for w in [-16, 16]
  const wMin = -16;
  const wMax = 16;
  const fX = (w: number) => 12 + ((w - wMin) / (wMax - wMin)) * (W - 24);
  const peakAmp = carrierW0 > 0.05 ? pulseWidth / 2 : pulseWidth;
  const fY = (v: number) => H - 22 - (v / Math.max(2, pulseWidth)) * 68;
  const freqPts: string[] = [];
  for (let i = 0; i <= 160; i++) {
    const w = wMin + (i / 160) * (wMax - wMin);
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
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3 text-xs text-[#C5CBD6]">
        <label className="space-y-1">
          <div className="flex justify-between font-mono tabular-nums">
            <span>Pulse Width T</span>
            <span className="text-sky-300">T = {pulseWidth.toFixed(1)} s</span>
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
        <label className="space-y-1">
          <div className="flex justify-between font-mono tabular-nums">
            <span>Carrier cos(ω₀t)</span>
            <span className="text-amber-300">ω₀ = {carrierW0.toFixed(1)}</span>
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

      <div className="grid grid-cols-2 gap-2">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="w-full h-28 rounded bg-[#111214] border border-[#262A34]"
          role="img"
          aria-label="Time-domain rectangular or cosine-modulated pulse"
        >
          <line x1={12} y1={H / 2} x2={W - 12} y2={H / 2} stroke="#374151" strokeWidth="1" />
          <line x1={tX(0)} y1={14} x2={tX(0)} y2={H - 14} stroke="#374151" strokeWidth="1" />
          <path d={timePts.join(' ')} fill="none" stroke="#38BDF8" strokeWidth="1.9" />
          <text x={10} y={14} className="fill-[#8B92A0] text-[8.5px] font-mono">
            x(t) = rect(t/T){carrierW0 > 0 ? '·cos(ω₀t)' : ''}
          </text>
        </svg>

        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="w-full h-28 rounded bg-[#111214] border border-[#262A34]"
          role="img"
          aria-label="CTFT magnitude spectrum showing sinc lobes and time-bandwidth reciprocity"
        >
          <line x1={12} y1={H - 22} x2={W - 12} y2={H - 22} stroke="#374151" strokeWidth="1" />
          <line x1={fX(0)} y1={14} x2={fX(0)} y2={H - 14} stroke="#374151" strokeWidth="1" />
          {carrierW0 === 0 && firstNull <= wMax && (
            <>
              <line
                x1={fX(firstNull)}
                y1={20}
                x2={fX(firstNull)}
                y2={H - 18}
                stroke="#F59E0B"
                strokeWidth="1"
                strokeDasharray="2 2"
              />
              <line
                x1={fX(-firstNull)}
                y1={20}
                x2={fX(-firstNull)}
                y2={H - 18}
                stroke="#F59E0B"
                strokeWidth="1"
                strokeDasharray="2 2"
              />
            </>
          )}
          <path d={freqPts.join(' ')} fill="none" stroke="#34D399" strokeWidth="1.9" />
          <text x={10} y={14} className="fill-[#8B92A0] text-[8.5px] font-mono">
            |X(jω)| (narrower T → wider sinc)
          </text>
        </svg>
      </div>

      <div className="grid grid-cols-3 gap-2 font-mono tabular-nums text-[11px]">
        <div className="p-2 rounded bg-[#111214] border border-[#262A34]">
          <div className="text-[10px] text-[var(--text-muted)]">Peak |X|</div>
          <div className="text-sky-300 font-semibold">{peakAmp.toFixed(2)}</div>
        </div>
        <div className="p-2 rounded bg-[#111214] border border-[#262A34]">
          <div className="text-[10px] text-[var(--text-muted)]">1st Null 2π/T</div>
          <div className="text-amber-300 font-semibold">{firstNull.toFixed(2)} rad/s</div>
        </div>
        <div className="p-2 rounded bg-[#111214] border border-[#262A34]">
          <div className="text-[10px] text-[var(--text-muted)]">Main Lobe 4π/T</div>
          <div className="text-emerald-300 font-semibold">{mainLobeBw.toFixed(2)} rad/s</div>
        </div>
      </div>
    </div>
  );
}
