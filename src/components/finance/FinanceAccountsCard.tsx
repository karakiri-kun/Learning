import { memo, useCallback, useEffect, useMemo, useState, type KeyboardEvent } from 'react';
import { Plus, Wallet } from 'lucide-react';
import { ModalDialog } from '../ui/ModalDialog';
import { MorphingNumericField } from '../ui/MorphingNumericField';
import { NumericDraftInput } from '../ui/NumericDraftInput';
import {
  formatMinorUnits,
  isLiquidAccountType,
  majorToMinor,
  minorToMajor,
  syncProfileBalancesFromAccounts,
  type FinanceAccount,
  type FinanceAccountType,
  type FinanceProfile,
} from '../../utils/finance/financeTypes';

const ACCOUNT_TYPE_OPTIONS: readonly { value: FinanceAccountType; label: string }[] = [
  { value: 'bank', label: 'Bank' },
  { value: 'ewallet', label: 'E-Wallet' },
  { value: 'cash', label: 'Cash' },
  { value: 'investment', label: 'Investment' },
];

const ACCOUNT_TYPE_BADGE: Record<FinanceAccountType, string> = {
  bank: 'border-subtle bg-surface-canvas text-ink-secondary',
  ewallet: 'border-subtle bg-surface-canvas text-ink-secondary',
  cash: 'border-subtle bg-surface-canvas text-ink-secondary',
  investment: 'border-subtle bg-surface-canvas text-ink-secondary',
};

const ACCOUNT_TYPE_LABEL: Record<FinanceAccountType, string> = {
  bank: 'Bank',
  ewallet: 'E-Wallet',
  cash: 'Cash',
  investment: 'Investment',
};

const INPUT_CLASS =
  'rounded-lg border border-subtle bg-surface-canvas px-3 py-1.5 text-xs text-ink-primary focus:border-brand-accent focus:outline-none';

interface FinanceAccountsCardProps {
  profile: FinanceProfile;
  onChange: (next: FinanceProfile) => void;
  onCloseAccount?: (accountId: string, transferToAccountId: string | null) => void;
}

