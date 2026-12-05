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
      {/* Zone 2: Clean 3-Workspace Primary Switcher (Today · Roadmap · Reference) */}
      <div className="h-10 px-2.5 border-b border-[#24272E] bg-[#14161B] flex items-center justify-between gap-2 shrink-0 min-w-0">
        <div
          role="tablist"
          aria-label="Workspace views"
          onKeyDown={(e) =>
            handleTablistKeyDown(e, WORKSPACE_GROUPS, activeGroup, onSelectWorkspaceGroup)
          }
          className="grid grid-cols-3 gap-1 flex-1 bg-[#111214] p-0.5 rounded-md border border-[#24272E] min-w-0"
        >
          <button
            type="button"
            role="tab"
            data-testid="workspace-tab-today"
            aria-selected={activeGroup === 'today'}
            tabIndex={activeGroup === 'today' ? 0 : -1}
            onClick={() => onSelectWorkspaceGroup('today')}
            className={`px-2 py-1 text-xs font-medium rounded-[4px] transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap min-w-0 focus-visible:outline-2 focus-visible:outline-[#E05A2B] ${
              activeGroup === 'today'
                ? 'bg-[#262932] text-white'
                : 'text-[#9CA3AF] hover:text-[#ECEEF2]'
            }`}
          >
            <Compass
              className={`w-3.5 h-3.5 shrink-0 ${
                activeGroup === 'today' || timerPhase !== 'idle' ? 'text-[#E05A2B]' : ''
              }`}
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
            className={`px-2 py-1 text-xs font-medium rounded-[4px] transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap min-w-0 focus-visible:outline-2 focus-visible:outline-[#E05A2B] ${
              activeGroup === 'roadmap'
                ? 'bg-[#262932] text-white'
                : 'text-[#9CA3AF] hover:text-[#ECEEF2]'
            }`}
          >
            <Layers className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Roadmap</span>
          </button>

          <button
            type="button"
            role="tab"
            data-testid="workspace-tab-reference"
            aria-selected={activeGroup === 'reference'}
            tabIndex={activeGroup === 'reference' ? 0 : -1}
            onClick={() => onSelectWorkspaceGroup('reference')}
            className={`px-2 py-1 text-xs font-medium rounded-[4px] transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap min-w-0 focus-visible:outline-2 focus-visible:outline-[#E05A2B] ${
              activeGroup === 'reference'
                ? 'bg-[#262932] text-white'
                : 'text-[#9CA3AF] hover:text-[#ECEEF2]'
            }`}
          >
            <BookMarked className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Reference</span>
          </button>
        </div>

        <button
          type="button"
          onClick={onToggleExpandPane}
          aria-pressed={isPaneExpanded}
          aria-label={isPaneExpanded ? 'Restore split view' : 'Expand learning pane'}
          title={isPaneExpanded ? 'Restore split view (Alt+Z)' : 'Expand pane (Alt+Z)'}
          className={`hidden md:inline-flex items-center gap-1 h-7 px-2 text-[11px] font-medium rounded-[4px] border transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#E05A2B] ${
            isPaneExpanded
              ? 'bg-[#282221] text-white border-[#E05A2B]/65 hover:bg-[#322826]'
              : 'bg-[#181B22] text-[#9CA3AF] border-[#262B35] hover:text-white hover:border-[#3A404F]'
          }`}
        >
          {isPaneExpanded ? (
            <>
              <Columns2 className="w-3 h-3 text-[#E05A2B] shrink-0" aria-hidden="true" />
              <span>Split View</span>
            </>
          ) : (
            <>
              <Maximize2 className="w-3 h-3 shrink-0" aria-hidden="true" />
              <span className="hidden @[440px]:inline">Expand</span>
            </>
          )}
        </button>
      </div>

      {/* Zone 3: Contextual Sub-Navigation Bar (Always concise, 1 row) */}
      <div className="px-3 py-1.5 border-b border-[#24272E] bg-[#13151A] flex items-center justify-between gap-2 shrink-0 min-w-0">
        {activeGroup === 'today' && (
          <>
            <div className="flex items-center gap-1 min-w-0">
              <button
                type="button"
                data-testid="left-tab-lesson"
                aria-pressed={paneTab === 'lesson'}
                onClick={() => onPaneTabChange('lesson')}
                className={`px-2 py-1 text-[11.5px] font-medium rounded-[4px] inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                  paneTab === 'lesson'
                    ? 'bg-[#232732] text-white border border-[#343A48]'
                    : 'text-[#9CA3AF] hover:text-[#ECEEF2] hover:bg-[#1C1F27] border border-transparent'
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
                className={`px-2 py-1 text-[11.5px] font-medium rounded-[4px] inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                  paneTab === 'plan'
                    ? 'bg-[#28201E] text-white border border-[#E05A2B]/55'
                    : 'text-[#C4CAD6] hover:text-white hover:bg-[#1C1F27] border border-transparent'
                }`}
              >
                <CalendarClock
                  className={`w-3 h-3 shrink-0 ${
                    paneTab === 'plan' || isPlanConfigured ? 'text-[#E05A2B]' : ''
                  }`}
                  aria-hidden="true"
                />
                <span>{isPlanConfigured ? 'Study Plan' : 'Set Study Plan'}</span>
              </button>
            </div>

            {paneTab === 'lesson' && (
              <div className="flex items-center gap-0.5 bg-[#191C23] border border-[#262A34] rounded-[4px] px-1 py-0.5 shrink-0">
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
                <span className="text-[11px] font-mono tabular-nums text-[#D1D5DB] whitespace-nowrap px-1">
                  {lesson.id}/{totalLessons}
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
            <div className="flex items-center gap-1 min-w-0">
              <button
                type="button"
                data-testid="left-tab-courses"
                aria-pressed={paneTab === 'courses'}
                onClick={() => onPaneTabChange('courses')}
                className={`px-2 py-1 text-[11.5px] font-medium rounded-[4px] inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                  paneTab === 'courses'
                    ? 'bg-[#232732] text-white border border-[#343A48]'
                    : 'text-[#9CA3AF] hover:text-[#ECEEF2] hover:bg-[#1C1F27] border border-transparent'
                }`}
              >
                <Layers className="w-3 h-3 shrink-0" aria-hidden="true" />
                <span>14 Lessons</span>
              </button>
              <button
                type="button"
                data-testid="left-tab-mastery"
                data-guide-target="mastery-tab"
                aria-pressed={paneTab === 'mastery'}
                onClick={() => onPaneTabChange('mastery')}
                className={`px-2 py-1 text-[11.5px] font-medium rounded-[4px] inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                  paneTab === 'mastery'
                    ? 'bg-[#232732] text-white border border-[#343A48]'
                    : 'text-[#9CA3AF] hover:text-[#ECEEF2] hover:bg-[#1C1F27] border border-transparent'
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
            <div className="flex items-center gap-1 min-w-0">
              <button
                type="button"
                data-testid="left-tab-quirk"
                aria-pressed={referenceSubTab === 'quirk'}
                onClick={() => {
                  onSelectReferenceSubTab('quirk');
                  onPaneTabChange('quirk');
                }}
                className={`px-2 py-1 text-[11.5px] font-medium rounded-[4px] inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                  referenceSubTab === 'quirk'
                    ? 'bg-[#232732] text-white border border-[#343A48]'
                    : 'text-[#9CA3AF] hover:text-[#ECEEF2] hover:bg-[#1C1F27] border border-transparent'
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
                className={`px-2 py-1 text-[11.5px] font-medium rounded-[4px] inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                  referenceSubTab === 'glossary'
                    ? 'bg-[#232732] text-white border border-[#343A48]'
                    : 'text-[#9CA3AF] hover:text-[#ECEEF2] hover:bg-[#1C1F27] border border-transparent'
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
                className={`px-2 py-1 text-[11.5px] font-medium rounded-[4px] inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                  referenceSubTab === 'reference'
                    ? 'bg-[#232732] text-white border border-[#343A48]'
                    : 'text-[#9CA3AF] hover:text-[#ECEEF2] hover:bg-[#1C1F27] border border-transparent'
                }`}
              >
                <BookOpen className="w-3 h-3 shrink-0" aria-hidden="true" />
                <span>Spec Ref</span>
              </button>
            </div>
            <span className="text-[11px] font-mono tabular-nums text-[#8B92A0] whitespace-nowrap">
              L{lesson.id}
            </span>
          </>
        )}
      </div>
    </>
  );
});
