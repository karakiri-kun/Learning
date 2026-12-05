import { memo } from 'react';
import {
  BookMarked,
  BookOpen,
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  Code2,
  Columns2,
  Compass,
  Layers,
  Lock,
  Maximize2,
  MessageSquare,
  Target,
} from 'lucide-react';
import { handleTablistKeyDown } from '../../utils/tablistKeyboard';
import type { LessonSpec, TimerPhase } from '../../types/workbench';
import type { LeftPaneTab } from '../LessonPane';

export const WORKSPACE_GROUPS = ['today', 'roadmap', 'reference'] as const;
export type WorkspaceGroup = (typeof WORKSPACE_GROUPS)[number];
export type ReferenceSubTab = 'quirk' | 'glossary' | 'reference';

export function resolveWorkspaceGroup(tab: LeftPaneTab): WorkspaceGroup {
  if (tab === 'courses' || tab === 'mastery') return 'roadmap';
  if (tab === 'quirk') return 'reference';
  return 'today';
}

export interface LessonPaneWorkspaceBarProps {
  paneTab: LeftPaneTab;
  onPaneTabChange: (tab: LeftPaneTab) => void;
  activeGroup: WorkspaceGroup;
  onSelectWorkspaceGroup: (group: WorkspaceGroup) => void;
  referenceSubTab: ReferenceSubTab;
  onSelectReferenceSubTab: (subTab: ReferenceSubTab) => void;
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
  isPlanConfigured: boolean;
  timerPhase: TimerPhase;
}

