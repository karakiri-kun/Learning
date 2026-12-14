import { memo, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, RefreshCw, Sparkles } from 'lucide-react';
import {
  createInitialConceptBkt,
  deriveVariationSeed,
  getStageBktStats,
  getTierForMastery,
  isConceptMastered,
  loadCramBktStore,
  markConceptTaughtInStore,
  recordBktAttemptInStore,
  saveCramBktStore,
  selectNextAdaptiveStep,
  type AdaptiveNextStep,
  type CramBktStore,
} from '../../utils/math/cramBktMastery';
import {
  getStageConceptFamilies,
  type GeneratedDrillProblem,
  type ProceduralConceptFamily,
} from '../../utils/math/cramGenerators';
import {
  getStageCalibrationSummaryFromStore,
  inferCourseIdFromStageId,
  loadCramCalibrationStore,
  recordCramDrillOutcome,
  type StageCalibrationSummary,
} from '../../utils/math/cramAdaptiveCalibration';
import { evaluateMathExpression } from '../../utils/math/safeMathEvaluator';
import { CramBktStageHeader } from './CramBktStageHeader';
import { CramConceptBriefCard } from './CramConceptBriefCard';
import {
  CramDrillFeedbackCard,
  type CramDrillAnswerFeedback,
} from './CramDrillFeedbackCard';
import { MathInlineText } from './MathInlineText';
import { MathExpressionInput } from './MathExpressionInput';

interface CramIntenseDrillPanelProps {
  stageId: string;
  stageNumber: number;
  isVisible?: boolean;
  onMasteredChange?: (mastered: boolean) => void;
}

const TIER_LABELS: Record<1 | 2 | 3, string> = {
  1: 'Level 1 · Concept',
  2: 'Level 2 · Applied',
  3: 'Level 3 · Exam-Style (No Choices)',
};

