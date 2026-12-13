import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type Dispatch,
  type SetStateAction,
} from 'react';
import {
  advanceCampAfterRound,
  buildCampDebrief,
  computeCampReadiness,
  createInitialCampSession,
  getCampRoundLabel,
  isInteractiveCampKind,
  planNextCampRound,
  recordCompletedSprint,
  type CampDebriefSummary,
  type CampFrontierProgress,
  type CampRoundPlan,
  type CampSessionState,
} from '../../utils/masteryEngine';
import {
  pickFallbackCodingDrill,
  type CampInteractiveChallenge,
} from '../../data/mastery/campChallengeBank';
import {
  buildCampSprintSummary,
  fetchCampRoundChallengeWithFallback,
  useCampInteractiveAnswers,
  useCampKeyboardShortcuts,
} from './useCampInteractiveAnswers';
import {
  buildProceduralCampCodingFallback,
  buildProceduralCampInteractiveFallback,
} from '../../utils/mastery/camp/proceduralCampFallback';
import type {
  ActiveDrillContext,
  DrillConfig,
  LessonSpec,
  MasteryStats,
  TutorMode,
  TutorResponse,
} from '../../types/workbench';

export type CampSessionPhase = 'lobby' | 'active' | 'debrief';

export interface UseTrainingCampSessionParams {
  activeLesson: LessonSpec;
  completedLessons: number[];
  errorCountsByLesson: Record<number, Record<string, number>>;
  masteryStats: MasteryStats;
  onUpdateMasteryStats: Dispatch<SetStateAction<MasteryStats>>;
  frontier: CampFrontierProgress;
  onUpdateFrontier: Dispatch<SetStateAction<CampFrontierProgress>>;
  isTutorLoading: boolean;
  tutorLoadingMode: TutorMode | null;
  drillResponse: TutorResponse | null;
  drillCheckResult: TutorResponse | null;
  activeDrill: ActiveDrillContext | null;
  onDrillConfigChange: Dispatch<SetStateAction<DrillConfig>>;
  onRunDrill: (
    mode: 'scratch-challenge' | 'fix-bug' | 'check-code',
    configOverride?: DrillConfig
  ) => void;
  onLoadDrillCode: (code: string, title: string, drillContext?: ActiveDrillContext) => void;
}

