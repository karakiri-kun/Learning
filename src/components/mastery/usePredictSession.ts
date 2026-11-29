import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { DIFFICULTY_META, SKILL_FOCUS_META } from '../../data/masteryBank';
import {
  computeAdaptiveProblemTarget,
  evaluatePredictionAnswer,
  filterPredictQuestions,
  getAvailableSkillsForScope,
  getAvailableTiersForScope,
  getMissedRecallCooldownRemainingMs,
  getWeakMasterySkills,
  rankPredictQuestions,
  reconcilePredictFilterState,
  recordMasteryOutcome,
  resolveNextPredictIndex,
  verifyPredictionAgainstRustc,
} from '../../utils/masteryEngine';
import { executeRustWithFallback } from '../../utils/rustExecuteClient';
import type { DarkSelectOption } from '../DarkSelect';
import { formatSkillLessonBadge, isEditableKeyboardTarget } from './masteryShared';
import type {
  DrillConfig,
  DrillDifficulty,
  DrillSkillFocus,
  LessonSpec,
  MasteryNavigationRequest,
  MasteryStats,
  PredictQuestion,
  RustExecuteResult,
} from '../../types/workbench';

const AUTO_TAILOR_STORAGE_KEY = 'rbw.autoTailorPredict.v1';

export type PredictLockedResult = ReturnType<typeof evaluatePredictionAnswer> & {
  wasInMissedQueue?: boolean;
  newMissedStreak?: number;
  clearedFromMissed?: boolean;
  /** Non-zero when a missed item was answered right during its spaced cooldown (warm-up recall only). */
  cooldownRemainingMs?: number;
};

export interface PredictRustcProof {
  result: RustExecuteResult;
  verification: ReturnType<typeof verifyPredictionAgainstRustc>;
}

export interface UsePredictSessionOptions {
  isActive: boolean;
  activeLesson: LessonSpec;
  lessons: LessonSpec[];
  unlockedLessonIds?: number[];
  completedLessons: number[];
  errorCountsByLesson: Record<number, Record<string, number>>;
  allQuestions: PredictQuestion[];
  stats: MasteryStats;
  onUpdateMasteryStats: (
    updater: MasteryStats | ((prev: MasteryStats) => MasteryStats)
  ) => void;
  onAddAiQuestion: (question: PredictQuestion) => void;
  onLoadPracticeCode: (code: string, title: string) => void;
  onGeneratePredictQuiz: (
    config: DrillConfig,
    previousTitles: string[]
  ) => Promise<{ question: PredictQuestion | null; error: string | null }>;
  reviewMissedToken: number;
  navigationRequest?: MasteryNavigationRequest | null;
}

