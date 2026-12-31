import { memo, useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import { ArrowLeft, Download, RotateCcw, Sparkles, Upload } from 'lucide-react';
import { ModalDialog } from '../ui/ModalDialog';
import { StatusNotice, type StatusNoticeTone } from '../ui/StatusNotice';
import { FinanceOverviewPanel } from './FinanceOverviewPanel';
import { FinanceDebtLabPanel } from './FinanceDebtLabPanel';
import { FinanceMonteCarloPanel } from './FinanceMonteCarloPanel';
import { FinanceStressTestPanel } from './FinanceStressTestPanel';
import {
  createEmptyFinanceProfile,
  createSampleFinanceProfile,
  type FinanceProfile,
} from '../../utils/finance/financeTypes';
import { computeCashFlowMetrics } from '../../utils/finance/financeOracle';
import { runMonteCarloForecast } from '../../utils/finance/financeMonteCarlo';
import {
  clearFinanceData,
  exportFinanceBackupJson,
  loadFinanceProfileResult,
  parseFinanceBackupJson,
  saveFinanceProfile,
} from '../../utils/finance/financeStorageDb';
import {
  buildWorkbenchUrl,
  syncBrowserUrl,
  type RoutableFinanceTab,
} from '../../utils/urlRouter';

interface FinanceWorkbenchPageProps {
  onBackHome: () => void;
  initialTab?: RoutableFinanceTab;
}

const TABS: readonly { id: RoutableFinanceTab; label: string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'debt', label: 'Debt Lab' },
  { id: 'forecast', label: 'Monte Carlo' },
  { id: 'stress', label: 'Stress Test' },
];

