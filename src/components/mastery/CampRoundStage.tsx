import { memo } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Loader2,
  Send,
  XCircle,
} from 'lucide-react';
import { DIFFICULTY_META } from '../../data/masteryBank';
import type { CampInteractiveChallenge } from '../../data/mastery/campChallengeBank';
import type { CampRoundOutcome } from '../../utils/masteryEngine';
import { formatRustCode } from '../../utils/rustFormatter';
import { InlineFormattedText } from '../InlineFormattedText';
import type { PredictOutcomeCategory } from '../../types/workbench';

export interface ExplainPushbackState {
  attemptNumber: number;
  critique: string;
  followUpChallenge: string;
  priorAnswer: string;
}

export interface ExplainFinalGradeState {
  verdict: 'proven' | 'missed';
  critique: string;
  canonicalRule: string;
}

interface CampRoundStageProps {
  challenge: CampInteractiveChallenge;
  roundStatus: 'live' | 'resolved';
  resolvedOutcome: CampRoundOutcome | null;
  hasNextRound: boolean;
  // Verdict Blitz
  selectedVerdict: PredictOutcomeCategory | null;
  onSelectVerdict: (verdict: PredictOutcomeCategory) => void;
  onSubmitVerdict: () => void;
  // Exact Recall
  exactInput: string;
  onChangeExactInput: (value: string) => void;
  onSubmitExactRecall: () => void;
  // Spot Fault
  selectedFaultLine: number | null;
  onSelectFaultLine: (line: number) => void;
  onSubmitSpotFault: () => void;
  // Explain Why
  explainInput: string;
  onChangeExplainInput: (value: string) => void;
  isGradingExplain: boolean;
  explainGradeError: string | null;
  explainPushback: ExplainPushbackState | null;
  explainFinalGrade: ExplainFinalGradeState | null;
  onSubmitExplainWhy: () => void;
  onFallbackRevealExplain: () => void;
  // Shared
  loadedSnippetId: string | null;
  onLoadSnippet: (code: string, title: string, key: string) => void;
  onContinueNext: () => void;
}

const VERDICT_OPTIONS: ReadonlyArray<{
  id: PredictOutcomeCategory;
  keyNum: string;
  label: string;
  detail: string;
}> = [
  {
    id: 'compiles',
    keyNum: '1',
    label: 'Compiles cleanly',
    detail: 'Valid Rust — builds and runs without panicking',
  },
  {
    id: 'compile-error',
    keyNum: '2',
    label: 'Compile error',
    detail: 'Rejected statically by rustc before running',
  },
  {
    id: 'runtime-panic',
    keyNum: '3',
    label: 'Runtime panic',
    detail: 'Compiles, then panics during execution',
  },
];

