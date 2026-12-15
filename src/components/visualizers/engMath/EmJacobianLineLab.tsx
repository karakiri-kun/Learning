import { memo, useState } from 'react';

interface EmJacobianLineLabProps {
  moduleId?: string;
  onSendToAnswer?: (value: string) => void;
}

export const EmJacobianLineLab = memo(function EmJacobianLineLab({
  moduleId,
  onSendToAnswer,
}: EmJacobianLineLabProps) {
  const [mode, setMode] = useState<'jacobian' | 'green'>(moduleId === 'em-m10' ? 'green' : 'jacobian');
  const [scaleA, setScaleA] = useState(1);
  const [radius, setRadius] = useState(2);
  const [nxMy, setNxMy] = useState(14);

  // Linear uv map: u = y - scaleA * x, v = y + scaleA * x => det(d(u,v)/d(x,y)) = -2 * scaleA
  const detUvXy = -2 * scaleA;
  const jacXyUv = Math.abs(1 / detUvXy);

  const diskArea = Math.PI * radius * radius;
  const circulation = nxMy * diskArea;

  return (
    <div data-testid="em-jacobian-line-visualizer" className="rounded-xl bg-[#0D1119] border border-white/[0.08] p-4 space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.07] pb-2.5">
        <div>
          <div className="text-[11px] font-mono uppercase tracking-wider text-rose-300 font-semibold">
            {mode === 'jacobian' ? 'Jacobian Area Distortion |∂(x,y)/∂(u,v)|' : 'Green’s Theorem Loop ↔ Area Equivalence'}
          </div>
          <p className="text-xs text-[var(--text-secondary)]">
            {mode === 'jacobian'
              ? 'Compare transformed region area scaling |J| = 1 / |det(∂(u,v)/∂(x,y))|.'
              : 'Sweep radius R and microscopic curl (∂N/∂x − ∂M/∂y) to compute closed-loop circulation.'}
          </p>
        </div>
        <div className="flex gap-1.5 font-mono text-[11px]">
          <button
            type="button"
            onClick={() => setMode('jacobian')}
            className={`px-2.5 py-1 rounded ${mode === 'jacobian' ? 'bg-rose-500/20 border border-rose-400/45 text-rose-200' : 'bg-white/[0.04] text-[var(--text-muted)]'}`}
          >
            Jacobian |J|
          </button>
          <button
            type="button"
            onClick={() => setMode('green')}
            className={`px-2.5 py-1 rounded ${mode === 'green' ? 'bg-rose-500/20 border border-rose-400/45 text-rose-200' : 'bg-white/[0.04] text-[var(--text-muted)]'}`}
          >
            Green’s Loop
          </button>
        </div>
      </div>

      {mode === 'jacobian' ? (
        <div className="grid grid-cols-1 md:grid-cols-[1.1fr_0.9fr] gap-4 items-center">
          <svg viewBox="0 0 270 160" className="w-full h-40 rounded-lg bg-black/35 border border-white/[0.07]">
            <polygon
              points="40,120 85,75 40,30 -5,75"
              transform="translate(30,0)"
              fill="#38BDF8"
              fillOpacity="0.16"
              stroke="#38BDF8"
              strokeWidth="1.6"
            />
            <path d="M124 75H158M152 69L159 75L152 81" stroke="#FB7185" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
            <rect x="172" y="34" width="74" height="74" fill="#F43F5E" fillOpacity="0.16" stroke="#FB7185" strokeWidth="1.6" />
            <text x="70" y="142" textAnchor="middle" fill="#38BDF8" fontSize="9.5" fontFamily="ui-monospace, monospace">xy-Diamond D</text>
            <text x="209" y="142" textAnchor="middle" fill="#FB7185" fontSize="9.5" fontFamily="ui-monospace, monospace">uv-Box D*</text>
          </svg>
          <div className="space-y-3 text-xs font-mono">
            <label className="block space-y-1">
              <div className="flex justify-between">
                <span>u = y − a·x, v = y + a·x (a)</span>
                <span className="text-rose-200">{scaleA}</span>
              </div>
              <input type="range" min={1} max={4} step={0.5} value={scaleA} onChange={(e) => setScaleA(Number(e.target.value))} className="w-full accent-rose-400" />
            </label>
            <div className="rounded-lg bg-white/[0.03] border border-white/[0.07] p-2.5 space-y-1 text-[11px]">
              <div>∂(u,v)/∂(x,y) = {detUvXy.toFixed(2)}</div>
              <button
                type="button"
                onClick={() => onSendToAnswer?.(jacXyUv.toFixed(4))}
                className="text-emerald-300 hover:underline block"
              >
                |∂(x,y)/∂(u,v)| = {jacXyUv.toFixed(4)}
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-[1.1fr_0.9fr] gap-4 items-center">
          <svg viewBox="0 0 270 160" className="w-full h-40 rounded-lg bg-black/35 border border-white/[0.07]">
            <circle cx="135" cy="80" r={Math.min(62, radius * 16)} fill="#F43F5E" fillOpacity="0.16" stroke="#FB7185" strokeWidth="2" />
            <path d="M135 20L142 25L135 30" fill="none" stroke="#FB7185" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
            <text x="135" y="84" textAnchor="middle" fill="#FDE68A" fontSize="10" fontFamily="ui-monospace, monospace">
              R = {radius} · CCW ∂D
            </text>
          </svg>
          <div className="space-y-2.5 text-xs font-mono">
            <label className="block space-y-1">
              <div className="flex justify-between"><span>Disk Radius R</span><span className="text-rose-200">{radius}</span></div>
              <input type="range" min={1} max={4} step={1} value={radius} onChange={(e) => setRadius(Number(e.target.value))} className="w-full accent-rose-400" />
            </label>
            <label className="block space-y-1">
              <div className="flex justify-between"><span>∂N/∂x − ∂M/∂y</span><span className="text-rose-200">{nxMy}</span></div>
              <input type="range" min={-10} max={20} step={2} value={nxMy} onChange={(e) => setNxMy(Number(e.target.value))} className="w-full accent-rose-400" />
            </label>
            <div className="rounded-lg bg-white/[0.03] border border-white/[0.07] p-2.5 space-y-1 text-[11px]">
              <div>Area(D) = {(radius * radius).toFixed(0)}π ≈ {diskArea.toFixed(2)}</div>
              <button
                type="button"
                onClick={() => onSendToAnswer?.(circulation.toFixed(2))}
                className="text-emerald-300 hover:underline block"
              >
                ∮ F·dr = {(nxMy * radius * radius).toFixed(0)}π ≈ {circulation.toFixed(2)}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
});
