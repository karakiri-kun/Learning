import { memo, useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Cpu,
  Download,
  RefreshCw,
  Trash2,
  XCircle,
} from 'lucide-react';
import {
  fetchBackendCapabilities,
  type BackendCapabilitiesFetchResult,
} from '../../utils/governance/backendCapabilitiesClient';
import type { GovernanceHealthReport } from '../../utils/governance/runtimeIntegrityAudit';

interface GovernanceHealthTabProps {
  report: GovernanceHealthReport | null;
  lastMaintenanceMessage: string | null;
  onRerunAudit: () => void;
  onClearCaches: () => void;
  onExportBundle: () => void;
}

export const GovernanceHealthTab = memo(function GovernanceHealthTab({
  report,
  lastMaintenanceMessage,
  onRerunAudit,
  onClearCaches,
  onExportBundle,
}: GovernanceHealthTabProps) {
  const [backendCaps, setBackendCaps] = useState<BackendCapabilitiesFetchResult | null>(null);

  const loadCapabilities = useCallback(async () => {
    const result = await fetchBackendCapabilities();
    setBackendCaps(result);
  }, []);

  useEffect(() => {
    void loadCapabilities();
  }, [loadCapabilities]);

  const handleRerunAll = () => {
    onRerunAudit();
    void loadCapabilities();
  };

  if (!report) {
    return (
      <div className="py-10 text-center text-xs text-[var(--text-muted)]">
        Running runtime integrity checks…
      </div>
    );
  }

  const overallColor =
    report.overallStatus === 'pass'
      ? 'text-emerald-300 border-emerald-500/30 bg-emerald-500/10'
      : report.overallStatus === 'warn'
        ? 'text-amber-200 border-amber-500/30 bg-amber-500/10'
        : 'text-rose-200 border-rose-500/30 bg-rose-500/10';

  const liveCaps = backendCaps?.status === 'live' ? backendCaps.data : null;

  return (
    <div className="space-y-4" data-testid="governance-health-tab">
      {/* Summary Header & Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-lg bg-surface-panel border border-subtle">
        <div className="flex items-center gap-3">
          <div className={`px-2.5 py-1 rounded border text-xs font-mono font-semibold ${overallColor}`}>
            {report.overallStatus === 'pass'
              ? 'HEALTHY'
              : report.overallStatus === 'warn'
                ? 'WARNINGS'
                : 'ACTION NEEDED'}
          </div>
          <div className="text-xs text-ink-secondary">
            <span className="font-semibold text-white">{report.passedCount}</span> passed ·{' '}
            <span className="font-semibold text-amber-300">{report.warningCount}</span> warn ·{' '}
            <span className="font-semibold text-rose-300">{report.failedCount}</span> fail
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid="governance-rerun-audit-btn"
            onClick={handleRerunAll}
            className="px-2.5 py-1.5 rounded-md bg-surface-overlay hover:bg-surface-interactive border border-strong text-xs font-medium text-ink-primary flex items-center gap-1.5 transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            Re-run Audit
          </button>
          <button
            type="button"
            onClick={onClearCaches}
            className="px-2.5 py-1.5 rounded-md bg-surface-overlay hover:bg-surface-interactive border border-strong text-xs font-medium text-ink-primary flex items-center gap-1.5 transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
            Clear Caches
          </button>
          <button
            type="button"
            data-testid="governance-export-diagnostics-btn"
            onClick={onExportBundle}
            className="px-2.5 py-1.5 rounded-md bg-[var(--course-accent)]/20 hover:bg-[var(--course-accent)]/30 border border-[var(--course-accent)]/40 text-xs font-medium text-[var(--course-accent)] flex items-center gap-1.5 transition-colors"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Export JSON
          </button>
        </div>
      </div>

      {lastMaintenanceMessage && (
        <div className="px-3 py-2 rounded-md bg-sky-500/10 border border-sky-500/25 text-xs text-sky-200">
          {lastMaintenanceMessage}
        </div>
      )}

      {/* Dynamic Backend & Infrastructure Capabilities */}
      <div
        className="rounded-lg bg-surface-panel border border-subtle p-3.5 space-y-3"
        data-testid="governance-backend-runtime-card"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Cpu className="w-4 h-4 text-[var(--course-accent)] shrink-0" aria-hidden="true" />
            <h4 className="text-xs font-semibold text-ink-primary">
              Dynamic Backend & Infrastructure
            </h4>
          </div>
          <span className="text-[11px] font-mono text-ink-muted">
            {backendCaps === null
              ? 'Probing runtime…'
              : liveCaps
                ? liveCaps.load
                  ? `Load: ${liveCaps.load.level} (${Math.round(liveCaps.load.multiplier * 100)}%) · ${liveCaps.totalProceduralFamilies ?? 0} procedural families`
                  : `Runtime: ${liveCaps.runtime ?? 'api'} · ${liveCaps.aiProvider}`
                : 'Static Edge Hosting (Client-Side Procedural Mode)'}
          </span>
        </div>

        {liveCaps && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
            <div className="p-2.5 rounded bg-surface-canvas border border-subtle">
              <p className="text-[11px] font-mono uppercase text-[var(--text-muted)]">AI Runtime</p>
              <p className="mt-1 font-semibold text-ink-primary">{liveCaps.aiProvider}</p>
              <p className="text-[11px] text-ink-muted">Client-side procedural mode</p>
            </div>
            <div className="p-2.5 rounded bg-surface-canvas border border-subtle">
              <p className="text-[11px] font-mono uppercase text-[var(--text-muted)]">
                Compiler Circuit
              </p>
              <p className="mt-1 font-semibold text-ink-primary">
                {liveCaps.compiler?.backend ?? liveCaps.executionBackend}
                {liveCaps.compiler?.edition ? ` (${liveCaps.compiler.edition})` : ''}
              </p>
              <p className="text-[11px] text-ink-muted">
                {liveCaps.compiler
                  ? `State: ${liveCaps.compiler.circuitState} · Active: ${liveCaps.compiler.activeJobs}`
                  : 'Edge compiler proxy'}
              </p>
            </div>
            <div className="p-2.5 rounded bg-surface-canvas border border-subtle">
              <p className="text-[11px] font-mono uppercase text-[var(--text-muted)]">
                Adaptive Budgets / min
              </p>
              <p className="mt-1 font-mono text-[11px] text-ink-primary">
                exec {liveCaps.rateLimits?.rustExecute?.effectiveMax ?? '-'} · warm{' '}
                {liveCaps.rateLimits?.rustWarm?.effectiveMax ?? '-'}
              </p>
              <p className="text-[11px] text-ink-muted">
                Window: {Math.round((liveCaps.rateLimits?.rustExecute?.windowMs ?? 60_000) / 1000)}s
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Individual Checks */}
      <div className="space-y-2">
        {report.checks.map((check) => {
          const Icon =
            check.status === 'pass'
              ? CheckCircle2
              : check.status === 'warn'
                ? AlertTriangle
                : XCircle;
          const iconClass =
            check.status === 'pass'
              ? 'text-emerald-400'
              : check.status === 'warn'
                ? 'text-amber-400'
                : 'text-rose-400';

          return (
            <div
              key={check.id}
              data-testid={`health-check-${check.id}`}
              className="p-3 rounded-lg bg-surface-panel border border-subtle"
            >
              <div className="flex items-start gap-2.5">
                <Icon className={`w-4 h-4 mt-0.5 shrink-0 ${iconClass}`} aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="text-xs font-semibold text-ink-primary">{check.label}</h4>
                    <span className="text-[11px] font-mono uppercase text-[var(--text-muted)]">
                      {check.status}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-ink-secondary">{check.summary}</p>
                  {check.details.length > 0 && (
                    <ul className="mt-1.5 space-y-1 pl-3 list-disc text-[11px] text-amber-200/90">
                      {check.details.map((detail) => (
                        <li key={detail}>{detail}</li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Course Readiness Matrix */}
      <div className="rounded-lg bg-surface-panel border border-subtle overflow-hidden">
        <div className="px-3 py-2 border-b border-subtle flex items-center justify-between">
          <h4 className="text-xs font-semibold text-ink-primary">Course Readiness Matrix</h4>
          <span className="text-[11px] font-mono text-[var(--text-muted)]">
            Storage: {(report.storage.totalBytes / 1024).toFixed(1)} KB ({report.storage.totalKeys} keys)
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-surface-canvas text-[11px] font-mono uppercase text-[var(--text-muted)]">
              <tr>
                <th className="px-3 py-2">Course</th>
                <th className="px-3 py-2">Rev</th>
                <th className="px-3 py-2">Units</th>
                <th className="px-3 py-2">Curated</th>
                <th className="px-3 py-2">Custom</th>
                <th className="px-3 py-2">Lifecycle</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-subtle text-ink-secondary">
              {report.courseMatrix.map((row) => (
                <tr key={row.courseId}>
                  <td className="px-3 py-2 font-medium text-ink-primary">
                    {row.title}{' '}
                    <span className="text-[11px] font-mono text-[var(--text-muted)]">{row.courseCode}</span>
                  </td>
                  <td className="px-3 py-2 font-mono text-[11px] text-ink-muted">{row.versionTag}</td>
                  <td className="px-3 py-2 font-mono tabular-nums">{row.unitCount}</td>
                  <td className="px-3 py-2 font-mono tabular-nums">{row.curatedItems}</td>
                  <td className="px-3 py-2 font-mono tabular-nums">{row.customItems}</td>
                  <td className="px-3 py-2">
                    <span
                      className={`text-[11px] font-mono uppercase px-1.5 py-0.5 rounded ${
                        row.labMode === 'coming-soon' && row.visibility === 'active'
                          ? 'bg-white/10 text-ink-muted'
                          : row.visibility === 'active'
                            ? 'bg-emerald-500/15 text-emerald-300'
                            : row.visibility === 'maintenance'
                              ? 'bg-amber-500/15 text-amber-300'
                              : 'bg-white/10 text-ink-muted'
                      }`}
                    >
                      {row.labMode === 'coming-soon' && row.visibility === 'active'
                        ? 'planned'
                        : row.visibility}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
});
