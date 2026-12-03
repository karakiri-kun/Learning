import { memo, useEffect, useRef, useState } from 'react';
import {
  BookMarked,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Code2,
  Columns2,
  Compass,
  Layers,
  Lock,
  Maximize2,
  MessageSquare,
  RotateCcw,
  ShieldCheck,
  Target,
} from 'lucide-react';
import { useLessonPaneState } from '../context/WorkbenchContext';
import { getLessonTrack, getTrackBadgeLabel } from '../data/lessonRegistry';
import { handleTablistKeyDown } from '../utils/tablistKeyboard';
import { MasteryView } from './MasteryView';
import { QuirkQAView } from './QuirkQAView';
import { ProactiveSessionConductor } from './guide/ProactiveSessionConductor';
import { CoursesTab } from './lesson/CoursesTab';
import { CurriculumUpgradeBanner } from './lesson/CurriculumUpgradeBanner';
import { GlossaryTab } from './lesson/GlossaryTab';
import { LessonGuideTab } from './lesson/LessonGuideTab';
import { SpecRefTab } from './lesson/SpecRefTab';
import { StudyPlannerView } from './planner/StudyPlannerView';
import type { MiniTask } from '../types/workbench';

export type LeftPaneTab = 'plan' | 'lesson' | 'courses' | 'mastery' | 'quirk';

const WORKSPACE_GROUPS = ['today', 'roadmap', 'reference'] as const;
type WorkspaceGroup = (typeof WORKSPACE_GROUPS)[number];
type ReferenceSubTab = 'quirk' | 'glossary' | 'reference';

function resolveWorkspaceGroup(tab: LeftPaneTab): WorkspaceGroup {
  if (tab === 'courses' || tab === 'mastery') return 'roadmap';
  if (tab === 'quirk') return 'reference';
  return 'today';
}

