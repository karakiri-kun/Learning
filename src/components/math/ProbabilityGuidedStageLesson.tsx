import { memo, useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  Flame,
  Lightbulb,
  ShieldAlert,
  Sparkles,
  XCircle,
} from 'lucide-react';
import type { GuidedStageLessonSpec } from '../../data/courses/probability/cramLessonsData';
import type { ProbabilityCramStage } from '../../data/courses/probability/cramData';
import { FullscreenFocusButton } from '../navigation/FullscreenFocusButton';
import { CRAM_INTENSE_DRILLS } from '../../data/math/cramIntenseDrills';
import { CramFadedExampleStep } from './CramFadedExampleStep';
import { CramIntenseDrillPanel } from './CramIntenseDrillPanel';
import { MathFormula } from './MathFormula';
import { MathInlineText } from './MathInlineText';
import { MathVisualizerWidget } from './MathVisualizerWidget';

interface ProbabilityGuidedStageLessonProps {
  stage: ProbabilityCramStage;
  lesson: GuidedStageLessonSpec;
  pacingLabel?: string;
  firstAnchor: { moduleId: string; itemId: string; kind: 'problem' | 'trap'; label: string } | null;
  firstTrap: { moduleId: string; trapId: string } | null;
  onBack: () => void;
  onCompleteLesson?: () => void;
  onLaunchAnchor: (moduleId: string, itemId: string, kind: 'problem' | 'trap') => void;
  onLaunchTrap: (moduleId: string, trapId: string) => void;
  onLaunchMock: () => void;
}

const STEP_LABELS = ['1. Visual Intuition', '2. Formula Decoder', '3. Guided Calc', '4. Intense Drill'] as const;

