import { lazy, memo, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookMarked,
  BookOpen,
  CheckCircle2,
  MessageSquare,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react';
import { useCourseHubState } from '../context/courseHubContext';
import { useLessonPaneState } from '../context/WorkbenchContext';
import { DEFAULT_LESSONS } from '../data/curriculum';
import { getLessonTrack, getTrackBadgeLabel } from '../data/lessonRegistry';
import { getCourseDisplayLessonNumber } from '../hooks/progress/courseLessonScope';
import { computeNextBestAction } from '../utils/guideMasteryDirective';
const MasteryView = lazy(() =>
  import('./MasteryView').then((m) => ({ default: m.MasteryView }))
);
import { QuirkQAView } from './QuirkQAView';
import { CoursesTab } from './lesson/CoursesTab';
import { CurriculumUpgradeBanner } from './lesson/CurriculumUpgradeBanner';
import { GlossaryTab } from './lesson/GlossaryTab';
import { LessonGuideTab } from './lesson/LessonGuideTab';
import {
  LessonPaneWorkspaceBar,
  type ReferenceSubTab,
} from './lesson/LessonPaneWorkspaceBar';
import { SpecRefTab } from './lesson/SpecRefTab';
import type { MiniTask } from '../types/workbench';
import type { ActiveTopicMode } from '../utils/topicFocusMode';

export type LeftPaneTab = 'plan' | 'lesson' | 'courses' | 'mastery' | 'quirk';

export interface LessonPaneProps {
  topicMode?: ActiveTopicMode;
  onStartPractice?: () => void;
}

export const LessonPane = memo(function LessonPane({
  topicMode = 'problem',
  onStartPractice,
}: LessonPaneProps = {}) {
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
    onSelectLesson,
    onPrefetchLesson,
    onClearErrorCounts,
    onLoadMiniTask,
    onLoadLessonStarter,
    onLoadPracticeCode,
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
  } = useLessonPaneState();

  const { activeCourseId, activeCourse, openPlannerDrawer } = useCourseHubState();
  const nextBestAction = useMemo(
    () =>
      computeNextBestAction({
        lessons: DEFAULT_LESSONS,
        activeLessonId: lesson.id,
        completedLessons,
        completedTaskIds,
        staleTaskIds,
        errorCountsByLesson,
        masteryStats,
      }),
    [
      completedLessons,
      completedTaskIds,
      errorCountsByLesson,
      lesson.id,
      masteryStats,
      staleTaskIds,
    ]
  );
  const [referenceSubTab, setReferenceSubTab] = useState<ReferenceSubTab>('reference');
  const [justLoadedKey, setJustLoadedKey] = useState<string | null>(null);
  const loadFlashTimerRef = useRef<number | null>(null);
  const scrollBodyRef = useRef<HTMLDivElement | null>(null);

  const effectiveTab: LeftPaneTab = paneTab === 'plan' ? 'lesson' : paneTab;
  const displayLessonNumber = getCourseDisplayLessonNumber(lesson.id, activeCourseId);

  // If any legacy trigger requests the removed inline 'plan' tab, open the unified Study Plan drawer
  useEffect(() => {
    if (paneTab === 'plan') {
      openPlannerDrawer();
      onPaneTabChange('lesson');
    }
  }, [paneTab, openPlannerDrawer, onPaneTabChange]);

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
  }, [effectiveTab, referenceSubTab]);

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

  const handleOpenFullGlossary = () => {
    setReferenceSubTab('glossary');
    onPaneTabChange('quirk');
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
  const isQuirkChatVisible = effectiveTab === 'quirk' && referenceSubTab === 'quirk';

  const referenceSwitcher = (
    <div className="flex items-center justify-between gap-2 pb-3 border-b border-subtle">
      <div className="inline-flex items-center gap-1 p-0.5 rounded-md bg-white/[0.04] border border-subtle">
        {(
          [
            { id: 'reference', label: 'Spec Ref', testId: 'left-tab-reference', Icon: BookOpen },
            { id: 'glossary', label: 'Glossary', testId: 'left-tab-glossary', Icon: BookMarked },
            { id: 'quirk', label: 'Spec Q&A', testId: 'left-tab-quirk-archive', Icon: MessageSquare },
          ] as const
        ).map(({ id, label, testId, Icon }) => (
          <button
            key={id}
            type="button"
            data-testid={testId}
            aria-pressed={referenceSubTab === id}
            onClick={() => setReferenceSubTab(id)}
            className={`min-h-8 px-2.5 py-1 rounded text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
              referenceSubTab === id
                ? 'bg-white/[0.11] text-white'
                : 'text-ink-muted hover:text-ink-primary'
            }`}
          >
            <Icon className="w-3 h-3 shrink-0" aria-hidden="true" />
            <span>{label}</span>
          </button>
        ))}
      </div>
      <span className="text-xs font-mono tabular-nums text-ink-muted whitespace-nowrap">
        Topic {displayLessonNumber}
      </span>
    </div>
  );

  return (
    <section
      aria-label="Guided Session and Workspace Navigation"
      className="@container h-full flex flex-col bg-surface-panel border-r border-subtle md:border-r-0 min-w-0 overflow-hidden"
    >
      {/* Single-Row Workspace Navigation Bar (hidden in focused Lesson mode where TopicModeHeader owns navigation) */}
      {!(effectiveTab === 'lesson' && topicMode === 'lesson') && (
        <LessonPaneWorkspaceBar
          paneTab={effectiveTab}
          onPaneTabChange={onPaneTabChange}
          lesson={lesson}
          displayLessonNumber={displayLessonNumber}
          totalLessons={totalLessons}
          completedLessonsCount={completedLessons.length}
          prevLessonItem={prevLessonItem}
          nextLessonItem={nextLessonItem}
          isNextLessonUnlocked={isNextLessonUnlocked}
          onSelectLesson={onSelectLesson}
          onPrefetchLesson={onPrefetchLesson}
          isPaneExpanded={isPaneExpanded}
          onToggleExpandPane={onToggleExpandPane}
        />
      )}

      {/* Full-Height Q&A Archive inside Reference */}
      {isQuirkChatVisible && (
        <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
          <div className="px-5 sm:px-6 pt-4 shrink-0">{referenceSwitcher}</div>
          <div className="flex-1 min-h-0 overflow-hidden">
            <QuirkQAView />
          </div>
        </div>
      )}

      {/* Scrollable Body for Lesson, Roadmap, Mastery, and Reference */}
      <div
        ref={scrollBodyRef}
        className={
          isQuirkChatVisible
            ? 'hidden'
            : effectiveTab === 'lesson' && topicMode === 'lesson'
              ? 'flex-1 overflow-y-auto px-5 sm:px-6 py-2'
              : 'flex-1 overflow-y-auto px-5 sm:px-6 py-5'
        }
      >
        <div
          className={`w-full mx-auto ${
            effectiveTab === 'lesson'
              ? topicMode === 'lesson'
                ? 'max-w-4xl space-y-2'
                : 'max-w-3xl space-y-6'
              : 'max-w-5xl space-y-6'
          }`}
        >
          {upgradeReport && (effectiveTab === 'lesson' || effectiveTab === 'courses') && (
            <CurriculumUpgradeBanner
              report={upgradeReport}
              isMinimized={isUpgradeBannerMinimized}
              onToggleMinimize={onToggleMinimizeUpgradeBanner}
              onApplyRecommendation={onApplyUpgradeRecommendation}
              onDismiss={onDismissUpgradeReport}
            />
          )}

          {effectiveTab === 'lesson' && (
            <>
              {/* Calm Editorial Lesson Header */}
              {topicMode === 'lesson' ? (
                <header className="flex items-center justify-between gap-3 pb-1.5 border-b border-subtle min-w-0">
                  <div className="flex items-baseline gap-2 min-w-0">
                    <h1 className="text-[18px] sm:text-[19px] font-semibold text-ink-primary tracking-tight leading-tight truncate">
                      {lesson.title}
                    </h1>
                    <span
                      data-testid="lesson-track-badge"
                      className="hidden sm:inline text-xs font-medium shrink-0"
                      style={{ color: activeCourse.accentColor }}
                    >
                      {getTrackBadgeLabel(getLessonTrack(lesson))}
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
                      className="text-xs text-ink-muted inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                    >
                      <ShieldCheck
                        className="w-3.5 h-3.5"
                        style={{ color: activeCourse.accentColor }}
                        aria-hidden="true"
                      />
                      <span>{activeLessonGateStatus.gatePassed ? 'Gate Verified' : 'Gate Open'}</span>
                    </span>
                  )}
                </header>
              ) : (
                <header className="pb-4 border-b border-subtle">
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <div className="text-xs text-ink-muted flex items-center gap-1.5 flex-wrap">
                      <span
                        data-testid="lesson-track-badge"
                        className="font-medium"
                        style={{ color: activeCourse.accentColor }}
                      >
                        {getTrackBadgeLabel(getLessonTrack(lesson))}
                      </span>
                      <span aria-hidden="true" className="text-white/20">
                        ·
                      </span>
                      <span className="tabular-nums">
                        Topic {displayLessonNumber}/{totalLessons}
                      </span>
                      <span aria-hidden="true" className="text-white/20">
                        ·
                      </span>
                      <span className="font-mono text-xs">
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
                        className="min-h-8 text-xs font-medium text-amber-300 hover:text-amber-200 inline-flex items-center gap-1 whitespace-nowrap shrink-0"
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
                        className="text-xs text-ink-muted inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                      >
                        <ShieldCheck
                          className="w-3.5 h-3.5"
                          style={{ color: activeCourse.accentColor }}
                          aria-hidden="true"
                        />
                        <span>{activeLessonGateStatus.gatePassed ? 'Gate Verified' : 'Gate Open'}</span>
                      </span>
                    )}
                  </div>

                  <h1 className="text-[21px] sm:text-[22px] font-semibold text-ink-primary tracking-tight leading-snug">
                    {lesson.title}
                  </h1>
                  <p className="mt-1.5 text-sm leading-relaxed text-ink-secondary">
                    {lesson.summary}
                  </p>
                </header>
              )}

              <LessonGuideTab
                key={lesson.id}
                lesson={lesson}
                topicMode={topicMode}
                onStartPractice={onStartPractice}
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
                onLoadPracticeCode={onLoadPracticeCode}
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

          {effectiveTab === 'courses' && (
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

          {effectiveTab === 'mastery' && (
            <Suspense
              fallback={
                <div className="py-8 text-center text-xs font-mono text-ink-muted">
                  Loading Mastery Lab…
                </div>
              }
            >
              <MasteryView />
            </Suspense>
          )}

          {effectiveTab === 'quirk' && referenceSubTab === 'glossary' && (
            <div className="space-y-4">
              {referenceSwitcher}
              <GlossaryTab lesson={lesson} />
            </div>
          )}

          {effectiveTab === 'quirk' && referenceSubTab === 'reference' && (
            <div className="space-y-4">
              {referenceSwitcher}
              <SpecRefTab
                lesson={lesson}
                customNote={customNote}
                lessonErrorCounts={lessonErrorCounts}
                onClearErrorCounts={onClearErrorCounts}
              />
            </div>
          )}
        </div>
      </div>
    </section>
  );
});
