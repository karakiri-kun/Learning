import { lazy, memo, Suspense, useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, Circle, Layers, Loader2 } from 'lucide-react';
import { getQuickErrorCard } from '../data/rustcQuickCards';
import { SKILL_FOCUS_META } from '../data/masteryBank';
import { resolveDrillSkillFocus } from '../utils/masteryEngine';
import { CompilerVerificationBanners } from './compiler/CompilerVerificationBanners';
import { CompilerErrorPanel } from './compiler/CompilerErrorPanel';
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
  code?: string;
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

const LazyRustTraceInspectorPanel = lazy(() =>
  import('./code/RustTraceInspectorPanel').then((m) => ({
    default: m.RustTraceInspectorPanel,
  }))
);

export const CompilerOutputView = memo(function CompilerOutputView({
  lessonId,
  code,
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
  const [isTraceOpen, setIsTraceOpen] = useState(false);
  const hasTraceableCode = Boolean(code && code.trim().length > 0);

  const traceToggleButton = hasTraceableCode ? (
    <button
      type="button"
      data-testid="rust-trace-toggle-btn"
      aria-pressed={isTraceOpen}
      onClick={() => setIsTraceOpen((open) => !open)}
      className={`tactile-surface min-h-7 px-2.5 py-1 text-xs font-medium rounded border inline-flex items-center gap-1.5 whitespace-nowrap ${
        isTraceOpen
          ? 'text-tone-info bg-tone-info/15 border-tone-info/40'
          : 'text-ink-secondary hover:text-ink-primary bg-surface-interactive hover:bg-surface-overlay border-strong'
      }`}
    >
      <Layers className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>Step Trace</span>
    </button>
  ) : null;

  const tracePanelNode =
    isTraceOpen && hasTraceableCode ? (
      <Suspense
        fallback={
          <div
            role="status"
            className="p-3 rounded-md bg-surface-elevated border border-subtle text-xs text-ink-muted flex items-center gap-2"
          >
            <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0 text-tone-info" aria-hidden="true" />
            <span>Loading Step Trace inspector...</span>
          </div>
        }
      >
        <LazyRustTraceInspectorPanel
          code={code!}
          onJumpToLine={onJumpToLine}
          onClose={() => setIsTraceOpen(false)}
        />
      </Suspense>
    ) : null;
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
          className="p-4 rounded-md bg-surface-elevated border border-strong flex items-center gap-3 text-sm text-ink-secondary"
        >
          <Loader2 className="w-4 h-4 text-[var(--course-accent)] animate-spin shrink-0" />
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
          className="px-3.5 py-2 rounded-md bg-surface-elevated border border-[var(--course-accent)]/40 flex items-center gap-2.5 text-xs text-ink-primary"
        >
          <Loader2 className="w-3.5 h-3.5 text-[var(--course-accent)] animate-spin shrink-0" />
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
        <div className="space-y-3">
          <div className="p-5 rounded-md bg-[var(--surface-editor)] border border-strong space-y-2.5">
            {activeDrill ? (
              <>
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono text-xs text-[var(--course-accent)]">
                      {activeDrill.mode === 'fix-bug' ? 'Active Bug Drill' : 'Active Scratch Drill'}
                      {activeDrill.verificationHarness ? ' · rustc assertions' : ''}
                    </span>
                    <span className="text-sm font-semibold text-ink-primary">{activeDrill.title}</span>
                  </div>
                  {traceToggleButton}
                </div>
                <p className="text-[13px] leading-relaxed text-ink-muted">
                  Click <strong className="text-ink-primary font-medium">Run with rustc</strong> (or
                  press <code className="font-mono text-xs text-ink-secondary">Ctrl+Enter</code>) to
                  compile and automatically grade your solution against the drill spec—passing counts
                  as coding proof for{' '}
                  <strong className="text-emerald-300 font-medium">
                    {activeDrillSkillLabel ?? 'Mastery'}
                  </strong>
                  .
                </p>
                {activeDrill.requirements && activeDrill.requirements.length > 0 && (
                  <ul className="pt-2 border-t border-subtle space-y-1 text-xs text-ink-secondary">
                    {activeDrill.requirements.map((req, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <Circle
                          className="w-3 h-3 text-ink-muted shrink-0 mt-0.5"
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
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <h2 className="text-sm font-semibold text-ink-primary">Ready to compile with rustc</h2>
                  {traceToggleButton}
                </div>
                <p className="text-[13px] leading-relaxed text-ink-muted">
                  Click <strong className="text-ink-primary font-medium">Run with rustc</strong> (or
                  press <code className="font-mono text-xs text-ink-secondary">Ctrl+Enter</code>) to
                  compile your code on the real Rust compiler and inspect{' '}
                  <code className="font-mono text-xs text-ink-secondary">stdout</code> and{' '}
                  <code className="font-mono text-xs text-ink-secondary">stderr</code>.
                </p>
              </>
            )}
          </div>
          {tracePanelNode}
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
            className={`flex items-center justify-between gap-2 pb-2.5 px-1 -mx-1 rounded-sm border-b border-subtle ${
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
                <span className="text-xs font-medium text-amber-300/90 whitespace-nowrap">
                  Edited since last run
                </span>
              )}
              <span className="text-xs font-mono tabular-nums text-ink-muted">
                {executeResult.cached
                  ? `${executeResult.durationMs} ms · cached`
                  : `${executeResult.durationMs} ms`}
              </span>
              {traceToggleButton}
              <button
                type="button"
                onClick={handleAskWhyClick}
                className="tactile-surface min-h-7 px-2.5 py-1 text-xs font-medium text-ink-secondary hover:text-white bg-surface-interactive hover:bg-white/[0.08] border border-strong rounded-[4px] whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[var(--course-accent)]"
              >
                Ask why?
              </button>
            </div>
          </div>

          {tracePanelNode}

          <CompilerVerificationBanners
            lessonId={lessonId}
            executeResult={executeResult}
            taskVerification={taskVerification}
            activeDrill={activeDrill}
            activeDrillSkillLabel={activeDrillSkillLabel}
            drillCheckResult={drillCheckResult}
            hasNextTaskInLesson={hasNextTaskInLesson}
            isCheckingDrill={isCheckingDrill}
            isTutorLoading={isTutorLoading}
            tutorStatusText={tutorStatusText}
            liveStreamBody={liveStreamBody}
            onLoadNextTask={onLoadNextTask}
            onVerifyLessonMastery={onVerifyLessonMastery}
            onCheckDrillCode={onCheckDrillCode}
            onCancelTutor={onCancelTutor}
          />

          {/* Network/Proxy Error */}
          {executeResult.error && (
            <div
              role="alert"
              className="p-3.5 rounded-md bg-red-500/10 border border-red-500/30 text-xs text-red-200 leading-relaxed"
            >
              {executeResult.error}
            </div>
          )}

          <CompilerErrorPanel
            hasCompilerError={hasCompilerError}
            hasServiceError={Boolean(executeResult.error)}
            errorDiagnostics={errorDiagnostics}
            quickCard={quickCard}
            isTutorLoading={isTutorLoading}
            tutorLoadingMode={tutorLoadingMode}
            tutorStatusText={tutorStatusText}
            liveStreamBody={liveStreamBody}
            tutorError={tutorError}
            errorExplanation={errorExplanation}
            onExplainError={onExplainError}
            onCancelTutor={onCancelTutor}
            onJumpToLine={onJumpToLine}
          />

          {/* Program stdout */}
          {executeResult.stdout && (
            <div className="space-y-1.5">
              <div className="text-xs font-semibold text-ink-secondary">Standard Output (stdout)</div>
              <pre className="p-3.5 rounded-md bg-[var(--surface-code)] border border-strong font-mono text-xs leading-relaxed text-emerald-300 whitespace-pre-wrap break-words [overflow-wrap:anywhere] overflow-x-hidden">
                {executeResult.stdout}
              </pre>
            </div>
          )}

          {/* Compiler stderr */}
          {executeResult.stderr && (
            <div className="space-y-1.5">
              <div className="text-xs font-semibold text-ink-secondary">
                Compiler Messages (stderr)
              </div>
              <pre className="p-3.5 rounded-md bg-[var(--surface-code)] border border-strong font-mono text-xs leading-relaxed text-ink-primary whitespace-pre-wrap break-words [overflow-wrap:anywhere] overflow-x-hidden">
                {executeResult.stderr}
              </pre>
            </div>
          )}

          {executeResult.success && !executeResult.stdout && !executeResult.error && (
            <div className="text-xs text-ink-muted">
              Program exited with status 0 and produced no stdout output.
            </div>
          )}
        </div>
      )}
    </>
  );
});
