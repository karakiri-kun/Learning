import { memo, useEffect, useState } from 'react';
import { ChevronDown, ChevronRight, Lightbulb, Sparkles } from 'lucide-react';
import type { MathModuleSpec, MathProblem } from '../../types/course';
import { getPrimaryFormulaIdForProblem } from '../../utils/math/mathExpressionLatex';
import { MathFormula } from './MathFormula';
import { MathInlineText } from './MathInlineText';

interface MathProgressiveScaffoldProps {
  module: MathModuleSpec;
  problem: MathProblem;
  forceRevealAll?: boolean;
  resetNonce?: number;
  stage?: 0 | 1 | 2 | 3;
  revealedSteps?: number;
  hideControls?: boolean;
  onAssistanceUsed?: () => void;
  onRevealAllClicked?: () => void;
}

export function computeNextScaffoldHintLabel(
  stage: 0 | 1 | 2 | 3,
  revealedSteps: number,
  totalSteps: number
): string | null {
  const shown = stage < 2 ? 0 : stage === 2 ? Math.min(1, totalSteps) : revealedSteps;
  const allRevealed = totalSteps === 0 || shown >= totalSteps;
  if (stage === 0) return 'Hint 1/3';
  if (stage === 1) return 'Hint 2/3';
  return !allRevealed ? `Reveal Step ${shown + 1}/${totalSteps}` : null;
}

/**
 * 3-stage progressive scaffolding (Sweller & Renkl faded worked-example pattern):
 *  - Stage 1: Strategy / Model Cue (which theorem/distribution fits — zero numbers spoiled)
 *  - Stage 2: Curated KaTeX Formula + Setup Hint + Derivation Step 1
 *  - Stage 3: Incremental 1-by-1 step reveal ("Reveal Step k / N")
 */
