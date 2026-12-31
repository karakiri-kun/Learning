export type FinanceCurrencyCode = 'USD' | 'IDR' | 'EUR' | 'GBP' | 'SGD' | 'JPY' | 'AUD' | 'CAD';

export interface FinanceCurrencyMeta {
  readonly code: FinanceCurrencyCode;
  readonly label: string;
  readonly symbol: string;
  readonly decimals: 0 | 2;
  readonly locale: string;
}

export const SUPPORTED_CURRENCIES: readonly FinanceCurrencyMeta[] = [
  { code: 'USD', label: 'US Dollar', symbol: '$', decimals: 2, locale: 'en-US' },
  { code: 'IDR', label: 'Indonesian Rupiah', symbol: 'Rp', decimals: 0, locale: 'id-ID' },
  { code: 'EUR', label: 'Euro', symbol: '€', decimals: 2, locale: 'de-DE' },
  { code: 'GBP', label: 'British Pound', symbol: '£', decimals: 2, locale: 'en-GB' },
  { code: 'SGD', label: 'Singapore Dollar', symbol: 'S$', decimals: 2, locale: 'en-SG' },
  { code: 'JPY', label: 'Japanese Yen', symbol: '¥', decimals: 0, locale: 'ja-JP' },
  { code: 'AUD', label: 'Australian Dollar', symbol: 'A$', decimals: 2, locale: 'en-AU' },
  { code: 'CAD', label: 'Canadian Dollar', symbol: 'C$', decimals: 2, locale: 'en-CA' },
] as const;

const CURRENCY_MAP = new Map<FinanceCurrencyCode, FinanceCurrencyMeta>(
  SUPPORTED_CURRENCIES.map((c) => [c.code, c])
);

export function getCurrencyMeta(code: FinanceCurrencyCode): FinanceCurrencyMeta {
  return CURRENCY_MAP.get(code) ?? SUPPORTED_CURRENCIES[0];
}

export function isSupportedCurrency(value: unknown): value is FinanceCurrencyCode {
  return typeof value === 'string' && CURRENCY_MAP.has(value as FinanceCurrencyCode);
}

/**
 * Converts a major-unit numeric input (e.g. 1234.56 USD or 5000000 IDR)
 * into an exact integer minor-unit ledger value.
 */
export function majorToMinor(major: number, currency: FinanceCurrencyCode): number {
  if (!Number.isFinite(major)) return 0;
  const { decimals } = getCurrencyMeta(currency);
  const factor = decimals === 0 ? 1 : 100;
  return Math.round(major * factor);
}

/**
 * Converts an integer minor-unit ledger value back into major units for display/editing.
 */
export function minorToMajor(minor: number, currency: FinanceCurrencyCode): number {
  if (!Number.isFinite(minor)) return 0;
  const { decimals } = getCurrencyMeta(currency);
  const factor = decimals === 0 ? 1 : 100;
  return minor / factor;
}

/**
 * Formats an integer minor-unit amount using the currency's exact decimal precision.
 */
export function formatMinorUnits(
  minor: number,
  currency: FinanceCurrencyCode,
  options?: { compact?: boolean; signed?: boolean }
): string {
  const safeMinor = Number.isFinite(minor) ? Math.round(minor) : 0;
  const meta = getCurrencyMeta(currency);
  const major = minorToMajor(safeMinor, currency);
  const formatted = new Intl.NumberFormat(meta.locale, {
    style: 'currency',
    currency: meta.code,
    minimumFractionDigits: options?.compact ? 0 : meta.decimals,
    maximumFractionDigits: options?.compact ? 1 : meta.decimals,
    notation: options?.compact ? 'compact' : 'standard',
  }).format(major);
  if (options?.signed && safeMinor > 0) {
    return `+${formatted}`;
  }
  return formatted;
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

export function createSampleFinanceProfile(currency: FinanceCurrencyCode = 'USD'): FinanceProfile {
  const scale = (usdMajor: number) => {
    if (currency === 'IDR') return Math.round(usdMajor * 16_000);
    if (currency === 'JPY') return Math.round(usdMajor * 150);
    return majorToMinor(usdMajor, currency);
  };

  return {
    version: 1,
    currency,
    monthlyNetIncomeMinor: scale(5200),
    monthlyFixedExpensesMinor: scale(2100),
    monthlyVariableExpensesMinor: scale(1100),
    liquidCashMinor: scale(14000),
    investedAssetsMinor: scale(35000),
    monthlyInvestContributionMinor: scale(1000),
    expectedAnnualReturnPct: 7.0,
    annualVolatilityPct: 15.0,
    annualInflationPct: 2.5,
    annualFeePct: 0.15,
    goalTargetMinor: scale(350000),
    goalHorizonYears: 12,
    debts: [
      {
        id: 'debt-sample-card',
        name: 'Credit Card',
        balanceMinor: scale(4800),
        aprPct: 21.9,
        minPaymentMinor: scale(150),
      },
      {
        id: 'debt-sample-auto',
        name: 'Auto Loan',
        balanceMinor: scale(11500),
        aprPct: 6.4,
        minPaymentMinor: scale(280),
      },
    ],
    updatedAtIso: new Date().toISOString(),
  };
}

export function createEmptyFinanceProfile(currency: FinanceCurrencyCode = 'USD'): FinanceProfile {
  return {
    version: 1,
    currency,
    monthlyNetIncomeMinor: 0,
    monthlyFixedExpensesMinor: 0,
    monthlyVariableExpensesMinor: 0,
    liquidCashMinor: 0,
    investedAssetsMinor: 0,
    monthlyInvestContributionMinor: 0,
    expectedAnnualReturnPct: 7.0,
    annualVolatilityPct: 15.0,
    annualInflationPct: 2.5,
    annualFeePct: 0.15,
    goalTargetMinor: 0,
    goalHorizonYears: 10,
    debts: [],
    updatedAtIso: new Date().toISOString(),
  };
}
