import { memo } from 'react';
import { BookOpen } from 'lucide-react';
import type { MathCourseSpec } from '../../types/course';
import { isProseCondition } from '../../utils/math/mathExpressionLatex';
import { MathFormula } from './MathFormula';

export interface MathFormulaReferenceViewProps {
  course: MathCourseSpec;
}

export const MathFormulaReferenceView = memo(function MathFormulaReferenceView({
  course,
}: MathFormulaReferenceViewProps) {
  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <header className="space-y-1">
        <div
          className="text-xs font-mono flex items-center gap-1.5"
          style={{ color: 'var(--course-accent)' }}
        >
          <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Exam Formula Cheat Sheet · {course.textbook}</span>
        </div>
        <h2 className="text-sm font-semibold text-[var(--text-primary)]">
          High-Signal Formulas &amp; Trap Invariants ({course.modules[0]?.weekLabel}–
          {course.modules[course.modules.length - 1]?.weekLabel})
        </h2>
      </header>

      {course.modules.map((mod) => (
        <section key={mod.id} className="space-y-2">
          <h3 className="text-xs font-semibold text-[var(--text-primary)] border-b border-[var(--border-subtle)] pb-1">
            {String(mod.number).padStart(2, '0')}. {mod.title} ({mod.weekLabel})
          </h3>
          <div className="divide-y divide-white/[0.05]">
            {mod.formulas.map((f) => (
              <div key={f.id} className="py-3 space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--text-secondary)]">
                  <span className="font-medium">{f.label}</span>
                  {f.condition && (
                    <span className="text-[var(--text-muted)] font-mono">
                      {isProseCondition(f.condition) ? (
                        f.condition
                      ) : (
                        <MathFormula expression={f.condition} />
                      )}
                    </span>
                  )}
                </div>
                <div className="text-[13.5px] text-[var(--text-primary)] overflow-x-auto">
                  <MathFormula formulaId={f.id} expression={f.expression} displayMode />
                </div>
                {f.note && <div className="text-[11.5px] text-amber-300/90">{f.note}</div>}
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
});
