import { memo } from 'react';
import { Loader2, Sparkles } from 'lucide-react';
import { PredictFilterBar } from './PredictFilterBar';
import { PredictQuestionCard } from './PredictQuestionCard';
import { usePredictSession } from './usePredictSession';
import type {
  DrillConfig,
  LessonSpec,
  MasteryNavigationRequest,
  MasteryStats,
  PredictQuestion,
} from '../../types/workbench';

interface PredictTabProps {
  isActive: boolean;
  activeLesson: LessonSpec;
  lessons: LessonSpec[];
  unlockedLessonIds?: number[];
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

export const PredictTab = memo(function PredictTab({
  isActive,
  activeLesson,
  lessons,
  unlockedLessonIds,
  completedLessons = [],
  errorCountsByLesson = {},
  allQuestions,
  stats,
  onUpdateMasteryStats,
  onAddAiQuestion,
  onLoadPracticeCode,
  onGeneratePredictQuiz,
  reviewMissedToken,
  navigationRequest,
}: PredictTabProps) {
  const session = usePredictSession({
    isActive,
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
    reviewMissedToken,
    navigationRequest,
  });

  return (
    <div className="space-y-3.5" hidden={!isActive}>
      <PredictFilterBar
        lessons={lessons}
        unlockedLessonIds={unlockedLessonIds}
        filteredCount={session.filteredQuestions.length}
        predictLessonIds={session.predictLessonIds}
        multiSelectLessons={session.multiSelectLessons}
        predictDifficulty={session.predictDifficulty}
        predictSkill={session.predictSkill}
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
        onToggleMissedOnly={session.handleToggleMissedOnly}
        onDismissNote={() => session.setFilterAdjustmentNote(null)}
        onToggleAutoTailor={session.handleToggleAutoTailor}
        onConstructTailored={() => void session.handleGenerateAiQuiz()}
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
        <div className="p-4 rounded-md bg-[#1A1C22] border border-[#282C35] space-y-3 text-xs text-[#B4BAC6]">
          <p>No saved prediction problems match that exact filter combination yet.</p>
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              disabled={session.isGeneratingQuiz}
              onClick={() => void session.handleGenerateAiQuiz()}
              className="tactile-primary px-3 py-1.5 text-xs font-semibold text-white bg-[#E05A2B] hover:bg-[#EB6A3D] disabled:opacity-50 rounded-[4px] flex items-center gap-1.5 focus-visible:outline-2 focus-visible:outline-[#F38C63]"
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
              className="px-3 py-1.5 text-xs font-medium text-white bg-[#262932] hover:bg-[#313643] border border-[#363B47] rounded-[4px] focus-visible:outline-2 focus-visible:outline-[#E05A2B]"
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
