import { memo, useMemo } from 'react';
import { Loader2, Sparkles } from 'lucide-react';
import { MASTERY_PREDICT_BANK } from '../../data/masteryBank';
import { useMasteryPaneState } from '../../context/WorkbenchContext';
import { usePredictSession } from '../../hooks/mastery/usePredictSession';
import type { PredictTargetQuestionRequest } from '../../hooks/mastery/usePredictFilters';
import { PredictFilterBar } from './PredictFilterBar';
import { PredictQuestionCard } from './PredictQuestionCard';
import type {
  DrillConfig,
  LessonSpec,
  MasteryNavigationRequest,
  MasteryStats,
  PredictQuestion,
} from '../../types/workbench';

export interface PredictTabProps {
  isActive: boolean;
  reviewMissedToken: number;
  activeLesson?: LessonSpec;
  lessons?: LessonSpec[];
  unlockedLessonIds?: number[];
  completedLessons?: number[];
  errorCountsByLesson?: Record<number, Record<string, number>>;
  allQuestions?: PredictQuestion[];
  stats?: MasteryStats;
  onUpdateMasteryStats?: (
    updater: MasteryStats | ((prev: MasteryStats) => MasteryStats)
  ) => void;
  onAddAiQuestion?: (question: PredictQuestion) => void;
  onLoadPracticeCode?: (code: string, title: string) => void;
  onGeneratePredictQuiz?: (
    config: DrillConfig,
    previousTitles: string[]
  ) => Promise<{ question: PredictQuestion | null; error: string | null }>;
  navigationRequest?: MasteryNavigationRequest | null;
  targetQuestion?: PredictTargetQuestionRequest | null;
}

