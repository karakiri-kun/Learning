import { memo, useEffect, useMemo, useState } from 'react';
import { ArrowLeft, CheckCircle2, Sliders } from 'lucide-react';
import { useMathLabKeyboardFlow } from '../../hooks/math/useMathLabKeyboardFlow';
import { useMathStruggleDetector } from '../../hooks/math/useMathStruggleDetector';
import type { MathConfidenceRating, MathMasteryTier, MathModuleSpec, MathProblem, MathTrapCheck } from '../../types/course';
import { createInitialConceptBkt, isConceptMastered, loadCramBktStore, recordBktAttemptInStore, saveCramBktStore, type CramBktStore } from '../../utils/math/cramBktMastery';
import { buildProceduralLabProblem, buildProceduralLabTrap, getProceduralFamiliesForLabItem } from '../../utils/math/proceduralCourseAdapter';
import { verifyMathProblemAnswer, type MathVerificationResult } from '../../utils/math/mathAnswerVerifier';
import { playTactileCue } from '../../utils/audioChime';
import { FullscreenFocusButton } from '../navigation/FullscreenFocusButton';
import { MathCoachNudge } from './MathCoachNudge';
import { MathVisualizerWidget } from './MathVisualizerWidget';
import { MathInlineText } from './MathInlineText';
import { MathLabProceduralBar } from './MathLabProceduralBar';
import { MathProblemFeedbackBanner } from './MathProblemFeedbackBanner';
import { MathContextualFormulasCard } from './MathContextualFormulasCard';
import { MathProblemGivenData, isPureMathTableCell } from './MathProblemGivenData';
import { MathProgressiveScaffold } from './MathProgressiveScaffold';
import { MathSetupCheck } from './MathSetupCheck';
import { MathTrapCheckPanel } from './MathTrapCheckPanel';

export { isPureMathTableCell };