export const FinanceAccountsCard = memo(function FinanceAccountsCard({
  profile,
  onChange,
  onCloseAccount,
}: FinanceAccountsCardProps) {
  const [name, setName] = useState('');
  const [type, setType] = useState<FinanceAccountType>('bank');
  const [balanceMajor, setBalanceMajor] = useState<number>(0);
  const [closingAccount, setClosingAccount] = useState<FinanceAccount | null>(null);
  const [transferToId, setTransferToId] = useState<string>('');
  const [isManaging, setIsManaging] = useState(false);

  useEffect(() => {
    if (profile.accounts.length === 0 && isManaging) {
      setIsManaging(false);
    }
  }, [profile.accounts.length, isManaging]);

  const totals = useMemo(() => {
    let liquid = 0;
    let invested = 0;
    for (const acc of profile.accounts) {
      if (acc.isLiquid) liquid += acc.balanceMinor;
      else invested += acc.balanceMinor;
    }
    return { liquid, invested };
  }, [profile.accounts]);

  const handleBalanceChange = useCallback(
    (id: string, majorValue: number) => {
      const nextAccounts = profile.accounts.map((acc) =>
        acc.id === id ? { ...acc, balanceMinor: majorToMinor(Math.max(0, majorValue), 'IDR') } : acc
      );
      onChange(syncProfileBalancesFromAccounts({ ...profile, accounts: nextAccounts }));
    },
    [profile, onChange]
  );

  const openCloseModal = useCallback(
    (acc: FinanceAccount) => {
      const firstOther = profile.accounts.find((other) => other.id !== acc.id);
      setClosingAccount(acc);
      setTransferToId(acc.balanceMinor > 0 && firstOther ? firstOther.id : '');
    },
    [profile.accounts]
  );

  const handleConfirmClose = useCallback(() => {
    if (!closingAccount) return;
    const destId = transferToId || null;
    if (onCloseAccount) {
      onCloseAccount(closingAccount.id, destId);
    } else {
      const nextAccounts = profile.accounts.filter((acc) => acc.id !== closingAccount.id);
      onChange(syncProfileBalancesFromAccounts({ ...profile, accounts: nextAccounts }));
    }
    setClosingAccount(null);
    setTransferToId('');
  }, [closingAccount, onChange, onCloseAccount, profile, transferToId]);

  const otherAccountsForClose = useMemo(
    () =>
      closingAccount
        ? profile.accounts.filter((acc) => acc.id !== closingAccount.id)
        : [],
    [closingAccount, profile.accounts]
  );

  const linkedGoalsCount = useMemo(
    () =>
      closingAccount
        ? profile.goals.filter((g) => g.linkedAccountId === closingAccount.id).length
        : 0,
    [closingAccount, profile.goals]
  );

  const handleAdd = useCallback(() => {
    const trimmed = name.trim();
    if (!trimmed) return;
    const slug = trimmed
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 20);
    const newAccount: FinanceAccount = {
      id: `acc-${slug || 'item'}-${Date.now()}`,
      name: trimmed,
      type,
      balanceMinor: majorToMinor(Math.max(0, balanceMajor), 'IDR'),
      isLiquid: isLiquidAccountType(type),
    };
    const nextAccounts = [...profile.accounts, newAccount];
    onChange(syncProfileBalancesFromAccounts({ ...profile, accounts: nextAccounts }));
    setName('');
    setBalanceMajor(0);
  }, [name, type, balanceMajor, profile, onChange]);

  const handleNameKeyDown = useCallback(
    (e: KeyboardEvent<HTMLInputElement>) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        handleAdd();
      }
    },
    [handleAdd]
  );

  return (
    <div
      className="rounded-2xl border border-subtle bg-surface-panel p-5 space-y-4"
      data-testid="finance-accounts-card"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-2 min-w-0">
          <Wallet className="w-4 h-4 text-ink-secondary mt-0.5 shrink-0" aria-hidden="true" />
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-ink-primary">Financial Accounts</h2>
            <p className="text-xs text-ink-muted">
              Track banks, e-wallets, cash, and investments. Balances auto-aggregate into Net Worth and Runway.
            </p>
          </div>
        </div>
        <div className="flex items-start gap-3 shrink-0">
          {profile.accounts.length > 0 && (
            <button
              type="button"
              onClick={() => setIsManaging((prev) => !prev)}
              className="text-xs text-ink-muted hover:text-ink-primary rounded-lg border border-subtle px-2.5 py-1 cursor-pointer"
            >
              {isManaging ? 'Done' : 'Manage'}
            </button>
          )}
          <div className="text-right">
            <div
              className="text-lg font-semibold font-mono tabular-nums text-ink-primary leading-tight"
              data-testid="finance-accounts-focal-total"
            >
              {formatMinorUnits(totals.liquid + totals.invested, 'IDR')}
            </div>
            <div className="text-[11px] text-ink-muted tabular-nums">
              {totals.invested > 0
                ? `Liquid ${formatMinorUnits(totals.liquid, 'IDR')} · Invested ${formatMinorUnits(totals.invested, 'IDR')} · ${profile.accounts.length} ${profile.accounts.length === 1 ? 'account' : 'accounts'}`
                : `Liquid cash · ${profile.accounts.length} ${profile.accounts.length === 1 ? 'account' : 'accounts'}`}
            </div>
          </div>
        </div>
      </div>

      {profile.accounts.length > 0 && (
        <div className="space-y-2">
          {profile.accounts.map((acc) => (
            <div
              key={acc.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-subtle bg-surface-canvas/60 px-3.5 py-2.5"
              data-testid={`finance-account-row-${acc.id}`}
            >
              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                <span
                  className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium shrink-0 ${ACCOUNT_TYPE_BADGE[acc.type]}`}
                >
                  {ACCOUNT_TYPE_LABEL[acc.type]}
                </span>
                <span className="text-xs font-medium text-ink-primary truncate">{acc.name}</span>
                {isManaging && (
                  <span className="text-xs text-ink-muted shrink-0">
                    <MorphingNumericField
                      mode="display"
                      value={minorToMajor(acc.balanceMinor, 'IDR')}
                      formatDisplay={(v) => formatMinorUnits(majorToMinor(v, 'IDR'), 'IDR')}
                      integer
                      min={0}
                      onCommit={(v) => handleBalanceChange(acc.id, v)}
                      ariaLabel={`Balance for ${acc.name}`}
                    />
                  </span>
                )}
              </div>

              {isManaging ? (
                <button
                  type="button"
                  onClick={() => openCloseModal(acc)}
                  title={`Close ${acc.name}`}
                  aria-label={`Close ${acc.name}`}
                  className="text-xs text-rose-400 border border-rose-500/30 hover:bg-rose-500/10 rounded-lg px-2.5 py-1 cursor-pointer shrink-0"
                >
                  Close
                </button>
              ) : (
                <div className="shrink-0">
                  <MorphingNumericField
                    mode="morph"
                    value={minorToMajor(acc.balanceMinor, 'IDR')}
                    formatDisplay={(v) => formatMinorUnits(majorToMinor(v, 'IDR'), 'IDR')}
                    integer
                    min={0}
                    onCommit={(v) => handleBalanceChange(acc.id, v)}
                    ariaLabel={`Balance for ${acc.name}`}
                  />
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Inline Add Account form */}
      <div className="flex flex-wrap items-center gap-2 pt-1">
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={handleNameKeyDown}
          placeholder="BCA / Mandiri / GoPay / Bibit"
          aria-label="Account name"
          className={`${INPUT_CLASS} flex-1 min-w-[160px]`}
        />
        <select
          value={type}
          onChange={(e) => setType(e.target.value as FinanceAccountType)}
          aria-label="Account type"
          className={`${INPUT_CLASS} min-w-[120px]`}
        >
          {ACCOUNT_TYPE_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
        <label className="inline-flex items-center gap-1.5 rounded-lg border border-subtle bg-surface-canvas px-2.5 py-1.5 focus-within:border-brand-accent">
          <span className="text-[11px] text-ink-muted shrink-0">Balance Rp</span>
          <NumericDraftInput
            value={balanceMajor}
            min={0}
            integer
            onCommit={setBalanceMajor}
            className="w-24 bg-transparent text-xs text-ink-primary focus:outline-none font-mono tabular-nums"
            aria-label="Initial balance (Rp)"
          />
        </label>
        <button
          type="button"
          onClick={handleAdd}
          disabled={!name.trim()}
          className="inline-flex items-center justify-center gap-1 rounded-lg border border-strong bg-surface-elevated px-3 py-1.5 text-xs font-medium text-ink-primary hover:bg-surface-interactive disabled:opacity-40 cursor-pointer transition-colors shrink-0"
        >
          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
          Add
        </button>
      </div>

      <ModalDialog
        isOpen={closingAccount !== null}
        ariaLabel={closingAccount ? `Close Account — ${closingAccount.name}` : 'Close Account'}
        testId="finance-close-account-modal"
        maxWidthClass="max-w-md"
        onClose={() => setClosingAccount(null)}
      >
        {closingAccount && (
          <div className="p-5 space-y-4">
            <h2 className="text-sm font-semibold text-ink-primary">
              Close Account — {closingAccount.name}
            </h2>
            <div className="space-y-2 text-xs text-ink-secondary">
              <p>
                Current balance:{' '}
                <strong className="font-mono text-ink-primary">
                  {formatMinorUnits(closingAccount.balanceMinor, 'IDR')}
                </strong>
              </p>
              {linkedGoalsCount > 0 && (
                <p className="text-tone-warn">
                  {linkedGoalsCount} linked Financial {linkedGoalsCount === 1 ? 'Goal' : 'Goals'}{' '}
                  will be {transferToId ? 're-linked to the destination account.' : 'unlinked.'}
                </p>
              )}
            </div>

            {closingAccount.balanceMinor > 0 && otherAccountsForClose.length > 0 && (
              <label className="block space-y-1.5 text-xs">
                <span className="text-ink-muted">
                  Transfer remaining {formatMinorUnits(closingAccount.balanceMinor, 'IDR')} to
                </span>
                <select
                  value={transferToId}
                  onChange={(e) => setTransferToId(e.target.value)}
                  aria-label="Destination account for closing transfer"
                  className={`${INPUT_CLASS} w-full`}
                >
                  {otherAccountsForClose.map((other) => (
                    <option key={other.id} value={other.id}>
                      {other.name} ({formatMinorUnits(other.balanceMinor, 'IDR')})
                    </option>
                  ))}
                  <option value="">Close without transferring</option>
                </select>
              </label>
            )}

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setClosingAccount(null)}
                className="rounded-lg border border-subtle px-3 py-1.5 text-xs text-ink-secondary hover:bg-surface-elevated cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmClose}
                className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-rose-500 cursor-pointer"
              >
                Close Account
              </button>
            </div>
          </div>
        )}
      </ModalDialog>
    </div>
  );
});
