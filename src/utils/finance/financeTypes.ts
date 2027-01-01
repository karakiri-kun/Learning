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

export interface FinanceDebtAccount {
  id: string;
  name: string;
  balanceMinor: number;
  aprPct: number;
  minPaymentMinor: number;
}

export interface FinanceProfile {
  version: 1;
  currency: FinanceCurrencyCode;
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
  debts: FinanceDebtAccount[];
  updatedAtIso: string;
}

export function isEmptyFinanceProfile(profile: FinanceProfile): boolean {
  return (
    profile.monthlyNetIncomeMinor === 0 &&
    profile.monthlyFixedExpensesMinor === 0 &&
    profile.monthlyVariableExpensesMinor === 0 &&
    profile.liquidCashMinor === 0 &&
    profile.investedAssetsMinor === 0 &&
    profile.debts.length === 0
  );
}

export function createSampleFinanceProfile(): FinanceProfile {
  return {
    version: 1,
    currency: 'IDR',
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
    updatedAtIso: new Date().toISOString(),
  };
}

export function createEmptyFinanceProfile(): FinanceProfile {
  return {
    version: 1,
    currency: 'IDR',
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
    debts: [],
    updatedAtIso: new Date().toISOString(),
  };
}
