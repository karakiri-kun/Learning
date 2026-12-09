import { memo, useMemo, useState } from 'react';
import { AlertTriangle, Check, Search } from 'lucide-react';
import { formatEvalNumber } from '../../../utils/math/safeMathEvaluator';
import {
  computeCircularConvolution,
  computeDft,
  computeLinearConvolution,
  parseSequenceInput,
  SIGNAL_TRANSFORM_PAIRS,
  type TransformDomain,
} from '../../../utils/math/scratch/signalsScratchEngine';

type SignalsTableMode = 'dft' | 'conv' | 'pairs';

interface SignalsTablesLabProps {
  onUseResult?: (formatted: string) => void;
}

const DFT_PRESETS = [
  { label: 'Rect [1,1,1,1]', val: '1, 1, 1, 1' },
  { label: 'Alt [1,0,-1,0]', val: '1, 0, -1, 0' },
  { label: 'Ramp [1,2,3,4]', val: '1, 2, 3, 4' },
] as const;

export const SignalsTablesLab = memo(function SignalsTablesLab({
  onUseResult,
}: SignalsTablesLabProps) {
  const [mode, setMode] = useState<SignalsTableMode>('dft');
  const [dftInput, setDftInput] = useState('1, 2, 3, 4');
  const [convX, setConvX] = useState('1, 2, 1');
  const [convH, setConvH] = useState('1, -1, 2');
  const [circN, setCircN] = useState(4);
  const [pairFilter, setPairFilter] = useState<'All' | TransformDomain>('All');
  const [pairQuery, setPairQuery] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const sendFormatted = (key: string, formatted: string) => {
    onUseResult?.(formatted);
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey(null), 1100);
  };

  const dftSeq = useMemo(() => parseSequenceInput(dftInput), [dftInput]);
  const dftRes = useMemo(() => (dftSeq ? computeDft(dftSeq) : null), [dftSeq]);

  const convXSeq = useMemo(() => parseSequenceInput(convX), [convX]);
  const convHSeq = useMemo(() => parseSequenceInput(convH), [convH]);
  const linearConv = useMemo(
    () => (convXSeq && convHSeq ? computeLinearConvolution(convXSeq, convHSeq) : null),
    [convXSeq, convHSeq]
  );
  const circularConv = useMemo(
    () => (convXSeq && convHSeq ? computeCircularConvolution(convXSeq, convHSeq, circN) : null),
    [convXSeq, convHSeq, circN]
  );

  const filteredPairs = useMemo(() => {
    const q = pairQuery.trim().toLowerCase();
    return SIGNAL_TRANSFORM_PAIRS.filter((p) => {
      if (pairFilter !== 'All' && p.domain !== pairFilter) return false;
      if (!q) return true;
      return (
        p.timeDomain.toLowerCase().includes(q) ||
        p.transform.toLowerCase().includes(q) ||
        p.roc.toLowerCase().includes(q) ||
        p.note.toLowerCase().includes(q)
      );
    });
  }, [pairFilter, pairQuery]);

  const minNoAliasN = linearConv ? linearConv.length : 0;
  const hasTimeAliasing = linearConv !== null && circN < minNoAliasN;

  return (
    <div data-testid="signals-tables-lab" className="flex-1 min-h-0 flex flex-col overflow-hidden">
      {/* Sub-mode Bar */}
      <div className="px-3.5 py-2 border-b border-[var(--border-subtle)] flex items-center justify-between gap-2 flex-wrap shrink-0 bg-black/15">
        <div className="inline-flex rounded-md bg-white/[0.04] border border-[var(--border-subtle)] p-0.5 text-[11px]">
          {(
            [
              ['dft', 'N-pt DFT'],
              ['conv', 'Lin / Circ Conv'],
              ['pairs', 'Transform Pairs'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              data-testid={`signals-tables-mode-${id}`}
              onClick={() => setMode(id)}
              className={`px-2 py-0.5 rounded font-medium ${
                mode === id ? 'bg-white/[0.14] text-white' : 'text-[var(--text-muted)] hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Main Scrollable Body */}
      <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-3">
        {mode === 'dft' && (
          <>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="dft-seq-input" className="text-[10.5px] font-mono text-[var(--text-muted)]">
                  Sequence x[n] (up to 16 pts)
                </label>
                <div className="flex items-center gap-1 flex-wrap">
                  {DFT_PRESETS.map((p) => (
                    <button
                      key={p.label}
                      type="button"
                      onClick={() => setDftInput(p.val)}
                      className="px-1.5 py-0.5 rounded bg-white/[0.05] hover:bg-white/[0.12] text-[9.5px] font-mono text-[var(--text-secondary)]"
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>
              <input
                id="dft-seq-input"
                data-testid="signals-dft-input"
                value={dftInput}
                onChange={(e) => setDftInput(e.target.value)}
                placeholder="e.g. 1, 2, 3, 4"
                className="w-full px-2.5 py-1.5 rounded bg-[var(--surface-canvas)] border border-[var(--border-strong)] text-xs font-mono text-white focus:outline-none focus:border-[var(--course-accent)]"
              />
            </div>

            {!dftRes ? (
              <div className="rounded-lg bg-amber-500/10 border border-amber-500/30 p-2.5 text-xs text-amber-200">
                Enter 1–16 comma-separated real numbers or fractions (e.g. <code>1, 0.5, -0.5, 0</code>).
              </div>
            ) : (
              <>
                <div className="overflow-x-auto rounded-lg border border-[var(--border-subtle)] bg-black/20">
                  <table className="w-full border-collapse text-[11px] font-mono">
                    <thead>
                      <tr className="border-b border-[var(--border-subtle)] text-[10px] text-[var(--text-muted)]">
                        <th className="py-1.5 px-2 text-left">k</th>
                        <th className="py-1.5 px-2 text-right">X[k] (rect)</th>
                        <th className="py-1.5 px-2 text-right">|X[k]|</th>
                        <th className="py-1.5 px-2 text-right">∠°</th>
                      </tr>
                    </thead>
                    <tbody>
                      {dftRes.bins.map((b) => (
                        <tr key={b.k} className="border-b border-white/[0.04] last:border-b-0">
                          <td className="py-1 px-2 text-sky-300">{b.k}</td>
                          <td className="py-1 px-2 text-right">
                            <button
                              type="button"
                              onClick={() => sendFormatted(`dft-rect-${b.k}`, b.formatted)}
                              title="Click to use X[k] in Answer"
                              className="text-emerald-300 hover:text-emerald-200 hover:underline"
                            >
                              {copiedKey === `dft-rect-${b.k}` ? (
                                <Check className="w-3 h-3 inline" />
                              ) : (
                                b.formatted
                              )}
                            </button>
                          </td>
                          <td className="py-1 px-2 text-right tabular-nums">
                            <button
                              type="button"
                              onClick={() => sendFormatted(`dft-mag-${b.k}`, formatEvalNumber(b.mag))}
                              title="Click to use |X[k]| in Answer"
                              className="text-[var(--text-primary)] hover:text-white hover:underline"
                            >
                              {copiedKey === `dft-mag-${b.k}` ? 'Sent' : formatEvalNumber(b.mag)}
                            </button>
                          </td>
                          <td className="py-1 px-2 text-right tabular-nums text-[var(--text-muted)]">
                            {formatEvalNumber(b.phaseDeg)}°
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Parseval Energy Check */}
                <div className="px-2.5 py-1.5 rounded-md bg-white/[0.04] border border-[var(--border-subtle)] flex items-center justify-between text-[10.5px] font-mono">
                  <span className="text-[var(--text-muted)]">Parseval Σ|x|² = (1/N)Σ|X|²</span>
                  <button
                    type="button"
                    onClick={() => sendFormatted('parseval', formatEvalNumber(dftRes.timeEnergy))}
                    className="text-emerald-300 font-semibold hover:underline"
                  >
                    {copiedKey === 'parseval' ? 'Sent' : formatEvalNumber(dftRes.timeEnergy)}
                  </button>
                </div>
              </>
            )}
          </>
        )}

        {mode === 'conv' && (
          <>
            <div className="grid grid-cols-1 gap-2">
              <label className="space-y-1">
                <span className="text-[10.5px] font-mono text-[var(--text-muted)]">x[n]</span>
                <input
                  data-testid="signals-conv-x"
                  value={convX}
                  onChange={(e) => setConvX(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded bg-[var(--surface-canvas)] border border-[var(--border-strong)] text-xs font-mono text-white"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[10.5px] font-mono text-[var(--text-muted)]">h[n]</span>
                <input
                  data-testid="signals-conv-h"
                  value={convH}
                  onChange={(e) => setConvH(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded bg-[var(--surface-canvas)] border border-[var(--border-strong)] text-xs font-mono text-white"
                />
              </label>
              <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                <span className="text-[var(--text-muted)]">Circular Conv length N</span>
                <div className="inline-flex items-center gap-1.5">
                  <input
                    type="number"
                    min={1}
                    max={32}
                    value={circN}
                    onChange={(e) => setCircN(Math.max(1, Math.min(32, Number(e.target.value) || 1)))}
                    className="w-14 px-2 py-0.5 rounded bg-[var(--surface-canvas)] border border-[var(--border-strong)] text-center text-white"
                  />
                  {minNoAliasN > 0 && (
                    <button
                      type="button"
                      onClick={() => setCircN(minNoAliasN)}
                      className="px-2 py-0.5 rounded bg-white/[0.06] hover:bg-white/[0.12] text-[10px] text-sky-300"
                    >
                      Set N={minNoAliasN}
                    </button>
                  )}
                </div>
              </div>
            </div>

            {linearConv && circularConv ? (
              <div className="space-y-2.5">
                {hasTimeAliasing && (
                  <div className="rounded-md bg-amber-500/10 border border-amber-500/35 px-2.5 py-1.5 text-[11px] text-amber-200 flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>
                      Time-aliasing active: N={circN} &lt; Lₓ+Lₕ−1 = {minNoAliasN}. Zero-pad to N≥{minNoAliasN} to match linear conv.
                    </span>
                  </div>
                )}

                <div className="space-y-1">
                  <div className="text-[10px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
                    Linear Conv (x * h)[n] · len {linearConv.length} (click any sample to use)
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {linearConv.map((v, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => sendFormatted(`lin-${idx}`, formatEvalNumber(v))}
                        className="px-2 py-1 rounded bg-black/30 hover:bg-emerald-500/15 border border-[var(--border-subtle)] text-[11px] font-mono text-emerald-300 tabular-nums"
                      >
                        <span className="text-[9.5px] text-[var(--text-muted)] mr-1">[{idx}]</span>
                        {copiedKey === `lin-${idx}` ? 'Sent' : formatEvalNumber(v)}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="text-[10px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
                    Circular Conv (x ⊛_{circN} h)[n]
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {circularConv.map((v, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => sendFormatted(`circ-${idx}`, formatEvalNumber(v))}
                        className="px-2 py-1 rounded bg-sky-500/10 hover:bg-sky-500/20 border border-sky-500/30 text-[11px] font-mono text-sky-200 tabular-nums"
                      >
                        <span className="text-[9.5px] text-sky-300/70 mr-1">[{idx}]</span>
                        {copiedKey === `circ-${idx}` ? 'Sent' : formatEvalNumber(v)}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="rounded-lg bg-amber-500/10 border border-amber-500/30 p-2.5 text-xs text-amber-200">
                Enter valid comma-separated sequences for both x[n] and h[n].
              </div>
            )}
          </>
        )}

        {mode === 'pairs' && (
          <>
            <div className="space-y-2">
              <div className="flex items-center gap-1 flex-wrap">
                {(['All', 'Laplace', 'CTFT', 'Z-Transform'] as const).map((dom) => (
                  <button
                    key={dom}
                    type="button"
                    onClick={() => setPairFilter(dom)}
                    className={`px-2 py-0.5 rounded text-[10.5px] font-mono border ${
                      pairFilter === dom
                        ? 'bg-white/[0.14] border-white/25 text-white font-semibold'
                        : 'border-transparent text-[var(--text-muted)] hover:text-white'
                    }`}
                  >
                    {dom}
                  </button>
                ))}
              </div>
              <div className="relative">
                <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" aria-hidden="true" />
                <input
                  value={pairQuery}
                  onChange={(e) => setPairQuery(e.target.value)}
                  placeholder="Filter pairs (e.g. rect, u[n], cos, ROC)…"
                  className="w-full pl-8 pr-2.5 py-1.5 rounded bg-[var(--surface-canvas)] border border-[var(--border-strong)] text-xs text-white focus:outline-none focus:border-[var(--course-accent)]"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              {filteredPairs.map((p) => (
                <div
                  key={p.id}
                  className="rounded-lg bg-white/[0.03] border border-[var(--border-subtle)] p-2 space-y-1"
                >
                  <div className="flex items-center justify-between gap-2 text-[10px] font-mono">
                    <span className="px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-300">{p.domain}</span>
                    <span className="text-amber-300/90">ROC: {p.roc}</span>
                  </div>
                  <div className="text-xs font-mono text-white flex items-center justify-between gap-2 flex-wrap">
                    <span>{p.timeDomain}</span>
                    <span className="text-[var(--text-muted)]">↔</span>
                    <span className="text-emerald-300 font-semibold">{p.transform}</span>
                  </div>
                  <div className="text-[10.5px] text-[var(--text-muted)]">{p.note}</div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
});