export const PredictTab = memo(function PredictTab(props: PredictTabProps) {
  const pane = useMasteryPaneState();
  const activeLesson = props.activeLesson ?? pane.activeLesson;
  const lessons = props.lessons ?? pane.lessons;
  const unlockedLessonIds = props.unlockedLessonIds ?? pane.gateSnapshot.unlockedLessonIds;
  const completedLessons = props.completedLessons ?? pane.completedLessons;
  const errorCountsByLesson = props.errorCountsByLesson ?? pane.errorCountsByLesson;
  const stats = props.stats ?? pane.masteryStats;
  const onUpdateMasteryStats = props.onUpdateMasteryStats ?? pane.onUpdateMasteryStats;
  const onAddAiQuestion = props.onAddAiQuestion ?? pane.onAddAiPredictQuestion;
  const onLoadPracticeCode = props.onLoadPracticeCode ?? pane.onLoadPracticeCode;
  const onGeneratePredictQuiz = props.onGeneratePredictQuiz ?? pane.onGeneratePredictQuiz;
  const navigationRequest =
    props.navigationRequest !== undefined ? props.navigationRequest : pane.navigationRequest;

  const fallbackAllQuestions = useMemo(
    () => [...pane.aiPredictQuestions, ...MASTERY_PREDICT_BANK],
    [pane.aiPredictQuestions]
  );
  const allQuestions = props.allQuestions ?? fallbackAllQuestions;

  const session = usePredictSession({
    isActive: props.isActive,
    activeLesson,
    lessons,
    unlockedLessonIds,
    completedLessons,
    errorCountsByLesson,
    allQuestions,
    stats,
    onUpdateMasteryStats,
    onAddAiQuestion,
    onLoadPracticeCode,
    onGeneratePredictQuiz,
    reviewMissedToken: props.reviewMissedToken,
    navigationRequest,
    targetQuestion: props.targetQuestion,
  });

  return (
    <div className="space-y-3.5" hidden={!props.isActive}>
      <PredictFilterBar
        lessons={lessons}
        activeLessonId={activeLesson.id}
        unlockedLessonIds={unlockedLessonIds}
        filteredCount={session.filteredQuestions.length}
        predictLessonIds={session.predictLessonIds}
        multiSelectLessons={session.multiSelectLessons}
        predictDifficulty={session.predictDifficulty}
        predictSkill={session.predictSkill}
        predictMicroSkillId={session.predictMicroSkillId}
        missedOnly={session.missedOnly}
        missedCount={stats.missedQuestionIds.length}
        filterAdjustmentNote={session.filterAdjustmentNote}
        predictTierOptions={session.predictTierOptions}
        predictSkillOptions={session.predictSkillOptions}
        adaptiveRationale={session.adaptiveTarget.rationale}
        isBackgroundConstructing={session.isBackgroundConstructing}
        autoTailorEnabled={session.autoTailorEnabled}
        isGeneratingQuiz={session.isGeneratingQuiz}
        onToggleMultiSelect={() => session.setMultiSelectLessons((prev) => !prev)}
        onShuffle={session.handleShufflePredict}
        onSelectAllLessons={() => session.applyPredictLessonScope([])}
        onToggleLesson={session.handleTogglePredictLesson}
        onChangeDifficulty={session.handleChangeDifficulty}
        onChangeSkill={session.handleChangeSkill}
        onSelectMicroSkill={session.handleSelectMicroSkill}
        onToggleMissedOnly={session.handleToggleMissedOnly}
        onDismissNote={() => session.setFilterAdjustmentNote(null)}
        onToggleAutoTailor={session.handleToggleAutoTailor}
        onConstructTailored={() => void session.handleGenerateAiQuiz()}
        onGenerateProcedural={session.handleGenerateProceduralQuestion}
      />

      {session.quizGenError && (
        <div
          role="alert"
          className="p-3 rounded-md bg-red-500/10 border border-red-500/30 text-xs text-red-200"
        >
          {session.quizGenError}
        </div>
      )}

      {!session.displayedQuestion ? (
        <div className="p-4 rounded-md bg-surface-elevated border border-subtle space-y-3 text-xs text-ink-secondary">
          <p>No saved prediction problems match that exact filter combination yet.</p>
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              disabled={session.isGeneratingQuiz}
              onClick={() => void session.handleGenerateAiQuiz()}
              className="tactile-primary px-3 py-1.5 text-xs font-semibold text-white bg-[var(--course-accent)] hover:brightness-110 disabled:opacity-50 rounded-[4px] flex items-center gap-1.5 focus-visible:outline-2 focus-visible:outline-[var(--course-accent)]"
            >
              {session.isGeneratingQuiz ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>
                {session.isGeneratingQuiz ? 'Constructing...' : 'Construct Tailored Problem'}
              </span>
            </button>
            <button
              type="button"
              onClick={session.handleClearPredictFilters}
              className="px-3 py-1.5 text-xs font-medium text-ink-primary bg-surface-overlay hover:bg-surface-interactive border border-strong rounded-[4px] focus-visible:outline-2 focus-visible:outline-[var(--course-accent)]"
            >
              Reset Filters
            </button>
          </div>
        </div>
      ) : (
        <PredictQuestionCard
          question={session.displayedQuestion}
          stats={stats}
          filteredCount={session.filteredQuestions.length}
          safeIndex={session.safeIndex}
          hasLockedQuestion={Boolean(session.lockedQuestion)}
          selectedChoiceId={session.selectedChoiceId}
          lockedResult={session.lockedResult}
          isVerifyingRustc={session.isVerifyingRustc}
          rustcProof={session.rustcProof}
          rustcProofError={session.rustcProofError}
          isGeneratingQuiz={session.isGeneratingQuiz}
          loadedSnippetId={session.loadedSnippetId}
          onSelectChoice={session.setSelectedChoiceId}
          onPrevQuestion={session.handlePrevQuestion}
          onNextQuestion={session.handleNextQuestion}
          onLockPrediction={session.handleLockPrediction}
          onGenerateAiQuiz={() => void session.handleGenerateAiQuiz()}
          onVerifyWithRustc={() => void session.handleVerifyWithRustc()}
          onLoadIntoEditor={session.handleLoadIntoEditor}
        />
      )}
    </div>
  );
});
