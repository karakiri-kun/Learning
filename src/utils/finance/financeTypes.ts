export type FinanceCurrencyCode = 'IDR';

export interface FinanceCurrencyMeta {
  readonly code: FinanceCurrencyCode;
  readonly label: string;
  readonly symbol: string;
  readonly decimals: 0;
  readonly locale: string;
}

export const SUPPORTED_CURRENCIES: readonly FinanceCurrencyMeta[] = [
  { code: 'IDR', label: 'Indonesian Rupiah', symbol: 'Rp', decimals: 0, locale: 'id-ID' },
] as const;

const IDR_META: FinanceCurrencyMeta = SUPPORTED_CURRENCIES[0];

export function getCurrencyMeta(_code?: FinanceCurrencyCode): FinanceCurrencyMeta {
  return IDR_META;
}

export function normalizeFinanceCurrency(_value: unknown): FinanceCurrencyCode {
  return 'IDR';
}

/**
 * Converts a major-unit numeric input (e.g. 5000000 IDR)
 * into an exact integer minor-unit ledger value.
 * IDR uses 0 decimal places (1 major = 1 minor).
 */
export function majorToMinor(major: number, _currency: FinanceCurrencyCode = 'IDR'): number {
  if (!Number.isFinite(major)) return 0;
  return Math.round(major);
}

/**
 * Converts an integer minor-unit ledger value back into major units for display/editing.
 * IDR uses 0 decimal places (1 minor = 1 major).
 */
export function minorToMajor(minor: number, _currency: FinanceCurrencyCode = 'IDR'): number {
  if (!Number.isFinite(minor)) return 0;
  return Math.round(minor);
}

/**
 * Formats an integer Rupiah (IDR) amount using Indonesian locale conventions.
 * Compact mode uses `rb` (ribu), `jt` (juta), and `M` (miliar).
 */
export function formatMinorUnits(
  minor: number,
  _currency: FinanceCurrencyCode = 'IDR',
  options?: { compact?: boolean; signed?: boolean }
): string {
  const safeMinor = Number.isFinite(minor) ? Math.round(minor) : 0;
  const abs = Math.abs(safeMinor);
  const signPrefix = safeMinor < 0 ? '-' : options?.signed && safeMinor > 0 ? '+' : '';

  if (options?.compact) {
    const fmtCompact = (val: number) =>
      val.toLocaleString('id-ID', { minimumFractionDigits: 0, maximumFractionDigits: 1 });
    if (abs >= 1_000_000_000) {
      return `${signPrefix}Rp ${fmtCompact(abs / 1_000_000_000)} M`;
    }
    if (abs >= 1_000_000) {
      return `${signPrefix}Rp ${fmtCompact(abs / 1_000_000)} jt`;
    }
    if (abs >= 1_000) {
      return `${signPrefix}Rp ${fmtCompact(abs / 1_000)} rb`;
    }
    return `${signPrefix}Rp ${abs.toLocaleString('id-ID')}`;
  }

  return `${signPrefix}Rp ${abs.toLocaleString('id-ID')}`;
}

export type FinanceIncomeMode = 'none' | 'daily' | 'weekly' | 'monthly' | 'irregular';

const VALID_INCOME_MODES: ReadonlySet<string> = new Set([
  'none',
  'daily',
  'weekly',
  'monthly',
  'irregular',
]);

function clampInt(n: number, min: number, max: number): number {
  if (!Number.isFinite(n)) return min;
  return Math.min(max, Math.max(min, Math.round(n)));
}

function safeNonNegMinor(n: unknown): number {
  if (typeof n !== 'number' || !Number.isFinite(n)) return 0;
  return Math.max(0, Math.round(n));
}

export type FinanceAccountType = 'bank' | 'ewallet' | 'cash' | 'investment';

export interface FinanceAccount {
  id: string;
  name: string;
  type: FinanceAccountType;
  balanceMinor: number;
  isLiquid: boolean;
}

const VALID_ACCOUNT_TYPES: ReadonlySet<string> = new Set([
  'bank',
  'ewallet',
  'cash',
  'investment',
]);

export function isLiquidAccountType(type: FinanceAccountType): boolean {
  return type !== 'investment';
}

export interface FinanceDebtAccount {
  id: string;
  name: string;
  balanceMinor: number;
  aprPct: number;
  minPaymentMinor: number;
}

export type FinanceGoalCategory =
  | 'emergency'
  | 'home'
  | 'education'
  | 'retirement'
  | 'vehicle'
  | 'travel'
  | 'custom';

export type FinanceGoalPriority = 'essential' | 'high' | 'normal';

