import { useState } from 'react';

function sincNorm(x: number): number {
  if (Math.abs(x) < 1e-6) return 1;
  return Math.sin(x) / x;
}

/** Signals M10: CTFT Rectangular Pulse <-> Sinc Duality & Carrier Modulation */
export function CtftSincVisualizer() {
  const [pulseWidth, setPulseWidth] = useState(2.0);
  const [carrierW0, setCarrierW0] = useState(0);

  const W = 250;
  const H = 166;

  // Time-domain x(t) = rect(t / T) * cos(w0 * t) for t in [-3.5, 3.5]
  const tMin = -3.5;
  const tMax = 3.5;
  const tX = (t: number) => 22 + ((t - tMin) / (tMax - tMin)) * (W - 44);
  const tY = (v: number) => 80 - v * 52;
  const timePts: string[] = [];
  const timeArea: string[] = [`M${tX(tMin).toFixed(1)},${tY(0).toFixed(1)}`];
  for (let i = 0; i <= 180; i++) {
    const t = tMin + (i / 180) * (tMax - tMin);
    const inPulse = Math.abs(t) <= pulseWidth / 2;
    const v = inPulse ? Math.cos(carrierW0 * t) : 0;
    const pt = `${tX(t).toFixed(1)},${tY(v).toFixed(1)}`;
    timePts.push(`${i === 0 ? 'M' : 'L'}${pt}`);
    timeArea.push(`L${pt}`);
  }
  timeArea.push(`L${tX(tMax).toFixed(1)},${tY(0).toFixed(1)} Z`);

  // Frequency-domain |X(jw)| for w in [-16, 16]
  const wMin = -16;
  const wMax = 16;
  const fX = (w: number) => 22 + ((w - wMin) / (wMax - wMin)) * (W - 44);
  const peakAmp = carrierW0 > 0.05 ? pulseWidth / 2 : pulseWidth;
  const fBase = 136;
  const fY = (v: number) => fBase - (v / Math.max(2, pulseWidth)) * 102;
  const freqPts: string[] = [];
  const freqArea: string[] = [`M${fX(wMin).toFixed(1)},${fBase}`];
  for (let i = 0; i <= 180; i++) {
    const w = wMin + (i / 180) * (wMax - wMin);
    const spec =
      carrierW0 > 0.05
        ? 0.5 * pulseWidth * sincNorm(((w - carrierW0) * pulseWidth) / 2) +
          0.5 * pulseWidth * sincNorm(((w + carrierW0) * pulseWidth) / 2)
        : pulseWidth * sincNorm((w * pulseWidth) / 2);
    const pt = `${fX(w).toFixed(1)},${fY(Math.abs(spec)).toFixed(1)}`;
    freqPts.push(`${i === 0 ? 'M' : 'L'}${pt}`);
    freqArea.push(`L${pt}`);
  }
  freqArea.push(`L${fX(wMax).toFixed(1)},${fBase} Z`);

  const firstNull = (2 * Math.PI) / pulseWidth;
  const mainLobeBw = (4 * Math.PI) / pulseWidth;

  const isWide = Math.abs(pulseWidth - 3.0) < 0.05 && carrierW0 === 0;
  const isNarrow = Math.abs(pulseWidth - 0.75) < 0.05 && carrierW0 === 0;
  const isAm = Math.abs(pulseWidth - 2.0) < 0.05 && carrierW0 === 7;

  return (
    <div data-testid="ctft-sinc-visualizer" className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-0.5 max-w-xl">
          <div className="text-sm font-semibold text-[#F5F7FA]">
            Short Pulse = Wide Frequency Spread (CTFT &amp; Radio Shift)
          </div>
          <p className="text-xs text-[#98A1B3]">
            A quick blip in time needs MANY frequencies to build its sharp edges — squeezing pulse width <span className="font-mono text-sky-300">T</span> narrower stretches the green frequency recipe wider! Turning up radio carrier <span className="font-mono text-amber-300">ω₀</span> shifts the signal onto a radio station channel at ±ω₀.
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => { setPulseWidth(3.0); setCarrierW0(0); }}
            className={`px-2.5 py-1 text-[11px] font-mono rounded-md whitespace-nowrap shrink-0 transition-colors ${
              isWide
                ? 'bg-sky-500/20 border border-sky-400/45 text-sky-200'
                : 'bg-white/[0.04] border border-white/[0.08] text-[#D1D7E2] hover:bg-white/[0.09]'
            }`}
          >
            Wide T=3
          </button>
          <button
            type="button"
            onClick={() => { setPulseWidth(0.75); setCarrierW0(0); }}
            className={`px-2.5 py-1 text-[11px] font-mono rounded-md whitespace-nowrap shrink-0 transition-colors ${
              isNarrow
                ? 'bg-sky-500/20 border border-sky-400/45 text-sky-200'
                : 'bg-white/[0.04] border border-white/[0.08] text-[#D1D7E2] hover:bg-white/[0.09]'
            }`}
          >
            Narrow T=0.75
          </button>
          <button
            type="button"
            onClick={() => { setPulseWidth(2.0); setCarrierW0(7); }}
            className={`px-2.5 py-1 text-[11px] font-mono rounded-md whitespace-nowrap shrink-0 transition-colors ${
              isAm
                ? 'bg-amber-500/20 border border-amber-400/45 text-amber-200'
                : 'bg-white/[0.04] border border-white/[0.08] text-[#D1D7E2] hover:bg-white/[0.09]'
            }`}
          >
            AM Shift ω₀=7
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
        <label className="space-y-1.5">
          <div className="flex justify-between font-mono tabular-nums">
            <span className="text-[#D1D7E2]">Pulse Width T (on [−T/2, +T/2])</span>
            <span className="text-sky-300 font-semibold">T = {pulseWidth.toFixed(2)} s</span>
          </div>
          <input
            type="range"
            min={0.5}
            max={4.0}
            step={0.25}
            value={pulseWidth}
            onChange={(e) => setPulseWidth(Number(e.target.value))}
            className="w-full accent-sky-400"
          />
        </label>
        <label className="space-y-1.5">
          <div className="flex justify-between font-mono tabular-nums">
            <span className="text-[#D1D7E2]">Carrier Modulation cos(ω₀t)</span>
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
            className="w-full accent-amber-400"
          />
        </label>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 min-w-0">
        <div className="min-w-0 rounded-lg bg-[#0B0E14] border border-white/[0.07] p-3 space-y-1.5">
          <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5 text-[11px] font-mono">
            <span className="text-sky-300 font-semibold">Time Domain: x(t)</span>
            <span className="text-[#98A1B3]">
              rect(t/{pulseWidth.toFixed(1)}){carrierW0 > 0 ? `·cos(${carrierW0}t)` : ''}
            </span>
          </div>
          <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-48" role="img" aria-label="Time-domain rectangular or cosine-modulated pulse">
            {[-3, -2, -1, 0, 1, 2, 3].map((tk) => (
              <g key={tk}>
                <line x1={tX(tk)} y1={16} x2={tX(tk)} y2={140} stroke="rgba(255,255,255,0.05)" />
                <text x={tX(tk)} y={155} textAnchor="middle" fill="#8B92A0" fontSize="9" fontFamily="monospace">
                  {tk}
                </text>
              </g>
            ))}
            <line x1={22} y1={tY(0)} x2={W - 22} y2={tY(0)} stroke="rgba(255,255,255,0.22)" />
            <line x1={tX(0)} y1={16} x2={tX(0)} y2={140} stroke="rgba(255,255,255,0.18)" strokeDasharray="3 3" />
            <path d={timeArea.join(' ')} fill="rgba(56,189,248,0.16)" />
            <path d={timePts.join(' ')} fill="none" stroke="#38BDF8" strokeWidth="2.2" />
            {/* Pulse width T bracket */}
            <line x1={tX(-pulseWidth / 2)} y1={22} x2={tX(pulseWidth / 2)} y2={22} stroke="#7DD3FC" strokeWidth="1.2" />
            <text x={tX(0)} y={16} textAnchor="middle" fill="#7DD3FC" fontSize="8.5" fontFamily="monospace" fontWeight="bold">
              width T = {pulseWidth.toFixed(2)}s
            </text>
          </svg>
        </div>

        <div className="min-w-0 rounded-lg bg-[#0B0E14] border border-white/[0.07] p-3 space-y-1.5">
          <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5 text-[11px] font-mono">
            <span className="text-emerald-300 font-semibold">Frequency Domain: |X(jω)|</span>
            <span className="text-amber-300">
              {carrierW0 === 0 ? `1st null ±${firstNull.toFixed(1)} rad/s` : `Shifted to ±${carrierW0} rad/s`}
            </span>
          </div>
          <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-48" role="img" aria-label="CTFT magnitude spectrum showing sinc lobes and time-bandwidth reciprocity">
            {[-12, -6, 0, 6, 12].map((wk) => (
              <g key={wk}>
                <line x1={fX(wk)} y1={18} x2={fX(wk)} y2={fBase} stroke="rgba(255,255,255,0.05)" />
                <text x={fX(wk)} y={155} textAnchor="middle" fill="#8B92A0" fontSize="9" fontFamily="monospace">
                  {wk}
                </text>
              </g>
            ))}
            <line x1={22} y1={fBase} x2={W - 22} y2={fBase} stroke="rgba(255,255,255,0.22)" />
            <line x1={fX(0)} y1={18} x2={fX(0)} y2={fBase} stroke="rgba(255,255,255,0.18)" strokeDasharray="3 3" />
            {carrierW0 === 0 && firstNull <= wMax && (
              <>
                <line x1={fX(firstNull)} y1={24} x2={fX(firstNull)} y2={fBase} stroke="#F59E0B" strokeWidth="1.2" strokeDasharray="3 2" />
                <line x1={fX(-firstNull)} y1={24} x2={fX(-firstNull)} y2={fBase} stroke="#F59E0B" strokeWidth="1.2" strokeDasharray="3 2" />
                <line x1={fX(-firstNull)} y1={24} x2={fX(firstNull)} y2={24} stroke="#F59E0B" strokeWidth="1.2" />
                <text x={fX(0)} y={18} textAnchor="middle" fill="#FDE68A" fontSize="8.5" fontFamily="monospace" fontWeight="bold">
                  Main lobe = {mainLobeBw.toFixed(1)} rad/s
                </text>
              </>
            )}
            {carrierW0 > 0.05 && (
              <>
                <line x1={fX(carrierW0)} y1={24} x2={fX(carrierW0)} y2={fBase} stroke="#F59E0B" strokeWidth="1.2" strokeDasharray="3 2" />
                <line x1={fX(-carrierW0)} y1={24} x2={fX(-carrierW0)} y2={fBase} stroke="#F59E0B" strokeWidth="1.2" strokeDasharray="3 2" />
                <text x={fX(carrierW0)} y={18} textAnchor="middle" fill="#FDE68A" fontSize="8.5" fontFamily="monospace">+ω₀</text>
                <text x={fX(-carrierW0)} y={18} textAnchor="middle" fill="#FDE68A" fontSize="8.5" fontFamily="monospace">−ω₀</text>
              </>
            )}
            <path d={freqArea.join(' ')} fill="rgba(16,185,129,0.20)" />
            <path d={freqPts.join(' ')} fill="none" stroke="#34D399" strokeWidth="2.2" />
          </svg>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-3 pt-2 border-t border-white/[0.06] font-mono tabular-nums text-xs">
        <div className="min-w-0">
          <div className="text-[10.5px] text-[#98A1B3]">Peak |X| (Area)</div>
          <div className="text-sky-300 font-semibold text-sm">{peakAmp.toFixed(2)}</div>
        </div>
        <div className="min-w-0">
          <div className="text-[10.5px] text-[#98A1B3]">1st Null ±2π/T</div>
          <div className="text-amber-300 font-semibold text-sm">±{firstNull.toFixed(2)} rad/s</div>
        </div>
        <div className="min-w-0">
          <div className="text-[10.5px] text-[#98A1B3]">Main Lobe 4π/T</div>
          <div className="text-emerald-300 font-semibold text-sm">{mainLobeBw.toFixed(2)} rad/s</div>
        </div>
      </div>

      <div className="pt-2 border-t border-white/[0.06] text-[11.5px] text-[#A8B0BE] space-y-1">
        <p className="leading-relaxed">
          <span className="font-mono text-sky-300">T</span> = pulse duration in seconds ·{' '}
          <span className="font-mono text-emerald-300">ω</span> = angular frequency (rad/s) ·{' '}
          <span className="font-mono text-amber-300">ω₀</span> = cosine carrier shift
        </p>
        <div className="font-mono text-[11px] text-[#E6EBF3] tabular-nums">
          {carrierW0 === 0
            ? `X(jω) = T·sinc(ωT/2) = ${pulseWidth.toFixed(2)}·sin(${(pulseWidth / 2).toFixed(2)}ω) / (${(pulseWidth / 2).toFixed(2)}ω) → nulls at ±2π/${pulseWidth.toFixed(2)} = ±${firstNull.toFixed(2)}`
            : `Modulation: x(t)·cos(${carrierW0}t) ⇔ ½[X(j(ω−${carrierW0})) + X(j(ω+${carrierW0}))] (half height = ${peakAmp.toFixed(2)})`}
        </div>
      </div>
    </div>
  );
}
