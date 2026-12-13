import { memo } from 'react';
import type { CramPaceMode, CramScheduleState } from '../../hooks/math/useProbabilityCramSchedule';
import type { MathCourseProgress, MathMasteryTier } from '../../types/course';
import type { MathCramPack } from '../../types/mathCramPack';
import type { StagePlacement } from '../../utils/math/cramDiagnosticEngine';
import type { computeStagePacing } from '../../utils/math/cramScheduleHelpers';
import type { pickIntradayRecallItem, ProbabilityCramReadiness } from '../../utils/math/probabilityCramEngine';
import { ProbabilityBreakInterstitial, type BreakFinishOutcome } from './ProbabilityBreakInterstitial';
import { ProbabilityCramKickoffCard } from './ProbabilityCramKickoffCard';
import { ProbabilityCramSpineView } from './ProbabilityCramSpineView';
import { ProbabilityGuidedStageLesson } from './ProbabilityGuidedStageLesson';
import { ProbabilityIntradayRecallGate } from './ProbabilityIntradayRecallGate';
import { ProbabilityStagePulseCard, type StagePulseRating } from './ProbabilityStagePulseCard';

interface ProbabilityCramSpineTabProps {
  pack: MathCramPack;
  progress: MathCourseProgress;
  readiness: ProbabilityCramReadiness;
  schedule: CramScheduleState;
  pacing: ReturnType<typeof computeStagePacing>;
  stageBudgetMinutes: Record<number, number>;
  hasConfiguredDay: boolean;
  showKickoffEditor: boolean;
  activeItemId?: string;
  activeBreak: { afterStageNumber: number; durationMinutes: number; isAdHoc?: boolean } | null;
  pendingRecallGate: { stageId: string; stageNumber: number; onProceed: () => void } | null;
  pendingRecallItem: ReturnType<typeof pickIntradayRecallItem>;
  activeGuidedStageId: string | null;
  activeGuidedStepIdx?: number;
  defaultBreakMin: number;
  completedProblemSet: ReadonlySet<string>;
  passedTrapSet: ReadonlySet<string>;
  completedGuidedStageSet: ReadonlySet<string>;
  pulsedStageIds: readonly string[];
  firstGlobalUnsolvedTrap: { moduleId: string; trapId: string } | null;
  timerPhase: 'idle' | 'focus' | 'break';
  timerIsRunning: boolean;
  timerActiveTitle: string | null;
  timerRemainingSeconds: number;
  onFinishBreak: (outcome?: BreakFinishOutcome) => void;
  onClearPendingRecall: () => void;
  onCompleteRecallWarmup: (stageId: string, onProceed: () => void) => void;
  onCompleteGuidedStage: (stageId: string) => void;
  onCloseGuidedStage: () => void;
  onLaunchItem: (moduleId: string, itemId: string, kind: 'problem' | 'trap') => void;
  onSelectTrap: (moduleId: string, trapId: string) => void;
  onOpenMock: () => void;
  onOpenTree: () => void;
  onResetSchedule: () => void;
  onConfirmKickoff: (
    paceMode: CramPaceMode,
    customTargetFinishMs?: number | null,
    stagePlacements?: Partial<Record<number, StagePlacement>>,
    passedItems?: Array<{ kind: 'problem' | 'trap'; itemId: string }>
  ) => void;
  onCloseKickoffEditor: () => void;
  onRecordPulse: (stageNumber: number, rating: StagePulseRating) => void;
  onAskCoach?: (prompt: string) => void;
  onStartGuidedLesson: (stageId: string, initialStepIdx?: number) => void;
  onStartStageTimer: (stageNumber: number, title: string, durationMinutes: number, firstModuleId: string) => void;
  onTriggerBreak: (afterStageNumber: number) => void;
  onMarkProblemPassed: (problemId: string, tier?: MathMasteryTier) => void;
}

