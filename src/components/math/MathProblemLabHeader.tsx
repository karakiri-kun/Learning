import { memo } from 'react';
import { CheckCircle2, Sliders } from 'lucide-react';
import { FullscreenFocusButton } from '../navigation/FullscreenFocusButton';
import { TopicModeHeader } from '../navigation/TopicModeHeader';

interface MathProblemLabHeaderProps {
  itemLabel: string;
  topicLabel: string;
  progressLabel?: string;
  backLabel?: string;
  isSolved: boolean;
  showVisualizer: boolean;
  onBack?: () => void;
  onOpenLesson?: () => void;
  onToggleVisualizer: () => void;
}

export const MathProblemLabHeader = memo(function MathProblemLabHeader({
  itemLabel,
  topicLabel,
  progressLabel,
  backLabel,
  isSolved,
  showVisualizer,
  onBack,
  onOpenLesson,
  onToggleVisualizer,
}: MathProblemLabHeaderProps) {
  return (
    <TopicModeHeader
      mode="problem"
      backLabel={backLabel ?? 'Back'}
      backTestId="math-lab-back-to-cram"
      onBack={onBack}
      topicLabel={itemLabel}
      itemSubtitle={topicLabel}
      practiceProgressLabel={progressLabel}
      onSelectMode={(next) => {
        if (next === 'lesson') onOpenLesson?.();
      }}
      rightSlot={
        <>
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
                ? 'text-[var(--text-primary)]'
                : 'bg-[var(--surface-panel)] hover:bg-[var(--surface-elevated)] border-[var(--border-subtle)] text-[var(--text-secondary)]'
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
