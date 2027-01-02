import { memo, useCallback, useState, type KeyboardEvent } from 'react';
import { ArrowLeftRight, Plus } from 'lucide-react';
import { NumericDraftInput } from '../ui/NumericDraftInput';
import { SegmentedControl } from '../ui/SegmentedControl';
import { FinanceReceiptSplitsEditor } from './FinanceReceiptSplitsEditor';
import { majorToMinor, type FinanceAccount } from '../../utils/finance/financeTypes';
import {
  FINANCE_CATEGORY_LABELS,
  type FinanceTransaction,
  type FinanceTransactionCategory,
  type FinanceTransactionSplit,
} from '../../utils/finance/financeLedgerTypes';

type QuickLogKind = 'expense' | 'income' | 'transfer';

const KIND_OPTIONS: readonly { value: QuickLogKind; label: string; testId: string }[] = [
  { value: 'expense', label: 'Expense', testId: 'quick-log-expense' },
  { value: 'income', label: 'Income', testId: 'quick-log-income' },
  { value: 'transfer', label: 'Transfer', testId: 'quick-log-transfer' },
];

const EXPENSE_CATEGORIES: readonly { value: FinanceTransactionCategory; label: string }[] = [
  { value: 'food', label: 'Food & Dining' },
  { value: 'transport', label: 'Transport' },
  { value: 'household_care', label: 'Household & Personal Care' },
  { value: 'discretionary', label: 'Shopping & Lifestyle' },
  { value: 'entertainment', label: 'Entertainment & Culture' },
  { value: 'giving', label: 'Giving & Gratitude' },
  { value: 'mixed', label: 'Mixed Receipt' },
  { value: 'uncategorized', label: 'Uncategorized' },
  { value: 'housing', label: 'Housing & Rent' },
  { value: 'utilities', label: 'Utilities & Bills' },
  { value: 'healthcare', label: 'Healthcare' },
  { value: 'debt_payment', label: 'Debt Payment' },
];

const INCOME_CATEGORIES: readonly { value: FinanceTransactionCategory; label: string }[] = [
  { value: 'income', label: 'Income' },
];

interface FinanceQuickLogBarProps {
  accounts?: readonly FinanceAccount[];
  onQuickLogTransaction: (tx: FinanceTransaction) => void;
  onTransferAccounts?: (params: {
    fromAccountId: string;
    toAccountId: string;
    amountMinor: number;
    feeMinor?: number;
    note?: string;
  }) => void;
}

const FIELD_CLASS =
  'rounded-lg border border-subtle bg-surface-canvas px-3 py-1.5 text-xs text-ink-primary focus:border-brand-accent focus:outline-none';

