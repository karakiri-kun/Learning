import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import 'katex/dist/katex.min.css';
import { getCourseById } from '../../data/courseCatalog';
import { getMathCourseSpec, getMathModuleById, type MathCourseId } from '../../data/courses/mathCourses';
import { getMathCramPack, hasMathCramPack } from '../../data/courses/mathCramPacks';
import { buildMathMentorContext } from '../../utils/math/mathMentorContext';
import { extractCustomMathProblem, resolveCustomRecordCourseId, type UnifiedProblemRecord } from '../../data/unifiedProblemBankDb';
import { useGovernanceState } from '../../context/governanceContext';
import { useLeftPaneExpandState, useProblemBankCloudState } from '../../context/WorkbenchContext';
import { useSessionFocusGuard } from '../../hooks/useSessionFocusGuard';
import { SessionReentryBar } from '../navigation/SessionReentryBar';
import type { MathLaunchIntent } from '../../hooks/useCourseHub';
import type {
  MathConfidenceRating,
  MathCourseProgress,
  MathCramMilestoneField,
  MathMasteryTier,
  MathProblem,
} from '../../types/course';
import { PaneErrorBoundary } from '../PaneErrorBoundary';
import { CourseProblemBankPanel } from '../bank/CourseProblemBankPanel';
import { CustomMathProblemForm } from '../bank/CustomMathProblemForm';
import { MathCoursePane } from './MathCoursePane';
import { MathCramToolDrawers, type CramToolDrawer } from './MathCramToolDrawers';
import { MathProblemLab, type ActiveMathLabItem } from './MathProblemLab';
import { ProbabilityCramStudio } from './ProbabilityCramStudio';
import {
  buildMathGuideQuickPrompts,
  findNextProbabilityCramItem,
} from './mathWorkspaceDirectives';
import {
  buildWorkbenchUrl,
  parseWorkbenchUrl,
  syncBrowserUrl,
  type RoutableMathTab,
} from '../../utils/urlRouter';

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
  const isSignals = courseId === 'signals-systems';

  const activeModule = useMemo(
    () => getMathModuleById(courseId, progress.activeModuleId),
    [courseId, progress.activeModuleId]
  );

  const { isPaneExpanded, onToggleExpandPane } = useLeftPaneExpandState();
  const gov = useGovernanceState();
  const aiCoachEnabled = gov.config.featureFlags.aiCoachEnabled;
  const customAuthoringEnabled = gov.config.featureFlags.customBankAuthoringEnabled;

  const {
    isCloudSignedIn,
    customProblems,
    recentAttempts,
    saveCustomProblem,
    deleteCustomProblem,
    recordCloudAttempt,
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

  const [selectedItemId, setSelectedItemId] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      const parsedItem = parseWorkbenchUrl(window.location.pathname, window.location.search).itemId;
      if (parsedItem) return parsedItem;
    }
    const firstUnsolved = activeModule.problems.find((p) => !progress.completedProblemIds.includes(p.id));
    return firstUnsolved?.id ?? activeModule.problems[0]?.id ?? '';
  });
  const [activeCourseTab, setActiveCourseTab] = useState<RoutableMathTab>('today');
  const [cramFocusView, setCramFocusView] = useState<'studio' | 'lab'>(() => {
    if (typeof window === 'undefined') return 'studio';
    return parseWorkbenchUrl(window.location.pathname, window.location.search).itemId ? 'lab' : 'studio';
  });
  const [cramDrawer, setCramDrawer] = useState<CramToolDrawer>('none');
  const [guidePrefill, setGuidePrefill] = useState<{ text: string; seq: number; autoSend?: boolean } | null>(null);
  const handleAskCoach = useCallback((text: string) => {
    setGuidePrefill({ text, seq: Date.now(), autoSend: true });
    setCramDrawer('guide');
  }, []);
  const [isGuidedLessonActive, setIsGuidedLessonActive] = useState(false);
  const [isMockExamActive, setIsMockExamActive] = useState(false);
  const [isBlitzActive, setIsBlitzActive] = useState(false);
  const [isAddCustomOpen, setIsAddCustomOpen] = useState(false);
  const [editingCustomProblem, setEditingCustomProblem] = useState<MathProblem | null>(null);
  const [scratchpadPaste, setScratchpadPaste] = useState<{ text: string; seq: number } | null>(null);
  const lastSyncedModuleIdRef = useRef<string>(activeModule.id);
  const itemOpenedAtRef = useRef<number>(Date.now());

  // Sync selectedItemId when activeModule changes externally (URL popstate, Study Planner, etc.)
  useEffect(() => {
    if (lastSyncedModuleIdRef.current === activeModule.id) return;
    lastSyncedModuleIdRef.current = activeModule.id;
    const belongsToModule =
      activeModule.problems.some((p) => p.id === selectedItemId) ||
      activeModule.traps.some((t) => t.id === selectedItemId) ||
      customMathProblems.some((p) => p.id === selectedItemId && p.moduleId === activeModule.id);
    if (!belongsToModule) {
      const firstUnsolved = activeModule.problems.find((p) => !progress.completedProblemIds.includes(p.id));
      setSelectedItemId(firstUnsolved?.id ?? activeModule.problems[0]?.id ?? '');
    }
  }, [activeModule, customMathProblems, progress.completedProblemIds, selectedItemId]);

  // Honor explicit Study Planner launch intents (e.g., Exam-Trap blocks jump straight to first unsolved trap)
  useEffect(() => {
    if (!launchIntent || launchIntent.courseId !== courseId) return;
    const targetMod = getMathModuleById(courseId, launchIntent.moduleId);
    if (launchIntent.itemId) {
      setSelectedItemId(launchIntent.itemId);
    } else if (launchIntent.itemKind === 'trap') {
      const firstUnsolvedTrap = targetMod.traps.find((t) => !progress.passedTrapIds.includes(t.id));
      setSelectedItemId(firstUnsolvedTrap?.id ?? targetMod.traps[0]?.id ?? targetMod.problems[0]?.id ?? '');
    } else {
      const firstUnsolvedProb = targetMod.problems.find((p) => !progress.completedProblemIds.includes(p.id));
      setSelectedItemId(firstUnsolvedProb?.id ?? targetMod.problems[0]?.id ?? '');
    }
    setCramFocusView('lab');
    onConsumeLaunchIntent?.();
  }, [courseId, launchIntent, onConsumeLaunchIntent, progress.completedProblemIds, progress.passedTrapIds]);

  const activeItem = useMemo<ActiveMathLabItem>(() => {
    const matchedCustom = customMathProblems.find(
      (p) => p.id === selectedItemId && p.moduleId === activeModule.id
    );
    if (matchedCustom) return { kind: 'problem', problem: matchedCustom };
    const matchedProblem = activeModule.problems.find((p) => p.id === selectedItemId);
    if (matchedProblem) return { kind: 'problem', problem: matchedProblem };
    const matchedTrap = activeModule.traps.find((t) => t.id === selectedItemId);
    if (matchedTrap) return { kind: 'trap', trap: matchedTrap };
    return { kind: 'problem', problem: activeModule.problems[0] };
  }, [activeModule, customMathProblems, selectedItemId]);

  const activeItemId = activeItem.kind === 'problem' ? activeItem.problem.id : activeItem.trap.id;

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
    onSelectModule(moduleId);
    const nextMod = getMathModuleById(courseId, moduleId);
    const firstUnsolved = nextMod.problems.find((p) => !progress.completedProblemIds.includes(p.id));
    setSelectedItemId(firstUnsolved?.id ?? nextMod.problems[0]?.id ?? '');
  }, [courseId, onSelectModule, progress.completedProblemIds]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onPopstate = () => {
      const parsed = parseWorkbenchUrl(window.location.pathname, window.location.search);
      if (parsed.itemId) {
        setSelectedItemId(parsed.itemId);
        setCramFocusView('lab');
      } else {
        setCramFocusView('studio');
      }
    };
    window.addEventListener('popstate', onPopstate);
    return () => window.removeEventListener('popstate', onPopstate);
  }, []);

  const syncFocusUrl = useCallback(
    (moduleId: string, itemId?: string) => {
      if (typeof window === 'undefined') return;
      const current = parseWorkbenchUrl(window.location.pathname, window.location.search);
      const url = buildWorkbenchUrl({
        courseId,
        moduleId,
        mathTab: activeCourseTab,
        cramSub: current.cramSub,
        itemId,
      });
      syncBrowserUrl(url, 'push');
    },
    [activeCourseTab, courseId]
  );

  const handleSelectProblem = useCallback((moduleId: string, problemId: string) => {
    if (moduleId !== activeModule.id) onSelectModule(moduleId);
    setSelectedItemId(problemId);
    setCramFocusView('lab');
    syncFocusUrl(moduleId, problemId);
  }, [activeModule.id, onSelectModule, syncFocusUrl]);

  const handleSelectTrap = useCallback((moduleId: string, trapId: string) => {
    if (moduleId !== activeModule.id) onSelectModule(moduleId);
    setSelectedItemId(trapId);
    setCramFocusView('lab');
    syncFocusUrl(moduleId, trapId);
  }, [activeModule.id, onSelectModule, syncFocusUrl]);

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
      const prefix = isSignals ? 'sns' : 'prob';
      const itemOrdinal = isTrap
        ? Math.max(1, targetMod.traps.findIndex((t) => t.id === itemId) + 1)
        : Math.max(1, targetMod.problems.findIndex((p) => p.id === itemId) + 1);
      const elapsedMs = Math.max(0, Math.min(3_600_000, Date.now() - itemOpenedAtRef.current));
      recordCloudAttempt({
        courseId,
        unitId: targetMod.id,
        problemId: itemId,
        microSkillId: isTrap
          ? `${prefix}-m${targetMod.number}-trap${itemOrdinal}`
          : `${prefix}-m${targetMod.number}-kc${itemOrdinal}`,
        modality: isTrap ? 'exam-trap' : 'math-problem',
        lessonId: targetMod.number,
        passed,
        durationMs: elapsedMs,
        ...(meta?.errorCode ? { errorCode: meta.errorCode } : {}),
      });
    },
    [activeItem, activeModule, courseId, isSignals, onRecordAttempt, recordCloudAttempt]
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
      setSelectedItemId(next.kind === 'problem' ? next.problem.id : next.trap.id);
      return;
    }
    const modIndex = courseSpec.modules.findIndex((m) => m.id === activeModule.id);
    if (modIndex >= 0 && modIndex < courseSpec.modules.length - 1) {
      handleSelectModule(courseSpec.modules[modIndex + 1].id);
    }
  }, [
    activeItemId, activeModule.id, courseId, courseSpec.modules, currentIdx,
    handleSelectModule, handleSelectProblem, handleSelectTrap,
    isCramTabActive, orderedItems, progress,
  ]);

  const isSolved =
    activeItem.kind === 'problem'
      ? progress.completedProblemIds.includes(activeItem.problem.id)
      : progress.passedTrapIds.includes(activeItem.trap.id);

  const hasNextItem =
    currentIdx < orderedItems.length - 1 || activeModule.number < courseSpec.modules.length;

  const guideQuickPrompts = useMemo(() => buildMathGuideQuickPrompts(activeModule, activeItem), [activeItem, activeModule]);

  const showBrowse = cramFocusView === 'studio';
  const showSolve = cramFocusView === 'lab';
  const isCramSessionActive = isGuidedLessonActive || isMockExamActive || isBlitzActive;
  const isInFocusedSession = showSolve || isCramSessionActive;

  useEffect(() => {
    onFocusedSessionChange?.(isInFocusedSession);
    return () => onFocusedSessionChange?.(false);
  }, [isInFocusedSession, onFocusedSessionChange]);

  const handleSessionTabHidden = useCallback(() => {
    if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('rbw:cram-clock-pause'));
  }, []);
  const handleSessionResume = useCallback(() => {
    if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('rbw:cram-clock-resume'));
  }, []);
  const { reentryPrompt, dismissReentry } = useSessionFocusGuard({
    isActive: isInFocusedSession, onTabHidden: handleSessionTabHidden, onResume: handleSessionResume,
  });
  const backLabel = activeCourseTab === 'cram' ? '1-Day Cram' : activeCourseTab === 'bank' ? 'Problem Bank' : `Module ${activeModule.number}`;
  const progressLabel = `${Math.max(1, currentIdx + 1)}/${orderedItems.length}`;
  const chatPlaceholder = isSignals
    ? `Ask AI Guide about Module ${activeModule.number} (${activeModule.weekLabel}), poles/ROC, convolution, Fourier, or exam traps...`
    : `Ask AI Guide about Module ${activeModule.number} (${activeModule.weekLabel}), Bayes' theorem, integrals, or exam traps...`;
  const handleCourseTabChange = useCallback((nextTab: RoutableMathTab) => {
    setActiveCourseTab((prev) => {
      if (prev !== nextTab) setCramFocusView('studio');
      return nextTab;
    });
    onActiveMathTabChange?.(nextTab);
  }, [onActiveMathTabChange]);

  return (
    <div className="flex-1 min-h-0 flex flex-col overflow-hidden relative">
      {reentryPrompt && <SessionReentryBar prompt={reentryPrompt} onResume={dismissReentry} />}
      {/* Clean Single-Column Browse vs. Focused Problem Session */}
      <main
        id="workbench-main-grid"
        data-testid="math-workbench-main"
        className={`flex-1 min-h-0 min-w-0 grid grid-cols-1 overflow-hidden transition-[padding] ${cramDrawer === 'calculator' ? 'lg:pr-[420px]' : ''}`}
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
                  cramContent={
                    <ProbabilityCramStudio
                      pack={getMathCramPack(courseId)}
                      progress={progress}
                      activeItemId={activeItem.kind === 'trap' ? activeItem.trap.id : activeItem.problem.id}
                      isTabActive={isCramTabActive && showBrowse}
                      hideStudioChrome={isCramSessionActive}
                      externalDraftValue={isMockExamActive ? scratchpadPaste : null}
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
                  }
                bankContent={
                  <div className="space-y-4">
                    {customAuthoringEnabled && isAddCustomOpen && (
                      <CustomMathProblemForm
                        key={editingCustomProblem?.id ?? `new-${courseId}-problem`}
                        courseId={courseId}
                        defaultModuleId={activeModule.id}
                        isCloudSignedIn={isCloudSignedIn}
                        initialProblem={editingCustomProblem}
                        onSave={(problem, cloudRecord) => {
                          saveCustomProblem(cloudRecord);
                          setIsAddCustomOpen(false);
                          setEditingCustomProblem(null);
                          handleSelectProblem(problem.moduleId, problem.id);
                        }}
                        onCancel={() => { setIsAddCustomOpen(false); setEditingCustomProblem(null); }}
                      />
                    )}
                    <CourseProblemBankPanel
                      courseId={courseId}
                      courseTitle={courseCatalogEntry.shortTitle}
                      customProblems={customProblems}
                      recentAttempts={recentAttempts.filter((a) => a.courseId === courseId)}
                      isSolved={isBankRecordSolved}
                      onSelectRecord={handleSelectBankRecord}
                      onEditCustom={(rec) => {
                        if (!rec.customMathProblem) return;
                        setEditingCustomProblem(rec.customMathProblem);
                        setIsAddCustomOpen(true);
                      }}
                      onDeleteCustom={deleteCustomProblem}
                      onOpenAddCustom={customAuthoringEnabled ? () => { setEditingCustomProblem(null); setIsAddCustomOpen((v) => !v); } : undefined}
                      activeRecordId={activeItemId}
                    />
                  </div>
                }
                onSelectModule={handleSelectModule}
                onSelectProblem={handleSelectProblem}
                onSelectTrap={handleSelectTrap}
              />
            </PaneErrorBoundary>
          </div>
        </div>

        {showSolve && (
          <div className="flex flex-col h-full min-h-0 min-w-0 overflow-hidden bg-[var(--surface-canvas)]">
            <div className="flex-1 min-h-0 overflow-hidden">
              <PaneErrorBoundary paneName="Math Problem Lab">
                <MathProblemLab
                  module={activeModule}
                  activeItem={activeItem}
                  isSolved={isSolved}
                  masteryTier={progress.masteryTierByItemId?.[activeItemId]}
                  confidenceRating={progress.confidenceByItemId?.[activeItemId]}
                  externalDraftValue={isMockExamActive ? null : scratchpadPaste}
                  hasNextItem={hasNextItem}
                  onMarkProblemPassed={onMarkProblemPassed}
                  onMarkTrapPassed={onMarkTrapPassed}
                  onSetConfidence={onSetConfidence}
                  onAskCoach={handleAskCoach}
                  onRecordAttempt={handleRecordMathAttempt}
                  onNextItem={handleNextItem}
                  backLabel={backLabel}
                  progressLabel={progressLabel}
                  onBack={() => { setCramFocusView('studio'); syncFocusUrl(activeModule.id, undefined); }}
                />
              </PaneErrorBoundary>
            </div>
          </div>
        )}
      </main>

      <MathCramToolDrawers
        courseId={courseId}
        courseSpec={courseSpec}
        activeItemId={activeItemId}
        activeDrawer={cramDrawer}
        noHintsMode={isMockExamActive || isBlitzActive}
        aiCoachEnabled={aiCoachEnabled}
        isFocusSession={isInFocusedSession}
        onChangeDrawer={setCramDrawer}
        onUseScratchpadResult={(text) => setScratchpadPaste({ text, seq: Date.now() })}
        courseContextPrefix={buildMathMentorContext({
          courseId, courseSpec, activeModule, activeItem, progress, recentAttempts, isCramMode: isCramTabActive,
        })}
        quickPrompts={guideQuickPrompts}
        chatPlaceholder={chatPlaceholder}
        guidePrefillRequest={guidePrefill}
      />
    </div>
  );
});

export default MathWorkbenchWorkspace;