export const MathProgressiveScaffold = memo(function MathProgressiveScaffold({
  module,
  problem,
  forceRevealAll = false,
  resetNonce = 0,
  stage: controlledStage,
  revealedSteps: controlledRevealedSteps,
  hideControls = false,
  onAssistanceUsed,
  onRevealAllClicked,
}: MathProgressiveScaffoldProps) {
  // scaffoldStage: 0 = hidden, 1 = strategy cue, 2 = formula & setup (step 1), 3 = step-by-step derivation
  const [internalStage, setInternalStage] = useState<0 | 1 | 2 | 3>(0);
  const [internalRevealedSteps, setInternalRevealedSteps] = useState<number>(1);
  const [hintClicks, setHintClicks] = useState<number>(0);

  const stage = controlledStage ?? internalStage;
  const revealedSteps = controlledRevealedSteps ?? internalRevealedSteps;

  useEffect(() => {
    setInternalStage(0);
    setInternalRevealedSteps(1);
    setHintClicks(0);
  }, [problem.id, resetNonce]);

  useEffect(() => {
    if (forceRevealAll && controlledStage === undefined) {
      setInternalStage(3);
      setInternalRevealedSteps(problem.derivationSteps.length);
    }
  }, [controlledStage, forceRevealAll, problem.derivationSteps.length]);

  const matchedFormulaId = getPrimaryFormulaIdForProblem(problem.id);
  const matchedFormula =
    (matchedFormulaId ? module.formulas.find((f) => f.id === matchedFormulaId) : undefined) ??
    module.formulas[0];

  const totalSteps = problem.derivationSteps.length;
  const shownStepsCount = stage < 2 ? 0 : stage === 2 ? Math.min(1, totalSteps) : revealedSteps;
  const allStepsRevealed = totalSteps === 0 || shownStepsCount >= totalSteps;

  const handleAdvance = () => {
    const nextClicks = hintClicks + 1;
    setHintClicks(nextClicks);
    if (stage === 0) {
      setInternalStage(1);
      return;
    }
    if (stage === 1) {
      setInternalStage(2);
      setInternalRevealedSteps(Math.min(1, totalSteps));
      if (nextClicks > 2) onAssistanceUsed?.();
      return;
    }
    onAssistanceUsed?.();
    if (stage === 2 && totalSteps > 1) {
      setInternalStage(3);
      setInternalRevealedSteps(Math.min(2, totalSteps));
      return;
    }
    if (stage === 3 && revealedSteps < totalSteps) {
      setInternalRevealedSteps((prev) => Math.min(totalSteps, prev + 1));
    }
  };

  const nextButtonLabel =
    stage === 0
      ? 'Hint 1/3: Strategy & Model Cue'
      : stage === 1
        ? 'Hint 2/3: Formula & Setup'
        : !allStepsRevealed
          ? `Reveal Step ${shownStepsCount + 1} / ${totalSteps}`
          : null;

  if (hideControls && stage === 0) return null;

  return (
    <div
      data-testid="math-progressive-scaffold"
      className={hideControls ? 'space-y-3' : 'space-y-3 pt-2 border-t border-[var(--border-subtle)]'}
    >
      {!hideControls && (
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2 flex-wrap">
            {nextButtonLabel && (
              <button
                type="button"
                data-testid="math-scaffold-advance-btn"
                onClick={handleAdvance}
                className="px-3 py-1.5 rounded-md bg-white/[0.05] hover:bg-white/[0.1] text-xs font-medium text-[var(--text-primary)] inline-flex items-center gap-1.5 transition-colors"
              >
                <Lightbulb className="w-3.5 h-3.5 text-amber-400 shrink-0" aria-hidden="true" />
                <span>{nextButtonLabel}</span>
                <ChevronRight className="w-3.5 h-3.5 text-[var(--text-muted)]" aria-hidden="true" />
              </button>
            )}

            {stage > 0 && (
              <button
                type="button"
                onClick={() => {
                  setInternalStage(0);
                  setInternalRevealedSteps(1);
                }}
                className="text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] px-2 py-1 rounded-md"
              >
                Hide Hints
              </button>
            )}
          </div>

          {!allStepsRevealed && (
            <button
              type="button"
              data-testid="toggle-worked-solution-btn"
              onClick={() => {
                onAssistanceUsed?.();
                onRevealAllClicked?.();
                setInternalStage(3);
                setInternalRevealedSteps(totalSteps);
              }}
              className="text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] inline-flex items-center gap-1"
            >
              <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Reveal All Steps</span>
            </button>
          )}
        </div>
      )}

      {stage >= 1 && (
        <div className="rounded-xl bg-[var(--surface-panel)] border border-[var(--border-subtle)] p-4 space-y-3.5">
          {/* Stage 1: Strategy / Model Cue (zero numeric spoilers) */}
          <div data-testid="math-scaffold-stage-1" className="space-y-1">
            <div className="text-[11px] font-mono uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
              <Sparkles className="w-3 h-3" aria-hidden="true" />
              <span>Step 1 · Model &amp; Strategy Cue</span>
            </div>
            <p className="text-[13px] text-[var(--text-primary)] leading-relaxed">
              {matchedFormula ? (
                <>
                  <strong>{matchedFormula.label}</strong>
                  {matchedFormula.condition || matchedFormula.note ? (
                    <>
                      {' — '}
                      <MathInlineText text={matchedFormula.condition ?? matchedFormula.note ?? ''} />
                    </>
                  ) : null}
                </>
              ) : (
                <>Focus on {module.shortTitle} ({module.weekLabel}).</>
              )}
            </p>
          </div>

          {/* Stage 2: Formula & Setup Hint */}
          {stage >= 2 && (
            <div
              data-testid="math-formula-hint-box"
              className="pt-3 border-t border-[var(--border-subtle)] space-y-2"
            >
              <div className="text-[11px] font-mono uppercase tracking-wider text-sky-300">
                Step 2 · Core Formula &amp; Setup
              </div>
              {matchedFormula && (
                <div className="px-3 py-2 rounded-lg bg-[var(--surface-panel)] text-[14px] text-[var(--text-primary)] overflow-x-auto">
                  <MathFormula formulaId={matchedFormula.id} expression={matchedFormula.expression} />
                </div>
              )}
              <p className="text-xs font-mono text-amber-200/95 leading-relaxed">
                <MathInlineText text={problem.formulaHint} />
              </p>
            </div>
          )}

          {/* Stage 2/3: Incremental Faded Worked Derivation */}
          {shownStepsCount > 0 && totalSteps > 0 && (
            <div
              data-testid="math-scaffold-steps"
              className="pt-3 border-t border-[var(--border-subtle)] space-y-2"
            >
              <div className="flex items-center justify-between text-[11px] font-mono text-[var(--text-muted)]">
                <span className="uppercase tracking-wider">
                  Worked Steps ({shownStepsCount}/{totalSteps})
                </span>
                {!allStepsRevealed && <span>Try computing before revealing next step</span>}
              </div>
              <ol className="space-y-1.5 text-[13px] text-[var(--text-secondary)] leading-relaxed list-decimal pl-4">
                {problem.derivationSteps.slice(0, shownStepsCount).map((step, i) => (
                  <li key={i} className="animate-pop">
                    <MathInlineText text={step} />
                  </li>
                ))}
              </ol>

              {allStepsRevealed && (
                <p className="pt-2 border-t border-[var(--border-subtle)] text-xs text-emerald-300 font-medium">
                  Key takeaway: <MathInlineText text={problem.takeaway} />
                </p>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
});
