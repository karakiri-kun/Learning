import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Code2,
  Flame,
  Lightbulb,
  Loader2,
  RotateCcw,
  SkipForward,
  Terminal,
  TrendingUp,
  XCircle,
} from 'lucide-react';
import { SKILL_FOCUS_META } from '../../data/masteryBank';
import {
  CAMP_NUANCE_BY_ID,
  type CampInteractiveChallenge,
} from '../../data/mastery/campChallengeBank';
import {
  advanceCampAfterRound,
  applyCampSessionToFrontier,
  buildCampDebrief,
  CAMP_SESSION_ROUNDS,
  computeCampReadiness,
  createInitialCampSession,
  evaluateExactRecallAnswer,
  formatCountdown,
  getCampRoundLabel,
  isCodingCampKind,
  isInteractiveCampKind,
  loadCampFrontier,
  persistCampFrontier,
  planNextCampRound,
  recordMasteryOutcome,
  type CampFrontierProgress,
  type CampFrontierTransition,
  type CampRoundOutcome,
  type CampRoundPlan,
  type CampSessionState,
} from '../../utils/masteryEngine';
import { InlineFormattedText } from '../InlineFormattedText';
import {
  CampRoundStage,
  type ExplainFinalGradeState,
  type ExplainPushbackState,
} from './CampRoundStage';
import { isEditableKeyboardTarget } from './masteryShared';
import type {
  ActiveDrillContext,
  DrillConfig,
  LessonSpec,
  MasteryStats,
  PredictOutcomeCategory,
  PredictQuestion,
  TutorMode,
  TutorResponse,
} from '../../types/workbench';

interface TrainingCampViewProps {
  activeLesson: LessonSpec;
  completedLessons: number[];
  errorCountsByLesson: Record<number, Record<string, number>>;
  allQuestions: PredictQuestion[];
  stats: MasteryStats;
  onUpdateMasteryStats: (
    updater: MasteryStats | ((prev: MasteryStats) => MasteryStats)
  ) => void;
  onAddAiQuestion?: (question: PredictQuestion) => void;
  onGeneratePredictQuiz?: (
    config: DrillConfig,
    previousTitles: string[]
  ) => Promise<{ question: PredictQuestion | null; error: string | null }>;
  isTutorLoading: boolean;
  tutorLoadingMode: TutorMode | null;
  tutorError: string | null;
  drillResponse: TutorResponse | null;
  drillCheckResult: TutorResponse | null;
  activeDrill: ActiveDrillContext | null;
  onRunDrill: (
    mode: 'scratch-challenge' | 'fix-bug' | 'check-code',
    config?: DrillConfig
  ) => void;
  onPrefetchSingleDrill: (mode: 'scratch-challenge' | 'fix-bug', config?: DrillConfig) => void;
  onCancelTutor: () => void;
  onLoadDrillCode: (code: string, title: string, drillContext?: ActiveDrillContext) => void;
  onLoadPracticeCode: (code: string, title: string) => void;
}

type RoundStatus = 'loading' | 'live' | 'overtime' | 'resolved' | 'error';