export interface FinanceGoal {
  id: string;
  name: string;
  category: FinanceGoalCategory;
  priority: FinanceGoalPriority;
  targetMinor: number;
  currentSavedMinor: number;
  monthlyContributionMinor: number;
  targetMonths: number;
  linkedAccountId?: string;
}

const VALID_GOAL_CATEGORIES: ReadonlySet<string> = new Set([
  'emergency',
  'home',
  'education',
  'retirement',
  'vehicle',
  'travel',
  'custom',
]);

const VALID_GOAL_PRIORITIES: ReadonlySet<string> = new Set([
  'essential',
  'high',
  'normal',
]);

export interface FinanceProfile {
  version: 1;
  currency: FinanceCurrencyCode;
  incomeMode: FinanceIncomeMode;
  dailyIncomeMinor: number;
  workingDaysPerMonth: number;
  weeklyIncomeMinor: number;
  irregularFloorMinor: number;
  irregularTypicalMinor: number;
  irregularPeakMinor: number;
  monthlyNetIncomeMinor: number;
  monthlyFixedExpensesMinor: number;
  monthlyVariableExpensesMinor: number;
  liquidCashMinor: number;
  investedAssetsMinor: number;
  monthlyInvestContributionMinor: number;
  expectedAnnualReturnPct: number;
  annualVolatilityPct: number;
  annualInflationPct: number;
  annualFeePct: number;
  goalTargetMinor: number;
  goalHorizonYears: number;
  accounts: FinanceAccount[];
  debts: FinanceDebtAccount[];
  goals: FinanceGoal[];
  updatedAtIso: string;
}

/**
 * Always derives `liquidCashMinor` and `investedAssetsMinor` directly from `profile.accounts`
 * (0 when `accounts` is empty), making Financial Accounts the single source of truth.
 */
export function syncProfileBalancesFromAccounts(profile: FinanceProfile): FinanceProfile {
  let liquid = 0;
  let invested = 0;
  const accounts = Array.isArray(profile.accounts) ? profile.accounts : [];
  for (const acc of accounts) {
    const safeBalance = safeNonNegMinor(acc.balanceMinor);
    if (acc.isLiquid) {
      liquid += safeBalance;
    } else {
      invested += safeBalance;
    }
  }
  return {
    ...profile,
    liquidCashMinor: liquid,
    investedAssetsMinor: invested,
  };
}

/**
 * Resolves the effective monthly income in minor units (IDR) for any income cadence.
 */
export function resolveEffectiveMonthlyIncomeMinor(profile: FinanceProfile): number {
  switch (profile.incomeMode) {
    case 'none':
      return 0;
    case 'daily':
      return Math.round(
        Math.max(0, Number.isFinite(profile.dailyIncomeMinor) ? profile.dailyIncomeMinor : 0) *
          clampInt(profile.workingDaysPerMonth, 1, 31)
      );
    case 'weekly':
      return Math.round(
        (Math.max(0, Number.isFinite(profile.weeklyIncomeMinor) ? profile.weeklyIncomeMinor : 0) *
          52) /
          12
      );
    case 'irregular':
      return safeNonNegMinor(profile.irregularTypicalMinor);
    case 'monthly':
    default:
      return safeNonNegMinor(profile.monthlyNetIncomeMinor);
  }
}

/**
 * Normalizes any older saved/imported v1/v2 profile so new income-cadence fields
 * hydrate cleanly with `'monthly'` and safe numeric defaults.
 */
