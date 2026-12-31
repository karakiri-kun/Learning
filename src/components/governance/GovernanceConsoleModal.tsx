import { memo } from 'react';
import { Activity, BookOpenCheck, Shield, Sliders, X } from 'lucide-react';
import { COURSE_CATALOG } from '../../data/courseSummaryCatalog';
import { useModalFocusTrap } from '../../hooks/useModalFocusTrap';
import { handleTablistKeyDown } from '../../utils/tablistKeyboard';
import type { GovernanceConsoleTab } from '../../hooks/useGovernanceRuntime';
import type { CourseId } from '../../types/course';
import type { GovernanceRuntimeConfig } from '../../utils/governance/governancePolicy';
import {
  COURSE_RELEASE_MANIFEST,
  RELEASE_CHANGELOG,
  WORKBENCH_APP_VERSION,
  WORKBENCH_RELEASE_DATE,
  WORKBENCH_SCHEMA_VERSION,
  type PendingCourseUpdateNotice,
} from '../../utils/governance/releaseManifest';
import type { GovernanceHealthReport } from '../../utils/governance/runtimeIntegrityAudit';
import { ModalDialog } from '../ui/ModalDialog';
import { GovernanceControlsTab } from './GovernanceControlsTab';
import { GovernanceHealthTab } from './GovernanceHealthTab';

interface GovernanceConsoleModalProps {
  isOpen: boolean;
  activeTab: GovernanceConsoleTab;
  onTabChange: (tab: GovernanceConsoleTab) => void;
  onClose: () => void;
  config: GovernanceRuntimeConfig;
  isLocalPreview: boolean;
  isMaintainer: boolean;
  canInspectGovernance: boolean;
  cloudStatus: 'idle' | 'loading' | 'synced' | 'saving' | 'error';
  cloudError: string | null;
  lastMaintenanceMessage: string | null;
  pendingUpdates: readonly PendingCourseUpdateNotice[];
  healthReport: GovernanceHealthReport | null;
  onAcknowledgeAllUpdates: () => void;
  onOpenCourse: (courseId: CourseId) => void;
  onRerunAudit: () => void;
  onClearCaches: () => void;
  onExportBundle: () => void;
  onApplyLocalPreview: (draft: GovernanceRuntimeConfig | null) => void;
  onPublishCloud: (draft: GovernanceRuntimeConfig) => Promise<boolean>;
  onRefreshCloud: () => Promise<void>;
  onSignIn: () => Promise<void>;
}

