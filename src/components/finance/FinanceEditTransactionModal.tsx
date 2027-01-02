import { useCallback, useEffect, useMemo, useState } from 'react';
import { ModalDialog } from '../ui/ModalDialog';
import { NumericDraftInput } from '../ui/NumericDraftInput';
import { SegmentedControl } from '../ui/SegmentedControl';
import { FinanceReceiptSplitsEditor } from './FinanceReceiptSplitsEditor';
import {
  FINANCE_CATEGORY_LABELS,
  FINANCE_TRANSACTION_CATEGORIES,
  type FinanceTransaction,
  type FinanceTransactionCategory,
  type FinanceTransactionSplit,
} from '../../utils/finance/financeLedgerTypes';
import {
  majorToMinor,
  minorToMajor,
  type FinanceAccount,
  type FinanceCurrencyCode,
} from '../../utils/finance/financeTypes';

type TxDirection = 'expense' | 'income';

const DIRECTION_OPTIONS: readonly { value: TxDirection; label: string }[] = [
  { value: 'expense', label: 'Expense' },
  { value: 'income', label: 'Income' },
];

const FIELD_CLASS =
  'rounded-lg border border-subtle bg-surface-canvas px-3 py-1.5 text-xs text-ink-primary focus:border-brand-accent focus:outline-none';

interface FinanceEditTransactionModalProps {
  transaction: FinanceTransaction | null;
  accounts: readonly FinanceAccount[];
  currency: FinanceCurrencyCode;
  onClose: () => void;
  onSave: (
    prev: FinanceTransaction,
    next: FinanceTransaction,
    syncAccountBalance: boolean
  ) => void;
}

