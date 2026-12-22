import { memo } from 'react';
import { ArrowRight } from 'lucide-react';
import type { CourseId, CrossCourseBridge } from '../../types/course';

interface CrossCourseBridgeBannerProps {
  bridge: CrossCourseBridge;
  onSwitchCourse: (courseId: CourseId) => void;
}

export const CrossCourseBridgeBanner = memo(function CrossCourseBridgeBanner({
  bridge,
  onSwitchCourse,
}: CrossCourseBridgeBannerProps) {
  return (
    <div
      data-testid={`cross-course-bridge-${bridge.targetCourseId}`}
      className="p-3.5 rounded-md bg-surface-elevated border border-sky-500/35 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
    >
      <div className="min-w-0 space-y-0.5">
        <div className="text-[11px] font-mono text-sky-300">{bridge.label}</div>
        <p className="text-xs text-ink-secondary leading-relaxed">{bridge.description}</p>
      </div>
      <button
        type="button"
        onClick={() => onSwitchCourse(bridge.targetCourseId)}
        className="px-3 py-1.5 rounded-md bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/40 text-xs font-medium text-sky-200 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
      >
        <span>Open {bridge.targetCourseTitle}</span>
        <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
      </button>
    </div>
  );
});
