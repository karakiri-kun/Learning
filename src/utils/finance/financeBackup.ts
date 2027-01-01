import {
  normalizeFinanceCurrency,
  type FinanceDebtAccount,
  type FinanceProfile,
} from './financeTypes.ts';
import {
  isValidTransactionCategory,
  type FinanceCategoryRule,
  type FinanceTransaction,
} from './financeLedgerTypes.ts';

export function exportFinanceBackupJson(
  profile: FinanceProfile,
  transactions: readonly FinanceTransaction[] = [],
  categoryRules: readonly FinanceCategoryRule[] = []
): string {
  return JSON.stringify(
    {
      schema: 'rbw-finance-backup',
      version: 2,
      exportedAtIso: new Date().toISOString(),
      profile,
      transactions,
      categoryRules,
    },
    null,
    2
  );
}

function isFiniteNonNeg(val: unknown): val is number {
  return typeof val === 'number' && Number.isFinite(val) && val >= 0;
}

function validateDebtAccount(raw: unknown): FinanceDebtAccount | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.id !== 'string' || !r.id.trim()) return null;
  if (typeof r.name !== 'string' || !r.name.trim()) return null;
  if (!isFiniteNonNeg(r.balanceMinor)) return null;
  if (!isFiniteNonNeg(r.aprPct)) return null;
  if (!isFiniteNonNeg(r.minPaymentMinor)) return null;
  return {
    id: r.id,
    name: r.name,
    balanceMinor: Math.round(r.balanceMinor),
    aprPct: r.aprPct,
    minPaymentMinor: Math.round(r.minPaymentMinor),
  };
}

function validateTransaction(raw: unknown): FinanceTransaction | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.id !== 'string' || !r.id.trim()) return null;
  if (typeof r.dateIso !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(r.dateIso)) return null;
  if (typeof r.timestampMs !== 'number' || !Number.isFinite(r.timestampMs)) return null;
  if (typeof r.description !== 'string') return null;
  if (typeof r.amountMinor !== 'number' || !Number.isFinite(r.amountMinor)) return null;
  if (!isValidTransactionCategory(r.category)) return null;
  return {
    id: r.id,
    dateIso: r.dateIso,
    timestampMs: Math.round(r.timestampMs),
    description: r.description,
    amountMinor: Math.round(r.amountMinor),
    category: r.category,
    isTransfer: Boolean(r.isTransfer),
    transferPairId: typeof r.transferPairId === 'string' ? r.transferPairId : undefined,
    accountLabel: typeof r.accountLabel === 'string' ? r.accountLabel : 'Main',
  };
}

function validateCategoryRule(raw: unknown): FinanceCategoryRule | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.id !== 'string' || !r.id.trim()) return null;
  if (typeof r.pattern !== 'string' || !r.pattern.trim()) return null;
  if (!isValidTransactionCategory(r.category)) return null;
  return { id: r.id, pattern: r.pattern, category: r.category };
}

export function parseFinanceBackupJson(rawJson: string): {
  profile: FinanceProfile | null;
  transactions: FinanceTransaction[];
  categoryRules: FinanceCategoryRule[];
  error: string | null;
} {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return {
      profile: null,
      transactions: [],
      categoryRules: [],
      error: 'Invalid JSON file. Could not parse finance backup.',
    };
  }
  if (!parsed || typeof parsed !== 'object') {
    return {
      profile: null,
      transactions: [],
      categoryRules: [],
      error: 'Invalid backup format: expected a JSON object.',
    };
  }
  const obj = parsed as Record<string, unknown>;
  const candidate =
    obj.schema === 'rbw-finance-backup' && obj.profile && typeof obj.profile === 'object'
      ? (obj.profile as Record<string, unknown>)
      : obj;

  if (candidate.version !== 1 || typeof candidate.currency !== 'string') {
    return {
      profile: null,
      transactions: [],
      categoryRules: [],
      error: 'Unsupported finance backup version or currency code.',
    };
  }
  const normalizedCurrency = normalizeFinanceCurrency(candidate.currency);
  const numericFields = [
    'monthlyNetIncomeMinor',
    'monthlyFixedExpensesMinor',
    'monthlyVariableExpensesMinor',
    'liquidCashMinor',
    'investedAssetsMinor',
    'monthlyInvestContributionMinor',
    'expectedAnnualReturnPct',
    'annualVolatilityPct',
    'annualInflationPct',
    'annualFeePct',
    'goalTargetMinor',
    'goalHorizonYears',
  ] as const;

  for (const field of numericFields) {
    if (typeof candidate[field] !== 'number' || !Number.isFinite(candidate[field] as number)) {
      return {
        profile: null,
        transactions: [],
        categoryRules: [],
        error: `Invalid backup field: ${field}.`,
      };
    }
  }
  if (!Array.isArray(candidate.debts)) {
    return {
      profile: null,
      transactions: [],
      categoryRules: [],
      error: 'Invalid backup field: debts must be an array.',
    };
  }
  const debts: FinanceDebtAccount[] = [];
  for (const d of candidate.debts) {
    const validated = validateDebtAccount(d);
    if (!validated) {
      return {
        profile: null,
        transactions: [],
        categoryRules: [],
        error: 'Invalid debt entry found in backup file.',
      };
    }
    debts.push(validated);
  }

  const transactions: FinanceTransaction[] = [];
  if (Array.isArray(obj.transactions)) {
    for (const row of obj.transactions) {
      const validated = validateTransaction(row);
      if (validated) transactions.push(validated);
    }
  }

  const categoryRules: FinanceCategoryRule[] = [];
  if (Array.isArray(obj.categoryRules)) {
    for (const rule of obj.categoryRules) {
      const validated = validateCategoryRule(rule);
      if (validated) categoryRules.push(validated);
    }
  }

  return {
    profile: {
      version: 1,
      currency: normalizedCurrency,
      monthlyNetIncomeMinor: Math.round(candidate.monthlyNetIncomeMinor as number),
      monthlyFixedExpensesMinor: Math.round(candidate.monthlyFixedExpensesMinor as number),
      monthlyVariableExpensesMinor: Math.round(candidate.monthlyVariableExpensesMinor as number),
      liquidCashMinor: Math.round(candidate.liquidCashMinor as number),
      investedAssetsMinor: Math.round(candidate.investedAssetsMinor as number),
      monthlyInvestContributionMinor: Math.round(candidate.monthlyInvestContributionMinor as number),
      expectedAnnualReturnPct: candidate.expectedAnnualReturnPct as number,
      annualVolatilityPct: candidate.annualVolatilityPct as number,
      annualInflationPct: candidate.annualInflationPct as number,
      annualFeePct: candidate.annualFeePct as number,
      goalTargetMinor: Math.round(candidate.goalTargetMinor as number),
      goalHorizonYears: Math.round(candidate.goalHorizonYears as number),
      debts,
      updatedAtIso:
        typeof candidate.updatedAtIso === 'string'
          ? candidate.updatedAtIso
          : new Date().toISOString(),
    },
    transactions,
    categoryRules,
    error: null,
  };
}
