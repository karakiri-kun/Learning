import { memo, useEffect, useState } from 'react';
import { Check, ChevronDown, ChevronRight, ListChecks, RotateCcw } from 'lucide-react';
import type { MathDerivationCheckpoint, MathProblem } from '../../types/course';
import {
  verifyDerivationCheckpoint,
  type CheckpointVerificationResult,
} from '../../utils/math/checkpointVerifier';
import { MathInlineText } from './MathInlineText';

interface MathCheckpointsPanelProps {
  problem: MathProblem;
}

export const MathCheckpointsPanel = memo(function MathCheckpointsPanel({
  problem,
}: MathCheckpointsPanelProps) {
  const checkpoints = problem.checkpoints;
  const [isOpen, setIsOpen] = useState(false);
  const [inputs, setInputs] = useState<Record<string, string>>({});
  const [results, setResults] = useState<Record<string, CheckpointVerificationResult>>({});

  useEffect(() => {
    setIsOpen(false);
    setInputs({});
    setResults({});
  }, [problem.id]);

  if (!checkpoints || checkpoints.length === 0) {
    return null;
  }

  const passedCount = checkpoints.reduce(
    (count, cp) => (results[cp.id]?.passed ? count + 1 : count),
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
              {passedCount}/{checkpoints.length} verified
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
        <div className="px-3.5 pb-3.5 pt-1 border-t border-subtle space-y-3">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] text-ink-muted">
              Check each intermediate value before submitting your final answer. Fractions and expressions (e.g. 3/4, sqrt(2)) are supported.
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
              const value = inputs[cp.id] ?? '';
              const result = results[cp.id];
              const isPassed = result?.passed === true;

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
