import { useEffect, useMemo, useState } from 'react';
import type { MathProblem } from '../../types/course';
import { MarkovTransitionGraph } from '../visualizers/MarkovTransitionGraph';

type Matrix = number[][];

function multiplyMatrices(a: Matrix, b: Matrix): Matrix {
  const size = a.length;
  const out: Matrix = Array.from({ length: size }, () => Array(size).fill(0));
  for (let i = 0; i < size; i++) {
    for (let k = 0; k < size; k++) {
      for (let j = 0; j < size; j++) {
        out[i][j] += a[i][k] * b[k][j];
      }
    }
  }
  return out;
}

export function matrixPower(p: Matrix, n: number): Matrix {
  const size = p.length;
  let result: Matrix = Array.from({ length: size }, (_, i) =>
    Array.from({ length: size }, (_, j) => (i === j ? 1 : 0))
  );
  let base = p;
  let exp = n;
  while (exp > 0) {
    if (exp % 2 === 1) result = multiplyMatrices(result, base);
    base = multiplyMatrices(base, base);
    exp = Math.floor(exp / 2);
  }
  return result;
}

type MarkovPresetId = 'server3' | 'wireless2' | 'retry2' | 'datacenter2';

interface MarkovPresetConfig {
  id: MarkovPresetId;
  buttonLabel: string;
  matrix: Matrix;
  labels: readonly string[];
  targetCol: number;
  highlightRow: number;
  highlightCol: number;
  highlightSub: string;
  steadyTarget: number;
  convergenceCaption: string;
}

const MARKOV_PRESETS: Record<MarkovPresetId, MarkovPresetConfig> = {
  server3: {
    id: 'server3',
    buttonLabel: '3-State Server (L, R, T)',
    matrix: [
      [0.9, 0.08, 0.02],
      [0.3, 0.6, 0.1],
      [0.5, 0.0, 0.5],
    ],
    labels: ['L', 'R', 'T'],
    targetCol: 2,
    highlightRow: 0,
    highlightCol: 2,
    highlightSub: 'LT',
    steadyTarget: 0.0625,
    convergenceCaption: 'P(Xₙ=T | X₀=L vs T) → π_T = 0.0625',
  },
  wireless2: {
    id: 'wireless2',
    buttonLabel: 'Wireless (a=0.05, b=0.25)',
    matrix: [
      [0.95, 0.05],
      [0.25, 0.75],
    ],
    labels: ['Good (1)', 'Bad (2)'],
    targetCol: 1,
    highlightRow: 1,
    highlightCol: 0,
    highlightSub: '21',
    steadyTarget: 1 / 6,
    convergenceCaption: 'P(Xₙ=Bad | X₀=1 vs 2) → π₂ = 0.1667',
  },
  retry2: {
    id: 'retry2',
    buttonLabel: 'Retry-Buffer (Quiz 6)',
    matrix: [
      [0.9317, 0.0683],
      [0.6509, 0.3491],
    ],
    labels: ['A (Aman)', 'K (Over)'],
    targetCol: 1,
    highlightRow: 1,
    highlightCol: 1,
    highlightSub: 'KK',
    steadyTarget: 0.095,
    convergenceCaption: 'P(Xₙ=K | X₀=A vs K) → π_K = 0.0950',
  },
  datacenter2: {
    id: 'datacenter2',
    buttonLabel: 'Data Center (M10-P5)',
    matrix: [
      [0.85, 0.15],
      [0.6, 0.4],
    ],
    labels: ['A (Active)', 'M (Maint)'],
    targetCol: 0,
    highlightRow: 1,
    highlightCol: 0,
    highlightSub: 'MA',
    steadyTarget: 0.8,
    convergenceCaption: 'P(Xₙ=A | X₀=A vs M) → π_A = 0.8000',
  },
};

const PRESET_ORDER: readonly MarkovPresetId[] = ['server3', 'wireless2', 'retry2', 'datacenter2'];

