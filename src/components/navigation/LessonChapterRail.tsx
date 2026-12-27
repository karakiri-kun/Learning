import { Check, RotateCcw } from 'lucide-react';

export interface LessonChapterRailItem<TId extends string> {
  readonly id: TId;
  readonly shortLabel: string;
}

interface LessonChapterRailProps<TId extends string> {
  ariaLabel: string;
  chapters: readonly LessonChapterRailItem<TId>[];
  activeId: TId;
  completedIds: ReadonlySet<TId>;
  testIdPrefix: string;
  onSelect: (id: TId) => void;
  onRestartLesson?: () => void;
}

/**
 * Shared horizontal chapter jump rail used by Math and Rust topic lesson stages.
 */
export function LessonChapterRail<TId extends string>({
  ariaLabel,
  chapters,
  activeId,
  completedIds,
  testIdPrefix,
  onSelect,
  onRestartLesson,
}: LessonChapterRailProps<TId>) {
  return (
    <nav
      aria-label={ariaLabel}
      role="tablist"
      className="flex items-center gap-1 overflow-x-auto pb-1.5 border-b border-subtle"
    >
      {chapters.map((ch) => {
        const isSelected = ch.id === activeId;
        const isDone = completedIds.has(ch.id);
        return (
          <button
            key={ch.id}
            type="button"
            role="tab"
            aria-selected={isSelected}
            data-testid={`${testIdPrefix}${ch.id}`}
            onClick={() => onSelect(ch.id)}
            className={`px-3 py-1 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
              isSelected
                ? 'bg-surface-elevated text-ink-primary border border-strong font-semibold'
                : 'border border-transparent text-ink-muted hover:text-ink-primary hover:bg-surface-elevated/50'
            }`}
          >
            {isDone && !isSelected && (
              <Check className="w-3 h-3 text-tone-ok shrink-0" aria-hidden="true" />
            )}
            <span>{ch.shortLabel}</span>
          </button>
        );
      })}
      {onRestartLesson && (
        <button
          type="button"
          data-testid="lesson-restart-btn"
          title="Restart lesson from Chapter 1 (keeps solved practice progress)"
          onClick={onRestartLesson}
          className="ml-auto text-xs font-medium text-ink-muted hover:text-ink-primary hover:bg-surface-elevated/50 px-2.5 py-1 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
        >
          <RotateCcw className="w-3 h-3 shrink-0" aria-hidden="true" />
          <span>Restart</span>
        </button>
      )}
    </nav>
  );
}