export function usePredictSession({
  isActive,
  activeLesson,
  lessons,
  unlockedLessonIds,
  completedLessons,
  errorCountsByLesson,
  allQuestions,
  stats,
  onUpdateMasteryStats: setStats,
  onAddAiQuestion,
  onLoadPracticeCode,
  onGeneratePredictQuiz,
  reviewMissedToken,
  navigationRequest,
}: UsePredictSessionOptions) {
  const [predictLessonIds, setPredictLessonIds] = useState<number[]>([]);
  const [multiSelectLessons, setMultiSelectLessons] = useState<boolean>(false);
  const [predictDifficulty, setPredictDifficulty] = useState<DrillDifficulty | 'all'>('all');
  const [predictSkill, setPredictSkill] = useState<DrillSkillFocus>('auto');
  const [missedOnly, setMissedOnly] = useState<boolean>(false);
  const [filterAdjustmentNote, setFilterAdjustmentNote] = useState<string | null>(null);
  const [shuffleSeed, setShuffleSeed] = useState<number>(0);
  const [questionIndex, setQuestionIndex] = useState<number>(0);
  const [selectedChoiceId, setSelectedChoiceId] = useState<string | null>(null);
  const [lockedQuestion, setLockedQuestion] = useState<PredictQuestion | null>(null);
  const [lockedResult, setLockedResult] = useState<PredictLockedResult | null>(null);
  const [isVerifyingRustc, setIsVerifyingRustc] = useState<boolean>(false);
  const [rustcProof, setRustcProof] = useState<PredictRustcProof | null>(null);
  const [rustcProofError, setRustcProofError] = useState<string | null>(null);
  const [isGeneratingQuiz, setIsGeneratingQuiz] = useState<boolean>(false);
  const [isBackgroundConstructing, setIsBackgroundConstructing] = useState<boolean>(false);
  const [autoTailorEnabled, setAutoTailorEnabled] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    try {
      return window.localStorage.getItem(AUTO_TAILOR_STORAGE_KEY) !== 'false';
    } catch {
      return true;
    }
  });
  const [quizGenError, setQuizGenError] = useState<string | null>(null);
  const [loadedSnippetId, setLoadedSnippetId] = useState<string | null>(null);

  const loadFlashRef = useRef<number | null>(null);
  const missLockedAtRef = useRef<number>(0);
  const verifyReqIdRef = useRef<number>(0);
  const bgConstructingRef = useRef<boolean>(false);

  const resetPredictInteraction = useCallback(() => {
    verifyReqIdRef.current += 1;
    setSelectedChoiceId(null);
    setLockedQuestion(null);
    setLockedResult(null);
    setIsVerifyingRustc(false);
    setRustcProof(null);
    setRustcProofError(null);
    missLockedAtRef.current = 0;
  }, []);

  useEffect(() => {
    return () => {
      if (loadFlashRef.current) window.clearTimeout(loadFlashRef.current);
    };
  }, []);

  // Triggered when SprintTab asks to jump straight into missed-property review
  const lastReviewTokenRef = useRef<number>(reviewMissedToken);
  useEffect(() => {
    if (reviewMissedToken === lastReviewTokenRef.current) return;
    lastReviewTokenRef.current = reviewMissedToken;
    setPredictLessonIds([]);
    setPredictDifficulty('all');
    setPredictSkill('auto');
    setMissedOnly(true);
    setFilterAdjustmentNote(null);
    setQuestionIndex(0);
    resetPredictInteraction();
  }, [reviewMissedToken, resetPredictInteraction]);

  // Triggered by Learning Compass or Step 3 Mastery Bridge to scope Predict directly
  const lastNavSeqRef = useRef<number>(0);
  useEffect(() => {
    if (!navigationRequest || navigationRequest.subTab !== 'predict') return;
    if (navigationRequest.seq === lastNavSeqRef.current) return;
    lastNavSeqRef.current = navigationRequest.seq;

    const targetLessonIds = navigationRequest.missedOnly
      ? []
      : navigationRequest.lessonIds ?? [];
    const targetSkill = navigationRequest.skillFocus ?? 'auto';
    const targetMissedOnly = Boolean(navigationRequest.missedOnly);
    const reconciled = reconcilePredictFilterState(allQuestions, {
      lessonIds: targetLessonIds,
      skillFocus: targetSkill,
      difficulty: 'all',
      missedOnly: targetMissedOnly,
      missedIds: stats.missedQuestionIds,
    });
    setPredictLessonIds(reconciled.lessonIds);
    setPredictSkill(reconciled.skillFocus);
    setPredictDifficulty(reconciled.difficulty);
    setMissedOnly(reconciled.missedOnly);
    setFilterAdjustmentNote(reconciled.adjustmentNote);
    setShuffleSeed(0);
    setQuestionIndex(0);
    resetPredictInteraction();
  }, [navigationRequest, allQuestions, stats.missedQuestionIds, resetPredictInteraction]);

  const persistedSeenIds = stats.seenQuestionIds ?? [];
  const weakSkills = useMemo(() => getWeakMasterySkills(stats, 2), [stats]);

  const adaptiveTarget = useMemo(
    () =>
      computeAdaptiveProblemTarget({
        stats,
        activeLessonId: activeLesson.id,
        completedLessons,
        errorCountsByLesson,
        allQuestions,
        filterLessonIds: predictLessonIds,
        filterSkill: predictSkill,
        filterDifficulty: predictDifficulty,
      }),
    [
      stats,
      activeLesson.id,
      completedLessons,
      errorCountsByLesson,
      allQuestions,
      predictLessonIds,
      predictSkill,
      predictDifficulty,
    ]
  );

  const handleToggleAutoTailor = useCallback(() => {
    setAutoTailorEnabled((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(AUTO_TAILOR_STORAGE_KEY, String(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }, []);

  const unlockedList = useMemo(
    () =>
      unlockedLessonIds && unlockedLessonIds.length > 0
        ? unlockedLessonIds
        : lessons.map((l) => l.id),
    [unlockedLessonIds, lessons]
  );
  const unlockedSet = useMemo(() => new Set(unlockedList), [unlockedList]);

  const effectivePredictLessonIds = useMemo(() => {
    if (missedOnly && predictLessonIds.length === 0) return [];
    const safeExplicit = predictLessonIds.filter((id) => unlockedSet.has(id));
    if (safeExplicit.length > 0) return safeExplicit;
    return unlockedList.length < lessons.length ? unlockedList : [];
  }, [missedOnly, predictLessonIds, unlockedSet, unlockedList, lessons.length]);

  const filteredQuestions = useMemo(() => {
    const matched = filterPredictQuestions(allQuestions, {
      lessonIds: effectivePredictLessonIds,
      difficulty: predictDifficulty,
      skillFocus: predictSkill,
      missedOnly,
      missedIds: stats.missedQuestionIds,
    });
    return rankPredictQuestions(matched, {
      lessonIds: effectivePredictLessonIds,
      activeLessonId: activeLesson.id,
      missedIds: stats.missedQuestionIds,
      missedProgress: stats.missedProgress,
      seenIds: persistedSeenIds,
      weakSkills,
      shuffleSeed,
    });
  }, [
    allQuestions,
    effectivePredictLessonIds,
    predictDifficulty,
    predictSkill,
    missedOnly,
    stats.missedQuestionIds,
    stats.missedProgress,
    activeLesson.id,
    persistedSeenIds,
    weakSkills,
    shuffleSeed,
  ]);

  const availablePredictSkills = useMemo(
    () =>
      getAvailableSkillsForScope(allQuestions, {
        lessonIds: effectivePredictLessonIds,
        difficulty: predictDifficulty,
        missedOnly,
        missedIds: stats.missedQuestionIds,
      }),
    [allQuestions, effectivePredictLessonIds, predictDifficulty, missedOnly, stats.missedQuestionIds]
  );

  const availablePredictTiers = useMemo(
    () =>
      getAvailableTiersForScope(allQuestions, {
        lessonIds: effectivePredictLessonIds,
        skillFocus: predictSkill,
        missedOnly,
        missedIds: stats.missedQuestionIds,
      }),
    [allQuestions, effectivePredictLessonIds, predictSkill, missedOnly, stats.missedQuestionIds]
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
      lessonIds: effectivePredictLessonIds,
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
    effectivePredictLessonIds,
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
  // Pin locked question so updating seen/missed IDs never swaps the card under the learner
  const displayedQuestion: PredictQuestion | null = lockedQuestion ?? activeQuestion;

  const prevActiveLessonIdRef = useRef<number>(activeLesson.id);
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
    if (!unlockedSet.has(id)) return;
    if (multiSelectLessons) {
      const next = predictLessonIds.includes(id)
        ? predictLessonIds.filter((item) => item !== id)
        : [...predictLessonIds, id].sort((a, b) => a - b);
      applyPredictLessonScope(next);
      return;
    }
    const next =
      predictLessonIds.length === 1 && predictLessonIds[0] === id ? [] : [id];
    applyPredictLessonScope(next);
  };

  const handleChangeDifficulty = (nextTier: DrillDifficulty | 'all') => {
    setPredictDifficulty(nextTier);
    setFilterAdjustmentNote(null);
    setQuestionIndex(0);
    resetPredictInteraction();
  };

  const handleChangeSkill = (nextSkill: DrillSkillFocus) => {
    setPredictSkill(nextSkill);
    setFilterAdjustmentNote(null);
    setQuestionIndex(0);
    resetPredictInteraction();
  };

  const handleToggleMissedOnly = () => {
    setMissedOnly((prev) => !prev);
    setFilterAdjustmentNote(null);
    setQuestionIndex(0);
    resetPredictInteraction();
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

  const triggerBackgroundTailoredConstruction = useCallback(
    async (
      updatedStats: MasteryStats,
      justMissedQuestion: PredictQuestion | null
    ) => {
      if (bgConstructingRef.current || isGeneratingQuiz) return;
      bgConstructingRef.current = true;
      setIsBackgroundConstructing(true);
      try {
        const nextTarget = computeAdaptiveProblemTarget({
          stats: updatedStats,
          activeLessonId: activeLesson.id,
          completedLessons,
          errorCountsByLesson,
          allQuestions,
          filterLessonIds: predictLessonIds,
          filterSkill: predictSkill,
          filterDifficulty: predictDifficulty,
        });
        const rawBgConfig: DrillConfig = justMissedQuestion
          ? {
              lessonIds:
                effectivePredictLessonIds.length > 0
                  ? effectivePredictLessonIds
                  : justMissedQuestion.lessons,
              difficulty: nextTarget.config.difficulty,
              skillFocus: justMissedQuestion.skillFocus,
              targetMisconception: justMissedQuestion.propertyTakeaway,
            }
          : nextTarget.config;
        const safeBgLessons = rawBgConfig.lessonIds.filter((id) => unlockedSet.has(id));
        const bgConfig: DrillConfig = {
          ...rawBgConfig,
          lessonIds: safeBgLessons.length > 0 ? safeBgLessons : [activeLesson.id],
        };
        const previousTitles = allQuestions.map((q) => q.title).slice(0, 18);
        const { question } = await onGeneratePredictQuiz(bgConfig, previousTitles);
        if (question) {
          onAddAiQuestion(question);
        }
      } catch {
        // Silent on background prefetch failure
      } finally {
        bgConstructingRef.current = false;
        setIsBackgroundConstructing(false);
      }
    },
    [
      activeLesson.id,
      allQuestions,
      completedLessons,
      effectivePredictLessonIds,
      errorCountsByLesson,
      isGeneratingQuiz,
      onAddAiQuestion,
      onGeneratePredictQuiz,
      predictDifficulty,
      predictLessonIds,
      predictSkill,
      unlockedSet,
    ]
  );

  const handleLockPrediction = () => {
    if (!displayedQuestion || !selectedChoiceId || lockedResult) return;
    const now = Date.now();
    const evalResult = evaluatePredictionAnswer(displayedQuestion, selectedChoiceId);
    const wasInMissedQueue = stats.missedQuestionIds.includes(displayedQuestion.id);
    const cooldownBeforeMs = wasInMissedQueue
      ? getMissedRecallCooldownRemainingMs(stats, displayedQuestion.id, now)
      : 0;

    if (!evalResult.correct) {
      missLockedAtRef.current = now;
    }

    const nextStats = recordMasteryOutcome(
      stats,
      displayedQuestion,
      evalResult.correct,
      now,
      { modality: 'predict' }
    );
    const clearedFromMissed =
      evalResult.correct &&
      wasInMissedQueue &&
      !nextStats.missedQuestionIds.includes(displayedQuestion.id);
    const newMissedStreak = clearedFromMissed
      ? 2
      : (nextStats.missedProgress?.[displayedQuestion.id]?.consecutiveCorrect ?? 0);

    setLockedQuestion(displayedQuestion);
    setLockedResult({
      ...evalResult,
      wasInMissedQueue,
      newMissedStreak,
      clearedFromMissed,
      cooldownRemainingMs:
        evalResult.correct && wasInMissedQueue && cooldownBeforeMs > 0 ? cooldownBeforeMs : 0,
    });
    setStats(nextStats);

    if (autoTailorEnabled) {
      const nextSeenSet = new Set(nextStats.seenQuestionIds ?? []);
      const remainingUnseenInScope = filteredQuestions.filter(
        (q) => q.id !== displayedQuestion.id && !nextSeenSet.has(q.id)
      ).length;
      if (!evalResult.correct || remainingUnseenInScope <= 2) {
        void triggerBackgroundTailoredConstruction(
          nextStats,
          !evalResult.correct ? displayedQuestion : null
        );
      }
    }
  };

  const handlePrevQuestion = () => {
    if (filteredQuestions.length <= 1) {
      resetPredictInteraction();
      return;
    }
    setQuestionIndex(
      (prev) => (prev - 1 + filteredQuestions.length) % filteredQuestions.length
    );
    resetPredictInteraction();
  };

  const handleNextQuestion = () => {
    if (filteredQuestions.length === 0) {
      if (missedOnly) {
        setMissedOnly(false);
        setQuestionIndex(0);
      }
      resetPredictInteraction();
      return;
    }
    const nextIdx = resolveNextPredictIndex({
      filteredIds: filteredQuestions.map((q) => q.id),
      currentIndex: safeIndex,
      lockedQuestionId: lockedQuestion?.id ?? null,
    });
    setQuestionIndex(nextIdx);
    resetPredictInteraction();
  };

  const handleVerifyWithRustc = async () => {
    const targetQuestion = displayedQuestion;
    if (!targetQuestion || isVerifyingRustc) return;
    const reqId = ++verifyReqIdRef.current;
    setIsVerifyingRustc(true);
    setRustcProofError(null);
    try {
      const data = await executeRustWithFallback(targetQuestion.code);
      if (verifyReqIdRef.current !== reqId) return;
      if (data.error) {
        setRustcProofError(data.error);
        return;
      }
      const verification = verifyPredictionAgainstRustc(targetQuestion.expectedOutcome, data);
      setRustcProof({ result: data, verification });
    } catch (err) {
      if (verifyReqIdRef.current !== reqId) return;
      setRustcProofError(
        err instanceof Error ? err.message : 'Unable to contact Rust compiler.'
      );
    } finally {
      if (verifyReqIdRef.current === reqId) {
        setIsVerifyingRustc(false);
      }
    }
  };

  const handleLoadIntoEditor = (code: string, title: string, id: string) => {
    onLoadPracticeCode(code, title);
    setLoadedSnippetId(id);
    if (loadFlashRef.current) window.clearTimeout(loadFlashRef.current);
    loadFlashRef.current = window.setTimeout(() => setLoadedSnippetId(null), 1100);
  };

  const handleGenerateAiQuiz = async (configOverride?: DrillConfig) => {
    if (isGeneratingQuiz) return;
    setIsGeneratingQuiz(true);
    setQuizGenError(null);
    const rawConfig: DrillConfig = configOverride ?? adaptiveTarget.config;
    const safeLessons = rawConfig.lessonIds.filter((id) => unlockedSet.has(id));
    const quizConfig: DrillConfig = {
      ...rawConfig,
      lessonIds: safeLessons.length > 0 ? safeLessons : [activeLesson.id],
    };
    const previousTitles = allQuestions.map((q) => q.title).slice(0, 18);
    const { question, error } = await onGeneratePredictQuiz(quizConfig, previousTitles);
    setIsGeneratingQuiz(false);
    if (error) {
      setQuizGenError(error);
      return;
    }
    if (question) {
      onAddAiQuestion(question);
      const nextPool = [{ ...question, source: 'ai' as const }, ...allQuestions];
      const matchesCurrent = filterPredictQuestions(nextPool, {
        lessonIds: predictLessonIds,
        difficulty: predictDifficulty,
        skillFocus: predictSkill,
        missedOnly: false,
        missedIds: stats.missedQuestionIds,
      }).some((q) => q.id === question.id);

      if (!matchesCurrent) {
        setPredictLessonIds(predictLessonIds.length > 0 ? question.lessons : []);
        if (predictSkill !== 'auto' && predictSkill !== question.skillFocus) {
          setPredictSkill('auto');
        }
        if (predictDifficulty !== 'all' && predictDifficulty !== question.difficulty) {
          setPredictDifficulty('all');
        }
      }
      setMissedOnly(false);
      setShuffleSeed(0);
      setQuestionIndex(0);
      resetPredictInteraction();
    }
  };

  // Keyboard shortcuts (1-4 select, Enter lock / verify on miss / next) while Predict tab is active
  const shortcutsRef = useRef({
    isActive,
    displayedQuestion,
    selectedChoiceId,
    lockedResult,
    rustcProof,
    isVerifyingRustc,
    handleLockPrediction,
    handleVerifyWithRustc,
    handleNextQuestion,
  });
  shortcutsRef.current = {
    isActive,
    displayedQuestion,
    selectedChoiceId,
    lockedResult,
    rustcProof,
    isVerifyingRustc,
    handleLockPrediction,
    handleVerifyWithRustc,
    handleNextQuestion,
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const state = shortcutsRef.current;
      if (!state.isActive || e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) {
        return;
      }
      if (isEditableKeyboardTarget(e.target)) return;

      if (e.key >= '1' && e.key <= '4' && state.displayedQuestion && !state.lockedResult) {
        const choice = state.displayedQuestion.choices[Number(e.key) - 1];
        if (choice) {
          e.preventDefault();
          setSelectedChoiceId(choice.id);
        }
        return;
      }

      if (e.key === 'Enter' && state.displayedQuestion) {
        const el = e.target as HTMLElement | null;
        if (
          el &&
          (el.tagName === 'A' ||
            (el.tagName === 'BUTTON' && el.getAttribute('role') !== 'radio'))
        ) {
          return;
        }
        if (!state.lockedResult && state.selectedChoiceId) {
          e.preventDefault();
          state.handleLockPrediction();
        } else if (state.lockedResult) {
          e.preventDefault();
          if (!state.lockedResult.correct) {
            if (!state.rustcProof && !state.isVerifyingRustc) {
              void state.handleVerifyWithRustc();
              return;
            }
            if (Date.now() - missLockedAtRef.current < 1_500) {
              return;
            }
          }
          state.handleNextQuestion();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return {
    predictLessonIds,
    multiSelectLessons,
    setMultiSelectLessons,
    predictDifficulty,
    predictSkill,
    missedOnly,
    filterAdjustmentNote,
    setFilterAdjustmentNote,
    adaptiveTarget,
    filteredQuestions,
    predictTierOptions,
    predictSkillOptions,
    safeIndex,
    displayedQuestion,
    lockedQuestion,
    selectedChoiceId,
    setSelectedChoiceId,
    lockedResult,
    isVerifyingRustc,
    rustcProof,
    rustcProofError,
    isGeneratingQuiz,
    isBackgroundConstructing,
    autoTailorEnabled,
    quizGenError,
    loadedSnippetId,
    applyPredictLessonScope,
    handleTogglePredictLesson,
    handleChangeDifficulty,
    handleChangeSkill,
    handleToggleMissedOnly,
    handleClearPredictFilters,
    handleShufflePredict,
    handleToggleAutoTailor,
    handleLockPrediction,
    handlePrevQuestion,
    handleNextQuestion,
    handleVerifyWithRustc,
    handleLoadIntoEditor,
    handleGenerateAiQuiz,
  };
}