export const GovernanceConsoleModal = memo(function GovernanceConsoleModal({
  isOpen,
  activeTab,
  onTabChange,
  onClose,
  config,
  isLocalPreview,
  isMaintainer,
  canInspectGovernance,
  cloudStatus,
  cloudError,
  lastMaintenanceMessage,
  pendingUpdates,
  healthReport,
  onAcknowledgeAllUpdates,
  onOpenCourse,
  onRerunAudit,
  onClearCaches,
  onExportBundle,
  onApplyLocalPreview,
  onPublishCloud,
  onRefreshCloud,
  onSignIn,
}: GovernanceConsoleModalProps) {
  const modalRef = useModalFocusTrap<HTMLDivElement>(
    isOpen,
    onClose,
    '[data-testid="governance-console-close"]'
  );

  if (!isOpen) return null;

  const tabs: { id: GovernanceConsoleTab; label: string; icon: typeof BookOpenCheck }[] = [
    { id: 'releases', label: 'Releases & Updates', icon: BookOpenCheck },
    ...(canInspectGovernance
      ? [
          { id: 'health' as const, label: 'Live Health Audit', icon: Activity },
          { id: 'controls' as const, label: 'Runtime Controls', icon: Sliders },
        ]
      : []),
  ];

  const resolvedTab = tabs.some((t) => t.id === activeTab) ? activeTab : 'releases';

  return (
    <ModalDialog
      isOpen={isOpen}
      ariaLabel="Workbench Releases and Governance Console"
      testId="governance-console-modal"
      backdropClassName="z-50 flex items-center justify-center bg-black/70 backdrop-blur-[2px] p-3 sm:p-6"
      bare
      onClose={onClose}
    >
      <div
        ref={modalRef}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl max-h-[88vh] flex flex-col rounded-xl bg-surface-panel border border-subtle shadow-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="px-4 sm:px-5 py-3.5 border-b border-subtle flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <Shield
              className="w-4 h-4 shrink-0"
              style={{ color: 'var(--course-accent)' }}
              aria-hidden="true"
            />
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-ink-primary truncate">
                {canInspectGovernance
                  ? 'Workbench Governance & Maintenance'
                  : "What's New in Mastery Workbench"}
              </h2>
              <p className="text-xs font-mono text-ink-muted">
                App v{WORKBENCH_APP_VERSION} · Schema v{WORKBENCH_SCHEMA_VERSION} · Released{' '}
                {WORKBENCH_RELEASE_DATE}
              </p>
            </div>
          </div>
          <button
            type="button"
            data-testid="governance-console-close"
            onClick={onClose}
            aria-label="Close console"
            className="min-h-9 min-w-9 p-2 inline-flex items-center justify-center rounded-md text-ink-muted hover:text-white hover:bg-white/[0.06] transition-colors"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Tab Bar */}
        <div
          role="tablist"
          aria-label="Governance sections"
          onKeyDown={(e) =>
            handleTablistKeyDown(
              e,
              tabs.map((t) => t.id),
              resolvedTab,
              onTabChange
            )
          }
          className="px-4 sm:px-5 pt-2 border-b border-subtle flex items-center gap-1 overflow-x-auto"
        >
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = resolvedTab === tab.id;
            return (
              <button
                key={tab.id}
                id={`governance-tab-${tab.id}`}
                type="button"
                role="tab"
                tabIndex={active ? 0 : -1}
                aria-selected={active}
                aria-controls={`governance-panel-${tab.id}`}
                data-testid={`governance-tab-${tab.id}`}
                onClick={() => onTabChange(tab.id)}
                style={active ? { borderColor: 'var(--course-accent)' } : undefined}
                className={`min-h-9 px-3 py-2 text-xs font-medium border-b-2 whitespace-nowrap flex items-center gap-1.5 transition-colors ${
                  active
                    ? 'text-white'
                    : 'border-transparent text-ink-muted hover:text-ink-secondary'
                }`}
              >
                <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div
          id={`governance-panel-${resolvedTab}`}
          role="tabpanel"
          aria-labelledby={`governance-tab-${resolvedTab}`}
          className="flex-1 overflow-y-auto p-4 sm:p-5"
        >
          {resolvedTab === 'releases' && (
            <div className="space-y-5" data-testid="governance-releases-tab">
              {pendingUpdates.length > 0 && (
                <div className="p-3.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs font-semibold text-emerald-200">
                      Pending Course Content Updates ({pendingUpdates.length})
                    </h3>
                    <button
                      type="button"
                      onClick={onAcknowledgeAllUpdates}
                      className="text-[11px] font-medium text-emerald-200 underline underline-offset-2 hover:text-white"
                    >
                      Mark all seen
                    </button>
                  </div>
                  {pendingUpdates.map((upd) => (
                    <div
                      key={upd.id}
                      className="p-2.5 rounded bg-surface-canvas border border-emerald-500/20 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-white">{upd.title}</p>
                        <p className="text-[11px] text-ink-muted mt-0.5">{upd.summary}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          onOpenCourse(upd.courseId);
                          onClose();
                        }}
                        className="px-2.5 py-1 rounded bg-emerald-500/20 hover:bg-emerald-500/30 text-xs font-medium text-emerald-100 shrink-0"
                      >
                        Open
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {/* Per-course Release Manifest */}
              <div>
                <h3 className="text-xs font-semibold text-ink-secondary mb-2">
                  Course Curriculum Revisions
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {COURSE_CATALOG.filter((c) => c.labMode !== 'coming-soon').map((course) => {
                    const spec = COURSE_RELEASE_MANIFEST[course.id];
                    return (
                      <div
                        key={course.id}
                        className="p-3 rounded-lg bg-surface-panel border border-subtle space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-white truncate">
                            {course.shortTitle}
                          </span>
                          <span className="text-[11px] font-mono text-ink-muted shrink-0">
                            {spec.versionTag}
                          </span>
                        </div>
                        <p className="text-[11px] font-mono text-ink-muted">
                          {spec.unitCount} units · {spec.curatedItemCount} curated items
                        </p>
                        <p className="text-[11px] text-ink-secondary leading-relaxed">
                          {spec.summary}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Changelog */}
              <div>
                <h3 className="text-xs font-semibold text-ink-secondary mb-2">Release History</h3>
                <div className="space-y-2.5">
                  {RELEASE_CHANGELOG.map((entry) => (
                    <div
                      key={entry.version}
                      className="p-3.5 rounded-lg bg-surface-panel border border-subtle"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-mono font-semibold text-[var(--course-accent)]">
                            v{entry.version}
                          </span>
                          <span className="text-xs font-semibold text-ink-primary">
                            {entry.title}
                          </span>
                        </div>
                        <span className="text-[11px] font-mono text-ink-muted">{entry.date}</span>
                      </div>
                      <ul className="mt-2 space-y-1 pl-4 list-disc text-xs text-ink-secondary">
                        {entry.changes.map((line) => (
                          <li key={line}>{line}</li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {resolvedTab === 'health' && canInspectGovernance && (
            <GovernanceHealthTab
              report={healthReport}
              lastMaintenanceMessage={lastMaintenanceMessage}
              onRerunAudit={onRerunAudit}
              onClearCaches={onClearCaches}
              onExportBundle={onExportBundle}
            />
          )}

          {resolvedTab === 'controls' && canInspectGovernance && (
            <GovernanceControlsTab
              activeConfig={config}
              isLocalPreview={isLocalPreview}
              isMaintainer={isMaintainer}
              cloudStatus={cloudStatus}
              cloudError={cloudError}
              lastMaintenanceMessage={lastMaintenanceMessage}
              onApplyLocalPreview={onApplyLocalPreview}
              onPublishCloud={onPublishCloud}
              onRefreshCloud={onRefreshCloud}
              onSignIn={onSignIn}
            />
          )}
        </div>
      </div>
    </ModalDialog>
  );
});
