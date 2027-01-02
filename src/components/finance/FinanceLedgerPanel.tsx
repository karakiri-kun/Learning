import { useCallback, useMemo, useRef, useState, type ChangeEvent } from 'react';
import { ArrowRightLeft, ClipboardPaste, Pencil, Sparkles, Trash2, Upload } from 'lucide-react';
import { DataContinuityNotice } from '../ui/DataContinuityNotice';
import { ModalDialog } from '../ui/ModalDialog';
import { FinanceCsvMapperCard } from './FinanceCsvMapperCard';
import { FinanceEditTransactionModal } from './FinanceEditTransactionModal';
import {
  autoDetectCsvMapping,
  createSampleBankCsv,
  parseCsvTable,
  type ParsedCsvTable,
} from '../../utils/finance/financeCsvParser';
import { computeLedgerAnalytics } from '../../utils/finance/financeLedgerAnalytics';
import {
  FINANCE_CATEGORY_LABELS,
  FINANCE_TRANSACTION_CATEGORIES,
  type CsvColumnMapping,
  type FinanceCategoryRule,
  type FinanceTransaction,
  type FinanceTransactionCategory,
} from '../../utils/finance/financeLedgerTypes';
import {
  formatMinorUnits,
  type FinanceAccount,
  type FinanceProfile,
} from '../../utils/finance/financeTypes';

interface FinanceLedgerPanelProps {
  profile: FinanceProfile;
  accounts: readonly FinanceAccount[];
  transactions: readonly FinanceTransaction[];
  categoryRules: readonly FinanceCategoryRule[];
  onMergeTransactions: (
    incoming: readonly FinanceTransaction[]
  ) => Promise<{ added: number; skippedDuplicates: number; total: number; error: string | null }>;
  onUpdateCategory: (txId: string, category: FinanceTransactionCategory) => void;
  onUpdateTransaction: (
    prev: FinanceTransaction,
    next: FinanceTransaction,
    syncAccountBalance: boolean
  ) => void;
  onDeleteTransaction: (txId: string) => void;
  onClearLedger: () => Promise<void>;
  onApplyAveragesToProfile: (averages: {
    monthlyNetIncomeMinor: number;
    monthlyFixedExpensesMinor: number;
    monthlyVariableExpensesMinor: number;
  }) => void;
  onNotify: (message: string, tone: 'ok' | 'info' | 'error') => void;
}

