import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  buildCumulativeLessonRange,
  buildSprintDeck,
  computeAdaptiveProblemTarget,
  filterPredictQuestions,
  finalizeSprintRounds,
  isSkillRelevantToLessons,
  recordCompletedSprint,
  recordMasteryOutcome,
} from '../../utils/masteryEngine';
import {
  SPRINT_PRESETS,
  type SprintPresetId,
} from '../../components/mastery/masteryShared';
import { useMasteryScopeFilter } from './useMasteryScopeFilter';
import {
  useChoiceKeyboardShortcuts,
  useLoadedSnippetFlash,
} from './useInteractiveQuestionSession';
import type {
  DrillConfig,
  DrillDifficulty,
  DrillSkillFocus,
  LessonSpec,
  MasteryNavigationRequest,
  MasteryStats,
  PredictQuestion,
  SprintRoundResult,
  SprintSummary,
} from '../../types/workbench';

export interface UseSprintSessionOptions {
  isActive: boolean;
  activeLesson: LessonSpec;
  lessons: LessonSpec[];
  unlockedLessonIds?: number[];
  maxUnlockedLessonId?: number;
  completedLessons?: number[];
  errorCountsByLesson?: Record<number, Record<string, number>>;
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
  onLoadPracticeCode: (code: string, title: string) => void;
  onReviewMissed: () => void;
  onLaunchDeepDrill: (config: DrillConfig) => void;
  navigationRequest?: MasteryNavigationRequest | null;
}

