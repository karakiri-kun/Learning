import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, CloudOff, Download, HardDrive, Loader2, Plane, Trash2 } from 'lucide-react';
import { COURSE_CATALOG } from '../../data/courseSummaryCatalog.ts';
import type { CourseId } from '../../types/course.ts';
import {
  downloadAllOfflinePacks,
  downloadCourseOfflinePack,
  evictCourseOfflinePack,
  fetchOfflineManifest,
  formatPackBytes,
  inspectCachedCoursePacks,
  type OfflineCourseManifest,
  type OfflineDownloadProgress,
  type OfflinePacksInspectionResult,
} from '../../utils/offline/offlineCoursePacks.ts';

export function OfflineCoursePacksPanel() {
  const [manifest, setManifest] = useState<OfflineCourseManifest | null>(null);
  const [inspection, setInspection] = useState<OfflinePacksInspectionResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTarget, setActiveTarget] = useState<CourseId | 'all' | null>(null);
  const [progress, setProgress] = useState<OfflineDownloadProgress | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const refreshInspection = useCallback(async (loaded: OfflineCourseManifest) => {
    setInspection(await inspectCachedCoursePacks(loaded));
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      const loaded = await fetchOfflineManifest();
      if (cancelled) return;
      setManifest(loaded);
      if (loaded) {
        const next = await inspectCachedCoursePacks(loaded);
        if (!cancelled) setInspection(next);
      }
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleDownloadCourse = async (courseId: CourseId) => {
    if (!manifest || activeTarget) return;
    setActiveTarget(courseId);
    setStatusMessage(null);
    setProgress({ completed: 0, total: 1, currentUrl: '', courseId });
    const res = await downloadCourseOfflinePack(manifest, courseId, setProgress);
    await refreshInspection(manifest);
    setActiveTarget(null);
    setProgress(null);
    setStatusMessage(
      res.failed.length > 0
        ? `Downloaded ${res.downloaded} files (${res.failed.length} failed — check connection).`
        : `Course ready for Airplane Mode (${res.downloaded} fetched, ${res.skipped} cached).`
    );
  };

  const handleDownloadAll = async () => {
    if (!manifest || activeTarget) return;
    setActiveTarget('all');
    setStatusMessage(null);
    setProgress({ completed: 0, total: 1, currentUrl: '' });
    const res = await downloadAllOfflinePacks(manifest, setProgress);
    await refreshInspection(manifest);
    setActiveTarget(null);
    setProgress(null);
    setStatusMessage(
      res.failed.length > 0
        ? `Cached ${res.downloaded} assets with ${res.failed.length} failed — retry when online.`
        : `All 8 courses ready for Airplane Mode (${res.downloaded} fetched, ${res.skipped} cached).`
    );
  };

  const handleEvictCourse = async (courseId: CourseId) => {
    if (!manifest || activeTarget) return;
    setStatusMessage(null);
    const removed = await evictCourseOfflinePack(manifest, courseId);
    await refreshInspection(manifest);
    setStatusMessage(
      removed > 0
        ? `Removed ${removed} course-specific offline files (core app shell preserved).`
        : 'No course-specific cached files to remove.'
    );
  };

  if (loading) {
    return (
      <div className="flex items-center gap-2 py-4 text-xs text-ink-muted">
        <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
        <span>Inspecting offline course packs…</span>
      </div>
    );
  }

  if (!manifest || !inspection) {
    return (
      <div className="p-3 rounded bg-surface-panel border border-subtle text-xs text-ink-muted flex items-start gap-2.5">
        <CloudOff className="w-4 h-4 shrink-0 mt-0.5 text-ink-muted" aria-hidden="true" />
        <div>
          <div className="font-medium text-ink-secondary">Offline Course Packs Unavailable</div>
          <p className="mt-0.5 leading-relaxed">
            Production builds emit <code className="font-mono text-[11px]">/offline-manifest.json</code>{' '}
            for Airplane Mode downloads. Build or open the deployed PWA to download course packs.
          </p>
        </div>
      </div>
    );
  }

  const allCached = COURSE_CATALOG.every((c) => inspection.courses[c.id]?.status === 'cached');
  const totalPackBytes =
    manifest.sharedAssets.totalBytes +
    COURSE_CATALOG.reduce((sum, c) => sum + (manifest.courses[c.id]?.totalBytes ?? 0), 0);
  const progressPct =
    progress && progress.total > 0 ? Math.min(100, Math.round((progress.completed / progress.total) * 100)) : 0;

  return (
    <div className="space-y-3" data-testid="offline-course-packs-panel">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2 text-xs text-ink-secondary">
          <HardDrive className="w-3.5 h-3.5 text-[var(--course-accent)]" aria-hidden="true" />
          <span className="font-mono tabular-nums">{formatPackBytes(inspection.totalCachedBytes)} cached</span>
          <span className="text-ink-muted">
            · Core math &amp; KaTeX: {formatPackBytes(manifest.sharedAssets.totalBytes)}
            {inspection.sharedReady ? ' (cached)' : ''}
          </span>
        </div>

        <button
          type="button"
          data-testid="download-all-offline-packs-btn"
          disabled={Boolean(activeTarget) || allCached}
          onClick={handleDownloadAll}
          className="px-3 py-1.5 text-xs font-medium text-white bg-[var(--course-accent)] hover:brightness-110 disabled:opacity-50 disabled:cursor-not-allowed rounded-[4px] flex items-center gap-1.5 whitespace-nowrap transition-colors"
        >
          {activeTarget === 'all' ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
          ) : (
            <Plane className="w-3.5 h-3.5" aria-hidden="true" />
          )}
          <span>{allCached ? 'All Courses Offline ✓' : `Download All Courses (${formatPackBytes(totalPackBytes)})`}</span>
        </button>
      </div>

      {activeTarget && progress && (
        <div className="space-y-1.5 p-2.5 rounded bg-surface-panel border border-subtle">
          <div className="flex items-center justify-between text-[11px] font-mono text-ink-secondary">
            <span>{activeTarget === 'all' ? 'Downloading all courses…' : `Downloading ${activeTarget}…`}</span>
            <span className="tabular-nums">{progress.completed}/{progress.total} ({progressPct}%)</span>
          </div>
          <div className="h-1.5 w-full rounded-full bg-surface-canvas overflow-hidden">
            <div className="h-full bg-[var(--course-accent)] transition-all duration-150" style={{ width: `${progressPct}%` }} />
          </div>
        </div>
      )}

      {statusMessage && (
        <div className="text-[11px] text-ink-secondary px-2.5 py-1.5 rounded bg-surface-panel border border-subtle">
          {statusMessage}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {COURSE_CATALOG.map((course) => {
          const info = inspection.courses[course.id];
          const isCached = info?.status === 'cached';
          const isPartial = info?.status === 'partial';

          return (
            <div
              key={course.id}
              data-testid={`offline-pack-row-${course.id}`}
              className="p-2.5 rounded bg-surface-panel border border-subtle flex items-center justify-between gap-2"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: course.accentColor }} aria-hidden="true" />
                  <span className="text-xs font-medium text-ink-primary truncate">{course.shortTitle}</span>
                  <span className="text-[11px] font-mono text-ink-muted tabular-nums shrink-0">
                    {formatPackBytes(info?.packBytes ?? 0)}
                  </span>
                </div>
                <div className="mt-1 flex items-center gap-1.5">
                  {isCached ? (
                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[11px] font-mono font-medium bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                      <CheckCircle2 className="w-2.5 h-2.5" aria-hidden="true" />
                      <span>Available Offline ✓</span>
                    </span>
                  ) : isPartial ? (
                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[11px] font-mono font-medium bg-amber-500/15 text-amber-300 border border-amber-500/30">
                      <span>Partial</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[11px] font-mono font-medium bg-surface-canvas text-ink-muted border border-subtle">
                      <span>Online Only</span>
                    </span>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                {isCached ? (
                  <button
                    type="button"
                    disabled={Boolean(activeTarget)}
                    onClick={() => handleEvictCourse(course.id)}
                    className="px-2 py-1 text-[11px] font-medium text-ink-secondary hover:text-red-300 bg-surface-canvas hover:bg-red-500/10 border border-subtle hover:border-red-500/30 rounded-[4px] flex items-center gap-1 disabled:opacity-50"
                  >
                    <Trash2 className="w-3 h-3" aria-hidden="true" />
                    <span>Remove</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={Boolean(activeTarget)}
                    onClick={() => handleDownloadCourse(course.id)}
                    className="px-2 py-1 text-[11px] font-medium text-ink-primary bg-surface-overlay hover:bg-surface-interactive border border-strong rounded-[4px] flex items-center gap-1 disabled:opacity-50"
                  >
                    {activeTarget === course.id ? (
                      <Loader2 className="w-3 h-3 animate-spin" aria-hidden="true" />
                    ) : (
                      <Download className="w-3 h-3" aria-hidden="true" />
                    )}
                    <span>Download</span>
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default OfflineCoursePacksPanel;
