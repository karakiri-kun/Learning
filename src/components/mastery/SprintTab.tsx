import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Loader2,
  RotateCcw,
  Sparkles,
  Timer,
  XCircle,
} from 'lucide-react';
import { DIFFICULTY_META, SKILL_FOCUS_META } from '../../data/masteryBank';
import {
  buildSprintDeck,
  computeAdaptiveProblemTarget,
  filterPredictQuestions,
  finalizeSprintRounds,
  formatCountdown,
  getAvailableSkillsForScope,
  getAvailableTiersForScope,
  isSkillRelevantToLessons,
  recordCompletedSprint,
  recordMasteryOutcome,
} from '../../utils/masteryEngine';
import { formatRustCode } from '../../utils/rustFormatter';
import { DarkSelect, type DarkSelectOption } from '../DarkSelect';
import { InlineFormattedText } from '../InlineFormattedText';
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
  MasteryStats,
  PredictQuestion,
  SprintRoundResult,
  SprintSummary,
} from '../../types/workbench';

interface SprintTabProps {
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
  onAddAiQuestion?: (question: PredictQuestion) => void;
  onGeneratePredictQuiz?: (
    config: DrillConfig,
    previousTitles: string[]
  ) => Promise<{ question: PredictQuestion | null; error: string | null }>;
  onLoadPracticeCode: (code: string, title: string) => void;
  onReviewMissed: () => void;
  onLaunchDeepDrill: (config: DrillConfig) => void;
}

export const SprintTab = memo(function SprintTab({
  isActive,
  activeLesson,
  lessons,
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
  const roundStartMsRef = useRef<number>(Date.now());
  const sprintStartMsRef = useRef<number>(Date.now());
  const loadFlashRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (loadFlashRef.current) window.clearTimeout(loadFlashRef.current);
    };
  }, []);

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
        return recordCompletedSprint(next, summary);
      });
    },
    [sprintTotalDurationSec, setStats]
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
        lessonIds: lessons.map((l) => l.id),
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
    setSprintLessonIds(adaptiveTarget.config.lessonIds);
    setSprintSkill(adaptiveTarget.config.skillFocus);
    setSprintDifficulty(adaptiveTarget.config.difficulty);
    setSprintConstructNote(`Scope updated → ${adaptiveTarget.rationale}`);
  };

  const handleConstructTailoredSprintRound = async () => {
    if (!onGeneratePredictQuiz || !onAddAiQuestion || isConstructingSprintRound) return;
    setIsConstructingSprintRound(true);
    setSprintConstructNote(null);
    const previousTitles = allQuestions.map((q) => q.title).slice(0, 18);
    const { question, error } = await onGeneratePredictQuiz(
      adaptiveTarget.config,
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
    setSprintLessonIds(nextLessonIds);
    if (
      sprintSkill !== 'auto' &&
      !isSkillRelevantToLessons(sprintSkill, nextLessonIds, allQuestions)
    ) {
      setSprintSkill('auto');
    }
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

          <h2 className="text-[14px] @2xl:text-[16px] font-semibold text-[#F5F7FA] leading-snug">
            <InlineFormattedText text={activeSprintQuestion.title} />
          </h2>

          <div className="grid grid-cols-1 @3xl:grid-cols-[minmax(0,1.08fr)_minmax(0,1fr)] gap-3.5 @3xl:gap-5 items-start">
            <div className="space-y-3 min-w-0">
              <pre className="p-3.5 @2xl:p-4 rounded bg-[#111214] border border-[#24272E] font-mono text-xs @2xl:text-[13px] leading-relaxed text-[#E2E6EE] whitespace-pre-wrap break-words [overflow-wrap:anywhere] overflow-x-hidden">
                {formatRustCode(activeSprintQuestion.code)}
              </pre>

              <p className="text-xs @2xl:text-[13px] leading-relaxed font-medium text-[#D4D9E2]">
                <InlineFormattedText text={activeSprintQuestion.prompt} />
              </p>
            </div>

            <div className="space-y-3 min-w-0">
              <div role="radiogroup" aria-label="Sprint choices" className="space-y-2">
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
                      className={`w-full text-left px-3 py-2.5 rounded-[4px] border text-xs @2xl:text-[13px] leading-relaxed transition-colors flex items-start gap-2.5 focus-visible:outline-2 focus-visible:outline-[#E05A2B] ${
                        isSelected
                          ? 'bg-[#20242D] border-[#E05A2B]/70 text-white'
                          : 'bg-[#131518] border-[#262B35] text-[#CFD4DF] hover:border-[#3A404F]'
                      }`}
                    >
                      <span className="font-mono text-[11px] font-semibold mt-0.5 shrink-0 text-[#E05A2B]">
                        {letter}.
                      </span>
                      <span className="flex-1 min-w-0">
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
            </div>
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
                        ({prop.specRefs.join(', ')}
                        {prop.timedOut ? ' · Timed out' : ''})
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
                {sprintSummary.missedQuestionIds.length > 0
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
  );
});
