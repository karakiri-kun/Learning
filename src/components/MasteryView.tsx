import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  ArrowUpLeft,
  Bug,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Circle,
  ClipboardCheck,
  Clock,
  Crosshair,
  Flame,
  Layers,
  Loader2,
  PenTool,
  Play,
  RotateCcw,
  Shuffle,
  SlidersHorizontal,
  Sparkles,
  Square,
  Timer,
  XCircle,
} from 'lucide-react';
import {
  DIFFICULTY_META,
  MASTERY_PREDICT_BANK,
  SKILL_FOCUS_META,
} from '../data/masteryBank';
import {
  buildSprintDeck,
  computeSprintSummary,
  DIFFICULTY_TIER_KEYS,
  evaluatePredictionAnswer,
  filterPredictQuestions,
  formatCountdown,
  getAvailableSkillsForScope,
  getAvailableTiersForScope,
  isSkillRelevantToLessons,
  NON_AUTO_SKILL_KEYS,
  rankPredictQuestions,
  reconcileDrillConfigForLessons,
  reconcilePredictFilterState,
  recordCompletedSprint,
  recordMasteryOutcome,
  verifyPredictionAgainstRustc,
} from '../utils/masteryEngine';
import { executeRustWithFallback } from '../utils/rustExecuteClient';
import { handleTablistKeyDown } from '../utils/tablistKeyboard';
import { DarkSelect, type DarkSelectOption } from './DarkSelect';
import { InlineFormattedText } from './InlineFormattedText';
import type {
  ActiveDrillContext,
  ActiveTaskSpecContext,
  DrillConfig,
  DrillDifficulty,
  DrillSkillFocus,
  LessonSpec,
  MasteryStats,
  PredictQuestion,
  RustExecuteResult,
  SprintRoundResult,
  SprintSummary,
  TutorMode,
  TutorResponse,
} from '../types/workbench';

const MASTERY_TABS = ['predict', 'sprint', 'focused'] as const;
export type MasteryTab = (typeof MASTERY_TABS)[number];

const SPRINT_PRESETS = [
  { id: 'quick', label: 'Quick 3 · 3m', count: 3, durationSec: 180 },
  { id: 'standard', label: 'Standard 5 · 5m', count: 5, durationSec: 300 },
  { id: 'deep', label: 'Deep Dive 8 · 8m', count: 8, durationSec: 480 },
] as const;

const DIFFICULTY_KEYS = DIFFICULTY_TIER_KEYS;

function formatSkillLessonBadge(lessonIds: readonly number[], totalLessons: number): string {
  if (lessonIds.length >= totalLessons) return 'All lessons';
  return lessonIds.map((id) => `L${id}`).join(' · ');
}

interface MasteryViewProps {
  activeLesson: LessonSpec;
  lessons: LessonSpec[];
  masteryStats: MasteryStats;
  onUpdateMasteryStats: (
    updater: MasteryStats | ((prev: MasteryStats) => MasteryStats)
  ) => void;
  drillConfig: DrillConfig;
  isTutorLoading: boolean;
  tutorLoadingMode: TutorMode | null;
  liveStreamBody: string;
  tutorStatusText: string;
  tutorError: string | null;
  drillResponse: TutorResponse | null;
  drillCheckResult: TutorResponse | null;
  activeDrill: ActiveDrillContext | null;
  activeTaskSpec: ActiveTaskSpecContext | null;
  onDrillConfigChange: (next: DrillConfig) => void;
  onRunDrill: (
    mode: 'scratch-challenge' | 'fix-bug' | 'check-code',
    configOverride?: DrillConfig
  ) => void;
  onPrefetchSingleDrill?: (
    mode: 'scratch-challenge' | 'fix-bug',
    config?: DrillConfig
  ) => void;
  onCancelTutor?: () => void;
  onLoadDrillCode: (code: string, title: string, drillContext?: ActiveDrillContext) => void;
  onSelectActiveDrillPreview?: () => void;
  onLoadPracticeCode: (code: string, title: string) => void;
  onGeneratePredictQuiz: (
    config: DrillConfig,
    previousTitles: string[]
  ) => Promise<{ question: PredictQuestion | null; error: string | null }>;
}

