import { memo } from 'react';
import { ArrowRight, CheckCircle2, Lock, RotateCcw, ShieldCheck } from 'lucide-react';
import type { LessonMasteryGateStatus, LessonSpec } from '../../types/workbench';

export interface CourseTrackLessonCardProps {
  item: LessonSpec;
  displayNum: number;
  isActive: boolean;
  gateStatus?: LessonMasteryGateStatus;
  staleTaskIds: string[];
  isModified: boolean;
  lessonErrors?: Record<string, number>;
  onSelectLessonFromList: (lessonId: number) => void;
  onPrefetchLesson?: (lessonId: number) => void;
}

function formatLessonIndex(id: number): string {
  return id < 10 ? `0${id}.` : `${id}.`;
}

export const CourseTrackLessonCard = memo(function CourseTrackLessonCard({
  item,
  displayNum,
  isActive,
  gateStatus,
  staleTaskIds,
  isModified,
  lessonErrors,
  onSelectLessonFromList,
  onPrefetchLesson,
}: CourseTrackLessonCardProps) {
  const isUnlocked = gateStatus ? gateStatus.isUnlocked : displayNum === 1;
  const staleStepsInLesson = item.miniTasks.filter((t) => staleTaskIds.includes(t.id));
  const needsReverify = isUnlocked && staleStepsInLesson.length > 0;
  const isDone = isUnlocked && !needsReverify && Boolean(gateStatus?.gatePassed);
  const doneSteps = gateStatus?.verifiedTaskCount ?? 0;
  const topErrorEntry = Object.entries(lessonErrors ?? {})
    .filter(([, count]) => count > 0)
    .sort((a, b) => b[1] - a[1])[0];

  if (!isUnlocked) {
    return (
      <div
        data-testid={`course-card-${item.id}`}
        data-locked="true"
        data-reverify="false"
        className="rounded-md border border-subtle bg-surface-panel opacity-75"
      >
        <button
          type="button"
          disabled
          aria-label={`Topic ${displayNum}: ${item.title} (Locked). ${gateStatus?.unlockRequirementSummary ?? 'Complete previous topic Mastery Gate to unlock.'}`}
          className="w-full text-left p-3.5 cursor-not-allowed"
        >
          <div className="flex items-center justify-between gap-2 text-[11px] font-mono mb-1">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-[var(--text-muted)] tabular-nums">
                {formatLessonIndex(displayNum)}
              </span>
              <span className="text-[var(--text-muted)] truncate">
                {item.sections[0]?.startsWith('§')
                  ? `Ref ${item.sections.join(', ')}`
                  : item.sections.join(', ')}
              </span>
            </div>
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--text-muted)] shrink-0">
              <Lock className="w-3 h-3 text-amber-400/80 shrink-0" aria-hidden="true" />
              <span>Locked</span>
            </span>
          </div>

          <div className="text-[14px] font-semibold text-ink-muted leading-snug">{item.title}</div>

          <p className="mt-1.5 text-xs leading-relaxed text-ink-muted line-clamp-2">
            {item.summary}
          </p>

          <div className="mt-2.5 pt-2 border-t border-subtle flex items-center justify-between gap-2 text-[11px] font-mono text-amber-300/85">
            <span className="truncate">
              {gateStatus?.unlockRequirementSummary ?? 'Complete prior Mastery Gate to unlock'}
            </span>
          </div>
        </button>
      </div>
    );
  }

  return (
    <div
      data-testid={`course-card-${item.id}`}
      data-locked="false"
      data-reverify={needsReverify ? 'true' : 'false'}
      className={`rounded-md border transition-colors ${
        isActive
          ? 'bg-surface-overlay border-[var(--course-accent)]/65'
          : needsReverify
            ? 'bg-amber-950/30 border-amber-500/45 hover:bg-amber-950/45 hover:border-amber-400/60'
            : isDone
              ? 'bg-emerald-950/30 border-emerald-500/35 hover:border-emerald-400/55'
              : 'bg-surface-elevated border-subtle hover:bg-surface-overlay hover:border-strong'
      }`}
    >
      <button
        type="button"
        aria-current={isActive ? 'page' : undefined}
        onClick={() => onSelectLessonFromList(item.id)}
        onPointerEnter={() => onPrefetchLesson?.(item.id)}
        onFocus={() => onPrefetchLesson?.(item.id)}
        className="w-full min-w-0 text-left p-3.5 focus-visible:outline-2 focus-visible:outline-[var(--course-accent)] rounded-md"
      >
        <div className="flex items-center justify-between gap-2 text-[11px] font-mono mb-1">
          <div className="flex items-center gap-2 flex-wrap min-w-0">
            <span className="text-[var(--course-accent)] tabular-nums">
              {formatLessonIndex(displayNum)}
            </span>
            <span className="text-[var(--text-muted)] truncate">
              {item.sections[0]?.startsWith('§')
                ? `Ref ${item.sections.join(', ')}`
                : item.sections.join(', ')}
            </span>
            {needsReverify && (
              <span className="text-amber-300 font-semibold">
                <span aria-hidden="true" className="text-ink-muted mr-2">
                  ·
                </span>
                Re-verify
              </span>
            )}
            {isActive && (
              <span className="text-[var(--course-accent)]">
                <span aria-hidden="true" className="text-ink-muted mr-2">
                  ·
                </span>
                Current
              </span>
            )}
            {isModified && (
              <span className="text-sky-300/90">
                <span aria-hidden="true" className="text-ink-muted mr-2">
                  ·
                </span>
                Edited
              </span>
            )}
          </div>

          {needsReverify ? (
            <RotateCcw className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />
          ) : isDone ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
          ) : (
            <ShieldCheck
              className="w-4 h-4 text-[var(--course-accent)]/80 shrink-0"
              aria-hidden="true"
            />
          )}
        </div>

        <div className="text-[14px] font-semibold text-ink-primary leading-snug">{item.title}</div>

        <p className="mt-1.5 text-xs leading-relaxed text-ink-muted line-clamp-2">{item.summary}</p>

        <div className="mt-2.5 pt-2 border-t border-subtle flex items-center justify-between gap-2 text-[11px] font-mono tabular-nums">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className={
                needsReverify
                  ? 'text-amber-300'
                  : isDone
                    ? 'text-emerald-400'
                    : doneSteps === item.miniTasks.length
                      ? 'text-sky-300'
                      : 'text-[var(--text-muted)]'
              }
            >
              {doneSteps}/{item.miniTasks.length} steps
              {isDone
                ? ' · Gate passed'
                : doneSteps === item.miniTasks.length
                  ? ' · Gate pending'
                  : ''}
            </span>
            {topErrorEntry && (
              <span className="text-[var(--course-accent)] truncate">
                · {topErrorEntry[0]} ×{topErrorEntry[1]}
              </span>
            )}
          </div>
          <span className="text-ink-secondary flex items-center gap-1 shrink-0">
            <span>
              {needsReverify
                ? 'Re-verify'
                : isActive
                  ? 'Open topic'
                  : isDone
                    ? 'Review'
                    : 'Continue'}
            </span>
            <ArrowRight className="w-3 h-3 text-[var(--course-accent)]" aria-hidden="true" />
          </span>
        </div>
      </button>
    </div>
  );
});
