import { memo } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Loader2,
  Send,
  XCircle,
} from 'lucide-react';
import {
  CAMP_SESSION_ROUNDS,
  type CampRoundPlan,
} from '../../utils/masteryEngine';
import type { CampInteractiveChallenge } from '../../data/mastery/campChallengeBank';
import type { PredictOutcomeCategory } from '../../types/workbench';

export interface CampRoundStageProps {
  activeChallenge: CampInteractiveChallenge;
  currentRound: CampRoundPlan;
  roundSolved: boolean;
  roundPassed: boolean;
  isOvertime: boolean;
  selectedVerdict: PredictOutcomeCategory | null;
  recallInput: string;
  onRecallInputChange: (val: string) => void;
  recallEval: {
    correct: boolean;
    normalizedUser: string;
    normalizedExpected: string;
  } | null;
  selectedFaultLine: number | null;
  explainInput: string;
  onExplainInputChange: (val: string) => void;
  explainPriorAttempt: string | null;
  explainAttemptCount: number;
  isGradingExplain: boolean;
  explainGrade: {
    verdict: 'proven' | 'partial' | 'missed';
    critique: string;
    followUpChallenge?: string;
    canonicalRule: string;
  } | null;
  onVerdictSelect: (verdict: PredictOutcomeCategory) => void;
  onSubmitExactRecall: () => void;
  onSelectSpotFaultLine: (lineNumber: number) => void;
  onSubmitExplainWhy: () => void;
  onAdvanceRound: () => void;
}

const VERDICT_OPTIONS: ReadonlyArray<{
  key: PredictOutcomeCategory;
  shortcut: string;
  label: string;
  sub: string;
}> = [
  {
    key: 'compiles',
    shortcut: '1',
    label: 'Compiles Cleanly',
    sub: 'Runs without error or panic',
  },
  {
    key: 'compile-error',
    shortcut: '2',
    label: 'Compile-Time Error',
    sub: 'Rejected by rustc type/borrow/syntax check',
  },
  {
    key: 'runtime-panic',
    shortcut: '3',
    label: 'Runtime Panic',
    sub: 'Compiles, panics during execution',
  },
];

