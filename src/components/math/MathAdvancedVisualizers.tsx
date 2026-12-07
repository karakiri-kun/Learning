import { useMemo, useState } from 'react';
import { standardNormalCdf } from '../../utils/math/safeMathEvaluator';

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
    <div className="space-y-3">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <label className="block space-y-1 text-xs text-[#C5CBD6]">
          <div className="flex justify-between font-mono tabular-nums">
            <span>Max Bandwidth b (B ~ U[1, b])</span>
            <span className="text-emerald-300">b = {bMax.toFixed(1)} GB/min</span>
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

        <label className="block space-y-1 text-xs text-[#C5CBD6]">
          <div className="flex justify-between font-mono tabular-nums">
            <span>Tail Threshold t (P(T &gt; t))</span>
            <span className="text-sky-300">t = {cutoffT.toFixed(1)} min</span>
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
            <span>Exact Tower E[S/B] = E[S]·E[1/B]</span>
            <span className="text-emerald-300 font-semibold">{exactMean.toFixed(4)} min</span>
          </div>
          <div className="h-2.5 rounded bg-[#111214] border border-[#262A34] overflow-hidden">
            <div
              className="h-full bg-emerald-500 transition-all duration-150"
              style={{ width: `${(exactMean / maxBar) * 100}%` }}
            />
          </div>
        </div>
        <div className="space-y-1">
          <div className="flex justify-between text-[#9CA3AF]">
            <span>Naive Plug-in E[S] / E[B] (Jensen Trap)</span>
            <span className="text-amber-300 font-semibold">{naiveMean.toFixed(4)} min</span>
          </div>
          <div className="h-2.5 rounded bg-[#111214] border border-[#262A34] overflow-hidden">
            <div
              className="h-full bg-amber-500/80 transition-all duration-150"
              style={{ width: `${(naiveMean / maxBar) * 100}%` }}
            />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2 font-mono tabular-nums text-xs">
        <div className="p-2 rounded bg-[#111214] border border-[#262A34]">
          <div className="text-[11px] text-[var(--text-muted)]">Exact P(T &gt; {cutoffT})</div>
          <div className="text-emerald-300 font-semibold">{(exactTail * 100).toFixed(2)}%</div>
        </div>
        <div className="p-2 rounded bg-[#111214] border border-[#262A34]">
          <div className="text-[11px] text-[var(--text-muted)]">Naive P(T &gt; {cutoffT})</div>
          <div className="text-amber-300 font-semibold">{(naiveTail * 100).toFixed(2)}%</div>
        </div>
        <div className="p-2 rounded bg-[#111214] border border-[#262A34]">
          <div className="text-[11px] text-[var(--text-muted)]">Risk Multiplier</div>
          <div className="text-sky-300 font-semibold">{tailRatio.toFixed(2)}×</div>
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

  const toX = (val: number) => 28 + ((val - 30) / 60) * 304;
  const toY = (val: number) => 94 - ((val - 30) / 60) * 78;

  const yLeft = mu2 + rho * (30 - mu1);
  const yRight = mu2 + rho * (90 - mu1);
  const bandPx = (condStd / 60) * 78;

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <label className="block space-y-1 text-xs text-[#C5CBD6]">
          <div className="flex justify-between font-mono tabular-nums">
            <span>Correlation ρ₁₂ (σ₁ = σ₂ = 10)</span>
            <span className="text-emerald-300">{rho >= 0 ? `+${rho.toFixed(2)}` : rho.toFixed(2)}</span>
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

        <label className="block space-y-1 text-xs text-[#C5CBD6]">
          <div className="flex justify-between font-mono tabular-nums">
            <span>Observed Subscore X₁ = x₁</span>
            <span className="text-amber-300">x₁ = {x1}</span>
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
        viewBox="0 0 360 108"
        className="w-full h-28 bg-[#111214] rounded border border-[#262A34]"
        role="img"
        aria-label="Conditional Gaussian regression line E[X2|X1=x1] with constant conditional standard deviation band"
      >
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
          strokeWidth="2"
        />
        <line
          x1={toX(x1)}
          y1={12}
          x2={toX(x1)}
          y2={96}
          stroke="#F59E0B"
          strokeWidth="1.2"
          strokeDasharray="3 3"
        />
        <circle cx={toX(x1)} cy={toY(condMean)} r={4} fill="#F59E0B" />
        <text x={32} y={104} fill="#8B92A0" fontSize="8.5" fontFamily="monospace">
          X₁ = 30
        </text>
        <text x={300} y={104} fill="#8B92A0" fontSize="8.5" fontFamily="monospace">
          X₁ = 90
        </text>
      </svg>

      <div className="grid grid-cols-3 gap-2 font-mono tabular-nums text-xs">
        <div className="p-2 rounded bg-[#111214] border border-[#262A34]">
          <div className="text-[11px] text-[var(--text-muted)]">E[X₂ | X₁={x1}]</div>
          <div className="text-emerald-300 font-semibold">{condMean.toFixed(1)}</div>
        </div>
        <div className="p-2 rounded bg-[#111214] border border-[#262A34]">
          <div className="text-[11px] text-[var(--text-muted)]">Const Var(X₂|X₁)</div>
          <div className="text-sky-300 font-semibold">{condVar.toFixed(1)} (σ={condStd.toFixed(1)})</div>
        </div>
        <div className="p-2 rounded bg-[#111214] border border-[#262A34]">
          <div className="text-[11px] text-[var(--text-muted)]">Var(+) / Var(−)</div>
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

  const trueVarM = sigmaSq / n + sharedBiasVar;
  const trueStdM = Math.sqrt(trueVarM);
  const k = eps / trueStdM;
  const chebyshevBound = Math.min(1, 1 / (k * k));
  const cltTail = 2 * (1 - standardNormalCdf(k));

  const curvePts = useMemo(() => {
    const pts: string[] = [];
    for (let i = 0; i <= 60; i++) {
      const sampleN = 10 + (i / 60) * 990;
      const se = Math.sqrt(sigmaSq / sampleN + sharedBiasVar);
      const px = 20 + (i / 60) * 324;
      const py = 92 - Math.min(1, se / 0.22) * 74;
      pts.push(`${px.toFixed(1)},${py.toFixed(1)}`);
    }
    return pts.join(' ');
  }, [sharedBiasVar]);

  const floorY = 92 - Math.min(1, Math.sqrt(sharedBiasVar) / 0.22) * 74;

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <label className="block space-y-1 text-xs text-[#C5CBD6]">
          <div className="flex justify-between font-mono tabular-nums">
            <span>Sample Size n (ε = ±0.05)</span>
            <span className="text-emerald-300">n = {n}</span>
          </div>
          <input
            type="range"
            min={25}
            max={2200}
            step={25}
            value={n}
            onChange={(e) => setN(Number(e.target.value))}
            className="w-full accent-emerald-500"
          />
        </label>

        <label className="block space-y-1 text-xs text-[#C5CBD6]">
          <div className="flex justify-between font-mono tabular-nums">
            <span>Shared Bias Var(B)</span>
            <span className={sharedBiasVar > 0 ? 'text-amber-300' : 'text-sky-300'}>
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
        viewBox="0 0 360 104"
        className="w-full h-24 bg-[#111214] rounded border border-[#262A34]"
        role="img"
        aria-label="Sample mean standard error curve showing 1/sqrt(n) decay and shared bias floor"
      >
        <line x1="20" y1="92" x2="344" y2="92" stroke="#374151" strokeWidth="1" />
        {sharedBiasVar > 0 && (
          <line
            x1="20"
            y1={floorY}
            x2="344"
            y2={floorY}
            stroke="#F59E0B"
            strokeWidth="1.2"
            strokeDasharray="4 3"
          />
        )}
        <polyline points={curvePts} fill="none" stroke="#10B981" strokeWidth="2" />
        <text x="24" y="16" fill="#9CA3AF" fontSize="8.5" fontFamily="monospace">
          σ(Mₙ) = √(0.25/n + Var(B))
        </text>
        {sharedBiasVar > 0 && (
          <text x="200" y={Math.max(24, floorY - 4)} fill="#F59E0B" fontSize="8.5" fontFamily="monospace">
            Irreducible bias floor √Var(B)
          </text>
        )}
      </svg>

      <div className="grid grid-cols-3 gap-2 font-mono tabular-nums text-xs">
        <div className="p-2 rounded bg-[#111214] border border-[#262A34]">
          <div className="text-[11px] text-[var(--text-muted)]">Std Error σ(Mₙ)</div>
          <div className="text-[#F3F4F6] font-semibold">{trueStdM.toFixed(4)}</div>
        </div>
        <div className="p-2 rounded bg-[#111214] border border-[#262A34]">
          <div className="text-[11px] text-[var(--text-muted)]">Chebyshev ≤ 1/k²</div>
          <div className="text-amber-300 font-semibold">{(chebyshevBound * 100).toFixed(2)}%</div>
        </div>
        <div className="p-2 rounded bg-[#111214] border border-[#262A34]">
          <div className="text-[11px] text-[var(--text-muted)]">CLT Tail 2(1−Φ(k))</div>
          <div className="text-emerald-300 font-semibold">{(cltTail * 100).toFixed(2)}%</div>
        </div>
      </div>
    </div>
  );
}

