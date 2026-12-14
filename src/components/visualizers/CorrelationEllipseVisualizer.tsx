import { memo, useMemo, useState } from 'react';

const SIGMA = 8; // X, Y ~ N(70, 8^2)

function gaussianPdf(x: number, mu: number, sigma: number): number {
  const s = Math.max(0.8, sigma);
  const z = (x - mu) / s;
  return (1 / (s * Math.sqrt(2 * Math.PI))) * Math.exp(-0.5 * z * z);
}

const BASE_Z_PAIRS: ReadonlyArray<[number, number]> = [
  [-1.6, -0.3], [-1.3, 0.5], [-1.1, -0.9], [-0.9, 0.7], [-0.7, -1.2],
  [-0.5, 0.2], [-0.3, -0.6], [-0.1, 0.9], [0.1, -0.8], [0.3, 0.4],
  [0.5, -0.2], [0.7, 1.1], [0.9, -0.5], [1.1, 0.8], [1.3, -0.7],
  [1.5, 0.3], [-1.2, 1.0], [1.2, -1.0], [-0.8, -0.8], [0.8, 0.8],
  [-0.4, 1.3], [0.4, -1.3], [-1.4, -0.7], [1.4, 0.6], [0.0, 0.0],
  [-0.6, 0.5], [0.6, -0.4], [-0.2, -1.1], [0.2, 1.2], [-1.0, 0.1],
  [1.0, -0.1], [-0.5, -0.3], [0.5, 0.5], [-1.5, 0.2], [1.6, -0.3],
  [0.2, -0.3], [-0.2, 0.4], [0.9, 0.2], [-0.9, -0.2], [0.0, 0.6],
];

