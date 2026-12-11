import { useCallback, useMemo, useRef, useState } from 'react';
import {
  computeAdaptiveProblemTarget,
  evaluatePredictionAnswer,
  getMissedRecallCooldownRemainingMs,
  recordMasteryOutcome,
  resolveNextPredictIndex,
} from '../../utils/masteryEngine';
import {
  useChoiceKeyboardShortcuts,
  useLoadedSnippetFlash,
  useRustcProofRunner,
  type PredictRustcProof,
} from './useInteractiveQuestionSession';
import { usePredictFilters, type PredictTargetQuestionRequest } from './usePredictFilters';
import { generateProceduralRustPredictQuestion } from '../../utils/rust/proceduralRustEngine';
import type {
  DrillConfig,
  LessonSpec,
  MasteryNavigationRequest,
  MasteryStats,
  PredictQuestion,
} from '../../types/workbench';

export type { PredictRustcProof };

const AUTO_TAILOR_STORAGE_KEY = 'rbw.autoTailorPredict.v1';

export type PredictLockedResult = ReturnType<typeof evaluatePredictionAnswer> & {
  wasInMissedQueue?: boolean;
  newMissedStreak?: number;
  clearedFromMissed?: boolean;
  /** Non-zero when a missed item was answered right during its spaced cooldown (warm-up recall only). */
  cooldownRemainingMs?: number;
};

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
  targetQuestion?: PredictTargetQuestionRequest | null;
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
  targetQuestion,
}: UsePredictSessionOptions) {
  const [selectedChoiceId, setSelectedChoiceId] = useState<string | null>(null);
  const [lockedQuestion, setLockedQuestion] = useState<PredictQuestion | null>(null);
  const [lockedResult, setLockedResult] = useState<PredictLockedResult | null>(null);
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

  const missLockedAtRef = useRef<number>(0);
  const bgConstructingRef = useRef<boolean>(false);
  const proceduralSeqRef = useRef<number>(1);

  const {
    isVerifyingRustc,
    rustcProof,
    rustcProofError,
    resetRustcProof,
    verifyCodeWithRustc,
  } = useRustcProofRunner();

  const { loadedSnippetId, handleLoadIntoEditor } =
    useLoadedSnippetFlash(onLoadPracticeCode);

  const resetPredictInteraction = useCallback(() => {
    resetRustcProof();
    setSelectedChoiceId(null);
    setLockedQuestion(null);
    setLockedResult(null);
    missLockedAtRef.current = 0;
  }, [resetRustcProof]);

  const filters = usePredictFilters({
    activeLesson,
    lessons,
    unlockedLessonIds,
    allQuestions,
    stats,
    reviewMissedToken,
    navigationRequest,
    targetQuestion,
    resetPredictInteraction,
  });

  const adaptiveTarget = useMemo(
    () =>
      computeAdaptiveProblemTarget({
        stats,
        activeLessonId: activeLesson.id,
        completedLessons,
        errorCountsByLesson,
        allQuestions,
        filterLessonIds: filters.predictLessonIds,
        filterSkill: filters.predictSkill,
        filterDifficulty: filters.predictDifficulty,
      }),
    [
      stats,
      activeLesson.id,
      completedLessons,
      errorCountsByLesson,
      allQuestions,
      filters.predictLessonIds,
      filters.predictSkill,
      filters.predictDifficulty,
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

  const safeIndex =
    filters.filteredQuestions.length > 0
      ? filters.questionIndex % filters.filteredQuestions.length
      : 0;
  const activeQuestion: PredictQuestion | null = filters.filteredQuestions[safeIndex] ?? null;
  const displayedQuestion: PredictQuestion | null = lockedQuestion ?? activeQuestion;

  const triggerBackgroundTailoredConstruction = useCallback(
    async (updatedStats: MasteryStats, justMissedQuestion: PredictQuestion | null) => {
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
          filterLessonIds: filters.predictLessonIds,
          filterSkill: filters.predictSkill,
          filterDifficulty: filters.predictDifficulty,
        });
        const rawBgConfig: DrillConfig = justMissedQuestion
          ? {
              lessonIds:
                filters.effectivePredictLessonIds.length > 0
                  ? filters.effectivePredictLessonIds
                  : justMissedQuestion.lessons,
              difficulty: nextTarget.config.difficulty,
              skillFocus: justMissedQuestion.skillFocus,
              targetMisconception: justMissedQuestion.propertyTakeaway,
            }
          : nextTarget.config;
        const safeBgLessons = rawBgConfig.lessonIds.filter((id) => filters.unlockedSet.has(id));
        const bgConfig: DrillConfig = {
          ...rawBgConfig,
          lessonIds: safeBgLessons.length > 0 ? safeBgLessons : [activeLesson.id],
        };
        const previousTitles = allQuestions.map((q) => q.title).slice(0, 18);
        const { question } = await onGeneratePredictQuiz(bgConfig, previousTitles);
        if (question) onAddAiQuestion(question);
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
      errorCountsByLesson,
      filters.effectivePredictLessonIds,
      filters.predictDifficulty,
      filters.predictLessonIds,
      filters.predictSkill,
      filters.unlockedSet,
      isGeneratingQuiz,
      onAddAiQuestion,
      onGeneratePredictQuiz,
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

    if (!evalResult.correct) missLockedAtRef.current = now;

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
      const remainingUnseenInScope = filters.filteredQuestions.filter(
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
    if (filters.filteredQuestions.length <= 1) {
      resetPredictInteraction();
      return;
    }
    filters.setQuestionIndex(
      (prev) => (prev - 1 + filters.filteredQuestions.length) % filters.filteredQuestions.length
    );
    resetPredictInteraction();
  };

  const handleNextQuestion = () => {
    if (filters.filteredQuestions.length === 0) {
      if (filters.missedOnly) {
        filters.setMissedOnly(false);
        filters.setQuestionIndex(0);
      }
      resetPredictInteraction();
      return;
    }
    const nextIdx = resolveNextPredictIndex({
      filteredIds: filters.filteredQuestions.map((q) => q.id),
      currentIndex: safeIndex,
      lockedQuestionId: lockedQuestion?.id ?? null,
    });
    filters.setQuestionIndex(nextIdx);
    resetPredictInteraction();
  };

  const handleVerifyWithRustc = useCallback(async () => {
    await verifyCodeWithRustc(displayedQuestion);
  }, [displayedQuestion, verifyCodeWithRustc]);

  const handleGenerateAiQuiz = async (configOverride?: DrillConfig) => {
    if (isGeneratingQuiz) return;
    setIsGeneratingQuiz(true);
    setQuizGenError(null);
    const rawConfig: DrillConfig = configOverride ?? adaptiveTarget.config;
    const safeLessons = rawConfig.lessonIds.filter((id) => filters.unlockedSet.has(id));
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
      filters.alignFiltersForGeneratedQuestion(question);
      resetPredictInteraction();
    }
  };

  const handleGenerateProceduralQuestion = useCallback(() => {
    const targetLessonId =
      filters.predictLessonIds.length === 1
        ? filters.predictLessonIds[0]
        : activeLesson.id;
    const seq = proceduralSeqRef.current++;
    const seed = (Date.now() % 10000) + seq * 97 + targetLessonId * 31;
    const question = generateProceduralRustPredictQuestion({
      lessonId: targetLessonId,
      seed,
      microSkillId: filters.predictMicroSkillId,
    });
    setQuizGenError(null);
    onAddAiQuestion(question);
    filters.alignFiltersForGeneratedQuestion(question);
    resetPredictInteraction();
  }, [activeLesson.id, filters, onAddAiQuestion, resetPredictInteraction]);

  useChoiceKeyboardShortcuts({
    enabled: isActive && Boolean(displayedQuestion),
    choices: displayedQuestion?.choices ?? null,
    canSelectChoices: !lockedResult,
    onSelectChoiceId: setSelectedChoiceId,
    onPressEnter: (e) => {
      if (!lockedResult && selectedChoiceId) {
        e.preventDefault();
        handleLockPrediction();
      } else if (lockedResult) {
        e.preventDefault();
        if (!lockedResult.correct) {
          if (!rustcProof && !isVerifyingRustc) {
            void handleVerifyWithRustc();
            return;
          }
          if (Date.now() - missLockedAtRef.current < 1_500) {
            return;
          }
        }
        handleNextQuestion();
      }
    },
  });

  return {
    predictLessonIds: filters.predictLessonIds,
    multiSelectLessons: filters.multiSelectLessons,
    setMultiSelectLessons: filters.setMultiSelectLessons,
    predictDifficulty: filters.predictDifficulty,
    predictSkill: filters.predictSkill,
    predictMicroSkillId: filters.predictMicroSkillId,
    missedOnly: filters.missedOnly,
    filterAdjustmentNote: filters.filterAdjustmentNote,
    setFilterAdjustmentNote: filters.setFilterAdjustmentNote,
    adaptiveTarget,
    filteredQuestions: filters.filteredQuestions,
    predictTierOptions: filters.predictTierOptions,
    predictSkillOptions: filters.predictSkillOptions,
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
    applyPredictLessonScope: filters.applyPredictLessonScope,
    handleTogglePredictLesson: filters.handleTogglePredictLesson,
    handleChangeDifficulty: filters.handleChangeDifficulty,
    handleChangeSkill: filters.handleChangeSkill,
    handleSelectMicroSkill: filters.handleSelectMicroSkill,
    handleToggleMissedOnly: filters.handleToggleMissedOnly,
    handleClearPredictFilters: filters.handleClearPredictFilters,
    handleShufflePredict: filters.handleShufflePredict,
    handleToggleAutoTailor,
    handleLockPrediction,
    handlePrevQuestion,
    handleNextQuestion,
    handleVerifyWithRustc,
    handleLoadIntoEditor,
    handleGenerateAiQuiz,
    handleGenerateProceduralQuestion,
  };
}
