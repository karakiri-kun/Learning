import { memo, useMemo, useState } from 'react';

interface EmEigenTransformLabProps {
  moduleId?: string;
  onSendToAnswer?: (value: string) => void;
}

type EigenPresetId = 'sym-2112' | 'leslie' | 'stable-upper';

const EIGEN_PRESETS: Record<
  EigenPresetId,
  { label: string; a: number; b: number; c: number; d: number; hint: string }
> = {
  'sym-2112': { label: '[[2,1],[1,2]] (λ=3, 1)', a: 2, b: 1, c: 1, d: 2, hint: 'Eigenvectors at 45° and 135°' },
  leslie: { label: 'Leslie [[0,2],[0.5,1.5]]', a: 0, b: 2, c: 0.5, d: 1.5, hint: 'Dominant λ₁ = 2' },
  'stable-upper': { label: '[[0.6,0.4],[0,0.2]]', a: 0.6, b: 0.4, c: 0, d: 0.2, hint: 'Eigenvalues 0.6, 0.2 (< 1)' },
};

export const EmEigenTransformLab = memo(function EmEigenTransformLab({
  moduleId,
  onSendToAnswer,
}: EmEigenTransformLabProps) {
  const defaultMode = moduleId === 'em-m5' ? 'rhkd' : 'eigen';
  const [mode, setMode] = useState<'eigen' | 'rhkd'>(defaultMode);
  const [preset, setPreset] = useState<EigenPresetId>('sym-2112');
  const [thetaDeg, setThetaDeg] = useState(45);
  const [w1, setW1] = useState(2);
  const [w2, setW2] = useState(4);

  const mat = EIGEN_PRESETS[preset];
  const rad = (thetaDeg * Math.PI) / 180;
  const vx = Math.cos(rad);
  const vy = Math.sin(rad);
  const avx = mat.a * vx + mat.b * vy;
  const avy = mat.c * vx + mat.d * vy;

  const eigenAlignment = useMemo(() => {
    const normAv = Math.hypot(avx, avy);
    if (normAv < 1e-6) return { aligned: true, lambdaApprox: 0 };
    const cross = Math.abs(vx * avy - vy * avx);
    const dot = vx * avx + vy * avy;
    return { aligned: cross < 0.06 * normAv, lambdaApprox: dot };
  }, [avx, avy, vx, vy]);

  // Weighted RHKD unit ball: w1 x^2 + w2 y^2 = 1 => semi-axes 1/sqrt(w1), 1/sqrt(w2)
  const sampleU = [2, -1] as const;
  const weightedNormSq = w1 * sampleU[0] ** 2 + w2 * sampleU[1] ** 2;
  const weightedNorm = Math.sqrt(weightedNormSq);
  const orthDir = [-w2 * sampleU[1], w1 * sampleU[0]] as const;

  const cx = 135;
  const cy = 92;
  const scale = 28;

  return (
    <div data-testid="em-eigen-transform-visualizer" className="rounded-xl bg-[#0D1119] border border-white/[0.08] p-4 space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.07] pb-2.5">
        <div>
          <div className="text-[11px] font-mono uppercase tracking-wider text-rose-300 font-semibold">
            {mode === 'eigen' ? '2D Eigenvector Alignment Explorer (Av = λv)' : 'Weighted Inner Product (RHKD) Unit Ball Lab'}
          </div>
          <p className="text-xs text-[var(--text-secondary)]">
            {mode === 'eigen'
              ? 'Rotate probe vector v until Av lines up parallel with v to locate eigenvectors.'
              : 'Tune positive weights w₁, w₂ in ⟨u, v⟩ = w₁u₁v₁ + w₂u₂v₂ and inspect unit ellipse & orthogonality.'}
          </p>
        </div>
        <div className="flex gap-1.5 font-mono text-[11px]">
          <button
            type="button"
            onClick={() => setMode('eigen')}
            className={`px-2.5 py-1 rounded ${mode === 'eigen' ? 'bg-rose-500/20 border border-rose-400/45 text-rose-200' : 'bg-white/[0.04] text-[var(--text-muted)]'}`}
          >
            Eigen (Av ∥ v)
          </button>
          <button
            type="button"
            onClick={() => setMode('rhkd')}
            className={`px-2.5 py-1 rounded ${mode === 'rhkd' ? 'bg-rose-500/20 border border-rose-400/45 text-rose-200' : 'bg-white/[0.04] text-[var(--text-muted)]'}`}
          >
            Weighted RHKD
          </button>
        </div>
      </div>

      {mode === 'eigen' ? (
        <div className="grid grid-cols-1 md:grid-cols-[1.1fr_0.9fr] gap-4 items-center">
          <svg viewBox="0 0 270 184" className="w-full h-44 rounded-lg bg-black/35 border border-white/[0.07]">
            <line x1="15" y1={cy} x2="255" y2={cy} stroke="white" strokeOpacity="0.14" />
            <line x1={cx} y1="12" x2={cx} y2="172" stroke="white" strokeOpacity="0.14" />
            <circle cx={cx} cy={cy} r={scale} fill="none" stroke="white" strokeOpacity="0.12" strokeDasharray="3 3" />
            <line
              x1={cx}
              y1={cy}
              x2={cx + avx * scale}
              y2={cy - avy * scale}
              stroke="#FBBF24"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
            <line
              x1={cx}
              y1={cy}
              x2={cx + vx * scale}
              y2={cy - vy * scale}
              stroke="#FB7185"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
            <circle cx={cx + vx * scale} cy={cy - vy * scale} r="3.5" fill="#FB7185" />
            <circle cx={cx + avx * scale} cy={cy - avy * scale} r="3.5" fill="#FBBF24" />
            <text x="14" y="20" fill="#FB7185" fontSize="10" fontFamily="ui-monospace, monospace">v (rose)</text>
            <text x="14" y="34" fill="#FBBF24" fontSize="10" fontFamily="ui-monospace, monospace">Av (amber)</text>
            {eigenAlignment.aligned && (
              <text x="256" y="20" textAnchor="end" fill="#34D399" fontSize="10" fontFamily="ui-monospace, monospace" fontWeight="700">
                EIGENVECTOR! λ≈{eigenAlignment.lambdaApprox.toFixed(2)}
              </text>
            )}
          </svg>

          <div className="space-y-3 text-xs font-mono">
            <div className="flex flex-wrap gap-1">
              {(Object.keys(EIGEN_PRESETS) as EigenPresetId[]).map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setPreset(key)}
                  className={`px-2 py-1 rounded text-[11px] ${
                    preset === key
                      ? 'bg-rose-500/20 border border-rose-400/45 text-rose-200'
                      : 'bg-white/[0.04] border border-white/[0.08] text-[var(--text-muted)]'
                  }`}
                >
                  {EIGEN_PRESETS[key].label}
                </button>
              ))}
            </div>
            <label className="block space-y-1">
              <div className="flex justify-between text-[var(--text-secondary)]">
                <span>Probe Angle θ</span>
                <span className="text-rose-200">{thetaDeg}°</span>
              </div>
              <input
                type="range"
                min={0}
                max={180}
                step={1}
                value={thetaDeg}
                onChange={(e) => setThetaDeg(Number(e.target.value))}
                className="w-full accent-rose-400"
              />
            </label>
            <div className="rounded-lg bg-white/[0.03] border border-white/[0.07] p-2.5 space-y-1 text-[11px]">
              <div className="text-[var(--text-muted)]">{mat.hint}</div>
              <div>v = ({vx.toFixed(2)}, {vy.toFixed(2)})</div>
              <div className="text-amber-300">Av = ({avx.toFixed(2)}, {avy.toFixed(2)})</div>
              {eigenAlignment.aligned && (
                <button
                  type="button"
                  onClick={() => onSendToAnswer?.(eigenAlignment.lambdaApprox.toFixed(2))}
                  className="text-emerald-300 hover:underline"
                >
                  Use λ ≈ {eigenAlignment.lambdaApprox.toFixed(2)}
                </button>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-[1.1fr_0.9fr] gap-4 items-center">
          <svg viewBox="0 0 270 184" className="w-full h-44 rounded-lg bg-black/35 border border-white/[0.07]">
            <line x1="15" y1={cy} x2="255" y2={cy} stroke="white" strokeOpacity="0.14" />
            <line x1={cx} y1="12" x2={cx} y2="172" stroke="white" strokeOpacity="0.14" />
            <circle cx={cx} cy={cy} r={54} fill="none" stroke="white" strokeOpacity="0.14" strokeDasharray="3 3" />
            <ellipse
              cx={cx}
              cy={cy}
              rx={54 / Math.sqrt(Math.max(0.2, w1))}
              ry={54 / Math.sqrt(Math.max(0.2, w2))}
              fill="#F43F5E"
              fillOpacity="0.14"
              stroke="#FB7185"
              strokeWidth="2"
            />
            <text x="14" y="20" fill="#FB7185" fontSize="10" fontFamily="ui-monospace, monospace">
              Weighted unit ball: w₁u₁² + w₂u₂² = 1
            </text>
          </svg>
          <div className="space-y-3 text-xs font-mono">
            <label className="block space-y-1">
              <div className="flex justify-between"><span>Weight w₁</span><span className="text-rose-200">{w1}</span></div>
              <input type="range" min={1} max={9} step={1} value={w1} onChange={(e) => setW1(Number(e.target.value))} className="w-full accent-rose-400" />
            </label>
            <label className="block space-y-1">
              <div className="flex justify-between"><span>Weight w₂</span><span className="text-rose-200">{w2}</span></div>
              <input type="range" min={1} max={9} step={1} value={w2} onChange={(e) => setW2(Number(e.target.value))} className="w-full accent-rose-400" />
            </label>
            <div className="rounded-lg bg-white/[0.03] border border-white/[0.07] p-2.5 space-y-1 text-[11px]">
              <div>Test w = (2, −1)ᵀ:</div>
              <button
                type="button"
                onClick={() => onSendToAnswer?.(weightedNorm.toFixed(4))}
                className="text-emerald-300 hover:underline block"
              >
                ‖w‖ = √{weightedNormSq} ≈ {weightedNorm.toFixed(4)}
              </button>
              <div className="text-sky-300">RHKD-orthogonal dir: ({orthDir[0]}, {orthDir[1]})ᵀ</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
});
