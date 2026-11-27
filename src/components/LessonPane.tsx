import { memo, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookMarked,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Code2,
  Layers,
  MessageSquare,
  Target,
} from 'lucide-react';
import type { NextBestAction } from '../utils/learningCompass';
import { cleanStreamingPreview } from '../utils/sseParser';
import { handleTablistKeyDown } from '../utils/tablistKeyboard';
import { MasteryView } from './MasteryView';
import { QuirkQAView } from './QuirkQAView';
import { CoursesTab } from './lesson/CoursesTab';
import { GlossaryTab } from './lesson/GlossaryTab';
import { LessonGuideTab } from './lesson/LessonGuideTab';
import { SpecRefTab } from './lesson/SpecRefTab';
import type { AskQuirkOptions } from '../hooks/useTutorCoach';
import type {
  ActiveDrillContext,
  ActiveTaskSpecContext,
  DrillConfig,
  LessonSpec,
  MasteryNavigationRequest,
  MasteryStats,
  MiniTask,
  PredictQuestion,
  QuirkQAItem,
  TutorMode,
  TutorResponse,
} from '../types/workbench';

const PANE_TABS = ['lesson', 'courses', 'mastery', 'quirk'] as const;
export type LeftPaneTab = (typeof PANE_TABS)[number];
const SUB_TABS = ['guide', 'glossary', 'reference'] as const;

interface LessonPaneProps {
  paneTab: LeftPaneTab;
  onPaneTabChange: (tab: LeftPaneTab) => void;
  lesson: LessonSpec;
  lessons: LessonSpec[];
  completedLessons: number[];
  totalLessons: number;
  nextLessonLabel: string | null;
  customNote: string;
  isLessonCompleted: boolean;
  completedTaskIds: string[];
  activeTaskId: string | null;
  modifiedLessonIds?: ReadonlySet<number>;
  errorCountsByLesson?: Record<number, Record<string, number>>;
  lessonErrorCounts?: Record<string, number>;
  onSelectLesson: (id: number) => void;
  onPrefetchLesson?: (id: number) => void;
  onClearErrorCounts: () => void;
  onToggleLessonComplete: (lessonId: number) => void;
  onToggleTaskComplete: (taskId: string) => void;
  onLoadMiniTask: (task: MiniTask) => void;
  onLoadLessonStarter: () => void;
  onPrefetchCode?: (code: string) => void;
  onNextLesson: () => void;
  onVerifyLessonMastery?: () => void;
  nextBestAction?: NextBestAction | null;
  onExecuteNextBestAction?: (action: NextBestAction) => void;
  taskAttemptsById?: Record<string, number>;
  syntaxHintUsedTaskIds?: string[];
  onSyntaxHintRevealed?: (taskId: string) => void;
  masteryNavRequest?: MasteryNavigationRequest | null;
  masteryStats: MasteryStats;
  onUpdateMasteryStats: (
    updater: MasteryStats | ((prev: MasteryStats) => MasteryStats)
  ) => void;
  drillConfig: DrillConfig;
  isTutorLoading: boolean;
  tutorLoadingMode: TutorMode | null;
  streamingText: string;
  tutorStatusText: string;
  tutorError: string | null;
  drillResponse: TutorResponse | null;
  drillCheckResult: TutorResponse | null;
  activeDrill: ActiveDrillContext | null;
  activeTaskSpec: ActiveTaskSpecContext | null;
  onDrillConfigChange: (next: DrillConfig) => void;
  onRunDrill: (
    mode: 'scratch-challenge' | 'fix-bug' | 'check-code',
    configOverride?: DrillConfig
  ) => void;
  onPrefetchSingleDrill?: (
    mode: 'scratch-challenge' | 'fix-bug',
    config?: DrillConfig
  ) => void;
  onCancelTutor?: () => void;
  onLoadDrillCode: (code: string, title: string, drillContext?: ActiveDrillContext) => void;
  onSelectActiveDrillPreview?: () => void;
  onLoadPracticeCode: (code: string, title: string) => void;
  onGeneratePredictQuiz: (
    config: DrillConfig,
    previousTitles: string[]
  ) => Promise<{ question: PredictQuestion | null; error: string | null }>;
  isQuirkLoading: boolean;
  quirkStreamingText: string;
  quirkStatusText: string;
  pendingQuirkQuestion: string;
  quirkError: string | null;
  quirkHistory: QuirkQAItem[];
  allQuirkHistory?: QuirkQAItem[];
  quirkPrefillRequest: { text: string; seq: number } | null;
  onAskQuirk: (question: string, options?: AskQuirkOptions) => void;
  onClearQuirkHistory: (scope?: 'lesson' | 'all') => void;
  onCancelQuirk?: () => void;
  onEscalateToMentor?: (prompt: string) => void;
}

