import { memo } from 'react';
import type { TopicAnchorGoal } from '../../utils/math/topicAnchorGoals';

interface LessonAnchorGoalBannerProps {
  goal: TopicAnchorGoal | null | undefined;
}

/**
 * Shared pinned anchor-goal pill displayed at the top of Math and Rust topic lessons.
 */
export const LessonAnchorGoalBanner = memo(function LessonAnchorGoalBanner({
  goal,
}: LessonAnchorGoalBannerProps) {
  if (!goal) return null;
  return (
    <div
      data-testid="lesson-anchor-goal"
      className="rounded-xl bg-white/[0.025] border border-white/[0.07] px-3 py-1.5 flex items-center gap-2 text-xs text-[var(--text-secondary)] max-w-3xl"
    >
      <span className="font-mono font-semibold text-sky-200 px-2 py-0.5 rounded-md bg-sky-500/12 border border-sky-400/25 shrink-0">
        {goal.target}
      </span>
      <span className="truncate sm:whitespace-normal">{goal.summary}</span>
    </div>
  );
});
