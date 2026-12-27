import type { Dispatch, SetStateAction } from 'react';
import { Clock, Flame, Loader2, Zap } from 'lucide-react';
import {
  CAMP_SESSION_ROUNDS,
  getCampRoundLabel,
  type CampFrontierProgress,
} from '../../utils/masteryEngine';
import { useMasteryPaneState } from '../../context/WorkbenchContext';
import { useTrainingCampSession } from '../../hooks/mastery/useTrainingCampSession';
import type {
  ActiveDrillContext,
  DrillConfig,
  LessonSpec,
  MasteryStats,
  TutorMode,
  TutorResponse,
} from '../../types/workbench';
import { CampCodingRoundStage } from './CampCodingRoundStage';
import { CampDebriefView } from './CampDebriefView';
import { CampLobbyView } from './CampLobbyView';
import { CampRoundStage } from './CampRoundStage';

export interface TrainingCampViewProps {
  activeLesson?: LessonSpec;
  completedLessons?: number[];
  errorCountsByLesson?: Record<number, Record<string, number>>;
  masteryStats?: MasteryStats;
  onUpdateMasteryStats?: Dispatch<SetStateAction<MasteryStats>>;
  frontier?: CampFrontierProgress;
  onUpdateFrontier?: Dispatch<SetStateAction<CampFrontierProgress>>;
  isTutorLoading?: boolean;
  tutorLoadingMode?: TutorMode | null;
  drillResponse?: TutorResponse | null;
  drillCheckResult?: TutorResponse | null;
  activeDrill?: ActiveDrillContext | null;
  onDrillConfigChange?: Dispatch<SetStateAction<DrillConfig>>;
  onRunDrill?: (
    mode: 'scratch-challenge' | 'fix-bug' | 'check-code',
    configOverride?: DrillConfig
  ) => void;
  onLoadDrillCode?: (code: string, title: string, drillContext?: ActiveDrillContext) => void;
}

