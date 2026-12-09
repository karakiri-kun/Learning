import { memo, useEffect, useRef, useState } from 'react';
import { ArrowRight, Clock, Coffee } from 'lucide-react';
import type { CramBreakTakeaway } from '../../types/mathCramPack';
import { playTactileCue } from '../../utils/audioChime';
import { formatSecondsClock } from '../../utils/planner/plannerDateAndDefaults';

export interface BreakFinishOutcome {
  actualMinutes: number;
  overrunMinutes: number;
  resolution: 'normal' | 'extend' | 'compress';
}

interface ProbabilityBreakInterstitialProps {
  afterStageNumber: number;
  durationMinutes?: number;
  isAdHoc?: boolean;
  initialOverrunSeconds?: number;
  takeaways?: Readonly<Record<number, CramBreakTakeaway>>;
  onFinishBreak: (outcome?: BreakFinishOutcome) => void;
}

const BREAK_TAKEAWAYS: Record<number, { headline: string; takeaway: string; nextLabel: string }> = {
  2: {
    headline: 'Stages 1 & 2 Complete — Brain Consolidation Break',
    takeaway:
      'You just locked in Bayes, Discrete RVs, Exponential/Erlang, and Gaussian Q-functions. Stepping away from the screen lets those patterns consolidate before Joint PDFs.',
    nextLabel: 'Continue to Stage 3',
  },
  4: {
    headline: 'Stages 3 & 4 Complete — Pre-Exam Reset',
    takeaway:
      'Joint distributions, Tower/EVE, LMMSE, CLT, and Markov Chains are all loaded. Rest your eyes, hydrate, and come back sharp for the Timed Mock Exam.',
    nextLabel: 'Continue to Stage 5: Mock Exam',
  },
};

