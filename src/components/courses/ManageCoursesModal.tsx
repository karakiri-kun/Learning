import { memo, useEffect, useMemo } from 'react';
import { ArrowRight, Plus, SlidersHorizontal, X } from 'lucide-react';
import { useGovernanceState } from '../../context/governanceContext';
import { COURSE_CATALOG } from '../../data/courseSummaryCatalog';
import { useLanguage } from '../../hooks/useLanguage';
import type { CourseCatalogEntry, CourseId } from '../../types/course';
import { isCourseVisibleInSwitcher } from '../../utils/governance/governancePolicy';
import { getLocalizedCourseText } from '../../utils/i18n';
import { openUtilityOverlay } from '../../utils/ui/utilityOverlayBus';
import { Button } from '../ui/Button';
import { OverlayShell } from '../ui/OverlayShell';

export interface ManageCoursesModalProps {
  isOpen: boolean;
  onClose: () => void;
  enrolledCourseIds: readonly CourseId[];
  progressByCourse: Partial<Record<CourseId, { done: number; total: number }>>;
  onEnrollCourse: (courseId: CourseId) => void;
  onUnenrollCourse: (courseId: CourseId) => void;
  onOpenCourse: (courseId: CourseId) => void;
}

export const ManageCoursesModal = memo(function ManageCoursesModal({
  isOpen,
  onClose,
  enrolledCourseIds,
  progressByCourse,
  onEnrollCourse,
  onUnenrollCourse,
  onOpenCourse,
}: ManageCoursesModalProps) {
  const { lang, pick } = useLanguage();
  const { config: governanceConfig, isMaintainer } = useGovernanceState();

  useEffect(() => {
    if (!isOpen) return;
    const onEscape = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onEscape);
    return () => window.removeEventListener('keydown', onEscape);
  }, [isOpen, onClose]);

  const { activeCourses, enrolledCourses, catalogCourses } = useMemo(() => {
    const enrolledSet = new Set<CourseId>(enrolledCourseIds);
    const active = COURSE_CATALOG.filter(
      (course) =>
        course.status === 'active' &&
        isCourseVisibleInSwitcher(course.id, governanceConfig, isMaintainer)
    );
    const enrolled: CourseCatalogEntry[] = [];
    const catalog: CourseCatalogEntry[] = [];
    for (const course of active) {
      if (enrolledSet.has(course.id)) enrolled.push(course);
      else catalog.push(course);
    }
    return { activeCourses: active, enrolledCourses: enrolled, catalogCourses: catalog };
  }, [enrolledCourseIds, governanceConfig, isMaintainer]);

  if (!isOpen) return null;

  const renderCourseRow = (course: CourseCatalogEntry, enrolled: boolean) => {
    const localized = getLocalizedCourseText(course, lang);
    const progress = progressByCourse[course.id];
    const done = progress?.done ?? 0;
    const total = progress?.total ?? 0;
    const pct = total > 0 ? Math.round((done / total) * 100) : 0;
    const metaSuffix = enrolled
      ? done > 0 && total > 0
        ? `${done}/${total} · ${pct}%`
        : pick('Not started', 'Belum dimulai')
      : done > 0 && total > 0
        ? `${done}/${total} ${pick('saved', 'tersimpan')}`
        : null;

    return (
      <li
        key={course.id}
        className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 px-3.5 py-2.5"
      >
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <span
            aria-hidden="true"
            className="w-2.5 h-2.5 rounded-full shrink-0"
            style={{ backgroundColor: course.accentColor }}
          />
          <div className="min-w-0 flex-1">
            <div className="text-sm font-medium text-ink-primary truncate">{localized.title}</div>
            <div className="text-xs text-ink-muted font-mono tabular-nums truncate">
              <span>{course.courseCode}</span>
              {metaSuffix && (
                <>
                  <span aria-hidden="true" className="mx-1.5">·</span>
                  <span>{metaSuffix}</span>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
          {enrolled ? (
            <>
              <Button
                variant="ghost"
                size="sm"
                data-testid={`manage-course-open-${course.id}`}
                onClick={() => onOpenCourse(course.id)}
              >
                <span>{pick('Open', 'Buka')}</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </Button>
              <Button
                variant="secondary"
                size="sm"
                data-testid={`manage-course-toggle-${course.id}`}
                onClick={() => onUnenrollCourse(course.id)}
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{pick('Remove', 'Hapus')}</span>
              </Button>
            </>
          ) : (
            <Button
              variant="secondary"
              size="sm"
              data-testid={`manage-course-toggle-${course.id}`}
              onClick={() => onEnrollCourse(course.id)}
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{pick('Add to My Courses', 'Tambah ke Kursus Saya')}</span>
            </Button>
          )}
        </div>
      </li>
    );
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Manage My Courses"
      data-testid="manage-courses-backdrop"
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/70 px-4 pt-14 sm:pt-20 backdrop-blur-sm"
      onClick={onClose}
    >
      <div className="w-full max-w-2xl" onClick={(event) => event.stopPropagation()}>
        <OverlayShell
          title={pick('Manage My Courses', 'Kelola Kursus Saya')}
          icon={<SlidersHorizontal className="w-3.5 h-3.5 text-ink-secondary" aria-hidden="true" />}
          headerExtra={
            <span className="text-xs font-mono tabular-nums text-ink-muted">
              {enrolledCourses.length} of {activeCourses.length} in My Courses
            </span>
          }
          onClose={onClose}
          closeAriaLabel={pick('Close manage courses', 'Tutup kelola kursus')}
          data-testid="manage-courses-modal"
          className="max-h-[78vh]"
        >
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            <p className="text-xs text-ink-secondary leading-relaxed">
              {pick(
                'Enrolled courses appear on Home, Knowledge Graph, Mastery Observatory, and Study Planner. Removing a course keeps all saved progress.',
                'Kursus terdaftar muncul di Beranda, Peta Pengetahuan, Observatorium, dan Perencana Belajar. Menghapus kursus tetap menyimpan seluruh progres.'
              )}
            </p>

            {enrolledCourses.length > 0 && (
              <section
                aria-labelledby="manage-courses-enrolled-heading"
                data-testid="manage-courses-enrolled-section"
                className="rounded-xl border border-subtle bg-surface-panel overflow-hidden"
              >
                <div className="flex items-center justify-between gap-2 border-b border-subtle px-3.5 py-2">
                  <h3
                    id="manage-courses-enrolled-heading"
                    className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-muted"
                  >
                    {pick('My Courses', 'Kursus Saya')}
                  </h3>
                  <span className="text-[11px] font-mono tabular-nums text-ink-muted">
                    {enrolledCourses.length}
                  </span>
                </div>
                <ul className="divide-y divide-subtle">
                  {enrolledCourses.map((course) => renderCourseRow(course, true))}
                </ul>
              </section>
            )}

            {catalogCourses.length > 0 && (
              <section
                aria-labelledby="manage-courses-catalog-heading"
                data-testid="manage-courses-catalog-section"
                className="rounded-xl border border-subtle bg-surface-panel overflow-hidden"
              >
                <div className="flex items-center justify-between gap-2 border-b border-subtle px-3.5 py-2">
                  <h3
                    id="manage-courses-catalog-heading"
                    className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-muted"
                  >
                    {pick('Course Catalog', 'Katalog Kursus')}
                  </h3>
                  <span className="text-[11px] font-mono tabular-nums text-ink-muted">
                    {catalogCourses.length}
                  </span>
                </div>
                <ul className="divide-y divide-subtle">
                  {catalogCourses.map((course) => renderCourseRow(course, false))}
                </ul>
              </section>
            )}

            <section
              aria-labelledby="manage-courses-labs-heading"
              data-testid="manage-courses-labs-section"
              className="rounded-xl border border-subtle bg-surface-panel overflow-hidden"
            >
              <div className="flex items-center justify-between gap-2 border-b border-subtle px-3.5 py-2">
                <h3
                  id="manage-courses-labs-heading"
                  className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-muted"
                >
                  {pick('Interactive Labs', 'Lab Interaktif')}
                </h3>
              </div>
              <ul className="divide-y divide-subtle">
                <li className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 px-3.5 py-2.5">
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-medium text-ink-primary truncate">
                      Chess Mastery Workbench
                    </div>
                    <div className="text-xs text-ink-muted truncate">
                      Chess.com / Lichess sync · Analytics · Board
                    </div>
                  </div>
                  <Button
                    variant="secondary"
                    size="sm"
                    data-testid="manage-courses-open-chess"
                    onClick={() => {
                      onClose();
                      openUtilityOverlay('chess-workbench');
                    }}
                  >
                    <span>{pick('Open', 'Buka')}</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </Button>
                </li>
              </ul>
            </section>
          </div>
        </OverlayShell>
      </div>
    </div>
  );
});
