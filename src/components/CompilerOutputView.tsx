import { memo, useMemo } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Circle,
  ClipboardCheck,
  HelpCircle,
  Loader2,
  RefreshCw,
  Square,
  Zap,
} from 'lucide-react';
import { getQuickErrorCard } from '../data/rustcQuickCards';
import { SKILL_FOCUS_META } from '../data/masteryBank';
import { resolveDrillSkillFocus } from '../utils/masteryEngine';
import { InlineFormattedText } from './InlineFormattedText';
import type {
  ActiveDrillContext,
  RustcDiagnostic,
  RustExecuteResult,
  RustRuntimeInfo,
  TaskVerificationResult,
  TutorMode,
  TutorResponse,
} from '../types/workbench';

interface CompilerOutputViewProps {
  lessonId?: number;
  rustRuntime?: RustRuntimeInfo;
  isRunningRust: boolean;
  runSeq?: number;
  executeResult: RustExecuteResult | null;
  isOutputStale: boolean;
  diagnostics: RustcDiagnostic[];
  taskVerification: TaskVerificationResult | null;
  activeDrill: ActiveDrillContext | null;
  drillCheckResult: TutorResponse | null;
  hasNextTaskInLesson: boolean;
  onLoadNextTask: () => void;
  onVerifyLessonMastery?: () => void;
  isTutorLoading: boolean;
  tutorLoadingMode: TutorMode | null;
  liveStreamBody: string;
  tutorStatusText: string;
  tutorError: string | null;
  errorExplanation: TutorResponse | null;
  onExplainError: () => void;
  onCheckDrillCode: () => void;
  onAskWhy: (prefillQuestion: string) => void;
  onCancelTutor?: () => void;
  onJumpToLine: (line: number) => void;
}

