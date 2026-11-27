import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpLeft,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Layers,
  Loader2,
  Play,
  Shuffle,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { DIFFICULTY_META, SKILL_FOCUS_META } from '../../data/masteryBank';
import {
  computeAdaptiveProblemTarget,
  evaluatePredictionAnswer,
  filterPredictQuestions,
  getAvailableSkillsForScope,
  getAvailableTiersForScope,
  getWeakMasterySkills,
  MISSED_CLEARANCE_TARGET,
  rankPredictQuestions,
  reconcilePredictFilterState,
  recordMasteryOutcome,
  resolveNextPredictIndex,
  verifyPredictionAgainstRustc,
} from '../../utils/masteryEngine';
import { executeRustWithFallback } from '../../utils/rustExecuteClient';
import { formatRustCode } from '../../utils/rustFormatter';
import { DarkSelect, type DarkSelectOption } from '../DarkSelect';
import { InlineFormattedText } from '../InlineFormattedText';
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

interface PredictTabProps {
  isActive: boolean;
  activeLesson: LessonSpec;
  lessons: LessonSpec[];
  completedLessons?: number[];
  errorCountsByLesson?: Record<number, Record<string, number>>;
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

const AUTO_TAILOR_STORAGE_KEY = 'rbw.autoTailorPredict.v1';

export const PredictTab = memo(function PredictTab({
  isActive,
  activeLesson,
  lessons,
  completedLessons = [],
  errorCountsByLesson = {},
  allQuestions,
  stats,
  onUpdateMasteryStats: setStats,
  onAddAiQuestion,
  onLoadPracticeCode,
  onGeneratePredictQuiz,
  reviewMissedToken,
  navigationRequest,
}: PredictTabProps) {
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
  const [lockedResult, setLockedResult] = useState<
    (ReturnType<typeof evaluatePredictionAnswer> & {
      wasInMissedQueue?: boolean;
      newMissedStreak?: number;
      clearedFromMissed?: boolean;
    }) | null
  >(null);
  const [isVerifyingRustc, setIsVerifyingRustc] = useState<boolean>(false);
  const [rustcProof, setRustcProof] = useState<{
    result: RustExecuteResult;
    verification: ReturnType<typeof verifyPredictionAgainstRustc>;
  } | null>(null);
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
      missedProgress: stats.missedProgress,
      seenIds: persistedSeenIds,
      weakSkills,
      shuffleSeed,
    });
  }, [
    allQuestions,
    predictLessonIds,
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
  // Pin the locked question so updating seenQuestionIds/missedQuestionIds never swaps the card under the learner's feet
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
        const bgConfig: DrillConfig = justMissedQuestion
          ? {
              lessonIds:
                predictLessonIds.length > 0
                  ? predictLessonIds
                  : justMissedQuestion.lessons,
              difficulty: nextTarget.config.difficulty,
              skillFocus: justMissedQuestion.skillFocus,
              targetMisconception: justMissedQuestion.propertyTakeaway,
            }
          : nextTarget.config;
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
      errorCountsByLesson,
      isGeneratingQuiz,
      onAddAiQuestion,
      onGeneratePredictQuiz,
      predictDifficulty,
      predictLessonIds,
      predictSkill,
    ]
  );

  const handleLockPrediction = () => {
    if (!displayedQuestion || !selectedChoiceId || lockedResult) return;
    const evalResult = evaluatePredictionAnswer(displayedQuestion, selectedChoiceId);
    const wasInMissedQueue = stats.missedQuestionIds.includes(displayedQuestion.id);
    const prevStreak = stats.missedProgress?.[displayedQuestion.id]?.consecutiveCorrect ?? 0;
    const newMissedStreak = evalResult.correct && wasInMissedQueue ? prevStreak + 1 : 0;
    const clearedFromMissed =
      evalResult.correct && wasInMissedQueue && newMissedStreak >= MISSED_CLEARANCE_TARGET;

    if (!evalResult.correct) {
      missLockedAtRef.current = Date.now();
    }
    setLockedQuestion(displayedQuestion);
    setLockedResult({
      ...evalResult,
      wasInMissedQueue,
      newMissedStreak,
      clearedFromMissed,
    });
    const nextStats = recordMasteryOutcome(stats, displayedQuestion, evalResult.correct);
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
    const quizConfig: DrillConfig = configOverride ?? adaptiveTarget.config;
    const previousTitles = allQuestions.map((q) => q.title).slice(0, 18);
    const { question, error } = await onGeneratePredictQuiz(quizConfig, previousTitles);
    setIsGeneratingQuiz(false);
    if (error) {
      setQuizGenError(error);
      return;
    }
    if (question) {
      onAddAiQuestion(question);
      // Ensure active filters do not hide the newly constructed tailored problem
      const nextPool = [{ ...question, source: 'ai' as const }, ...allQuestions];
      const matchesCurrent = filterPredictQuestions(nextPool, {
        lessonIds: predictLessonIds,
        difficulty: predictDifficulty,
        skillFocus: predictSkill,
        missedOnly: false,
        missedIds: stats.missedQuestionIds,
      }).some((q) => q.id === question.id);

      if (!matchesCurrent) {
        setPredictLessonIds(
          predictLessonIds.length > 0 ? question.lessons : []
        );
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
          // Anti-skip encoding beat on misses: pressing Enter first runs real rustc proof
          // instead of silently skipping past the explanation & Property takeaway.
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

  return (
    <div className="space-y-3.5" hidden={!isActive}>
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

        {/* Dynamic Mastery-Tailored Construction Bar */}
        <div className="pt-2 border-t border-[#242832] flex items-center justify-between gap-2 flex-wrap">
          <div className="min-w-0 flex-1 space-y-0.5">
            <div className="text-[10px] font-mono uppercase tracking-wider text-[#E05A2B] flex items-center gap-1.5">
              <Sparkles className="w-3 h-3 shrink-0" aria-hidden="true" />
              <span>Adaptive Target</span>
              {isBackgroundConstructing && (
                <span className="text-[#9CA3AF] normal-case flex items-center gap-1">
                  · <Loader2 className="w-2.5 h-2.5 animate-spin inline" /> tailoring next…
                </span>
              )}
            </div>
            <div className="text-[11px] text-[#D4D9E2] leading-snug">
              {adaptiveTarget.rationale}
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              aria-pressed={autoTailorEnabled}
              title="Automatically construct tailored AI problems in the background based on your misses and mastery"
              onClick={handleToggleAutoTailor}
              className={`px-2 py-1 text-[11px] font-medium rounded-[4px] border transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#E05A2B] ${
                autoTailorEnabled
                  ? 'bg-[#262932] text-emerald-300 border-emerald-500/40'
                  : 'bg-[#131518] text-[#8B92A0] border-[#262B35] hover:text-[#ECEEF2]'
              }`}
            >
              Auto-Tailor: {autoTailorEnabled ? 'On' : 'Off'}
            </button>

            <button
              type="button"
              disabled={isGeneratingQuiz}
              onClick={() => void handleGenerateAiQuiz()}
              className="px-2.5 py-1 text-[11px] font-semibold text-white bg-[#E05A2B] hover:bg-[#EB6A3D] disabled:opacity-50 rounded-[4px] flex items-center gap-1 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#F38C63]"
            >
              {isGeneratingQuiz ? (
                <Loader2 className="w-3 h-3 animate-spin" />
              ) : (
                <Sparkles className="w-3 h-3" aria-hidden="true" />
              )}
              <span>{isGeneratingQuiz ? 'Constructing...' : 'Construct Tailored'}</span>
            </button>
          </div>
        </div>
      </div>

      {quizGenError && (
        <div
          role="alert"
          className="p-3 rounded-md bg-red-500/10 border border-red-500/30 text-xs text-red-200"
        >
          {quizGenError}
        </div>
      )}

      {!displayedQuestion ? (
        <div className="p-4 rounded-md bg-[#1A1C22] border border-[#282C35] space-y-3 text-xs text-[#B4BAC6]">
          <p>No saved prediction problems match that exact filter combination yet.</p>
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              disabled={isGeneratingQuiz}
              onClick={() => void handleGenerateAiQuiz()}
              className="tactile-primary px-3 py-1.5 text-xs font-semibold text-white bg-[#E05A2B] hover:bg-[#EB6A3D] disabled:opacity-50 rounded-[4px] flex items-center gap-1.5 focus-visible:outline-2 focus-visible:outline-[#F38C63]"
            >
              {isGeneratingQuiz ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>{isGeneratingQuiz ? 'Constructing...' : 'Construct Tailored Problem'}</span>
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
          key={displayedQuestion.id}
          aria-label="Predict rustc Question"
          className="p-3.5 rounded-md bg-[#1A1C22] border border-[#292D36] space-y-3"
        >
          {/* Unboxed Metadata + Prev/Next Strip */}
          <div className="flex items-center justify-between gap-2 text-[11px] font-mono tabular-nums flex-wrap">
            <span className="text-[#E05A2B]">
              L{displayedQuestion.lessons.join('+')} · {displayedQuestion.specRefs.join(', ')} ·{' '}
              {DIFFICULTY_META[displayedQuestion.difficulty].shortLabel}
              {displayedQuestion.source === 'ai'
                ? ' · AI rustc-verified'
                : stats.missedQuestionIds.includes(displayedQuestion.id)
                  ? ` · Review missed (${stats.missedProgress?.[displayedQuestion.id]?.consecutiveCorrect ?? 0}/${MISSED_CLEARANCE_TARGET})`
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
                {filteredQuestions.length > 0 ? `${safeIndex + 1}/${filteredQuestions.length}` : 'Done'}
              </span>
              <button
                type="button"
                aria-label="Next prediction question"
                disabled={filteredQuestions.length <= 1 && !lockedQuestion}
                onClick={handleNextQuestion}
                className="p-0.5 rounded hover:bg-[#262932] hover:text-white disabled:opacity-35 transition-colors focus-visible:outline-2 focus-visible:outline-[#E05A2B]"
              >
                <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          <h2 className="text-[14px] font-semibold text-[#F5F7FA] leading-snug">
            <InlineFormattedText text={displayedQuestion.title} />
          </h2>

          <pre className="p-3 rounded bg-[#111214] border border-[#24272E] font-mono text-xs leading-relaxed text-[#E2E6EE] whitespace-pre-wrap break-words [overflow-wrap:anywhere] overflow-x-hidden">
            {formatRustCode(displayedQuestion.code)}
          </pre>

          <p className="text-xs font-medium text-[#D4D9E2]">
            <InlineFormattedText text={displayedQuestion.prompt} />
          </p>

          {/* Radio Choices */}
          <div role="radiogroup" aria-label="Prediction outcomes" className="space-y-1.5">
            {displayedQuestion.choices.map((choice, idx) => {
              const letter = String.fromCharCode(65 + idx);
              const isSelected = selectedChoiceId === choice.id;
              const isCorrectChoice = choice.id === displayedQuestion.correctChoiceId;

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
            <span>
              {!lockedResult
                ? 'Keys 1–4 select · Enter locks prediction'
                : !lockedResult.correct && !rustcProof
                  ? 'Enter verifies on rustc · click Next when ready'
                  : 'Enter advances to next question'}
            </span>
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
                  onClick={() => void handleGenerateAiQuiz()}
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
                      ? lockedResult.clearedFromMissed
                        ? `Prediction Correct · Cleared from missed queue (${MISSED_CLEARANCE_TARGET}/${MISSED_CLEARANCE_TARGET})`
                        : lockedResult.wasInMissedQueue
                          ? `Prediction Correct · ${lockedResult.newMissedStreak}/${MISSED_CLEARANCE_TARGET} spaced recalls to clear`
                          : 'Prediction Correct'
                      : 'Compiler Surprised You'}
                  </span>
                </div>
                <p className="text-xs leading-relaxed text-[#D8DCE4]">
                  <InlineFormattedText text={displayedQuestion.explanation} />
                </p>
                <p className="text-xs leading-relaxed text-[#F5F7FA] pt-1.5 border-t border-white/10">
                  <span className="font-semibold text-[#E05A2B]">Property: </span>
                  <InlineFormattedText text={displayedQuestion.propertyTakeaway} />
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
                    <pre className="p-2 rounded bg-[#16181D] border border-[#222630] font-mono text-[11px] leading-relaxed text-[#B8BECB] whitespace-pre-wrap break-words [overflow-wrap:anywhere] overflow-y-auto overflow-x-hidden max-h-28">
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
                  className={`px-2.5 py-1.5 text-xs font-medium rounded-[4px] border flex items-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-[#E05A2B] ${
                    !lockedResult.correct && !rustcProof
                      ? 'text-white bg-[#E05A2B] hover:bg-[#EB6A3D] border-[#E05A2B]'
                      : 'text-[#ECEEF2] bg-[#222630] hover:bg-[#2C313F] border-[#343A48]'
                  }`}
                >
                  {isVerifyingRustc ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Play
                      className={`w-3 h-3 ${!lockedResult.correct && !rustcProof ? 'text-white' : 'text-[#E05A2B]'}`}
                      aria-hidden="true"
                    />
                  )}
                  <span>Verify on real rustc</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    handleLoadIntoEditor(
                      displayedQuestion.code,
                      `Predict: ${displayedQuestion.title}`,
                      displayedQuestion.id
                    )
                  }
                  className="px-2.5 py-1.5 text-xs font-medium text-[#ECEEF2] bg-[#131518] hover:bg-[#222630] border border-[#2C313D] rounded-[4px] flex items-center gap-1.5 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#E05A2B]"
                >
                  {loadedSnippetId === displayedQuestion.id ? (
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
                  className={`ml-auto px-3 py-1.5 text-xs font-semibold rounded-[4px] flex items-center gap-1 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#F38C63] ${
                    !lockedResult.correct && !rustcProof
                      ? 'text-[#ECEEF2] bg-[#222630] hover:bg-[#2C313F] border border-[#343A48]'
                      : 'text-white bg-[#E05A2B] hover:bg-[#EB6A3D]'
                  }`}
                >
                  <span>
                    {!lockedResult.correct && !rustcProof ? 'Got it — Next' : 'Next Question'}
                  </span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          )}
        </article>
      )}
    </div>
  );
});