export function FinanceEditTransactionModal({
  transaction,
  accounts,
  currency,
  onClose,
  onSave,
}: FinanceEditTransactionModalProps) {
  const [dateIso, setDateIso] = useState('');
  const [description, setDescription] = useState('');
  const [amountMajor, setAmountMajor] = useState(0);
  const [direction, setDirection] = useState<TxDirection>('expense');
  const [category, setCategory] = useState<FinanceTransactionCategory>('uncategorized');
  const [accountLabel, setAccountLabel] = useState('Unassigned');
  const [splits, setSplits] = useState<FinanceTransactionSplit[]>([]);
  const [syncAccountBalance, setSyncAccountBalance] = useState(true);

  useEffect(() => {
    if (!transaction) return;
    setDateIso(transaction.dateIso);
    setDescription(transaction.description);
    setAmountMajor(minorToMajor(Math.abs(transaction.amountMinor), currency));
    setDirection(transaction.amountMinor > 0 ? 'income' : 'expense');
    setCategory(transaction.category);
    setAccountLabel(transaction.accountLabel || 'Unassigned');
    setSplits(transaction.splits ? transaction.splits.map((s) => ({ ...s })) : []);
    setSyncAccountBalance(true);
  }, [transaction, currency]);

  const absMinor = useMemo(
    () => majorToMinor(Math.max(0, amountMajor), currency),
    [amountMajor, currency]
  );

  const nextSignedMinor = useMemo(
    () => (direction === 'income' ? absMinor : -absMinor),
    [direction, absMinor]
  );

  const splitsTotalMinor = useMemo(
    () =>
      splits.reduce(
        (sum, s) =>
          sum + (Number.isFinite(s.amountMinor) && s.amountMinor > 0 ? Math.round(s.amountMinor) : 0),
        0
      ),
    [splits]
  );

  const isSplitsOverAllocated =
    category === 'mixed' && direction === 'expense' && splitsTotalMinor > absMinor;

  const accountOptions = useMemo(() => {
    const names = new Set<string>(accounts.map((a) => a.name));
    if (accountLabel && accountLabel !== 'Unassigned' && !names.has(accountLabel)) {
      names.add(accountLabel);
    }
    return Array.from(names);
  }, [accounts, accountLabel]);

  const shouldOfferBalanceSync = useMemo(() => {
    if (!transaction) return false;
    const amountChanged = nextSignedMinor !== transaction.amountMinor;
    const accountChanged = accountLabel !== transaction.accountLabel;
    if (!amountChanged && !accountChanged) return false;
    return accounts.some(
      (a) => a.name === transaction.accountLabel || a.name === accountLabel
    );
  }, [transaction, nextSignedMinor, accountLabel, accounts]);

  const handleCategoryChange = useCallback((nextCategory: FinanceTransactionCategory) => {
    setCategory(nextCategory);
    if (nextCategory !== 'mixed') {
      setSplits([]);
    }
  }, []);

  const handleSave = useCallback(() => {
    if (!transaction) return;
    const trimmedDesc = description.trim();
    if (!trimmedDesc || absMinor <= 0 || isSplitsOverAllocated) return;

    const validDateIso = /^\d{4}-\d{2}-\d{2}$/.test(dateIso) ? dateIso : transaction.dateIso;
    const nextTimestampMs =
      validDateIso === transaction.dateIso
        ? transaction.timestampMs
        : new Date(`${validDateIso}T12:00:00Z`).getTime();

    const isTransfer = category === 'transfer';
    const validSplits =
      category === 'mixed' && direction === 'expense' && !isTransfer
        ? splits
            .filter((s) => Number.isFinite(s.amountMinor) && s.amountMinor > 0)
            .map((s) => ({
              ...s,
              label: s.label.trim() || FINANCE_CATEGORY_LABELS[s.category],
              amountMinor: Math.round(s.amountMinor),
            }))
        : [];

    const nextTx: FinanceTransaction = {
      ...transaction,
      dateIso: validDateIso,
      timestampMs: nextTimestampMs,
      description: trimmedDesc,
      amountMinor: nextSignedMinor,
      category,
      isTransfer,
      transferPairId: isTransfer ? transaction.transferPairId : undefined,
      accountLabel: accountLabel || 'Unassigned',
      splits: validSplits.length > 0 ? validSplits : undefined,
    };

    onSave(transaction, nextTx, shouldOfferBalanceSync && syncAccountBalance);
  }, [
    transaction,
    description,
    absMinor,
    isSplitsOverAllocated,
    dateIso,
    category,
    direction,
    splits,
    nextSignedMinor,
    accountLabel,
    shouldOfferBalanceSync,
    syncAccountBalance,
    onSave,
  ]);

  const isDisabled = !description.trim() || absMinor <= 0 || isSplitsOverAllocated;

  return (
    <ModalDialog
      isOpen={Boolean(transaction)}
      ariaLabel="Edit Transaction"
      testId="finance-edit-transaction-modal"
      maxWidthClass="max-w-xl"
      onClose={onClose}
    >
      <div className="p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-ink-primary">Edit Transaction</h2>
          {transaction && !transaction.isTransfer && (
            <SegmentedControl
              options={DIRECTION_OPTIONS}
              value={direction}
              onChange={(next) => {
                setDirection(next);
                if (next === 'income') {
                  setSplits([]);
                }
              }}
              ariaLabel="Transaction direction"
              size="sm"
            />
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="flex flex-col gap-1">
            <span className="text-[11px] font-medium text-ink-muted">Date</span>
            <input
              type="date"
              value={dateIso}
              onChange={(e) => setDateIso(e.target.value)}
              className={`${FIELD_CLASS} font-mono`}
            />
          </label>

          <label className="flex flex-col gap-1">
            <span className="text-[11px] font-medium text-ink-muted">Amount ({currency})</span>
            <NumericDraftInput
              value={amountMajor}
              min={0}
              integer
              onCommit={setAmountMajor}
              className={`${FIELD_CLASS} font-mono tabular-nums`}
              aria-label={`Amount (${currency})`}
            />
          </label>

          <label className="flex flex-col gap-1 sm:col-span-2">
            <span className="text-[11px] font-medium text-ink-muted">Description</span>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Transaction description"
              className={FIELD_CLASS}
            />
          </label>

          <label className="flex flex-col gap-1">
            <span className="text-[11px] font-medium text-ink-muted">Category</span>
            <select
              value={category}
              onChange={(e) =>
                handleCategoryChange(e.target.value as FinanceTransactionCategory)
              }
              className={FIELD_CLASS}
            >
              {FINANCE_TRANSACTION_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {FINANCE_CATEGORY_LABELS[cat]}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1">
            <span className="text-[11px] font-medium text-ink-muted">Account</span>
            <select
              value={accountLabel}
              onChange={(e) => setAccountLabel(e.target.value)}
              className={FIELD_CLASS}
            >
              {accountOptions.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
              <option value="Unassigned">Unassigned</option>
            </select>
          </label>
        </div>

        {category === 'mixed' && direction === 'expense' && (
          <div className="pt-3 border-t border-subtle">
            <FinanceReceiptSplitsEditor
              totalMinor={absMinor}
              splits={splits}
              onChange={setSplits}
              currency={currency}
            />
          </div>
        )}

        {shouldOfferBalanceSync && (
          <label className="flex items-center gap-2 text-xs text-ink-secondary cursor-pointer">
            <input
              type="checkbox"
              checked={syncAccountBalance}
              onChange={(e) => setSyncAccountBalance(e.target.checked)}
              className="rounded border-subtle bg-surface-canvas"
            />
            <span>Sync linked account balance by the difference</span>
          </label>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-subtle px-3 py-1.5 text-xs text-ink-secondary hover:bg-surface-elevated cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={isDisabled}
            className="rounded-lg bg-brand-accent px-3.5 py-1.5 text-xs font-semibold text-surface-canvas hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            Save Changes
          </button>
        </div>
      </div>
    </ModalDialog>
  );
}
