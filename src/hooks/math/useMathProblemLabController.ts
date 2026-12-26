import { useEffect, useMemo, useRef, useState } from 'react';
import { useMathLabKeyboardFlow } from './useMathLabKeyboardFlow';
import { useMathStruggleDetector } from './useMathStruggleDetector';
import type {
  MathConfidenceRating,
  MathMasteryTier,
  MathModuleSpec,
} from '../../types/course';
import {
  loadCramBktStore,
  recordBktAttemptInStore,
  saveCramBktStore,
  type CramBktStore,
} from '../../utils/math/cramBktMastery';
import { getProceduralFamiliesForLabItem } from '../../utils/math/proceduralCourseAdapter';
import {
  resolveProceduralLabItem,
  type ActiveMathLabItem,
} from '../../utils/math/mathLabProceduralResolver';
import {
  verifyMathProblemAnswer,
  type MathVerificationResult,
} from '../../utils/math/mathAnswerVerifier';
import { playTactileCue } from '../../utils/audioChime';
import { computeNextScaffoldHintLabel } from '../../components/math/MathProgressiveScaffold';
import { SOCRATIC_STEP_DRAFT_EVENT } from '../../components/math/scratch/ScratchLatexNotepad';
import {
  clearMathProblemDraft,
  loadMathProblemDraft,
  saveMathProblemDraft,
} from '../../utils/sessionContinuity';

interface UseMathProblemLabControllerParams {
  module: MathModuleSpec;
  activeItem: ActiveMathLabItem;
  isSolved: boolean;
  externalDraftValue?: { text: string; seq: number } | null;
  hasNextItem: boolean;
  onMarkProblemPassed: (problemId: string, tier?: MathMasteryTier) => void;
  onMarkTrapPassed: (trapId: string, tier?: MathMasteryTier) => void;
  onSetConfidence?: (itemId: string, rating: MathConfidenceRating) => void;
  onRecordAttempt: (
    itemId: string,
    passed?: boolean,
    meta?: { moduleId?: string; kind?: 'problem' | 'trap'; errorCode?: string }
  ) => void;
  onNextItem: () => void;
}

