import { memo, useMemo, useState } from 'react';
import { COURSE_CATALOG } from '../../data/courseSummaryCatalog';
import type { CourseId } from '../../types/course';

interface PlannerCoursePickerProps {
  activeCourseId: CourseId;
  enrolledCourseIds: readonly CourseId[];
  onSelectCourse: (courseId: CourseId) => void;
}

export const PlannerCoursePicker = memo(function PlannerCoursePicker({
  activeCourseId,
  enrolledCourseIds,
  onSelectCourse,
}: PlannerCoursePickerProps) {
  const [showAllCourses, setShowAllCourses] = useState(false);

  const canFilter =
    enrolledCourseIds.length > 0 && enrolledCourseIds.length < COURSE_CATALOG.length;

  const visibleCourses = useMemo(() => {
    const activeCatalog = COURSE_CATALOG.filter((c) => c.status === 'active');
    if (!canFilter || showAllCourses) return activeCatalog;
    const allowed = new Set<CourseId>([...enrolledCourseIds, activeCourseId]);
    return activeCatalog.filter((c) => allowed.has(c.id));
  }, [activeCourseId, canFilter, enrolledCourseIds, showAllCourses]);

  if (enrolledCourseIds.length === 0) return null;

  return (
    <div
      data-testid="planner-course-picker"
      className="flex items-center gap-1.5 overflow-x-auto pb-1"
    >
      {visibleCourses.map((course) => {
        const isSelected = course.id === activeCourseId;
        return (
          <button
            key={course.id}
            type="button"
            data-testid={`planner-course-pill-${course.id}`}
            onClick={() => onSelectCourse(course.id)}
            className={`shrink-0 inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition-colors ${
              isSelected
                ? 'border-strong bg-surface-interactive text-ink-primary'
                : 'border-subtle bg-surface-elevated text-ink-muted hover:text-ink-primary'
            }`}
          >
            <span
              className="w-1.5 h-1.5 rounded-full shrink-0"
              style={{ backgroundColor: course.accentColor }}
              aria-hidden="true"
            />
            <span>{course.shortTitle}</span>
          </button>
        );
      })}
      {canFilter && (
        <button
          type="button"
          data-testid="planner-show-all-courses-toggle"
          onClick={() => setShowAllCourses((prev) => !prev)}
          className="shrink-0 text-[11px] font-medium text-ink-muted hover:text-ink-primary px-1.5 py-0.5 transition-colors"
        >
          {showAllCourses ? 'My Courses' : 'Show all courses'}
        </button>
      )}
    </div>
  );
});
