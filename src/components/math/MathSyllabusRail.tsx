import { memo } from 'react';
import { CheckCircle2 } from 'lucide-react';
import type { MathCourseSpec, MathModuleSpec } from '../../types/course';

interface MathSyllabusRailProps {
  course: MathCourseSpec;
  activeModule: MathModuleSpec;
  completedProblemSet: ReadonlySet<string>;
  passedTrapSet: ReadonlySet<string>;
  onSelectModule: (moduleId: string) => void;
}

export const MathSyllabusRail = memo(function MathSyllabusRail({
  course,
  activeModule,
  completedProblemSet,
  passedTrapSet,
  onSelectModule,
}: MathSyllabusRailProps) {
  if (course.modules.length === 0) return null;

  const totalItems = course.modules.reduce(
    (sum, m) => sum + m.problems.length + m.traps.length,
    0
  );
  const doneItems = course.modules.reduce(
    (sum, m) =>
      sum +
      m.problems.filter((p) => completedProblemSet.has(p.id)).length +
      m.traps.filter((t) => passedTrapSet.has(t.id)).length,
    0
  );

  return (
    <aside
      aria-label="Course syllabus modules"
      data-testid="math-syllabus-rail"
      className="shrink-0 bg-[var(--surface-panel)]/55 border-b lg:border-b-0 lg:border-r border-[var(--border-subtle)] lg:w-[268px] xl:w-[288px] flex flex-col min-h-0"
    >
      {/* Syllabus Header Strip */}
      <div className="px-4 py-3 border-b border-[var(--border-subtle)] flex items-center justify-between gap-2 shrink-0 bg-[var(--surface-panel)]/70">
        <div className="min-w-0">
          <div className="text-[10.5px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
            Course Outline
          </div>
          <div className="text-xs font-semibold text-[var(--text-primary)] truncate">
            {course.modules.length} Topics
          </div>
        </div>
        {doneItems > 0 && (
          <span className="text-[11px] font-mono tabular-nums text-[var(--text-muted)] px-2 py-0.5 rounded bg-[var(--surface-canvas)]/70 border border-[var(--border-subtle)] shrink-0">
            {doneItems}/{totalItems}
          </span>
        )}
      </div>

      {/* Compact Horizontal Scroll Bar (< lg) */}
      <div className="lg:hidden flex items-center gap-2 overflow-x-auto px-4 py-2.5">
        {course.modules.map((mod) => {
          const isCurrent = mod.id === activeModule.id;
          const total = mod.problems.length + mod.traps.length;
          const done =
            mod.problems.filter((p) => completedProblemSet.has(p.id)).length +
            mod.traps.filter((t) => passedTrapSet.has(t.id)).length;
          return (
            <button
              key={mod.id}
              type="button"
              data-testid={`syllabus-module-pill-${mod.id}`}
              onClick={() => onSelectModule(mod.id)}
              style={
                isCurrent
                  ? {
                      borderColor: 'color-mix(in srgb, var(--course-accent) 55%, transparent)',
                      backgroundColor: 'color-mix(in srgb, var(--course-accent) 14%, transparent)',
                    }
                  : undefined
              }
              className={`px-3 py-1.5 rounded-lg border text-xs whitespace-nowrap shrink-0 flex items-center gap-2 transition-colors ${
                isCurrent
                  ? 'text-[var(--text-primary)] font-semibold'
                  : 'bg-[var(--surface-canvas)]/60 border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-white'
              }`}
            >
              <span
                className="font-mono text-[11px]"
                style={isCurrent ? { color: 'var(--course-accent)' } : undefined}
              >
                {mod.number}
              </span>
              <span>{mod.shortTitle}</span>
              {done > 0 && (
                <span className="font-mono text-[10.5px] text-[var(--text-muted)] tabular-nums">
                  {done}/{total}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Full-Height Structured Outline List (>= lg) */}
      <div className="hidden lg:block flex-1 min-h-0 overflow-y-auto p-2.5 space-y-1">
        {course.modules.map((mod) => {
          const isCurrent = mod.id === activeModule.id;
          const total = mod.problems.length + mod.traps.length;
          const done =
            mod.problems.filter((p) => completedProblemSet.has(p.id)).length +
            mod.traps.filter((t) => passedTrapSet.has(t.id)).length;
          const isComplete = total > 0 && done === total;
          const pct = total > 0 ? Math.round((done / total) * 100) : 0;

          return (
            <button
              key={mod.id}
              type="button"
              data-testid={`syllabus-module-${mod.id}`}
              onClick={() => onSelectModule(mod.id)}
              aria-current={isCurrent ? 'step' : undefined}
              style={
                isCurrent
                  ? {
                      borderColor: 'color-mix(in srgb, var(--course-accent) 45%, transparent)',
                      backgroundColor: 'color-mix(in srgb, var(--course-accent) 10%, var(--surface-elevated))',
                    }
                  : undefined
              }
              className={`w-full text-left px-3 py-2.5 rounded-lg border transition-colors relative overflow-hidden ${
                isCurrent
                  ? 'text-[var(--text-primary)]'
                  : 'border-transparent hover:bg-white/[0.04] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {isCurrent && (
                <span
                  aria-hidden="true"
                  className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r"
                  style={{ backgroundColor: 'var(--course-accent)' }}
                />
              )}
              <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                <span
                  className="font-semibold"
                  style={isCurrent ? { color: 'var(--course-accent)' } : undefined}
                >
                  Topic {mod.number} · {mod.weekLabel}
                </span>
                {done > 0 && (
                  <span className="inline-flex items-center gap-1 tabular-nums text-[var(--text-muted)] shrink-0">
                    {isComplete && (
                      <CheckCircle2 className="w-3 h-3 text-emerald-400" aria-hidden="true" />
                    )}
                    <span>
                      {done}/{total}
                    </span>
                  </span>
                )}
              </div>
              <div className="text-[12.5px] font-medium leading-snug mt-1 text-[var(--text-primary)]">
                {mod.shortTitle}
              </div>
              {done > 0 && (
                <div className="mt-2 h-1 rounded-full bg-white/[0.06] overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${pct}%`,
                      backgroundColor: isComplete ? '#34d399' : 'var(--course-accent)',
                    }}
                  />
                </div>
              )}
            </button>
          );
        })}
      </div>
    </aside>
  );
});
