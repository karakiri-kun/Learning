import { memo } from 'react';
import { ArrowRight, Check, RotateCcw, Sparkles, Wand2 } from 'lucide-react';
import { useLanguage } from '../../hooks/useLanguage';
import { MathInlineText } from './MathInlineText';

interface LessonDiscoveryBarProps {
  totalMissions: number;
  missionIdx: number;
  missionSolved: boolean;
  allComplete: boolean;
  prompt: string | null;
  ahaText: string | null;
  completeText: string;
  fallbackPrompt?: string | null;
  endlessMode?: boolean;
  endlessStreak?: number;
  canStartEndless?: boolean;
  onReveal: () => void;
  onAdvance: () => void;
  onReplay: () => void;
  onStartEndless?: () => void;
}

/**
 * Unified reactive discovery footer inside every interactive lesson lab
 * (Binary switches, Binary Fractions, Hex nibbles, 32-bit IEEE stage, and Bayes).
 */
export const LessonDiscoveryBar = memo(function LessonDiscoveryBar({
  totalMissions,
  missionIdx,
  missionSolved,
  allComplete,
  prompt,
  ahaText,
  completeText,
  fallbackPrompt,
  endlessMode = false,
  endlessStreak = 0,
  canStartEndless = false,
  onReveal,
  onAdvance,
  onReplay,
  onStartEndless,
}: LessonDiscoveryBarProps) {
  const { pick } = useLanguage();
  if (totalMissions === 0) {
    if (!fallbackPrompt) return null;
    return (
      <div className="rounded-xl bg-white/[0.03] border border-white/[0.07] px-4 py-3 flex items-start gap-2.5 text-xs sm:text-[13px] text-[var(--text-secondary)] leading-relaxed">
        <Sparkles
          className="w-4 h-4 shrink-0 mt-0.5"
          style={{ color: 'var(--course-accent)' }}
          aria-hidden="true"
        />
        <span>
          <MathInlineText text={fallbackPrompt} />
        </span>
      </div>
    );
  }

  if (allComplete) {
    return (
      <div
        data-testid="lesson-missions-complete"
        className="rounded-xl bg-emerald-500/[0.08] border border-emerald-400/30 px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
      >
        <div className="flex items-start gap-2.5 text-xs sm:text-[13px] text-emerald-200 font-medium flex-1 min-w-0">
          <Check className="w-4 h-4 text-emerald-300 shrink-0 mt-0.5" aria-hidden="true" />
          <span><MathInlineText text={completeText} /></span>
        </div>
        <div className="flex items-center gap-3 shrink-0 self-end sm:self-center">
          {canStartEndless && onStartEndless && (
            <button
              type="button"
              data-testid="lesson-endless-target-btn"
              onClick={onStartEndless}
              className="px-2.5 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-xs font-mono font-semibold text-emerald-100 inline-flex items-center gap-1.5 transition-colors"
            >
              <Sparkles className="w-3 h-3" aria-hidden="true" />
              <span>{pick('Endless Targets', 'Target Tanpa Batas')}</span>
            </button>
          )}
          <button
            type="button"
            onClick={onReplay}
            className="text-xs font-mono text-[var(--text-muted)] hover:text-white inline-flex items-center gap-1 transition-colors"
          >
            <RotateCcw className="w-3 h-3" aria-hidden="true" />
            <span>{pick('Replay', 'Ulangi')}</span>
          </button>
        </div>
      </div>
    );
  }

  if (missionSolved && ahaText) {
    return (
      <div
        data-testid="lesson-mission-aha"
        className="rounded-xl bg-emerald-500/[0.09] border border-emerald-400/35 px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4"
      >
        <div className="flex items-start gap-2.5 text-xs sm:text-[13px] text-emerald-100 leading-snug flex-1 min-w-0">
          <Check className="w-4 h-4 text-emerald-300 shrink-0 mt-0.5" aria-hidden="true" />
          <span>
            <MathInlineText text={ahaText} />
          </span>
        </div>
        <button
          type="button"
          data-testid="lesson-mission-next-btn"
          onClick={onAdvance}
          style={{
            backgroundColor: 'var(--course-accent)',
            color: 'var(--course-accent-fg)',
          }}
          className="tactile-primary px-3.5 py-1.5 rounded-lg hover:brightness-110 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 self-end sm:self-center transition-all"
        >
          <span>
            {endlessMode
              ? pick('Next target', 'Target berikutnya')
              : missionIdx + 1 < totalMissions
                ? pick('Next discovery', 'Eksplorasi berikutnya')
                : pick('Done', 'Selesai')}
          </span>
          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>
    );
  }

  if (!prompt) return null;

  return (
    <div
      data-testid="lesson-mission-prompt"
      className="rounded-xl bg-white/[0.03] border border-white/[0.08] px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4"
    >
      <div className="flex items-start gap-2.5 flex-1 min-w-0">
        <Sparkles
          className="w-4 h-4 shrink-0 mt-0.5"
          style={{ color: 'var(--course-accent)' }}
          aria-hidden="true"
        />
        <span className="text-xs sm:text-[13.5px] text-[var(--text-primary)] leading-relaxed">
          <MathInlineText text={prompt} />
        </span>
      </div>

      <div className="flex items-center gap-3 shrink-0 self-end sm:self-center">
        {endlessMode ? (
          <span
            data-testid="lesson-endless-streak"
            className="text-[11px] font-mono text-emerald-300"
          >
            {pick(`Endless · ${endlessStreak} solved`, `Tanpa Batas · ${endlessStreak} selesai`)}
          </span>
        ) : (
          <div className="flex items-center gap-1.5" aria-hidden="true">
            {Array.from({ length: totalMissions }).map((_, i) => (
              <span
                key={i}
                className={`h-1.5 rounded-full transition-all ${
                  i < missionIdx
                    ? 'w-3 bg-emerald-400'
                    : i === missionIdx
                      ? 'w-5 bg-white'
                      : 'w-1.5 bg-white/20'
                }`}
              />
            ))}
          </div>
        )}
        <button
          type="button"
          data-testid="lesson-mission-reveal-btn"
          onClick={onReveal}
          className="px-3 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.09] text-xs font-medium text-[var(--text-secondary)] hover:text-white inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
        >
          <Wand2 className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{pick('Show me', 'Tunjukkan')}</span>
        </button>
      </div>
    </div>
  );
});
