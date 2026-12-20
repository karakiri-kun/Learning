import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, Loader2, MessageSquare, Mic, MicOff, Sparkles } from 'lucide-react';

import { useVoiceDictation } from '../../hooks/useVoiceDictation';
import type { CramFeynmanPrompt } from '../../types/mathCramPack';
import { buildAdaptiveFeynmanPrompt } from '../../utils/math/dynamicTeachingEngine';
import {
  gradeFeynmanExplanation,
  type FeynmanGradeResult,
} from '../../utils/math/socraticStepChecker';

export type StagePulseRating = 'too-fast' | 'just-right' | 'still-fuzzy';

interface FeynmanPromptSpec {
  question: string;
  keywords: readonly string[];
  modelAnswer: string;
}

const FEYNMAN_PROMPTS: Record<number, FeynmanPromptSpec> = {
  1: {
    question: 'In 1 short sentence, how do you spot Bayes’ Theorem vs. Law of Total Probability?',
    keywords: ['given', 'reverse', 'posterior', 'prior', 'partition', 'conditional', 'update'],
    modelAnswer:
      'Total Probability builds forward P(B) by summing across a partition; Bayes flips the conditioning direction to find P(A | B) after observing evidence.',
  },
  2: {
    question: 'In 1 short sentence, how do you tell Exponential vs. Poisson apart on an exam?',
    keywords: ['time', 'wait', 'count', 'event', 'continuous', 'discrete', 'between', 'interval'],
    modelAnswer:
      'Poisson counts discrete events in a fixed interval; Exponential measures the continuous waiting time until the next event.',
  },
  3: {
    question: 'In 1 short sentence, how do you check if jointly continuous X and Y are independent?',
    keywords: ['factor', 'product', 'marginal', 'domain', 'rectangle', 'multiply', 'separate'],
    modelAnswer:
      'Their joint PDF must factor as f_X(x)·f_Y(y) AND the support/domain must be a rectangle (bounds of y cannot depend on x).',
  },
  4: {
    question: 'In 1 short sentence, what does CLT let you approximate and what is the #1 mistake?',
    keywords: ['sum', 'average', 'normal', 'gaussian', 'sqrt', 'variance', 'standard', 'n'],
    modelAnswer:
      'CLT approximates a sum or sample mean of i.i.d. RVs as Gaussian — the #1 trap is dividing by n instead of √n for standard deviation.',
  },
};

interface ProbabilityStagePulseCardProps {
  stageId?: string;
  stageNumber: number;
  stageTitle: string;
  feynmanPrompt?: CramFeynmanPrompt;
  isRushedStage?: boolean;
  onRecordPulse: (stageNumber: number, rating: StagePulseRating) => void;
  onAskCoach: (prompt: string) => void;
}

