import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, SlidersHorizontal } from 'lucide-react';
import { useCourseHubState } from '../context/courseHubContext';
import { useGovernanceState } from '../context/governanceContext';
import { COURSE_CATALOG, getCourseById } from '../data/courseSummaryCatalog';
import type { CourseCatalogEntry, CourseId } from '../types/course';
import {
  isCourseVisibleInSwitcher,
  resolveEffectiveCourseStatus,
} from '../utils/governance/governancePolicy';
import { useLanguage } from '../hooks/useLanguage';
import { getLocalizedCourseText } from '../utils/i18n';
import { handleMenuKeyDown } from '../utils/tablistKeyboard';
import { openUtilityOverlay } from '../utils/ui/utilityOverlayBus';

export type CourseProgressSummaryMap = Partial<Record<CourseId, { done: number; total: number }>>;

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
  const { lang, t, pick } = useLanguage();
  const activeLocalized = getLocalizedCourseText(activeCourse, lang);
  const { config: governanceConfig, isMaintainer } = useGovernanceState();
  const { enrolledCourseIds } = useCourseHubState();

  const visibleCourses = COURSE_CATALOG.filter((c) =>
    isCourseVisibleInSwitcher(c.id, governanceConfig, isMaintainer)
  );
  const activeTracks = visibleCourses.filter((c) => c.labMode !== 'coming-soon');
  const plannedTracks = visibleCourses.filter((c) => c.labMode === 'coming-soon');

  const { enrolledActiveTracks, unenrolledActiveTracks, showEnrollmentGroups } = useMemo(() => {
    const enrolledSet = new Set<CourseId>(enrolledCourseIds);
    const enrolled = activeTracks.filter((c) => enrolledSet.has(c.id));
    const unenrolled = activeTracks.filter((c) => !enrolledSet.has(c.id));
    return {
      enrolledActiveTracks: enrolled,
      unenrolledActiveTracks: unenrolled,
      showEnrollmentGroups: enrolled.length > 0 && unenrolled.length > 0,
    };
  }, [activeTracks, enrolledCourseIds]);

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

  const getCourseProgressText = (id: CourseId): string | null => {
    const entry = progressByCourse[id];
    if (!entry || entry.done <= 0) return null;
    return `${entry.done}/${entry.total}`;
  };

  const renderActiveTrackButton = (course: CourseCatalogEntry) => {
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
        className={`w-full text-left px-2.5 py-2 rounded-md transition-colors flex items-center justify-between gap-2.5 ${
          isSelected
            ? 'bg-surface-interactive text-white'
            : 'text-ink-secondary hover:bg-white/[0.05] hover:text-white'
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <span
            aria-hidden="true"
            className="w-2 h-2 rounded-sm shrink-0"
            style={{ backgroundColor: course.accentColor }}
          />
          <span className="text-xs font-medium truncate">
            {getLocalizedCourseText(course, lang).title}
          </span>
          {lifecycle.visibility === 'maintenance' && (
            <span className="text-[11px] font-mono text-amber-300 shrink-0">
              Maintenance
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {progressLabel && (
            <span className="text-[11px] font-mono tabular-nums text-ink-muted whitespace-nowrap">
              {progressLabel}
            </span>
          )}
          {isSelected && (
            <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" aria-hidden="true" />
          )}
        </div>
      </button>
    );
  };

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        ref={triggerRef}
        type="button"
        data-testid="course-switcher-btn"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={t('nav.switchCourse', { title: activeLocalized.title })}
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
        className="h-8 px-2.5 rounded-md bg-surface-interactive hover:bg-white/[0.08] border border-subtle text-xs font-medium text-ink-primary flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--course-accent)]"
      >
        <span
          aria-hidden="true"
          className="w-2 h-2 rounded-sm shrink-0"
          style={{ backgroundColor: activeCourse.accentColor }}
        />
        <span className="max-w-36 sm:max-w-44 truncate">{activeLocalized.shortTitle}</span>
        <ChevronDown
          className={`w-3.5 h-3.5 text-ink-muted transition-transform ${open ? 'rotate-180' : ''}`}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div
          ref={menuRef}
          role="menu"
          data-testid="course-switcher-menu"
          aria-label={t('nav.availableCourses')}
          onKeyDown={(e) => handleMenuKeyDown(e, () => setOpen(false), triggerRef.current)}
          className="absolute left-0 top-full mt-1.5 w-64 sm:w-72 rounded-lg bg-surface-elevated border border-strong shadow-2xl p-1.5 z-50"
        >
          {showEnrollmentGroups ? (
            <>
              <div className="space-y-0.5">
                <div className="px-2.5 pt-1 pb-0.5 text-[11px] font-mono uppercase tracking-wider text-ink-muted">
                  {pick('My Courses', 'Kursus Saya')}
                </div>
                {enrolledActiveTracks.map(renderActiveTrackButton)}
              </div>
              <div className="mt-1.5 pt-1.5 border-t border-subtle space-y-0.5">
                <div className="px-2.5 pt-0.5 pb-0.5 text-[11px] font-mono uppercase tracking-wider text-ink-muted">
                  {pick('Course Catalog', 'Katalog Kursus')}
                </div>
                {unenrolledActiveTracks.map(renderActiveTrackButton)}
              </div>
            </>
          ) : (
            <div className="space-y-0.5">
              {activeTracks.map(renderActiveTrackButton)}
            </div>
          )}

          {plannedTracks.length > 0 && (
            <div className="mt-1.5 pt-1.5 border-t border-subtle space-y-0.5">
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
                    className={`w-full text-left px-2.5 py-1.5 rounded-md transition-colors flex items-center justify-between gap-2.5 ${
                      isSelected
                        ? 'bg-surface-interactive text-ink-primary'
                        : 'text-ink-muted hover:bg-white/[0.04] hover:text-ink-secondary'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        aria-hidden="true"
                        className="w-1.5 h-1.5 rounded-sm opacity-60 shrink-0"
                        style={{ backgroundColor: course.accentColor }}
                      />
                      <span className="text-xs font-medium truncate">
                        {getLocalizedCourseText(course, lang).title}
                      </span>
                    </div>
                    <span className="text-[11px] font-mono text-ink-muted shrink-0">
                      {t('nav.comingSoon')}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
          <div className="mt-1.5 pt-1.5 border-t border-subtle">
            <button
              type="button"
              role="menuitem"
              data-testid="course-switcher-manage-btn"
              onClick={() => {
                setOpen(false);
                openUtilityOverlay('manage-courses');
              }}
              className="w-full text-left px-2.5 py-1.5 rounded-md text-xs font-medium text-ink-secondary hover:bg-surface-interactive hover:text-ink-primary transition-colors flex items-center gap-2"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-ink-muted shrink-0" aria-hidden="true" />
              <span>{pick('Manage Courses…', 'Kelola Kursus…')}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
});
