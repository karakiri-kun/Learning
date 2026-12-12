import { memo, useEffect, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { useGovernanceState } from '../context/governanceContext';
import { COURSE_CATALOG, getCourseById } from '../data/courseCatalog';
import type { CourseId } from '../types/course';
import {
  isCourseVisibleInSwitcher,
  resolveEffectiveCourseStatus,
} from '../utils/governance/governancePolicy';
import { handleMenuKeyDown } from '../utils/tablistKeyboard';

export interface CourseProgressSummaryMap {
  rust: { done: number; total: number };
  ieee754: { done: number; total: number };
  probability: { done: number; total: number };
  'linear-algebra'?: { done: number; total: number };
  'signals-systems': { done: number; total: number };
}

interface CourseSwitcherProps {
  activeCourseId: CourseId;
  progressByCourse: CourseProgressSummaryMap;
  onSelectCourse: (courseId: CourseId) => void;
}

export const CourseSwitcher = memo(function CourseSwitcher({
  activeCourseId,
  progressByCourse,
  onSelectCourse,
}: CourseSwitcherProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const activeCourse = getCourseById(activeCourseId);
  const { config: governanceConfig, isMaintainer } = useGovernanceState();

  const visibleCourses = COURSE_CATALOG.filter((c) =>
    isCourseVisibleInSwitcher(c.id, governanceConfig, isMaintainer)
  );
  const activeTracks = visibleCourses.filter((c) => c.labMode !== 'coming-soon');
  const plannedTracks = visibleCourses.filter((c) => c.labMode === 'coming-soon');

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const getCourseProgressText = (id: CourseId): string => {
    if (id === 'rust') {
      return `${progressByCourse.rust.done}/${progressByCourse.rust.total} lessons`;
    }
    if (id === 'ieee754') {
      return `${progressByCourse.ieee754.done}/${progressByCourse.ieee754.total} items`;
    }
    if (id === 'probability') {
      return `${progressByCourse.probability.done}/${progressByCourse.probability.total} items`;
    }
    if (id === 'linear-algebra' && progressByCourse['linear-algebra']) {
      return `${progressByCourse['linear-algebra'].done}/${progressByCourse['linear-algebra'].total} items`;
    }
    if (id === 'signals-systems') {
      return `${progressByCourse['signals-systems'].done}/${progressByCourse['signals-systems'].total} items`;
    }
    return 'Ready for slides';
  };

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        ref={triggerRef}
        type="button"
        data-testid="course-switcher-btn"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Switch course (current: ${activeCourse.title})`}
        onClick={() => setOpen((v) => !v)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown' && !open) {
            e.preventDefault();
            setOpen(true);
            requestAnimationFrame(() => {
              menuRef.current?.querySelector<HTMLButtonElement>('[role="menuitem"]')?.focus();
            });
          }
        }}
        className="min-h-8 sm:min-h-9 px-2.5 py-1 rounded-md bg-[var(--surface-interactive)] hover:bg-white/[0.08] border border-[var(--border-strong)] text-xs font-medium text-[var(--text-primary)] flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--course-accent)]"
      >
        <span
          aria-hidden="true"
          className="w-2 h-2 rounded-[2px] shrink-0"
          style={{ backgroundColor: activeCourse.accentColor }}
        />
        <span className="max-w-[130px] sm:max-w-[180px] truncate">{activeCourse.shortTitle}</span>
        <ChevronDown
          className={`w-3.5 h-3.5 text-[var(--text-muted)] transition-transform ${open ? 'rotate-180' : ''}`}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div
          ref={menuRef}
          role="menu"
          data-testid="course-switcher-menu"
          aria-label="Available courses"
          onKeyDown={(e) => handleMenuKeyDown(e, () => setOpen(false), triggerRef.current)}
          className="absolute left-0 top-full mt-1.5 w-80 sm:w-96 rounded-lg bg-[var(--surface-elevated)] border border-[var(--border-strong)] shadow-2xl p-2 z-50"
        >
          <div className="px-2.5 py-1.5 border-b border-[var(--border-subtle)] mb-1.5 flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[var(--text-primary)]">Courses</span>
            <span className="text-xs font-mono text-[var(--text-muted)]">
              {activeTracks.length} active tracks · cloud-synced
            </span>
          </div>

          <div className="space-y-1">
            {activeTracks.map((course) => {
              const isSelected = course.id === activeCourseId;
              const progressLabel = getCourseProgressText(course.id);
              const lifecycle = resolveEffectiveCourseStatus(course, governanceConfig);
              return (
                <button
                  key={course.id}
                  type="button"
                  role="menuitem"
                  data-testid={`course-option-${course.id}`}
                  onClick={() => {
                    onSelectCourse(course.id);
                    setOpen(false);
                  }}
                  className={`w-full text-left px-2.5 py-2 rounded-md transition-colors flex items-start justify-between gap-3 ${
                    isSelected
                      ? 'bg-[var(--surface-interactive)] text-white'
                      : 'text-[var(--text-secondary)] hover:bg-white/[0.04] hover:text-white'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span
                        aria-hidden="true"
                        className="w-2 h-2 rounded-[2px] shrink-0"
                        style={{ backgroundColor: course.accentColor }}
                      />
                      <span className="text-xs font-semibold truncate">{course.title}</span>
                      <span className="text-xs font-mono text-[var(--text-muted)] shrink-0">
                        {course.courseCode}
                      </span>
                      {lifecycle.visibility === 'maintenance' && (
                        <span className="text-xs font-mono text-amber-300 shrink-0">
                          Maintenance
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 pl-4 text-xs text-[var(--text-muted)] truncate">
                      {lifecycle.notice || course.tagline}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0 pt-0.5">
                    <span className="text-xs font-mono tabular-nums text-[var(--text-muted)] whitespace-nowrap">
                      {progressLabel}
                    </span>
                    {isSelected && (
                      <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" aria-hidden="true" />
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          {plannedTracks.length > 0 && (
            <div className="mt-2 pt-2 border-t border-[var(--border-subtle)] space-y-1">
              <div className="px-2.5 pb-0.5 text-xs font-mono text-[var(--text-muted)] uppercase tracking-wider">
                Planned Tracks
              </div>
              {plannedTracks.map((course) => {
                const isSelected = course.id === activeCourseId;
                return (
                  <button
                    key={course.id}
                    type="button"
                    role="menuitem"
                    data-testid={`course-option-${course.id}`}
                    onClick={() => {
                      onSelectCourse(course.id);
                      setOpen(false);
                    }}
                    className={`w-full text-left px-2.5 py-1.5 rounded-md transition-colors flex items-center justify-between gap-3 ${
                      isSelected
                        ? 'bg-[var(--surface-interactive)] text-[var(--text-primary)]'
                        : 'text-[var(--text-muted)] hover:bg-white/[0.04] hover:text-[var(--text-secondary)]'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        aria-hidden="true"
                        className="w-1.5 h-1.5 rounded-[2px] opacity-60 shrink-0"
                        style={{ backgroundColor: course.accentColor }}
                      />
                      <span className="text-xs font-medium truncate">{course.title}</span>
                    </div>
                    <span className="text-xs font-mono text-[var(--text-muted)] shrink-0">
                      Coming soon
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
});
