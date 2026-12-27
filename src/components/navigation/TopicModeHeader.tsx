import { memo, useMemo, type ReactNode } from 'react';
import { ArrowLeft, BookOpen, Headphones, Target } from 'lucide-react';
import { useFocusAudioControl } from '../../context/focusAudioContext';
import type { ActiveTopicMode } from '../../utils/topicFocusMode';
import { Button } from '../ui/Button';
import { SegmentedControl, type SegmentedControlOption } from '../ui/SegmentedControl';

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
  lessonUpdated?: boolean;
}

const ACTIVE_CHIP_STYLE = {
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
  lessonUpdated = false,
}: TopicModeHeaderProps) {
  const isLesson = mode === 'lesson';
  const isPractice = mode === 'problem';
  const showReturnToProblem = isLesson && Boolean(returnToProblemLabel) && Boolean(onReturnToProblem);
  const focusAudio = useFocusAudioControl();

  const modeOptions = useMemo<readonly SegmentedControlOption<ActiveTopicMode>[]>(
    () => [
      {
        value: 'lesson',
        testId: 'topic-mode-lesson-tab',
        label: (
          <>
            <BookOpen className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{lessonTabLabel}</span>
            {lessonUpdated && isPractice && (
              <span
                data-testid="topic-mode-lesson-updated-dot"
                aria-label="Lesson updated"
                title="Lesson updated since you last viewed it"
                className="w-1.5 h-1.5 rounded-full bg-tone-info shrink-0"
              />
            )}
          </>
        ),
      },
      {
        value: 'problem',
        testId: 'topic-mode-practice-tab',
        label: (
          <>
            <Target className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{practiceTabLabel}</span>
          </>
        ),
        badge: practiceProgressLabel ? (
          <span
            className="px-1.5 py-0.5 rounded text-[11px] font-mono tabular-nums leading-none"
            style={
              isPractice
                ? {
                    backgroundColor: 'color-mix(in srgb, var(--course-accent) 22%, transparent)',
                    color: 'var(--course-accent)',
                  }
                : {
                    backgroundColor: 'rgba(255, 255, 255, 0.08)',
                    color: 'var(--text-secondary)',
                  }
            }
          >
            {practiceProgressLabel}
          </span>
        ) : undefined,
      },
    ],
    [isPractice, lessonTabLabel, lessonUpdated, practiceProgressLabel, practiceTabLabel]
  );

  return (
    <div className="h-11 px-3 sm:px-6 border-b border-subtle bg-surface-canvas/95 flex items-center justify-between gap-2 sm:gap-3 shrink-0 overflow-x-clip">
      <div className="flex-1 flex items-center gap-1.5 sm:gap-2 min-w-0 overflow-hidden text-xs">
        {onBack && (
          <Button
            variant="ghost"
            size="sm"
            data-testid={backTestId}
            onClick={onBack}
            className="-ml-1 px-2 py-1.5"
          >
            <ArrowLeft className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">{backLabel ?? 'Back'}</span>
          </Button>
        )}
        <span className="font-semibold text-ink-primary truncate">{topicLabel}</span>
        {itemSubtitle && (
          <>
            <span aria-hidden="true" className="hidden md:inline text-white/20 shrink-0">
              ·
            </span>
            <span className="hidden md:inline font-mono text-ink-muted truncate">
              {itemSubtitle}
            </span>
          </>
        )}
      </div>

      <SegmentedControl
        ariaLabel="Topic mode"
        options={modeOptions}
        value={mode}
        onChange={onSelectMode}
        size="sm"
      />

      <div className="flex items-center justify-end gap-1.5 sm:gap-2 shrink-0">
        {showReturnToProblem && (
          <Button
            variant="secondary"
            size="sm"
            data-testid="topic-mode-return-problem-btn"
            onClick={onReturnToProblem}
            className="rounded-full hover:brightness-110"
            style={ACTIVE_CHIP_STYLE}
          >
            <ArrowLeft className="w-3 h-3 shrink-0" aria-hidden="true" />
            <span className="max-w-36 sm:max-w-52 truncate">
              Back to {returnToProblemLabel}
            </span>
          </Button>
        )}
        {rightSlot}
        {focusAudio && (
          <Button
            variant="secondary"
            size="icon"
            active={focusAudio.isOpen}
            data-testid="topic-mode-focus-audio-btn"
            onClick={focusAudio.onToggle}
            aria-label="Focus Audio Player"
            aria-pressed={focusAudio.isOpen}
            title="Focus Audio Player"
            className="relative"
          >
            <Headphones className="w-3.5 h-3.5" aria-hidden="true" />
            {focusAudio.isActive && (
              <span
                aria-hidden="true"
                style={{ backgroundColor: 'var(--course-accent)' }}
                className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full"
              />
            )}
          </Button>
        )}
      </div>
    </div>
  );
});
