import { memo } from 'react';
import {
  BookMarked,
  ChevronLeft,
  ChevronRight,
  Code2,
  Columns2,
  Layers,
  Lock,
  Maximize2,
  Target,
} from 'lucide-react';
import { handleTablistKeyDown } from '../../utils/tablistKeyboard';
import type { LessonSpec } from '../../types/workbench';
import type { LeftPaneTab } from '../LessonPane';

export const PRIMARY_PANE_TABS = ['lesson', 'courses', 'mastery', 'quirk'] as const;
export type PrimaryPaneTab = (typeof PRIMARY_PANE_TABS)[number];
export type ReferenceSubTab = 'reference' | 'glossary' | 'quirk';

export interface LessonPaneWorkspaceBarProps {
  paneTab: LeftPaneTab;
  onPaneTabChange: (tab: LeftPaneTab) => void;
  lesson: LessonSpec;
  displayLessonNumber?: number;
  totalLessons: number;
  completedLessonsCount: number;
  prevLessonItem: LessonSpec | null;
  nextLessonItem: LessonSpec | null;
  isNextLessonUnlocked: boolean;
  onSelectLesson: (lessonId: number) => void;
  onPrefetchLesson?: (lessonId: number) => void;
  isPaneExpanded: boolean;
  onToggleExpandPane: () => void;
}

const TAB_ITEMS: readonly {
  id: PrimaryPaneTab;
  label: string;
  testId: string;
  guideTarget?: string;
  Icon: typeof Code2;
}[] = [
  { id: 'lesson', label: 'Lesson', testId: 'left-tab-lesson', Icon: Code2 },
  { id: 'courses', label: 'Roadmap', testId: 'left-tab-courses', Icon: Layers },
  {
    id: 'mastery',
    label: 'Mastery',
    testId: 'left-tab-mastery',
    guideTarget: 'mastery-tab',
    Icon: Target,
  },
  { id: 'quirk', label: 'Reference', testId: 'left-tab-quirk', Icon: BookMarked },
];

/**
 * Unified single-row workspace navigation bar (40px) replacing the old 2-row
 * stacked workspace + sub-nav chrome. Study Plan lives strictly in TopBar's drawer.
 */