export function useSprintSession({
  isActive,
  activeLesson,
  lessons,
  unlockedLessonIds,
  maxUnlockedLessonId,
  completedLessons = [],
  errorCountsByLesson = {},
  allQuestions,
  stats,
  onUpdateMasteryStats: setStats,
  onAddAiQuestion,
  onGeneratePredictQuiz,
  onLoadPracticeCode,
  onReviewMissed,
  onLaunchDeepDrill,
  navigationRequest,
}: UseSprintSessionOptions) {
  const [sprintPresetId, setSprintPresetId] = useState<SprintPresetId>('quick');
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
  const [isConstructingSprintRound, setIsConstructingSprintRound] = useState<boolean>(false);
  const [sprintConstructNote, setSprintConstructNote] = useState<string | null>(null);
  const [synthesisTargetUpTo, setSynthesisTargetUpTo] = useState<number | null>(null);

  const roundStartMsRef = useRef<number>(Date.now());
  const sprintStartMsRef = useRef<number>(Date.now());
  const lastSprintNavSeqRef = useRef<number>(0);

  const { loadedSnippetId, handleLoadIntoEditor } =
    useLoadedSnippetFlash(onLoadPracticeCode);

  const {
    unlockedList,
    unlockedSet,
    frontierLessonId,
    effectiveLessonIds: effectiveSprintLessonIds,
    tierOptions: sprintTierOptions,
    skillOptions: sprintSkillOptions,
  } = useMasteryScopeFilter({
    activeLessonId: activeLesson.id,
    lessons,
    unlockedLessonIds,
    maxUnlockedLessonId,
    selectedLessonIds: sprintLessonIds,
    selectedDifficulty: sprintDifficulty,
    selectedSkill: sprintSkill,
    allQuestions,
    allTiersLabel: 'Balanced Mix (All Tiers)',
    allTiersTriggerLabel: 'All Tiers',
    allTiersDescription: 'Mixes Standard, Edge Case, and Spec Deep-Dive rounds.',
  });

  const firstCourseLessonId = lessons[0]?.id ?? 1;

  useEffect(() => {
    if (!navigationRequest || navigationRequest.subTab !== 'sprint') return;
    if (navigationRequest.seq === lastSprintNavSeqRef.current) return;
    lastSprintNavSeqRef.current = navigationRequest.seq;

    const targetRange =
      navigationRequest.synthesisUpToLessonId &&
      navigationRequest.synthesisUpToLessonId >= firstCourseLessonId + 1
        ? buildCumulativeLessonRange(navigationRequest.synthesisUpToLessonId, firstCourseLessonId)
        : navigationRequest.lessonIds ?? [];
    const safeRange = targetRange.filter((id) => unlockedSet.has(id));
    setSprintLessonIds(safeRange);
    setSprintDifficulty('all');
    setSprintSkill(navigationRequest.skillFocus ?? 'auto');
    setSprintPresetId('quick');
    setSprintPhase('setup');
    setSynthesisTargetUpTo(
      navigationRequest.synthesisUpToLessonId &&
        navigationRequest.synthesisUpToLessonId >= firstCourseLessonId + 1
        ? navigationRequest.synthesisUpToLessonId
        : null
    );
  }, [firstCourseLessonId, navigationRequest, unlockedSet]);

  const finalizeSprint = useCallback(
    (
      completedRounds: SprintRoundResult[],
      remainingQuestions: PredictQuestion[],
      activeSelectedChoiceId?: string | null
    ) => {
      const elapsedSec = Math.min(
        sprintTotalDurationSec,
        Math.max(1, Math.round((Date.now() - sprintStartMsRef.current) / 1000))
      );
      const activeRoundElapsedSec = Math.max(
        1,
        Math.round((Date.now() - roundStartMsRef.current) / 1000)
      );
      const { allRounds, recordableRounds, summary } = finalizeSprintRounds({
        completedRounds,
        remainingQuestions,
        activeSelectedChoiceId,
        activeRoundElapsedSec,
        totalElapsedSec: elapsedSec,
      });

      const coveredLessonSet = new Set<number>();
      for (const r of recordableRounds) {
        const matchedQ = sprintDeck.find((q) => q.id === r.questionId);
        if (matchedQ) {
          for (const lid of matchedQ.lessons) {
            coveredLessonSet.add(lid);
          }
        }
      }
      const coveredLessons = [...coveredLessonSet].sort((a, b) => a - b);

      setSprintRounds(allRounds);
      setSprintSummary(summary);
      setSprintPhase('summary');
      setStats((prev) => {
        let next = prev;
        for (const r of recordableRounds) {
          next = recordMasteryOutcome(
            next,
            { id: r.questionId, skillFocus: r.skillFocus, difficulty: r.difficulty },
            r.correct,
            Date.now(),
            { modality: 'sprint' }
          );
        }
        return recordCompletedSprint(next, summary, {
          lessonIds: coveredLessons,
          source: 'sprint',
        });
      });
    },
    [sprintDeck, sprintTotalDurationSec, setStats]
  );

  useEffect(() => {
    if (sprintPhase !== 'active') return;
    const timer = window.setInterval(() => {
      setSprintRemainingSec((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [sprintPhase]);

  useEffect(() => {
    if (sprintPhase === 'active' && sprintRemainingSec === 0) {
      const remaining = sprintDeck.slice(sprintRoundIdx);
      finalizeSprint(sprintRounds, remaining, sprintSelectedChoice);
    }
  }, [
    sprintPhase,
    sprintRemainingSec,
    sprintDeck,
    sprintRoundIdx,
    sprintRounds,
    sprintSelectedChoice,
    finalizeSprint,
  ]);

  const handleStartSprint = useCallback(() => {
    const preset =
      SPRINT_PRESETS.find((p) => p.id === sprintPresetId) ?? SPRINT_PRESETS[0];
    const deck = buildSprintDeck(allQuestions, {
      lessonIds: effectiveSprintLessonIds,
      difficulty: sprintDifficulty,
      skillFocus: sprintSkill,
      missedIds: prioritizeMissed ? stats.missedQuestionIds : [],
      seenIds: stats.seenQuestionIds ?? [],
      proceduralSlots: Math.max(1, Math.floor(preset.count / 3)),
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
  }, [
    allQuestions,
    effectiveSprintLessonIds,
    prioritizeMissed,
    sprintDifficulty,
    sprintPresetId,
    sprintSkill,
    stats.missedQuestionIds,
    stats.seenQuestionIds,
  ]);

  const handleSubmitSprintRound = useCallback(() => {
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
      difficulty: currentQ.difficulty,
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
  }, [finalizeSprint, sprintDeck, sprintRoundIdx, sprintRounds, sprintSelectedChoice]);

  const handleDrillMissedProperties = useCallback(() => {
    if (sprintSummary && sprintSummary.missedQuestionIds.length > 0) {
      onReviewMissed();
    } else {
      onLaunchDeepDrill({
        lessonIds: unlockedList,
        difficulty: 'spec-deep-dive',
        skillFocus: 'compound-nesting',
      });
    }
  }, [onLaunchDeepDrill, onReviewMissed, sprintSummary, unlockedList]);

  const sprintExactPoolCount = useMemo(
    () =>
      filterPredictQuestions(allQuestions, {
        lessonIds: effectiveSprintLessonIds,
        difficulty: sprintDifficulty,
        skillFocus: sprintSkill,
      }).length,
    [allQuestions, effectiveSprintLessonIds, sprintDifficulty, sprintSkill]
  );

  const activeSprintPreset =
    SPRINT_PRESETS.find((p) => p.id === sprintPresetId) ?? SPRINT_PRESETS[0];

  const adaptiveTarget = useMemo(
    () =>
      computeAdaptiveProblemTarget({
        stats,
        activeLessonId: activeLesson.id,
        completedLessons,
        errorCountsByLesson,
        allQuestions,
        filterLessonIds: sprintLessonIds,
        filterSkill: sprintSkill,
        filterDifficulty: sprintDifficulty,
      }),
    [
      stats,
      activeLesson.id,
      completedLessons,
      errorCountsByLesson,
      allQuestions,
      sprintLessonIds,
      sprintSkill,
      sprintDifficulty,
    ]
  );

  const handleCalibrateSprintScope = useCallback(() => {
    const safeLessons = adaptiveTarget.config.lessonIds.filter((id) => unlockedSet.has(id));
    setSprintLessonIds(safeLessons.length > 0 ? safeLessons : [activeLesson.id]);
    setSprintSkill(adaptiveTarget.config.skillFocus);
    setSprintDifficulty(adaptiveTarget.config.difficulty);
    setSynthesisTargetUpTo(null);
    setSprintConstructNote(`Scope updated → ${adaptiveTarget.rationale}`);
  }, [activeLesson.id, adaptiveTarget, unlockedSet]);

  const handleConstructTailoredSprintRound = useCallback(async () => {
    if (!onGeneratePredictQuiz || !onAddAiQuestion || isConstructingSprintRound) return;
    setIsConstructingSprintRound(true);
    setSprintConstructNote(null);
    const previousTitles = allQuestions.map((q) => q.title).slice(0, 18);
    const safeLessons = adaptiveTarget.config.lessonIds.filter((id) => unlockedSet.has(id));
    const { question, error } = await onGeneratePredictQuiz(
      {
        ...adaptiveTarget.config,
        lessonIds: safeLessons.length > 0 ? safeLessons : [activeLesson.id],
      },
      previousTitles
    );
    setIsConstructingSprintRound(false);
    if (error) {
      setSprintConstructNote(error);
      return;
    }
    if (question) {
      onAddAiQuestion(question);
      setSprintConstructNote(`Added tailored AI round: "${question.title}"`);
    }
  }, [
    activeLesson.id,
    adaptiveTarget.config,
    allQuestions,
    isConstructingSprintRound,
    onAddAiQuestion,
    onGeneratePredictQuiz,
    unlockedSet,
  ]);

  const handleUpdateSprintLessons = useCallback(
    (nextLessonIds: number[]) => {
      const safeNext = nextLessonIds.filter((id) => unlockedSet.has(id));
      setSprintLessonIds(safeNext);
      setSynthesisTargetUpTo(null);
      if (
        sprintSkill !== 'auto' &&
        !isSkillRelevantToLessons(sprintSkill, safeNext, allQuestions)
      ) {
        setSprintSkill('auto');
      }
    },
    [allQuestions, sprintSkill, unlockedSet]
  );

  const handleSelectCumulativeSynthesis = useCallback(
    (upToLessonId: number) => {
      const range = buildCumulativeLessonRange(upToLessonId, firstCourseLessonId).filter((id) =>
        unlockedSet.has(id)
      );
      setSprintLessonIds(range);
      setSprintDifficulty('all');
      setSprintSkill('auto');
      setSprintPresetId('quick');
      setSynthesisTargetUpTo(upToLessonId);
    },
    [firstCourseLessonId, unlockedSet]
  );

  const activeSprintQuestion =
    sprintPhase === 'active' ? sprintDeck[sprintRoundIdx] ?? null : null;

  useChoiceKeyboardShortcuts({
    enabled: isActive && sprintPhase === 'active' && Boolean(activeSprintQuestion),
    choices: activeSprintQuestion?.choices ?? null,
    canSelectChoices: true,
    onSelectChoiceId: setSprintSelectedChoice,
    onPressEnter: (e) => {
      if (sprintSelectedChoice) {
        e.preventDefault();
        handleSubmitSprintRound();
      }
    },
  });

  return {
    sprintPresetId,
    setSprintPresetId,
    sprintLessonIds,
    sprintDifficulty,
    setSprintDifficulty,
    sprintSkill,
    setSprintSkill,
    prioritizeMissed,
    setPrioritizeMissed,
    sprintPhase,
    setSprintPhase,
    sprintDeck,
    sprintRoundIdx,
    sprintSelectedChoice,
    setSprintSelectedChoice,
    sprintRounds,
    sprintRemainingSec,
    sprintSummary,
    loadedSnippetId,
    isConstructingSprintRound,
    sprintConstructNote,
    synthesisTargetUpTo,
    unlockedList,
    unlockedSet,
    frontierLessonId,
    sprintTierOptions,
    sprintSkillOptions,
    sprintExactPoolCount,
    activeSprintPreset,
    adaptiveTarget,
    activeSprintQuestion,
    handleStartSprint,
    handleSubmitSprintRound,
    handleDrillMissedProperties,
    handleLoadIntoEditor,
    handleCalibrateSprintScope,
    handleConstructTailoredSprintRound,
    handleUpdateSprintLessons,
    handleSelectCumulativeSynthesis,
  };
}
