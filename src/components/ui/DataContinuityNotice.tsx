import { AlertTriangle } from 'lucide-react';
import type { TemporalContinuityReport } from '../../utils/temporalContinuity';

export interface DataContinuityNoticeProps {
  report: TemporalContinuityReport;
  actionHint?: string;
}

export function DataContinuityNotice({ report, actionHint }: DataContinuityNoticeProps) {
  if (report.isContinuous || !report.summary) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="flex items-start gap-2.5 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200 leading-relaxed"
    >
      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-300" aria-hidden="true" />
      <div className="space-y-0.5">
        <p className="font-medium">{report.summary}</p>
        {actionHint && <p className="text-amber-200/80">{actionHint}</p>}
      </div>
    </div>
  );
}
