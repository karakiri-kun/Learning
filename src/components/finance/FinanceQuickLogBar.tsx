import { memo, useCallback, useState, type KeyboardEvent } from 'react';
import { Plus } from 'lucide-react';
import { NumericDraftInput } from '../ui/NumericDraftInput';
import { SegmentedControl } from '../ui/SegmentedControl';
import { majorToMinor, type FinanceAccount } from '../../utils/finance/financeTypes';
import type {
  FinanceTransaction,
  FinanceTransactionCategory,
} from '../../utils/finance/financeLedgerTypes';

type QuickLogKind = 'expense' | 'income';

const KIND_OPTIONS: readonly { value: QuickLogKind; label: string; testId: string }[] = [
  { value: 'expense', label: 'Expense', testId: 'quick-log-expense' },
  { value: 'income', label: 'Income', testId: 'quick-log-income' },
];

const EXPENSE_CATEGORIES: readonly { value: FinanceTransactionCategory; label: string }[] = [
  { value: 'food', label: 'Food / Makan' },
  { value: 'transport', label: 'Transport' },
  { value: 'discretionary', label: 'Discretionary / Belanja' },
  { value: 'uncategorized', label: 'Uncategorized' },
  { value: 'housing', label: 'Housing / Kos' },
  { value: 'utilities', label: 'Utilities / Tagihan' },
  { value: 'healthcare', label: 'Healthcare / Kesehatan' },
  { value: 'debt_payment', label: 'Debt Payment / Cicilan' },
];

const INCOME_CATEGORIES: readonly { value: FinanceTransactionCategory; label: string }[] = [
  { value: 'income', label: 'Income / Pemasukan' },
];

interface FinanceQuickLogBarProps {
  accounts?: readonly FinanceAccount[];
  onQuickLogTransaction: (tx: FinanceTransaction) => void;
}

const FIELD_CLASS =
  'rounded-lg border border-subtle bg-surface-canvas px-3 py-1.5 text-xs text-ink-primary focus:border-brand-accent focus:outline-none';

export const FinanceQuickLogBar = memo(function FinanceQuickLogBar({
  accounts = [],
  onQuickLogTransaction,
}: FinanceQuickLogBarProps) {
  const [kind, setKind] = useState<QuickLogKind>('expense');
  const [amountMajor, setAmountMajor] = useState<number>(0);
  const [category, setCategory] = useState<FinanceTransactionCategory>('food');
  const [selectedAccount, setSelectedAccount] = useState<string>('');
  const [note, setNote] = useState('');

  const defaultAccountName =
    accounts.find((a) => a.isLiquid)?.name ?? accounts[0]?.name ?? '';
  const activeAccountLabel =
    selectedAccount && accounts.some((a) => a.name === selectedAccount)
      ? selectedAccount
      : selectedAccount === 'Unassigned'
        ? 'Unassigned'
        : defaultAccountName || 'Quick Log';

  const handleKindChange = useCallback((next: QuickLogKind) => {
    setKind(next);
    setCategory(next === 'income' ? 'income' : 'food');
  }, []);

  const handleSubmit = useCallback(() => {
    const absMinor = majorToMinor(Math.max(0, amountMajor), 'IDR');
    if (absMinor <= 0) return;

    const now = Date.now();
    const dateIso = new Date(now).toISOString().slice(0, 10);
    const trimmedNote = note.trim();
    const fallbackLabel = kind === 'income' ? 'Quick income log' : 'Quick expense log';
    const description = trimmedNote || fallbackLabel;
    const slug = description
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 24);

    const tx: FinanceTransaction = {
      id: `qlog-${dateIso}-${kind}-${category}-${absMinor}-${slug || 'entry'}-${now}`,
      dateIso,
      timestampMs: now,
      description,
      amountMinor: kind === 'income' ? absMinor : -absMinor,
      category,
      isTransfer: false,
      accountLabel: activeAccountLabel,
    };

    onQuickLogTransaction(tx);
    setAmountMajor(0);
    setNote('');
  }, [activeAccountLabel, amountMajor, category, kind, note, onQuickLogTransaction]);

  const handleNoteKeyDown = useCallback(
    (e: KeyboardEvent<HTMLInputElement>) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        handleSubmit();
      }
    },
    [handleSubmit]
  );

  const categories = kind === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  return (
    <div
      className="rounded-2xl border border-subtle bg-surface-panel px-4 py-3 flex flex-wrap items-center gap-2.5"
      data-testid="finance-quick-log-bar"
    >
      <SegmentedControl
        options={KIND_OPTIONS}
        value={kind}
        onChange={handleKindChange}
        ariaLabel="Quick log type"
        size="sm"
      />

      <NumericDraftInput
        value={amountMajor}
        min={0}
        integer
        onCommit={setAmountMajor}
        className={`${FIELD_CLASS} w-32`}
        aria-label="Amount (Rp)"
      />

      <select
        value={category}
        onChange={(e) => setCategory(e.target.value as FinanceTransactionCategory)}
        aria-label="Category"
        className={`${FIELD_CLASS} min-w-[160px]`}
      >
        {categories.map((cat) => (
          <option key={cat.value} value={cat.value}>
            {cat.label}
          </option>
        ))}
      </select>

      {accounts.length > 0 && (
        <select
          value={selectedAccount || defaultAccountName}
          onChange={(e) => setSelectedAccount(e.target.value)}
          aria-label="Account"
          className={`${FIELD_CLASS} min-w-[130px]`}
        >
          {accounts.map((acc) => (
            <option key={acc.id} value={acc.name}>
              {acc.name}
            </option>
          ))}
          <option value="Unassigned">Unassigned</option>
        </select>
      )}

      <input
        type="text"
        value={note}
        onChange={(e) => setNote(e.target.value)}
        onKeyDown={handleNoteKeyDown}
        placeholder={
          kind === 'income' ? 'Pembayaran proyek' : 'Makan siang / GoFood'
        }
        aria-label="Note"
        className={`${FIELD_CLASS} flex-1 min-w-[180px]`}
      />

      <button
        type="button"
        onClick={handleSubmit}
        disabled={amountMajor <= 0}
        className="inline-flex items-center gap-1.5 rounded-lg bg-brand-accent px-3.5 py-1.5 text-xs font-semibold text-surface-canvas hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer shrink-0"
      >
        <Plus className="w-3.5 h-3.5" aria-hidden="true" />
        Log
      </button>
    </div>
  );
});