export function useMathProblemLabController({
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
}: UseMathProblemLabControllerParams) {
  const itemKey =
    activeItem.kind === 'problem' ? activeItem.problem.id : activeItem.trap.id;

  const [initialDraft] = useState(() =>
    !isSolved ? loadMathProblemDraft(itemKey) : null
  );
  const [answerText, setAnswerText] = useState(() => initialDraft?.answerText ?? '');
  const [selectedChoiceId, setSelectedChoiceId] = useState<string | null>(
    () => initialDraft?.selectedChoiceId ?? null
  );
  const [verification, setVerification] = useState<MathVerificationResult | null>(null);
  const [trapChecked, setTrapChecked] = useState(false);
  const [justSolved, setJustSolved] = useState(false);
  const [usedAssistance, setUsedAssistance] = useState(false);
  const [lastSolveTier, setLastSolveTier] = useState<MathMasteryTier | null>(null);
  const [scaffoldResetNonce, setScaffoldResetNonce] = useState(0);

  const [showVisualizer, setShowVisualizer] = useState(false);
  const [showFormulas, setShowFormulas] = useState(false);
  const [showSetupCheck, setShowSetupCheck] = useState(false);
  const [showStepCheck, setShowStepCheck] = useState(false);
  const [hintStage, setHintStage] = useState<0 | 1 | 2 | 3>(
    () => initialDraft?.hintStage ?? 0
  );
  const [revealedSteps, setRevealedSteps] = useState(
    () => initialDraft?.revealedSteps ?? 1
  );
  const [hintClicks, setHintClicks] = useState(0);
  const isSolvedRef = useRef(isSolved);
  isSolvedRef.current = isSolved;
  const draftItemKeyRef = useRef(itemKey);
  const didMountItemKeyRef = useRef(false);

  const [bktStore, setBktStore] = useState<CramBktStore>(() => loadCramBktStore());
  const [generationBkt, setGenerationBkt] = useState<CramBktStore>(() =>
    loadCramBktStore()
  );
  const [sessionSeed, setSessionSeed] = useState<number>(() => (Date.now() % 9000) + 17);
  const [variationCount, setVariationCount] = useState(1);
  const [useOriginalAnchor, setUseOriginalAnchor] = useState(true);

  const defaultFamily = useMemo(
    () => getProceduralFamiliesForLabItem(module.id, itemKey)[0] ?? null,
    [module.id, itemKey]
  );

  const resetAttemptState = () => {
    setAnswerText('');
    setSelectedChoiceId(null);
    setVerification(null);
    setTrapChecked(false);
    setJustSolved(false);
    setUsedAssistance(false);
    setLastSolveTier(null);
    setHintStage(0);
    setRevealedSteps(1);
    setHintClicks(0);
    setShowSetupCheck(false);
  };

  useEffect(() => {
    const freshBkt = loadCramBktStore();
    if (didMountItemKeyRef.current) {
      resetAttemptState();
      const saved = !isSolvedRef.current ? loadMathProblemDraft(itemKey) : null;
      if (saved) {
        setAnswerText(saved.answerText);
        setSelectedChoiceId(saved.selectedChoiceId);
        setHintStage(saved.hintStage);
        setRevealedSteps(saved.revealedSteps);
      }
      setUseOriginalAnchor(true);
      setVariationCount(1);
      setShowFormulas(false);
      setShowStepCheck(false);
      setSessionSeed((s) => ((s * 31 + 17) % 9000) + 11);
      setBktStore(freshBkt);
      setGenerationBkt(freshBkt);
    } else {
      didMountItemKeyRef.current = true;
    }
    draftItemKeyRef.current = itemKey;
  }, [itemKey]);

  useEffect(() => {
    setShowVisualizer(false);
  }, [module.id]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onScratchDraft = () => setShowStepCheck(true);
    window.addEventListener(SOCRATIC_STEP_DRAFT_EVENT, onScratchDraft);
    return () => window.removeEventListener(SOCRATIC_STEP_DRAFT_EVENT, onScratchDraft);
  }, []);

  const procBuilt = useMemo(
    () =>
      resolveProceduralLabItem({
        activeItem,
        useOriginalAnchor,
        sessionSeed,
        variationCount,
        itemKey,
        generationBkt,
      }),
    [activeItem, generationBkt, itemKey, sessionSeed, useOriginalAnchor, variationCount]
  );

  const procTrap = procBuilt?.kind === 'trap' ? procBuilt : null;
  const effectiveProblem =
    activeItem.kind === 'problem'
      ? procBuilt?.kind === 'problem'
        ? procBuilt.problem
        : activeItem.problem
      : null;
  const effectiveTrap =
    activeItem.kind === 'trap' ? procTrap?.trap ?? activeItem.trap : null;
  const activeFamily = procBuilt?.family ?? defaultFamily;
  const activeConceptBkt = activeFamily ? bktStore.byConceptId[activeFamily.conceptId] : undefined;
  const bktMasteryP = activeConceptBkt ? activeConceptBkt.pMastery : null;
  const priorAttempts = activeConceptBkt ? activeConceptBkt.attempts : 0;

  const struggle = useMathStruggleDetector(
    `${itemKey}:${useOriginalAnchor ? 0 : variationCount}`,
    isSolved || justSolved
  );

  const handleSoloRetry = () => {
    resetAttemptState();
    setScaffoldResetNonce((n) => n + 1);
  };

  const handleGenerateVariation = () => {
    setGenerationBkt(bktStore);
    if (useOriginalAnchor) setUseOriginalAnchor(false);
    else setVariationCount((n) => n + 1);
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
    onRecordAttempt(
      activeItem.problem.id,
      res.passed,
      res.errorCode ? { errorCode: res.errorCode } : undefined
    );
    struggle.recordAttemptOutcome(res.passed, res.passed ? null : res.feedback);
    if (res.passed) {
      clearMathProblemDraft(itemKey);
      const tier: MathMasteryTier = usedAssistance ? 'assisted' : 'verified';
      setLastSolveTier(tier);
      onMarkProblemPassed(activeItem.problem.id, tier);
      playTactileCue('pass');
      setJustSolved(true);
      setHintStage(3);
      setRevealedSteps(effectiveProblem.derivationSteps.length);
    }
  };

  const handleCheckTrap = () => {
    if (activeItem.kind !== 'trap' || !effectiveTrap || !selectedChoiceId) return;
    setTrapChecked(true);
    const trapPassed = selectedChoiceId === effectiveTrap.correctChoiceId;
    syncBktOutcome(trapPassed, false);
    onRecordAttempt(
      activeItem.trap.id,
      trapPassed,
      trapPassed ? undefined : { errorCode: 'wrong-choice' }
    );
    if (trapPassed) {
      clearMathProblemDraft(itemKey);
      onMarkTrapPassed(activeItem.trap.id, 'verified');
      playTactileCue('pass');
    }
  };

  const trapSolvedNow =
    Boolean(effectiveTrap && trapChecked && selectedChoiceId === effectiveTrap.correctChoiceId);

  useEffect(() => {
    if (
      isSolved ||
      justSolved ||
      trapSolvedNow ||
      Boolean(verification?.passed) ||
      draftItemKeyRef.current !== itemKey
    ) {
      return;
    }
    const timer = setTimeout(() => {
      saveMathProblemDraft(itemKey, {
        answerText,
        selectedChoiceId,
        hintStage,
        revealedSteps,
      });
    }, 250);
    return () => clearTimeout(timer);
  }, [
    answerText,
    hintStage,
    isSolved,
    itemKey,
    justSolved,
    revealedSteps,
    selectedChoiceId,
    trapSolvedNow,
    verification,
  ]);

  const totalSteps = effectiveProblem?.derivationSteps.length ?? 0;
  const shownStepsCount =
    hintStage < 2 ? 0 : hintStage === 2 ? Math.min(1, totalSteps) : revealedSteps;
  const allStepsRevealed = totalSteps === 0 || shownStepsCount >= totalSteps;
  const nextHintLabel = effectiveProblem
    ? computeNextScaffoldHintLabel(hintStage, revealedSteps, totalSteps)
    : null;

  const handleAdvanceHint = () => {
    const nextClicks = hintClicks + 1;
    setHintClicks(nextClicks);
    if (hintStage === 0) return setHintStage(1);
    if (hintStage === 1) {
      setHintStage(2);
      setRevealedSteps(Math.min(1, totalSteps));
      if (nextClicks > 2) setUsedAssistance(true);
      return;
    }
    setUsedAssistance(true);
    if (hintStage === 2 && totalSteps > 1) {
      setHintStage(3);
      setRevealedSteps(Math.min(2, totalSteps));
      return;
    }
    if (hintStage === 3 && revealedSteps < totalSteps) {
      setRevealedSteps((prev) => Math.min(totalSteps, prev + 1));
    }
  };

  const handleRevealAllSteps = () => {
    setUsedAssistance(true);
    struggle.recordRevealAllClicked();
    setHintStage(3);
    setRevealedSteps(totalSteps);
  };

  const activeChoices = effectiveTrap
    ? effectiveTrap.choices.map((c) => c.id)
    : effectiveProblem?.answerSpec.kind === 'choice'
      ? effectiveProblem.answerSpec.choices.map((c) => c.id)
      : [];

  useMathLabKeyboardFlow({
    itemKey: `${itemKey}:${useOriginalAnchor ? 0 : variationCount}`,
    choiceIds: activeChoices,
    canSubmitChoice: Boolean(selectedChoiceId),
    canAdvance: hasNextItem,
    isSolved: effectiveProblem
      ? Boolean(verification?.passed)
      : Boolean(
          effectiveTrap && trapChecked && selectedChoiceId === effectiveTrap.correctChoiceId
        ),
    inputSelector: '#math-answer-input',
    onSelectChoice: (id) => {
      setSelectedChoiceId(id);
      setVerification(null);
      setTrapChecked(false);
    },
    onSubmit: () =>
      activeItem.kind === 'problem' ? handleCheckProblem() : handleCheckTrap(),
    onRateConfidence:
      activeItem.kind === 'problem' && onSetConfidence
        ? (r) => onSetConfidence(activeItem.problem.id, r)
        : undefined,
    onNext: onNextItem,
  });

  return {
    itemKey,
    answerText,
    setAnswerText,
    selectedChoiceId,
    setSelectedChoiceId,
    verification,
    setVerification,
    trapChecked,
    setTrapChecked,
    justSolved,
    setUsedAssistance,
    lastSolveTier,
    scaffoldResetNonce,
    showVisualizer,
    setShowVisualizer,
    showFormulas,
    setShowFormulas,
    showSetupCheck,
    setShowSetupCheck,
    showStepCheck,
    setShowStepCheck,
    hintStage,
    setHintStage,
    revealedSteps,
    setRevealedSteps,
    variationCount,
    isProceduralActive: Boolean(procBuilt),
    procTrap,
    effectiveProblem,
    effectiveTrap,
    activeFamily,
    bktMasteryP,
    priorAttempts,
    struggle,
    allStepsRevealed,
    nextHintLabel,
    handleSoloRetry,
    handleGenerateVariation,
    handleResetToAnchor,
    handleCheckProblem,
    handleCheckTrap,
    handleAdvanceHint,
    handleRevealAllSteps,
  };
}
