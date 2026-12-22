import { memo, useMemo } from 'react';
import {
  Loader2,
  Lock,
  ShieldCheck,
  Sparkles,
  Timer,
} from 'lucide-react';
import { MASTERY_PREDICT_BANK } from '../../data/masteryBank';
import {
  getRequiredSynthesisLessonBreadth,
  SYNTHESIS_GATE_MIN_SPRINT_PCT,
  SYNTHESIS_GATE_MIN_SPRINT_ROUNDS,
} from '../../utils/masteryEngine';
import { useMasteryPaneState } from '../../context/WorkbenchContext';
import { useSprintSession } from '../../hooks/mastery/useSprintSession';
import { DarkSelect } from '../DarkSelect';
import { SprintRoundCard } from './SprintRoundCard';
import { SprintScorecard } from './SprintScorecard';
import { SPRINT_PRESETS } from './masteryShared';
import type {
  DrillConfig,
  LessonSpec,
  MasteryNavigationRequest,
  MasteryStats,
  PredictQuestion,
} from '../../types/workbench';

export interface SprintTabProps {
  isActive: boolean;
  onReviewMissed: () => void;
  onLaunchDeepDrill: (config: DrillConfig) => void;
  activeLesson?: LessonSpec;
  lessons?: LessonSpec[];
  unlockedLessonIds?: number[];
  maxUnlockedLessonId?: number;
  completedLessons?: number[];
  errorCountsByLesson?: Record<number, Record<string, number>>;
  allQuestions?: PredictQuestion[];
  stats?: MasteryStats;
  onUpdateMasteryStats?: (
    updater: MasteryStats | ((prev: MasteryStats) => MasteryStats)
  ) => void;
  onAddAiQuestion?: (question: PredictQuestion) => void;
  onGeneratePredictQuiz?: (
    config: DrillConfig,
    previousTitles: string[]
  ) => Promise<{ question: PredictQuestion | null; error: string | null }>;
  onLoadPracticeCode?: (code: string, title: string) => void;
  navigationRequest?: MasteryNavigationRequest | null;
}

