import { memo, useState } from 'react';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Circle,
  Compass,
  Lock,
} from 'lucide-react';
import {
  buildTaskConceptualNudge,
  type NextBestAction,
} from '../../utils/learningCompass';
import type { LessonSpec, MasteryStats, MiniTask } from '../../types/workbench';

interface LessonGuideTabProps {
  lesson: LessonSpec;
  completedTaskIds: string[];
  staleTaskIds?: string[];
  activeTaskId: string | null;
  taskAttemptsById: Record<string, number>;
  syntaxHintUsedTaskIds: string[];
  masteryStats: MasteryStats;
  justLoadedKey: string | null;
  nextLessonLabel: string | null;
  nextBestAction?: NextBestAction | null;
  onExecuteNextBestAction?: (action: NextBestAction) => void;
  onLoadStarterClick: () => void;
  onLoadTaskClick: (task: MiniTask) => void;
  onPrefetchCode?: (code: string) => void;
  onToggleTaskComplete: (taskId: string) => void;
  onSyntaxHintRevealed?: (taskId: string) => void;
  onOpenFullGlossary: () => void;
  onVerifyLessonMastery?: () => void;
  onNextLesson: () => void;
}

export const LessonGuideTab = memo(function LessonGuideTab({
  lesson,
  completedTaskIds,
  staleTaskIds = [],
  activeTaskId,
  taskAttemptsById,
  syntaxHintUsedTaskIds,
  masteryStats,
  justLoadedKey,
  nextLessonLabel,
  nextBestAction,
  onExecuteNextBestAction,
  onLoadStarterClick,
  onLoadTaskClick,
  onPrefetchCode,
  onToggleTaskComplete,
  onSyntaxHintRevealed,
  onOpenFullGlossary,
  onVerifyLessonMastery,
  onNextLesson,
}: LessonGuideTabProps) {
  const [selectedPieceIndex, setSelectedPieceIndex] = useState<number>(0);
  const [showInlineTerms, setShowInlineTerms] = useState<boolean>(false);
  const [hintStageByTaskId, setHintStageByTaskId] = useState<Record<string, 0 | 1 | 2>>({});

  const safePieceIndex =
    selectedPieceIndex < lesson.syntaxBreakdown.length ? selectedPieceIndex : 0;

  const completedInLesson = lesson.miniTasks.filter((t) =>
    completedTaskIds.includes(t.id)
  ).length;
  const staleInLessonCount = lesson.miniTasks.filter((t) =>
    staleTaskIds.includes(t.id)
  ).length;

  const toggleNudge = (taskId: string) => {
    const alreadyRevealedSyntax = syntaxHintUsedTaskIds.includes(taskId);
    setHintStageByTaskId((prev) => ({
      ...prev,
      [taskId]: (prev[taskId] ?? 0) === 0 ? (alreadyRevealedSyntax ? 2 : 1) : 0,
    }));
  };

  const revealSyntaxHint = (taskId: string) => {
    setHintStageByTaskId((prev) => ({ ...prev, [taskId]: 2 }));
    onSyntaxHintRevealed?.(taskId);
  };

  return (
    <>
      {/* Unified "Next Best Action" Learning Compass */}
      {nextBestAction && onExecuteNextBestAction && (
        <section
          aria-label="Recommended next step"
          className="px-3 py-2.5 rounded-md bg-[#1A1D24] border border-[#2C313E] border-l-2 border-l-[#E05A2B] flex items-center justify-between gap-2.5"
        >
          <div className="min-w-0 space-y-0.5">
            <div className="flex items-center gap-1.5 text-[11px] font-mono text-[#E05A2B]">
              <Compass className="w-3 h-3 shrink-0" aria-hidden="true" />
              <span className="truncate font-semibold text-[#F3F4F6]">
                {nextBestAction.label}
              </span>
            </div>
            <p className="text-[11px] leading-snug text-[#9CA3AF] truncate">
              {nextBestAction.detail}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onExecuteNextBestAction(nextBestAction)}
            className="tactile-surface px-2.5 py-1 text-[11px] font-semibold text-[#F3F4F6] bg-[#252932] hover:bg-[#303542] border border-[#363B47] rounded-[4px] whitespace-nowrap shrink-0 flex items-center gap-1 focus-visible:outline-2 focus-visible:outline-[#E05A2B]"
          >
            <span>{nextBestAction.ctaLabel}</span>
            <ArrowRight className="w-3 h-3 text-[#E05A2B]" aria-hidden="true" />
          </button>
        </section>
      )}

      {/* Stage 1: Plain-English Analogy */}
      <section
        aria-labelledby="plain-idea-heading"
        className="p-3.5 rounded-md bg-[#1B1E25] border border-[#2A2E38] space-y-1.5"
      >
        <div className="text-[11px] font-mono text-[#E05A2B]">
          01. The Big Idea (Plain English)
        </div>
        <h2 id="plain-idea-heading" className="sr-only">
          Plain English Analogy
        </h2>
        <p className="text-[13px] leading-relaxed text-[#D4D9E2]">
          {lesson.everydayAnalogy}
        </p>
      </section>

      {/* Stage 2: Interactive Line-by-Line Syntax Decoder */}
      <section aria-labelledby="syntax-decoder-heading" className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h2
            id="syntax-decoder-heading"
            className="text-sm font-semibold text-[#ECEEF2]"
          >
            02. {lesson.syntaxBreakdownTitle}
          </h2>
          <button
            type="button"
            onClick={onLoadStarterClick}
            onPointerEnter={() => onPrefetchCode?.(lesson.starterCode)}
            onFocus={() => onPrefetchCode?.(lesson.starterCode)}
            className={`text-xs font-medium whitespace-nowrap shrink-0 flex items-center gap-1 ${
              justLoadedKey === 'starter'
                ? 'text-emerald-400'
                : 'text-[#E05A2B] hover:text-[#F07347]'
            }`}
          >
            {justLoadedKey === 'starter' && <Check className="w-3.5 h-3.5" aria-hidden="true" />}
            <span>{justLoadedKey === 'starter' ? 'Loaded' : 'Load Full Example'}</span>
          </button>
        </div>
        <p className="text-xs text-[#9CA3AF]">
          Click any Rust piece below to see what every symbol means in plain English:
        </p>

        <div className="flex flex-col gap-1.5">
          {lesson.syntaxBreakdown.map((piece, idx) => {
            const isSelected = idx === safePieceIndex;
            return (
              <button
                key={piece.code}
                type="button"
                aria-expanded={isSelected}
                onClick={() => setSelectedPieceIndex(idx)}
                className={`w-full text-left px-3 py-2 rounded-[4px] border transition-colors focus-visible:outline-2 focus-visible:outline-[#E05A2B] ${
                  isSelected
                    ? 'bg-[#20242D] border-[#E05A2B]/60 text-white'
                    : 'bg-[#131518] border-[#252932] text-[#C4C9D4] hover:border-[#343A46]'
                }`}
              >
                <div className="flex items-start justify-between gap-2 min-w-0">
                  <code className="font-mono text-xs text-[#7DD3FC] break-words [overflow-wrap:anywhere] min-w-0">
                    {piece.code}
                  </code>
                  <span className="text-[11px] text-[#9CA3AF] shrink-0">
                    {piece.label}
                  </span>
                </div>
                {isSelected && (
                  <p className="mt-2 pt-2 border-t border-[#2B303C] text-[12.5px] leading-relaxed text-[#D2D7E0]">
                    {piece.meaning}
                  </p>
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* Stage 3: Key Terms in This Lesson (Inline Expandable + Link to Full Glossary) */}
      <section
        aria-labelledby="inline-terms-heading"
        className="rounded-md bg-[#1A1C22] border border-[#282C35] overflow-hidden"
      >
        <button
          type="button"
          aria-expanded={showInlineTerms}
          onClick={() => setShowInlineTerms((prev) => !prev)}
          className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left hover:bg-[#20232B] transition-colors focus-visible:outline-2 focus-visible:outline-[#E05A2B]"
        >
          <div>
            <h2
              id="inline-terms-heading"
              className="text-xs font-semibold text-[#ECEEF2]"
            >
              03. New Terms Explained ({lesson.glossaryTerms.length})
            </h2>
            <p className="text-[11px] text-[#9CA3AF] mt-0.5">
              Unfamiliar word? Click to unpack plain-English definitions.
            </p>
          </div>
          {showInlineTerms ? (
            <ChevronUp className="w-4 h-4 text-[#9CA3AF] shrink-0" aria-hidden="true" />
          ) : (
            <ChevronDown className="w-4 h-4 text-[#9CA3AF] shrink-0" aria-hidden="true" />
          )}
        </button>

        {showInlineTerms && (
          <div className="px-3.5 pb-3.5 pt-1 border-t border-[#252932] space-y-2.5">
            {lesson.glossaryTerms.map((item) => (
              <div key={item.term} className="space-y-0.5">
                <div className="text-xs font-semibold text-[#F3F4F6]">
                  {item.term}
                </div>
                <p className="text-xs leading-relaxed text-[#B8BECB]">
                  {item.plainEnglish}
                </p>
              </div>
            ))}
            <button
              type="button"
              onClick={onOpenFullGlossary}
              className="text-xs font-medium text-[#E05A2B] hover:text-[#F07347] transition-colors pt-1"
            >
              Open Full Beginner Glossary (including rustc, stdout, let, mut) →
            </button>
          </div>
        )}
      </section>

      {/* Stage 4: Progressive Guided Step-by-Step Mini Tasks */}
      <section aria-labelledby="mini-tasks-heading" className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2
            id="mini-tasks-heading"
            className="text-sm font-semibold text-[#ECEEF2]"
          >
            04. Progressive Practice Tasks
          </h2>
          <span className="text-xs font-mono tabular-nums text-[#8B92A0] flex items-center gap-1.5">
            <span>
              {completedInLesson}/{lesson.miniTasks.length} done
            </span>
            {staleInLessonCount > 0 && (
              <span className="text-amber-300">
                · {staleInLessonCount} needs v3 rustc pass
              </span>
            )}
          </span>
        </div>

        <div className="space-y-3">
          {lesson.miniTasks.map((task) => {
            const isStale = staleTaskIds.includes(task.id);
            const isDone = !isStale && completedTaskIds.includes(task.id);
            const isLoaded = activeTaskId === task.id;
            const hintStage = hintStageByTaskId[task.id] ?? 0;
            const taskAttempts = taskAttemptsById[task.id] ?? 0;
            const evidence = masteryStats.taskMastery?.[task.id];
            const conceptualNudge = buildTaskConceptualNudge(task, lesson);

            return (
              <div
                key={task.id}
                data-testid={`task-card-${task.id}`}
                data-stale={isStale ? 'true' : 'false'}
                className={`p-3.5 rounded-md border transition-colors ${
                  isStale
                    ? isLoaded
                      ? 'bg-[#211C16] border-[#E05A2B]/80'
                      : 'bg-[#1D1914] border-amber-500/50'
                    : isLoaded
                      ? 'bg-[#1D2028] border-[#E05A2B]/60'
                      : 'bg-[#1A1C22] border-[#292D36]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-mono text-[#9CA3AF] mb-0.5 flex items-center flex-wrap gap-x-1">
                      <span>Step {task.stepNumber}</span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={
                          task.level === 'Warm-up'
                            ? 'text-emerald-400'
                            : task.level === 'Hands-on'
                              ? 'text-[#7DD3FC]'
                              : 'text-amber-400'
                        }
                      >
                        {task.level}
                      </span>
                      {isStale && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-amber-300 font-semibold">
                            Updated in v3 · Needs rustc pass
                          </span>
                        </>
                      )}
                      {isLoaded && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#E05A2B]">In editor</span>
                        </>
                      )}
                      {isDone && evidence && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span
                            className={
                              evidence.independence === 'independent'
                                ? 'text-emerald-400'
                                : evidence.independence === 'hint-assisted'
                                  ? 'text-sky-300'
                                  : 'text-[#8B92A0]'
                            }
                          >
                            {evidence.independence === 'independent'
                              ? 'Independent'
                              : evidence.independence === 'hint-assisted'
                                ? 'Hint-assisted'
                                : 'Self-marked'}
                          </span>
                        </>
                      )}
                    </div>
                    <h3 className="text-[14px] font-semibold text-[#F3F4F6]">
                      {task.title}
                    </h3>
                  </div>

                  {isStale ? (
                    <span
                      title="Compile & pass this updated v3 step with rustc — manual check-off is locked"
                      aria-label={`"${task.title}" requires rustc verification for v3 update`}
                      className="p-1 text-amber-400/90 shrink-0 rounded"
                    >
                      <Lock className="w-4 h-4" aria-hidden="true" />
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onToggleTaskComplete(task.id)}
                      aria-label={
                        isDone
                          ? `Mark "${task.title}" incomplete`
                          : `Mark "${task.title}" complete`
                      }
                      aria-pressed={isDone}
                      className="p-1 text-[#9CA3AF] hover:text-emerald-400 transition-colors shrink-0 focus-visible:outline-2 focus-visible:outline-[#E05A2B] rounded"
                    >
                      {isDone ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                      ) : (
                        <Circle className="w-4 h-4" />
                      )}
                    </button>
                  )}
                </div>

                <p className="mt-1.5 text-[13px] leading-relaxed text-[#B8BECB]">
                  {task.goal}
                </p>

                <div className="mt-2 text-xs text-[#8B92A0]">
                  Goal check: <span className="text-[#CBD1DC]">{task.expectedCue}</span>
                </div>

                <div className="mt-3 flex items-center justify-between gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={() => onLoadTaskClick(task)}
                    onPointerEnter={() => onPrefetchCode?.(task.starterCode)}
                    onFocus={() => onPrefetchCode?.(task.starterCode)}
                    className={`tactile-surface px-3 py-1.5 text-xs font-medium rounded-[4px] border flex items-center gap-1.5 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#E05A2B] ${
                      justLoadedKey === task.id
                        ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/45'
                        : isStale
                          ? 'bg-[#2B2118] hover:bg-[#E05A2B] text-amber-100 hover:text-white border-amber-500/45 hover:border-[#E05A2B]'
                          : 'bg-[#252932] hover:bg-[#303542] text-[#F3F4F6] border-[#363B47]'
                    }`}
                  >
                    {justLoadedKey === task.id ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                        <span>Loaded</span>
                      </>
                    ) : (
                      <>
                        <span>{isStale ? 'Load Updated v3 Step' : 'Load into Editor'}</span>
                        <ArrowRight className="w-3.5 h-3.5 text-[#E05A2B]" aria-hidden="true" />
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => toggleNudge(task.id)}
                    aria-expanded={hintStage > 0}
                    className="text-xs text-[#9CA3AF] hover:text-[#ECEEF2] transition-colors flex items-center gap-1 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#E05A2B] rounded px-1"
                  >
                    <span>{hintStage > 0 ? 'Hide Guidance' : 'Need a Nudge?'}</span>
                    {hintStage > 0 ? (
                      <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                  </button>
                </div>

                {hintStage >= 1 && (
                  <div className="mt-2.5 pt-2.5 border-t border-[#2A2E38] space-y-2 text-xs leading-relaxed text-[#D0D5DF]">
                    <div>
                      <span className="font-semibold text-[#7DD3FC]">
                        Stage 1 · Conceptual Nudge:{' '}
                      </span>
                      {conceptualNudge}
                    </div>

                    {hintStage === 1 ? (
                      <div className="flex items-center justify-between gap-2 pt-1 flex-wrap">
                        {taskAttempts >= 1 ? (
                          <button
                            type="button"
                            onClick={() => revealSyntaxHint(task.id)}
                            className="text-xs font-medium text-[#E05A2B] hover:text-[#F07347] transition-colors focus-visible:outline-2 focus-visible:outline-[#E05A2B] rounded"
                          >
                            Reveal Stage 2 · Syntax Hint →
                          </button>
                        ) : (
                          <>
                            <span className="text-[11px] font-mono text-[#8B92A0]">
                              Run with rustc once to unlock syntax hint
                            </span>
                            <button
                              type="button"
                              onClick={() => revealSyntaxHint(task.id)}
                              className="text-[11px] text-[#9CA3AF] hover:text-[#ECEEF2] underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-[#E05A2B] rounded"
                            >
                              Reveal anyway
                            </button>
                          </>
                        )}
                      </div>
                    ) : (
                      <div className="pt-2 border-t border-[#252933]">
                        <span className="font-semibold text-[#E05A2B]">
                          Stage 2 · Syntax Hint:{' '}
                        </span>
                        {task.hint}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Compiler Mental Model */}
      <section
        aria-labelledby="mental-model-heading"
        className="p-3.5 rounded-md bg-[#1D2027] border border-[#2C303A]"
      >
        <h2
          id="mental-model-heading"
          className="text-xs font-semibold text-[#F3F4F6] mb-1.5"
        >
          Think Like rustc
        </h2>
        <p className="text-[13px] leading-relaxed text-[#C4C9D4]">
          {lesson.compilerMentalModel}
        </p>
      </section>

      {/* Step 3 -> Mastery Verification Bridge + Next Lesson Progression */}
      <div className="pt-2 border-t border-[#24272E] space-y-2">
        {onVerifyLessonMastery && (
          <button
            type="button"
            onClick={onVerifyLessonMastery}
            className={`w-full px-3.5 py-2.5 text-xs font-semibold rounded-md transition-colors flex items-center justify-between gap-2 focus-visible:outline-2 focus-visible:outline-[#F38C63] ${
              completedInLesson === lesson.miniTasks.length
                ? 'text-white bg-[#E05A2B] hover:bg-[#EB6A3D]'
                : 'text-[#F3F4F6] bg-[#1E222B] hover:bg-[#272C38] border border-[#323745]'
            }`}
          >
            <span>
              {completedInLesson === lesson.miniTasks.length
                ? `Verify Lesson ${lesson.id} Mastery (Predict rustc)`
                : `Test Lesson ${lesson.id} Recall in Mastery`}
            </span>
            <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
          </button>
        )}

        {nextLessonLabel && (
          <button
            type="button"
            onClick={onNextLesson}
            className="w-full px-3.5 py-2.5 text-xs font-semibold text-[#F3F4F6] bg-[#20242D] hover:bg-[#2A2F3B] border border-[#323745] rounded-md transition-colors flex items-center justify-between gap-2 focus-visible:outline-2 focus-visible:outline-[#E05A2B]"
          >
            <span>Continue to {nextLessonLabel}</span>
            <ArrowRight className="w-4 h-4 text-[#E05A2B] shrink-0" aria-hidden="true" />
          </button>
        )}
      </div>
    </>
  );
});
