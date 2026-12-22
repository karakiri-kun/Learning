import { memo, useEffect, useState } from 'react';
import { CloudUpload, Eye, Lock, RotateCcw, ShieldCheck } from 'lucide-react';
import { COURSE_CATALOG } from '../../data/courseCatalog';
import type { CourseId } from '../../types/course';
import {
  cloneDefaultGovernanceConfig,
  type CourseVisibilityStatus,
  type GovernanceRuntimeConfig,
  type MaintenanceSeverity,
} from '../../utils/governance/governancePolicy';

interface GovernanceControlsTabProps {
  activeConfig: GovernanceRuntimeConfig;
  isLocalPreview: boolean;
  isMaintainer: boolean;
  cloudStatus: 'idle' | 'loading' | 'synced' | 'saving' | 'error';
  cloudError: string | null;
  lastMaintenanceMessage: string | null;
  onApplyLocalPreview: (draft: GovernanceRuntimeConfig | null) => void;
  onPublishCloud: (draft: GovernanceRuntimeConfig) => Promise<boolean>;
  onRefreshCloud: () => Promise<void>;
  onSignIn: () => Promise<void>;
}

export const GovernanceControlsTab = memo(function GovernanceControlsTab({
  activeConfig,
  isLocalPreview,
  isMaintainer,
  cloudStatus,
  cloudError,
  lastMaintenanceMessage,
  onApplyLocalPreview,
  onPublishCloud,
  onRefreshCloud,
  onSignIn,
}: GovernanceControlsTabProps) {
  const [draft, setDraft] = useState<GovernanceRuntimeConfig>(activeConfig);

  useEffect(() => {
    setDraft(activeConfig);
  }, [activeConfig]);

  const setBannerField = <K extends keyof GovernanceRuntimeConfig['maintenanceBanner']>(
    key: K,
    value: GovernanceRuntimeConfig['maintenanceBanner'][K]
  ) => {
    setDraft((prev) => ({
      ...prev,
      maintenanceBanner: {
        ...prev.maintenanceBanner,
        [key]: value,
      },
    }));
  };

  const setFlagField = (
    key: keyof GovernanceRuntimeConfig['featureFlags'],
    value: boolean
  ) => {
    setDraft((prev) => ({
      ...prev,
      featureFlags: {
        ...prev.featureFlags,
        [key]: value,
      },
    }));
  };

  const setCourseVisibility = (courseId: CourseId, status: CourseVisibilityStatus) => {
    setDraft((prev) => {
      const nextOverrides = { ...prev.courseOverrides };
      if (status === 'active') {
        delete nextOverrides[courseId];
      } else {
        nextOverrides[courseId] = {
          ...(nextOverrides[courseId] ?? {}),
          status,
        };
      }
      return {
        ...prev,
        courseOverrides: nextOverrides,
      };
    });
  };

  return (
    <div className="space-y-4" data-testid="governance-controls-tab">
      {/* Auth & Cloud Authority Banner */}
      <div className="p-3 rounded-lg bg-surface-panel border border-subtle flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          {isMaintainer ? (
            <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
          ) : (
            <Lock className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />
          )}
          <div className="text-xs min-w-0">
            <p className="font-semibold text-ink-primary">
              {isMaintainer
                ? 'Maintainer Write Access Verified'
                : 'Read-Only Local Preview Mode'}
            </p>
            <p className="text-ink-muted">
              {isMaintainer
                ? `Cloud writes publish directly to Firestore /governance/runtime.`
                : `Cloud publishing requires signing in with a verified maintainer account. You can still test local previews safely.`}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {!isMaintainer && (
            <button
              type="button"
              onClick={() => void onSignIn()}
              className="px-2.5 py-1.5 rounded-md bg-surface-overlay hover:bg-surface-interactive border border-strong text-xs font-medium text-white transition-colors"
            >
              Sign in as Maintainer
            </button>
          )}
          <button
            type="button"
            onClick={() => void onRefreshCloud()}
            disabled={cloudStatus === 'loading' || cloudStatus === 'saving'}
            className="px-2.5 py-1.5 rounded-md bg-surface-overlay hover:bg-surface-interactive border border-strong text-xs font-medium text-ink-secondary transition-colors disabled:opacity-50"
          >
            {cloudStatus === 'loading' ? 'Refreshing…' : 'Reload Cloud'}
          </button>
        </div>
      </div>

      {cloudError && (
        <div className="px-3 py-2 rounded-md bg-rose-500/12 border border-rose-500/30 text-xs text-rose-200">
          {cloudError}
        </div>
      )}
      {lastMaintenanceMessage && (
        <div className="px-3 py-2 rounded-md bg-emerald-500/10 border border-emerald-500/25 text-xs text-emerald-200">
          {lastMaintenanceMessage}
        </div>
      )}

      {/* Maintenance Banner Editor */}
      <section className="p-3.5 rounded-lg bg-surface-panel border border-subtle space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h4 className="text-xs font-semibold text-ink-primary">Global Maintenance Banner</h4>
            <p className="text-[11px] text-[var(--text-muted)]">
              Displays a slim announcement or maintenance notice below the top navigation bar.
            </p>
          </div>
          <label className="inline-flex items-center gap-2 text-xs text-ink-primary cursor-pointer">
            <input
              type="checkbox"
              data-testid="governance-banner-enabled-toggle"
              checked={draft.maintenanceBanner.enabled}
              onChange={(e) => setBannerField('enabled', e.target.checked)}
              className="accent-[var(--course-accent)] w-3.5 h-3.5"
            />
            <span>Enabled</span>
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
          <div>
            <label className="block text-[11px] text-ink-muted mb-1" htmlFor="gov-banner-severity">
              Severity
            </label>
            <select
              id="gov-banner-severity"
              value={draft.maintenanceBanner.severity}
              onChange={(e) => setBannerField('severity', e.target.value as MaintenanceSeverity)}
              className="w-full px-2.5 py-1.5 rounded bg-surface-canvas border border-strong text-xs text-ink-primary"
            >
              <option value="info">Info</option>
              <option value="warning">Warning</option>
              <option value="maintenance">Maintenance</option>
            </select>
          </div>

          <div className="sm:col-span-3">
            <label className="block text-[11px] text-ink-muted mb-1" htmlFor="gov-banner-message">
              Message (max 280 chars)
            </label>
            <input
              id="gov-banner-message"
              data-testid="governance-banner-message-input"
              type="text"
              maxLength={280}
              placeholder="e.g. Scheduled syllabus update tonight at 22:00 UTC — local progress stays safe."
              value={draft.maintenanceBanner.message}
              onChange={(e) => setBannerField('message', e.target.value)}
              className="w-full px-2.5 py-1.5 rounded bg-surface-canvas border border-strong text-xs text-ink-primary placeholder:text-ink-muted"
            />
          </div>
        </div>
      </section>

      {/* Runtime Feature Flags */}
      <section className="p-3.5 rounded-lg bg-surface-panel border border-subtle space-y-2.5">
        <h4 className="text-xs font-semibold text-ink-primary">Operational Feature Flags</h4>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {[
            {
              key: 'aiCoachEnabled' as const,
              label: 'AI Coach & Mentor',
              desc: 'Allow live AI tutoring and error explanations.',
            },
            {
              key: 'customBankAuthoringEnabled' as const,
              label: 'Custom Bank Authoring (Maintainers)',
              desc: 'Allow signed-in maintainers to add or edit custom problems.',
            },
            {
              key: 'cloudSyncEnabled' as const,
              label: 'Cloud Sync',
              desc: 'Enable Firestore state synchronization.',
            },
            {
              key: 'readOnlyMaintenanceMode' as const,
              label: 'Read-Only Maintenance Mode',
              desc: 'Pause cloud mutations while preserving local study.',
            },
          ].map((item) => (
            <label
              key={item.key}
              className="p-2.5 rounded-md bg-surface-canvas border border-subtle flex items-start justify-between gap-2 cursor-pointer"
            >
              <div>
                <p className="text-xs font-medium text-ink-primary">{item.label}</p>
                <p className="text-[11px] text-[var(--text-muted)]">{item.desc}</p>
              </div>
              <input
                type="checkbox"
                checked={draft.featureFlags[item.key]}
                onChange={(e) => setFlagField(item.key, e.target.checked)}
                className="accent-[var(--course-accent)] mt-0.5 w-3.5 h-3.5 shrink-0"
              />
            </label>
          ))}
        </div>
      </section>

      {/* Course Lifecycle Visibility */}
      <section className="p-3.5 rounded-lg bg-surface-panel border border-subtle space-y-2">
        <h4 className="text-xs font-semibold text-ink-primary">Course Lifecycle Visibility</h4>
        <div className="space-y-1.5">
          {COURSE_CATALOG.map((course) => {
            const currentStatus = draft.courseOverrides[course.id]?.status ?? 'active';
            return (
              <div
                key={course.id}
                className="px-2.5 py-2 rounded bg-surface-canvas border border-subtle flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-xs font-medium text-ink-primary truncate">{course.title}</p>
                  <p className="text-[11px] font-mono text-[var(--text-muted)]">{course.courseCode}</p>
                </div>
                <select
                  aria-label={`Lifecycle status for ${course.title}`}
                  value={currentStatus}
                  onChange={(e) =>
                    setCourseVisibility(course.id, e.target.value as CourseVisibilityStatus)
                  }
                  className="px-2 py-1 rounded bg-surface-elevated border border-strong text-xs text-ink-primary"
                >
                  <option value="active">Active</option>
                  <option value="maintenance">Maintenance</option>
                  {course.id !== 'rust' && <option value="hidden">Hidden</option>}
                </select>
              </div>
            );
          })}
        </div>
      </section>

      {/* Action Footer */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <div className="flex items-center gap-2">
          <button
            type="button"
            data-testid="governance-apply-preview-btn"
            onClick={() => onApplyLocalPreview(draft)}
            className="px-3 py-1.5 rounded-md bg-surface-overlay hover:bg-surface-interactive border border-strong text-xs font-medium text-ink-primary flex items-center gap-1.5 transition-colors"
          >
            <Eye className="w-3.5 h-3.5" aria-hidden="true" />
            Apply Local Preview
          </button>
          {isLocalPreview && (
            <button
              type="button"
              data-testid="governance-clear-preview-btn"
              onClick={() => onApplyLocalPreview(null)}
              className="px-2.5 py-1.5 rounded-md bg-transparent hover:bg-white/5 border border-strong text-xs text-ink-secondary transition-colors"
            >
              Clear Preview
            </button>
          )}
          <button
            type="button"
            onClick={() => setDraft(cloneDefaultGovernanceConfig())}
            className="px-2.5 py-1.5 rounded-md bg-transparent hover:bg-white/5 text-xs text-[var(--text-muted)] hover:text-white flex items-center gap-1 transition-colors"
          >
            <RotateCcw className="w-3 h-3" aria-hidden="true" />
            Reset Defaults
          </button>
        </div>

        <button
          type="button"
          data-testid="governance-publish-cloud-btn"
          disabled={!isMaintainer || cloudStatus === 'saving'}
          onClick={() => void onPublishCloud(draft)}
          className="px-3.5 py-1.5 rounded-md bg-[var(--course-accent)] hover:brightness-110 text-xs font-semibold text-white flex items-center gap-1.5 transition-colors disabled:opacity-45 disabled:cursor-not-allowed"
        >
          <CloudUpload className="w-3.5 h-3.5" aria-hidden="true" />
          {cloudStatus === 'saving' ? 'Publishing…' : 'Publish to Cloud'}
        </button>
      </div>
    </div>
  );
});