export const FinanceWorkbenchPage = memo(function FinanceWorkbenchPage({
  onBackHome,
  initialTab = 'overview',
}: FinanceWorkbenchPageProps) {
  const [activeTab, setActiveTab] = useState<RoutableFinanceTab>(initialTab);
  const [profile, setProfile] = useState<FinanceProfile>(() => createSampleFinanceProfile('USD'));
  const [hydrated, setHydrated] = useState(false);
  const [realMode, setRealMode] = useState(true);
  const [notice, setNotice] = useState<{ message: string; tone: StatusNoticeTone } | null>(null);
  const [resetModalOpen, setResetModalOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let active = true;
    void loadFinanceProfileResult().then(({ data, error }) => {
      if (!active) return;
      if (data) setProfile(data);
      if (error) setNotice({ message: error, tone: 'error' });
      setHydrated(true);
    });
    return () => {
      active = false;
    };
  }, []);

  const handleTabChange = useCallback((tab: RoutableFinanceTab) => {
    setActiveTab(tab);
    syncBrowserUrl(buildWorkbenchUrl({ labId: 'finance-workbench', financeTab: tab }), 'replace');
  }, []);

  const handleProfileChange = useCallback((next: FinanceProfile) => {
    setProfile(next);
    void saveFinanceProfile(next).then(({ error }) => {
      if (error) setNotice({ message: error, tone: 'error' });
    });
  }, []);

  const handleLoadSample = useCallback(() => {
    const sample = createSampleFinanceProfile(profile.currency);
    handleProfileChange(sample);
    setNotice({ message: 'Loaded sample financial profile.', tone: 'ok' });
  }, [profile.currency, handleProfileChange]);

  const handleExportBackup = useCallback(() => {
    const json = exportFinanceBackupJson(profile);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `finance-lab-backup-${profile.currency.toLowerCase()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setNotice({ message: 'Exported JSON backup.', tone: 'ok' });
  }, [profile]);

  const handleImportFile = useCallback(
    async (e: ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (!file) return;
      const text = await file.text();
      const { profile: parsed, error } = parseFinanceBackupJson(text);
      if (error || !parsed) {
        setNotice({ message: error ?? 'Invalid backup file.', tone: 'error' });
        return;
      }
      handleProfileChange(parsed);
      setNotice({ message: 'Restored finance profile from backup.', tone: 'ok' });
    },
    [handleProfileChange]
  );

  const handleConfirmReset = useCallback(async () => {
    const { error } = await clearFinanceData();
    setResetModalOpen(false);
    if (error) {
      setNotice({ message: error, tone: 'error' });
      return;
    }
    setProfile(createEmptyFinanceProfile(profile.currency));
    setNotice({ message: 'All local finance data has been cleared.', tone: 'info' });
  }, [profile.currency]);

  const metrics = useMemo(() => computeCashFlowMetrics(profile), [profile]);
  const forecast = useMemo(
    () => runMonteCarloForecast(profile, { pathsCount: 5000, seed: 20260401, realMode }),
    [profile, realMode]
  );

  return (
    <div
      data-object-kind="interactive-lab"
      data-ui-tier="1"
      data-testid="finance-workbench-page"
      className="min-h-screen bg-surface-canvas text-ink-primary flex flex-col"
    >
      {/* Topbar */}
      <header className="sticky top-0 z-20 border-b border-subtle bg-surface-panel/95 backdrop-blur-sm px-4 py-3">
        <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBackHome}
              className="inline-flex items-center gap-1.5 rounded-lg border border-subtle px-2.5 py-1.5 text-xs text-ink-muted hover:text-ink-primary hover:bg-surface-elevated cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              Home
            </button>
            <div>
              <h1 className="text-sm font-semibold text-ink-primary">Personal Finance Lab</h1>
              <p className="text-[11px] text-ink-muted">
                Local-first deterministic oracle · {hydrated ? 'Ready' : 'Loading...'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={handleLoadSample}
              className="inline-flex items-center gap-1 rounded-lg border border-subtle px-2.5 py-1.5 text-xs text-ink-secondary hover:bg-surface-elevated cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              Load Sample
            </button>
            <button
              type="button"
              onClick={handleExportBackup}
              className="inline-flex items-center gap-1 rounded-lg border border-subtle px-2.5 py-1.5 text-xs text-ink-secondary hover:bg-surface-elevated cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              Export
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1 rounded-lg border border-subtle px-2.5 py-1.5 text-xs text-ink-secondary hover:bg-surface-elevated cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" aria-hidden="true" />
              Import
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json"
              onChange={handleImportFile}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => setResetModalOpen(true)}
              className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 px-2.5 py-1.5 text-xs text-rose-400 hover:bg-rose-500/10 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              Reset Data
            </button>
          </div>
        </div>

        {/* Tabs */}
        <nav className="max-w-6xl mx-auto mt-3 flex gap-1.5" aria-label="Finance Lab sections">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => handleTabChange(t.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                activeTab === t.id
                  ? 'bg-accent-amber text-black'
                  : 'text-ink-muted hover:text-ink-primary hover:bg-surface-elevated'
              }`}
            >
              {t.label}
            </button>
          ))}
        </nav>
      </header>

      {/* Main Content */}
      <main className="max-w-6xl w-full mx-auto px-4 py-5 space-y-4 flex-1">
        {notice && (
          <StatusNotice
            message={notice.message}
            tone={notice.tone}
            onDismiss={() => setNotice(null)}
          />
        )}

        <div className="rounded-lg border border-subtle bg-surface-panel/60 px-3 py-2 text-[11px] text-ink-muted">
          Educational Simulation Notice: Deterministic mathematical simulation for financial literacy — not licensed financial, tax, or investment advice.
        </div>

        {activeTab === 'overview' && (
          <FinanceOverviewPanel
            profile={profile}
            metrics={metrics}
            successProbabilityPct={forecast.successProbabilityPct}
            onChange={handleProfileChange}
          />
        )}
        {activeTab === 'debt' && (
          <FinanceDebtLabPanel profile={profile} onChange={handleProfileChange} />
        )}
        {activeTab === 'forecast' && (
          <FinanceMonteCarloPanel
            profile={profile}
            forecast={forecast}
            realMode={realMode}
            onToggleRealMode={setRealMode}
            onChange={handleProfileChange}
          />
        )}
        {activeTab === 'stress' && <FinanceStressTestPanel profile={profile} />}
      </main>

      <ModalDialog
        isOpen={resetModalOpen}
        ariaLabel="Confirm Reset Finance Data"
        testId="finance-reset-modal"
        maxWidthClass="max-w-md"
        onClose={() => setResetModalOpen(false)}
      >
        <div className="p-5 space-y-4">
          <h2 className="text-sm font-semibold text-ink-primary">Reset Local Finance Data?</h2>
          <p className="text-xs text-ink-muted">
            This clears your locally stored balances, debts, and forecast settings from IndexedDB. Export a JSON backup first if you want to restore later.
          </p>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setResetModalOpen(false)}
              className="rounded-lg border border-subtle px-3 py-1.5 text-xs text-ink-secondary hover:bg-surface-elevated cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => void handleConfirmReset()}
              className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-rose-500 cursor-pointer"
            >
              Reset Everything
            </button>
          </div>
        </div>
      </ModalDialog>
    </div>
  );
});
