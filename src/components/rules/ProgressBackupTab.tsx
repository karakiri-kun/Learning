import { lazy, Suspense, useEffect, useState, type ChangeEvent } from 'react';
import { ChevronDown, ChevronRight, Copy, Download, FileText, History, Layers, MessageSquare, Plane, Sparkles, Trash2, Upload } from 'lucide-react';
import type { WorkbenchProgressBackup } from '../../utils/progressBackup.ts';

const OfflineCoursePacksPanel = lazy(() => import('./OfflineCoursePacksPanel.tsx'));
const TimeTravelSnapshotsPanel = lazy(() => import('./TimeTravelSnapshotsPanel.tsx'));
const DiscordIntegrationPanel = lazy(() => import('../social/DiscordIntegrationPanel.tsx'));

interface ProgressBackupTabProps {
  progressSummary: {
    completedLessons: number;
    totalLessons: number;
    completedTasks: number;
    totalTasks: number;
    savedQuirks: number;
  };
  plannerSummary?: {
    isConfigured: boolean;
    dailyMinutes: number;
    scheduledBlocks: number;
    totalFocusedMinutes: number;
  };
  progressJsonText: string;
  setProgressJsonText: (value: string) => void;
  confirmResetProgress: boolean;
  setConfirmResetProgress: (value: boolean) => void;
  onDownloadProgressBackup: () => void;
  onExportAnkiTsv?: () => void;
  onExportObsidianMd?: () => void;
  onCopyProgressBackup: () => void;
  onProgressFileUpload: (e: ChangeEvent<HTMLInputElement>) => void;
  onApplyPastedProgress: () => void;
  onConfirmedResetProgress: () => void;
  onExportProgress?: () => WorkbenchProgressBackup | Promise<WorkbenchProgressBackup>;
  onRestoreBackupJson?: (rawJson: string) => void | Promise<void>;
  snapshotRefreshToken?: number;
  onOpenWhatsNew?: () => void;
}

