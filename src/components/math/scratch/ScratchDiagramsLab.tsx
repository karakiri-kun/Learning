import { memo, useMemo, useState } from 'react';
import { AlertTriangle, Check, CheckCircle2 } from 'lucide-react';
import type { MathCourseId } from '../../../data/courses/mathCourses';
import { formatEvalNumber } from '../../../utils/math/safeMathEvaluator';
import {
  evaluateBayesTree,
  type BayesTreeBranchInput,
} from '../../../utils/math/scratch/bayesTreeMath';
import { ScratchFreehandCanvas } from './ScratchFreehandCanvas';
import { SignalsRocDiagramLab } from './SignalsRocDiagramLab';

type DiagramMode = 'primary' | 'sketch';

const DEFAULT_2_BRANCHES: BayesTreeBranchInput[] = [
  { label: 'D', priorStr: '0.01', likelihoodStr: '0.95' },
  { label: 'Dᶜ', priorStr: '0.99', likelihoodStr: '0.05' },
];

const DEFAULT_3_BRANCHES: BayesTreeBranchInput[] = [
  { label: 'A₁', priorStr: '0.5', likelihoodStr: '0.8' },
  { label: 'A₂', priorStr: '0.3', likelihoodStr: '0.4' },
  { label: 'A₃', priorStr: '0.2', likelihoodStr: '0.1' },
];

interface ScratchDiagramsLabProps {
  courseId?: MathCourseId;
  onUseResult?: (formatted: string) => void;
}

const DIAGRAM_FAMILY_BY_COURSE: Record<MathCourseId, 'signals' | 'probability'> = {
  probability: 'probability',
  'signals-systems': 'signals',
  'linear-algebra': 'probability',
  'engineering-math': 'probability',
  ieee754: 'probability',
  microprocessor: 'signals',
};

