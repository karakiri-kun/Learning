import { memo } from 'react';
import { Compass, ShieldAlert, SlidersHorizontal } from 'lucide-react';

interface TopBarProps {
  totalLessons: number;
  completedCount: number;
  pendingUpgradeCount?: number;
  onOpenUpgradeChecklist?: () => void;
  isMentorOpen: boolean;
  onToggleMentor: () => void;
  onOpenRulesModal: () => void;
  onPrefetchRulesModal?: () => void;
}

export const TopBar = memo(function TopBar({
  totalLessons,
  completedCount,
  pendingUpgradeCount = 0,
  onOpenUpgradeChecklist,
  isMentorOpen,
  onToggleMentor,
  onOpenRulesModal,
  onPrefetchRulesModal,
}: TopBarProps) {
  return (
    <header className="h-12 shrink-0 bg-[#15171B] border-b border-[#2A2D34] px-3 sm:px-4 lg:px-5 flex items-center justify-between gap-3 overflow-hidden">
      {/* Brand Title */}
      <div className="flex items-center gap-2 whitespace-nowrap shrink-0">
        <span
          aria-hidden="true"
          className="w-2.5 h-2.5 rounded-[2px] bg-[#E05A2B] inline-block shrink-0"
        />
        <span className="font-[var(--font-display)] text-[14px] sm:text-[15px] font-semibold tracking-tight text-[#F3F4F6]">
          Rust <span className="hidden sm:inline">Beginner </span>Workbench
        </span>
      </div>

      {/* Right Utility Zone: Progress Readout + Pending v3 Re-verify + AI Mentor + Rules Action */}
      <div className="flex items-center gap-2.5 sm:gap-3 shrink-0 min-w-0">
        <span
          className="hidden sm:inline text-xs text-[#8B92A0] whitespace-nowrap shrink-0 font-mono tabular-nums"
          aria-label={`Progress: ${completedCount} of ${totalLessons} lessons completed`}
        >
          {completedCount}/{totalLessons} completed
        </span>

        {pendingUpgradeCount > 0 && onOpenUpgradeChecklist && (
          <button
            type="button"
            data-testid="topbar-upgrade-indicator"
            onClick={onOpenUpgradeChecklist}
            title="View pending curriculum v3 updates requiring rustc verification"
            aria-label={`${pendingUpgradeCount} curriculum v3 updates require rustc verification`}
            className="px-2 py-1 text-[11px] font-mono font-semibold text-amber-300 bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 rounded-[4px] whitespace-nowrap shrink-0 flex items-center gap-1 transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#E05A2B]"
          >
            <ShieldAlert className="w-3 h-3 shrink-0" aria-hidden="true" />
            <span>
              {pendingUpgradeCount} v3 {pendingUpgradeCount === 1 ? 'update' : 'updates'}
            </span>
          </button>
        )}

        <button
          type="button"
          onClick={onToggleMentor}
          aria-expanded={isMentorOpen}
          aria-label={isMentorOpen ? 'Close AI Mentor' : 'Open AI Mentor'}
          title={
            isMentorOpen
              ? 'Close AI Mastery Mentor (Ctrl+Shift+M)'
              : 'Open AI Mastery Mentor (Ctrl+Shift+M)'
          }
          className={`tactile-surface px-2.5 sm:px-3.5 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 flex items-center gap-1.5 border transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#E05A2B] ${
            isMentorOpen
              ? 'bg-[#282221] text-white border-[#E05A2B]/70'
              : 'bg-[#20232A] hover:bg-[#2A2E38] text-[#ECEEF2] border-[#323640]'
          }`}
        >
          <Compass className="w-3.5 h-3.5 text-[#E05A2B]" aria-hidden="true" />
          <span>AI Mentor</span>
        </button>

        <button
          type="button"
          onClick={onOpenRulesModal}
          onPointerEnter={() => onPrefetchRulesModal?.()}
          onFocus={() => onPrefetchRulesModal?.()}
          aria-label="Edit Curriculum Rules"
          className="tactile-surface px-2.5 sm:px-3.5 py-1.5 text-xs font-medium text-[#ECEEF2] bg-[#20232A] hover:bg-[#2A2E38] border border-[#323640] rounded-md whitespace-nowrap shrink-0 flex items-center gap-1.5 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#E05A2B]"
        >
          <SlidersHorizontal className="w-3.5 h-3.5 text-[#E05A2B]" aria-hidden="true" />
          <span className="sm:hidden">Rules</span>
          <span className="hidden sm:inline">Edit Curriculum Rules</span>
        </button>
      </div>
    </header>
  );
});


