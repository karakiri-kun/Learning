import { memo, useCallback, useEffect, useMemo, useState } from 'react';
import { usePlannerState } from '../../context/WorkbenchContext';
import { getCramScheduleStorageKey, PROBABILITY_CRAM_PACK } from '../../data/courses/mathCramPacks';
import { useProbabilityCramSchedule } from '../../hooks/math/useProbabilityCramSchedule';
import type {
  MathCourseProgress,
  MathCramMilestoneField,
  MathMasteryTier,
} from '../../types/course';
import type { MathCramPack } from '../../types/mathCramPack';
import {
  computeProbabilityCramReadiness,
  pickIntradayRecallItem,
} from '../../utils/math/probabilityCramEngine';
import {
  buildWorkbenchUrl,
  parseWorkbenchUrl,
  syncBrowserUrl,
  type RoutableCramSubTab,
} from '../../utils/urlRouter';
import { ProbabilityBreakInterstitial, type BreakFinishOutcome } from './ProbabilityBreakInterstitial';
import { playTactileCue } from '../../utils/audioChime';
import { recordFsrsReviewEvent } from '../../utils/fsrs/fsrsRuntime';
import { ProbabilityCramDecisionTree } from './ProbabilityCramDecisionTree';
import { ProbabilityCramHeader } from './ProbabilityCramHeader';
import { ProbabilityCramKickoffCard } from './ProbabilityCramKickoffCard';
import { ProbabilityCramMockExam, type MockAttemptMeta } from './ProbabilityCramMockExam';
import { ProbabilityCramSpineView } from './ProbabilityCramSpineView';
import { ProbabilityGuidedStageLesson } from './ProbabilityGuidedStageLesson';
import { ProbabilityIntradayRecallGate } from './ProbabilityIntradayRecallGate';
import { ProbabilityStagePulseCard, type StagePulseRating } from './ProbabilityStagePulseCard';

type CramSubView = RoutableCramSubTab;

function loadStringArrayFromStorage(key: string): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

interface ProbabilityCramStudioProps {
  pack?: MathCramPack;
  progress: MathCourseProgress;
  activeItemId?: string;
  isTabActive?: boolean;
  hideStudioChrome?: boolean;
  externalDraftValue?: { text: string; seq: number } | null;
  onGuidedLessonActiveChange?: (active: boolean) => void;
  onMockActiveChange?: (active: boolean) => void;
  onBlitzActiveChange?: (active: boolean) => void;
  onSelectProblem: (moduleId: string, problemId: string) => void;
  onSelectTrap: (moduleId: string, trapId: string) => void;
  onMarkProblemPassed: (problemId: string, tier?: MathMasteryTier) => void;
  onMarkTrapPassed: (trapId: string, tier?: MathMasteryTier) => void;
  onMarkCramMilestone?: (field: MathCramMilestoneField, id: string) => void;
  onRecordAttempt: (itemId: string, passed?: boolean, meta?: MockAttemptMeta) => void;
  onAskCoach?: (prompt: string) => void;
}