export const MasteryView = memo(function MasteryView({
  activeLesson,
  lessons,
  masteryStats: stats,
  onUpdateMasteryStats: setStats,
  drillConfig,
  isTutorLoading,
  tutorLoadingMode,
  liveStreamBody,
  tutorStatusText,
  tutorError,
  drillResponse,
  drillCheckResult,
  activeDrill,
  activeTaskSpec,
  onDrillConfigChange,
  onRunDrill,
  onPrefetchSingleDrill,
  onCancelTutor,
  onLoadDrillCode,
  onSelectActiveDrillPreview,
  onLoadPracticeCode,
  onGeneratePredictQuiz,
}: MasteryViewProps) {
  const [subTab, setSubTab] = useState<MasteryTab>('predict');

  // Predict rustc state
  const [aiQuestions, setAiQuestions] = useState<PredictQuestion[]>([]);
  const [predictLessonIds, setPredictLessonIds] = useState<number[]>([]);
  const [multiSelectLessons, setMultiSelectLessons] = useState<boolean>(false);
  const [predictDifficulty, setPredictDifficulty] = useState<DrillDifficulty | 'all'>('all');
  const [predictSkill, setPredictSkill] = useState<DrillSkillFocus>('auto');
  const [missedOnly, setMissedOnly] = useState<boolean>(false);
  const [filterAdjustmentNote, setFilterAdjustmentNote] = useState<string | null>(null);
  const [shuffleSeed, setShuffleSeed] = useState<number>(0);
  const [seenQuestionIds, setSeenQuestionIds] = useState<string[]>([]);
  const [questionIndex, setQuestionIndex] = useState<number>(0);
  const [selectedChoiceId, setSelectedChoiceId] = useState<string | null>(null);
  const [lockedResult, setLockedResult] = useState<ReturnType<
    typeof evaluatePredictionAnswer
  > | null>(null);
  const [isVerifyingRustc, setIsVerifyingRustc] = useState<boolean>(false);
  const [rustcProof, setRustcProof] = useState<{
    result: RustExecuteResult;
    verification: ReturnType<typeof verifyPredictionAgainstRustc>;
  } | null>(null);
  const [rustcProofError, setRustcProofError] = useState<string | null>(null);
  const [isGeneratingQuiz, setIsGeneratingQuiz] = useState<boolean>(false);
  const [quizGenError, setQuizGenError] = useState<string | null>(null);
  const [loadedSnippetId, setLoadedSnippetId] = useState<string | null>(null);
  const loadFlashRef = useRef<number | null>(null);

  // Timed Sprint state
  const [sprintPresetId, setSprintPresetId] =
    useState<(typeof SPRINT_PRESETS)[number]['id']>('quick');
  const [sprintLessonIds, setSprintLessonIds] = useState<number[]>([]);
  const [sprintDifficulty, setSprintDifficulty] = useState<DrillDifficulty | 'all'>('all');
  const [sprintSkill, setSprintSkill] = useState<DrillSkillFocus>('auto');
  const [prioritizeMissed, setPrioritizeMissed] = useState<boolean>(true);
  const [sprintPhase, setSprintPhase] = useState<'setup' | 'active' | 'summary'>('setup');
  const [sprintDeck, setSprintDeck] = useState<PredictQuestion[]>([]);
  const [sprintRoundIdx, setSprintRoundIdx] = useState<number>(0);
  const [sprintSelectedChoice, setSprintSelectedChoice] = useState<string | null>(null);
  const [sprintRounds, setSprintRounds] = useState<SprintRoundResult[]>([]);
  const [sprintRemainingSec, setSprintRemainingSec] = useState<number>(180);
  const [sprintTotalDurationSec, setSprintTotalDurationSec] = useState<number>(180);
  const [sprintSummary, setSprintSummary] = useState<SprintSummary | null>(null);
  const roundStartMsRef = useRef<number>(Date.now());
  const sprintStartMsRef = useRef<number>(Date.now());

  // Integrated AI Drill Lab state (Tab 3: Coding Drills)
  const [showFocusConfig, setShowFocusConfig] = useState<boolean>(true);
  const [revealedHints, setRevealedHints] = useState<number>(0);
  const [justLoadedDrill, setJustLoadedDrill] = useState<boolean>(false);
  const drillLoadTimerRef = useRef<number | null>(null);
  const prefetchTimerRef = useRef<number | null>(null);
  const checkCardRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setRevealedHints(0);
    setJustLoadedDrill(false);
  }, [activeLesson.id, drillResponse?.title]);

  useEffect(() => {
    if (subTab !== 'focused') return;
    if ((isTutorLoading && tutorLoadingMode === 'check-code') || drillCheckResult) {
      checkCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [subTab, isTutorLoading, tutorLoadingMode, drillCheckResult]);

  useEffect(() => {
    return () => {
      if (loadFlashRef.current) window.clearTimeout(loadFlashRef.current);
      if (drillLoadTimerRef.current) window.clearTimeout(drillLoadTimerRef.current);
      if (prefetchTimerRef.current !== null) window.clearTimeout(prefetchTimerRef.current);
    };
  }, []);

  const cancelScheduledPrefetch = () => {
    if (prefetchTimerRef.current !== null) {
      window.clearTimeout(prefetchTimerRef.current);
      prefetchTimerRef.current = null;
    }
  };

  const schedulePrefetch = (mode: 'scratch-challenge' | 'fix-bug') => {
    if (!onPrefetchSingleDrill || isTutorLoading) return;
    cancelScheduledPrefetch();
    prefetchTimerRef.current = window.setTimeout(() => {
      prefetchTimerRef.current = null;
      onPrefetchSingleDrill(mode, drillConfig);
    }, 300);
  };

  const handleDrillTrigger = (
    mode: 'scratch-challenge' | 'fix-bug' | 'check-code',
    configOverride?: DrillConfig
  ) => {
    cancelScheduledPrefetch();
    if (mode !== 'check-code') {
      setRevealedHints(0);
    }
    onRunDrill(mode, configOverride ?? drillConfig);
  };

  const isPreviewingDifferentDrill = Boolean(
    activeDrill && drillResponse && drillResponse.title !== activeDrill.title
  );

  const handleLoadDrillClick = (resp: TutorResponse) => {
    if (!resp.starterCode) return;
    const drillMode = resp.mode === 'fix-bug' ? 'fix-bug' : 'scratch-challenge';
    onLoadDrillCode(resp.starterCode, resp.title, {
      mode: drillMode,
      title: resp.title,
      explanation: resp.explanation,
      requirements: resp.requirements,
      starterCode: resp.starterCode,
      lessonIds: drillConfig.lessonIds,
      difficulty: drillConfig.difficulty,
      skillFocus: drillConfig.skillFocus,
    });
    setJustLoadedDrill(true);
    if (drillLoadTimerRef.current) window.clearTimeout(drillLoadTimerRef.current);
    drillLoadTimerRef.current = window.setTimeout(() => setJustLoadedDrill(false), 1100);
  };

  const allQuestions = useMemo(
    () => [...aiQuestions, ...MASTERY_PREDICT_BANK],
    [aiQuestions]
  );

  const filteredQuestions = useMemo(() => {
    const matched = filterPredictQuestions(allQuestions, {
      lessonIds: predictLessonIds,
      difficulty: predictDifficulty,
      skillFocus: predictSkill,
      missedOnly,
      missedIds: stats.missedQuestionIds,
    });
    return rankPredictQuestions(matched, {
      lessonIds: predictLessonIds,
      activeLessonId: activeLesson.id,
      missedIds: stats.missedQuestionIds,
      seenIds: seenQuestionIds,
      shuffleSeed,
    });
  }, [
    allQuestions,
    predictLessonIds,
    predictDifficulty,
    predictSkill,
    missedOnly,
    stats.missedQuestionIds,
    activeLesson.id,
    seenQuestionIds,
    shuffleSeed,
  ]);

  const availablePredictSkills = useMemo(
    () =>
      getAvailableSkillsForScope(allQuestions, {
        lessonIds: predictLessonIds,
        difficulty: predictDifficulty,
        missedOnly,
        missedIds: stats.missedQuestionIds,
      }),
    [
      allQuestions,
      predictLessonIds,
      predictDifficulty,
      missedOnly,
      stats.missedQuestionIds,
    ]
  );

  const availablePredictTiers = useMemo(
    () =>
      getAvailableTiersForScope(allQuestions, {
        lessonIds: predictLessonIds,
        skillFocus: predictSkill,
        missedOnly,
        missedIds: stats.missedQuestionIds,
      }),
    [
      allQuestions,
      predictLessonIds,
      predictSkill,
      missedOnly,
      stats.missedQuestionIds,
    ]
  );

  const predictTierOptions = useMemo<DarkSelectOption<DrillDifficulty | 'all'>[]>(
    () =>
      availablePredictTiers.map((tier) =>
        tier.key === 'all'
          ? {
              value: 'all',
              label: 'All Tiers',
              description: 'Include Standard, Edge Case, and Spec Deep-Dive problems.',
              count: tier.count,
            }
          : {
              value: tier.key,
              label: DIFFICULTY_META[tier.key].label,
              triggerLabel: DIFFICULTY_META[tier.key].shortLabel,
              description: DIFFICULTY_META[tier.key].description,
              count: tier.count,
              disabled: tier.count === 0 && predictDifficulty !== tier.key,
            }
      ),
    [availablePredictTiers, predictDifficulty]
  );

  const predictSkillOptions = useMemo<DarkSelectOption<DrillSkillFocus>[]>(() => {
    const allCount = filterPredictQuestions(allQuestions, {
      lessonIds: predictLessonIds,
      difficulty: predictDifficulty,
      missedOnly,
      missedIds: stats.missedQuestionIds,
    }).length;
    const relevantSkills = availablePredictSkills.filter(
      (s) => s.relevant || s.key === predictSkill
    );

    return [
      {
        value: 'auto',
        label:
          predictLessonIds.length === 1
            ? `All L${predictLessonIds[0]} Skills`
            : 'All Relevant Skills',
        triggerLabel: 'All Skills',
        description:
          predictLessonIds.length === 0
            ? 'Every Ch. 8 & 10 property across all lessons.'
            : `All properties applicable to ${predictLessonIds.map((id) => `L${id}`).join(', ')}.`,
        count: allCount,
      },
      ...relevantSkills.map((item) => ({
        value: item.key,
        label: SKILL_FOCUS_META[item.key].label,
        triggerLabel: SKILL_FOCUS_META[item.key].shortLabel,
        description: SKILL_FOCUS_META[item.key].description,
        meta: formatSkillLessonBadge(item.lessons, lessons.length),
        count: item.count,
        disabled: item.count === 0 && predictSkill !== item.key,
      })),
    ];
  }, [
    allQuestions,
    availablePredictSkills,
    lessons.length,
    missedOnly,
    predictDifficulty,
    predictLessonIds,
    predictSkill,
    stats.missedQuestionIds,
  ]);

  const safeIndex =
    filteredQuestions.length > 0 ? questionIndex % filteredQuestions.length : 0;
  const activeQuestion: PredictQuestion | null = filteredQuestions[safeIndex] ?? null;

  const resetPredictInteraction = useCallback(() => {
    setSelectedChoiceId(null);
    setLockedResult(null);
    setRustcProof(null);
    setRustcProofError(null);
  }, []);

  const prevActiveLessonIdRef = useRef<number>(activeLesson.id);

  // Keep single-lesson Predict scope aligned ONLY when the learner switches activeLesson in the main workbench
  useEffect(() => {
    if (prevActiveLessonIdRef.current === activeLesson.id) return;
    prevActiveLessonIdRef.current = activeLesson.id;

    if (predictLessonIds.length === 1 && predictLessonIds[0] !== activeLesson.id) {
      const reconciled = reconcilePredictFilterState(allQuestions, {
        lessonIds: [activeLesson.id],
        skillFocus: predictSkill,
        difficulty: predictDifficulty,
        missedOnly,
        missedIds: stats.missedQuestionIds,
      });
      setPredictLessonIds(reconciled.lessonIds);
      setPredictSkill(reconciled.skillFocus);
      setPredictDifficulty(reconciled.difficulty);
      setFilterAdjustmentNote(reconciled.adjustmentNote);
      setShuffleSeed(0);
      setQuestionIndex(0);
      resetPredictInteraction();
    }
  }, [
    activeLesson.id,
    allQuestions,
    missedOnly,
    predictDifficulty,
    predictLessonIds,
    predictSkill,
    resetPredictInteraction,
    stats.missedQuestionIds,
  ]);

  const applyPredictLessonScope = useCallback(
    (nextLessonIds: number[]) => {
      const reconciled = reconcilePredictFilterState(allQuestions, {
        lessonIds: nextLessonIds,
        skillFocus: predictSkill,
        difficulty: predictDifficulty,
        missedOnly,
        missedIds: stats.missedQuestionIds,
      });
      setPredictLessonIds(reconciled.lessonIds);
      setPredictSkill(reconciled.skillFocus);
      setPredictDifficulty(reconciled.difficulty);
      setFilterAdjustmentNote(reconciled.adjustmentNote);
      setShuffleSeed(0);
      setQuestionIndex(0);
      resetPredictInteraction();
    },
    [
      allQuestions,
      missedOnly,
      predictDifficulty,
      predictSkill,
      resetPredictInteraction,
      stats.missedQuestionIds,
    ]
  );

  const handleTogglePredictLesson = (id: number) => {
    if (multiSelectLessons) {
      const next = predictLessonIds.includes(id)
        ? predictLessonIds.filter((item) => item !== id)
        : [...predictLessonIds, id].sort((a, b) => a - b);
      applyPredictLessonScope(next);
      return;
    }
    // Single-focus click: immediately jump straight to this lesson (or back to All if clicking the already-solo lesson)
    const next =
      predictLessonIds.length === 1 && predictLessonIds[0] === id ? [] : [id];
    applyPredictLessonScope(next);
  };

  const handleClearPredictFilters = () => {
    setPredictLessonIds([]);
    setPredictDifficulty('all');
    setPredictSkill('auto');
    setMissedOnly(false);
    setFilterAdjustmentNote(null);
    setShuffleSeed(0);
    setQuestionIndex(0);
    resetPredictInteraction();
  };

  const handleShufflePredict = () => {
    setFilterAdjustmentNote(null);
    setShuffleSeed((prev) => (prev > 0 ? prev + 1 : (Date.now() % 100_000) + 1));
    setQuestionIndex(0);
    resetPredictInteraction();
  };

  const handleLockPrediction = () => {
    if (!activeQuestion || !selectedChoiceId || lockedResult) return;
    const evalResult = evaluatePredictionAnswer(activeQuestion, selectedChoiceId);
    setLockedResult(evalResult);
    setStats((prev) => recordMasteryOutcome(prev, activeQuestion, evalResult.correct));
    setSeenQuestionIds((prev) =>
      prev.includes(activeQuestion.id) ? prev : [...prev.slice(-39), activeQuestion.id]
    );
  };

  const handlePrevQuestion = () => {
    if (filteredQuestions.length <= 1) return;
    setQuestionIndex(
      (prev) => (prev - 1 + filteredQuestions.length) % filteredQuestions.length
    );
    resetPredictInteraction();
  };

  const handleNextQuestion = () => {
    if (filteredQuestions.length === 0) return;
    setQuestionIndex((prev) => (prev + 1) % filteredQuestions.length);
    resetPredictInteraction();
  };

  const handleVerifyWithRustc = async () => {
    if (!activeQuestion || isVerifyingRustc) return;
    setIsVerifyingRustc(true);
    setRustcProofError(null);
    try {
      const data = await executeRustWithFallback(activeQuestion.code);
      if (data.error) {
        setRustcProofError(data.error);
        return;
      }
      const verification = verifyPredictionAgainstRustc(activeQuestion.expectedOutcome, data);
      setRustcProof({ result: data, verification });
    } catch (err) {
      setRustcProofError(
        err instanceof Error ? err.message : 'Unable to contact Rust compiler.'
      );
    } finally {
      setIsVerifyingRustc(false);
    }
  };

  const handleLoadIntoEditor = (code: string, title: string, id: string) => {
    onLoadPracticeCode(code, title);
    setLoadedSnippetId(id);
    if (loadFlashRef.current) window.clearTimeout(loadFlashRef.current);
    loadFlashRef.current = window.setTimeout(() => setLoadedSnippetId(null), 1100);
  };

  const handleGenerateAiQuiz = async () => {
    if (isGeneratingQuiz) return;
    setIsGeneratingQuiz(true);
    setQuizGenError(null);
    const quizConfig: DrillConfig = {
      lessonIds:
        predictLessonIds.length > 0 ? predictLessonIds : [activeLesson.id],
      difficulty: predictDifficulty === 'all' ? 'edge-case' : predictDifficulty,
      skillFocus: predictSkill,
    };
    const previousTitles = allQuestions.map((q) => q.title).slice(0, 12);
    const { question, error } = await onGeneratePredictQuiz(quizConfig, previousTitles);
    setIsGeneratingQuiz(false);
    if (error) {
      setQuizGenError(error);
      return;
    }
    if (question) {
      setAiQuestions((prev) => [question, ...prev.slice(0, 9)]);
      setMissedOnly(false);
      setQuestionIndex(0);
      resetPredictInteraction();
    }
  };

  // --- Timed Sprint lifecycle ---
  const finalizeSprint = useCallback(
    (completedRounds: SprintRoundResult[], remainingQuestions: PredictQuestion[]) => {
      const timedOutRounds: SprintRoundResult[] = remainingQuestions.map((q) => ({
        questionId: q.id,
        title: q.title,
        skillFocus: q.skillFocus,
        specRefs: q.specRefs,
        selectedChoiceId: null,
        correctChoiceId: q.correctChoiceId,
        correct: false,
        timedOut: true,
        elapsedSec: 0,
        propertyTakeaway: q.propertyTakeaway,
      }));
      const allRounds = [...completedRounds, ...timedOutRounds];
      const elapsedSec = Math.min(
        sprintTotalDurationSec,
        Math.max(1, Math.round((Date.now() - sprintStartMsRef.current) / 1000))
      );
      const summary = computeSprintSummary(allRounds, elapsedSec);

      setSprintRounds(allRounds);
      setSprintSummary(summary);
      setSprintPhase('summary');
      setStats((prev) => {
        let next = prev;
        for (const r of allRounds) {
          next = recordMasteryOutcome(
            next,
            { id: r.questionId, skillFocus: r.skillFocus },
            r.correct
          );
        }
        return recordCompletedSprint(next, summary);
      });
    },
    [sprintTotalDurationSec]
  );

  // Countdown tick during active sprint
  useEffect(() => {
    if (sprintPhase !== 'active') return;
    const timer = window.setInterval(() => {
      setSprintRemainingSec((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [sprintPhase]);

  // Auto-finalize when countdown reaches 0
  useEffect(() => {
    if (sprintPhase === 'active' && sprintRemainingSec === 0) {
      const remaining = sprintDeck.slice(sprintRoundIdx);
      finalizeSprint(sprintRounds, remaining);
    }
  }, [sprintPhase, sprintRemainingSec, sprintDeck, sprintRoundIdx, sprintRounds, finalizeSprint]);

  const handleStartSprint = () => {
    const preset =
      SPRINT_PRESETS.find((p) => p.id === sprintPresetId) ?? SPRINT_PRESETS[0];
    const deck = buildSprintDeck(allQuestions, {
      lessonIds: sprintLessonIds,
      difficulty: sprintDifficulty,
      skillFocus: sprintSkill,
      missedIds: prioritizeMissed ? stats.missedQuestionIds : [],
      count: preset.count,
      seed: Date.now(),
    });
    if (deck.length === 0) return;
    setSprintDeck(deck);
    setSprintRoundIdx(0);
    setSprintRounds([]);
    setSprintSelectedChoice(null);
    setSprintSummary(null);
    setSprintTotalDurationSec(preset.durationSec);
    setSprintRemainingSec(preset.durationSec);
    const now = Date.now();
    sprintStartMsRef.current = now;
    roundStartMsRef.current = now;
    setSprintPhase('active');
  };

  const handleSubmitSprintRound = () => {
    const currentQ = sprintDeck[sprintRoundIdx];
    if (!currentQ || !sprintSelectedChoice) return;
    const elapsedSec = Math.max(
      1,
      Math.round((Date.now() - roundStartMsRef.current) / 1000)
    );
    const isCorrect = sprintSelectedChoice === currentQ.correctChoiceId;
    const roundResult: SprintRoundResult = {
      questionId: currentQ.id,
      title: currentQ.title,
      skillFocus: currentQ.skillFocus,
      specRefs: currentQ.specRefs,
      selectedChoiceId: sprintSelectedChoice,
      correctChoiceId: currentQ.correctChoiceId,
      correct: isCorrect,
      timedOut: false,
      elapsedSec,
      propertyTakeaway: currentQ.propertyTakeaway,
    };

    const nextRounds = [...sprintRounds, roundResult];
    if (sprintRoundIdx + 1 >= sprintDeck.length) {
      finalizeSprint(nextRounds, []);
    } else {
      setSprintRounds(nextRounds);
      setSprintRoundIdx((prev) => prev + 1);
      setSprintSelectedChoice(null);
      roundStartMsRef.current = Date.now();
    }
  };

  const handleDrillMissedProperties = () => {
    if (sprintSummary && sprintSummary.missedQuestionIds.length > 0) {
      setPredictLessonIds([]);
      setPredictDifficulty('all');
      setPredictSkill('auto');
      setMissedOnly(true);
      setQuestionIndex(0);
      resetPredictInteraction();
      setSubTab('predict');
    } else {
      const deepConfig: DrillConfig = {
        lessonIds: lessons.map((l) => l.id),
        difficulty: 'spec-deep-dive',
        skillFocus: 'compound-nesting',
      };
      onDrillConfigChange(deepConfig);
      setSubTab('focused');
      handleDrillTrigger('scratch-challenge', deepConfig);
    }
  };

  // --- Timed Sprint smart filter options ---
  const sprintAvailableSkills = useMemo(
    () =>
      getAvailableSkillsForScope(allQuestions, {
        lessonIds: sprintLessonIds,
        difficulty: sprintDifficulty,
      }),
    [allQuestions, sprintLessonIds, sprintDifficulty]
  );

  const sprintTierOptions = useMemo<DarkSelectOption<DrillDifficulty | 'all'>[]>(() => {
    const tiers = getAvailableTiersForScope(allQuestions, {
      lessonIds: sprintLessonIds,
      skillFocus: sprintSkill,
    });
    return tiers.map((tier) =>
      tier.key === 'all'
        ? {
            value: 'all',
            label: 'Balanced Mix (All Tiers)',
            triggerLabel: 'All Tiers',
            description: 'Mixes Standard, Edge Case, and Spec Deep-Dive rounds.',
            count: tier.count,
          }
        : {
            value: tier.key,
            label: DIFFICULTY_META[tier.key].label,
            triggerLabel: DIFFICULTY_META[tier.key].shortLabel,
            description: DIFFICULTY_META[tier.key].description,
            count: tier.count,
          }
    );
  }, [allQuestions, sprintLessonIds, sprintSkill]);

  const sprintSkillOptions = useMemo<DarkSelectOption<DrillSkillFocus>[]>(() => {
    const allCount = filterPredictQuestions(allQuestions, {
      lessonIds: sprintLessonIds,
      difficulty: sprintDifficulty,
    }).length;
    const relevant = sprintAvailableSkills.filter(
      (s) => s.relevant || s.key === sprintSkill
    );
    return [
      {
        value: 'auto',
        label: 'All Relevant Skills',
        triggerLabel: 'All Skills',
        description: 'Draws across every property covered by the selected topics.',
        count: allCount,
      },
      ...relevant.map((item) => ({
        value: item.key,
        label: SKILL_FOCUS_META[item.key].label,
        triggerLabel: SKILL_FOCUS_META[item.key].shortLabel,
        description: SKILL_FOCUS_META[item.key].description,
        meta: formatSkillLessonBadge(item.lessons, lessons.length),
        count: item.count,
      })),
    ];
  }, [
    allQuestions,
    lessons.length,
    sprintAvailableSkills,
    sprintDifficulty,
    sprintLessonIds,
    sprintSkill,
  ]);

  const sprintExactPoolCount = useMemo(
    () =>
      filterPredictQuestions(allQuestions, {
        lessonIds: sprintLessonIds,
        difficulty: sprintDifficulty,
        skillFocus: sprintSkill,
      }).length,
    [allQuestions, sprintDifficulty, sprintLessonIds, sprintSkill]
  );

  const activeSprintPreset =
    SPRINT_PRESETS.find((p) => p.id === sprintPresetId) ?? SPRINT_PRESETS[0];

  const handleUpdateSprintLessons = (nextLessonIds: number[]) => {
    setSprintLessonIds(nextLessonIds);
    if (
      sprintSkill !== 'auto' &&
      !isSkillRelevantToLessons(sprintSkill, nextLessonIds, allQuestions)
    ) {
      setSprintSkill('auto');
    }
  };

  // --- Coding Drills Config handlers ---
  const handleToggleFocusedLesson = (id: number) => {
    const exists = drillConfig.lessonIds.includes(id);
    if (exists && drillConfig.lessonIds.length === 1) return; // keep >= 1 selected
    const nextIds = exists
      ? drillConfig.lessonIds.filter((item) => item !== id)
      : [...drillConfig.lessonIds, id].sort((a, b) => a - b);
    onDrillConfigChange(reconcileDrillConfigForLessons(drillConfig, nextIds));
  };

  const focusedSkillOptions = useMemo<DarkSelectOption<DrillSkillFocus>[]>(() => {
    const relevantKeys = NON_AUTO_SKILL_KEYS.filter(
      (key) =>
        isSkillRelevantToLessons(key, drillConfig.lessonIds) ||
        key === drillConfig.skillFocus
    );
    return [
      {
        value: 'auto',
        label: SKILL_FOCUS_META.auto.label,
        triggerLabel: SKILL_FOCUS_META.auto.label,
        description: SKILL_FOCUS_META.auto.description,
      },
      ...relevantKeys.map((key) => ({
        value: key,
        label: SKILL_FOCUS_META[key].label,
        triggerLabel: SKILL_FOCUS_META[key].label,
        description: SKILL_FOCUS_META[key].description,
        meta: formatSkillLessonBadge(SKILL_FOCUS_META[key].lessons, lessons.length),
      })),
    ];
  }, [drillConfig.lessonIds, drillConfig.skillFocus, lessons.length]);

  const scopeLabel =
    drillConfig.lessonIds.length === lessons.length
      ? `All ${lessons.length} Lessons`
      : drillConfig.lessonIds.length > 1
        ? `Lessons ${drillConfig.lessonIds.join(', ')}`
        : `Lesson ${drillConfig.lessonIds[0] ?? activeLesson.id}`;

  const overallAccuracyPct =
    stats.totalAnswered > 0
      ? Math.round((stats.totalCorrect / stats.totalAnswered) * 100)
      : null;

  const activeSprintQuestion =
    sprintPhase === 'active' ? sprintDeck[sprintRoundIdx] ?? null : null;

  // Keep latest handlers in a ref so the keyboard shortcut listener stays lightweight & fresh
  const keyboardHandlersRef = useRef({
    subTab,
    activeQuestion,
    selectedChoiceId,
    lockedResult,
    sprintPhase,
    activeSprintQuestion,
    sprintSelectedChoice,
    handleLockPrediction,
    handleNextQuestion,
    handleSubmitSprintRound,
  });
  keyboardHandlersRef.current = {
    subTab,
    activeQuestion,
    selectedChoiceId,
    lockedResult,
    sprintPhase,
    activeSprintQuestion,
    sprintSelectedChoice,
    handleLockPrediction,
    handleNextQuestion,
    handleSubmitSprintRound,
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;

      const target = e.target as HTMLElement | null;
      if (target) {
        const tag = target.tagName;
        if (
          tag === 'INPUT' ||
          tag === 'TEXTAREA' ||
          tag === 'SELECT' ||
          target.isContentEditable ||
          target.closest('.monaco-editor, [role="dialog"]')
        ) {
          return;
        }
      }

      const state = keyboardHandlersRef.current;

      if (e.key >= '1' && e.key <= '4') {
        const idx = Number(e.key) - 1;
        if (state.subTab === 'predict' && state.activeQuestion && !state.lockedResult) {
          const choice = state.activeQuestion.choices[idx];
          if (choice) {
            e.preventDefault();
            setSelectedChoiceId(choice.id);
          }
        } else if (
          state.subTab === 'sprint' &&
          state.sprintPhase === 'active' &&
          state.activeSprintQuestion
        ) {
          const choice = state.activeSprintQuestion.choices[idx];
          if (choice) {
            e.preventDefault();
            setSprintSelectedChoice(choice.id);
          }
        }
        return;
      }

      if (e.key === 'Enter') {
        // Let native button/link activation handle Enter when a control has focus
        if (target && (target.tagName === 'BUTTON' || target.tagName === 'A')) {
          return;
        }
        if (state.subTab === 'predict' && state.activeQuestion) {
          if (!state.lockedResult && state.selectedChoiceId) {
            e.preventDefault();
            state.handleLockPrediction();
          } else if (state.lockedResult) {
            e.preventDefault();
            state.handleNextQuestion();
          }
        } else if (
          state.subTab === 'sprint' &&
          state.sprintPhase === 'active' &&
          state.activeSprintQuestion &&
          state.sprintSelectedChoice
        ) {
          e.preventDefault();
          state.handleSubmitSprintRound();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <div className="space-y-4">
      {/* Header + Quiet Unboxed Mastery Metrics */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <h1 className="text-base font-semibold text-[#F5F7FA] tracking-tight">
            Mastery &amp; AI Drill Lab
          </h1>
          <span className="text-[11px] font-mono text-[#E05A2B] whitespace-nowrap">
            Ch. 8 &amp; 10 Spec
          </span>
        </div>

        <div className="text-[11px] font-mono tabular-nums text-[#8B92A0] flex items-center gap-1.5 flex-wrap">
          <span>
            Accuracy:{' '}
            <span className="text-[#ECEEF2]">
              {overallAccuracyPct !== null
                ? `${overallAccuracyPct}% (${stats.totalCorrect}/${stats.totalAnswered})`
                : '—'}
            </span>
          </span>
          <span aria-hidden="true" className="text-[#525866]">
            ·
          </span>
          <span>
            Best sprint:{' '}
            <span className="text-[#ECEEF2]">
              {stats.bestSprintPct !== null ? `${stats.bestSprintPct}%` : '—'}
            </span>
          </span>
          <span aria-hidden="true" className="text-[#525866]">
            ·
          </span>
          <span>
            Missed queue:{' '}
            <span
              className={
                stats.missedQuestionIds.length > 0 ? 'text-amber-300' : 'text-emerald-400'
              }
            >
              {stats.missedQuestionIds.length}
            </span>
          </span>
        </div>

        {/* 3-Way Sub-Mode Switcher */}
        <div
          role="tablist"
          aria-label="Mastery modes"
          onKeyDown={(e) => handleTablistKeyDown(e, MASTERY_TABS, subTab, setSubTab)}
          className="flex items-center gap-1 bg-[#111214] p-1 rounded-md border border-[#24272E] w-full"
        >
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'predict'}
            tabIndex={subTab === 'predict' ? 0 : -1}
            onClick={() => setSubTab('predict')}
            className={`flex-1 px-2 py-1.5 text-xs font-medium rounded-[4px] transition-colors whitespace-nowrap shrink-0 flex items-center justify-center gap-1.5 focus-visible:outline-2 focus-visible:outline-[#E05A2B] ${
              subTab === 'predict'
                ? 'bg-[#262932] text-white'
                : 'text-[#9CA3AF] hover:text-[#ECEEF2]'
            }`}
          >
            <Crosshair className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Predict rustc</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'sprint'}
            tabIndex={subTab === 'sprint' ? 0 : -1}
            onClick={() => setSubTab('sprint')}
            className={`flex-1 px-2 py-1.5 text-xs font-medium rounded-[4px] transition-colors whitespace-nowrap shrink-0 flex items-center justify-center gap-1.5 focus-visible:outline-2 focus-visible:outline-[#E05A2B] ${
              subTab === 'sprint'
                ? 'bg-[#262932] text-white'
                : 'text-[#9CA3AF] hover:text-[#ECEEF2]'
            }`}
          >
            <Timer className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Timed Sprint</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'focused'}
            tabIndex={subTab === 'focused' ? 0 : -1}
            onClick={() => setSubTab('focused')}
            className={`flex-1 px-2 py-1.5 text-xs font-medium rounded-[4px] transition-colors whitespace-nowrap shrink-0 flex items-center justify-center gap-1.5 focus-visible:outline-2 focus-visible:outline-[#E05A2B] ${
              subTab === 'focused'
                ? 'bg-[#262932] text-white'
                : 'text-[#9CA3AF] hover:text-[#ECEEF2]'
            }`}
          >
            <Flame className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>AI Drill Lab</span>
          </button>
        </div>
      </div>

      {/* ==================== TAB 1: PREDICT RUSTC ==================== */}
      {subTab === 'predict' && (
        <div className="space-y-3.5">
          {/* Smart Lesson-Aware Scope Bar */}
          <div className="p-3 rounded-md bg-[#1A1C22] border border-[#282C35] space-y-2.5">
            <div className="flex items-center justify-between gap-2 text-[11px]">
              <div className="font-mono tabular-nums text-[#9CA3AF] truncate">
                <span className="text-[#ECEEF2] font-semibold">{filteredQuestions.length}</span>{' '}
                {filteredQuestions.length === 1 ? 'problem' : 'problems'}
                <span aria-hidden="true" className="text-[#525866] mx-1.5">
                  ·
                </span>
                <span>
                  {predictLessonIds.length === 0
                    ? `All ${lessons.length} lessons`
                    : predictLessonIds.length === 1
                      ? `L${predictLessonIds[0]} ${lessons.find((l) => l.id === predictLessonIds[0])?.shortLabel ?? ''}`
                      : `Mix: L${predictLessonIds.join('+')}`}
                </span>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  aria-pressed={multiSelectLessons}
                  title="Combine multiple lessons in one filter"
                  onClick={() => setMultiSelectLessons((prev) => !prev)}
                  className={`px-2 py-0.5 text-[11px] font-medium rounded-[4px] border transition-colors flex items-center gap-1 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#E05A2B] ${
                    multiSelectLessons
                      ? 'bg-[#262932] text-white border-[#E05A2B]/60'
                      : 'bg-[#131518] text-[#9CA3AF] border-[#262B35] hover:text-[#ECEEF2]'
                  }`}
                >
                  <Layers className="w-3 h-3 text-[#E05A2B]" aria-hidden="true" />
                  <span>Mix</span>
                </button>

                <button
                  type="button"
                  disabled={filteredQuestions.length <= 1}
                  title="Shuffle problem order"
                  onClick={handleShufflePredict}
                  className="px-2 py-0.5 text-[11px] font-medium rounded-[4px] border bg-[#131518] text-[#9CA3AF] border-[#262B35] hover:text-[#ECEEF2] disabled:opacity-40 transition-colors flex items-center gap-1 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#E05A2B]"
                >
                  <Shuffle className="w-3 h-3 text-[#E05A2B]" aria-hidden="true" />
                  <span>Shuffle</span>
                </button>
              </div>
            </div>

            <div className="flex items-center gap-1 flex-wrap">
              <button
                type="button"
                aria-pressed={predictLessonIds.length === 0}
                onClick={() => applyPredictLessonScope([])}
                className={`px-2 py-1 text-[11px] font-medium rounded-[4px] border transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#E05A2B] ${
                  predictLessonIds.length === 0
                    ? 'bg-[#262932] text-white border-[#E05A2B]/65'
                    : 'bg-[#131518] text-[#9CA3AF] border-[#262B35] hover:text-[#ECEEF2]'
                }`}
              >
                All {lessons.length}
              </button>
              {lessons.map((l) => {
                const active = predictLessonIds.includes(l.id);
                return (
                  <button
                    key={l.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => handleTogglePredictLesson(l.id)}
                    className={`px-2 py-1 text-[11px] font-medium rounded-[4px] border transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#E05A2B] ${
                      active
                        ? 'bg-[#262932] text-white border-[#E05A2B]/65'
                        : 'bg-[#131518] text-[#9CA3AF] border-[#262B35] hover:text-[#ECEEF2]'
                    }`}
                  >
                    {l.id}. {l.shortLabel}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <DarkSelect
                ariaLabel="Filter prediction difficulty"
                value={predictDifficulty}
                options={predictTierOptions}
                activeAccent={predictDifficulty !== 'all'}
                popoverClassName="w-[min(300px,calc(100vw-2.5rem))]"
                onChange={(nextTier) => {
                  setPredictDifficulty(nextTier);
                  setFilterAdjustmentNote(null);
                  setQuestionIndex(0);
                  resetPredictInteraction();
                }}
                className="flex-1 min-w-[125px]"
              />

              <DarkSelect
                ariaLabel="Filter prediction skill focus"
                value={predictSkill}
                options={predictSkillOptions}
                activeAccent={predictSkill !== 'auto'}
                align="right"
                popoverClassName="w-[min(340px,calc(100vw-2.5rem))]"
                onChange={(nextSkill) => {
                  setPredictSkill(nextSkill);
                  setFilterAdjustmentNote(null);
                  setQuestionIndex(0);
                  resetPredictInteraction();
                }}
                className="flex-1 min-w-[140px]"
              />

              {stats.missedQuestionIds.length > 0 && (
                <button
                  type="button"
                  aria-pressed={missedOnly}
                  onClick={() => {
                    setMissedOnly((prev) => !prev);
                    setFilterAdjustmentNote(null);
                    setQuestionIndex(0);
                    resetPredictInteraction();
                  }}
                  className={`px-2.5 py-1.5 text-xs font-medium rounded-[4px] border whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-[#E05A2B] ${
                    missedOnly
                      ? 'bg-amber-500/15 text-amber-200 border-amber-500/45'
                      : 'bg-[#111214] text-[#9CA3AF] border-[#282C35] hover:text-[#ECEEF2]'
                  }`}
                >
                  Missed ({stats.missedQuestionIds.length})
                </button>
              )}
            </div>

            {filterAdjustmentNote && (
              <div className="text-[11px] font-mono text-[#A6B0C0] flex items-center justify-between gap-2 pt-0.5">
                <span>{filterAdjustmentNote}</span>
                <button
                  type="button"
                  onClick={() => setFilterAdjustmentNote(null)}
                  className="text-[#8B92A0] hover:text-white text-[10px]"
                >
                  Dismiss
                </button>
              </div>
            )}
          </div>

          {quizGenError && (
            <div
              role="alert"
              className="p-3 rounded-md bg-red-500/10 border border-red-500/30 text-xs text-red-200"
            >
              {quizGenError}
            </div>
          )}

          {!activeQuestion ? (
            <div className="p-4 rounded-md bg-[#1A1C22] border border-[#282C35] space-y-3 text-xs text-[#B4BAC6]">
              <p>No saved prediction problems match that exact filter combination yet.</p>
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  disabled={isGeneratingQuiz}
                  onClick={handleGenerateAiQuiz}
                  className="tactile-primary px-3 py-1.5 text-xs font-semibold text-white bg-[#E05A2B] hover:bg-[#EB6A3D] disabled:opacity-50 rounded-[4px] flex items-center gap-1.5 focus-visible:outline-2 focus-visible:outline-[#F38C63]"
                >
                  {isGeneratingQuiz ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  <span>{isGeneratingQuiz ? 'Generating...' : 'Generate AI Question'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleClearPredictFilters}
                  className="px-3 py-1.5 text-xs font-medium text-white bg-[#262932] hover:bg-[#313643] border border-[#363B47] rounded-[4px] focus-visible:outline-2 focus-visible:outline-[#E05A2B]"
                >
                  Reset Filters
                </button>
              </div>
            </div>
          ) : (
            <article
              key={activeQuestion.id}
              aria-label="Predict rustc Question"
              className="p-3.5 rounded-md bg-[#1A1C22] border border-[#292D36] space-y-3"
            >
              {/* Unboxed Metadata + Prev/Next Strip */}
              <div className="flex items-center justify-between gap-2 text-[11px] font-mono tabular-nums flex-wrap">
                <span className="text-[#E05A2B]">
                  L{activeQuestion.lessons.join('+')} · {activeQuestion.specRefs.join(', ')} ·{' '}
                  {DIFFICULTY_META[activeQuestion.difficulty].shortLabel}
                  {activeQuestion.source === 'ai'
                    ? ' · AI rustc-verified'
                    : stats.missedQuestionIds.includes(activeQuestion.id)
                      ? ' · Review missed'
                      : ''}
                </span>
                <div className="flex items-center gap-1 text-[#8B92A0]">
                  <button
                    type="button"
                    aria-label="Previous prediction question"
                    disabled={filteredQuestions.length <= 1}
                    onClick={handlePrevQuestion}
                    className="p-0.5 rounded hover:bg-[#262932] hover:text-white disabled:opacity-35 transition-colors focus-visible:outline-2 focus-visible:outline-[#E05A2B]"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                  <span className="min-w-[34px] text-center">
                    {safeIndex + 1}/{filteredQuestions.length}
                  </span>
                  <button
                    type="button"
                    aria-label="Next prediction question"
                    disabled={filteredQuestions.length <= 1}
                    onClick={handleNextQuestion}
                    className="p-0.5 rounded hover:bg-[#262932] hover:text-white disabled:opacity-35 transition-colors focus-visible:outline-2 focus-visible:outline-[#E05A2B]"
                  >
                    <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <h2 className="text-[14px] font-semibold text-[#F5F7FA] leading-snug">
                <InlineFormattedText text={activeQuestion.title} />
              </h2>

              <pre className="p-3 rounded bg-[#111214] border border-[#24272E] font-mono text-xs leading-relaxed text-[#E2E6EE] whitespace-pre overflow-x-auto">
                {activeQuestion.code}
              </pre>

              <p className="text-xs font-medium text-[#D4D9E2]">{activeQuestion.prompt}</p>

              {/* Radio Choices */}
              <div role="radiogroup" aria-label="Prediction outcomes" className="space-y-1.5">
                {activeQuestion.choices.map((choice, idx) => {
                  const letter = String.fromCharCode(65 + idx);
                  const isSelected = selectedChoiceId === choice.id;
                  const isCorrectChoice = choice.id === activeQuestion.correctChoiceId;

                  let styleClass =
                    'bg-[#131518] border-[#262B35] text-[#CFD4DF] hover:border-[#3A404F]';
                  if (lockedResult) {
                    if (isCorrectChoice) {
                      styleClass =
                        'bg-emerald-500/10 border-emerald-500/45 text-emerald-200';
                    } else if (isSelected && !isCorrectChoice) {
                      styleClass = 'bg-red-500/10 border-red-500/45 text-red-200';
                    } else {
                      styleClass = 'bg-[#131518] border-[#22252D] text-[#7D8594]';
                    }
                  } else if (isSelected) {
                    styleClass = 'bg-[#20242D] border-[#E05A2B]/70 text-white';
                  }

                  return (
                    <button
                      key={choice.id}
                      type="button"
                      role="radio"
                      aria-checked={isSelected}
                      disabled={Boolean(lockedResult)}
                      onClick={() => setSelectedChoiceId(choice.id)}
                      className={`w-full text-left px-3 py-2 rounded-[4px] border text-xs leading-relaxed transition-colors flex items-start gap-2.5 focus-visible:outline-2 focus-visible:outline-[#E05A2B] ${styleClass}`}
                    >
                      <span className="font-mono text-[11px] font-semibold mt-0.5 shrink-0 text-[#E05A2B]">
                        {letter}.
                      </span>
                      <span className="flex-1">
                        <InlineFormattedText text={choice.label} />
                      </span>
                      {!lockedResult && (
                        <kbd
                          aria-hidden="true"
                          className="hidden sm:inline-flex items-center justify-center w-4 h-4 text-[10px] font-mono text-[#7D8594] bg-[#1A1C22] border border-[#2B303B] rounded-[3px] shrink-0 mt-0.5"
                        >
                          {idx + 1}
                        </kbd>
                      )}
                      {lockedResult && isCorrectChoice && (
                        <CheckCircle2
                          className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                      )}
                      {lockedResult && isSelected && !isCorrectChoice && (
                        <XCircle
                          className="w-4 h-4 text-red-400 shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="hidden sm:flex items-center justify-end text-[10px] font-mono text-[#6E7685]">
                <span>Keys 1–4 select · Enter {lockedResult ? 'next' : 'lock'}</span>
              </div>

              {/* Pre-Lock Actions */}
              {!lockedResult ? (
                <div className="flex items-center justify-between gap-2 pt-1 flex-wrap">
                  <button
                    type="button"
                    disabled={!selectedChoiceId}
                    onClick={handleLockPrediction}
                    className="tactile-primary px-3.5 py-2 text-xs font-semibold text-white bg-[#E05A2B] hover:bg-[#EB6A3D] disabled:opacity-45 rounded-[4px] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#F38C63]"
                  >
                    Lock Prediction
                  </button>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={isGeneratingQuiz}
                      onClick={handleGenerateAiQuiz}
                      className="px-2.5 py-1.5 text-xs font-medium text-[#CBD1DC] hover:text-white bg-[#131518] hover:bg-[#22252E] border border-[#2C313D] rounded-[4px] flex items-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-[#E05A2B]"
                    >
                      {isGeneratingQuiz ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-[#E05A2B]" />
                      ) : (
                        <Sparkles className="w-3.5 h-3.5 text-[#E05A2B]" aria-hidden="true" />
                      )}
                      <span>{isGeneratingQuiz ? 'Verifying...' : 'AI Quiz'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleNextQuestion}
                      className="px-2.5 py-1.5 text-xs font-medium text-[#9CA3AF] hover:text-white rounded-[4px] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#E05A2B]"
                    >
                      Skip →
                    </button>
                  </div>
                </div>
              ) : (
                /* Post-Lock Reveal + Empirical rustc Proof */
                <div className="pt-2.5 border-t border-[#282C36] space-y-3">
                  <div
                    className={`p-3 rounded-md border space-y-1.5 ${
                      lockedResult.correct
                        ? 'bg-emerald-500/10 border-emerald-500/35'
                        : 'bg-amber-500/10 border-amber-500/35'
                    }`}
                  >
                    <div
                      className={`text-xs font-semibold flex items-center gap-1.5 ${
                        lockedResult.correct ? 'text-emerald-300' : 'text-amber-200'
                      }`}
                    >
                      {lockedResult.correct ? (
                        <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                      ) : (
                        <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
                      )}
                      <span>
                        {lockedResult.correct
                          ? 'Prediction Correct'
                          : 'Compiler Surprised You'}
                      </span>
                    </div>
                    <p className="text-xs leading-relaxed text-[#D8DCE4]">
                      <InlineFormattedText text={activeQuestion.explanation} />
                    </p>
                    <p className="text-xs leading-relaxed text-[#F5F7FA] pt-1 border-t border-white/10">
                      <span className="font-semibold text-[#E05A2B]">Property: </span>
                      <InlineFormattedText text={activeQuestion.propertyTakeaway} />
                    </p>
                  </div>

                  {rustcProofError && (
                    <div
                      role="alert"
                      className="p-2.5 rounded bg-red-500/10 border border-red-500/30 text-xs text-red-200"
                    >
                      {rustcProofError}
                    </div>
                  )}

                  {rustcProof && (
                    <div className="p-2.5 rounded bg-[#111214] border border-[#262B35] space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                        <span
                          className={
                            rustcProof.verification.matchesExpected
                              ? 'text-emerald-400'
                              : 'text-amber-300'
                          }
                        >
                          Real rustc proof · {rustcProof.result.durationMs} ms
                        </span>
                      </div>
                      <p className="text-xs text-[#D0D5DF]">
                        {rustcProof.verification.summary}
                      </p>
                      {(rustcProof.result.stdout || rustcProof.result.stderr) && (
                        <pre className="p-2 rounded bg-[#16181D] border border-[#222630] font-mono text-[11px] leading-relaxed text-[#B8BECB] whitespace-pre-wrap overflow-auto max-h-28">
                          {(rustcProof.result.stdout || rustcProof.result.stderr).trim()}
                        </pre>
                      )}
                    </div>
                  )}

                  <div className="flex items-center gap-2 flex-wrap">
                    <button
                      type="button"
                      disabled={isVerifyingRustc}
                      onClick={handleVerifyWithRustc}
                      className="px-2.5 py-1.5 text-xs font-medium text-[#ECEEF2] bg-[#222630] hover:bg-[#2C313F] border border-[#343A48] rounded-[4px] flex items-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-[#E05A2B]"
                    >
                      {isVerifyingRustc ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-[#E05A2B]" />
                      ) : (
                        <Play className="w-3 h-3 text-[#E05A2B]" aria-hidden="true" />
                      )}
                      <span>Verify on real rustc</span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        handleLoadIntoEditor(
                          activeQuestion.code,
                          `Predict: ${activeQuestion.title}`,
                          activeQuestion.id
                        )
                      }
                      className="px-2.5 py-1.5 text-xs font-medium text-[#ECEEF2] bg-[#131518] hover:bg-[#222630] border border-[#2C313D] rounded-[4px] flex items-center gap-1.5 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#E05A2B]"
                    >
                      {loadedSnippetId === activeQuestion.id ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                          <span>Loaded</span>
                        </>
                      ) : (
                        <>
                          <ArrowUpLeft className="w-3.5 h-3.5 text-[#E05A2B]" aria-hidden="true" />
                          <span>Load into Editor</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={handleNextQuestion}
                      className="ml-auto px-3 py-1.5 text-xs font-semibold text-white bg-[#E05A2B] hover:bg-[#EB6A3D] rounded-[4px] flex items-center gap-1 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#F38C63]"
                    >
                      <span>Next Question</span>
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              )}
            </article>
          )}
        </div>
      )}

      {/* ==================== TAB 2: TIMED SPRINT ==================== */}
      {subTab === 'sprint' && (
        <div className="space-y-3.5">
          {sprintPhase === 'setup' && (
            <div className="p-3.5 rounded-md bg-[#1A1C22] border border-[#292D36] space-y-4">
              <div className="space-y-1">
                <h2 className="text-sm font-semibold text-[#F5F7FA]">
                  Timed Mastery Sprint (Exam Mode)
                </h2>
                <p className="text-xs leading-relaxed text-[#9CA3AF]">
                  Commit to each prediction under the clock. Hints and compiler explanations stay
                  locked until your scorecard reveals every property you missed.
                </p>
              </div>

              {/* Sprint Length Presets */}
              <div className="space-y-1.5">
                <div className="text-[11px] font-mono text-[#9CA3AF]">Sprint Length</div>
                <div className="grid grid-cols-3 gap-1.5">
                  {SPRINT_PRESETS.map((preset) => {
                    const active = sprintPresetId === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setSprintPresetId(preset.id)}
                        className={`px-2 py-2 text-xs font-medium rounded-[4px] border transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#E05A2B] ${
                          active
                            ? 'bg-[#262932] text-white border-[#E05A2B]/70'
                            : 'bg-[#131518] text-[#9CA3AF] border-[#262B35] hover:text-[#ECEEF2]'
                        }`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Topic Scope */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-[11px] font-mono text-[#9CA3AF]">Topics Included</div>
                  <div className="flex items-center gap-2 text-[11px]">
                    <button
                      type="button"
                      onClick={() => handleUpdateSprintLessons([])}
                      className="text-[#E05A2B] hover:text-[#F07347] font-medium"
                    >
                      All {lessons.length}
                    </button>
                    <span aria-hidden="true" className="text-[#525866]">
                      ·
                    </span>
                    <button
                      type="button"
                      onClick={() => handleUpdateSprintLessons([activeLesson.id])}
                      className="text-[#9CA3AF] hover:text-[#ECEEF2] font-medium"
                    >
                      L{activeLesson.id} only
                    </button>
                  </div>
                </div>
                <div className="flex items-center gap-1 flex-wrap">
                  <button
                    type="button"
                    aria-pressed={sprintLessonIds.length === 0}
                    onClick={() => handleUpdateSprintLessons([])}
                    className={`px-2 py-1 text-[11px] font-medium rounded-[4px] border transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#E05A2B] ${
                      sprintLessonIds.length === 0
                        ? 'bg-[#262932] text-white border-[#E05A2B]/60'
                        : 'bg-[#131518] text-[#9CA3AF] border-[#262B35] hover:text-[#ECEEF2]'
                    }`}
                  >
                    All {lessons.length} Lessons
                  </button>
                  {lessons.map((l) => {
                    const active = sprintLessonIds.includes(l.id);
                    return (
                      <button
                        key={l.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() =>
                          handleUpdateSprintLessons(
                            sprintLessonIds.includes(l.id)
                              ? sprintLessonIds.filter((item) => item !== l.id)
                              : [...sprintLessonIds, l.id].sort((a, b) => a - b)
                          )
                        }
                        className={`px-2 py-1 text-[11px] font-medium rounded-[4px] border transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#E05A2B] ${
                          active
                            ? 'bg-[#262932] text-white border-[#E05A2B]/60'
                            : 'bg-[#131518] text-[#9CA3AF] border-[#262B35] hover:text-[#ECEEF2]'
                        }`}
                      >
                        {l.id}. {l.shortLabel}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Difficulty, Skill & Missed Queue */}
              <div className="space-y-2.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <span className="block text-[11px] font-mono text-[#9CA3AF]">
                      Difficulty Tier
                    </span>
                    <DarkSelect
                      id="sprint-difficulty-select"
                      ariaLabel="Sprint difficulty tier"
                      value={sprintDifficulty}
                      options={sprintTierOptions}
                      activeAccent={sprintDifficulty !== 'all'}
                      popoverClassName="w-[min(300px,calc(100vw-2.5rem))]"
                      onChange={setSprintDifficulty}
                    />
                  </div>

                  <div className="space-y-1">
                    <span className="block text-[11px] font-mono text-[#9CA3AF]">
                      Skill Focus
                    </span>
                    <DarkSelect
                      id="sprint-skill-select"
                      ariaLabel="Sprint skill focus"
                      value={sprintSkill}
                      options={sprintSkillOptions}
                      activeAccent={sprintSkill !== 'auto'}
                      align="right"
                      popoverClassName="w-[min(340px,calc(100vw-2.5rem))]"
                      onChange={setSprintSkill}
                    />
                  </div>
                </div>

                <div className="text-[11px] font-mono tabular-nums text-[#8B92A0]">
                  Deck preview:{' '}
                  <span className="text-[#ECEEF2]">
                    {Math.min(activeSprintPreset.count, sprintExactPoolCount)} exact
                  </span>
                  {sprintExactPoolCount < activeSprintPreset.count && (
                    <span>
                      {' '}
                      + {activeSprintPreset.count - sprintExactPoolCount} related backfill
                    </span>
                  )}{' '}
                  ({activeSprintPreset.count} rounds)
                </div>

                <label className="flex items-center gap-2 text-xs text-[#C4C9D4] cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={prioritizeMissed}
                    onChange={(e) => setPrioritizeMissed(e.target.checked)}
                    className="accent-[#E05A2B] rounded"
                  />
                  <span>
                    Prioritize previously missed properties ({stats.missedQuestionIds.length})
                  </span>
                </label>
              </div>

              <button
                type="button"
                onClick={handleStartSprint}
                className="tactile-primary w-full px-3.5 py-2.5 text-xs font-semibold text-white bg-[#E05A2B] hover:bg-[#EB6A3D] rounded-[4px] flex items-center justify-center gap-2 focus-visible:outline-2 focus-visible:outline-[#F38C63]"
              >
                <Timer className="w-4 h-4" aria-hidden="true" />
                <span>Start Timed Sprint</span>
              </button>
            </div>
          )}

          {sprintPhase === 'active' && activeSprintQuestion && (
            <article
              aria-label="Active Timed Sprint Round"
              className="p-3.5 rounded-md bg-[#1A1C22] border border-[#292D36] space-y-3"
            >
              {/* Sprint HUD */}
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-mono tabular-nums text-[#E05A2B]">
                  Round {sprintRoundIdx + 1}/{sprintDeck.length} · L
                  {activeSprintQuestion.lessons.join('+')} ·{' '}
                  {DIFFICULTY_META[activeSprintQuestion.difficulty].shortLabel}
                </div>
                <div
                  className={`flex items-center gap-1.5 font-mono text-xs font-semibold tabular-nums ${
                    sprintRemainingSec <= 30 ? 'text-amber-300' : 'text-[#F5F7FA]'
                  }`}
                >
                  <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{formatCountdown(sprintRemainingSec)}</span>
                  {sprintRemainingSec <= 30 && (
                    <span className="text-[11px] font-sans font-medium">Low time</span>
                  )}
                </div>
              </div>

              {/* Progress Bar */}
              <div
                role="progressbar"
                aria-valuenow={sprintRoundIdx}
                aria-valuemin={0}
                aria-valuemax={sprintDeck.length}
                aria-label="Sprint progress"
                className="h-1.5 w-full rounded-full bg-[#111214] border border-[#24272E] overflow-hidden"
              >
                <div
                  className="h-full bg-[#E05A2B] transition-all duration-200"
                  style={{
                    width: `${Math.round((sprintRoundIdx / sprintDeck.length) * 100)}%`,
                  }}
                />
              </div>

              <h2 className="text-[14px] font-semibold text-[#F5F7FA]">
                <InlineFormattedText text={activeSprintQuestion.title} />
              </h2>

              <pre className="p-3 rounded bg-[#111214] border border-[#24272E] font-mono text-xs leading-relaxed text-[#E2E6EE] whitespace-pre overflow-x-auto">
                {activeSprintQuestion.code}
              </pre>

              <p className="text-xs font-medium text-[#D4D9E2]">
                {activeSprintQuestion.prompt}
              </p>

              <div role="radiogroup" aria-label="Sprint choices" className="space-y-1.5">
                {activeSprintQuestion.choices.map((choice, idx) => {
                  const letter = String.fromCharCode(65 + idx);
                  const isSelected = sprintSelectedChoice === choice.id;
                  return (
                    <button
                      key={choice.id}
                      type="button"
                      role="radio"
                      aria-checked={isSelected}
                      onClick={() => setSprintSelectedChoice(choice.id)}
                      className={`w-full text-left px-3 py-2 rounded-[4px] border text-xs leading-relaxed transition-colors flex items-start gap-2.5 focus-visible:outline-2 focus-visible:outline-[#E05A2B] ${
                        isSelected
                          ? 'bg-[#20242D] border-[#E05A2B]/70 text-white'
                          : 'bg-[#131518] border-[#262B35] text-[#CFD4DF] hover:border-[#3A404F]'
                      }`}
                    >
                      <span className="font-mono text-[11px] font-semibold mt-0.5 shrink-0 text-[#E05A2B]">
                        {letter}.
                      </span>
                      <span className="flex-1">
                        <InlineFormattedText text={choice.label} />
                      </span>
                      <kbd
                        aria-hidden="true"
                        className="hidden sm:inline-flex items-center justify-center w-4 h-4 text-[10px] font-mono text-[#7D8594] bg-[#1A1C22] border border-[#2B303B] rounded-[3px] shrink-0 mt-0.5"
                      >
                        {idx + 1}
                      </kbd>
                    </button>
                  );
                })}
              </div>

              <div className="hidden sm:flex items-center justify-end text-[10px] font-mono text-[#6E7685]">
                <span>Keys 1–4 select · Enter submit</span>
              </div>

              <div className="flex items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setSprintPhase('setup')}
                  className="px-2.5 py-1.5 text-xs text-[#9CA3AF] hover:text-white rounded-[4px] focus-visible:outline-2 focus-visible:outline-[#E05A2B]"
                >
                  End Sprint
                </button>

                <button
                  type="button"
                  disabled={!sprintSelectedChoice}
                  onClick={handleSubmitSprintRound}
                  className="tactile-primary px-3.5 py-2 text-xs font-semibold text-white bg-[#E05A2B] hover:bg-[#EB6A3D] disabled:opacity-45 rounded-[4px] flex items-center gap-1.5 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#F38C63]"
                >
                  <span>
                    {sprintRoundIdx + 1 >= sprintDeck.length
                      ? 'Finish Sprint'
                      : 'Submit & Next'}
                  </span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </article>
          )}

          {sprintPhase === 'summary' && sprintSummary && (
            <article
              aria-label="Mastery Sprint Scorecard"
              className="p-3.5 rounded-md bg-[#1A1C22] border border-[#292D36] space-y-4"
            >
              <div className="space-y-1.5">
                <div className="text-[11px] font-mono text-[#E05A2B]">
                  Mastery Sprint Scorecard
                </div>
                <div className="flex items-baseline justify-between gap-2">
                  <h2 className="text-base font-semibold text-[#F5F7FA]">
                    {sprintSummary.gradeLabel}
                  </h2>
                  <span
                    className={`text-lg font-mono font-semibold tabular-nums ${
                      sprintSummary.accuracyPct >= 85
                        ? 'text-emerald-400'
                        : sprintSummary.accuracyPct >= 60
                          ? 'text-amber-300'
                          : 'text-red-300'
                    }`}
                  >
                    {sprintSummary.accuracyPct}%
                  </span>
                </div>
                <div className="text-xs font-mono tabular-nums text-[#9CA3AF]">
                  {sprintSummary.correctCount}/{sprintSummary.totalCount} correct · Avg{' '}
                  {sprintSummary.avgSecondsPerRound}s/round · Total{' '}
                  {formatCountdown(sprintSummary.totalElapsedSec)}
                </div>
              </div>

              {sprintSummary.missedProperties.length > 0 && (
                <div className="p-3 rounded bg-amber-500/10 border border-amber-500/30 space-y-2">
                  <div className="text-xs font-semibold text-amber-200 flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>
                      Missed Rust Properties ({sprintSummary.missedProperties.length})
                    </span>
                  </div>
                  <ul className="space-y-2 text-xs leading-relaxed text-[#E5E7EB]">
                    {sprintSummary.missedProperties.map((prop) => (
                      <li key={prop.questionId} className="space-y-0.5">
                        <div className="font-medium text-white">
                          <InlineFormattedText text={prop.title} />{' '}
                          <span className="font-mono text-[11px] text-amber-300">
                            ({prop.specRefs.join(', ')})
                          </span>
                        </div>
                        <p className="text-[#D0D5DF]">
                          <InlineFormattedText text={prop.propertyTakeaway} />
                        </p>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Round Breakdown */}
              <div className="space-y-1.5">
                <div className="text-[11px] font-mono text-[#9CA3AF]">Round Breakdown</div>
                <ul className="space-y-1.5">
                  {sprintRounds.map((round, i) => {
                    const qObj = sprintDeck.find((item) => item.id === round.questionId);
                    return (
                      <li
                        key={`${round.questionId}-${i}`}
                        className="px-2.5 py-2 rounded bg-[#131518] border border-[#242832] flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          {round.correct ? (
                            <CheckCircle2
                              className="w-3.5 h-3.5 text-emerald-400 shrink-0"
                              aria-hidden="true"
                            />
                          ) : (
                            <XCircle
                              className="w-3.5 h-3.5 text-red-400 shrink-0"
                              aria-hidden="true"
                            />
                          )}
                          <span className="text-[#ECEEF2] truncate">
                            <InlineFormattedText text={round.title} />
                          </span>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="font-mono text-[11px] tabular-nums text-[#8B92A0]">
                            {round.timedOut ? 'Timeout' : `${round.elapsedSec}s`}
                          </span>
                          {qObj && (
                            <button
                              type="button"
                              onClick={() =>
                                handleLoadIntoEditor(
                                  qObj.code,
                                  `Sprint: ${qObj.title}`,
                                  qObj.id
                                )
                              }
                              className="text-[11px] font-medium text-[#E05A2B] hover:text-[#F07347] whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#E05A2B]"
                            >
                              {loadedSnippetId === qObj.id ? 'Loaded' : 'Load'}
                            </button>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>

              <div className="flex items-center gap-2 flex-wrap pt-1">
                <button
                  type="button"
                  onClick={handleDrillMissedProperties}
                  className="tactile-primary flex-1 px-3 py-2 text-xs font-semibold text-white bg-[#E05A2B] hover:bg-[#EB6A3D] rounded-[4px] flex items-center justify-center gap-1.5 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#F38C63]"
                >
                  <span>
                    {sprintSummary.missedProperties.length > 0
                      ? 'Drill Missed Properties'
                      : 'Launch Multi-Lesson Drill'}
                  </span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  onClick={() => setSprintPhase('setup')}
                  className="px-3 py-2 text-xs font-medium text-[#ECEEF2] bg-[#222630] hover:bg-[#2C313F] border border-[#343A48] rounded-[4px] flex items-center gap-1.5 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#E05A2B]"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>New Sprint</span>
                </button>
              </div>
            </article>
          )}
        </div>
      )}

      {/* ==================== TAB 3: UNIFIED AI DRILL LAB ==================== */}
      {subTab === 'focused' && (
        <div className="space-y-3.5">
          {/* Drill Focus Configurator Card */}
          <div className="p-3.5 rounded-md bg-[#1A1C22] border border-[#292D36] space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div className="space-y-0.5 min-w-0">
                <h2 className="text-sm font-semibold text-[#F5F7FA]">
                  Spec-Locked AI Drill Lab
                </h2>
                <div className="text-[11px] font-mono text-[#9CA3AF]">
                  Scope: <span className="text-[#ECEEF2]">{scopeLabel}</span> ·{' '}
                  <span className="text-[#E05A2B]">
                    {DIFFICULTY_META[drillConfig.difficulty].shortLabel}
                  </span>{' '}
                  · <span>{SKILL_FOCUS_META[drillConfig.skillFocus].shortLabel}</span>
                </div>
              </div>

              <button
                type="button"
                aria-expanded={showFocusConfig}
                onClick={() => setShowFocusConfig((prev) => !prev)}
                className="px-2 py-1 text-xs font-medium rounded-[4px] border bg-[#131518] text-[#C4C9D4] border-[#2C313D] hover:text-white flex items-center gap-1 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#E05A2B]"
              >
                <SlidersHorizontal className="w-3 h-3 text-[#E05A2B]" aria-hidden="true" />
                <span>{showFocusConfig ? 'Hide Focus' : 'Configure Focus'}</span>
                {showFocusConfig ? (
                  <ChevronUp className="w-3 h-3" aria-hidden="true" />
                ) : (
                  <ChevronDown className="w-3 h-3" aria-hidden="true" />
                )}
              </button>
            </div>

            {showFocusConfig && (
              <div className="pt-2.5 border-t border-[#262A34] space-y-3">
                {/* Multi-Lesson Mix Selector */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-mono text-[#9CA3AF]">
                      Combine Lessons ({drillConfig.lessonIds.length} selected)
                    </span>
                    <div className="flex items-center gap-2 text-[11px]">
                      <button
                        type="button"
                        onClick={() =>
                          onDrillConfigChange(
                            reconcileDrillConfigForLessons(
                              drillConfig,
                              lessons.map((l) => l.id)
                            )
                          )
                        }
                        className="text-[#E05A2B] hover:text-[#F07347] font-medium"
                      >
                        All {lessons.length}
                      </button>
                      <span aria-hidden="true" className="text-[#525866]">
                        ·
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          onDrillConfigChange(
                            reconcileDrillConfigForLessons(drillConfig, [activeLesson.id])
                          )
                        }
                        className="text-[#9CA3AF] hover:text-[#ECEEF2] font-medium"
                      >
                        Lesson {activeLesson.id} only
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 flex-wrap">
                    {lessons.map((l) => {
                      const selected = drillConfig.lessonIds.includes(l.id);
                      return (
                        <button
                          key={l.id}
                          type="button"
                          aria-pressed={selected}
                          onClick={() => handleToggleFocusedLesson(l.id)}
                          className={`px-2 py-1 text-[11px] font-medium rounded-[4px] border transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#E05A2B] ${
                            selected
                              ? 'bg-[#262932] text-white border-[#E05A2B]/70'
                              : 'bg-[#131518] text-[#9CA3AF] border-[#262B35] hover:text-[#ECEEF2]'
                          }`}
                        >
                          {l.id}. {l.shortLabel}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Difficulty Tier */}
                <div className="space-y-1.5">
                  <div className="text-[11px] font-mono text-[#9CA3AF]">Difficulty Tier</div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {DIFFICULTY_KEYS.map((key) => {
                      const active = drillConfig.difficulty === key;
                      return (
                        <button
                          key={key}
                          type="button"
                          aria-pressed={active}
                          onClick={() =>
                            onDrillConfigChange({ ...drillConfig, difficulty: key })
                          }
                          className={`px-2 py-1.5 text-xs font-medium rounded-[4px] border transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#E05A2B] ${
                            active
                              ? 'bg-[#262932] text-white border-[#E05A2B]/70'
                              : 'bg-[#131518] text-[#9CA3AF] border-[#262B35] hover:text-[#ECEEF2]'
                          }`}
                        >
                          {DIFFICULTY_META[key].shortLabel}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Skill Focus (Lesson-Aware) */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-mono text-[#9CA3AF]">
                      Targeted Property / Edge Case
                    </span>
                    <span className="text-[10px] font-mono text-[#7D8594]">
                      {focusedSkillOptions.length - 1} relevant for scope
                    </span>
                  </div>
                  <DarkSelect
                    id="focused-skill-select"
                    ariaLabel="Targeted property or edge case"
                    value={drillConfig.skillFocus}
                    options={focusedSkillOptions}
                    activeAccent={drillConfig.skillFocus !== 'auto'}
                    onChange={(nextSkill) =>
                      onDrillConfigChange({
                        ...drillConfig,
                        skillFocus: nextSkill,
                      })
                    }
                  />
                </div>
              </div>
            )}

            {/* 3 Primary Drill Actions */}
            <div className="space-y-1.5 pt-1">
              <button
                type="button"
                disabled={isTutorLoading}
                onPointerEnter={() => schedulePrefetch('scratch-challenge')}
                onPointerLeave={cancelScheduledPrefetch}
                onFocus={() => schedulePrefetch('scratch-challenge')}
                onBlur={cancelScheduledPrefetch}
                onClick={() => handleDrillTrigger('scratch-challenge')}
                className="tactile-primary w-full px-3.5 py-2 text-xs font-semibold text-white bg-[#E05A2B] hover:bg-[#EB6A3D] disabled:opacity-50 rounded-[4px] flex items-center justify-between gap-2 focus-visible:outline-2 focus-visible:outline-[#F38C63]"
              >
                <span className="flex items-center gap-2">
                  <PenTool className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Generate Write-from-Scratch Challenge</span>
                </span>
                {isTutorLoading && tutorLoadingMode === 'scratch-challenge' && (
                  <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                )}
              </button>

              <button
                type="button"
                disabled={isTutorLoading}
                onPointerEnter={() => schedulePrefetch('fix-bug')}
                onPointerLeave={cancelScheduledPrefetch}
                onFocus={() => schedulePrefetch('fix-bug')}
                onBlur={cancelScheduledPrefetch}
                onClick={() => handleDrillTrigger('fix-bug')}
                className="tactile-surface w-full px-3.5 py-2 text-xs font-medium text-[#F3F4F6] bg-[#222630] hover:bg-[#2C313F] disabled:opacity-50 border border-[#343A48] rounded-[4px] flex items-center justify-between gap-2 focus-visible:outline-2 focus-visible:outline-[#E05A2B]"
              >
                <span className="flex items-center gap-2">
                  <Bug className="w-3.5 h-3.5 text-[#E05A2B] shrink-0" aria-hidden="true" />
                  <span>Generate Fix-the-Type-Error Bug</span>
                </span>
                {isTutorLoading && tutorLoadingMode === 'fix-bug' && (
                  <Loader2 className="w-3.5 h-3.5 text-[#E05A2B] animate-spin shrink-0" />
                )}
              </button>

              <button
                type="button"
                disabled={isTutorLoading}
                onClick={() => handleDrillTrigger('check-code')}
                className="tactile-surface w-full px-3.5 py-2 text-xs font-medium text-[#F3F4F6] bg-[#14171D] hover:bg-[#1E222B] disabled:opacity-50 border border-[#2C313E] rounded-[4px] flex items-center justify-between gap-2 focus-visible:outline-2 focus-visible:outline-[#E05A2B]"
              >
                <span className="flex items-center gap-2">
                  <ClipboardCheck
                    className="w-3.5 h-3.5 text-emerald-400 shrink-0"
                    aria-hidden="true"
                  />
                  <span>Check My Code &amp; Give Feedback</span>
                </span>
                {isTutorLoading && tutorLoadingMode === 'check-code' && (
                  <Loader2 className="w-3.5 h-3.5 text-emerald-400 animate-spin shrink-0" />
                )}
              </button>
            </div>
          </div>

          {/* Active Drill / Step Context Line */}
          {activeDrill ? (
            <div className="px-3 py-2 rounded-md bg-[#131518] border border-[#262A34] text-[11px] text-[#9CA3AF] flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="text-[#E05A2B] font-mono shrink-0">Active in editor:</span>
                <span className="text-[#CBD1DC] truncate">{activeDrill.title}</span>
              </div>
              {isPreviewingDifferentDrill && onSelectActiveDrillPreview && (
                <button
                  type="button"
                  onClick={onSelectActiveDrillPreview}
                  className="px-2 py-0.5 text-[11px] font-medium text-[#ECEEF2] hover:text-white bg-[#1E2129] hover:bg-[#272B36] border border-[#303542] rounded-[4px] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#E05A2B]"
                >
                  View Active Drill
                </button>
              )}
            </div>
          ) : activeTaskSpec ? (
            <div className="px-3 py-2 rounded-md bg-[#131518] border border-[#262A34] text-[11px] text-[#9CA3AF] flex items-center gap-1.5">
              <span className="text-emerald-400 font-mono shrink-0">
                Step {activeTaskSpec.stepNumber}:
              </span>
              <span className="text-[#CBD1DC] truncate">{activeTaskSpec.title}</span>
            </div>
          ) : null}

          {tutorError && (
            <div
              role="alert"
              className="p-3 rounded-md bg-red-500/10 border border-red-500/30 text-xs text-red-200 leading-relaxed"
            >
              {tutorError}
            </div>
          )}

          {/* Streaming Spec Verification */}
          <div ref={checkCardRef}>
            {isTutorLoading && tutorLoadingMode === 'check-code' && (
              <article
                aria-label="Streaming Code Review"
                className="animate-pop p-3.5 rounded-md bg-[#131518] border border-emerald-500/35 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-mono text-emerald-400">
                    <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" aria-hidden="true" />
                    <span>
                      {tutorStatusText ||
                        (activeDrill
                          ? `Grading solution against "${activeDrill.title}"...`
                          : `Reviewing your code against Lesson ${activeLesson.id}...`)}
                    </span>
                  </div>
                  {onCancelTutor && (
                    <button
                      type="button"
                      onClick={onCancelTutor}
                      className="px-2 py-0.5 text-[11px] font-medium text-[#CBD1DC] hover:text-white bg-[#1E2129] hover:bg-[#2A2F3D] border border-[#303542] rounded-[4px] flex items-center gap-1 shrink-0"
                    >
                      <Square className="w-2.5 h-2.5 fill-current" aria-hidden="true" />
                      <span>Stop</span>
                    </button>
                  )}
                </div>
                {liveStreamBody && (
                  <p className="text-xs leading-relaxed text-[#CFD4DF] whitespace-pre-line">
                    <InlineFormattedText text={liveStreamBody} />
                  </p>
                )}
              </article>
            )}

            {/* Dedicated Code / Spec Verification Result Card */}
            {!(isTutorLoading && tutorLoadingMode === 'check-code') && drillCheckResult && (
              <article
                aria-label="Specification Verification Result"
                className={`animate-pop p-3.5 rounded-md border space-y-2.5 ${
                  drillCheckResult.verdict === 'pass'
                    ? 'bg-emerald-500/10 border-emerald-500/35'
                    : 'bg-amber-500/10 border-amber-500/35'
                }`}
              >
              <div className="flex items-start justify-between gap-2">
                <div className="space-y-0.5 min-w-0">
                  <div className="text-[11px] font-mono text-[#E05A2B]">
                    Spec Check ·{' '}
                    {drillCheckResult.specCitations.join(' · ') ||
                      activeLesson.sections.join(' · ')}
                  </div>
                  <h3 className="text-sm font-semibold text-[#F3F4F6]">
                    {drillCheckResult.title}
                  </h3>
                </div>
                <span
                  className={`text-xs font-semibold flex items-center gap-1 whitespace-nowrap shrink-0 ${
                    drillCheckResult.verdict === 'pass' ? 'text-emerald-400' : 'text-amber-300'
                  }`}
                >
                  {drillCheckResult.verdict === 'pass' ? (
                    <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <AlertCircle className="w-4 h-4" aria-hidden="true" />
                  )}
                  <span>
                    {drillCheckResult.verdict === 'pass' ? 'Spec Passed' : 'Needs Adjustment'}
                  </span>
                </span>
              </div>

              <p className="text-xs leading-relaxed text-[#D8DCE4] whitespace-pre-line">
                <InlineFormattedText text={drillCheckResult.explanation} />
              </p>

              {drillCheckResult.checks && drillCheckResult.checks.length > 0 && (
                <ul
                  aria-label="Drill specification checks"
                  className="pt-2 border-t border-white/10 space-y-1.5"
                >
                  {drillCheckResult.checks.map((chk, idx) => (
                    <li key={idx} className="flex items-start gap-2 text-xs leading-relaxed">
                      {chk.passed ? (
                        <CheckCircle2
                          className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                      ) : (
                        <Circle
                          className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                      )}
                      <span className={chk.passed ? 'text-emerald-200' : 'text-[#F3F4F6]'}>
                        {chk.label}
                        {chk.detail && !chk.passed && (
                          <span className="text-amber-300"> — {chk.detail}</span>
                        )}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
              </article>
            )}
          </div>

          {/* Drill Generation Spinner */}
          {isTutorLoading &&
            (tutorLoadingMode === 'scratch-challenge' || tutorLoadingMode === 'fix-bug') && (
              <div
                role="status"
                className="p-3.5 rounded-md bg-[#131518] border border-[#252932] flex items-center justify-between gap-3 text-xs text-[#C4C9D4]"
              >
                <div className="flex items-center gap-2.5">
                  <Loader2 className="w-4 h-4 text-[#E05A2B] animate-spin shrink-0" />
                  <span>
                    {tutorLoadingMode === 'fix-bug'
                      ? 'Generating and compiler-verifying a fresh bug drill...'
                      : 'Generating and compiler-verifying a fresh coding challenge...'}
                  </span>
                </div>
                {onCancelTutor && (
                  <button
                    type="button"
                    onClick={onCancelTutor}
                    className="px-2 py-0.5 text-[11px] font-medium text-[#CBD1DC] hover:text-white bg-[#1E2129] hover:bg-[#2A2F3D] border border-[#303542] rounded-[4px] flex items-center gap-1 shrink-0"
                  >
                    <Square className="w-2.5 h-2.5 fill-current" aria-hidden="true" />
                    <span>Stop</span>
                  </button>
                )}
              </div>
            )}

          {/* Active Generated Drill Prompt Card */}
          {!(
            isTutorLoading &&
            (tutorLoadingMode === 'scratch-challenge' || tutorLoadingMode === 'fix-bug')
          ) &&
            drillResponse && (
              <article
                key={drillResponse.title}
                aria-label="AI Drill Lab Result"
                className="animate-pop p-3.5 rounded-md bg-[#131518] border border-[#2B303C] space-y-3"
              >
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2 text-xs flex-wrap">
                    <span className="font-mono text-[11px] text-[#E05A2B] truncate">
                      {drillResponse.mode === 'fix-bug'
                        ? 'Fix-the-Type-Error'
                        : 'Write-from-Scratch'}{' '}
                      ·{' '}
                      {drillResponse.specCitations.join(' · ') ||
                        activeLesson.sections.join(' · ')}
                      {drillResponse.compilerVerified ? ' · rustc verified' : ''}
                    </span>
                    {isPreviewingDifferentDrill && (
                      <span className="text-[11px] font-mono text-amber-300 whitespace-nowrap shrink-0">
                        Preview
                      </span>
                    )}
                  </div>
                  <h3 className="text-sm font-semibold text-[#F3F4F6]">
                    <InlineFormattedText text={drillResponse.title} />
                  </h3>
                </div>

                <p className="text-xs leading-relaxed text-[#CFD4DF] whitespace-pre-line">
                  <InlineFormattedText text={drillResponse.explanation} />
                </p>

                {drillResponse.requirements && drillResponse.requirements.length > 0 && (
                  <div className="p-3 rounded bg-[#181B22] border border-[#262B36] space-y-1.5">
                    <div className="text-[11px] font-mono text-[#E05A2B]">
                      Problem Specification Requirements
                    </div>
                    <ul className="space-y-1 text-xs leading-relaxed text-[#D8DCE4]">
                      {drillResponse.requirements.map((req, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <span className="font-mono text-[#E05A2B] tabular-nums shrink-0">
                            {idx + 1}.
                          </span>
                          <span>
                            <InlineFormattedText text={req} />
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {drillResponse.starterCode && (
                  <div className="space-y-2 pt-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-[#9CA3AF]">
                        Drill Starter Code
                      </span>
                      <button
                        type="button"
                        onClick={() => handleLoadDrillClick(drillResponse)}
                        className={`tactile-primary px-3 py-1.5 text-xs font-semibold text-white rounded-[4px] flex items-center gap-1.5 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#F38C63] ${
                          justLoadedDrill
                            ? 'bg-emerald-600 hover:bg-emerald-500'
                            : 'bg-[#E05A2B] hover:bg-[#EB6A3D]'
                        }`}
                      >
                        {justLoadedDrill ? (
                          <>
                            <Check className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Loaded</span>
                          </>
                        ) : (
                          <>
                            <ArrowUpLeft className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Load into Editor</span>
                          </>
                        )}
                      </button>
                    </div>
                    <pre className="p-3 rounded bg-[#181B21] border border-[#262B35] font-mono text-xs leading-relaxed text-[#D8DCE4] whitespace-pre overflow-auto max-h-56">
                      {drillResponse.starterCode}
                    </pre>
                  </div>
                )}

                {drillResponse.hints.length > 0 && (
                  <div className="pt-2 border-t border-[#242832] space-y-2">
                    <button
                      type="button"
                      onClick={() =>
                        setRevealedHints((prev) =>
                          prev < drillResponse.hints.length ? prev + 1 : 0
                        )
                      }
                      className="text-xs font-medium text-[#C4C9D4] hover:text-white flex items-center gap-1.5"
                    >
                      {revealedHints === 0 ? (
                        <>
                          <ChevronDown
                            className="w-3.5 h-3.5 text-[#E05A2B]"
                            aria-hidden="true"
                          />
                          <span>Reveal Hint 1 of {drillResponse.hints.length}</span>
                        </>
                      ) : revealedHints < drillResponse.hints.length ? (
                        <>
                          <ChevronDown
                            className="w-3.5 h-3.5 text-[#E05A2B]"
                            aria-hidden="true"
                          />
                          <span>
                            Reveal Hint {revealedHints + 1} of {drillResponse.hints.length}
                          </span>
                        </>
                      ) : (
                        <>
                          <ChevronUp
                            className="w-3.5 h-3.5 text-[#E05A2B]"
                            aria-hidden="true"
                          />
                          <span>Hide Hints</span>
                        </>
                      )}
                    </button>

                    {revealedHints > 0 && (
                      <ul className="space-y-1.5 text-xs leading-relaxed text-[#B8BECB]">
                        {drillResponse.hints.slice(0, revealedHints).map((hint, idx) => (
                          <li key={idx} className="flex items-start gap-2">
                            <span className="font-mono text-[#E05A2B] tabular-nums shrink-0">
                              {idx + 1}.
                            </span>
                            <span>
                              <InlineFormattedText text={hint} />
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </article>
            )}
        </div>
      )}
    </div>
  );
});
