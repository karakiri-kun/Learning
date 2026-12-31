import { lazy, memo, Suspense } from 'react';
import { CalendarClock, X } from 'lucide-react';
import { loadCourseModuleCatalog } from '../../data/courseModuleCatalogLoader';
import { useCourseHubState } from '../../context/courseHubContext';
import { useLanguage } from '../../hooks/useLanguage';
import { useModalFocusTrap } from '../../hooks/useModalFocusTrap';
import { getLocalizedCourseText } from '../../utils/i18n';
import { ModalDialog } from '../ui/ModalDialog';
import { DrawerSkeleton } from '../ui/WorkspaceSkeleton';

const StudyPlannerView = lazy(() =>
  Promise.all([import('./StudyPlannerView'), loadCourseModuleCatalog()]).then(([m]) => ({
    default: m.StudyPlannerView,
  }))
);

/**
 * Centralized App-Layer Study Planner Drawer.
 * Mounts at the root shell so Daily Study Plan, Calendar Sync, Focus Timer, and Exports
 * work identically across every course without living inside a course-specific pane.
 */
export const AppPlannerDrawer = memo(function AppPlannerDrawer() {
  const { isPlannerDrawerOpen, closePlannerDrawer, activeCourse } = useCourseHubState();
  const { lang, pick } = useLanguage();
  const localizedCourse = getLocalizedCourseText(activeCourse, lang);
  const drawerRef = useModalFocusTrap<HTMLElement>(
    isPlannerDrawerOpen,
    closePlannerDrawer,
    '[data-testid="close-app-planner-drawer-btn"]'
  );

  return (
    <ModalDialog
      isOpen={isPlannerDrawerOpen}
      role="presentation"
      testId="app-planner-drawer-backdrop"
      backdropClassName="z-50 flex justify-end bg-black/60 backdrop-blur-[1px]"
      bare
      dismissOnEscape={false}
      onClose={closePlannerDrawer}
    >
      <aside
        ref={drawerRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={pick('Study Plan and Focus Timer', 'Rencana Belajar dan Timer Fokus')}
        data-testid="app-planner-drawer"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl h-full bg-surface-panel border-l border-white/[0.08] shadow-2xl flex flex-col overflow-hidden"
      >
        <div className="h-11 px-5 border-b border-white/[0.07] bg-surface-panel flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <CalendarClock
              className="w-4 h-4 shrink-0"
              style={{ color: 'var(--course-accent)' }}
              aria-hidden="true"
            />
            <span className="text-sm font-semibold text-ink-primary truncate">
              {pick('Study Plan & Focus Timer', 'Rencana Belajar & Timer Fokus')}
            </span>
            <span aria-hidden="true" className="text-ink-muted">
              ·
            </span>
            <span className="text-xs font-mono text-ink-muted truncate">
              {localizedCourse.shortTitle}
            </span>
          </div>
          <button
            type="button"
            data-testid="close-app-planner-drawer-btn"
            onClick={closePlannerDrawer}
            aria-label={pick('Close Study Plan', 'Tutup Rencana Belajar')}
            className="min-h-9 min-w-9 p-2 inline-flex items-center justify-center rounded-md text-ink-muted hover:text-white hover:bg-white/[0.06] transition-colors"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto px-5 sm:px-6 py-3 @container">
          <Suspense fallback={<DrawerSkeleton />}>
            <StudyPlannerView inDrawer />
          </Suspense>
        </div>
      </aside>
    </ModalDialog>
  );
});