export function FinanceLedgerPanel({
  profile,
  accounts,
  transactions,
  categoryRules,
  onMergeTransactions,
  onUpdateCategory,
  onUpdateTransaction,
  onDeleteTransaction,
  onClearLedger,
  onApplyAveragesToProfile,
  onNotify,
}: FinanceLedgerPanelProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const [pendingTable, setPendingTable] = useState<ParsedCsvTable | null>(null);
  const [pendingMapping, setPendingMapping] = useState<CsvColumnMapping | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | FinanceTransactionCategory>('all');
  const [clearModalOpen, setClearModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<FinanceTransaction | null>(null);

  const analytics = useMemo(() => computeLedgerAnalytics(transactions), [transactions]);

  const filteredTransactions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return transactions.filter((t) => {
      if (categoryFilter !== 'all' && t.category !== categoryFilter) return false;
      if (q && !t.description.toLowerCase().includes(q) && !t.accountLabel.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [transactions, searchQuery, categoryFilter]);

  const openMapperForCsv = useCallback(
    (rawCsv: string) => {
      const table = parseCsvTable(rawCsv);
      if (table.headers.length === 0 || table.rows.length === 0) {
        onNotify('No valid CSV rows found. Include a header row and at least one transaction.', 'error');
        return;
      }
      setPendingTable(table);
      setPendingMapping(autoDetectCsvMapping(table.headers, table.rows));
      setPasteOpen(false);
    },
    [onNotify]
  );

  const handleFileChange = useCallback(
    async (e: ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (!file) return;
      const text = await file.text();
      openMapperForCsv(text);
    },
    [openMapperForCsv]
  );

  const handleConfirmImport = useCallback(
    async (incoming: FinanceTransaction[]) => {
      const flaggedTransfers = incoming.filter((t) => t.isTransfer).length;
      const res = await onMergeTransactions(incoming);
      setPendingTable(null);
      setPendingMapping(null);
      if (res.error) {
        onNotify(res.error, 'error');
        return;
      }
      onNotify(
        `Added ${res.added} new · Skipped ${res.skippedDuplicates} duplicates · Flagged ${flaggedTransfers} transfers.`,
        'ok'
      );
    },
    [onMergeTransactions, onNotify]
  );

  const handleApplyAverages = useCallback(() => {
    onApplyAveragesToProfile({
      monthlyNetIncomeMinor: analytics.avgMonthlyIncomeMinor,
      monthlyFixedExpensesMinor: analytics.avgMonthlyFixedMinor,
      monthlyVariableExpensesMinor: analytics.avgMonthlyVariableMinor,
    });
  }, [analytics, onApplyAveragesToProfile]);

  return (
    <div className="space-y-4">
      {/* Import Toolbar */}
      <div className="rounded-xl border border-subtle bg-surface-panel p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-ink-primary">Local CSV Transaction Ledger</h2>
          <p className="text-[11px] text-ink-muted">
            100% browser-local parsing, deduplication &amp; transfer detection ·{' '}
            {transactions.length} {transactions.length === 1 ? 'transaction' : 'transactions'} stored
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-brand-accent px-3 py-1.5 text-xs font-semibold text-surface-canvas hover:opacity-90 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" aria-hidden="true" />
            Upload CSV
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,text/csv"
            onChange={handleFileChange}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => setPasteOpen((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-subtle px-2.5 py-1.5 text-xs text-ink-secondary hover:bg-surface-elevated cursor-pointer"
          >
            <ClipboardPaste className="w-3.5 h-3.5" aria-hidden="true" />
            Paste CSV
          </button>
          <button
            type="button"
            onClick={() => openMapperForCsv(createSampleBankCsv(profile.currency))}
            className="inline-flex items-center gap-1.5 rounded-lg border border-subtle px-2.5 py-1.5 text-xs text-ink-secondary hover:bg-surface-elevated cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            Load Sample Bank CSV
          </button>
          {transactions.length > 0 && (
            <button
              type="button"
              onClick={() => setClearModalOpen(true)}
              className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 px-2.5 py-1.5 text-xs text-rose-400 hover:bg-rose-500/10 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              Clear Ledger
            </button>
          )}
        </div>
      </div>

      {/* Paste CSV Drawer */}
      {pasteOpen && (
        <div className="rounded-xl border border-subtle bg-surface-panel p-4 space-y-2.5">
          <textarea
            value={pasteText}
            onChange={(e) => setPasteText(e.target.value)}
            rows={5}
            placeholder="Date,Description,Amount&#10;2026-01-02,Payroll Deposit,5200.00&#10;2026-01-03,Rent Payment,-1650.00"
            className="w-full rounded-lg border border-subtle bg-surface-canvas p-2.5 font-mono text-xs text-ink-primary"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setPasteOpen(false)}
              className="rounded-lg border border-subtle px-3 py-1.5 text-xs text-ink-secondary hover:bg-surface-elevated cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={!pasteText.trim()}
              onClick={() => openMapperForCsv(pasteText)}
              className="rounded-lg bg-brand-accent px-3 py-1.5 text-xs font-semibold text-surface-canvas hover:opacity-90 disabled:opacity-40 cursor-pointer"
            >
              Preview Mapping
            </button>
          </div>
        </div>
      )}

      {/* Column Mapper */}
      {pendingTable && pendingMapping && (
        <FinanceCsvMapperCard
          table={pendingTable}
          mapping={pendingMapping}
          currency={profile.currency}
          rules={categoryRules}
          onMappingChange={setPendingMapping}
          onConfirmImport={(rows) => void handleConfirmImport(rows)}
          onCancel={() => {
            setPendingTable(null);
            setPendingMapping(null);
          }}
        />
      )}

      {/* Temporal Continuity Banner */}
      <DataContinuityNotice
        report={analytics.continuityReport}
        actionHint="Import the missing statement periods so monthly averages reflect continuous cash flow."
      />

      {transactions.length > 0 && (
        <>
          {/* Summary + Sync Averages */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <div className="rounded-xl border border-subtle bg-surface-panel p-3.5">
              <p className="text-[11px] text-ink-muted">Avg Monthly Income</p>
              <p
                className={`text-base font-semibold font-mono ${
                  analytics.avgMonthlyIncomeMinor > 0 ? 'text-tone-ok' : 'text-ink-muted'
                }`}
              >
                {formatMinorUnits(analytics.avgMonthlyIncomeMinor, profile.currency)}
              </p>
            </div>
            <div className="rounded-xl border border-subtle bg-surface-panel p-3.5">
              <p className="text-[11px] text-ink-muted">Avg Monthly Fixed</p>
              <p className="text-base font-semibold font-mono text-ink-primary">
                {formatMinorUnits(analytics.avgMonthlyFixedMinor, profile.currency)}
              </p>
            </div>
            <div className="rounded-xl border border-subtle bg-surface-panel p-3.5">
              <p className="text-[11px] text-ink-muted">Avg Monthly Variable</p>
              <p className="text-base font-semibold font-mono text-ink-primary">
                {formatMinorUnits(analytics.avgMonthlyVariableMinor, profile.currency)}
              </p>
            </div>
            <div className="rounded-xl border border-subtle bg-surface-panel p-3.5 flex flex-col justify-between gap-2">
              <div className="text-[11px] text-ink-muted">
                {analytics.monthCount} month{analytics.monthCount === 1 ? '' : 's'} ·{' '}
                {analytics.transferCount} {analytics.transferCount === 1 ? 'transfer' : 'transfers'} excluded
              </div>
              <button
                type="button"
                onClick={handleApplyAverages}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-brand-accent px-2.5 py-1.5 text-xs font-semibold text-surface-canvas hover:opacity-90 cursor-pointer"
              >
                <ArrowRightLeft className="w-3.5 h-3.5" aria-hidden="true" />
                Apply Averages to Profile
              </button>
            </div>
          </div>

          {/* Top Spending Breakdown */}
          {analytics.topSpendingCategories.length > 0 && (
            <div className="rounded-xl border border-subtle bg-surface-panel p-4 space-y-2.5">
              <h3 className="text-xs font-semibold text-ink-primary">Top Spending Categories</h3>
              <div className="space-y-2">
                {analytics.topSpendingCategories.map((item) => (
                  <div key={item.category} className="space-y-1">
                    <div className="flex justify-between text-[11px]">
                      <span className="text-ink-secondary">
                        {FINANCE_CATEGORY_LABELS[item.category]} ({item.count})
                      </span>
                      <span className="font-mono text-ink-primary">
                        {formatMinorUnits(item.totalMinor, profile.currency)} (
                        {item.pctOfOutflow.toFixed(1)}%)
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-surface-elevated overflow-hidden">
                      <div
                        className="h-full rounded-full bg-brand-accent"
                        style={{ width: `${Math.min(100, item.pctOfOutflow)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Transaction Table */}
          <div className="rounded-xl border border-subtle bg-surface-panel p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-semibold text-ink-primary">
                Transactions ({filteredTransactions.length})
              </h3>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search description..."
                  className="rounded-lg border border-subtle bg-surface-canvas px-2.5 py-1 text-xs text-ink-primary"
                />
                <select
                  value={categoryFilter}
                  onChange={(e) =>
                    setCategoryFilter(e.target.value as 'all' | FinanceTransactionCategory)
                  }
                  className="rounded-lg border border-subtle bg-surface-canvas px-2.5 py-1 text-xs text-ink-primary"
                >
                  <option value="all">All Categories</option>
                  {FINANCE_TRANSACTION_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {FINANCE_CATEGORY_LABELS[cat]}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-subtle text-[11px] text-ink-muted">
                  <tr>
                    <th className="py-2 pr-3 font-medium">Date</th>
                    <th className="py-2 pr-3 font-medium">Description</th>
                    <th className="py-2 pr-3 font-medium">Category</th>
                    <th className="py-2 pr-3 font-medium text-right">Amount</th>
                    <th className="py-2 text-right font-medium">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-subtle">
                  {filteredTransactions.map((tx) => (
                    <tr key={tx.id} className="hover:bg-surface-elevated/40">
                      <td className="py-2 pr-3 font-mono text-ink-muted whitespace-nowrap">
                        {tx.dateIso}
                      </td>
                      <td className="py-2 pr-3 text-ink-primary">
                        <span>{tx.description}</span>
                        {tx.isTransfer && (
                          <span className="ml-1.5 rounded px-1.5 py-0.5 text-[11px] bg-brand-accent/15 text-brand-accent">
                            Transfer
                          </span>
                        )}
                        {tx.splits && tx.splits.length > 0 && (() => {
                          const rem = Math.abs(tx.amountMinor) - tx.splits.reduce((s, i) => s + i.amountMinor, 0);
                          return (
                            <p className="text-[11px] text-ink-muted">
                              {tx.splits.length} {tx.splits.length === 1 ? 'item' : 'items'} itemized
                              {rem > 0 ? ` · ${formatMinorUnits(rem, profile.currency)} unallocated` : ''}
                            </p>
                          );
                        })()}
                      </td>
                      <td className="py-2 pr-3">
                        <select
                          aria-label={`Category for ${tx.description}`}
                          value={tx.category}
                          onChange={(e) =>
                            onUpdateCategory(tx.id, e.target.value as FinanceTransactionCategory)
                          }
                          className="rounded border border-subtle bg-surface-canvas px-1.5 py-0.5 text-[11px] text-ink-secondary"
                        >
                          {FINANCE_TRANSACTION_CATEGORIES.map((cat) => (
                            <option key={cat} value={cat}>
                              {FINANCE_CATEGORY_LABELS[cat]}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td
                        className={`py-2 pr-3 font-mono text-right whitespace-nowrap ${
                          tx.amountMinor > 0 ? 'text-tone-ok' : 'text-ink-primary'
                        }`}
                      >
                        {formatMinorUnits(tx.amountMinor, profile.currency, { signed: true })}
                      </td>
                      <td className="py-2 text-right">
                        <div className="inline-flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingTx(tx)}
                            aria-label={`Edit ${tx.description}`}
                            className="rounded p-1 text-ink-muted hover:text-ink-primary hover:bg-surface-elevated cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteTransaction(tx.id)}
                            aria-label={`Delete ${tx.description}`}
                            className="rounded p-1 text-ink-muted hover:text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {transactions.length === 0 && !pendingTable && (
        <div className="rounded-xl border border-dashed border-subtle bg-surface-panel/40 p-8 text-center space-y-2">
          <p className="text-xs font-medium text-ink-primary">No bank transactions imported yet</p>
          <p className="text-[11px] text-ink-muted">
            Upload a bank CSV, paste rows directly, or click &ldquo;Load Sample Bank CSV&rdquo; to
            explore automated deduplication, transfer detection, and cash-flow syncing.
          </p>
        </div>
      )}

      <ModalDialog
        isOpen={clearModalOpen}
        ariaLabel="Confirm Clear Ledger"
        testId="finance-clear-ledger-modal"
        maxWidthClass="max-w-md"
        onClose={() => setClearModalOpen(false)}
      >
        <div className="p-5 space-y-4">
          <h2 className="text-sm font-semibold text-ink-primary">Clear All Ledger Transactions?</h2>
          <p className="text-xs text-ink-muted">
            This removes all {transactions.length} locally stored transactions from IndexedDB. Your
            profile balances and debts will not be affected.
          </p>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setClearModalOpen(false)}
              className="rounded-lg border border-subtle px-3 py-1.5 text-xs text-ink-secondary hover:bg-surface-elevated cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                setClearModalOpen(false);
                void onClearLedger();
              }}
              className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-rose-500 cursor-pointer"
            >
              Clear Ledger
            </button>
          </div>
        </div>
      </ModalDialog>

      <FinanceEditTransactionModal
        transaction={editingTx}
        accounts={accounts}
        currency={profile.currency}
        onClose={() => setEditingTx(null)}
        onSave={(prev, next, syncBalance) => {
          setEditingTx(null);
          onUpdateTransaction(prev, next, syncBalance);
        }}
      />
    </div>
  );
}
