import { memo, useCallback } from 'react';
import { Plus, X } from 'lucide-react';
import { NumericDraftInput } from '../ui/NumericDraftInput';
import {
  FINANCE_CATEGORY_LABELS,
  FINANCE_TRANSACTION_CATEGORIES,
  type FinanceSplitCategory,
  type FinanceTransactionSplit,
} from '../../utils/finance/financeLedgerTypes';
import {
  formatMinorUnits,
  majorToMinor,
  minorToMajor,
  type FinanceCurrencyCode,
} from '../../utils/finance/financeTypes';

const SPLIT_CATEGORIES: readonly FinanceSplitCategory[] = FINANCE_TRANSACTION_CATEGORIES.filter(
  (c): c is FinanceSplitCategory => c !== 'mixed' && c !== 'transfer' && c !== 'income'
);

interface FinanceReceiptSplitsEditorProps {
  totalMinor: number;
  splits: readonly FinanceTransactionSplit[];
  onChange: (next: FinanceTransactionSplit[]) => void;
  currency?: FinanceCurrencyCode;
}

const INPUT_CLASS =
  'rounded-lg border border-subtle bg-surface-canvas px-2.5 py-1.5 text-xs text-ink-primary focus:border-brand-accent focus:outline-none';

export const FinanceReceiptSplitsEditor = memo(function FinanceReceiptSplitsEditor({
  totalMinor,
  splits,
  onChange,
  currency = 'IDR',
}: FinanceReceiptSplitsEditorProps) {
  const safeTotal = Math.max(0, Math.round(totalMinor));
  const allocatedMinor = splits.reduce(
    (sum, s) => sum + (Number.isFinite(s.amountMinor) && s.amountMinor > 0 ? Math.round(s.amountMinor) : 0),
    0
  );
  const remainingMinor = safeTotal - allocatedMinor;
  const isOverAllocated = remainingMinor < 0;

  const handleAddItem = useCallback(() => {
    const id = `split-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    onChange([
      ...splits,
      {
        id,
        label: '',
        category: 'food',
        amountMinor: 0,
      },
    ]);
  }, [splits, onChange]);

  const handleUpdate = useCallback(
    (id: string, patch: Partial<FinanceTransactionSplit>) => {
      onChange(splits.map((s) => (s.id === id ? { ...s, ...patch } : s)));
    },
    [splits, onChange]
  );

  const handleRemove = useCallback(
    (id: string) => {
      onChange(splits.filter((s) => s.id !== id));
    },
    [splits, onChange]
  );

  return (
    <div className="space-y-2.5" data-testid="finance-receipt-splits-editor">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] font-medium text-ink-secondary">
          Receipt Breakdown (Optional)
        </span>
        <span
          className={`text-[11px] font-mono tabular-nums ${
            isOverAllocated ? 'text-rose-400' : 'text-ink-muted'
          }`}
        >
          Allocated: {formatMinorUnits(allocatedMinor, currency)} /{' '}
          {formatMinorUnits(safeTotal, currency)} ·{' '}
          {isOverAllocated
            ? `Over by ${formatMinorUnits(Math.abs(remainingMinor), currency)}`
            : `Remaining (Mixed): ${formatMinorUnits(remainingMinor, currency)}`}
        </span>
      </div>

      {splits.length > 0 && (
        <div className="space-y-2">
          {splits.map((split) => (
            <div
              key={split.id}
              className="grid grid-cols-1 sm:grid-cols-[1fr_170px_140px_auto] items-end gap-2"
            >
              <label className="flex flex-col gap-1">
                <span className="text-[11px] font-medium text-ink-muted">Item</span>
                <input
                  type="text"
                  value={split.label}
                  onChange={(e) => handleUpdate(split.id, { label: e.target.value })}
                  placeholder="e.g., Groceries, Soap"
                  className={INPUT_CLASS}
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="text-[11px] font-medium text-ink-muted">Category</span>
                <select
                  value={split.category}
                  onChange={(e) =>
                    handleUpdate(split.id, {
                      category: e.target.value as FinanceSplitCategory,
                    })
                  }
                  className={INPUT_CLASS}
                >
                  {SPLIT_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {FINANCE_CATEGORY_LABELS[cat]}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1">
                <span className="text-[11px] font-medium text-ink-muted">Amount ({currency})</span>
                <NumericDraftInput
                  value={minorToMajor(split.amountMinor, currency)}
                  min={0}
                  integer
                  onCommit={(major) =>
                    handleUpdate(split.id, {
                      amountMinor: majorToMinor(Math.max(0, major), currency),
                    })
                  }
                  className={`${INPUT_CLASS} font-mono tabular-nums`}
                  aria-label="Split amount"
                />
              </label>

              <button
                type="button"
                onClick={() => handleRemove(split.id)}
                aria-label={`Remove ${split.label || 'item'}`}
                className="inline-flex h-[30px] w-[30px] items-center justify-center rounded-lg border border-subtle text-ink-muted hover:text-rose-400 hover:bg-rose-500/10 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>
      )}

      <div>
        <button
          type="button"
          onClick={handleAddItem}
          className="inline-flex items-center gap-1.5 rounded-lg border border-subtle px-2.5 py-1 text-[11px] font-medium text-ink-secondary hover:bg-surface-elevated cursor-pointer"
        >
          <Plus className="w-3 h-3" aria-hidden="true" />
          Add Item
        </button>
      </div>
    </div>
  );
});
