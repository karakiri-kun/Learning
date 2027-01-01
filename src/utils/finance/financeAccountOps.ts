import {
  syncProfileBalancesFromAccounts,
  type FinanceAccount,
  type FinanceGoal,
  type FinanceProfile,
} from './financeTypes.ts';
import type { FinanceTransaction } from './financeLedgerTypes.ts';

export interface AccountTransferParams {
  fromAccountId: string;
  toAccountId: string;
  amountMinor: number;
  feeMinor?: number;
  dateIso?: string;
  note?: string;
}

export type AccountTransferResult =
  | {
      nextProfile: FinanceProfile;
      transactions: FinanceTransaction[];
      error: null;
    }
  | {
      nextProfile?: undefined;
      transactions?: undefined;
      error: string;
    };

export interface CloseAccountParams {
  accountId: string;
  transferToAccountId?: string | null;
  dateIso?: string;
}

export type CloseAccountResult =
  | {
      nextProfile: FinanceProfile;
      transactions: FinanceTransaction[];
      affectedGoalsCount: number;
      error: null;
    }
  | {
      nextProfile?: undefined;
      transactions?: undefined;
      affectedGoalsCount?: undefined;
      error: string;
    };

function resolveDateIso(dateIso?: string): { iso: string; timestampMs: number } {
  const now = Date.now();
  const iso = dateIso && /^\d{4}-\d{2}-\d{2}$/.test(dateIso)
    ? dateIso
    : new Date(now).toISOString().slice(0, 10);
  return { iso, timestampMs: now };
}

function makeSlug(label: string): string {
  return (
    label
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 20) || 'acct'
  );
}

/**
 * Executes an atomic account-to-account transfer with an optional admin/BI-FAST fee.
 * Emits 2 linked internal transfer transactions (excluded from spending/income analytics)
 * plus an optional 3rd discretionary expense transaction for the fee.
 */
export function executeAccountTransfer(
  profile: FinanceProfile,
  params: AccountTransferParams
): AccountTransferResult {
  const { fromAccountId, toAccountId } = params;
  const amountMinor = Math.round(params.amountMinor);
  const feeMinor = Math.round(params.feeMinor ?? 0);

  if (!Number.isFinite(amountMinor) || amountMinor <= 0) {
    return { error: 'Transfer amount must be greater than zero.' };
  }
  if (!Number.isFinite(feeMinor) || feeMinor < 0) {
    return { error: 'Transfer fee cannot be negative.' };
  }
  if (fromAccountId === toAccountId) {
    return { error: 'Source and destination accounts must be different.' };
  }

  const fromAccount = profile.accounts.find((a) => a.id === fromAccountId);
  const toAccount = profile.accounts.find((a) => a.id === toAccountId);
  if (!fromAccount || !toAccount) {
    return { error: 'Selected account does not exist.' };
  }

  const nextAccounts: FinanceAccount[] = profile.accounts.map((acc) => {
    if (acc.id === fromAccountId) {
      return {
        ...acc,
        balanceMinor: Math.max(0, acc.balanceMinor - (amountMinor + feeMinor)),
      };
    }
    if (acc.id === toAccountId) {
      return {
        ...acc,
        balanceMinor: acc.balanceMinor + amountMinor,
      };
    }
    return acc;
  });

  const nextProfile = syncProfileBalancesFromAccounts({
    ...profile,
    accounts: nextAccounts,
  });

  const { iso, timestampMs } = resolveDateIso(params.dateIso);
  const trimmedNote = params.note?.trim() ?? '';
  const nonce = `${timestampMs}-${Math.random().toString(36).slice(2, 6)}`;
  const pairId = `xfer-${iso}-${makeSlug(fromAccount.name)}-${makeSlug(toAccount.name)}-${nonce}`;
  const outId = `${pairId}-out`;
  const inId = `${pairId}-in`;

  const outDesc = trimmedNote
    ? `Transfer to ${toAccount.name}: ${trimmedNote}`
    : `Transfer to ${toAccount.name}`;
  const inDesc = trimmedNote
    ? `Transfer from ${fromAccount.name}: ${trimmedNote}`
    : `Transfer from ${fromAccount.name}`;

  const transactions: FinanceTransaction[] = [
    {
      id: outId,
      dateIso: iso,
      timestampMs,
      description: outDesc,
      amountMinor: -amountMinor,
      category: 'transfer',
      isTransfer: true,
      transferPairId: inId,
      accountLabel: fromAccount.name,
    },
    {
      id: inId,
      dateIso: iso,
      timestampMs,
      description: inDesc,
      amountMinor,
      category: 'transfer',
      isTransfer: true,
      transferPairId: outId,
      accountLabel: toAccount.name,
    },
  ];

  if (feeMinor > 0) {
    transactions.push({
      id: `${pairId}-fee`,
      dateIso: iso,
      timestampMs,
      description: `Transfer fee (${fromAccount.name} -> ${toAccount.name})`,
      amountMinor: -feeMinor,
      category: 'discretionary',
      isTransfer: false,
      accountLabel: fromAccount.name,
    });
  }

  return { nextProfile, transactions, error: null };
}

