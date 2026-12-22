import { HelpCircle, Loader2, RefreshCw, Square, Zap } from 'lucide-react';
import { InlineFormattedText } from '../InlineFormattedText';
import type { QuickErrorCard, RustcDiagnostic, TutorMode, TutorResponse } from '../../types/workbench';

interface CompilerErrorPanelProps {
  hasCompilerError: boolean;
  hasServiceError: boolean;
  errorDiagnostics: RustcDiagnostic[];
  quickCard: QuickErrorCard | null;
  isTutorLoading: boolean;
  tutorLoadingMode: TutorMode | null;
  tutorStatusText: string;
  liveStreamBody: string;
  tutorError: string | null;
  errorExplanation: TutorResponse | null;
  onExplainError: () => void;
  onCancelTutor?: () => void;
  onJumpToLine: (line: number) => void;
}

export function CompilerErrorPanel({
  hasCompilerError,
  hasServiceError,
  errorDiagnostics,
  quickCard,
  isTutorLoading,
  tutorLoadingMode,
  tutorStatusText,
  liveStreamBody,
  tutorError,
  errorExplanation,
  onExplainError,
  onCancelTutor,
  onJumpToLine,
}: CompilerErrorPanelProps) {
  return (
    <>
      {/* Prominent Explain Error Action + Clickable Jump-to-Line + Instant 0 ms Quick Card */}
      {hasCompilerError && !hasServiceError && (
        <div className="p-3.5 rounded-md bg-rose-950/35 border border-red-500/35 space-y-3">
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
                        className="tactile-surface px-2 py-0.5 text-[11px] font-mono text-ink-primary bg-red-500/20 hover:bg-red-500/35 border border-red-400/40 rounded-[4px] whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[var(--course-accent)]"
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
              className="tactile-primary px-3.5 py-2 text-xs font-semibold text-white bg-[var(--course-accent)] hover:brightness-110 disabled:opacity-60 rounded-[4px] flex items-center gap-1.5 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[var(--course-accent)]"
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
                <div className="flex items-center gap-1.5 text-[11px] font-mono text-[var(--course-accent)]">
                  <Zap className="w-3 h-3 shrink-0" aria-hidden="true" />
                  <span>
                    Instant Guide · {quickCard.code} · {quickCard.specRef}
                  </span>
                </div>
                <p className="text-xs leading-relaxed text-ink-secondary">
                  <InlineFormattedText text={quickCard.plainEnglish} />
                </p>
                <p className="text-xs leading-relaxed text-ink-muted">
                  <strong className="text-ink-secondary font-medium">Quick check:</strong>{' '}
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
          className="animate-pop p-4 rounded-md bg-surface-elevated border border-strong space-y-2"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-mono text-[var(--course-accent)]">
              <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" aria-hidden="true" />
              <span>
                {tutorStatusText || 'Beginner Coach · streaming tailored explanation...'}
              </span>
            </div>
            {onCancelTutor && (
              <button
                type="button"
                onClick={onCancelTutor}
                className="tactile-surface px-2 py-0.5 text-[11px] font-medium text-ink-secondary hover:text-white bg-surface-overlay hover:bg-surface-interactive border border-strong rounded-[4px] flex items-center gap-1 shrink-0 focus-visible:outline-2 focus-visible:outline-[var(--course-accent)]"
              >
                <Square className="w-2.5 h-2.5 fill-current" aria-hidden="true" />
                <span>Stop</span>
              </button>
            )}
          </div>
          {liveStreamBody && (
            <p className="text-[13px] leading-relaxed text-ink-secondary whitespace-pre-line">
              <InlineFormattedText text={liveStreamBody} />
            </p>
          )}
        </article>
      )}

      {!isTutorLoading && errorExplanation && (
        <article
          aria-label="Beginner Error Explanation"
          className="animate-pop p-4 rounded-md bg-surface-elevated border border-strong space-y-3"
        >
          <div className="space-y-1">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="text-xs font-mono text-[var(--course-accent)]">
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
                    className="tactile-surface px-2 py-0.5 text-[11px] font-medium text-ink-primary hover:text-white bg-surface-overlay hover:bg-surface-interactive border border-strong rounded-[4px] flex items-center gap-1 focus-visible:outline-2 focus-visible:outline-[var(--course-accent)]"
                  >
                    <RefreshCw className="w-3 h-3 text-[var(--course-accent)]" aria-hidden="true" />
                    <span>Retry with AI</span>
                  </button>
                </div>
              )}
            </div>
            <h3 className="text-sm font-semibold text-ink-primary">
              {errorExplanation.title}
            </h3>
          </div>

          <p className="text-[13px] leading-relaxed text-ink-secondary whitespace-pre-line">
            <InlineFormattedText text={errorExplanation.explanation} />
          </p>

          {errorExplanation.hints.length > 0 && (
            <div className="pt-2.5 border-t border-subtle space-y-1.5">
              <div className="text-xs font-semibold text-ink-primary">Hints Toward the Fix</div>
              <ul className="space-y-1.5 text-xs leading-relaxed text-ink-secondary">
                {errorExplanation.hints.map((hint, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="font-mono text-[var(--course-accent)] tabular-nums shrink-0">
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
    </>
  );
}
