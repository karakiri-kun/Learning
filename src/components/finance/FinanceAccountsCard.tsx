import { memo, useCallback, useMemo, useState, type KeyboardEvent } from 'react';
import { Plus, Trash2, Wallet } from 'lucide-react';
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
  ewallet: 'border-tone-ok/30 bg-tone-ok/15 text-tone-ok',
  cash: 'border-tone-warn/30 bg-tone-warn/15 text-tone-warn',
  investment: 'border-brand-accent/30 bg-brand-accent/15 text-brand-accent',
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
}

export const FinanceAccountsCard = memo(function FinanceAccountsCard({
  profile,
  onChange,
}: FinanceAccountsCardProps) {
  const [name, setName] = useState('');
  const [type, setType] = useState<FinanceAccountType>('bank');
  const [balanceMajor, setBalanceMajor] = useState<number>(0);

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

  const handleDelete = useCallback(
    (id: string) => {
      const nextAccounts = profile.accounts.filter((acc) => acc.id !== id);
      onChange(syncProfileBalancesFromAccounts({ ...profile, accounts: nextAccounts }));
    },
    [profile, onChange]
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
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Wallet className="w-4 h-4 text-ink-secondary" aria-hidden="true" />
          <div>
            <h2 className="text-sm font-semibold text-ink-primary">Financial Accounts</h2>
            <p className="text-xs text-ink-muted">
              Track banks, e-wallets, cash, and investments. Totals auto-sync to your Baseline.
            </p>
          </div>
        </div>
        <span className="text-[11px] font-medium text-ink-muted">
          {profile.accounts.length}{' '}
          {profile.accounts.length === 1 ? 'account' : 'accounts'}
        </span>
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
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <NumericDraftInput
                  value={minorToMajor(acc.balanceMinor, 'IDR')}
                  min={0}
                  integer
                  onCommit={(v) => handleBalanceChange(acc.id, v)}
                  className={`${INPUT_CLASS} w-36 text-right`}
                  aria-label={`${acc.name} balance`}
                />
                <button
                  type="button"
                  onClick={() => handleDelete(acc.id)}
                  title={`Delete ${acc.name}`}
                  aria-label={`Delete ${acc.name}`}
                  className="inline-flex items-center justify-center rounded-lg border border-subtle p-1.5 text-ink-muted hover:text-rose-400 hover:border-rose-500/40 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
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
        <NumericDraftInput
          value={balanceMajor}
          min={0}
          integer
          onCommit={setBalanceMajor}
          className={`${INPUT_CLASS} w-36`}
          aria-label="Initial balance (Rp)"
        />
        <button
          type="button"
          onClick={handleAdd}
          disabled={!name.trim()}
          className="inline-flex items-center gap-1 rounded-lg bg-brand-accent px-3 py-1.5 text-xs font-semibold text-surface-canvas hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer shrink-0"
        >
          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
          Add
        </button>
      </div>

      {profile.accounts.length > 0 && (
        <div className="pt-2 border-t border-subtle flex flex-wrap gap-6 text-xs text-ink-muted">
          <span>
            Total Liquid (Bank + E-Wallet + Cash):{' '}
            <strong className="text-ink-primary">
              {formatMinorUnits(totals.liquid, 'IDR')}
            </strong>
          </span>
          <span>
            Total Invested:{' '}
            <strong className="text-ink-primary">
              {formatMinorUnits(totals.invested, 'IDR')}
            </strong>
          </span>
        </div>
      )}
    </div>
  );
});