export const ProbabilityBreakInterstitial = memo(function ProbabilityBreakInterstitial({
  afterStageNumber,
  durationMinutes = 15,
  isAdHoc = false,
  initialOverrunSeconds = 0,
  takeaways = BREAK_TAKEAWAYS,
  onFinishBreak,
}: ProbabilityBreakInterstitialProps) {
  const totalBudgetSeconds = Math.max(0, durationMinutes * 60);
  const startedAtRef = useRef<number>(
    Date.now() - (initialOverrunSeconds > 0 ? (totalBudgetSeconds + initialOverrunSeconds) * 1000 : 0)
  );
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(
    initialOverrunSeconds > 0 ? totalBudgetSeconds + initialOverrunSeconds : 0
  );
  const [confirmEarlySkip, setConfirmEarlySkip] = useState(false);
  const bellPlayedRef = useRef(initialOverrunSeconds > 0);

  const secondsLeft = Math.max(0, totalBudgetSeconds - elapsedSeconds);
  const overrunSeconds = Math.max(0, elapsedSeconds - totalBudgetSeconds);
  const overrunMinutes = Math.floor(overrunSeconds / 60);
  const actualMinutes = Math.max(1, Math.round(elapsedSeconds / 60));

  useEffect(() => {
    const id = window.setInterval(() => {
      const nextElapsed = Math.max(0, Math.floor((Date.now() - startedAtRef.current) / 1000));
      setElapsedSeconds(nextElapsed);
      if (nextElapsed >= totalBudgetSeconds && !bellPlayedRef.current && durationMinutes > 0) {
        bellPlayedRef.current = true;
        playTactileCue('timer-bell');
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [durationMinutes, totalBudgetSeconds]);

  const copy = isAdHoc
    ? {
        headline: `Mid-Session Recovery Break (Stage ${afterStageNumber})`,
        takeaway:
          'Your stage clock is safely paused. Step away from the screen, stretch, and hydrate before diving back in.',
        nextLabel: `Return to Stage ${afterStageNumber}`,
      }
    : takeaways[afterStageNumber] ?? {
        headline: `Stage ${afterStageNumber} Complete — Consolidation Break`,
        takeaway: 'Step away, stretch, and hydrate. Short breaks prevent cognitive fatigue during a 1-day sprint.',
        nextLabel: `Continue to Stage ${afterStageNumber + 1}`,
      };

  const breakFinished = secondsLeft === 0;

  const finishWith = (resolution: BreakFinishOutcome['resolution']) => {
    onFinishBreak({ actualMinutes, overrunMinutes, resolution });
  };

  return (
    <section
      data-testid="cram-break-interstitial"
      aria-label={`${durationMinutes}-Minute Recovery Break`}
      className="rounded-2xl bg-[var(--surface-panel)] border border-emerald-500/20 p-8 text-center space-y-6 max-w-xl mx-auto my-4"
    >
      <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-emerald-500/12 text-emerald-300 mx-auto">
        <Coffee className="w-6 h-6" aria-hidden="true" />
      </div>

      <div className="space-y-2">
        <div className="text-[11px] font-mono uppercase tracking-wider text-emerald-300/90">
          {durationMinutes}-Minute Recovery Break
        </div>
        <h3 className="text-xl font-semibold text-[var(--text-primary)] tracking-tight">
          {copy.headline}
        </h3>
        <p className="text-sm text-[var(--text-secondary)] leading-relaxed max-w-md mx-auto">
          {copy.takeaway}
        </p>
      </div>

      {overrunSeconds > 0 ? (
        <div data-testid="cram-break-overrun-clock" className="space-y-1 py-2">
          <div className="text-4xl font-mono font-semibold tabular-nums tracking-tight text-amber-300">
            +{formatSecondsClock(overrunSeconds)}
          </div>
          <div className="text-xs font-mono text-amber-200/80 inline-flex items-center gap-1">
            <Clock className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Over {durationMinutes}m break budget</span>
          </div>
        </div>
      ) : (
        <div
          data-testid="cram-break-countdown"
          className="text-5xl font-mono font-semibold tabular-nums tracking-tight text-[var(--text-primary)] py-2"
        >
          {formatSecondsClock(secondsLeft)}
        </div>
      )}

      <div className="text-xs text-[var(--text-muted)]">
        Look 20 feet away, drink water, and avoid scrolling social feeds.
      </div>

      <div className="pt-2 flex flex-col items-center gap-2.5">
        {overrunMinutes >= 1 ? (
          <div className="space-y-2.5 w-full max-w-md">
            <p className="text-xs text-amber-200/90">
              Break ran +{overrunMinutes}m over — how should we adjust your remaining exam clock?
            </p>
            <div className="flex items-center justify-center gap-2 flex-wrap">
              <button
                type="button"
                data-testid="cram-break-extend-btn"
                onClick={() => finishWith('extend')}
                style={{ backgroundColor: 'var(--course-accent)', color: 'var(--course-accent-fg)' }}
                className="px-4 py-2 rounded-md text-xs font-semibold hover:brightness-110"
              >
                Extend finish by +{overrunMinutes}m
              </button>
              <button
                type="button"
                data-testid="cram-break-compress-btn"
                onClick={() => finishWith('compress')}
                className="px-4 py-2 rounded-md text-xs font-medium bg-white/[0.08] hover:bg-white/[0.15] text-white"
              >
                Compress remaining stages
              </button>
            </div>
          </div>
        ) : breakFinished ? (
          <button
            type="button"
            data-testid="cram-break-done-btn"
            onClick={() => finishWith('normal')}
            style={{ backgroundColor: 'var(--course-accent)', color: 'var(--course-accent-fg)' }}
            className="px-5 py-2.5 rounded-md text-xs font-semibold hover:brightness-110 inline-flex items-center gap-1.5"
          >
            <span>{copy.nextLabel}</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        ) : !confirmEarlySkip ? (
          <button
            type="button"
            data-testid="cram-break-early-link"
            onClick={() => setConfirmEarlySkip(true)}
            className="text-xs text-[var(--text-muted)] hover:text-[var(--text-secondary)] underline underline-offset-4 transition-colors"
          >
            Continue early
          </button>
        ) : (
          <div className="rounded-lg bg-white/[0.04] border border-[var(--border-subtle)] px-4 py-3 space-y-2.5 max-w-sm">
            <p className="text-xs text-[var(--text-secondary)]">
              Are you sure? Even 5 minutes away from the screen measurably improves exam recall.
            </p>
            <div className="flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => setConfirmEarlySkip(false)}
                className="px-3 py-1.5 rounded-md text-xs font-medium bg-white/[0.08] hover:bg-white/[0.14] text-white"
              >
                Keep resting
              </button>
              <button
                type="button"
                data-testid="cram-break-confirm-skip-btn"
                onClick={() => finishWith('normal')}
                className="px-3 py-1.5 rounded-md text-xs font-medium text-amber-200 hover:bg-amber-500/15"
              >
                Skip break &amp; continue →
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
});
