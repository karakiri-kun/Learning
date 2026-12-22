import { Check } from 'lucide-react';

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
}: LessonChapterRailProps<TId>) {
  return (
    <nav
      aria-label={ariaLabel}
      role="tablist"
      className="flex items-center gap-1 overflow-x-auto pb-1.5 border-b border-white/[0.07]"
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
                ? 'bg-white/[0.1] text-[var(--text-primary)] font-semibold'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-white/[0.04]'
            }`}
          >
            {isDone && !isSelected && (
              <Check className="w-3 h-3 text-emerald-400 shrink-0" aria-hidden="true" />
            )}
            <span>{ch.shortLabel}</span>
          </button>
        );
      })}
    </nav>
  );
}