export const FinanceQuickLogBar = memo(function FinanceQuickLogBar({
  accounts = [],
  onQuickLogTransaction,
  onTransferAccounts,
}: FinanceQuickLogBarProps) {
  const [kind, setKind] = useState<QuickLogKind>('expense');
  const [amountMajor, setAmountMajor] = useState<number>(0);
  const [feeMajor, setFeeMajor] = useState<number>(0);
  const [category, setCategory] = useState<FinanceTransactionCategory>('food');
  const [selectedAccount, setSelectedAccount] = useState<string>('');
  const [fromAccountId, setFromAccountId] = useState<string>('');
  const [toAccountId, setToAccountId] = useState<string>('');
  const [note, setNote] = useState('');
  const [splits, setSplits] = useState<FinanceTransactionSplit[]>([]);

  const absMinor = majorToMinor(Math.max(0, amountMajor), 'IDR');
  const splitsTotalMinor = splits.reduce(
    (sum, s) =>
      sum + (Number.isFinite(s.amountMinor) && s.amountMinor > 0 ? Math.round(s.amountMinor) : 0),
    0
  );
  const isSplitsOverAllocated =
    kind === 'expense' && category === 'mixed' && splitsTotalMinor > absMinor;

  const defaultAccountName =
    accounts.find((a) => a.isLiquid)?.name ?? accounts[0]?.name ?? '';
  const activeAccountLabel =
    selectedAccount && accounts.some((a) => a.name === selectedAccount)
      ? selectedAccount
      : selectedAccount === 'Unassigned'
        ? 'Unassigned'
        : defaultAccountName || 'Quick Log';

  const activeFromId =
    fromAccountId && accounts.some((a) => a.id === fromAccountId)
      ? fromAccountId
      : accounts[0]?.id ?? '';
  const fallbackToAccount = accounts.find((a) => a.id !== activeFromId);
  const activeToId =
    toAccountId && toAccountId !== activeFromId && accounts.some((a) => a.id === toAccountId)
      ? toAccountId
      : fallbackToAccount?.id ?? '';

  const handleKindChange = useCallback((next: QuickLogKind) => {
    setKind(next);
    if (next === 'income') {
      setCategory('income');
      setSplits([]);
    } else if (next === 'expense') {
      setCategory('food');
      setSplits([]);
    } else {
      setSplits([]);
    }
  }, []);

  const handleSubmit = useCallback(() => {
    if (absMinor <= 0 || isSplitsOverAllocated) return;

    if (kind === 'transfer') {
      if (!onTransferAccounts || !activeFromId || !activeToId || activeFromId === activeToId) return;
      const feeMinor = majorToMinor(Math.max(0, feeMajor), 'IDR');
      onTransferAccounts({
        fromAccountId: activeFromId,
        toAccountId: activeToId,
        amountMinor: absMinor,
        feeMinor: feeMinor > 0 ? feeMinor : undefined,
        note: note.trim() || undefined,
      });
      setAmountMajor(0);
      setFeeMajor(0);
      setNote('');
      return;
    }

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

    const validSplits =
      kind === 'expense' && category === 'mixed'
        ? splits
            .filter((s) => Number.isFinite(s.amountMinor) && s.amountMinor > 0)
            .map((s) => ({
              ...s,
              label: s.label.trim() || FINANCE_CATEGORY_LABELS[s.category],
              amountMinor: Math.round(s.amountMinor),
            }))
        : [];

    const tx: FinanceTransaction = {
      id: `qlog-${dateIso}-${kind}-${category}-${absMinor}-${slug || 'entry'}-${now}`,
      dateIso,
      timestampMs: now,
      description,
      amountMinor: kind === 'income' ? absMinor : -absMinor,
      category,
      isTransfer: false,
      accountLabel: activeAccountLabel,
      ...(validSplits.length > 0 ? { splits: validSplits } : {}),
    };

    onQuickLogTransaction(tx);
    setAmountMajor(0);
    setNote('');
    setSplits([]);
  }, [
    absMinor,
    activeAccountLabel,
    activeFromId,
    activeToId,
    category,
    feeMajor,
    isSplitsOverAllocated,
    kind,
    note,
    onQuickLogTransaction,
    onTransferAccounts,
    splits,
  ]);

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
  const isTransferDisabled =
    kind === 'transfer' &&
    (!onTransferAccounts || accounts.length < 2 || !activeFromId || !activeToId || amountMajor <= 0);

  return (
    <div
      className="rounded-2xl border border-subtle bg-surface-panel px-4 py-3 grid grid-cols-2 sm:grid-cols-4 md:flex md:flex-wrap md:items-end gap-2.5"
      data-testid="finance-quick-log-bar"
    >
      <div className="col-span-2 sm:col-span-4 md:w-auto">
        <SegmentedControl
          options={KIND_OPTIONS}
          value={kind}
          onChange={handleKindChange}
          ariaLabel="Quick log type"
          size="sm"
          className="w-full md:w-auto"
        />
      </div>

      {kind === 'transfer' ? (
        accounts.length < 2 ? (
          <p className="col-span-2 sm:col-span-4 text-xs text-ink-muted" data-testid="quick-log-transfer-hint">
            Add at least 2 accounts below to record account-to-account transfers.
          </p>
        ) : (
          <>
            <select
              value={activeFromId}
              onChange={(e) => {
                const nextFrom = e.target.value;
                setFromAccountId(nextFrom);
                if (nextFrom === activeToId) {
                  const other = accounts.find((a) => a.id !== nextFrom);
                  if (other) setToAccountId(other.id);
                }
              }}
              aria-label="From account"
              className={`${FIELD_CLASS} w-full md:w-auto md:min-w-[125px]`}
            >
              {accounts.map((acc) => (
                <option key={acc.id} value={acc.id}>
                  From: {acc.name}
                </option>
              ))}
            </select>

            <select
              value={activeToId}
              onChange={(e) => setToAccountId(e.target.value)}
              aria-label="To account"
              className={`${FIELD_CLASS} w-full md:w-auto md:min-w-[125px]`}
            >
              {accounts
                .filter((acc) => acc.id !== activeFromId)
                .map((acc) => (
                  <option key={acc.id} value={acc.id}>
                    To: {acc.name}
                  </option>
                ))}
            </select>

            <label className="flex flex-col gap-1 w-full md:w-auto">
              <span className="text-[11px] font-medium text-ink-muted">Amount (IDR)</span>
              <NumericDraftInput
                value={amountMajor}
                min={0}
                integer
                onCommit={setAmountMajor}
                className={`${FIELD_CLASS} w-full md:w-32 font-mono tabular-nums`}
                aria-label="Amount (IDR)"
              />
            </label>

            <label className="flex flex-col gap-1 w-full md:w-auto">
              <span className="text-[11px] font-medium text-ink-muted">Admin Fee (IDR)</span>
              <NumericDraftInput
                value={feeMajor}
                min={0}
                integer
                onCommit={setFeeMajor}
                className={`${FIELD_CLASS} w-full md:w-28 font-mono tabular-nums`}
                aria-label="Admin Fee (IDR)"
              />
            </label>

            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              onKeyDown={handleNoteKeyDown}
              placeholder="Note (optional)"
              aria-label="Note"
              className={`${FIELD_CLASS} col-span-2 sm:col-span-4 md:flex-1 md:min-w-[140px]`}
            />

            <button
              type="button"
              onClick={handleSubmit}
              disabled={isTransferDisabled}
              className="col-span-2 sm:col-span-4 md:w-auto inline-flex items-center justify-center gap-1.5 rounded-lg bg-brand-accent px-3.5 py-2 md:py-1.5 text-xs font-semibold text-surface-canvas hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer shrink-0"
            >
              <ArrowLeftRight className="w-3.5 h-3.5" aria-hidden="true" />
              Transfer
            </button>
          </>
        )
      ) : (
        <>
          <label className="flex flex-col gap-1 w-full md:w-auto">
            <span className="text-[11px] font-medium text-ink-muted">Amount (IDR)</span>
            <NumericDraftInput
              value={amountMajor}
              min={0}
              integer
              onCommit={setAmountMajor}
              className={`${FIELD_CLASS} w-full md:w-32 font-mono tabular-nums`}
              aria-label="Amount (IDR)"
            />
          </label>

          <select
            value={category}
            onChange={(e) => {
              const nextCat = e.target.value as FinanceTransactionCategory;
              setCategory(nextCat);
              if (nextCat !== 'mixed') setSplits([]);
            }}
            aria-label="Category"
            className={`${FIELD_CLASS} w-full md:w-auto md:min-w-[160px]`}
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
              className={`${FIELD_CLASS} col-span-2 sm:col-span-2 md:w-auto md:min-w-[130px]`}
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
              kind === 'income' ? 'e.g., Client invoice / Freelance payout' : 'e.g., Lunch / Delivery'
            }
            aria-label="Note"
            className={`${FIELD_CLASS} col-span-2 sm:col-span-4 md:flex-1 md:min-w-[180px]`}
          />

          <button
            type="button"
            onClick={handleSubmit}
            disabled={amountMajor <= 0 || isSplitsOverAllocated}
            className="col-span-2 sm:col-span-4 md:w-auto inline-flex items-center justify-center gap-1.5 rounded-lg bg-brand-accent px-3.5 py-2 md:py-1.5 text-xs font-semibold text-surface-canvas hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer shrink-0"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            Log
          </button>

          {kind === 'expense' && category === 'mixed' && (
            <div className="col-span-2 sm:col-span-4 w-full pt-2 border-t border-subtle">
              <FinanceReceiptSplitsEditor
                totalMinor={absMinor}
                splits={splits}
                onChange={setSplits}
                currency="IDR"
              />
            </div>
          )}
        </>
      )}
    </div>
  );
});
