import { memo, useMemo, useState } from 'react';
import { Check, CheckCircle2, AlertTriangle } from 'lucide-react';
import type { MathCourseId } from '../../../data/courses/mathCourses';
import { formatEvalNumber } from '../../../utils/math/safeMathEvaluator';
import {
  analyzeJointPmfTable,
  matrixDeterminant,
  matrixInverse,
  matrixPower,
  parseTableCell,
  solveMarkovStationary,
} from '../../../utils/math/scratch/scratchTablesEngine';
import { SignalsTablesLab } from './SignalsTablesLab';

type TableLabMode = 'pmf' | 'matrix';
type MatrixOp = 'power' | 'stationary' | 'inv' | 'det';
type GridSize = 2 | 3 | 4;

interface ScratchTablesLabProps {
  courseId?: MathCourseId;
  onUseResult?: (formatted: string) => void;
}

const DEFAULT_PMF: Record<GridSize, { x: string[]; y: string[]; cells: string[][] }> = {
  2: {
    x: ['0', '1'],
    y: ['0', '1'],
    cells: [
      ['0.2', '0.3'],
      ['0.1', '0.4'],
    ],
  },
  3: {
    x: ['0', '1', '2'],
    y: ['0', '1', '2'],
    cells: [
      ['0.1', '0.1', '0.1'],
      ['0.1', '0.2', '0.1'],
      ['0.1', '0.1', '0.1'],
    ],
  },
  4: {
    x: ['0', '1', '2', '3'],
    y: ['0', '1', '2', '3'],
    cells: Array.from({ length: 4 }, () => Array.from({ length: 4 }, () => '1/16')),
  },
};

const DEFAULT_MATRIX: Record<GridSize, string[][]> = {
  2: [
    ['0.7', '0.3'],
    ['0.4', '0.6'],
  ],
  3: [
    ['0.5', '0.3', '0.2'],
    ['0.2', '0.6', '0.2'],
    ['0.1', '0.4', '0.5'],
  ],
  4: [
    ['0.5', '0.5', '0', '0'],
    ['0.25', '0.5', '0.25', '0'],
    ['0', '0.25', '0.5', '0.25'],
    ['0', '0', '0.5', '0.5'],
  ],
};

const TABLE_LAB_KIND_BY_COURSE: Record<MathCourseId, 'signals' | TableLabMode> = {
  probability: 'pmf',
  'signals-systems': 'signals',
  'linear-algebra': 'matrix',
  'engineering-math': 'matrix',
  ieee754: 'matrix',
  microprocessor: 'matrix',
};

export const ScratchTablesLab = memo(function ScratchTablesLab({
  courseId = 'probability',
  onUseResult,
}: ScratchTablesLabProps) {
  const target = TABLE_LAB_KIND_BY_COURSE[courseId];
  if (target === 'signals') {
    return <SignalsTablesLab onUseResult={onUseResult} />;
  }
  return <ProbabilityTablesLab initialMode={target} onUseResult={onUseResult} />;
});

