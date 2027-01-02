export type FinanceTransactionCategory =
  | 'income'
  | 'housing'
  | 'utilities'
  | 'food'
  | 'transport'
  | 'household_care'
  | 'debt_payment'
  | 'savings_invest'
  | 'healthcare'
  | 'discretionary'
  | 'entertainment'
  | 'giving'
  | 'mixed'
  | 'transfer'
  | 'uncategorized';

export const FINANCE_TRANSACTION_CATEGORIES: readonly FinanceTransactionCategory[] = [
  'income',
  'housing',
  'utilities',
  'food',
  'transport',
  'household_care',
  'debt_payment',
  'savings_invest',
  'healthcare',
  'discretionary',
  'entertainment',
  'giving',
  'mixed',
  'transfer',
  'uncategorized',
] as const;

export const FINANCE_CATEGORY_LABELS: Record<FinanceTransactionCategory, string> = {
  income: 'Income',
  housing: 'Housing',
  utilities: 'Utilities',
  food: 'Food & Dining',
  transport: 'Transport',
  household_care: 'Household & Personal Care',
  debt_payment: 'Debt Payment',
  savings_invest: 'Savings & Invest',
  healthcare: 'Healthcare',
  discretionary: 'Discretionary',
  entertainment: 'Entertainment & Culture',
  giving: 'Giving & Gratitude',
  mixed: 'Mixed Receipt',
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
  'household_care',
  'discretionary',
  'entertainment',
  'giving',
  'mixed',
  'uncategorized',
]);

export type FinanceSplitCategory = Exclude<
  FinanceTransactionCategory,
  'mixed' | 'transfer' | 'income'
>;

export interface FinanceTransactionSplit {
  id: string;
  label: string;
  category: FinanceSplitCategory;
  amountMinor: number; // Positive integer minor units
}

export function isValidSplitCategory(value: unknown): value is FinanceSplitCategory {
  return (
    isValidTransactionCategory(value) &&
    value !== 'mixed' &&
    value !== 'transfer' &&
    value !== 'income'
  );
}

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
  splits?: FinanceTransactionSplit[];
}

export interface TransactionCategoryAllocation {
  category: FinanceTransactionCategory;
  amountMinor: number;
  isFixed: boolean;
  isVariable: boolean;
}

/**
 * Resolves a transaction's category allocations for outflow accounting.
 * Conservation invariant: sum of returned `amountMinor` ALWAYS equals `Math.abs(tx.amountMinor)`.
 */
export function resolveTransactionCategoryAllocations(
  tx: FinanceTransaction
): TransactionCategoryAllocation[] {
  const totalMag = Math.abs(tx.amountMinor);
  if (
    tx.amountMinor >= 0 ||
    tx.isTransfer ||
    tx.category !== 'mixed' ||
    !tx.splits?.length
  ) {
    return [
      {
        category: tx.category,
        amountMinor: totalMag,
        isFixed: FIXED_EXPENSE_CATEGORIES.has(tx.category),
        isVariable: VARIABLE_EXPENSE_CATEGORIES.has(tx.category),
      },
    ];
  }

  const allocations: TransactionCategoryAllocation[] = [];
  let allocatedSum = 0;

  for (const s of tx.splits) {
    if (!Number.isFinite(s.amountMinor) || s.amountMinor <= 0) continue;
    if (allocatedSum >= totalMag) break;
    const clamped = Math.min(Math.round(s.amountMinor), totalMag - allocatedSum);
    if (clamped <= 0) continue;
    allocatedSum += clamped;
    allocations.push({
      category: s.category,
      amountMinor: clamped,
      isFixed: FIXED_EXPENSE_CATEGORIES.has(s.category),
      isVariable: VARIABLE_EXPENSE_CATEGORIES.has(s.category),
    });
  }

  const remainder = totalMag - allocatedSum;
  if (remainder > 0) {
    allocations.push({
      category: 'mixed',
      amountMinor: remainder,
      isFixed: false,
      isVariable: true,
    });
  }

  return allocations.length > 0
    ? allocations
    : [
        {
          category: 'mixed',
          amountMinor: totalMag,
          isFixed: false,
          isVariable: true,
        },
      ];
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