export function TrainingCampView(props: TrainingCampViewProps = {}) {
  const pane = useMasteryPaneState();
  const frontier = props.frontier ?? pane.campFrontier;
  const drillCheckResult =
    props.drillCheckResult !== undefined ? props.drillCheckResult : pane.drillCheckResult;
  const onLoadDrillCode = props.onLoadDrillCode ?? pane.onLoadDrillCode;

  const {
    phase,
    session,
    debrief,
    readiness,
    currentRound,
    activeChallenge,
    activeCodingDrill,
    isGeneratingRound,
    roundSolved,
    roundPassed,
    roundElapsedSec,
    isOvertime,
    selectedVerdict,
    recallInput,
    setRecallInput,
    recallEval,
    selectedFaultLine,
    explainInput,
    setExplainInput,
    explainPriorAttempt,
    explainAttemptCount,
    isGradingExplain,
    explainGrade,
    handleStartCampSession,
    handleVerdictSelect,
    handleSubmitExactRecall,
    handleSelectSpotFaultLine,
    handleSubmitExplainWhy,
    handleForfeitCodingRound,
    handleAdvanceRound,
    handleReturnToLobby,
  } = useTrainingCampSession({
    activeLesson: props.activeLesson ?? pane.activeLesson,
    completedLessons: props.completedLessons ?? pane.completedLessons,
    errorCountsByLesson: props.errorCountsByLesson ?? pane.errorCountsByLesson,
    masteryStats: props.masteryStats ?? pane.masteryStats,
    onUpdateMasteryStats: props.onUpdateMasteryStats ?? pane.onUpdateMasteryStats,
    frontier,
    onUpdateFrontier: props.onUpdateFrontier ?? pane.onUpdateCampFrontier,
    isTutorLoading: props.isTutorLoading ?? pane.isTutorLoading,
    tutorLoadingMode:
      props.tutorLoadingMode !== undefined ? props.tutorLoadingMode : pane.tutorLoadingMode,
    drillResponse:
      props.drillResponse !== undefined ? props.drillResponse : pane.drillResponse,
    drillCheckResult,
    activeDrill: props.activeDrill !== undefined ? props.activeDrill : pane.activeDrill,
    onDrillConfigChange: props.onDrillConfigChange ?? pane.onDrillConfigChange,
    onRunDrill: props.onRunDrill ?? pane.onRunDrill,
    onLoadDrillCode,
  });

  if (phase === 'lobby') {
    return (
      <CampLobbyView
        frontier={frontier}
        readiness={readiness}
        onStartCampSession={handleStartCampSession}
      />
    );
  }

  if (phase === 'debrief' && debrief) {
    return (
      <CampDebriefView
        debrief={debrief}
        session={session}
        onStartCampSession={handleStartCampSession}
        onReturnToLobby={handleReturnToLobby}
      />
    );
  }

  if (!currentRound) return null;

  const roundMeta = getCampRoundLabel(currentRound.kind);
  const remainingSec = Math.max(0, currentRound.durationSec - roundElapsedSec);

  return (
    <div className="space-y-2.5" data-testid="training-camp-active">
      {/* Top Circuit HUD */}
      <div className="rounded-lg border border-orange-500/35 bg-surface-panel p-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded bg-orange-500/20 px-1.5 py-0.5 font-mono text-[11px] font-bold uppercase text-orange-300 border border-orange-500/30">
              <Flame className="h-3 w-3 text-orange-400" />
              Round {currentRound.roundNumber}/{currentRound.totalRounds}
            </span>
            <span className="rounded bg-surface-elevated px-1.5 py-0.5 font-mono text-[11px] font-semibold text-ink-primary border border-strong">
              {roundMeta.shortLabel}
            </span>
            <span
              className="rounded bg-surface-canvas px-1.5 py-0.5 font-mono text-[11px] text-orange-300 border border-subtle"
              data-testid="camp-live-depth"
            >
              Depth {session.currentDepth}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {session.streak > 0 && (
              <span className="inline-flex items-center gap-0.5 font-mono text-[11px] font-semibold text-emerald-400">
                <Zap className="h-3 w-3" />
                {session.streak} clean
              </span>
            )}
            <span
              className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-mono text-[11px] font-bold ${
                isOvertime
                  ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                  : remainingSec <= 8
                    ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                    : 'bg-surface-canvas text-ink-primary border border-subtle'
              }`}
              data-testid="camp-round-timer"
            >
              <Clock className="h-3 w-3" />
              {isOvertime ? `+${roundElapsedSec - currentRound.durationSec}s OT` : `${remainingSec}s`}
            </span>
          </div>
        </div>

        {/* 7-Round Progress Pip Bar */}
        <div className="mt-2 grid grid-cols-7 gap-1">
          {Array.from({ length: CAMP_SESSION_ROUNDS }, (_, idx) => {
            const rNum = idx + 1;
            const past = session.outcomes.find((h) => h.roundNumber === rNum);
            const isCurrent = rNum === currentRound.roundNumber;
            return (
              <div
                key={rNum}
                className={`h-1.5 rounded-full transition-all ${
                  past
                    ? past.passed
                      ? 'bg-emerald-500'
                      : 'bg-rose-500'
                    : isCurrent
                      ? 'bg-orange-400 ring-2 ring-orange-400/30'
                      : 'bg-surface-elevated'
                }`}
              />
            );
          })}
        </div>

        <p className="mt-2 text-[11px] leading-relaxed text-ink-secondary">
          <span className="font-semibold text-orange-300">Examiner: </span>
          {currentRound.examinerIntent}
        </p>
      </div>

      {/* Loading State */}
      {isGeneratingRound && (
        <div className="flex flex-col items-center justify-center rounded-lg border border-subtle bg-surface-panel py-10 text-center">
          <Loader2 className="h-5 w-5 animate-spin text-orange-400" />
          <p className="mt-2 text-xs font-medium text-ink-secondary">
            Synthesizing &amp; verifying Depth {session.currentDepth} {roundMeta.shortLabel} with{' '}
            <code className="text-orange-300">rustc</code>...
          </p>
        </div>
      )}

      {/* Interactive Formats */}
      {!isGeneratingRound && activeChallenge && (
        <CampRoundStage
          activeChallenge={activeChallenge}
          currentRound={currentRound}
          roundSolved={roundSolved}
          roundPassed={roundPassed}
          isOvertime={isOvertime}
          selectedVerdict={selectedVerdict}
          recallInput={recallInput}
          onRecallInputChange={setRecallInput}
          recallEval={recallEval}
          selectedFaultLine={selectedFaultLine}
          explainInput={explainInput}
          onExplainInputChange={setExplainInput}
          explainPriorAttempt={explainPriorAttempt}
          explainAttemptCount={explainAttemptCount}
          isGradingExplain={isGradingExplain}
          explainGrade={explainGrade}
          onVerdictSelect={handleVerdictSelect}
          onSubmitExactRecall={handleSubmitExactRecall}
          onSelectSpotFaultLine={handleSelectSpotFaultLine}
          onSubmitExplainWhy={() => void handleSubmitExplainWhy()}
          onAdvanceRound={handleAdvanceRound}
        />
      )}

      {/* Live Coding Rounds: Bug Surgery & Constraint Code */}
      {!isGeneratingRound &&
        (currentRound.kind === 'bug-surgery' || currentRound.kind === 'write-scratch') && (
          <CampCodingRoundStage
            currentRound={currentRound}
            activeCodingDrill={activeCodingDrill}
            drillCheckResult={drillCheckResult}
            roundSolved={roundSolved}
            roundPassed={roundPassed}
            onLoadDrillCode={onLoadDrillCode}
            onForfeitCodingRound={handleForfeitCodingRound}
            onAdvanceRound={handleAdvanceRound}
          />
        )}
    </div>
  );
}