export const ProbabilityCramStudio = memo(function ProbabilityCramStudio({
  pack = PROBABILITY_CRAM_PACK,
  progress,
  activeItemId,
  isTabActive = true,
  hideStudioChrome = false,
  externalDraftValue,
  onGuidedLessonActiveChange,
  onMockActiveChange,
  onBlitzActiveChange,
  onSelectProblem,
  onSelectTrap,
  onMarkProblemPassed,
  onMarkTrapPassed,
  onMarkCramMilestone,
  onRecordAttempt,
  onAskCoach,
}: ProbabilityCramStudioProps) {
  const { state: plannerState, onStartFocusBlock, onPauseTimer } = usePlannerState();
  const [subView, setSubViewState] = useState<CramSubView>(() => {
    if (typeof window === 'undefined') return 'spine';
    return parseWorkbenchUrl(window.location.pathname, window.location.search).cramSub ?? 'spine';
  });
  const scheduleStorageKey = getCramScheduleStorageKey(pack.courseId);

  const [activeGuidedStageId, setActiveGuidedStageId] = useState<string | null>(null);
  const completedGuidedStageIds = progress.completedGuidedStageIds ?? [];
  const clearedRecallStageIds = progress.clearedRecallStageIds ?? [];
  const pulsedStageIds = progress.pulsedStageIds ?? [];

  // One-time seamless migration of legacy local-only cram keys into synced MathCourseProgress
  useEffect(() => {
    if (!onMarkCramMilestone || typeof window === 'undefined') return;
    const legacyPairs: Array<[string, MathCramMilestoneField]> = [
      [`${pack.storagePrefix}_guided_stages_v1`, 'completedGuidedStageIds'],
      [`${pack.storagePrefix}_recall_cleared_v1`, 'clearedRecallStageIds'],
      [`${pack.storagePrefix}_stage_pulse_v1`, 'pulsedStageIds'],
    ];
    for (const [key, field] of legacyPairs) {
      const legacy = loadStringArrayFromStorage(key);
      if (legacy.length > 0) {
        for (const id of legacy) onMarkCramMilestone(field, id);
        try { window.localStorage.removeItem(key); } catch { /* ignore */ }
      }
    }
  }, [onMarkCramMilestone, pack.storagePrefix]);

  const handleRecordStagePulse = useCallback(
    (stageNumber: number, rating: StagePulseRating) => {
      onMarkCramMilestone?.('pulsedStageIds', `stage-${stageNumber}`);
      if (typeof window !== 'undefined') {
        try {
          const key = `${pack.storagePrefix}_pulse_ratings_v1`;
          const prev = JSON.parse(window.localStorage.getItem(key) ?? '{}') as Record<string, StagePulseRating>;
          prev[`stage-${stageNumber}`] = rating;
          window.localStorage.setItem(key, JSON.stringify(prev));
        } catch { /* ignore storage errors */ }
      }
      if (rating === 'still-fuzzy' || rating === 'too-fast') {
        const st = pack.stages.find((s) => s.stageNumber === stageNumber);
        const count = rating === 'still-fuzzy' ? 2 : 1;
        for (const a of (st?.anchors ?? []).filter((x) => x.kind === 'problem').slice(0, count)) {
          recordFsrsReviewEvent({ courseId: pack.courseId, itemId: a.itemId, rating: 2, force: true });
        }
      }
    },
    [onMarkCramMilestone, pack.courseId, pack.stages, pack.storagePrefix]
  );
  const [pendingRecallGate, setPendingRecallGate] = useState<{
    stageId: string;
    stageNumber: number;
    onProceed: () => void;
  } | null>(null);
  const [showKickoffEditor, setShowKickoffEditor] = useState(false);
  const [activeBreak, setActiveBreak] = useState<{
    afterStageNumber: number;
    durationMinutes: number;
    isAdHoc?: boolean;
  } | null>(null);

  const markRecallStageCleared = useCallback(
    (stageId: string) => onMarkCramMilestone?.('clearedRecallStageIds', stageId),
    [onMarkCramMilestone]
  );

  const markGuidedStageComplete = useCallback(
    (stageId: string) => onMarkCramMilestone?.('completedGuidedStageIds', stageId),
    [onMarkCramMilestone]
  );

  const setSubView = useCallback(
    (next: CramSubView) => {
      setSubViewState(next);
      if (typeof window === 'undefined') return;
      const url = buildWorkbenchUrl({
        courseId: pack.courseId,
        moduleId: progress.activeModuleId,
        mathTab: 'cram',
        cramSub: next,
      });
      syncBrowserUrl(url, 'push');
    },
    [pack.courseId, progress.activeModuleId]
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onPopstate = () => {
      const parsed = parseWorkbenchUrl(window.location.pathname, window.location.search);
      if (parsed.mathTab === 'cram') {
        setSubViewState(parsed.cramSub ?? 'spine');
      }
    };
    window.addEventListener('popstate', onPopstate);
    return () => window.removeEventListener('popstate', onPopstate);
  }, []);

  const [fastTrackMirror, setFastTrackMirror] = useState(false);
  const readiness = useMemo(
    () => computeProbabilityCramReadiness(progress, pack.stages, pack.modules, { fastTrackEnabled: fastTrackMirror }),
    [fastTrackMirror, pack.modules, pack.stages, progress]
  );
  const currentStageNumber = readiness.nextTarget?.stageNumber ?? 5;
  const stagePctByNum = useMemo(
    () => Object.fromEntries(readiness.stages.map((s) => [s.stage.stageNumber, s.completedPct])),
    [readiness.stages]
  );
  const {
    schedule, hasConfiguredDay, isClockRunning, autoPausedReason, bankedMinutes, pacing, stageBudgetMinutes,
    startDayPlan, resetSchedule, startStageClock, pauseStageClock, resumeStageClock,
    enableFastTrack, toggleFastTrack, extendFinishTime, rebalanceRemainingStages,
    markBreakCompleted, toggleFlowMode, recordBreakDuration,
  } = useProbabilityCramSchedule(currentStageNumber, scheduleStorageKey, stagePctByNum);
  useEffect(() => {
    if (fastTrackMirror !== schedule.fastTrackEnabled) setFastTrackMirror(schedule.fastTrackEnabled);
  }, [fastTrackMirror, schedule.fastTrackEnabled]);

  const defaultBreakMin = schedule.paceMode === 'emergency' ? 5 : schedule.paceMode === 'compressed' ? 10 : 15;
  // Auto-trigger consolidation break once Stage 2 or Stage 4 hits 100% (skipped in Flow Mode)
  const stage2Pct = readiness.stages[1]?.completedPct ?? 0;
  const stage4Pct = readiness.stages[3]?.completedPct ?? 0;
  useEffect(() => {
    if (!hasConfiguredDay || activeBreak !== null || schedule.flowModeEnabled) return;
    if (stage2Pct === 100 && !schedule.completedBreaksAfterStage.includes(2)) {
      pauseStageClock(); playTactileCue('stage-unlock');
      setActiveBreak({ afterStageNumber: 2, durationMinutes: defaultBreakMin });
    } else if (stage4Pct === 100 && !schedule.completedBreaksAfterStage.includes(4)) {
      pauseStageClock(); playTactileCue('stage-unlock');
      setActiveBreak({ afterStageNumber: 4, durationMinutes: defaultBreakMin });
    }
  }, [activeBreak, defaultBreakMin, hasConfiguredDay, pauseStageClock, schedule.completedBreaksAfterStage, schedule.flowModeEnabled, stage2Pct, stage4Pct]);

  useEffect(() => {
    onGuidedLessonActiveChange?.(
      Boolean((activeGuidedStageId || pendingRecallGate || activeBreak !== null) && subView === 'spine')
    );
    return () => onGuidedLessonActiveChange?.(false);
  }, [activeBreak, activeGuidedStageId, onGuidedLessonActiveChange, pendingRecallGate, subView]);

  const handleMockActiveChange = useCallback(
    (active: boolean) => {
      if (active && plannerState.timer.isRunning) {
        onPauseTimer();
      }
      onMockActiveChange?.(active);
    },
    [onMockActiveChange, onPauseTimer, plannerState.timer.isRunning]
  );
  const completedProblemSet = useMemo(() => new Set(progress.completedProblemIds), [progress.completedProblemIds]);
  const passedTrapSet = useMemo(() => new Set(progress.passedTrapIds), [progress.passedTrapIds]);
  const completedGuidedStageSet = useMemo(() => new Set(completedGuidedStageIds), [completedGuidedStageIds]);

  const firstGlobalUnsolvedTrap = useMemo(() => {
    for (const mod of pack.modules) {
      for (const trap of mod.traps) {
        if (!passedTrapSet.has(trap.id)) {
          return { moduleId: mod.id, trapId: trap.id };
        }
      }
    }
    return null;
  }, [pack.modules, passedTrapSet]);

  const handleStartGuidedLesson = useCallback(
    (stageId: string) => {
      const stageSummary = readiness.stages.find((s) => s.stage.id === stageId);
      const stageNumber = stageSummary?.stage.stageNumber ?? 1;
      startStageClock(stageNumber);
      if (
        (stageNumber === 3 || stageNumber === 4) &&
        !clearedRecallStageIds.includes(stageId) &&
        pickIntradayRecallItem(stageNumber, progress, pack.stages, { courseId: pack.courseId })
      ) {
        setPendingRecallGate({
          stageId,
          stageNumber,
          onProceed: () => setActiveGuidedStageId(stageId),
        });
        return;
      }
      setActiveGuidedStageId(stageId);
    },
    [clearedRecallStageIds, pack.stages, progress, readiness.stages, startStageClock]
  );

  const pendingRecallItem = useMemo(
    () =>
      pendingRecallGate
        ? pickIntradayRecallItem(pendingRecallGate.stageNumber, progress, pack.stages, {
            courseId: pack.courseId,
          })
        : null,
    [pack.courseId, pack.stages, pendingRecallGate, progress]
  );
  const handleLaunchItem = useCallback(
    (moduleId: string, itemId: string, kind: 'problem' | 'trap') => {
      startStageClock(currentStageNumber);
      if (kind === 'trap') onSelectTrap(moduleId, itemId);
      else onSelectProblem(moduleId, itemId);
    },
    [currentStageNumber, onSelectProblem, onSelectTrap, startStageClock]
  );

  const handleStartStageTimer = useCallback(
    (stageNumber: number, title: string, durationMinutes: number, firstModuleId: string) => {
      const parsedModNum = Number(firstModuleId.replace(/^[a-z]+-m/, ''));
      onStartFocusBlock({
        courseId: pack.courseId,
        lessonId: Number.isFinite(parsedModNum) && parsedModNum > 0 ? parsedModNum : stageNumber,
        title: `1-Day Cram Stage ${stageNumber}: ${title}`,
        durationMinutes,
      });
    },
    [onStartFocusBlock, pack.courseId]
  );

  const handleFinishBreak = (outcome?: BreakFinishOutcome) => {
    if (outcome) {
      recordBreakDuration(outcome.actualMinutes);
      if (outcome.resolution === 'extend' && outcome.overrunMinutes > 0) extendFinishTime(outcome.overrunMinutes);
      else if (outcome.resolution === 'compress') rebalanceRemainingStages();
    }
    if (activeBreak && !activeBreak.isAdHoc) markBreakCompleted(activeBreak.afterStageNumber);
    setActiveBreak(null);
  };

  return (
    <div data-testid="probability-cram-studio" className="max-w-3xl mx-auto space-y-6">
      {/* Tier 1: Borderless Orientation Header + 5-Segment Stage Bar + Live Pacing Pill */}
      {!hideStudioChrome && (
        <ProbabilityCramHeader
          subView={subView} planTitle={pack.planTitle}
          courseRangeLabel={pack.courseRangeLabel} subtitle={pack.subtitle}
          fastTrackBannerCopy={pack.fastTrackBannerCopy}
          finderTitle={pack.finderTitle} finderDescription={pack.finderDescription}
          stageShortNames={pack.stageShortNames} readiness={readiness}
          currentStageNumber={currentStageNumber} completedGuidedStageSet={completedGuidedStageSet}
          hasConfiguredDay={hasConfiguredDay} paceMode={schedule.paceMode}
          targetFinishMs={schedule.targetFinishMs} fastTrackEnabled={schedule.fastTrackEnabled}
          flowModeEnabled={Boolean(schedule.flowModeEnabled)}
          isClockRunning={isClockRunning} autoPausedReason={autoPausedReason} bankedMinutes={bankedMinutes} pacing={pacing}
          onBackToPlan={() => setSubView('spine')}
          onToggleKickoffEditor={() => setShowKickoffEditor((v) => !v)}
          onEnableFastTrack={enableFastTrack} onToggleFastTrack={() => toggleFastTrack()}
          onToggleFlowMode={() => toggleFlowMode()}
          onStartAdHocBreak={(mins) => { pauseStageClock(); setActiveBreak({ afterStageNumber: currentStageNumber, durationMinutes: mins, isAdHoc: true }); }}
          onExtendFinish={extendFinishTime} onRebalanceRemaining={rebalanceRemainingStages}
          onPauseClock={pauseStageClock} onResumeClock={resumeStageClock}
        />
      )}

      {/* Active Brain Consolidation / Ad-Hoc Recovery Break */}
      {subView === 'spine' && activeBreak !== null && (
        <ProbabilityBreakInterstitial
          afterStageNumber={activeBreak.afterStageNumber}
          durationMinutes={activeBreak.durationMinutes}
          isAdHoc={activeBreak.isAdHoc}
          takeaways={pack.breakTakeaways}
          onFinishBreak={handleFinishBreak}
        />
      )}

      {/* 60-Second Intraday Cold Recall Warmup (Before Stage 3 & Stage 4) */}
      {subView === 'spine' && activeBreak === null && pendingRecallGate && pendingRecallItem && (
        <ProbabilityIntradayRecallGate
          courseId={pack.courseId}
          targetStageNumber={pendingRecallGate.stageNumber}
          modules={pack.modules}
          recallItem={pendingRecallItem}
          onMarkProblemPassed={onMarkProblemPassed}
          onBack={() => setPendingRecallGate(null)}
          onCompleteWarmup={() => {
            const proceed = pendingRecallGate.onProceed;
            markRecallStageCleared(pendingRecallGate.stageId);
            setPendingRecallGate(null);
            proceed();
          }}
        />
      )}

      {/* Active Guided Stage Lesson (Full-Focus Session) */}
      {subView === 'spine' && activeBreak === null && !pendingRecallGate && activeGuidedStageId && pack.guidedLessons[activeGuidedStageId] && (() => {
        const stSummary = readiness.stages.find((s) => s.stage.id === activeGuidedStageId);
        if (!stSummary) return null;
        const nextA =
          stSummary.stage.anchors.find((a) =>
            a.kind === 'trap' ? !passedTrapSet.has(a.itemId) : !completedProblemSet.has(a.itemId)
          ) ??
          stSummary.stage.anchors[0] ??
          null;
        const nextTId =
          stSummary.stage.examTrapIds.find((id) => !passedTrapSet.has(id)) ??
          stSummary.stage.examTrapIds[0];
        return (
          <ProbabilityGuidedStageLesson
            stage={stSummary.stage}
            lesson={pack.guidedLessons[activeGuidedStageId]}
            pacingLabel={hasConfiguredDay ? pacing.label : undefined}
            firstAnchor={nextA}
            firstTrap={nextTId ? { moduleId: nextTId.replace(/-t\d+$/, ''), trapId: nextTId } : null}
            onCompleteLesson={() => markGuidedStageComplete(activeGuidedStageId)}
            onBack={() => setActiveGuidedStageId(null)}
            onLaunchAnchor={(m, id, k) => {
              markGuidedStageComplete(activeGuidedStageId);
              setActiveGuidedStageId(null);
              handleLaunchItem(m, id, k);
            }}
            onLaunchTrap={(m, t) => {
              markGuidedStageComplete(activeGuidedStageId);
              setActiveGuidedStageId(null);
              onSelectTrap(m, t);
            }}
            onLaunchMock={() => {
              markGuidedStageComplete(activeGuidedStageId);
              setActiveGuidedStageId(null);
              setSubView('mock');
            }}
          />
        );
      })()}

      {/* 10-Second Day Kickoff (first launch or when editing pace) */}
      {subView === 'spine' && activeBreak === null && !pendingRecallGate && !activeGuidedStageId && (!hasConfiguredDay || showKickoffEditor) && (
        <ProbabilityCramKickoffCard
          initialPaceMode={schedule.paceMode}
          initialTargetFinishMs={schedule.targetFinishMs}
          pack={pack}
          progress={progress}
          onResetPlan={hasConfiguredDay ? () => { resetSchedule(); setShowKickoffEditor(false); } : undefined}
          onConfirm={(paceMode, customFinishMs, placements, passedItems) => {
            startDayPlan(paceMode, customFinishMs, placements);
            for (const st of pack.stages) {
              const pl = placements?.[st.stageNumber];
              if (pl === 'test-out' || pl === 'drill-only') markGuidedStageComplete(st.id);
            }
            for (const it of passedItems ?? []) {
              if (it.kind === 'trap') onMarkTrapPassed(it.itemId, 'verified');
              else onMarkProblemPassed(it.itemId, 'verified');
            }
            setShowKickoffEditor(false);
          }}
          onCancel={hasConfiguredDay ? () => setShowKickoffEditor(false) : undefined}
        />
      )}

      {/* End-of-Stage Pulse + 1-Sentence Feynman Check (Stages 1-4 upon 100% completion) */}
      {subView === 'spine' && activeBreak === null && !pendingRecallGate && !activeGuidedStageId && hasConfiguredDay && !showKickoffEditor && (() => {
          const completedNeedingPulse = readiness.stages.find(
            (s) => s.stage.stageNumber <= 4 && s.completedPct === 100 && !pulsedStageIds.includes(`stage-${s.stage.stageNumber}`)
          );
          if (!completedNeedingPulse) return null;
          const stNum = completedNeedingPulse.stage.stageNumber;
          const spentMin = (schedule.stageElapsedMs[stNum] ?? 0) / 60_000;
          const hasShaky = completedNeedingPulse.stage.anchors.some(
            (a) => progress.confidenceByItemId?.[a.itemId] === 'shaky' || progress.confidenceByItemId?.[a.itemId] === 'guessed'
          );
          const isRushedStage = hasShaky && spentMin < (stageBudgetMinutes[stNum] ?? 60) * 0.25;
          return (
            <ProbabilityStagePulseCard
              stageNumber={stNum}
              stageTitle={completedNeedingPulse.stage.title}
              feynmanPrompt={pack.feynmanPrompts[stNum]}
              isRushedStage={isRushedStage}
              onRecordPulse={handleRecordStagePulse}
              onAskCoach={(prompt) => onAskCoach?.(prompt)}
            />
          );
        })()}

      {/* Spotlight Hero Card + Calm Roadmap */}
      {subView === 'spine' && activeBreak === null && !pendingRecallGate && !activeGuidedStageId && hasConfiguredDay && !showKickoffEditor && (
        <ProbabilityCramSpineView
          readiness={readiness} activeItemId={activeItemId}
          completedProblemSet={completedProblemSet} passedTrapSet={passedTrapSet}
          masteryTierByItemId={progress.masteryTierByItemId} completedGuidedStageSet={completedGuidedStageSet}
          guidedLessons={pack.guidedLessons} finderTitle={pack.finderTitle}
          stageBudgetMinutes={stageBudgetMinutes} fastTrackEnabled={schedule.fastTrackEnabled}
          timerPhase={plannerState.timer.phase} timerIsRunning={plannerState.timer.isRunning}
          timerActiveTitle={plannerState.timer.activeBlockTitle} timerRemainingSeconds={plannerState.timer.remainingSeconds}
          firstGlobalUnsolvedTrap={firstGlobalUnsolvedTrap}
          onStartGuidedLesson={handleStartGuidedLesson} onLaunchItem={handleLaunchItem}
          onStartStageTimer={handleStartStageTimer}
          onTriggerBreak={(afterStage) => { pauseStageClock(); setActiveBreak({ afterStageNumber: afterStage, durationMinutes: defaultBreakMin }); }}
          onOpenMock={() => setSubView('mock')} onOpenTree={() => setSubView('tree')}
        />
      )}

      <div role="tabpanel" className={subView === 'tree' ? undefined : 'hidden'}>
        <ProbabilityCramDecisionTree
          decisionTree={pack.decisionTree} decisionTreeRootId={pack.decisionTreeRootId}
          blitzItems={pack.blitzItems} blitzTitle={pack.blitzTitle} blitzDescription={pack.blitzDescription}
          isActive={isTabActive && subView === 'tree'}
          onBlitzActiveChange={onBlitzActiveChange} onLaunchItem={handleLaunchItem}
        />
      </div>

      <div role="tabpanel" className={subView === 'mock' ? undefined : 'hidden'}>
        <ProbabilityCramMockExam
          courseId={pack.courseId}
          progress={progress}
          modules={pack.modules}
          storageKey={`${pack.storagePrefix}_cram_mock_session_v1`}
          isVisible={isTabActive && subView === 'mock'}
          externalDraftValue={externalDraftValue}
          onActivePhaseChange={handleMockActiveChange}
          onMarkProblemPassed={onMarkProblemPassed}
          onMarkTrapPassed={onMarkTrapPassed}
          onRecordAttempt={onRecordAttempt}
          onLaunchRemediation={handleLaunchItem}
        />
      </div>
    </div>
  );
});
