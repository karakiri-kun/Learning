import { memo, useEffect, useMemo, useState } from 'react';
import {
  CalendarCheck2,
  CheckCircle2,
  ExternalLink,
  Loader2,
  LogOut,
  Trash2,
  X,
} from 'lucide-react';
import {
  buildGoogleCalendarSyncPreview,
  GOOGLE_CALENDAR_WEB_URL,
  type GoogleCalendarSyncProgress,
  type GoogleCalendarUserSummary,
} from '../../utils/googleCalendarSync';
import { formatMinutesAsDuration } from '../../utils/studyPlannerEngine';
import type { GoogleCalendarSyncMeta } from '../../hooks/useStudyPlanner';
import type { ScheduledStudyBlock } from '../../types/workbench';

interface GoogleCalendarSyncCardProps {
  blocks: ScheduledStudyBlock[];
  user: GoogleCalendarUserSummary | null;
  isConnected: boolean;
  isBusy: boolean;
  error: string | null;
  lastSync: GoogleCalendarSyncMeta | null;
  syncProgress: GoogleCalendarSyncProgress | null;
  onConnect: () => Promise<boolean>;
  onDisconnect: () => Promise<void>;
  onSync: () => Promise<unknown>;
  onRemoveSynced: () => Promise<unknown>;
}

type ConfirmAction = 'sync' | 'remove' | null;

function formatProgressLabel(progress: GoogleCalendarSyncProgress | null): string {
  if (!progress) return 'Working…';
  if (progress.phase === 'checking') return 'Verifying session…';
  if (progress.phase === 'listing') return 'Checking calendar…';
  if (progress.total > 0) return `Syncing ${progress.done}/${progress.total}…`;
  return 'Up to date…';
}

