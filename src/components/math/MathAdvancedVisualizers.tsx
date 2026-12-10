import { useMemo, useState } from 'react';
import { standardNormalCdf } from '../../utils/math/safeMathEvaluator';

export { DiscreteCdfVisualizer } from './DiscreteCdfVisualizer';

/** Week 7: Jensen & Tower Property Download Time Lab (S ~ Exp(3), B ~ U(1, bMax)) */
export function DerivedTowerVisualizer() {
  const [bMax, setBMax] = useState(4);
  const [cutoffT, setCutoffT] = useState(5);
  const muS = 3;
  const bMin = 1;

  const meanB = (bMin + bMax) / 2;
  const naiveMean = muS / meanB;
  const exactMean =
    bMax > bMin ? (muS / (bMax - bMin)) * Math.log(bMax / bMin) : muS / bMin;

  const naiveTail = Math.exp(-cutoffT / naiveMean);
  const exactTail =
    bMax > bMin
      ? (muS / ((bMax - bMin) * cutoffT)) *
        (Math.exp((-cutoffT * bMin) / muS) - Math.exp((-cutoffT * bMax) / muS))
      : Math.exp((-cutoffT * bMin) / muS);
  const tailRatio = naiveTail > 1e-9 ? exactTail / naiveTail : 1;

  // Real 2D Convexity Plot of f(b) = E[S]/b = 3/b on b in [1, bMax]
  const mapX = (b: number) => 44 + ((b - bMin) / Math.max(0.5, bMax - bMin)) * 468;
  const mapY = (t: number) => 136 - (Math.min(3.2, t) / 3.2) * 112;

  const { curvePts, areaPts } = useMemo(() => {
    const pts: string[] = [];
    for (let i = 0; i <= 60; i++) {
      const b = bMin + (i / 60) * (bMax - bMin);
      pts.push(`${mapX(b).toFixed(1)},${mapY(muS / b).toFixed(1)}`);
    }
    return {
      curvePts: pts.join(' '),
      areaPts: `${mapX(bMin).toFixed(1)},136 ${pts.join(' ')} ${mapX(bMax).toFixed(1)},136`,
    };
  }, [bMax]);

  const meanBx = mapX(meanB);
  const exactY = mapY(exactMean);
  const naiveY = mapY(naiveMean);
  const underPct = ((exactMean - naiveMean) / exactMean) * 100;

  return (
    <div data-testid="derived-tower-visualizer" className="space-y-4">
      <div className="space-y-0.5">
        <div className="text-sm font-semibold text-[#F5F7FA]">
          Tower Property &amp; Jensen Trap: Download Time T = S / B
        </div>
        <p className="text-xs text-[#98A1B3]">
          Because <span className="font-mono text-sky-300">f(b) = 3/b</span> curves sharply upward near slow speeds (b = 1), its true average height{' '}
          <span className="text-emerald-300 font-mono">E[3/B]</span> sits strictly ABOVE the naive plug-in point{' '}
          <span className="text-amber-300 font-mono">3/E[B]</span>.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
        <label className="block space-y-1.5">
          <div className="flex justify-between font-mono tabular-nums">
            <span className="text-[#D1D7E2]">Max Bandwidth b (B ~ U[1, b])</span>
            <span className="text-emerald-300 font-semibold">b = {bMax.toFixed(1)} GB/min</span>
          </div>
          <input
            type="range"
            min={1.5}
            max={8}
            step={0.5}
            value={bMax}
            onChange={(e) => setBMax(Number(e.target.value))}
            className="w-full accent-emerald-400"
          />
        </label>

        <label className="block space-y-1.5">
          <div className="flex justify-between font-mono tabular-nums">
            <span className="text-[#D1D7E2]">Slow-Download Cutoff t</span>
            <span className="text-sky-300 font-semibold">t = {cutoffT.toFixed(1)} min</span>
          </div>
          <input
            type="range"
            min={2}
            max={8}
            step={0.5}
            value={cutoffT}
            onChange={(e) => setCutoffT(Number(e.target.value))}
            className="w-full accent-sky-400"
          />
        </label>
      </div>

      {/* Real 2D Convexity Plot of E[T|B=b] = 3/b */}
      <div className="rounded-lg bg-[#0B0E14] border border-white/[0.07] p-3">
        <svg
          viewBox="0 0 540 168"
          className="w-full h-48"
          role="img"
          aria-label="Convexity plot of 3/b showing true average E[3/B] strictly above naive 3/E[B]"
        >
          {[0, 1, 2, 3].map((tv) => (
            <g key={tv}>
              <line x1={44} y1={mapY(tv)} x2={512} y2={mapY(tv)} stroke="rgba(255,255,255,0.06)" />
              <text x={36} y={mapY(tv) + 3} textAnchor="end" fill="#6B7280" fontSize="9.5" fontFamily="monospace">
                {tv}m
              </text>
            </g>
          ))}
          <line x1={44} y1={136} x2={512} y2={136} stroke="rgba(255,255,255,0.22)" />
          <line x1={44} y1={20} x2={44} y2={136} stroke="rgba(255,255,255,0.22)" />
          <polygon points={areaPts} fill="rgba(56,189,248,0.12)" />
          <polyline points={curvePts} fill="none" stroke="#38BDF8" strokeWidth="2.4" />

          {/* Horizontal emerald line = True Average Height E[3/B] */}
          <line x1={44} y1={exactY} x2={512} y2={exactY} stroke="#10B981" strokeWidth="1.8" strokeDasharray="5 3" />
          <text x={508} y={Math.max(16, exactY - 7)} textAnchor="end" fill="#6EE7B7" fontSize="10" fontFamily="monospace" fontWeight="bold" paintOrder="stroke" stroke="#0B0E14" strokeWidth={3}>
            True E[S/B] = {exactMean.toFixed(2)} min
          </text>

          {/* Vertical marker at E[B] + Jensen Gap bracket */}
          <line x1={meanBx} y1={exactY} x2={meanBx} y2={136} stroke="rgba(245,158,11,0.5)" strokeDasharray="3 2" />
          <line x1={meanBx} y1={exactY} x2={meanBx} y2={naiveY} stroke="#F59E0B" strokeWidth="3.2" />
          <circle cx={meanBx} cy={exactY} r={4} fill="#10B981" />
          <circle cx={meanBx} cy={naiveY} r={4.5} fill="#F59E0B" stroke="#0B0E14" strokeWidth="1.2" />
          <text x={meanBx - 10} y={Math.min(130, naiveY + 19)} textAnchor="end" fill="#FDE68A" fontSize="10" fontFamily="monospace" fontWeight="bold" paintOrder="stroke" stroke="#0B0E14" strokeWidth={3}>
            Naive 3/E[B] = {naiveMean.toFixed(2)}m (−{underPct.toFixed(0)}%)
          </text>

          <text x={44} y={152} textAnchor="middle" fill="#8B92A0" fontSize="9.5" fontFamily="monospace">b=1</text>
          <text x={meanBx} y={152} textAnchor="middle" fill="#FDE68A" fontSize="9.5" fontFamily="monospace">E[B]={meanB.toFixed(1)}</text>
          <text x={512} y={152} textAnchor="middle" fill="#8B92A0" fontSize="9.5" fontFamily="monospace">b={bMax.toFixed(1)}</text>
        </svg>
      </div>

      <div className="grid grid-cols-3 gap-3 pt-2 border-t border-white/[0.06] font-mono tabular-nums text-xs">
        <div>
          <div className="text-[10.5px] text-[#98A1B3]">True Tail P(T &gt; {cutoffT})</div>
          <div className="text-emerald-300 font-semibold text-sm">{(exactTail * 100).toFixed(2)}%</div>
        </div>
        <div>
          <div className="text-[10.5px] text-[#98A1B3]">Naive Plug-in Tail</div>
          <div className="text-amber-300 font-semibold text-sm">{(naiveTail * 100).toFixed(2)}%</div>
        </div>
        <div>
          <div className="text-[10.5px] text-[#98A1B3]">Tail Risk Underestimate</div>
          <div className="text-sky-300 font-semibold text-sm">{tailRatio.toFixed(2)}× higher</div>
        </div>
      </div>
    </div>
  );
}