export const ProbabilityStagePulseCard = memo(function ProbabilityStagePulseCard({
  stageId,
  stageNumber,
  stageTitle,
  feynmanPrompt,
  isRushedStage = false,
  onRecordPulse,
  onAskCoach,
}: ProbabilityStagePulseCardProps) {
  const [selectedPulse, setSelectedPulse] = useState<StagePulseRating | null>(null);
  const [feynmanText, setFeynmanText] = useState('');
  const [feynmanFeedback, setFeynmanFeedback] = useState<FeynmanGradeResult | null>(null);
  const [isCheckingFeynman, setIsCheckingFeynman] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  const adaptiveFeynman = useMemo(
    () => (stageId ? buildAdaptiveFeynmanPrompt(stageId) : null),
    [stageId]
  );
  const [useStageOverviewPrompt, setUseStageOverviewPrompt] = useState(false);

  const baseFeynman = feynmanPrompt ?? FEYNMAN_PROMPTS[stageNumber];
  const isTargetingWeakConcept = Boolean(adaptiveFeynman && !useStageOverviewPrompt);
  const feynman = isTargetingWeakConcept && adaptiveFeynman ? adaptiveFeynman : baseFeynman;

  const handleFinalTranscript = useCallback((chunk: string) => {
    setFeynmanText((prev) => (prev.trim() ? `${prev.trim()} ${chunk}` : chunk));
    setFeynmanFeedback(null);
  }, []);

  const voice = useVoiceDictation({
    initialLang: 'en-US',
    onFinalTranscript: handleFinalTranscript,
  });

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const handleSelectPulse = (rating: StagePulseRating) => {
    setSelectedPulse(rating);
    if (rating === 'still-fuzzy') {
      onAskCoach(
        `I just finished Stage ${stageNumber} (${stageTitle}) and it still feels fuzzy. Run a rapid 3-question Socratic micro-recap (one question at a time) to lock in the core mental models before I move to Stage ${stageNumber + 1}.`
      );
    }
  };

  const handleCheckFeynman = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!feynman || !feynmanText.trim() || isCheckingFeynman) return;

    if (voice.isListening) {
      voice.stop();
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setIsCheckingFeynman(true);

    try {
      const result = await gradeFeynmanExplanation({
        answer: feynmanText,
        question: feynman.question,
        modelAnswer: feynman.modelAnswer,
        keywords: feynman.keywords,
        stageTitle,
        signal: controller.signal,
      });
      if (!controller.signal.aborted) {
        setFeynmanFeedback(result);
      }
    } finally {
      if (!controller.signal.aborted) {
        setIsCheckingFeynman(false);
      }
    }
  };

  return (
    <section
      data-testid={`cram-stage-pulse-${stageNumber}`}
      aria-label={`Stage ${stageNumber} Pulse Check`}
      className="rounded-xl bg-[var(--surface-elevated)] border border-emerald-500/35 p-5 space-y-4"
    >
      <div className="space-y-1">
        <div className="text-[11px] font-mono uppercase tracking-wider text-emerald-300 flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Stage {stageNumber} Complete · Quick Pulse</span>
        </div>
        <h3 className="text-base font-semibold text-[var(--text-primary)]">
          How did Stage {stageNumber} ({stageTitle}) feel?
        </h3>
      </div>

      <div className="flex items-center gap-2 flex-wrap">
        {(
          [
            { id: 'too-fast', label: 'Too fast' },
            { id: 'just-right', label: 'Just right' },
            { id: 'still-fuzzy', label: 'Still fuzzy (3-Q recap)' },
          ] as const
        ).map(({ id, label }) => (
          <button
            key={id}
            type="button"
            data-testid={`stage-pulse-${id}`}
            onClick={() => handleSelectPulse(id)}
            className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
              selectedPulse === id
                ? id === 'still-fuzzy'
                  ? 'bg-amber-500/25 text-amber-100 border border-amber-400/50'
                  : 'bg-emerald-500/20 text-emerald-100 border border-emerald-400/50'
                : 'bg-white/[0.05] text-[var(--text-secondary)] hover:text-white hover:bg-white/[0.1]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {(isRushedStage || selectedPulse === 'too-fast') && (
        <div
          data-testid="stage-pulse-rushing-guardrail"
          className="rounded-lg bg-amber-500/10 border border-amber-500/35 px-3 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs"
        >
          <span className="text-amber-100 flex-1 min-w-0">
            {isRushedStage
              ? 'Finished under 25% of budget with shaky/guessed confidence — want a rapid 2-item cold verification?'
              : 'Felt too fast? Lock in retention with a rapid 2-question cold verification before moving on.'}
          </span>
          <button
            type="button"
            data-testid="stage-pulse-quick-verify-btn"
            onClick={() =>
              onAskCoach(
                `I breezed through Stage ${stageNumber} (${stageTitle}) quickly and want a rapid 2-question cold verification drill (one question at a time, no hints) to prove I didn't skim past exam traps.`
              )
            }
            className="px-2.5 py-1 rounded-md bg-amber-500/20 hover:bg-amber-500/30 text-amber-100 font-semibold whitespace-nowrap shrink-0 self-end sm:self-center"
          >
            Run 2-Item Cold Check →
          </button>
        </div>
      )}

      {feynman && (
        <form onSubmit={handleCheckFeynman} className="pt-3 border-t border-[var(--border-subtle)] space-y-2">
          {adaptiveFeynman && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <span
                data-testid="feynman-bkt-target-badge"
                className="text-[11px] font-mono text-sky-300 flex-1 min-w-0"
              >
                {isTargetingWeakConcept
                  ? `Weakest Concept · ${adaptiveFeynman.conceptTitle} (${adaptiveFeynman.masteryPct}%)`
                  : `Stage ${stageNumber} Overview Prompt`}
              </span>
              {baseFeynman && (
                <button
                  type="button"
                  data-testid="feynman-toggle-mode-btn"
                  onClick={() => {
                    setUseStageOverviewPrompt((v) => !v);
                    setFeynmanFeedback(null);
                  }}
                  className="text-[11px] font-mono text-[var(--text-muted)] hover:text-white transition-colors shrink-0 self-end sm:self-center"
                >
                  {isTargetingWeakConcept ? 'Switch to Stage Overview' : 'Target Weakest Concept'}
                </button>
              )}
            </div>
          )}
          <label className="block text-xs font-medium text-[var(--text-primary)]">
            Optional 1-Sentence Feynman Check:{' '}
            <span className="font-normal text-[var(--text-secondary)]">{feynman.question}</span>
          </label>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              data-testid="feynman-check-input"
              value={feynmanText}
              onChange={(e) => {
                setFeynmanText(e.target.value);
                setFeynmanFeedback(null);
              }}
              placeholder={
                voice.isListening
                  ? 'Listening… speak your 1-sentence intuition'
                  : 'Type or speak your 1-sentence intuition...'
              }
              className="flex-1 min-w-0 px-3 py-2 rounded-md bg-[var(--surface-canvas)] border border-[var(--border-strong)] text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--course-accent)]"
            />
            <div className="flex items-center gap-1.5 shrink-0">
              {voice.isSupported && (
                <>
                  <button
                    type="button"
                    data-testid="feynman-voice-lang-btn"
                    onClick={voice.toggleLang}
                    title="Switch voice dictation language (English / Bahasa Indonesia)"
                    className="px-2 py-2 rounded-md bg-white/[0.06] hover:bg-white/[0.12] border border-[var(--border-subtle)] text-[11px] font-mono font-semibold text-[var(--text-secondary)] hover:text-white"
                  >
                    {voice.lang === 'en-US' ? 'EN' : 'ID'}
                  </button>
                  <button
                    type="button"
                    data-testid="feynman-voice-mic-btn"
                    onClick={voice.toggle}
                    aria-pressed={voice.isListening}
                    aria-label={voice.isListening ? 'Stop voice dictation' : 'Start voice dictation'}
                    title={
                      voice.isListening
                        ? 'Stop listening'
                        : `Speak your answer (${voice.lang === 'en-US' ? 'English' : 'Bahasa Indonesia'})`
                    }
                    className={`px-2.5 py-2 rounded-md text-xs font-medium inline-flex items-center gap-1.5 transition-colors border ${
                      voice.isListening
                        ? 'bg-rose-500/20 text-rose-200 border-rose-400/60 animate-pulse'
                        : 'bg-white/[0.06] hover:bg-white/[0.12] text-[var(--text-secondary)] hover:text-white border-[var(--border-subtle)]'
                    }`}
                  >
                    {voice.isListening ? (
                      <MicOff className="w-3.5 h-3.5" aria-hidden="true" />
                    ) : (
                      <Mic className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                    <span className="hidden sm:inline">{voice.isListening ? 'Stop' : 'Speak'}</span>
                  </button>
                </>
              )}
              <button
                type="submit"
                disabled={!feynmanText.trim() || isCheckingFeynman}
                className="px-3 py-2 rounded-md bg-white/[0.08] hover:bg-white/[0.14] disabled:opacity-40 text-xs font-medium text-white whitespace-nowrap inline-flex items-center gap-1.5"
              >
                {isCheckingFeynman && <Loader2 className="w-3 h-3 animate-spin" aria-hidden="true" />}
                <span>{isCheckingFeynman ? 'Checking…' : 'Check'}</span>
              </button>
            </div>
          </div>

          {voice.isListening && (
            <div
              data-testid="feynman-voice-interim"
              className="text-[11px] text-rose-200/90 bg-rose-500/10 border border-rose-500/25 rounded-md px-2.5 py-1.5 flex items-center gap-2"
            >
              <span className="w-2 h-2 rounded-full bg-rose-400 animate-ping shrink-0" aria-hidden="true" />
              <span className="truncate">
                {voice.interimTranscript
                  ? `“${voice.interimTranscript}”`
                  : `Listening (${voice.lang === 'en-US' ? 'English' : 'Bahasa Indonesia'})… speak clearly.`}
              </span>
            </div>
          )}

          {voice.error && (
            <p className="text-[11px] text-amber-300/90" role="status">
              {voice.error}
            </p>
          )}

          {feynmanFeedback && (
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2 rounded-lg bg-white/[0.04] px-3 py-2 text-xs text-[var(--text-secondary)]">
              <div className="space-y-1 flex-1 min-w-0">
                <span className="inline-flex items-start gap-1.5">
                  <CheckCircle2
                    className={`w-3.5 h-3.5 mt-0.5 shrink-0 ${feynmanFeedback.strong ? 'text-emerald-400' : 'text-amber-400'}`}
                    aria-hidden="true"
                  />
                  <span>{feynmanFeedback.feedback}</span>
                </span>
                <div className="pl-5 text-[10px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
                  {feynmanFeedback.source === 'local-ai'
                    ? 'Local AI'
                    : feynmanFeedback.source === 'cloud-ai'
                      ? 'Cloud AI'
                      : 'Instant Check'}
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  onAskCoach(
                    `Grade my 1-sentence Feynman explanation for Stage ${stageNumber}: Question: "${feynman.question}" My answer: "${feynmanText}". Tell me what's right and any exam nuance I missed in 2 sentences.`
                  )
                }
                className="text-[11px] text-sky-300 hover:text-sky-200 inline-flex items-center gap-1 shrink-0 self-end sm:self-start"
              >
                <MessageSquare className="w-3 h-3" aria-hidden="true" />
                <span>Ask Coach</span>
              </button>
            </div>
          )}
        </form>
      )}

      {selectedPulse && (
        <div className="flex justify-end pt-1">
          <button
            type="button"
            data-testid="stage-pulse-continue-btn"
            onClick={() => onRecordPulse(stageNumber, selectedPulse)}
            style={{ backgroundColor: 'var(--course-accent)', color: 'var(--course-accent-fg)' }}
            className="px-4 py-1.5 rounded-md text-xs font-semibold hover:brightness-110"
          >
            Continue to Stage {stageNumber + 1} →
          </button>
        </div>
      )}
    </section>
  );
});
