import { memo } from 'react';
import { useMemo } from 'react';
import {
  BookMarked,
  ChevronLeft,
  ChevronRight,
  Code2,
  Layers,
  Lock,
  Target,
} from 'lucide-react';
import { useLanguage } from '../../hooks/useLanguage';
import type { LessonSpec } from '../../types/workbench';
import type { LeftPaneTab } from '../LessonPane';
import {
  WorkspacePaneTabBar,
  type WorkspaceTabItem,
} from '../navigation/WorkspacePaneTabBar';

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

const TAB_ITEMS: readonly WorkspaceTabItem<PrimaryPaneTab>[] = [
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
  const { t, pick } = useLanguage();
  const activeTab: PrimaryPaneTab =
    paneTab === 'plan' ? 'lesson' : (paneTab as PrimaryPaneTab);

  const tabItems = useMemo<readonly WorkspaceTabItem<PrimaryPaneTab>[]>(
    () => [
      { id: 'lesson', label: t('rust.tab.lesson'), testId: 'left-tab-lesson', Icon: Code2 },
      { id: 'courses', label: pick('Roadmap', 'Peta Belajar'), testId: 'left-tab-courses', Icon: Layers },
      {
        id: 'mastery',
        label: t('rust.tab.mastery'),
        testId: 'left-tab-mastery',
        guideTarget: 'mastery-tab',
        Icon: Target,
      },
      { id: 'quirk', label: pick('Reference', 'Referensi'), testId: 'left-tab-quirk', Icon: BookMarked },
    ],
    [pick, t]
  );

  return (
    <WorkspacePaneTabBar
      ariaLabel={pick('Workspace views', 'Tampilan ruang kerja')}
      tabs={tabItems}
      activeTab={activeTab}
      onSelectTab={onPaneTabChange}
      isPaneExpanded={isPaneExpanded}
      onToggleExpandPane={onToggleExpandPane}
      expandAriaLabel="Expand learning pane"
      rightSlot={
        <>
          {activeTab === 'lesson' && (
            <div className="flex items-center gap-0.5 shrink-0">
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
                className="min-h-8 min-w-8 p-1.5 inline-flex items-center justify-center rounded-md text-[var(--text-muted)] hover:text-white hover:bg-white/[0.06] disabled:opacity-35 disabled:hover:bg-transparent transition-colors"
              >
                <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
              <span className="hidden @[360px]:inline text-xs font-mono tabular-nums text-[var(--text-secondary)] whitespace-nowrap px-1">
                {displayLessonNumber}/{totalLessons}
              </span>
              <button
                type="button"
                disabled={!nextLessonItem}
                aria-disabled={!nextLessonItem || !isNextLessonUnlocked}
                onClick={() => {
                  if (!nextLessonItem) return;
                  if (isNextLessonUnlocked) {
                    onSelectLesson(nextLessonItem.id);
                  } else {
                    document
                      .querySelector('[data-testid="lesson-mastery-gate"]')
                      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  }
                }}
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
                      : `Locked next lesson: ${nextLessonItem.title}. Click to inspect Lesson ${lesson.id} Mastery Gate.`
                }
                title={
                  !nextLessonItem
                    ? 'Last lesson'
                    : isNextLessonUnlocked
                      ? `Next: ${nextLessonItem.shortLabel}`
                      : `Locked — click to inspect Lesson ${lesson.id} Mastery Gate`
                }
                className="min-h-8 min-w-8 p-1.5 inline-flex items-center justify-center rounded-md text-[var(--text-muted)] hover:text-white hover:bg-white/[0.06] disabled:opacity-35 disabled:hover:bg-transparent transition-colors"
              >
                {nextLessonItem && !isNextLessonUnlocked ? (
                  <Lock className="w-3.5 h-3.5 text-amber-400/90" aria-hidden="true" />
                ) : (
                  <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                )}
              </button>
            </div>
          )}

          {(activeTab === 'courses' || activeTab === 'mastery') && (
            <span className="hidden @[480px]:inline text-xs font-mono tabular-nums text-[var(--text-muted)] whitespace-nowrap pr-1">
              {completedLessonsCount}/{totalLessons}
            </span>
          )}
        </>
      }
    />
  );
});
