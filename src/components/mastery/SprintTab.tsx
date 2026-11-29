import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Loader2,
  Lock,
  ShieldCheck,
  Sparkles,
  Timer,
} from 'lucide-react';
import { DIFFICULTY_META, SKILL_FOCUS_META } from '../../data/masteryBank';
import {
  buildCumulativeLessonRange,
  buildSprintDeck,
  computeAdaptiveProblemTarget,
  filterPredictQuestions,
  finalizeSprintRounds,
  getAvailableSkillsForScope,
  getAvailableTiersForScope,
  getRequiredSynthesisLessonBreadth,
  isSkillRelevantToLessons,
  recordCompletedSprint,
  recordMasteryOutcome,
  SYNTHESIS_GATE_MIN_SPRINT_PCT,
  SYNTHESIS_GATE_MIN_SPRINT_ROUNDS,
} from '../../utils/masteryEngine';
import { DarkSelect, type DarkSelectOption } from '../DarkSelect';
import { SprintRoundCard } from './SprintRoundCard';
import { SprintScorecard } from './SprintScorecard';
import {
  formatSkillLessonBadge,
  isEditableKeyboardTarget,
  SPRINT_PRESETS,
  type SprintPresetId,
} from './masteryShared';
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

interface SprintTabProps {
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

export const SprintTab = memo(function SprintTab({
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
}: SprintTabProps) {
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
  const [loadedSnippetId, setLoadedSnippetId] = useState<string | null>(null);
  const [isConstructingSprintRound, setIsConstructingSprintRound] = useState<boolean>(false);
  const [sprintConstructNote, setSprintConstructNote] = useState<string | null>(null);
  const [synthesisTargetUpTo, setSynthesisTargetUpTo] = useState<number | null>(null);
  const roundStartMsRef = useRef<number>(Date.now());
  const sprintStartMsRef = useRef<number>(Date.now());
  const loadFlashRef = useRef<number | null>(null);
  const lastSprintNavSeqRef = useRef<number>(0);

  const unlockedList = useMemo(
    () =>
      unlockedLessonIds && unlockedLessonIds.length > 0
        ? unlockedLessonIds
        : lessons.map((l) => l.id),
    [unlockedLessonIds, lessons]
  );
  const unlockedSet = useMemo(() => new Set(unlockedList), [unlockedList]);
  const frontierLessonId =
    maxUnlockedLessonId ?? unlockedList[unlockedList.length - 1] ?? activeLesson.id;

  const effectiveSprintLessonIds = useMemo(() => {
    const filtered = sprintLessonIds.filter((id) => unlockedSet.has(id));
    if (filtered.length > 0) return filtered;
    return unlockedList.length < lessons.length ? unlockedList : [];
  }, [sprintLessonIds, unlockedSet, unlockedList, lessons.length]);

  useEffect(() => {
    return () => {
      if (loadFlashRef.current) window.clearTimeout(loadFlashRef.current);
    };
  }, []);

  useEffect(() => {
    if (!navigationRequest || navigationRequest.subTab !== 'sprint') return;
    if (navigationRequest.seq === lastSprintNavSeqRef.current) return;
    lastSprintNavSeqRef.current = navigationRequest.seq;

    const targetRange =
      navigationRequest.synthesisUpToLessonId && navigationRequest.synthesisUpToLessonId >= 2
        ? buildCumulativeLessonRange(navigationRequest.synthesisUpToLessonId)
        : navigationRequest.lessonIds ?? [];
    const safeRange = targetRange.filter((id) => unlockedSet.has(id));
    setSprintLessonIds(safeRange);
    setSprintDifficulty('all');
    setSprintSkill(navigationRequest.skillFocus ?? 'auto');
    setSprintPresetId('quick');
    setSprintPhase('setup');
    setSynthesisTargetUpTo(
      navigationRequest.synthesisUpToLessonId && navigationRequest.synthesisUpToLessonId >= 2
        ? navigationRequest.synthesisUpToLessonId
        : null
    );
  }, [navigationRequest, unlockedSet]);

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
        // Only record rounds the learner actually attempted—never pollute seen/missed/bySkill with unread timed-out cards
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

  // Countdown tick during active sprint
  useEffect(() => {
    if (sprintPhase !== 'active') return;
    const timer = window.setInterval(() => {
      setSprintRemainingSec((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [sprintPhase]);

  // Auto-finalize when countdown reaches 0 (rescuing any already-selected active choice)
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

  const handleStartSprint = () => {
    const preset =
      SPRINT_PRESETS.find((p) => p.id === sprintPresetId) ?? SPRINT_PRESETS[0];
    const deck = buildSprintDeck(allQuestions, {
      lessonIds: effectiveSprintLessonIds,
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
  };

  const handleDrillMissedProperties = () => {
    if (sprintSummary && sprintSummary.missedQuestionIds.length > 0) {
      onReviewMissed();
    } else {
      onLaunchDeepDrill({
        lessonIds: unlockedList,
        difficulty: 'spec-deep-dive',
        skillFocus: 'compound-nesting',
      });
    }
  };

  const handleLoadIntoEditor = (code: string, title: string, id: string) => {
    onLoadPracticeCode(code, title);
    setLoadedSnippetId(id);
    if (loadFlashRef.current) window.clearTimeout(loadFlashRef.current);
    loadFlashRef.current = window.setTimeout(() => setLoadedSnippetId(null), 1100);
  };

  const sprintAvailableSkills = useMemo(
    () =>
      getAvailableSkillsForScope(allQuestions, {
        lessonIds: effectiveSprintLessonIds,
        difficulty: sprintDifficulty,
      }),
    [allQuestions, effectiveSprintLessonIds, sprintDifficulty]
  );

  const sprintTierOptions = useMemo<DarkSelectOption<DrillDifficulty | 'all'>[]>(() => {
    const tiers = getAvailableTiersForScope(allQuestions, {
      lessonIds: effectiveSprintLessonIds,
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
  }, [allQuestions, effectiveSprintLessonIds, sprintSkill]);

  const sprintSkillOptions = useMemo<DarkSelectOption<DrillSkillFocus>[]>(() => {
    const allCount = filterPredictQuestions(allQuestions, {
      lessonIds: effectiveSprintLessonIds,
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
    effectiveSprintLessonIds,
    lessons.length,
    sprintAvailableSkills,
    sprintDifficulty,
    sprintSkill,
  ]);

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

  const handleCalibrateSprintScope = () => {
    const safeLessons = adaptiveTarget.config.lessonIds.filter((id) => unlockedSet.has(id));
    setSprintLessonIds(safeLessons.length > 0 ? safeLessons : [activeLesson.id]);
    setSprintSkill(adaptiveTarget.config.skillFocus);
    setSprintDifficulty(adaptiveTarget.config.difficulty);
    setSynthesisTargetUpTo(null);
    setSprintConstructNote(`Scope updated → ${adaptiveTarget.rationale}`);
  };

  const handleConstructTailoredSprintRound = async () => {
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
  };

  const handleUpdateSprintLessons = (nextLessonIds: number[]) => {
    const safeNext = nextLessonIds.filter((id) => unlockedSet.has(id));
    setSprintLessonIds(safeNext);
    setSynthesisTargetUpTo(null);
    if (
      sprintSkill !== 'auto' &&
      !isSkillRelevantToLessons(sprintSkill, safeNext, allQuestions)
    ) {
      setSprintSkill('auto');
    }
  };

  const handleSelectCumulativeSynthesis = (upToLessonId: number) => {
    const range = buildCumulativeLessonRange(upToLessonId).filter((id) => unlockedSet.has(id));
    setSprintLessonIds(range);
    setSprintDifficulty('all');
    setSprintSkill('auto');
    setSprintPresetId('quick');
    setSynthesisTargetUpTo(upToLessonId);
  };

  const activeSprintQuestion =
    sprintPhase === 'active' ? sprintDeck[sprintRoundIdx] ?? null : null;

  // Keyboard shortcuts (1-4 select, Enter submit) during active Timed Sprint
  const shortcutsRef = useRef({
    isActive,
    sprintPhase,
    activeSprintQuestion,
    sprintSelectedChoice,
    handleSubmitSprintRound,
  });
  shortcutsRef.current = {
    isActive,
    sprintPhase,
    activeSprintQuestion,
    sprintSelectedChoice,
    handleSubmitSprintRound,
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const state = shortcutsRef.current;
      if (
        !state.isActive ||
        state.sprintPhase !== 'active' ||
        !state.activeSprintQuestion ||
        e.defaultPrevented ||
        e.metaKey ||
        e.ctrlKey ||
        e.altKey
      ) {
        return;
      }
      if (isEditableKeyboardTarget(e.target)) return;

      if (e.key >= '1' && e.key <= '4') {
        const choice = state.activeSprintQuestion.choices[Number(e.key) - 1];
        if (choice) {
          e.preventDefault();
          setSprintSelectedChoice(choice.id);
        }
        return;
      }

      if (e.key === 'Enter' && state.sprintSelectedChoice) {
        const el = e.target as HTMLElement | null;
        if (
          el &&
          (el.tagName === 'A' ||
            (el.tagName === 'BUTTON' && el.getAttribute('role') !== 'radio'))
        ) {
          return;
        }
        e.preventDefault();
        state.handleSubmitSprintRound();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <div className="space-y-3.5" hidden={!isActive}>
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

          {synthesisTargetUpTo && synthesisTargetUpTo >= 2 && (
            <div
              data-testid="sprint-synthesis-banner"
              className="p-2.5 rounded-[4px] bg-[#13151A] border border-[#E05A2B]/45 flex items-start gap-2 text-[11px] text-[#D7DCE5]"
            >
              <ShieldCheck
                className="w-3.5 h-3.5 text-[#E05A2B] shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <div className="space-y-0.5">
                <div className="font-mono font-semibold text-[#F5F7FA]">
                  Combined Lessons 1–{synthesisTargetUpTo} Synthesis Exam Mode
                </div>
                <div className="text-[#9CA3AF] leading-relaxed">
                  Score &gt;= {SYNTHESIS_GATE_MIN_SPRINT_PCT}% across &gt;={' '}
                  {SYNTHESIS_GATE_MIN_SPRINT_ROUNDS} rounds covering at least{' '}
                  {getRequiredSynthesisLessonBreadth(synthesisTargetUpTo)} lessons (including L
                  {synthesisTargetUpTo}) to satisfy Stage 3 Synthesis.
                </div>
              </div>
            </div>
          )}

          {/* Topic Scope */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="text-[11px] font-mono text-[#9CA3AF]">Topics Included</div>
              <div className="flex items-center gap-2 text-[11px]">
                <button
                  type="button"
                  onClick={() => handleUpdateSprintLessons([])}
                  className="text-[#E05A2B] hover:text-[#F07347] font-medium"
                >
                  {unlockedList.length < lessons.length
                    ? `All Unlocked (${unlockedList.length})`
                    : `All ${lessons.length}`}
                </button>
                {frontierLessonId >= 2 && (
                  <>
                    <span aria-hidden="true" className="text-[#525866]">
                      ·
                    </span>
                    <button
                      type="button"
                      onClick={() => handleSelectCumulativeSynthesis(frontierLessonId)}
                      className="text-emerald-300 hover:text-emerald-200 font-medium"
                    >
                      Combined L1–{frontierLessonId}
                    </button>
                  </>
                )}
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
                {unlockedList.length < lessons.length
                  ? `All Unlocked (${unlockedList.length})`
                  : `All ${lessons.length} Lessons`}
              </button>
              {lessons.map((l) => {
                const isLocked = !unlockedSet.has(l.id);
                const active = !isLocked && sprintLessonIds.includes(l.id);
                return (
                  <button
                    key={l.id}
                    type="button"
                    disabled={isLocked}
                    aria-pressed={active}
                    title={
                      isLocked
                        ? `Locked — prove mastery of Lesson ${l.id - 1} first`
                        : `${l.id}. ${l.shortLabel}`
                    }
                    onClick={() =>
                      !isLocked &&
                      handleUpdateSprintLessons(
                        sprintLessonIds.includes(l.id)
                          ? sprintLessonIds.filter((item) => item !== l.id)
                          : [...sprintLessonIds, l.id].sort((a, b) => a - b)
                      )
                    }
                    className={`px-2 py-1 text-[11px] font-medium rounded-[4px] border transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1 focus-visible:outline-2 focus-visible:outline-[#E05A2B] ${
                      isLocked
                        ? 'bg-[#111317] text-[#5B6270] border-[#20232C] opacity-65 cursor-not-allowed'
                        : active
                          ? 'bg-[#262932] text-white border-[#E05A2B]/60'
                          : 'bg-[#131518] text-[#9CA3AF] border-[#262B35] hover:text-[#ECEEF2]'
                    }`}
                  >
                    {isLocked && <Lock className="w-2.5 h-2.5 shrink-0" aria-hidden="true" />}
                    <span>
                      {l.id}. {l.shortLabel}
                    </span>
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

            {/* Adaptive Mastery Sprint Target & +1 Tailored Round Construction */}
            <div className="pt-2.5 border-t border-[#242832] space-y-2">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="text-[10px] font-mono uppercase tracking-wider text-[#E05A2B] flex items-center gap-1">
                    <Sparkles className="w-3 h-3 shrink-0" aria-hidden="true" />
                    <span>Adaptive Sprint Target</span>
                  </div>
                  <div className="text-[11px] text-[#D4D9E2] leading-snug">
                    {adaptiveTarget.rationale}
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={handleCalibrateSprintScope}
                    className="px-2 py-1 text-[11px] font-medium rounded-[4px] border bg-[#131518] text-[#C4C9D4] border-[#2C313D] hover:text-white whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#E05A2B]"
                  >
                    Calibrate Scope
                  </button>
                  {onGeneratePredictQuiz && onAddAiQuestion && (
                    <button
                      type="button"
                      disabled={isConstructingSprintRound}
                      onClick={() => void handleConstructTailoredSprintRound()}
                      className="px-2.5 py-1 text-[11px] font-semibold text-white bg-[#262932] hover:bg-[#313643] border border-[#E05A2B]/60 disabled:opacity-50 rounded-[4px] flex items-center gap-1 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#E05A2B]"
                    >
                      {isConstructingSprintRound ? (
                        <Loader2 className="w-3 h-3 animate-spin text-[#E05A2B]" />
                      ) : (
                        <Sparkles className="w-3 h-3 text-[#E05A2B]" aria-hidden="true" />
                      )}
                      <span>
                        {isConstructingSprintRound ? 'Constructing...' : '+1 Tailored Round'}
                      </span>
                    </button>
                  )}
                </div>
              </div>
              {sprintConstructNote && (
                <div className="text-[11px] font-mono text-emerald-300">
                  {sprintConstructNote}
                </div>
              )}
            </div>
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
        <SprintRoundCard
          question={activeSprintQuestion}
          roundIdx={sprintRoundIdx}
          totalRounds={sprintDeck.length}
          remainingSec={sprintRemainingSec}
          selectedChoiceId={sprintSelectedChoice}
          onSelectChoice={setSprintSelectedChoice}
          onSubmitRound={handleSubmitSprintRound}
          onEndSprint={() => setSprintPhase('setup')}
        />
      )}

      {sprintPhase === 'summary' && sprintSummary && (
        <SprintScorecard
          sprintSummary={sprintSummary}
          sprintRounds={sprintRounds}
          sprintDeck={sprintDeck}
          loadedSnippetId={loadedSnippetId}
          onLoadIntoEditor={handleLoadIntoEditor}
          onDrillMissedProperties={handleDrillMissedProperties}
          onNewSprint={() => setSprintPhase('setup')}
        />
      )}
    </div>
  );
});

