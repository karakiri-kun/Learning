import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, Check, ChevronDown, ChevronRight, ListChecks, RotateCcw } from 'lucide-react';
import type { MathDerivationCheckpoint, MathProblem } from '../../types/course';
import {
  verifyDerivationCheckpoint,
  type CheckpointVerificationResult,
} from '../../utils/math/checkpointVerifier';
import {
  computeRevealedStepCount,
  describeFadeScaffoldState,
  FADE_LEVEL_OPTIONS,
  formatWorkedCheckpointValue,
  recommendFadeLevel,
  type FadeLevel,
} from '../../utils/math/fadedWorkedExample';
import { MathInlineText } from './MathInlineText';

interface MathCheckpointsPanelProps {
  problem: MathProblem;
  bktMasteryP?: number | null;
  priorAttempts?: number;
  noHintsMode?: boolean;
  defaultOpen?: boolean;
}

export const MathCheckpointsPanel = memo(function MathCheckpointsPanel({
  problem,
  bktMasteryP = null,
  priorAttempts = 0,
  noHintsMode = false,
  defaultOpen = false,
}: MathCheckpointsPanelProps) {
  const checkpoints = problem.checkpoints;
  const totalSteps = checkpoints?.length ?? 0;

  const recommendedLevel = useMemo(
    () =>
      recommendFadeLevel({
        totalSteps,
        bktMasteryP,
        priorAttempts,
        noHintsMode,
      }),
    [totalSteps, bktMasteryP, priorAttempts, noHintsMode]
  );

  const [isOpen, setIsOpen] = useState(defaultOpen);
  const [selectedFadeLevel, setSelectedFadeLevel] = useState<FadeLevel>(recommendedLevel);
  const [inputs, setInputs] = useState<Record<string, string>>({});
  const [results, setResults] = useState<Record<string, CheckpointVerificationResult>>({});

  const recommendedLevelRef = useRef(recommendedLevel);
  recommendedLevelRef.current = recommendedLevel;
  const defaultOpenRef = useRef(defaultOpen);
  defaultOpenRef.current = defaultOpen;

  useEffect(() => {
    setIsOpen(defaultOpenRef.current);
    setSelectedFadeLevel(recommendedLevelRef.current);
    setInputs({});
    setResults({});
  }, [problem.id]);

  if (!checkpoints || checkpoints.length === 0) {
    return null;
  }

  const effectiveFadeLevel: FadeLevel = noHintsMode ? 'unassisted' : selectedFadeLevel;
  const revealedStepCount = computeRevealedStepCount(checkpoints.length, effectiveFadeLevel);
  const activeLearnerSteps = checkpoints.length - revealedStepCount;

  const passedCount = checkpoints.reduce(
    (count, cp) => (results[cp.id]?.passed ? count + 1 : count),
    0
  );
  const passedActiveCount = checkpoints.reduce(
    (count, cp, idx) => (idx >= revealedStepCount && results[cp.id]?.passed ? count + 1 : count),
    0
  );

  const handleInputChange = (id: string, value: string) => {
    setInputs((prev) => ({ ...prev, [id]: value }));
    setResults((prev) => {
      if (!prev[id]) return prev;
      const next = { ...prev };
      delete next[id];
      return next;
    });
  };

  const handleCheck = (cp: MathDerivationCheckpoint) => {
    const raw = inputs[cp.id] ?? '';
    const outcome = verifyDerivationCheckpoint(cp, raw);
    setResults((prev) => ({ ...prev, [cp.id]: outcome }));
  };

  const handleReset = () => {
    setInputs({});
    setResults({});
  };

  return (
    <div
      data-testid="math-checkpoints-panel"
      className="rounded-lg border border-subtle bg-surface-panel"
    >
      <button
        type="button"
        data-testid="toggle-checkpoints-btn"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((prev) => !prev)}
        className="w-full flex items-center justify-between gap-2 px-3.5 py-2.5 text-left text-xs font-medium text-ink-secondary hover:text-ink-primary transition-colors"
      >
        <span className="flex items-center gap-2 min-w-0">
          <ListChecks className="w-3.5 h-3.5 text-ink-muted shrink-0" />
          <span className="truncate">
            Verify intermediate steps ({checkpoints.length})
          </span>
          {passedCount > 0 && (
            <span className="text-[11px] font-mono text-tone-ok shrink-0">
              {revealedStepCount > 0
                ? `${passedActiveCount}/${activeLearnerSteps} faded verified`
                : `${passedCount}/${checkpoints.length} verified`}
            </span>
          )}
        </span>
        {isOpen ? (
          <ChevronDown className="w-3.5 h-3.5 text-ink-muted shrink-0" />
        ) : (
          <ChevronRight className="w-3.5 h-3.5 text-ink-muted shrink-0" />
        )}
      </button>

      {isOpen && (
        <div className="px-3.5 pb-3.5 pt-2 border-t border-subtle space-y-3">
          {checkpoints.length > 1 && !noHintsMode && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-subtle bg-surface-elevated px-2.5 py-2">
              <div className="min-w-0">
                <span className="text-[11px] font-semibold text-ink-primary block">
                  Scaffold Mode
                </span>
                <span
                  data-testid="fade-scaffold-summary"
                  className="text-[11px] text-ink-muted"
                >
                  {describeFadeScaffoldState(checkpoints.length, effectiveFadeLevel)}
                </span>
              </div>
              <div
                role="group"
                aria-label="Scaffold Mode"
                data-testid="fade-mode-selector"
                className="inline-flex items-center rounded-md border border-subtle bg-surface-panel p-0.5 gap-0.5 shrink-0"
              >
                {FADE_LEVEL_OPTIONS.map((option) => {
                  const isActive = effectiveFadeLevel === option.level;
                  return (
                    <button
                      key={option.level}
                      type="button"
                      data-testid={`fade-mode-${option.level}`}
                      aria-pressed={isActive}
                      title={option.summary}
                      onClick={() => setSelectedFadeLevel(option.level)}
                      className={`px-2 py-1 rounded text-[11px] font-medium transition-colors whitespace-nowrap ${
                        isActive
                          ? 'bg-surface-interactive text-ink-primary border border-strong'
                          : 'text-ink-muted hover:text-ink-primary border border-transparent'
                      }`}
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] text-ink-muted">
              {revealedStepCount > 0
                ? 'Study the worked reasoning chain, then verify the remaining faded checkpoint(s). Fractions and expressions (e.g. 3/4, sqrt(2)) are supported.'
                : 'Check each intermediate value before submitting your final answer. Fractions and expressions (e.g. 3/4, sqrt(2)) are supported.'}
            </p>
            {(Object.keys(inputs).length > 0 || Object.keys(results).length > 0) && (
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-1 text-[11px] text-ink-muted hover:text-ink-primary shrink-0"
              >
                <RotateCcw className="w-3 h-3" />
                Reset
              </button>
            )}
          </div>

          <ol className="space-y-2.5">
            {checkpoints.map((cp, idx) => {
              const isWorkedStep = idx < revealedStepCount;
              const value = inputs[cp.id] ?? '';
              const result = results[cp.id];
              const isPassed = result?.passed === true;

              if (isWorkedStep) {
                return (
                  <li
                    key={cp.id}
                    data-testid={`checkpoint-worked-step-${idx + 1}`}
                    className="rounded-md border border-subtle bg-surface-elevated/70 p-2.5 space-y-1.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-xs font-medium text-ink-primary leading-relaxed">
                        <span className="font-mono text-ink-muted mr-1.5">
                          Step {idx + 1}:
                        </span>
                        <MathInlineText text={cp.label} />
                        {cp.unit && (
                          <span className="ml-1.5 text-[11px] font-mono text-ink-muted">
                            ({cp.unit})
                          </span>
                        )}
                      </p>
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full border border-subtle bg-surface-panel text-[11px] font-medium text-sky-300 shrink-0">
                        <BookOpen className="w-3 h-3" aria-hidden="true" />
                        Worked Step (Given)
                      </span>
                    </div>

                    <div className="rounded border border-subtle bg-surface-panel px-2.5 py-1.5 space-y-1">
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="text-ink-muted">Worked result</span>
                        <span className="font-mono font-semibold text-ink-primary">
                          {formatWorkedCheckpointValue(cp)}
                        </span>
                      </div>
                      <p className="text-[11px] text-ink-secondary leading-relaxed">
                        <MathInlineText text={cp.hint} />
                      </p>
                    </div>
                  </li>
                );
              }

              return (
                <li
                  key={cp.id}
                  data-testid={`checkpoint-step-${idx + 1}`}
                  className="rounded-md border border-subtle bg-surface-elevated p-2.5 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <label
                      htmlFor={`checkpoint-input-${cp.id}`}
                      className="text-xs font-medium text-ink-primary leading-snug"
                    >
                      <span className="font-mono text-ink-muted mr-1.5">
                        Step {idx + 1}:
                      </span>
                      <MathInlineText text={cp.label} />
                      {cp.unit && (
                        <span className="ml-1.5 text-[11px] font-mono text-ink-muted">
                          ({cp.unit})
                        </span>
                      )}
                    </label>
                    {isPassed && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-tone-ok shrink-0">
                        <Check className="w-3 h-3" />
                        Matches
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <input
                      id={`checkpoint-input-${cp.id}`}
                      data-testid={`checkpoint-input-${idx + 1}`}
                      type="text"
                      inputMode="decimal"
                      autoComplete="off"
                      spellCheck={false}
                      value={value}
                      onChange={(e) => handleInputChange(cp.id, e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleCheck(cp);
                        }
                      }}
                      placeholder={cp.placeholder ?? 'Enter value or expression'}
                      className="flex-1 min-w-0 px-2.5 py-1.5 rounded-md border border-strong bg-surface-panel text-xs font-mono text-ink-primary placeholder:text-ink-muted focus:outline-none focus:border-ink-secondary"
                    />
                    <button
                      type="button"
                      data-testid={`checkpoint-check-${idx + 1}`}
                      disabled={!value.trim()}
                      onClick={() => handleCheck(cp)}
                      className="px-3 py-1.5 rounded-md border border-strong bg-surface-panel hover:bg-surface-interactive disabled:opacity-45 text-xs font-medium text-ink-primary whitespace-nowrap shrink-0 transition-colors"
                    >
                      Check
                    </button>
                  </div>

                  {result && (
                    <p
                      data-testid={`checkpoint-feedback-${idx + 1}`}
                      className={`text-[11px] leading-relaxed ${
                        isPassed ? 'text-tone-ok' : 'text-tone-error'
                      }`}
                    >
                      {isPassed ? '✓ ' : 'Try again — '}
                      <MathInlineText text={result.feedback} />
                    </p>
                  )}
                </li>
              );
            })}
          </ol>
        </div>
      )}
    </div>
  );
});
