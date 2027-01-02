import { memo, useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import { ArrowLeft, Download, RotateCcw, Upload } from 'lucide-react';
import { ModalDialog } from '../ui/ModalDialog';
import { SegmentedControl } from '../ui/SegmentedControl';
import { StatusNotice, type StatusNoticeTone } from '../ui/StatusNotice';
import { FinanceOverviewPanel } from './FinanceOverviewPanel';
import { FinanceLedgerPanel } from './FinanceLedgerPanel';
import { FinanceGoalsPanel } from './FinanceGoalsPanel';
import { FinanceDebtLabPanel } from './FinanceDebtLabPanel';
import { FinanceMonteCarloPanel } from './FinanceMonteCarloPanel';
import { FinanceStressTestPanel } from './FinanceStressTestPanel';
import { FinanceDossierPanel } from './FinanceDossierPanel';
import { computeLedgerAnalytics } from '../../utils/finance/financeLedgerAnalytics';
import { applyEmpiricalEstimatesToProfile } from '../../utils/finance/financeEmpiricalEstimator';
import { useFinanceAccountActions } from './useFinanceAccountActions';
import {
  createEmptyFinanceProfile,
  createSampleFinanceProfile,
  isEmptyFinanceProfile,
  type FinanceProfile,
} from '../../utils/finance/financeTypes';
import { computeCashFlowMetrics } from '../../utils/finance/financeOracle';
import { runMonteCarloForecast } from '../../utils/finance/financeMonteCarlo';
import {
  clearFinanceData,
  clearFinanceTransactions,
  deleteFinanceTransaction,
  exportFinanceBackupJson,
  loadFinanceCategoryRulesResult,
  loadFinanceProfileResult,
  loadFinanceTransactionsResult,
  mergeFinanceTransactions,
  parseFinanceBackupJson,
  saveFinanceCategoryRules,
  saveFinanceProfile,
  updateFinanceTransactionCategory,
} from '../../utils/finance/financeStorageDb';
import {
  DEFAULT_CATEGORY_RULES,
  autoDetectCsvMapping,
  createSampleBankCsv,
  mapCsvRowsToTransactions,
  parseCsvTable,
} from '../../utils/finance/financeCsvParser';
import type {
  FinanceCategoryRule,
  FinanceTransaction,
  FinanceTransactionCategory,
} from '../../utils/finance/financeLedgerTypes';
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
  { id: 'ledger', label: 'Ledger & CSV' },
  { id: 'goals', label: 'Goals' },
  { id: 'debt', label: 'Debt Lab' },
  { id: 'forecast', label: 'Monte Carlo' },
  { id: 'stress', label: 'Stress Test' },
  { id: 'dossier', label: 'Dossier' },
];

