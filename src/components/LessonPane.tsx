import { memo, useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react';
import { useCourseHubState } from '../context/courseHubContext';
import { useLessonPaneState } from '../context/WorkbenchContext';
import { getLessonTrack, getTrackBadgeLabel } from '../data/lessonRegistry';
import { getCourseDisplayLessonNumber } from '../hooks/progress/courseLessonScope';
import { MasteryView } from './MasteryView';
import { QuirkQAView } from './QuirkQAView';
import { ProactiveSessionConductor } from './guide/ProactiveSessionConductor';
import { CoursesTab } from './lesson/CoursesTab';
import { CurriculumUpgradeBanner } from './lesson/CurriculumUpgradeBanner';
import { GlossaryTab } from './lesson/GlossaryTab';
import { LessonGuideTab } from './lesson/LessonGuideTab';
import {
  LessonPaneWorkspaceBar,
  resolveWorkspaceGroup,
  type ReferenceSubTab,
  type WorkspaceGroup,
} from './lesson/LessonPaneWorkspaceBar';
import { SpecRefTab } from './lesson/SpecRefTab';
import { StudyPlannerView } from './planner/StudyPlannerView';
import type { MiniTask } from '../types/workbench';

export type LeftPaneTab = 'plan' | 'lesson' | 'courses' | 'mastery' | 'quirk';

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

  const { activeCourseId } = useCourseHubState();
  const [referenceSubTab, setReferenceSubTab] = useState<ReferenceSubTab>('quirk');
  const [justLoadedKey, setJustLoadedKey] = useState<string | null>(null);
  const loadFlashTimerRef = useRef<number | null>(null);
  const scrollBodyRef = useRef<HTMLDivElement | null>(null);

  const activeGroup = resolveWorkspaceGroup(paneTab);
  const displayLessonNumber = getCourseDisplayLessonNumber(lesson.id, activeCourseId);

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

      {/* Zones 2 & 3: Primary Workspace Switcher + Contextual Sub-Navigation Bar */}
      <LessonPaneWorkspaceBar
        paneTab={paneTab}
        onPaneTabChange={onPaneTabChange}
        activeGroup={activeGroup}
        onSelectWorkspaceGroup={handleSelectWorkspaceGroup}
        referenceSubTab={referenceSubTab}
        onSelectReferenceSubTab={setReferenceSubTab}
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
        isPlanConfigured={isPlanConfigured}
        timerPhase={timerPhase}
      />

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
                      Lesson {displayLessonNumber}/{totalLessons}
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
