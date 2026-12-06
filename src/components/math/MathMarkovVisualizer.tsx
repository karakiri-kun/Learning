import { useMemo, useState } from 'react';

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

const SERVER_3_P: Matrix = [
  [0.9, 0.08, 0.02],
  [0.3, 0.6, 0.1],
  [0.5, 0.0, 0.5],
];

const WIRELESS_2_P: Matrix = [
  [0.95, 0.05],
  [0.25, 0.75],
];

/** Week 14: Markov Chain P^n Matrix Power & Convergence Explorer */
export function MarkovPowersVisualizer() {
  const [preset, setPreset] = useState<'server3' | 'wireless2'>('server3');
  const [stepN, setStepN] = useState(2);

  const pMat = preset === 'server3' ? SERVER_3_P : WIRELESS_2_P;
  const labels = preset === 'server3' ? ['L', 'R', 'T'] : ['Good (1)', 'Bad (2)'];

  const pn = useMemo(() => matrixPower(pMat, stepN), [pMat, stepN]);

  const series = useMemo(() => {
    const targetCol = preset === 'server3' ? 2 : 1;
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
  }, [pMat, preset]);

  const highlightEntry = preset === 'server3' ? pn[0][2] : pn[1][0];
  const naivePower =
    preset === 'server3' ? Math.pow(pMat[0][2], stepN) : Math.pow(pMat[1][0], stepN);
  const highlightSub = preset === 'server3' ? 'LT' : '21';

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="inline-flex rounded bg-[#111214] border border-[#262A34] p-0.5 text-[11px]">
          <button
            type="button"
            onClick={() => setPreset('server3')}
            className={`px-2 py-1 rounded transition-colors ${
              preset === 'server3' ? 'bg-emerald-600 text-white' : 'text-[#9CA3AF] hover:text-white'
            }`}
          >
            3-State Server (L, R, T)
          </button>
          <button
            type="button"
            onClick={() => setPreset('wireless2')}
            className={`px-2 py-1 rounded transition-colors ${
              preset === 'wireless2' ? 'bg-emerald-600 text-white' : 'text-[#9CA3AF] hover:text-white'
            }`}
          >
            2-State Wireless (a=0.05, b=0.25)
          </button>
        </div>
        <span className="text-xs font-mono text-emerald-300 tabular-nums">n = {stepN} steps</span>
      </div>

      <label className="block space-y-1 text-xs text-[#C5CBD6]">
        <div className="flex justify-between font-mono tabular-nums">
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

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
        <div className="overflow-x-auto rounded border border-[#262A34] bg-[#111214]">
          <table className="w-full text-left text-[11px] font-mono tabular-nums">
            <thead>
              <tr className="border-b border-[#242832] text-[var(--text-muted)]">
                <th className="px-2 py-1.5">
                  P<sup>{stepN}</sup>
                </th>
                {labels.map((l) => (
                  <th key={l} className="px-2 py-1.5">{l}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E222B] text-[#ECEEF2]">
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
          className="w-full h-24 bg-[#111214] rounded border border-[#262A34]"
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
            {preset === 'server3' ? 'P(Xₙ=T | X₀=L vs T) converges to 0.0625' : 'P(Xₙ=Bad | X₀=1 vs 2) converges to 1/6'}
          </text>
        </svg>
      </div>
    </div>
  );
}