export function normalizeFinanceProfile(raw: Partial<FinanceProfile>): FinanceProfile {
  const base = createEmptyFinanceProfile();
  const incomeMode: FinanceIncomeMode =
    typeof raw.incomeMode === 'string' && VALID_INCOME_MODES.has(raw.incomeMode)
      ? (raw.incomeMode as FinanceIncomeMode)
      : 'monthly';

  const workingDaysRaw =
    typeof raw.workingDaysPerMonth === 'number' && Number.isFinite(raw.workingDaysPerMonth)
      ? raw.workingDaysPerMonth
      : 22;

  const liquidCashMinor = safeNonNegMinor(raw.liquidCashMinor);
  const investedAssetsMinor = safeNonNegMinor(raw.investedAssetsMinor);

  const accounts: FinanceAccount[] = Array.isArray(raw.accounts)
    ? raw.accounts
        .filter((a): a is FinanceAccount => Boolean(a && typeof a === 'object' && typeof a.name === 'string' && a.name.trim()))
        .map((a) => {
          const type: FinanceAccountType = VALID_ACCOUNT_TYPES.has(a.type) ? a.type : 'bank';
          return {
            id: typeof a.id === 'string' && a.id.trim() ? a.id : `acc-${Date.now()}`,
            name: a.name.trim(),
            type,
            balanceMinor: safeNonNegMinor(a.balanceMinor),
            isLiquid: typeof a.isLiquid === 'boolean' ? a.isLiquid : isLiquidAccountType(type),
          };
        })
    : [];

  if (accounts.length === 0 && (liquidCashMinor > 0 || investedAssetsMinor > 0)) {
    if (liquidCashMinor > 0) {
      accounts.push({
        id: 'acc-migrated-liquid',
        name: 'Main Cash / Bank',
        type: 'bank',
        balanceMinor: liquidCashMinor,
        isLiquid: true,
      });
    }
    if (investedAssetsMinor > 0) {
      accounts.push({
        id: 'acc-migrated-invest',
        name: 'Main Investments',
        type: 'investment',
        balanceMinor: investedAssetsMinor,
        isLiquid: false,
      });
    }
  }

  return syncProfileBalancesFromAccounts({
    version: 1,
    currency: normalizeFinanceCurrency(raw.currency),
    incomeMode,
    dailyIncomeMinor: safeNonNegMinor(raw.dailyIncomeMinor),
    workingDaysPerMonth: clampInt(workingDaysRaw, 1, 31),
    weeklyIncomeMinor: safeNonNegMinor(raw.weeklyIncomeMinor),
    irregularFloorMinor: safeNonNegMinor(raw.irregularFloorMinor),
    irregularTypicalMinor: safeNonNegMinor(raw.irregularTypicalMinor),
    irregularPeakMinor: safeNonNegMinor(raw.irregularPeakMinor),
    monthlyNetIncomeMinor: safeNonNegMinor(raw.monthlyNetIncomeMinor),
    monthlyFixedExpensesMinor: safeNonNegMinor(raw.monthlyFixedExpensesMinor),
    monthlyVariableExpensesMinor: safeNonNegMinor(raw.monthlyVariableExpensesMinor),
    liquidCashMinor,
    investedAssetsMinor,
    monthlyInvestContributionMinor: safeNonNegMinor(raw.monthlyInvestContributionMinor),
    expectedAnnualReturnPct:
      typeof raw.expectedAnnualReturnPct === 'number' && Number.isFinite(raw.expectedAnnualReturnPct)
        ? raw.expectedAnnualReturnPct
        : base.expectedAnnualReturnPct,
    annualVolatilityPct:
      typeof raw.annualVolatilityPct === 'number' && Number.isFinite(raw.annualVolatilityPct)
        ? raw.annualVolatilityPct
        : base.annualVolatilityPct,
    annualInflationPct:
      typeof raw.annualInflationPct === 'number' && Number.isFinite(raw.annualInflationPct)
        ? raw.annualInflationPct
        : base.annualInflationPct,
    annualFeePct:
      typeof raw.annualFeePct === 'number' && Number.isFinite(raw.annualFeePct)
        ? raw.annualFeePct
        : base.annualFeePct,
    goalTargetMinor: safeNonNegMinor(raw.goalTargetMinor),
    goalHorizonYears:
      typeof raw.goalHorizonYears === 'number' && Number.isFinite(raw.goalHorizonYears)
        ? Math.max(0, Math.round(raw.goalHorizonYears))
        : base.goalHorizonYears,
    debts: Array.isArray(raw.debts) ? raw.debts : [],
    goals: Array.isArray(raw.goals)
      ? raw.goals
          .filter(
            (g): g is FinanceGoal =>
              Boolean(g && typeof g === 'object' && typeof g.name === 'string' && g.name.trim())
          )
          .map((g, idx) => {
            const category: FinanceGoalCategory = VALID_GOAL_CATEGORIES.has(g.category)
              ? g.category
              : 'custom';
            const priority: FinanceGoalPriority = VALID_GOAL_PRIORITIES.has(g.priority)
              ? g.priority
              : 'normal';
            const linkedAccountId =
              typeof g.linkedAccountId === 'string' && g.linkedAccountId.trim()
                ? g.linkedAccountId.trim()
                : undefined;
            const targetMinor = Math.max(1, safeNonNegMinor(g.targetMinor));
            const targetMonths = clampInt(
              typeof g.targetMonths === 'number' && Number.isFinite(g.targetMonths)
                ? g.targetMonths
                : 12,
              1,
              600
            );
            return {
              id: typeof g.id === 'string' && g.id.trim() ? g.id : `goal-${Date.now()}-${idx}`,
              name: g.name.trim(),
              category,
              priority,
              targetMinor,
              currentSavedMinor: safeNonNegMinor(g.currentSavedMinor),
              monthlyContributionMinor: safeNonNegMinor(g.monthlyContributionMinor),
              targetMonths,
              ...(linkedAccountId ? { linkedAccountId } : {}),
            };
          })
      : [],
    accounts,
    updatedAtIso:
      typeof raw.updatedAtIso === 'string' && raw.updatedAtIso.trim()
        ? raw.updatedAtIso
        : base.updatedAtIso,
  });
}