export const GoogleCalendarSyncCard = memo(function GoogleCalendarSyncCard({
  blocks,
  user,
  isConnected,
  isBusy,
  error,
  lastSync,
  syncProgress,
  onConnect,
  onDisconnect,
  onSync,
  onRemoveSynced,
}: GoogleCalendarSyncCardProps) {
  const [confirmAction, setConfirmAction] = useState<ConfirmAction>(null);

  const preview = useMemo(() => buildGoogleCalendarSyncPreview(blocks), [blocks]);

  useEffect(() => {
    if (!confirmAction) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isBusy) {
        event.preventDefault();
        setConfirmAction(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [confirmAction, isBusy]);

  const handleConfirmProceed = async () => {
    const action = confirmAction;
    if (!action) return;
    if (action === 'sync') {
      await onSync();
    } else if (action === 'remove') {
      await onRemoveSynced();
    }
    setConfirmAction(null);
  };

  return (
    <>
      <section
        data-testid="google-calendar-sync-card"
        className="p-3.5 rounded-md bg-[#181B22] border border-[#2B303C] space-y-2.5"
      >
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div className="space-y-0.5 min-w-0">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#F3F4F6]">
              <CalendarCheck2 className="w-4 h-4 text-[#E05A2B] shrink-0" aria-hidden="true" />
              <span>Google Calendar Direct Sync</span>
            </div>
            <p className="text-[11.5px] text-[#9CA3AF] leading-relaxed">
              {isConnected
                ? `Connected as ${user?.email ?? user?.displayName ?? 'Google Account'}. Push ${preview.pendingCount} pending study blocks with 10m & 1m popup reminders (unchanged events are skipped).`
                : preview.pendingCount > 0
                  ? `Sign in once to push your ${preview.pendingCount}-block schedule directly to Google Calendar with automatic reminders.`
                  : 'Curate or enable Autopilot above, then sign in with Google to push study blocks and reminders directly to your calendar.'}
            </p>
          </div>

          {!isConnected ? (
            <button
              type="button"
              data-testid="google-signin-calendar-btn"
              disabled={isBusy}
              onClick={() => void onConnect()}
              className="gsi-material-button inline-flex items-center gap-2.5 px-3.5 py-2 rounded-[4px] bg-white hover:bg-[#F3F4F6] text-[#1F1F1F] text-xs font-medium border border-[#DADCE0] shadow-xs transition-colors whitespace-nowrap shrink-0 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-[#E05A2B]"
            >
              {isBusy ? (
                <Loader2 className="w-4 h-4 animate-spin text-[#4285F4]" aria-hidden="true" />
              ) : (
                <svg
                  version="1.1"
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 48 48"
                  className="w-4 h-4 shrink-0"
                  aria-hidden="true"
                >
                  <path
                    fill="#EA4335"
                    d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                  />
                  <path
                    fill="#4285F4"
                    d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                  />
                  <path
                    fill="#34A853"
                    d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                  />
                  <path fill="none" d="M0 0h48v48H0z" />
                </svg>
              )}
              <span>Sign in with Google</span>
            </button>
          ) : (
            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                data-testid="google-sync-plan-btn"
                disabled={isBusy || preview.pendingCount === 0}
                onClick={() => setConfirmAction('sync')}
                className="tactile-primary px-3 py-1.5 text-xs font-semibold text-white bg-[#E05A2B] hover:bg-[#EB6A3D] disabled:opacity-45 rounded-[4px] flex items-center gap-1.5 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#F38C63]"
              >
                {isBusy ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <CalendarCheck2 className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span>{isBusy ? formatProgressLabel(syncProgress) : `Sync ${preview.pendingCount} Blocks`}</span>
              </button>

              <button
                type="button"
                data-testid="google-remove-synced-btn"
                disabled={isBusy}
                onClick={() => setConfirmAction('remove')}
                title="Remove only Rust Mastery events created by this workbench"
                className="px-2.5 py-1.5 text-xs font-medium text-[#B4BAC6] hover:text-rose-300 bg-[#222630] hover:bg-rose-500/10 border border-[#323640] hover:border-rose-500/35 rounded-[4px] flex items-center gap-1 whitespace-nowrap shrink-0"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Clear Synced</span>
              </button>

              <button
                type="button"
                data-testid="google-signout-btn"
                disabled={isBusy}
                onClick={() => void onDisconnect()}
                aria-label="Sign out of Google Calendar"
                className="p-1.5 text-[#8B92A0] hover:text-white bg-[#222630] border border-[#323640] rounded-[4px]"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>

        {lastSync && (
          <div className="flex items-center justify-between gap-2 flex-wrap pt-2 border-t border-[#262A34] text-[11.5px] text-emerald-300">
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>
                Last sync: {lastSync.totalActive} active ({lastSync.created} added,{' '}
                {lastSync.updated} updated, {lastSync.skipped} unchanged, {lastSync.deleted}{' '}
                removed)
              </span>
            </span>
            <a
              href={GOOGLE_CALENDAR_WEB_URL}
              target="_blank"
              rel="noreferrer"
              className="text-xs text-[#E05A2B] hover:text-[#F07347] flex items-center gap-1 whitespace-nowrap"
            >
              <span>Open Google Calendar</span>
              <ExternalLink className="w-3 h-3" aria-hidden="true" />
            </a>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="px-2.5 py-2 rounded-[4px] bg-rose-500/10 border border-rose-500/35 text-[11.5px] text-rose-200"
          >
            {error}
          </div>
        )}
      </section>

      {/* Mandatory Explicit Confirmation Modal before modifying user's Google Calendar */}
      {confirmAction && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="gcal-confirm-title"
          data-testid="google-calendar-confirm-modal"
          className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
        >
          <div className="w-full max-w-md rounded-md bg-[#16181D] border border-[#323746] shadow-2xl p-5 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <h3 id="gcal-confirm-title" className="text-sm font-semibold text-[#F5F7FA]">
                  {confirmAction === 'sync'
                    ? `Sync ${preview.pendingCount} Study Blocks to Google Calendar?`
                    : 'Remove Synced Rust Mastery Events?'}
                </h3>
                <p className="text-xs text-[#B4BAC6] leading-relaxed">
                  {confirmAction === 'sync'
                    ? `This will sync ${preview.pendingCount} study events (${formatMinutesAsDuration(preview.totalMinutes)} total${preview.firstDate && preview.lastDate ? `, ${preview.firstDate} to ${preview.lastDate}` : ''}) on ${user?.email ?? 'your primary Google Calendar'}, each with 10-minute and 1-minute popup reminders. Unchanged events are skipped automatically, obsolete workbench events are cleaned up, and your personal events are never touched.`
                    : `This will permanently delete all calendar events tagged by Rust Beginner Workbench from ${user?.email ?? 'your primary Google Calendar'}. Your other calendar events will remain untouched.`}
                </p>
              </div>
              <button
                type="button"
                disabled={isBusy}
                onClick={() => setConfirmAction(null)}
                aria-label="Cancel calendar operation"
                className="text-[#8B92A0] hover:text-white p-1 rounded"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={isBusy}
                onClick={() => setConfirmAction(null)}
                className="px-3 py-1.5 text-xs font-medium text-[#C4C9D4] hover:text-white bg-[#222630] border border-[#323640] rounded-[4px]"
              >
                Cancel
              </button>
              <button
                type="button"
                data-testid="google-calendar-confirm-proceed-btn"
                disabled={isBusy}
                onClick={() => void handleConfirmProceed()}
                className={`px-3.5 py-1.5 text-xs font-semibold rounded-[4px] flex items-center gap-1.5 whitespace-nowrap ${
                  confirmAction === 'remove'
                    ? 'text-rose-100 bg-rose-600 hover:bg-rose-500'
                    : 'tactile-primary text-white bg-[#E05A2B] hover:bg-[#EB6A3D]'
                }`}
              >
                {isBusy && <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />}
                <span>
                  {isBusy
                    ? formatProgressLabel(syncProgress)
                    : confirmAction === 'sync'
                      ? 'Confirm & Sync Calendar'
                      : 'Confirm & Remove Events'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
});
