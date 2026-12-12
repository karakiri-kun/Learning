import { memo, useState } from 'react';
import { ChevronDown, ChevronRight, Sigma } from 'lucide-react';
import type { MathFormulaItem } from '../../types/course';
import { isProseCondition } from '../../utils/math/mathExpressionLatex';
import { MathFormula } from './MathFormula';
import { MathInlineText } from './MathInlineText';

interface MathContextualFormulasCardProps {
  moduleNumber: number;
  formulas: readonly MathFormulaItem[];
  collapsible?: boolean;
  defaultExpanded?: boolean;
  testId?: string;
}

/**
 * Renders only the current module's formulas inline with clear "when to use"
 * context, replacing detached all-course formula sheets.
 */
export const MathContextualFormulasCard = memo(function MathContextualFormulasCard({
  moduleNumber,
  formulas,
  collapsible = true,
  defaultExpanded = false,
  testId = 'math-contextual-formulas',
}: MathContextualFormulasCardProps) {
  const [expanded, setExpanded] = useState(defaultExpanded);

  if (formulas.length === 0) return null;

  const isOpen = !collapsible || expanded;

  return (
    <section
      data-testid={testId}
      className="rounded-xl bg-[var(--surface-panel)]/70 border border-[var(--border-subtle)] overflow-hidden"
    >
      {collapsible ? (
        <button
          type="button"
          data-testid={`${testId}-toggle`}
          onClick={() => setExpanded((prev) => !prev)}
          aria-expanded={isOpen}
          className="w-full px-4 sm:px-5 py-3 bg-white/[0.02] hover:bg-white/[0.04] flex items-center justify-between gap-2 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
        >
          <span className="flex items-center gap-2 font-medium">
            <Sigma
              className="w-3.5 h-3.5 shrink-0"
              style={{ color: 'var(--course-accent)' }}
              aria-hidden="true"
            />
            <span>Key Formulas for Topic {moduleNumber} &amp; When to Use Them</span>
          </span>
          <span className="flex items-center gap-1.5 text-[11px] font-mono tabular-nums text-[var(--text-muted)] shrink-0">
            <span>{formulas.length}</span>
            {isOpen ? (
              <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
            )}
          </span>
        </button>
      ) : (
        <div className="px-5 py-3 border-b border-[var(--border-subtle)] bg-white/[0.02] flex items-center gap-2 text-xs font-medium text-[var(--text-primary)]">
          <Sigma
            className="w-3.5 h-3.5 shrink-0"
            style={{ color: 'var(--course-accent)' }}
            aria-hidden="true"
          />
          <span>Key Formulas for Topic {moduleNumber}</span>
        </div>
      )}

      {isOpen && (
        <div className="border-t border-[var(--border-subtle)] divide-y divide-white/[0.05]">
          {formulas.map((formula) => (
            <div key={formula.id} className="px-4 sm:px-5 py-3.5 space-y-2">
              <div className="flex items-start justify-between gap-2 flex-wrap">
                <span className="text-xs font-semibold text-[var(--text-primary)]">
                  {formula.label}
                </span>
                {formula.condition && (
                  <span className="text-[11px] text-[var(--text-secondary)]">
                    When to use:{' '}
                    {isProseCondition(formula.condition) ? (
                      formula.condition
                    ) : (
                      <MathFormula expression={formula.condition} />
                    )}
                  </span>
                )}
              </div>

              <div className="px-3 py-2 rounded-lg bg-[var(--surface-canvas)]/70 border border-white/[0.05] text-sm text-[var(--text-primary)] overflow-x-auto">
                <MathFormula formulaId={formula.id} expression={formula.expression} displayMode />
              </div>

              {formula.note && (
                <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                  <MathInlineText text={formula.note} />
                </p>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
});
