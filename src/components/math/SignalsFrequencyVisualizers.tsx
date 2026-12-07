import { useState } from 'react';

type RocMode = 'causal' | 'anticausal' | 'strip';

function drawCross(cx: number, cy: number, size: number, color: string) {
  return (
    <g stroke={color} strokeWidth="2" strokeLinecap="round">
      <line x1={cx - size} y1={cy - size} x2={cx + size} y2={cy + size} />
      <line x1={cx - size} y1={cy + size} x2={cx + size} y2={cy - size} />
    </g>
  );
}

/** Signals M7: Interactive s-Plane Pole/ROC Explorer & Damping Ratio Visualizer */
export function LaplaceSPlaneVisualizer() {
  const [sigma0, setSigma0] = useState(-0.6);
  const [omega0, setOmega0] = useState(2.5);
  const [rocMode, setRocMode] = useState<RocMode>('causal');

  // Secondary pole for two-sided strip ROC
  const sigma2 = sigma0 < 0.8 ? 1.2 : -1.2;
  const stripLeft = Math.min(sigma0, sigma2);
  const stripRight = Math.max(sigma0, sigma2);

  const stable =
    rocMode === 'causal'
      ? sigma0 < -0.001
      : rocMode === 'anticausal'
        ? sigma0 > 0.001
        : stripLeft < -0.001 && stripRight > 0.001;

  const wn = Math.hypot(sigma0, omega0);
  const zeta = wn > 1e-6 ? -sigma0 / wn : 0;

  // s-plane mapping: Re(s) in [-2.5, 2.5], Im(s) in [-6, 6]
  const sW = 152;
  const sH = 128;
  const sX = (re: number) => 16 + ((re + 2.5) / 5.0) * (sW - 32);
  const sY = (im: number) => sH / 2 - (im / 6.5) * (sH / 2 - 14);

  const rocRectX =
    rocMode === 'causal'
      ? sX(sigma0)
      : rocMode === 'anticausal'
        ? 16
        : sX(stripLeft);
  const rocRectW =
    rocMode === 'causal'
      ? Math.max(0, sW - 16 - sX(sigma0))
      : rocMode === 'anticausal'
        ? Math.max(0, sX(sigma0) - 16)
        : Math.max(0, sX(stripRight) - sX(stripLeft));

  // Time-domain h(t) plot over t in [-3, 3]
  const tW = 200;
  const tH = 128;
  const tMin = -3;
  const tMax = 3;
  const tX = (t: number) => 14 + ((t - tMin) / (tMax - tMin)) * (tW - 28);

  const samples: Array<{ t: number; v: number }> = [];
  for (let i = 0; i <= 120; i++) {
    const t = tMin + (i / 120) * (tMax - tMin);
    let v = 0;
    if (rocMode === 'causal') {
      if (t >= 0) {
        const env = Math.exp(Math.max(-6, Math.min(2.2, sigma0 * t)));
        v = env * (omega0 > 0.05 ? Math.cos(omega0 * t) : 1);
      }
    } else if (rocMode === 'anticausal') {
      if (t <= 0) {
        const env = Math.exp(Math.max(-6, Math.min(2.2, sigma0 * t)));
        v = -env * (omega0 > 0.05 ? Math.cos(omega0 * t) : 1);
      }
    } else {
      // Two-sided: right-sided from left pole + left-sided from right pole
      if (t >= 0) {
        v = Math.exp(Math.max(-6, Math.min(2.2, stripLeft * t))) * (omega0 > 0.05 && stripLeft === sigma0 ? Math.cos(omega0 * t) : 1);
      } else {
        v = Math.exp(Math.max(-6, Math.min(2.2, stripRight * t)));
      }
    }
    samples.push({ t, v });
  }
  const maxAbs = Math.max(1.2, ...samples.map((p) => Math.abs(p.v)));
  const tY = (v: number) => tH / 2 - (v / maxAbs) * (tH / 2 - 18);
  const wavePath = samples
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'}${tX(p.t).toFixed(1)},${tY(p.v).toFixed(1)}`)
    .join(' ');

  const rocLabel =
    rocMode === 'causal'
      ? `Re(s) > ${sigma0.toFixed(1)}`
      : rocMode === 'anticausal'
        ? `Re(s) < ${sigma0.toFixed(1)}`
        : `${stripLeft.toFixed(1)} < Re(s) < ${stripRight.toFixed(1)}`;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <span className="text-[11px] font-medium text-[#C5CBD6]">
          Laplace s-Plane Poles, ROC &amp; Impulse Response
        </span>
        <div className="flex gap-1">
          {([
            { id: 'causal', label: 'Causal' },
            { id: 'anticausal', label: 'Anti-Causal' },
            { id: 'strip', label: 'Two-Sided' },
          ] as const).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setRocMode(opt.id)}
              className={`px-2 py-0.5 text-[11px] rounded border transition-colors ${
                rocMode === opt.id
                  ? 'bg-sky-500/20 border-sky-400/50 text-sky-200'
                  : 'bg-[#111214] border-[#262A34] text-[#9CA3AF]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 text-xs text-[#C5CBD6]">
        <label className="space-y-1">
          <div className="flex justify-between font-mono tabular-nums">
            <span>Real part σ₀</span>
            <span className={sigma0 < 0 ? 'text-emerald-300' : 'text-rose-300'}>
              {sigma0 >= 0 ? `+${sigma0.toFixed(1)}` : sigma0.toFixed(1)}
            </span>
          </div>
          <input
            type="range"
            min={-2.0}
            max={1.5}
            step={0.1}
            value={sigma0}
            onChange={(e) => setSigma0(Number(e.target.value))}
            className="w-full accent-sky-500"
          />
        </label>
        <label className="space-y-1">
          <div className="flex justify-between font-mono tabular-nums">
            <span>Oscillation ω₀</span>
            <span className="text-indigo-300">{omega0.toFixed(1)} rad/s</span>
          </div>
          <input
            type="range"
            min={0}
            max={5.5}
            step={0.5}
            value={omega0}
            onChange={(e) => setOmega0(Number(e.target.value))}
            className="w-full accent-indigo-500"
          />
        </label>
      </div>

      <div className="grid grid-cols-[152px_1fr] gap-2">
        <svg
          viewBox={`0 0 ${sW} ${sH}`}
          className="w-full h-32 rounded bg-[#111214] border border-[#262A34]"
          role="img"
          aria-label="Laplace s-plane showing poles, region of convergence, and j-omega stability axis"
        >
          <rect
            x={rocRectX}
            y={12}
            width={rocRectW}
            height={sH - 24}
            fill={stable ? 'rgba(16, 185, 129, 0.14)' : 'rgba(251, 113, 133, 0.12)'}
          />
          <line x1={16} y1={sH / 2} x2={sW - 16} y2={sH / 2} stroke="#374151" strokeWidth="1" />
          <line
            x1={sX(0)}
            y1={12}
            x2={sX(0)}
            y2={sH - 12}
            stroke={stable ? '#34D399' : '#6B7280'}
            strokeWidth={stable ? '1.6' : '1.1'}
            strokeDasharray="3 2"
          />
          <line
            x1={sX(sigma0)}
            y1={12}
            x2={sX(sigma0)}
            y2={sH - 12}
            stroke="#38BDF8"
            strokeWidth="1"
            strokeDasharray="2 2"
          />
          {rocMode === 'strip' && (
            <>
              <line
                x1={sX(sigma2)}
                y1={12}
                x2={sX(sigma2)}
                y2={sH - 12}
                stroke="#F59E0B"
                strokeWidth="1"
                strokeDasharray="2 2"
              />
              {drawCross(sX(sigma2), sY(0), 3.5, '#F59E0B')}
            </>
          )}
          {drawCross(sX(sigma0), sY(omega0), 3.8, stable ? '#38BDF8' : '#FB7185')}
          {omega0 > 0.05 && drawCross(sX(sigma0), sY(-omega0), 3.8, stable ? '#38BDF8' : '#FB7185')}
          <text x={8} y={13} className="fill-[#8B92A0] text-[9px] font-mono">
            s-plane
          </text>
          <text x={sX(0) + 3} y={20} className="fill-[#34D399] text-[8.5px] font-mono">
            jω
          </text>
        </svg>

        <svg
          viewBox={`0 0 ${tW} ${tH}`}
          className="w-full h-32 rounded bg-[#111214] border border-[#262A34]"
          role="img"
          aria-label="Continuous-time impulse response h(t) corresponding to selected s-plane poles and ROC"
        >
          <line x1={14} y1={tH / 2} x2={tW - 14} y2={tH / 2} stroke="#374151" strokeWidth="1" />
          <line x1={tX(0)} y1={14} x2={tX(0)} y2={tH - 14} stroke="#374151" strokeWidth="1" />
          <path
            d={wavePath}
            fill="none"
            stroke={stable ? '#34D399' : '#FB7185'}
            strokeWidth="2"
          />
          <text x={14} y={14} className="fill-[#8B92A0] text-[9px] font-mono">
            h(t) for t ∈ [−3, 3]
          </text>
        </svg>
      </div>

      <div className="grid grid-cols-3 gap-2 font-mono tabular-nums text-[11px]">
        <div className="p-2 rounded bg-[#111214] border border-[#262A34]">
          <div className="text-[10px] text-[var(--text-muted)]">ROC</div>
          <div className="text-sky-300 truncate">{rocLabel}</div>
        </div>
        <div className="p-2 rounded bg-[#111214] border border-[#262A34]">
          <div className="text-[10px] text-[var(--text-muted)]">BIBO &amp; CTFT</div>
          <div className={stable ? 'text-emerald-300 font-semibold' : 'text-rose-300 font-semibold'}>
            {stable ? 'Stable (jω ∈ ROC)' : 'Unstable'}
          </div>
        </div>
        <div className="p-2 rounded bg-[#111214] border border-[#262A34]">
          <div className="text-[10px] text-[var(--text-muted)]">Damping ζ</div>
          <div className="text-[#ECEEF2]">
            {omega0 > 0.05 ? `${zeta.toFixed(2)} (ωₙ=${wn.toFixed(1)})` : 'Real pole'}
          </div>
        </div>
      </div>
    </div>
  );
}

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
