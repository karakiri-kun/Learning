import {
  useCallback,
  useEffect,
  useState,
  type Dispatch,
  type SetStateAction,
} from 'react';
import { loadLocalAiConfig, requestLocalLlmJson } from '../../utils/ai/localLlmClient';
import {
  evaluateExactRecallAnswer,
  recordMasteryOutcome,
  type CampDebriefSummary,
  type CampRoundPlan,
} from '../../utils/masteryEngine';
import type { CampInteractiveChallenge } from '../../data/mastery/campChallengeBank';
import type {
  MasteryStats,
  PredictOutcomeCategory,
  SprintSummary,
} from '../../types/workbench';

export interface CampExplainGrade {
  verdict: 'proven' | 'partial' | 'missed';
  critique: string;
  followUpChallenge?: string;
  canonicalRule: string;
}

export async function fetchCampRoundChallengeWithFallback(params: {
  roundPlan: CampRoundPlan;
  frontierDepth: number;
  usedIds: readonly string[];
  usedTitles: readonly string[];
  signal: AbortSignal;
}): Promise<CampInteractiveChallenge> {
  const { roundPlan, frontierDepth, usedIds, usedTitles, signal } = params;
  const curatedFallback = roundPlan.fallbackChallenge!;
  const hasUnusedExactCurated =
    curatedFallback &&
    curatedFallback.nuanceId === roundPlan.nuanceId &&
    !usedIds.includes(curatedFallback.id) &&
    roundPlan.roundNumber <= 3 &&
    frontierDepth <= 2;

  if (hasUnusedExactCurated) {
    return curatedFallback;
  }

  const resp = await fetch('/api/camp/generate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      format: roundPlan.kind,
      depth: roundPlan.depth,
      lessonId: roundPlan.drillConfig.lessonIds[0] ?? 1,
      lessonIds: roundPlan.drillConfig.lessonIds,
      skillFocus: roundPlan.nuance.skillFocus,
      difficulty: roundPlan.drillConfig.difficulty,
      nuanceId: roundPlan.nuanceId,
      targetAngle: roundPlan.pressureAngle,
      previousTitles: usedTitles,
    }),
    signal,
  });
  if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
  const data = (await resp.json()) as { challenge?: CampInteractiveChallenge };
  return data.challenge ?? curatedFallback;
}

export function gradeExplainWhyOfflineFallback(
  challenge: Extract<CampInteractiveChallenge, { format: 'explain-why' }>,
  learnerInput: string
): CampExplainGrade {
  const lower = learnerInput.toLowerCase();
  const matchedCount = challenge.requiredConcepts.filter((concept) => {
    const alternatives = concept
      .toLowerCase()
      .split('/')
      .map((t) => t.trim())
      .filter(Boolean);
    return alternatives.some((token) => lower.includes(token.split(' ')[0]));
  }).length;
  const passed = matchedCount >= 1 && learnerInput.trim().length >= 25;
  return {
    verdict: passed ? 'proven' : 'missed',
    critique: passed
      ? 'Core mechanism verified against the Rust Reference.'
      : 'Your explanation did not state the exact Rust Reference invariant clearly enough.',
    canonicalRule: challenge.canonicalRule,
  };
}

export interface UseCampInteractiveAnswersParams {
  activeChallenge: CampInteractiveChallenge | null;
  roundSolved: boolean;
  setRoundSolved: Dispatch<SetStateAction<boolean>>;
  setRoundPassed: Dispatch<SetStateAction<boolean>>;
  onUpdateMasteryStats: Dispatch<SetStateAction<MasteryStats>>;
}