/**
 * Safely closes a finance account, optionally transferring its remaining balance
 * to another account and re-linking (or cleanly unlinking) any affected goals.
 */
export function closeFinanceAccount(
  profile: FinanceProfile,
  params: CloseAccountParams
): CloseAccountResult {
  const { accountId, transferToAccountId } = params;
  const closingAccount = profile.accounts.find((a) => a.id === accountId);
  if (!closingAccount) {
    return { error: 'Account to close does not exist.' };
  }

  const destAccount =
    transferToAccountId && transferToAccountId !== accountId
      ? profile.accounts.find((a) => a.id === transferToAccountId) ?? null
      : null;

  const shouldTransfer = Boolean(destAccount && closingAccount.balanceMinor > 0);
  const transferAmount = shouldTransfer ? closingAccount.balanceMinor : 0;

  const transactions: FinanceTransaction[] = [];
  if (shouldTransfer && destAccount) {
    const { iso, timestampMs } = resolveDateIso(params.dateIso);
    const nonce = `${timestampMs}-${Math.random().toString(36).slice(2, 6)}`;
    const pairId = `close-${iso}-${makeSlug(closingAccount.name)}-${makeSlug(destAccount.name)}-${nonce}`;
    const outId = `${pairId}-out`;
    const inId = `${pairId}-in`;

    transactions.push(
      {
        id: outId,
        dateIso: iso,
        timestampMs,
        description: `Close ${closingAccount.name} -> ${destAccount.name}`,
        amountMinor: -transferAmount,
        category: 'transfer',
        isTransfer: true,
        transferPairId: inId,
        accountLabel: closingAccount.name,
      },
      {
        id: inId,
        dateIso: iso,
        timestampMs,
        description: `From closed ${closingAccount.name}`,
        amountMinor: transferAmount,
        category: 'transfer',
        isTransfer: true,
        transferPairId: outId,
        accountLabel: destAccount.name,
      }
    );
  }

  const nextAccounts = profile.accounts
    .filter((acc) => acc.id !== accountId)
    .map((acc) =>
      shouldTransfer && destAccount && acc.id === destAccount.id
        ? { ...acc, balanceMinor: acc.balanceMinor + transferAmount }
        : acc
    );

  let affectedGoalsCount = 0;
  const nextGoals: FinanceGoal[] = profile.goals.map((goal) => {
    if (goal.linkedAccountId !== accountId) return goal;
    affectedGoalsCount += 1;
    if (destAccount) {
      return { ...goal, linkedAccountId: destAccount.id };
    }
    const { linkedAccountId: _removed, ...rest } = goal;
    return rest;
  });

  const nextProfile = syncProfileBalancesFromAccounts({
    ...profile,
    accounts: nextAccounts,
    goals: nextGoals,
  });

  return {
    nextProfile,
    transactions,
    affectedGoalsCount,
    error: null,
  };
}