export type ActiveMathLabItem =
  | { kind: 'problem'; problem: MathProblem }
  | { kind: 'trap'; trap: MathTrapCheck };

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
  onRecordAttempt: (itemId: string, passed?: boolean, meta?: { moduleId?: string; kind?: 'problem' | 'trap'; errorCode?: string }) => void;
  onNextItem: () => void;
  backLabel?: string;
  progressLabel?: string;
  onBack?: () => void;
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
}: MathProblemLabProps) {
  const itemKey = activeItem.kind === 'problem' ? activeItem.problem.id : activeItem.trap.id;

  const [answerText, setAnswerText] = useState('');
  const [selectedChoiceId, setSelectedChoiceId] = useState<string | null>(null);
  const [verification, setVerification] = useState<MathVerificationResult | null>(null);
  const [trapChecked, setTrapChecked] = useState(false);
  const [justSolved, setJustSolved] = useState(false);
  const [usedAssistance, setUsedAssistance] = useState(false);
  const [lastSolveTier, setLastSolveTier] = useState<MathMasteryTier | null>(null);
  const [scaffoldResetNonce, setScaffoldResetNonce] = useState(0);
  const [showVisualizer, setShowVisualizer] = useState(true);

  const [bktStore, setBktStore] = useState<CramBktStore>(() => loadCramBktStore());
  const [generationBkt, setGenerationBkt] = useState<CramBktStore>(() => loadCramBktStore());
  const [sessionSeed, setSessionSeed] = useState<number>(() => (Date.now() % 9000) + 17);
  const [variationCount, setVariationCount] = useState(1);
  const [useOriginalAnchor, setUseOriginalAnchor] = useState(false);

  const defaultFamily = useMemo(() => getProceduralFamiliesForLabItem(module.id, itemKey)[0] ?? null, [module.id, itemKey]);
  const resetAttemptState = () => {
    setAnswerText(''); setSelectedChoiceId(null); setVerification(null);
    setTrapChecked(false); setJustSolved(false); setUsedAssistance(false); setLastSolveTier(null);
  };
  useEffect(() => {
    const freshBkt = loadCramBktStore();
    resetAttemptState(); setUseOriginalAnchor(false); setVariationCount(1);
    setSessionSeed((s) => ((s * 31 + 17) % 9000) + 11);
    setBktStore(freshBkt); setGenerationBkt(freshBkt);
  }, [itemKey]);

  const procBuilt = useMemo(() => {
    if (useOriginalAnchor) return null;
    const forcedSeed = ((sessionSeed * 131 + variationCount * 53 + itemKey.length * 19) >>> 0) || 7;
    if (activeItem.kind === 'problem') {
      const built = buildProceduralLabProblem({ baseProblem: activeItem.problem, variationIndex: variationCount, bktStore: generationBkt, forcedSeed });
      return built ? { kind: 'problem' as const, problem: built.problem, family: built.family, seed: built.seed } : null;
    }
    const built = buildProceduralLabTrap({ baseTrap: activeItem.trap, variationIndex: variationCount, bktStore: generationBkt, forcedSeed });
    return built ? { kind: 'trap' as const, trap: built.trap, family: built.family, seed: built.seed, diagnosticByChoiceId: built.diagnosticByChoiceId } : null;
  }, [activeItem, generationBkt, itemKey.length, sessionSeed, useOriginalAnchor, variationCount]);

  const procTrap = procBuilt?.kind === 'trap' ? procBuilt : null;
  const effectiveProblem = activeItem.kind === 'problem' ? (procBuilt?.kind === 'problem' ? procBuilt.problem : activeItem.problem) : null;
  const effectiveTrap = activeItem.kind === 'trap' ? (procTrap?.trap ?? activeItem.trap) : null;
  const activeFamily = procBuilt?.family ?? defaultFamily;
  const activeSeed = procBuilt?.seed ?? null;
  const isProceduralActive = Boolean(procBuilt);
  const activeBktRec = activeFamily
    ? bktStore.byConceptId[activeFamily.conceptId] ?? createInitialConceptBkt(activeFamily.conceptId, activeFamily.stageId)
    : null;

  const struggle = useMathStruggleDetector(`${itemKey}:${useOriginalAnchor ? 0 : variationCount}`, isSolved || justSolved);
  const handleSoloRetry = () => { resetAttemptState(); setScaffoldResetNonce((n) => n + 1); };

  const handleGenerateVariation = () => {
    setGenerationBkt(bktStore);
    if (useOriginalAnchor) {
      setUseOriginalAnchor(false);
    } else {
      setVariationCount((n) => n + 1);
    }
    resetAttemptState();
    setScaffoldResetNonce((n) => n + 1);
  };

  const handleResetToAnchor = () => {
    setUseOriginalAnchor(true);
    resetAttemptState();
    setScaffoldResetNonce((n) => n + 1);
  };

  const syncBktOutcome = (passed: boolean, isNumericInput: boolean) => {
    if (!activeFamily) return;
    const next = recordBktAttemptInStore(bktStore, {
      conceptId: activeFamily.conceptId,
      stageId: activeFamily.stageId,
      isCorrect: passed,
      isNumericInput,
    });
    saveCramBktStore(next);
    setBktStore(next);
  };

  useEffect(() => {
    if (!externalDraftValue || activeItem.kind !== 'problem') return;
    setAnswerText(externalDraftValue.text);
    setVerification(null);
  }, [externalDraftValue, activeItem.kind]);

  const handleCheckProblem = () => {
    if (activeItem.kind !== 'problem' || !effectiveProblem) return;
    const isChoice = effectiveProblem.answerSpec.kind === 'choice';
    const raw = isChoice ? selectedChoiceId ?? '' : answerText;
    const res = verifyMathProblemAnswer(effectiveProblem, raw);
    setVerification(res);
    syncBktOutcome(res.passed, !isChoice);
    onRecordAttempt(activeItem.problem.id, res.passed, res.errorCode ? { errorCode: res.errorCode } : undefined);
    struggle.recordAttemptOutcome(res.passed, res.passed ? null : res.feedback);
    if (res.passed) {
      const tier: MathMasteryTier = usedAssistance ? 'assisted' : 'verified';
      setLastSolveTier(tier);
      onMarkProblemPassed(activeItem.problem.id, tier);
      playTactileCue('pass');
      setJustSolved(true);
    }
  };

  const handleCheckTrap = () => {
    if (activeItem.kind !== 'trap' || !effectiveTrap || !selectedChoiceId) return;
    setTrapChecked(true);
    const trapPassed = selectedChoiceId === effectiveTrap.correctChoiceId;
    syncBktOutcome(trapPassed, false);
    onRecordAttempt(activeItem.trap.id, trapPassed, trapPassed ? undefined : { errorCode: 'wrong-choice' });
    if (trapPassed) {
      onMarkTrapPassed(activeItem.trap.id, 'verified');
      playTactileCue('pass');
    }
  };

  const activeChoices = effectiveTrap
    ? effectiveTrap.choices.map((c) => c.id)
    : effectiveProblem?.answerSpec.kind === 'choice'
      ? effectiveProblem.answerSpec.choices.map((c) => c.id)
      : [];
  useMathLabKeyboardFlow({
    itemKey: `${itemKey}:${variationCount}`,
    choiceIds: activeChoices,
    canSubmitChoice: Boolean(selectedChoiceId),
    canAdvance: hasNextItem,
    isSolved: effectiveProblem
      ? Boolean(verification?.passed)
      : Boolean(effectiveTrap && trapChecked && selectedChoiceId === effectiveTrap.correctChoiceId),
    inputSelector: '#math-answer-input',
    onSelectChoice: (id) => { setSelectedChoiceId(id); setVerification(null); setTrapChecked(false); },
    onSubmit: () => (activeItem.kind === 'problem' ? handleCheckProblem() : handleCheckTrap()),
    onRateConfidence: activeItem.kind === 'problem' && onSetConfidence ? (r) => onSetConfidence(activeItem.problem.id, r) : undefined,
    onNext: onNextItem,
  });

  return (
    <section
      aria-label="Interactive Math Problem Lab"
      data-testid="math-problem-lab"
      className="h-full flex flex-col bg-[var(--surface-canvas)] min-h-0 overflow-hidden"
    >
      <div className="h-11 px-5 sm:px-8 border-b border-[var(--border-subtle)] bg-[var(--surface-canvas)]/95 flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2 min-w-0 text-xs font-mono">
          {onBack && (
            <button
              type="button"
              data-testid="math-lab-back-to-cram"
              onClick={onBack}
              className="px-2.5 py-1.5 -ml-1 rounded-lg text-xs font-sans font-medium text-[var(--text-secondary)] hover:text-white hover:bg-white/[0.07] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{backLabel ?? 'Back'}</span>
            </button>
          )}
          <span className="font-semibold whitespace-nowrap" style={{ color: 'var(--course-accent)' }}>
            {activeItem.kind === 'problem'
              ? activeItem.problem.category === 'case-study'
                ? 'Case Study'
                : `Problem ${activeItem.problem.stepNumber}`
              : 'Concept Check'}
          </span>
          <span aria-hidden="true" className="text-white/20">·</span>
          <span className="text-[var(--text-muted)] truncate">Topic {module.number} · {module.shortTitle}</span>
          {progressLabel && (
            <span className="hidden sm:inline px-2 py-0.5 rounded-md bg-white/[0.06] text-[11px] text-[var(--text-secondary)] tabular-nums shrink-0">
              {progressLabel}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <FullscreenFocusButton />
          {isSolved && (
            <span
              data-testid="math-item-verified-status"
              className="inline-flex items-center gap-1 text-xs font-medium text-emerald-400 whitespace-nowrap"
            >
              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Verified</span>
            </span>
          )}
          <button
            type="button"
            data-testid="toggle-math-visualizer-btn"
            aria-expanded={showVisualizer}
            onClick={() => setShowVisualizer((v) => !v)}
            style={
              showVisualizer
                ? {
                    borderColor: 'color-mix(in srgb, var(--course-accent) 55%, transparent)',
                    backgroundColor: 'color-mix(in srgb, var(--course-accent) 16%, transparent)',
                  }
                : undefined
            }
            className={`px-3 py-1.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
              showVisualizer
                ? 'text-[var(--text-primary)]'
                : 'bg-[var(--surface-panel)] hover:bg-[var(--surface-elevated)] border-[var(--border-subtle)] text-[var(--text-secondary)]'
            }`}
          >
            <Sliders
              className="w-3.5 h-3.5"
              style={showVisualizer ? { color: 'var(--course-accent)' } : undefined}
              aria-hidden="true"
            />
            <span>Interactive Visual</span>
          </button>
        </div>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto px-6 sm:px-10 py-6 sm:py-8">
        <div
          className={
            showVisualizer
              ? 'max-w-6xl mx-auto grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.08fr)] gap-8 xl:gap-10 items-start'
              : 'max-w-3xl mx-auto space-y-6'
          }
        >
          {showVisualizer && (
            <div
              data-testid="math-visualizer-panel"
              className="p-5 sm:p-6 rounded-xl bg-[var(--surface-panel)]/85 border border-[var(--border-subtle)] space-y-3.5 xl:sticky xl:top-2 min-w-0"
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-[var(--text-primary)]">
                  Visual Intuition — {module.shortTitle}
                </span>
                <span className="text-[11px] font-mono text-[var(--text-muted)]">
                  {module.weekLabel}
                </span>
              </div>
              <MathVisualizerWidget
                kind={module.visualizerKind}
                activeProblem={effectiveProblem ?? undefined}
              />
            </div>
          )}

          <div className="space-y-6 min-w-0">
            {activeFamily && activeBktRec && (
              <MathLabProceduralBar
                kind={activeItem.kind}
                family={activeFamily}
                isProceduralActive={isProceduralActive}
                variationCount={variationCount}
                activeSeed={activeSeed}
                bktMasteryPct={Math.round(activeBktRec.pMastery * 100)}
                isMastered={isConceptMastered(activeBktRec)}
                bktRecord={activeBktRec}
                onGenerateVariation={handleGenerateVariation}
                onResetToAnchor={handleResetToAnchor}
              />
            )}

            {effectiveProblem ? (
              <div className="space-y-6">
                <div className="space-y-3">
                  {effectiveProblem.caseStudyTitle && (
                    <div className="text-xs font-mono text-sky-300">
                      Case Study · {effectiveProblem.caseStudyTitle}
                    </div>
                  )}
                  <h2 className="text-xl sm:text-[22px] font-semibold text-[var(--text-primary)] tracking-tight leading-snug">
                    {effectiveProblem.title}
                  </h2>
                  <p data-testid="math-problem-prompt" className="text-[15px] leading-[1.7] text-[var(--text-secondary)]">
                    <MathInlineText text={effectiveProblem.prompt} />
                  </p>
                </div>

                <MathProblemGivenData problem={effectiveProblem} />
                <MathSetupCheck module={module} problem={effectiveProblem} />
                <MathContextualFormulasCard
                  moduleNumber={module.number}
                  formulas={module.formulas}
                  collapsible
                  defaultExpanded={false}
                  testId="math-lab-topic-formulas"
                />

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleCheckProblem();
                  }}
                  className="p-5 sm:p-6 rounded-xl bg-[var(--surface-panel)] border border-[var(--border-subtle)] space-y-4"
                >
                  <label htmlFor="math-answer-input" className="text-xs font-semibold text-[var(--text-primary)] block">
                    {effectiveProblem.inputLabel}
                  </label>

                  {effectiveProblem.answerSpec.kind === 'choice' ? (
                    <div className="space-y-2.5">
                      {effectiveProblem.answerSpec.choices.map((choice) => {
                        const isSelected = selectedChoiceId === choice.id;
                        return (
                          <button
                            key={choice.id}
                            type="button"
                            onClick={() => { setSelectedChoiceId(choice.id); setVerification(null); }}
                            style={
                              isSelected
                                ? {
                                    borderColor: 'var(--course-accent)',
                                    backgroundColor: 'color-mix(in srgb, var(--course-accent) 16%, transparent)',
                                  }
                                : undefined
                            }
                            className={`w-full text-left px-4 py-3 rounded-lg border text-xs transition-colors ${
                              isSelected
                                ? 'text-[var(--text-primary)]'
                                : 'bg-[var(--surface-canvas)]/70 border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-white/25'
                            }`}
                          >
                            <MathInlineText text={choice.label} />
                          </button>
                        );
                      })}
                      <button
                        type="submit"
                        data-testid="math-verify-btn"
                        disabled={!selectedChoiceId}
                        style={{ backgroundColor: 'var(--course-accent)', color: 'var(--course-accent-fg)' }}
                        className="tactile-primary px-5 py-2.5 rounded-lg hover:brightness-110 disabled:opacity-45 text-xs font-semibold whitespace-nowrap transition-all"
                      >
                        Verify Answer
                      </button>
                    </div>
                  ) : (
                    <div className="flex flex-col sm:flex-row gap-2.5">
                      <input
                        id="math-answer-input"
                        data-testid="math-answer-input"
                        type="text"
                        value={answerText}
                        onChange={(e) => {
                          setAnswerText(e.target.value);
                          setVerification(null);
                          struggle.recordInputActivity();
                        }}
                        placeholder={effectiveProblem.inputPlaceholder}
                        className="flex-1 min-w-0 px-3.5 py-2.5 rounded-lg bg-[var(--surface-canvas)] border border-[var(--border-strong)] text-sm font-mono text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--course-accent)]"
                      />
                      <button
                        type="submit"
                        data-testid="math-verify-btn"
                        style={{ backgroundColor: 'var(--course-accent)', color: 'var(--course-accent-fg)' }}
                        className="tactile-primary px-5 py-2.5 rounded-lg hover:brightness-110 text-xs font-semibold whitespace-nowrap shrink-0 transition-all"
                      >
                        Verify Answer
                      </button>
                    </div>
                  )}

                  {effectiveProblem.unitHint && (
                    <p className="text-xs text-[var(--text-muted)]">{effectiveProblem.unitHint}</p>
                  )}
                </form>

                {verification && (
                  <MathProblemFeedbackBanner
                    verification={verification}
                    itemId={activeItem.kind === 'problem' ? activeItem.problem.id : itemKey}
                    itemTitle={effectiveProblem.title}
                    tier={lastSolveTier ?? masteryTier ?? 'verified'}
                    confidenceRating={confidenceRating}
                    hasProceduralFamily={Boolean(activeFamily)}
                    hasNextItem={hasNextItem}
                    backLabel={backLabel}
                    onGenerateVariation={handleGenerateVariation}
                    onNextItem={onNextItem}
                    onBack={onBack}
                    onSoloRetry={handleSoloRetry}
                    onSetConfidence={onSetConfidence}
                    onAskCoach={onAskCoach}
                  />
                )}

                {struggle.nudgeReason && onAskCoach && (
                  <MathCoachNudge
                    reason={struggle.nudgeReason}
                    problemTitle={effectiveProblem.title}
                    diagnosticDetail={struggle.lastDiagnostic}
                    onOpenCoach={(prompt) => {
                      struggle.clearNudge();
                      onAskCoach(prompt);
                    }}
                    onDefer={struggle.deferNudge}
                  />
                )}

                <MathProgressiveScaffold
                  module={module}
                  problem={effectiveProblem}
                  forceRevealAll={justSolved}
                  resetNonce={scaffoldResetNonce}
                  onAssistanceUsed={() => setUsedAssistance(true)}
                  onRevealAllClicked={struggle.recordRevealAllClicked}
                />
              </div>
            ) : effectiveTrap ? (
              <MathTrapCheckPanel
                trap={effectiveTrap}
                selectedChoiceId={selectedChoiceId}
                trapChecked={trapChecked}
                hasNextItem={hasNextItem}
                diagnosticBug={selectedChoiceId ? procTrap?.diagnosticByChoiceId[selectedChoiceId] : undefined}
                onSelectChoice={(choiceId) => { setSelectedChoiceId(choiceId); setTrapChecked(false); }}
                onCheckTrap={handleCheckTrap}
                onNextItem={onNextItem}
                onFreshVariation={activeFamily ? handleGenerateVariation : undefined}
              />
            ) : null}
          </div>
        </div>
      </div>
    </section>
  );
});
