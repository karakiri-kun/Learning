import { lazy, memo, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import 'katex/dist/katex.min.css';
import { getCourseById } from '../../data/courseSummaryCatalog';
import { getMathCourseSpec, getMathModuleById, type MathCourseId } from '../../data/courses/mathCourses';
import { getMathCramPack, hasMathCramPack } from '../../data/courses/mathCramPacks';
import { buildMathMentorContext } from '../../utils/math/mathMentorContext';
import { extractCustomMathProblem, resolveCustomRecordCourseId, type UnifiedProblemRecord } from '../../data/unifiedProblemBankDb';
import { useGovernanceState } from '../../context/governanceContext';
import { useProblemBankCloudState } from '../../context/WorkbenchContext';
import { useSessionFocusGuard } from '../../hooks/useSessionFocusGuard';
import { useMathTopicSessionState } from '../../hooks/math/useMathTopicSessionState';
import { SessionReentryBar } from '../navigation/SessionReentryBar';
import type { MathLaunchIntent } from '../../hooks/useCourseHub';
import type { MathConfidenceRating, MathCourseProgress, MathCramMilestoneField, MathMasteryTier, MathProblem } from '../../types/course';
import { PaneErrorBoundary } from '../PaneErrorBoundary';
import { MathCoursePane } from './MathCoursePane';
import { MathCramToolDrawers, type CramToolDrawer } from './MathCramToolDrawers';

const LazyProbabilityCramStudio = lazy(() => import('./ProbabilityCramStudio').then((m) => ({ default: m.ProbabilityCramStudio })));
const LazyMathBankSection = lazy(() => import('./MathBankSection').then((m) => ({ default: m.MathBankSection })));
const LazyMathTopicLessonStage = lazy(() => import('./MathTopicLessonStage').then((m) => ({ default: m.MathTopicLessonStage })));
const LazyMathProblemLab = lazy(() => import('./MathProblemLab').then((m) => ({ default: m.MathProblemLab })));
import {
  buildMathAttemptTelemetryPayload, buildMathChatPlaceholder, buildMathGuideQuickPrompts,
  computeModuleLessonSummary, findNextProbabilityCramItem, resolveActiveMathItem,
  resolveInitialMathWorkspaceState, resolveLaunchIntentTarget,
} from './mathWorkspaceDirectives';
import { computeMathCourseTopicLocks } from '../../utils/ui/adaptiveShellState';
import { getActiveItemStepLabel, type ActiveMathLabItem } from '../../utils/math/mathLabProceduralResolver';
import { clearLastActiveSession, saveLastActiveSession } from '../../utils/sessionContinuity';
import { COURSE_RELEASE_MANIFEST } from '../../utils/governance/releaseManifest';
import { buildTopicMemoryKey, isTopicLessonUpdated } from '../../utils/topicFocusMode';
import { buildWorkbenchUrl, parseWorkbenchUrl, syncBrowserUrl, type RoutableMathTab } from '../../utils/urlRouter';

interface MathWorkbenchWorkspaceProps {
  courseId?: MathCourseId;
  progress: MathCourseProgress;
  launchIntent?: MathLaunchIntent | null;
  requestedMathTab?: { tab: RoutableMathTab; seq: number } | null;
  onConsumeRequestedMathTab?: () => void;
  onActiveMathTabChange?: (tab: RoutableMathTab) => void;
  onFocusedSessionChange?: (active: boolean) => void;
  onConsumeLaunchIntent?: () => void;
  isDesktop: boolean;
  onSelectModule: (moduleId: string) => void;
  onMarkProblemPassed: (problemId: string, tier?: MathMasteryTier) => void;
  onMarkTrapPassed: (trapId: string, tier?: MathMasteryTier) => void;
  onSetConfidence?: (itemId: string, rating: MathConfidenceRating) => void;
  onMarkCramMilestone?: (field: MathCramMilestoneField, id: string) => void;
  onRecordAttempt: (itemId: string) => void;
}

export const MathWorkbenchWorkspace = memo(function MathWorkbenchWorkspace({
  courseId = 'probability',
  progress,
  launchIntent = null,
  requestedMathTab = null,
  onConsumeRequestedMathTab,
  onActiveMathTabChange,
  onFocusedSessionChange,
  onConsumeLaunchIntent,
  isDesktop: _isDesktop,
  onSelectModule,
  onMarkProblemPassed,
  onMarkTrapPassed,
  onSetConfidence,
  onMarkCramMilestone,
  onRecordAttempt,
}: MathWorkbenchWorkspaceProps) {
  const courseSpec = useMemo(() => getMathCourseSpec(courseId), [courseId]);
  const courseCatalogEntry = useMemo(() => getCourseById(courseId), [courseId]);
  const activeModule = useMemo(
    () => getMathModuleById(courseId, progress.activeModuleId),
    [courseId, progress.activeModuleId]
  );
  const topicLocks = useMemo(
    () => computeMathCourseTopicLocks(courseSpec.modules, progress.completedProblemIds, progress.passedTrapIds),
    [courseSpec.modules, progress.completedProblemIds, progress.passedTrapIds]
  );
  const gov = useGovernanceState();
  const aiCoachEnabled = gov.config.featureFlags.aiCoachEnabled;
  const customAuthoringEnabled =
    gov.isMaintainer && gov.config.featureFlags.customBankAuthoringEnabled;

  const {
    isCloudSignedIn, customProblems, recentAttempts, saveCustomProblem, deleteCustomProblem, recordCloudAttempt,
  } = useProblemBankCloudState();

  const customMathProblems = useMemo(() => {
    const list: MathProblem[] = [];
    for (const rec of customProblems) {
      if (resolveCustomRecordCourseId(rec) !== courseId) continue;
      const parsed = extractCustomMathProblem(rec);
      if (parsed) list.push(parsed);
    }
    return list;
  }, [courseId, customProblems]);

  const [initialNav] = useState(() =>
    resolveInitialMathWorkspaceState({
      courseId, activeModule, completedProblemIds: progress.completedProblemIds,
      parsedUrl: typeof window !== 'undefined' ? parseWorkbenchUrl(window.location.pathname, window.location.search) : {},
    })
  );
  const [selectedItemId, setSelectedItemId] = useState<string>(initialNav.initialItemId);
  const [activeCourseTab, setActiveCourseTab] = useState<RoutableMathTab>(initialNav.initialTab);
  const [cramFocusView, setCramFocusView] = useState<'studio' | 'lesson' | 'lab'>(initialNav.initialFocusView);
  const [cramDrawer, setCramDrawer] = useState<CramToolDrawer>('none');
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const px = cramDrawer === 'calculator' ? '380px' : cramDrawer === 'guide' ? '340px' : '0px';
    document.documentElement.style.setProperty('--workbench-right-drawer-px', px);
    return () => { document.documentElement.style.setProperty('--workbench-right-drawer-px', '0px'); };
  }, [cramDrawer]);
  const [guidePrefill, setGuidePrefill] = useState<{ text: string; seq: number; autoSend?: boolean } | null>(null);
  const handleAskCoach = useCallback((text: string) => { setGuidePrefill({ text, seq: Date.now(), autoSend: true }); setCramDrawer('guide'); }, []);
  const [isGuidedLessonActive, setIsGuidedLessonActive] = useState(false);
  const [isMockExamActive, setIsMockExamActive] = useState(false);
  const [isBlitzActive, setIsBlitzActive] = useState(false);
  const [scratchpadPaste, setScratchpadPaste] = useState<{ text: string; seq: number } | null>(null);
  const lastSyncedModuleIdRef = useRef<string>(activeModule.id);
  const itemOpenedAtRef = useRef<number>(Date.now());
  const activeItem = useMemo<ActiveMathLabItem>(() => resolveActiveMathItem(activeModule, customMathProblems, selectedItemId), [activeModule, customMathProblems, selectedItemId]);
  const activeItemId = activeItem.kind === 'problem' ? activeItem.problem.id : activeItem.trap.id;
  const lessonSummary = useMemo(() => computeModuleLessonSummary(activeModule, progress.completedProblemIds, progress.passedTrapIds), [activeModule, progress.completedProblemIds, progress.passedTrapIds]);

  const syncFocusUrl = useCallback(
    (moduleId: string, itemId?: string, view?: 'lesson') => {
      if (typeof window === 'undefined') return;
      const current = parseWorkbenchUrl(window.location.pathname, window.location.search);
      syncBrowserUrl(
        buildWorkbenchUrl({ courseId, moduleId, mathTab: activeCourseTab, cramSub: current.cramSub, view, itemId }),
        'push'
      );
    },
    [activeCourseTab, courseId]
  );

  const selectProblemRaw = useCallback((moduleId: string, problemId: string) => {
    if (moduleId !== activeModule.id) onSelectModule(moduleId);
    setSelectedItemId(problemId);
    setCramFocusView('lab');
    syncFocusUrl(moduleId, problemId);
  }, [activeModule.id, onSelectModule, syncFocusUrl]);

  const selectTrapRaw = useCallback((moduleId: string, trapId: string) => {
    if (moduleId !== activeModule.id) onSelectModule(moduleId);
    setSelectedItemId(trapId);
    setCramFocusView('lab');
    syncFocusUrl(moduleId, trapId);
  }, [activeModule.id, onSelectModule, syncFocusUrl]);

  const {
    topicMemory, initialLessonChapter, restartLessonFromStart, lessonLaunchNonce,
    returnFromProblemLabel, showBrowse, showLesson, showSolve,
    mountLesson, mountLab, resetForModule, markPaneOpened, handleOpenLessonFromLab,
    handleExitToStudio, handleLessonMounted, handleLessonChapterChange, handleLessonStartPractice,
  } = useMathTopicSessionState({
    courseId, activeModule, activeItem, activeItemId, cramFocusView, setCramFocusView,
    lessonSummary, syncFocusUrl, onSelectProblem: selectProblemRaw, onSelectTrap: selectTrapRaw,
  });

  // Sync selectedItemId & reset focused pane memory when activeModule changes externally
  useEffect(() => {
    if (lastSyncedModuleIdRef.current === activeModule.id) return;
    lastSyncedModuleIdRef.current = activeModule.id;
    resetForModule(activeModule.id, cramFocusView);
    const belongsToModule =
      activeModule.problems.some((p) => p.id === selectedItemId) ||
      activeModule.traps.some((t) => t.id === selectedItemId) ||
      customMathProblems.some((p) => p.id === selectedItemId && p.moduleId === activeModule.id);
    if (!belongsToModule) {
      const firstUnsolved = activeModule.problems.find((p) => !progress.completedProblemIds.includes(p.id));
      setSelectedItemId(firstUnsolved?.id ?? activeModule.problems[0]?.id ?? '');
    }
  }, [activeModule, cramFocusView, customMathProblems, progress.completedProblemIds, resetForModule, selectedItemId]);

  // Honor explicit Study Planner launch intents (e.g., Exam-Trap blocks jump straight to first unsolved trap)
  useEffect(() => {
    if (!launchIntent || launchIntent.courseId !== courseId) return;
    setSelectedItemId(resolveLaunchIntentTarget({ courseId, launchIntent, completedProblemIds: progress.completedProblemIds, passedTrapIds: progress.passedTrapIds }));
    resetForModule(launchIntent.moduleId, 'lab');
    setCramFocusView('lab');
    onConsumeLaunchIntent?.();
  }, [courseId, launchIntent, onConsumeLaunchIntent, progress.completedProblemIds, progress.passedTrapIds, resetForModule]);

  useEffect(() => {
    itemOpenedAtRef.current = Date.now();
  }, [activeItemId]);

  const orderedItems = useMemo<ActiveMathLabItem[]>(
    () => [
      ...activeModule.problems.map((problem) => ({ kind: 'problem' as const, problem })),
      ...activeModule.traps.map((trap) => ({ kind: 'trap' as const, trap })),
    ],
    [activeModule]
  );

  const currentIdx = orderedItems.findIndex((item) =>
    item.kind === 'problem' && activeItem.kind === 'problem'
      ? item.problem.id === activeItem.problem.id
      : item.kind === 'trap' && activeItem.kind === 'trap'
        ? item.trap.id === activeItem.trap.id
        : false
  );

  const handleSelectModule = useCallback((moduleId: string) => {
    if (!(topicLocks.get(moduleId)?.isUnlocked ?? true)) return;
    onSelectModule(moduleId);
    const nextMod = getMathModuleById(courseId, moduleId);
    const firstUnsolved = nextMod.problems.find((p) => !progress.completedProblemIds.includes(p.id));
    setSelectedItemId(firstUnsolved?.id ?? nextMod.problems[0]?.id ?? '');
  }, [courseId, onSelectModule, progress.completedProblemIds, topicLocks]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onPopstate = () => {
      const parsed = parseWorkbenchUrl(window.location.pathname, window.location.search);
      if (parsed.itemId) {
        setSelectedItemId(parsed.itemId);
        setCramFocusView('lab');
      } else if (parsed.view === 'lesson') {
        setCramFocusView('lesson');
      } else {
        setCramFocusView('studio');
      }
    };
    window.addEventListener('popstate', onPopstate);
    return () => window.removeEventListener('popstate', onPopstate);
  }, []);

  const handleSelectLesson = useCallback(
    (moduleId: string, options?: { restartFromStart?: boolean }) => {
      if (!(topicLocks.get(moduleId)?.isUnlocked ?? true)) return;
      if (moduleId !== activeModule.id) onSelectModule(moduleId);
      const targetMod = getMathModuleById(courseId, moduleId);
      const firstUnsolved = targetMod.problems.find((p) => !progress.completedProblemIds.includes(p.id));
      setSelectedItemId(firstUnsolved?.id ?? targetMod.problems[0]?.id ?? '');
      markPaneOpened(moduleId, 'lesson', true, options);
      setCramFocusView('lesson');
      syncFocusUrl(moduleId, undefined, 'lesson');
    },
    [activeModule.id, courseId, markPaneOpened, onSelectModule, progress.completedProblemIds, syncFocusUrl, topicLocks]
  );

  const handleSelectProblem = useCallback((moduleId: string, problemId: string) => {
    markPaneOpened(moduleId, 'lab');
    selectProblemRaw(moduleId, problemId);
  }, [markPaneOpened, selectProblemRaw]);

  const handleSelectTrap = useCallback((moduleId: string, trapId: string) => {
    markPaneOpened(moduleId, 'lab');
    selectTrapRaw(moduleId, trapId);
  }, [markPaneOpened, selectTrapRaw]);

  const handleSelectBankRecord = useCallback((record: UnifiedProblemRecord) => {
    const targetModId = record.moduleId ?? activeModule.id;
    if (record.modality === 'exam-trap') handleSelectTrap(targetModId, record.id);
    else handleSelectProblem(targetModId, record.id);
  }, [activeModule.id, handleSelectProblem, handleSelectTrap]);

  const handleRecordMathAttempt = useCallback(
    (itemId: string, passed = false, meta?: { moduleId?: string; kind?: 'problem' | 'trap'; errorCode?: string }) => {
      onRecordAttempt(itemId);
      const targetMod = meta?.moduleId ? getMathModuleById(courseId, meta.moduleId) : activeModule;
      const isTrap = meta?.kind ? meta.kind === 'trap' : activeItem.kind === 'trap' && activeItem.trap.id === itemId;
      const elapsedMs = Math.max(0, Math.min(3_600_000, Date.now() - itemOpenedAtRef.current));
      recordCloudAttempt(
        buildMathAttemptTelemetryPayload({
          courseId,
          targetMod,
          itemId,
          isTrap,
          passed,
          durationMs: elapsedMs,
          errorCode: meta?.errorCode,
        })
      );
    },
    [activeItem, activeModule, courseId, onRecordAttempt, recordCloudAttempt]
  );

  const isBankRecordSolved = useCallback(
    (record: UnifiedProblemRecord) =>
      record.modality === 'exam-trap'
        ? progress.passedTrapIds.includes(record.id)
        : progress.completedProblemIds.includes(record.id),
    [progress.completedProblemIds, progress.passedTrapIds]
  );

  const isCramTabActive = activeCourseTab === 'cram';

  const handleNextItem = useCallback(() => {
    if (isCramTabActive && hasMathCramPack(courseId)) {
      const nextCram = findNextProbabilityCramItem(progress, activeItemId, getMathCramPack(courseId));
      if (nextCram) {
        if (nextCram.kind === 'trap') handleSelectTrap(nextCram.moduleId, nextCram.itemId);
        else handleSelectProblem(nextCram.moduleId, nextCram.itemId);
        return;
      }
    }
    if (currentIdx >= 0 && currentIdx < orderedItems.length - 1) {
      const next = orderedItems[currentIdx + 1];
      const nextId = next.kind === 'problem' ? next.problem.id : next.trap.id;
      setSelectedItemId(nextId);
      syncFocusUrl(activeModule.id, nextId);
      return;
    }
    const modIndex = courseSpec.modules.findIndex((m) => m.id === activeModule.id);
    const nextMod = modIndex >= 0 ? courseSpec.modules[modIndex + 1] : undefined;
    if (nextMod && (topicLocks.get(nextMod.id)?.isUnlocked ?? true)) {
      handleSelectLesson(nextMod.id);
    }
  }, [activeItemId, activeModule.id, courseId, courseSpec.modules, currentIdx, handleSelectLesson, handleSelectProblem, handleSelectTrap, isCramTabActive, orderedItems, progress, syncFocusUrl, topicLocks]);

  const isSolved =
    activeItem.kind === 'problem'
      ? progress.completedProblemIds.includes(activeItem.problem.id)
      : progress.passedTrapIds.includes(activeItem.trap.id);

  const nextModuleInOrder = courseSpec.modules[courseSpec.modules.findIndex((m) => m.id === activeModule.id) + 1];
  const hasNextItem =
    currentIdx < orderedItems.length - 1 || Boolean(nextModuleInOrder && topicLocks.get(nextModuleInOrder.id)?.isUnlocked);

  const guideQuickPrompts = useMemo(
    () => buildMathGuideQuickPrompts(activeModule, activeItem, { isLessonView: showLesson }),
    [activeItem, activeModule, showLesson]
  );
  const isCramSessionActive = isGuidedLessonActive || isMockExamActive || isBlitzActive;
  const isInFocusedSession = showLesson || showSolve || isCramSessionActive;

  useEffect(() => {
    onFocusedSessionChange?.(isInFocusedSession);
    return () => onFocusedSessionChange?.(false);
  }, [isInFocusedSession, onFocusedSessionChange]);

  useEffect(() => {
    if (typeof window === 'undefined' || (!showLesson && !showSolve)) return;
    const cur = parseWorkbenchUrl(window.location.pathname, window.location.search);
    const url = buildWorkbenchUrl({ courseId, moduleId: activeModule.id, mathTab: activeCourseTab, cramSub: cur.cramSub, view: showLesson ? 'lesson' : undefined, itemId: showSolve ? activeItemId : undefined });
    const label = showLesson ? `Topic ${activeModule.number} · Lesson` : `Topic ${activeModule.number} · ${getActiveItemStepLabel(activeItem, activeModule).itemLabel}`;
    saveLastActiveSession({ url, courseId, label });
  }, [activeCourseTab, activeItem, activeItemId, activeModule, courseId, showLesson, showSolve]);

  const handleExitStudioWithClear = useCallback(() => {
    clearLastActiveSession();
    handleExitToStudio();
  }, [handleExitToStudio]);

  const handleSessionTabHidden = useCallback(() => { if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('rbw:cram-clock-pause')); }, []);
  const handleSessionResume = useCallback(() => { if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('rbw:cram-clock-resume')); }, []);
  const { reentryPrompt, dismissReentry } = useSessionFocusGuard({ isActive: isInFocusedSession, onTabHidden: handleSessionTabHidden, onResume: handleSessionResume });
  const backLabel = activeCourseTab === 'cram' ? '1-Day Cram' : activeCourseTab === 'bank' ? 'All Problems' : `Topic ${activeModule.number}`;
  const progressLabel = `${Math.max(1, currentIdx + 1)}/${orderedItems.length}`;
  const lessonUpdated = isTopicLessonUpdated({
    topicKey: buildTopicMemoryKey(courseId, activeModule.id), completedCount: lessonSummary.doneCount,
    currentRevision: COURSE_RELEASE_MANIFEST[courseId]?.contentRevision ?? 0, memory: topicMemory,
  });
  const chatPlaceholder = buildMathChatPlaceholder(courseId, activeModule, { isLessonView: showLesson });
  const handleCourseTabChange = useCallback((nextTab: RoutableMathTab) => {
    setActiveCourseTab((prev) => {
      if (prev !== nextTab) {
        resetForModule(activeModule.id, 'studio');
        setCramFocusView('studio');
      }
      return nextTab;
    });
    onActiveMathTabChange?.(nextTab);
  }, [activeModule.id, onActiveMathTabChange, resetForModule]);

  return (
    <div className="flex-1 min-h-0 flex flex-col overflow-hidden relative">
      <div
        className={`flex-1 min-h-0 min-w-0 flex flex-col overflow-hidden transition-[padding] duration-200 ${
          cramDrawer === 'calculator' ? 'lg:pr-[380px]' : cramDrawer === 'guide' ? 'lg:pr-[340px]' : ''
        }`}
      >
        {reentryPrompt && <SessionReentryBar prompt={reentryPrompt} onResume={dismissReentry} />}
        {/* Clean Single-Column Browse vs. Focused Problem Session */}
        <main
          id="workbench-main-grid"
          data-testid="math-workbench-main"
          className="flex-1 min-h-0 min-w-0 grid grid-cols-1 overflow-hidden"
        >
        <div className={`${showBrowse ? 'flex' : 'hidden'} flex-col h-full min-h-0 min-w-0 overflow-hidden`}>
          <div className="flex-1 min-h-0 overflow-hidden">
            <PaneErrorBoundary paneName="Math Course Modules">
              <MathCoursePane
                course={courseSpec}
                activeModule={activeModule}
                activeItem={activeItem}
                progress={progress}
                hideTabBar={isCramSessionActive}
                requestedTab={requestedMathTab}
                onConsumeRequestedTab={onConsumeRequestedMathTab}
                onActiveTabChange={handleCourseTabChange}
                topicSessionMemory={topicMemory}
                  cramContent={
                    <Suspense fallback={<div className="p-6 text-xs text-ink-muted">Loading 1-Day Cram…</div>}>
                      <LazyProbabilityCramStudio
                        key={courseId}
                        pack={getMathCramPack(courseId)}
                        course={courseSpec}
                        progress={progress}
                        activeItemId={activeItem.kind === 'trap' ? activeItem.trap.id : activeItem.problem.id}
                        isTabActive={isCramTabActive && showBrowse}
                        hideStudioChrome={isCramSessionActive}
                        onGuidedLessonActiveChange={setIsGuidedLessonActive}
                        onMockActiveChange={setIsMockExamActive}
                        onBlitzActiveChange={setIsBlitzActive}
                        onSelectProblem={handleSelectProblem}
                        onSelectTrap={handleSelectTrap}
                        onMarkProblemPassed={onMarkProblemPassed}
                        onMarkTrapPassed={onMarkTrapPassed}
                        onMarkCramMilestone={onMarkCramMilestone}
                        onRecordAttempt={handleRecordMathAttempt}
                        onAskCoach={handleAskCoach}
                      />
                    </Suspense>
                  }
                bankContent={
                  <Suspense fallback={<div className="p-6 text-xs text-ink-muted">Loading Problem Bank…</div>}>
                    <LazyMathBankSection
                      courseId={courseId} courseTitle={courseCatalogEntry.shortTitle}
                      defaultModuleId={activeModule.id} customAuthoringEnabled={customAuthoringEnabled}
                      isCloudSignedIn={isCloudSignedIn} customProblems={customProblems}
                      recentAttempts={recentAttempts.filter((a) => a.courseId === courseId)}
                      activeRecordId={activeItemId} isSolved={isBankRecordSolved}
                      onSelectRecord={handleSelectBankRecord} onSaveCustomProblem={saveCustomProblem}
                      onDeleteCustomProblem={deleteCustomProblem} onSelectProblem={handleSelectProblem}
                    />
                  </Suspense>
                }
                onSelectModule={handleSelectModule}
                onSelectLesson={handleSelectLesson}
                onSelectProblem={handleSelectProblem}
                onSelectTrap={handleSelectTrap}
              />
            </PaneErrorBoundary>
          </div>
        </div>

        {mountLesson && (
          <div className={showLesson ? 'flex-1 min-h-0 min-w-0 flex flex-col overflow-hidden bg-surface-canvas' : 'hidden'}>
            <PaneErrorBoundary paneName="Math Topic Lesson">
              <Suspense fallback={<div className="p-6 text-xs text-ink-muted">Loading Lesson…</div>}>
                <LazyMathTopicLessonStage
                  key={`${activeModule.id}:${lessonLaunchNonce}`} module={activeModule}
                  doneCount={lessonSummary.doneCount} totalCount={lessonSummary.totalCount}
                  nextPracticeLabel={lessonSummary.nextPracticeLabel} initialChapter={initialLessonChapter}
                  restartFromStart={restartLessonFromStart} onLessonMounted={handleLessonMounted}
                  returnToProblemLabel={returnFromProblemLabel} onChapterChange={handleLessonChapterChange}
                  onBackToTopics={handleExitStudioWithClear} onStartPractice={handleLessonStartPractice}
                />
              </Suspense>
            </PaneErrorBoundary>
          </div>
        )}

        {mountLab && (
          <div className={showSolve ? 'flex flex-col h-full min-h-0 min-w-0 overflow-hidden bg-surface-canvas' : 'hidden'}>
            <div data-primary-instrument="true" className="flex-1 min-h-0 overflow-hidden">
              <PaneErrorBoundary paneName="Math Problem Lab">
                <Suspense fallback={<div className="p-6 text-xs text-ink-muted">Loading Problem Lab…</div>}>
                  <LazyMathProblemLab
                    key={activeModule.id} module={activeModule} activeItem={activeItem} isSolved={isSolved}
                    masteryTier={progress.masteryTierByItemId?.[activeItemId]}
                    confidenceRating={progress.confidenceByItemId?.[activeItemId]}
                    externalDraftValue={scratchpadPaste}
                    hasNextItem={hasNextItem} backLabel={backLabel} progressLabel={progressLabel}
                    onMarkProblemPassed={onMarkProblemPassed} onMarkTrapPassed={onMarkTrapPassed}
                    onSetConfidence={onSetConfidence} onAskCoach={handleAskCoach}
                    onRecordAttempt={handleRecordMathAttempt} onNextItem={handleNextItem}
                    onBack={handleExitStudioWithClear} onOpenLesson={handleOpenLessonFromLab}
                    lessonUpdated={lessonUpdated}
                  />
                </Suspense>
              </PaneErrorBoundary>
            </div>
          </div>
        )}
      </main>
      </div>

      <MathCramToolDrawers
        courseId={courseId} courseSpec={courseSpec} activeModuleId={activeModule.id}
        activeItemId={activeItemId} activeDrawer={cramDrawer}
        noHintsMode={isMockExamActive || isBlitzActive}
        aiCoachEnabled={aiCoachEnabled} isFocusSession={isInFocusedSession}
        onChangeDrawer={setCramDrawer}
        onUseScratchpadResult={showSolve ? (text) => setScratchpadPaste({ text, seq: Date.now() }) : undefined}
        courseContextPrefix={buildMathMentorContext({ courseId, courseSpec, activeModule, activeItem, progress, recentAttempts, isCramMode: isCramTabActive })}
        quickPrompts={guideQuickPrompts} chatPlaceholder={chatPlaceholder} guidePrefillRequest={guidePrefill}
      />
    </div>
  );
});

export default MathWorkbenchWorkspace;
