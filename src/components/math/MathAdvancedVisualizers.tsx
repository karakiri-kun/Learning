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

  const maxBar = Math.max(exactMean, naiveMean, 0.1);

  return (
    <div data-testid="derived-tower-visualizer" className="space-y-3">
      <div>
        <span className="text-xs font-semibold text-[#ECEEF2]">
          Tower Property &amp; Jensen Trap: Download Time T = S / B
        </span>
        <p className="text-[11px] text-[#9CA3AF]">
          File size S ~ Exp(mean 3 GB) divided by random speed B ~ Uniform[1, b] GB/min. Because 1/b is convex, slow speeds hurt way more than fast speeds help — so true E[S/B] = E[S]·E[1/B] is ALWAYS larger than naive E[S]/E[B]!
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <label className="block p-2 rounded bg-[#111214] border border-[#262A34] space-y-1 text-xs text-[#C5CBD6]">
          <div className="flex justify-between font-mono tabular-nums">
            <span>Max Bandwidth b (B ~ U[1, b])</span>
            <span className="text-emerald-300 font-semibold">b = {bMax.toFixed(1)} GB/min</span>
          </div>
          <input
            type="range"
            min={1.5}
            max={8}
            step={0.5}
            value={bMax}
            onChange={(e) => setBMax(Number(e.target.value))}
            className="w-full accent-emerald-500"
          />
        </label>

        <label className="block p-2 rounded bg-[#111214] border border-[#262A34] space-y-1 text-xs text-[#C5CBD6]">
          <div className="flex justify-between font-mono tabular-nums">
            <span>Slow-Download Cutoff t</span>
            <span className="text-sky-300 font-semibold">t = {cutoffT.toFixed(1)} min</span>
          </div>
          <input
            type="range"
            min={2}
            max={8}
            step={0.5}
            value={cutoffT}
            onChange={(e) => setCutoffT(Number(e.target.value))}
            className="w-full accent-sky-500"
          />
        </label>
      </div>

      <div className="space-y-2 text-xs font-mono tabular-nums">
        <div className="space-y-1">
          <div className="flex justify-between text-[#9CA3AF]">
            <span>True Tower Mean E[S/B] = E[S]·E[1/B] (Jensen exact)</span>
            <span className="text-emerald-300 font-semibold">{exactMean.toFixed(4)} min</span>
          </div>
          <div className="h-3 rounded bg-[#111214] border border-[#262A34] overflow-hidden">
            <div
              className="h-full bg-emerald-500 transition-all duration-150"
              style={{ width: `${(exactMean / maxBar) * 100}%` }}
            />
          </div>
        </div>
        <div className="space-y-1">
          <div className="flex justify-between text-[#9CA3AF]">
            <span>Wrong Plug-in E[S] / E[B] (underestimates by {(((exactMean - naiveMean) / exactMean) * 100).toFixed(1)}%)</span>
            <span className="text-amber-300 font-semibold">{naiveMean.toFixed(4)} min</span>
          </div>
          <div className="h-3 rounded bg-[#111214] border border-[#262A34] overflow-hidden">
            <div
              className="h-full bg-amber-500/80 transition-all duration-150"
              style={{ width: `${(naiveMean / maxBar) * 100}%` }}
            />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2 font-mono tabular-nums text-xs">
        <div className="p-2 rounded bg-[#111214] border border-[#262A34]">
          <div className="text-[10.5px] text-[var(--text-muted)]">True Tail P(T &gt; {cutoffT})</div>
          <div className="text-emerald-300 font-semibold">{(exactTail * 100).toFixed(2)}%</div>
        </div>
        <div className="p-2 rounded bg-[#111214] border border-[#262A34]">
          <div className="text-[10.5px] text-[var(--text-muted)]">Naive Plug-in Tail</div>
          <div className="text-amber-300 font-semibold">{(naiveTail * 100).toFixed(2)}%</div>
        </div>
        <div className="p-2 rounded bg-[#111214] border border-[#262A34]">
          <div className="text-[10.5px] text-[var(--text-muted)]">Tail Risk Underestimate</div>
          <div className="text-sky-300 font-semibold">{tailRatio.toFixed(2)}× higher</div>
        </div>
      </div>
    </div>
  );
}