export function useCampInteractiveAnswers({
  activeChallenge,
  roundSolved,
  setRoundSolved,
  setRoundPassed,
  onUpdateMasteryStats,
}: UseCampInteractiveAnswersParams) {
  const [selectedVerdict, setSelectedVerdict] = useState<PredictOutcomeCategory | null>(null);
  const [recallInput, setRecallInput] = useState('');
  const [recallEval, setRecallEval] = useState<{
    correct: boolean;
    normalizedUser: string;
    normalizedExpected: string;
  } | null>(null);
  const [selectedFaultLine, setSelectedFaultLine] = useState<number | null>(null);
  const [explainInput, setExplainInput] = useState('');
  const [explainPriorAttempt, setExplainPriorAttempt] = useState<string | null>(null);
  const [explainAttemptCount, setExplainAttemptCount] = useState(0);
  const [isGradingExplain, setIsGradingExplain] = useState(false);
  const [explainGrade, setExplainGrade] = useState<CampExplainGrade | null>(null);

  const resetInteractiveAnswers = useCallback(() => {
    setSelectedVerdict(null);
    setRecallInput('');
    setRecallEval(null);
    setSelectedFaultLine(null);
    setExplainInput('');
    setExplainPriorAttempt(null);
    setExplainAttemptCount(0);
    setIsGradingExplain(false);
    setExplainGrade(null);
  }, []);

  const recordChallengeOutcome = useCallback(
    (challenge: CampInteractiveChallenge, passed: boolean) => {
      setRoundSolved(true);
      setRoundPassed(passed);
      onUpdateMasteryStats((prev) =>
        recordMasteryOutcome(
          prev,
          {
            id: challenge.id,
            skillFocus: challenge.skillFocus,
            difficulty: challenge.difficulty,
          },
          passed
        )
      );
    },
    [onUpdateMasteryStats, setRoundPassed, setRoundSolved]
  );

  const handleVerdictSelect = useCallback(
    (verdict: PredictOutcomeCategory) => {
      if (
        roundSolved ||
        !activeChallenge ||
        activeChallenge.format !== 'verdict-blitz'
      ) {
        return;
      }
      const correct = verdict === activeChallenge.expectedOutcome;
      setSelectedVerdict(verdict);
      recordChallengeOutcome(activeChallenge, correct);
    },
    [activeChallenge, recordChallengeOutcome, roundSolved]
  );

  const handleSubmitExactRecall = useCallback(() => {
    if (
      roundSolved ||
      !activeChallenge ||
      activeChallenge.format !== 'exact-recall' ||
      !recallInput.trim()
    ) {
      return;
    }
    const evaluation = evaluateExactRecallAnswer(activeChallenge, recallInput);
    setRecallEval(evaluation);
    recordChallengeOutcome(activeChallenge, evaluation.correct);
  }, [activeChallenge, recallInput, recordChallengeOutcome, roundSolved]);

  const handleSelectSpotFaultLine = useCallback(
    (lineNumber: number) => {
      if (
        roundSolved ||
        !activeChallenge ||
        activeChallenge.format !== 'spot-fault'
      ) {
        return;
      }
      const correct = lineNumber === activeChallenge.faultLine;
      setSelectedFaultLine(lineNumber);
      recordChallengeOutcome(activeChallenge, correct);
    },
    [activeChallenge, recordChallengeOutcome, roundSolved]
  );

  const handleSubmitExplainWhy = useCallback(async () => {
    if (
      roundSolved ||
      isGradingExplain ||
      !activeChallenge ||
      activeChallenge.format !== 'explain-why' ||
      explainInput.trim().length < 6
    ) {
      return;
    }

    const attemptNumber = explainAttemptCount + 1;
    setIsGradingExplain(true);

    try {
      let grade: CampExplainGrade | null = null;
      const aiCfg = loadLocalAiConfig();
      if (aiCfg.mode === 'local' || aiCfg.mode === 'auto') {
        const localRes = await requestLocalLlmJson<Partial<CampExplainGrade>>({
          config: aiCfg,
          messages: [
            {
              role: 'system',
              content:
                'You are a strict, encouraging Rust Reference examiner. Respond ONLY with JSON: {"verdict":"proven"|"partial"|"missed","critique":"1-2 crisp sentences","followUpChallenge":"optional 1 short Socratic question if partial"}.',
            },
            {
              role: 'user',
              content: `Prompt: ${activeChallenge.prompt}\nCanonical rule: ${activeChallenge.canonicalRule}\nRequired concepts: ${activeChallenge.requiredConcepts.join(', ')}\nLearner answer: ${explainInput.trim()}`,
            },
          ],
        });
        if (
          localRes.ok &&
          (localRes.data.verdict === 'proven' ||
            localRes.data.verdict === 'partial' ||
            localRes.data.verdict === 'missed') &&
          typeof localRes.data.critique === 'string'
        ) {
          grade = {
            verdict: localRes.data.verdict,
            critique: localRes.data.critique,
            canonicalRule: activeChallenge.canonicalRule,
            ...(typeof localRes.data.followUpChallenge === 'string'
              ? { followUpChallenge: localRes.data.followUpChallenge }
              : {}),
          };
        }
      }

      if (!grade && aiCfg.mode !== 'local' && aiCfg.mode !== 'offline') {
        const resp = await fetch('/api/camp/grade-explanation', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            challengeId: activeChallenge.id,
            code: activeChallenge.code,
            prompt: activeChallenge.prompt,
            canonicalRule: activeChallenge.canonicalRule,
            requiredConcepts: activeChallenge.requiredConcepts,
            ...(activeChallenge.rubricSignature
              ? { rubricSignature: activeChallenge.rubricSignature }
              : {}),
            learnerAnswer: explainInput.trim(),
            attemptNumber,
            ...(explainPriorAttempt ? { priorAnswer: explainPriorAttempt } : {}),
          }),
        });
        if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
        grade = (await resp.json()) as CampExplainGrade;
      }

      if (!grade) {
        throw new Error('Fallback to offline grader');
      }

      setExplainAttemptCount(attemptNumber);
      setExplainGrade(grade);

      if (grade.verdict === 'partial' && attemptNumber === 1) {
        setExplainPriorAttempt(explainInput.trim());
        setExplainInput('');
        return;
      }

      recordChallengeOutcome(activeChallenge, grade.verdict === 'proven');
    } catch {
      const fallbackGrade = gradeExplainWhyOfflineFallback(activeChallenge, explainInput);
      setExplainGrade(fallbackGrade);
      recordChallengeOutcome(activeChallenge, fallbackGrade.verdict === 'proven');
    } finally {
      setIsGradingExplain(false);
    }
  }, [
    activeChallenge,
    explainAttemptCount,
    explainInput,
    explainPriorAttempt,
    isGradingExplain,
    recordChallengeOutcome,
    roundSolved,
  ]);

  return {
    selectedVerdict,
    recallInput,
    setRecallInput,
    recallEval,
    selectedFaultLine,
    explainInput,
    setExplainInput,
    explainPriorAttempt,
    explainAttemptCount,
    isGradingExplain,
    explainGrade,
    resetInteractiveAnswers,
    handleVerdictSelect,
    handleSubmitExactRecall,
    handleSelectSpotFaultLine,
    handleSubmitExplainWhy,
  };
}

