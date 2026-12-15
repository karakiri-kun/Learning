import { memo, useMemo } from 'react';
import { ArrowUpRight, Link2 } from 'lucide-react';
import { useCourseHubState } from '../../context/courseHubContext';
import { resolveActiveCrossCourseCallbacks } from '../../data/pedagogy/crossCourseCallbacks';
import { MathInlineText } from './MathInlineText';

interface CrossCourseCallbackCardProps {
  moduleId: string;
}

export const CrossCourseCallbackCard = memo(function CrossCourseCallbackCard({
  moduleId,
}: CrossCourseCallbackCardProps) {
  const { mathProgressByCourse, launchMathModuleItem } = useCourseHubState();
  const callbacks = useMemo(
    () => resolveActiveCrossCourseCallbacks(moduleId, mathProgressByCourse),
    [mathProgressByCourse, moduleId]
  );

  if (callbacks.length === 0) return null;

  return (
    <div data-testid="cross-course-callback-list" className="space-y-2">
      {callbacks.map((cb) => (
        <div
          key={cb.id}
          data-testid={`cross-course-callback-${cb.id}`}
          className="rounded-xl bg-sky-500/[0.06] border border-sky-400/25 px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
        >
          <div className="min-w-0 space-y-0.5">
            <div className="flex items-center gap-1.5 text-[11px] font-mono text-sky-300 font-semibold">
              <Link2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{cb.title}</span>
            </div>
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
              <MathInlineText text={cb.message} />
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              launchMathModuleItem({
                courseId: cb.sourceCourseId,
                moduleId: cb.jumpModuleId,
              })
            }
            className="px-2.5 py-1.5 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/35 text-[11px] font-medium text-sky-200 inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors"
          >
            <span>Revisit {cb.sourceCourseLabel}</span>
            <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      ))}
    </div>
  );
});
