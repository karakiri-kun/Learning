import { memo } from 'react';
import { ArrowLeft, BookOpen, CheckCircle2, Sliders } from 'lucide-react';
import { FullscreenFocusButton } from '../navigation/FullscreenFocusButton';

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
    <div className="h-11 px-3 sm:px-8 border-b border-[var(--border-subtle)] bg-[var(--surface-canvas)]/95 flex items-center justify-between gap-2 sm:gap-3 shrink-0">
      <div className="flex-1 flex items-center gap-1.5 sm:gap-2 min-w-0 overflow-hidden text-xs font-mono">
        {onBack && (
          <button
            type="button"
            data-testid="math-lab-back-to-cram"
            onClick={onBack}
            className="px-2 sm:px-2.5 py-1.5 -ml-1 rounded-lg text-xs font-sans font-medium text-[var(--text-secondary)] hover:text-white hover:bg-white/[0.07] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{backLabel ?? 'Back'}</span>
          </button>
        )}
        {onOpenLesson && (
          <>
            <button
              type="button"
              data-testid="math-lab-open-lesson-btn"
              onClick={onOpenLesson}
              className="px-2 py-1 rounded-md text-xs font-sans font-medium text-[var(--text-muted)] hover:text-white hover:bg-white/[0.06] inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors"
            >
              <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Lesson</span>
            </button>
            <span aria-hidden="true" className="text-white/20 shrink-0">
              /
            </span>
          </>
        )}
        <span className="font-semibold whitespace-nowrap shrink-0" style={{ color: 'var(--course-accent)' }}>
          {itemLabel}
        </span>
        <span aria-hidden="true" className="hidden sm:inline text-white/20 shrink-0">
          ·
        </span>
        <span className="hidden sm:inline text-[var(--text-muted)] truncate">{topicLabel}</span>
        {progressLabel && (
          <>
            <span aria-hidden="true" className="hidden md:inline text-white/20 shrink-0">
              ·
            </span>
            <span className="hidden md:inline text-[var(--text-muted)] tabular-nums shrink-0">
              {progressLabel}
            </span>
          </>
        )}
      </div>

      <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
        {isSolved && (
          <span
            data-testid="math-item-verified-status"
            title="Verified"
            className="inline-flex items-center gap-1 text-xs font-medium text-emerald-400 whitespace-nowrap"
          >
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">Verified</span>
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
          <span className="sm:hidden">{showVisualizer ? 'Visual' : 'Show Visual'}</span>
          <span className="hidden sm:inline">
            {showVisualizer ? 'Hide Visual' : 'Show Visual'}
          </span>
        </button>
      </div>
    </div>
  );
});