const MMSE_SCATTER_SEEDS: ReadonlyArray<[number, number]> = [
  [-2.1, -0.4], [-1.7, 0.8], [-1.4, -1.1], [-1.2, 0.3], [-0.9, -0.7],
  [-0.7, 1.2], [-0.5, -0.2], [-0.3, 0.6], [-0.1, -1.3], [0.1, 0.4],
  [0.3, -0.8], [0.5, 1.0], [0.7, -0.3], [0.9, 0.7], [1.1, -1.0],
  [1.3, 0.2], [1.6, -0.5], [1.9, 0.9], [-1.5, 0.5], [1.5, -0.6],
  [-0.8, 0.1], [0.8, -0.1], [-0.4, -0.9], [0.4, 0.9], [-1.1, -0.3],
  [1.1, 0.5], [-0.2, 0.2], [0.2, -0.4], [-1.8, -0.6], [1.8, 0.3],
];

/** Week 9: Covariance Matrix, Difference Cancellation & Conditional Gaussian MMSE */
export function RandomVectorMmseVisualizer() {
  const [rho, setRho] = useState(0.5);
  const [x1, setX1] = useState(75);
  const mu1 = 60;
  const mu2 = 65;
  const sigma = 10;

  const cov = rho * sigma * sigma;
  const condMean = mu2 + rho * (x1 - mu1);
  const condVar = (1 - rho * rho) * sigma * sigma;
  const condStd = Math.sqrt(Math.max(0, condVar));
  const varSum = 2 * sigma * sigma + 2 * cov;
  const varDiff = 2 * sigma * sigma - 2 * cov;

  const toX = (val: number) => 42 + ((val - 30) / 60) * 470;
  const toY = (val: number) => 144 - ((val - 20) / 90) * 120;

  const yLeft = mu2 + rho * (30 - mu1);
  const yRight = mu2 + rho * (90 - mu1);
  const bandPx = (condStd / 90) * 120;
  const sliceDir = x1 > 70 ? -1 : 1;

  const cloud = useMemo(() => {
    const sy = Math.sqrt(Math.max(0, 1 - rho * rho));
    return MMSE_SCATTER_SEEDS.map(([z1, z2]) => {
      const vx = mu1 + z1 * sigma;
      const vy = mu2 + (rho * z1 + sy * z2) * sigma;
      return { cx: toX(vx), cy: toY(vy) };
    }).filter((p) => p.cx >= 44 && p.cx <= 510 && p.cy >= 18 && p.cy <= 146);
  }, [rho]);

  // Vertical conditional Gaussian bell slice right at X1 = x1
  const slicePath = useMemo(() => {
    const baseX = toX(x1);
    const pts: string[] = [];
    const safeStd = Math.max(2, condStd);
    for (let i = -24; i <= 24; i++) {
      const dy = (i / 24) * 2.4 * safeStd;
      const valY = condMean + dy;
      const py = toY(valY);
      if (py < 18 || py > 146) continue;
      const bump = Math.exp(-0.5 * (dy / safeStd) ** 2) * 42;
      pts.push(`${(baseX + sliceDir * bump).toFixed(1)},${py.toFixed(1)}`);
    }
    return pts.join(' ');
  }, [x1, condMean, condStd, sliceDir]);

  return (
    <div data-testid="random-vector-mmse-visualizer" className="space-y-4">
      <div className="space-y-0.5">
        <div className="text-sm font-semibold text-[#F5F7FA]">
          Conditional Gaussian MMSE Predictor E[X₂ | X₁ = x₁] &amp; Constant Uncertainty Slice
        </div>
        <p className="text-xs text-[#98A1B3]">
          Green line = optimal linear predictor. Slide <span className="font-mono text-amber-300">x₁</span> left and right: the amber conditional bell curve slides up and down, yet its width{' '}
          <span className="font-mono text-sky-300">σ₂√(1 − ρ²)</span> NEVER changes!
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
        <label className="block space-y-1.5">
          <div className="flex justify-between font-mono tabular-nums">
            <span className="text-[#D1D7E2]">Correlation ρ₁₂ (σ₁ = σ₂ = 10)</span>
            <span className="text-emerald-300 font-semibold">{rho >= 0 ? `+${rho.toFixed(2)}` : rho.toFixed(2)}</span>
          </div>
          <input
            type="range"
            min={-0.9}
            max={0.9}
            step={0.1}
            value={rho}
            onChange={(e) => setRho(Number(e.target.value))}
            className="w-full accent-emerald-400"
          />
        </label>

        <label className="block space-y-1.5">
          <div className="flex justify-between font-mono tabular-nums">
            <span className="text-[#D1D7E2]">Observed Score X₁ = x₁</span>
            <span className="text-amber-300 font-semibold">x₁ = {x1}</span>
          </div>
          <input
            type="range"
            min={35}
            max={85}
            step={5}
            value={x1}
            onChange={(e) => setX1(Number(e.target.value))}
            className="w-full accent-amber-400"
          />
        </label>
      </div>

      <div className="rounded-lg bg-[#0B0E14] border border-white/[0.07] p-3">
        <svg
          viewBox="0 0 540 168"
          className="w-full h-48"
          role="img"
          aria-label="Conditional Gaussian regression line E[X2|X1=x1] with scatter cloud, constant ±1 sigma band, and conditional bell slice"
        >
          {[30, 65, 100].map((yv) => (
            <g key={yv}>
              <line x1={42} y1={toY(yv)} x2={512} y2={toY(yv)} stroke="rgba(255,255,255,0.06)" />
              <text x={36} y={toY(yv) + 3} textAnchor="end" fill="#6B7280" fontSize="9.5" fontFamily="monospace">
                {yv}
              </text>
            </g>
          ))}
          <line x1={42} y1={146} x2={512} y2={146} stroke="rgba(255,255,255,0.2)" />
          <polygon
            points={`${toX(30)},${toY(yLeft) - bandPx} ${toX(90)},${toY(yRight) - bandPx} ${toX(90)},${toY(yRight) + bandPx} ${toX(30)},${toY(yLeft) + bandPx}`}
            fill="rgba(16, 185, 129, 0.14)"
          />
          {cloud.map((pt, i) => (
            <circle key={i} cx={pt.cx} cy={pt.cy} r={2.5} fill="rgba(148,163,184,0.45)" />
          ))}
          <line x1={toX(30)} y1={toY(yLeft)} x2={toX(90)} y2={toY(yRight)} stroke="#10B981" strokeWidth="2.3" />
          <line x1={toX(x1)} y1={18} x2={toX(x1)} y2={146} stroke="#F59E0B" strokeWidth="1.4" strokeDasharray="3 3" />
          {slicePath && (
            <polyline points={slicePath} fill="rgba(245,158,11,0.2)" stroke="#FBBF24" strokeWidth="1.8" />
          )}
          <circle cx={toX(x1)} cy={toY(condMean)} r={4.5} fill="#F59E0B" stroke="#0B0E14" strokeWidth="1.2" />
          <text x={sliceDir < 0 ? toX(x1) + 10 : toX(x1) - 10} y={Math.max(20, toY(condMean) - 10)} textAnchor={sliceDir < 0 ? 'start' : 'end'} fill="#FDE68A" fontSize="10" fontFamily="monospace" fontWeight="bold" paintOrder="stroke" stroke="#0B0E14" strokeWidth={3}>
            E[X₂|X₁]={condMean.toFixed(1)}
          </text>
          {[30, 45, 60, 75, 90].map((xv) => (
            <text key={xv} x={toX(xv)} y={160} textAnchor="middle" fill="#8B92A0" fontSize="9.5" fontFamily="monospace">{xv}</text>
          ))}
        </svg>
      </div>

      <div className="grid grid-cols-3 gap-3 pt-2 border-t border-white/[0.06] font-mono tabular-nums text-xs">
        <div>
          <div className="text-[10.5px] text-[#98A1B3]">MMSE E[X₂ | X₁={x1}]</div>
          <div className="text-emerald-300 font-semibold text-sm">{condMean.toFixed(1)}</div>
        </div>
        <div>
          <div className="text-[10.5px] text-[#98A1B3]">Const Var(X₂|X₁)</div>
          <div className="text-sky-300 font-semibold text-sm">{condVar.toFixed(1)} (σ={condStd.toFixed(1)})</div>
        </div>
        <div>
          <div className="text-[10.5px] text-[#98A1B3]">Var(X₁+X₂) / Var(X₁−X₂)</div>
          <div className="text-[#F5F7FA] font-semibold text-sm">
            {varSum.toFixed(0)} / {varDiff.toFixed(0)}
          </div>
        </div>
      </div>
    </div>
  );
}

