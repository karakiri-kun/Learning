import { memo, type ReactNode } from 'react';
import { ArrowLeft, BookOpen, Headphones, Target } from 'lucide-react';
import { useFocusAudioControl } from '../../context/focusAudioContext';
import type { ActiveTopicMode } from '../../utils/topicFocusMode';

export interface TopicModeHeaderProps {
  mode: ActiveTopicMode;
  onSelectMode: (mode: ActiveTopicMode) => void;
  topicLabel: string;
  itemSubtitle?: string;
  practiceProgressLabel?: string;
  backLabel?: string;
  backTestId?: string;
  onBack?: () => void;
  returnToProblemLabel?: string | null;
  onReturnToProblem?: () => void;
  rightSlot?: ReactNode;
  lessonTabLabel?: string;
  practiceTabLabel?: string;
}

const ACTIVE_TAB_STYLE = {
  borderColor: 'color-mix(in srgb, var(--course-accent) 55%, transparent)',
  backgroundColor: 'color-mix(in srgb, var(--course-accent) 16%, transparent)',
  color: 'var(--course-accent)',
};

export const TopicModeHeader = memo(function TopicModeHeader({
  mode,
  onSelectMode,
  topicLabel,
  itemSubtitle,
  practiceProgressLabel,
  backLabel,
  backTestId,
  onBack,
  returnToProblemLabel,
  onReturnToProblem,
  rightSlot,
  lessonTabLabel = 'Lesson',
  practiceTabLabel = 'Practice',
}: TopicModeHeaderProps) {
  const isLesson = mode === 'lesson';
  const isPractice = mode === 'problem';
  const showReturnToProblem = isLesson && Boolean(returnToProblemLabel) && Boolean(onReturnToProblem);
  const focusAudio = useFocusAudioControl();

  return (
    <div className="h-11 px-3 sm:px-6 border-b border-[var(--border-subtle)] bg-[var(--surface-canvas)]/95 flex items-center justify-between gap-2 sm:gap-3 shrink-0 overflow-x-clip">
      <div className="flex-1 flex items-center gap-1.5 sm:gap-2 min-w-0 overflow-hidden text-xs">
        {onBack && (
          <button
            type="button"
            data-testid={backTestId}
            onClick={onBack}
            className="px-2 py-1.5 -ml-1 rounded-lg font-medium text-[var(--text-secondary)] hover:text-white hover:bg-white/[0.07] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">{backLabel ?? 'Back'}</span>
          </button>
        )}
        <span className="font-semibold text-[var(--text-primary)] truncate">
          {topicLabel}
        </span>
        {itemSubtitle && (
          <>
            <span aria-hidden="true" className="hidden md:inline text-white/20 shrink-0">
              ·
            </span>
            <span className="hidden md:inline font-mono text-[var(--text-muted)] truncate">
              {itemSubtitle}
            </span>
          </>
        )}
      </div>

      <div
        role="tablist"
        aria-label="Topic mode"
        className="inline-flex items-center gap-1 p-0.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-panel)] shrink-0"
      >
        <button
          type="button"
          role="tab"
          aria-selected={isLesson}
          data-testid="topic-mode-lesson-tab"
          onClick={() => onSelectMode('lesson')}
          style={isLesson ? ACTIVE_TAB_STYLE : undefined}
          className={`px-2.5 py-1 rounded-md border text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
            isLesson
              ? ''
              : 'border-transparent text-[var(--text-muted)] hover:text-white hover:bg-white/[0.06]'
          }`}
        >
          <BookOpen className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{lessonTabLabel}</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={isPractice}
          data-testid="topic-mode-practice-tab"
          onClick={() => onSelectMode('problem')}
          style={isPractice ? ACTIVE_TAB_STYLE : undefined}
          className={`px-2.5 py-1 rounded-md border text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
            isPractice
              ? ''
              : 'border-transparent text-[var(--text-muted)] hover:text-white hover:bg-white/[0.06]'
          }`}
        >
          <Target className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{practiceTabLabel}</span>
          {practiceProgressLabel && (
            <span
              className="px-1.5 py-0.5 rounded text-[10px] font-mono tabular-nums leading-none"
              style={
                isPractice
                  ? {
                      backgroundColor:
                        'color-mix(in srgb, var(--course-accent) 22%, transparent)',
                    }
                  : {
                      backgroundColor: 'rgba(255, 255, 255, 0.08)',
                      color: 'var(--text-secondary)',
                    }
              }
            >
              {practiceProgressLabel}
            </span>
          )}
        </button>
      </div>

      <div className="flex items-center justify-end gap-1.5 sm:gap-2 shrink-0">
        {showReturnToProblem && (
          <button
            type="button"
            data-testid="topic-mode-return-problem-btn"
            onClick={onReturnToProblem}
            className="px-2.5 py-1 rounded-full border text-xs font-medium inline-flex items-center gap-1 whitespace-nowrap transition-colors hover:brightness-110"
            style={ACTIVE_TAB_STYLE}
          >
            <ArrowLeft className="w-3 h-3 shrink-0" aria-hidden="true" />
            <span className="max-w-[140px] sm:max-w-[200px] truncate">
              Back to {returnToProblemLabel}
            </span>
          </button>
        )}
        {rightSlot}
        {focusAudio && (
          <button
            type="button"
            data-testid="topic-mode-focus-audio-btn"
            onClick={focusAudio.onToggle}
            aria-label="Focus Audio Player"
            aria-pressed={focusAudio.isOpen}
            title="Focus Audio Player"
            className="relative h-7 w-7 rounded-md inline-flex items-center justify-center border border-[var(--border-subtle)] bg-white/[0.03] hover:bg-white/[0.08] text-[var(--text-secondary)] hover:text-white transition-colors shrink-0"
          >
            <Headphones className="w-3.5 h-3.5" aria-hidden="true" />
            {focusAudio.isActive && (
              <span
                aria-hidden="true"
                style={{ backgroundColor: 'var(--course-accent)' }}
                className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full"
              />
            )}
          </button>
        )}
      </div>
    </div>
  );
});