const ProbabilityTablesLab = memo(function ProbabilityTablesLab({
  initialMode = 'pmf',
  onUseResult,
}: {
  initialMode?: TableLabMode;
  onUseResult?: (formatted: string) => void;
}) {
  const [mode, setMode] = useState<TableLabMode>(initialMode);
  const [pmfSize, setPmfSize] = useState<GridSize>(2);
  const [xStrs, setXStrs] = useState<string[]>(DEFAULT_PMF[2].x);
  const [yStrs, setYStrs] = useState<string[]>(DEFAULT_PMF[2].y);
  const [pmfCells, setPmfCells] = useState<string[][]>(DEFAULT_PMF[2].cells);

  const [matSize, setMatSize] = useState<GridSize>(2);
  const [matCells, setMatCells] = useState<string[][]>(DEFAULT_MATRIX[2]);
  const [matOp, setMatOp] = useState<MatrixOp>('power');
  const [matPower, setMatPower] = useState<number>(2);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const sendValue = (key: string, val: number) => {
    if (!Number.isFinite(val)) return;
    const formatted = formatEvalNumber(val);
    onUseResult?.(formatted);
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey(null), 1100);
  };

  const changePmfSize = (next: GridSize) => {
    setPmfSize(next);
    setXStrs((prev) => DEFAULT_PMF[next].x.map((def, i) => prev[i] ?? def));
    setYStrs((prev) => DEFAULT_PMF[next].y.map((def, i) => prev[i] ?? def));
    setPmfCells((prev) =>
      DEFAULT_PMF[next].cells.map((row, r) => row.map((def, c) => prev[r]?.[c] ?? def))
    );
  };

  const changeMatSize = (next: GridSize) => {
    setMatSize(next);
    setMatCells((prev) =>
      DEFAULT_MATRIX[next].map((row, r) => row.map((def, c) => prev[r]?.[c] ?? def))
    );
  };

  const pmfAnalysis = useMemo(() => {
    const xs = xStrs.map(parseTableCell);
    const ys = yStrs.map(parseTableCell);
    const grid = pmfCells.map((row) => row.map(parseTableCell));
    return analyzeJointPmfTable(xs, ys, grid);
  }, [pmfCells, xStrs, yStrs]);

  const numericMatrix = useMemo(
    () => matCells.map((row) => row.map(parseTableCell)),
    [matCells]
  );
  const matrixValid = useMemo(
    () => numericMatrix.every((row) => row.every((v) => Number.isFinite(v))),
    [numericMatrix]
  );

  const matResult = useMemo(() => {
    if (!matrixValid) return null;
    if (matOp === 'power') return { kind: 'matrix' as const, data: matrixPower(numericMatrix, matPower) };
    if (matOp === 'inv') {
      const inv = matrixInverse(numericMatrix);
      return inv ? { kind: 'matrix' as const, data: inv } : { kind: 'error' as const, msg: 'Matrix is singular (det = 0).' };
    }
    if (matOp === 'det') return { kind: 'scalar' as const, value: matrixDeterminant(numericMatrix) };
    const st = solveMarkovStationary(numericMatrix);
    return st.ok ? { kind: 'vector' as const, data: st.pi } : { kind: 'error' as const, msg: st.error };
  }, [matOp, matPower, matrixValid, numericMatrix]);

  return (
    <div data-testid="scratch-tables-lab" className="flex-1 min-h-0 flex flex-col overflow-hidden">
      {/* Sub-mode + Size Controls */}
      <div className="px-3.5 py-2 border-b border-[var(--border-subtle)] flex items-center justify-between gap-2 flex-wrap shrink-0 bg-black/15">
        <div className="inline-flex rounded-md bg-white/[0.04] border border-[var(--border-subtle)] p-0.5 text-[11px]">
          <button
            type="button"
            data-testid="tables-mode-pmf"
            onClick={() => setMode('pmf')}
            className={`px-2 py-0.5 rounded font-medium ${
              mode === 'pmf' ? 'bg-white/[0.14] text-white' : 'text-[var(--text-muted)] hover:text-white'
            }`}
          >
            Joint PMF
          </button>
          <button
            type="button"
            data-testid="tables-mode-matrix"
            onClick={() => setMode('matrix')}
            className={`px-2 py-0.5 rounded font-medium ${
              mode === 'matrix' ? 'bg-white/[0.14] text-white' : 'text-[var(--text-muted)] hover:text-white'
            }`}
          >
            Matrix &amp; Markov
          </button>
        </div>

        <div className="inline-flex items-center gap-1 text-[10.5px] font-mono">
          {([2, 3, 4] as const).map((sz) => {
            const active = (mode === 'pmf' ? pmfSize : matSize) === sz;
            return (
              <button
                key={sz}
                type="button"
                onClick={() => (mode === 'pmf' ? changePmfSize(sz) : changeMatSize(sz))}
                className={`px-1.5 py-0.5 rounded border ${
                  active
                    ? 'bg-white/[0.12] border-white/25 text-white'
                    : 'border-transparent text-[var(--text-muted)] hover:text-white'
                }`}
              >
                {sz}×{sz}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Scrollable Content */}
      <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-3">
        {mode === 'pmf' ? (
          <>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-[11px] font-mono">
                <thead>
                  <tr>
                    <th className="p-1 text-left text-[10px] text-[var(--text-muted)]">X \ Y</th>
                    {yStrs.map((y, j) => (
                      <th key={j} className="p-1">
                        <input
                          aria-label={`Y column ${j + 1}`}
                          value={y}
                          onChange={(e) => setYStrs((prev) => prev.map((v, idx) => (idx === j ? e.target.value : v)))}
                          className="w-full px-1.5 py-1 rounded bg-white/[0.06] border border-[var(--border-subtle)] text-center text-sky-300 focus:outline-none focus:border-[var(--course-accent)]"
                        />
                      </th>
                    ))}
                    <th className="p-1 text-right text-[10px] text-emerald-300">p_X</th>
                  </tr>
                </thead>
                <tbody>
                  {pmfCells.map((row, i) => (
                    <tr key={i}>
                      <td className="p-1 w-12">
                        <input
                          aria-label={`X row ${i + 1}`}
                          value={xStrs[i]}
                          onChange={(e) => setXStrs((prev) => prev.map((v, idx) => (idx === i ? e.target.value : v)))}
                          className="w-full px-1.5 py-1 rounded bg-white/[0.06] border border-[var(--border-subtle)] text-center text-sky-300 focus:outline-none focus:border-[var(--course-accent)]"
                        />
                      </td>
                      {row.map((cell, j) => (
                        <td key={j} className="p-1">
                          <input
                            aria-label={`P(X=${xStrs[i]}, Y=${yStrs[j]})`}
                            value={cell}
                            onChange={(e) =>
                              setPmfCells((prev) =>
                                prev.map((r, rIdx) =>
                                  rIdx === i ? r.map((c, cIdx) => (cIdx === j ? e.target.value : c)) : r
                                )
                              )
                            }
                            className="w-full px-1.5 py-1 rounded bg-[var(--surface-canvas)] border border-[var(--border-strong)] text-center text-[var(--text-primary)] focus:outline-none focus:border-[var(--course-accent)]"
                          />
                        </td>
                      ))}
                      <td className="p-1 text-right text-emerald-300 tabular-nums">
                        {pmfAnalysis.valid ? formatEvalNumber(pmfAnalysis.rowMarginals[i]) : '—'}
                      </td>
                    </tr>
                  ))}
                  <tr className="border-t border-[var(--border-subtle)]">
                    <td className="p-1 text-[10px] text-emerald-300">p_Y</td>
                    {pmfAnalysis.colMarginals.map((m, j) => (
                      <td key={j} className="p-1 text-center text-emerald-300 tabular-nums">
                        {pmfAnalysis.valid ? formatEvalNumber(m) : '—'}
                      </td>
                    ))}
                    <td className="p-1 text-right font-semibold tabular-nums">
                      <span className={pmfAnalysis.isNormalized ? 'text-emerald-400' : 'text-amber-300'}>
                        {pmfAnalysis.valid ? `Σ=${formatEvalNumber(pmfAnalysis.totalProb)}` : 'err'}
                      </span>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Normalization + Independence Status */}
            <div className="flex items-center justify-between gap-2 flex-wrap text-[11px]">
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border ${
                  pmfAnalysis.isNormalized
                    ? 'bg-emerald-500/10 border-emerald-500/35 text-emerald-300'
                    : 'bg-amber-500/10 border-amber-500/35 text-amber-200'
                }`}
              >
                {pmfAnalysis.isNormalized ? (
                  <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                ) : (
                  <AlertTriangle className="w-3 h-3" aria-hidden="true" />
                )}
                <span>
                  {pmfAnalysis.isNormalized
                    ? 'Valid Joint PMF (Σ = 1)'
                    : pmfAnalysis.hasNegative
                      ? 'Negative probability detected'
                      : `Sum = ${Number.isFinite(pmfAnalysis.totalProb) ? formatEvalNumber(pmfAnalysis.totalProb) : 'invalid'} (must be 1)`}
                </span>
              </span>
              {pmfAnalysis.isNormalized && (
                <span className="text-[10.5px] font-mono text-[var(--text-secondary)]">
                  {pmfAnalysis.isIndependent ? 'Independent ✓' : 'Dependent'}
                </span>
              )}
            </div>

            {/* Clickable Moments & Correlation Grid */}
            {pmfAnalysis.valid && (
              <div className="grid grid-cols-2 gap-1.5">
                {(
                  [
                    ['E[X]', pmfAnalysis.meanX],
                    ['E[Y]', pmfAnalysis.meanY],
                    ['Var(X)', pmfAnalysis.varX],
                    ['Var(Y)', pmfAnalysis.varY],
                    ['Cov(X,Y)', pmfAnalysis.covXY],
                    ['ρ(X,Y)', pmfAnalysis.corrXY ?? Number.NaN],
                  ] as const
                ).map(([label, val]) => (
                  <button
                    key={label}
                    type="button"
                    disabled={!Number.isFinite(val)}
                    onClick={() => sendValue(label, val)}
                    title="Click to send value to Answer box"
                    className="px-2.5 py-1.5 rounded-md bg-white/[0.04] hover:bg-white/[0.09] border border-[var(--border-subtle)] flex items-center justify-between text-[11px] font-mono disabled:opacity-40 transition-colors"
                  >
                    <span className="text-[var(--text-muted)]">{label}</span>
                    <span className="text-emerald-300 font-semibold">
                      {copiedKey === label ? (
                        <span className="inline-flex items-center gap-0.5"><Check className="w-3 h-3" />Sent</span>
                      ) : Number.isFinite(val) ? (
                        formatEvalNumber(val)
                      ) : (
                        '—'
                      )}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </>
        ) : (
          <>
            {/* Matrix Input Grid */}
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-[11px] font-mono">
                <tbody>
                  {matCells.map((row, i) => {
                    const rowSum = numericMatrix[i]?.reduce((s, v) => s + (Number.isFinite(v) ? v : 0), 0) ?? 0;
                    return (
                      <tr key={i}>
                        {row.map((cell, j) => (
                          <td key={j} className="p-1">
                            <input
                              aria-label={`Matrix row ${i + 1} col ${j + 1}`}
                              value={cell}
                              onChange={(e) =>
                                setMatCells((prev) =>
                                  prev.map((r, rIdx) =>
                                    rIdx === i ? r.map((c, cIdx) => (cIdx === j ? e.target.value : c)) : r
                                  )
                                )
                              }
                              className="w-full px-1.5 py-1 rounded bg-[var(--surface-canvas)] border border-[var(--border-strong)] text-center text-[var(--text-primary)] focus:outline-none focus:border-[var(--course-accent)]"
                            />
                          </td>
                        ))}
                        <td className="p-1 w-12 text-right text-[10px] text-[var(--text-muted)] tabular-nums">
                          Σ={formatEvalNumber(rowSum)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Matrix Operation Controls */}
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="inline-flex rounded-md bg-white/[0.04] border border-[var(--border-subtle)] p-0.5 text-[10.5px] font-mono">
                {(
                  [
                    ['power', 'Pⁿ'],
                    ['stationary', 'πP=π'],
                    ['inv', 'A⁻¹'],
                    ['det', 'det'],
                  ] as const
                ).map(([op, label]) => (
                  <button
                    key={op}
                    type="button"
                    onClick={() => setMatOp(op)}
                    className={`px-2 py-0.5 rounded ${
                      matOp === op ? 'bg-white/[0.14] text-white font-semibold' : 'text-[var(--text-muted)] hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              {matOp === 'power' && (
                <label className="inline-flex items-center gap-1.5 text-[11px] font-mono text-[var(--text-secondary)]">
                  <span>n =</span>
                  <input
                    type="number"
                    min={1}
                    max={50}
                    value={matPower}
                    onChange={(e) => setMatPower(Math.max(1, Math.min(50, Number(e.target.value) || 1)))}
                    className="w-12 px-1.5 py-0.5 rounded bg-[var(--surface-canvas)] border border-[var(--border-strong)] text-center text-white"
                  />
                </label>
              )}
            </div>

            {/* Matrix Result Display */}
            {matResult?.kind === 'error' ? (
              <div className="rounded-lg bg-amber-500/10 border border-amber-500/30 p-2.5 text-xs text-amber-200">
                {matResult.msg}
              </div>
            ) : matResult?.kind === 'scalar' ? (
              <button
                type="button"
                onClick={() => sendValue('det', matResult.value)}
                className="w-full px-3 py-2 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] border border-[var(--border-subtle)] flex items-center justify-between text-xs font-mono"
              >
                <span className="text-[var(--text-muted)]">det(A)</span>
                <span className="text-emerald-300 font-semibold">{formatEvalNumber(matResult.value)}</span>
              </button>
            ) : matResult?.kind === 'vector' ? (
              <div className="space-y-1.5">
                <div className="text-[10px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
                  Stationary Distribution π (click any state to use)
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {matResult.data.map((val, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => sendValue(`pi-${idx}`, val)}
                      className="px-2.5 py-1.5 rounded-md bg-white/[0.04] hover:bg-white/[0.09] border border-[var(--border-subtle)] flex items-center justify-between text-[11px] font-mono"
                    >
                      <span className="text-[var(--text-muted)]">π_{idx + 1}</span>
                      <span className="text-emerald-300 font-semibold">{formatEvalNumber(val)}</span>
                    </button>
                  ))}
                </div>
              </div>
            ) : matResult?.kind === 'matrix' ? (
              <div className="space-y-1.5">
                <div className="text-[10px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
                  Result (click any cell to use in answer)
                </div>
                <div className="grid gap-1" style={{ gridTemplateColumns: `repeat(${matSize}, minmax(0, 1fr))` }}>
                  {matResult.data.flatMap((row, i) =>
                    row.map((val, j) => (
                      <button
                        key={`${i}-${j}`}
                        type="button"
                        onClick={() => sendValue(`m-${i}-${j}`, val)}
                        className="px-1.5 py-1.5 rounded bg-black/30 hover:bg-emerald-500/15 border border-[var(--border-subtle)] text-center text-[11px] font-mono text-emerald-300 tabular-nums transition-colors"
                      >
                        {copiedKey === `m-${i}-${j}` ? 'Sent' : formatEvalNumber(val)}
                      </button>
                    ))
                  )}
                </div>
              </div>
            ) : null}
          </>
        )}
      </div>
    </div>
  );
});