export const CompilerOutputView = memo(function CompilerOutputView({
  lessonId,
  rustRuntime = { rustEdition: '2021', executionBackend: 'rust-playground' },
  isRunningRust,
  runSeq = 0,
  executeResult,
  isOutputStale,
  diagnostics,
  taskVerification,
  activeDrill,
  drillCheckResult,
  hasNextTaskInLesson,
  onLoadNextTask,
  onVerifyLessonMastery,
  isTutorLoading,
  tutorLoadingMode,
  liveStreamBody,
  tutorStatusText,
  tutorError,
  errorExplanation,
  onExplainError,
  onCheckDrillCode,
  onAskWhy,
  onCancelTutor,
  onJumpToLine,
}: CompilerOutputViewProps) {
  const errorDiagnostics = useMemo(
    () => diagnostics.filter((d) => d.severity === 'error'),
    [diagnostics]
  );

  const hasCompilerError =
    Boolean(executeResult) && (!executeResult!.success || errorDiagnostics.length > 0);

  const quickCard = useMemo(
    () =>
      hasCompilerError && executeResult && !executeResult.error
        ? getQuickErrorCard(diagnostics, executeResult.stderr)
        : null,
    [hasCompilerError, executeResult, diagnostics]
  );

  const handleAskWhyClick = () => {
    if (hasCompilerError && errorDiagnostics.length > 0) {
      const primary = errorDiagnostics[0];
      const codeLabel = primary.code ? `${primary.code} (${primary.message})` : primary.message;
      const lineSuffix = primary.line !== null ? ` on line ${primary.line}` : '';
      onAskWhy(`Why did rustc report ${codeLabel}${lineSuffix}?`);
      return;
    }
    onAskWhy('');
  };

  const isCheckingDrill = isTutorLoading && tutorLoadingMode === 'check-code';
  const activeDrillSkillLabel = useMemo(() => {
    if (!activeDrill) return null;
    const skill = resolveDrillSkillFocus(activeDrill);
    return SKILL_FOCUS_META[skill]?.shortLabel ?? SKILL_FOCUS_META[skill]?.label ?? skill;
  }, [activeDrill]);

  return (
    <>
      {/* Initial Loading State (when no prior output exists yet) */}
      {(isRunningRust || isCheckingDrill) && !executeResult && (
        <div
          role="status"
          className="p-4 rounded-md bg-[#1A1D24] border border-[#2B303B] flex items-center gap-3 text-sm text-[#C4C9D4]"
        >
          <Loader2 className="w-4 h-4 text-[#E05A2B] animate-spin shrink-0" />
          <span>
            {isCheckingDrill
              ? tutorStatusText || 'Compiling and grading your code with rustc...'
              : rustRuntime.executionBackend === 'local-rustc'
                ? `Compiling and executing via local rustc (Rust ${rustRuntime.rustEdition})...`
                : `Compiling and executing via Rust Playground (Rust ${rustRuntime.rustEdition})...`}
          </span>
        </div>
      )}

      {/* Stale-While-Revalidate Compiling Bar */}
      {isRunningRust && executeResult && (
        <div
          role="status"
          className="px-3.5 py-2 rounded-md bg-[#1A1D24] border border-[#E05A2B]/40 flex items-center gap-2.5 text-xs text-[#E5E7EB]"
        >
          <Loader2 className="w-3.5 h-3.5 text-[#E05A2B] animate-spin shrink-0" />
          <span>
            Re-compiling with{' '}
            {rustRuntime.executionBackend === 'local-rustc'
              ? `local rustc (${rustRuntime.rustEdition})`
              : `Rust Playground (${rustRuntime.rustEdition})`}
            ...
          </span>
        </div>
      )}

      {/* Empty / Ready State */}
      {!isRunningRust && !isCheckingDrill && !executeResult && (
        <div className="p-5 rounded-md bg-[#131518] border border-[#24272E] space-y-2.5">
          {activeDrill ? (
            <>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-mono text-[11px] text-[#E05A2B]">
                  {activeDrill.mode === 'fix-bug' ? 'Active Bug Drill' : 'Active Scratch Drill'}
                </span>
                <span className="text-sm font-semibold text-[#F3F4F6]">{activeDrill.title}</span>
              </div>
              <p className="text-[13px] leading-relaxed text-[#9CA3AF]">
                Click <strong className="text-[#ECEEF2] font-medium">Run with rustc</strong> (or
                press <code className="font-mono text-xs text-[#CBD1DC]">Ctrl+Enter</code>) to
                compile and automatically grade your solution against the drill spec—passing counts
                as coding proof for{' '}
                <strong className="text-emerald-300 font-medium">
                  {activeDrillSkillLabel ?? 'Mastery'}
                </strong>
                .
              </p>
              {activeDrill.requirements && activeDrill.requirements.length > 0 && (
                <ul className="pt-2 border-t border-[#24272E] space-y-1 text-xs text-[#B8BECB]">
                  {activeDrill.requirements.map((req, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <Circle
                        className="w-3 h-3 text-[#7D8594] shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <span>{req}</span>
                    </li>
                  ))}
                </ul>
              )}
            </>
          ) : (
            <>
              <h2 className="text-sm font-semibold text-[#ECEEF2]">Ready to compile with rustc</h2>
              <p className="text-[13px] leading-relaxed text-[#9CA3AF]">
                Click <strong className="text-[#ECEEF2] font-medium">Run with rustc</strong> (or
                press <code className="font-mono text-xs text-[#CBD1DC]">Ctrl+Enter</code>) to
                compile your code on the real Rust compiler and inspect{' '}
                <code className="font-mono text-xs text-[#CBD1DC]">stdout</code> and{' '}
                <code className="font-mono text-xs text-[#CBD1DC]">stderr</code>.
              </p>
            </>
          )}
        </div>
      )}

      {/* Execution Result */}
      {executeResult && (
        <div
          aria-busy={isRunningRust}
          className={`space-y-4 transition-opacity duration-150 ${
            isRunningRust ? 'opacity-55 pointer-events-none select-none' : 'opacity-100'
          }`}
        >
          {/* Status Header */}
          <div
            key={runSeq}
            className={`flex items-center justify-between gap-2 pb-2.5 px-1 -mx-1 rounded-sm border-b border-[#24272E] ${
              runSeq > 0 ? 'animate-flash' : ''
            }`}
          >
            <div className="flex items-center gap-2 text-xs font-semibold">
              {executeResult.error ? (
                <>
                  <AlertCircle className="w-4 h-4 text-red-400 shrink-0" aria-hidden="true" />
                  <span className="text-red-400">Compiler Service Error</span>
                </>
              ) : executeResult.success ? (
                <>
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
                  <span className="text-emerald-400">Compiled &amp; Ran</span>
                </>
              ) : (
                <>
                  <AlertCircle className="w-4 h-4 text-red-400 shrink-0" aria-hidden="true" />
                  <span className="text-red-400">Compilation / Runtime Failed</span>
                </>
              )}
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {isOutputStale && !isRunningRust && (
                <span className="text-[11px] font-medium text-amber-300/90 whitespace-nowrap">
                  Edited since last run
                </span>
              )}
              <span className="text-xs font-mono tabular-nums text-[#7D8594]">
                {executeResult.cached
                  ? `${executeResult.durationMs} ms · cached`
                  : `${executeResult.durationMs} ms`}
              </span>
              <button
                type="button"
                onClick={handleAskWhyClick}
                className="tactile-surface px-2 py-0.5 text-[11px] font-medium text-[#CBD1DC] hover:text-white bg-[#1D2028] hover:bg-[#262A35] border border-[#2C313E] rounded-[4px] whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#E05A2B]"
              >
                Ask why?
              </button>
            </div>
          </div>

          {/* Guided Mini-Task Specification Verification Banner + Itemized Checklist */}
          {taskVerification && !executeResult.error && (
            <div
              role="status"
              className={`p-3 rounded-md border space-y-2.5 text-xs ${
                taskVerification.status === 'pass'
                  ? 'bg-emerald-500/10 border-emerald-500/35 text-emerald-200'
                  : taskVerification.status === 'partial'
                    ? 'bg-amber-500/10 border-amber-500/35 text-amber-200'
                    : 'bg-[#1A1D24] border-[#2C313E] text-[#CBD1DC]'
              }`}
            >
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <div className="flex items-center gap-2 min-w-0">
                  {taskVerification.status === 'pass' ? (
                    <CheckCircle2
                      className="w-4 h-4 text-emerald-400 shrink-0"
                      aria-hidden="true"
                    />
                  ) : (
                    <AlertCircle
                      className={`w-4 h-4 shrink-0 ${
                        taskVerification.status === 'partial' ? 'text-amber-400' : 'text-[#9CA3AF]'
                      }`}
                      aria-hidden="true"
                    />
                  )}
                  <span className="leading-relaxed font-medium">
                    <InlineFormattedText text={taskVerification.message} />
                  </span>
                </div>

                {taskVerification.status === 'pass' && hasNextTaskInLesson && (
                  <button
                    type="button"
                    onClick={onLoadNextTask}
                    className="tactile-primary px-3 py-1.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-[4px] flex items-center gap-1.5 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-emerald-400"
                  >
                    <span>Load Next Step</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                )}

                {taskVerification.status === 'pass' && !hasNextTaskInLesson && onVerifyLessonMastery && (
                  <button
                    type="button"
                    onClick={onVerifyLessonMastery}
                    className="tactile-primary px-3 py-1.5 text-xs font-semibold text-white bg-[#E05A2B] hover:bg-[#EB6A3D] rounded-[4px] flex items-center gap-1.5 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#F38C63]"
                  >
                    <span>
                      {lessonId ? `Verify Lesson ${lessonId} Mastery` : 'Verify Mastery'}
                    </span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>

              {taskVerification.checks.length > 0 && (
                <ul
                  aria-label="Practice step specification checks"
                  className="pt-2 border-t border-white/10 space-y-1"
                >
                  {taskVerification.checks.map((chk, idx) => (
                    <li key={idx} className="flex items-start gap-2 text-[11px] leading-relaxed">
                      {chk.passed ? (
                        <CheckCircle2
                          className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                      ) : (
                        <Circle
                          className="w-3.5 h-3.5 text-amber-400/90 shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                      )}
                      <span className={chk.passed ? 'text-emerald-200/90' : 'text-[#E5E7EB]'}>
                        {chk.label}
                        {chk.detail && !chk.passed && (
                          <span className="text-amber-300/90"> — {chk.detail}</span>
                        )}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {/* Active AI Drill / Code Spec Verification Banner */}
          {((activeDrill && !taskVerification) || isCheckingDrill || Boolean(drillCheckResult)) &&
            !executeResult.error && (
              <div
                role="status"
                aria-label="AI Drill Specification Verification"
                className={`p-3.5 rounded-md border space-y-2.5 text-xs ${
                  isCheckingDrill
                    ? 'bg-[#191C24] border-[#E05A2B]/40 text-[#D8DCE4]'
                    : drillCheckResult?.verdict === 'pass'
                      ? 'bg-emerald-500/10 border-emerald-500/35 text-emerald-200'
                      : drillCheckResult?.verdict === 'needs-work'
                        ? 'bg-amber-500/10 border-amber-500/35 text-amber-200'
                        : 'bg-[#1A1D24] border-[#2C313E] text-[#CBD1DC]'
                }`}
              >
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2 min-w-0">
                    {isCheckingDrill ? (
                      <Loader2
                        className="w-4 h-4 text-[#E05A2B] animate-spin shrink-0"
                        aria-hidden="true"
                      />
                    ) : drillCheckResult?.verdict === 'pass' ? (
                      <CheckCircle2
                        className="w-4 h-4 text-emerald-400 shrink-0"
                        aria-hidden="true"
                      />
                    ) : (
                      <ClipboardCheck
                        className={`w-4 h-4 shrink-0 ${
                          drillCheckResult?.verdict === 'needs-work'
                            ? 'text-amber-400'
                            : 'text-[#E05A2B]'
                        }`}
                        aria-hidden="true"
                      />
                    )}
                    <div className="min-w-0">
                      <span className="font-mono text-[11px] text-[#E05A2B] mr-1.5">
                        {activeDrill
                          ? activeDrill.mode === 'fix-bug'
                            ? 'Bug Drill Spec'
                            : 'Scratch Drill Spec'
                          : 'Coach Spec Check'}
                      </span>
                      <span className="font-semibold text-[#F3F4F6]">
                        {activeDrill?.title ?? drillCheckResult?.title ?? 'Code Review & Spec Check'}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {isCheckingDrill && onCancelTutor ? (
                      <button
                        type="button"
                        onClick={onCancelTutor}
                        className="tactile-surface px-2 py-1 text-[11px] font-medium text-[#CBD1DC] hover:text-white bg-[#232732] hover:bg-[#2E3342] border border-[#343A4B] rounded-[4px] flex items-center gap-1"
                      >
                        <Square className="w-2.5 h-2.5 fill-current" aria-hidden="true" />
                        <span>Stop</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={onCheckDrillCode}
                        disabled={isTutorLoading}
                        className="tactile-surface px-2.5 py-1 text-[11px] font-semibold text-[#F3F4F6] bg-[#232734] hover:bg-[#2E3344] disabled:opacity-50 border border-[#363C4E] rounded-[4px] flex items-center gap-1.5 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#E05A2B]"
                      >
                        <ClipboardCheck
                          className="w-3.5 h-3.5 text-emerald-400"
                          aria-hidden="true"
                        />
                        <span>
                          {drillCheckResult?.fallback
                            ? 'Retry with AI'
                            : drillCheckResult
                              ? 'Re-check Spec'
                              : 'Check Against Drill Spec'}
                        </span>
                      </button>
                    )}
                  </div>
                </div>

                {isCheckingDrill ? (
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-mono text-[#9CA3AF]">
                      {tutorStatusText ||
                        'Grading your solution item-by-item against the specification...'}
                    </div>
                    {liveStreamBody && (
                      <p className="text-xs leading-relaxed text-[#CFD4DF] whitespace-pre-line">
                        <InlineFormattedText text={liveStreamBody} />
                      </p>
                    )}
                  </div>
                ) : drillCheckResult ? (
                  <div className="space-y-2.5">
                    {drillCheckResult.verdict === 'pass' && activeDrill && (
                      <div className="flex items-center gap-2 text-[11px] font-mono text-emerald-300 bg-emerald-500/10 border border-emerald-500/25 rounded-[4px] px-2.5 py-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>
                          Mastery credited · +coding proof for{' '}
                          {activeDrillSkillLabel ?? 'this skill'} (unlocks 85%+ tier)
                        </span>
                      </div>
                    )}
                    <p className="text-xs leading-relaxed text-[#E5E7EB] whitespace-pre-line">
                      <InlineFormattedText text={drillCheckResult.explanation} />
                    </p>
                    {drillCheckResult.checks && drillCheckResult.checks.length > 0 && (
                      <ul
                        aria-label="AI drill specification checks"
                        className="pt-2 border-t border-white/10 space-y-1"
                      >
                        {drillCheckResult.checks.map((chk, idx) => (
                          <li
                            key={idx}
                            className="flex items-start gap-2 text-[11px] leading-relaxed"
                          >
                            {chk.passed ? (
                              <CheckCircle2
                                className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5"
                                aria-hidden="true"
                              />
                            ) : (
                              <Circle
                                className="w-3.5 h-3.5 text-amber-400/90 shrink-0 mt-0.5"
                                aria-hidden="true"
                              />
                            )}
                            <span
                              className={chk.passed ? 'text-emerald-200/90' : 'text-[#F3F4F6]'}
                            >
                              {chk.label}
                              {chk.detail && !chk.passed && (
                                <span className="text-amber-300/90"> — {chk.detail}</span>
                              )}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                ) : activeDrill ? (
                  <div className="space-y-1.5 text-[11px] text-[#B8BECB]">
                    {!executeResult.success ? (
                      <p>
                        Fix the compiler error first, then run again — your solution will be
                        checked automatically against this drill&apos;s specification.
                      </p>
                    ) : (
                      <p>
                        Click <strong className="text-[#ECEEF2]">Check Against Drill Spec</strong>{' '}
                        to verify every requirement of this drill.
                      </p>
                    )}
                    {activeDrill.requirements && activeDrill.requirements.length > 0 && (
                      <ul className="pt-1.5 border-t border-white/10 space-y-1">
                        {activeDrill.requirements.map((req, idx) => (
                          <li key={idx} className="flex items-start gap-2">
                            <Circle
                              className="w-3 h-3 text-[#7D8594] shrink-0 mt-0.5"
                              aria-hidden="true"
                            />
                            <span>{req}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                ) : null}
              </div>
            )}

          {/* Network/Proxy Error */}
          {executeResult.error && (
            <div
              role="alert"
              className="p-3.5 rounded-md bg-red-500/10 border border-red-500/30 text-xs text-red-200 leading-relaxed"
            >
              {executeResult.error}
            </div>
          )}

          {/* Prominent Explain Error Action + Clickable Jump-to-Line + Instant 0 ms Quick Card */}
          {hasCompilerError && !executeResult.error && (
            <div className="p-3.5 rounded-md bg-[#1D1B1C] border border-red-500/35 space-y-3">
              <div className="flex items-start justify-between gap-3 flex-wrap">
                <div className="min-w-0 space-y-1.5 flex-1">
                  {errorDiagnostics.length > 0 ? (
                    errorDiagnostics.slice(0, 3).map((diag, idx) => (
                      <div key={idx} className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-semibold text-red-300">
                          {diag.code ? `${diag.code}: ` : ''}
                          {diag.message}
                        </span>
                        {diag.line !== null && (
                          <button
                            type="button"
                            onClick={() => onJumpToLine(diag.line!)}
                            className="tactile-surface px-2 py-0.5 text-[11px] font-mono text-[#F3F4F6] bg-red-500/20 hover:bg-red-500/35 border border-red-400/40 rounded-[4px] whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#E05A2B]"
                          >
                            Jump to Line {diag.line}
                          </button>
                        )}
                      </div>
                    ))
                  ) : (
                    <div className="text-xs font-semibold text-red-300">
                      rustc reported an error
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={onExplainError}
                  disabled={isTutorLoading}
                  className="tactile-primary px-3.5 py-2 text-xs font-semibold text-white bg-[#E05A2B] hover:bg-[#EB6A3D] disabled:opacity-60 rounded-[4px] flex items-center gap-1.5 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#F38C63]"
                >
                  {isTutorLoading && tutorLoadingMode === 'explain-error' ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <HelpCircle className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  <span>Explain This Error for a Beginner</span>
                </button>
              </div>

              {/* Instant 0 ms Quick Error Breakdown */}
              {quickCard &&
                !errorExplanation &&
                !(isTutorLoading && tutorLoadingMode === 'explain-error') && (
                  <div className="pt-2.5 border-t border-red-500/20 space-y-1">
                    <div className="flex items-center gap-1.5 text-[11px] font-mono text-[#F3A683]">
                      <Zap className="w-3 h-3 shrink-0" aria-hidden="true" />
                      <span>
                        Instant Guide · {quickCard.code} · {quickCard.specRef}
                      </span>
                    </div>
                    <p className="text-xs leading-relaxed text-[#D4D9E2]">
                      <InlineFormattedText text={quickCard.plainEnglish} />
                    </p>
                    <p className="text-xs leading-relaxed text-[#9CA3AF]">
                      <strong className="text-[#CBD1DC] font-medium">Quick check:</strong>{' '}
                      <InlineFormattedText text={quickCard.quickCheck} />
                    </p>
                  </div>
                )}
            </div>
          )}

          {/* Inline Beginner Error Explanation */}
          {tutorError && (
            <div
              role="alert"
              className="p-3.5 rounded-md bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200 leading-relaxed"
            >
              {tutorError}
            </div>
          )}

          {isTutorLoading && tutorLoadingMode === 'explain-error' && (
            <article
              aria-label="Streaming Beginner Error Explanation"
              className="animate-pop p-4 rounded-md bg-[#1A1D25] border border-[#303645] space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-mono text-[#E05A2B]">
                  <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" aria-hidden="true" />
                  <span>
                    {tutorStatusText || 'Beginner Coach · streaming tailored explanation...'}
                  </span>
                </div>
                {onCancelTutor && (
                  <button
                    type="button"
                    onClick={onCancelTutor}
                    className="tactile-surface px-2 py-0.5 text-[11px] font-medium text-[#CBD1DC] hover:text-white bg-[#232732] hover:bg-[#2E3342] border border-[#343A4B] rounded-[4px] flex items-center gap-1 shrink-0 focus-visible:outline-2 focus-visible:outline-[#E05A2B]"
                  >
                    <Square className="w-2.5 h-2.5 fill-current" aria-hidden="true" />
                    <span>Stop</span>
                  </button>
                )}
              </div>
              {liveStreamBody && (
                <p className="text-[13px] leading-relaxed text-[#CFD4DF] whitespace-pre-line">
                  <InlineFormattedText text={liveStreamBody} />
                </p>
              )}
            </article>
          )}

          {!isTutorLoading && errorExplanation && (
            <article
              aria-label="Beginner Error Explanation"
              className="animate-pop p-4 rounded-md bg-[#1A1D25] border border-[#303645] space-y-3"
            >
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="text-xs font-mono text-[#E05A2B]">
                    Beginner Coach · {errorExplanation.specCitations.join(' · ')}
                  </div>
                  {errorExplanation.fallback && (
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-[11px] font-mono text-amber-300/90">
                        Instant Offline Guide (AI busy)
                      </span>
                      <button
                        type="button"
                        onClick={onExplainError}
                        className="tactile-surface px-2 py-0.5 text-[11px] font-medium text-[#ECEEF2] hover:text-white bg-[#232732] hover:bg-[#2E3342] border border-[#343A4B] rounded-[4px] flex items-center gap-1 focus-visible:outline-2 focus-visible:outline-[#E05A2B]"
                      >
                        <RefreshCw className="w-3 h-3 text-[#E05A2B]" aria-hidden="true" />
                        <span>Retry with AI</span>
                      </button>
                    </div>
                  )}
                </div>
                <h3 className="text-sm font-semibold text-[#F3F4F6]">
                  {errorExplanation.title}
                </h3>
              </div>

              <p className="text-[13px] leading-relaxed text-[#CFD4DF] whitespace-pre-line">
                <InlineFormattedText text={errorExplanation.explanation} />
              </p>

              {errorExplanation.hints.length > 0 && (
                <div className="pt-2.5 border-t border-[#2A2F3D] space-y-1.5">
                  <div className="text-xs font-semibold text-[#ECEEF2]">Hints Toward the Fix</div>
                  <ul className="space-y-1.5 text-xs leading-relaxed text-[#B8BECB]">
                    {errorExplanation.hints.map((hint, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <span className="font-mono text-[#E05A2B] tabular-nums shrink-0">
                          {idx + 1}.
                        </span>
                        <span>
                          <InlineFormattedText text={hint} />
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </article>
          )}

          {/* Program stdout */}
          {executeResult.stdout && (
            <div className="space-y-1.5">
              <div className="text-xs font-semibold text-[#C4C9D4]">Standard Output (stdout)</div>
              <pre className="p-3.5 rounded-md bg-[#111214] border border-[#252932] font-mono text-xs leading-relaxed text-emerald-300 whitespace-pre-wrap break-words [overflow-wrap:anywhere] overflow-x-hidden">
                {executeResult.stdout}
              </pre>
            </div>
          )}

          {/* Compiler stderr */}
          {executeResult.stderr && (
            <div className="space-y-1.5">
              <div className="text-xs font-semibold text-[#C4C9D4]">
                Compiler Messages (stderr)
              </div>
              <pre className="p-3.5 rounded-md bg-[#111214] border border-[#252932] font-mono text-xs leading-relaxed text-[#D8DCE4] whitespace-pre-wrap break-words [overflow-wrap:anywhere] overflow-x-hidden">
                {executeResult.stderr}
              </pre>
            </div>
          )}

          {executeResult.success && !executeResult.stdout && !executeResult.error && (
            <div className="text-xs text-[#9CA3AF]">
              Program exited with status 0 and produced no stdout output.
            </div>
          )}
        </div>
      )}
    </>
  );
});
