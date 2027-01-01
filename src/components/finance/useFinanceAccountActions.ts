import { useCallback } from 'react';
import {
  closeFinanceAccount,
  executeAccountTransfer,
} from '../../utils/finance/financeAccountOps';
import { mergeFinanceTransactions } from '../../utils/finance/financeStorageDb';
import {
  syncProfileBalancesFromAccounts,
  type FinanceProfile,
} from '../../utils/finance/financeTypes';
import type { FinanceTransaction } from '../../utils/finance/financeLedgerTypes';
import type { StatusNoticeTone } from '../ui/StatusNotice';

interface UseFinanceAccountActionsOptions {
  profile: FinanceProfile;
  handleProfileChange: (next: FinanceProfile) => void;
  setTransactions: React.Dispatch<React.SetStateAction<FinanceTransaction[]>>;
  setNotice: (notice: { message: string; tone: StatusNoticeTone } | null) => void;
}

export function useFinanceAccountActions({
  profile,
  handleProfileChange,
  setTransactions,
  setNotice,
}: UseFinanceAccountActionsOptions) {
  const handleQuickLogTransaction = useCallback(
    (tx: FinanceTransaction) => {
      void mergeFinanceTransactions([tx]).then(({ error }) => {
        if (error) {
          setNotice({ message: error, tone: 'error' });
          return;
        }
        setTransactions((prev) => [tx, ...prev]);
        const matched = profile.accounts.some((acc) => acc.name === tx.accountLabel);
        if (matched) {
          const nextAccounts = profile.accounts.map((acc) =>
            acc.name === tx.accountLabel
              ? { ...acc, balanceMinor: Math.max(0, acc.balanceMinor + tx.amountMinor) }
              : acc
          );
          handleProfileChange(
            syncProfileBalancesFromAccounts({ ...profile, accounts: nextAccounts })
          );
        }
        setNotice({ message: `Logged ${tx.description}.`, tone: 'ok' });
      });
    },
    [profile, handleProfileChange, setTransactions, setNotice]
  );

  const handleTransferAccounts = useCallback(
    (params: {
      fromAccountId: string;
      toAccountId: string;
      amountMinor: number;
      feeMinor?: number;
      note?: string;
    }) => {
      const res = executeAccountTransfer(profile, params);
      if (res.error !== null) {
        setNotice({ message: res.error, tone: 'error' });
        return;
      }
      handleProfileChange(res.nextProfile);
      void mergeFinanceTransactions(res.transactions).then(({ error }) => {
        if (error) {
          setNotice({ message: error, tone: 'error' });
          return;
        }
        setTransactions((prev) => [...res.transactions, ...prev]);
        setNotice({ message: 'Recorded account transfer.', tone: 'ok' });
      });
    },
    [profile, handleProfileChange, setTransactions, setNotice]
  );

  const handleCloseAccount = useCallback(
    (accountId: string, transferToAccountId: string | null) => {
      const res = closeFinanceAccount(profile, { accountId, transferToAccountId });
      if (res.error !== null) {
        setNotice({ message: res.error, tone: 'error' });
        return;
      }
      handleProfileChange(res.nextProfile);
      if (res.transactions.length > 0) {
        void mergeFinanceTransactions(res.transactions).then(({ error }) => {
          if (error) {
            setNotice({ message: error, tone: 'error' });
            return;
          }
          setTransactions((prev) => [...res.transactions, ...prev]);
        });
      }
      const goalNote =
        res.affectedGoalsCount > 0
          ? ` Updated ${res.affectedGoalsCount} linked ${res.affectedGoalsCount === 1 ? 'goal' : 'goals'}.`
          : '';
      setNotice({ message: `Closed account.${goalNote}`, tone: 'info' });
    },
    [profile, handleProfileChange, setTransactions, setNotice]
  );

  return {
    handleQuickLogTransaction,
    handleTransferAccounts,
    handleCloseAccount,
  };
}
