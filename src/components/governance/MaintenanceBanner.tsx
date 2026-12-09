import { memo } from 'react';
import { AlertTriangle, Info, Sparkles, Wrench, X } from 'lucide-react';
import type { CourseId } from '../../types/course';
import {
  isAppVersionBelowRecommended,
  type GovernanceRuntimeConfig,
} from '../../utils/governance/governancePolicy';
import {
  WORKBENCH_APP_VERSION,
  type PendingCourseUpdateNotice,
} from '../../utils/governance/releaseManifest';

interface MaintenanceBannerProps {
  config: GovernanceRuntimeConfig;
  isLocalPreview: boolean;
  pendingUpdates: readonly PendingCourseUpdateNotice[];
  onDismissUpdate: (courseId: CourseId) => void;
  onOpenCourse: (courseId: CourseId) => void;
  onOpenReleaseNotes: () => void;
  onSyncPlanner?: () => void;
}

export const MaintenanceBanner = memo(function MaintenanceBanner({
  config,
  isLocalPreview,
  pendingUpdates,
  onDismissUpdate,
  onOpenCourse,
  onOpenReleaseNotes,
  onSyncPlanner,
}: MaintenanceBannerProps) {
  const { maintenanceBanner, featureFlags } = config;
  const showMaintenanceBanner =
    maintenanceBanner.enabled && maintenanceBanner.message.trim().length > 0;
  const needsAppUpgrade = isAppVersionBelowRecommended(
    WORKBENCH_APP_VERSION,
    config.minRecommendedAppVersion
  );
  const topUpdate = !showMaintenanceBanner && !needsAppUpgrade ? pendingUpdates[0] : undefined;

  if (!showMaintenanceBanner && !featureFlags.readOnlyMaintenanceMode && !needsAppUpgrade && !topUpdate) {
    return null;
  }

  if (showMaintenanceBanner || featureFlags.readOnlyMaintenanceMode || needsAppUpgrade) {
    const severity = featureFlags.readOnlyMaintenanceMode
      ? 'maintenance'
      : needsAppUpgrade && !showMaintenanceBanner
        ? 'warning'
        : maintenanceBanner.severity;
    const styles =
      severity === 'maintenance'
        ? 'bg-orange-500/12 border-orange-500/35 text-orange-100'
        : severity === 'warning'
          ? 'bg-amber-500/12 border-amber-500/35 text-amber-100'
          : 'bg-sky-500/12 border-sky-500/35 text-sky-100';

    const Icon =
      severity === 'maintenance'
        ? Wrench
        : severity === 'warning'
          ? AlertTriangle
          : Info;

    const messageText = showMaintenanceBanner
      ? maintenanceBanner.message
      : featureFlags.readOnlyMaintenanceMode
        ? 'Read-only maintenance mode is active. Local progress remains safe; cloud writes are temporarily paused.'
        : `App version v${WORKBENCH_APP_VERSION} is below recommended v${config.minRecommendedAppVersion}. Refresh to load the latest release.`;

    return (
      <div
        role="status"
        data-testid="governance-maintenance-banner"
        className={`shrink-0 border-b px-3 sm:px-5 py-1.5 flex items-center justify-between gap-3 text-xs ${styles}`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <p className="truncate font-medium">{messageText}</p>
          {isLocalPreview && (
            <span className="text-[11px] font-mono uppercase tracking-wider px-1.5 py-0.5 rounded bg-black/30 border border-white/15 shrink-0">
              Local preview
            </span>
          )}
        </div>
        {maintenanceBanner.actionLabel && (
          <button
            type="button"
            onClick={onOpenReleaseNotes}
            className="text-[11px] font-semibold underline underline-offset-2 hover:text-white shrink-0"
          >
            {maintenanceBanner.actionLabel}
          </button>
        )}
      </div>
    );
  }

  if (!topUpdate) return null;

  return (
    <div
      role="status"
      data-testid="learner-course-update-banner"
      className="shrink-0 bg-emerald-500/10 border-b border-emerald-500/25 px-3 sm:px-5 py-1.5 flex items-center justify-between gap-3 text-xs text-emerald-100"
    >
      <div className="flex items-center gap-2 min-w-0">
        <Sparkles className="w-3.5 h-3.5 text-emerald-400 shrink-0" aria-hidden="true" />
        <span className="font-semibold text-emerald-200 shrink-0">{topUpdate.versionTag}</span>
        <p className="truncate text-emerald-100/90">{topUpdate.summary}</p>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        {topUpdate.requiresPlannerSync && onSyncPlanner && (
          <button
            type="button"
            onClick={() => {
              onSyncPlanner();
              onDismissUpdate(topUpdate.courseId);
            }}
            className="px-2 py-0.5 rounded bg-emerald-500/25 hover:bg-emerald-500/35 text-emerald-50 font-medium transition-colors"
          >
            Update Study Plan
          </button>
        )}
        <button
          type="button"
          onClick={() => {
            onOpenCourse(topUpdate.courseId);
            onDismissUpdate(topUpdate.courseId);
          }}
          className="px-2 py-0.5 rounded bg-white/10 hover:bg-white/15 text-white font-medium transition-colors"
        >
          Open Course
        </button>
        <button
          type="button"
          onClick={onOpenReleaseNotes}
          className="hidden sm:inline text-[11px] text-emerald-200/80 hover:text-white underline underline-offset-2"
        >
          What&apos;s new
        </button>
        <button
          type="button"
          aria-label="Dismiss update notice"
          onClick={() => onDismissUpdate(topUpdate.courseId)}
          className="p-0.5 rounded hover:bg-white/10 text-emerald-200/80 hover:text-white"
        >
          <X className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
});