export function buildCampSprintSummary(summary: CampDebriefSummary): SprintSummary {
  return {
    totalCount: summary.totalCount,
    correctCount: summary.passedCount,
    accuracyPct: summary.accuracyPct,
    totalElapsedSec: summary.totalElapsedSec,
    avgSecondsPerRound:
      summary.totalCount > 0
        ? Math.round(summary.totalElapsedSec / summary.totalCount)
        : 0,
    gradeLabel:
      summary.accuracyPct >= 80
        ? 'Spec Fluent'
        : summary.accuracyPct >= 60
          ? 'Solid Foundation'
          : 'Needs Review',
    missedQuestionIds: [],
    missedProperties: [],
  };
}

export function useCampKeyboardShortcuts(params: {
  enabled: boolean;
  roundSolved: boolean;
  activeChallenge: CampInteractiveChallenge | null;
  onSelectVerdict: (verdict: PredictOutcomeCategory) => void;
  onAdvanceRound: () => void;
}) {
  const { enabled, roundSolved, activeChallenge, onSelectVerdict, onAdvanceRound } = params;
  useEffect(() => {
    if (!enabled) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTypingTarget =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable ||
          Boolean(target.closest('.cm-editor')));
      if (isTypingTarget) return;

      if (!roundSolved && activeChallenge?.format === 'verdict-blitz') {
        if (e.key === '1') {
          e.preventDefault();
          onSelectVerdict('compiles');
        } else if (e.key === '2') {
          e.preventDefault();
          onSelectVerdict('compile-error');
        } else if (e.key === '3') {
          e.preventDefault();
          onSelectVerdict('runtime-panic');
        }
      } else if (roundSolved && e.key === 'Enter') {
        e.preventDefault();
        onAdvanceRound();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeChallenge, enabled, onAdvanceRound, onSelectVerdict, roundSolved]);
}