export const LessonPaneWorkspaceBar = memo(function LessonPaneWorkspaceBar({
  paneTab,
  onPaneTabChange,
  activeGroup,
  onSelectWorkspaceGroup,
  referenceSubTab,
  onSelectReferenceSubTab,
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
  isPlanConfigured,
  timerPhase,
}: LessonPaneWorkspaceBarProps) {
  return (
    <>
      {/* Clean Underline 3-Workspace Primary Switcher (Today · Roadmap · Reference) */}
      <div className="h-10 px-4 border-b border-white/[0.07] bg-[#11141A] flex items-center justify-between gap-2 shrink-0 min-w-0">
        <div
          role="tablist"
          aria-label="Workspace views"
          onKeyDown={(e) =>
            handleTablistKeyDown(e, WORKSPACE_GROUPS, activeGroup, onSelectWorkspaceGroup)
          }
          className="flex items-center gap-5 h-full min-w-0"
        >
          <button
            type="button"
            role="tab"
            data-testid="workspace-tab-today"
            aria-selected={activeGroup === 'today'}
            tabIndex={activeGroup === 'today' ? 0 : -1}
            onClick={() => onSelectWorkspaceGroup('today')}
            style={activeGroup === 'today' ? { borderColor: 'var(--course-accent)' } : undefined}
            className={`h-full px-0.5 text-xs font-medium border-b-2 transition-colors flex items-center gap-1.5 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[var(--course-accent)] ${
              activeGroup === 'today'
                ? 'text-white'
                : 'border-transparent text-[#8F96A4] hover:text-[#ECEEF2]'
            }`}
          >
            <Compass
              className="w-3.5 h-3.5 shrink-0"
              style={
                activeGroup === 'today' || timerPhase !== 'idle'
                  ? { color: 'var(--course-accent)' }
                  : undefined
              }
              aria-hidden="true"
            />
            <span>Today</span>
          </button>

          <button
            type="button"
            role="tab"
            data-testid="workspace-tab-roadmap"
            aria-selected={activeGroup === 'roadmap'}
            tabIndex={activeGroup === 'roadmap' ? 0 : -1}
            onClick={() => onSelectWorkspaceGroup('roadmap')}
            style={activeGroup === 'roadmap' ? { borderColor: 'var(--course-accent)' } : undefined}
            className={`h-full px-0.5 text-xs font-medium border-b-2 transition-colors flex items-center gap-1.5 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[var(--course-accent)] ${
              activeGroup === 'roadmap'
                ? 'text-white'
                : 'border-transparent text-[#8F96A4] hover:text-[#ECEEF2]'
            }`}
          >
            <Layers
              className="w-3.5 h-3.5 shrink-0"
              style={activeGroup === 'roadmap' ? { color: 'var(--course-accent)' } : undefined}
              aria-hidden="true"
            />
            <span>Roadmap</span>
          </button>

          <button
            type="button"
            role="tab"
            data-testid="workspace-tab-reference"
            aria-selected={activeGroup === 'reference'}
            tabIndex={activeGroup === 'reference' ? 0 : -1}
            onClick={() => onSelectWorkspaceGroup('reference')}
            style={activeGroup === 'reference' ? { borderColor: 'var(--course-accent)' } : undefined}
            className={`h-full px-0.5 text-xs font-medium border-b-2 transition-colors flex items-center gap-1.5 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[var(--course-accent)] ${
              activeGroup === 'reference'
                ? 'text-white'
                : 'border-transparent text-[#8F96A4] hover:text-[#ECEEF2]'
            }`}
          >
            <BookMarked
              className="w-3.5 h-3.5 shrink-0"
              style={activeGroup === 'reference' ? { color: 'var(--course-accent)' } : undefined}
              aria-hidden="true"
            />
            <span>Reference</span>
          </button>
        </div>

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
              <span className="hidden @[440px]:inline">Expand</span>
            </>
          )}
        </button>
      </div>

      {/* Quiet Underline Contextual Sub-Nav */}
      <div className="h-8 px-4 border-b border-white/[0.06] bg-[#0F1217] flex items-center justify-between gap-2 shrink-0 min-w-0">
        {activeGroup === 'today' && (
          <>
            <div className="flex items-center gap-4 h-full min-w-0">
              <button
                type="button"
                data-testid="left-tab-lesson"
                aria-pressed={paneTab === 'lesson'}
                onClick={() => onPaneTabChange('lesson')}
                style={paneTab === 'lesson' ? { borderColor: 'var(--course-accent)' } : undefined}
                className={`h-full px-0.5 text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap border-b-2 transition-colors ${
                  paneTab === 'lesson'
                    ? 'text-white'
                    : 'border-transparent text-[#8F96A4] hover:text-[#ECEEF2]'
                }`}
              >
                <Code2 className="w-3 h-3 shrink-0" aria-hidden="true" />
                <span>Lesson Practice</span>
              </button>
              <button
                type="button"
                data-testid="left-tab-plan"
                data-guide-target="plan-tab"
                aria-pressed={paneTab === 'plan'}
                onClick={() => onPaneTabChange('plan')}
                style={paneTab === 'plan' ? { borderColor: 'var(--course-accent)' } : undefined}
                className={`h-full px-0.5 text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap border-b-2 transition-colors ${
                  paneTab === 'plan'
                    ? 'text-white'
                    : 'border-transparent text-[#8F96A4] hover:text-[#ECEEF2]'
                }`}
              >
                <CalendarClock
                  className="w-3 h-3 shrink-0"
                  style={
                    paneTab === 'plan' || isPlanConfigured
                      ? { color: 'var(--course-accent)' }
                      : undefined
                  }
                  aria-hidden="true"
                />
                <span>{isPlanConfigured ? 'Schedule' : 'Schedule'}</span>
              </button>
            </div>

            {paneTab === 'lesson' && (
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
          </>
        )}

        {activeGroup === 'roadmap' && (
          <>
            <div className="flex items-center gap-3 h-full min-w-0">
              <button
                type="button"
                data-testid="left-tab-courses"
                aria-pressed={paneTab === 'courses'}
                onClick={() => onPaneTabChange('courses')}
                style={paneTab === 'courses' ? { borderColor: 'var(--course-accent)' } : undefined}
                className={`h-full px-1 text-[11.5px] font-medium inline-flex items-center gap-1.5 whitespace-nowrap border-b-2 transition-colors ${
                  paneTab === 'courses'
                    ? 'text-white'
                    : 'border-transparent text-[#8F96A4] hover:text-[#ECEEF2]'
                }`}
              >
                <Layers className="w-3 h-3 shrink-0" aria-hidden="true" />
                <span>{totalLessons} Lessons</span>
              </button>
              <button
                type="button"
                data-testid="left-tab-mastery"
                data-guide-target="mastery-tab"
                aria-pressed={paneTab === 'mastery'}
                onClick={() => onPaneTabChange('mastery')}
                style={paneTab === 'mastery' ? { borderColor: 'var(--course-accent)' } : undefined}
                className={`h-full px-1 text-[11.5px] font-medium inline-flex items-center gap-1.5 whitespace-nowrap border-b-2 transition-colors ${
                  paneTab === 'mastery'
                    ? 'text-white'
                    : 'border-transparent text-[#8F96A4] hover:text-[#ECEEF2]'
                }`}
              >
                <Target className="w-3 h-3 shrink-0" aria-hidden="true" />
                <span>Mastery Checks</span>
              </button>
            </div>
            <span className="text-[11px] font-mono tabular-nums text-[#8B92A0] whitespace-nowrap">
              {completedLessonsCount}/{totalLessons} verified
            </span>
          </>
        )}

        {activeGroup === 'reference' && (
          <>
            <div className="flex items-center gap-3 h-full min-w-0">
              <button
                type="button"
                data-testid="left-tab-quirk"
                aria-pressed={referenceSubTab === 'quirk'}
                onClick={() => {
                  onSelectReferenceSubTab('quirk');
                  onPaneTabChange('quirk');
                }}
                style={referenceSubTab === 'quirk' ? { borderColor: 'var(--course-accent)' } : undefined}
                className={`h-full px-1 text-[11.5px] font-medium inline-flex items-center gap-1.5 whitespace-nowrap border-b-2 transition-colors ${
                  referenceSubTab === 'quirk'
                    ? 'text-white'
                    : 'border-transparent text-[#8F96A4] hover:text-[#ECEEF2]'
                }`}
              >
                <MessageSquare className="w-3 h-3 shrink-0" aria-hidden="true" />
                <span>Quirk Chat</span>
              </button>
              <button
                type="button"
                data-testid="left-tab-glossary"
                aria-pressed={referenceSubTab === 'glossary'}
                onClick={() => onSelectReferenceSubTab('glossary')}
                style={referenceSubTab === 'glossary' ? { borderColor: 'var(--course-accent)' } : undefined}
                className={`h-full px-1 text-[11.5px] font-medium inline-flex items-center gap-1.5 whitespace-nowrap border-b-2 transition-colors ${
                  referenceSubTab === 'glossary'
                    ? 'text-white'
                    : 'border-transparent text-[#8F96A4] hover:text-[#ECEEF2]'
                }`}
              >
                <BookMarked className="w-3 h-3 shrink-0" aria-hidden="true" />
                <span>Glossary</span>
              </button>
              <button
                type="button"
                data-testid="left-tab-reference"
                aria-pressed={referenceSubTab === 'reference'}
                onClick={() => onSelectReferenceSubTab('reference')}
                style={referenceSubTab === 'reference' ? { borderColor: 'var(--course-accent)' } : undefined}
                className={`h-full px-1 text-[11.5px] font-medium inline-flex items-center gap-1.5 whitespace-nowrap border-b-2 transition-colors ${
                  referenceSubTab === 'reference'
                    ? 'text-white'
                    : 'border-transparent text-[#8F96A4] hover:text-[#ECEEF2]'
                }`}
              >
                <BookOpen className="w-3 h-3 shrink-0" aria-hidden="true" />
                <span>Spec Ref</span>
              </button>
            </div>
            <span className="text-[11px] font-mono tabular-nums text-[#8B92A0] whitespace-nowrap">
              L{displayLessonNumber}
            </span>
          </>
        )}
      </div>
    </>
  );
});
