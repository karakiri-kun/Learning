import { memo, type RefObject } from 'react';
import {
  AlertCircle,
  ArrowUpLeft,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Circle,
  Loader2,
  Square,
} from 'lucide-react';
import { formatRustCode } from '../../utils/rustFormatter';
import { InlineFormattedText } from '../InlineFormattedText';
import type {
  ActiveDrillContext,
  LessonSpec,
  TutorMode,
  TutorResponse,
} from '../../types/workbench';

interface DrillResultCardsProps {
  activeLesson: LessonSpec;
  activeDrill: ActiveDrillContext | null;
  isTutorLoading: boolean;
  tutorLoadingMode: TutorMode | null;
  tutorStatusText: string | null;
  liveStreamBody: string;
  drillCheckResult: TutorResponse | null;
  drillResponse: TutorResponse | null;
  isPreviewingDifferentDrill: boolean;
  justLoadedDrill: boolean;
  revealedHints: number;
  checkCardRef: RefObject<HTMLDivElement | null>;
  onCancelTutor?: () => void;
  onLoadDrillClick: (resp: TutorResponse) => void;
  onToggleHint: () => void;
}

export const DrillResultCards = memo(function DrillResultCards({
  activeLesson,
  activeDrill,
  isTutorLoading,
  tutorLoadingMode,
  tutorStatusText,
  liveStreamBody,
  drillCheckResult,
  drillResponse,
  isPreviewingDifferentDrill,
  justLoadedDrill,
  revealedHints,
  checkCardRef,
  onCancelTutor,
  onLoadDrillClick,
  onToggleHint,
}: DrillResultCardsProps) {
  return (
    <>
      {/* Streaming Spec Verification */}
      <div ref={checkCardRef}>
        {isTutorLoading && tutorLoadingMode === 'check-code' && (
          <article
            aria-label="Streaming Code Review"
            className="animate-pop p-3.5 rounded-md bg-surface-panel border border-emerald-500/35 space-y-2"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-mono text-emerald-400">
                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" aria-hidden="true" />
                <span>
                  {tutorStatusText ||
                    (activeDrill
                      ? `Grading solution against "${activeDrill.title}"...`
                      : `Reviewing your code against Lesson ${activeLesson.id}...`)}
                </span>
              </div>
              {onCancelTutor && (
                <button
                  type="button"
                  onClick={onCancelTutor}
                  className="px-2 py-0.5 text-[11px] font-medium text-ink-secondary hover:text-white bg-surface-elevated hover:bg-surface-interactive border border-strong rounded-[4px] flex items-center gap-1 shrink-0"
                >
                  <Square className="w-2.5 h-2.5 fill-current" aria-hidden="true" />
                  <span>Stop</span>
                </button>
              )}
            </div>
            {liveStreamBody && (
              <p className="text-xs leading-relaxed text-ink-secondary whitespace-pre-line">
                <InlineFormattedText text={liveStreamBody} />
              </p>
            )}
          </article>
        )}

        {/* Dedicated Code / Spec Verification Result Card */}
        {!(isTutorLoading && tutorLoadingMode === 'check-code') && drillCheckResult && (
          <article
            aria-label="Specification Verification Result"
            className={`animate-pop p-3.5 rounded-md border space-y-2.5 ${
              drillCheckResult.verdict === 'pass'
                ? 'bg-emerald-500/10 border-emerald-500/35'
                : 'bg-amber-500/10 border-amber-500/35'
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="space-y-0.5 min-w-0">
                <div className="text-[11px] font-mono text-[var(--course-accent)]">
                  Spec Check ·{' '}
                  {drillCheckResult.specCitations.join(' · ') ||
                    activeLesson.sections.join(' · ')}
                  {drillCheckResult.compilerVerified ? ' · rustc assertions' : ''}
                </div>
                <h3 className="text-sm font-semibold text-ink-primary">
                  {drillCheckResult.title}
                </h3>
              </div>
              <span
                className={`text-xs font-semibold flex items-center gap-1 whitespace-nowrap shrink-0 ${
                  drillCheckResult.verdict === 'pass' ? 'text-emerald-400' : 'text-amber-300'
                }`}
              >
                {drillCheckResult.verdict === 'pass' ? (
                  <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <AlertCircle className="w-4 h-4" aria-hidden="true" />
                )}
                <span>
                  {drillCheckResult.verdict === 'pass' ? 'Spec Passed' : 'Needs Adjustment'}
                </span>
              </span>
            </div>

            <p className="text-xs leading-relaxed text-ink-secondary whitespace-pre-line">
              <InlineFormattedText text={drillCheckResult.explanation} />
            </p>

            {drillCheckResult.checks && drillCheckResult.checks.length > 0 && (
              <ul
                aria-label="Drill specification checks"
                className="pt-2 border-t border-white/10 space-y-1.5"
              >
                {drillCheckResult.checks.map((chk, idx) => (
                  <li key={idx} className="flex items-start gap-2 text-xs leading-relaxed">
                    {chk.passed ? (
                      <CheckCircle2
                        className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                    ) : (
                      <Circle
                        className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                    )}
                    <span className={chk.passed ? 'text-emerald-200' : 'text-ink-primary'}>
                      {chk.label}
                      {chk.detail && !chk.passed && (
                        <span className="text-amber-300"> — {chk.detail}</span>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </article>
        )}
      </div>

      {/* Drill Generation Spinner */}
      {isTutorLoading &&
        (tutorLoadingMode === 'scratch-challenge' || tutorLoadingMode === 'fix-bug') && (
          <div
            role="status"
            className="p-3.5 rounded-md bg-surface-panel border border-subtle flex items-center justify-between gap-3 text-xs text-ink-secondary"
          >
            <div className="flex items-center gap-2.5">
              <Loader2 className="w-4 h-4 text-[var(--course-accent)] animate-spin shrink-0" />
              <span>
                {tutorLoadingMode === 'fix-bug'
                  ? 'Generating and compiler-verifying a fresh bug drill...'
                  : 'Generating and compiler-verifying a fresh coding challenge...'}
              </span>
            </div>
            {onCancelTutor && (
              <button
                type="button"
                onClick={onCancelTutor}
                className="px-2 py-0.5 text-[11px] font-medium text-ink-secondary hover:text-white bg-surface-elevated hover:bg-surface-interactive border border-strong rounded-[4px] flex items-center gap-1 shrink-0"
              >
                <Square className="w-2.5 h-2.5 fill-current" aria-hidden="true" />
                <span>Stop</span>
              </button>
            )}
          </div>
        )}

      {/* Active Generated Drill Prompt Card */}
      {!(
        isTutorLoading &&
        (tutorLoadingMode === 'scratch-challenge' || tutorLoadingMode === 'fix-bug')
      ) &&
        drillResponse && (
          <article
            key={drillResponse.title}
            aria-label="AI Drill Lab Result"
            className="animate-pop p-3.5 rounded-md bg-surface-panel border border-subtle space-y-3"
          >
            <div className="space-y-1">
              <div className="flex items-center justify-between gap-2 text-xs flex-wrap">
                <span className="font-mono text-[11px] text-[var(--course-accent)] truncate">
                  {drillResponse.mode === 'fix-bug'
                    ? 'Fix-the-Type-Error'
                    : 'Write-from-Scratch'}{' '}
                  ·{' '}
                  {drillResponse.specCitations.join(' · ') ||
                    activeLesson.sections.join(' · ')}
                  {drillResponse.verificationHarness
                    ? ' · rustc assertions'
                    : drillResponse.compilerVerified
                      ? ' · rustc verified'
                      : ''}
                </span>
                {isPreviewingDifferentDrill && (
                  <span className="text-[11px] font-mono text-amber-300 whitespace-nowrap shrink-0">
                    Preview
                  </span>
                )}
              </div>
              <h3 className="text-sm font-semibold text-ink-primary">
                <InlineFormattedText text={drillResponse.title} />
              </h3>
            </div>

            <p className="text-xs leading-relaxed text-ink-secondary whitespace-pre-line">
              <InlineFormattedText text={drillResponse.explanation} />
            </p>

            {drillResponse.requirements && drillResponse.requirements.length > 0 && (
              <div className="p-3 rounded bg-surface-elevated border border-subtle space-y-1.5">
                <div className="text-[11px] font-mono text-[var(--course-accent)]">
                  Problem Specification Requirements
                </div>
                <ul className="space-y-1 text-xs leading-relaxed text-ink-secondary">
                  {drillResponse.requirements.map((req, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="font-mono text-[var(--course-accent)] tabular-nums shrink-0">
                        {idx + 1}.
                      </span>
                      <span>
                        <InlineFormattedText text={req} />
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {drillResponse.starterCode && (
              <div className="space-y-2 pt-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-ink-muted">
                    Drill Starter Code
                  </span>
                  <button
                    type="button"
                    data-testid="load-drill-btn"
                    onClick={() => onLoadDrillClick(drillResponse)}
                    className={`tactile-primary px-3 py-1.5 text-xs font-semibold text-white rounded-[4px] flex items-center gap-1.5 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[var(--course-accent)] ${
                      justLoadedDrill
                        ? 'bg-emerald-600 hover:bg-emerald-500'
                        : 'bg-[var(--course-accent)] hover:brightness-110'
                    }`}
                  >
                    {justLoadedDrill ? (
                      <>
                        <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Loaded</span>
                      </>
                    ) : (
                      <>
                        <ArrowUpLeft className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Load into Editor</span>
                      </>
                    )}
                  </button>
                </div>
                <pre className="p-3 rounded bg-surface-elevated border border-subtle font-mono text-xs leading-relaxed text-ink-secondary whitespace-pre-wrap break-words [overflow-wrap:anywhere] overflow-y-auto overflow-x-hidden max-h-56">
                  {formatRustCode(drillResponse.starterCode)}
                </pre>
              </div>
            )}

            {drillResponse.hints.length > 0 && (
              <div className="pt-2 border-t border-subtle space-y-2">
                <button
                  type="button"
                  onClick={onToggleHint}
                  className="text-xs font-medium text-ink-secondary hover:text-white flex items-center gap-1.5"
                >
                  {revealedHints === 0 ? (
                    <>
                      <ChevronDown
                        className="w-3.5 h-3.5 text-[var(--course-accent)]"
                        aria-hidden="true"
                      />
                      <span>Reveal Hint 1 of {drillResponse.hints.length}</span>
                    </>
                  ) : revealedHints < drillResponse.hints.length ? (
                    <>
                      <ChevronDown
                        className="w-3.5 h-3.5 text-[var(--course-accent)]"
                        aria-hidden="true"
                      />
                      <span>
                        Reveal Hint {revealedHints + 1} of {drillResponse.hints.length}
                      </span>
                    </>
                  ) : (
                    <>
                      <ChevronUp
                        className="w-3.5 h-3.5 text-[var(--course-accent)]"
                        aria-hidden="true"
                      />
                      <span>Hide Hints</span>
                    </>
                  )}
                </button>

                {revealedHints > 0 && (
                  <ul className="space-y-1.5 text-xs leading-relaxed text-ink-secondary">
                    {drillResponse.hints.slice(0, revealedHints).map((hint, idx) => (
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
                )}
              </div>
            )}
          </article>
        )}
    </>
  );
});