export const CampRoundStage = memo(function CampRoundStage({
  challenge,
  roundStatus,
  resolvedOutcome,
  hasNextRound,
  selectedVerdict,
  onSelectVerdict,
  onSubmitVerdict,
  exactInput,
  onChangeExactInput,
  onSubmitExactRecall,
  selectedFaultLine,
  onSelectFaultLine,
  onSubmitSpotFault,
  explainInput,
  onChangeExplainInput,
  isGradingExplain,
  explainGradeError,
  explainPushback,
  explainFinalGrade,
  onSubmitExplainWhy,
  onFallbackRevealExplain,
  loadedSnippetId,
  onLoadSnippet,
  onContinueNext,
}: CampRoundStageProps) {
  const isResolved = roundStatus === 'resolved';
  const formattedCode = formatRustCode(challenge.code);
  const codeLines = formattedCode.split('\n');

  return (
    <div className="space-y-3">
      <div className="text-[11px] font-mono text-[#8B92A0]">
        L{challenge.lessons.join('+')} · {challenge.specRefs.join(', ')} ·{' '}
        {DIFFICULTY_META[challenge.difficulty].shortLabel}
      </div>

      <h2 className="text-[14px] @2xl:text-[15px] font-semibold text-[#F5F7FA] leading-snug">
        <InlineFormattedText text={challenge.title} />
      </h2>

      {/* Code Display: Interactive clickable lines for Spot the Fault, clean pre block otherwise */}
      {challenge.format === 'spot-fault' ? (
        <div
          role="group"
          aria-label="Clickable Rust code lines"
          className="rounded bg-[#111214] border border-[#24272E] overflow-hidden divide-y divide-[#1A1D24]"
        >
          {codeLines.map((lineText, idx) => {
            const lineNum = idx + 1;
            const isSelected = selectedFaultLine === lineNum;
            const isActualFault = lineNum === challenge.faultLine;

            let rowCls =
              'bg-transparent text-[#E2E6EE] hover:bg-[#191C24]';
            let numCls = 'text-[#6B7280]';

            if (isResolved) {
              if (isActualFault) {
                rowCls = 'bg-emerald-500/15 text-emerald-100';
                numCls = 'text-emerald-400 font-semibold';
              } else if (isSelected && !isActualFault) {
                rowCls = 'bg-red-500/15 text-red-200';
                numCls = 'text-red-400 font-semibold';
              } else {
                rowCls = 'bg-transparent text-[#7D8594]';
                numCls = 'text-[#525866]';
              }
            } else if (isSelected) {
              rowCls = 'bg-[#E05A2B]/15 text-white';
              numCls = 'text-[#E05A2B] font-semibold';
            }

            return (
              <button
                key={lineNum}
                type="button"
                disabled={isResolved}
                aria-pressed={isSelected}
                aria-label={`Line ${lineNum}: ${lineText.trim() || 'blank'}`}
                onClick={() => onSelectFaultLine(lineNum)}
                className={`w-full text-left px-3 py-1.5 font-mono text-xs leading-relaxed transition-colors flex items-start gap-3 focus-visible:outline-2 focus-visible:outline-[#E05A2B] ${rowCls}`}
              >
                <span className={`w-5 text-right select-none tabular-nums shrink-0 ${numCls}`}>
                  {lineNum}
                </span>
                <span className="whitespace-pre-wrap break-words [overflow-wrap:anywhere] flex-1 min-w-0">
                  {lineText || ' '}
                </span>
                {isResolved && isActualFault && (
                  <span className="text-[10px] font-mono text-emerald-300 shrink-0 mt-0.5">
                    {challenge.errorCode ? challenge.errorCode : 'Fault'}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      ) : (
        <pre className="p-3.5 rounded bg-[#111214] border border-[#24272E] font-mono text-xs leading-relaxed text-[#E2E6EE] whitespace-pre-wrap break-words [overflow-wrap:anywhere] overflow-x-hidden">
          {formattedCode}
        </pre>
      )}

      <p className="text-xs leading-relaxed font-medium text-[#D4D9E2]">
        <InlineFormattedText text={challenge.prompt} />
      </p>

      {/* FORMAT 1: VERDICT BLITZ */}
      {challenge.format === 'verdict-blitz' && (
        <>
          <div role="radiogroup" aria-label="Compiler verdict choices" className="space-y-1.5">
            {VERDICT_OPTIONS.map((opt) => {
              const isSelected = selectedVerdict === opt.id;
              const isCorrect = opt.id === challenge.expectedOutcome;

              let borderCls =
                'bg-[#131518] border-[#262B35] text-[#CFD4DF] hover:border-[#3A404F]';
              if (isResolved) {
                if (isCorrect) {
                  borderCls = 'bg-emerald-500/10 border-emerald-500/50 text-emerald-100';
                } else if (isSelected && !isCorrect) {
                  borderCls = 'bg-red-500/10 border-red-500/45 text-red-200';
                } else {
                  borderCls = 'bg-[#131518] border-[#22262F] text-[#7D8594]';
                }
              } else if (isSelected) {
                borderCls = 'bg-[#20242D] border-[#E05A2B]/75 text-white';
              }

              return (
                <button
                  key={opt.id}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  disabled={isResolved}
                  onClick={() => onSelectVerdict(opt.id)}
                  className={`w-full text-left px-3 py-2 rounded-[4px] border text-xs leading-relaxed transition-colors flex items-center justify-between gap-2.5 focus-visible:outline-2 focus-visible:outline-[#E05A2B] ${borderCls}`}
                >
                  <div className="min-w-0">
                    <div className="font-medium">{opt.label}</div>
                    <div className="text-[11px] text-[#8B92A0]">{opt.detail}</div>
                  </div>
                  {!isResolved && (
                    <kbd
                      aria-hidden="true"
                      className="hidden sm:inline-flex items-center justify-center w-5 h-5 text-[10px] font-mono text-[#7D8594] bg-[#1A1C22] border border-[#2B303B] rounded-[3px] shrink-0"
                    >
                      {opt.keyNum}
                    </kbd>
                  )}
                </button>
              );
            })}
          </div>

          {!isResolved && (
            <div className="flex items-center justify-between gap-2 pt-1">
              <span className="text-[10.5px] font-mono text-[#6E7685]">
                Keys 1–3 call · Enter lock
              </span>
              <button
                type="button"
                disabled={!selectedVerdict}
                onClick={onSubmitVerdict}
                className="tactile-primary px-3.5 py-2 text-xs font-semibold text-white bg-[#E05A2B] hover:bg-[#EB6A3D] disabled:opacity-45 rounded-[4px] flex items-center gap-1.5 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#F38C63]"
              >
                <span>Lock Verdict</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          )}
        </>
      )}

      {/* FORMAT 2: EXACT RECALL (ZERO CHOICES) */}
      {challenge.format === 'exact-recall' && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!isResolved && exactInput.trim()) onSubmitExactRecall();
          }}
          className="space-y-2.5"
        >
          <div className="space-y-1">
            <label
              htmlFor="camp-exact-recall-input"
              className="block text-[11px] font-mono text-[#9CA3AF]"
            >
              Exact stdout · {challenge.formatHint}
            </label>
            <input
              id="camp-exact-recall-input"
              type="text"
              autoComplete="off"
              spellCheck={false}
              disabled={isResolved}
              value={exactInput}
              onChange={(e) => onChangeExactInput(e.target.value)}
              placeholder="Type exact output printed by rustc..."
              className="w-full px-3 py-2 rounded-[4px] bg-[#111214] border border-[#2F3542] focus:border-[#E05A2B] focus:outline-none font-mono text-xs text-[#F5F7FA] placeholder:text-[#636B7A] disabled:opacity-65"
            />
          </div>

          {!isResolved && (
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10.5px] font-mono text-[#6E7685]">
                Zero choices · Press Enter to submit
              </span>
              <button
                type="submit"
                disabled={!exactInput.trim()}
                className="tactile-primary px-3.5 py-2 text-xs font-semibold text-white bg-[#E05A2B] hover:bg-[#EB6A3D] disabled:opacity-45 rounded-[4px] flex items-center gap-1.5 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#F38C63]"
              >
                <span>Submit Output</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          )}

          {isResolved && (
            <div className="grid grid-cols-2 gap-2 text-[11px] font-mono">
              <div className="p-2 rounded bg-[#111214] border border-[#242832]">
                <div className="text-[#8B92A0] mb-0.5">Your output</div>
                <div
                  className={
                    resolvedOutcome?.passed ? 'text-emerald-300' : 'text-amber-200'
                  }
                >
                  {exactInput.trim() || '(empty)'}
                </div>
              </div>
              <div className="p-2 rounded bg-[#111214] border border-[#242832]">
                <div className="text-[#8B92A0] mb-0.5">rustc stdout</div>
                <div className="text-emerald-300">{challenge.expectedStdout}</div>
              </div>
            </div>
          )}
        </form>
      )}

      {/* FORMAT 3: SPOT THE FAULT LINE */}
      {challenge.format === 'spot-fault' && !isResolved && (
        <div className="flex items-center justify-between gap-2 pt-1">
          <span className="text-[10.5px] font-mono text-[#6E7685]">
            {selectedFaultLine
              ? `Line ${selectedFaultLine} selected · Enter lock`
              : `Click a line (or press 1–${Math.min(9, codeLines.length)})`}
          </span>
          <button
            type="button"
            disabled={!selectedFaultLine}
            onClick={onSubmitSpotFault}
            className="tactile-primary px-3.5 py-2 text-xs font-semibold text-white bg-[#E05A2B] hover:bg-[#EB6A3D] disabled:opacity-45 rounded-[4px] flex items-center gap-1.5 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#F38C63]"
          >
            <span>
              {selectedFaultLine ? `Lock Line ${selectedFaultLine}` : 'Select Fault Line'}
            </span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* FORMAT 4: DEFEND WHY (SOCRATIC EXPLANATION WITH LIVE PUSHBACK) */}
      {challenge.format === 'explain-why' && (
        <div className="space-y-2.5">
          {explainPushback && !isResolved && (
            <div
              role="alert"
              className="p-3 rounded bg-amber-500/10 border border-amber-500/35 space-y-1.5 text-xs"
            >
              <div className="font-semibold text-amber-200 flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Examiner Pushback — Tighten Your Defense (Attempt 2/2)</span>
              </div>
              <p className="text-[#E5E7EB] leading-relaxed">{explainPushback.critique}</p>
              <p className="text-amber-100 font-medium leading-relaxed">
                {explainPushback.followUpChallenge}
              </p>
            </div>
          )}

          {!isResolved && (
            <div className="space-y-2">
              <label
                htmlFor="camp-explain-why-input"
                className="block text-[11px] font-mono text-[#9CA3AF]"
              >
                {explainPushback
                  ? 'Sharpen your explanation — name the exact Rust Reference mechanism:'
                  : 'Your 1–2 sentence defense (no hand-waving):'}
              </label>
              <textarea
                id="camp-explain-why-input"
                rows={3}
                disabled={isGradingExplain}
                value={explainInput}
                onChange={(e) => onChangeExplainInput(e.target.value)}
                onKeyDown={(e) => {
                  if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && explainInput.trim() && !isGradingExplain) {
                    e.preventDefault();
                    onSubmitExplainWhy();
                  }
                }}
                placeholder="Name the exact invariant, evaluation rule, or type constraint..."
                className="w-full px-3 py-2 rounded-[4px] bg-[#111214] border border-[#2F3542] focus:border-[#E05A2B] focus:outline-none text-xs leading-relaxed text-[#F5F7FA] placeholder:text-[#636B7A] disabled:opacity-65 resize-y"
              />

              {explainGradeError && (
                <div className="p-2.5 rounded bg-amber-500/10 border border-amber-500/30 space-y-2 text-xs text-amber-200">
                  <p>{explainGradeError}</p>
                  <button
                    type="button"
                    onClick={onFallbackRevealExplain}
                    className="text-[11px] font-medium text-[#E05A2B] hover:text-[#F07347] underline underline-offset-2"
                  >
                    Reveal canonical rule &amp; continue
                  </button>
                </div>
              )}

              <div className="flex items-center justify-between gap-2">
                <span className="text-[10.5px] font-mono text-[#6E7685]">
                  Ctrl+Enter submits · Clock pauses while grading
                </span>
                <button
                  type="button"
                  disabled={!explainInput.trim() || isGradingExplain}
                  onClick={onSubmitExplainWhy}
                  className="tactile-primary px-3.5 py-2 text-xs font-semibold text-white bg-[#E05A2B] hover:bg-[#EB6A3D] disabled:opacity-45 rounded-[4px] flex items-center gap-1.5 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#F38C63]"
                >
                  {isGradingExplain ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                      <span>Evaluating...</span>
                    </>
                  ) : (
                    <>
                      <Send className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{explainPushback ? 'Resubmit Defense' : 'Submit Defense'}</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* RESOLVED VERDICT PANEL (ALL 4 INTERACTIVE FORMATS) */}
      {isResolved && resolvedOutcome && (
        <div
          role="status"
          className={`p-3 rounded border space-y-2 text-xs ${
            resolvedOutcome.passed
              ? 'bg-emerald-500/10 border-emerald-500/35 text-emerald-100'
              : 'bg-amber-500/10 border-amber-500/35 text-amber-100'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 font-semibold">
              {resolvedOutcome.passed ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
              ) : (
                <XCircle className="w-4 h-4 text-amber-300 shrink-0" aria-hidden="true" />
              )}
              <span>
                {resolvedOutcome.passed
                  ? challenge.format === 'verdict-blitz'
                    ? `Verdict right in ${resolvedOutcome.elapsedSec}s — pressing deeper next`
                    : `Proven in ${resolvedOutcome.elapsedSec}s`
                  : resolvedOutcome.timedOut
                    ? 'Time expired — locking onto this nuance next'
                    : 'Gap exposed — pressing this nuance in another format next'}
              </span>
            </div>
            <button
              type="button"
              onClick={() =>
                onLoadSnippet(challenge.code, `Camp: ${challenge.title}`, challenge.id)
              }
              className="text-[11px] font-medium text-[#E05A2B] hover:text-[#F07347] whitespace-nowrap shrink-0"
            >
              {loadedSnippetId === challenge.id ? 'Loaded in Editor' : 'Load in Editor'}
            </button>
          </div>

          {challenge.format === 'explain-why' && explainFinalGrade ? (
            <div className="space-y-1.5 leading-relaxed">
              <p className="text-[#ECEEF2]">{explainFinalGrade.critique}</p>
              <p className="text-[11px] font-mono text-[#CBD1DC] border-t border-white/10 pt-1.5">
                Canonical rule: <InlineFormattedText text={explainFinalGrade.canonicalRule} />
              </p>
            </div>
          ) : (
            <>
              {challenge.format === 'spot-fault' && (
                <p className="text-[11px] font-mono text-[#CBD1DC]">
                  Line {challenge.faultLine}
                  {challenge.errorCode ? ` (${challenge.errorCode})` : ''}:{' '}
                  <InlineFormattedText text={challenge.faultSummary} />
                </p>
              )}
              <p className="text-[#E5E7EB] leading-relaxed">
                <InlineFormattedText text={challenge.explanation} />
              </p>
              <p className="text-[11px] font-mono text-[#CBD1DC]">
                Rule: <InlineFormattedText text={challenge.propertyTakeaway} />
              </p>
            </>
          )}

          <button
            type="button"
            onClick={onContinueNext}
            className="tactile-primary w-full px-3.5 py-2 text-xs font-semibold text-white bg-[#E05A2B] hover:bg-[#EB6A3D] rounded-[4px] flex items-center justify-center gap-1.5 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#F38C63]"
          >
            <span>{hasNextRound ? 'Next Round (Enter)' : 'Finish & View Debrief'}</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
});