interface DiscreteSupportPreset {
  id: 'die' | 'coin' | 'nonuniform';
  label: string;
  points: Array<{ x: number; p: number }>;
}

const DISCRETE_CDF_PRESETS: DiscreteSupportPreset[] = [
  {
    id: 'nonuniform',
    label: 'Skewed {0,1,3,4}',
    points: [
      { x: 0, p: 0.15 },
      { x: 1, p: 0.35 },
      { x: 3, p: 0.3 },
      { x: 4, p: 0.2 },
    ],
  },
  {
    id: 'die',
    label: 'Fair Die {1..6}',
    points: [1, 2, 3, 4, 5, 6].map((x) => ({ x, p: 1 / 6 })),
  },
  {
    id: 'coin',
    label: 'Biased {0,1}',
    points: [
      { x: 0, p: 0.3 },
      { x: 1, p: 0.7 },
    ],
  },
];

/** Week 2: Discrete PMF Bars & Right-Continuous CDF Step Jumps */
export function DiscreteCdfVisualizer() {
  const [presetId, setPresetId] = useState<DiscreteSupportPreset['id']>('nonuniform');
  const [queryX, setQueryX] = useState(1.5);

  const preset = DISCRETE_CDF_PRESETS.find((p) => p.id === presetId) ?? DISCRETE_CDF_PRESETS[0];
  const minX = -0.5;
  const maxX = Math.max(4.5, preset.points[preset.points.length - 1].x + 0.8);

  const expected = preset.points.reduce((acc, pt) => acc + pt.x * pt.p, 0);
  const variance = preset.points.reduce((acc, pt) => acc + (pt.x - expected) ** 2 * pt.p, 0);
  const cdfAtQuery = preset.points
    .filter((pt) => pt.x <= queryX + 1e-9)
    .reduce((acc, pt) => acc + pt.p, 0);
  const exactJump = preset.points.find((pt) => Math.abs(pt.x - queryX) < 1e-6)?.p ?? 0;

  const W = 176;
  const H = 112;
  const mapX = (v: number) => 18 + ((v - minX) / (maxX - minX)) * (W - 30);
  const maxPmf = Math.max(0.4, ...preset.points.map((pt) => pt.p));

  const steps: Array<{ x0: number; x1: number; y: number; jumpX?: number; prevY?: number }> = [];
  let cum = 0;
  let prevX = minX;
  for (const pt of preset.points) {
    steps.push({ x0: prevX, x1: pt.x, y: cum });
    const nextCum = Math.min(1, cum + pt.p);
    steps.push({ x0: pt.x, x1: pt.x, y: nextCum, jumpX: pt.x, prevY: cum });
    cum = nextCum;
    prevX = pt.x;
  }
  steps.push({ x0: prevX, x1: maxX, y: 1 });

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-1.5">
        {DISCRETE_CDF_PRESETS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setPresetId(item.id)}
            className={`px-2 py-0.5 text-[11px] font-mono rounded border transition-colors ${
              presetId === item.id
                ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200'
                : 'bg-[#111214] border-[#262A34] text-[#9CA3AF] hover:text-[#ECEEF2]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      <label className="block space-y-1 text-xs text-[#C5CBD6]">
        <div className="flex justify-between font-mono tabular-nums">
          <span>Query point x (right-continuous F(x) = P(X ≤ x))</span>
          <span className="text-amber-300">x = {queryX.toFixed(1)}</span>
        </div>
        <input
          type="range"
          min={-0.5}
          max={6.5}
          step={0.5}
          value={queryX}
          onChange={(e) => setQueryX(Number(e.target.value))}
          className="w-full accent-amber-500"
        />
      </label>

      <div className="grid grid-cols-2 gap-2">
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-28 rounded bg-[#111214] border border-[#262A34]" role="img" aria-label="Discrete PMF bar chart">
          <line x1={16} y1={88} x2={W - 10} y2={88} stroke="#374151" strokeWidth="1" />
          {preset.points.map((pt) => {
            const x = mapX(pt.x);
            const h = (pt.p / maxPmf) * 60;
            const active = pt.x <= queryX + 1e-9;
            return (
              <g key={pt.x}>
                <line x1={x} y1={88} x2={x} y2={88 - h} stroke={active ? '#10B981' : '#4B5563'} strokeWidth="4" />
                <circle cx={x} cy={88 - h} r={3} fill={active ? '#34D399' : '#6B7280'} />
                <text x={x} y={102} textAnchor="middle" className="fill-[#8B92A0] text-[8.5px] font-mono">{pt.x}</text>
              </g>
            );
          })}
          <text x={10} y={14} className="fill-[#8B92A0] text-[8.5px] font-mono">PMF p(x) (shaded ≤ x)</text>
        </svg>

        <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-28 rounded bg-[#111214] border border-[#262A34]" role="img" aria-label="Right-continuous discrete CDF step function">
          <line x1={16} y1={88} x2={W - 10} y2={88} stroke="#374151" strokeWidth="1" />
          <line x1={mapX(Math.min(maxX, Math.max(minX, queryX)))} y1={16} x2={mapX(Math.min(maxX, Math.max(minX, queryX)))} y2={92} stroke="#F59E0B" strokeWidth="1.2" strokeDasharray="3 2" />
          {steps.map((s, idx) =>
            s.jumpX === undefined ? (
              <line key={idx} x1={mapX(s.x0)} y1={88 - s.y * 66} x2={mapX(s.x1)} y2={88 - s.y * 66} stroke="#38BDF8" strokeWidth="2" />
            ) : (
              <g key={idx}>
                <line x1={mapX(s.jumpX)} y1={88 - (s.prevY ?? 0) * 66} x2={mapX(s.jumpX)} y2={88 - s.y * 66} stroke="#38BDF8" strokeWidth="1" strokeDasharray="2 2" />
                <circle cx={mapX(s.jumpX)} cy={88 - (s.prevY ?? 0) * 66} r={2.6} fill="#111214" stroke="#38BDF8" strokeWidth="1.4" />
                <circle cx={mapX(s.jumpX)} cy={88 - s.y * 66} r={2.8} fill="#38BDF8" />
              </g>
            ),
          )}
          <text x={10} y={14} className="fill-[#8B92A0] text-[8.5px] font-mono">CDF F(x): jump = p(x)</text>
        </svg>
      </div>

      <div className="grid grid-cols-3 gap-2 font-mono tabular-nums text-xs">
        <div className="p-2 rounded bg-[#111214] border border-[#262A34]">
          <div className="text-[10px] text-[var(--text-muted)]">F({queryX.toFixed(1)}) / Jump</div>
          <div className="text-sky-300 font-semibold">{cdfAtQuery.toFixed(3)} ({exactJump.toFixed(2)})</div>
        </div>
        <div className="p-2 rounded bg-[#111214] border border-[#262A34]">
          <div className="text-[10px] text-[var(--text-muted)]">Mean E[X]</div>
          <div className="text-emerald-300 font-semibold">{expected.toFixed(3)}</div>
        </div>
        <div className="p-2 rounded bg-[#111214] border border-[#262A34]">
          <div className="text-[10px] text-[var(--text-muted)]">Var[X]</div>
          <div className="text-[#ECEEF2] font-semibold">{variance.toFixed(3)}</div>
        </div>
      </div>
    </div>
  );
}

