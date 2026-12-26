import { memo } from 'react';
import { ArrowRight, BookOpen, CheckCircle2, Compass, Database, FileText, Flame, Lock, Timer } from 'lucide-react';
import type { MathModuleSpec } from '../../types/course';
import { resolveBentoColumnSpans } from '../../utils/ui/adaptiveShellState';
import { TopicSpecimenArt } from './TopicSpecimenArt';

export interface CourseTopicCardData {
  module: MathModuleSpec;
  done: number;
  total: number;
  pct: number;
  isComplete: boolean;
  isUnlocked: boolean;
  unlockAfterNumber: number | null;
}

interface CourseTopicsBentoGridProps {
  mode: 'onboarding' | 'returning' | 'completed';
  heading: string;
  topics: CourseTopicCardData[];
  showCramLink: boolean;
  showBankLink: boolean;
  primaryContinueModuleId: string | null;
  onLaunchTopic: (module: MathModuleSpec) => void;
  onOpenCram: () => void;
  onOpenBank: () => void;
  onOpenCustomGermanReader?: () => void;
  onOpenPlacementDiagnostic?: () => void;
  onOpenFormulaSheet?: () => void;
  onOpenTimedExam?: () => void;
}

const SPAN_CLASS: Record<2 | 3 | 6, string> = {
  2: 'md:col-span-2',
  3: 'md:col-span-3',
  6: 'md:col-span-6',
};