export const ProbabilityCramSpineTab = memo(function ProbabilityCramSpineTab(
  props: ProbabilityCramSpineTabProps
) {
  const {
    pack,
    progress,
    readiness,
    schedule,
    pacing,
    stageBudgetMinutes,
    hasConfiguredDay,
    showKickoffEditor,
    activeItemId,
    activeBreak,
    pendingRecallGate,
    pendingRecallItem,
    activeGuidedStageId,
    activeGuidedStepIdx = 0,
    defaultBreakMin,
    completedProblemSet,
    passedTrapSet,
    completedGuidedStageSet,
    pulsedStageIds,
    firstGlobalUnsolvedTrap,
    timerPhase,
    timerIsRunning,
    timerActiveTitle,
    timerRemainingSeconds,
    onFinishBreak,
    onClearPendingRecall,
    onCompleteRecallWarmup,
    onCompleteGuidedStage,
    onCloseGuidedStage,
    onLaunchItem,
    onSelectTrap,
    onOpenMock,
    onOpenTree,
    onResetSchedule,
    onConfirmKickoff,
    onCloseKickoffEditor,
    onRecordPulse,
    onAskCoach,
    onStartGuidedLesson,
    onStartStageTimer,
    onTriggerBreak,
    onMarkProblemPassed,
  } = props;

  if (activeBreak !== null) {
    return (
      <ProbabilityBreakInterstitial
        afterStageNumber={activeBreak.afterStageNumber}
        durationMinutes={activeBreak.durationMinutes}
        isAdHoc={activeBreak.isAdHoc}
        takeaways={pack.breakTakeaways}
        onFinishBreak={onFinishBreak}
      />
    );
  }

  if (pendingRecallGate && pendingRecallItem) {
    return (
      <ProbabilityIntradayRecallGate
        courseId={pack.courseId}
        targetStageNumber={pendingRecallGate.stageNumber}
        modules={pack.modules}
        recallItem={pendingRecallItem}
        onMarkProblemPassed={onMarkProblemPassed}
        onBack={onClearPendingRecall}
        onCompleteWarmup={() => onCompleteRecallWarmup(pendingRecallGate.stageId, pendingRecallGate.onProceed)}
      />
    );
  }

  if (activeGuidedStageId && pack.guidedLessons[activeGuidedStageId]) {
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
        initialStepIdx={activeGuidedStepIdx}
        pacingLabel={hasConfiguredDay ? pacing.label : undefined}
        firstAnchor={nextA}
        firstTrap={nextTId ? { moduleId: nextTId.replace(/-t\d+$/, ''), trapId: nextTId } : null}
        onCompleteLesson={() => onCompleteGuidedStage(activeGuidedStageId)}
        onBack={onCloseGuidedStage}
        onLaunchAnchor={(m, id, k) => {
          onCompleteGuidedStage(activeGuidedStageId);
          onCloseGuidedStage();
          onLaunchItem(m, id, k);
        }}
        onLaunchTrap={(m, t) => {
          onCompleteGuidedStage(activeGuidedStageId);
          onCloseGuidedStage();
          onSelectTrap(m, t);
        }}
        onLaunchMock={() => {
          onCompleteGuidedStage(activeGuidedStageId);
          onCloseGuidedStage();
          onOpenMock();
        }}
      />
    );
  }

  if (!hasConfiguredDay || showKickoffEditor) {
    return (
      <ProbabilityCramKickoffCard
        initialPaceMode={schedule.paceMode}
        initialTargetFinishMs={schedule.targetFinishMs}
        pack={pack}
        progress={progress}
        onResetPlan={hasConfiguredDay ? onResetSchedule : undefined}
        onConfirm={onConfirmKickoff}
        onCancel={hasConfiguredDay ? onCloseKickoffEditor : undefined}
      />
    );
  }

  const completedNeedingPulse = readiness.stages.find(
    (s) =>
      s.stage.stageNumber <= 4 &&
      s.completedPct === 100 &&
      !pulsedStageIds.includes(`stage-${s.stage.stageNumber}`)
  );

  let pulseCard = null;
  if (completedNeedingPulse) {
    const stNum = completedNeedingPulse.stage.stageNumber;
    const spentMin = (schedule.stageElapsedMs[stNum] ?? 0) / 60_000;
    const hasShaky = completedNeedingPulse.stage.anchors.some(
      (a) =>
        progress.confidenceByItemId?.[a.itemId] === 'shaky' ||
        progress.confidenceByItemId?.[a.itemId] === 'guessed'
    );
    const isRushedStage = hasShaky && spentMin < (stageBudgetMinutes[stNum] ?? 60) * 0.25;
    pulseCard = (
      <ProbabilityStagePulseCard
        stageId={completedNeedingPulse.stage.id}
        stageNumber={stNum}
        stageTitle={completedNeedingPulse.stage.title}
        feynmanPrompt={pack.feynmanPrompts[stNum]}
        isRushedStage={isRushedStage}
        onRecordPulse={onRecordPulse}
        onAskCoach={(prompt) => onAskCoach?.(prompt)}
      />
    );
  }

  return (
    <>
      {pulseCard}
      <ProbabilityCramSpineView
        readiness={readiness}
        activeItemId={activeItemId}
        completedProblemSet={completedProblemSet}
        passedTrapSet={passedTrapSet}
        masteryTierByItemId={progress.masteryTierByItemId}
        completedGuidedStageSet={completedGuidedStageSet}
        guidedLessons={pack.guidedLessons}
        finderTitle={pack.finderTitle}
        stageBudgetMinutes={stageBudgetMinutes}
        fastTrackEnabled={schedule.fastTrackEnabled}
        defaultBreakMin={defaultBreakMin}
        timerPhase={timerPhase}
        timerIsRunning={timerIsRunning}
        timerActiveTitle={timerActiveTitle}
        timerRemainingSeconds={timerRemainingSeconds}
        firstGlobalUnsolvedTrap={firstGlobalUnsolvedTrap}
        onStartGuidedLesson={onStartGuidedLesson}
        onLaunchItem={onLaunchItem}
        onStartStageTimer={onStartStageTimer}
        onTriggerBreak={onTriggerBreak}
        onOpenMock={onOpenMock}
        onOpenTree={onOpenTree}
      />
    </>
  );
});
