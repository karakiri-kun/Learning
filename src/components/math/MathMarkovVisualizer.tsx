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
    convergenceCaption: 'P(Xₙ=T | X₀=L vs T) converges to 0.0625',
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
    convergenceCaption: 'P(Xₙ=Bad | X₀=1 vs 2) converges to 1/6 ≈ 0.1667',
  },
  retry2: {
    id: 'retry2',
    buttonLabel: 'Retry-Buffer (Quiz 6)',
    matrix: [
      [0.9317, 0.0683],
      [0.6509, 0.3491],
    ],
    labels: ['A (Aman)', 'K (Kelebihan)'],
    targetCol: 1,
    highlightRow: 1,
    highlightCol: 1,
    highlightSub: 'KK',
    convergenceCaption: 'P(Xₙ=K | X₀=A vs K) converges to 0.0950',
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
    convergenceCaption: 'P(Xₙ=A | X₀=A vs M) converges to π_A = 0.8000',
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

  const series = useMemo(() => {
    const targetCol = cfg.targetCol;
    const row0: string[] = [];
    const rowLast: string[] = [];
    const lastIdx = pMat.length - 1;
    let cur = pMat;
    for (let step = 1; step <= 20; step++) {
      const px = 20 + ((step - 1) / 19) * 320;
      const y0 = 92 - Math.min(1, cur[0][targetCol]) * 76;
      const yL = 92 - Math.min(1, cur[lastIdx][targetCol]) * 76;
      row0.push(`${px.toFixed(1)},${y0.toFixed(1)}`);
      rowLast.push(`${px.toFixed(1)},${yL.toFixed(1)}`);
      cur = multiplyMatrices(cur, pMat);
    }
    return { row0: row0.join(' '), rowLast: rowLast.join(' ') };
  }, [cfg.targetCol, pMat]);

  const highlightEntry = pn[cfg.highlightRow][cfg.highlightCol];
  const naivePower = Math.pow(pMat[cfg.highlightRow][cfg.highlightCol], stepN);
  const highlightSub = cfg.highlightSub;

  return (
    <div className="space-y-3" data-testid="markov-powers-visualizer">
      <div>
        <span className="text-xs font-semibold text-[#ECEEF2]">
          Markov Multi-Step Matrix Pⁿ &amp; Steady-State Mixing (πP = π)
        </span>
        <p className="text-[11px] text-[#9CA3AF]">
          Slide n upward to watch every row of Pⁿ converge to the exact same stationary distribution π — emerald (starting in {labels[0]}) and amber (starting in {labels[labels.length - 1]}) forget their initial state!
        </p>
      </div>
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="inline-flex flex-wrap rounded bg-[var(--surface-panel)] border border-[var(--border-strong)] p-0.5 text-[11px] gap-0.5">
          {PRESET_ORDER.map((id) => {
            const item = MARKOV_PRESETS[id];
            return (
              <button
                key={id}
                type="button"
                data-testid={`markov-preset-${id}`}
                onClick={() => setPreset(id)}
                className={`px-2 py-1 rounded transition-colors ${
                  preset === id
                    ? 'bg-emerald-600 text-white'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                {item.buttonLabel}
              </button>
            );
          })}
        </div>
        <span className="text-xs font-mono text-emerald-300 tabular-nums">n = {stepN} steps</span>
      </div>

      <label className="block space-y-1 text-xs text-[var(--text-secondary)]">
        <div className="flex justify-between font-mono tabular-nums gap-2 flex-wrap">
          <span>Step Horizon n (P⁽ⁿ⁾ = Pⁿ)</span>
          <span className="text-sky-300">
            p<sub>{highlightSub}</sub>({stepN}) = {highlightEntry.toFixed(4)} (trap p<sup>{stepN}</sup> = {naivePower.toFixed(4)})
          </span>
        </div>
        <input
          type="range"
          min={1}
          max={20}
          step={1}
          value={stepN}
          onChange={(e) => setStepN(Number(e.target.value))}
          className="w-full accent-emerald-500"
        />
      </label>

      {/* Live Directed State-Transition Graph synced with n */}
      <MarkovTransitionGraph
        matrix={pMat}
        stateProbs={pn[0] ?? []}
        labels={labels}
        stepN={stepN}
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
        <div className="overflow-x-auto rounded border border-[var(--border-strong)] bg-[var(--surface-panel)]">
          <table className="w-full text-left text-[11px] font-mono tabular-nums">
            <thead>
              <tr className="border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                <th className="px-2 py-1.5">
                  P<sup>{stepN}</sup>
                </th>
                {labels.map((l) => (
                  <th key={l} className="px-2 py-1.5">{l}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)] text-[var(--text-primary)]">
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

        <svg
          viewBox="0 0 360 104"
          className="w-full h-24 bg-[var(--surface-panel)] rounded border border-[var(--border-strong)]"
          role="img"
          aria-label="Markov chain multi-step row convergence over n = 1 to 20"
        >
          <line x1="20" y1="92" x2="340" y2="92" stroke="#374151" strokeWidth="1" />
          <polyline points={series.row0} fill="none" stroke="#10B981" strokeWidth="2" />
          <polyline points={series.rowLast} fill="none" stroke="#F59E0B" strokeWidth="2" />
          <line
            x1={20 + ((stepN - 1) / 19) * 320}
            y1="14"
            x2={20 + ((stepN - 1) / 19) * 320}
            y2="92"
            stroke="#38BDF8"
            strokeWidth="1.2"
            strokeDasharray="3 3"
          />
          <text x="24" y="16" fill="#9CA3AF" fontSize="8.5" fontFamily="monospace">
            {cfg.convergenceCaption}
          </text>
        </svg>
      </div>
    </div>
  );
}
