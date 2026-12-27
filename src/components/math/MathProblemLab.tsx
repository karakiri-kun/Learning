import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { useCourseHubState } from '../../context/courseHubContext';
import { useMathProblemLabController } from '../../hooks/math/useMathProblemLabController';
import {
  fetchCourseIrtStats,
  formatIrtDifficultyBadge,
  type ItemIrtStat,
} from '../../utils/storage/supabaseCommunityClient';
import {
  generateFreshVariantForModule,
  hasFreshVariantSupport,
} from '../../utils/math/freshVariantLoader';
import type {
  MathConfidenceRating,
  MathMasteryTier,
  MathModuleSpec,
  MathProblem,
} from '../../types/course';
import {
  getActiveItemStepLabel,
  type ActiveMathLabItem,
} from '../../utils/math/mathLabProceduralResolver';
import { MathCoachNudge } from './MathCoachNudge';
import { MathVisualizerWidget } from './MathVisualizerWidget';
import { MathProblemAidBar } from './MathProblemAidBar';
import { MathProblemFeedbackBanner } from './MathProblemFeedbackBanner';
import { MathContextualFormulasCard } from './MathContextualFormulasCard';
import { isPureMathTableCell } from './MathProblemGivenData';
import { MathProblemLabHeader } from './MathProblemLabHeader';
import { MathProblemPromptForm } from './MathProblemPromptForm';
import { MathProgressiveScaffold } from './MathProgressiveScaffold';
import { MathSetupCheck, hasSetupCheckOptions } from './MathSetupCheck';
import { MathTrapCheckPanel } from './MathTrapCheckPanel';

export { isPureMathTableCell };
export type { ActiveMathLabItem };

interface MathProblemLabProps {
  module: MathModuleSpec;
  activeItem: ActiveMathLabItem;
  isSolved: boolean;
  masteryTier?: MathMasteryTier;
  confidenceRating?: MathConfidenceRating;
  externalDraftValue?: { text: string; seq: number } | null;
  hasNextItem: boolean;
  onMarkProblemPassed: (problemId: string, tier?: MathMasteryTier) => void;
  onMarkTrapPassed: (trapId: string, tier?: MathMasteryTier) => void;
  onSetConfidence?: (itemId: string, rating: MathConfidenceRating) => void;
  onAskCoach?: (prompt: string) => void;
  onRecordAttempt: (
    itemId: string,
    passed?: boolean,
    meta?: { moduleId?: string; kind?: 'problem' | 'trap'; errorCode?: string }
  ) => void;
  onNextItem: () => void;
  backLabel?: string;
  progressLabel?: string;
  onBack?: () => void;
  onOpenLesson?: () => void;
  lessonUpdated?: boolean;
}

