import type { ChangeEvent } from 'react';
import { Copy, Download, Trash2, Upload } from 'lucide-react';

interface ProgressBackupTabProps {
  progressSummary: {
    completedLessons: number;
    totalLessons: number;
    completedTasks: number;
    totalTasks: number;
    savedQuirks: number;
  };
  progressJsonText: string;
  setProgressJsonText: (value: string) => void;
  confirmResetProgress: boolean;
  setConfirmResetProgress: (value: boolean) => void;
  onDownloadProgressBackup: () => void;
  onCopyProgressBackup: () => void;
  onProgressFileUpload: (e: ChangeEvent<HTMLInputElement>) => void;
  onApplyPastedProgress: () => void;
  onConfirmedResetProgress: () => void;
}

export function ProgressBackupTab({
  progressSummary,
  progressJsonText,
  setProgressJsonText,
  confirmResetProgress,
  setConfirmResetProgress,
  onDownloadProgressBackup,
  onCopyProgressBackup,
  onProgressFileUpload,
  onApplyPastedProgress,
  onConfirmedResetProgress,
}: ProgressBackupTabProps) {
  return (
    <div className="space-y-4">
      {/* Progress Summary */}
      <div className="p-4 rounded-md bg-[#111214] border border-[#252932] space-y-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div>
            <h3 className="text-xs font-semibold text-[#F3F4F6]">
              Local Workbench Progress Backup
            </h3>
            <p className="text-xs text-[#9CA3AF] mt-0.5">
              Export your completed lessons, guided steps, code buffers, and saved Q&amp;As
              to move across devices or browsers.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="p-2.5 rounded bg-[#16181D] border border-[#24272E]">
            <div className="font-mono text-sm font-semibold text-[#F3F4F6] tabular-nums">
              {progressSummary.completedLessons}/{progressSummary.totalLessons}
            </div>
            <div className="text-[11px] text-[#9CA3AF] mt-0.5">Lessons Done</div>
          </div>
          <div className="p-2.5 rounded bg-[#16181D] border border-[#24272E]">
            <div className="font-mono text-sm font-semibold text-[#F3F4F6] tabular-nums">
              {progressSummary.completedTasks}/{progressSummary.totalTasks}
            </div>
            <div className="text-[11px] text-[#9CA3AF] mt-0.5">Guided Steps</div>
          </div>
          <div className="p-2.5 rounded bg-[#16181D] border border-[#24272E]">
            <div className="font-mono text-sm font-semibold text-[#F3F4F6] tabular-nums">
              {progressSummary.savedQuirks}
            </div>
            <div className="text-[11px] text-[#9CA3AF] mt-0.5">Saved Q&amp;As</div>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap pt-1">
          <button
            type="button"
            onClick={onDownloadProgressBackup}
            className="px-3 py-1.5 text-xs font-medium text-[#ECEEF2] bg-[#222630] hover:bg-[#2C313E] border border-[#323745] rounded-[4px] flex items-center gap-1.5 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Export Progress JSON</span>
          </button>

          <button
            type="button"
            onClick={onCopyProgressBackup}
            className="px-3 py-1.5 text-xs font-medium text-[#ECEEF2] bg-[#222630] hover:bg-[#2C313E] border border-[#323745] rounded-[4px] flex items-center gap-1.5 whitespace-nowrap"
          >
            <Copy className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Copy Backup JSON</span>
          </button>

          <label className="px-3 py-1.5 text-xs font-medium text-[#ECEEF2] bg-[#222630] hover:bg-[#2C313E] border border-[#323745] rounded-[4px] flex items-center gap-1.5 whitespace-nowrap cursor-pointer">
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

      {/* Paste Progress JSON */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <label
            htmlFor="progress-backup-textarea"
            className="text-xs font-medium text-[#D8DCE4]"
          >
            Restore from pasted backup JSON
          </label>
          <button
            type="button"
            onClick={onApplyPastedProgress}
            className="px-3 py-1 text-xs font-medium text-white bg-[#E05A2B] hover:bg-[#EB6A3D] rounded-[4px] transition-colors"
          >
            Restore Backup
          </button>
        </div>
        <textarea
          id="progress-backup-textarea"
          rows={5}
          value={progressJsonText}
          onChange={(e) => setProgressJsonText(e.target.value)}
          placeholder='Paste exported "rust-workbench-progress.v1" JSON here...'
          spellCheck={false}
          className="w-full rounded-md bg-[#111214] border border-[#2A2E38] p-3 text-xs font-mono leading-relaxed text-[#E2E6EE] focus:outline-none focus:border-[#E05A2B]"
        />
      </div>

      {/* 2-Step Reset All Progress (iframe-safe, never uses window.confirm) */}
      <div className="p-3.5 rounded-md bg-red-500/5 border border-red-500/25 flex items-center justify-between gap-3 flex-wrap">
        <div className="text-xs">
          <div className="font-semibold text-red-300">Reset All Local Progress</div>
          <div className="text-[#9CA3AF] mt-0.5">
            Clears completed lessons, guided step checkmarks, custom code edits, and Q&amp;A
            history.
          </div>
        </div>

        {confirmResetProgress ? (
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setConfirmResetProgress(false)}
              className="px-3 py-1.5 text-xs font-medium text-[#C4C9D4] hover:text-white bg-[#1E2128] hover:bg-[#272B34] border border-[#2E333E] rounded-[4px]"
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
