import { memo } from 'react';
import { ArrowRight, Check, RotateCcw, Sparkles, Wand2 } from 'lucide-react';
import { useLanguage } from '../../hooks/useLanguage';
import { Button } from '../ui/Button';
import { StatusCallout } from '../ui/StatusCallout';
import { SurfaceCard } from '../ui/SurfaceCard';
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
 * Unified Signal-First interactive objective header inside every interactive lesson lab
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
      <SurfaceCard
        elevation="inset"
        padding="none"
        className="px-4 py-3 flex items-start gap-2.5 text-xs sm:text-sm text-ink-secondary leading-relaxed"
      >
        <Sparkles
          className="w-4 h-4 shrink-0 mt-0.5"
          style={{ color: 'var(--course-accent)' }}
          aria-hidden="true"
        />
        <span>
          <MathInlineText text={fallbackPrompt} />
        </span>
      </SurfaceCard>
    );
  }

  if (allComplete) {
    return (
      <StatusCallout
        tone="ok"
        data-testid="lesson-missions-complete"
        icon={<Check className="w-4 h-4 text-emerald-300" aria-hidden="true" />}
        action={
          <>
            {canStartEndless && onStartEndless && (
              <Button
                variant="secondary"
                size="sm"
                data-testid="lesson-endless-target-btn"
                onClick={onStartEndless}
                className="bg-emerald-500/20 hover:bg-emerald-500/30 border-emerald-400/40 text-emerald-100 font-mono font-semibold"
              >
                <Sparkles className="w-3 h-3" aria-hidden="true" />
                <span>{pick('Endless Targets', 'Target Tanpa Batas')}</span>
              </Button>
            )}
            <Button
              variant="ghost"
              size="sm"
              onClick={onReplay}
              className="font-mono text-ink-muted hover:text-ink-primary"
            >
              <RotateCcw className="w-3 h-3" aria-hidden="true" />
              <span>{pick('Replay', 'Ulangi')}</span>
            </Button>
          </>
        }
      >
        <span className="font-medium text-emerald-200">
          <MathInlineText text={completeText} />
        </span>
      </StatusCallout>
    );
  }

  if (missionSolved && ahaText) {
    return (
      <StatusCallout
        tone="ok"
        data-testid="lesson-mission-aha"
        icon={<Check className="w-4 h-4 text-emerald-300" aria-hidden="true" />}
        action={
          <Button
            variant="primary"
            size="md"
            data-testid="lesson-mission-next-btn"
            onClick={onAdvance}
            className="shrink-0 self-end sm:self-center"
          >
            <span>
              {endlessMode
                ? pick('Next target', 'Target berikutnya')
                : missionIdx + 1 < totalMissions
                  ? pick('Next discovery', 'Eksplorasi berikutnya')
                  : pick('Done', 'Selesai')}
            </span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </Button>
        }
      >
        <MathInlineText text={ahaText} />
      </StatusCallout>
    );
  }

  if (!prompt) return null;

  return (
    <SurfaceCard
      elevation="elevated"
      padding="none"
      data-testid="lesson-mission-prompt"
      style={{ borderLeftColor: 'var(--course-accent)' }}
      className="border-l-2 px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4"
    >
      <div className="flex items-start gap-2.5 flex-1 min-w-0">
        <Sparkles
          className="w-4 h-4 shrink-0 mt-0.5"
          style={{ color: 'var(--course-accent)' }}
          aria-hidden="true"
        />
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 min-w-0">
          {!endlessMode && (
            <span className="text-[11px] font-mono text-ink-muted tabular-nums shrink-0">
              {pick(`Step ${missionIdx + 1}/${totalMissions}`, `Langkah ${missionIdx + 1}/${totalMissions}`)}
            </span>
          )}
          <span className="text-sm font-medium text-ink-primary leading-relaxed">
            <MathInlineText text={prompt} />
          </span>
        </div>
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
        <Button
          variant="secondary"
          size="md"
          data-testid="lesson-mission-reveal-btn"
          onClick={onReveal}
        >
          <Wand2 className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{pick('Show me', 'Tunjukkan')}</span>
        </Button>
      </div>
    </SurfaceCard>
  );
});