export const ScratchDiagramsLab = memo(function ScratchDiagramsLab({
  courseId = 'probability',
  onUseResult,
}: ScratchDiagramsLabProps) {
  const isSignals = DIAGRAM_FAMILY_BY_COURSE[courseId] === 'signals';
  const [mode, setMode] = useState<DiagramMode>('primary');
  const [branchCount, setBranchCount] = useState<2 | 3>(2);
  const [branches, setBranches] = useState<BayesTreeBranchInput[]>(DEFAULT_2_BRANCHES);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const analysis = useMemo(() => evaluateBayesTree(branches), [branches]);

  const switchBranchCount = (next: 2 | 3) => {
    setBranchCount(next);
    setBranches((prev) => {
      const defaults = next === 2 ? DEFAULT_2_BRANCHES : DEFAULT_3_BRANCHES;
      return defaults.map((def, i) => (prev[i] ? { ...prev[i] } : { ...def }));
    });
  };

  const sendVal = (key: string, val: number | null) => {
    if (val === null || !Number.isFinite(val)) return;
    onUseResult?.(formatEvalNumber(val));
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey(null), 1100);
  };

  const svgHeight = branchCount === 2 ? 168 : 228;
  const rootY = svgHeight / 2;

  return (
    <div data-testid="scratch-diagrams-lab" className="flex-1 min-h-0 flex flex-col overflow-hidden">
      {/* Sub-mode Bar */}
      <div className="px-3.5 py-2 border-b border-[var(--border-subtle)] flex items-center justify-between gap-2 flex-wrap shrink-0 bg-black/15">
        <div className="inline-flex rounded-md bg-white/[0.04] border border-[var(--border-subtle)] p-0.5 text-[11px]">
          <button
            type="button"
            data-testid={isSignals ? 'diagrams-mode-roc' : 'diagrams-mode-tree'}
            onClick={() => setMode('primary')}
            className={`px-2 py-0.5 rounded font-medium ${
              mode === 'primary' ? 'bg-white/[0.14] text-white' : 'text-[var(--text-muted)] hover:text-white'
            }`}
          >
            {isSignals ? 's/z ROC Plane' : 'Bayes Tree'}
          </button>
          <button
            type="button"
            data-testid="diagrams-mode-sketch"
            onClick={() => setMode('sketch')}
            className={`px-2 py-0.5 rounded font-medium ${
              mode === 'sketch' ? 'bg-white/[0.14] text-white' : 'text-[var(--text-muted)] hover:text-white'
            }`}
          >
            Freehand Sketch
          </button>
        </div>

        {mode === 'primary' && !isSignals && (
          <div className="inline-flex items-center gap-1 text-[10.5px] font-mono">
            {([2, 3] as const).map((cnt) => (
              <button
                key={cnt}
                type="button"
                onClick={() => switchBranchCount(cnt)}
                className={`px-2 py-0.5 rounded border ${
                  branchCount === cnt
                    ? 'bg-white/[0.12] border-white/25 text-white'
                    : 'border-transparent text-[var(--text-muted)] hover:text-white'
                }`}
              >
                {cnt} Branches
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Body */}
      <div className="flex-1 min-h-0 overflow-y-auto p-3 flex flex-col gap-3">
        {mode === 'sketch' ? (
          <ScratchFreehandCanvas />
        ) : isSignals ? (
          <SignalsRocDiagramLab onUseResult={onUseResult} />
        ) : (
          <>
            {/* Interactive Live SVG Probability Tree */}
            <div className="rounded-lg bg-[#0d1016] border border-[var(--border-subtle)] p-2 overflow-x-auto">
              <svg
                viewBox={`0 0 360 ${svgHeight}`}
                className="w-full h-auto block"
                role="img"
                aria-label="Interactive Probability and Bayes Tree"
              >
                <circle cx={20} cy={rootY} r={5} fill="#38bdf8" />
                {analysis.branches.map((b, i) => {
                  const spacing = svgHeight / analysis.branches.length;
                  const midY = spacing * i + spacing / 2;
                  const leafBY = midY - Math.min(20, spacing * 0.24);
                  const leafNotBY = midY + Math.min(20, spacing * 0.24);
                  return (
                    <g key={i}>
                      {/* Root -> Prior A_i */}
                      <line x1={25} y1={rootY} x2={122} y2={midY} stroke="#64748b" strokeWidth={1.5} />
                      <text x={72} y={(rootY + midY) / 2 - 4} fill="#94a3b8" fontSize={9.5} textAnchor="middle">
                        {formatEvalNumber(b.prior)}
                      </text>
                      <rect x={122} y={midY - 10} width={34} height={20} rx={4} fill="#1e293b" stroke="#38bdf8" strokeWidth={1} />
                      <text x={139} y={midY + 3.5} fill="#e2e8f0" fontSize={10} fontWeight={600} textAnchor="middle">
                        {b.label}
                      </text>

                      {/* A_i -> B */}
                      <line x1={156} y1={midY} x2={252} y2={leafBY} stroke="#34d399" strokeWidth={1.5} />
                      <text x={205} y={leafBY - 2} fill="#6ee7b7" fontSize={9} textAnchor="middle">
                        B: {formatEvalNumber(b.likelihoodB)}
                      </text>
                      <text x={258} y={leafBY + 3} fill="#34d399" fontSize={9.5} fontWeight={600}>
                        {formatEvalNumber(b.jointB)}
                      </text>

                      {/* A_i -> B^c */}
                      <line x1={156} y1={midY} x2={252} y2={leafNotBY} stroke="#475569" strokeWidth={1.2} strokeDasharray="3 2" />
                      <text x={205} y={leafNotBY + 9} fill="#94a3b8" fontSize={8.5} textAnchor="middle">
                        Bᶜ: {formatEvalNumber(b.likelihoodNotB)}
                      </text>
                      <text x={258} y={leafNotBY + 3} fill="#94a3b8" fontSize={9}>
                        {formatEvalNumber(b.jointNotB)}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>

            {/* Editable Branch Inputs */}
            <div className="space-y-1.5 text-[11px] font-mono">
              <div className="grid grid-cols-12 gap-1.5 text-[10px] text-[var(--text-muted)] px-1">
                <span className="col-span-3">Event Aᵢ</span>
                <span className="col-span-4">Prior P(Aᵢ)</span>
                <span className="col-span-5">P(B | Aᵢ)</span>
              </div>
              {branches.map((b, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-1.5">
                  <input
                    aria-label={`Branch ${idx + 1} label`}
                    value={b.label}
                    onChange={(e) =>
                      setBranches((prev) => prev.map((it, i) => (i === idx ? { ...it, label: e.target.value } : it)))
                    }
                    className="col-span-3 px-2 py-1 rounded bg-white/[0.05] border border-[var(--border-subtle)] text-sky-300 text-center"
                  />
                  <input
                    aria-label={`Prior P(${b.label})`}
                    value={b.priorStr}
                    onChange={(e) =>
                      setBranches((prev) => prev.map((it, i) => (i === idx ? { ...it, priorStr: e.target.value } : it)))
                    }
                    className="col-span-4 px-2 py-1 rounded bg-[var(--surface-canvas)] border border-[var(--border-strong)] text-white text-center"
                  />
                  <input
                    aria-label={`Likelihood P(B | ${b.label})`}
                    value={b.likelihoodStr}
                    onChange={(e) =>
                      setBranches((prev) =>
                        prev.map((it, i) => (i === idx ? { ...it, likelihoodStr: e.target.value } : it))
                      )
                    }
                    className="col-span-5 px-2 py-1 rounded bg-[var(--surface-canvas)] border border-[var(--border-strong)] text-emerald-300 text-center"
                  />
                </div>
              ))}
            </div>

            {/* Prior Normalization Check */}
            <div className="text-[11px]">
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border ${
                  analysis.priorsNormalized
                    ? 'bg-emerald-500/10 border-emerald-500/35 text-emerald-300'
                    : 'bg-amber-500/10 border-amber-500/35 text-amber-200'
                }`}
              >
                {analysis.priorsNormalized ? (
                  <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                ) : (
                  <AlertTriangle className="w-3 h-3" aria-hidden="true" />
                )}
                <span>
                  {analysis.priorsNormalized
                    ? 'Priors valid (Σ P(Aᵢ) = 1)'
                    : `Σ P(Aᵢ) = ${formatEvalNumber(analysis.priorSum)} (must equal 1)`}
                </span>
              </span>
            </div>

            {/* Clickable Total Probability & Bayes Posteriors */}
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => sendVal('pB', analysis.totalProbB)}
                className="px-2.5 py-1.5 rounded-md bg-white/[0.04] hover:bg-white/[0.09] border border-[var(--border-subtle)] flex items-center justify-between text-[11px] font-mono"
              >
                <span className="text-[var(--text-muted)]">P(B)</span>
                <span className="text-emerald-300 font-semibold">
                  {copiedKey === 'pB' ? <Check className="w-3 h-3 inline" /> : formatEvalNumber(analysis.totalProbB)}
                </span>
              </button>
              <button
                type="button"
                onClick={() => sendVal('pNotB', analysis.totalProbNotB)}
                className="px-2.5 py-1.5 rounded-md bg-white/[0.04] hover:bg-white/[0.09] border border-[var(--border-subtle)] flex items-center justify-between text-[11px] font-mono"
              >
                <span className="text-[var(--text-muted)]">P(Bᶜ)</span>
                <span className="text-[var(--text-secondary)] font-semibold">
                  {copiedKey === 'pNotB' ? <Check className="w-3 h-3 inline" /> : formatEvalNumber(analysis.totalProbNotB)}
                </span>
              </button>
              {analysis.branches.map((b, idx) => (
                <button
                  key={idx}
                  type="button"
                  disabled={b.posteriorGivenB === null}
                  onClick={() => sendVal(`post-${idx}`, b.posteriorGivenB)}
                  title="Click to use Bayes posterior in Answer"
                  className="px-2.5 py-1.5 rounded-md bg-sky-500/10 hover:bg-sky-500/20 border border-sky-500/30 flex items-center justify-between text-[11px] font-mono disabled:opacity-40"
                >
                  <span className="text-sky-200">P({b.label}|B)</span>
                  <span className="text-white font-semibold">
                    {copiedKey === `post-${idx}` ? (
                      <Check className="w-3 h-3 inline text-emerald-300" />
                    ) : b.posteriorGivenB !== null ? (
                      formatEvalNumber(b.posteriorGivenB)
                    ) : (
                      '—'
                    )}
                  </span>
                </button>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
});