export const CorrelationEllipseVisualizer = memo(function CorrelationEllipseVisualizer() {
  const [rho, setRho] = useState(0.5);

  const cov = rho * SIGMA * SIGMA;
  const varSum = 2 * SIGMA * SIGMA + 2 * cov;
  const sdSum = Math.sqrt(Math.max(0.01, varSum));
  const sdIndep = Math.sqrt(2) * SIGMA;

  // 2D ellipse principal axes for equal-variance (sigma_X = sigma_Y):
  // eigenvalues of [[1, rho], [rho, 1]] are (1 + rho) along +45 deg and (1 - rho) along -45 deg
  const rx1 = Math.sqrt(Math.max(0.015, 1 + rho)) * 34;
  const ry1 = Math.sqrt(Math.max(0.015, 1 - rho)) * 34;

  const scatterDots = useMemo(() => {
    const scaleY = Math.sqrt(Math.max(0, 1 - rho * rho));
    return BASE_Z_PAIRS.map(([z1, z2]) => {
      const x = z1;
      const y = rho * z1 + scaleY * z2;
      return {
        cx: 120 + Math.max(-96, Math.min(96, x * 36)),
        cy: 90 - Math.max(-72, Math.min(72, y * 30)),
      };
    });
  }, [rho]);

  // Sum distribution X + Y ~ N(140, sdSum) vs Independent N(140, sdIndep) on [95, 185]
  const mapSumX = (v: number) => 22 + ((v - 95) / 90) * 216;
  const { sumCurvePoints, sumAreaPoints, indepCurvePoints } = useMemo(() => {
    const maxPdf = Math.max(gaussianPdf(140, 140, sdSum), gaussianPdf(140, 140, sdIndep));
    const buildLine = (sd: number) => {
      const pts: string[] = [];
      for (let i = 0; i <= 72; i++) {
        const val = 95 + (i / 72) * 90;
        const x = mapSumX(val);
        const y = 146 - (gaussianPdf(val, 140, sd) / Math.max(1e-6, maxPdf)) * 116;
        pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
      }
      return pts.join(' ');
    };
    const sumLine = buildLine(sdSum);
    return {
      sumCurvePoints: sumLine,
      sumAreaPoints: `${mapSumX(95).toFixed(1)},146 ${sumLine} ${mapSumX(185).toFixed(1)},146`,
      indepCurvePoints: buildLine(sdIndep),
    };
  }, [sdIndep, sdSum]);

  const leftSigmaX = Math.max(22, mapSumX(140 - sdSum));
  const rightSigmaX = Math.min(238, mapSumX(140 + sdSum));

  return (
    <div data-testid="correlation-ellipse-visualizer" className="space-y-4">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div className="space-y-0.5">
          <div className="text-sm font-semibold text-[#F5F7FA]">
            How Two Quantities Combine — 2D Correlation Ellipse
          </div>
          <p className="text-xs text-[#98A1B3]">
            Think of adding two daily stock returns <span className="font-mono text-[#F5F7FA]">X + Y</span>: when they move together (+ρ), swings stack up and widen the green bell; when they move opposite (−ρ), highs cancel lows and narrow it!
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          {([-0.9, 0, 0.9] as const).map((presetRho) => (
            <button
              key={presetRho}
              type="button"
              onClick={() => setRho(presetRho)}
              className={`px-2.5 py-1 rounded-md text-[11px] font-mono whitespace-nowrap shrink-0 transition-colors ${
                Math.abs(rho - presetRho) < 0.015
                  ? 'bg-violet-500/25 text-violet-200 border border-violet-400/40'
                  : 'bg-white/[0.04] text-[#D1D7E2] border border-white/[0.07] hover:bg-white/[0.09]'
              }`}
            >
              {presetRho === 0 ? 'Independent (ρ=0)' : presetRho > 0 ? 'Move Together (+0.9)' : 'Cancel Out (−0.9)'}
            </button>
          ))}
        </div>
      </div>

      <label className="block space-y-1.5 text-xs text-[#D1D7E2]">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <span className="font-medium text-[#F5F7FA]">
            How closely X &amp; Y move together <span className="font-mono text-[#8B92A0]">(correlation ρ)</span>
          </span>
          <span className="font-mono text-violet-300 font-semibold tabular-nums">
            ρ = {rho >= 0 ? `+${rho.toFixed(2)}` : rho.toFixed(2)}
          </span>
        </div>
        <input
          type="range"
          min={-0.98}
          max={0.98}
          step={0.02}
          value={rho}
          onChange={(e) => setRho(Number(e.target.value))}
          className="w-full accent-violet-400"
        />
      </label>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 min-w-0">
        {/* 2D Covariance Ellipse */}
        <div className="min-w-0 rounded-lg bg-[#0B0E14] border border-white/[0.07] p-3 space-y-1.5">
          <div className="flex items-center justify-between gap-x-2 gap-y-0.5 flex-wrap text-[11px] font-mono">
            <span className="text-[#F5F7FA] font-semibold">Joint (X, Y) Cloud &amp; 1σ/2σ</span>
            <span className="text-violet-300 tabular-nums">Cov = {cov.toFixed(1)}</span>
          </div>
          <svg viewBox="0 0 240 180" className="w-full h-48" role="img" aria-label="2D bivariate Gaussian scatter cloud and covariance ellipse">
            {[-2, -1, 1, 2].map((g) => (
              <g key={g}>
                <line x1={120 + g * 36} y1={14} x2={120 + g * 36} y2={166} stroke="rgba(255,255,255,0.05)" />
                <line x1={18} y1={90 - g * 30} x2={222} y2={90 - g * 30} stroke="rgba(255,255,255,0.05)" />
              </g>
            ))}
            <line x1={18} y1={90} x2={222} y2={90} stroke="rgba(255,255,255,0.18)" />
            <line x1={120} y1={14} x2={120} y2={166} stroke="rgba(255,255,255,0.18)" />
            {/* Principal diagonal guide */}
            {Math.abs(rho) > 0.1 && (
              <line
                x1={40}
                y1={rho > 0 ? 155 : 25}
                x2={200}
                y2={rho > 0 ? 25 : 155}
                stroke="rgba(167,139,250,0.22)"
                strokeDasharray="4 4"
              />
            )}
            <g transform="translate(120, 90) rotate(-45)">
              <ellipse rx={rx1 * 1.65} ry={ry1 * 1.65} fill="rgba(139,92,246,0.10)" stroke="rgba(167,139,250,0.38)" strokeDasharray="3 3" />
              <ellipse rx={rx1} ry={ry1} fill="rgba(139,92,246,0.22)" stroke="#A78BFA" strokeWidth={1.8} />
            </g>
            {scatterDots.map((d, idx) => (
              <circle key={idx} cx={d.cx} cy={d.cy} r={2.3} fill="rgba(221,214,254,0.85)" />
            ))}
            <text x={218} y={85} textAnchor="end" fill="#98A1B3" fontSize={9.5} fontFamily="monospace">X</text>
            <text x={126} y={24} fill="#98A1B3" fontSize={9.5} fontFamily="monospace">Y</text>
            <text x={120} y={175} textAnchor="middle" fill="#6B7280" fontSize={8.5} fontFamily="monospace">
              {rho > 0.2 ? 'Moves together (positive tilt)' : rho < -0.2 ? 'Opposite cancellation (negative tilt)' : 'Uncorrelated circle (ρ ≈ 0)'}
            </text>
          </svg>
        </div>

        {/* Sum Bell Curve X + Y */}
        <div className="min-w-0 rounded-lg bg-[#0B0E14] border border-white/[0.07] p-3 space-y-1.5">
          <div className="flex items-center justify-between gap-x-2 gap-y-0.5 flex-wrap text-[11px] font-mono">
            <span className="text-[#F5F7FA] font-semibold">Sum X + Y (vs. Indep)</span>
            <span className="text-emerald-300 tabular-nums">σ = {sdSum.toFixed(2)}</span>
          </div>
          <svg viewBox="0 0 260 180" className="w-full h-48" role="img" aria-label="Distribution of sum X plus Y compared against independent baseline">
            {[100, 120, 140, 160, 180].map((v) => (
              <g key={v}>
                <line x1={mapSumX(v)} y1={20} x2={mapSumX(v)} y2={146} stroke="rgba(255,255,255,0.05)" />
                <text x={mapSumX(v)} y={160} textAnchor="middle" fill="#8B92A0" fontSize={9} fontFamily="monospace">
                  {v}
                </text>
              </g>
            ))}
            <line x1={18} y1={146} x2={242} y2={146} stroke="rgba(255,255,255,0.22)" />
            <polygon points={sumAreaPoints} fill="rgba(16,185,129,0.2)" />
            <polyline fill="none" stroke="rgba(148,163,184,0.65)" strokeWidth={1.6} strokeDasharray="4 3" points={indepCurvePoints} />
            <polyline fill="none" stroke="#34D399" strokeWidth={2.4} points={sumCurvePoints} />
            {/* ±1σ live spread bracket */}
            <line x1={leftSigmaX} y1={132} x2={rightSigmaX} y2={132} stroke="#FBBF24" strokeWidth={1.6} />
            <line x1={leftSigmaX} y1={127} x2={leftSigmaX} y2={137} stroke="#FBBF24" strokeWidth={1.6} />
            <line x1={rightSigmaX} y1={127} x2={rightSigmaX} y2={137} stroke="#FBBF24" strokeWidth={1.6} />
            <text x={130} y={125} textAnchor="middle" fill="#FDE68A" fontSize={8.5} fontFamily="monospace" fontWeight="bold">
              ±1σ = ±{sdSum.toFixed(1)}
            </text>
            <text x={130} y={174} textAnchor="middle" fill="#6B7280" fontSize={8.5} fontFamily="monospace">
              Mean E[X + Y] = 140 (stays constant)
            </text>
          </svg>
        </div>
      </div>

      <div className="rounded-lg bg-[#0B0E14] border border-white/[0.07] p-3 space-y-1.5 text-[11.5px] font-mono tabular-nums text-[#98A1B3]">
        <div className="text-[#8B92A0]">
          Variables: σ<sub>X</sub> = σ<sub>Y</sub> = 8 (each spread) · Cov(X,Y) = ρ·σ<sub>X</sub>·σ<sub>Y</sub> = ({rho.toFixed(2)})(8)(8) ={' '}
          <strong className="text-violet-300">{cov.toFixed(1)}</strong>
        </div>
        <div className="text-[#D1D7E2]">
          <span className="text-sky-300 font-semibold">Formula:</span> Var(X + Y) = σ<sub>X</sub>² + σ<sub>Y</sub>² + 2·Cov(X,Y) = 64 + 64 + 2({cov.toFixed(1)}) ={' '}
          <strong className="text-emerald-300">{varSum.toFixed(1)}</strong>{' '}
          ⇒ σ(X+Y) = √{varSum.toFixed(1)} = <strong className="text-emerald-300">{sdSum.toFixed(2)}</strong>
        </div>
      </div>
    </div>
  );
});
