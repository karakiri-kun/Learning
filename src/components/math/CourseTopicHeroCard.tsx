import { memo } from 'react';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Database,
  ListChecks,
  Sigma,
} from 'lucide-react';
import type { MathModuleSpec } from '../../types/course';
import type { CourseLayoutMode } from '../../utils/ui/adaptiveShellState';
import { Button } from '../ui/Button';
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
  onPrimaryAction: () => void;
  onOpenLesson: () => void;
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
  onPrimaryAction,
  onOpenLesson,
  onOpenSteps,
  onOpenFormulas,
  onOpenBank,
}: CourseTopicHeroCardProps) {
  const isCompleted = mode === 'completed';

  return (
    <header className="rounded-2xl bg-surface-panel border border-subtle p-5 sm:p-6 grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
      <div className="md:col-span-7 flex flex-col justify-between gap-4 min-w-0">
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 min-w-0">
              <span
                className="font-mono font-semibold shrink-0"
                style={{
                  color: isCompleted ? 'var(--tone-ok)' : 'var(--course-accent)',
                }}
              >
                {isCompleted
                  ? `${totalTopicCount} Topics Complete`
                  : `Topic ${focusModule.number}`}
              </span>
              {!isCompleted && focusModule.weekLabel && (
                <>
                  <span aria-hidden="true" className="text-ink-muted/50">
                    ·
                  </span>
                  <span className="font-mono text-ink-muted truncate">
                    {focusModule.weekLabel}
                  </span>
                </>
              )}
            </div>

            {isCompleted ? (
              <span className="inline-flex items-center gap-1 font-medium text-tone-ok shrink-0">
                <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Mastered</span>
              </span>
            ) : (
              <span className="font-mono text-ink-muted tabular-nums shrink-0">
                {done}/{total} · {pct}%
              </span>
            )}
          </div>

          <h1 className="text-xl sm:text-2xl font-semibold text-ink-primary tracking-tight leading-snug text-balance">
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
              backgroundColor: isCompleted ? 'var(--tone-ok)' : 'var(--course-accent)',
            }}
          />
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <Button
            variant="primary"
            data-testid="math-module-continue-btn"
            onClick={onPrimaryAction}
            style={{
              backgroundColor: isCompleted ? 'var(--tone-ok)' : 'var(--course-accent)',
              color: isCompleted ? 'var(--surface-canvas)' : 'var(--course-accent-fg)',
            }}
            className="px-4 py-2 text-xs sm:text-[13px] gap-2"
          >
            <span>
              {isCompleted
                ? hasCram
                  ? 'Open 1-Day Cram'
                  : 'Review Topic 1'
                : primaryLabel}
            </span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Button>

          {!isCompleted ? (
            <>
              <Button
                variant="secondary"
                data-testid="topic-open-lesson-btn"
                onClick={onOpenLesson}
                className="px-3 py-2 border-subtle text-ink-secondary hover:text-ink-primary"
              >
                <BookOpen
                  className="w-3.5 h-3.5"
                  style={{ color: 'var(--course-accent)' }}
                  aria-hidden="true"
                />
                <span>Open Lesson</span>
              </Button>

              <Button
                variant="ghost"
                data-testid="topic-open-steps-btn"
                onClick={onOpenSteps}
                className="px-2.5 py-2 text-ink-muted hover:text-ink-primary tabular-nums"
              >
                <ListChecks className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  Steps ({done}/{total})
                </span>
              </Button>

              {focusModule.formulas.length > 0 && (
                <Button
                  variant="ghost"
                  data-testid="math-module-formulas-toggle"
                  onClick={onOpenFormulas}
                  className="px-2.5 py-2 text-ink-muted hover:text-ink-primary"
                >
                  <Sigma
                    className="w-3.5 h-3.5"
                    style={{ color: 'var(--course-accent)' }}
                    aria-hidden="true"
                  />
                  <span>Formulas</span>
                </Button>
              )}
            </>
          ) : (
            <Button
              variant="secondary"
              onClick={onOpenBank}
              className="px-3.5 py-2 border-subtle text-ink-secondary hover:text-ink-primary"
            >
              <Database className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Practice Bank</span>
            </Button>
          )}
        </div>
      </div>

      <div className="md:col-span-5 hidden sm:block">
        <TopicSpecimenArt
          kind={focusModule.visualizerKind}
          moduleId={focusModule.id}
          variant="hero"
        />
      </div>
    </header>
  );
});