export const LessonPane = memo(function LessonPane({
  paneTab,
  onPaneTabChange,
  lesson,
  lessons,
  completedLessons,
  totalLessons,
  nextLessonLabel,
  customNote,
  isLessonCompleted,
  completedTaskIds,
  activeTaskId,
  modifiedLessonIds,
  errorCountsByLesson = {},
  lessonErrorCounts = {},
  onSelectLesson,
  onPrefetchLesson,
  onClearErrorCounts,
  onToggleLessonComplete,
  onToggleTaskComplete,
  onLoadMiniTask,
  onLoadLessonStarter,
  onPrefetchCode,
  onNextLesson,
  onVerifyLessonMastery,
  nextBestAction,
  onExecuteNextBestAction,
  taskAttemptsById = {},
  syntaxHintUsedTaskIds = [],
  onSyntaxHintRevealed,
  masteryNavRequest,
  masteryStats,
  onUpdateMasteryStats,
  drillConfig,
  isTutorLoading,
  tutorLoadingMode,
  streamingText,
  tutorStatusText,
  tutorError,
  drillResponse,
  drillCheckResult,
  activeDrill,
  activeTaskSpec,
  onDrillConfigChange,
  onRunDrill,
  onPrefetchSingleDrill,
  onCancelTutor,
  onLoadDrillCode,
  onSelectActiveDrillPreview,
  onLoadPracticeCode,
  onGeneratePredictQuiz,
  isQuirkLoading,
  quirkStreamingText,
  quirkStatusText,
  pendingQuirkQuestion,
  quirkError,
  quirkHistory,
  allQuirkHistory,
  quirkPrefillRequest,
  onAskQuirk,
  onClearQuirkHistory,
  onCancelQuirk,
  onEscalateToMentor,
}: LessonPaneProps) {
  const [activeSubTab, setActiveSubTab] = useState<'guide' | 'glossary' | 'reference'>('guide');
  const [justLoadedKey, setJustLoadedKey] = useState<string | null>(null);
  const loadFlashTimerRef = useRef<number | null>(null);
  const scrollBodyRef = useRef<HTMLDivElement | null>(null);

  const liveStreamBody = useMemo(
    () => (streamingText ? cleanStreamingPreview(streamingText) : ''),
    [streamingText]
  );

  const liveQuirkStreamBody = useMemo(
    () => (quirkStreamingText ? cleanStreamingPreview(quirkStreamingText) : ''),
    [quirkStreamingText]
  );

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

  return (
    <aside
      aria-label="Guided Lesson and Course Navigation"
      className="h-full flex flex-col bg-[#16181D] border-r border-[#2A2D34] min-w-0 overflow-hidden"
    >
      {/* Top Pane Tab Bar — aligned with RustEditorPane (h-11) */}
      <div className="h-11 px-2.5 border-b border-[#24272E] bg-[#16181D] flex items-center justify-between gap-1.5 shrink-0">
        <div
          role="tablist"
          aria-label="Left pane tabs"
          onKeyDown={(e) => handleTablistKeyDown(e, PANE_TABS, paneTab, onPaneTabChange)}
          className="flex items-center gap-0.5 bg-[#111214] p-1 rounded-md border border-[#24272E] min-w-0"
        >
          <button
            type="button"
            role="tab"
            aria-selected={paneTab === 'lesson'}
            tabIndex={paneTab === 'lesson' ? 0 : -1}
            onClick={() => onPaneTabChange('lesson')}
            className={`px-2 py-1 text-xs font-medium rounded-[4px] transition-colors flex items-center gap-1 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#E05A2B] ${
              paneTab === 'lesson'
                ? 'bg-[#262932] text-white'
                : 'text-[#9CA3AF] hover:text-[#ECEEF2]'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Lesson</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={paneTab === 'courses'}
            tabIndex={paneTab === 'courses' ? 0 : -1}
            onClick={() => onPaneTabChange('courses')}
            className={`px-2 py-1 text-xs font-medium rounded-[4px] transition-colors flex items-center gap-1 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#E05A2B] ${
              paneTab === 'courses'
                ? 'bg-[#262932] text-white'
                : 'text-[#9CA3AF] hover:text-[#ECEEF2]'
            }`}
          >
            <Layers className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Lessons</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={paneTab === 'mastery'}
            tabIndex={paneTab === 'mastery' ? 0 : -1}
            onClick={() => onPaneTabChange('mastery')}
            className={`px-2 py-1 text-xs font-medium rounded-[4px] transition-colors flex items-center gap-1 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#E05A2B] ${
              paneTab === 'mastery'
                ? 'bg-[#262932] text-white'
                : 'text-[#9CA3AF] hover:text-[#ECEEF2]'
            }`}
          >
            <Target className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Mastery</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={paneTab === 'quirk'}
            tabIndex={paneTab === 'quirk' ? 0 : -1}
            onClick={() => onPaneTabChange('quirk')}
            className={`px-2 py-1 text-xs font-medium rounded-[4px] transition-colors flex items-center gap-1 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#E05A2B] ${
              paneTab === 'quirk'
                ? 'bg-[#262932] text-white'
                : 'text-[#9CA3AF] hover:text-[#ECEEF2]'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Quirks</span>
          </button>
        </div>

        {paneTab === 'lesson' ? (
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
              className="p-1 rounded-[4px] text-[#9CA3AF] hover:text-white hover:bg-[#22252C] disabled:opacity-35 disabled:hover:bg-transparent disabled:hover:text-[#9CA3AF] transition-colors focus-visible:outline-2 focus-visible:outline-[#E05A2B]"
            >
              <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            <span className="text-[11px] font-mono tabular-nums text-[#8B92A0] whitespace-nowrap px-0.5">
              {lesson.id}/{totalLessons}
            </span>
            <button
              type="button"
              disabled={!nextLessonItem}
              onClick={() => nextLessonItem && onSelectLesson(nextLessonItem.id)}
              onPointerEnter={() => nextLessonItem && onPrefetchLesson?.(nextLessonItem.id)}
              onFocus={() => nextLessonItem && onPrefetchLesson?.(nextLessonItem.id)}
              aria-label={
                nextLessonItem ? `Next lesson: ${nextLessonItem.title}` : 'No next lesson'
              }
              title={nextLessonItem ? `Next: ${nextLessonItem.shortLabel}` : 'Last lesson'}
              className="p-1 rounded-[4px] text-[#9CA3AF] hover:text-white hover:bg-[#22252C] disabled:opacity-35 disabled:hover:bg-transparent disabled:hover:text-[#9CA3AF] transition-colors focus-visible:outline-2 focus-visible:outline-[#E05A2B]"
            >
              <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        ) : (
          <span className="text-[11px] font-mono tabular-nums text-[#8B92A0] whitespace-nowrap shrink-0 hidden xl:inline">
            {completedLessons.length}/{lessons.length} done
          </span>
        )}
      </div>

      {/* Lesson Header (shown only in active Lesson view) */}
      {paneTab === 'lesson' && (
        <div className="px-5 pt-4 pb-3.5 border-b border-[#24272E] shrink-0">
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <div className="text-xs font-mono text-[#E05A2B] flex items-center gap-1.5 whitespace-nowrap">
              <span>
                Lesson {lesson.id}/{totalLessons}
              </span>
              <span aria-hidden="true" className="text-[#525866]">
                ·
              </span>
              <span>Ref {lesson.sections.join(', ')}</span>
            </div>

            <button
              type="button"
              onClick={() => onToggleLessonComplete(lesson.id)}
              aria-pressed={isLessonCompleted}
              className={`text-xs font-medium transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 px-2 py-1 rounded-[4px] focus-visible:outline-2 focus-visible:outline-[#E05A2B] ${
                isLessonCompleted
                  ? 'text-emerald-400 bg-emerald-500/10 hover:bg-emerald-500/15'
                  : 'text-[#9CA3AF] hover:text-[#ECEEF2] hover:bg-[#22252C]'
              }`}
            >
              {isLessonCompleted ? (
                <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <Circle className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>{isLessonCompleted ? 'Completed' : 'Mark Complete'}</span>
            </button>
          </div>

          <h1 className="text-lg font-semibold text-[#F5F7FA] tracking-tight leading-snug">
            {lesson.title}
          </h1>
          <p className="mt-1.5 text-[13px] leading-relaxed text-[#B4BAC6]">
            {lesson.summary}
          </p>

          {/* 3-Tab Switch: Guided Path | Glossary | Spec Ref */}
          <div
            role="tablist"
            aria-label="Lesson view mode"
            onKeyDown={(e) => handleTablistKeyDown(e, SUB_TABS, activeSubTab, setActiveSubTab)}
            className="mt-3.5 flex items-center gap-1 bg-[#111214] p-1 rounded-md border border-[#24272E] w-full"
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
      )}

      {/* Full-Height Quirk Chat Interface (when Quirks tab is active) */}
      {paneTab === 'quirk' && (
        <div className="flex-1 min-h-0 overflow-hidden">
          <QuirkQAView
            lesson={lesson}
            isQuirkLoading={isQuirkLoading}
            liveStreamBody={liveQuirkStreamBody}
            quirkStatusText={quirkStatusText}
            pendingQuirkQuestion={pendingQuirkQuestion}
            quirkError={quirkError}
            quirkHistory={quirkHistory}
            allQuirkHistory={allQuirkHistory}
            prefillRequest={quirkPrefillRequest}
            onAskQuirk={onAskQuirk}
            onClearQuirkHistory={onClearQuirkHistory}
            onCancelQuirk={onCancelQuirk}
            onEscalateToMentor={onEscalateToMentor}
          />
        </div>
      )}

      {/* Scrollable Body for Lesson, Lessons, and Mastery tabs */}
      <div
        ref={scrollBodyRef}
        className={
          paneTab === 'quirk'
            ? 'hidden'
            : 'flex-1 overflow-y-auto px-5 py-4 space-y-6'
        }
      >
        {paneTab === 'courses' && (
          <CoursesTab
            lesson={lesson}
            lessons={lessons}
            completedLessons={completedLessons}
            completedTaskIds={completedTaskIds}
            modifiedLessonIds={modifiedLessonIds}
            errorCountsByLesson={errorCountsByLesson}
            onSelectLessonFromList={handleSelectLessonFromList}
            onPrefetchLesson={onPrefetchLesson}
            onToggleLessonComplete={onToggleLessonComplete}
            onOpenMastery={() => onPaneTabChange('mastery')}
          />
        )}

        {paneTab === 'mastery' && (
          <MasteryView
            activeLesson={lesson}
            lessons={lessons}
            completedLessons={completedLessons}
            errorCountsByLesson={errorCountsByLesson}
            masteryStats={masteryStats}
            onUpdateMasteryStats={onUpdateMasteryStats}
            drillConfig={drillConfig}
            isTutorLoading={isTutorLoading}
            tutorLoadingMode={tutorLoadingMode}
            liveStreamBody={liveStreamBody}
            tutorStatusText={tutorStatusText}
            tutorError={tutorError}
            drillResponse={drillResponse}
            drillCheckResult={drillCheckResult}
            activeDrill={activeDrill}
            activeTaskSpec={activeTaskSpec}
            onDrillConfigChange={onDrillConfigChange}
            onRunDrill={onRunDrill}
            onPrefetchSingleDrill={onPrefetchSingleDrill}
            onCancelTutor={onCancelTutor}
            onLoadDrillCode={onLoadDrillCode}
            onSelectActiveDrillPreview={onSelectActiveDrillPreview}
            onLoadPracticeCode={onLoadPracticeCode}
            onGeneratePredictQuiz={onGeneratePredictQuiz}
            navigationRequest={masteryNavRequest}
          />
        )}

        {paneTab === 'lesson' && activeSubTab === 'guide' && (
          <LessonGuideTab
            key={lesson.id}
            lesson={lesson}
            completedTaskIds={completedTaskIds}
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
            onToggleTaskComplete={onToggleTaskComplete}
            onSyntaxHintRevealed={onSyntaxHintRevealed}
            onOpenFullGlossary={() => setActiveSubTab('glossary')}
            onVerifyLessonMastery={onVerifyLessonMastery}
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
    </aside>
  );
});