export const SprintTab = memo(function SprintTab(props: SprintTabProps) {
  const pane = useMasteryPaneState();
  const activeLesson = props.activeLesson ?? pane.activeLesson;
  const lessons = props.lessons ?? pane.lessons;
  const unlockedLessonIds = props.unlockedLessonIds ?? pane.gateSnapshot.unlockedLessonIds;
  const maxUnlockedLessonId =
    props.maxUnlockedLessonId ?? pane.gateSnapshot.maxUnlockedLessonId;
  const completedLessons = props.completedLessons ?? pane.completedLessons;
  const errorCountsByLesson = props.errorCountsByLesson ?? pane.errorCountsByLesson;
  const stats = props.stats ?? pane.masteryStats;
  const onUpdateMasteryStats = props.onUpdateMasteryStats ?? pane.onUpdateMasteryStats;
  const onAddAiQuestion = props.onAddAiQuestion ?? pane.onAddAiPredictQuestion;
  const onGeneratePredictQuiz = props.onGeneratePredictQuiz ?? pane.onGeneratePredictQuiz;
  const onLoadPracticeCode = props.onLoadPracticeCode ?? pane.onLoadPracticeCode;
  const navigationRequest =
    props.navigationRequest !== undefined ? props.navigationRequest : pane.navigationRequest;

  const fallbackAllQuestions = useMemo(
    () => [...pane.aiPredictQuestions, ...MASTERY_PREDICT_BANK],
    [pane.aiPredictQuestions]
  );
  const allQuestions = props.allQuestions ?? fallbackAllQuestions;

  const {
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
  } = useSprintSession({
    isActive: props.isActive,
    activeLesson,
    lessons,
    unlockedLessonIds,
    maxUnlockedLessonId,
    completedLessons,
    errorCountsByLesson,
    allQuestions,
    stats,
    onUpdateMasteryStats,
    onAddAiQuestion,
    onGeneratePredictQuiz,
    onLoadPracticeCode,
    onReviewMissed: props.onReviewMissed,
    onLaunchDeepDrill: props.onLaunchDeepDrill,
    navigationRequest,
  });

  return (
    <div className="space-y-3.5" hidden={!props.isActive}>
      {sprintPhase === 'setup' && (
        <div className="p-3.5 rounded-md bg-surface-elevated border border-subtle space-y-4">
          <div className="space-y-1">
            <h2 className="text-sm font-semibold text-ink-primary">
              Timed Mastery Sprint (Exam Mode)
            </h2>
            <p className="text-xs leading-relaxed text-ink-muted">
              Commit to each prediction under the clock. Hints and compiler explanations stay
              locked until your scorecard reveals every property you missed.
            </p>
          </div>

          {/* Sprint Length Presets */}
          <div className="space-y-1.5">
            <div className="text-[11px] font-mono text-ink-muted">Sprint Length</div>
            <div className="grid grid-cols-3 gap-1.5">
              {SPRINT_PRESETS.map((preset) => {
                const active = sprintPresetId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setSprintPresetId(preset.id)}
                    className={`px-2 py-2 text-xs font-medium rounded-[4px] border transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[var(--course-accent)] ${
                      active
                        ? 'bg-surface-interactive text-white border-[var(--course-accent)]/70'
                        : 'bg-surface-panel text-ink-muted border-subtle hover:text-ink-primary'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>

          {synthesisTargetUpTo && synthesisTargetUpTo >= (lessons[0]?.id ?? 1) + 1 && (
            <div
              data-testid="sprint-synthesis-banner"
              className="p-2.5 rounded-[4px] bg-surface-panel border border-[var(--course-accent)]/45 flex items-start gap-2 text-[11px] text-ink-secondary"
            >
              <ShieldCheck
                className="w-3.5 h-3.5 text-[var(--course-accent)] shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <div className="space-y-0.5">
                <div className="font-mono font-semibold text-ink-primary">
                  Combined Lessons 1–{synthesisTargetUpTo - (lessons[0]?.id ?? 1) + 1} Synthesis Exam Mode
                </div>
                <div className="text-ink-muted leading-relaxed">
                  Score &gt;= {SYNTHESIS_GATE_MIN_SPRINT_PCT}% across &gt;={' '}
                  {SYNTHESIS_GATE_MIN_SPRINT_ROUNDS} rounds covering at least{' '}
                  {getRequiredSynthesisLessonBreadth(synthesisTargetUpTo, lessons[0]?.id ?? 1)} lessons (including L
                  {synthesisTargetUpTo - (lessons[0]?.id ?? 1) + 1}) to satisfy Stage 3 Synthesis.
                </div>
              </div>
            </div>
          )}

          {/* Topic Scope */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="text-[11px] font-mono text-ink-muted">Topics Included</div>
              <div className="flex items-center gap-2 text-[11px]">
                <button
                  type="button"
                  onClick={() => handleUpdateSprintLessons([])}
                  className="text-[var(--course-accent)] hover:brightness-110 font-medium"
                >
                  {unlockedList.length < lessons.length
                    ? `All Unlocked (${unlockedList.length})`
                    : `All ${lessons.length}`}
                </button>
                {frontierLessonId >= (lessons[0]?.id ?? 1) + 1 && (
                  <>
                    <span aria-hidden="true" className="text-ink-muted">
                      ·
                    </span>
                    <button
                      type="button"
                      onClick={() => handleSelectCumulativeSynthesis(frontierLessonId)}
                      className="text-emerald-300 hover:text-emerald-200 font-medium"
                    >
                      Combined L1–{frontierLessonId - (lessons[0]?.id ?? 1) + 1}
                    </button>
                  </>
                )}
                <span aria-hidden="true" className="text-ink-muted">
                  ·
                </span>
                <button
                  type="button"
                  onClick={() => handleUpdateSprintLessons([activeLesson.id])}
                  className="text-ink-muted hover:text-ink-primary font-medium"
                >
                  L{activeLesson.id - (lessons[0]?.id ?? 1) + 1} only
                </button>
              </div>
            </div>
            <div className="flex items-center gap-1 flex-wrap">
              <button
                type="button"
                aria-pressed={sprintLessonIds.length === 0}
                onClick={() => handleUpdateSprintLessons([])}
                className={`px-2 py-1 text-[11px] font-medium rounded-[4px] border transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[var(--course-accent)] ${
                  sprintLessonIds.length === 0
                    ? 'bg-surface-interactive text-white border-[var(--course-accent)]/60'
                    : 'bg-surface-panel text-ink-muted border-subtle hover:text-ink-primary'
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
                    className={`px-2 py-1 text-[11px] font-medium rounded-[4px] border transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1 focus-visible:outline-2 focus-visible:outline-[var(--course-accent)] ${
                      isLocked
                        ? 'bg-surface-canvas text-ink-muted border-subtle opacity-65 cursor-not-allowed'
                        : active
                          ? 'bg-surface-interactive text-white border-[var(--course-accent)]/60'
                          : 'bg-surface-panel text-ink-muted border-subtle hover:text-ink-primary'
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
                <span className="block text-[11px] font-mono text-ink-muted">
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
                <span className="block text-[11px] font-mono text-ink-muted">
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

            <div className="text-[11px] font-mono tabular-nums text-[var(--text-muted)]">
              Deck preview:{' '}
              <span className="text-ink-primary">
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

            <label className="flex items-center gap-2 text-xs text-ink-secondary cursor-pointer select-none">
              <input
                type="checkbox"
                checked={prioritizeMissed}
                onChange={(e) => setPrioritizeMissed(e.target.checked)}
                className="accent-[var(--course-accent)] rounded"
              />
              <span>
                Prioritize previously missed properties ({stats.missedQuestionIds.length})
              </span>
            </label>

            {/* Adaptive Mastery Sprint Target & +1 Tailored Round Construction */}
            <div className="pt-2.5 border-t border-subtle space-y-2">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="text-[11px] font-mono uppercase tracking-wider text-[var(--course-accent)] flex items-center gap-1">
                    <Sparkles className="w-3 h-3 shrink-0" aria-hidden="true" />
                    <span>Adaptive Sprint Target</span>
                  </div>
                  <div className="text-[11px] text-ink-secondary leading-snug">
                    {adaptiveTarget.rationale}
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={handleCalibrateSprintScope}
                    className="px-2 py-1 text-[11px] font-medium rounded-[4px] border bg-surface-panel text-ink-secondary border-strong hover:text-white whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[var(--course-accent)]"
                  >
                    Calibrate Scope
                  </button>
                  <button
                    type="button"
                    disabled={isConstructingSprintRound}
                    onClick={() => void handleConstructTailoredSprintRound()}
                    className="px-2.5 py-1 text-[11px] font-semibold text-ink-primary bg-surface-overlay hover:bg-surface-interactive border border-[var(--course-accent)]/60 disabled:opacity-50 rounded-[4px] flex items-center gap-1 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[var(--course-accent)]"
                  >
                    {isConstructingSprintRound ? (
                      <Loader2 className="w-3 h-3 animate-spin text-[var(--course-accent)]" />
                    ) : (
                      <Sparkles className="w-3 h-3 text-[var(--course-accent)]" aria-hidden="true" />
                    )}
                    <span>
                      {isConstructingSprintRound ? 'Constructing...' : '+1 Tailored Round'}
                    </span>
                  </button>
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
            className="tactile-primary w-full px-3.5 py-2.5 text-xs font-semibold text-white bg-[var(--course-accent)] hover:brightness-110 rounded-[4px] flex items-center justify-center gap-2 focus-visible:outline-2 focus-visible:outline-[var(--course-accent)]"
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
