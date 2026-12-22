import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Circle,
  ClipboardCheck,
  Loader2,
  Square,
} from 'lucide-react';
import { InlineFormattedText } from '../InlineFormattedText';
import { useCourseHubState } from '../../context/courseHubContext';
import { getCourseDisplayLessonNumber } from '../../hooks/progress/courseLessonScope';
import type {
  ActiveDrillContext,
  RustExecuteResult,
  TaskVerificationResult,
  TutorResponse,
} from '../../types/workbench';

interface CompilerVerificationBannersProps {
  lessonId?: number;
  executeResult: RustExecuteResult;
  taskVerification: TaskVerificationResult | null;
  activeDrill: ActiveDrillContext | null;
  activeDrillSkillLabel: string | null;
  drillCheckResult: TutorResponse | null;
  hasNextTaskInLesson: boolean;
  isCheckingDrill: boolean;
  isTutorLoading: boolean;
  tutorStatusText: string;
  liveStreamBody: string;
  onLoadNextTask: () => void;
  onVerifyLessonMastery?: () => void;
  onCheckDrillCode: () => void;
  onCancelTutor?: () => void;
}

export function CompilerVerificationBanners({
  lessonId,
  executeResult,
  taskVerification,
  activeDrill,
  activeDrillSkillLabel,
  drillCheckResult,
  hasNextTaskInLesson,
  isCheckingDrill,
  isTutorLoading,
  tutorStatusText,
  liveStreamBody,
  onLoadNextTask,
  onVerifyLessonMastery,
  onCheckDrillCode,
  onCancelTutor,
}: CompilerVerificationBannersProps) {
  if (executeResult.error) return null;

  const { activeCourseId } = useCourseHubState();
  const displayLessonNumber = lessonId ? getCourseDisplayLessonNumber(lessonId, activeCourseId) : undefined;
  return (
    <>
      {/* Guided Mini-Task Specification Verification Banner + Itemized Checklist */}
      {taskVerification && (
        <div
          role="status"
          className={`p-3 rounded-md border space-y-2.5 text-xs ${
            taskVerification.status === 'pass'
              ? 'bg-emerald-500/10 border-emerald-500/35 text-emerald-200'
              : taskVerification.status === 'partial'
                ? 'bg-amber-500/10 border-amber-500/35 text-amber-200'
                : 'bg-surface-elevated border-strong text-ink-secondary'
          }`}
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
            <div className="flex items-start gap-2 min-w-0 flex-1">
              {taskVerification.status === 'pass' ? (
                <CheckCircle2
                  className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
              ) : (
                <AlertCircle
                  className={`w-4 h-4 shrink-0 mt-0.5 ${
                    taskVerification.status === 'partial' ? 'text-amber-400' : 'text-ink-muted'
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
                className="tactile-primary px-3 py-1.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-[4px] flex items-center gap-1.5 whitespace-nowrap shrink-0 self-end sm:self-center focus-visible:outline-2 focus-visible:outline-emerald-400"
              >
                <span>Load Next Step</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}

            {taskVerification.status === 'pass' && !hasNextTaskInLesson && onVerifyLessonMastery && (
              <button
                type="button"
                onClick={onVerifyLessonMastery}
                className="tactile-primary px-3 py-1.5 text-xs font-semibold text-white bg-[var(--course-accent)] hover:brightness-110 rounded-[4px] flex items-center gap-1.5 whitespace-nowrap shrink-0 self-end sm:self-center focus-visible:outline-2 focus-visible:outline-[var(--course-accent)]"
              >
                <span>
                  {displayLessonNumber ? `Verify Lesson ${displayLessonNumber} Mastery` : 'Verify Mastery'}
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
                  <span className={chk.passed ? 'text-emerald-200/90' : 'text-ink-primary'}>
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
      {((activeDrill && !taskVerification) || isCheckingDrill || Boolean(drillCheckResult)) && (
        <div
          role="status"
          aria-label="AI Drill Specification Verification"
          className={`p-3.5 rounded-md border space-y-2.5 text-xs ${
            isCheckingDrill
              ? 'bg-surface-elevated border-[var(--course-accent)]/40 text-ink-secondary'
              : drillCheckResult?.verdict === 'pass'
                ? 'bg-emerald-500/10 border-emerald-500/35 text-emerald-200'
                : drillCheckResult?.verdict === 'needs-work'
                  ? 'bg-amber-500/10 border-amber-500/35 text-amber-200'
                  : 'bg-surface-elevated border-strong text-ink-secondary'
          }`}
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-start gap-2 min-w-0 flex-1">
              {isCheckingDrill ? (
                <Loader2
                  className="w-4 h-4 text-[var(--course-accent)] animate-spin shrink-0 mt-0.5"
                  aria-hidden="true"
                />
              ) : drillCheckResult?.verdict === 'pass' ? (
                <CheckCircle2
                  className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
              ) : (
                <ClipboardCheck
                  className={`w-4 h-4 shrink-0 mt-0.5 ${
                    drillCheckResult?.verdict === 'needs-work'
                      ? 'text-amber-400'
                      : 'text-[var(--course-accent)]'
                  }`}
                  aria-hidden="true"
                />
              )}
              <div className="min-w-0">
                <span className="font-mono text-[11px] text-[var(--course-accent)] mr-1.5">
                  {activeDrill
                    ? activeDrill.mode === 'fix-bug'
                      ? 'Bug Drill Spec'
                      : 'Scratch Drill Spec'
                    : 'Coach Spec Check'}
                </span>
                <span className="font-semibold text-ink-primary">
                  {activeDrill?.title ?? drillCheckResult?.title ?? 'Code Review & Spec Check'}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
              {isCheckingDrill && onCancelTutor ? (
                <button
                  type="button"
                  onClick={onCancelTutor}
                  className="tactile-surface px-2 py-1 text-[11px] font-medium text-ink-secondary hover:text-white bg-surface-overlay hover:bg-surface-interactive border border-strong rounded-[4px] flex items-center gap-1"
                >
                  <Square className="w-2.5 h-2.5 fill-current" aria-hidden="true" />
                  <span>Stop</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onCheckDrillCode}
                  disabled={isTutorLoading}
                  className="tactile-surface px-2.5 py-1 text-[11px] font-semibold text-ink-primary bg-surface-overlay hover:bg-surface-interactive disabled:opacity-50 border border-strong rounded-[4px] flex items-center gap-1.5 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[var(--course-accent)]"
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
              <div className="text-[11px] font-mono text-ink-muted">
                {tutorStatusText ||
                  'Grading your solution item-by-item against the specification...'}
              </div>
              {liveStreamBody && (
                <p className="text-xs leading-relaxed text-ink-secondary whitespace-pre-line">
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
              <p className="text-xs leading-relaxed text-ink-primary whitespace-pre-line">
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
                        className={chk.passed ? 'text-emerald-200/90' : 'text-ink-primary'}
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
            <div className="space-y-1.5 text-[11px] text-ink-secondary">
              {!executeResult.success ? (
                <p>
                  Fix the compiler error first, then run again — your solution will be
                  checked automatically against this drill&apos;s specification.
                </p>
              ) : (
                <p>
                  Click <strong className="text-ink-primary">Check Against Drill Spec</strong>{' '}
                  to verify every requirement of this drill.
                </p>
              )}
              {activeDrill.requirements && activeDrill.requirements.length > 0 && (
                <ul className="pt-1.5 border-t border-white/10 space-y-1">
                  {activeDrill.requirements.map((req, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <Circle
                        className="w-3 h-3 text-[var(--text-muted)] shrink-0 mt-0.5"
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
    </>
  );
}
