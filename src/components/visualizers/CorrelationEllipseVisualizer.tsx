import { memo, useMemo, useState } from 'react';

const SIGMA = 8; // X, Y ~ N(70, 8^2)

function gaussianPdf(x: number, mu: number, sigma: number): number {
  const s = Math.max(0.8, sigma);
  const z = (x - mu) / s;
  return (1 / (s * Math.sqrt(2 * Math.PI))) * Math.exp(-0.5 * z * z);
}

export const CorrelationEllipseVisualizer = memo(function CorrelationEllipseVisualizer() {
  const [rho, setRho] = useState(0.5);

  const cov = rho * SIGMA * SIGMA;
  const varSum = 2 * SIGMA * SIGMA + 2 * cov;
  const sdSum = Math.sqrt(Math.max(0.01, varSum));
  const sdIndep = Math.sqrt(2) * SIGMA;

  // 2D ellipse principal axes for equal-variance (sigma_X = sigma_Y):
  // eigenvalues of [[1, rho], [rho, 1]] are (1 + rho) along +45 deg and (1 - rho) along -45 deg
  const rx1 = Math.sqrt(Math.max(0.02, 1 + rho)) * 28;
  const ry1 = Math.sqrt(Math.max(0.02, 1 - rho)) * 28;

  // Deterministic pseudo-sample scatter transformed by Cholesky of [[1, rho], [rho, 1]]
  const scatterDots = useMemo(() => {
    const basePairs: ReadonlyArray<[number, number]> = [
      [-1.3, -0.4], [-0.9, 0.7], [-0.6, -1.1], [-0.2, 0.3], [0.1, -0.8],
      [0.4, 0.9], [0.8, -0.3], [1.2, 0.5], [-1.1, 1.0], [1.0, -1.0],
      [-0.4, 0.5], [0.5, 0.2], [-0.8, -0.8], [0.9, 0.9], [0.0, 0.0],
      [-1.5, 0.2], [1.4, -0.4], [0.2, 1.3], [-0.3, -1.4], [0.6, -0.6],
    ];
    const scaleY = Math.sqrt(Math.max(0, 1 - rho * rho));
    return basePairs.map(([z1, z2]) => {
      const x = z1;
      const y = rho * z1 + scaleY * z2;
      return {
        cx: 85 + Math.max(-68, Math.min(68, x * 28)),
        cy: 65 - Math.max(-52, Math.min(52, y * 24)),
      };
    });
  }, [rho]);

  // Bell curve for X + Y ~ N(140, sdSum) vs Independent N(140, sdIndep)
  const { sumCurvePoints, indepCurvePoints } = useMemo(() => {
    const maxPdf = Math.max(gaussianPdf(140, 140, sdSum), gaussianPdf(140, 140, sdIndep));
    const build = (sd: number) => {
      const pts: string[] = [];
      for (let i = 0; i <= 64; i++) {
        const val = 95 + (i / 64) * 90; // 95..185 around mean 140
        const x = 14 + (i / 64) * 162;
        const y = 104 - (gaussianPdf(val, 140, sd) / Math.max(1e-6, maxPdf)) * 84;
        pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
      }
      return pts.join(' ');
    };
    return {
      sumCurvePoints: build(sdSum),
      indepCurvePoints: build(sdIndep),
    };
  }, [sdIndep, sdSum]);

  return (
    <div
      data-testid="correlation-ellipse-visualizer"
      className="rounded-xl bg-[#10131C] border border-white/[0.08] p-4 space-y-3"
    >
      <div className="flex items-start justify-between gap-2 flex-wrap">
        <div>
          <span className="text-xs font-semibold text-[#ECEEF2]">
            2D Correlation Ellipse &amp; Sum Distribution Var[X + Y]
          </span>
          <p className="text-[11px] text-[#9CA3AF]">
            Positive ρ tilts the cloud up-right so X and Y fluctuate together (wider sum); negative ρ tilts down-right so highs cancel lows (narrower sum).
          </p>
        </div>
        <div className="flex items-center gap-1">
          {([-0.9, 0, 0.9] as const).map((presetRho) => (
            <button
              key={presetRho}
              type="button"
              onClick={() => setRho(presetRho)}
              className="px-2 py-0.5 rounded text-[10px] font-mono bg-white/[0.06] hover:bg-white/[0.12] text-gray-200"
            >
              ρ = {presetRho === 0 ? '0 (Indep)' : presetRho > 0 ? `+${presetRho}` : presetRho}
            </button>
          ))}
        </div>
      </div>

      <label className="flex items-center gap-3 text-[11px] font-mono text-gray-300">
        <span>Correlation ρ = {rho.toFixed(2)}</span>
        <input
          type="range"
          min={-0.98}
          max={0.98}
          step={0.02}
          value={rho}
          onChange={(e) => setRho(Number(e.target.value))}
          className="flex-1 accent-violet-400"
        />
      </label>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {/* 2D Covariance Ellipse */}
        <div className="rounded-lg bg-black/30 border border-white/[0.07] p-2 space-y-1">
          <div className="flex items-center justify-between text-[10px] font-mono text-gray-400">
            <span>Joint (X, Y) Ellipse</span>
            <span className="text-violet-300">Cov = {cov.toFixed(1)}</span>
          </div>
          <svg viewBox="0 0 170 130" className="w-full h-32">
            <line x1={12} y1={65} x2={158} y2={65} stroke="rgba(255,255,255,0.14)" />
            <line x1={85} y1={10} x2={85} y2={120} stroke="rgba(255,255,255,0.14)" />
            {/* 2σ outer & 1σ inner ellipse rotated -45 deg in SVG coords (y-down -> +45 deg math) */}
            <g transform="translate(85, 65) rotate(-45)">
              <ellipse rx={rx1 * 1.5} ry={ry1 * 1.5} fill="rgba(139,92,246,0.12)" stroke="rgba(167,139,250,0.4)" strokeDasharray="3 2" />
              <ellipse rx={rx1} ry={ry1} fill="rgba(139,92,246,0.22)" stroke="#a78bfa" strokeWidth={1.6} />
            </g>
            {scatterDots.map((d, idx) => (
              <circle key={idx} cx={d.cx} cy={d.cy} r={2} fill="rgba(221,214,254,0.8)" />
            ))}
            <text x={154} y={61} textAnchor="end" fill="#8B92A0" fontSize={8} fontFamily="monospace">X</text>
            <text x={91} y={18} fill="#8B92A0" fontSize={8} fontFamily="monospace">Y</text>
          </svg>
        </div>

        {/* Sum Bell Curve X + Y */}
        <div className="rounded-lg bg-black/30 border border-white/[0.07] p-2 space-y-1">
          <div className="flex items-center justify-between text-[10px] font-mono text-gray-400">
            <span>Sum X + Y (dashed = indep)</span>
            <span className="text-emerald-300">σ(X+Y) = {sdSum.toFixed(2)}</span>
          </div>
          <svg viewBox="0 0 190 120" className="w-full h-32">
            <line x1={12} y1={104} x2={178} y2={104} stroke="rgba(255,255,255,0.18)" />
            <polyline fill="none" stroke="rgba(148,163,184,0.55)" strokeWidth={1.5} strokeDasharray="4 3" points={indepCurvePoints} />
            <polyline fill="none" stroke="#34d399" strokeWidth={2.2} points={sumCurvePoints} />
            <text x={95} y={116} textAnchor="middle" fill="#6b7280" fontSize={8} fontFamily="monospace">
              E[X+Y] = 140 (constant)
            </text>
          </svg>
        </div>
      </div>

      <p className="text-[11px] text-gray-400">
        As <span className="font-mono text-gray-200">ρ → -1</span>, opposite fluctuations cancel and{' '}
        <span className="font-mono text-emerald-300">σ(X+Y)</span> collapses toward 0; as{' '}
        <span className="font-mono text-gray-200">ρ → +1</span>, variance doubles to{' '}
        <span className="font-mono text-amber-300">{varSum.toFixed(1)}</span> (vs. 128 if independent).
      </p>
    </div>
  );
});
