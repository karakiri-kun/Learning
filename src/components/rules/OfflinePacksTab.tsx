import { lazy, Suspense } from 'react';
import { Plane } from 'lucide-react';

const OfflineCoursePacksPanel = lazy(() => import('./OfflineCoursePacksPanel.tsx'));

export function OfflinePacksTab() {
  return (
    <div data-testid="offline-packs-tab" className="space-y-4">
      <div className="p-4 rounded-md bg-surface-canvas border border-subtle space-y-3">
        <div className="flex items-start gap-2.5">
          <Plane className="w-4 h-4 text-[var(--course-accent)] shrink-0 mt-0.5" aria-hidden="true" />
          <div className="min-w-0">
            <h3 className="text-xs font-semibold text-ink-primary">
              Airplane Mode — Offline Course Packs
            </h3>
            <p className="text-xs text-ink-muted mt-0.5">
              Pre-download courses, visualizers, and KaTeX fonts into Cache Storage for 100% offline study.
            </p>
          </div>
        </div>

        <div className="pt-1 border-t border-subtle">
          <Suspense
            fallback={
              <div className="py-3 text-xs text-ink-muted">Loading offline course packs…</div>
            }
          >
            <OfflineCoursePacksPanel />
          </Suspense>
        </div>
      </div>
    </div>
  );
}
