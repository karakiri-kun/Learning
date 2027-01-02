export type FinanceTransactionCategory =
  | 'income'
  | 'housing'
  | 'utilities'
  | 'food'
  | 'transport'
  | 'debt_payment'
  | 'savings_invest'
  | 'healthcare'
  | 'discretionary'
  | 'entertainment'
  | 'giving'
  | 'transfer'
  | 'uncategorized';

export const FINANCE_TRANSACTION_CATEGORIES: readonly FinanceTransactionCategory[] = [
  'income',
  'housing',
  'utilities',
  'food',
  'transport',
  'debt_payment',
  'savings_invest',
  'healthcare',
  'discretionary',
  'entertainment',
  'giving',
  'transfer',
  'uncategorized',
] as const;

export const FINANCE_CATEGORY_LABELS: Record<FinanceTransactionCategory, string> = {
  income: 'Income',
  housing: 'Housing',
  utilities: 'Utilities',
  food: 'Food & Dining',
  transport: 'Transport',
  debt_payment: 'Debt Payment',
  savings_invest: 'Savings & Invest',
  healthcare: 'Healthcare',
  discretionary: 'Discretionary',
  entertainment: 'Entertainment & Culture',
  giving: 'Giving & Gratitude',
  transfer: 'Internal Transfer',
  uncategorized: 'Uncategorized',
};

export const FIXED_EXPENSE_CATEGORIES = new Set<FinanceTransactionCategory>([
  'housing',
  'utilities',
  'healthcare',
  'debt_payment',
]);

export const VARIABLE_EXPENSE_CATEGORIES = new Set<FinanceTransactionCategory>([
  'food',
  'transport',
  'discretionary',
  'entertainment',
  'giving',
  'uncategorized',
]);

export function isValidTransactionCategory(value: unknown): value is FinanceTransactionCategory {
  return (
    typeof value === 'string' &&
    FINANCE_TRANSACTION_CATEGORIES.includes(value as FinanceTransactionCategory)
  );
}

export interface FinanceTransaction {
  id: string;
  dateIso: string; // YYYY-MM-DD
  timestampMs: number; // UTC epoch ms
  description: string;
  amountMinor: number; // Signed integer minor units: + inflow, - outflow
  category: FinanceTransactionCategory;
  isTransfer: boolean;
  transferPairId?: string;
  accountLabel: string;
}

export type CsvDateFormat = 'auto' | 'mdy' | 'dmy' | 'ymd';
export type CsvAmountMode = 'signed' | 'split';

export interface CsvColumnMapping {
  dateCol: number;
  descriptionCol: number;
  amountMode: CsvAmountMode;
  amountCol?: number;
  debitCol?: number;
  creditCol?: number;
  invertSign: boolean;
  dateFormat: CsvDateFormat;
  accountLabel: string;
}

export interface FinanceCategoryRule {
  id: string;
  pattern: string; // case-insensitive substring
  category: FinanceTransactionCategory;
}

export interface MergeTransactionsResult {
  added: number;
  skippedDuplicates: number;
  total: number;
  error: string | null;
}
