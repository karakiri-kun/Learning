import { memo, useEffect } from 'react';
import { ArrowRight, BookOpen, CheckCircle2, HelpCircle, X } from 'lucide-react';
import type { MathModuleSpec } from '../../types/course';

interface TopicStepsDrawerProps {
  isOpen: boolean;
  module: MathModuleSpec;
  activeKey: string;
  completedProblemSet: ReadonlySet<string>;
  passedTrapSet: ReadonlySet<string>;
  onOpenLesson?: (moduleId: string) => void;
  onSelectProblem: (moduleId: string, problemId: string) => void;
  onSelectTrap: (moduleId: string, trapId: string) => void;
  onClose: () => void;
}

export const TopicStepsDrawer = memo(function TopicStepsDrawer({
  isOpen,
  module,
  activeKey,
  completedProblemSet,
  passedTrapSet,
  onOpenLesson,
  onSelectProblem,
  onSelectTrap,
  onClose,
}: TopicStepsDrawerProps) {
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/55 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <aside
        role="dialog"
        aria-label={`Topic ${module.number} Steps`}
        data-testid="topic-steps-drawer"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md h-full bg-[var(--surface-panel)] border-l border-[var(--border-strong)] shadow-2xl flex flex-col overflow-hidden"
      >
        <div className="h-12 px-5 border-b border-[var(--border-subtle)] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2 min-w-0 text-xs font-semibold text-[var(--text-primary)]">
            <span style={{ color: 'var(--course-accent)' }} className="font-mono shrink-0">
              Topic {module.number}
            </span>
            <span aria-hidden="true" className="text-white/20">
              ·
            </span>
            <span className="truncate">{module.shortTitle}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close topic steps"
            className="p-1.5 rounded-md text-[var(--text-muted)] hover:text-white hover:bg-white/[0.07] transition-colors shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto p-5 space-y-5">
          {onOpenLesson && (
            <div className="space-y-2">
              <div className="text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
                Start Here
              </div>
              <button
                type="button"
                data-testid={`select-math-lesson-${module.id}`}
                onClick={() => {
                  onClose();
                  onOpenLesson(module.id);
                }}
                className="group w-full px-3.5 py-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-canvas)]/55 hover:bg-white/[0.05] flex items-center justify-between gap-3 text-left transition-colors"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <BookOpen
                    className="w-3.5 h-3.5 shrink-0"
                    style={{ color: 'var(--course-accent)' }}
                    aria-hidden="true"
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-[var(--text-primary)] leading-snug">
                      Topic {module.number} Lesson · Concept &amp; Example
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)] truncate mt-0.5">
                      Intuition, symbols, formula &amp; sandbox
                    </div>
                  </div>
                </div>
                <ArrowRight
                  className="w-3.5 h-3.5 text-[var(--text-muted)] group-hover:text-white group-hover:translate-x-0.5 shrink-0 transition-all"
                  aria-hidden="true"
                />
              </button>
            </div>
          )}

          {/* Practice Problems */}
          <div className="space-y-2">
            <div className="text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
              Practice Problems
            </div>
            <div className="divide-y divide-[var(--border-subtle)] rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-canvas)]/55 overflow-hidden">
              {module.problems.map((problem) => {
                const isDone = completedProblemSet.has(problem.id);
                const isCurrent = activeKey === problem.id;
                return (
                  <button
                    key={problem.id}
                    type="button"
                    data-testid={`select-math-problem-${problem.id}`}
                    onClick={() => {
                      onClose();
                      onSelectProblem(module.id, problem.id);
                    }}
                    className={`group w-full px-3.5 py-3 flex items-center justify-between gap-3 text-left transition-colors ${
                      isCurrent ? 'bg-white/[0.06]' : 'hover:bg-white/[0.04]'
                    }`}
                  >
                    <div className="flex items-baseline gap-2.5 min-w-0">
                      <span
                        className="text-[11px] font-mono font-semibold tabular-nums shrink-0"
                        style={{ color: isDone ? '#34d399' : 'var(--course-accent)' }}
                      >
                        {String(problem.stepNumber).padStart(2, '0')}
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-medium text-[var(--text-primary)] leading-snug">
                          {problem.title}
                        </div>
                        {problem.category === 'case-study' && problem.caseStudyTitle && (
                          <div className="text-[11px] text-[var(--text-muted)] truncate mt-0.5">
                            Case Study · {problem.caseStudyTitle}
                          </div>
                        )}
                      </div>
                    </div>
                    {isDone ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
                    ) : (
                      <ArrowRight
                        className="w-3.5 h-3.5 text-[var(--text-muted)] group-hover:text-white group-hover:translate-x-0.5 shrink-0 transition-all"
                        aria-hidden="true"
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Concept Checks */}
          {module.traps.length > 0 && (
            <div className="space-y-2">
              <div className="text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
                Concept Checks
              </div>
              <div className="divide-y divide-[var(--border-subtle)] rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-canvas)]/55 overflow-hidden">
                {module.traps.map((trap) => {
                  const isDone = passedTrapSet.has(trap.id);
                  const isCurrent = activeKey === trap.id;
                  return (
                    <button
                      key={trap.id}
                      type="button"
                      data-testid={`select-math-trap-${trap.id}`}
                      onClick={() => {
                        onClose();
                        onSelectTrap(module.id, trap.id);
                      }}
                      className={`group w-full px-3.5 py-3 flex items-center justify-between gap-3 text-left transition-colors ${
                        isCurrent ? 'bg-amber-500/[0.08]' : 'hover:bg-white/[0.04]'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <HelpCircle className="w-3.5 h-3.5 text-amber-400 shrink-0" aria-hidden="true" />
                        <span className="text-xs font-medium text-[var(--text-primary)] leading-snug">
                          {trap.title}
                        </span>
                      </div>
                      {isDone ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
                      ) : (
                        <ArrowRight
                          className="w-3.5 h-3.5 text-[var(--text-muted)] group-hover:text-white group-hover:translate-x-0.5 shrink-0 transition-all"
                          aria-hidden="true"
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
});
