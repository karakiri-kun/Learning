import {
  AlertTriangle,
  ArrowRight,
  ArrowUpLeft,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Play,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { DIFFICULTY_META } from '../../data/masteryBank';
import {
  getMissedRecallCooldownRemainingMs,
  MISSED_CLEARANCE_TARGET,
  resolveQuestionMicroSkill,
} from '../../utils/masteryEngine';
import { formatRustCode } from '../../utils/rustFormatter';
import { InlineFormattedText } from '../InlineFormattedText';
import type { PredictLockedResult, PredictRustcProof } from '../../hooks/mastery/usePredictSession';
import type { MasteryStats, PredictQuestion } from '../../types/workbench';

interface PredictQuestionCardProps {
  question: PredictQuestion;
  stats: MasteryStats;
  filteredCount: number;
  safeIndex: number;
  hasLockedQuestion: boolean;
  selectedChoiceId: string | null;
  lockedResult: PredictLockedResult | null;
  isVerifyingRustc: boolean;
  rustcProof: PredictRustcProof | null;
  rustcProofError: string | null;
  isGeneratingQuiz: boolean;
  loadedSnippetId: string | null;
  onSelectChoice: (choiceId: string) => void;
  onPrevQuestion: () => void;
  onNextQuestion: () => void;
  onLockPrediction: () => void;
  onGenerateAiQuiz: () => void;
  onVerifyWithRustc: () => void;
  onLoadIntoEditor: (code: string, title: string, id: string) => void;
}

export function PredictQuestionCard({
  question,
  stats,
  filteredCount,
  safeIndex,
  hasLockedQuestion,
  selectedChoiceId,
  lockedResult,
  isVerifyingRustc,
  rustcProof,
  rustcProofError,
  isGeneratingQuiz,
  loadedSnippetId,
  onSelectChoice,
  onPrevQuestion,
  onNextQuestion,
  onLockPrediction,
  onGenerateAiQuiz,
  onVerifyWithRustc,
  onLoadIntoEditor,
}: PredictQuestionCardProps) {
  const missedCooldownMs = getMissedRecallCooldownRemainingMs(stats, question.id);
  const missedCooldownMins =
    missedCooldownMs > 0 ? Math.max(1, Math.ceil(missedCooldownMs / 60_000)) : 0;
  const kc = resolveQuestionMicroSkill(question);

  return (
    <article
      key={question.id}
      aria-label="Predict rustc Question"
      className="p-4 @2xl:p-5 rounded-md bg-[#1A1C22] border border-[#292D36] space-y-3.5"
    >
      {/* Single-Row Metadata + Prev/Next Strip */}
      <div className="flex items-center justify-between gap-3 text-[11px] font-mono tabular-nums min-w-0">
        <span className="text-[var(--course-accent)] min-w-0 truncate flex items-center gap-1.5">
          <span
            data-testid="predict-question-kc-badge"
            title={`${kc.code}: ${kc.title} (${kc.specRef})`}
            className="px-1.5 py-0.5 rounded bg-[#14161B] border border-[#2C313E] text-[var(--course-accent)] shrink-0"
          >
            {kc.code} · {kc.shortLabel}
          </span>
          <span className="truncate">
            L{question.lessons.join('+')} · {question.specRefs.join(', ')} ·{' '}
            {DIFFICULTY_META[question.difficulty].shortLabel}
            {question.source === 'ai'
              ? ' · AI rustc-verified'
              : stats.missedQuestionIds.includes(question.id)
                ? ` · Review missed (${stats.missedProgress?.[question.id]?.consecutiveCorrect ?? 0}/${MISSED_CLEARANCE_TARGET}${
                    missedCooldownMins > 0 ? ` · ready in ${missedCooldownMins}m` : ''
                  })`
                : ''}
          </span>
        </span>
        <div className="flex items-center gap-1 text-[var(--text-muted)] shrink-0">
          <button
            type="button"
            aria-label="Previous prediction question"
            disabled={filteredCount <= 1}
            onClick={onPrevQuestion}
            className="p-0.5 rounded hover:bg-[#262932] hover:text-white disabled:opacity-35 transition-colors focus-visible:outline-2 focus-visible:outline-[var(--course-accent)]"
          >
            <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
          <span className="min-w-[34px] text-center whitespace-nowrap">
            {filteredCount > 0 ? `${safeIndex + 1}/${filteredCount}` : 'Done'}
          </span>
          <button
            type="button"
            aria-label="Next prediction question"
            disabled={filteredCount <= 1 && !hasLockedQuestion}
            onClick={onNextQuestion}
            className="p-0.5 rounded hover:bg-[#262932] hover:text-white disabled:opacity-35 transition-colors focus-visible:outline-2 focus-visible:outline-[var(--course-accent)]"
          >
            <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      <h2 className="text-[14px] @2xl:text-[16px] font-semibold text-[#F5F7FA] leading-snug">
        <InlineFormattedText text={question.title} />
      </h2>

      {/* Responsive Stage: Stacked in split sidebar, balanced 2-column code-vs-choices when widened/expanded */}
      <div className="grid grid-cols-1 @3xl:grid-cols-[minmax(0,1.08fr)_minmax(0,1fr)] gap-3.5 @3xl:gap-5 items-start">
        <div className="space-y-3 min-w-0">
          <pre className="p-3.5 @2xl:p-4 rounded bg-[#111214] border border-[#24272E] font-mono text-xs @2xl:text-[13px] leading-relaxed text-[#E2E6EE] whitespace-pre-wrap break-words [overflow-wrap:anywhere] overflow-x-hidden">
            {formatRustCode(question.code)}
          </pre>

          <p className="text-xs @2xl:text-[13px] leading-relaxed font-medium text-[#D4D9E2]">
            <InlineFormattedText text={question.prompt} />
          </p>
        </div>

        <div className="space-y-3 min-w-0">
          {/* Radio Choices */}
          <div role="radiogroup" aria-label="Prediction outcomes" className="space-y-2">
            {question.choices.map((choice, idx) => {
              const letter = String.fromCharCode(65 + idx);
              const isSelected = selectedChoiceId === choice.id;
              const isCorrectChoice = choice.id === question.correctChoiceId;

              let styleClass =
                'bg-[#131518] border-[#262B35] text-[#CFD4DF] hover:border-[#3A404F]';
              if (lockedResult) {
                if (isCorrectChoice) {
                  styleClass = 'bg-emerald-500/10 border-emerald-500/45 text-emerald-200';
                } else if (isSelected && !isCorrectChoice) {
                  styleClass = 'bg-red-500/10 border-red-500/45 text-red-200';
                } else {
                  styleClass = 'bg-[#131518] border-[#22252D] text-[var(--text-muted)]';
                }
              } else if (isSelected) {
                styleClass = 'bg-[#20242D] border-[var(--course-accent)]/70 text-white';
              }

              return (
                <button
                  key={choice.id}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  disabled={Boolean(lockedResult)}
                  onClick={() => onSelectChoice(choice.id)}
                  className={`w-full text-left px-3 py-2.5 rounded-[4px] border text-xs @2xl:text-[13px] leading-relaxed transition-colors flex items-start gap-2.5 focus-visible:outline-2 focus-visible:outline-[var(--course-accent)] ${styleClass}`}
                >
                  <span className="font-mono text-[11px] font-semibold mt-0.5 shrink-0 text-[var(--course-accent)]">
                    {letter}.
                  </span>
                  <span className="flex-1 min-w-0">
                    <InlineFormattedText text={choice.label} />
                  </span>
                  {!lockedResult && (
                    <kbd
                      aria-hidden="true"
                      className="hidden sm:inline-flex items-center justify-center w-4 h-4 text-[11px] font-mono text-[var(--text-muted)] bg-[#1A1C22] border border-[#2B303B] rounded-[3px] shrink-0 mt-0.5"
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

          <div className="hidden sm:flex items-center justify-end text-[11px] font-mono text-[var(--text-muted)]">
            <span>
              {!lockedResult
                ? 'Keys 1–4 select · Enter locks prediction'
                : !lockedResult.correct && !rustcProof
                  ? 'Enter verifies on rustc · click Next when ready'
                  : 'Enter advances to next question'}
            </span>
          </div>

          {/* Pre-Lock Actions */}
          {!lockedResult && (
            <div className="flex items-center justify-between gap-2 pt-1 flex-wrap">
              <button
                type="button"
                disabled={!selectedChoiceId}
                onClick={onLockPrediction}
                className="tactile-primary px-3.5 py-2 text-xs font-semibold text-white bg-[var(--course-accent)] hover:brightness-110 disabled:opacity-45 rounded-[4px] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[var(--course-accent)]"
              >
                Lock Prediction
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={isGeneratingQuiz}
                  onClick={onGenerateAiQuiz}
                  className="px-2.5 py-1.5 text-xs font-medium text-[#CBD1DC] hover:text-white bg-[#131518] hover:bg-[#22252E] border border-[#2C313D] rounded-[4px] flex items-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-[var(--course-accent)]"
                >
                  {isGeneratingQuiz ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[var(--course-accent)]" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5 text-[var(--course-accent)]" aria-hidden="true" />
                  )}
                  <span>{isGeneratingQuiz ? 'Verifying...' : 'AI Quiz'}</span>
                </button>

                <button
                  type="button"
                  onClick={onNextQuestion}
                  className="px-2.5 py-1.5 text-xs font-medium text-[#9CA3AF] hover:text-white rounded-[4px] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[var(--course-accent)]"
                >
                  Skip →
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Post-Lock Reveal + Empirical rustc Proof (full card width for clean reading) */}
      {lockedResult && (
        <div className="pt-3 border-t border-[#282C36] space-y-3">
          <div
            className={`p-3.5 rounded-md border space-y-1.5 ${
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
                    : lockedResult.wasInMissedQueue && (lockedResult.cooldownRemainingMs ?? 0) > 0
                      ? `Prediction Correct · Warm-up recall (wait ${Math.max(1, Math.ceil((lockedResult.cooldownRemainingMs ?? 0) / 60_000))}m for spaced credit · ${lockedResult.newMissedStreak ?? 0}/${MISSED_CLEARANCE_TARGET})`
                      : lockedResult.wasInMissedQueue
                        ? `Prediction Correct · ${lockedResult.newMissedStreak}/${MISSED_CLEARANCE_TARGET} spaced recalls to clear (next due in 20m)`
                        : 'Prediction Correct'
                  : 'Compiler Surprised You'}
              </span>
            </div>
            <p className="text-xs @2xl:text-[13px] leading-relaxed text-[#D8DCE4]">
              <InlineFormattedText text={question.explanation} />
            </p>
            <p className="text-xs @2xl:text-[13px] leading-relaxed text-[#F5F7FA] pt-1.5 border-t border-white/10">
              <span className="font-semibold text-[var(--course-accent)]">Property: </span>
              <InlineFormattedText text={question.propertyTakeaway} />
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
              <p className="text-xs text-[#D0D5DF]">{rustcProof.verification.summary}</p>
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
              onClick={onVerifyWithRustc}
              className={`px-2.5 py-1.5 text-xs font-medium rounded-[4px] border flex items-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-[var(--course-accent)] ${
                !lockedResult.correct && !rustcProof
                  ? 'text-white bg-[var(--course-accent)] hover:brightness-110 border-[var(--course-accent)]'
                  : 'text-[#ECEEF2] bg-[#222630] hover:bg-[#2C313F] border-[#343A48]'
              }`}
            >
              {isVerifyingRustc ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Play
                  className={`w-3 h-3 ${!lockedResult.correct && !rustcProof ? 'text-white' : 'text-[var(--course-accent)]'}`}
                  aria-hidden="true"
                />
              )}
              <span>Verify on real rustc</span>
            </button>

            <button
              type="button"
              onClick={() =>
                onLoadIntoEditor(question.code, `Predict: ${question.title}`, question.id)
              }
              className="px-2.5 py-1.5 text-xs font-medium text-[#ECEEF2] bg-[#131518] hover:bg-[#222630] border border-[#2C313D] rounded-[4px] flex items-center gap-1.5 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[var(--course-accent)]"
            >
              {loadedSnippetId === question.id ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                  <span>Loaded</span>
                </>
              ) : (
                <>
                  <ArrowUpLeft className="w-3.5 h-3.5 text-[var(--course-accent)]" aria-hidden="true" />
                  <span>Load into Editor</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onNextQuestion}
              className={`ml-auto px-3 py-1.5 text-xs font-semibold rounded-[4px] flex items-center gap-1 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[var(--course-accent)] ${
                !lockedResult.correct && !rustcProof
                  ? 'text-[#ECEEF2] bg-[#222630] hover:bg-[#2C313F] border border-[#343A48]'
                  : 'text-white bg-[var(--course-accent)] hover:brightness-110'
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
  );
}