function inferMarkovPreset(problem?: MathProblem): MarkovPresetId {
  if (!problem) return 'server3';
  if (problem.id === 'prob-m10-p3') return 'wireless2';
  if (problem.id === 'prob-m10-p4') return 'retry2';
  if (problem.id === 'prob-m10-p5') return 'datacenter2';
  return 'server3';
}

/** Week 14: Markov Chain P^n Matrix Power & Convergence Explorer */
export function MarkovPowersVisualizer({ activeProblem }: { activeProblem?: MathProblem }) {
  const [preset, setPreset] = useState<MarkovPresetId>(() => inferMarkovPreset(activeProblem));
  const [stepN, setStepN] = useState(2);

  useEffect(() => {
    if (activeProblem) setPreset(inferMarkovPreset(activeProblem));
  }, [activeProblem?.id]);

  const cfg = MARKOV_PRESETS[preset];
  const pMat = cfg.matrix;
  const labels = cfg.labels;

  const pn = useMemo(() => matrixPower(pMat, stepN), [pMat, stepN]);

  const stepToX = (step: number) => 36 + ((step - 1) / 19) * 320;
  const probToY = (prob: number) => 126 - Math.min(1, Math.max(0, prob)) * 98;

  const series = useMemo(() => {
    const targetCol = cfg.targetCol;
    const row0: string[] = [];
    const rowLast: string[] = [];
    const lastIdx = pMat.length - 1;
    let cur = pMat;
    for (let step = 1; step <= 20; step++) {
      const px = stepToX(step);
      row0.push(`${px.toFixed(1)},${probToY(cur[0][targetCol]).toFixed(1)}`);
      rowLast.push(`${px.toFixed(1)},${probToY(cur[lastIdx][targetCol]).toFixed(1)}`);
      cur = multiplyMatrices(cur, pMat);
    }
    return { row0: row0.join(' '), rowLast: rowLast.join(' ') };
  }, [cfg.targetCol, pMat]);

  const lastIdx = pMat.length - 1;
  const curRow0Prob = pn[0][cfg.targetCol];
  const curRowLastProb = pn[lastIdx][cfg.targetCol];
  const highlightEntry = pn[cfg.highlightRow][cfg.highlightCol];
  const naivePower = Math.pow(pMat[cfg.highlightRow][cfg.highlightCol], stepN);
  const highlightSub = cfg.highlightSub;

  return (
    <div className="space-y-4" data-testid="markov-powers-visualizer">
      <div className="space-y-0.5">
        <div className="text-sm font-semibold text-[#F5F7FA]">
          Markov Multi-Step Matrix Pⁿ &amp; Steady-State Mixing (πP = π)
        </div>
        <p className="text-xs text-[#98A1B3]">
          Slide n upward to watch every row of Pⁿ converge to the exact same stationary distribution π — emerald (starting in {labels[0]}) and amber (starting in {labels[lastIdx]}) forget their starting state!
        </p>
      </div>

      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="inline-flex flex-wrap rounded-lg bg-white/[0.04] border border-white/[0.08] p-0.5 text-[11px] gap-0.5">
          {PRESET_ORDER.map((id) => {
            const item = MARKOV_PRESETS[id];
            return (
              <button
                key={id}
                type="button"
                data-testid={`markov-preset-${id}`}
                onClick={() => setPreset(id)}
                className={`px-2.5 py-1 rounded-md whitespace-nowrap shrink-0 transition-colors ${
                  preset === id
                    ? 'bg-emerald-500/20 text-emerald-200 font-semibold'
                    : 'text-[#98A1B3] hover:text-white'
                }`}
              >
                {item.buttonLabel}
              </button>
            );
          })}
        </div>
        <span className="text-xs font-mono text-emerald-300 font-semibold tabular-nums">n = {stepN} steps</span>
      </div>

      <label className="block space-y-1.5 text-xs">
        <div className="flex justify-between font-mono tabular-nums gap-2 flex-wrap">
          <span className="text-[#D1D7E2]">Step Horizon n (P⁽ⁿ⁾ = Pⁿ)</span>
          <span className="text-sky-300">
            p<sub>{highlightSub}</sub>({stepN}) = {highlightEntry.toFixed(4)} · trap p<sup>{stepN}</sup> = {naivePower.toFixed(4)}
          </span>
        </div>
        <input
          type="range"
          min={1}
          max={20}
          step={1}
          value={stepN}
          onChange={(e) => setStepN(Number(e.target.value))}
          className="w-full accent-emerald-400"
        />
      </label>

      <MarkovTransitionGraph
        matrix={pMat}
        stateProbs={pn[0] ?? []}
        labels={labels}
        stepN={stepN}
      />

      <div className="grid grid-cols-1 md:grid-cols-[0.95fr_1.15fr] gap-4 items-stretch min-w-0">
        <div className="min-w-0 overflow-x-auto rounded-lg border border-white/[0.07] bg-[#0B0E14] p-2 flex items-center">
          <table className="w-full text-left text-xs font-mono tabular-nums">
            <thead>
              <tr className="border-b border-white/[0.08] text-[#98A1B3]">
                <th className="px-2 py-1.5">P<sup>{stepN}</sup></th>
                {labels.map((l) => (
                  <th key={l} className="px-2 py-1.5">{l}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06] text-[#F5F7FA]">
              {pn.map((row, rIdx) => (
                <tr key={labels[rIdx]}>
                  <td className="px-2 py-1.5 text-emerald-300 font-semibold">{labels[rIdx]}</td>
                  {row.map((val, cIdx) => (
                    <td key={cIdx} className="px-2 py-1.5">
                      {val.toFixed(4)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="min-w-0 rounded-lg border border-white/[0.07] bg-[#0B0E14] p-2.5">
          <svg
            viewBox="0 0 380 152"
            className="w-full h-40"
            role="img"
            aria-label="Markov chain multi-step row convergence over n = 1 to 20"
          >
            {[0, 0.5, 1].map((pv) => (
              <g key={pv}>
                <line x1={36} y1={probToY(pv)} x2={356} y2={probToY(pv)} stroke="rgba(255,255,255,0.06)" />
                <text x={30} y={probToY(pv) + 3} textAnchor="end" fill="#6B7280" fontSize="8.5" fontFamily="monospace">
                  {pv.toFixed(1)}
                </text>
              </g>
            ))}
            <line x1={36} y1={126} x2={356} y2={126} stroke="rgba(255,255,255,0.22)" />
            {/* Steady-state asymptote */}
            <line
              x1={36}
              y1={probToY(cfg.steadyTarget)}
              x2={356}
              y2={probToY(cfg.steadyTarget)}
              stroke="rgba(56,189,248,0.5)"
              strokeWidth="1.2"
              strokeDasharray="4 3"
            />
            <polyline points={series.row0} fill="none" stroke="#10B981" strokeWidth="2.2" />
            <polyline points={series.rowLast} fill="none" stroke="#F59E0B" strokeWidth="2.2" />
            <line x1={stepToX(stepN)} y1={22} x2={stepToX(stepN)} y2={126} stroke="#38BDF8" strokeWidth="1.2" strokeDasharray="3 3" />
            <circle cx={stepToX(stepN)} cy={probToY(curRow0Prob)} r={3.8} fill="#10B981" stroke="#0B0E14" strokeWidth="1" />
            <circle cx={stepToX(stepN)} cy={probToY(curRowLastProb)} r={3.8} fill="#F59E0B" stroke="#0B0E14" strokeWidth="1" />
            <text x={40} y={16} fill="#9CA3AF" fontSize="9" fontFamily="monospace">
              {cfg.convergenceCaption}
            </text>
            {[1, 5, 10, 15, 20].map((nt) => (
              <text key={nt} x={stepToX(nt)} y={142} textAnchor="middle" fill="#8B92A0" fontSize="8.5" fontFamily="monospace">
                n={nt}
              </text>
            ))}
          </svg>
        </div>
      </div>
    </div>
  );
}
