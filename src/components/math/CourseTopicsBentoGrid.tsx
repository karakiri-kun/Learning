import { memo } from 'react';
import { ArrowRight, CheckCircle2, Database, Flame, Lock } from 'lucide-react';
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
}: CourseTopicsBentoGridProps) {
  const spans = resolveBentoColumnSpans(topics.length);

  return (
    <section aria-label="Course topics" className="space-y-4">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        {mode === 'onboarding' ? (
          <h1 className="text-lg sm:text-xl font-semibold tracking-tight text-[var(--text-primary)]">
            {heading}
          </h1>
        ) : (
          <h2 className="text-xs font-mono uppercase tracking-wider text-[var(--text-muted)]">
            {heading}
          </h2>
        )}

        {(showCramLink || showBankLink) && (
          <div className="flex items-center gap-4">
            {showCramLink && (
              <button
                type="button"
                data-testid="math-tab-cram"
                onClick={onOpenCram}
                className="text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <Flame className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                <span>1-Day Cram</span>
              </button>
            )}
            {showBankLink && (
              <button
                type="button"
                data-testid="math-tab-bank"
                onClick={onOpenBank}
                className="text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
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
              className={`${spanClass} group text-left rounded-xl border p-3.5 sm:p-4 flex flex-col justify-between gap-3.5 transition-colors ${
                isUnlocked
                  ? 'bg-[var(--surface-panel)]/85 hover:bg-[var(--surface-elevated)]/90 border-[var(--border-subtle)] hover:border-[var(--border-strong)] cursor-pointer'
                  : 'bg-[#0E1117] border-white/[0.06] cursor-not-allowed'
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
                            ? '#34d399'
                            : isUnlocked
                              ? 'var(--course-accent)'
                              : 'var(--text-muted)',
                        }}
                      >
                        {String(mod.number).padStart(2, '0')}
                      </span>
                      <span
                        className={`text-[14px] sm:text-[15px] font-semibold truncate ${
                          isUnlocked
                            ? 'text-[var(--text-primary)]'
                            : 'text-[var(--text-secondary)]'
                        }`}
                      >
                        {mod.shortTitle}
                      </span>
                    </div>

                    {isComplete ? (
                      <CheckCircle2
                        className="w-4 h-4 text-emerald-400 shrink-0"
                        aria-hidden="true"
                      />
                    ) : isUnlocked ? (
                      <ArrowRight
                        className="w-3.5 h-3.5 text-[var(--text-muted)] group-hover:text-[var(--text-primary)] group-hover:translate-x-0.5 shrink-0 transition-all"
                        aria-hidden="true"
                      />
                    ) : (
                      <Lock
                        className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0"
                        aria-hidden="true"
                      />
                    )}
                  </div>

                  <p
                    className={`text-xs truncate tabular-nums ${
                      isUnlocked
                        ? 'text-[var(--text-secondary)]'
                        : 'text-[var(--text-muted)]'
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
                    <div className="flex items-center justify-between text-[11px] font-mono text-[var(--text-muted)] tabular-nums">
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
                          backgroundColor: isComplete ? '#10B981' : 'var(--course-accent)',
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
