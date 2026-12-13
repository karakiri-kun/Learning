import { memo, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { useMathProblemLabController } from '../../hooks/math/useMathProblemLabController';
import type {
  MathConfidenceRating,
  MathMasteryTier,
  MathModuleSpec,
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
import { MathTopicPrimerCard } from './MathTopicPrimerCard';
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
}: MathProblemLabProps) {
  const [leftLens, setLeftLens] = useState<'visual' | 'concept'>('visual');

  const lab = useMathProblemLabController({
    module,
    activeItem,
    isSolved,
    externalDraftValue,
    hasNextItem,
    onMarkProblemPassed,
    onMarkTrapPassed,
    onSetConfidence,
    onRecordAttempt,
    onNextItem,
  });

  const { itemLabel, topicLabel } = getActiveItemStepLabel(activeItem, module);

  return (
    <section
      aria-label="Interactive Math Problem Lab"
      data-testid="math-problem-lab"
      className="h-full flex flex-col bg-[var(--surface-canvas)] min-h-0 overflow-hidden"
    >
      <MathProblemLabHeader
        itemLabel={itemLabel}
        topicLabel={topicLabel}
        progressLabel={progressLabel}
        backLabel={backLabel}
        isSolved={isSolved}
        showVisualizer={lab.showVisualizer}
        onBack={onBack}
        onOpenLesson={onOpenLesson}
        onToggleVisualizer={() => lab.setShowVisualizer((v) => !v)}
      />

      <div className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-8 lg:px-10 py-6 sm:py-8">
        <div
          className={
            lab.showVisualizer
              ? 'max-w-[1340px] mx-auto grid grid-cols-1 lg:grid-cols-[minmax(0,1.08fr)_minmax(0,0.92fr)] gap-10 xl:gap-14 items-start'
              : 'max-w-2xl mx-auto space-y-6'
          }
        >
          {lab.showVisualizer && (
            <div
              data-testid="math-visualizer-panel"
              className="space-y-4 lg:sticky lg:top-2 min-w-0"
            >
              <div className="flex items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-2.5 text-xs">
                <div className="flex items-center gap-4" role="tablist" aria-label="Companion lens">
                  <button
                    type="button"
                    role="tab"
                    data-testid="left-lens-visual-tab"
                    aria-selected={leftLens === 'visual'}
                    onClick={() => setLeftLens('visual')}
                    style={leftLens === 'visual' ? { color: 'var(--course-accent)' } : undefined}
                    className={`font-semibold transition-colors whitespace-nowrap ${
                      leftLens === 'visual'
                        ? ''
                        : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    Interactive Visual
                  </button>
                  <button
                    type="button"
                    role="tab"
                    data-testid="left-lens-concept-tab"
                    aria-selected={leftLens === 'concept'}
                    onClick={() => setLeftLens('concept')}
                    style={leftLens === 'concept' ? { color: 'var(--course-accent)' } : undefined}
                    className={`font-semibold transition-colors whitespace-nowrap ${
                      leftLens === 'concept'
                        ? ''
                        : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    Concept &amp; Example
                  </button>
                </div>
                <span className="text-[11px] font-mono text-[var(--text-muted)] whitespace-nowrap shrink-0">
                  {module.weekLabel}
                </span>
              </div>

              {leftLens === 'visual' ? (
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
              ) : (
                <MathTopicPrimerCard key={module.id} module={module} defaultOpen />
              )}
            </div>
          )}

          <div className="space-y-6 min-w-0">
            {lab.isProceduralActive && (
              <div className="flex items-center justify-between gap-3 text-xs font-mono text-[var(--text-muted)]">
                <span className="text-emerald-300">
                  Practice Variation #{lab.variationCount}
                </span>
                <button
                  type="button"
                  data-testid="lab-reset-anchor-btn"
                  onClick={lab.handleResetToAnchor}
                  className="inline-flex items-center gap-1 text-[var(--text-muted)] hover:text-white transition-colors"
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