export function ProgressBackupTab({
  progressSummary,
  plannerSummary,
  progressJsonText,
  setProgressJsonText,
  confirmResetProgress,
  setConfirmResetProgress,
  onDownloadProgressBackup,
  onExportAnkiTsv,
  onExportObsidianMd,
  onCopyProgressBackup,
  onProgressFileUpload,
  onApplyPastedProgress,
  onConfirmedResetProgress,
  onExportProgress,
  onRestoreBackupJson,
  snapshotRefreshToken = 0,
  onOpenWhatsNew,
}: ProgressBackupTabProps) {
  const [offlinePacksOpen, setOfflinePacksOpen] = useState(false);
  const [restorePointsOpen, setRestorePointsOpen] = useState(false);
  const [discordOpen, setDiscordOpen] = useState(false);

  useEffect(() => {
    if (!onExportProgress) return;
    let cancelled = false;
    void import('../../utils/storage/restorePointDb.ts')
      .then((mod) => (cancelled ? null : mod.maybeCaptureDailyRestorePoint(onExportProgress)))
      .catch(() => { /* best-effort daily snapshot */ });
    return () => {
      cancelled = true;
    };
  }, [onExportProgress]);

  return (
    <div className="space-y-4">
      {/* Progress Summary */}
      <div className="p-4 rounded-md bg-surface-canvas border border-subtle space-y-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div>
            <h3 className="text-xs font-semibold text-ink-primary">
              Progress Backup
            </h3>
            <p className="text-xs text-ink-muted mt-0.5">
              Save a backup file of your completed lessons, study schedule, and notes, or restore one on another device.
            </p>
          </div>
          {onOpenWhatsNew && (
            <button
              type="button"
              onClick={onOpenWhatsNew}
              className="px-2.5 py-1 text-[11px] font-mono font-medium text-[var(--course-accent)] bg-[var(--course-accent)]/10 hover:bg-[var(--course-accent)]/20 border border-[var(--course-accent)]/35 rounded-[4px] flex items-center gap-1.5 whitespace-nowrap"
            >
              <Sparkles className="w-3 h-3" aria-hidden="true" />
              <span>What&apos;s New</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
          <div className="p-2.5 rounded bg-surface-panel border border-subtle">
            <div className="font-mono text-sm font-semibold text-ink-primary tabular-nums">
              {progressSummary.completedLessons}/{progressSummary.totalLessons}
            </div>
            <div className="text-[11px] text-ink-muted mt-0.5">Lessons Done</div>
          </div>
          <div className="p-2.5 rounded bg-surface-panel border border-subtle">
            <div className="font-mono text-sm font-semibold text-ink-primary tabular-nums">
              {progressSummary.completedTasks}/{progressSummary.totalTasks}
            </div>
            <div className="text-[11px] text-ink-muted mt-0.5">Guided Steps</div>
          </div>
          <div className="p-2.5 rounded bg-surface-panel border border-subtle">
            <div className="font-mono text-sm font-semibold text-ink-primary tabular-nums">
              {progressSummary.savedQuirks}
            </div>
            <div className="text-[11px] text-ink-muted mt-0.5">Saved Q&amp;As</div>
          </div>
          <div className="p-2.5 rounded bg-surface-panel border border-subtle">
            <div className="font-mono text-sm font-semibold text-ink-primary tabular-nums">
              {plannerSummary?.isConfigured
                ? `${plannerSummary.dailyMinutes}m/day`
                : 'Unscheduled'}
            </div>
            <div className="text-[11px] text-ink-muted mt-0.5">
              {plannerSummary?.isConfigured
                ? `${plannerSummary.totalFocusedMinutes}m logged`
                : 'Study Planner'}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap pt-1">
          <button
            type="button"
            onClick={onDownloadProgressBackup}
            className="px-3 py-1.5 text-xs font-medium text-ink-primary bg-surface-overlay hover:bg-surface-interactive border border-strong rounded-[4px] flex items-center gap-1.5 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Export Progress JSON</span>
          </button>

          {onExportAnkiTsv && (
            <button
              type="button"
              data-testid="export-anki-tsv-btn"
              onClick={onExportAnkiTsv}
              className="px-3 py-1.5 text-xs font-medium text-ink-primary bg-surface-overlay hover:bg-surface-interactive border border-strong rounded-[4px] flex items-center gap-1.5 whitespace-nowrap"
            >
              <Layers className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Export Anki (.tsv)</span>
            </button>
          )}

          {onExportObsidianMd && (
            <button
              type="button"
              data-testid="export-obsidian-md-btn"
              onClick={onExportObsidianMd}
              className="px-3 py-1.5 text-xs font-medium text-ink-primary bg-surface-overlay hover:bg-surface-interactive border border-strong rounded-[4px] flex items-center gap-1.5 whitespace-nowrap"
            >
              <FileText className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Export Markdown (.md)</span>
            </button>
          )}

          <button
            type="button"
            onClick={onCopyProgressBackup}
            className="px-3 py-1.5 text-xs font-medium text-ink-primary bg-surface-overlay hover:bg-surface-interactive border border-strong rounded-[4px] flex items-center gap-1.5 whitespace-nowrap"
          >
            <Copy className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Copy Backup JSON</span>
          </button>

          <label className="px-3 py-1.5 text-xs font-medium text-ink-primary bg-surface-overlay hover:bg-surface-interactive border border-strong rounded-[4px] flex items-center gap-1.5 whitespace-nowrap cursor-pointer">
            <Upload className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Import Backup File</span>
            <input
              type="file"
              accept="application/json,.json"
              onChange={onProgressFileUpload}
              className="sr-only"
            />
          </label>
        </div>
      </div>

      {/* Collapsible Time-Travel Restore Points & Backup Diff Inspector (lazy-loaded) */}
      {onExportProgress && onRestoreBackupJson && (
        <div className="rounded-md bg-surface-canvas border border-subtle overflow-hidden">
          <button
            type="button"
            data-testid="toggle-time-travel-snapshots-btn"
            aria-expanded={restorePointsOpen}
            onClick={() => setRestorePointsOpen((prev) => !prev)}
            className="w-full px-4 py-3 flex items-center justify-between gap-2 text-left hover:bg-surface-panel/60 transition-colors"
          >
            <div className="flex items-center gap-2 min-w-0">
              <History className="w-3.5 h-3.5 text-[var(--course-accent)] shrink-0" aria-hidden="true" />
              <div className="min-w-0">
                <div className="text-xs font-semibold text-ink-primary">
                  Time-Travel Restore Points &amp; Diff Inspector
                </div>
                <div className="text-[11px] text-ink-muted truncate">
                  Inspect automatic daily, pre-import, and pre-reset snapshots and roll back in one click.
                </div>
              </div>
            </div>
            {restorePointsOpen ? (
              <ChevronDown className="w-4 h-4 text-ink-muted shrink-0" aria-hidden="true" />
            ) : (
              <ChevronRight className="w-4 h-4 text-ink-muted shrink-0" aria-hidden="true" />
            )}
          </button>

          {restorePointsOpen && (
            <div className="px-4 pb-4 pt-1 border-t border-subtle">
              <Suspense
                fallback={
                  <div className="py-3 text-xs text-ink-muted">Loading restore points…</div>
                }
              >
                <TimeTravelSnapshotsPanel
                  onExportProgress={onExportProgress}
                  onRestoreBackupJson={onRestoreBackupJson}
                  refreshToken={snapshotRefreshToken}
                />
              </Suspense>
            </div>
          )}
        </div>
      )}

      {/* Collapsible Airplane Mode Offline Course Packs (lazy-loaded) */}
      <div className="rounded-md bg-surface-canvas border border-subtle overflow-hidden">
        <button
          type="button"
          data-testid="toggle-offline-course-packs-btn"
          aria-expanded={offlinePacksOpen}
          onClick={() => setOfflinePacksOpen((prev) => !prev)}
          className="w-full px-4 py-3 flex items-center justify-between gap-2 text-left hover:bg-surface-panel/60 transition-colors"
        >
          <div className="flex items-center gap-2 min-w-0">
            <Plane className="w-3.5 h-3.5 text-[var(--course-accent)] shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <div className="text-xs font-semibold text-ink-primary">
                Airplane Mode — Offline Course Packs
              </div>
              <div className="text-[11px] text-ink-muted truncate">
                Pre-download courses, visualizers, and KaTeX fonts into Cache Storage for 100% offline study.
              </div>
            </div>
          </div>
          {offlinePacksOpen ? (
            <ChevronDown className="w-4 h-4 text-ink-muted shrink-0" aria-hidden="true" />
          ) : (
            <ChevronRight className="w-4 h-4 text-ink-muted shrink-0" aria-hidden="true" />
          )}
        </button>

        {offlinePacksOpen && (
          <div className="px-4 pb-4 pt-1 border-t border-subtle">
            <Suspense
              fallback={
                <div className="py-3 text-xs text-ink-muted">Loading offline course packs…</div>
              }
            >
              <OfflineCoursePacksPanel />
            </Suspense>
          </div>
        )}
      </div>

      {/* Collapsible Discord Study Check-Ins & Study VC (lazy-loaded) */}
      <div className="rounded-md bg-surface-canvas border border-subtle overflow-hidden">
        <button
          type="button"
          data-testid="toggle-discord-integration-btn"
          aria-expanded={discordOpen}
          onClick={() => setDiscordOpen((prev) => !prev)}
          className="w-full px-4 py-3 flex items-center justify-between gap-2 text-left hover:bg-surface-panel/60 transition-colors"
        >
          <div className="flex items-center gap-2 min-w-0">
            <MessageSquare className="w-3.5 h-3.5 text-indigo-400 shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <div className="text-xs font-semibold text-ink-primary">
                Discord Study Check-Ins &amp; Study VC
              </div>
              <div className="text-[11px] text-ink-muted truncate">
                Share progress embeds via an opt-in Discord webhook and quick-launch your Study VC.
              </div>
            </div>
          </div>
          {discordOpen ? (
            <ChevronDown className="w-4 h-4 text-ink-muted shrink-0" aria-hidden="true" />
          ) : (
            <ChevronRight className="w-4 h-4 text-ink-muted shrink-0" aria-hidden="true" />
          )}
        </button>

        {discordOpen && (
          <div className="px-4 pb-4 pt-1 border-t border-subtle">
            <Suspense
              fallback={
                <div className="py-3 text-xs text-ink-muted">Loading Discord integration…</div>
              }
            >
              <DiscordIntegrationPanel
                compact
                progressSnapshot={{
                  completedLessons: progressSummary.completedLessons,
                  totalLessons: progressSummary.totalLessons,
                  completedTasks: progressSummary.completedTasks,
                  totalTasks: progressSummary.totalTasks,
                  totalFocusedMinutes: plannerSummary?.totalFocusedMinutes,
                }}
              />
            </Suspense>
          </div>
        )}
      </div>

      {/* Paste Progress JSON */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <label
            htmlFor="progress-backup-textarea"
            className="text-xs font-medium text-ink-secondary"
          >
            Restore from pasted backup JSON
          </label>
          <button
            type="button"
            onClick={onApplyPastedProgress}
            className="px-3 py-1 text-xs font-medium text-white bg-[var(--course-accent)] hover:brightness-110 rounded-[4px] transition-colors"
          >
            Restore Backup
          </button>
        </div>
        <textarea
          id="progress-backup-textarea"
          rows={5}
          value={progressJsonText}
          onChange={(e) => setProgressJsonText(e.target.value)}
          placeholder='Paste exported "rust-workbench-progress.v2" or "v1" JSON here...'
          spellCheck={false}
          className="w-full rounded-md bg-surface-canvas border border-subtle p-3 text-xs font-mono leading-relaxed text-ink-primary focus:outline-none focus:border-[var(--course-accent)]"
        />
      </div>

      {/* 2-Step Reset All Progress (iframe-safe, never uses window.confirm) */}
      <div className="p-3.5 rounded-md bg-red-500/5 border border-red-500/25 flex items-center justify-between gap-3 flex-wrap">
        <div className="text-xs">
          <div className="font-semibold text-red-300">Reset All Local Progress</div>
          <div className="text-ink-muted mt-0.5">
            Clears completed lessons, guided steps, custom code edits, Q&amp;A history, and Study
            Planner schedule &amp; logs.
          </div>
        </div>

        {confirmResetProgress ? (
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setConfirmResetProgress(false)}
              className="px-3 py-1.5 text-xs font-medium text-ink-secondary hover:text-white bg-surface-elevated hover:bg-surface-interactive border border-strong rounded-[4px]"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={onConfirmedResetProgress}
              className="px-3 py-1.5 text-xs font-semibold text-white bg-red-600 hover:bg-red-500 rounded-[4px] flex items-center gap-1.5"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Confirm Reset</span>
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmResetProgress(true)}
            className="px-3 py-1.5 text-xs font-medium text-red-300 hover:text-white bg-red-500/10 hover:bg-red-600/80 border border-red-500/35 rounded-[4px] transition-colors flex items-center gap-1.5 shrink-0"
          >
            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Reset All Progress</span>
          </button>
        )}
      </div>
    </div>
  );
}
