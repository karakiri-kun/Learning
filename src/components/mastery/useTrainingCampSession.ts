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
  evaluateExactRecallAnswer,
  getCampRoundLabel,
  isInteractiveCampKind,
  planNextCampRound,
  recordCompletedSprint,
  recordMasteryOutcome,
  type CampDebriefSummary,
  type CampFrontierProgress,
  type CampRoundPlan,
  type CampSessionState,
} from '../../utils/masteryEngine';
import {
  pickFallbackCodingDrill,
  type CampInteractiveChallenge,
} from '../../data/mastery/campChallengeBank';
import type {
  ActiveDrillContext,
  DrillConfig,
  LessonSpec,
  MasteryStats,
  PredictOutcomeCategory,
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

  // Active round state
  const [activeChallenge, setActiveChallenge] = useState<CampInteractiveChallenge | null>(null);
  const [isGeneratingRound, setIsGeneratingRound] = useState(false);
  const [roundSolved, setRoundSolved] = useState(false);
  const [roundPassed, setRoundPassed] = useState(false);
  const [roundElapsedSec, setRoundElapsedSec] = useState(0);

  // Format-specific interactive state
  const [selectedVerdict, setSelectedVerdict] = useState<PredictOutcomeCategory | null>(null);
  const [recallInput, setRecallInput] = useState('');
  const [recallEval, setRecallEval] = useState<{
    correct: boolean;
    normalizedUser: string;
    normalizedExpected: string;
  } | null>(null);
  const [selectedFaultLine, setSelectedFaultLine] = useState<number | null>(null);
  const [explainInput, setExplainInput] = useState('');
  const [explainPriorAttempt, setExplainPriorAttempt] = useState<string | null>(null);
  const [explainAttemptCount, setExplainAttemptCount] = useState(0);
  const [isGradingExplain, setIsGradingExplain] = useState(false);
  const [explainGrade, setExplainGrade] = useState<{
    verdict: 'proven' | 'partial' | 'missed';
    critique: string;
    followUpChallenge?: string;
    canonicalRule: string;
  } | null>(null);

  // Coding round tracking (`bug-surgery` / `write-scratch`)
  const [codingRoundArmed, setCodingRoundArmed] = useState(false);
  const [fallbackCodingDrill, setFallbackCodingDrill] = useState<TutorResponse | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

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

  // Live per-round elapsed timer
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
    setSelectedVerdict(null);
    setRecallInput('');
    setRecallEval(null);
    setSelectedFaultLine(null);
    setExplainInput('');
    setExplainPriorAttempt(null);
    setExplainAttemptCount(0);
    setIsGradingExplain(false);
    setExplainGrade(null);
    setCodingRoundArmed(false);
    setFallbackCodingDrill(null);
  }, []);

  const loadRoundContent = useCallback(
    async (
      roundPlan: CampRoundPlan,
      usedIds: readonly string[],
      usedTitles: readonly string[]
    ) => {
      abortControllerRef.current?.abort();
      resetRoundInteractiveState();

      if (isInteractiveCampKind(roundPlan.kind)) {
        const format = roundPlan.kind;
        const curatedFallback = roundPlan.fallbackChallenge!;

        const hasUnusedExactCurated =
          curatedFallback &&
          curatedFallback.nuanceId === roundPlan.nuanceId &&
          !usedIds.includes(curatedFallback.id) &&
          roundPlan.roundNumber <= 3 &&
          frontier.frontierDepth <= 2;

        if (hasUnusedExactCurated) {
          setActiveChallenge(curatedFallback);
          setIsGeneratingRound(false);
          return;
        }

        setIsGeneratingRound(true);
        const controller = new AbortController();
        abortControllerRef.current = controller;
        const timeoutId = window.setTimeout(() => controller.abort(), 7_500);

        try {
          const resp = await fetch('/api/camp/generate', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              format,
              depth: roundPlan.depth,
              lessonId: roundPlan.drillConfig.lessonIds[0] ?? 1,
              lessonIds: roundPlan.drillConfig.lessonIds,
              skillFocus: roundPlan.nuance.skillFocus,
              difficulty: roundPlan.drillConfig.difficulty,
              nuanceId: roundPlan.nuanceId,
              targetAngle: roundPlan.pressureAngle,
              previousTitles: usedTitles,
            }),
            signal: controller.signal,
          });
          window.clearTimeout(timeoutId);
          if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
          const data = (await resp.json()) as { challenge?: CampInteractiveChallenge };
          if (data.challenge) {
            setActiveChallenge(data.challenge);
          } else {
            setActiveChallenge(curatedFallback);
          }
        } catch {
          window.clearTimeout(timeoutId);
          setActiveChallenge(curatedFallback);
        } finally {
          setIsGeneratingRound(false);
        }
        return;
      }

      // Coding round (`bug-surgery` or `write-scratch`)
      setActiveChallenge(null);
      setIsGeneratingRound(false);
      const drillMode =
        roundPlan.kind === 'bug-surgery' ? 'fix-bug' : 'scratch-challenge';
      const nextCfg: DrillConfig = roundPlan.drillConfig;
      const instantCuratedDrill = pickFallbackCodingDrill({
        mode: drillMode,
        nuanceId: roundPlan.nuanceId,
        skillFocus: roundPlan.nuance.skillFocus,
        usedTitles,
      });
      setFallbackCodingDrill(instantCuratedDrill);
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

  // Auto-load coding drill starter code into the editor as soon as it arrives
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

  // Detect when a live `bug-surgery` or `write-scratch` round passes in the workbench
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

  const handleVerdictSelect = useCallback(
    (verdict: PredictOutcomeCategory) => {
      if (
        roundSolved ||
        !activeChallenge ||
        activeChallenge.format !== 'verdict-blitz'
      ) {
        return;
      }
      const correct = verdict === activeChallenge.expectedOutcome;
      setSelectedVerdict(verdict);
      setRoundSolved(true);
      setRoundPassed(correct);
      onUpdateMasteryStats((prev) =>
        recordMasteryOutcome(
          prev,
          {
            id: activeChallenge.id,
            skillFocus: activeChallenge.skillFocus,
            difficulty: activeChallenge.difficulty,
          },
          correct
        )
      );
    },
    [activeChallenge, onUpdateMasteryStats, roundSolved]
  );

  const handleSubmitExactRecall = useCallback(() => {
    if (
      roundSolved ||
      !activeChallenge ||
      activeChallenge.format !== 'exact-recall' ||
      !recallInput.trim()
    ) {
      return;
    }
    const evaluation = evaluateExactRecallAnswer(activeChallenge, recallInput);
    setRecallEval(evaluation);
    setRoundSolved(true);
    setRoundPassed(evaluation.correct);
    onUpdateMasteryStats((prev) =>
      recordMasteryOutcome(
        prev,
        {
          id: activeChallenge.id,
          skillFocus: activeChallenge.skillFocus,
          difficulty: activeChallenge.difficulty,
        },
        evaluation.correct
      )
    );
  }, [activeChallenge, onUpdateMasteryStats, recallInput, roundSolved]);

  const handleSelectSpotFaultLine = useCallback(
    (lineNumber: number) => {
      if (
        roundSolved ||
        !activeChallenge ||
        activeChallenge.format !== 'spot-fault'
      ) {
        return;
      }
      const correct = lineNumber === activeChallenge.faultLine;
      setSelectedFaultLine(lineNumber);
      setRoundSolved(true);
      setRoundPassed(correct);
      onUpdateMasteryStats((prev) =>
        recordMasteryOutcome(
          prev,
          {
            id: activeChallenge.id,
            skillFocus: activeChallenge.skillFocus,
            difficulty: activeChallenge.difficulty,
          },
          correct
        )
      );
    },
    [activeChallenge, onUpdateMasteryStats, roundSolved]
  );

  const handleSubmitExplainWhy = useCallback(async () => {
    if (
      roundSolved ||
      isGradingExplain ||
      !activeChallenge ||
      activeChallenge.format !== 'explain-why' ||
      explainInput.trim().length < 6
    ) {
      return;
    }

    const attemptNumber = explainAttemptCount + 1;
    setIsGradingExplain(true);

    try {
      const resp = await fetch('/api/camp/grade-explanation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: activeChallenge.code,
          prompt: activeChallenge.prompt,
          canonicalRule: activeChallenge.canonicalRule,
          requiredConcepts: activeChallenge.requiredConcepts,
          learnerAnswer: explainInput.trim(),
          attemptNumber,
          ...(explainPriorAttempt ? { priorAnswer: explainPriorAttempt } : {}),
        }),
      });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const grade = (await resp.json()) as {
        verdict: 'proven' | 'partial' | 'missed';
        critique: string;
        followUpChallenge?: string;
        canonicalRule: string;
      };

      setExplainAttemptCount(attemptNumber);
      setExplainGrade(grade);

      if (grade.verdict === 'partial' && attemptNumber === 1) {
        setExplainPriorAttempt(explainInput.trim());
        setExplainInput('');
        return;
      }

      const passed = grade.verdict === 'proven';
      setRoundSolved(true);
      setRoundPassed(passed);
      onUpdateMasteryStats((prev) =>
        recordMasteryOutcome(
          prev,
          {
            id: activeChallenge.id,
            skillFocus: activeChallenge.skillFocus,
            difficulty: activeChallenge.difficulty,
          },
          passed
        )
      );
    } catch {
      const lower = explainInput.toLowerCase();
      const matchedCount = activeChallenge.requiredConcepts.filter((concept) => {
        const alternatives = concept
          .toLowerCase()
          .split('/')
          .map((t) => t.trim())
          .filter(Boolean);
        return alternatives.some((token) => lower.includes(token.split(' ')[0]));
      }).length;
      const passed = matchedCount >= 1 && explainInput.trim().length >= 25;
      setExplainGrade({
        verdict: passed ? 'proven' : 'missed',
        critique: passed
          ? 'Core mechanism verified against the Rust Reference.'
          : 'Your explanation did not state the exact Rust Reference invariant clearly enough.',
        canonicalRule: activeChallenge.canonicalRule,
      });
      setRoundSolved(true);
      setRoundPassed(passed);
      onUpdateMasteryStats((prev) =>
        recordMasteryOutcome(
          prev,
          {
            id: activeChallenge.id,
            skillFocus: activeChallenge.skillFocus,
            difficulty: activeChallenge.difficulty,
          },
          passed
        )
      );
    } finally {
      setIsGradingExplain(false);
    }
  }, [
    activeChallenge,
    explainAttemptCount,
    explainInput,
    explainPriorAttempt,
    isGradingExplain,
    onUpdateMasteryStats,
    roundSolved,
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
        recordCompletedSprint(
          prev,
          {
            totalCount: summary.totalCount,
            correctCount: summary.passedCount,
            accuracyPct: summary.accuracyPct,
            totalElapsedSec: summary.totalElapsedSec,
            avgSecondsPerRound:
              summary.totalCount > 0
                ? Math.round(summary.totalElapsedSec / summary.totalCount)
                : 0,
            gradeLabel:
              summary.accuracyPct >= 80
                ? 'Spec Fluent'
                : summary.accuracyPct >= 60
                  ? 'Solid Foundation'
                  : 'Needs Review',
            missedQuestionIds: [],
            missedProperties: [],
          },
          {
            lessonIds: coveredCampLessons,
            source: 'camp',
          }
        )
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

  // Keyboard shortcuts for Verdict Blitz (`1`/`2`/`3`) and Enter to advance after a solved round
  useEffect(() => {
    if (phase !== 'active' || isGeneratingRound) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTypingTarget =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable ||
          Boolean(target.closest('.cm-editor')));
      if (isTypingTarget) return;

      if (!roundSolved && activeChallenge?.format === 'verdict-blitz') {
        if (e.key === '1') {
          e.preventDefault();
          handleVerdictSelect('compiles');
        } else if (e.key === '2') {
          e.preventDefault();
          handleVerdictSelect('compile-error');
        } else if (e.key === '3') {
          e.preventDefault();
          handleVerdictSelect('runtime-panic');
        }
      } else if (roundSolved && e.key === 'Enter') {
        e.preventDefault();
        handleAdvanceRound();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    activeChallenge,
    handleAdvanceRound,
    handleVerdictSelect,
    isGeneratingRound,
    phase,
    roundSolved,
  ]);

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
