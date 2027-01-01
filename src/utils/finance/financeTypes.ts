import { createEmptyFinanceProfile } from './financeSampleProfiles.ts';
export { createEmptyFinanceProfile, createSampleFinanceProfile } from './financeSampleProfiles.ts';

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
 * Compact mode uses standard English suffixes: `K`, `M`, `B`, `T` with dot decimals.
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
      val.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 1 });
    if (abs >= 1_000_000_000_000) {
      return `${signPrefix}Rp ${fmtCompact(abs / 1_000_000_000_000)}T`;
    }
    if (abs >= 1_000_000_000) {
      return `${signPrefix}Rp ${fmtCompact(abs / 1_000_000_000)}B`;
    }
    if (abs >= 1_000_000) {
      return `${signPrefix}Rp ${fmtCompact(abs / 1_000_000)}M`;
    }
    if (abs >= 1_000) {
      return `${signPrefix}Rp ${fmtCompact(abs / 1_000)}K`;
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

export type FinanceGoalTargetKind =
  | 'fixed_amount'
  | 'runway_months'
  | 'debt_free'
  | 'savings_rate_pct';

export interface FinanceGoal {
  id: string;
  name: string;
  category: FinanceGoalCategory;
  priority: FinanceGoalPriority;
  targetKind: FinanceGoalTargetKind;
  targetMinor: number;
  targetRunwayMonths?: number;
  targetSavingsRatePct?: number;
  currentSavedMinor: number;
  monthlyContributionMinor: number;
  targetMonths: number;
  linkedAccountId?: string;
}

const VALID_GOAL_TARGET_KINDS: ReadonlySet<string> = new Set([
  'fixed_amount',
  'runway_months',
  'debt_free',
  'savings_rate_pct',
]);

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
            const targetKind: FinanceGoalTargetKind =
              typeof g.targetKind === 'string' && VALID_GOAL_TARGET_KINDS.has(g.targetKind)
                ? (g.targetKind as FinanceGoalTargetKind)
                : 'fixed_amount';
            const linkedAccountId =
              typeof g.linkedAccountId === 'string' && g.linkedAccountId.trim()
                ? g.linkedAccountId.trim()
                : undefined;
            const targetMinor =
              targetKind === 'fixed_amount'
                ? Math.max(1, safeNonNegMinor(g.targetMinor))
                : safeNonNegMinor(g.targetMinor);
            const targetRunwayMonths =
              targetKind === 'runway_months'
                ? clampInt(
                    typeof g.targetRunwayMonths === 'number' && Number.isFinite(g.targetRunwayMonths)
                      ? g.targetRunwayMonths
                      : 6,
                    1,
                    60
                  )
                : undefined;
            const targetSavingsRatePct =
              targetKind === 'savings_rate_pct'
                ? clampInt(
                    typeof g.targetSavingsRatePct === 'number' &&
                      Number.isFinite(g.targetSavingsRatePct)
                      ? g.targetSavingsRatePct
                      : 20,
                    1,
                    95
                  )
                : undefined;
            const targetMonths = clampInt(
              typeof g.targetMonths === 'number' && Number.isFinite(g.targetMonths)
                ? g.targetMonths
                : 0,
              0,
              600
            );
            return {
              id: typeof g.id === 'string' && g.id.trim() ? g.id : `goal-${Date.now()}-${idx}`,
              name: g.name.trim(),
              category,
              priority,
              targetKind,
              targetMinor,
              ...(targetRunwayMonths !== undefined ? { targetRunwayMonths } : {}),
              ...(targetSavingsRatePct !== undefined ? { targetSavingsRatePct } : {}),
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
