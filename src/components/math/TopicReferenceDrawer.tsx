import { memo, useEffect, useState } from 'react';
import { BookOpen, Sigma, X } from 'lucide-react';
import type { MathFormulaItem } from '../../types/course';
import { isProseCondition } from '../../utils/math/mathExpressionLatex';
import { MathFormula } from './MathFormula';
import { MathInlineText } from './MathInlineText';

export type TopicReferenceTab = 'formulas' | 'terms';

interface TopicReferenceDrawerProps {
  isOpen: boolean;
  initialTab: TopicReferenceTab;
  moduleNumber: number;
  moduleShortTitle: string;
  formulas: readonly MathFormulaItem[];
  bilingualTerms: ReadonlyArray<{ en: string; id: string }>;
  onClose: () => void;
}

export const TopicReferenceDrawer = memo(function TopicReferenceDrawer({
  isOpen,
  initialTab,
  moduleNumber,
  moduleShortTitle,
  formulas,
  bilingualTerms,
  onClose,
}: TopicReferenceDrawerProps) {
  const [tab, setTab] = useState<TopicReferenceTab>(initialTab);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const hasTerms = bilingualTerms.length > 0;
  const activeTab: TopicReferenceTab = tab === 'terms' && !hasTerms ? 'formulas' : tab;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/55 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <aside
        role="dialog"
        aria-label={`Topic ${moduleNumber} Reference`}
        data-testid="math-module-formulas"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg h-full bg-[var(--surface-panel)] border-l border-[var(--border-strong)] shadow-2xl flex flex-col overflow-hidden"
      >
        <div className="h-12 px-5 border-b border-[var(--border-subtle)] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2 min-w-0 text-xs font-semibold text-[var(--text-primary)]">
            <span style={{ color: 'var(--course-accent)' }} className="font-mono shrink-0">
              Topic {moduleNumber}
            </span>
            <span aria-hidden="true" className="text-white/20">
              ·
            </span>
            <span className="truncate">{moduleShortTitle}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close topic reference"
            className="p-1.5 rounded-md text-[var(--text-muted)] hover:text-white hover:bg-white/[0.07] transition-colors shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Segmented Reference Switch */}
        {hasTerms && (
          <div className="px-5 py-3 border-b border-[var(--border-subtle)] shrink-0">
            <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[var(--surface-canvas)]/70 border border-[var(--border-subtle)]">
              <button
                type="button"
                onClick={() => setTab('formulas')}
                className={`px-3 py-1.5 rounded-md text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                  activeTab === 'formulas'
                    ? 'bg-white/[0.1] text-[var(--text-primary)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Sigma className="w-3.5 h-3.5" style={{ color: 'var(--course-accent)' }} aria-hidden="true" />
                <span>Formulas ({formulas.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setTab('terms')}
                className={`px-3 py-1.5 rounded-md text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                  activeTab === 'terms'
                    ? 'bg-white/[0.1] text-[var(--text-primary)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                <BookOpen className="w-3.5 h-3.5 text-[var(--text-secondary)]" aria-hidden="true" />
                <span>Terms ({bilingualTerms.length})</span>
              </button>
            </div>
          </div>
        )}

        <div className="flex-1 min-h-0 overflow-y-auto px-5 py-4">
          {activeTab === 'formulas' ? (
            <div className="divide-y divide-[var(--border-subtle)]">
              {formulas.map((formula) => (
                <div key={formula.id} className="py-4 first:pt-1 space-y-2">
                  <div className="flex items-baseline justify-between gap-2 flex-wrap">
                    <span className="text-[13px] font-semibold text-[var(--text-primary)]">
                      {formula.label}
                    </span>
                    {formula.condition && (
                      <span className="text-[11px] text-[var(--text-muted)]">
                        {isProseCondition(formula.condition) ? (
                          formula.condition
                        ) : (
                          <MathFormula expression={formula.condition} />
                        )}
                      </span>
                    )}
                  </div>

                  <div className="px-3.5 py-2.5 rounded-lg bg-[var(--surface-canvas)]/75 border border-white/[0.06] text-sm text-[var(--text-primary)] overflow-x-auto">
                    <MathFormula formulaId={formula.id} expression={formula.expression} displayMode />
                  </div>

                  {formula.note && (
                    <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                      <MathInlineText text={formula.note} />
                    </p>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="divide-y divide-[var(--border-subtle)]">
              {bilingualTerms.map((term) => (
                <div
                  key={term.en}
                  className="py-3 first:pt-1 flex items-baseline justify-between gap-4 text-xs"
                >
                  <span className="font-medium text-[var(--text-primary)]">{term.en}</span>
                  <span className="text-[var(--text-muted)] text-right">{term.id}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </aside>
    </div>
  );
});
