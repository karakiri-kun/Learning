import { memo } from 'react';
import { CheckCircle2, RefreshCw, RotateCcw, Sliders } from 'lucide-react';
import type { IrtDifficultyBadge } from '../../utils/storage/supabaseCommunityClient';
import { FullscreenFocusButton } from '../navigation/FullscreenFocusButton';
import { TopicModeHeader } from '../navigation/TopicModeHeader';

const IRT_BADGE_TONE_CLASSES: Record<IrtDifficultyBadge['tone'], string> = {
  emerald: 'bg-emerald-500/10 border-emerald-400/25 text-emerald-300',
  amber: 'bg-amber-500/10 border-amber-400/25 text-amber-300',
  rose: 'bg-rose-500/10 border-rose-400/25 text-rose-300',
};

interface MathProblemLabHeaderProps {
  itemLabel: string;
  topicLabel: string;
  progressLabel?: string;
  backLabel?: string;
  isSolved: boolean;
  showVisualizer: boolean;
  irtBadge?: IrtDifficultyBadge | null;
  isFreshVariant?: boolean;
  isGeneratingVariant?: boolean;
  onGenerateFreshVariant?: () => void;
  onResetToCurated?: () => void;
  onBack?: () => void;
  onOpenLesson?: () => void;
  lessonUpdated?: boolean;
  onToggleVisualizer: () => void;
}

export const MathProblemLabHeader = memo(function MathProblemLabHeader({
  itemLabel,
  topicLabel,
  progressLabel,
  backLabel,
  isSolved,
  showVisualizer,
  irtBadge,
  isFreshVariant = false,
  isGeneratingVariant = false,
  onGenerateFreshVariant,
  onResetToCurated,
  onBack,
  onOpenLesson,
  lessonUpdated = false,
  onToggleVisualizer,
}: MathProblemLabHeaderProps) {
  const passPctText = irtBadge?.detail.split(' ')[0] ?? '';
  return (
    <TopicModeHeader
      mode="problem"
      backLabel={backLabel ?? 'Back'}
      backTestId="math-lab-back-to-cram"
      onBack={onBack}
      topicLabel={itemLabel}
      itemSubtitle={topicLabel}
      practiceProgressLabel={progressLabel}
      lessonUpdated={lessonUpdated}
      onSelectMode={(next) => {
        if (next === 'lesson') onOpenLesson?.();
      }}
      rightSlot={
        <>
          {irtBadge && (
            <span
              data-testid="community-irt-badge"
              title={irtBadge.detail}
              className={`hidden md:inline-flex items-center px-2 py-0.5 rounded-full border text-xs font-medium whitespace-nowrap ${IRT_BADGE_TONE_CLASSES[irtBadge.tone]}`}
            >
              {irtBadge.label} · {passPctText} pass
            </span>
          )}
          {isSolved && (
            <span
              data-testid="math-item-verified-status"
              title="Verified"
              className="inline-flex items-center gap-1 text-xs font-medium text-emerald-400 whitespace-nowrap"
            >
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden xl:inline">Verified</span>
            </span>
          )}
          {isFreshVariant && onResetToCurated && (
            <button
              type="button"
              data-testid="math-curated-reset-btn"
              onClick={onResetToCurated}
              className="px-2.5 py-1.5 rounded-lg border border-subtle bg-surface-panel hover:bg-surface-elevated text-xs font-medium text-ink-secondary hover:text-ink-primary inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Curated</span>
            </button>
          )}
          {onGenerateFreshVariant && (
            <button
              type="button"
              data-testid="math-fresh-variant-btn"
              disabled={isGeneratingVariant}
              onClick={onGenerateFreshVariant}
              className="px-2.5 sm:px-3 py-1.5 rounded-lg border border-subtle bg-surface-panel hover:bg-surface-elevated text-xs font-medium text-ink-secondary hover:text-ink-primary inline-flex items-center gap-1.5 whitespace-nowrap transition-colors disabled:opacity-60"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 shrink-0 ${isGeneratingVariant ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span className="sm:hidden">Variant</span>
              <span className="hidden sm:inline">Fresh Variant</span>
            </button>
          )}
          <FullscreenFocusButton />
          <button
            type="button"
            data-testid="toggle-math-visualizer-btn"
            aria-expanded={showVisualizer}
            onClick={onToggleVisualizer}
            style={
              showVisualizer
                ? {
                    borderColor: 'color-mix(in srgb, var(--course-accent) 55%, transparent)',
                    backgroundColor:
                      'color-mix(in srgb, var(--course-accent) 16%, transparent)',
                  }
                : undefined
            }
            className={`px-2.5 sm:px-3 py-1.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
              showVisualizer
                ? 'text-ink-primary'
                : 'bg-surface-panel hover:bg-surface-elevated border-subtle text-ink-secondary'
            }`}
          >
            <Sliders
              className="w-3.5 h-3.5 shrink-0"
              style={{ color: 'var(--course-accent)' }}
              aria-hidden="true"
            />
            <span className="sm:hidden">{showVisualizer ? 'Hide' : 'Sandbox'}</span>
            <span className="hidden sm:inline">
              {showVisualizer ? 'Hide Visual' : 'Visual Sandbox'}
            </span>
          </button>
        </>
      }
    />
  );
});
