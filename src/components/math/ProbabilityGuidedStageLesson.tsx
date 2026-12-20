import { memo, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  Flame,
  Lightbulb,
  RefreshCw,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import type { GuidedStageLessonSpec } from '../../data/courses/probability/cramLessonsData';
import type { ProbabilityCramStage } from '../../data/courses/probability/cramData';
import {
  loadCramBktStore,
  recordBktAttemptInStore,
  saveCramBktStore,
  type CramBktStore,
} from '../../utils/math/cramBktMastery';
import {
  buildDynamicStagePredictCheck,
  getBktOrderedStageConcepts,
} from '../../utils/math/dynamicTeachingEngine';
import { FullscreenFocusButton } from '../navigation/FullscreenFocusButton';
import { CramFadedExampleStep } from './CramFadedExampleStep';
import { CramFormulaDecoderStep } from './CramFormulaDecoderStep';
import { CramIntenseDrillPanel } from './CramIntenseDrillPanel';
import { CramPredictConceptMicroCard } from './CramPredictConceptMicroCard';
import { MathInlineText } from './MathInlineText';
import { MathVisualizerWidget } from './MathVisualizerWidget';

interface ProbabilityGuidedStageLessonProps {
  stage: ProbabilityCramStage;
  lesson: GuidedStageLessonSpec;
  initialStepIdx?: number;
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
  initialStepIdx = 0,
  pacingLabel,
  firstAnchor,
  firstTrap,
  onBack,
  onCompleteLesson,
  onLaunchAnchor,
  onLaunchTrap,
  onLaunchMock,
}: ProbabilityGuidedStageLessonProps) {
  const [stepIdx, setStepIdx] = useState(initialStepIdx);
  const [visitedDecoder, setVisitedDecoder] = useState(initialStepIdx >= 1);
  const [activeVisualizerKind, setActiveVisualizerKind] = useState(lesson.visualizerKind);
  const [predictChoice, setPredictChoice] = useState<string | null>(null);
  const [hasCompletedPredict, setHasCompletedPredict] = useState(false);
  const [useClassicPredict, setUseClassicPredict] = useState(false);
  const [predictSeed, setPredictSeed] = useState(() => (Date.now() % 9000) + 19);
  const [liveBktStore, setLiveBktStore] = useState<CramBktStore>(() => loadCramBktStore());
  const [predictGenBkt, setPredictGenBkt] = useState<CramBktStore>(() => loadCramBktStore());
  const [hasAttemptedFaded, setHasAttemptedFaded] = useState(false);
  const [drillMastered, setDrillMastered] = useState(false);

  useEffect(() => {
    const freshBkt = loadCramBktStore();
    setStepIdx(initialStepIdx);
    setVisitedDecoder(initialStepIdx >= 1);
    setActiveVisualizerKind(lesson.visualizerKind);
    setPredictChoice(null);
    setHasCompletedPredict(false);
    setUseClassicPredict(false);
    setPredictSeed((s) => ((s * 29 + 13) % 9000) + 17);
    setLiveBktStore(freshBkt);
    setPredictGenBkt(freshBkt);
    setHasAttemptedFaded(false);
    setDrillMastered(getBktOrderedStageConcepts(lesson.stageId, freshBkt).every((c) => c.mastered));
  }, [initialStepIdx, lesson.stageId, lesson.visualizerKind]);

  useEffect(() => {
    if (stepIdx === 1) setVisitedDecoder(true);
    setLiveBktStore(loadCramBktStore());
  }, [stepIdx, drillMastered]);

  const dynamicPredict = useMemo(
    () =>
      useClassicPredict
        ? null
        : buildDynamicStagePredictCheck({
            stageId: lesson.stageId,
            seed: predictSeed,
            bktStore: predictGenBkt,
          }),
    [lesson.stageId, predictGenBkt, predictSeed, useClassicPredict]
  );

  const activePredictPrompt = dynamicPredict ? dynamicPredict.prompt : lesson.predictPrompt;
  const activePredictChoices = dynamicPredict ? dynamicPredict.choices : lesson.predictChoices;
  const activeCorrectPredictId = dynamicPredict ? dynamicPredict.correctChoiceId : lesson.correctPredictId;
  const activeRevealText = dynamicPredict ? dynamicPredict.revealText : lesson.intuitionReveal;

  const handleChoosePredict = (choiceId: string) => {
    if (predictChoice !== null) return;
    setPredictChoice(choiceId);
    setHasCompletedPredict(true);
    if (dynamicPredict) {
      const nextBkt = recordBktAttemptInStore(liveBktStore, {
        conceptId: dynamicPredict.conceptId,
        stageId: dynamicPredict.stageId,
        isCorrect: choiceId === dynamicPredict.correctChoiceId,
        isNumericInput: false,
        numChoices: dynamicPredict.choices.length,
      });
      saveCramBktStore(nextBkt);
      setLiveBktStore(nextBkt);
    }
  };

  const handleRerollPredict = () => {
    setPredictGenBkt(liveBktStore);
    setUseClassicPredict(false);
    setPredictChoice(null);
    setPredictSeed((s) => s + 1);
  };

  const stageBktOrdered = useMemo(
    () => getBktOrderedStageConcepts(lesson.stageId, liveBktStore),
    [lesson.stageId, liveBktStore]
  );
  const weakestConcept = stageBktOrdered.find((c) => !c.mastered) ?? null;

  const hasAttemptedPredict = hasCompletedPredict || predictChoice !== null;
  const hasClearedDrill = stageBktOrdered.length === 0 || weakestConcept === null || drillMastered;
  const canCompleteLesson = hasAttemptedPredict && hasAttemptedFaded && hasClearedDrill;

  return (
    <div data-testid="cram-guided-stage-lesson" className="space-y-5">
      {/* Header & Stepper */}
      <div className="space-y-3 pb-3 border-b border-[var(--border-subtle)]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <button
            type="button"
            data-testid="cram-guided-back-btn"
            onClick={onBack}
            className="px-2.5 py-1.5 -ml-1 rounded-md text-xs font-medium text-[var(--text-secondary)] hover:text-white hover:bg-white/[0.06] inline-flex items-center gap-1.5 transition-colors self-start sm:self-center"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Back to 1-Day Plan</span>
          </button>
          <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
            <span className="text-xs font-mono text-[var(--text-muted)] tabular-nums">
              {pacingLabel ?? `Stage ${lesson.stageNumber} Guided Lesson · ${stage.timeWindow}`}
            </span>
            <FullscreenFocusButton />
          </div>
        </div>

        <h3 className="text-xl font-semibold text-[var(--text-primary)] tracking-tight">
          <MathInlineText text={lesson.title} />
        </h3>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
          {STEP_LABELS.map((label, idx) => {
            const isStepDone =
              idx === 0
                ? hasAttemptedPredict
                : idx === 1
                  ? visitedDecoder
                  : idx === 2
                    ? hasAttemptedFaded
                    : hasClearedDrill;
            return (
              <button
                key={label}
                type="button"
                onClick={() => setStepIdx(idx)}
                className={`px-2.5 py-1.5 rounded-md text-xs font-medium text-left transition-colors ${
                  stepIdx === idx
                    ? 'bg-white/[0.12] text-white'
                    : isStepDone
                      ? 'bg-emerald-500/10 text-emerald-300'
                      : 'bg-white/[0.03] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                {isStepDone && stepIdx !== idx ? `✓ ${label}` : label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Step 1: Visual Intuition + Dynamic Predict Before You Calculate */}
      {stepIdx === 0 && (
        <div className="space-y-4 min-w-0">
          <div className="rounded-xl bg-[var(--surface-panel)] border border-[var(--border-subtle)] p-4 sm:p-5 space-y-4 min-w-0 overflow-hidden">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[var(--border-subtle)]">
              <div className="text-xs font-medium text-emerald-300 flex items-center gap-1.5 min-w-0 flex-1">
                <Eye className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Interactive Intuition Sandbox</span>
              </div>
              {lesson.visualizerTabs && lesson.visualizerTabs.length > 1 && (
                <div
                  data-testid="guided-lesson-visualizer-tabs"
                  className="inline-flex rounded-lg bg-white/[0.04] border border-[var(--border-subtle)] p-0.5 text-[11px] shrink-0 self-end sm:self-center"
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
                        <div className="font-mono text-xs font-semibold text-white">
                          <MathInlineText text={item.symbol} />
                        </div>
                        <div className="text-xs text-[var(--text-secondary)] leading-snug">
                          <MathInlineText text={item.meaning} />
                        </div>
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
            <MathVisualizerWidget kind={activeVisualizerKind} moduleId={stage.moduleIds[0]} />
          </div>

          <div className="rounded-xl bg-[var(--surface-elevated)] p-4 sm:p-5 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="text-xs font-mono uppercase tracking-wider text-amber-300 flex items-start gap-1.5 min-w-0 flex-1">
                <Lightbulb className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  Predict Before You Calculate
                  {dynamicPredict ? (
                    <>
                      {' · '}
                      <MathInlineText text={dynamicPredict.conceptTitle} />
                    </>
                  ) : (
                    ' · Classic Anchor'
                  )}
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                <button
                  type="button"
                  data-testid="guided-predict-classic-btn"
                  onClick={() => {
                    setUseClassicPredict((v) => !v);
                    setPredictChoice(null);
                  }}
                  className="px-2 py-1 rounded text-xs font-medium text-[var(--text-muted)] hover:text-white hover:bg-white/[0.06] inline-flex items-center gap-1 transition-colors"
                >
                  <RotateCcw className="w-3 h-3" aria-hidden="true" />
                  <span>{useClassicPredict ? 'Live Mode' : 'Classic'}</span>
                </button>
                <button
                  type="button"
                  data-testid="guided-predict-reroll-btn"
                  onClick={handleRerollPredict}
                  className="px-2.5 py-1 rounded-md text-xs font-semibold bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-emerald-200 inline-flex items-center gap-1 transition-colors"
                >
                  <RefreshCw className="w-3 h-3" aria-hidden="true" />
                  <span>Fresh Check</span>
                </button>
              </div>
            </div>
            <CramPredictConceptMicroCard conceptId={dynamicPredict?.conceptId} />
            <p data-testid="guided-predict-prompt" className="text-[15px] text-[var(--text-primary)] leading-relaxed">
              <MathInlineText text={activePredictPrompt} />
            </p>
            <div className="space-y-2">
              {activePredictChoices.map((c) => {
                const isChosen = predictChoice === c.id;
                const isCorrect = c.id === activeCorrectPredictId;
                return (
                  <button
                    key={c.id}
                    type="button"
                    disabled={predictChoice !== null}
                    onClick={() => handleChoosePredict(c.id)}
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
                {predictChoice === activeCorrectPredictId ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
                ) : (
                  <XCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
                )}
                <span>
                  <MathInlineText text={activeRevealText} />
                </span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Step 2: Interactive Formula Decoder + Live Multi-Concept Plug-In */}
      {stepIdx === 1 && <CramFormulaDecoderStep lesson={lesson} />}

      {/* Step 3: Faded Worked Example (locked to Step 1 concept on initial visit) */}
      {stepIdx === 2 && (
        <CramFadedExampleStep
          stageId={lesson.stageId}
          baseExample={lesson.fadedExample}
          lockedConceptId={dynamicPredict?.conceptId ?? null}
          onAttempted={() => setHasAttemptedFaded(true)}
        />
      )}

      {/* Step 4: Intense Intuition Drill Gauntlet + Plain-English Takeaway & Exam Launches */}
      <div className={stepIdx === 3 ? 'space-y-4 min-w-0' : 'hidden'}>
        <CramIntenseDrillPanel
          stageId={lesson.stageId}
          stageNumber={stage.stageNumber}
          isVisible={stepIdx === 3}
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
          {stageBktOrdered.length > 0 && (
            <p
              data-testid="stage-takeaway-bkt-summary"
              className="text-xs font-mono text-sky-200/90 bg-white/[0.03] border border-[var(--border-subtle)] rounded-md px-3 py-2"
            >
              <MathInlineText
                text={
                  weakestConcept
                    ? `Live Focus: ${weakestConcept.family.title} is your lowest Stage ${stage.stageNumber} concept (${weakestConcept.masteryPct}% mastery) — lock it above 90% in the drill above.`
                    : `Stage ${stage.stageNumber} Exam Ready: All ${stageBktOrdered.length} core concepts are ≥ 90% mastery.`
                }
              />
            </p>
          )}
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
                    Hit 90% mastery on all stage concepts above ↑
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
                className="px-3.5 py-2 rounded-md text-xs font-medium text-[var(--text-secondary)] hover:text-white bg-white/[0.05] hover:bg-white/[0.10] disabled:opacity-40 disabled:cursor-not-allowed inline-flex items-center gap-1.5 transition-colors"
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
