import { memo, useEffect, useState } from 'react';
import { RefreshCw, RotateCcw } from 'lucide-react';
import type { GuidedStageLessonSpec } from '../../data/courses/probability/cramLessonsData';
import {
  loadCramBktStore,
  recordBktAttemptInStore,
  saveCramBktStore,
} from '../../utils/math/cramBktMastery';
import {
  buildProceduralFadedExample,
  type ProceduralFadedExample,
} from '../../utils/math/proceduralCourseAdapter';
import { evaluateMathExpression } from '../../utils/math/safeMathEvaluator';
import { MathInlineText } from './MathInlineText';

interface CramFadedExampleStepProps {
  readonly stageId: string;
  readonly baseExample: GuidedStageLessonSpec['fadedExample'];
  readonly onAttempted: () => void;
}

export const CramFadedExampleStep = memo(function CramFadedExampleStep({
  stageId,
  baseExample,
  onAttempted,
}: CramFadedExampleStepProps) {
  const [variationIdx, setVariationIdx] = useState(0);
  const [procExample, setProcExample] = useState<ProceduralFadedExample | null>(null);
  const [fadedInput, setFadedInput] = useState('');
  const [fadedResult, setFadedResult] = useState<{ passed: boolean; msg: string } | null>(null);
  const [solvedCount, setSolvedCount] = useState(0);

  useEffect(() => {
    setVariationIdx(0);
    setProcExample(null);
    setFadedInput('');
    setFadedResult(null);
    setSolvedCount(0);
  }, [stageId]);

  const active = procExample ?? baseExample;

  const handleFreshVariation = () => {
    const nextIdx = variationIdx + 1;
    const generated = buildProceduralFadedExample(stageId, nextIdx - 1);
    if (!generated) return;
    setProcExample(generated);
    setVariationIdx(nextIdx);
    setFadedInput('');
    setFadedResult(null);
  };

  const handleResetBase = () => {
    setProcExample(null);
    setVariationIdx(0);
    setFadedInput('');
    setFadedResult(null);
  };

  const handleCheck = () => {
    const trimmed = fadedInput.trim().replace(/%$/, '').replace(/×$/, '').trim();
    if (!trimmed) return;
    const ev = evaluateMathExpression(trimmed);
    if (!ev.ok) {
      setFadedResult({
        passed: false,
        msg: `Could not parse "${fadedInput}" — try a decimal, fraction, or exp/sqrt expression.`,
      });
      return;
    }
    const passed = Math.abs(ev.value - active.expected) <= active.tolerance;
    onAttempted();
    if (passed) setSolvedCount((c) => c + 1);

    if (procExample) {
      const nextBkt = recordBktAttemptInStore(loadCramBktStore(), {
        conceptId: procExample.conceptId,
        stageId: procExample.stageId,
        isCorrect: passed,
        isNumericInput: true,
      });
      saveCramBktStore(nextBkt);
    }

    setFadedResult({
      passed,
      msg: passed
        ? `Correct! ${active.canonicalAnswer}. ${active.explanation}`
        : `Got ${ev.value.toFixed(4)} — expected ${active.canonicalAnswer}. ${active.explanation}`,
    });
  };

  return (
    <div data-testid="cram-faded-step-card" className="rounded-xl bg-[var(--surface-elevated)] p-5 space-y-4">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div className="space-y-1 min-w-0">
          <div className="text-xs font-mono uppercase tracking-wider text-emerald-300">
            {procExample
              ? `Faded Worked Example · Fresh Variation #${variationIdx}`
              : 'Faded Worked Example — We Do, Then You Finish'}
          </div>
          <h4 className="text-base font-semibold text-[var(--text-primary)]">{active.title}</h4>
        </div>

        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          {solvedCount > 0 && (
            <span className="text-[11px] font-mono text-emerald-300 tabular-nums">
              {solvedCount} {solvedCount === 1 ? 'rep' : 'reps'} solved
            </span>
          )}
          {procExample && (
            <button
              type="button"
              data-testid="cram-faded-reset-btn"
              onClick={handleResetBase}
              className="px-2 py-1 rounded text-xs font-medium text-[var(--text-muted)] hover:text-white hover:bg-white/[0.06] inline-flex items-center gap-1 transition-colors"
            >
              <RotateCcw className="w-3 h-3" aria-hidden="true" />
              <span>Original</span>
            </button>
          )}
          <button
            type="button"
            data-testid="cram-faded-fresh-btn"
            onClick={handleFreshVariation}
            className="px-2.5 py-1 rounded-md text-xs font-semibold bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-emerald-200 inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <RefreshCw className="w-3 h-3" aria-hidden="true" />
            <span>Fresh Guided Example</span>
          </button>
        </div>
      </div>

      <p data-testid="cram-faded-scenario" className="text-[14px] text-[var(--text-secondary)] leading-relaxed">
        <MathInlineText text={active.scenario} />
      </p>

      <ol className="space-y-2 text-[13.5px] text-[var(--text-secondary)] list-decimal pl-5 bg-[var(--surface-panel)] p-4 rounded-lg">
        {active.givenSteps.map((s, i) => (
          <li key={i} className="leading-relaxed">
            <MathInlineText text={s} />
          </li>
        ))}
      </ol>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleCheck();
        }}
        className="space-y-2.5"
      >
        <label htmlFor="faded-step-input" className="text-[13px] font-medium text-[var(--text-primary)] block">
          <MathInlineText text={active.fadedPrompt} />
        </label>
        <div className="flex items-center gap-2">
          <input
            id="faded-step-input"
            data-testid="cram-faded-input"
            type="text"
            value={fadedInput}
            onChange={(e) => {
              setFadedInput(e.target.value);
              setFadedResult(null);
            }}
            placeholder={active.placeholder}
            className="flex-1 min-w-0 px-3 py-2 rounded-md bg-[var(--surface-panel)] border border-[var(--border-strong)] text-sm font-mono text-[var(--text-primary)] focus:outline-none focus:border-[var(--course-accent)]"
          />
          <button
            type="submit"
            data-testid="cram-faded-check-btn"
            style={{ backgroundColor: 'var(--course-accent)', color: 'var(--course-accent-fg)' }}
            className="px-4 py-2 rounded-md text-xs font-semibold hover:brightness-110 whitespace-nowrap"
          >
            Check Step 3
          </button>
        </div>
      </form>

      {fadedResult && (
        <div
          data-testid="cram-faded-feedback"
          className={`animate-pop p-3.5 rounded-lg border text-[13px] leading-relaxed flex items-center justify-between gap-3 flex-wrap ${
            fadedResult.passed
              ? 'bg-emerald-500/12 border-emerald-500/35 text-emerald-100'
              : 'bg-amber-500/10 border-amber-500/35 text-amber-100'
          }`}
        >
          <span className="min-w-0 flex-1">
            <MathInlineText text={fadedResult.msg} />
          </span>
          <button
            type="button"
            onClick={handleFreshVariation}
            className="px-2.5 py-1 rounded-md text-xs font-medium bg-white/[0.08] hover:bg-white/[0.14] text-white inline-flex items-center gap-1 shrink-0"
          >
            <RefreshCw className="w-3 h-3" aria-hidden="true" />
            <span>Try Another</span>
          </button>
        </div>
      )}
    </div>
  );
});
