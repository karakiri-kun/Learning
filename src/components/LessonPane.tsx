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
  Layers,
  Lock,
  Maximize2,
  MessageSquare,
  Play,
  RotateCcw,
  ShieldCheck,
  Target,
  Timer,
} from 'lucide-react';
import { useLessonPaneState } from '../context/WorkbenchContext';
import { getLessonTrack, getTrackBadgeLabel } from '../data/lessonRegistry';
import { formatSecondsClock } from '../utils/studyPlannerEngine';
import { handleTablistKeyDown } from '../utils/tablistKeyboard';
import { MasteryView } from './MasteryView';
import { QuirkQAView } from './QuirkQAView';
import { CoursesTab } from './lesson/CoursesTab';
import { CurriculumUpgradeBanner } from './lesson/CurriculumUpgradeBanner';
import { GlossaryTab } from './lesson/GlossaryTab';
import { LessonGuideTab } from './lesson/LessonGuideTab';
import { SpecRefTab } from './lesson/SpecRefTab';
import { StudyPlannerView } from './planner/StudyPlannerView';
import type { MiniTask } from '../types/workbench';

const PANE_TABS = ['plan', 'lesson', 'courses', 'mastery', 'quirk'] as const;
export type LeftPaneTab = (typeof PANE_TABS)[number];
const SUB_TABS = ['guide', 'glossary', 'reference'] as const;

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
    planDailyMinutes,
    planEnforcementMode,
    todayFocusedMinutes,
    todayCompletedBlocks,
    todayTotalBlocks,
    nextTodayBlock,
    timerPhase,
    timerRemainingSeconds,
    timerIsRunning,
    onOpenPlanTab,
    onLaunchPlannedBlock,
  } = useLessonPaneState();
  const [activeSubTab, setActiveSubTab] = useState<'guide' | 'glossary' | 'reference'>('guide');
  const [justLoadedKey, setJustLoadedKey] = useState<string | null>(null);
  const loadFlashTimerRef = useRef<number | null>(null);
  const scrollBodyRef = useRef<HTMLDivElement | null>(null);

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
  }, [paneTab]);

  useEffect(() => {
    const onFocusGuide = () => {
      setActiveSubTab('guide');
      if (paneTab !== 'lesson') {
        onPaneTabChange('lesson');
      }
    };
    window.addEventListener('rbw:focus-unified-guide', onFocusGuide);
    return () => window.removeEventListener('rbw:focus-unified-guide', onFocusGuide);
  }, [onPaneTabChange, paneTab]);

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

  return (
    <aside
      aria-label="Guided Lesson and Course Navigation"
      className="@container h-full flex flex-col bg-[#16181D] border-r border-[#2A2D34] md:border-r-0 min-w-0 overflow-hidden"
    >
      {/* Row 1: Dedicated Full-Width 5-Column Mode Switcher (Zero horizontal scroll, Plan elevated first) */}
      <div className="h-11 px-2.5 border-b border-[#24272E] bg-[#16181D] flex items-center shrink-0 min-w-0">
        <div
          role="tablist"
          aria-label="Left pane tabs"
          onKeyDown={(e) => handleTablistKeyDown(e, PANE_TABS, paneTab, onPaneTabChange)}
          className="grid grid-cols-5 gap-1 w-full bg-[#111214] p-1 rounded-md border border-[#24272E] min-w-0"
        >
          <button
            type="button"
            role="tab"
            data-testid="left-tab-plan" data-guide-target="plan-tab"
            aria-selected={paneTab === 'plan'}
            tabIndex={paneTab === 'plan' ? 0 : -1}
            onClick={() => onPaneTabChange('plan')}
            className={`px-1.5 py-1 text-xs font-medium rounded-[4px] transition-colors flex items-center justify-center gap-1 whitespace-nowrap min-w-0 focus-visible:outline-2 focus-visible:outline-[#E05A2B] ${
              paneTab === 'plan'
                ? 'bg-[#28201E] text-white border border-[#E05A2B]/55'
                : 'text-[#D1D5DB] hover:text-white'
            }`}
          >
            <CalendarClock
              className={`hidden @[380px]:inline w-3.5 h-3.5 shrink-0 ${
                paneTab === 'plan' || isPlanConfigured ? 'text-[#E05A2B]' : ''
              }`}
              aria-hidden="true"
            />
            <span>Plan</span>
            {timerPhase !== 'idle' && (
              <span
                aria-hidden="true"
                className="w-1.5 h-1.5 rounded-full bg-[#E05A2B] shrink-0"
              />
            )}
          </button>

          <button
            type="button"
            role="tab"
            data-testid="left-tab-lesson"
            aria-selected={paneTab === 'lesson'}
            tabIndex={paneTab === 'lesson' ? 0 : -1}
            onClick={() => onPaneTabChange('lesson')}
            className={`px-1.5 py-1 text-xs font-medium rounded-[4px] transition-colors flex items-center justify-center gap-1 whitespace-nowrap min-w-0 focus-visible:outline-2 focus-visible:outline-[#E05A2B] ${
              paneTab === 'lesson'
                ? 'bg-[#262932] text-white'
                : 'text-[#9CA3AF] hover:text-[#ECEEF2]'
            }`}
          >
            <BookOpen className="hidden @[380px]:inline w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Lesson</span>
          </button>

          <button
            type="button"
            role="tab"
            data-testid="left-tab-courses"
            aria-selected={paneTab === 'courses'}
            tabIndex={paneTab === 'courses' ? 0 : -1}
            onClick={() => onPaneTabChange('courses')}
            className={`px-1.5 py-1 text-xs font-medium rounded-[4px] transition-colors flex items-center justify-center gap-1 whitespace-nowrap min-w-0 focus-visible:outline-2 focus-visible:outline-[#E05A2B] ${
              paneTab === 'courses'
                ? 'bg-[#262932] text-white'
                : 'text-[#9CA3AF] hover:text-[#ECEEF2]'
            }`}
          >
            <Layers className="hidden @[380px]:inline w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Lessons</span>
          </button>

          <button
            type="button"
            role="tab"
            data-testid="left-tab-mastery" data-guide-target="mastery-tab"
            aria-selected={paneTab === 'mastery'}
            tabIndex={paneTab === 'mastery' ? 0 : -1}
            onClick={() => onPaneTabChange('mastery')}
            className={`px-1.5 py-1 text-xs font-medium rounded-[4px] transition-colors flex items-center justify-center gap-1 whitespace-nowrap min-w-0 focus-visible:outline-2 focus-visible:outline-[#E05A2B] ${
              paneTab === 'mastery'
                ? 'bg-[#262932] text-white'
                : 'text-[#9CA3AF] hover:text-[#ECEEF2]'
            }`}
          >
            <Target className="hidden @[380px]:inline w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Mastery</span>
          </button>

          <button
            type="button"
            role="tab"
            data-testid="left-tab-quirk"
            aria-selected={paneTab === 'quirk'}
            tabIndex={paneTab === 'quirk' ? 0 : -1}
            onClick={() => onPaneTabChange('quirk')}
            className={`px-1.5 py-1 text-xs font-medium rounded-[4px] transition-colors flex items-center justify-center gap-1 whitespace-nowrap min-w-0 focus-visible:outline-2 focus-visible:outline-[#E05A2B] ${
              paneTab === 'quirk'
                ? 'bg-[#262932] text-white'
                : 'text-[#9CA3AF] hover:text-[#ECEEF2]'
            }`}
          >
            <MessageSquare className="hidden @[380px]:inline w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Quirks</span>
          </button>
        </div>
      </div>

      {/* Row 2: Contextual Status, Study Mission Strip & Pane Expand Bar */}
      <div className="px-3 py-1.5 border-b border-[#24272E] bg-[#13151A] flex items-center justify-between gap-2 shrink-0 min-w-0">
        {paneTab === 'lesson' ? (
          <div className="flex items-center gap-1.5 min-w-0">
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
                className="p-0.5 rounded-[3px] text-[#9CA3AF] hover:text-white hover:bg-[#22252C] disabled:opacity-35 disabled:hover:bg-transparent disabled:hover:text-[#9CA3AF] transition-colors focus-visible:outline-2 focus-visible:outline-[#E05A2B]"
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
                className="p-0.5 rounded-[3px] text-[#9CA3AF] hover:text-white hover:bg-[#22252C] disabled:opacity-35 disabled:hover:bg-transparent disabled:hover:text-[#9CA3AF] transition-colors focus-visible:outline-2 focus-visible:outline-[#E05A2B]"
              >
                {nextLessonItem && !isNextLessonUnlocked ? (
                  <Lock className="w-3 h-3 text-amber-400/90" aria-hidden="true" />
                ) : (
                  <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                )}
              </button>
            </div>

            {timerPhase !== 'idle' ? (
              <button
                type="button"
                onClick={onOpenPlanTab}
                className="px-2 py-0.5 rounded-[4px] bg-[#281E1A] border border-[#E05A2B]/55 text-[11px] font-mono tabular-nums text-[#F8D0C0] flex items-center gap-1 whitespace-nowrap truncate"
              >
                {planEnforcementMode === 'strict' && timerPhase === 'focus' && timerIsRunning ? (
                  <Lock className="w-3 h-3 text-[#E05A2B] shrink-0" aria-hidden="true" />
                ) : (
                  <Timer className="w-3 h-3 text-[#E05A2B] shrink-0" aria-hidden="true" />
                )}
                <span>{formatSecondsClock(timerRemainingSeconds)}</span>
              </button>
            ) : isPlanConfigured && nextTodayBlock ? (
              <button
                type="button"
                onClick={() => onLaunchPlannedBlock(nextTodayBlock)}
                title={`Launch today's scheduled block: ${nextTodayBlock.title}`}
                className="px-2 py-0.5 rounded-[4px] bg-[#1D2028] hover:bg-[#282C37] border border-[#2E3442] text-[11px] text-[#D1D5DB] hover:text-white flex items-center gap-1.5 min-w-0 truncate transition-colors"
              >
                <Play className="w-2.5 h-2.5 text-[#E05A2B] fill-current shrink-0" aria-hidden="true" />
                <span className="truncate">
                  Next: {nextTodayBlock.title} ({nextTodayBlock.durationMinutes}m)
                </span>
              </button>
            ) : (
              <span className="text-[11px] font-mono tabular-nums text-[#8B92A0] truncate">
                {completedTaskIds.filter((id) => lesson.miniTasks.some((t) => t.id === id)).length}/
                {lesson.miniTasks.length} steps ·{' '}
                {activeLessonGateStatus.gatePassed ? 'Gate verified' : 'Gate open'}
              </span>
            )}
          </div>
        ) : (
          <div className="flex items-center gap-2 text-[11px] font-mono tabular-nums text-[#9CA3AF] min-w-0 truncate">
            <span className="whitespace-nowrap">
              {completedLessons.length}/{lessons.length} verified
            </span>
            <span aria-hidden="true" className="text-[#4B5262]">
              ·
            </span>
            {isPlanConfigured ? (
              <span className="text-[#D1D5DB] truncate">
                {planDailyMinutes === 120 && planEnforcementMode === 'strict'
                  ? 'Fast-Track Autopilot'
                  : 'Custom Schedule'}{' '}
                · Today {todayCompletedBlocks}/{todayTotalBlocks} blocks ({todayFocusedMinutes}/
                {planDailyMinutes}m)
              </span>
            ) : (
              <span className="text-[#8B92A0] truncate">
                No schedule yet — compare Fast-Track vs. Custom below
              </span>
            )}
          </div>
        )}

        <button
          type="button"
          onClick={onToggleExpandPane}
          aria-pressed={isPaneExpanded}
          aria-label={isPaneExpanded ? 'Restore split view' : 'Expand learning pane'}
          title={isPaneExpanded ? 'Restore split view (Alt+Z)' : 'Expand pane (Alt+Z)'}
          className={`hidden md:inline-flex items-center gap-1 h-6 px-2 text-[11px] font-medium rounded-[4px] border transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#E05A2B] ${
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

      {/* Lesson Header (shown only in active Lesson view) */}
      {paneTab === 'lesson' && (
        <div className="px-5 pt-4 pb-3.5 border-b border-[#24272E] shrink-0">
          <div className="w-full max-w-3xl mx-auto">
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <div className="text-xs font-mono text-[#E05A2B] flex items-center gap-1.5 flex-wrap">
              <span
                data-testid="lesson-track-badge"
                className={`text-[10.5px] font-mono font-semibold px-1.5 py-0.5 rounded border whitespace-nowrap ${
                  getLessonTrack(lesson) === 'ieee-754'
                    ? 'bg-sky-500/15 text-sky-300 border-sky-500/30'
                    : getLessonTrack(lesson) === 'expressions-bits'
                      ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                      : 'bg-[#E05A2B]/15 text-[#F38C63] border-[#E05A2B]/30'
                }`}
              >
                {getTrackBadgeLabel(getLessonTrack(lesson))}
              </span>
              <span aria-hidden="true" className="text-[#525866]">
                ·
              </span>
              <span>
                Lesson {lesson.id}/{totalLessons}
              </span>
              <span aria-hidden="true" className="text-[#525866]">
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
                onClick={() => {
                  setActiveSubTab('guide');
                  handleLoadTaskClick(staleTasksInActiveLesson[0]);
                }}
                title={`Lesson ${lesson.id} has updated requirements — compile Step ${staleTasksInActiveLesson[0].stepNumber} with rustc`}
                className="text-xs font-semibold text-amber-300 bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 px-2 py-1 rounded-[4px] focus-visible:outline-2 focus-visible:outline-[#E05A2B]"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Re-verify</span>
              </button>
            ) : isLessonCompleted ? (
              <span
                data-testid="lesson-verified-badge"
                className="text-xs font-semibold text-emerald-400 bg-emerald-500/10 border border-emerald-500/30 flex items-center gap-1.5 whitespace-nowrap shrink-0 px-2 py-1 rounded-[4px]"
              >
                <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Verified</span>
              </span>
            ) : (
              <span
                data-testid="lesson-gate-status-badge"
                title="Complete Guided Steps, Lesson Deep Mastery, and Combined Synthesis to verify this lesson"
                className="text-xs font-mono text-[#9CA3AF] bg-[#1D2028] border border-[#2C313E] flex items-center gap-1.5 whitespace-nowrap shrink-0 px-2 py-1 rounded-[4px]"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-[#E05A2B]" aria-hidden="true" />
                <span>Gate Open</span>
              </span>
            )}
          </div>

          <h1 className="text-base font-semibold text-[#F5F7FA] tracking-tight leading-snug">
            {lesson.title}
          </h1>
          <p className="mt-1 text-xs leading-relaxed text-[#B4BAC6] line-clamp-2">
            {lesson.summary}
          </p>

          {/* 3-Tab Switch: Guided Path | Glossary | Spec Ref */}
          <div
            role="tablist"
            aria-label="Lesson view mode"
            onKeyDown={(e) => handleTablistKeyDown(e, SUB_TABS, activeSubTab, setActiveSubTab)}
            className="mt-2.5 flex items-center gap-1 bg-[#111214] p-1 rounded-md border border-[#24272E] w-full"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeSubTab === 'guide'}
              tabIndex={activeSubTab === 'guide' ? 0 : -1}
              onClick={() => setActiveSubTab('guide')}
              className={`flex-1 px-2.5 py-1.5 text-xs font-medium rounded-[4px] transition-colors whitespace-nowrap shrink-0 flex items-center justify-center gap-1.5 focus-visible:outline-2 focus-visible:outline-[#E05A2B] ${
                activeSubTab === 'guide'
                  ? 'bg-[#262932] text-white'
                  : 'text-[#9CA3AF] hover:text-[#ECEEF2]'
              }`}
            >
              <Code2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Guided Path</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeSubTab === 'glossary'}
              tabIndex={activeSubTab === 'glossary' ? 0 : -1}
              onClick={() => setActiveSubTab('glossary')}
              className={`flex-1 px-2.5 py-1.5 text-xs font-medium rounded-[4px] transition-colors whitespace-nowrap shrink-0 flex items-center justify-center gap-1.5 focus-visible:outline-2 focus-visible:outline-[#E05A2B] ${
                activeSubTab === 'glossary'
                  ? 'bg-[#262932] text-white'
                  : 'text-[#9CA3AF] hover:text-[#ECEEF2]'
              }`}
            >
              <BookMarked className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Glossary</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeSubTab === 'reference'}
              tabIndex={activeSubTab === 'reference' ? 0 : -1}
              onClick={() => setActiveSubTab('reference')}
              className={`flex-1 px-2.5 py-1.5 text-xs font-medium rounded-[4px] transition-colors whitespace-nowrap shrink-0 flex items-center justify-center gap-1.5 focus-visible:outline-2 focus-visible:outline-[#E05A2B] ${
                activeSubTab === 'reference'
                  ? 'bg-[#262932] text-white'
                  : 'text-[#9CA3AF] hover:text-[#ECEEF2]'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Spec Ref</span>
            </button>
          </div>
          </div>
        </div>
      )}

      {/* Full-Height Quirk Chat Interface (when Quirks tab is active) */}
      {paneTab === 'quirk' && (
        <div className="flex-1 min-h-0 overflow-hidden">
          <QuirkQAView />
        </div>
      )}

      {/* Scrollable Body for Plan, Lesson, Lessons, and Mastery tabs */}
      <div
        ref={scrollBodyRef}
        className={
          paneTab === 'quirk'
            ? 'hidden'
            : 'flex-1 overflow-y-auto px-5 py-4'
        }
      >
        <div
          className={`w-full mx-auto space-y-6 ${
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

          {paneTab === 'plan' && <StudyPlannerView />}

          {paneTab === 'lesson' && activeSubTab === 'guide' && (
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
              onOpenFullGlossary={() => setActiveSubTab('glossary')}
              onStartLessonMasteryPredict={onStartLessonMasteryPredict}
              onStartLessonMasteryDrill={onStartLessonMasteryDrill}
              onStartSynthesisSprint={onStartSynthesisSprint}
              onStartSynthesisDrill={onStartSynthesisDrill}
              onReviewMissedQueue={onReviewMissedQueue}
              onNextLesson={onNextLesson}
            />
          )}

          {paneTab === 'lesson' && activeSubTab === 'glossary' && (
            <GlossaryTab lesson={lesson} />
          )}

          {paneTab === 'lesson' && activeSubTab === 'reference' && (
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
