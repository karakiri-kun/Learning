import { memo, useMemo, useState } from 'react';

interface EmVectorFieldLabProps {
  onSendToAnswer?: (value: string) => void;
}

type FieldPresetId = 'source' | 'vortex' | 'conservative' | 'mixed';

interface FieldSpec {
  readonly label: string;
  readonly evalVec: (x: number, y: number) => [number, number];
  readonly evalDiv: (x: number, y: number) => number;
  readonly evalCurlZ: (x: number, y: number) => number;
  readonly potentialNote: string;
}

const FIELDS: Record<FieldPresetId, FieldSpec> = {
  source: {
    label: 'Source ⟨x, y⟩',
    evalVec: (x, y) => [x, y],
    evalDiv: () => 2,
    evalCurlZ: () => 0,
    potentialNote: 'f(x, y) = ½(x² + y²)',
  },
  vortex: {
    label: 'Vortex ⟨−y, x⟩',
    evalVec: (x, y) => [-y, x],
    evalDiv: () => 0,
    evalCurlZ: () => 2,
    potentialNote: 'Non-conservative (curl_z = 2)',
  },
  conservative: {
    label: 'Grad ⟨2x, −2y⟩',
    evalVec: (x, y) => [2 * x, -2 * y],
    evalDiv: () => 0,
    evalCurlZ: () => 0,
    potentialNote: 'f(x, y) = x² − y² (harmonic)',
  },
  mixed: {
    label: 'MA2072 ⟨3xy, −2x⟩',
    evalVec: (x, y) => [3 * x * y, -2 * x],
    evalDiv: (_x, y) => 3 * y,
    evalCurlZ: (x, _y) => -2 - 3 * x,
    potentialNote: 'Non-conservative unless −2 − 3x = 0',
  },
};

export const EmVectorFieldLab = memo(function EmVectorFieldLab({ onSendToAnswer }: EmVectorFieldLabProps) {
  const [preset, setPreset] = useState<FieldPresetId>('source');
  const [px, setPx] = useState(1);
  const [py, setPy] = useState(1);

  const spec = FIELDS[preset];
  const vec = spec.evalVec(px, py);
  const divVal = spec.evalDiv(px, py);
  const curlZ = spec.evalCurlZ(px, py);

  const gridArrows = useMemo(() => {
    const pts: Array<{ x: number; y: number; dx: number; dy: number }> = [];
    for (let gx = -2; gx <= 2; gx++) {
      for (let gy = -2; gy <= 2; gy++) {
        const [fx, fy] = spec.evalVec(gx, gy);
        const mag = Math.hypot(fx, fy) || 1;
        const cap = Math.min(1, mag / 3) * 14;
        pts.push({
          x: 135 + gx * 42,
          y: 92 - gy * 32,
          dx: (fx / mag) * cap,
          dy: -(fy / mag) * cap,
        });
      }
    }
    return pts;
  }, [spec]);

  return (
    <div data-testid="em-vector-field-visualizer" className="rounded-xl bg-[#0D1119] border border-white/[0.08] p-4 space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.07] pb-2.5">
        <div>
          <div className="text-[11px] font-mono uppercase tracking-wider text-rose-300 font-semibold">
            Gradient, Divergence &amp; Curl Field Probe
          </div>
          <p className="text-xs text-[var(--text-secondary)]">
            Move probe (x, y) across vector fields to compare local expansion div(F) and swirl curl(F).
          </p>
        </div>
        <div className="flex flex-wrap gap-1">
          {(Object.keys(FIELDS) as FieldPresetId[]).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setPreset(key)}
              className={`px-2 py-1 rounded text-[11px] font-mono ${
                preset === key
                  ? 'bg-rose-500/20 border border-rose-400/45 text-rose-200'
                  : 'bg-white/[0.04] border border-white/[0.08] text-[var(--text-muted)]'
              }`}
            >
              {FIELDS[key].label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-[1.15fr_0.85fr] gap-4 items-center">
        <svg viewBox="0 0 270 184" className="w-full h-44 rounded-lg bg-black/35 border border-white/[0.07]">
          <line x1="15" y1="92" x2="255" y2="92" stroke="white" strokeOpacity="0.14" />
          <line x1="135" y1="12" x2="135" y2="172" stroke="white" strokeOpacity="0.14" />
          {gridArrows.map((a, idx) => (
            <g key={idx}>
              <line
                x1={a.x}
                y1={a.y}
                x2={a.x + a.dx}
                y2={a.y + a.dy}
                stroke="#38BDF8"
                strokeOpacity="0.7"
                strokeWidth="1.5"
                strokeLinecap="round"
              />
              <circle cx={a.x + a.dx} cy={a.y + a.dy} r="1.6" fill="#38BDF8" />
            </g>
          ))}
          <circle cx={135 + px * 42} cy={92 - py * 32} r="5" fill="#FB7185" stroke="white" strokeWidth="1" />
        </svg>

        <div className="space-y-3 text-xs font-mono">
          <label className="block space-y-1">
            <div className="flex justify-between"><span>Probe x</span><span className="text-rose-200">{px}</span></div>
            <input type="range" min={-2} max={2} step={0.5} value={px} onChange={(e) => setPx(Number(e.target.value))} className="w-full accent-rose-400" />
          </label>
          <label className="block space-y-1">
            <div className="flex justify-between"><span>Probe y</span><span className="text-rose-200">{py}</span></div>
            <input type="range" min={-2} max={2} step={0.5} value={py} onChange={(e) => setPy(Number(e.target.value))} className="w-full accent-rose-400" />
          </label>
          <div className="rounded-lg bg-white/[0.03] border border-white/[0.07] p-2.5 space-y-1 text-[11px]">
            <div>F({px}, {py}) = ⟨{vec[0].toFixed(2)}, {vec[1].toFixed(2)}⟩</div>
            <div className="flex justify-between">
              <span className="text-[var(--text-muted)]">div(F):</span>
              <button type="button" onClick={() => onSendToAnswer?.(String(divVal))} className="text-emerald-300 hover:underline">
                {divVal.toFixed(2)}
              </button>
            </div>
            <div className="flex justify-between">
              <span className="text-[var(--text-muted)]">curl_z(F):</span>
              <button type="button" onClick={() => onSendToAnswer?.(String(curlZ))} className="text-amber-300 hover:underline">
                {curlZ.toFixed(2)}
              </button>
            </div>
            <div className="text-[var(--text-secondary)] pt-1 border-t border-white/[0.06]">{spec.potentialNote}</div>
          </div>
        </div>
      </div>
    </div>
  );
});
