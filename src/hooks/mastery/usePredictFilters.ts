import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  filterPredictQuestions,
  getWeakMasterySkills,
  rankPredictQuestions,
  reconcilePredictFilterState,
} from '../../utils/masteryEngine';
import { useMasteryScopeFilter } from './useMasteryScopeFilter';
import type {
  DrillDifficulty,
  DrillSkillFocus,
  LessonSpec,
  MasteryNavigationRequest,
  MasteryStats,
  PredictQuestion,
} from '../../types/workbench';

export interface PredictTargetQuestionRequest {
  questionId: string;
  lessonId: number;
  seq: number;
}

export interface UsePredictFiltersOptions {
  activeLesson: LessonSpec;
  lessons: LessonSpec[];
  unlockedLessonIds?: number[];
  allQuestions: PredictQuestion[];
  stats: MasteryStats;
  reviewMissedToken: number;
  navigationRequest?: MasteryNavigationRequest | null;
  targetQuestion?: PredictTargetQuestionRequest | null;
  resetPredictInteraction: () => void;
}

export function usePredictFilters({
  activeLesson,
  lessons,
  unlockedLessonIds,
  allQuestions,
  stats,
  reviewMissedToken,
  navigationRequest,
  targetQuestion,
  resetPredictInteraction,
}: UsePredictFiltersOptions) {
  const [predictLessonIds, setPredictLessonIds] = useState<number[]>([]);
  const [multiSelectLessons, setMultiSelectLessons] = useState<boolean>(false);
  const [predictDifficulty, setPredictDifficulty] = useState<DrillDifficulty | 'all'>('all');
  const [predictSkill, setPredictSkill] = useState<DrillSkillFocus>('auto');
  const [predictMicroSkillId, setPredictMicroSkillId] = useState<string | undefined>(undefined);
  const [missedOnly, setMissedOnly] = useState<boolean>(false);
  const [filterAdjustmentNote, setFilterAdjustmentNote] = useState<string | null>(null);
  const [shuffleSeed, setShuffleSeed] = useState<number>(0);
  const [questionIndex, setQuestionIndex] = useState<number>(0);
  const [pinnedQuestionId, setPinnedQuestionId] = useState<string | null>(null);

  const lastReviewTokenRef = useRef<number>(reviewMissedToken);
  useEffect(() => {
    if (reviewMissedToken === lastReviewTokenRef.current) return;
    lastReviewTokenRef.current = reviewMissedToken;
    setPredictLessonIds([]);
    setPredictDifficulty('all');
    setPredictSkill('auto');
    setPredictMicroSkillId(undefined);
    setMissedOnly(true);
    setFilterAdjustmentNote(null);
    setQuestionIndex(0);
    resetPredictInteraction();
  }, [reviewMissedToken, resetPredictInteraction]);

  const lastNavSeqRef = useRef<number>(0);
  useEffect(() => {
    if (!navigationRequest || navigationRequest.subTab !== 'predict') return;
    if (navigationRequest.seq === lastNavSeqRef.current) return;
    lastNavSeqRef.current = navigationRequest.seq;

    const targetLessonIds = navigationRequest.missedOnly ? [] : navigationRequest.lessonIds ?? [];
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
    setPredictMicroSkillId(navigationRequest.microSkillId);
    setPredictDifficulty(reconciled.difficulty);
    setMissedOnly(reconciled.missedOnly);
    setFilterAdjustmentNote(reconciled.adjustmentNote);
    setShuffleSeed(0);
    setQuestionIndex(0);
    setPinnedQuestionId(null);
    resetPredictInteraction();
  }, [navigationRequest, allQuestions, stats.missedQuestionIds, resetPredictInteraction]);

  const lastTargetSeqRef = useRef<number>(0);
  useEffect(() => {
    if (!targetQuestion || targetQuestion.seq === lastTargetSeqRef.current) return;
    lastTargetSeqRef.current = targetQuestion.seq;
    setPredictLessonIds([targetQuestion.lessonId]);
    setPredictDifficulty('all');
    setPredictSkill('auto');
    setPredictMicroSkillId(undefined);
    setMissedOnly(false);
    setFilterAdjustmentNote(null);
    setShuffleSeed(0);
    setQuestionIndex(0);
    setPinnedQuestionId(targetQuestion.questionId);
    resetPredictInteraction();
  }, [targetQuestion, resetPredictInteraction]);

  const persistedSeenIds = stats.seenQuestionIds ?? [];
  const weakSkills = useMemo(() => getWeakMasterySkills(stats, 2), [stats]);

  const {
    unlockedSet,
    effectiveLessonIds: effectivePredictLessonIds,
    tierOptions: predictTierOptions,
    skillOptions: predictSkillOptions,
  } = useMasteryScopeFilter({
    activeLessonId: activeLesson.id,
    lessons,
    unlockedLessonIds,
    selectedLessonIds: predictLessonIds,
    selectedDifficulty: predictDifficulty,
    selectedSkill: predictSkill,
    allQuestions,
    missedOnly,
    missedQuestionIds: stats.missedQuestionIds,
    disableEmptyOptions: true,
  });

  const filteredQuestions = useMemo(() => {
    const matched = filterPredictQuestions(allQuestions, {
      lessonIds: effectivePredictLessonIds,
      difficulty: predictDifficulty,
      skillFocus: predictSkill,
      microSkillId: predictMicroSkillId,
      missedOnly,
      missedIds: stats.missedQuestionIds,
    });
    const ranked = rankPredictQuestions(matched, {
      lessonIds: effectivePredictLessonIds,
      activeLessonId: activeLesson.id,
      missedIds: stats.missedQuestionIds,
      missedProgress: stats.missedProgress,
      seenIds: persistedSeenIds,
      passedIds: stats.passedQuestionIds,
      weakSkills,
      shuffleSeed,
    });
    if (!pinnedQuestionId) return ranked;
    const pinnedIdx = ranked.findIndex((q) => q.id === pinnedQuestionId);
    if (pinnedIdx > 0) {
      return [ranked[pinnedIdx], ...ranked.slice(0, pinnedIdx), ...ranked.slice(pinnedIdx + 1)];
    }
    if (pinnedIdx === -1) {
      const exact = allQuestions.find((q) => q.id === pinnedQuestionId);
      if (exact) return [exact, ...ranked];
    }
    return ranked;
  }, [
    allQuestions,
    effectivePredictLessonIds,
    predictDifficulty,
    predictSkill,
    predictMicroSkillId,
    missedOnly,
    stats.missedQuestionIds,
    stats.missedProgress,
    stats.passedQuestionIds,
    activeLesson.id,
    persistedSeenIds,
    weakSkills,
    shuffleSeed,
    pinnedQuestionId,
  ]);

  const prevActiveLessonIdRef = useRef<number>(activeLesson.id);
  useEffect(() => {
    if (prevActiveLessonIdRef.current === activeLesson.id) return;
    prevActiveLessonIdRef.current = activeLesson.id;
    setPredictMicroSkillId(undefined);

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
      setPredictMicroSkillId(undefined);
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
    const next = predictLessonIds.length === 1 && predictLessonIds[0] === id ? [] : [id];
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
    setPredictMicroSkillId(undefined);
    setFilterAdjustmentNote(null);
    setQuestionIndex(0);
    resetPredictInteraction();
  };

  const handleSelectMicroSkill = (nextKcId: string | undefined) => {
    const resolvedNext = predictMicroSkillId === nextKcId ? undefined : nextKcId;
    setPredictMicroSkillId(resolvedNext);
    if (resolvedNext) setPredictSkill('auto');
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
    setPredictMicroSkillId(undefined);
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

  const alignFiltersForGeneratedQuestion = (question: PredictQuestion) => {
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
  };

  return {
    predictLessonIds,
    multiSelectLessons,
    setMultiSelectLessons,
    predictDifficulty,
    predictSkill,
    predictMicroSkillId,
    missedOnly,
    setMissedOnly,
    filterAdjustmentNote,
    setFilterAdjustmentNote,
    questionIndex,
    setQuestionIndex,
    unlockedSet,
    effectivePredictLessonIds,
    predictTierOptions,
    predictSkillOptions,
    filteredQuestions,
    applyPredictLessonScope,
    handleTogglePredictLesson,
    handleChangeDifficulty,
    handleChangeSkill,
    handleSelectMicroSkill,
    handleToggleMissedOnly,
    handleClearPredictFilters,
    handleShufflePredict,
    alignFiltersForGeneratedQuestion,
  };
}
