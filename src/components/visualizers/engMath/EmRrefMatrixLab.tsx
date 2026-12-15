import { memo, useMemo, useState } from 'react';

interface EmRrefMatrixLabProps {
  onSendToAnswer?: (value: string) => void;
}

type MatrixPresetId = 'uts-consistency' | 'rank-2-col' | 'full-rank';

interface MatrixPreset {
  readonly id: MatrixPresetId;
  readonly label: string;
  readonly rows: readonly (readonly [number, number, number, number])[];
}

const PRESETS: readonly MatrixPreset[] = [
  {
    id: 'uts-consistency',
    label: 'MA2072 Consistency (c=2)',
    rows: [
      [1, 2, -1, 3],
      [2, 5, 1, 7],
      [1, 1, -4, 2],
    ],
  },
  {
    id: 'rank-2-col',
    label: 'Dependent Cols (Rank 2)',
    rows: [
      [1, 0, 2, 0],
      [1, -1, 3, 0],
      [2, 1, 3, 0],
    ],
  },
  {
    id: 'full-rank',
    label: 'Invertible 3×3 (det=−8)',
    rows: [
      [2, 1, 0, 16],
      [-1, 1, 1, 0],
      [4, -1, 1, 8],
    ],
  },
];

function cloneRows(rows: readonly (readonly number[])[]): number[][] {
  return rows.map((r) => [...r]);
}

function det3x3(m: readonly (readonly number[])[]): number {
  const [a, b, c] = m[0];
  const [d, e, f] = m[1];
  const [g, h, i] = m[2];
  return a * (e * i - f * h) - b * (d * i - f * g) + c * (d * h - e * g);
}

function computeRrefStats(src: readonly (readonly number[])[]): {
  rref: number[][];
  rankA: number;
  rankAug: number;
  nullity: number;
  consistent: boolean;
} {
  const rref = cloneRows(src);
  const m = rref.length;
  const nCols = 3;
  let lead = 0;

  for (let r = 0; r < m && lead < 4; r++) {
    let i = r;
    while (i < m && Math.abs(rref[i][lead]) < 1e-9) {
      i++;
    }
    if (i === m) {
      lead++;
      r--;
      continue;
    }
    [rref[r], rref[i]] = [rref[i], rref[r]];
    const lv = rref[r][lead];
    for (let c = 0; c < 4; c++) rref[r][c] /= lv;
    for (let k = 0; k < m; k++) {
      if (k !== r && Math.abs(rref[k][lead]) > 1e-9) {
        const factor = rref[k][lead];
        for (let c = 0; c < 4; c++) rref[k][c] -= factor * rref[r][c];
      }
    }
    lead++;
  }

  let rankA = 0;
  let rankAug = 0;
  for (const row of rref) {
    const leftNonZero = row.slice(0, nCols).some((v) => Math.abs(v) > 1e-7);
    const anyNonZero = row.some((v) => Math.abs(v) > 1e-7);
    if (leftNonZero) rankA++;
    if (anyNonZero) rankAug++;
  }

  return {
    rref,
    rankA,
    rankAug,
    nullity: nCols - rankA,
    consistent: rankA === rankAug,
  };
}

function fmtCell(v: number): string {
  const clean = Math.abs(v) < 1e-7 ? 0 : v;
  return Number.isInteger(clean) ? String(clean) : clean.toFixed(2).replace(/\.?0+$/, '');
}

