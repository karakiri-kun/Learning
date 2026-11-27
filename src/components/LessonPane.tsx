import { memo, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BookMarked,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Circle,
  Code2,
  Compass,
  Layers,
  MessageSquare,
  Search,
  Target,
} from 'lucide-react';
import { CORE_RUST_GLOSSARY } from '../data/curriculum';
import { normalizeRustCacheKey } from '../utils/codeCacheKey';
import {
  buildTaskConceptualNudge,
  type NextBestAction,
} from '../utils/learningCompass';
import { cleanStreamingPreview } from '../utils/sseParser';
import { handleTablistKeyDown } from '../utils/tablistKeyboard';
import { MasteryView } from './MasteryView';
import { QuirkQAView } from './QuirkQAView';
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
  codeByLesson?: Record<number, string>;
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
  codeByLesson = {},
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
}: LessonPaneProps) {
  // 2-stage progressive hint disclosure: 0 = closed, 1 = conceptual nudge, 2 = syntax hint
  const [hintStageByTaskId, setHintStageByTaskId] = useState<Record<string, 0 | 1 | 2>>({});
  const [activeSubTab, setActiveSubTab] = useState<'guide' | 'glossary' | 'reference'>('guide');
  const [selectedPieceIndex, setSelectedPieceIndex] = useState<number>(0);
  const [showInlineTerms, setShowInlineTerms] = useState<boolean>(false);
  const [glossaryQuery, setGlossaryQuery] = useState<string>('');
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

  // Reset selected syntax piece and scroll position whenever the user changes lessons
  useEffect(() => {
    setSelectedPieceIndex(0);
    setShowInlineTerms(false);
    setJustLoadedKey(null);
    if (scrollBodyRef.current) {
      scrollBodyRef.current.scrollTop = 0;
    }
  }, [lesson.id]);

  // Reset scroll position when switching between Lesson and Lessons tabs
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

  const toggleNudge = (taskId: string) => {
    const alreadyRevealedSyntax = syntaxHintUsedTaskIds.includes(taskId);
    setHintStageByTaskId((prev) => ({
      ...prev,
      [taskId]: (prev[taskId] ?? 0) === 0 ? (alreadyRevealedSyntax ? 2 : 1) : 0,
    }));
  };

  const revealSyntaxHint = (taskId: string) => {
    setHintStageByTaskId((prev) => ({ ...prev, [taskId]: 2 }));
    onSyntaxHintRevealed?.(taskId);
  };

  const normalizedQuery = glossaryQuery.trim().toLowerCase();

  const filteredLessonTerms = useMemo(() => {
    if (!normalizedQuery) return lesson.glossaryTerms;
    return lesson.glossaryTerms.filter(
      (item) =>
        item.term.toLowerCase().includes(normalizedQuery) ||
        item.plainEnglish.toLowerCase().includes(normalizedQuery)
    );
  }, [lesson.glossaryTerms, normalizedQuery]);

  const filteredCoreTerms = useMemo(() => {
    if (!normalizedQuery) return CORE_RUST_GLOSSARY;
    return CORE_RUST_GLOSSARY.filter(
      (item) =>
        item.term.toLowerCase().includes(normalizedQuery) ||
        item.plainEnglish.toLowerCase().includes(normalizedQuery)
    );
  }, [normalizedQuery]);

  const completedInLesson = lesson.miniTasks.filter((t) =>
    completedTaskIds.includes(t.id)
  ).length;

  const totalPracticeTasks = useMemo(
    () => lessons.reduce((sum, item) => sum + item.miniTasks.length, 0),
    [lessons]
  );

  const completedPracticeTasks = useMemo(
    () =>
      lessons.reduce(
        (sum, item) =>
          sum + item.miniTasks.filter((t) => completedTaskIds.includes(t.id)).length,
        0
      ),
    [lessons, completedTaskIds]
  );

  const courseProgressPct =
    lessons.length > 0 ? Math.round((completedLessons.length / lessons.length) * 100) : 0;

  const nextIncompleteLesson = useMemo(
    () => lessons.find((item) => !completedLessons.includes(item.id)) ?? null,
    [lessons, completedLessons]
  );

  const handleSelectLessonFromList = (lessonId: number) => {
    if (lessonId !== lesson.id) {
      onSelectLesson(lessonId);
    }
    onPaneTabChange('lesson');
  };

  const sortedCompilerFocus = useMemo(
    () =>
      Object.entries(lessonErrorCounts)
        .filter(([, count]) => count > 0)
        .sort((a, b) => b[1] - a[1]),
    [lessonErrorCounts]
  );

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
          <div className="space-y-5">
            {/* Course Overview Card */}
            <section
              aria-labelledby="course-overview-heading"
              className="p-3.5 rounded-md bg-[#1B1E25] border border-[#2A2E38] space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-mono text-[#E05A2B]">
                  Course Track · Rust Reference Ch. 8 &amp; 10
                </span>
                <span className="text-[11px] font-mono tabular-nums text-[#9CA3AF]">
                  {courseProgressPct}%
                </span>
              </div>

              <div>
                <h1
                  id="course-overview-heading"
                  className="text-base font-semibold text-[#F5F7FA] tracking-tight"
                >
                  Rust Types, Casts &amp; Operators
                </h1>
                <p className="mt-1 text-xs leading-relaxed text-[#9CA3AF]">
                  Master foundational Rust types, explicit `as` casts, and comparison &amp; logical operators step by step with real rustc feedback.
                </p>
              </div>

              <div className="space-y-1.5 pt-0.5">
                <div
                  role="progressbar"
                  aria-valuenow={courseProgressPct}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label="Course lesson completion"
                  className="h-1.5 w-full rounded-full bg-[#111214] border border-[#24272E] overflow-hidden"
                >
                  <div
                    className={`h-full transition-all duration-300 ${
                      courseProgressPct === 100 ? 'bg-emerald-500' : 'bg-[#E05A2B]'
                    }`}
                    style={{ width: `${courseProgressPct}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-[#8B92A0]">
                  <span>
                    {completedLessons.length}/{lessons.length} lessons completed
                  </span>
                  <span>
                    {completedPracticeTasks}/{totalPracticeTasks} practice steps
                  </span>
                </div>
              </div>
            </section>

            {/* Interactive Lesson List */}
            <nav aria-label="Course lesson list" className="space-y-2.5">
              {lessons.map((item) => {
                const isActive = item.id === lesson.id;
                const isDone = completedLessons.includes(item.id);
                const doneSteps = item.miniTasks.filter((t) =>
                  completedTaskIds.includes(t.id)
                ).length;
                const savedCode = codeByLesson[item.id];
                const isModified =
                  typeof savedCode === 'string' &&
                  normalizeRustCacheKey(savedCode) !== normalizeRustCacheKey(item.starterCode);
                const topErrorEntry = Object.entries(errorCountsByLesson[item.id] ?? {})
                  .filter(([, count]) => count > 0)
                  .sort((a, b) => b[1] - a[1])[0];

                return (
                  <div
                    key={item.id}
                    className={`rounded-md border transition-colors ${
                      isActive
                        ? 'bg-[#20242D] border-[#E05A2B]/65'
                        : 'bg-[#1A1C22] border-[#292D36] hover:bg-[#1E2129] hover:border-[#3A404F]'
                    }`}
                  >
                    <div className="flex items-start gap-1">
                      <button
                        type="button"
                        aria-current={isActive ? 'page' : undefined}
                        onClick={() => handleSelectLessonFromList(item.id)}
                        onPointerEnter={() => onPrefetchLesson?.(item.id)}
                        onFocus={() => onPrefetchLesson?.(item.id)}
                        className="flex-1 min-w-0 text-left p-3.5 pr-2 focus-visible:outline-2 focus-visible:outline-[#E05A2B] rounded-l-md"
                      >
                        <div className="flex items-center gap-2 text-[11px] font-mono mb-1 flex-wrap">
                          <span className="text-[#E05A2B] tabular-nums">
                            0{item.id}.
                          </span>
                          <span className="text-[#8B92A0] truncate">
                            Ref {item.sections.join(', ')}
                          </span>
                          {isActive && (
                            <>
                              <span aria-hidden="true" className="text-[#525866]">
                                ·
                              </span>
                              <span className="text-[#F3A683]">Current</span>
                            </>
                          )}
                          {isModified && (
                            <>
                              <span aria-hidden="true" className="text-[#525866]">
                                ·
                              </span>
                              <span className="text-sky-300/90">Edited</span>
                            </>
                          )}
                        </div>

                        <div className="text-[14px] font-semibold text-[#F3F4F6] leading-snug">
                          {item.title}
                        </div>

                        <p className="mt-1.5 text-xs leading-relaxed text-[#9CA3AF] line-clamp-2">
                          {item.summary}
                        </p>

                        <div className="mt-2.5 pt-2 border-t border-[#252933] flex items-center justify-between gap-2 text-[11px] font-mono tabular-nums">
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className={
                                doneSteps === item.miniTasks.length
                                  ? 'text-emerald-400'
                                  : 'text-[#8B92A0]'
                              }
                            >
                              {doneSteps}/{item.miniTasks.length} steps
                            </span>
                            {topErrorEntry && (
                              <span className="text-[#F3A683] truncate">
                                · {topErrorEntry[0]} ×{topErrorEntry[1]}
                              </span>
                            )}
                          </div>
                          <span className="text-[#C4C9D4] flex items-center gap-1 shrink-0">
                            <span>{isActive ? 'Open lesson' : 'Start lesson'}</span>
                            <ArrowRight className="w-3 h-3 text-[#E05A2B]" aria-hidden="true" />
                          </span>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => onToggleLessonComplete(item.id)}
                        aria-pressed={isDone}
                        aria-label={
                          isDone
                            ? `Mark Lesson ${item.id} (${item.shortLabel}) incomplete`
                            : `Mark Lesson ${item.id} (${item.shortLabel}) complete`
                        }
                        title={isDone ? 'Mark incomplete' : 'Mark complete'}
                        className="mt-3 mr-2.5 p-1.5 rounded-[4px] text-[#525866] hover:text-emerald-400 hover:bg-[#252933] transition-colors shrink-0 focus-visible:outline-2 focus-visible:outline-[#E05A2B]"
                      >
                        {isDone ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-400" aria-hidden="true" />
                        ) : (
                          <Circle className="w-4 h-4" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </nav>

            {nextIncompleteLesson && nextIncompleteLesson.id !== lesson.id ? (
              <div className="pt-2 border-t border-[#24272E]">
                <button
                  type="button"
                  onClick={() => handleSelectLessonFromList(nextIncompleteLesson.id)}
                  onPointerEnter={() => onPrefetchLesson?.(nextIncompleteLesson.id)}
                  onFocus={() => onPrefetchLesson?.(nextIncompleteLesson.id)}
                  className="w-full px-3.5 py-2.5 text-xs font-semibold text-[#F3F4F6] bg-[#20242D] hover:bg-[#2A2F3B] border border-[#323745] rounded-md transition-colors flex items-center justify-between gap-2 focus-visible:outline-2 focus-visible:outline-[#E05A2B]"
                >
                  <span>
                    Resume Lesson {nextIncompleteLesson.id}: {nextIncompleteLesson.shortLabel}
                  </span>
                  <ArrowRight className="w-4 h-4 text-[#E05A2B] shrink-0" aria-hidden="true" />
                </button>
              </div>
            ) : completedLessons.length === lessons.length ? (
              <div className="pt-2 border-t border-[#24272E]">
                <button
                  type="button"
                  onClick={() => onPaneTabChange('mastery')}
                  className="w-full px-3.5 py-2.5 text-xs font-semibold text-white bg-[#E05A2B] hover:bg-[#EB6A3D] rounded-md transition-colors flex items-center justify-between gap-2 focus-visible:outline-2 focus-visible:outline-[#F38C63]"
                >
                  <span>All {lessons.length} lessons complete — Open Mastery &amp; Sprints</span>
                  <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                </button>
              </div>
            ) : null}
          </div>
        )}

        {paneTab === 'mastery' && (
          <MasteryView
            activeLesson={lesson}
            lessons={lessons}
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
          <>
            {/* Unified "Next Best Action" Learning Compass */}
            {nextBestAction && onExecuteNextBestAction && (
              <section
                aria-label="Recommended next step"
                className="px-3 py-2.5 rounded-md bg-[#1A1D24] border border-[#2C313E] border-l-2 border-l-[#E05A2B] flex items-center justify-between gap-2.5"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-1.5 text-[11px] font-mono text-[#E05A2B]">
                    <Compass className="w-3 h-3 shrink-0" aria-hidden="true" />
                    <span className="truncate font-semibold text-[#F3F4F6]">
                      {nextBestAction.label}
                    </span>
                  </div>
                  <p className="text-[11px] leading-snug text-[#9CA3AF] truncate">
                    {nextBestAction.detail}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onExecuteNextBestAction(nextBestAction)}
                  className="tactile-surface px-2.5 py-1 text-[11px] font-semibold text-[#F3F4F6] bg-[#252932] hover:bg-[#303542] border border-[#363B47] rounded-[4px] whitespace-nowrap shrink-0 flex items-center gap-1 focus-visible:outline-2 focus-visible:outline-[#E05A2B]"
                >
                  <span>{nextBestAction.ctaLabel}</span>
                  <ArrowRight className="w-3 h-3 text-[#E05A2B]" aria-hidden="true" />
                </button>
              </section>
            )}

            {/* Stage 1: Plain-English Analogy */}
            <section
              aria-labelledby="plain-idea-heading"
              className="p-3.5 rounded-md bg-[#1B1E25] border border-[#2A2E38] space-y-1.5"
            >
              <div className="text-[11px] font-mono text-[#E05A2B]">
                01. The Big Idea (Plain English)
              </div>
              <h2 id="plain-idea-heading" className="sr-only">
                Plain English Analogy
              </h2>
              <p className="text-[13px] leading-relaxed text-[#D4D9E2]">
                {lesson.everydayAnalogy}
              </p>
            </section>

            {/* Stage 2: Interactive Line-by-Line Syntax Decoder */}
            <section aria-labelledby="syntax-decoder-heading" className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h2
                  id="syntax-decoder-heading"
                  className="text-sm font-semibold text-[#ECEEF2]"
                >
                  02. {lesson.syntaxBreakdownTitle}
                </h2>
                <button
                  type="button"
                  onClick={handleLoadStarterClick}
                  onPointerEnter={() => onPrefetchCode?.(lesson.starterCode)}
                  onFocus={() => onPrefetchCode?.(lesson.starterCode)}
                  className={`text-xs font-medium whitespace-nowrap shrink-0 flex items-center gap-1 ${
                    justLoadedKey === 'starter'
                      ? 'text-emerald-400'
                      : 'text-[#E05A2B] hover:text-[#F07347]'
                  }`}
                >
                  {justLoadedKey === 'starter' && <Check className="w-3.5 h-3.5" aria-hidden="true" />}
                  <span>{justLoadedKey === 'starter' ? 'Loaded' : 'Load Full Example'}</span>
                </button>
              </div>
              <p className="text-xs text-[#9CA3AF]">
                Click any Rust piece below to see what every symbol means in plain English:
              </p>

              <div className="flex flex-col gap-1.5">
                {lesson.syntaxBreakdown.map((piece, idx) => {
                  const isSelected = idx === selectedPieceIndex;
                  return (
                    <button
                      key={piece.code}
                      type="button"
                      aria-expanded={isSelected}
                      onClick={() => setSelectedPieceIndex(idx)}
                      className={`w-full text-left px-3 py-2 rounded-[4px] border transition-colors focus-visible:outline-2 focus-visible:outline-[#E05A2B] ${
                        isSelected
                          ? 'bg-[#20242D] border-[#E05A2B]/60 text-white'
                          : 'bg-[#131518] border-[#252932] text-[#C4C9D4] hover:border-[#343A46]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <code className="font-mono text-xs text-[#7DD3FC]">
                          {piece.code}
                        </code>
                        <span className="text-[11px] text-[#9CA3AF] shrink-0">
                          {piece.label}
                        </span>
                      </div>
                      {isSelected && (
                        <p className="mt-2 pt-2 border-t border-[#2B303C] text-[12.5px] leading-relaxed text-[#D2D7E0]">
                          {piece.meaning}
                        </p>
                      )}
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Stage 3: Key Terms in This Lesson (Inline Expandable + Link to Full Glossary) */}
            <section
              aria-labelledby="inline-terms-heading"
              className="rounded-md bg-[#1A1C22] border border-[#282C35] overflow-hidden"
            >
              <button
                type="button"
                aria-expanded={showInlineTerms}
                onClick={() => setShowInlineTerms((prev) => !prev)}
                className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left hover:bg-[#20232B] transition-colors focus-visible:outline-2 focus-visible:outline-[#E05A2B]"
              >
                <div>
                  <h2
                    id="inline-terms-heading"
                    className="text-xs font-semibold text-[#ECEEF2]"
                  >
                    03. New Terms Explained ({lesson.glossaryTerms.length})
                  </h2>
                  <p className="text-[11px] text-[#9CA3AF] mt-0.5">
                    Unfamiliar word? Click to unpack plain-English definitions.
                  </p>
                </div>
                {showInlineTerms ? (
                  <ChevronUp className="w-4 h-4 text-[#9CA3AF] shrink-0" aria-hidden="true" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-[#9CA3AF] shrink-0" aria-hidden="true" />
                )}
              </button>

              {showInlineTerms && (
                <div className="px-3.5 pb-3.5 pt-1 border-t border-[#252932] space-y-2.5">
                  {lesson.glossaryTerms.map((item) => (
                    <div key={item.term} className="space-y-0.5">
                      <div className="text-xs font-semibold text-[#F3F4F6]">
                        {item.term}
                      </div>
                      <p className="text-xs leading-relaxed text-[#B8BECB]">
                        {item.plainEnglish}
                      </p>
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={() => setActiveSubTab('glossary')}
                    className="text-xs font-medium text-[#E05A2B] hover:text-[#F07347] transition-colors pt-1"
                  >
                    Open Full Beginner Glossary (including rustc, stdout, let, mut) →
                  </button>
                </div>
              )}
            </section>

            {/* Stage 4: Progressive Guided Step-by-Step Mini Tasks */}
            <section aria-labelledby="mini-tasks-heading" className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2
                  id="mini-tasks-heading"
                  className="text-sm font-semibold text-[#ECEEF2]"
                >
                  04. Progressive Practice Tasks
                </h2>
                <span className="text-xs font-mono tabular-nums text-[#8B92A0]">
                  {completedInLesson}/{lesson.miniTasks.length} done
                </span>
              </div>

              <div className="space-y-3">
                {lesson.miniTasks.map((task) => {
                  const isDone = completedTaskIds.includes(task.id);
                  const isLoaded = activeTaskId === task.id;
                  const hintStage = hintStageByTaskId[task.id] ?? 0;
                  const taskAttempts = taskAttemptsById[task.id] ?? 0;
                  const evidence = masteryStats.taskMastery?.[task.id];
                  const conceptualNudge = buildTaskConceptualNudge(task, lesson);

                  return (
                    <div
                      key={task.id}
                      className={`p-3.5 rounded-md border transition-colors ${
                        isLoaded
                          ? 'bg-[#1D2028] border-[#E05A2B]/60'
                          : 'bg-[#1A1C22] border-[#292D36]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-xs font-mono text-[#9CA3AF] mb-0.5 flex items-center flex-wrap gap-x-1">
                            <span>Step {task.stepNumber}</span>
                            <span aria-hidden="true">·</span>
                            <span
                              className={
                                task.level === 'Warm-up'
                                  ? 'text-emerald-400'
                                  : task.level === 'Hands-on'
                                    ? 'text-[#7DD3FC]'
                                    : 'text-amber-400'
                              }
                            >
                              {task.level}
                            </span>
                            {isLoaded && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="text-[#E05A2B]">In editor</span>
                              </>
                            )}
                            {isDone && evidence && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span
                                  className={
                                    evidence.independence === 'independent'
                                      ? 'text-emerald-400'
                                      : evidence.independence === 'hint-assisted'
                                        ? 'text-sky-300'
                                        : 'text-[#8B92A0]'
                                  }
                                >
                                  {evidence.independence === 'independent'
                                    ? 'Independent'
                                    : evidence.independence === 'hint-assisted'
                                      ? 'Hint-assisted'
                                      : 'Self-marked'}
                                </span>
                              </>
                            )}
                          </div>
                          <h3 className="text-[14px] font-semibold text-[#F3F4F6]">
                            {task.title}
                          </h3>
                        </div>

                        <button
                          type="button"
                          onClick={() => onToggleTaskComplete(task.id)}
                          aria-label={
                            isDone
                              ? `Mark "${task.title}" incomplete`
                              : `Mark "${task.title}" complete`
                          }
                          aria-pressed={isDone}
                          className="p-1 text-[#9CA3AF] hover:text-emerald-400 transition-colors shrink-0 focus-visible:outline-2 focus-visible:outline-[#E05A2B] rounded"
                        >
                          {isDone ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                          ) : (
                            <Circle className="w-4 h-4" />
                          )}
                        </button>
                      </div>

                      <p className="mt-1.5 text-[13px] leading-relaxed text-[#B8BECB]">
                        {task.goal}
                      </p>

                      <div className="mt-2 text-xs text-[#8B92A0]">
                        Goal check: <span className="text-[#CBD1DC]">{task.expectedCue}</span>
                      </div>

                      <div className="mt-3 flex items-center justify-between gap-2 flex-wrap">
                        <button
                          type="button"
                          onClick={() => handleLoadTaskClick(task)}
                          onPointerEnter={() => onPrefetchCode?.(task.starterCode)}
                          onFocus={() => onPrefetchCode?.(task.starterCode)}
                          className={`tactile-surface px-3 py-1.5 text-xs font-medium rounded-[4px] border flex items-center gap-1.5 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#E05A2B] ${
                            justLoadedKey === task.id
                              ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/45'
                              : 'bg-[#252932] hover:bg-[#303542] text-[#F3F4F6] border-[#363B47]'
                          }`}
                        >
                          {justLoadedKey === task.id ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                              <span>Loaded</span>
                            </>
                          ) : (
                            <>
                              <span>Load into Editor</span>
                              <ArrowRight className="w-3.5 h-3.5 text-[#E05A2B]" aria-hidden="true" />
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => toggleNudge(task.id)}
                          aria-expanded={hintStage > 0}
                          className="text-xs text-[#9CA3AF] hover:text-[#ECEEF2] transition-colors flex items-center gap-1 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#E05A2B] rounded px-1"
                        >
                          <span>{hintStage > 0 ? 'Hide Guidance' : 'Need a Nudge?'}</span>
                          {hintStage > 0 ? (
                            <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                          ) : (
                            <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                          )}
                        </button>
                      </div>

                      {hintStage >= 1 && (
                        <div className="mt-2.5 pt-2.5 border-t border-[#2A2E38] space-y-2 text-xs leading-relaxed text-[#D0D5DF]">
                          <div>
                            <span className="font-semibold text-[#7DD3FC]">
                              Stage 1 · Conceptual Nudge:{' '}
                            </span>
                            {conceptualNudge}
                          </div>

                          {hintStage === 1 ? (
                            <div className="flex items-center justify-between gap-2 pt-1 flex-wrap">
                              {taskAttempts >= 1 ? (
                                <button
                                  type="button"
                                  onClick={() => revealSyntaxHint(task.id)}
                                  className="text-xs font-medium text-[#E05A2B] hover:text-[#F07347] transition-colors focus-visible:outline-2 focus-visible:outline-[#E05A2B] rounded"
                                >
                                  Reveal Stage 2 · Syntax Hint →
                                </button>
                              ) : (
                                <>
                                  <span className="text-[11px] font-mono text-[#8B92A0]">
                                    Run with rustc once to unlock syntax hint
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => revealSyntaxHint(task.id)}
                                    className="text-[11px] text-[#9CA3AF] hover:text-[#ECEEF2] underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-[#E05A2B] rounded"
                                  >
                                    Reveal anyway
                                  </button>
                                </>
                              )}
                            </div>
                          ) : (
                            <div className="pt-2 border-t border-[#252933]">
                              <span className="font-semibold text-[#E05A2B]">
                                Stage 2 · Syntax Hint:{' '}
                              </span>
                              {task.hint}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Compiler Mental Model */}
            <section
              aria-labelledby="mental-model-heading"
              className="p-3.5 rounded-md bg-[#1D2027] border border-[#2C303A]"
            >
              <h2
                id="mental-model-heading"
                className="text-xs font-semibold text-[#F3F4F6] mb-1.5"
              >
                Think Like rustc
              </h2>
              <p className="text-[13px] leading-relaxed text-[#C4C9D4]">
                {lesson.compilerMentalModel}
              </p>
            </section>

            {/* Step 3 -> Mastery Verification Bridge + Next Lesson Progression */}
            <div className="pt-2 border-t border-[#24272E] space-y-2">
              {onVerifyLessonMastery && (
                <button
                  type="button"
                  onClick={onVerifyLessonMastery}
                  className={`w-full px-3.5 py-2.5 text-xs font-semibold rounded-md transition-colors flex items-center justify-between gap-2 focus-visible:outline-2 focus-visible:outline-[#F38C63] ${
                    completedInLesson === lesson.miniTasks.length
                      ? 'text-white bg-[#E05A2B] hover:bg-[#EB6A3D]'
                      : 'text-[#F3F4F6] bg-[#1E222B] hover:bg-[#272C38] border border-[#323745]'
                  }`}
                >
                  <span>
                    {completedInLesson === lesson.miniTasks.length
                      ? `Verify Lesson ${lesson.id} Mastery (Predict rustc)`
                      : `Test Lesson ${lesson.id} Recall in Mastery`}
                  </span>
                  <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                </button>
              )}

              {nextLessonLabel && (
                <button
                  type="button"
                  onClick={onNextLesson}
                  className="w-full px-3.5 py-2.5 text-xs font-semibold text-[#F3F4F6] bg-[#20242D] hover:bg-[#2A2F3B] border border-[#323745] rounded-md transition-colors flex items-center justify-between gap-2 focus-visible:outline-2 focus-visible:outline-[#E05A2B]"
                >
                  <span>Continue to {nextLessonLabel}</span>
                  <ArrowRight className="w-4 h-4 text-[#E05A2B] shrink-0" aria-hidden="true" />
                </button>
              )}
            </div>
          </>
        )}

        {/* Tab 2: Beginner Glossary */}
        {paneTab === 'lesson' && activeSubTab === 'glossary' && (
          <div className="space-y-5">
            <div className="relative">
              <label htmlFor="glossary-search" className="sr-only">
                Search Rust beginner terms
              </label>
              <Search
                className="w-3.5 h-3.5 text-[#7D8594] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="glossary-search"
                type="text"
                value={glossaryQuery}
                onChange={(e) => setGlossaryQuery(e.target.value)}
                placeholder="Filter terms (e.g., mutable, u8, stdout, panic)..."
                className="w-full pl-8 pr-3 py-2 text-xs bg-[#111214] border border-[#282C35] rounded-md text-[#ECEEF2] placeholder:text-[#6B7280] focus:outline-none focus:border-[#E05A2B]"
              />
            </div>

            <section aria-labelledby="lesson-glossary-heading" className="space-y-2.5">
              <h2
                id="lesson-glossary-heading"
                className="text-xs font-semibold text-[#E05A2B]"
              >
                Lesson {lesson.id} Terms ({lesson.shortLabel})
              </h2>
              {filteredLessonTerms.length === 0 ? (
                <p className="text-xs text-[#8B92A0]">No matching terms in this lesson.</p>
              ) : (
                <dl className="space-y-2.5">
                  {filteredLessonTerms.map((item) => (
                    <div
                      key={item.term}
                      className="p-3 rounded-md bg-[#1A1C22] border border-[#282C35] space-y-1"
                    >
                      <dt className="text-xs font-semibold text-[#F3F4F6]">{item.term}</dt>
                      <dd className="text-xs leading-relaxed text-[#B8BECB]">
                        {item.plainEnglish}
                      </dd>
                      {item.example && (
                        <dd className="pt-1">
                          <code className="text-[11px] font-mono text-[#7DD3FC] bg-[#111214] px-2 py-0.5 rounded border border-[#24272E] inline-block">
                            {item.example}
                          </code>
                        </dd>
                      )}
                    </div>
                  ))}
                </dl>
              )}
            </section>

            <section
              aria-labelledby="core-glossary-heading"
              className="space-y-2.5 pt-2 border-t border-[#24272E]"
            >
              <h2
                id="core-glossary-heading"
                className="text-xs font-semibold text-[#ECEEF2]"
              >
                Essential Rust &amp; Compiler Terms (Start From Zero)
              </h2>
              {filteredCoreTerms.length === 0 ? (
                <p className="text-xs text-[#8B92A0]">No matching core terms.</p>
              ) : (
                <dl className="space-y-2.5">
                  {filteredCoreTerms.map((item) => (
                    <div
                      key={item.term}
                      className="p-3 rounded-md bg-[#1A1C22] border border-[#282C35] space-y-1"
                    >
                      <dt className="text-xs font-semibold text-[#F3F4F6]">{item.term}</dt>
                      <dd className="text-xs leading-relaxed text-[#B8BECB]">
                        {item.plainEnglish}
                      </dd>
                      {item.example && (
                        <dd className="pt-1">
                          <code className="text-[11px] font-mono text-[#7DD3FC] bg-[#111214] px-2 py-0.5 rounded border border-[#24272E] inline-block">
                            {item.example}
                          </code>
                        </dd>
                      )}
                    </div>
                  ))}
                </dl>
              )}
            </section>
          </div>
        )}

        {/* Tab 3: Exact Spec Reference Card */}
        {paneTab === 'lesson' && activeSubTab === 'reference' && (
          <div className="space-y-5">
            <section aria-labelledby="how-to-code-ref-heading">
              <h2
                id="how-to-code-ref-heading"
                className="text-sm font-semibold text-[#ECEEF2] mb-2"
              >
                Quick Coding Rules
              </h2>
              <ul className="space-y-2 text-[13px] leading-relaxed text-[#C4C9D4]">
                {lesson.howToCode.map((point, idx) => (
                  <li key={idx} className="flex items-start gap-2.5">
                    <span className="font-mono text-xs text-[#E05A2B] mt-0.5 tabular-nums shrink-0">
                      0{idx + 1}.
                    </span>
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
            </section>

            <section aria-labelledby="ref-notes-heading">
              <h2
                id="ref-notes-heading"
                className="text-sm font-semibold text-[#ECEEF2] mb-2.5"
              >
                Official Rust Reference Rules ({lesson.sections.join(', ')})
              </h2>
              <ul className="space-y-2.5 text-[13px] leading-relaxed text-[#C4C9D4]">
                {lesson.referenceNotes.map((note, idx) => (
                  <li
                    key={idx}
                    className="p-3 rounded-md bg-[#1B1E24] border border-[#282C35]"
                  >
                    {note}
                  </li>
                ))}
              </ul>
            </section>

            <section aria-labelledby="ref-table-heading">
              <h2
                id="ref-table-heading"
                className="text-sm font-semibold text-[#ECEEF2] mb-2.5"
              >
                {lesson.specTableHeading}
              </h2>
              <div className="overflow-x-auto border border-[#282C35] rounded-md">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#1B1E24] border-b border-[#282C35] text-[#9CA3AF]">
                      <th className="py-2 px-3 font-medium">Type / Syntax</th>
                      <th className="py-2 px-3 font-medium">Size / Rule</th>
                      <th className="py-2 px-3 font-medium">Validity &amp; Range</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#23262E]">
                    {lesson.specTable.map((row) => (
                      <tr key={row.item}>
                        <td className="py-2 px-3 font-mono text-[#F3F4F6] whitespace-nowrap">
                          {row.item}
                        </td>
                        <td className="py-2 px-3 text-[#C4C9D4] tabular-nums">
                          {row.specDetail}
                        </td>
                        <td className="py-2 px-3 text-[#9CA3AF] font-mono tabular-nums">
                          {row.rangeOrRule}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            {sortedCompilerFocus.length > 0 && (
              <section
                aria-labelledby="compiler-focus-heading"
                className="p-3.5 rounded-md bg-[#1B1E25] border border-[#2C313D] space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <h2
                    id="compiler-focus-heading"
                    className="text-xs font-semibold text-[#F3F4F6]"
                  >
                    Your Compiler Focus (Lesson {lesson.id})
                  </h2>
                  <button
                    type="button"
                    onClick={onClearErrorCounts}
                    className="text-[11px] font-medium text-[#9CA3AF] hover:text-[#ECEEF2] transition-colors focus-visible:outline-2 focus-visible:outline-[#E05A2B] rounded px-1"
                  >
                    Clear
                  </button>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {sortedCompilerFocus.map(([code, count]) => (
                    <span
                      key={code}
                      className="px-2 py-1 text-[11px] font-mono tabular-nums text-[#F3A683] bg-[#131518] border border-[#2E3340] rounded-[4px]"
                    >
                      {code} ×{count}
                    </span>
                  ))}
                </div>

                <p className="text-xs leading-relaxed text-[#9CA3AF]">
                  Future AI drills for Lesson {lesson.id} gently reinforce these compiler patterns.
                </p>
              </section>
            )}

            {customNote.trim() && (
              <section
                aria-labelledby="custom-note-heading"
                className="p-3.5 rounded-md bg-[#1C1F26] border border-[#2C313D]"
              >
                <h2
                  id="custom-note-heading"
                  className="text-xs font-semibold text-[#E05A2B] mb-1"
                >
                  Your Active Curriculum Note (Lesson {lesson.id})
                </h2>
                <p className="text-[13px] leading-relaxed text-[#CBD1DC]">
                  {customNote}
                </p>
              </section>
            )}
          </div>
        )}
      </div>
    </aside>
  );
});
