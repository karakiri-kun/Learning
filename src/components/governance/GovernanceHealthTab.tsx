import { memo, useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Cpu,
  Download,
  RefreshCw,
  Sparkles,
  Trash2,
  XCircle,
} from 'lucide-react';
import type { CourseId } from '../../types/course';
import {
  fetchBackendCapabilities,
  probeDynamicProblemBank,
  type BackendCapabilitiesFetchResult,
  type DynamicProblemPreviewResponse,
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
  const [probeCourseId, setProbeCourseId] = useState<CourseId>('ieee754');
  const [probeSample, setProbeSample] = useState<DynamicProblemPreviewResponse | null>(null);
  const [probing, setProbing] = useState(false);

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

  const handleProbeDynamicBank = async () => {
    setProbing(true);
    try {
      const nextSeed = probeSample?.courseId === probeCourseId ? probeSample.nextSeed : undefined;
      const sample = await probeDynamicProblemBank(probeCourseId, nextSeed);
      setProbeSample(sample);
    } finally {
      setProbing(false);
    }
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
  const firstSample = probeSample?.items[0] ?? null;

  return (
    <div className="space-y-4" data-testid="governance-health-tab">
      {/* Summary Header & Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-lg bg-[#141820] border border-[#252A35]">
        <div className="flex items-center gap-3">
          <div className={`px-2.5 py-1 rounded border text-xs font-mono font-semibold ${overallColor}`}>
            {report.overallStatus === 'pass'
              ? 'HEALTHY'
              : report.overallStatus === 'warn'
                ? 'WARNINGS'
                : 'ACTION NEEDED'}
          </div>
          <div className="text-xs text-[#CBD1DC]">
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
            className="px-2.5 py-1.5 rounded-md bg-[#1F2430] hover:bg-[#282F3E] border border-[#313847] text-xs font-medium text-[#E5E7EB] flex items-center gap-1.5 transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            Re-run Audit
          </button>
          <button
            type="button"
            onClick={onClearCaches}
            className="px-2.5 py-1.5 rounded-md bg-[#1F2430] hover:bg-[#282F3E] border border-[#313847] text-xs font-medium text-[#E5E7EB] flex items-center gap-1.5 transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
            Clear Caches
          </button>
          <button
            type="button"
            data-testid="governance-export-diagnostics-btn"
            onClick={onExportBundle}
            className="px-2.5 py-1.5 rounded-md bg-[var(--course-accent)]/20 hover:bg-[var(--course-accent)]/30 border border-[var(--course-accent)]/40 text-xs font-medium text-[#FBD7C9] flex items-center gap-1.5 transition-colors"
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
        className="rounded-lg bg-[#141820] border border-[#242934] p-3.5 space-y-3"
        data-testid="governance-backend-runtime-card"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Cpu className="w-4 h-4 text-[var(--course-accent)] shrink-0" aria-hidden="true" />
            <h4 className="text-xs font-semibold text-[#F3F4F6]">
              Dynamic Backend & Infrastructure
            </h4>
          </div>
          <span className="text-[11px] font-mono text-[#9CA3AF]">
            {backendCaps === null
              ? 'Probing runtime…'
              : liveCaps
                ? `Load: ${liveCaps.load.level} (${Math.round(liveCaps.load.multiplier * 100)}%) · ${liveCaps.totalProceduralFamilies} procedural families`
                : 'Static Edge Hosting (Client-Side Procedural Mode)'}
          </span>
        </div>

        {liveCaps && (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
              <div className="p-2.5 rounded bg-[#0F131A] border border-[#232833]">
                <p className="text-[11px] font-mono uppercase text-[var(--text-muted)]">AI Runtime</p>
                <p className="mt-1 font-semibold text-[#F3F4F6]">{liveCaps.ai.provider}</p>
                <p className="text-[11px] text-[#9CA3AF]">
                  Procedural fallback: {liveCaps.ai.proceduralFallbackEnabled ? 'enabled' : 'disabled'}
                </p>
              </div>
              <div className="p-2.5 rounded bg-[#0F131A] border border-[#232833]">
                <p className="text-[11px] font-mono uppercase text-[var(--text-muted)]">
                  Compiler Circuit
                </p>
                <p className="mt-1 font-semibold text-[#F3F4F6]">
                  {liveCaps.compiler.backend} ({liveCaps.compiler.edition})
                </p>
                <p className="text-[11px] text-[#9CA3AF]">
                  State: {liveCaps.compiler.circuitState} · Active: {liveCaps.compiler.activeJobs}
                </p>
              </div>
              <div className="p-2.5 rounded bg-[#0F131A] border border-[#232833]">
                <p className="text-[11px] font-mono uppercase text-[var(--text-muted)]">
                  Adaptive Budgets / min
                </p>
                <p className="mt-1 font-mono text-[11px] text-[#E5E7EB]">
                  exec {liveCaps.rateLimits.rustExecute?.effectiveMax ?? '-'} · tutor{' '}
                  {liveCaps.rateLimits.tutor?.effectiveMax ?? '-'} · dyn{' '}
                  {liveCaps.rateLimits.dynamicBank?.effectiveMax ?? '-'}
                </p>
                <p className="text-[11px] text-[#9CA3AF]">
                  Window: {Math.round((liveCaps.rateLimits.tutor?.windowMs ?? 60_000) / 1000)}s
                </p>
              </div>
            </div>

            <div className="pt-1 border-t border-[#222733] flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <label htmlFor="gov-dynamic-probe-course" className="text-[11px] text-[#9CA3AF]">
                  Live Dynamic Bank Probe:
                </label>
                <select
                  id="gov-dynamic-probe-course"
                  value={probeCourseId}
                  onChange={(e) => {
                    setProbeCourseId(e.target.value as CourseId);
                    setProbeSample(null);
                  }}
                  className="px-2 py-1 rounded bg-[#0E1117] border border-[#2B313E] text-xs text-[#F3F4F6]"
                >
                  {liveCaps.courses
                    .filter((c) => c.supportsDynamicApi)
                    .map((c) => (
                      <option key={c.courseId} value={c.courseId}>
                        {c.shortTitle} ({c.proceduralFamilyCount} families)
                      </option>
                    ))}
                </select>
              </div>
              <button
                type="button"
                data-testid="governance-probe-dynamic-btn"
                disabled={probing}
                onClick={() => void handleProbeDynamicBank()}
                className="px-2.5 py-1.5 rounded-md bg-[#1F2430] hover:bg-[#282F3E] border border-[#313847] text-xs font-medium text-[#E5E7EB] flex items-center gap-1.5 transition-colors disabled:opacity-50"
              >
                <Sparkles className="w-3.5 h-3.5 text-[var(--course-accent)]" aria-hidden="true" />
                {probing ? 'Synthesizing…' : 'Generate Live Sample'}
              </button>
            </div>

            {firstSample && (
              <div
                data-testid="governance-dynamic-probe-result"
                className="p-2.5 rounded bg-[#0E1117] border border-[#2A3140] text-xs space-y-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-[#F3F4F6]">{firstSample.title}</span>
                  <span className="text-[11px] font-mono text-[#9CA3AF]">
                    seed #{probeSample?.seed} · {firstSample.modality}
                  </span>
                </div>
                {(firstSample.prompt || firstSample.scenario) && (
                  <p className="text-[11px] text-[#CBD1DC]">
                    {firstSample.prompt ?? firstSample.scenario}
                  </p>
                )}
                {(firstSample.code || firstSample.starterCode) && (
                  <pre className="mt-1 p-2 rounded bg-[#090C11] text-[11px] font-mono text-[#D1D5DB] overflow-x-auto">
                    {firstSample.code ?? firstSample.starterCode}
                  </pre>
                )}
              </div>
            )}
          </>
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
              className="p-3 rounded-lg bg-[#141820] border border-[#242934]"
            >
              <div className="flex items-start gap-2.5">
                <Icon className={`w-4 h-4 mt-0.5 shrink-0 ${iconClass}`} aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="text-xs font-semibold text-[#F3F4F6]">{check.label}</h4>
                    <span className="text-[11px] font-mono uppercase text-[var(--text-muted)]">
                      {check.status}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-[#A3AAB7]">{check.summary}</p>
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
      <div className="rounded-lg bg-[#141820] border border-[#242934] overflow-hidden">
        <div className="px-3 py-2 border-b border-[#242934] flex items-center justify-between">
          <h4 className="text-xs font-semibold text-[#F3F4F6]">Course Readiness Matrix</h4>
          <span className="text-[11px] font-mono text-[var(--text-muted)]">
            Storage: {(report.storage.totalBytes / 1024).toFixed(1)} KB ({report.storage.totalKeys} keys)
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#10131A] text-[11px] font-mono uppercase text-[var(--text-muted)]">
              <tr>
                <th className="px-3 py-2">Course</th>
                <th className="px-3 py-2">Rev</th>
                <th className="px-3 py-2">Units</th>
                <th className="px-3 py-2">Curated</th>
                <th className="px-3 py-2">Custom</th>
                <th className="px-3 py-2">Lifecycle</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#20242F] text-[#D1D5DB]">
              {report.courseMatrix.map((row) => (
                <tr key={row.courseId}>
                  <td className="px-3 py-2 font-medium text-[#F3F4F6]">
                    {row.title}{' '}
                    <span className="text-[11px] font-mono text-[var(--text-muted)]">{row.courseCode}</span>
                  </td>
                  <td className="px-3 py-2 font-mono text-[11px] text-[#9CA3AF]">{row.versionTag}</td>
                  <td className="px-3 py-2 font-mono tabular-nums">{row.unitCount}</td>
                  <td className="px-3 py-2 font-mono tabular-nums">{row.curatedItems}</td>
                  <td className="px-3 py-2 font-mono tabular-nums">{row.customItems}</td>
                  <td className="px-3 py-2">
                    <span
                      className={`text-[11px] font-mono uppercase px-1.5 py-0.5 rounded ${
                        row.labMode === 'coming-soon' && row.visibility === 'active'
                          ? 'bg-white/10 text-[#9CA3AF]'
                          : row.visibility === 'active'
                            ? 'bg-emerald-500/15 text-emerald-300'
                            : row.visibility === 'maintenance'
                              ? 'bg-amber-500/15 text-amber-300'
                              : 'bg-white/10 text-[#9CA3AF]'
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