export const CourseTopicsBentoGrid = memo(function CourseTopicsBentoGrid({
  mode,
  heading,
  topics,
  showCramLink,
  showBankLink,
  primaryContinueModuleId,
  onLaunchTopic,
  onOpenCram,
  onOpenBank,
  onOpenCustomGermanReader,
  onOpenPlacementDiagnostic,
  onOpenFormulaSheet,
  onOpenTimedExam,
}: CourseTopicsBentoGridProps) {
  const spans = resolveBentoColumnSpans(topics.length);

  return (
    <section aria-label="Course topics" className="space-y-4">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        {mode === 'onboarding' ? (
          <h1 className="text-lg sm:text-xl font-semibold tracking-tight text-ink-primary">
            {heading}
          </h1>
        ) : (
          <h2 className="text-xs font-mono uppercase tracking-wider text-ink-muted">
            {heading}
          </h2>
        )}

        {(showCramLink || showBankLink || onOpenCustomGermanReader || onOpenPlacementDiagnostic || onOpenFormulaSheet || onOpenTimedExam) && (
          <div className="flex items-center gap-4 flex-wrap">
            {onOpenTimedExam && (
              <button
                type="button"
                data-testid="timed-exam-btn"
                onClick={onOpenTimedExam}
                className="text-xs font-medium text-ink-secondary hover:text-ink-primary inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-subtle bg-surface-elevated hover:border-strong transition-colors whitespace-nowrap cursor-pointer"
              >
                <Timer className="w-3.5 h-3.5" style={{ color: 'var(--course-accent)' }} aria-hidden="true" />
                <span>Timed Exam</span>
              </button>
            )}
            {onOpenFormulaSheet && (
              <button
                type="button"
                data-testid="formula-sheet-btn"
                onClick={onOpenFormulaSheet}
                className="text-xs font-medium text-ink-secondary hover:text-ink-primary inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-subtle bg-surface-elevated hover:border-strong transition-colors whitespace-nowrap cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5" style={{ color: 'var(--course-accent)' }} aria-hidden="true" />
                <span>Formula Sheet</span>
              </button>
            )}
            {onOpenPlacementDiagnostic && (
              <button
                type="button"
                data-testid="adaptive-placement-btn"
                onClick={onOpenPlacementDiagnostic}
                className="text-xs font-medium text-ink-secondary hover:text-ink-primary inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-subtle bg-surface-elevated hover:border-strong transition-colors whitespace-nowrap cursor-pointer"
              >
                <Compass className="w-3.5 h-3.5" style={{ color: 'var(--course-accent)' }} aria-hidden="true" />
                <span>5-Min Placement Diagnostic</span>
              </button>
            )}
            {onOpenCustomGermanReader && (
              <button
                type="button"
                data-testid="german-custom-reader-btn"
                onClick={onOpenCustomGermanReader}
                className="text-xs font-medium text-ink-secondary hover:text-ink-primary inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-subtle bg-surface-elevated hover:border-strong transition-colors whitespace-nowrap cursor-pointer"
              >
                <BookOpen className="w-3.5 h-3.5" style={{ color: 'var(--course-accent)' }} aria-hidden="true" />
                <span>Custom Reader &amp; Shadowing</span>
              </button>
            )}
            {showCramLink && (
              <button
                type="button"
                data-testid="math-tab-cram"
                onClick={onOpenCram}
                className="text-xs font-medium text-ink-muted hover:text-ink-primary inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <Flame className="w-3.5 h-3.5 text-tone-ok" aria-hidden="true" />
                <span>1-Day Cram</span>
              </button>
            )}
            {showBankLink && (
              <button
                type="button"
                data-testid="math-tab-bank"
                onClick={onOpenBank}
                className="text-xs font-medium text-ink-muted hover:text-ink-primary inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <Database className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Practice Bank</span>
              </button>
            )}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-6 gap-4">
        {topics.map(({ module: mod, done, total, pct, isComplete, isUnlocked, unlockAfterNumber }, idx) => {
          const spanClass = SPAN_CLASS[spans[idx] ?? 2];
          const isPrimaryEntry =
            mode === 'onboarding' && mod.id === primaryContinueModuleId;

          return (
            <button
              key={mod.id}
              type="button"
              disabled={!isUnlocked}
              data-testid={
                isPrimaryEntry
                  ? 'math-module-continue-btn'
                  : `course-topic-card-${mod.id}`
              }
              onClick={() => {
                if (isUnlocked) onLaunchTopic(mod);
              }}
              className={`${spanClass} group text-left rounded-2xl border p-3.5 sm:p-4 flex flex-col justify-between gap-3.5 transition-colors ${
                isUnlocked
                  ? 'bg-surface-panel hover:bg-surface-elevated border-subtle hover:border-strong cursor-pointer'
                  : 'bg-surface-canvas/70 border-subtle cursor-not-allowed'
              }`}
            >
              <TopicSpecimenArt
                kind={mod.visualizerKind}
                moduleId={mod.id}
                variant="card"
                locked={!isUnlocked}
              />

              <div className="space-y-2.5 flex-1 flex flex-col justify-between">
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-baseline gap-2 min-w-0">
                      <span
                        className="text-xs font-mono font-semibold tabular-nums shrink-0"
                        style={{
                          color: isComplete
                            ? 'var(--tone-ok)'
                            : isUnlocked
                              ? 'var(--course-accent)'
                              : 'var(--text-muted)',
                        }}
                      >
                        {String(mod.number).padStart(2, '0')}
                      </span>
                      <span
                        className={`text-sm sm:text-[15px] font-semibold truncate ${
                          isUnlocked
                            ? 'text-ink-primary'
                            : 'text-ink-secondary'
                        }`}
                      >
                        {mod.shortTitle}
                      </span>
                    </div>

                    {isComplete ? (
                      <CheckCircle2
                        className="w-4 h-4 text-tone-ok shrink-0"
                        aria-hidden="true"
                      />
                    ) : isUnlocked ? (
                      <ArrowRight
                        className="w-3.5 h-3.5 text-ink-muted group-hover:text-ink-primary group-hover:translate-x-0.5 shrink-0 transition-all"
                        aria-hidden="true"
                      />
                    ) : (
                      <Lock
                        className="w-3.5 h-3.5 text-ink-muted shrink-0"
                        aria-hidden="true"
                      />
                    )}
                  </div>

                  <p
                    className={`text-xs truncate tabular-nums ${
                      isUnlocked
                        ? 'text-ink-secondary'
                        : 'text-ink-muted'
                    }`}
                  >
                    {isComplete
                      ? 'Completed · Ready to review'
                      : isUnlocked
                        ? done === 0
                          ? mod.number === 1
                            ? `Starts from the basics · Lesson + ${total} steps`
                            : `${mod.weekLabel ? `${mod.weekLabel} · ` : ''}Lesson + ${total} steps`
                          : `${mod.weekLabel ? `${mod.weekLabel} · ` : ''}${total} steps`
                        : `Unlock after Topic ${unlockAfterNumber ?? Math.max(1, mod.number - 1)}`}
                  </p>
                </div>

                {done > 0 && (
                  <div className="space-y-1.5 pt-1">
                    <div className="flex items-center justify-between text-[11px] font-mono text-ink-muted tabular-nums">
                      <span>
                        {done}/{total}
                      </span>
                      <span>{pct}%</span>
                    </div>
                    <div className="h-1 rounded-full bg-white/[0.06] overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${pct}%`,
                          backgroundColor: isComplete ? 'var(--tone-ok)' : 'var(--course-accent)',
                        }}
                      />
                    </div>
                  </div>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
});