export const CramIntenseDrillPanel = memo(function CramIntenseDrillPanel({
  stageId,
  stageNumber,
  isVisible = true,
  onMasteredChange,
}: CramIntenseDrillPanelProps) {
  const courseId = inferCourseIdFromStageId(stageId);
  const families = useMemo(() => getStageConceptFamilies(stageId), [stageId]);
  const conceptIds = useMemo(() => families.map((f) => f.conceptId), [families]);

  const [bktStore, setBktStore] = useState<CramBktStore>(() => loadCramBktStore());
  const [calibration, setCalibration] = useState<StageCalibrationSummary>(() =>
    getStageCalibrationSummaryFromStore(loadCramCalibrationStore(), courseId, stageId)
  );
  const [lastConceptId, setLastConceptId] = useState<string | null>(null);
  const [seedSalt, setSeedSalt] = useState(0);
  const [step, setStep] = useState<AdaptiveNextStep | null>(() =>
    selectNextAdaptiveStep(conceptIds, stageId, loadCramBktStore(), null, 0)
  );
  const [showAllConceptsGuide, setShowAllConceptsGuide] = useState(false);
  const [numericInput, setNumericInput] = useState('');
  const [numericParseError, setNumericParseError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<CramDrillAnswerFeedback | null>(null);
  const [lastBugByConceptId, setLastBugByConceptId] = useState<Record<string, string>>({});

  useEffect(() => {
    const freshBkt = loadCramBktStore();
    const freshCal = getStageCalibrationSummaryFromStore(
      loadCramCalibrationStore(),
      courseId,
      stageId
    );
    setBktStore(freshBkt);
    setCalibration(freshCal);
    setLastConceptId(null);
    setSeedSalt(0);
    setFeedback(null);
    setNumericInput('');
    setNumericParseError(null);
    setShowAllConceptsGuide(false);
    setStep(selectNextAdaptiveStep(conceptIds, stageId, freshBkt, null, 0));
  }, [courseId, stageId, conceptIds]);

  useEffect(() => {
    if (!isVisible) return;
    setBktStore(loadCramBktStore());
  }, [isVisible]);

  const stats = useMemo(
    () => getStageBktStats(conceptIds, stageId, bktStore),
    [conceptIds, stageId, bktStore]
  );

  useEffect(() => {
    onMasteredChange?.(stats.allMastered);
  }, [stageId, stats.allMastered, onMasteredChange]);

  const activeFamily: ProceduralConceptFamily | null = useMemo(() => {
    if (!step) return families[0] ?? null;
    return families.find((f) => f.conceptId === step.conceptId) ?? families[0] ?? null;
  }, [families, step]);

  const activeRecord = useMemo(() => {
    if (!activeFamily) return null;
    return (
      bktStore.byConceptId[activeFamily.conceptId] ??
      createInitialConceptBkt(activeFamily.conceptId, stageId)
    );
  }, [activeFamily, bktStore, stageId]);

  const activeProblem: GeneratedDrillProblem | null = useMemo(() => {
    if (!activeFamily || !step || step.mode !== 'drill') return null;
    return activeFamily.generate(step.seed, step.tier);
  }, [activeFamily, step]);

  const commitOutcome = (args: {
    isCorrect: boolean;
    isNumericInput: boolean;
    chosenChoiceId?: string;
    submittedNumericText?: string;
    diagnosticBug?: string;
  }) => {
    if (!activeFamily || !activeRecord || !activeProblem) return;
    const prevPct = Math.round(activeRecord.pMastery * 100);
    const prevTier = getTierForMastery(activeRecord.pMastery);
    const wasMastered = isConceptMastered(activeRecord);

    const nextBkt = recordBktAttemptInStore(bktStore, {
      conceptId: activeFamily.conceptId,
      stageId,
      isCorrect: args.isCorrect,
      isNumericInput: args.isNumericInput,
      numChoices: activeProblem.choices?.length,
    });
    saveCramBktStore(nextBkt);
    setBktStore(nextBkt);

    const updatedRec = nextBkt.byConceptId[activeFamily.conceptId];
    const nextPct = Math.round(updatedRec.pMastery * 100);
    const nextTier = getTierForMastery(updatedRec.pMastery);
    const nowMastered = isConceptMastered(updatedRec);

    const nextCalStore = recordCramDrillOutcome({
      courseId,
      stageId,
      cardId: activeFamily.conceptId,
      conceptLabel: activeFamily.title,
      relatedItemId: activeFamily.relatedItemId,
      isCorrect: args.isCorrect,
      isTransfer: args.isCorrect && (activeProblem.tier >= 2 || nowMastered),
    });
    setCalibration(getStageCalibrationSummaryFromStore(nextCalStore, courseId, stageId));
    setLastConceptId(activeFamily.conceptId);
    setLastBugByConceptId((prev) => {
      const next = { ...prev };
      if (!args.isCorrect && args.diagnosticBug) next[activeFamily.conceptId] = args.diagnosticBug;
      else if (args.isCorrect) delete next[activeFamily.conceptId];
      return next;
    });

    setFeedback({
      isCorrect: args.isCorrect,
      chosenChoiceId: args.chosenChoiceId,
      submittedNumericText: args.submittedNumericText,
      prevMasteryPct: prevPct,
      nextMasteryPct: nextPct,
      diagnosticBug: args.diagnosticBug,
      escalatedTier: nextTier > prevTier,
      newlyMasteredConcept: !wasMastered && nowMastered,
    });
  };

  const handleChooseOption = (choiceId: 'a' | 'b' | 'c' | 'd') => {
    if (!activeProblem || feedback) return;
    const chosen = activeProblem.choices?.find((c) => c.id === choiceId);
    const isCorrect = choiceId === activeProblem.correctChoiceId;
    commitOutcome({
      isCorrect,
      isNumericInput: false,
      chosenChoiceId: choiceId,
      diagnosticBug: isCorrect ? undefined : chosen?.diagnosticBug,
    });
  };

  const handleSubmitNumeric = () => {
    if (!activeProblem || feedback || activeProblem.expectedNumeric === undefined) return;
    const raw = numericInput.trim().replace(/%$/, '').replace(/×$/, '').trim();
    if (!raw) return;
    const ev = evaluateMathExpression(raw);
    if (!ev.ok) {
      setNumericParseError(`Couldn't parse "${numericInput}" — enter a number or fraction like 1/4 or 25.`);
      return;
    }
    setNumericParseError(null);
    const tol = activeProblem.tolerance ?? 0.02;
    const isCorrect = Math.abs(ev.value - activeProblem.expectedNumeric) <= tol;
    commitOutcome({
      isCorrect,
      isNumericInput: true,
      submittedNumericText: numericInput.trim(),
      diagnosticBug: isCorrect
        ? undefined
        : `You entered ${ev.value} — expected ${activeProblem.canonicalAnswer}. Check the step-by-step calculation below.`,
    });
  };

  const handleFinishBrief = () => {
    if (!activeFamily) return;
    const nextBkt = markConceptTaughtInStore(bktStore, activeFamily.conceptId, stageId);
    saveCramBktStore(nextBkt);
    setBktStore(nextBkt);
    const rec = nextBkt.byConceptId[activeFamily.conceptId];
    const nextSalt = seedSalt + 1;
    setSeedSalt(nextSalt);
    setFeedback(null);
    setNumericInput('');
    setNumericParseError(null);
    setStep({
      conceptId: activeFamily.conceptId,
      mode: 'drill',
      reason: 'lowest-mastery',
      tier: getTierForMastery(rec.pMastery),
      seed: deriveVariationSeed(activeFamily.conceptId, rec.nextSeedCounter, nextSalt),
    });
  };

  const handleNextAdaptive = () => {
    const nextSalt = seedSalt + 1;
    setSeedSalt(nextSalt);
    setFeedback(null);
    setNumericInput('');
    setNumericParseError(null);
    setStep(selectNextAdaptiveStep(conceptIds, stageId, bktStore, lastConceptId, nextSalt));
  };

  const handleSameConceptFreshVariation = (targetConceptId?: string) => {
    const id = targetConceptId ?? activeFamily?.conceptId;
    if (!id) return;
    const rec = bktStore.byConceptId[id] ?? createInitialConceptBkt(id, stageId);
    const nextSalt = seedSalt + 1;
    setSeedSalt(nextSalt);
    setFeedback(null);
    setNumericInput('');
    setNumericParseError(null);
    setStep({
      conceptId: id,
      mode: rec.taught ? 'drill' : 'teach',
      reason: rec.taught ? 'practice-extra' : 'first-intro',
      tier: getTierForMastery(rec.pMastery),
      seed: deriveVariationSeed(id, rec.nextSeedCounter + nextSalt, nextSalt),
    });
  };

  const handleOpenBriefForConcept = (conceptId: string) => {
    const rec = bktStore.byConceptId[conceptId] ?? createInitialConceptBkt(conceptId, stageId);
    setFeedback(null);
    setNumericInput('');
    setNumericParseError(null);
    setStep({
      conceptId,
      mode: 'teach',
      reason: 'first-intro',
      tier: getTierForMastery(rec.pMastery),
      seed: deriveVariationSeed(conceptId, rec.nextSeedCounter, seedSalt + 1),
    });
  };

  if (families.length === 0) return null;

  const activeWeakLabels = calibration.activeWeakConcepts
    .slice(0, 3)
    .map((c) => c.conceptLabel);

  return (
    <div
      data-testid="cram-intense-drill-panel"
      className="rounded-xl bg-[var(--surface-panel)] border border-[var(--border-subtle)] p-4 sm:p-5 space-y-4 min-w-0 overflow-hidden"
    >
      <CramBktStageHeader
        stageId={stageId}
        stageNumber={stageNumber}
        families={families}
        bktStore={bktStore}
        stats={stats}
        activeConceptId={activeFamily?.conceptId ?? null}
        activeWeakLabels={activeWeakLabels}
        showAllConceptsGuide={showAllConceptsGuide}
        onToggleAllConceptsGuide={() => setShowAllConceptsGuide((v) => !v)}
        onSelectConceptBrief={handleOpenBriefForConcept}
        onDrillConcept={(conceptId) => {
          setShowAllConceptsGuide(false);
          handleSameConceptFreshVariation(conceptId);
        }}
      />

      {stats.allMastered && (
        <div
          data-testid="cram-intense-drill-complete"
          className="rounded-lg bg-emerald-500/10 border border-emerald-500/35 p-3.5 flex items-center justify-between gap-3 flex-wrap"
        >
          <div className="flex items-start gap-2 min-w-0">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
            <div className="text-xs leading-relaxed">
              <div className="font-semibold text-emerald-200">
                Stage {stageNumber} Mastery Unlocked ({stats.masteredConcepts}/{stats.totalConcepts} concepts ≥ 90%)
              </div>
              <div className="text-[var(--text-secondary)]">
                You can move on now — or keep generating endless Tier-3 cold variations below.
              </div>
            </div>
          </div>
        </div>
      )}

      {activeFamily && activeRecord && step?.mode === 'teach' ? (
        <CramConceptBriefCard
          family={activeFamily}
          reason={step.reason === 'struggle-remediation' ? 'struggle-remediation' : 'first-intro'}
          pMasteryPct={Math.round(activeRecord.pMastery * 100)}
          bktRecord={activeRecord}
          recentMisconception={lastBugByConceptId[activeFamily.conceptId] ?? null}
          onReadyToDrill={handleFinishBrief}
        />
      ) : activeFamily && activeRecord && activeProblem ? (
        <div className="space-y-3.5 min-w-0">
          <div className="flex items-center justify-between gap-2 flex-wrap text-xs">
            <span
              data-testid="cram-drill-tier-kicker"
              className={`font-mono font-medium inline-flex items-center gap-1.5 ${
                activeProblem.tier === 3
                  ? 'text-amber-300'
                  : activeProblem.tier === 2
                    ? 'text-emerald-300'
                    : 'text-sky-300'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>
                {activeFamily.shortTag} · {TIER_LABELS[activeProblem.tier]}
              </span>
            </span>

            <div className="flex items-center gap-3 font-mono text-[11px] text-[var(--text-muted)]">
              <button
                type="button"
                data-testid="cram-review-brief-btn"
                onClick={() => handleOpenBriefForConcept(activeFamily.conceptId)}
                className="text-sky-300 hover:text-sky-200 transition-colors"
              >
                Concept Brief
              </button>
              <button
                type="button"
                data-testid="cram-new-variation-btn"
                onClick={() => handleSameConceptFreshVariation(activeFamily.conceptId)}
                className="inline-flex items-center gap-1 text-[var(--text-secondary)] hover:text-white transition-colors"
              >
                <RefreshCw className="w-3 h-3" aria-hidden="true" />
                <span>Fresh Variation</span>
              </button>
              <span className="tabular-nums">#{activeProblem.seed % 10000}</span>
            </div>
          </div>

          <p
            data-testid="cram-drill-prompt"
            className="text-[14.5px] text-[var(--text-primary)] leading-relaxed font-medium"
          >
            <MathInlineText text={activeProblem.prompt} />
          </p>

          {activeProblem.inputMode === 'numeric' ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSubmitNumeric();
              }}
              className="space-y-2"
            >
              <div className="flex items-start gap-2">
                <MathExpressionInput
                  ariaLabel="Enter exact numeric answer"
                  testId="cram-drill-numeric-input"
                  disabled={feedback !== null}
                  value={numericInput}
                  onChange={(next) => {
                    setNumericInput(next);
                    setNumericParseError(null);
                  }}
                  placeholder={activeProblem.numericPlaceholder ?? 'Enter exact value'}
                  className="w-full px-3.5 py-2.5 rounded-md bg-[var(--surface-elevated)] border border-[var(--border-strong)] text-sm font-mono text-white focus:outline-none focus:border-[var(--course-accent)] disabled:opacity-60"
                />
                {activeProblem.numericUnit && (
                  <span className="text-xs font-mono text-[var(--text-muted)] shrink-0">
                    {activeProblem.numericUnit}
                  </span>
                )}
                <button
                  type="submit"
                  data-testid="cram-drill-numeric-submit"
                  disabled={feedback !== null || numericInput.trim().length === 0}
                  style={{ backgroundColor: 'var(--course-accent)', color: 'var(--course-accent-fg)' }}
                  className="px-4 py-2.5 rounded-md text-xs font-semibold hover:brightness-110 disabled:opacity-40 whitespace-nowrap"
                >
                  Check Proof
                </button>
              </div>
              {numericParseError && (
                <p className="text-xs text-amber-300">{numericParseError}</p>
              )}
            </form>
          ) : (
            <div className="space-y-2">
              {activeProblem.choices?.map((choice) => {
                const isChosen = feedback?.chosenChoiceId === choice.id;
                const isCorrectChoice = choice.id === activeProblem.correctChoiceId;
                return (
                  <button
                    key={choice.id}
                    type="button"
                    disabled={feedback !== null}
                    data-testid={`cram-drill-choice-${choice.id}`}
                    onClick={() => handleChooseOption(choice.id)}
                    className={`w-full text-left px-3.5 py-2.5 rounded-md border text-[13px] leading-snug transition-colors ${
                      feedback
                        ? isCorrectChoice
                          ? 'bg-emerald-500/14 border-emerald-400/50 text-emerald-100'
                          : isChosen
                            ? 'bg-rose-500/14 border-rose-400/50 text-rose-100'
                            : 'bg-white/[0.02] border-[var(--border-subtle)] text-[var(--text-muted)]'
                        : 'bg-white/[0.03] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-white/[0.07] hover:text-white cursor-pointer'
                    }`}
                  >
                    <span className="font-mono uppercase text-[var(--text-muted)] mr-2">
                      {choice.id}.
                    </span>
                    <MathInlineText text={choice.label} />
                  </button>
                );
              })}
            </div>
          )}

          {feedback && (
            <CramDrillFeedbackCard
              feedback={feedback}
              conceptShortTag={activeFamily.shortTag}
              stepByStepSolution={activeProblem.stepByStepSolution}
              stageMastered={stats.allMastered}
              onAnotherVariation={() => handleSameConceptFreshVariation(activeFamily.conceptId)}
              onNextAdaptive={handleNextAdaptive}
            />
          )}
        </div>
      ) : null}
    </div>
  );
});
