import {
  auditTemporalContinuity,
  type TemporalContinuityReport,
  type TemporalObservation,
} from '../temporalContinuity.ts';
import {
  resolveTransactionCategoryAllocations,
  type FinanceTransaction,
  type FinanceTransactionCategory,
} from './financeLedgerTypes.ts';

export interface MonthlyCashFlowPoint {
  monthKey: string; // YYYY-MM
  incomeMinor: number;
  expenseMinor: number; // positive magnitude
  netMinor: number;
  fixedMinor: number;
  variableMinor: number;
}

export interface CategoryBreakdownItem {
  category: FinanceTransactionCategory;
  totalMinor: number; // positive magnitude for outflow, signed for income
  pctOfOutflow: number; // 0..100
  count: number;
}

export interface FinanceLedgerAnalytics {
  totalTransactions: number;
  transferCount: number;
  monthCount: number;
  totalIncomeMinor: number;
  totalOutflowMinor: number;
  netCashFlowMinor: number;
  avgMonthlyIncomeMinor: number;
  avgMonthlyFixedMinor: number;
  avgMonthlyVariableMinor: number;
  monthlySeries: MonthlyCashFlowPoint[];
  categoryBreakdown: CategoryBreakdownItem[];
  topSpendingCategories: CategoryBreakdownItem[];
  continuityReport: TemporalContinuityReport;
}

export function computeLedgerAnalytics(
  transactions: readonly FinanceTransaction[]
): FinanceLedgerAnalytics {
  const nonTransfers = transactions.filter((t) => !t.isTransfer);
  const transferCount = transactions.length - nonTransfers.length;

  const monthlyMap = new Map<string, MonthlyCashFlowPoint>();
  const categoryTotals = new Map<
    FinanceTransactionCategory,
    { totalMinor: number; count: number }
  >();

  let totalIncomeMinor = 0;
  let totalOutflowMinor = 0;
  let totalFixedMinor = 0;
  let totalVariableMinor = 0;

  for (const tx of nonTransfers) {
    const monthKey = tx.dateIso.slice(0, 7);
    let m = monthlyMap.get(monthKey);
    if (!m) {
      m = {
        monthKey,
        incomeMinor: 0,
        expenseMinor: 0,
        netMinor: 0,
        fixedMinor: 0,
        variableMinor: 0,
      };
      monthlyMap.set(monthKey, m);
    }

    if (tx.amountMinor > 0) {
      totalIncomeMinor += tx.amountMinor;
      m.incomeMinor += tx.amountMinor;
      m.netMinor += tx.amountMinor;

      const catEntry = categoryTotals.get(tx.category) ?? { totalMinor: 0, count: 0 };
      catEntry.totalMinor += tx.amountMinor;
      catEntry.count += 1;
      categoryTotals.set(tx.category, catEntry);
    } else if (tx.amountMinor < 0) {
      const mag = Math.abs(tx.amountMinor);
      totalOutflowMinor += mag;
      m.expenseMinor += mag;
      m.netMinor -= mag;

      const seenCategories = new Set<FinanceTransactionCategory>();
      for (const alloc of resolveTransactionCategoryAllocations(tx)) {
        if (alloc.isFixed) {
          totalFixedMinor += alloc.amountMinor;
          m.fixedMinor += alloc.amountMinor;
        } else if (alloc.isVariable) {
          totalVariableMinor += alloc.amountMinor;
          m.variableMinor += alloc.amountMinor;
        }

        const catEntry = categoryTotals.get(alloc.category) ?? { totalMinor: 0, count: 0 };
        catEntry.totalMinor += alloc.amountMinor;
        if (!seenCategories.has(alloc.category)) {
          catEntry.count += 1;
          seenCategories.add(alloc.category);
        }
        categoryTotals.set(alloc.category, catEntry);
      }
    } else {
      const catEntry = categoryTotals.get(tx.category) ?? { totalMinor: 0, count: 0 };
      catEntry.count += 1;
      categoryTotals.set(tx.category, catEntry);
    }
  }

  const monthlySeries = Array.from(monthlyMap.values()).sort((a, b) =>
    a.monthKey.localeCompare(b.monthKey)
  );
  const monthCount = monthlySeries.length || 0;
  const divisor = Math.max(1, monthCount);

  const categoryBreakdown: CategoryBreakdownItem[] = Array.from(categoryTotals.entries())
    .map(([category, { totalMinor, count }]) => ({
      category,
      totalMinor,
      count,
      pctOfOutflow:
        category === 'income' || totalOutflowMinor <= 0
          ? 0
          : (totalMinor / totalOutflowMinor) * 100,
    }))
    .sort((a, b) => b.totalMinor - a.totalMinor);

  const topSpendingCategories = categoryBreakdown
    .filter((c) => c.category !== 'income' && c.category !== 'transfer' && c.totalMinor > 0)
    .slice(0, 5);

  const observations: TemporalObservation[] = transactions.map((t) => ({
    timestampSec: Math.floor(t.timestampMs / 1000),
    stratum: t.accountLabel || 'ledger',
    dateLabel: t.dateIso,
  }));

  const continuityReport = auditTemporalContinuity(observations, {
    maxGapDays: 21,
    maxSingleStepDelta: Number.POSITIVE_INFINITY,
  });

  return {
    totalTransactions: transactions.length,
    transferCount,
    monthCount,
    totalIncomeMinor,
    totalOutflowMinor,
    netCashFlowMinor: totalIncomeMinor - totalOutflowMinor,
    avgMonthlyIncomeMinor: Math.round(totalIncomeMinor / divisor),
    avgMonthlyFixedMinor: Math.round(totalFixedMinor / divisor),
    avgMonthlyVariableMinor: Math.round(totalVariableMinor / divisor),
    monthlySeries,
    categoryBreakdown,
    topSpendingCategories,
    continuityReport,
  };
}
