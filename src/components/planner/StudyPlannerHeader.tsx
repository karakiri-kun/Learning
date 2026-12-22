import { memo } from 'react';
import type { CoursePlannerSummary } from '../../utils/planner/coursePlannerAdapter';

interface StudyPlannerHeaderProps {
  inDrawer?: boolean;
  summary: CoursePlannerSummary;
  hasOtherCourseBlocks: boolean;
  scope: 'course' | 'all';
  onScopeChange: (scope: 'course' | 'all') => void;
  isConfigured: boolean;
  dailyMinutes: number;
}

export const StudyPlannerHeader = memo(function StudyPlannerHeader({
  inDrawer = false,
  summary,
  hasOtherCourseBlocks,
  scope,
  onScopeChange,
  isConfigured,
  dailyMinutes,
}: StudyPlannerHeaderProps) {
  return (
    <div className="flex items-center justify-between gap-2 pb-2">
      <div className="min-w-0">
        {!inDrawer && (
          <div className="flex items-center gap-2 min-w-0">
            <span
              aria-hidden="true"
              className="w-2 h-2 rounded-[2px] shrink-0"
              style={{ backgroundColor: summary.accentColor }}
            />
            <h2 className="text-[15px] font-semibold text-ink-primary tracking-tight truncate">
              Daily Study Plan &amp; Focus Timer
            </h2>
          </div>
        )}
        <p
          data-testid="planner-course-summary"
          className={`text-xs text-ink-secondary truncate ${inDrawer ? 'flex items-center gap-2' : 'mt-0.5'}`}
        >
          {inDrawer && (
            <span
              aria-hidden="true"
              className="w-2 h-2 rounded-full shrink-0"
              style={{ backgroundColor: summary.accentColor }}
            />
          )}
          <span className="truncate">{summary.scheduleSummaryLine}</span>
        </p>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {hasOtherCourseBlocks && (
          <div
            role="group"
            aria-label="Schedule scope"
            className="flex items-center gap-0.5 bg-surface-canvas/80 p-0.5 rounded border border-subtle"
          >
            <button
              type="button"
              onClick={() => onScopeChange('course')}
              className={`px-2 py-0.5 text-[11px] rounded-[3px] whitespace-nowrap transition-colors ${
                scope === 'course'
                  ? 'bg-surface-interactive text-ink-primary'
                  : 'text-ink-muted hover:text-ink-primary'
              }`}
            >
              This Course
            </button>
            <button
              type="button"
              onClick={() => onScopeChange('all')}
              className={`px-2 py-0.5 text-[11px] rounded-[3px] whitespace-nowrap transition-colors ${
                scope === 'all' ? 'bg-surface-interactive text-ink-primary' : 'text-ink-muted hover:text-ink-primary'
              }`}
            >
              All Courses
            </button>
          </div>
        )}
        <span
          className="text-[11px] font-mono tabular-nums whitespace-nowrap shrink-0"
          style={{ color: isConfigured ? summary.accentColor : 'var(--text-muted)' }}
        >
          {isConfigured ? `${dailyMinutes}m/day` : 'Optional'}
        </span>
      </div>
    </div>
  );
});