export const LessonPane = memo(function LessonPane() {
  const {
    paneTab,
    onPaneTabChange,
    lesson,
    lessons,
    completedLessons,
    gateSnapshot,
    activeLessonGateStatus,
    totalLessons,
    nextLessonLabel,
    customNote,
    isLessonCompleted,
    completedTaskIds,
    staleTaskIds,
    activeTaskId,
    modifiedLessonIds,
    errorCountsByLesson,
    lessonErrorCounts,
    masteryStats,
    taskAttemptsById,
    syntaxHintUsedTaskIds,
    nextBestAction,
    onSelectLesson,
    onPrefetchLesson,
    onClearErrorCounts,
    onLoadMiniTask,
    onLoadLessonStarter,
    onPrefetchCode,
    onNextLesson,
    onStartLessonMasteryPredict,
    onStartLessonMasteryDrill,
    onStartSynthesisSprint,
    onStartSynthesisDrill,
    onReviewMissedQueue,
    onExecuteNextBestAction,
    onSyntaxHintRevealed,
    upgradeReport,
    isUpgradeBannerMinimized,
    onToggleMinimizeUpgradeBanner,
    onApplyUpgradeRecommendation,
    onDismissUpgradeReport,
    onOpenWhatsNewReport,
    isPaneExpanded,
    onToggleExpandPane,
    isPlanConfigured,
    timerPhase,
  } = useLessonPaneState();

  const [referenceSubTab, setReferenceSubTab] = useState<ReferenceSubTab>('quirk');
  const [justLoadedKey, setJustLoadedKey] = useState<string | null>(null);
  const loadFlashTimerRef = useRef<number | null>(null);
  const scrollBodyRef = useRef<HTMLDivElement | null>(null);

  const activeGroup = resolveWorkspaceGroup(paneTab);

  useEffect(() => {
    setJustLoadedKey(null);
    if (scrollBodyRef.current) {
      scrollBodyRef.current.scrollTop = 0;
    }
  }, [lesson.id]);

  useEffect(() => {
    if (scrollBodyRef.current) {
      scrollBodyRef.current.scrollTop = 0;
    }
  }, [paneTab, referenceSubTab]);

  useEffect(() => {
    return () => {
      if (loadFlashTimerRef.current) window.clearTimeout(loadFlashTimerRef.current);
    };
  }, []);

  const flashLoaded = (key: string) => {
    setJustLoadedKey(key);
    if (loadFlashTimerRef.current) window.clearTimeout(loadFlashTimerRef.current);
    loadFlashTimerRef.current = window.setTimeout(() => setJustLoadedKey(null), 1000);
  };

  const handleLoadStarterClick = () => {
    onLoadLessonStarter();
    flashLoaded('starter');
  };

  const handleLoadTaskClick = (task: MiniTask) => {
    onLoadMiniTask(task);
    flashLoaded(task.id);
  };

  const handleSelectLessonFromList = (lessonId: number) => {
    if (!gateSnapshot.unlockedLessonIds.includes(lessonId)) {
      return;
    }
    if (lessonId !== lesson.id) {
      onSelectLesson(lessonId);
    }
    onPaneTabChange('lesson');
  };

  const handleSelectWorkspaceGroup = (group: WorkspaceGroup) => {
    if (group === 'today') {
      if (paneTab !== 'lesson' && paneTab !== 'plan') {
        onPaneTabChange('lesson');
      }
      return;
    }
    if (group === 'roadmap') {
      if (paneTab !== 'courses' && paneTab !== 'mastery') {
        onPaneTabChange('courses');
      }
      return;
    }
    setReferenceSubTab('quirk');
    onPaneTabChange('quirk');
  };

  const handleOpenFullGlossary = () => {
    setReferenceSubTab('glossary');
    onPaneTabChange('quirk');
  };

  const activeStep =
    (activeTaskId ? lesson.miniTasks.find((t) => t.id === activeTaskId) : null) ??
    lesson.miniTasks.find((t) => staleTaskIds.includes(t.id) || !completedTaskIds.includes(t.id)) ??
    lesson.miniTasks[0] ??
    null;

  const activeLessonIndex = lessons.findIndex((item) => item.id === lesson.id);
  const prevLessonItem = activeLessonIndex > 0 ? lessons[activeLessonIndex - 1] : null;
  const nextLessonItem =
    activeLessonIndex >= 0 && activeLessonIndex < lessons.length - 1
      ? lessons[activeLessonIndex + 1]
      : null;
  const isNextLessonUnlocked = Boolean(
    nextLessonItem && gateSnapshot.unlockedLessonIds.includes(nextLessonItem.id)
  );
  const staleTasksInActiveLesson = lesson.miniTasks.filter((t) => staleTaskIds.includes(t.id));
  const lessonNeedsReverify = staleTasksInActiveLesson.length > 0;
  const isQuirkChatVisible = paneTab === 'quirk' && referenceSubTab === 'quirk';

  return (
    <aside
      aria-label="Guided Session and Workspace Navigation"
      className="@container h-full flex flex-col bg-[#16181D] border-r border-[#2A2D34] md:border-r-0 min-w-0 overflow-hidden"
    >
      {/* Zone 1: Always-Pinned Proactive Guide & Plan Conductor */}
      <ProactiveSessionConductor lesson={lesson} activeStep={activeStep} />

      {/* Zone 2: Clean 3-Workspace Primary Switcher (Today · Roadmap · Reference) */}
      <div className="h-10 px-2.5 border-b border-[#24272E] bg-[#14161B] flex items-center justify-between gap-2 shrink-0 min-w-0">
        <div
          role="tablist"
          aria-label="Workspace views"
          onKeyDown={(e) =>
            handleTablistKeyDown(e, WORKSPACE_GROUPS, activeGroup, handleSelectWorkspaceGroup)
          }
          className="grid grid-cols-3 gap-1 flex-1 bg-[#111214] p-0.5 rounded-md border border-[#24272E] min-w-0"
        >
          <button
            type="button"
            role="tab"
            data-testid="workspace-tab-today"
            aria-selected={activeGroup === 'today'}
            tabIndex={activeGroup === 'today' ? 0 : -1}
            onClick={() => handleSelectWorkspaceGroup('today')}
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
            onClick={() => handleSelectWorkspaceGroup('roadmap')}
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
            onClick={() => handleSelectWorkspaceGroup('reference')}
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
              {completedLessons.length}/{lessons.length} verified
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
                  setReferenceSubTab('quirk');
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
                onClick={() => setReferenceSubTab('glossary')}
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
                onClick={() => setReferenceSubTab('reference')}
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

      {/* Full-Height Quirk Chat Interface (when Reference > Quirk Chat is active) */}
      {isQuirkChatVisible && (
        <div className="flex-1 min-h-0 overflow-hidden">
          <QuirkQAView />
        </div>
      )}

      {/* Scrollable Body for Today (Lesson/Plan), Roadmap (Lessons/Mastery), and Reference (Glossary/Spec) */}
      <div
        ref={scrollBodyRef}
        className={isQuirkChatVisible ? 'hidden' : 'flex-1 overflow-y-auto px-4 sm:px-5 py-4'}
      >
        <div
          className={`w-full mx-auto space-y-5 ${
            paneTab === 'lesson' ? 'max-w-3xl' : 'max-w-5xl'
          }`}
        >
          {upgradeReport && (paneTab === 'lesson' || paneTab === 'courses') && (
            <CurriculumUpgradeBanner
              report={upgradeReport}
              isMinimized={isUpgradeBannerMinimized}
              onToggleMinimize={onToggleMinimizeUpgradeBanner}
              onApplyRecommendation={onApplyUpgradeRecommendation}
              onDismiss={onDismissUpgradeReport}
            />
          )}

          {paneTab === 'lesson' && (
            <>
              {/* Compact Editorial Lesson Title Header */}
              <header className="pb-3 border-b border-[#24272E]">
                <div className="flex items-center justify-between gap-2 mb-1">
                  <div className="text-xs font-mono text-[#9BA3B0] flex items-center gap-1.5 flex-wrap">
                    <span data-testid="lesson-track-badge" className="text-[#E8916E] font-medium">
                      {getTrackBadgeLabel(getLessonTrack(lesson))}
                    </span>
                    <span aria-hidden="true" className="text-[#4B5263]">
                      ·
                    </span>
                    <span>
                      Lesson {lesson.id}/{totalLessons}
                    </span>
                    <span aria-hidden="true" className="text-[#4B5263]">
                      ·
                    </span>
                    <span>
                      {lesson.sections[0]?.startsWith('§')
                        ? `Ref ${lesson.sections.join(', ')}`
                        : lesson.sections.join(', ')}
                    </span>
                  </div>

                  {lessonNeedsReverify ? (
                    <button
                      type="button"
                      data-testid="lesson-reverify-badge"
                      onClick={() => handleLoadTaskClick(staleTasksInActiveLesson[0])}
                      className="text-xs font-medium text-amber-300 hover:text-amber-200 inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                    >
                      <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Re-verify</span>
                    </button>
                  ) : isLessonCompleted ? (
                    <span
                      data-testid="lesson-verified-badge"
                      className="text-xs font-medium text-emerald-400 inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Verified</span>
                    </span>
                  ) : (
                    <span
                      data-testid="lesson-gate-status-badge"
                      className="text-xs font-mono text-[#8B92A0] inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                    >
                      <ShieldCheck className="w-3.5 h-3.5 text-[#E05A2B]" aria-hidden="true" />
                      <span>{activeLessonGateStatus.gatePassed ? 'Gate Verified' : 'Gate Open'}</span>
                    </span>
                  )}
                </div>

                <h1 className="text-base font-semibold text-[#F5F7FA] tracking-tight leading-snug">
                  {lesson.title}
                </h1>
                <p className="mt-1 text-xs leading-relaxed text-[#A8B0BF] line-clamp-2">
                  {lesson.summary}
                </p>
              </header>

              <LessonGuideTab
                key={lesson.id}
                lesson={lesson}
                gateStatus={activeLessonGateStatus}
                completedTaskIds={completedTaskIds}
                staleTaskIds={staleTaskIds}
                activeTaskId={activeTaskId}
                taskAttemptsById={taskAttemptsById}
                syntaxHintUsedTaskIds={syntaxHintUsedTaskIds}
                masteryStats={masteryStats}
                justLoadedKey={justLoadedKey}
                nextLessonLabel={nextLessonLabel}
                nextBestAction={nextBestAction}
                onExecuteNextBestAction={onExecuteNextBestAction}
                onLoadStarterClick={handleLoadStarterClick}
                onLoadTaskClick={handleLoadTaskClick}
                onPrefetchCode={onPrefetchCode}
                onSyntaxHintRevealed={onSyntaxHintRevealed}
                onOpenFullGlossary={handleOpenFullGlossary}
                onStartLessonMasteryPredict={onStartLessonMasteryPredict}
                onStartLessonMasteryDrill={onStartLessonMasteryDrill}
                onStartSynthesisSprint={onStartSynthesisSprint}
                onStartSynthesisDrill={onStartSynthesisDrill}
                onReviewMissedQueue={onReviewMissedQueue}
                onNextLesson={onNextLesson}
              />
            </>
          )}

          {paneTab === 'plan' && <StudyPlannerView />}

          {paneTab === 'courses' && (
            <CoursesTab
              lesson={lesson}
              lessons={lessons}
              completedLessons={completedLessons}
              gateSnapshot={gateSnapshot}
              completedTaskIds={completedTaskIds}
              staleTaskIds={staleTaskIds}
              modifiedLessonIds={modifiedLessonIds}
              errorCountsByLesson={errorCountsByLesson}
              onSelectLessonFromList={handleSelectLessonFromList}
              onPrefetchLesson={onPrefetchLesson}
              onOpenMastery={() => onPaneTabChange('mastery')}
              onOpenWhatsNew={onOpenWhatsNewReport}
            />
          )}

          {paneTab === 'mastery' && <MasteryView />}

          {paneTab === 'quirk' && referenceSubTab === 'glossary' && (
            <GlossaryTab lesson={lesson} />
          )}

          {paneTab === 'quirk' && referenceSubTab === 'reference' && (
            <SpecRefTab
              lesson={lesson}
              customNote={customNote}
              lessonErrorCounts={lessonErrorCounts}
              onClearErrorCounts={onClearErrorCounts}
            />
          )}
        </div>
      </div>
    </aside>
  );
});
