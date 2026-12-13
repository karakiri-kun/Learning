import { memo } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Database,
  ListChecks,
  Sigma,
  Sliders,
  X,
} from 'lucide-react';
import type { MathModuleSpec } from '../../types/course';
import type { CourseLayoutMode } from '../../utils/ui/adaptiveShellState';
import { MathVisualizerWidget } from './MathVisualizerWidget';
import { TopicSpecimenArt } from './TopicSpecimenArt';

interface CourseTopicHeroCardProps {
  mode: Exclude<CourseLayoutMode, 'onboarding'>;
  courseTitle: string;
  totalTopicCount: number;
  focusModule: MathModuleSpec;
  done: number;
  total: number;
  pct: number;
  primaryLabel: string;
  hasCram: boolean;
  labOpen: boolean;
  onPrimaryAction: () => void;
  onToggleLab: () => void;
  onCloseLab: () => void;
  onOpenSteps: () => void;
  onOpenFormulas: () => void;
  onOpenBank: () => void;
}

export const CourseTopicHeroCard = memo(function CourseTopicHeroCard({
  mode,
  courseTitle,
  totalTopicCount,
  focusModule,
  done,
  total,
  pct,
  primaryLabel,
  hasCram,
  labOpen,
  onPrimaryAction,
  onToggleLab,
  onCloseLab,
  onOpenSteps,
  onOpenFormulas,
  onOpenBank,
}: CourseTopicHeroCardProps) {
  const isCompleted = mode === 'completed';

  return (
    <>
      <header className="rounded-xl bg-[var(--surface-panel)]/85 border border-[var(--border-subtle)] p-5 sm:p-6 grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
        <div className="md:col-span-7 flex flex-col justify-between gap-4 min-w-0">
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="font-mono font-semibold shrink-0"
                  style={{
                    color: isCompleted ? '#34d399' : 'var(--course-accent)',
                  }}
                >
                  {isCompleted
                    ? `${totalTopicCount} Topics Complete`
                    : `Topic ${focusModule.number}`}
                </span>
                {!isCompleted && focusModule.weekLabel && (
                  <>
                    <span aria-hidden="true" className="text-white/20">
                      ·
                    </span>
                    <span className="font-mono text-[var(--text-muted)] truncate">
                      {focusModule.weekLabel}
                    </span>
                  </>
                )}
              </div>

              {isCompleted ? (
                <span className="inline-flex items-center gap-1 font-medium text-emerald-400 shrink-0">
                  <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Mastered</span>
                </span>
              ) : (
                <span className="font-mono text-[var(--text-muted)] tabular-nums shrink-0">
                  {done}/{total} · {pct}%
                </span>
              )}
            </div>

            <h1 className="text-xl sm:text-2xl font-semibold text-[var(--text-primary)] tracking-tight leading-snug text-balance">
              {isCompleted ? `${courseTitle} complete` : focusModule.title}
            </h1>
          </div>

          <div
            role="progressbar"
            aria-label={
              isCompleted
                ? `${courseTitle} progress`
                : `Topic ${focusModule.number} progress`
            }
            aria-valuenow={isCompleted ? 100 : pct}
            aria-valuemin={0}
            aria-valuemax={100}
            className="h-1.5 rounded-full bg-white/[0.07] overflow-hidden"
          >
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{
                width: `${isCompleted ? 100 : pct}%`,
                backgroundColor: isCompleted ? '#10B981' : 'var(--course-accent)',
              }}
            />
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            <button
              type="button"
              data-testid="math-module-continue-btn"
              onClick={onPrimaryAction}
              style={{
                backgroundColor: isCompleted ? '#10B981' : 'var(--course-accent)',
                color: 'var(--course-accent-fg)',
              }}
              className="tactile-primary px-4 py-2 rounded-lg text-xs sm:text-[13px] font-semibold hover:brightness-110 inline-flex items-center gap-2 whitespace-nowrap transition-all"
            >
              <span>
                {isCompleted
                  ? hasCram
                    ? 'Open 1-Day Cram'
                    : 'Review Topic 1'
                  : primaryLabel}
              </span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>

            {!isCompleted ? (
              <>
                <button
                  type="button"
                  data-testid="topic-toggle-lab-btn"
                  aria-expanded={labOpen}
                  onClick={onToggleLab}
                  className={`px-3 py-2 rounded-lg text-xs font-medium border inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                    labOpen
                      ? 'bg-white/[0.11] text-white border-[var(--border-strong)]'
                      : 'bg-white/[0.05] hover:bg-white/[0.1] text-[var(--text-secondary)] hover:text-white border-[var(--border-subtle)]'
                  }`}
                >
                  <Sliders
                    className="w-3.5 h-3.5"
                    style={{ color: 'var(--course-accent)' }}
                    aria-hidden="true"
                  />
                  <span>{labOpen ? 'Hide Lab' : 'Interactive Lab'}</span>
                </button>

                <button
                  type="button"
                  data-testid="topic-open-steps-btn"
                  onClick={onOpenSteps}
                  className="px-2.5 py-2 rounded-lg text-xs font-medium text-[var(--text-muted)] hover:text-white hover:bg-white/[0.06] inline-flex items-center gap-1.5 whitespace-nowrap transition-colors tabular-nums"
                >
                  <ListChecks className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>
                    Steps ({done}/{total})
                  </span>
                </button>

                {focusModule.formulas.length > 0 && (
                  <button
                    type="button"
                    data-testid="math-module-formulas-toggle"
                    onClick={onOpenFormulas}
                    className="px-2.5 py-2 rounded-lg text-xs font-medium text-[var(--text-muted)] hover:text-white hover:bg-white/[0.06] inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
                  >
                    <Sigma
                      className="w-3.5 h-3.5"
                      style={{ color: 'var(--course-accent)' }}
                      aria-hidden="true"
                    />
                    <span>Formulas</span>
                  </button>
                )}
              </>
            ) : (
              <button
                type="button"
                onClick={onOpenBank}
                className="px-3.5 py-2 rounded-lg text-xs font-medium text-[var(--text-secondary)] hover:text-white bg-white/[0.05] hover:bg-white/[0.1] border border-[var(--border-subtle)] inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
              >
                <Database className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Practice Bank</span>
              </button>
            )}
          </div>
        </div>

        <div className="md:col-span-5 hidden sm:block">
          <TopicSpecimenArt
            kind={focusModule.visualizerKind}
            moduleId={focusModule.id}
            variant="hero"
            isLabOpen={labOpen}
            onToggleLab={onToggleLab}
          />
        </div>
      </header>

      {labOpen && (
        <section
          aria-label="Interactive Topic Lab"
          data-testid="topic-interactive-lab-stage"
          className="rounded-xl bg-[var(--surface-panel)]/85 border border-[var(--border-subtle)] overflow-hidden"
        >
          <div className="px-4 sm:px-5 py-2.5 border-b border-[var(--border-subtle)] flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs font-medium text-[var(--text-primary)]">
              <Sliders
                className="w-3.5 h-3.5"
                style={{ color: 'var(--course-accent)' }}
                aria-hidden="true"
              />
              <span>Interactive Lab · {focusModule.shortTitle}</span>
            </div>
            <button
              type="button"
              onClick={onCloseLab}
              aria-label="Close interactive lab"
              className="p-1 rounded-md text-[var(--text-muted)] hover:text-white hover:bg-white/[0.07] transition-colors"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
          <div className="p-4 sm:p-5">
            <MathVisualizerWidget
              key={focusModule.id}
              kind={focusModule.visualizerKind}
            />
          </div>
        </section>
      )}
    </>
  );
});
