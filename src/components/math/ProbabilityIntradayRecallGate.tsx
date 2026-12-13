import { memo, useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2, Clock, RefreshCw, ShieldAlert, Zap } from 'lucide-react';
import { PROBABILITY_MODULES } from '../../data/courses/probability/index';
import type { CourseId, MathMasteryTier, MathModuleSpec, MathProblem } from '../../types/course';
import { recordFsrsReviewEvent } from '../../utils/fsrs/fsrsRuntime';
import {
  loadCramBktStore,
  recordBktAttemptInStore,
  saveCramBktStore,
} from '../../utils/math/cramBktMastery';
import { verifyMathProblemAnswer, type MathVerificationResult } from '../../utils/math/mathAnswerVerifier';
import { buildProceduralRecallProblem } from '../../utils/math/proceduralRetentionAdapter';
import { useMathLabKeyboardFlow } from '../../hooks/math/useMathLabKeyboardFlow';
import { playTactileCue } from '../../utils/audioChime';
import { MathInlineText } from './MathInlineText';

interface ProbabilityIntradayRecallGateProps {
  courseId?: CourseId;
  targetStageNumber: number;
  modules?: readonly MathModuleSpec[];
  recallItem: {
    moduleId: string;
    itemId: string;
    kind: 'problem' | 'trap';
    label: string;
    reason: 'assisted' | 'guessed' | 'recall' | 'fsrs-fading';
    retrievabilityPct?: number;
  };
  onMarkProblemPassed: (problemId: string, tier?: MathMasteryTier) => void;
  onCompleteWarmup: () => void;
  onBack: () => void;
}

const REASON_COPY: Record<'assisted' | 'guessed' | 'recall' | 'fsrs-fading', string> = {
  'fsrs-fading': 'Selected by FSRS-6 same-day forgetting curve — your most-fading earlier memory right now.',
  assisted: 'Queued because you used hints earlier — prove you can solve it cold.',
  guessed: 'Queued because you marked this Guessed/Shaky — lock it into memory.',
  recall: 'Intraday delayed retrieval — pulling an earlier pattern cold strengthens exam recall.',
};

