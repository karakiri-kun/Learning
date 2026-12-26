import { useCallback, useEffect, useState } from 'react';
import { Camera, History, Loader2, RotateCcw, Trash2 } from 'lucide-react';
import type { WorkbenchProgressBackup } from '../../utils/progressBackup.ts';
import {
  captureRestorePoint,
  computeRestorePointDiff,
  deleteRestorePoint,
  getRestorePoint,
  listRestorePoints,
  MAX_RESTORE_POINTS,
  summarizeBackupPayload,
  type RestorePointMeta,
  type RestorePointReason,
  type RestorePointSummary,
} from '../../utils/storage/restorePointDb.ts';

export interface TimeTravelSnapshotsPanelProps {
  onExportProgress: () => WorkbenchProgressBackup | Promise<WorkbenchProgressBackup>;
  onRestoreBackupJson: (rawJson: string) => void | Promise<void>;
  refreshToken?: number;
}

const REASON_BADGE: Record<RestorePointReason, { label: string; className: string }> = {
  'auto-daily': { label: 'Auto-Daily', className: 'bg-sky-500/15 text-sky-300 border-sky-500/30' },
  'pre-import': { label: 'Pre-Import', className: 'bg-amber-500/15 text-amber-300 border-amber-500/30' },
  'pre-reset': { label: 'Pre-Reset', className: 'bg-red-500/15 text-red-300 border-red-500/30' },
  manual: { label: 'Manual', className: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30' },
};

function formatSnapshotTime(ts: number): string {
  try {
    return new Date(ts).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  } catch {
    return new Date(ts).toISOString();
  }
}

export function TimeTravelSnapshotsPanel({
  onExportProgress,
  onRestoreBackupJson,
  refreshToken = 0,
}: TimeTravelSnapshotsPanelProps) {
  const [points, setPoints] = useState<RestorePointMeta[]>([]);
  const [currentSummary, setCurrentSummary] = useState<RestorePointSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [confirmRestoreId, setConfirmRestoreId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    const [listed, currentPayload] = await Promise.all([listRestorePoints(), Promise.resolve(onExportProgress())]);
    setPoints(listed);
    setCurrentSummary(summarizeBackupPayload(currentPayload));
    setLoading(false);
  }, [onExportProgress]);

  useEffect(() => {
    let cancelled = false;
    void Promise.all([listRestorePoints(), Promise.resolve(onExportProgress())])
      .then(([listed, payload]) => {
        if (cancelled) return;
        setPoints(listed);
        setCurrentSummary(summarizeBackupPayload(payload));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [onExportProgress, refreshToken]);

  const handleCaptureManual = async () => {
    if (busy) return;
    setBusy(true);
    setFeedback(null);
    try {
      await captureRestorePoint('manual', await onExportProgress());
      await refresh();
      setFeedback('Manual restore point saved to IndexedDB ring buffer.');
    } catch {
      setFeedback('Could not capture restore point.');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmRestore = async (id: string) => {
    if (busy) return;
    setBusy(true);
    setFeedback(null);
    try {
      const record = await getRestorePoint(id);
      if (!record) {
        setFeedback('Restore point could not be loaded.');
        return;
      }
      await onRestoreBackupJson(record.payloadJson);
      setConfirmRestoreId(null);
      await refresh();
      setFeedback('Snapshot restored (previous state saved as Pre-Import).');
    } catch {
      setFeedback('Restore failed — your current progress was left untouched.');
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (busy) return;
    setBusy(true);
    setFeedback(null);
    try {
      await deleteRestorePoint(id);
      if (confirmRestoreId === id) setConfirmRestoreId(null);
      await refresh();
      setFeedback('Restore point deleted.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3" data-testid="time-travel-snapshots-panel">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2 text-xs text-ink-secondary">
          <History className="w-3.5 h-3.5 text-[var(--course-accent)]" aria-hidden="true" />
          <span className="font-mono tabular-nums">{points.length}/{MAX_RESTORE_POINTS} snapshots stored</span>
        </div>

        <button
          type="button"
          data-testid="create-restore-point-btn"
          disabled={busy}
          onClick={handleCaptureManual}
          className="px-3 py-1.5 text-xs font-medium text-white bg-[var(--course-accent)] hover:brightness-110 disabled:opacity-50 rounded-[4px] flex items-center gap-1.5 whitespace-nowrap transition-colors"
        >
          {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" /> : <Camera className="w-3.5 h-3.5" aria-hidden="true" />}
          <span>Create Snapshot Now</span>
        </button>
      </div>

      {feedback && (
        <div className="text-[11px] text-ink-secondary px-2.5 py-1.5 rounded bg-surface-panel border border-subtle">
          {feedback}
        </div>
      )}

      {loading ? (
        <div className="flex items-center gap-2 py-3 text-xs text-ink-muted">
          <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
          <span>Loading local restore points…</span>
        </div>
      ) : points.length === 0 ? (
        <div className="p-3 rounded bg-surface-panel border border-subtle text-xs text-ink-muted">
          No restore points yet. Snapshots are captured automatically once per day, before any backup import or progress reset, or whenever you click &ldquo;Create Snapshot Now&rdquo;.
        </div>
      ) : (
        <div className="space-y-2">
          {points.map((point) => {
            const badge = REASON_BADGE[point.reason];
            const diffs = currentSummary ? computeRestorePointDiff(point.summary, currentSummary) : [];
            const isConfirming = confirmRestoreId === point.id;

            return (
              <div
                key={point.id}
                data-testid={`restore-point-row-${point.id}`}
                className="p-2.5 rounded bg-surface-panel border border-subtle flex items-start justify-between gap-3 flex-wrap"
              >
                <div className="min-w-0 space-y-1.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-mono font-medium text-ink-primary tabular-nums">{formatSnapshotTime(point.createdAt)}</span>
                    <span className={`px-1.5 py-0.5 rounded text-[11px] font-mono border ${badge.className}`}>{badge.label}</span>
                  </div>
                  <div className="text-[11px] text-ink-muted font-mono tabular-nums">
                    {point.summary.rustLessons} lessons · {point.summary.mathItems} math · {point.summary.fsrsCards} cards · {point.summary.exams} exams
                  </div>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {diffs.length === 0 ? (
                      <span className="px-1.5 py-0.5 rounded text-[11px] font-mono bg-surface-canvas text-ink-muted border border-subtle">Matches current progress</span>
                    ) : (
                      diffs.map((d) => (
                        <span
                          key={d.key}
                          className={`px-1.5 py-0.5 rounded text-[11px] font-mono border ${
                            d.delta > 0 ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30' : 'bg-amber-500/10 text-amber-300 border-amber-500/30'
                          }`}
                        >
                          {d.label}
                        </span>
                      ))
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {isConfirming ? (
                    <>
                      <button type="button" disabled={busy} onClick={() => setConfirmRestoreId(null)} className="px-2 py-1 text-[11px] font-medium text-ink-secondary bg-surface-canvas hover:bg-surface-interactive border border-subtle rounded-[4px]">
                        Cancel
                      </button>
                      <button type="button" disabled={busy} onClick={() => handleConfirmRestore(point.id)} className="px-2 py-1 text-[11px] font-semibold text-white bg-[var(--course-accent)] hover:brightness-110 rounded-[4px] flex items-center gap-1">
                        <RotateCcw className="w-3 h-3" aria-hidden="true" />
                        <span>Confirm</span>
                      </button>
                    </>
                  ) : (
                    <button type="button" disabled={busy} onClick={() => setConfirmRestoreId(point.id)} className="px-2.5 py-1 text-[11px] font-medium text-ink-primary bg-surface-overlay hover:bg-surface-interactive border border-strong rounded-[4px] flex items-center gap-1">
                      <RotateCcw className="w-3 h-3" aria-hidden="true" />
                      <span>Restore</span>
                    </button>
                  )}

                  <button type="button" disabled={busy} aria-label="Delete restore point" onClick={() => handleDelete(point.id)} className="p-1.5 text-ink-muted hover:text-red-300 bg-surface-canvas hover:bg-red-500/10 border border-subtle hover:border-red-500/30 rounded-[4px]">
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default TimeTravelSnapshotsPanel;