/** Week 10: LLN 1/√n Scaling, Shared Bias Floor & Chebyshev vs. CLT Bound */
export function LlnCltBoundsVisualizer() {
  const [n, setN] = useState(400);
  const [sharedBiasVar, setSharedBiasVar] = useState(0);
  const eps = 0.05;
  const sigmaSq = 0.25;
  const maxN = 2200;

  const trueVarM = sigmaSq / n + sharedBiasVar;
  const trueStdM = Math.sqrt(trueVarM);
  const k = eps / trueStdM;
  const chebyshevBound = Math.min(1, 1 / (k * k));
  const cltTail = 2 * (1 - standardNormalCdf(k));

  const nToX = (sampleN: number) => 38 + ((sampleN - 25) / (maxN - 25)) * 342;
  const seToY = (se: number) => 136 - Math.min(1, se / 0.16) * 110;

  const curvePts = useMemo(() => {
    const pts: string[] = [];
    for (let i = 0; i <= 90; i++) {
      const sampleN = 25 + (i / 90) * (maxN - 25);
      const se = Math.sqrt(sigmaSq / sampleN + sharedBiasVar);
      pts.push(`${nToX(sampleN).toFixed(1)},${seToY(se).toFixed(1)}`);
    }
    return pts.join(' ');
  }, [sharedBiasVar]);

  const floorY = seToY(Math.sqrt(sharedBiasVar));
  const curX = nToX(n);
  const curY = seToY(trueStdM);

  return (
    <div data-testid="lln-clt-bounds-visualizer" className="space-y-4">
      <div className="space-y-0.5">
        <div className="text-sm font-semibold text-[#F5F7FA]">
          Sample Mean Error Decay (1/√n) vs. Shared Bias Floor &amp; Chebyshev vs. CLT
        </div>
        <p className="text-xs text-[#98A1B3]">
          With independent samples (Var(B) = 0), standard error decays as 1/√n (4× samples halves error). Add shared sensor bias Var(B) &gt; 0 and the curve hits an irreducible amber floor that averaging can never remove.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
        <label className="block space-y-1.5">
          <div className="flex justify-between font-mono tabular-nums">
            <span className="text-[#D1D7E2]">Sample Size n (margin ε = ±0.05)</span>
            <span className="text-emerald-300 font-semibold">n = {n}</span>
          </div>
          <input
            type="range"
            min={25}
            max={maxN}
            step={25}
            value={n}
            onChange={(e) => setN(Number(e.target.value))}
            className="w-full accent-emerald-400"
          />
        </label>

        <label className="block space-y-1.5">
          <div className="flex justify-between font-mono tabular-nums">
            <span className="text-[#D1D7E2]">Shared Sensor Bias Var(B)</span>
            <span className={sharedBiasVar > 0 ? 'text-amber-300 font-semibold' : 'text-sky-300 font-semibold'}>
              Var(B) = {sharedBiasVar.toFixed(4)}
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={0.01}
            step={0.001}
            value={sharedBiasVar}
            onChange={(e) => setSharedBiasVar(Number(e.target.value))}
            className="w-full accent-amber-400"
          />
        </label>
      </div>

      <div className="rounded-lg bg-[#0B0E14] border border-white/[0.07] p-3">
        <svg
          viewBox="0 0 400 162"
          className="w-full h-48"
          role="img"
          aria-label="Sample mean standard error curve showing 1/sqrt(n) decay, live sample size marker, and shared bias floor"
        >
          {[0, 0.05, 0.1, 0.15].map((seTick) => (
            <g key={seTick}>
              <line x1={38} y1={seToY(seTick)} x2={380} y2={seToY(seTick)} stroke="rgba(255,255,255,0.06)" />
              <text x={32} y={seToY(seTick) + 3} textAnchor="end" fill="#6B7280" fontSize="9" fontFamily="monospace">
                {seTick.toFixed(2)}
              </text>
            </g>
          ))}
          <line x1={38} y1={136} x2={380} y2={136} stroke="rgba(255,255,255,0.22)" />
          {sharedBiasVar > 0 && (
            <>
              <rect x={38} y={floorY} width={342} height={Math.max(0, 136 - floorY)} fill="rgba(245,158,11,0.12)" />
              <line x1={38} y1={floorY} x2={380} y2={floorY} stroke="#F59E0B" strokeWidth="1.5" strokeDasharray="4 3" />
              <text x={374} y={Math.max(24, floorY - 5)} textAnchor="end" fill="#FDE68A" fontSize="9" fontFamily="monospace" fontWeight="bold">
                Irreducible bias floor √Var(B) = {Math.sqrt(sharedBiasVar).toFixed(3)}
              </text>
            </>
          )}
          <polyline points={curvePts} fill="none" stroke="#10B981" strokeWidth="2.4" />
          <line x1={curX} y1={20} x2={curX} y2={136} stroke="#38BDF8" strokeWidth="1.2" strokeDasharray="3 3" />
          <circle cx={curX} cy={curY} r={4.8} fill="#38BDF8" stroke="#0B0E14" strokeWidth="1.3" />
          <text
            x={Math.min(330, Math.max(82, curX + 8))}
            y={Math.max(18, curY - 8)}
            fill="#7DD3FC"
            fontSize="9"
            fontFamily="monospace"
            fontWeight="bold"
          >
            σ(Mₙ) = {trueStdM.toFixed(4)}
          </text>
          {[100, 500, 1000, 1500, 2200].map((nt) => (
            <text key={nt} x={nToX(nt)} y={152} textAnchor="middle" fill="#8B92A0" fontSize="9" fontFamily="monospace">
              n={nt}
            </text>
          ))}
        </svg>
      </div>

      {/* Visual Tail Probability Bar Comparison: Chebyshev vs CLT */}
      <div className="space-y-2 pt-2 border-t border-white/[0.06] font-mono tabular-nums text-xs">
        <div className="space-y-1">
          <div className="flex justify-between text-[11px]">
            <span className="text-[#98A1B3]">Chebyshev Upper Bound (distribution-free ≤ 1/k²)</span>
            <span className="text-amber-300 font-semibold">{(chebyshevBound * 100).toFixed(2)}%</span>
          </div>
          <div className="h-2.5 rounded-full bg-white/[0.06] overflow-hidden">
            <div className="h-full bg-amber-500/80 transition-all duration-150" style={{ width: `${Math.min(100, chebyshevBound * 100)}%` }} />
          </div>
        </div>
        <div className="space-y-1">
          <div className="flex justify-between text-[11px]">
            <span className="text-[#98A1B3]">CLT Normal Tail Estimate (tight bell-curve decay)</span>
            <span className="text-emerald-300 font-semibold">{(cltTail * 100).toFixed(2)}%</span>
          </div>
          <div className="h-2.5 rounded-full bg-white/[0.06] overflow-hidden">
            <div className="h-full bg-emerald-500 transition-all duration-150" style={{ width: `${Math.min(100, cltTail * 100)}%` }} />
          </div>
        </div>
      </div>
    </div>
  );
}
