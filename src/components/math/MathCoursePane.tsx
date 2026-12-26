import { lazy, memo, Suspense, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { ArrowLeft } from 'lucide-react';
import type { MathCourseProgress, MathCourseSpec, MathModuleSpec } from '../../types/course';
import {
  buildWorkbenchUrl,
  parseWorkbenchUrl,
  syncBrowserUrl,
  type RoutableMathTab,
} from '../../utils/urlRouter';
import {
  computeMathCourseTopicLocks,
  resolveCourseLayoutState,
  resolveTopicPrimaryAction,
} from '../../utils/ui/adaptiveShellState';
import { useLanguage } from '../../hooks/useLanguage';
import { getLocalizedCourseText } from '../../utils/i18n';
import type { ActiveMathLabItem } from './MathProblemLab';
import { CourseTopicHeroCard } from './CourseTopicHeroCard';
import { CourseTopicsBentoGrid, type CourseTopicCardData } from './CourseTopicsBentoGrid';
import { TopicReferenceDrawer, type TopicReferenceTab } from './TopicReferenceDrawer';
import { TopicStepsDrawer } from './TopicStepsDrawer';
import { CrossCourseCallbackCard } from './CrossCourseCallbackCard';
import {
  buildTopicMemoryKey,
  loadTopicSessionMemory,
  resolveDefaultTopicEntryMode,
} from '../../utils/topicFocusMode';

const LazyGermanCustomReaderModal = lazy(() =>
  import('../german/GermanCustomReaderModal').then((m) => ({ default: m.GermanCustomReaderModal })),
);

const LazyAdaptivePlacementModal = lazy(() => import('./AdaptivePlacementModal'));
const LazyFormulaSheetModal = lazy(() => import('./FormulaSheetModal'));
const LazyUniversalTimedExamModal = lazy(() => import('./UniversalTimedExamModal'));

type MathPaneTab = 'today' | 'cram' | 'bank';

function normalizeIncomingMathTab(raw?: RoutableMathTab | null): MathPaneTab {
  if (raw === 'cram' || raw === 'bank') return raw;
  return 'today';
}

interface MathCoursePaneProps {
  course: MathCourseSpec;
  activeModule: MathModuleSpec;
  activeItem: ActiveMathLabItem;
  progress: MathCourseProgress;
  bankContent?: ReactNode;
  cramContent?: ReactNode;
  hideTabBar?: boolean;
  requestedTab?: { tab: RoutableMathTab; seq: number } | null;
  onConsumeRequestedTab?: () => void;
  onActiveTabChange?: (tab: RoutableMathTab) => void;
  onSelectModule: (moduleId: string) => void;
  onSelectLesson?: (moduleId: string) => void;
  onSelectProblem: (moduleId: string, problemId: string) => void;
  onSelectTrap: (moduleId: string, trapId: string) => void;
}

export const MathCoursePane = memo(function MathCoursePane({
  course,
  activeModule,
  activeItem,
  progress,
  bankContent,
  cramContent,
  hideTabBar = false,
  requestedTab = null,
  onConsumeRequestedTab,
  onActiveTabChange,
  onSelectModule,
  onSelectLesson,
  onSelectProblem,
  onSelectTrap,
}: MathCoursePaneProps) {
  const { lang, pick } = useLanguage();
  const localizedCourse = getLocalizedCourseText({
    id: course.courseId,
    title: course.title,
    shortTitle: course.title,
    subtitle: '',
  }, lang);
  const [tab, setTabState] = useState<MathPaneTab>(() => {
    if (typeof window === 'undefined') return 'today';
    const parsed = parseWorkbenchUrl(window.location.pathname, window.location.search);
    if (parsed.courseId === course.courseId && parsed.mathTab) {
      return normalizeIncomingMathTab(parsed.mathTab);
    }
    return 'today';
  });
  const [stepsDrawerOpen, setStepsDrawerOpen] = useState(false);
  const [germanReaderOpen, setGermanReaderOpen] = useState(false);
  const [placementModalOpen, setPlacementModalOpen] = useState(false);
  const [formulaSheetOpen, setFormulaSheetOpen] = useState(false);
  const [timedExamOpen, setTimedExamOpen] = useState(false);
  const [referenceDrawer, setReferenceDrawer] = useState<{
    open: boolean;
    tab: TopicReferenceTab;
  }>({ open: false, tab: 'formulas' });

  const setTab = useCallback(
    (nextTab: MathPaneTab, nextModuleId?: string) => {
      setTabState(nextTab);
      const nextUrl = buildWorkbenchUrl({
        courseId: course.courseId,
        moduleId: nextModuleId ?? activeModule.id,
        mathTab: nextTab,
      });
      syncBrowserUrl(nextUrl, 'push');
    },
    [activeModule.id, course.courseId]
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handlePopstate = () => {
      const parsed = parseWorkbenchUrl(window.location.pathname, window.location.search);
      if (parsed.courseId === course.courseId) {
        setTabState(normalizeIncomingMathTab(parsed.mathTab));
      }
    };
    window.addEventListener('popstate', handlePopstate);
    return () => window.removeEventListener('popstate', handlePopstate);
  }, [course.courseId]);

  const effectiveTab: MathPaneTab = tab === 'cram' && !cramContent ? 'today' : tab;
  const [cramMounted, setCramMounted] = useState(() => effectiveTab === 'cram');

  useEffect(() => {
    if (effectiveTab === 'cram') setCramMounted(true);
  }, [effectiveTab]);

  useEffect(() => {
    if (requestedTab) {
      const normalized = normalizeIncomingMathTab(requestedTab.tab);
      const targetTab = normalized === 'cram' && !cramContent ? 'today' : normalized;
      setTab(targetTab);
      onConsumeRequestedTab?.();
    }
  }, [cramContent, onConsumeRequestedTab, requestedTab, setTab]);

  useEffect(() => {
    onActiveTabChange?.(effectiveTab);
  }, [effectiveTab, onActiveTabChange]);

  const completedProblemSet = useMemo(() => new Set(progress.completedProblemIds), [progress.completedProblemIds]);
  const passedTrapSet = useMemo(() => new Set(progress.passedTrapIds), [progress.passedTrapIds]);
  const activeKey = activeItem.kind === 'problem' ? activeItem.problem.id : activeItem.trap.id;

  const topicLockMap = useMemo(
    () =>
      computeMathCourseTopicLocks(
        course.modules,
        completedProblemSet,
        passedTrapSet
      ),
    [completedProblemSet, course.modules, passedTrapSet]
  );

  const topicCards = useMemo<CourseTopicCardData[]>(() => {
    return course.modules.map((mod) => {
      const total = mod.problems.length + mod.traps.length;
      const done =
        mod.problems.filter((p) => completedProblemSet.has(p.id)).length +
        mod.traps.filter((t) => passedTrapSet.has(t.id)).length;
      const pct = total > 0 ? Math.round((done / total) * 100) : 0;
      const lock = topicLockMap.get(mod.id);
      return {
        module: mod,
        done,
        total,
        pct,
        isComplete: total > 0 && done >= total,
        isUnlocked: lock?.isUnlocked ?? true,
        unlockAfterNumber: lock?.unlockAfterNumber ?? null,
      };
    });
  }, [completedProblemSet, course.modules, passedTrapSet, topicLockMap]);

  const totalDoneAcrossCourse = useMemo(
    () => topicCards.reduce((sum, item) => sum + item.done, 0),
    [topicCards]
  );
  const totalItemsAcrossCourse = useMemo(
    () => topicCards.reduce((sum, item) => sum + item.total, 0),
    [topicCards]
  );

  // Pick unlocked active module if incomplete; otherwise first unlocked incomplete topic
  const focusTopic = useMemo(() => {
    const unlockedTopics = topicCards.filter((t) => t.isUnlocked);
    const activeMatch = unlockedTopics.find((t) => t.module.id === activeModule.id);
    if (activeMatch && activeMatch.done > 0 && !activeMatch.isComplete) return activeMatch;
    const inProgress = unlockedTopics.find((t) => t.done > 0 && !t.isComplete);
    if (inProgress) return inProgress;
    const nextUnfinished = unlockedTopics.find((t) => !t.isComplete);
    return nextUnfinished ?? activeMatch ?? unlockedTopics[0] ?? topicCards[0];
  }, [activeModule.id, topicCards]);

  const courseLayout = useMemo(
    () =>
      resolveCourseLayoutState({
        totalDoneAcrossCourse,
        totalItemsAcrossCourse,
        hasCram: Boolean(cramContent),
      }),
    [cramContent, totalDoneAcrossCourse, totalItemsAcrossCourse]
  );

  const gridTopics = useMemo(
    () =>
      courseLayout.excludeActiveTopicFromGrid && focusTopic
        ? topicCards.filter((t) => t.module.id !== focusTopic.module.id)
        : topicCards,
    [courseLayout.excludeActiveTopicFromGrid, focusTopic, topicCards]
  );

  const focusMod = focusTopic?.module ?? activeModule;
  const focusProblemsDone = focusMod.problems.filter((p) => completedProblemSet.has(p.id)).length;
  const focusNextProb = focusMod.problems.find((p) => !completedProblemSet.has(p.id));
  const focusNextTrap = !focusNextProb
    ? focusMod.traps.find((t) => !passedTrapSet.has(t.id))
    : undefined;
  const focusModIdx = course.modules.findIndex((m) => m.id === focusMod.id);
  const nextModuleAfterFocus =
    focusModIdx >= 0 && focusModIdx < course.modules.length - 1
      ? course.modules[focusModIdx + 1]
      : null;

  const primaryAction = resolveTopicPrimaryAction({
    nextProblemStep: focusNextProb?.stepNumber ?? null,
    hasNextTrap: Boolean(focusNextTrap),
    problemsDoneCount: focusProblemsDone,
    nextTopicNumber: nextModuleAfterFocus?.number ?? null,
    hasCram: Boolean(cramContent),
  });

  const handleLaunchTopic = useCallback(
    (mod: MathModuleSpec) => {
      if (!(topicLockMap.get(mod.id)?.isUnlocked ?? true)) return;
      const modProblemsDone = mod.problems.filter((p) => completedProblemSet.has(p.id)).length;
      const modTrapsDone = mod.traps.filter((t) => passedTrapSet.has(t.id)).length;
      const entryMode = resolveDefaultTopicEntryMode({
        topicKey: buildTopicMemoryKey(course.courseId, mod.id),
        completedCount: modProblemsDone + modTrapsDone,
        memory: loadTopicSessionMemory(),
      });
      if (entryMode === 'lesson' && onSelectLesson) {
        onSelectLesson(mod.id);
        return;
      }
      const nextP = mod.problems.find((p) => !completedProblemSet.has(p.id));
      if (nextP) {
        onSelectProblem(mod.id, nextP.id);
        return;
      }
      const nextT = mod.traps.find((t) => !passedTrapSet.has(t.id));
      if (nextT) {
        onSelectTrap(mod.id, nextT.id);
        return;
      }
      if (onSelectLesson) {
        onSelectLesson(mod.id);
      } else if (mod.problems[0]) {
        onSelectProblem(mod.id, mod.problems[0].id);
      } else {
        onSelectModule(mod.id);
      }
    },
    [completedProblemSet, course.courseId, onSelectLesson, onSelectModule, onSelectProblem, onSelectTrap, passedTrapSet, topicLockMap]
  );

  const handleHeroPrimaryAction = () => {
    if (courseLayout.mode === 'completed') {
      if (cramContent) {
        setTab('cram');
      } else if (course.modules[0]) {
        handleLaunchTopic(course.modules[0]);
      }
      return;
    }
    if (primaryAction.kind === 'lesson' && onSelectLesson) {
      onSelectLesson(focusMod.id);
    } else if (primaryAction.kind === 'problem' && focusNextProb) {
      onSelectProblem(focusMod.id, focusNextProb.id);
    } else if (primaryAction.kind === 'trap' && focusNextTrap) {
      onSelectTrap(focusMod.id, focusNextTrap.id);
    } else if (primaryAction.kind === 'next-topic' && nextModuleAfterFocus) {
      handleLaunchTopic(nextModuleAfterFocus);
    } else if (primaryAction.kind === 'cram' && cramContent) {
      setTab('cram');
    } else {
      handleLaunchTopic(focusMod);
    }
  };

  return (
    <section
      aria-label={`${course.title} Course Navigation`}
      data-testid="math-course-pane"
      data-course-mode={courseLayout.mode}
      className="@container h-full flex flex-col bg-surface-canvas min-w-0 overflow-hidden"
    >
      {/* Slim Back-to-Topics Strip ONLY when inside 1-Day Cram or Practice Bank */}
      {!hideTabBar && effectiveTab !== 'today' && (
        <div className="h-11 px-5 sm:px-8 border-b border-subtle bg-surface-panel/90 flex items-center justify-between gap-3 shrink-0">
          <button
            type="button"
            data-testid="math-tab-today"
            onClick={() => setTab('today')}
            className="text-xs font-medium text-ink-secondary hover:text-ink-primary inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{pick('Back to Topics', 'Kembali ke Topik')}</span>
          </button>
          <span className="text-xs font-mono text-ink-muted">
            {effectiveTab === 'cram' ? pick('1-Day Cram', 'Kebut 1 Hari') : pick('Practice Bank', 'Bank Latihan')}
          </span>
        </div>
      )}

      {/* 1-Day Cram mounts on first visit and stays mounted across tabs */}
      {cramContent && cramMounted && (
        <div
          className={
            effectiveTab === 'cram'
              ? 'flex-1 min-h-0 overflow-y-auto px-5 sm:px-8 lg:px-10 py-6 sm:py-8'
              : 'hidden'
          }
        >
          {cramContent}
        </div>
      )}

      {/* Main Dynamic Course View: Onboarding Bento -> Returning Focus Hero + Other Topics -> Completed */}
      {effectiveTab === 'today' && (
        <div className="flex-1 min-w-0 min-h-0 overflow-y-auto">
          <div data-primary-instrument="true" className="max-w-6xl mx-auto px-5 sm:px-8 py-6 sm:py-8 space-y-6">
            {/* Returning / Completed Hero Card + On-demand Lab (hidden on onboarding when 0 items completed) */}
            {courseLayout.showContinueHero &&
              courseLayout.mode !== 'onboarding' &&
              focusTopic && (
                <CourseTopicHeroCard
                  mode={courseLayout.mode}
                  courseTitle={localizedCourse.title}
                  totalTopicCount={course.modules.length}
                  focusModule={focusMod}
                  done={focusTopic.done}
                  total={focusTopic.total}
                  pct={focusTopic.pct}
                  primaryLabel={primaryAction.label}
                  hasCram={Boolean(cramContent)}
                  onPrimaryAction={handleHeroPrimaryAction}
                  onOpenLesson={() => onSelectLesson?.(focusMod.id)}
                  onOpenSteps={() => setStepsDrawerOpen(true)}
                  onOpenFormulas={() =>
                    setReferenceDrawer({ open: true, tab: 'formulas' })
                  }
                  onOpenBank={() => setTab('bank')}
                />
              )}

            {courseLayout.showContinueHero && focusTopic && (
              <CrossCourseCallbackCard moduleId={focusMod.id} />
            )}

            {/* Flush Visual Specimen Topic Bento */}
            <CourseTopicsBentoGrid
              mode={courseLayout.mode}
              heading={courseLayout.topicsHeading}
              topics={gridTopics}
              showCramLink={courseLayout.showCramLink}
              showBankLink={courseLayout.showBankLink}
              primaryContinueModuleId={focusMod.id}
              onLaunchTopic={handleLaunchTopic}
              onOpenCram={() => setTab('cram')}
              onOpenBank={() => setTab('bank')}
              onOpenCustomGermanReader={
                course.courseId === 'german-reading' ? () => setGermanReaderOpen(true) : undefined
              }
              onOpenPlacementDiagnostic={() => setPlacementModalOpen(true)}
              onOpenFormulaSheet={() => setFormulaSheetOpen(true)}
              onOpenTimedExam={() => setTimedExamOpen(true)}
            />
          </div>

          {timedExamOpen && (
            <Suspense fallback={null}>
              <LazyUniversalTimedExamModal
                isOpen={timedExamOpen}
                course={course}
                onClose={() => setTimedExamOpen(false)}
              />
            </Suspense>
          )}

          {formulaSheetOpen && (
            <Suspense fallback={null}>
              <LazyFormulaSheetModal
                isOpen={formulaSheetOpen}
                course={course}
                progress={progress}
                onClose={() => setFormulaSheetOpen(false)}
              />
            </Suspense>
          )}

          {placementModalOpen && (
            <Suspense fallback={null}>
              <LazyAdaptivePlacementModal
                isOpen={placementModalOpen}
                course={course}
                progress={progress}
                onSelectModule={onSelectModule}
                onClose={() => setPlacementModalOpen(false)}
              />
            </Suspense>
          )}

          {course.courseId === 'german-reading' && germanReaderOpen && (
            <Suspense fallback={null}>
              <LazyGermanCustomReaderModal
                isOpen={germanReaderOpen}
                onClose={() => setGermanReaderOpen(false)}
              />
            </Suspense>
          )}

          <TopicStepsDrawer
            isOpen={stepsDrawerOpen}
            module={focusMod}
            activeKey={activeKey}
            completedProblemSet={completedProblemSet}
            passedTrapSet={passedTrapSet}
            onOpenLesson={onSelectLesson}
            onSelectProblem={onSelectProblem}
            onSelectTrap={onSelectTrap}
            onClose={() => setStepsDrawerOpen(false)}
          />

          <TopicReferenceDrawer
            isOpen={referenceDrawer.open}
            initialTab={referenceDrawer.tab}
            moduleNumber={focusMod.number}
            moduleShortTitle={focusMod.shortTitle}
            formulas={focusMod.formulas}
            bilingualTerms={focusMod.bilingualTerms}
            onClose={() => setReferenceDrawer((prev) => ({ ...prev, open: false }))}
          />
        </div>
      )}

      {effectiveTab === 'bank' && (
        <div className="flex-1 min-h-0 overflow-y-auto px-5 sm:px-8 lg:px-10 py-6 sm:py-8">
          <div className="max-w-5xl mx-auto">{bankContent}</div>
        </div>
      )}
    </section>
  );
});