export const LessonPaneWorkspaceBar = memo(function LessonPaneWorkspaceBar({
  paneTab,
  onPaneTabChange,
  lesson,
  displayLessonNumber = lesson.id,
  totalLessons,
  completedLessonsCount,
  prevLessonItem,
  nextLessonItem,
  isNextLessonUnlocked,
  onSelectLesson,
  onPrefetchLesson,
  isPaneExpanded,
  onToggleExpandPane,
}: LessonPaneWorkspaceBarProps) {
  const activeTab: PrimaryPaneTab =
    paneTab === 'plan' ? 'lesson' : (paneTab as PrimaryPaneTab);

  return (
    <div className="h-10 px-3 @[440px]:px-4 border-b border-white/[0.07] bg-[#11141A] flex items-center justify-between gap-2 shrink-0 min-w-0">
      <div
        role="tablist"
        aria-label="Workspace views"
        onKeyDown={(e) =>
          handleTablistKeyDown(e, PRIMARY_PANE_TABS, activeTab, onPaneTabChange)
        }
        className="flex items-center gap-3 @[440px]:gap-5 h-full min-w-0 overflow-x-auto"
      >
        {TAB_ITEMS.map(({ id, label, testId, guideTarget, Icon }) => {
          const isSelected = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              data-testid={testId}
              data-guide-target={guideTarget}
              aria-selected={isSelected}
              tabIndex={isSelected ? 0 : -1}
              onClick={() => onPaneTabChange(id)}
              style={isSelected ? { borderColor: 'var(--course-accent)' } : undefined}
              className={`h-full px-0.5 text-xs font-medium border-b-2 transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[var(--course-accent)] ${
                isSelected
                  ? 'text-white'
                  : 'border-transparent text-[#8F96A4] hover:text-[#ECEEF2]'
              }`}
            >
              <Icon
                className="w-3.5 h-3.5 shrink-0"
                style={isSelected ? { color: 'var(--course-accent)' } : undefined}
                aria-hidden="true"
              />
              <span>{label}</span>
            </button>
          );
        })}
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        {activeTab === 'lesson' && (
          <div className="hidden @[430px]:flex items-center gap-0.5 shrink-0">
            <button
              type="button"
              disabled={!prevLessonItem}
              onClick={() => prevLessonItem && onSelectLesson(prevLessonItem.id)}
              onPointerEnter={() => prevLessonItem && onPrefetchLesson?.(prevLessonItem.id)}
              onFocus={() => prevLessonItem && onPrefetchLesson?.(prevLessonItem.id)}
              aria-label={
                prevLessonItem
                  ? `Previous lesson: ${prevLessonItem.title}`
                  : 'No previous lesson'
              }
              title={prevLessonItem ? `Previous: ${prevLessonItem.shortLabel}` : 'First lesson'}
              className="p-0.5 rounded-[3px] text-[#9CA3AF] hover:text-white hover:bg-[#22252C] disabled:opacity-35 disabled:hover:bg-transparent transition-colors"
            >
              <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            <span className="text-[11px] font-mono tabular-nums text-[#C4CAD6] whitespace-nowrap px-1">
              {displayLessonNumber}/{totalLessons}
            </span>
            <button
              type="button"
              disabled={!nextLessonItem || !isNextLessonUnlocked}
              onClick={() =>
                nextLessonItem && isNextLessonUnlocked && onSelectLesson(nextLessonItem.id)
              }
              onPointerEnter={() =>
                nextLessonItem && isNextLessonUnlocked && onPrefetchLesson?.(nextLessonItem.id)
              }
              onFocus={() =>
                nextLessonItem && isNextLessonUnlocked && onPrefetchLesson?.(nextLessonItem.id)
              }
              aria-label={
                !nextLessonItem
                  ? 'No next lesson'
                  : isNextLessonUnlocked
                    ? `Next lesson: ${nextLessonItem.title}`
                    : `Locked next lesson: ${nextLessonItem.title}. Complete Lesson ${lesson.id} Mastery Gate first.`
              }
              title={
                !nextLessonItem
                  ? 'Last lesson'
                  : isNextLessonUnlocked
                    ? `Next: ${nextLessonItem.shortLabel}`
                    : `Locked — pass Lesson ${lesson.id} Mastery Gate to unlock Lesson ${nextLessonItem.id}`
              }
              className="p-0.5 rounded-[3px] text-[#9CA3AF] hover:text-white hover:bg-[#22252C] disabled:opacity-35 disabled:hover:bg-transparent transition-colors"
            >
              {nextLessonItem && !isNextLessonUnlocked ? (
                <Lock className="w-3 h-3 text-amber-400/90" aria-hidden="true" />
              ) : (
                <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
              )}
            </button>
          </div>
        )}

        {(activeTab === 'courses' || activeTab === 'mastery') && (
          <span className="hidden @[480px]:inline text-[11px] font-mono tabular-nums text-[#8B92A0] whitespace-nowrap pr-1">
            {completedLessonsCount}/{totalLessons}
          </span>
        )}

        <button
          type="button"
          onClick={onToggleExpandPane}
          aria-pressed={isPaneExpanded}
          aria-label={isPaneExpanded ? 'Restore split view' : 'Expand learning pane'}
          title={isPaneExpanded ? 'Restore split view (Alt+Z)' : 'Expand pane (Alt+Z)'}
          className={`hidden md:inline-flex items-center gap-1 h-7 px-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
            isPaneExpanded
              ? 'bg-white/[0.1] text-white'
              : 'text-[#8F96A4] hover:text-white hover:bg-white/[0.06]'
          }`}
        >
          {isPaneExpanded ? (
            <>
              <Columns2
                className="w-3.5 h-3.5 shrink-0"
                style={{ color: 'var(--course-accent)' }}
                aria-hidden="true"
              />
              <span>Split</span>
            </>
          ) : (
            <>
              <Maximize2 className="w-3 h-3 shrink-0" aria-hidden="true" />
              <span className="hidden @[500px]:inline">Expand</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
});