export function useTrainingCampSession({
  activeLesson,
  completedLessons,
  errorCountsByLesson,
  masteryStats,
  onUpdateMasteryStats,
  frontier,
  onUpdateFrontier,
  isTutorLoading,
  drillResponse,
  drillCheckResult,
  activeDrill,
  onDrillConfigChange,
  onRunDrill,
  onLoadDrillCode,
}: UseTrainingCampSessionParams) {
  const [phase, setPhase] = useState<CampSessionPhase>('lobby');
  const [session, setSession] = useState<CampSessionState>(() =>
    createInitialCampSession(frontier.frontierDepth, frontier)
  );
  const [currentRound, setCurrentRound] = useState<CampRoundPlan | null>(null);
  const [debrief, setDebrief] = useState<CampDebriefSummary | null>(null);

  const [activeChallenge, setActiveChallenge] = useState<CampInteractiveChallenge | null>(null);
  const [isGeneratingRound, setIsGeneratingRound] = useState(false);
  const [roundSolved, setRoundSolved] = useState(false);
  const [roundPassed, setRoundPassed] = useState(false);
  const [roundElapsedSec, setRoundElapsedSec] = useState(0);

  const [codingRoundArmed, setCodingRoundArmed] = useState(false);
  const [fallbackCodingDrill, setFallbackCodingDrill] = useState<TutorResponse | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  const {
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
    resetInteractiveAnswers,
    handleVerdictSelect,
    handleSubmitExactRecall,
    handleSelectSpotFaultLine,
    handleSubmitExplainWhy,
  } = useCampInteractiveAnswers({
    activeChallenge,
    roundSolved,
    setRoundSolved,
    setRoundPassed,
    onUpdateMasteryStats,
  });

  const readiness = useMemo(
    () =>
      computeCampReadiness({
        stats: masteryStats,
        frontier,
        errorCountsByLesson,
        completedLessons,
        activeLessonId: activeLesson.id,
      }),
    [frontier, masteryStats, errorCountsByLesson, completedLessons, activeLesson.id]
  );

  const isOvertime = Boolean(currentRound && roundElapsedSec > currentRound.durationSec);

  useEffect(() => {
    if (phase !== 'active' || !currentRound || roundSolved || isGeneratingRound) {
      return;
    }
    const timer = window.setInterval(() => {
      setRoundElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [phase, currentRound, roundSolved, isGeneratingRound]);

  const resetRoundInteractiveState = useCallback(() => {
    setRoundSolved(false);
    setRoundPassed(false);
    setRoundElapsedSec(0);
    resetInteractiveAnswers();
    setCodingRoundArmed(false);
    setFallbackCodingDrill(null);
  }, [resetInteractiveAnswers]);

  const loadRoundContent = useCallback(
    async (
      roundPlan: CampRoundPlan,
      usedIds: readonly string[],
      usedTitles: readonly string[]
    ) => {
      abortControllerRef.current?.abort();
      resetRoundInteractiveState();

      if (isInteractiveCampKind(roundPlan.kind)) {
        const curatedFallback = roundPlan.fallbackChallenge!;
        const proceduralFallback = usedIds.includes(curatedFallback.id)
          ? buildProceduralCampInteractiveFallback({
              roundPlan,
              seed: Date.now() + roundPlan.roundNumber * 31,
            })
          : null;
        const effectiveFallback = proceduralFallback ?? curatedFallback;
        setIsGeneratingRound(true);
        const controller = new AbortController();
        abortControllerRef.current = controller;
        const timeoutId = window.setTimeout(() => controller.abort(), 7_500);

        try {
          const challenge = await fetchCampRoundChallengeWithFallback({
            roundPlan: { ...roundPlan, fallbackChallenge: effectiveFallback },
            frontierDepth: frontier.frontierDepth,
            usedIds,
            usedTitles,
            signal: controller.signal,
          });
          window.clearTimeout(timeoutId);
          setActiveChallenge(challenge);
        } catch {
          window.clearTimeout(timeoutId);
          setActiveChallenge(effectiveFallback);
        } finally {
          setIsGeneratingRound(false);
        }
        return;
      }

      setActiveChallenge(null);
      setIsGeneratingRound(false);
      const drillMode =
        roundPlan.kind === 'bug-surgery' ? 'fix-bug' : 'scratch-challenge';
      const nextCfg: DrillConfig = roundPlan.drillConfig;
      const curatedDrill = pickFallbackCodingDrill({
        mode: drillMode,
        nuanceId: roundPlan.nuanceId,
        skillFocus: roundPlan.nuance.skillFocus,
        microSkillId: nextCfg.microSkillId,
        usedTitles,
      });
      const instantFallbackDrill = usedTitles.includes(curatedDrill.title)
        ? buildProceduralCampCodingFallback({
            roundPlan,
            mode: drillMode,
            seed: Date.now() + roundPlan.roundNumber * 43,
          })
        : curatedDrill;
      setFallbackCodingDrill(instantFallbackDrill);
      onDrillConfigChange(nextCfg);
      setCodingRoundArmed(true);
      onRunDrill(drillMode, nextCfg);
    },
    [
      frontier.frontierDepth,
      onDrillConfigChange,
      onRunDrill,
      resetRoundInteractiveState,
    ]
  );

  const activeCodingDrill = useMemo<TutorResponse | null>(() => {
    if (!currentRound) return null;
    const expectedMode =
      currentRound.kind === 'bug-surgery'
        ? 'fix-bug'
        : currentRound.kind === 'write-scratch'
          ? 'scratch-challenge'
          : null;
    if (!expectedMode) return null;
    if (drillResponse && drillResponse.mode === expectedMode) {
      return drillResponse;
    }
    if (!isTutorLoading && fallbackCodingDrill && fallbackCodingDrill.mode === expectedMode) {
      return fallbackCodingDrill;
    }
    return null;
  }, [currentRound, drillResponse, fallbackCodingDrill, isTutorLoading]);

  const loadedCodingTitleRef = useRef<string | null>(null);
  useEffect(() => {
    if (
      phase !== 'active' ||
      !codingRoundArmed ||
      !currentRound ||
      !activeCodingDrill?.starterCode
    ) {
      return;
    }
    const key = `${currentRound.roundNumber}:${activeCodingDrill.title}`;
    if (loadedCodingTitleRef.current === key) return;
    loadedCodingTitleRef.current = key;

    const drillMode =
      currentRound.kind === 'bug-surgery' ? 'fix-bug' : 'scratch-challenge';
    onLoadDrillCode(
      activeCodingDrill.starterCode,
      `Camp R${currentRound.roundNumber}: ${activeCodingDrill.title}`,
      {
        mode: drillMode,
        title: activeCodingDrill.title,
        explanation: activeCodingDrill.explanation,
        requirements: activeCodingDrill.requirements,
        starterCode: activeCodingDrill.starterCode,
        skillFocus: currentRound.nuance.skillFocus,
        difficulty: currentRound.drillConfig.difficulty,
        lessonIds: currentRound.drillConfig.lessonIds,
        ...(activeCodingDrill.verificationHarness
          ? { verificationHarness: activeCodingDrill.verificationHarness }
          : {}),
      }
    );
  }, [
    activeCodingDrill,
    codingRoundArmed,
    currentRound,
    onLoadDrillCode,
    phase,
  ]);

  useEffect(() => {
    if (
      phase !== 'active' ||
      !codingRoundArmed ||
      roundSolved ||
      !currentRound ||
      (currentRound.kind !== 'bug-surgery' && currentRound.kind !== 'write-scratch')
    ) {
      return;
    }
    if (
      drillCheckResult?.verdict === 'pass' &&
      activeCodingDrill &&
      activeDrill?.title === activeCodingDrill.title
    ) {
      setRoundSolved(true);
      setRoundPassed(true);
    }
  }, [
    activeCodingDrill,
    activeDrill?.title,
    codingRoundArmed,
    currentRound,
    drillCheckResult,
    phase,
    roundSolved,
  ]);

  const handleStartCampSession = useCallback(() => {
    const freshSession = createInitialCampSession(frontier.frontierDepth, frontier);
    const firstRound = planNextCampRound(freshSession, {
      stats: masteryStats,
      activeLessonId: activeLesson.id,
      completedLessons,
      errorCountsByLesson,
      frontier,
    });
    setDebrief(null);
    loadedCodingTitleRef.current = null;
    setSession(freshSession);
    setCurrentRound(firstRound);
    setPhase('active');
    void loadRoundContent(
      firstRound,
      freshSession.usedChallengeIds,
      freshSession.usedTitles
    );
  }, [
    activeLesson.id,
    completedLessons,
    errorCountsByLesson,
    frontier,
    loadRoundContent,
    masteryStats,
  ]);

  const handleForfeitCodingRound = useCallback(() => {
    if (roundSolved) return;
    setRoundSolved(true);
    setRoundPassed(false);
  }, [roundSolved]);

  const handleAdvanceRound = useCallback(() => {
    if (!currentRound || !roundSolved) return;

    const roundLabel = getCampRoundLabel(currentRound.kind).shortLabel;
    const title =
      activeChallenge?.title ??
      activeCodingDrill?.title ??
      `${roundLabel} (${currentRound.nuance.shortLabel})`;
    const takeaway =
      activeChallenge?.propertyTakeaway ??
      activeCodingDrill?.explanation ??
      currentRound.examinerIntent;

    const { nextState, isComplete } = advanceCampAfterRound(
      session,
      {
        roundNumber: currentRound.roundNumber,
        kind: currentRound.kind,
        nuanceId: currentRound.nuanceId,
        title,
        skillFocus: currentRound.nuance.skillFocus,
        lessonIds: currentRound.drillConfig.lessonIds,
        difficulty: currentRound.drillConfig.difficulty,
        passed: roundPassed,
        timedOut: isOvertime,
        elapsedSec: roundElapsedSec,
        takeaway,
      },
      {
        challengeId: activeChallenge?.id,
        combinationSignature: currentRound.combinationSignature,
      }
    );

    if (isComplete) {
      const summary = buildCampDebrief(frontier, nextState);
      onUpdateFrontier(summary.transition.nextFrontier);
      setDebrief(summary);
      setSession(nextState);
      setPhase('debrief');
      const coveredCampLessons = [
        ...new Set(nextState.outcomes.flatMap((o) => o.lessonIds)),
      ].sort((a, b) => a - b);
      onUpdateMasteryStats((prev) =>
        recordCompletedSprint(prev, buildCampSprintSummary(summary), {
          lessonIds: coveredCampLessons,
          source: 'camp',
        })
      );
      return;
    }

    const nextRoundPlan = planNextCampRound(nextState, {
      stats: masteryStats,
      activeLessonId: activeLesson.id,
      completedLessons,
      errorCountsByLesson,
      frontier,
    });
    setSession(nextState);
    setCurrentRound(nextRoundPlan);
    void loadRoundContent(
      nextRoundPlan,
      nextState.usedChallengeIds,
      nextState.usedTitles
    );
  }, [
    activeChallenge,
    activeCodingDrill,
    activeLesson.id,
    completedLessons,
    currentRound,
    errorCountsByLesson,
    frontier,
    isOvertime,
    loadRoundContent,
    masteryStats,
    onUpdateFrontier,
    onUpdateMasteryStats,
    roundElapsedSec,
    roundPassed,
    roundSolved,
    session,
  ]);

  const handleReturnToLobby = useCallback(() => {
    abortControllerRef.current?.abort();
    setDebrief(null);
    setCurrentRound(null);
    setPhase('lobby');
    setSession(createInitialCampSession(frontier.frontierDepth, frontier));
  }, [frontier]);

  useCampKeyboardShortcuts({
    enabled: phase === 'active' && !isGeneratingRound,
    roundSolved,
    activeChallenge,
    onSelectVerdict: handleVerdictSelect,
    onAdvanceRound: handleAdvanceRound,
  });

  return {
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
  };
}