export const TrainingCampView = memo(function TrainingCampView({
  activeLesson,
  completedLessons,
  errorCountsByLesson,
  allQuestions,
  stats,
  onUpdateMasteryStats: setStats,
  isTutorLoading,
  tutorError,
  drillResponse,
  drillCheckResult,
  activeDrill,
  onRunDrill,
  onCancelTutor,
  onLoadDrillCode,
  onLoadPracticeCode,
}: TrainingCampViewProps) {
  const [frontier, setFrontier] = useState<CampFrontierProgress>(() => loadCampFrontier());
  const [lastTransition, setLastTransition] = useState<CampFrontierTransition | null>(null);
  const [phase, setPhase] = useState<'brief' | 'active' | 'debrief'>('brief');
  const [session, setSession] = useState<CampSessionState>(() =>
    createInitialCampSession(1, loadCampFrontier())
  );
  const [activePlan, setActivePlan] = useState<CampRoundPlan | null>(null);
  const [roundStatus, setRoundStatus] = useState<RoundStatus>('live');
  const [activeChallenge, setActiveChallenge] = useState<CampInteractiveChallenge | null>(null);

  // Format-specific interactive state
  const [selectedVerdict, setSelectedVerdict] = useState<PredictOutcomeCategory | null>(null);
  const [exactInput, setExactInput] = useState<string>('');
  const [selectedFaultLine, setSelectedFaultLine] = useState<number | null>(null);
  const [explainInput, setExplainInput] = useState<string>('');
  const [isGradingExplain, setIsGradingExplain] = useState<boolean>(false);
  const [explainGradeError, setExplainGradeError] = useState<string | null>(null);
  const [explainPushback, setExplainPushback] = useState<ExplainPushbackState | null>(null);
  const [explainFinalGrade, setExplainFinalGrade] = useState<ExplainFinalGradeState | null>(null);

  // Live rustc coding round state
  const [activeCampDrill, setActiveCampDrill] = useState<TutorResponse | null>(null);
  const [revealedHints, setRevealedHints] = useState<number>(0);

  // Timing & round transition state
  const [remainingSec, setRemainingSec] = useState<number>(30);
  const [resolvedOutcome, setResolvedOutcome] = useState<CampRoundOutcome | null>(null);
  const [pendingNextState, setPendingNextState] = useState<{
    nextState: CampSessionState;
    isComplete: boolean;
  } | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loadedSnippetId, setLoadedSnippetId] = useState<string | null>(null);

  const roundStartMsRef = useRef<number>(Date.now());
  const roundRequestIdRef = useRef<number>(0);
  const campFetchAbortRef = useRef<AbortController | null>(null);
  const awaitingDrillRef = useRef<{
    plan: CampRoundPlan;
    prevResponseRef: TutorResponse | null;
  } | null>(null);
  const lastHandledCheckRef = useRef<TutorResponse | null>(drillCheckResult);
  const loadFlashRef = useRef<number | null>(null);
  const statsRef = useRef(stats);
  statsRef.current = stats;
  const allQuestionsRef = useRef(allQuestions);
  allQuestionsRef.current = allQuestions;
  const frontierRef = useRef(frontier);
  frontierRef.current = frontier;

  useEffect(() => {
    return () => {
      if (loadFlashRef.current) window.clearTimeout(loadFlashRef.current);
      campFetchAbortRef.current?.abort();
    };
  }, []);

  // Re-sync frontier from localStorage if progress was wiped via Reset All Progress
  useEffect(() => {
    if (stats.totalAnswered === 0 && (stats.solvedDrillIds?.length ?? 0) === 0) {
      const stored = loadCampFrontier();
      if (
        stored.sessionsCompleted !== frontier.sessionsCompleted ||
        stored.frontierDepth !== frontier.frontierDepth ||
        stored.provenNuances.length !== frontier.provenNuances.length
      ) {
        setFrontier(stored);
      }
    }
  }, [
    frontier.frontierDepth,
    frontier.provenNuances.length,
    frontier.sessionsCompleted,
    stats.solvedDrillIds?.length,
    stats.totalAnswered,
  ]);

  const readiness = useMemo(
    () =>
      computeCampReadiness({
        stats,
        frontier,
        completedLessons,
        errorCountsByLesson,
        allQuestions,
      }),
    [stats, frontier, completedLessons, errorCountsByLesson, allQuestions]
  );

  const finishSessionAndRecordFrontier = useCallback((finalSession: CampSessionState) => {
    const transition = applyCampSessionToFrontier(frontierRef.current, finalSession);
    setFrontier(transition.nextFrontier);
    persistCampFrontier(transition.nextFrontier);
    setLastTransition(transition);
    setSession(finalSession);
    setPhase('debrief');
  }, []);

  const activateCodingDrillInEditor = useCallback(
    (resp: TutorResponse, plan: CampRoundPlan) => {
      setActiveCampDrill(resp);
      setRevealedHints(0);
      setLoadError(null);
      setRemainingSec(plan.durationSec);
      roundStartMsRef.current = Date.now();
      setRoundStatus('live');
      if (resp.starterCode) {
        onLoadDrillCode(resp.starterCode, resp.title, {
          mode: plan.codingMode ?? 'scratch-challenge',
          title: resp.title,
          explanation: resp.explanation,
          requirements: resp.requirements,
          starterCode: resp.starterCode,
          lessonIds: plan.drillConfig.lessonIds,
          difficulty: plan.drillConfig.difficulty,
          skillFocus: plan.drillConfig.skillFocus,
        });
      }
    },
    [onLoadDrillCode]
  );

  const launchRound = useCallback(
    (currentSession: CampSessionState) => {
      campFetchAbortRef.current?.abort();
      const requestId = ++roundRequestIdRef.current;
      const plan = planNextCampRound(currentSession, {
        stats: statsRef.current,
        frontier: frontierRef.current,
        activeLessonId: activeLesson.id,
        completedLessons,
        errorCountsByLesson,
        allQuestions: allQuestionsRef.current,
      });

      setActivePlan(plan);
      setResolvedOutcome(null);
      setPendingNextState(null);
      setActiveChallenge(null);
      setSelectedVerdict(null);
      setExactInput('');
      setSelectedFaultLine(null);
      setExplainInput('');
      setIsGradingExplain(false);
      setExplainGradeError(null);
      setExplainPushback(null);
      setExplainFinalGrade(null);
      setActiveCampDrill(null);
      setRevealedHints(0);
      setLoadError(null);
      setRemainingSec(plan.durationSec);
      awaitingDrillRef.current = null;
      lastHandledCheckRef.current = drillCheckResult;

      if (plan.codingMode) {
        setRoundStatus('loading');
        awaitingDrillRef.current = { plan, prevResponseRef: drillResponse };
        onRunDrill(plan.codingMode, plan.drillConfig);
        return;
      }

      if (isInteractiveCampKind(plan.kind)) {
        if (plan.preferAiConstruct) {
          setRoundStatus('loading');
          const controller = new AbortController();
          campFetchAbortRef.current = controller;
          void fetch('/api/camp/generate', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            signal: controller.signal,
            body: JSON.stringify({
              format: plan.kind,
              depth: plan.depth,
              lessonIds: plan.drillConfig.lessonIds,
              skillFocus:
                plan.drillConfig.skillFocus !== 'auto'
                  ? plan.drillConfig.skillFocus
                  : 'compound-nesting',
              difficulty: plan.drillConfig.difficulty,
              nuanceId: plan.nuanceId,
              targetAngle: plan.drillConfig.targetMisconception ?? plan.rationale,
              previousTitles: currentSession.usedTitles.slice(-15),
            }),
          })
            .then(async (res) => {
              if (!res.ok) return null;
              const data = (await res.json()) as { challenge?: CampInteractiveChallenge };
              return data.challenge ?? null;
            })
            .catch(() => null)
            .then((generated) => {
              if (roundRequestIdRef.current !== requestId) return;
              const chosen = generated ?? plan.fallbackChallenge ?? null;
              if (!chosen) {
                setLoadError('Could not synthesize a challenge for this round.');
                setRoundStatus('error');
                return;
              }
              setActiveChallenge(chosen);
              setRemainingSec(plan.durationSec);
              roundStartMsRef.current = Date.now();
              setRoundStatus('live');
            });
        } else if (plan.fallbackChallenge) {
          setActiveChallenge(plan.fallbackChallenge);
          setRemainingSec(plan.durationSec);
          roundStartMsRef.current = Date.now();
          setRoundStatus('live');
        } else {
          setLoadError('No matching challenge available.');
          setRoundStatus('error');
        }
      }
    },
    [
      activeLesson.id,
      completedLessons,
      drillCheckResult,
      drillResponse,
      errorCountsByLesson,
      onRunDrill,
    ]
  );

  // Detect freshly generated coding drill arrival & auto-load into editor
  useEffect(() => {
    const pending = awaitingDrillRef.current;
    if (!pending || phase !== 'active' || roundStatus !== 'loading') return;

    if (tutorError && !isTutorLoading) {
      awaitingDrillRef.current = null;
      setLoadError(tutorError);
      setRoundStatus('error');
      return;
    }

    if (
      drillResponse &&
      drillResponse !== pending.prevResponseRef &&
      drillResponse.starterCode
    ) {
      awaitingDrillRef.current = null;
      activateCodingDrillInEditor(drillResponse, pending.plan);
    }
  }, [
    activateCodingDrillInEditor,
    drillResponse,
    isTutorLoading,
    phase,
    roundStatus,
    tutorError,
  ]);

  // Auto-detect when learner passes the active coding round via Run with rustc + AI Spec Check
  useEffect(() => {
    if (
      phase !== 'active' ||
      !activePlan?.codingMode ||
      !activeCampDrill ||
      (roundStatus !== 'live' && roundStatus !== 'overtime')
    ) {
      return;
    }
    if (
      drillCheckResult &&
      drillCheckResult !== lastHandledCheckRef.current &&
      drillCheckResult.verdict === 'pass' &&
      activeDrill?.title === activeCampDrill.title
    ) {
      lastHandledCheckRef.current = drillCheckResult;
      const elapsedSec = Math.max(
        1,
        Math.round((Date.now() - roundStartMsRef.current) / 1000)
      );
      const outcome: CampRoundOutcome = {
        roundNumber: activePlan.roundNumber,
        kind: activePlan.kind,
        nuanceId: activePlan.nuanceId,
        title: activeCampDrill.title,
        skillFocus:
          activePlan.drillConfig.skillFocus !== 'auto'
            ? activePlan.drillConfig.skillFocus
            : 'compound-nesting',
        lessonIds: activePlan.drillConfig.lessonIds,
        difficulty: activePlan.drillConfig.difficulty,
        passed: true,
        timedOut: roundStatus === 'overtime',
        elapsedSec,
        specRefs: activeCampDrill.specCitations,
      };
      const transition = advanceCampAfterRound(session, outcome, {
        drillTitle: activeCampDrill.title,
        combinationSignature: activePlan.combinationSignature,
      });
      setResolvedOutcome(outcome);
      setPendingNextState(transition);
      setRoundStatus('resolved');
    }
  }, [
    activeCampDrill,
    activeDrill?.title,
    activePlan,
    drillCheckResult,
    phase,
    roundStatus,
    session,
  ]);

  const finalizeInteractiveRound = useCallback(
    (passed: boolean, timedOut: boolean) => {
      if (!activePlan || !activeChallenge || roundStatus !== 'live') return;
      const elapsedSec = Math.max(
        1,
        Math.round((Date.now() - roundStartMsRef.current) / 1000)
      );
      const outcome: CampRoundOutcome = {
        roundNumber: activePlan.roundNumber,
        kind: activePlan.kind,
        nuanceId: activeChallenge.nuanceId || activePlan.nuanceId,
        title: activeChallenge.title,
        skillFocus: activeChallenge.skillFocus,
        lessonIds: activeChallenge.lessons,
        difficulty: activeChallenge.difficulty,
        passed,
        timedOut,
        elapsedSec,
        takeaway: activeChallenge.propertyTakeaway,
        specRefs: activeChallenge.specRefs,
        code: activeChallenge.code,
      };

      setStats((prev) =>
        recordMasteryOutcome(
          prev,
          {
            id: activeChallenge.id,
            skillFocus: activeChallenge.skillFocus,
            difficulty: activeChallenge.difficulty,
          },
          passed,
          Date.now(),
          { modality: 'sprint' }
        )
      );

      const transition = advanceCampAfterRound(session, outcome, {
        challengeId: activeChallenge.id,
        drillTitle: activeChallenge.title,
        combinationSignature: activePlan.combinationSignature,
      });
      setResolvedOutcome(outcome);
      setPendingNextState(transition);
      setRoundStatus('resolved');
    },
    [
      activeChallenge,
      activePlan,
      roundStatus,
      session,
      setStats,
    ]
  );

  const handleSubmitVerdict = useCallback(() => {
    if (!activeChallenge || activeChallenge.format !== 'verdict-blitz' || !selectedVerdict) return;
    finalizeInteractiveRound(selectedVerdict === activeChallenge.expectedOutcome, false);
  }, [activeChallenge, finalizeInteractiveRound, selectedVerdict]);

  const handleSubmitExactRecall = useCallback(() => {
    if (!activeChallenge || activeChallenge.format !== 'exact-recall') return;
    const evalResult = evaluateExactRecallAnswer(
      exactInput,
      activeChallenge.expectedStdout,
      activeChallenge.acceptableAnswers
    );
    finalizeInteractiveRound(evalResult.passed, false);
  }, [activeChallenge, exactInput, finalizeInteractiveRound]);

  const handleSubmitSpotFault = useCallback(() => {
    if (!activeChallenge || activeChallenge.format !== 'spot-fault' || !selectedFaultLine) return;
    finalizeInteractiveRound(selectedFaultLine === activeChallenge.faultLine, false);
  }, [activeChallenge, finalizeInteractiveRound, selectedFaultLine]);

  const handleSubmitExplainWhy = useCallback(async () => {
    if (
      !activeChallenge ||
      activeChallenge.format !== 'explain-why' ||
      !explainInput.trim() ||
      isGradingExplain ||
      roundStatus !== 'live'
    ) {
      return;
    }

    const attemptNumber = explainPushback ? 2 : 1;
    setIsGradingExplain(true);
    setExplainGradeError(null);
    const controller = new AbortController();
    campFetchAbortRef.current = controller;

    try {
      const res = await fetch('/api/camp/grade-explanation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          code: activeChallenge.code,
          prompt: activeChallenge.prompt,
          canonicalRule: activeChallenge.canonicalRule,
          requiredConcepts: activeChallenge.requiredConcepts,
          learnerAnswer: explainInput.trim(),
          attemptNumber,
          priorAnswer: explainPushback?.priorAnswer,
        }),
      });
      const payload = (await res.json().catch(() => ({}))) as {
        verdict?: 'proven' | 'partial' | 'missed';
        critique?: string;
        followUpChallenge?: string;
        canonicalRule?: string;
        error?: string;
      };
      if (!res.ok) {
        setExplainGradeError(
          payload.error || 'Could not evaluate your defense right now. Please retry.'
        );
        setIsGradingExplain(false);
        return;
      }

      if (payload.verdict === 'partial' && attemptNumber === 1) {
        setExplainPushback({
          attemptNumber: 1,
          critique:
            payload.critique ||
            'You are close, but that leaves the core Rust Reference mechanism too vague.',
          followUpChallenge:
            payload.followUpChallenge ||
            'Pin down the exact invariant or evaluation rule that forces this behavior.',
          priorAnswer: explainInput.trim(),
        });
        setRemainingSec((prev) => Math.max(prev, 25));
        setIsGradingExplain(false);
        return;
      }

      const finalVerdict: 'proven' | 'missed' =
        payload.verdict === 'proven' ? 'proven' : 'missed';
      setExplainFinalGrade({
        verdict: finalVerdict,
        critique:
          payload.critique ||
          (finalVerdict === 'proven'
            ? 'Core Rust Reference mechanism verified.'
            : 'Defense did not identify the required Rust Reference invariant.'),
        canonicalRule: payload.canonicalRule || activeChallenge.canonicalRule,
      });
      setIsGradingExplain(false);
      finalizeInteractiveRound(finalVerdict === 'proven', false);
    } catch (err) {
      if (controller.signal.aborted) return;
      setExplainGradeError(
        err instanceof Error ? err.message : 'Network error while grading explanation.'
      );
      setIsGradingExplain(false);
    }
  }, [
    activeChallenge,
    explainInput,
    explainPushback,
    finalizeInteractiveRound,
    isGradingExplain,
    roundStatus,
  ]);

  const handleFallbackRevealExplain = useCallback(() => {
    if (!activeChallenge || activeChallenge.format !== 'explain-why') return;
    setExplainGradeError(null);
    setExplainFinalGrade({
      verdict: 'missed',
      critique: 'AI grading was unavailable; compare your answer against the canonical rule below.',
      canonicalRule: activeChallenge.canonicalRule,
    });
    finalizeInteractiveRound(false, false);
  }, [activeChallenge, finalizeInteractiveRound]);

  // Per-round live countdown ticker (pauses while AI grades an explanation!)
  useEffect(() => {
    if (phase !== 'active' || roundStatus !== 'live' || isGradingExplain) return;
    const id = window.setInterval(() => {
      setRemainingSec((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, [isGradingExplain, phase, roundStatus]);

  // Handle clock expiration
  useEffect(() => {
    if (phase !== 'active' || roundStatus !== 'live' || isGradingExplain || remainingSec > 0) return;
    if (activePlan?.codingMode) {
      setRoundStatus('overtime');
      return;
    }
    if (!activeChallenge) return;

    if (activeChallenge.format === 'verdict-blitz') {
      const passed = Boolean(selectedVerdict && selectedVerdict === activeChallenge.expectedOutcome);
      finalizeInteractiveRound(passed, !selectedVerdict);
    } else if (activeChallenge.format === 'exact-recall') {
      const evalResult = evaluateExactRecallAnswer(
        exactInput,
        activeChallenge.expectedStdout,
        activeChallenge.acceptableAnswers
      );
      finalizeInteractiveRound(evalResult.passed, !exactInput.trim());
    } else if (activeChallenge.format === 'spot-fault') {
      const passed = Boolean(selectedFaultLine && selectedFaultLine === activeChallenge.faultLine);
      finalizeInteractiveRound(passed, !selectedFaultLine);
    } else if (activeChallenge.format === 'explain-why') {
      setExplainFinalGrade({
        verdict: 'missed',
        critique: 'Time expired before your defense was locked.',
        canonicalRule: activeChallenge.canonicalRule,
      });
      finalizeInteractiveRound(false, true);
    }
  }, [
    activeChallenge,
    activePlan?.codingMode,
    exactInput,
    finalizeInteractiveRound,
    isGradingExplain,
    phase,
    remainingSec,
    roundStatus,
    selectedFaultLine,
    selectedVerdict,
  ]);

  const handleStartCamp = () => {
    const currentFrontier = frontierRef.current;
    const startDepth = Math.max(readiness.startingDepth, currentFrontier.frontierDepth);
    const initial = createInitialCampSession(startDepth, currentFrontier);
    setLastTransition(null);
    setSession(initial);
    setPhase('active');
    launchRound(initial);
  };

  const handleSkipCodingRound = () => {
    if (!activePlan) return;
    const elapsedSec = Math.max(
      1,
      Math.round((Date.now() - roundStartMsRef.current) / 1000)
    );
    const outcome: CampRoundOutcome = {
      roundNumber: activePlan.roundNumber,
      kind: activePlan.kind,
      nuanceId: activePlan.nuanceId,
      title: activeCampDrill?.title ?? `${activePlan.label} Round ${activePlan.roundNumber}`,
      skillFocus:
        activePlan.drillConfig.skillFocus !== 'auto'
          ? activePlan.drillConfig.skillFocus
          : 'compound-nesting',
      lessonIds: activePlan.drillConfig.lessonIds,
      difficulty: activePlan.drillConfig.difficulty,
      passed: false,
      timedOut: roundStatus === 'overtime',
      elapsedSec,
      takeaway: activePlan.rationale,
      specRefs: activeCampDrill?.specCitations,
    };
    const transition = advanceCampAfterRound(session, outcome, {
      drillTitle: activeCampDrill?.title,
      combinationSignature: activePlan.combinationSignature,
    });
    if (transition.isComplete) {
      finishSessionAndRecordFrontier(transition.nextState);
    } else {
      setSession(transition.nextState);
      launchRound(transition.nextState);
    }
  };

  const handleContinueNext = useCallback(() => {
    if (!pendingNextState) return;
    if (pendingNextState.isComplete) {
      finishSessionAndRecordFrontier(pendingNextState.nextState);
      return;
    }
    setSession(pendingNextState.nextState);
    launchRound(pendingNextState.nextState);
  }, [finishSessionAndRecordFrontier, launchRound, pendingNextState]);

  const handleEndSessionEarly = () => {
    roundRequestIdRef.current++;
    campFetchAbortRef.current?.abort();
    awaitingDrillRef.current = null;
    onCancelTutor();
    const finalState = pendingNextState ? pendingNextState.nextState : session;
    if (finalState.outcomes.length > 0) {
      finishSessionAndRecordFrontier(finalState);
    } else {
      setPhase('brief');
    }
  };

  const handleUseCuratedFallbackNow = () => {
    if (!activePlan) return;
    if (activePlan.codingMode && activePlan.fallbackCodingDrill) {
      awaitingDrillRef.current = null;
      onCancelTutor();
      activateCodingDrillInEditor(activePlan.fallbackCodingDrill, activePlan);
      return;
    }
    if (!activePlan.fallbackChallenge) return;
    roundRequestIdRef.current++;
    campFetchAbortRef.current?.abort();
    setActiveChallenge(activePlan.fallbackChallenge);
    setRemainingSec(activePlan.durationSec);
    roundStartMsRef.current = Date.now();
    setRoundStatus('live');
  };

  const handleResetCodingStarter = () => {
    if (!activeCampDrill?.starterCode || !activePlan) return;
    onLoadDrillCode(activeCampDrill.starterCode, activeCampDrill.title, {
      mode: activePlan.codingMode ?? 'scratch-challenge',
      title: activeCampDrill.title,
      explanation: activeCampDrill.explanation,
      requirements: activeCampDrill.requirements,
      starterCode: activeCampDrill.starterCode,
      lessonIds: activePlan.drillConfig.lessonIds,
      difficulty: activePlan.drillConfig.difficulty,
      skillFocus: activePlan.drillConfig.skillFocus,
    });
  };

  const handleLoadSnippet = useCallback(
    (code: string, title: string, key: string) => {
      onLoadPracticeCode(code, title);
      setLoadedSnippetId(key);
      if (loadFlashRef.current) window.clearTimeout(loadFlashRef.current);
      loadFlashRef.current = window.setTimeout(() => setLoadedSnippetId(null), 1100);
    },
    [onLoadPracticeCode]
  );

  // Keyboard shortcuts during Verdict Blitz (1-3), Spot Fault (1-9), and resolved Enter continue
  const shortcutRef = useRef({
    phase,
    roundStatus,
    activeChallenge,
    selectedVerdict,
    selectedFaultLine,
    handleSubmitVerdict,
    handleSubmitSpotFault,
    handleContinueNext,
    pendingNextState,
  });
  shortcutRef.current = {
    phase,
    roundStatus,
    activeChallenge,
    selectedVerdict,
    selectedFaultLine,
    handleSubmitVerdict,
    handleSubmitSpotFault,
    handleContinueNext,
    pendingNextState,
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const s = shortcutRef.current;
      if (
        s.phase !== 'active' ||
        e.defaultPrevented ||
        e.metaKey ||
        e.ctrlKey ||
        e.altKey ||
        isEditableKeyboardTarget(e.target)
      ) {
        return;
      }

      if (s.roundStatus === 'live' && s.activeChallenge) {
        if (s.activeChallenge.format === 'verdict-blitz') {
          if (e.key === '1') {
            e.preventDefault();
            setSelectedVerdict('compiles');
            return;
          }
          if (e.key === '2') {
            e.preventDefault();
            setSelectedVerdict('compile-error');
            return;
          }
          if (e.key === '3') {
            e.preventDefault();
            setSelectedVerdict('runtime-panic');
            return;
          }
        } else if (
          s.activeChallenge.format === 'spot-fault' &&
          e.key >= '1' &&
          e.key <= '9'
        ) {
          const lineCount = s.activeChallenge.code.split('\n').length;
          const num = Number(e.key);
          if (num <= lineCount) {
            e.preventDefault();
            setSelectedFaultLine(num);
            return;
          }
        }
      }

      if (e.key === 'Enter') {
        const el = e.target as HTMLElement | null;
        if (
          el &&
          (el.tagName === 'A' ||
            (el.tagName === 'BUTTON' && el.getAttribute('role') !== 'radio'))
        ) {
          return;
        }
        if (s.roundStatus === 'live' && s.activeChallenge) {
          if (s.activeChallenge.format === 'verdict-blitz' && s.selectedVerdict) {
            e.preventDefault();
            s.handleSubmitVerdict();
          } else if (s.activeChallenge.format === 'spot-fault' && s.selectedFaultLine) {
            e.preventDefault();
            s.handleSubmitSpotFault();
          }
        } else if (s.roundStatus === 'resolved' && s.pendingNextState) {
          e.preventDefault();
          s.handleContinueNext();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const debrief = useMemo(() => buildCampDebrief(session), [session]);
  const isCodingRound = Boolean(activePlan && isCodingCampKind(activePlan.kind));
  const lowTimeThreshold = isCodingRound ? 25 : 10;
  const isLowTime = roundStatus === 'live' && remainingSec <= lowTimeThreshold;
  const timerPct = activePlan
    ? Math.max(0, Math.min(100, Math.round((remainingSec / activePlan.durationSec) * 100)))
    : 0;

  if (phase === 'brief') {
    return (
      <section aria-label="Training Camp Briefing" className="space-y-4">
        <div className="p-4 rounded-md bg-[#1A1C22] border border-[#292D36] space-y-4">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-[#E05A2B]">
              <span>
                Frontier Depth {readiness.startingDepth} · {readiness.depthLabel}
              </span>
              <span className="tabular-nums text-[#9CA3AF]">
                {readiness.provenNuancesCount}/{readiness.totalNuancesCount} nuances proven
              </span>
            </div>
            <h2 className="text-[15px] font-semibold text-[#F5F7FA] leading-snug text-balance">
              {CAMP_SESSION_ROUNDS}-Round Examiner Circuit
            </h2>
            <p className="text-xs leading-relaxed text-[#B8BECB]">{readiness.headline}</p>
          </div>

          {/* Examiner Active Target */}
          <div className="p-2.5 rounded bg-[#131518] border border-[#242832] space-y-1">
            <div className="text-[10.5px] font-mono text-[#E05A2B]">Examiner Focus</div>
            <p className="text-xs text-[#E2E6EE] leading-relaxed">
              <InlineFormattedText text={readiness.examinerOpeningWant} />
            </p>
          </div>

          {/* Quiet Unboxed Readiness Signals */}
          <div className="pt-2.5 border-t border-[#242832] flex items-center gap-2 flex-wrap text-[11px] font-mono tabular-nums text-[#8B92A0]">
            <span>
              Weakest edge:{' '}
              <span className="text-[#ECEEF2]">
                {readiness.weakestSkillLabel
                  ? `${readiness.weakestSkillLabel} (${readiness.weakestSkillPct}%)`
                  : 'Calibrating'}
              </span>
            </span>
            <span aria-hidden="true" className="text-[#525866]">
              ·
            </span>
            <span>
              MC-capped:{' '}
              <span
                className={
                  readiness.mcCappedSkills.length > 0 ? 'text-[#7DD3FC]' : 'text-[#ECEEF2]'
                }
              >
                {readiness.mcCappedSkills.length}
              </span>
            </span>
            <span aria-hidden="true" className="text-[#525866]">
              ·
            </span>
            <span>
              Shaky nuances:{' '}
              <span
                className={
                  readiness.shakyNuancesCount > 0 ? 'text-amber-300' : 'text-emerald-400'
                }
              >
                {readiness.shakyNuancesCount}
              </span>
            </span>
          </div>

          {/* 6 Interrogation Formats */}
          <div className="pt-2.5 border-t border-[#242832] grid grid-cols-2 gap-x-4 gap-y-2 text-[11px] text-[#B8BECB]">
            <div className="flex items-center gap-1.5 min-w-0">
              <Clock className="w-3.5 h-3.5 text-[#E05A2B] shrink-0" aria-hidden="true" />
              <span className="truncate">Verdict blitz &amp; fault triage</span>
            </div>
            <div className="flex items-center gap-1.5 min-w-0">
              <Terminal className="w-3.5 h-3.5 text-[#E05A2B] shrink-0" aria-hidden="true" />
              <span className="truncate">Zero-choice exact recall</span>
            </div>
            <div className="flex items-center gap-1.5 min-w-0">
              <Lightbulb className="w-3.5 h-3.5 text-[#E05A2B] shrink-0" aria-hidden="true" />
              <span className="truncate">Socratic “why” pushback</span>
            </div>
            <div className="flex items-center gap-1.5 min-w-0">
              <Code2 className="w-3.5 h-3.5 text-[#E05A2B] shrink-0" aria-hidden="true" />
              <span className="truncate">Live rustc bug &amp; scratch code</span>
            </div>
          </div>

          <button
            type="button"
            onClick={handleStartCamp}
            className="tactile-primary w-full px-4 py-2.5 text-xs font-semibold text-white bg-[#E05A2B] hover:bg-[#EB6A3D] rounded-[4px] flex items-center justify-center gap-2 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#F38C63]"
          >
            <Flame className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Start Depth {readiness.startingDepth} Session</span>
          </button>
        </div>
      </section>
    );
  }

  if (phase === 'debrief') {
    const nextSessionDepth = Math.max(readiness.startingDepth, frontier.frontierDepth);
    return (
      <article
        aria-label="Training Camp Debrief"
        className="p-4 rounded-md bg-[#1A1C22] border border-[#292D36] space-y-4"
      >
        <div className="space-y-1.5">
          <div className="text-[11px] font-mono text-[#E05A2B]">
            Session Debrief · {debrief.totalRounds}/{debrief.plannedRounds} rounds
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="text-base font-semibold text-[#F5F7FA]">{debrief.verdictHeadline}</h2>
            <span
              className={`text-lg font-mono font-semibold tabular-nums ${
                debrief.accuracyPct >= 80
                  ? 'text-emerald-400'
                  : debrief.accuracyPct >= 60
                    ? 'text-amber-300'
                    : 'text-red-300'
              }`}
            >
              {debrief.accuracyPct}%
            </span>
          </div>

          {lastTransition && (
            <div
              className={`px-2.5 py-1.5 rounded text-xs font-mono flex items-center gap-2 ${
                lastTransition.delta === 'advanced'
                  ? 'bg-emerald-500/10 border border-emerald-500/35 text-emerald-200'
                  : lastTransition.delta === 'recalibrated'
                    ? 'bg-amber-500/10 border border-amber-500/35 text-amber-200'
                    : 'bg-[#131518] border border-[#282D38] text-[#CBD1DC]'
              }`}
            >
              <TrendingUp className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{lastTransition.summaryLine}</span>
            </div>
          )}

          <div className="text-xs font-mono tabular-nums text-[#9CA3AF] flex items-center gap-1.5 flex-wrap">
            <span>
              {debrief.passedRounds}/{debrief.totalRounds} cleared
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {debrief.codingCleared}/{debrief.codingTotal} rustc code proofs
            </span>
            <span aria-hidden="true">·</span>
            <span>{debrief.activeProofsCleared} non-MC proofs</span>
            <span aria-hidden="true">·</span>
            <span>Avg {debrief.avgElapsedSec}s</span>
          </div>
        </div>

        {lastTransition && lastTransition.newlyProvenNuances.length > 0 && (
          <div className="p-2.5 rounded bg-emerald-500/10 border border-emerald-500/30 space-y-1 text-xs">
            <div className="font-semibold text-emerald-200">
              Nuances Proven ({lastTransition.newlyProvenNuances.length})
            </div>
            <div className="text-[11px] font-mono text-emerald-100/90">
              {lastTransition.newlyProvenNuances
                .map((id) => CAMP_NUANCE_BY_ID[id]?.shortLabel ?? id)
                .join(' · ')}
            </div>
          </div>
        )}

        {debrief.missedItems.length > 0 && (
          <div className="p-3 rounded bg-amber-500/10 border border-amber-500/30 space-y-2">
            <div className="text-xs font-semibold text-amber-200 flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Cracks Exposed ({debrief.missedItems.length})</span>
            </div>
            <ul className="space-y-2 text-xs leading-relaxed text-[#E5E7EB]">
              {debrief.missedItems.map((item, idx) => (
                <li key={`${item.roundNumber}-${idx}`} className="space-y-0.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-white truncate">
                      <InlineFormattedText text={item.title} />
                    </span>
                    {item.code && (
                      <button
                        type="button"
                        onClick={() =>
                          handleLoadSnippet(item.code!, `Camp Review: ${item.title}`, `m-${idx}`)
                        }
                        className="text-[11px] font-medium text-[#E05A2B] hover:text-[#F07347] whitespace-nowrap shrink-0"
                      >
                        {loadedSnippetId === `m-${idx}` ? 'Loaded' : 'Load'}
                      </button>
                    )}
                  </div>
                  {item.takeaway && (
                    <p className="text-[#D0D5DF]">
                      <InlineFormattedText text={item.takeaway} />
                    </p>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}

        {session.outcomes.length > 0 && (
          <div className="space-y-1.5">
            <div className="text-[11px] font-mono text-[#9CA3AF]">Round Log</div>
            <ul className="space-y-1.5">
              {session.outcomes.map((item, i) => (
                <li
                  key={`${item.roundNumber}-${i}`}
                  className="px-2.5 py-2 rounded bg-[#131518] border border-[#242832] flex items-center justify-between gap-2 text-xs"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    {item.passed ? (
                      <CheckCircle2
                        className="w-3.5 h-3.5 text-emerald-400 shrink-0"
                        aria-hidden="true"
                      />
                    ) : (
                      <XCircle className="w-3.5 h-3.5 text-red-400 shrink-0" aria-hidden="true" />
                    )}
                    <span className="text-[11px] font-mono text-[#8B92A0] shrink-0">
                      R{item.roundNumber} · {getCampRoundLabel(item.kind)}
                    </span>
                    <span className="text-[#ECEEF2] truncate">
                      <InlineFormattedText text={item.title} />
                    </span>
                  </div>
                  <span className="font-mono text-[11px] tabular-nums text-[#8B92A0] whitespace-nowrap shrink-0">
                    {item.timedOut ? 'Timeout' : `${item.elapsedSec}s`}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="flex items-center gap-2 pt-1">
          <button
            type="button"
            onClick={handleStartCamp}
            className="tactile-primary flex-1 px-3.5 py-2 text-xs font-semibold text-white bg-[#E05A2B] hover:bg-[#EB6A3D] rounded-[4px] flex items-center justify-center gap-1.5 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#F38C63]"
          >
            <Flame className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Start Depth {nextSessionDepth} Session</span>
          </button>
          <button
            type="button"
            onClick={() => setPhase('brief')}
            className="px-3 py-2 text-xs font-medium text-[#ECEEF2] bg-[#222630] hover:bg-[#2C313F] border border-[#343A48] rounded-[4px] flex items-center gap-1.5 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#E05A2B]"
          >
            <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Briefing</span>
          </button>
        </div>
      </article>
    );
  }

  // Active 7-Round Examiner Session
  return (
    <article
      aria-label="Active Training Camp Round"
      className="p-3.5 rounded-md bg-[#1A1C22] border border-[#292D36] space-y-3"
    >
      {/* Camp HUD */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="text-[11px] font-mono tabular-nums text-[#E05A2B] flex items-center gap-1.5 flex-wrap">
          <span className="font-semibold">
            R{activePlan?.roundNumber ?? 1}/{activePlan?.totalRounds ?? CAMP_SESSION_ROUNDS}
          </span>
          <span aria-hidden="true" className="text-[#525866]">
            ·
          </span>
          <span className="text-[#ECEEF2]">{activePlan?.label ?? 'Preparing'}</span>
          <span aria-hidden="true" className="text-[#525866]">
            ·
          </span>
          <span
            className="text-[#9CA3AF]"
            title={`Depth ${activePlan?.depth ?? session.depth}: ${activePlan?.depthTitle ?? 'Edge'}`}
          >
            D{activePlan?.depth ?? session.depth}
            <span className="hidden @xl:inline">
              {' '}
              ({activePlan?.depthTitle ?? 'Edge'})
            </span>
          </span>
          {session.streak > 0 && (
            <>
              <span aria-hidden="true" className="text-[#525866]">
                ·
              </span>
              <span className="text-emerald-400">Streak {session.streak}</span>
            </>
          )}
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          {roundStatus !== 'loading' && roundStatus !== 'error' && (
            <div
              className={`flex items-center gap-1 font-mono text-xs font-semibold tabular-nums ${
                roundStatus === 'overtime'
                  ? 'text-amber-300'
                  : isLowTime
                    ? 'text-amber-300'
                    : 'text-[#F5F7FA]'
              }`}
            >
              <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>
                {roundStatus === 'overtime'
                  ? 'Overtime'
                  : isGradingExplain
                    ? 'Paused'
                    : formatCountdown(remainingSec)}
              </span>
            </div>
          )}
          <button
            type="button"
            onClick={handleEndSessionEarly}
            className="text-[11px] font-medium text-[#9CA3AF] hover:text-white whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#E05A2B] rounded-[3px]"
          >
            End Session
          </button>
        </div>
      </div>

      {/* Countdown Bar */}
      <div
        role="progressbar"
        aria-valuenow={timerPct}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="Round timer"
        className="h-1 w-full rounded-full bg-[#111214] overflow-hidden"
      >
        <div
          className={`h-full transition-all duration-300 ${
            roundStatus === 'resolved' && resolvedOutcome?.passed
              ? 'bg-emerald-400'
              : roundStatus === 'overtime' || isLowTime
                ? 'bg-amber-400'
                : 'bg-[#E05A2B]'
          }`}
          style={{ width: `${roundStatus === 'loading' ? 100 : timerPct}%` }}
        />
      </div>

      {/* Examiner Target Intent (Why this exact nuance & format right now) */}
      {activePlan?.examinerIntent && (
        <div className="px-2.5 py-1.5 rounded bg-[#131518] border border-[#242832] text-[11px] text-[#CBD1DC] leading-relaxed">
          <span className="font-mono text-[#E05A2B] mr-1.5">Target:</span>
          <InlineFormattedText text={activePlan.examinerIntent} />
        </div>
      )}

      {/* Loading / Synthesizing State */}
      {roundStatus === 'loading' && (
        <div className="p-4 rounded bg-[#131518] border border-[#242832] space-y-2.5">
          <div className="flex items-center gap-2.5 text-xs text-[#ECEEF2]">
            <Loader2 className="w-4 h-4 text-[#E05A2B] animate-spin shrink-0" aria-hidden="true" />
            <span>
              {isCodingRound
                ? `Synthesizing ${activePlan?.label ?? 'coding drill'} across L${activePlan?.drillConfig.lessonIds.join('+L')} and loading into editor...`
                : `Synthesizing rustc-verified ${activePlan?.label ?? 'challenge'} across L${activePlan?.drillConfig.lessonIds.join('+L')}...`}
            </span>
          </div>
          {((!isCodingRound && activePlan?.fallbackChallenge) ||
            (isCodingRound && activePlan?.fallbackCodingDrill)) && (
            <button
              type="button"
              onClick={handleUseCuratedFallbackNow}
              className="text-[11px] font-medium text-[#E05A2B] hover:text-[#F07347]"
            >
              {isCodingRound
                ? 'Load curated coding drill immediately →'
                : 'Use curated probe immediately →'}
            </button>
          )}
        </div>
      )}

      {/* Error Recovery State */}
      {roundStatus === 'error' && (
        <div className="p-3.5 rounded bg-amber-500/10 border border-amber-500/30 space-y-2.5 text-xs">
          <p className="text-amber-200">{loadError || 'Could not construct this round.'}</p>
          <div className="flex items-center gap-2 flex-wrap">
            {((isCodingRound && activePlan?.fallbackCodingDrill) ||
              (!isCodingRound && activePlan?.fallbackChallenge)) && (
              <button
                type="button"
                onClick={handleUseCuratedFallbackNow}
                className="px-3 py-1.5 text-xs font-semibold text-white bg-[#E05A2B] hover:bg-[#EB6A3D] rounded-[4px]"
              >
                {isCodingRound ? 'Load Curated Drill' : 'Use Curated Probe'}
              </button>
            )}
            <button
              type="button"
              onClick={() => launchRound(session)}
              className="px-3 py-1.5 text-xs font-medium text-[#ECEEF2] bg-[#222630] hover:bg-[#2C313F] border border-[#343A48] rounded-[4px]"
            >
              Retry AI Round
            </button>
            <button
              type="button"
              onClick={handleSkipCodingRound}
              className="px-3 py-1.5 text-xs font-medium text-[#9CA3AF] hover:text-white"
            >
              Skip to Next
            </button>
          </div>
        </div>
      )}

      {/* INTERACTIVE NON-EDITOR ROUNDS (Verdict Blitz, Exact Recall, Spot Fault, Defend Why) */}
      {!isCodingRound && activeChallenge && (roundStatus === 'live' || roundStatus === 'resolved') && (
        <CampRoundStage
          challenge={activeChallenge}
          roundStatus={roundStatus}
          resolvedOutcome={resolvedOutcome}
          hasNextRound={Boolean(pendingNextState && !pendingNextState.isComplete)}
          selectedVerdict={selectedVerdict}
          onSelectVerdict={setSelectedVerdict}
          onSubmitVerdict={handleSubmitVerdict}
          exactInput={exactInput}
          onChangeExactInput={setExactInput}
          onSubmitExactRecall={handleSubmitExactRecall}
          selectedFaultLine={selectedFaultLine}
          onSelectFaultLine={setSelectedFaultLine}
          onSubmitSpotFault={handleSubmitSpotFault}
          explainInput={explainInput}
          onChangeExplainInput={setExplainInput}
          isGradingExplain={isGradingExplain}
          explainGradeError={explainGradeError}
          explainPushback={explainPushback}
          explainFinalGrade={explainFinalGrade}
          onSubmitExplainWhy={() => void handleSubmitExplainWhy()}
          onFallbackRevealExplain={handleFallbackRevealExplain}
          loadedSnippetId={loadedSnippetId}
          onLoadSnippet={handleLoadSnippet}
          onContinueNext={handleContinueNext}
        />
      )}

      {/* LIVE CODING ROUNDS (Bug Surgery & Constraint Code) */}
      {isCodingRound && activeCampDrill && roundStatus !== 'loading' && (
        <div className="space-y-3">
          <div className="text-[11px] font-mono text-[#8B92A0]">
            L{activePlan?.drillConfig.lessonIds.join('+')} ·{' '}
            {activeCampDrill.specCitations.join(', ')} ·{' '}
            {activePlan?.drillConfig.skillFocus && activePlan.drillConfig.skillFocus !== 'auto'
              ? SKILL_FOCUS_META[activePlan.drillConfig.skillFocus].shortLabel
              : 'Cross-Concept'}
          </div>

          <h2 className="text-[14px] @2xl:text-[15px] font-semibold text-[#F5F7FA] leading-snug">
            <InlineFormattedText text={activeCampDrill.title} />
          </h2>

          <p className="text-xs leading-relaxed text-[#D4D9E2]">
            <InlineFormattedText text={activeCampDrill.explanation} />
          </p>

          {activeCampDrill.requirements && activeCampDrill.requirements.length > 0 && (
            <div className="p-3 rounded bg-[#131518] border border-[#242832] space-y-1.5">
              <div className="text-[11px] font-mono text-[#9CA3AF]">Spec Requirements</div>
              <ul className="space-y-1 text-xs text-[#E2E6EE]">
                {activeCampDrill.requirements.map((req, idx) => (
                  <li key={idx} className="flex items-start gap-2 leading-relaxed">
                    <span className="font-mono text-[#E05A2B] shrink-0">{idx + 1}.</span>
                    <span className="min-w-0">
                      <InlineFormattedText text={req} />
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {roundStatus === 'resolved' && resolvedOutcome ? (
            <div
              role="status"
              className="p-3 rounded bg-emerald-500/10 border border-emerald-500/35 space-y-2.5 text-xs text-emerald-100"
            >
              <div className="flex items-center gap-2 font-semibold">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
                <span>
                  Coding proof verified in {resolvedOutcome.elapsedSec}s — Mastery credited
                </span>
              </div>
              <button
                type="button"
                onClick={handleContinueNext}
                className="tactile-primary w-full px-3.5 py-2 text-xs font-semibold text-white bg-[#E05A2B] hover:bg-[#EB6A3D] rounded-[4px] flex items-center justify-center gap-1.5 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#F38C63]"
              >
                <span>
                  {pendingNextState?.isComplete
                    ? 'Finish & View Debrief'
                    : 'Next Round (Enter)'}
                </span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          ) : (
            <div className="space-y-2.5">
              <div
                className={`p-2.5 rounded border text-xs flex items-start gap-2 ${
                  roundStatus === 'overtime'
                    ? 'bg-amber-500/10 border-amber-500/35 text-amber-200'
                    : 'bg-[#131518] border-[#262B36] text-[#CBD1DC]'
                }`}
              >
                <Terminal className="w-4 h-4 text-[#E05A2B] shrink-0 mt-0.5" aria-hidden="true" />
                <span className="leading-relaxed">
                  {roundStatus === 'overtime'
                    ? 'Clock expired — finish and click Run with rustc (Ctrl+Enter) to prove it, or skip to move on.'
                    : 'Loaded into src/main.rs on the right. Write your solution and click Run with rustc (Ctrl+Enter) — passing auto-completes this round.'}
                </span>
              </div>

              {drillCheckResult &&
                drillCheckResult.verdict === 'needs-work' &&
                activeDrill?.title === activeCampDrill.title && (
                  <div className="p-2.5 rounded bg-amber-500/10 border border-amber-500/30 text-xs text-amber-100 space-y-1">
                    <div className="font-semibold text-amber-200">
                      Spec Check: Needs Adjustment
                    </div>
                    <p className="leading-relaxed">
                      <InlineFormattedText text={drillCheckResult.explanation} />
                    </p>
                  </div>
                )}

              {activeCampDrill.hints.length > 0 && revealedHints > 0 && (
                <div className="p-2.5 rounded bg-[#131518] border border-[#262B36] space-y-1.5 text-xs text-[#D4D9E2]">
                  {activeCampDrill.hints.slice(0, revealedHints).map((hint, idx) => (
                    <div key={idx} className="flex items-start gap-1.5">
                      <Lightbulb
                        className="w-3.5 h-3.5 text-amber-300 shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <span>
                        <InlineFormattedText text={hint} />
                      </span>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex items-center justify-between gap-2 flex-wrap pt-0.5">
                <div className="flex items-center gap-2">
                  {activeCampDrill.starterCode && (
                    <button
                      type="button"
                      onClick={handleResetCodingStarter}
                      className="px-2.5 py-1.5 text-[11px] font-medium text-[#CBD1DC] hover:text-white bg-[#222630] hover:bg-[#2C313F] border border-[#343A48] rounded-[4px] inline-flex items-center gap-1 whitespace-nowrap"
                    >
                      <RotateCcw className="w-3 h-3" aria-hidden="true" />
                      <span>Reset Starter</span>
                    </button>
                  )}
                  {revealedHints < activeCampDrill.hints.length && (
                    <button
                      type="button"
                      onClick={() => setRevealedHints((prev) => prev + 1)}
                      className="px-2.5 py-1.5 text-[11px] font-medium text-[#CBD1DC] hover:text-white bg-[#222630] hover:bg-[#2C313F] border border-[#343A48] rounded-[4px] inline-flex items-center gap-1 whitespace-nowrap"
                    >
                      <Lightbulb className="w-3 h-3 text-amber-300" aria-hidden="true" />
                      <span>
                        Hint ({revealedHints}/{activeCampDrill.hints.length})
                      </span>
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={handleSkipCodingRound}
                  className="px-2.5 py-1.5 text-[11px] font-medium text-[#9CA3AF] hover:text-white inline-flex items-center gap-1 whitespace-nowrap"
                >
                  <SkipForward className="w-3 h-3" aria-hidden="true" />
                  <span>Skip Round</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </article>
  );
});