export function isEmptyFinanceProfile(profile: FinanceProfile): boolean {
  return (
    resolveEffectiveMonthlyIncomeMinor(profile) === 0 &&
    profile.monthlyFixedExpensesMinor === 0 &&
    profile.monthlyVariableExpensesMinor === 0 &&
    profile.liquidCashMinor === 0 &&
    profile.investedAssetsMinor === 0 &&
    profile.accounts.length === 0 &&
    profile.debts.length === 0 &&
    profile.goals.length === 0
  );
}

export function createSampleFinanceProfile(): FinanceProfile {
  return {
    version: 1,
    currency: 'IDR',
    incomeMode: 'monthly',
    dailyIncomeMinor: 0,
    workingDaysPerMonth: 22,
    weeklyIncomeMinor: 0,
    irregularFloorMinor: 0,
    irregularTypicalMinor: 0,
    irregularPeakMinor: 0,
    monthlyNetIncomeMinor: 15_000_000,
    monthlyFixedExpensesMinor: 6_500_000,
    monthlyVariableExpensesMinor: 3_500_000,
    liquidCashMinor: 40_000_000,
    investedAssetsMinor: 120_000_000,
    monthlyInvestContributionMinor: 3_000_000,
    expectedAnnualReturnPct: 8.0,
    annualVolatilityPct: 14.0,
    annualInflationPct: 3.5,
    annualFeePct: 0.25,
    goalTargetMinor: 1_000_000_000,
    goalHorizonYears: 10,
    accounts: [
      { id: 'acc-sample-bca', name: 'BCA Tabungan', type: 'bank', balanceMinor: 30_000_000, isLiquid: true },
      { id: 'acc-sample-gopay', name: 'GoPay / E-Wallet', type: 'ewallet', balanceMinor: 5_000_000, isLiquid: true },
      { id: 'acc-sample-cash', name: 'Tunai / Dompet', type: 'cash', balanceMinor: 5_000_000, isLiquid: true },
      { id: 'acc-sample-bibit', name: 'Bibit RDPU & SBN', type: 'investment', balanceMinor: 120_000_000, isLiquid: false },
    ],
    debts: [
      {
        id: 'debt-sample-card',
        name: 'Kartu Kredit (21% APR)',
        balanceMinor: 18_000_000,
        aprPct: 21.0,
        minPaymentMinor: 900_000,
      },
      {
        id: 'debt-sample-auto',
        name: 'Cicilan Kendaraan (11% APR)',
        balanceMinor: 45_000_000,
        aprPct: 11.0,
        minPaymentMinor: 1_650_000,
      },
    ],
    goals: [
      {
        id: 'goal-sample-emergency',
        name: 'Dana Darurat 6 Bulan',
        category: 'emergency',
        priority: 'essential',
        targetMinor: 60_000_000,
        currentSavedMinor: 0,
        monthlyContributionMinor: 2_000_000,
        targetMonths: 18,
        linkedAccountId: 'acc-sample-bca',
      },
      {
        id: 'goal-sample-home',
        name: 'DP Rumah',
        category: 'home',
        priority: 'high',
        targetMinor: 250_000_000,
        currentSavedMinor: 40_000_000,
        monthlyContributionMinor: 3_000_000,
        targetMonths: 36,
      },
    ],
    updatedAtIso: new Date().toISOString(),
  };
}

export function createEmptyFinanceProfile(): FinanceProfile {
  return {
    version: 1,
    currency: 'IDR',
    incomeMode: 'monthly',
    dailyIncomeMinor: 0,
    workingDaysPerMonth: 22,
    weeklyIncomeMinor: 0,
    irregularFloorMinor: 0,
    irregularTypicalMinor: 0,
    irregularPeakMinor: 0,
    monthlyNetIncomeMinor: 0,
    monthlyFixedExpensesMinor: 0,
    monthlyVariableExpensesMinor: 0,
    liquidCashMinor: 0,
    investedAssetsMinor: 0,
    monthlyInvestContributionMinor: 0,
    expectedAnnualReturnPct: 8.0,
    annualVolatilityPct: 14.0,
    annualInflationPct: 3.5,
    annualFeePct: 0.25,
    goalTargetMinor: 0,
    goalHorizonYears: 10,
    accounts: [],
    debts: [],
    goals: [],
    updatedAtIso: new Date().toISOString(),
  };
}
