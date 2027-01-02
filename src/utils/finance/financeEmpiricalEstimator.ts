import type { FinanceTransaction } from './financeLedgerTypes.ts';
import { resolveTransactionCategoryAllocations } from './financeLedgerTypes.ts';
import type { FinanceProfile } from './financeTypes.ts';

export type EmpiricalConfidence = 'unobserved' | 'low' | 'calibrated';

export interface EmpiricalVariableExpenseEstimate {
  confidence: EmpiricalConfidence;
  estimatedMonthlyMinor: number;
  minMonthlyMinor: number;
  maxMonthlyMinor: number;
  entryCount: number;
  monthsObserved: number;
  label: string;
}

export interface EmpiricalIrregularIncomeEstimate {
  confidence: EmpiricalConfidence;
  floorMonthlyMinor: number;
  typicalMonthlyMinor: number;
  peakMonthlyMinor: number;
  entryCount: number;
  monthsObserved: number;
  label: string;
}

export interface AppliedEmpiricalEstimates {
  effectiveProfile: FinanceProfile;
  variableEstimate: EmpiricalVariableExpenseEstimate;
  irregularIncomeEstimate: EmpiricalIrregularIncomeEstimate;
  hasUncertainty: boolean;
}

function buildConfidenceLabel(
  confidence: EmpiricalConfidence,
  entryCount: number,
  monthsObserved: number
): string {
  if (confidence === 'unobserved') return 'Unobserved · 0 entries';
  if (confidence === 'low') {
    return `Uncertain · ${entryCount} ${entryCount === 1 ? 'entry' : 'entries'} (${monthsObserved} mo)`;
  }
  return `Observed · ${monthsObserved} months`;
}

function resolveConfidence(entryCount: number, monthsObserved: number): EmpiricalConfidence {
  if (entryCount === 0 || monthsObserved === 0) return 'unobserved';
  if (monthsObserved < 3) return 'low';
  return 'calibrated';
}

function computeMedian(sorted: readonly number[]): number {
  if (sorted.length === 0) return 0;
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) return Math.round(sorted[mid]);
  return Math.round((sorted[mid - 1] + sorted[mid]) / 2);
}

/**
 * Empirically estimates monthly variable expenses from logged transactions.
 * Ignores internal transfers and only counts outflows (`amountMinor < 0`) in
 * variable expense categories (including `mixed` receipt unallocated remainders
 * and any variable-category splits).
 */
export function estimateVariableExpenses(
  transactions: readonly FinanceTransaction[]
): EmpiricalVariableExpenseEstimate {
  const monthTotals = new Map<string, number>();
  let entryCount = 0;

  for (const tx of transactions) {
    if (tx.isTransfer) continue;
    if (tx.amountMinor >= 0) continue;

    const monthKey = tx.dateIso.slice(0, 7);
    if (!monthKey) continue;

    let variableMinor = 0;
    for (const alloc of resolveTransactionCategoryAllocations(tx)) {
      if (alloc.isVariable) variableMinor += alloc.amountMinor;
    }
    if (variableMinor <= 0) continue;

    entryCount += 1;
    monthTotals.set(monthKey, (monthTotals.get(monthKey) ?? 0) + variableMinor);
  }

  const monthsObserved = monthTotals.size;
  const confidence = resolveConfidence(entryCount, monthsObserved);

  if (confidence === 'unobserved') {
    return {
      confidence: 'unobserved',
      estimatedMonthlyMinor: 0,
      minMonthlyMinor: 0,
      maxMonthlyMinor: 0,
      entryCount: 0,
      monthsObserved: 0,
      label: buildConfidenceLabel('unobserved', 0, 0),
    };
  }

  const totals = Array.from(monthTotals.values());
  const sum = totals.reduce((acc, v) => acc + v, 0);
  const minMonthlyMinor = Math.round(Math.min(...totals));
  const maxMonthlyMinor = Math.round(Math.max(...totals));
  const estimatedMonthlyMinor = Math.round(sum / monthsObserved);

  return {
    confidence,
    estimatedMonthlyMinor,
    minMonthlyMinor,
    maxMonthlyMinor,
    entryCount,
    monthsObserved,
    label: buildConfidenceLabel(confidence, entryCount, monthsObserved),
  };
}

/**
 * Empirically estimates irregular monthly income floor / typical / peak from logged
 * income transactions (`amountMinor > 0`, `category === 'income'`, excluding transfers).
 */
export function estimateIrregularIncome(
  transactions: readonly FinanceTransaction[]
): EmpiricalIrregularIncomeEstimate {
  const monthTotals = new Map<string, number>();
  let entryCount = 0;

  for (const tx of transactions) {
    if (tx.isTransfer) continue;
    if (tx.amountMinor <= 0) continue;
    if (tx.category !== 'income') continue;

    const monthKey = tx.dateIso.slice(0, 7);
    if (!monthKey) continue;

    entryCount += 1;
    monthTotals.set(monthKey, (monthTotals.get(monthKey) ?? 0) + tx.amountMinor);
  }

  const monthsObserved = monthTotals.size;
  const confidence = resolveConfidence(entryCount, monthsObserved);

  if (confidence === 'unobserved') {
    return {
      confidence: 'unobserved',
      floorMonthlyMinor: 0,
      typicalMonthlyMinor: 0,
      peakMonthlyMinor: 0,
      entryCount: 0,
      monthsObserved: 0,
      label: buildConfidenceLabel('unobserved', 0, 0),
    };
  }

  const totals = Array.from(monthTotals.values()).sort((a, b) => a - b);
  const floorMonthlyMinor = Math.round(totals[0]);
  const peakMonthlyMinor = Math.round(totals[totals.length - 1]);
  const typicalMonthlyMinor =
    confidence === 'calibrated'
      ? computeMedian(totals)
      : Math.round(totals.reduce((acc, v) => acc + v, 0) / monthsObserved);

  return {
    confidence,
    floorMonthlyMinor,
    typicalMonthlyMinor,
    peakMonthlyMinor,
    entryCount,
    monthsObserved,
    label: buildConfidenceLabel(confidence, entryCount, monthsObserved),
  };
}

/**
 * Derives an effective profile where variable expenses are ALWAYS driven by
 * empirical transaction estimates (never manually guessed), and irregular income
 * bounds are ALWAYS driven by logged income transactions when `incomeMode === 'irregular'`.
 */
export function applyEmpiricalEstimatesToProfile(
  profile: FinanceProfile,
  transactions: readonly FinanceTransaction[]
): AppliedEmpiricalEstimates {
  const variableEstimate = estimateVariableExpenses(transactions);
  const irregularIncomeEstimate = estimateIrregularIncome(transactions);

  const effectiveProfile: FinanceProfile = {
    ...profile,
    monthlyVariableExpensesMinor: variableEstimate.estimatedMonthlyMinor,
    ...(profile.incomeMode === 'irregular'
      ? {
          irregularFloorMinor: irregularIncomeEstimate.floorMonthlyMinor,
          irregularTypicalMinor: irregularIncomeEstimate.typicalMonthlyMinor,
          irregularPeakMinor: irregularIncomeEstimate.peakMonthlyMinor,
        }
      : {}),
  };

  const hasUncertainty =
    variableEstimate.confidence !== 'calibrated' ||
    (profile.incomeMode === 'irregular' && irregularIncomeEstimate.confidence !== 'calibrated');

  return {
    effectiveProfile,
    variableEstimate,
    irregularIncomeEstimate,
    hasUncertainty,
  };
}
