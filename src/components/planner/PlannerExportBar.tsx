import { Download, FileJson, FileText } from 'lucide-react';
import { GoogleCalendarSyncCard } from './GoogleCalendarSyncCard';

interface PlannerExportBarProps {
  hasBlocks: boolean;
  onExportIcs: () => void;
  onExportMarkdown: () => void;
  onExportJson: () => void;
}

export function PlannerExportBar({
  hasBlocks,
  onExportIcs,
  onExportMarkdown,
  onExportJson,
}: PlannerExportBarProps) {
  return (
    <div className="space-y-2.5">
      <GoogleCalendarSyncCard />

      <div className="flex items-center justify-between gap-2 flex-wrap px-3 py-2 rounded-md bg-[#14161B] border border-[#242832]">
        <span className="text-[11px] text-[#9CA3AF]">Export schedule snapshot:</span>
        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            data-testid="today-export-ics-btn"
            disabled={!hasBlocks}
            onClick={onExportIcs}
            title="Open-standard RFC 5545 calendar file for Thunderbird, Nextcloud, Apple Calendar, or Outlook"
            className="px-2.5 py-1 text-[11.5px] font-medium text-[#D1D5DB] hover:text-white bg-[#1D2028] hover:bg-[#272B36] disabled:opacity-45 border border-[#2E3340] rounded-[4px] flex items-center gap-1 whitespace-nowrap"
          >
            <Download className="w-3 h-3 text-[var(--course-accent)]" aria-hidden="true" />
            <span>.ics (Open Cal)</span>
          </button>
          <button
            type="button"
            data-testid="today-export-md-btn"
            disabled={!hasBlocks}
            onClick={onExportMarkdown}
            title="Open-format Markdown checklist for Obsidian, Logseq, Notion, or GitHub"
            className="px-2.5 py-1 text-[11.5px] font-medium text-[#D1D5DB] hover:text-white bg-[#1D2028] hover:bg-[#272B36] disabled:opacity-45 border border-[#2E3340] rounded-[4px] flex items-center gap-1 whitespace-nowrap"
          >
            <FileText className="w-3 h-3 text-[var(--course-accent)]" aria-hidden="true" />
            <span>.md (Obsidian)</span>
          </button>
          <button
            type="button"
            data-testid="today-export-json-btn"
            disabled={!hasBlocks}
            onClick={onExportJson}
            title="Structured open JSON schedule snapshot"
            className="px-2.5 py-1 text-[11.5px] font-medium text-[#D1D5DB] hover:text-white bg-[#1D2028] hover:bg-[#272B36] disabled:opacity-45 border border-[#2E3340] rounded-[4px] flex items-center gap-1 whitespace-nowrap"
          >
            <FileJson className="w-3 h-3 text-[var(--course-accent)]" aria-hidden="true" />
            <span>.json</span>
          </button>
        </div>
      </div>
    </div>
  );
}