export const EmRrefMatrixLab = memo(function EmRrefMatrixLab({ onSendToAnswer }: EmRrefMatrixLabProps) {
  const [presetId, setPresetId] = useState<MatrixPresetId>('uts-consistency');
  const [mat, setMat] = useState<number[][]>(() => cloneRows(PRESETS[0].rows));
  const [showRref, setShowRref] = useState(false);

  const stats = useMemo(() => computeRrefStats(mat), [mat]);
  const detVal = useMemo(() => det3x3(mat), [mat]);

  const applyPreset = (id: MatrixPresetId) => {
    const found = PRESETS.find((p) => p.id === id) ?? PRESETS[0];
    setPresetId(id);
    setMat(cloneRows(found.rows));
    setShowRref(false);
  };

  const applyRowOp = (kind: 'r2-2r1' | 'r3-r1' | 'r3+r2' | 'swap12' | 'half-r2') => {
    setMat((prev) => {
      const next = cloneRows(prev);
      if (kind === 'r2-2r1') {
        for (let c = 0; c < 4; c++) next[1][c] -= 2 * next[0][c];
      } else if (kind === 'r3-r1') {
        for (let c = 0; c < 4; c++) next[2][c] -= next[0][c];
      } else if (kind === 'r3+r2') {
        for (let c = 0; c < 4; c++) next[2][c] += next[1][c];
      } else if (kind === 'swap12') {
        [next[0], next[1]] = [next[1], next[0]];
      } else if (kind === 'half-r2') {
        for (let c = 0; c < 4; c++) next[1][c] *= 0.5;
      }
      return next;
    });
  };

  const displayMat = showRref ? stats.rref : mat;

  return (
    <div data-testid="em-rref-matrix-visualizer" className="rounded-xl bg-[#0D1119] border border-white/[0.08] p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.07] pb-2.5">
        <div>
          <div className="text-[11px] font-mono uppercase tracking-wider text-rose-300 font-semibold">
            RREF Pivot, Rank-Nullity &amp; Determinant Lab
          </div>
          <p className="text-xs text-[var(--text-secondary)]">
            Apply Elementary Row Operations (OBE) or toggle full RREF to inspect pivots, nullity, and det(A).
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => applyPreset(p.id)}
              className={`px-2 py-1 rounded text-[11px] font-mono transition-colors ${
                presetId === p.id
                  ? 'bg-rose-500/20 border border-rose-400/45 text-rose-200'
                  : 'bg-white/[0.04] border border-white/[0.08] text-[var(--text-muted)] hover:text-white'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-[1.2fr_0.8fr] gap-4 items-start">
        <div className="rounded-lg bg-black/30 border border-white/[0.07] p-3 space-y-2.5">
          <div className="flex items-center justify-between text-[11px] font-mono text-[var(--text-muted)]">
            <span>{showRref ? 'Reduced Row Echelon Form (RREF)' : 'Interactive Augmented Matrix [A | b]'}</span>
            <button
              type="button"
              onClick={() => setShowRref((v) => !v)}
              className="px-2 py-0.5 rounded bg-rose-500/15 border border-rose-400/35 text-rose-200 hover:bg-rose-500/25"
            >
              {showRref ? 'Show Step Matrix' : 'Auto RREF'}
            </button>
          </div>
          <div className="space-y-1.5 font-mono text-xs tabular-nums">
            {displayMat.map((row, rIdx) => (
              <div key={rIdx} className="grid grid-cols-[1fr_1fr_1fr_auto_1fr] gap-1.5 items-center">
                {[0, 1, 2].map((cIdx) => (
                  <input
                    key={cIdx}
                    type="number"
                    disabled={showRref}
                    aria-label={`Row ${rIdx + 1} Column ${cIdx + 1}`}
                    value={Number(fmtCell(row[cIdx]))}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      if (!Number.isFinite(val)) return;
                      setMat((prev) => {
                        const next = cloneRows(prev);
                        next[rIdx][cIdx] = val;
                        return next;
                      });
                    }}
                    className="w-full px-2 py-1.5 rounded bg-white/[0.04] border border-white/[0.09] text-center text-white focus:outline-none focus:border-rose-400/60"
                  />
                ))}
                <span className="text-[var(--text-muted)] px-1">|</span>
                <input
                  type="number"
                  disabled={showRref}
                  aria-label={`Row ${rIdx + 1} RHS`}
                  value={Number(fmtCell(row[3]))}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    if (!Number.isFinite(val)) return;
                    setMat((prev) => {
                      const next = cloneRows(prev);
                      next[rIdx][3] = val;
                      return next;
                    });
                  }}
                  className="w-full px-2 py-1.5 rounded bg-amber-500/10 border border-amber-400/25 text-center text-amber-200 focus:outline-none focus:border-amber-400/60"
                />
              </div>
            ))}
          </div>

          {!showRref && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              <button type="button" onClick={() => applyRowOp('r2-2r1')} className="px-2 py-1 rounded bg-white/[0.05] hover:bg-white/[0.1] text-[11px] font-mono text-slate-200">
                R₂ − 2R₁
              </button>
              <button type="button" onClick={() => applyRowOp('r3-r1')} className="px-2 py-1 rounded bg-white/[0.05] hover:bg-white/[0.1] text-[11px] font-mono text-slate-200">
                R₃ − R₁
              </button>
              <button type="button" onClick={() => applyRowOp('r3+r2')} className="px-2 py-1 rounded bg-white/[0.05] hover:bg-white/[0.1] text-[11px] font-mono text-slate-200">
                R₃ + R₂
              </button>
              <button type="button" onClick={() => applyRowOp('swap12')} className="px-2 py-1 rounded bg-white/[0.05] hover:bg-white/[0.1] text-[11px] font-mono text-slate-200">
                R₁ ↔ R₂
              </button>
              <button type="button" onClick={() => applyRowOp('half-r2')} className="px-2 py-1 rounded bg-white/[0.05] hover:bg-white/[0.1] text-[11px] font-mono text-slate-200">
                ½ R₂
              </button>
              <button type="button" onClick={() => applyPreset(presetId)} className="px-2 py-1 rounded bg-rose-500/15 text-[11px] font-mono text-rose-200">
                Reset
              </button>
            </div>
          )}
        </div>

        <div className="rounded-lg bg-white/[0.025] border border-white/[0.07] p-3 space-y-2.5 text-xs font-mono">
          <div className="flex items-center justify-between">
            <span className="text-[var(--text-muted)]">rank(A)</span>
            <button
              type="button"
              onClick={() => onSendToAnswer?.(String(stats.rankA))}
              className="text-emerald-300 font-semibold hover:underline"
            >
              {stats.rankA}
            </button>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-[var(--text-muted)]">nullity(A) = 3 − rank</span>
            <button
              type="button"
              onClick={() => onSendToAnswer?.(String(stats.nullity))}
              className="text-sky-300 font-semibold hover:underline"
            >
              {stats.nullity}
            </button>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-[var(--text-muted)]">det(A)</span>
            <button
              type="button"
              onClick={() => onSendToAnswer?.(fmtCell(detVal))}
              className="text-amber-300 font-semibold hover:underline"
            >
              {fmtCell(detVal)}
            </button>
          </div>
          <div className="pt-2 border-t border-white/[0.07] flex items-center justify-between">
            <span className="text-[var(--text-muted)]">Consistency</span>
            <span className={stats.consistent ? 'text-emerald-300 font-semibold' : 'text-rose-300 font-semibold'}>
              {stats.consistent
                ? stats.nullity === 0
                  ? 'Unique Solution'
                  : `Consistent (${stats.nullity} free)`
                : 'Inconsistent'}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
});
