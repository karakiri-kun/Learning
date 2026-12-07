import { memo } from 'react';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Circle,
  Lock,
  Play,
} from 'lucide-react';
import { buildTaskConceptualNudge } from '../../utils/guideMasteryDirective';
import type { LessonSpec, MiniTask, TaskMasteryEvidence } from '../../types/workbench';
import { InlineFormattedText } from '../InlineFormattedText';

export interface GuidedPracticeStepCardProps {
  task: MiniTask;
  lesson: LessonSpec;
  accentColor: string;
  isStale: boolean;
  isDone: boolean;
  isLoaded: boolean;
  isSelected: boolean;
  isJustLoaded: boolean;
  evidence?: TaskMasteryEvidence;
  hintStage: 0 | 1 | 2;
  attempts: number;
  showContinueToPredictCta: boolean;
  onSelectAndLoadStep: (task: MiniTask, forceLoad?: boolean) => void;
  onPrefetchCode?: (code: string) => void;
  onToggleNudge: (taskId: string) => void;
  onRevealSyntaxHint: (taskId: string) => void;
  onContinueToPredict: () => void;
}

export const GuidedPracticeStepCard = memo(function GuidedPracticeStepCard({
  task,
  lesson,
  accentColor,
  isStale,
  isDone,
  isLoaded,
  isSelected,
  isJustLoaded,
  evidence,
  hintStage,
  attempts,
  showContinueToPredictCta,
  onSelectAndLoadStep,
  onPrefetchCode,
  onToggleNudge,
  onRevealSyntaxHint,
  onContinueToPredict,
}: GuidedPracticeStepCardProps) {
  const conceptualNudge = buildTaskConceptualNudge(task, lesson);

  return (
    <div
      data-testid={`task-card-${task.id}`}
      data-stale={isStale ? 'true' : 'false'}
      className={`transition-colors ${
        isSelected ? 'bg-white/[0.025]' : 'hover:bg-white/[0.015]'
      }`}
    >
      {/* Step Header Row — Sibling Semantic Buttons (Zero Interactive Nesting) */}
      <div className="py-2.5 px-2.5 flex items-center justify-between gap-3">
        <button
          type="button"
          aria-expanded={isSelected}
          onClick={() => onSelectAndLoadStep(task, false)}
          className="flex-1 min-h-9 text-left flex items-center gap-3 min-w-0 rounded focus-visible:outline-2 focus-visible:outline-[var(--course-accent)]"
        >
          {isStale ? (
            <Lock className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />
          ) : isDone && evidence && evidence.independence !== 'manual' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
          ) : isSelected ? (
            <Play
              className="w-3.5 h-3.5 fill-current shrink-0"
              style={{ color: accentColor }}
              aria-hidden="true"
            />
          ) : (
            <Circle className="w-4 h-4 text-white/25 shrink-0" aria-hidden="true" />
          )}

          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
              <span
                className="font-mono font-medium"
                style={isSelected ? { color: accentColor } : undefined}
              >
                0{task.stepNumber}
              </span>
              <span aria-hidden="true" className="text-white/20">
                ·
              </span>
              <span>{task.level}</span>
              {isLoaded && !isDone && (
                <>
                  <span aria-hidden="true" className="text-white/20">
                    ·
                  </span>
                  <span className="text-emerald-400 font-medium">In Editor</span>
                </>
              )}
              {isDone && (
                <>
                  <span aria-hidden="true" className="text-white/20">
                    ·
                  </span>
                  <span className="text-emerald-400">Verified</span>
                </>
              )}
            </div>
            <h3
              className={`text-[14px] leading-snug mt-0.5 ${
                isSelected ? 'font-semibold text-[var(--text-primary)]' : 'font-medium text-[var(--text-secondary)]'
              }`}
            >
              {task.title}
            </h3>
          </div>
        </button>

        <button
          type="button"
          data-testid={`load-task-${task.id}`}
          onClick={() => onSelectAndLoadStep(task, true)}
          onPointerEnter={() => onPrefetchCode?.(task.starterCode)}
          onFocus={() => onPrefetchCode?.(task.starterCode)}
          className={`min-h-8 px-2.5 py-1.5 text-xs font-medium rounded-md inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-[var(--course-accent)] ${
            isJustLoaded
              ? 'text-emerald-300 bg-emerald-500/10'
              : isStale
                ? 'text-amber-200 bg-amber-500/15 hover:bg-amber-500/25'
                : isDone
                  ? 'text-[var(--text-muted)] hover:text-white hover:bg-white/[0.06]'
                  : isLoaded
                    ? 'text-[var(--text-primary)] bg-white/[0.06]'
                    : 'text-[var(--text-secondary)] hover:text-white hover:bg-white/[0.06]'
          }`}
        >
          {isJustLoaded ? (
            <>
              <Check className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
              <span>Loaded</span>
            </>
          ) : (
            <>
              <span>
                {isStale
                  ? 'Reload Updated Step'
                  : isDone
                    ? 'Practice Fresh'
                    : isLoaded
                      ? 'Ready'
                      : 'Load'}
              </span>
              {!isLoaded && (
                <ArrowRight
                  className="w-3 h-3"
                  style={{ color: accentColor }}
                  aria-hidden="true"
                />
              )}
            </>
          )}
        </button>
      </div>

      {/* Inline Expanded Instructions for the Active Step */}
      {isSelected && (
        <div
          data-testid="active-step-guide-bubble"
          className="pl-9 pr-3 pb-4 pt-1 space-y-3"
        >
          <p className="text-[13.5px] leading-relaxed text-[var(--text-secondary)]">
            <InlineFormattedText text={task.goal} />
          </p>

          <div className="text-xs text-[var(--text-muted)] leading-relaxed">
            <span>Verifier check: </span>
            <span className="text-[var(--text-primary)]">
              <InlineFormattedText text={task.expectedCue} />
            </span>
          </div>

          <div className="flex items-center justify-between gap-2 flex-wrap pt-0.5">
            <button
              type="button"
              onClick={() => onToggleNudge(task.id)}
              aria-expanded={hintStage > 0}
              className="min-h-8 text-xs text-[var(--text-muted)] hover:text-white transition-colors inline-flex items-center gap-1"
            >
              <span>{hintStage > 0 ? 'Hide nudge' : 'Need a nudge?'}</span>
              {hintStage > 0 ? (
                <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
              )}
            </button>

            {showContinueToPredictCta && (
              <button
                type="button"
                onClick={onContinueToPredict}
                style={{ backgroundColor: accentColor }}
                className="tactile-primary min-h-8 px-3 py-1.5 text-xs font-semibold text-white rounded-md inline-flex items-center gap-1.5 hover:brightness-110 transition-all"
              >
                <span>Continue to Predict Output</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          {hintStage >= 1 && (
            <div className="p-3 rounded-md bg-[var(--surface-code)] border border-[var(--border-subtle)] space-y-2 text-xs leading-relaxed text-[var(--text-secondary)]">
              <div>
                <span className="font-semibold text-sky-300">Conceptual nudge: </span>
                {conceptualNudge}
              </div>

              {hintStage === 1 ? (
                <div className="flex items-center justify-between gap-2 pt-1 flex-wrap">
                  {attempts >= 1 ? (
                    <button
                      type="button"
                      onClick={() => onRevealSyntaxHint(task.id)}
                      style={{ color: accentColor }}
                      className="text-xs font-medium hover:brightness-125"
                    >
                      Reveal syntax hint →
                    </button>
                  ) : (
                    <>
                      <span className="text-xs text-[var(--text-muted)]">
                        Run once with rustc to unlock syntax hint
                      </span>
                      <button
                        type="button"
                        onClick={() => onRevealSyntaxHint(task.id)}
                        className="text-xs text-[var(--text-muted)] hover:text-white underline underline-offset-2"
                      >
                        Reveal anyway
                      </button>
                    </>
                  )}
                </div>
              ) : (
                <div className="pt-2 border-t border-[var(--border-subtle)]">
                  <span className="font-semibold" style={{ color: accentColor }}>
                    Syntax hint:{' '}
                  </span>
                  {task.hint}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
});