export const FinanceWorkbenchPage = memo(function FinanceWorkbenchPage({
  onBackHome,
  initialTab = 'overview',
}: FinanceWorkbenchPageProps) {
  const [activeTab, setActiveTab] = useState<RoutableFinanceTab>(initialTab);
  const [profile, setProfile] = useState<FinanceProfile>(() => createEmptyFinanceProfile());
  const [isSampleData, setIsSampleData] = useState(false);
  const [transactions, setTransactions] = useState<FinanceTransaction[]>([]);
  const [categoryRules, setCategoryRules] = useState<FinanceCategoryRule[]>(() => [
    ...DEFAULT_CATEGORY_RULES,
  ]);
  const [hydrated, setHydrated] = useState(false);
  const [realMode, setRealMode] = useState(true);
  const [notice, setNotice] = useState<{ message: string; tone: StatusNoticeTone } | null>(null);
  const [resetModalOpen, setResetModalOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let active = true;
    void Promise.all([
      loadFinanceProfileResult(),
      loadFinanceTransactionsResult(),
      loadFinanceCategoryRulesResult(),
    ]).then(([profRes, txRes, rulesRes]) => {
      if (!active) return;
      if (profRes.data) setProfile(profRes.data);
      setTransactions(txRes.data);
      if (rulesRes.data) setCategoryRules(rulesRes.data);
      const err = profRes.error ?? txRes.error ?? rulesRes.error;
      if (err) setNotice({ message: err, tone: 'error' });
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
    setIsSampleData(false);
    setProfile(next);
    void saveFinanceProfile(next).then(({ error }) => {
      if (error) setNotice({ message: error, tone: 'error' });
    });
  }, []);

  const handleLoadSample = useCallback(() => {
    const sample = createSampleFinanceProfile();
    setProfile(sample);
    setIsSampleData(true);
    void saveFinanceProfile(sample).then(({ error }) => {
      if (error) setNotice({ message: error, tone: 'error' });
    });
    const table = parseCsvTable(createSampleBankCsv('IDR'));
    const mapping = autoDetectCsvMapping(table.headers, table.rows);
    const { transactions: sampleTxs } = mapCsvRowsToTransactions(table.rows, mapping, 'IDR', categoryRules);
    void mergeFinanceTransactions(sampleTxs).then(async ({ error }) => {
      if (!error) setTransactions((await loadFinanceTransactionsResult()).data);
    });
    setNotice({ message: 'Loaded sample IDR profile & 4-month bank ledger.', tone: 'ok' });
  }, [categoryRules]);

  const {
    handleQuickLogTransaction,
    handleTransferAccounts,
    handleCloseAccount,
    handleUpdateTransaction,
  } = useFinanceAccountActions({
    profile,
    handleProfileChange,
    setTransactions,
    setNotice,
  });

  const handleExportBackup = useCallback(() => {
    const json = exportFinanceBackupJson(profile, transactions, categoryRules);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `finance-lab-backup-${profile.currency.toLowerCase()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setNotice({ message: 'Exported JSON backup.', tone: 'ok' });
  }, [profile, transactions, categoryRules]);

  const handleImportFile = useCallback(
    async (e: ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (!file) return;
      const text = await file.text();
      const { profile: parsed, transactions: parsedTx, categoryRules: parsedRules, error } =
        parseFinanceBackupJson(text);
      if (error || !parsed) {
        setNotice({ message: error ?? 'Invalid backup file.', tone: 'error' });
        return;
      }
      handleProfileChange(parsed);
      if (parsedTx.length > 0) {
        await mergeFinanceTransactions(parsedTx);
        const reloaded = await loadFinanceTransactionsResult();
        setTransactions(reloaded.data);
      }
      if (parsedRules.length > 0) {
        await saveFinanceCategoryRules(parsedRules);
        setCategoryRules(parsedRules);
      }
      setNotice({ message: 'Restored finance profile from backup.', tone: 'ok' });
    },
    [handleProfileChange]
  );

  const handleMergeTransactions = useCallback(async (incoming: readonly FinanceTransaction[]) => {
    const res = await mergeFinanceTransactions(incoming);
    if (!res.error) {
      const reloaded = await loadFinanceTransactionsResult();
      setTransactions(reloaded.data);
    }
    return res;
  }, []);

  const handleUpdateTransactionCategory = useCallback(
    (txId: string, category: FinanceTransactionCategory) => {
      void updateFinanceTransactionCategory(txId, category).then(({ error }) => {
        if (error) {
          setNotice({ message: error, tone: 'error' });
          return;
        }
        setTransactions((prev) =>
          prev.map((t) =>
            t.id === txId
              ? {
                  ...t,
                  category,
                  isTransfer: category === 'transfer',
                  transferPairId: category === 'transfer' ? t.transferPairId : undefined,
                }
              : t
          )
        );
      });
    },
    []
  );

  const handleDeleteTransaction = useCallback((txId: string) => {
    void deleteFinanceTransaction(txId).then(({ error }) => {
      if (error) {
        setNotice({ message: error, tone: 'error' });
        return;
      }
      setTransactions((prev) => prev.filter((t) => t.id !== txId));
    });
  }, []);

  const handleClearLedger = useCallback(async () => {
    const { error } = await clearFinanceTransactions();
    if (error) {
      setNotice({ message: error, tone: 'error' });
      return;
    }
    setTransactions([]);
    setNotice({ message: 'Cleared all ledger transactions.', tone: 'info' });
  }, []);

  const handleApplyAveragesToProfile = useCallback(
    (averages: {
      monthlyNetIncomeMinor: number;
      monthlyFixedExpensesMinor: number;
      monthlyVariableExpensesMinor: number;
    }) => {
      handleProfileChange({
        ...profile,
        incomeMode: profile.incomeMode === 'irregular' ? 'irregular' : 'monthly',
        monthlyNetIncomeMinor: averages.monthlyNetIncomeMinor,
        irregularTypicalMinor:
          profile.incomeMode === 'irregular'
            ? averages.monthlyNetIncomeMinor
            : profile.irregularTypicalMinor,
        monthlyFixedExpensesMinor: averages.monthlyFixedExpensesMinor,
        monthlyVariableExpensesMinor: averages.monthlyVariableExpensesMinor,
      });
      setNotice({
        message: 'Applied ledger monthly averages to your profile.',
        tone: 'ok',
      });
    },
    [profile, handleProfileChange]
  );

  const handleConfirmReset = useCallback(async () => {
    const { error } = await clearFinanceData();
    setResetModalOpen(false);
    if (error) {
      setNotice({ message: error, tone: 'error' });
      return;
    }
    setProfile(createEmptyFinanceProfile());
    setIsSampleData(false);
    setTransactions([]);
    setCategoryRules([...DEFAULT_CATEGORY_RULES]);
    setNotice({ message: 'All local finance data has been cleared.', tone: 'info' });
  }, []);

  const { effectiveProfile, variableEstimate, irregularIncomeEstimate } = useMemo(
    () => applyEmpiricalEstimatesToProfile(profile, transactions),
    [profile, transactions]
  );
  const metrics = useMemo(() => computeCashFlowMetrics(effectiveProfile), [effectiveProfile]);
  const forecast = useMemo(
    () => runMonteCarloForecast(effectiveProfile, { pathsCount: 5000, seed: 20260401, realMode }),
    [effectiveProfile, realMode]
  );
  const ledgerAnalytics = useMemo(
    () => (transactions.length > 0 ? computeLedgerAnalytics(transactions) : null),
    [transactions]
  );

  return (
    <section
      data-object-kind="interactive-lab"
      data-ui-tier="3"
      data-testid="finance-workbench-page"
      className="h-full flex flex-col min-h-0 overflow-hidden bg-surface-canvas text-ink-primary"
    >
      {/* Topbar */}
      <header className="shrink-0 border-b border-subtle bg-surface-panel/60 px-3 sm:px-6 py-2 lg:py-0 lg:h-12 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2 lg:gap-3">
        <div className="flex items-center justify-between gap-2 min-w-0 lg:contents">
          <div className="flex items-center gap-2.5 min-w-0 shrink-0 lg:order-1">
            <button
              type="button"
              onClick={onBackHome}
              className="inline-flex items-center gap-1.5 rounded-lg border border-subtle px-2.5 py-1 text-xs text-ink-muted hover:text-ink-primary hover:bg-surface-elevated cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Home</span>
            </button>
            <span className="h-4 w-px bg-subtle shrink-0" aria-hidden="true" />
            <h1 className="text-sm font-semibold text-ink-primary truncate">Personal Finance Lab</h1>
          </div>

          <div className="flex items-center gap-1.5 shrink-0 lg:order-3">
            <button
              type="button"
              onClick={handleExportBackup}
              title="Export JSON backup"
              className="inline-flex items-center gap-1 rounded-lg border border-subtle px-2 py-1 text-xs text-ink-secondary hover:bg-surface-elevated cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden xl:inline">Export</span>
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              title="Import JSON backup"
              className="inline-flex items-center gap-1 rounded-lg border border-subtle px-2 py-1 text-xs text-ink-secondary hover:bg-surface-elevated cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden xl:inline">Import</span>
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
              title="Reset local finance data"
              className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 px-2 py-1 text-xs text-rose-400 hover:bg-rose-500/10 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden xl:inline">Reset</span>
            </button>
          </div>
        </div>

        <div className="w-full lg:w-auto lg:order-2 min-w-0">
          <SegmentedControl
            options={TABS.map((t) => ({
              value: t.id,
              label: t.label,
              testId: `finance-tab-${t.id}`,
            }))}
            value={activeTab}
            onChange={handleTabChange}
            ariaLabel="Finance Lab sections"
            size="sm"
            className="w-full lg:w-auto overflow-x-auto max-w-full"
          />
        </div>
      </header>

      {/* Main Scroll Content */}
      <main className="flex-1 min-h-0 overflow-y-auto">
        <div className="max-w-6xl w-full mx-auto px-4 sm:px-6 py-5 pb-12 space-y-4">
          {notice && (
            <StatusNotice
              message={notice.message}
              tone={notice.tone}
              onDismiss={() => setNotice(null)}
            />
          )}

          {activeTab === 'overview' && (
            <FinanceOverviewPanel
              profile={effectiveProfile}
              metrics={metrics}
              successProbabilityPct={forecast.successProbabilityPct}
              hydrated={hydrated}
              isEmpty={isEmptyFinanceProfile(profile)}
              isSampleData={isSampleData}
              variableEstimate={variableEstimate}
              irregularIncomeEstimate={irregularIncomeEstimate}
              onQuickLogTransaction={handleQuickLogTransaction}
              onTransferAccounts={handleTransferAccounts}
              onCloseAccount={handleCloseAccount}
              onLoadSample={handleLoadSample}
              onOpenLedger={() => handleTabChange('ledger')}
              onOpenGoals={() => handleTabChange('goals')}
              onChange={handleProfileChange}
            />
          )}
          {activeTab === 'ledger' && (
            <FinanceLedgerPanel
              profile={effectiveProfile}
              accounts={profile.accounts}
              transactions={transactions}
              categoryRules={categoryRules}
              onMergeTransactions={handleMergeTransactions}
              onUpdateCategory={handleUpdateTransactionCategory}
              onUpdateTransaction={handleUpdateTransaction}
              onDeleteTransaction={handleDeleteTransaction}
              onClearLedger={handleClearLedger}
              onApplyAveragesToProfile={handleApplyAveragesToProfile}
              onNotify={(message, tone) => setNotice({ message, tone })}
            />
          )}
          {activeTab === 'goals' && (
            <FinanceGoalsPanel
              profile={effectiveProfile}
              monthlySurplusMinor={metrics.monthlySurplusMinor}
              metrics={metrics}
              variableConfidence={variableEstimate?.confidence}
              onChange={handleProfileChange}
            />
          )}
          {activeTab === 'debt' && (
            <FinanceDebtLabPanel profile={effectiveProfile} onChange={handleProfileChange} />
          )}
          {activeTab === 'forecast' && (
            <FinanceMonteCarloPanel
              profile={effectiveProfile}
              forecast={forecast}
              realMode={realMode}
              onToggleRealMode={setRealMode}
              onChange={handleProfileChange}
            />
          )}
          {activeTab === 'stress' && <FinanceStressTestPanel profile={effectiveProfile} />}
          {activeTab === 'dossier' && (
            <FinanceDossierPanel
              profile={effectiveProfile}
              monteCarlo={forecast}
              ledgerAnalytics={ledgerAnalytics}
              variableEstimate={variableEstimate}
              irregularIncomeEstimate={irregularIncomeEstimate}
            />
          )}

          <footer className="pt-2 text-[11px] text-ink-muted">
            Educational Simulation Notice: Deterministic mathematical simulation for financial literacy — not licensed financial, tax, or investment advice.
          </footer>
        </div>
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
    </section>
  );
});
