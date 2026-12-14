import { memo, useState } from 'react';

interface EmSurfaceFluxLabProps {
  moduleId?: string;
  onSendToAnswer?: (value: string) => void;
}

export const EmSurfaceFluxLab = memo(function EmSurfaceFluxLab({
  moduleId,
  onSendToAnswer,
}: EmSurfaceFluxLabProps) {
  const [mode, setMode] = useState<'flux' | 'gauss'>(moduleId === 'em-m12' ? 'gauss' : 'flux');
  const [fxSlope, setFxSlope] = useState(-1);
  const [fySlope, setFySlope] = useState(-2);
  const [shadowArea, setShadowArea] = useState(4);
  const [radius, setRadius] = useState(2);
  const [divConst, setDivConst] = useState(-3);
  const [hemisphere, setHemisphere] = useState(false);

  const tiltFactor = Math.sqrt(fxSlope * fxSlope + fySlope * fySlope + 1);
  const surfaceArea = tiltFactor * shadowArea;
  // Default field F = <3, 0, 5> matching MA2072 UAS
  const fDotN = 3 * -fxSlope + 0 * -fySlope + 5 * 1;
  const openFlux = fDotN * shadowArea;

  const volume = ((hemisphere ? 2 : 4) / 3) * Math.PI * radius ** 3;
  const gaussFlux = divConst * volume;

  return (
    <div data-testid="em-surface-flux-visualizer" className="rounded-xl bg-[#0D1119] border border-white/[0.08] p-4 space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.07] pb-2.5">
        <div>
          <div className="text-[11px] font-mono uppercase tracking-wider text-rose-300 font-semibold">
            {mode === 'flux' ? 'Surface Area & Upward Flux Explorer (z = f(x, y))' : 'Gauss Divergence & Stokes Cap Explorer'}
          </div>
          <p className="text-xs text-[var(--text-secondary)]">
            {mode === 'flux'
              ? 'Adjust plane slopes f_x, f_y to watch N = ⟨−f_x, −f_y, 1⟩ and tilt factor √(f_x² + f_y² + 1) update.'
              : 'Toggle Sphere vs. Closed Hemisphere and adjust constant div(F) to verify ∭_W div(F) dV.'}
          </p>
        </div>
        <div className="flex gap-1.5 font-mono text-[11px]">
          <button
            type="button"
            onClick={() => setMode('flux')}
            className={`px-2.5 py-1 rounded ${mode === 'flux' ? 'bg-rose-500/20 border border-rose-400/45 text-rose-200' : 'bg-white/[0.04] text-[var(--text-muted)]'}`}
          >
            Open Flux
          </button>
          <button
            type="button"
            onClick={() => setMode('gauss')}
            className={`px-2.5 py-1 rounded ${mode === 'gauss' ? 'bg-rose-500/20 border border-rose-400/45 text-rose-200' : 'bg-white/[0.04] text-[var(--text-muted)]'}`}
          >
            Gauss / Stokes
          </button>
        </div>
      </div>

      {mode === 'flux' ? (
        <div className="grid grid-cols-1 md:grid-cols-[1.05fr_0.95fr] gap-4 items-center">
          <svg viewBox="0 0 270 160" className="w-full h-40 rounded-lg bg-black/35 border border-white/[0.07]">
            <polygon points="75,115 215,115 135,34" fill="#F43F5E" fillOpacity="0.16" stroke="#FB7185" strokeWidth="1.8" />
            <line x1="142" y1="84" x2="178" y2="48" stroke="#FBBF24" strokeWidth="2.4" strokeLinecap="round" />
            <circle cx="178" cy="48" r="3.5" fill="#FBBF24" />
            <text x="184" y="52" fill="#FDE68A" fontSize="9.5" fontFamily="ui-monospace, monospace">
              N = ⟨{-fxSlope}, {-fySlope}, 1⟩
            </text>
            <text x="14" y="142" fill="white" fillOpacity="0.6" fontSize="9.5" fontFamily="ui-monospace, monospace">
              dS = √({fxSlope * fxSlope + fySlope * fySlope + 1}) dA ≈ {tiltFactor.toFixed(2)} dA
            </text>
          </svg>
          <div className="space-y-2.5 text-xs font-mono">
            <label className="block space-y-1">
              <div className="flex justify-between"><span>Slope f_x</span><span className="text-rose-200">{fxSlope}</span></div>
              <input type="range" min={-3} max={3} step={1} value={fxSlope} onChange={(e) => setFxSlope(Number(e.target.value))} className="w-full accent-rose-400" />
            </label>
            <label className="block space-y-1">
              <div className="flex justify-between"><span>Slope f_y</span><span className="text-rose-200">{fySlope}</span></div>
              <input type="range" min={-3} max={3} step={1} value={fySlope} onChange={(e) => setFySlope(Number(e.target.value))} className="w-full accent-rose-400" />
            </label>
            <label className="block space-y-1">
              <div className="flex justify-between"><span>Shadow Area(R)</span><span className="text-rose-200">{shadowArea}</span></div>
              <input type="range" min={1} max={9} step={0.5} value={shadowArea} onChange={(e) => setShadowArea(Number(e.target.value))} className="w-full accent-rose-400" />
            </label>
            <div className="rounded-lg bg-white/[0.03] border border-white/[0.07] p-2.5 space-y-1 text-[11px]">
              <div>Surface Area = {surfaceArea.toFixed(2)}</div>
              <button
                type="button"
                onClick={() => onSendToAnswer?.(String(openFlux))}
                className="text-emerald-300 hover:underline block"
              >
                Flux (F=⟨3,0,5⟩) = {openFlux.toFixed(2)}
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-[1.05fr_0.95fr] gap-4 items-center">
          <svg viewBox="0 0 270 160" className="w-full h-40 rounded-lg bg-black/35 border border-white/[0.07]">
            {hemisphere ? (
              <path d="M75,105 A60,60 0 0,1 195,105 Z" fill="#F43F5E" fillOpacity="0.16" stroke="#FB7185" strokeWidth="1.8" />
            ) : (
              <circle cx="135" cy="80" r="52" fill="#F43F5E" fillOpacity="0.16" stroke="#FB7185" strokeWidth="1.8" />
            )}
            <ellipse cx="135" cy={hemisphere ? 105 : 80} rx={hemisphere ? 60 : 52} ry="14" fill="none" stroke="#38BDF8" strokeDasharray="3 3" />
            <text x="135" y="20" textAnchor="middle" fill="#FDE68A" fontSize="10" fontFamily="ui-monospace, monospace">
              {hemisphere ? `Closed Hemisphere R = ${radius}` : `Closed Sphere R = ${radius}`}
            </text>
          </svg>
          <div className="space-y-2.5 text-xs font-mono">
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() => setHemisphere(false)}
                className={`px-2 py-1 rounded text-[11px] ${!hemisphere ? 'bg-rose-500/20 border border-rose-400/45 text-rose-200' : 'bg-white/[0.04] text-[var(--text-muted)]'}`}
              >
                Full Sphere
              </button>
              <button
                type="button"
                onClick={() => setHemisphere(true)}
                className={`px-2 py-1 rounded text-[11px] ${hemisphere ? 'bg-rose-500/20 border border-rose-400/45 text-rose-200' : 'bg-white/[0.04] text-[var(--text-muted)]'}`}
              >
                Closed Hemisphere
              </button>
            </div>
            <label className="block space-y-1">
              <div className="flex justify-between"><span>Radius R</span><span className="text-rose-200">{radius}</span></div>
              <input type="range" min={1} max={3} step={1} value={radius} onChange={(e) => setRadius(Number(e.target.value))} className="w-full accent-rose-400" />
            </label>
            <label className="block space-y-1">
              <div className="flex justify-between"><span>Constant div(F)</span><span className="text-rose-200">{divConst}</span></div>
              <input type="range" min={-6} max={18} step={3} value={divConst} onChange={(e) => setDivConst(Number(e.target.value))} className="w-full accent-rose-400" />
            </label>
            <div className="rounded-lg bg-white/[0.03] border border-white/[0.07] p-2.5 space-y-1 text-[11px]">
              <button
                type="button"
                onClick={() => onSendToAnswer?.(gaussFlux.toFixed(3))}
                className="text-emerald-300 hover:underline block"
              >
                ∭ div(F) dV ≈ {gaussFlux.toFixed(2)}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
});