/** Week 9: Covariance Matrix, Difference Cancellation & Conditional Gaussian MMSE */
export function RandomVectorMmseVisualizer() {
  const [rho, setRho] = useState(0.4);
  const [x1, setX1] = useState(70);
  const mu1 = 60;
  const mu2 = 65;
  const sigma = 10;

  const cov = rho * sigma * sigma;
  const condMean = mu2 + rho * (x1 - mu1);
  const condVar = (1 - rho * rho) * sigma * sigma;
  const condStd = Math.sqrt(Math.max(0, condVar));
  const varSum = 2 * sigma * sigma + 2 * cov;
  const varDiff = 2 * sigma * sigma - 2 * cov;

  // Wide Y domain [20, 110] so ±1σ band NEVER clips even at |ρ| = 0.9
  const toX = (val: number) => 34 + ((val - 30) / 60) * 310;
  const toY = (val: number) => 104 - ((val - 20) / 90) * 86;

  const yLeft = mu2 + rho * (30 - mu1);
  const yRight = mu2 + rho * (90 - mu1);
  const bandPx = (condStd / 90) * 86;

  return (
    <div data-testid="random-vector-mmse-visualizer" className="space-y-3">
      <div>
        <span className="text-xs font-semibold text-[#ECEEF2]">
          Conditional Gaussian MMSE Predictor E[X₂ | X₁ = x₁] &amp; Constant Uncertainty Band
        </span>
        <p className="text-[11px] text-[#9CA3AF]">
          Green line = best linear prediction of X₂ from observed X₁ (slope = ρ·σ₂/σ₁). Notice the shaded ±1σ band has the SAME vertical width for every x₁ — conditional variance σ₂²(1 − ρ²) does NOT depend on x₁!
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <label className="block p-2 rounded bg-[#111214] border border-[#262A34] space-y-1 text-xs text-[#C5CBD6]">
          <div className="flex justify-between font-mono tabular-nums">
            <span>Correlation ρ₁₂ (σ₁ = σ₂ = 10)</span>
            <span className="text-emerald-300 font-semibold">{rho >= 0 ? `+${rho.toFixed(2)}` : rho.toFixed(2)}</span>
          </div>
          <input
            type="range"
            min={-0.9}
            max={0.9}
            step={0.1}
            value={rho}
            onChange={(e) => setRho(Number(e.target.value))}
            className="w-full accent-emerald-500"
          />
        </label>

        <label className="block p-2 rounded bg-[#111214] border border-[#262A34] space-y-1 text-xs text-[#C5CBD6]">
          <div className="flex justify-between font-mono tabular-nums">
            <span>Observed Score X₁ = x₁</span>
            <span className="text-amber-300 font-semibold">x₁ = {x1}</span>
          </div>
          <input
            type="range"
            min={35}
            max={85}
            step={5}
            value={x1}
            onChange={(e) => setX1(Number(e.target.value))}
            className="w-full accent-amber-500"
          />
        </label>
      </div>

      <svg
        viewBox="0 0 360 122"
        className="w-full h-32 bg-[#111214] rounded border border-[#262A34]"
        role="img"
        aria-label="Conditional Gaussian regression line E[X2|X1=x1] with constant conditional standard deviation band"
      >
        {[30, 65, 100].map((yv) => (
          <g key={yv}>
            <line x1={34} y1={toY(yv)} x2={344} y2={toY(yv)} stroke="rgba(255,255,255,0.08)" />
            <text x={28} y={toY(yv) + 3} textAnchor="end" fill="#6B7280" fontSize="8" fontFamily="monospace">
              {yv}
            </text>
          </g>
        ))}
        <polygon
          points={`${toX(30)},${toY(yLeft) - bandPx} ${toX(90)},${toY(yRight) - bandPx} ${toX(90)},${toY(yRight) + bandPx} ${toX(30)},${toY(yLeft) + bandPx}`}
          fill="rgba(16, 185, 129, 0.16)"
        />
        <line
          x1={toX(30)}
          y1={toY(yLeft)}
          x2={toX(90)}
          y2={toY(yRight)}
          stroke="#10B981"
          strokeWidth="2.1"
        />
        <line
          x1={toX(x1)}
          y1={14}
          x2={toX(x1)}
          y2={106}
          stroke="#F59E0B"
          strokeWidth="1.2"
          strokeDasharray="3 3"
        />
        <circle cx={toX(x1)} cy={toY(condMean)} r={4.2} fill="#F59E0B" />
        <text x={Math.min(305, Math.max(70, toX(x1)))} y={Math.max(14, toY(condMean) - 8)} textAnchor="middle" fill="#FDE68A" fontSize="8.5" fontFamily="monospace">
          E[X₂|X₁]={condMean.toFixed(1)}
        </text>
        {[30, 45, 60, 75, 90].map((xv) => (
          <text key={xv} x={toX(xv)} y={117} textAnchor="middle" fill="#8B92A0" fontSize="8.5" fontFamily="monospace">
            {xv}
          </text>
        ))}
      </svg>

      <div className="grid grid-cols-3 gap-2 font-mono tabular-nums text-xs">
        <div className="p-2 rounded bg-[#111214] border border-[#262A34]">
          <div className="text-[10.5px] text-[var(--text-muted)]">MMSE E[X₂ | X₁={x1}]</div>
          <div className="text-emerald-300 font-semibold">{condMean.toFixed(1)}</div>
        </div>
        <div className="p-2 rounded bg-[#111214] border border-[#262A34]">
          <div className="text-[10.5px] text-[var(--text-muted)]">Const Var(X₂|X₁)</div>
          <div className="text-sky-300 font-semibold">{condVar.toFixed(1)} (σ={condStd.toFixed(1)})</div>
        </div>
        <div className="p-2 rounded bg-[#111214] border border-[#262A34]">
          <div className="text-[10.5px] text-[var(--text-muted)]">Var(X₁+X₂) / Var(X₁−X₂)</div>
          <div className="text-[#F3F4F6] font-semibold">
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
  const sigmaSq = 0.25; // worst-case Bernoulli p(1-p) <= 0.25
  const maxN = 2200;

  const trueVarM = sigmaSq / n + sharedBiasVar;
  const trueStdM = Math.sqrt(trueVarM);
  const k = eps / trueStdM;
  const chebyshevBound = Math.min(1, 1 / (k * k));
  const cltTail = 2 * (1 - standardNormalCdf(k));

  const nToX = (sampleN: number) => 30 + ((sampleN - 25) / (maxN - 25)) * 314;
  const seToY = (se: number) => 94 - Math.min(1, se / 0.16) * 74;

  const curvePts = useMemo(() => {
    const pts: string[] = [];
    for (let i = 0; i <= 80; i++) {
      const sampleN = 25 + (i / 80) * (maxN - 25);
      const se = Math.sqrt(sigmaSq / sampleN + sharedBiasVar);
      pts.push(`${nToX(sampleN).toFixed(1)},${seToY(se).toFixed(1)}`);
    }
    return pts.join(' ');
  }, [sharedBiasVar]);

  const floorY = seToY(Math.sqrt(sharedBiasVar));
  const curX = nToX(n);
  const curY = seToY(trueStdM);

  return (
    <div data-testid="lln-clt-bounds-visualizer" className="space-y-3">
      <div>
        <span className="text-xs font-semibold text-[#ECEEF2]">
          Sample Mean Error Decay (1/√n) vs. Shared Bias Floor &amp; Chebyshev vs. CLT
        </span>
        <p className="text-[11px] text-[#9CA3AF]">
          With independent samples (Var(B) = 0), error shrinks as 1/√n (4× more samples halves the error). Add shared bias Var(B) &gt; 0 and the curve hits an irreducible amber floor — averaging NEVER cancels shared bias!
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <label className="block p-2 rounded bg-[#111214] border border-[#262A34] space-y-1 text-xs text-[#C5CBD6]">
          <div className="flex justify-between font-mono tabular-nums">
            <span>Sample Size n (margin ε = ±0.05)</span>
            <span className="text-emerald-300 font-semibold">n = {n}</span>
          </div>
          <input
            type="range"
            min={25}
            max={maxN}
            step={25}
            value={n}
            onChange={(e) => setN(Number(e.target.value))}
            className="w-full accent-emerald-500"
          />
        </label>

        <label className="block p-2 rounded bg-[#111214] border border-[#262A34] space-y-1 text-xs text-[#C5CBD6]">
          <div className="flex justify-between font-mono tabular-nums">
            <span>Shared Sensor Bias Var(B)</span>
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
            className="w-full accent-amber-500"
          />
        </label>
      </div>

      <svg
        viewBox="0 0 360 114"
        className="w-full h-28 bg-[#111214] rounded border border-[#262A34]"
        role="img"
        aria-label="Sample mean standard error curve showing 1/sqrt(n) decay, live sample size marker, and shared bias floor"
      >
        <line x1="30" y1="94" x2="344" y2="94" stroke="#374151" strokeWidth="1" />
        {[0, 0.05, 0.1, 0.15].map((seTick) => (
          <g key={seTick}>
            <line x1="30" y1={seToY(seTick)} x2="344" y2={seToY(seTick)} stroke="rgba(255,255,255,0.06)" />
            <text x="26" y={seToY(seTick) + 3} textAnchor="end" fill="#6B7280" fontSize="8" fontFamily="monospace">
              {seTick.toFixed(2)}
            </text>
          </g>
        ))}
        {sharedBiasVar > 0 && (
          <line
            x1="30"
            y1={floorY}
            x2="344"
            y2={floorY}
            stroke="#F59E0B"
            strokeWidth="1.3"
            strokeDasharray="4 3"
          />
        )}
        <polyline points={curvePts} fill="none" stroke="#10B981" strokeWidth="2.1" />
        <line x1={curX} y1={16} x2={curX} y2={94} stroke="#38BDF8" strokeWidth="1" strokeDasharray="2 2" />
        <circle cx={curX} cy={curY} r={4} fill="#38BDF8" stroke="#0B0C0E" strokeWidth="1" />
        <text x="36" y="15" fill="#9CA3AF" fontSize="8.5" fontFamily="monospace">
          Std Error σ(Mₙ) = √(0.25/n + Var(B))
        </text>
        {sharedBiasVar > 0 && (
          <text x="210" y={Math.max(24, floorY - 5)} fill="#F59E0B" fontSize="8.5" fontFamily="monospace">
            Bias floor √Var(B) = {Math.sqrt(sharedBiasVar).toFixed(3)}
          </text>
        )}
        {[100, 500, 1000, 1500, 2200].map((nt) => (
          <text key={nt} x={nToX(nt)} y="108" textAnchor="middle" fill="#8B92A0" fontSize="8" fontFamily="monospace">
            n={nt}
          </text>
        ))}
      </svg>

      <div className="grid grid-cols-3 gap-2 font-mono tabular-nums text-xs">
        <div className="p-2 rounded bg-[#111214] border border-[#262A34]">
          <div className="text-[10.5px] text-[var(--text-muted)]">Std Error σ(Mₙ)</div>
          <div className="text-sky-300 font-semibold">{trueStdM.toFixed(4)}</div>
        </div>
        <div className="p-2 rounded bg-[#111214] border border-[#262A34]">
          <div className="text-[10.5px] text-[var(--text-muted)]">Chebyshev (loose ≤ 1/k²)</div>
          <div className="text-amber-300 font-semibold">{(chebyshevBound * 100).toFixed(2)}%</div>
        </div>
        <div className="p-2 rounded bg-[#111214] border border-[#262A34]">
          <div className="text-[10.5px] text-[var(--text-muted)]">CLT Normal Tail (tight)</div>
          <div className="text-emerald-300 font-semibold">{(cltTail * 100).toFixed(2)}%</div>
        </div>
      </div>
    </div>
  );
}