export const ProbabilityGuidedStageLesson = memo(function ProbabilityGuidedStageLesson({
  stage,
  lesson,
  pacingLabel,
  firstAnchor,
  firstTrap,
  onBack,
  onCompleteLesson,
  onLaunchAnchor,
  onLaunchTrap,
  onLaunchMock,
}: ProbabilityGuidedStageLessonProps) {
  const [stepIdx, setStepIdx] = useState(0);
  const [activeVisualizerKind, setActiveVisualizerKind] = useState(lesson.visualizerKind);
  const [predictChoice, setPredictChoice] = useState<string | null>(null);
  const [activeTokenIdx, setActiveTokenIdx] = useState(0);
  const [hasAttemptedFaded, setHasAttemptedFaded] = useState(false);
  const [drillMastered, setDrillMastered] = useState(false);

  const stageDrillCards = CRAM_INTENSE_DRILLS[lesson.stageId] ?? [];

  useEffect(() => {
    setActiveVisualizerKind(lesson.visualizerKind);
    setHasAttemptedFaded(false);
    setDrillMastered(false);
  }, [lesson.stageId, lesson.visualizerKind]);

  const activeToken = lesson.decoderTokens[activeTokenIdx] ?? lesson.decoderTokens[0];
  const hasAttemptedPredict = predictChoice !== null;
  const hasClearedDrill = stageDrillCards.length === 0 || drillMastered;
  const canCompleteLesson = hasAttemptedPredict && hasAttemptedFaded && hasClearedDrill;

  return (
    <div data-testid="cram-guided-stage-lesson" className="space-y-5">
      {/* Header & Stepper */}
      <div className="space-y-3 pb-3 border-b border-[var(--border-subtle)]">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <button
            type="button"
            data-testid="cram-guided-back-btn"
            onClick={onBack}
            className="px-2.5 py-1.5 -ml-1 rounded-md text-xs font-medium text-[var(--text-secondary)] hover:text-white hover:bg-white/[0.06] inline-flex items-center gap-1.5 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Back to 5-Stage Spine</span>
          </button>
          <div className="flex items-center gap-2">
            <span className="text-xs font-mono text-[var(--text-muted)] tabular-nums">
              {pacingLabel ?? `Stage ${lesson.stageNumber} Guided Lesson · ${stage.timeWindow}`}
            </span>
            <FullscreenFocusButton />
          </div>
        </div>

        <h3 className="text-xl font-semibold text-[var(--text-primary)] tracking-tight">
          {lesson.title}
        </h3>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
          {STEP_LABELS.map((label, idx) => (
            <button
              key={label}
              type="button"
              onClick={() => setStepIdx(idx)}
              className={`px-2.5 py-1.5 rounded-md text-xs font-medium text-left transition-colors ${
                stepIdx === idx
                  ? 'bg-white/[0.12] text-white'
                  : idx < stepIdx
                    ? 'bg-emerald-500/10 text-emerald-300'
                    : 'bg-white/[0.03] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Step 1: Visual Intuition + Predict Before You Calculate */}
      {stepIdx === 0 && (
        <div className="space-y-4 min-w-0">
          <div className="rounded-xl bg-[var(--surface-panel)] border border-[var(--border-subtle)] p-4 sm:p-5 space-y-4 min-w-0 overflow-hidden">
            <div className="flex items-center justify-between gap-3 flex-wrap pb-3 border-b border-[var(--border-subtle)]">
              <div className="text-xs font-medium text-emerald-300 flex items-center gap-1.5">
                <Eye className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Interactive Intuition Sandbox</span>
              </div>
              {lesson.visualizerTabs && lesson.visualizerTabs.length > 1 && (
                <div
                  data-testid="guided-lesson-visualizer-tabs"
                  className="inline-flex rounded-lg bg-white/[0.04] border border-[var(--border-subtle)] p-0.5 text-[11px]"
                >
                  {lesson.visualizerTabs.map((tab) => (
                    <button
                      key={tab.kind}
                      type="button"
                      onClick={() => setActiveVisualizerKind(tab.kind)}
                      className={`px-2.5 py-1 rounded-md font-medium whitespace-nowrap shrink-0 transition-colors ${
                        activeVisualizerKind === tab.kind
                          ? 'bg-emerald-500/20 text-emerald-200'
                          : 'text-[var(--text-muted)] hover:text-white'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
            {lesson.intuitionPrimer && (
              <div
                data-testid="guided-lesson-intuition-primer"
                className="space-y-2.5 text-[13.5px] leading-relaxed pb-3.5 border-b border-[var(--border-subtle)]"
              >
                <p className="text-[var(--text-primary)]">
                  <strong className="text-emerald-300 font-semibold">The Idea in Plain English: </strong>
                  <MathInlineText text={lesson.intuitionPrimer.coreIdea} />
                </p>
                {lesson.intuitionPrimer.quickLegend && lesson.intuitionPrimer.quickLegend.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                    {lesson.intuitionPrimer.quickLegend.map((item) => (
                      <div key={item.symbol} className="space-y-0.5 pl-2.5 border-l border-white/[0.12]">
                        <div className="font-mono text-xs font-semibold text-white">{item.symbol}</div>
                        <div className="text-xs text-[var(--text-secondary)] leading-snug">{item.meaning}</div>
                      </div>
                    ))}
                  </div>
                )}
                <p className="text-xs text-[var(--text-secondary)] pt-0.5">
                  <strong className="text-sky-300 font-medium">Try this: </strong>
                  <MathInlineText text={lesson.intuitionPrimer.sandboxGuide} />
                </p>
              </div>
            )}
            <MathVisualizerWidget kind={activeVisualizerKind} />
          </div>

          <div className="rounded-xl bg-[var(--surface-elevated)] p-4 sm:p-5 space-y-3">
            <div className="text-xs font-mono uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
              <Lightbulb className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Predict Before You Calculate</span>
            </div>
            <p className="text-[15px] text-[var(--text-primary)] leading-relaxed">
              <MathInlineText text={lesson.predictPrompt} />
            </p>
            <div className="space-y-2">
              {lesson.predictChoices.map((c) => {
                const isChosen = predictChoice === c.id;
                const isCorrect = c.id === lesson.correctPredictId;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setPredictChoice(c.id)}
                    className={`w-full text-left px-3.5 py-2.5 rounded-md border text-[13px] transition-colors ${
                      predictChoice
                        ? isCorrect
                          ? 'bg-emerald-500/12 border-emerald-500/40 text-emerald-100'
                          : isChosen
                            ? 'bg-rose-500/12 border-rose-500/40 text-rose-100'
                            : 'bg-white/[0.02] border-[var(--border-subtle)] text-[var(--text-muted)]'
                        : 'bg-white/[0.03] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-white/[0.07] hover:text-white'
                    }`}
                  >
                    <span className="font-mono uppercase text-[var(--text-muted)] mr-2">{c.id}.</span>
                    <MathInlineText text={c.label} />
                  </button>
                );
              })}
            </div>
            {predictChoice && (
              <div className="animate-pop p-3.5 rounded-lg bg-white/[0.05] text-[13px] text-[var(--text-secondary)] leading-relaxed flex items-start gap-2">
                {predictChoice === lesson.correctPredictId ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
                ) : (
                  <XCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
                )}
                <span>
                  <MathInlineText text={lesson.intuitionReveal} />
                </span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Step 2: Interactive Formula Decoder */}
      {stepIdx === 1 && (
        <div className="rounded-xl bg-[var(--surface-elevated)] p-5 space-y-4">
          <div className="space-y-1">
            <div className="text-xs font-mono uppercase tracking-wider text-sky-300 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Interactive Formula Decoder — Click Any Symbol</span>
            </div>
            <p className="text-xs text-[var(--text-muted)]">
              Tap each symbol below to inspect its plain-English role and #1 exam trap.
            </p>
          </div>

          <div className="px-4 py-3 rounded-lg bg-[var(--surface-panel)] text-base overflow-x-auto">
            <MathFormula formulaId={lesson.formulaId} expression={lesson.formulaFallback} displayMode />
          </div>

          <div className="flex flex-wrap gap-2">
            {lesson.decoderTokens.map((tok, idx) => (
              <button
                key={tok.symbol}
                type="button"
                onClick={() => setActiveTokenIdx(idx)}
                className={`px-3 py-1.5 rounded-md font-mono text-xs border transition-all ${
                  activeTokenIdx === idx
                    ? 'bg-white/[0.12] border-[var(--course-accent)] text-white'
                    : 'bg-white/[0.03] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-white/[0.07]'
                }`}
              >
                {tok.symbol}
              </button>
            ))}
          </div>

          {activeToken && (
            <div key={activeToken.symbol} className="animate-pop rounded-lg bg-[var(--surface-panel)] p-4 space-y-2.5">
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs px-2 py-0.5 rounded bg-white/[0.08] text-white">
                  {activeToken.symbol}
                </span>
                <span className="text-sm font-semibold text-[var(--text-primary)]">{activeToken.label}</span>
              </div>
              <p className="text-[14px] text-[var(--text-secondary)] leading-relaxed">
                <MathInlineText text={activeToken.meaning} />
              </p>
              <div className="p-2.5 rounded-md bg-amber-500/10 border border-amber-500/25 text-xs text-amber-200 flex items-start gap-2">
                <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  <strong>Exam Trap:</strong> <MathInlineText text={activeToken.examTrap} />
                </span>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Step 3: Faded Worked Example (with Fresh Procedural Variations) */}
      {stepIdx === 2 && (
        <CramFadedExampleStep
          stageId={lesson.stageId}
          baseExample={lesson.fadedExample}
          onAttempted={() => setHasAttemptedFaded(true)}
        />
      )}

      {/* Step 4: Intense Intuition Drill Gauntlet + Plain-English Takeaway & Exam Launches */}
      <div className={stepIdx === 3 ? 'space-y-4 min-w-0' : 'hidden'}>
        <CramIntenseDrillPanel
          stageId={lesson.stageId}
          stageNumber={stage.stageNumber}
          cards={stageDrillCards}
          onMasteredChange={setDrillMastered}
        />

        <div className="rounded-xl bg-[var(--surface-elevated)] p-5 space-y-4 min-w-0">
          <div className="text-xs font-medium text-emerald-300 flex items-center gap-1.5">
            <Flame className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Stage {stage.stageNumber} Key Takeaway &amp; Full Exam Practice</span>
          </div>
          <p className="text-[14.5px] text-[var(--text-secondary)] leading-relaxed">
            <MathInlineText text={stage.mentalModel} />
          </p>
          {!canCompleteLesson && (
            <div
              data-testid="cram-guided-gate-warning"
              className="rounded-lg bg-amber-500/10 border border-amber-500/35 px-3.5 py-2.5 text-xs text-amber-200 space-y-2"
            >
              <div className="font-medium">
                Finish these interactive checks to mark Stage {stage.stageNumber} complete:
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                {!hasAttemptedPredict && (
                  <button type="button" onClick={() => setStepIdx(0)} className="px-2.5 py-1 rounded bg-amber-500/20 hover:bg-amber-500/30 text-amber-100 font-medium">
                    Step 1: Predict Check →
                  </button>
                )}
                {!hasAttemptedFaded && (
                  <button type="button" onClick={() => setStepIdx(2)} className="px-2.5 py-1 rounded bg-amber-500/20 hover:bg-amber-500/30 text-amber-100 font-medium">
                    Step 3: Guided Calc →
                  </button>
                )}
                {!hasClearedDrill && (
                  <span className="px-2.5 py-1 rounded bg-white/[0.06] text-amber-100 font-medium">
                    Hit 90% BKT mastery on all stage concepts above ↑
                  </span>
                )}
              </div>
            </div>
          )}
          <div className="flex items-center gap-2.5 flex-wrap pt-1">
            {stage.stageNumber === 5 ? (
              <button
                type="button"
                disabled={!canCompleteLesson}
                onClick={() => { if (canCompleteLesson) onCompleteLesson?.(); onLaunchMock(); }}
                style={{ backgroundColor: 'var(--course-accent)', color: 'var(--course-accent-fg)' }}
                className="px-4 py-2 rounded-md text-xs font-semibold hover:brightness-110 disabled:opacity-40 disabled:cursor-not-allowed inline-flex items-center gap-1.5"
              >
                <span>Start No-Hints Mock Exam</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            ) : firstAnchor && (
              <button
                type="button"
                disabled={!canCompleteLesson}
                onClick={() => { if (canCompleteLesson) onCompleteLesson?.(); onLaunchAnchor(firstAnchor.moduleId, firstAnchor.itemId, firstAnchor.kind); }}
                style={{ backgroundColor: 'var(--course-accent)', color: 'var(--course-accent-fg)' }}
                className="px-4 py-2 rounded-md text-xs font-semibold hover:brightness-110 disabled:opacity-40 disabled:cursor-not-allowed inline-flex items-center gap-1.5"
              >
                <span>Solve Exam Problem: {firstAnchor.label}</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
            {firstTrap && (
              <button
                type="button"
                disabled={!canCompleteLesson}
                onClick={() => { if (canCompleteLesson) onCompleteLesson?.(); onLaunchTrap(firstTrap.moduleId, firstTrap.trapId); }}
                className="px-3.5 py-2 rounded-md text-xs font-medium text-amber-200 bg-amber-500/12 hover:bg-amber-500/20 disabled:opacity-40 disabled:cursor-not-allowed inline-flex items-center gap-1.5"
              >
                <span>Blitz Stage {stage.stageNumber} Exam Trap</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Stepper Footer */}
      <div className="flex items-center justify-between pt-1">
        <button
          type="button"
          disabled={stepIdx === 0}
          onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
          className="px-3 py-1.5 rounded-md text-xs font-medium text-[var(--text-secondary)] hover:text-white bg-white/[0.04] hover:bg-white/[0.08] disabled:opacity-35 disabled:cursor-not-allowed inline-flex items-center gap-1"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Previous</span>
        </button>

        {stepIdx < STEP_LABELS.length - 1 ? (
          <button
            type="button"
            onClick={() => setStepIdx((i) => Math.min(STEP_LABELS.length - 1, i + 1))}
            style={{ backgroundColor: 'var(--course-accent)', color: 'var(--course-accent-fg)' }}
            className="px-4 py-1.5 rounded-md text-xs font-semibold hover:brightness-110 inline-flex items-center gap-1.5"
          >
            <span>Next: {STEP_LABELS[stepIdx + 1]}</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        ) : (
          <button
            type="button"
            disabled={!canCompleteLesson}
            onClick={() => {
              if (!canCompleteLesson) return;
              onCompleteLesson?.();
              onBack();
            }}
            className="px-3.5 py-1.5 rounded-md text-xs font-medium text-[var(--text-primary)] bg-white/[0.07] hover:bg-white/[0.12] disabled:opacity-40 disabled:cursor-not-allowed"
          >
            Complete Lesson · Back to Plan
          </button>
        )}
      </div>
    </div>
  );
});