export const CampRoundStage = memo(function CampRoundStage({
  activeChallenge,
  currentRound,
  roundSolved,
  roundPassed,
  selectedVerdict,
  recallInput,
  onRecallInputChange,
  recallEval,
  selectedFaultLine,
  explainInput,
  onExplainInputChange,
  explainPriorAttempt,
  isGradingExplain,
  explainGrade,
  onVerdictSelect,
  onSubmitExactRecall,
  onSelectSpotFaultLine,
  onSubmitExplainWhy,
  onAdvanceRound,
}: CampRoundStageProps) {
  const codeLines = activeChallenge.code.split('\n');

  return (
    <div
      className="space-y-3 rounded-lg border border-subtle bg-surface-panel p-3"
      data-testid={`camp-round-${activeChallenge.format}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h4 className="text-xs font-bold text-ink-primary">{activeChallenge.title}</h4>
          <p className="mt-0.5 text-xs text-ink-secondary">{activeChallenge.prompt}</p>
        </div>
        <div className="flex flex-wrap items-center gap-1">
          {activeChallenge.specRefs.map((ref) => (
            <span
              key={ref}
              className="rounded bg-surface-elevated px-1.5 py-0.5 font-mono text-[11px] text-ink-secondary border border-strong"
            >
              {ref}
            </span>
          ))}
        </div>
      </div>

      {/* Code Block (Clickable lines for `spot-fault`, standard pre block otherwise) */}
      {activeChallenge.format === 'spot-fault' ? (
        <div className="overflow-hidden rounded-md border border-subtle bg-surface-canvas font-mono text-xs">
          <div className="border-b border-subtle bg-surface-panel px-2.5 py-1 text-[11px] text-ink-muted">
            Click the exact line where <code className="text-orange-300">rustc</code> reports the
            primary error
          </div>
          <div className="divide-y divide-zinc-900/80">
            {codeLines.map((line, idx) => {
              const lineNum = idx + 1;
              const isSelected = selectedFaultLine === lineNum;
              const isActualFault = activeChallenge.faultLine === lineNum;
              let lineClass =
                'hover:bg-orange-500/10 text-ink-primary cursor-pointer transition-colors';
              if (roundSolved) {
                if (isActualFault) {
                  lineClass = 'bg-emerald-950/50 text-emerald-200 font-semibold';
                } else if (isSelected) {
                  lineClass = 'bg-rose-950/50 text-rose-200';
                } else {
                  lineClass = 'text-ink-muted';
                }
              }
              return (
                <button
                  key={lineNum}
                  type="button"
                  disabled={roundSolved}
                  onClick={() => onSelectSpotFaultLine(lineNum)}
                  data-testid={`spot-fault-line-${lineNum}`}
                  className={`flex w-full items-start gap-2.5 px-2.5 py-1.5 text-left ${lineClass}`}
                >
                  <span className="w-5 shrink-0 select-none text-right text-[11px] text-ink-muted">
                    {lineNum}
                  </span>
                  <span className="whitespace-pre-wrap break-all">{line}</span>
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <pre className="overflow-x-auto rounded-md border border-subtle bg-surface-canvas p-3 font-mono text-xs leading-relaxed text-ink-primary">
          <code>{activeChallenge.code}</code>
        </pre>
      )}

      {/* Format 1: Verdict Blitz */}
      {activeChallenge.format === 'verdict-blitz' && (
        <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-3">
          {VERDICT_OPTIONS.map((opt) => {
            const isSelected = selectedVerdict === opt.key;
            const isCorrect = activeChallenge.expectedOutcome === opt.key;
            let btnStyle =
              'border-subtle bg-surface-canvas text-ink-primary hover:border-orange-500/50 hover:bg-surface-elevated';
            if (roundSolved) {
              if (isCorrect) {
                btnStyle = 'border-emerald-500/60 bg-emerald-950/30 text-emerald-200';
              } else if (isSelected) {
                btnStyle = 'border-rose-500/60 bg-rose-950/30 text-rose-200';
              } else {
                btnStyle = 'border-subtle bg-surface-canvas text-ink-muted';
              }
            }
            return (
              <button
                key={opt.key}
                type="button"
                disabled={roundSolved}
                onClick={() => onVerdictSelect(opt.key)}
                data-testid={`verdict-btn-${opt.key}`}
                className={`flex flex-col items-start rounded-md border p-2.5 text-left transition-all ${btnStyle}`}
              >
                <div className="flex w-full items-center justify-between">
                  <span className="text-xs font-bold">{opt.label}</span>
                  <kbd className="rounded bg-surface-elevated px-1.5 py-0.5 font-mono text-[11px] text-ink-muted">
                    {opt.shortcut}
                  </kbd>
                </div>
                <span className="mt-0.5 text-[11px] text-ink-muted">{opt.sub}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Format 2: Exact Stdout Recall */}
      {activeChallenge.format === 'exact-recall' && (
        <div className="space-y-2">
          <div className="text-[11px] text-ink-muted">
            Format hint: <span className="text-ink-secondary">{activeChallenge.formatHint}</span>
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={recallInput}
              disabled={roundSolved}
              onChange={(e) => onRecallInputChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !roundSolved && recallInput.trim()) {
                  e.preventDefault();
                  onSubmitExactRecall();
                }
              }}
              placeholder="Type exact stdout..."
              data-testid="exact-recall-input"
              className="flex-1 rounded-md border border-strong bg-surface-canvas px-3 py-1.5 font-mono text-xs text-ink-primary placeholder-zinc-500 focus:border-orange-500 focus:outline-none"
            />
            {!roundSolved && (
              <button
                type="button"
                onClick={onSubmitExactRecall}
                disabled={!recallInput.trim()}
                data-testid="exact-recall-submit"
                className="inline-flex items-center gap-1 rounded-md bg-orange-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-orange-500 disabled:opacity-40"
              >
                <Send className="h-3.5 w-3.5" />
                Verify
              </button>
            )}
          </div>
        </div>
      )}

      {/* Format 4: Explain Why (Socratic Invariant Defense) */}
      {activeChallenge.format === 'explain-why' && (
        <div className="space-y-2">
          {explainGrade?.verdict === 'partial' && !roundSolved && (
            <div
              className="rounded-md border border-amber-500/40 bg-amber-950/25 p-2.5 text-xs text-amber-200"
              data-testid="examiner-pushback-banner"
            >
              <div className="flex items-center gap-1.5 font-bold text-amber-300">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                Examiner Pushback (Attempt 1 Too Vague)
              </div>
              <p className="mt-1 text-[11px] leading-relaxed text-amber-100">
                {explainGrade.critique}
              </p>
              {explainGrade.followUpChallenge && (
                <p className="mt-1 font-medium text-orange-300">
                  Pressing question: {explainGrade.followUpChallenge}
                </p>
              )}
              {explainPriorAttempt && (
                <div className="mt-1 text-[11px] text-ink-muted">
                  Your first defense: &ldquo;{explainPriorAttempt}&rdquo;
                </div>
              )}
            </div>
          )}

          <textarea
            rows={2}
            value={explainInput}
            disabled={roundSolved || isGradingExplain}
            onChange={(e) => onExplainInputChange(e.target.value)}
            placeholder="State the exact Rust Reference mechanism in 1–2 sentences (no hand-waving)..."
            data-testid="explain-why-input"
            className="w-full rounded-md border border-strong bg-surface-canvas px-3 py-2 text-xs text-ink-primary placeholder-zinc-500 focus:border-orange-500 focus:outline-none"
          />
          {!roundSolved && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={onSubmitExplainWhy}
                disabled={isGradingExplain || explainInput.trim().length < 6}
                data-testid="explain-why-submit"
                className="inline-flex items-center gap-1.5 rounded-md bg-orange-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-orange-500 disabled:opacity-40"
              >
                {isGradingExplain ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Examiner Grading...
                  </>
                ) : (
                  <>
                    <Send className="h-3.5 w-3.5" />
                    {explainPriorAttempt ? 'Submit Final Defense' : 'Defend Invariant'}
                  </>
                )}
              </button>
            </div>
          )}
        </div>
      )}

      {/* Post-Submission Round Verdict & Invariant Takeaway */}
      {roundSolved && (
        <div
          className={`rounded-md border p-2.5 text-xs ${
            roundPassed
              ? 'border-emerald-500/35 bg-emerald-950/20 text-emerald-200'
              : 'border-rose-500/35 bg-rose-950/20 text-rose-200'
          }`}
          data-testid="camp-round-feedback"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 font-bold">
              {roundPassed ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-400" />
              ) : (
                <XCircle className="h-4 w-4 text-rose-400" />
              )}
              <span>
                {roundPassed
                  ? 'Invariant Held Under Interrogation'
                  : 'Crack Exposed — Locked for Follow-Up'}
              </span>
            </div>
            {activeChallenge.format === 'exact-recall' && recallEval && (
              <span className="font-mono text-[11px]">
                Expected:{' '}
                <code className="rounded bg-surface-panel px-1.5 py-0.5 text-emerald-300">
                  {recallEval.normalizedExpected}
                </code>
              </span>
            )}
            {activeChallenge.format === 'spot-fault' && (
              <span className="font-mono text-[11px]">
                Fault: Line {activeChallenge.faultLine}
                {activeChallenge.errorCode ? ` (${activeChallenge.errorCode})` : ''}
              </span>
            )}
          </div>

          <p className="mt-1.5 text-[11px] leading-relaxed text-ink-primary">
            {activeChallenge.format === 'explain-why' && explainGrade
              ? explainGrade.critique
              : activeChallenge.explanation}
          </p>

          <div className="mt-1.5 rounded bg-surface-canvas px-2 py-1.5 text-[11px] text-orange-200 border border-subtle">
            <span className="font-semibold text-orange-400">Reference Rule: </span>
            {activeChallenge.format === 'explain-why' && explainGrade
              ? explainGrade.canonicalRule
              : activeChallenge.propertyTakeaway}
          </div>

          <button
            type="button"
            onClick={onAdvanceRound}
            data-testid="camp-next-round-btn"
            className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded bg-ink-primary px-3 py-1.5 text-xs font-bold text-surface-canvas hover:bg-white"
          >
            <span>
              {currentRound.roundNumber >= CAMP_SESSION_ROUNDS
                ? 'Complete Circuit & View Debrief'
                : `Advance to Round ${currentRound.roundNumber + 1}`}
            </span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
});