export const MathProblemLab = memo(function MathProblemLab({
  module,
  activeItem,
  isSolved,
  masteryTier,
  confidenceRating,
  externalDraftValue,
  hasNextItem,
  onMarkProblemPassed,
  onMarkTrapPassed,
  onSetConfidence,
  onAskCoach,
  onRecordAttempt,
  onNextItem,
  backLabel,
  progressLabel,
  onBack,
  onOpenLesson,
  lessonUpdated = false,
}: MathProblemLabProps) {
  const { activeCourseId } = useCourseHubState();
  const [variantProblem, setVariantProblem] = useState<MathProblem | null>(null);
  const [isGeneratingVariant, setIsGeneratingVariant] = useState(false);
  const variantSeedRef = useRef(0);
  const variantReqRef = useRef(0);

  useEffect(() => {
    variantReqRef.current += 1;
    setVariantProblem(null);
    setIsGeneratingVariant(false);
  }, [activeItem, module.id]);

  const effectiveActiveItem: ActiveMathLabItem = variantProblem
    ? { kind: 'problem', problem: variantProblem }
    : activeItem;

  const handleMarkProblemPassed = useCallback(
    (problemId: string, tier?: MathMasteryTier) => {
      if (variantProblem && problemId === variantProblem.id) return;
      onMarkProblemPassed(problemId, tier);
    },
    [onMarkProblemPassed, variantProblem]
  );

  const lab = useMathProblemLabController({
    module,
    activeItem: effectiveActiveItem,
    isSolved: variantProblem ? false : isSolved,
    externalDraftValue,
    hasNextItem,
    onMarkProblemPassed: handleMarkProblemPassed,
    onMarkTrapPassed,
    onSetConfidence,
    onRecordAttempt,
    onNextItem,
  });

  const canGenerateVariant = hasFreshVariantSupport(activeCourseId);

  const handleGenerateFreshVariant = useCallback(async () => {
    if (!hasFreshVariantSupport(activeCourseId)) return;
    const reqId = ++variantReqRef.current;
    const nextSeed = ++variantSeedRef.current;
    setIsGeneratingVariant(true);
    try {
      const nextProblem = await generateFreshVariantForModule(
        activeCourseId,
        module.id,
        nextSeed
      );
      if (variantReqRef.current === reqId && nextProblem) {
        setVariantProblem(nextProblem);
      }
    } finally {
      if (variantReqRef.current === reqId) {
        setIsGeneratingVariant(false);
      }
    }
  }, [activeCourseId, module.id]);

  const handleResetToCurated = useCallback(() => {
    variantReqRef.current += 1;
    setVariantProblem(null);
    setIsGeneratingVariant(false);
  }, []);

  const [irtStatsByProblemId, setIrtStatsByProblemId] = useState<Record<string, ItemIrtStat>>({});

  useEffect(() => {
    let cancelled = false;
    void fetchCourseIrtStats(activeCourseId).then((stats) => {
      if (!cancelled) setIrtStatsByProblemId(stats);
    });
    return () => {
      cancelled = true;
    };
  }, [activeCourseId]);

  const activeItemId =
    activeItem.kind === 'problem' ? activeItem.problem.id : activeItem.trap.id;
  const irtBadge = formatIrtDifficultyBadge(irtStatsByProblemId[activeItemId]);

  const { itemLabel, topicLabel } = getActiveItemStepLabel(activeItem, module);

  return (
    <section
      aria-label="Interactive Math Problem Lab"
      data-testid="math-problem-lab"
      data-ui-tier="3"
      className="h-full flex flex-col bg-surface-canvas min-h-0 overflow-hidden"
    >
      <MathProblemLabHeader
        itemLabel={itemLabel}
        topicLabel={topicLabel}
        progressLabel={progressLabel}
        backLabel={backLabel}
        isSolved={variantProblem ? false : isSolved}
        showVisualizer={lab.showVisualizer}
        irtBadge={variantProblem ? null : irtBadge}
        isFreshVariant={Boolean(variantProblem)}
        isGeneratingVariant={isGeneratingVariant}
        onGenerateFreshVariant={canGenerateVariant ? handleGenerateFreshVariant : undefined}
        onResetToCurated={variantProblem ? handleResetToCurated : undefined}
        onBack={onBack}
        onOpenLesson={onOpenLesson}
        lessonUpdated={lessonUpdated}
        onToggleVisualizer={() => lab.setShowVisualizer((v) => !v)}
      />

      <div className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-8 lg:px-10 py-4 sm:py-5">
        <div
          className={
            lab.showVisualizer
              ? 'max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-[minmax(0,1.08fr)_minmax(0,0.92fr)] gap-10 xl:gap-14 items-start'
              : 'max-w-2xl mx-auto space-y-5'
          }
        >
          {lab.showVisualizer && (
            <div
              data-testid="math-visualizer-panel"
              className="space-y-4 lg:sticky lg:top-2 min-w-0"
            >
              <div className="flex items-center justify-between gap-3 border-b border-subtle pb-2.5 text-xs">
                <span className="font-semibold text-ink-primary whitespace-nowrap">
                  Visual Sandbox · {module.weekLabel}
                </span>
              </div>

              <MathVisualizerWidget
                kind={module.visualizerKind}
                activeProblem={lab.effectiveProblem ?? undefined}
                draftAnswerText={lab.answerText}
                verification={lab.verification}
                onSendToAnswer={(val) => {
                  lab.setAnswerText(val);
                  lab.setVerification(null);
                  lab.struggle.recordInputActivity();
                }}
              />
            </div>
          )}

          <div className="space-y-6 min-w-0">
            {variantProblem && (
              <div
                data-testid="math-fresh-variant-banner"
                className="flex items-center justify-between gap-3 rounded-lg border border-subtle bg-surface-panel px-3 py-2 text-xs"
              >
                <span className="inline-flex items-center gap-2 text-ink-secondary">
                  <span className="px-2 py-0.5 rounded-full border border-subtle bg-surface-elevated font-medium text-ink-primary">
                    Fresh Variant
                  </span>
                  <span className="text-ink-muted">Isomorphic practice · fresh parameters</span>
                </span>
                <button
                  type="button"
                  data-testid="math-back-to-curated-btn"
                  onClick={handleResetToCurated}
                  className="inline-flex items-center gap-1 text-ink-secondary hover:text-ink-primary transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Back to Curated</span>
                </button>
              </div>
            )}

            {lab.isProceduralActive && (
              <div className="flex items-center justify-between gap-3 text-xs font-mono text-ink-muted">
                <span className="text-emerald-300">
                  Practice Variation #{lab.variationCount}
                </span>
                <button
                  type="button"
                  data-testid="lab-reset-anchor-btn"
                  onClick={lab.handleResetToAnchor}
                  className="inline-flex items-center gap-1 text-ink-muted hover:text-white transition-colors"
                >
                  <RotateCcw className="w-3 h-3" aria-hidden="true" />
                  <span>Back to Original</span>
                </button>
              </div>
            )}

            {lab.effectiveProblem ? (
              <div className="space-y-6">
                <MathProblemPromptForm
                  problem={lab.effectiveProblem}
                  answerText={lab.answerText}
                  selectedChoiceId={lab.selectedChoiceId}
                  bktMasteryP={lab.bktMasteryP}
                  priorAttempts={lab.priorAttempts}
                  onChangeAnswerText={(val) => {
                    lab.setAnswerText(val);
                    lab.setVerification(null);
                    lab.struggle.recordInputActivity();
                  }}
                  onSelectChoice={(id) => {
                    lab.setSelectedChoiceId(id);
                    lab.setVerification(null);
                  }}
                  isVerified={Boolean(lab.verification?.passed)}
                  onSubmit={lab.handleCheckProblem}
                />

                {lab.verification && (
                  <MathProblemFeedbackBanner
                    verification={lab.verification}
                    itemId={activeItem.kind === 'problem' ? activeItem.problem.id : lab.itemKey}
                    itemTitle={lab.effectiveProblem.title}
                    tier={lab.lastSolveTier ?? masteryTier ?? 'verified'}
                    confidenceRating={confidenceRating}
                    hasProceduralFamily={Boolean(lab.activeFamily)}
                    hasNextItem={hasNextItem}
                    backLabel={backLabel}
                    onGenerateVariation={lab.handleGenerateVariation}
                    onNextItem={onNextItem}
                    onBack={onBack}
                    onSoloRetry={lab.handleSoloRetry}
                    onSetConfidence={onSetConfidence}
                    onAskCoach={onAskCoach}
                  />
                )}

                {lab.struggle.nudgeReason && onAskCoach && (
                  <MathCoachNudge
                    reason={lab.struggle.nudgeReason}
                    problemTitle={lab.effectiveProblem.title}
                    diagnosticDetail={lab.struggle.lastDiagnostic}
                    onOpenCoach={(prompt) => {
                      lab.struggle.clearNudge();
                      onAskCoach(prompt);
                    }}
                    onDefer={lab.struggle.deferNudge}
                  />
                )}

                <MathProblemAidBar
                  formulasCount={module.formulas.length}
                  showFormulas={lab.showFormulas}
                  onToggleFormulas={() => lab.setShowFormulas((v) => !v)}
                  hasSetupCheck={hasSetupCheckOptions(module, lab.effectiveProblem)}
                  showSetupCheck={lab.showSetupCheck}
                  onToggleSetupCheck={() => lab.setShowSetupCheck((v) => !v)}
                  showStepCheck={lab.showStepCheck}
                  onToggleStepCheck={() => lab.setShowStepCheck((v) => !v)}
                  nextHintLabel={lab.nextHintLabel}
                  hasExpandedHints={lab.hintStage > 0}
                  allStepsRevealed={lab.allStepsRevealed}
                  onAdvanceHint={lab.handleAdvanceHint}
                  onHideHints={() => {
                    lab.setHintStage(0);
                    lab.setRevealedSteps(1);
                  }}
                  onRevealAllSteps={lab.handleRevealAllSteps}
                  hasProceduralVariation={Boolean(lab.activeFamily) && !lab.verification}
                  onGenerateVariation={lab.handleGenerateVariation}
                />

                {lab.showFormulas && module.formulas.length > 0 && (
                  <MathContextualFormulasCard
                    moduleNumber={module.number}
                    formulas={module.formulas}
                    collapsible={false}
                    testId="math-lab-topic-formulas"
                  />
                )}

                <MathSetupCheck
                  module={module}
                  problem={lab.effectiveProblem}
                  open={lab.showSetupCheck}
                  stepCheckOpen={lab.showStepCheck}
                  hideTriggers
                />

                <MathProgressiveScaffold
                  module={module}
                  problem={lab.effectiveProblem}
                  stage={lab.hintStage}
                  revealedSteps={lab.revealedSteps}
                  hideControls
                  forceRevealAll={lab.justSolved}
                  resetNonce={lab.scaffoldResetNonce}
                  onAssistanceUsed={() => lab.setUsedAssistance(true)}
                  onRevealAllClicked={lab.struggle.recordRevealAllClicked}
                />
              </div>
            ) : lab.effectiveTrap ? (
              <MathTrapCheckPanel
                trap={lab.effectiveTrap}
                selectedChoiceId={lab.selectedChoiceId}
                trapChecked={lab.trapChecked}
                hasNextItem={hasNextItem}
                diagnosticBug={
                  lab.selectedChoiceId
                    ? lab.procTrap?.diagnosticByChoiceId[lab.selectedChoiceId]
                    : undefined
                }
                onSelectChoice={(choiceId) => {
                  lab.setSelectedChoiceId(choiceId);
                  lab.setTrapChecked(false);
                }}
                onCheckTrap={lab.handleCheckTrap}
                onNextItem={onNextItem}
                onFreshVariation={lab.activeFamily ? lab.handleGenerateVariation : undefined}
              />
            ) : null}
          </div>
        </div>
      </div>
    </section>
  );
});
