import { memo, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Compass, Sparkles, XCircle } from 'lucide-react';
import type { MathModuleSpec, MathProblem } from '../../types/course';
import { getPrimaryFormulaIdForProblem } from '../../utils/math/mathExpressionLatex';
import { MathFormula } from './MathFormula';
import { MathSocraticStepCheck } from './MathSocraticStepCheck';
import { SOCRATIC_STEP_DRAFT_EVENT } from './scratch/ScratchLatexNotepad';

interface MathSetupCheckProps {
  module: MathModuleSpec;
  problem: MathProblem;
  open?: boolean;
  stepCheckOpen?: boolean;
  hideTriggers?: boolean;
}

const FALLBACK_DISTRACTORS = [
  { id: 'dist-bayes', label: 'Bayes’ Theorem Posterior Update' },
  { id: 'dist-poisson', label: 'Poisson Arrival Count PMF' },
  { id: 'dist-clt', label: 'Central Limit Theorem Standardization' },
  { id: 'dist-markov', label: 'Markov Stationary Balance (πP = π)' },
] as const;

export function hasSetupCheckOptions(
  module: MathModuleSpec,
  problem: MathProblem
): boolean {
  const primaryId = getPrimaryFormulaIdForProblem(problem.id);
  const target =
    (primaryId ? module.formulas.find((f) => f.id === primaryId) : undefined) ??
    module.formulas[0];
  return Boolean(target);
}

/**
 * Optional "Check My Setup" micro-step: lets learners verify which model/formula applies
 * BEFORE plugging numbers into the calculator or answer box.
 */
export const MathSetupCheck = memo(function MathSetupCheck({
  module,
  problem,
  open: controlledOpen,
  stepCheckOpen: controlledStepCheckOpen,
  hideTriggers = false,
}: MathSetupCheckProps) {
  const [internalOpen, setInternalOpen] = useState(false);
  const [internalStepCheckOpen, setInternalStepCheckOpen] = useState(false);

  const open = controlledOpen ?? internalOpen;
  const stepCheckOpen = controlledStepCheckOpen ?? internalStepCheckOpen;

  useEffect(() => {
    if (typeof window === 'undefined' || hideTriggers) return;
    const onScratchDraft = () => setInternalStepCheckOpen(true);
    window.addEventListener(SOCRATIC_STEP_DRAFT_EVENT, onScratchDraft);
    return () => window.removeEventListener(SOCRATIC_STEP_DRAFT_EVENT, onScratchDraft);
  }, [hideTriggers]);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  useEffect(() => {
    setInternalOpen(false);
    setInternalStepCheckOpen(false);
    setSelectedId(null);
  }, [problem.id]);

  const { targetFormula, options } = useMemo(() => {
    const primaryId = getPrimaryFormulaIdForProblem(problem.id);
    const target =
      (primaryId ? module.formulas.find((f) => f.id === primaryId) : undefined) ?? module.formulas[0];
    if (!target) return { targetFormula: null, options: [] as Array<{ id: string; label: string }> };

    const pool: Array<{ id: string; label: string }> = [
      { id: target.id, label: target.label },
      ...module.formulas
        .filter((f) => f.id !== target.id)
        .slice(0, 3)
        .map((f) => ({ id: f.id, label: f.label })),
    ];
    for (const d of FALLBACK_DISTRACTORS) {
      if (pool.length >= 4) break;
      if (!pool.some((p) => p.label.toLowerCase() === d.label.toLowerCase())) {
        pool.push({ id: d.id, label: d.label });
      }
    }
    let hash = 0;
    for (let i = 0; i < problem.id.length; i++) hash = (hash * 31 + problem.id.charCodeAt(i)) % 97;
    const shift = pool.length > 0 ? hash % pool.length : 0;
    const rotated = [...pool.slice(shift), ...pool.slice(0, shift)];
    return { targetFormula: target, options: rotated };
  }, [module.formulas, problem.id]);

  const hasFormulaCheck = Boolean(targetFormula && options.length >= 2);
  if (hideTriggers && !open && !stepCheckOpen) return null;
  if (!hasFormulaCheck && !stepCheckOpen && hideTriggers) return null;

  const isCorrect = targetFormula ? selectedId === targetFormula.id : false;

  return (
    <div data-testid="math-setup-check" className="space-y-2.5">
      {!hideTriggers && (
        <div className="flex items-center gap-2 flex-wrap">
          {hasFormulaCheck && (
            <button
              type="button"
              data-testid="math-setup-check-toggle"
              onClick={() => setInternalOpen((v) => !v)}
              className="px-3 py-1.5 rounded-md bg-white/[0.04] hover:bg-white/[0.08] border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-secondary)] hover:text-white inline-flex items-center gap-1.5 transition-colors"
            >
              <Compass className="w-3.5 h-3.5 text-sky-400" aria-hidden="true" />
              <span>{open ? 'Hide Setup Check' : 'Check My Setup (Which Formula Applies?)'}</span>
            </button>
          )}

          <button
            type="button"
            data-testid="math-socratic-step-toggle"
            onClick={() => setInternalStepCheckOpen((v) => !v)}
            className="px-3 py-1.5 rounded-md bg-violet-500/10 hover:bg-violet-500/20 border border-violet-500/30 text-xs font-medium text-violet-200 hover:text-white inline-flex items-center gap-1.5 transition-colors"
          >
            <Sparkles className="w-3.5 h-3.5 text-violet-300" aria-hidden="true" />
            <span>{stepCheckOpen ? 'Hide Step Check' : 'Check My Step (Socratic)'}</span>
          </button>
        </div>
      )}

      <MathSocraticStepCheck module={module} problem={problem} isOpen={stepCheckOpen} />

      {open && hasFormulaCheck && targetFormula && (
        <div className="rounded-xl bg-[var(--surface-panel)] border border-[var(--border-subtle)] p-4 space-y-3">
          <div className="text-xs font-medium text-[var(--text-primary)]">
            Before computing, pick the primary model / formula for this prompt:
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {options.map((opt) => {
              const picked = selectedId === opt.id;
              const right = opt.id === targetFormula.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setSelectedId(opt.id)}
                  className={`text-left px-3 py-2 rounded-md border text-xs transition-colors ${
                    selectedId
                      ? right
                        ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-100'
                        : picked
                          ? 'bg-rose-500/15 border-rose-500/40 text-rose-100'
                          : 'bg-white/[0.02] border-[var(--border-subtle)] text-[var(--text-muted)]'
                      : 'bg-white/[0.03] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-white/[0.08] hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          {selectedId && (
            <div className="animate-pop pt-2 border-t border-[var(--border-subtle)] space-y-2">
              <div className="flex items-start gap-2 text-xs">
                {isCorrect ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
                ) : (
                  <XCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
                )}
                <span className="text-[var(--text-secondary)]">
                  {isCorrect ? 'Setup locked! ' : 'Closest fit: '}
                  <strong className="text-[var(--text-primary)]">{targetFormula.label}</strong>
                </span>
              </div>
              <div className="px-3 py-2 rounded-lg bg-[var(--surface-canvas)] text-xs overflow-x-auto">
                <MathFormula formulaId={targetFormula.id} expression={targetFormula.expression} />
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
});
