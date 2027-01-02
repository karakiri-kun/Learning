import { Pencil, Trash2 } from 'lucide-react';
import {
  FINANCE_CATEGORY_LABELS,
  FINANCE_TRANSACTION_CATEGORIES,
  type FinanceTransaction,
  type FinanceTransactionCategory,
} from '../../utils/finance/financeLedgerTypes';
import { formatMinorUnits, type FinanceCurrencyCode } from '../../utils/finance/financeTypes';

interface FinanceLedgerTransactionsCardProps {
  transactions: readonly FinanceTransaction[];
  currency: FinanceCurrencyCode;
  searchQuery: string;
  categoryFilter: 'all' | FinanceTransactionCategory;
  onSearchQueryChange: (q: string) => void;
  onCategoryFilterChange: (cat: 'all' | FinanceTransactionCategory) => void;
  onUpdateCategory: (txId: string, category: FinanceTransactionCategory) => void;
  onEditTransaction: (tx: FinanceTransaction) => void;
  onDeleteTransaction: (txId: string) => void;
}

function renderSplitSubtitle(tx: FinanceTransaction, currency: FinanceCurrencyCode) {
  if (!tx.splits || tx.splits.length === 0) return null;
  const rem = Math.abs(tx.amountMinor) - tx.splits.reduce((s, i) => s + i.amountMinor, 0);
  return (
    <p className="text-[11px] text-ink-muted">
      {tx.splits.length} {tx.splits.length === 1 ? 'item' : 'items'} itemized
      {rem > 0 ? ` · ${formatMinorUnits(rem, currency)} unallocated` : ''}
    </p>
  );
}

export function FinanceLedgerTransactionsCard({
  transactions,
  currency,
  searchQuery,
  categoryFilter,
  onSearchQueryChange,
  onCategoryFilterChange,
  onUpdateCategory,
  onEditTransaction,
  onDeleteTransaction,
}: FinanceLedgerTransactionsCardProps) {
  return (
    <div className="rounded-xl border border-subtle bg-surface-panel p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-xs font-semibold text-ink-primary">
          Transactions ({transactions.length})
        </h3>
        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchQueryChange(e.target.value)}
            placeholder="Search description..."
            className="flex-1 sm:flex-none min-w-0 rounded-lg border border-subtle bg-surface-canvas px-2.5 py-1 text-xs text-ink-primary"
          />
          <select
            value={categoryFilter}
            onChange={(e) =>
              onCategoryFilterChange(e.target.value as 'all' | FinanceTransactionCategory)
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

      {/* Mobile Transaction Cards */}
      <div className="md:hidden space-y-2.5">
        {transactions.map((tx) => (
          <div
            key={tx.id}
            className="rounded-lg border border-subtle bg-surface-canvas/50 p-3 space-y-2"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0 flex-1">
                <p className="text-xs font-medium text-ink-primary break-words">
                  <span>{tx.description}</span>
                  {tx.isTransfer && (
                    <span className="ml-1.5 rounded px-1.5 py-0.5 text-[11px] bg-brand-accent/15 text-brand-accent">
                      Transfer
                    </span>
                  )}
                </p>
                {renderSplitSubtitle(tx, currency)}
              </div>
              <span
                className={`font-mono tabular-nums text-xs font-semibold whitespace-nowrap shrink-0 ${
                  tx.amountMinor > 0 ? 'text-tone-ok' : 'text-ink-primary'
                }`}
              >
                {formatMinorUnits(tx.amountMinor, currency, { signed: true })}
              </span>
            </div>

            <div className="flex items-center justify-between gap-2 pt-1 border-t border-subtle/60">
              <div className="flex items-center gap-2 min-w-0">
                <span className="font-mono text-[11px] text-ink-muted whitespace-nowrap">
                  {tx.dateIso}
                </span>
                <select
                  aria-label={`Category for ${tx.description}`}
                  value={tx.category}
                  onChange={(e) =>
                    onUpdateCategory(tx.id, e.target.value as FinanceTransactionCategory)
                  }
                  className="min-w-0 max-w-36 rounded border border-subtle bg-surface-canvas px-1.5 py-0.5 text-[11px] text-ink-secondary"
                >
                  {FINANCE_TRANSACTION_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {FINANCE_CATEGORY_LABELS[cat]}
                    </option>
                  ))}
                </select>
              </div>
              <div className="inline-flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => onEditTransaction(tx)}
                  aria-label={`Edit ${tx.description}`}
                  className="rounded p-1.5 text-ink-muted hover:text-ink-primary hover:bg-surface-elevated cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteTransaction(tx.id)}
                  aria-label={`Delete ${tx.description}`}
                  className="rounded p-1.5 text-ink-muted hover:text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Desktop Table */}
      <div className="hidden md:block overflow-x-auto">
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
            {transactions.map((tx) => (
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
                  {renderSplitSubtitle(tx, currency)}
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
                  {formatMinorUnits(tx.amountMinor, currency, { signed: true })}
                </td>
                <td className="py-2 text-right">
                  <div className="inline-flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => onEditTransaction(tx)}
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
  );
}