export const ProbabilityIntradayRecallGate = memo(function ProbabilityIntradayRecallGate({
  courseId = 'probability',
  targetStageNumber,
  modules = PROBABILITY_MODULES,
  recallItem,
  onMarkProblemPassed,
  onCompleteWarmup,
  onBack,
}: ProbabilityIntradayRecallGateProps) {
  const baseProblem: MathProblem | null = useMemo(() => {
    const mod = modules.find((m) => m.id === recallItem.moduleId);
    return mod?.problems.find((p) => p.id === recallItem.itemId) ?? null;
  }, [modules, recallItem.itemId, recallItem.moduleId]);

  const [sessionSeed] = useState<number>(() => (Date.now() % 8999) + 1000);
  const [variationIdx, setVariationIdx] = useState(1);
  const [useOriginal, setUseOriginal] = useState(false);

  const proceduralRecall = useMemo(() => {
    if (!baseProblem || useOriginal) return null;
    return buildProceduralRecallProblem({
      baseProblem,
      variationIndex: variationIdx,
      sessionSeed,
    });
  }, [baseProblem, sessionSeed, useOriginal, variationIdx]);

  const problem = proceduralRecall?.problem ?? baseProblem;

  const [secondsLeft, setSecondsLeft] = useState(60);
  const [answerText, setAnswerText] = useState('');
  const [selectedChoiceId, setSelectedChoiceId] = useState<string | null>(null);
  const [result, setResult] = useState<MathVerificationResult | null>(null);

  useEffect(() => {
    if (result?.passed || secondsLeft <= 0) return;
    const id = window.setInterval(() => {
      setSecondsLeft((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, [result?.passed, secondsLeft]);

  const submitRecall = () => {
    if (!problem || !baseProblem) return;
    const raw = problem.answerSpec.kind === 'choice' ? selectedChoiceId ?? '' : answerText;
    if (!raw.trim()) return;
    const outcome = verifyMathProblemAnswer(problem, raw);
    setResult(outcome);
    if (proceduralRecall) {
      const nextBkt = recordBktAttemptInStore(loadCramBktStore(), {
        conceptId: proceduralRecall.family.conceptId,
        stageId: proceduralRecall.family.stageId,
        isCorrect: outcome.passed,
        isNumericInput: problem.answerSpec.kind !== 'choice',
      });
      saveCramBktStore(nextBkt);
    }
    if (outcome.passed) {
      playTactileCue('pass');
      onMarkProblemPassed(baseProblem.id, 'verified');
    } else {
      recordFsrsReviewEvent({ courseId, itemId: baseProblem.id, rating: 1 });
    }
  };

  useMathLabKeyboardFlow({
    enabled: Boolean(problem),
    itemKey: problem?.id ?? 'none',
    isSolved: Boolean(result),
    choiceIds:
      problem?.answerSpec.kind === 'choice' ? problem.answerSpec.choices.map((c) => c.id) : [],
    canSubmitChoice: Boolean(problem?.answerSpec.kind === 'choice' && selectedChoiceId && !result),
    canAdvance: Boolean(result),
    inputSelector: '[data-testid="recall-answer-input"]',
    onSelectChoice: (id) => {
      setSelectedChoiceId(id);
      setResult(null);
    },
    onSubmit: submitRecall,
    onNext: onCompleteWarmup,
  });

  if (!problem) {
    return (
      <div className="rounded-xl bg-[var(--surface-elevated)] border border-[var(--border-strong)] p-5 space-y-3">
        <p className="text-sm text-[var(--text-secondary)]">Warmup item unavailable.</p>
        <button
          type="button"
          onClick={onCompleteWarmup}
          style={{ backgroundColor: 'var(--course-accent)', color: 'var(--course-accent-fg)' }}
          className="px-4 py-2 rounded-md text-xs font-semibold"
        >
          Continue to Stage {targetStageNumber} →
        </button>
      </div>
    );
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    submitRecall();
  };

  return (
    <section
      data-testid="cram-intraday-recall-gate"
      aria-label="60-Second Cold Recall Warmup"
      className="rounded-xl bg-[var(--surface-elevated)] border border-[var(--border-strong)] p-6 space-y-5 shadow-lg"
    >
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <button
          type="button"
          onClick={onBack}
          className="text-xs font-medium text-[var(--text-secondary)] hover:text-white inline-flex items-center gap-1.5"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Back to 1-Day Plan</span>
        </button>

        <div className="flex items-center gap-2">
          {typeof recallItem.retrievabilityPct === 'number' && (
            <span className="px-2 py-1 rounded-md text-[11px] font-mono tabular-nums bg-violet-500/15 text-violet-300 border border-violet-500/30">
              FSRS-6 · {recallItem.retrievabilityPct}% recall
            </span>
          )}
          <span
            className={`px-2.5 py-1 rounded-md text-xs font-mono tabular-nums inline-flex items-center gap-1.5 ${
              secondsLeft <= 15
                ? 'bg-amber-500/15 text-amber-300 border border-amber-500/35'
                : 'bg-white/[0.06] text-[var(--text-primary)]'
            }`}
          >
            <Clock className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{secondsLeft}s cold recall</span>
          </span>
        </div>
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="text-[11px] font-mono uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
            <Zap className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Before Stage {targetStageNumber} · 60-Second Cold Recall Warmup</span>
          </div>
          <div className="flex items-center gap-2 text-[11px]">
            <button
              type="button"
              data-testid="recall-toggle-original-btn"
              onClick={() => { setUseOriginal((v) => !v); setResult(null); setAnswerText(''); setSelectedChoiceId(null); }}
              className="text-[var(--text-muted)] hover:text-white transition-colors"
            >
              {useOriginal ? 'New Numbers' : 'Original'}
            </button>
            {!useOriginal && (
              <button
                type="button"
                data-testid="recall-fresh-variation-btn"
                onClick={() => { setUseOriginal(false); setVariationIdx((v) => v + 1); setResult(null); setAnswerText(''); setSelectedChoiceId(null); }}
                className="px-2 py-0.5 rounded bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-emerald-200 font-medium inline-flex items-center gap-1 transition-colors"
              >
                <RefreshCw className="w-3 h-3" aria-hidden="true" />
                <span>Reroll</span>
              </button>
            )}
          </div>
        </div>
        <h3 className="text-lg font-semibold text-[var(--text-primary)]">{problem.title}</h3>
        <p className="text-xs text-[var(--text-muted)]">{REASON_COPY[recallItem.reason]}</p>
      </div>

      <div data-testid="recall-prompt-text" className="rounded-lg bg-[var(--surface-panel)] border border-[var(--border-subtle)] p-4 text-sm text-[var(--text-primary)] leading-relaxed">
        <MathInlineText text={problem.prompt} />
      </div>

      <form onSubmit={handleSubmit} className="space-y-3">
        {problem.answerSpec.kind === 'choice' ? (
          <div className="space-y-2">
            {problem.answerSpec.choices.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => {
                  setSelectedChoiceId(c.id);
                  setResult(null);
                }}
                className={`w-full text-left px-3 py-2.5 rounded-md border text-xs transition-colors ${
                  selectedChoiceId === c.id
                    ? 'border-[var(--course-accent)] bg-white/[0.08] text-white'
                    : 'border-[var(--border-strong)] bg-[var(--surface-panel)] text-[var(--text-secondary)] hover:border-white/25'
                }`}
              >
                <MathInlineText text={c.label} />
              </button>
            ))}
            <button
              type="submit"
              disabled={!selectedChoiceId}
              style={{ backgroundColor: 'var(--course-accent)', color: 'var(--course-accent-fg)' }}
              className="px-4 py-2 rounded-md text-xs font-semibold hover:brightness-110 disabled:opacity-45"
            >
              Verify Cold Recall
            </button>
          </div>
        ) : (
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              data-testid="recall-answer-input"
              value={answerText}
              onChange={(e) => {
                setAnswerText(e.target.value);
                setResult(null);
              }}
              placeholder={problem.inputPlaceholder}
              className="flex-1 min-w-0 px-3 py-2.5 rounded-md bg-[var(--surface-canvas)] border border-[var(--border-strong)] text-sm font-mono text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--course-accent)]"
            />
            <button
              type="submit"
              data-testid="recall-verify-btn"
              style={{ backgroundColor: 'var(--course-accent)', color: 'var(--course-accent-fg)' }}
              className="px-4 py-2.5 rounded-md text-xs font-semibold hover:brightness-110 whitespace-nowrap shrink-0"
            >
              Verify Cold Recall
            </button>
          </div>
        )}
      </form>

      {result && (
        <div
          className={`p-4 rounded-xl border text-xs space-y-2.5 ${
            result.passed
              ? 'bg-emerald-500/12 border-emerald-500/40 text-emerald-100'
              : 'bg-amber-500/10 border-amber-500/40 text-amber-200'
          }`}
        >
          <div className="flex items-center gap-1.5 font-semibold">
            {result.passed ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
            ) : (
              <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />
            )}
            <span>
              {result.passed
                ? 'Verified Mastery ✓ — Cold recall locked in!'
                : result.feedback}
            </span>
          </div>
          {!result.passed && problem.derivationSteps[0] && (
            <p className="text-[var(--text-secondary)]">
              Key setup: <MathInlineText text={problem.derivationSteps[0]} />
            </p>
          )}
          <div className="pt-1">
            <button
              type="button"
              data-testid="recall-continue-stage-btn"
              onClick={onCompleteWarmup}
              style={{ backgroundColor: 'var(--course-accent)', color: 'var(--course-accent-fg)' }}
              className="px-4 py-2 rounded-md text-xs font-semibold hover:brightness-110 inline-flex items-center gap-1.5"
            >
              <span>Unlock Stage {targetStageNumber}</span>
              <kbd className="hidden sm:inline px-1 py-0.2 rounded bg-black/25 text-[10px] font-mono">N</kbd>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {!result && secondsLeft === 0 && (
        <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--border-subtle)] text-xs text-amber-200">
          <span>60s elapsed — give it one quick try or continue to Stage {targetStageNumber}.</span>
          <button
            type="button"
            onClick={onCompleteWarmup}
            className="px-3 py-1.5 rounded-md bg-white/[0.08] hover:bg-white/[0.14] text-white font-medium shrink-0"
          >
            Continue to Stage {targetStageNumber} →
          </button>
        </div>
      )}
    </section>
  );
});
