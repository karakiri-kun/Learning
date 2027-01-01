import {
  resolveEffectiveMonthlyIncomeMinor,
  type FinanceDebtAccount,
  type FinanceProfile,
} from './financeTypes.ts';

export type DebtPayoffStrategy = 'avalanche' | 'snowball';

export interface CashFlowMetrics {
  effectiveMonthlyIncomeMinor: number;
  dailyBurnMinor: number;
  totalMonthlyExpensesMinor: number;
  totalDebtMinPaymentsMinor: number;
  monthlySurplusMinor: number;
  savingsRatePct: number | null;
  debtToIncomePct: number | null;
  normalRunwayMonths: number;
  austerityRunwayMonths: number;
  netCashOutMonths: number | null;
  recommendedRunwayMonths: number;
  runwayTargetSource: 'goal' | 'recommended';
  floorSurplusMinor: number | null;
  incomeSpreadPct: number | null;
  totalDebtMinor: number;
  netWorthMinor: number;
}

export interface DebtSchedulePoint {
  month: number;
  totalRemainingMinor: number;
  interestPaidThisMonthMinor: number;
  principalPaidThisMonthMinor: number;
  cumulativeInterestMinor: number;
  remainingDebtCount: number;
}

export interface DebtPayoffSimulation {
  strategy: DebtPayoffStrategy;
  monthsToDebtFree: number | null;
  totalInterestMinor: number;
  totalPaidMinor: number;
  schedule: DebtSchedulePoint[];
  capped: boolean;
}

export interface DebtStrategyComparison {
  avalanche: DebtPayoffSimulation;
  snowball: DebtPayoffSimulation;
  interestSavedMinor: number;
  monthsSaved: number;
}

export interface StressTestShock {
  incomeDropPct: number;
  shockDurationMonths: number;
  oneTimeShockMinor: number;
  expenseCutPct: number;
  horizonMonths?: number;
}

export interface StressTestPoint {
  month: number;
  cashMinor: number;
  netFlowMinor: number;
  isShockActive: boolean;
}

export interface StressTestResult {
  timeline: StressTestPoint[];
  depletionMonth: number | null;
  lowestCashMinor: number;
  survived: boolean;
}

export interface FeeDragComparison {
  lowFeePct: number;
  highFeePct: number;
  lowFeeTerminalRealMinor: number;
  highFeeTerminalRealMinor: number;
  feeDragRealMinor: number;
  feeDragPctOfWealth: number;
}

function clamp(n: number, min: number, max: number): number {
  if (!Number.isFinite(n)) return min;
  return Math.min(max, Math.max(min, n));
}

function safeMinor(n: number): number {
  if (!Number.isFinite(n)) return 0;
  return Math.round(n);
}

export function computeCashFlowMetrics(profile: FinanceProfile): CashFlowMetrics {
  const effectiveMonthlyIncomeMinor = resolveEffectiveMonthlyIncomeMinor(profile);
  const fixed = Math.max(0, safeMinor(profile.monthlyFixedExpensesMinor));
  const variable = Math.max(0, safeMinor(profile.monthlyVariableExpensesMinor));
  const totalDebtMinPaymentsMinor = profile.debts.reduce(
    (sum, d) => sum + Math.max(0, safeMinor(d.minPaymentMinor)),
    0
  );
  const totalMonthlyExpensesMinor = fixed + variable;
  const dailyBurnMinor = Math.round(totalMonthlyExpensesMinor / 30);
  const monthlySurplusMinor = effectiveMonthlyIncomeMinor - totalMonthlyExpensesMinor;
  const savingsRatePct =
    effectiveMonthlyIncomeMinor > 0
      ? Math.round((monthlySurplusMinor / effectiveMonthlyIncomeMinor) * 1000) / 10
      : null;
  const debtToIncomePct =
    effectiveMonthlyIncomeMinor > 0
      ? Math.round((totalDebtMinPaymentsMinor / effectiveMonthlyIncomeMinor) * 1000) / 10
      : null;
  const liquid = Math.max(0, safeMinor(profile.liquidCashMinor));
  const invested = Math.max(0, safeMinor(profile.investedAssetsMinor));
  const totalDebtMinor = profile.debts.reduce(
    (sum, d) => sum + Math.max(0, safeMinor(d.balanceMinor)),
    0
  );
  const normalBurn = totalMonthlyExpensesMinor;
  const austerityBurn = fixed;
  const normalRunwayMonths = normalBurn > 0 ? Math.round((liquid / normalBurn) * 10) / 10 : liquid > 0 ? 999 : 0;
  const austerityRunwayMonths =
    austerityBurn > 0 ? Math.round((liquid / austerityBurn) * 10) / 10 : liquid > 0 ? 999 : 0;
  const netCashOutMonths =
    monthlySurplusMinor < 0 && liquid > 0
      ? Math.round((liquid / Math.abs(monthlySurplusMinor)) * 10) / 10
      : null;
  const defaultRecommendedRunwayMonths =
    profile.incomeMode === 'irregular' || profile.incomeMode === 'daily' ? 9 : 6;
  const activeRunwayGoalMonths = (profile.goals ?? [])
    .filter((g) => g.targetKind === 'runway_months' && (g.targetRunwayMonths ?? 0) > 0)
    .map((g) => g.targetRunwayMonths as number);
  const explicitRunwayGoalMonths =
    activeRunwayGoalMonths.length > 0 ? Math.max(...activeRunwayGoalMonths) : null;
  const recommendedRunwayMonths = explicitRunwayGoalMonths ?? defaultRecommendedRunwayMonths;
  const runwayTargetSource: 'goal' | 'recommended' =
    explicitRunwayGoalMonths !== null ? 'goal' : 'recommended';
  const floorSurplusMinor =
    profile.incomeMode === 'irregular'
      ? Math.max(0, safeMinor(profile.irregularFloorMinor)) - totalMonthlyExpensesMinor
      : null;
  const typicalMinor = Math.max(0, safeMinor(profile.irregularTypicalMinor));
  const incomeSpreadPct =
    profile.incomeMode === 'irregular' && typicalMinor > 0
      ? Math.round(
          ((Math.max(0, safeMinor(profile.irregularPeakMinor)) -
            Math.max(0, safeMinor(profile.irregularFloorMinor))) /
            typicalMinor) *
            100
        )
      : null;
  const netWorthMinor = liquid + invested - totalDebtMinor;

  return {
    effectiveMonthlyIncomeMinor,
    dailyBurnMinor,
    totalMonthlyExpensesMinor,
    totalDebtMinPaymentsMinor,
    monthlySurplusMinor,
    savingsRatePct,
    debtToIncomePct,
    normalRunwayMonths,
    austerityRunwayMonths,
    netCashOutMonths,
    recommendedRunwayMonths,
    runwayTargetSource,
    floorSurplusMinor,
    incomeSpreadPct,
    totalDebtMinor,
    netWorthMinor,
  };
}

export function simulateDebtPayoff(
  debts: readonly FinanceDebtAccount[],
  extraMonthlyMinor: number,
  strategy: DebtPayoffStrategy,
  maxMonths = 600
): DebtPayoffSimulation {
  const safeMaxMonths = Math.max(1, Math.min(1200, Math.round(maxMonths)));
  const extraBudget = Math.max(0, safeMinor(extraMonthlyMinor));

  interface ActiveDebt {
    id: string;
    balanceMinor: number;
    aprPct: number;
    minPaymentMinor: number;
  }

  const active: ActiveDebt[] = debts
    .map((d) => ({
      id: d.id,
      balanceMinor: Math.max(0, safeMinor(d.balanceMinor)),
      aprPct: Math.max(0, Number.isFinite(d.aprPct) ? d.aprPct : 0),
      minPaymentMinor: Math.max(0, safeMinor(d.minPaymentMinor)),
    }))
    .filter((d) => d.balanceMinor > 0);

  if (active.length === 0) {
    return {
      strategy,
      monthsToDebtFree: 0,
      totalInterestMinor: 0,
      totalPaidMinor: 0,
      schedule: [
        {
          month: 0,
          totalRemainingMinor: 0,
          interestPaidThisMonthMinor: 0,
          principalPaidThisMonthMinor: 0,
          cumulativeInterestMinor: 0,
          remainingDebtCount: 0,
        },
      ],
      capped: false,
    };
  }

  const initialRemaining = active.reduce((sum, d) => sum + d.balanceMinor, 0);
  const schedule: DebtSchedulePoint[] = [
    {
      month: 0,
      totalRemainingMinor: initialRemaining,
      interestPaidThisMonthMinor: 0,
      principalPaidThisMonthMinor: 0,
      cumulativeInterestMinor: 0,
      remainingDebtCount: active.length,
    },
  ];

  let cumulativeInterestMinor = 0;
  let totalPaidMinor = 0;

  for (let month = 1; month <= safeMaxMonths; month += 1) {
    let interestThisMonth = 0;
    let principalThisMonth = 0;

    // 1. Accrue integer minor-unit monthly interest
    for (const debt of active) {
      if (debt.balanceMinor <= 0) continue;
      const monthlyRate = debt.aprPct / 100 / 12;
      const interest = Math.round(debt.balanceMinor * monthlyRate);
      debt.balanceMinor += interest;
      interestThisMonth += interest;
    }

    // 2. Pay minimum payments on all active debts
    let availableExtra = extraBudget;
    for (const debt of active) {
      if (debt.balanceMinor <= 0) continue;
      const targetPay = Math.min(debt.balanceMinor, debt.minPaymentMinor);
      debt.balanceMinor -= targetPay;
      totalPaidMinor += targetPay;
      principalThisMonth += targetPay;
    }

    // 3. Apply extra payment according to strategy priority
    const prioritized = active
      .filter((d) => d.balanceMinor > 0)
      .sort((a, b) => {
        if (strategy === 'avalanche') {
          if (b.aprPct !== a.aprPct) return b.aprPct - a.aprPct;
          return a.balanceMinor - b.balanceMinor;
        }
        if (a.balanceMinor !== b.balanceMinor) return a.balanceMinor - b.balanceMinor;
        return b.aprPct - a.aprPct;
      });

    for (const debt of prioritized) {
      if (availableExtra <= 0) break;
      const extraPay = Math.min(debt.balanceMinor, availableExtra);
      debt.balanceMinor -= extraPay;
      availableExtra -= extraPay;
      totalPaidMinor += extraPay;
      principalThisMonth += extraPay;
    }

    cumulativeInterestMinor += interestThisMonth;
    const totalRemainingMinor = active.reduce((sum, d) => sum + d.balanceMinor, 0);
    const remainingDebtCount = active.filter((d) => d.balanceMinor > 0).length;

    schedule.push({
      month,
      totalRemainingMinor,
      interestPaidThisMonthMinor: interestThisMonth,
      principalPaidThisMonthMinor: Math.max(0, principalThisMonth - interestThisMonth),
      cumulativeInterestMinor,
      remainingDebtCount,
    });

    if (totalRemainingMinor === 0) {
      return {
        strategy,
        monthsToDebtFree: month,
        totalInterestMinor: cumulativeInterestMinor,
        totalPaidMinor,
        schedule,
        capped: false,
      };
    }
  }

  return {
    strategy,
    monthsToDebtFree: null,
    totalInterestMinor: cumulativeInterestMinor,
    totalPaidMinor,
    schedule,
    capped: true,
  };
}

export function compareDebtStrategies(
  debts: readonly FinanceDebtAccount[],
  extraMonthlyMinor: number
): DebtStrategyComparison {
  const avalanche = simulateDebtPayoff(debts, extraMonthlyMinor, 'avalanche');
  const snowball = simulateDebtPayoff(debts, extraMonthlyMinor, 'snowball');
  const interestSavedMinor = snowball.totalInterestMinor - avalanche.totalInterestMinor;
  const monthsSaved =
    snowball.monthsToDebtFree !== null && avalanche.monthsToDebtFree !== null
      ? snowball.monthsToDebtFree - avalanche.monthsToDebtFree
      : 0;

  return {
    avalanche,
    snowball,
    interestSavedMinor,
    monthsSaved,
  };
}

export function simulateStressTest(
  profile: FinanceProfile,
  shock: StressTestShock
): StressTestResult {
  const horizonMonths = Math.max(1, Math.min(120, Math.round(shock.horizonMonths ?? 24)));
  const incomeDropPct = clamp(shock.incomeDropPct, 0, 100);
  const shockDurationMonths = Math.max(0, Math.round(shock.shockDurationMonths));
  const oneTimeShockMinor = Math.max(0, safeMinor(shock.oneTimeShockMinor));
  const expenseCutPct = clamp(shock.expenseCutPct, 0, 80);

  const baseIncome = resolveEffectiveMonthlyIncomeMinor(profile);
  const baseExpense =
    Math.max(0, safeMinor(profile.monthlyFixedExpensesMinor)) +
    Math.max(0, safeMinor(profile.monthlyVariableExpensesMinor));
  const startCash = Math.max(0, safeMinor(profile.liquidCashMinor)) - oneTimeShockMinor;

  const timeline: StressTestPoint[] = [
    {
      month: 0,
      cashMinor: startCash,
      netFlowMinor: -oneTimeShockMinor,
      isShockActive: shockDurationMonths > 0 || oneTimeShockMinor > 0,
    },
  ];

  let cashMinor = startCash;
  let lowestCashMinor = startCash;
  let depletionMonth: number | null = startCash < 0 ? 0 : null;

  for (let month = 1; month <= horizonMonths; month += 1) {
    const isShockActive = month <= shockDurationMonths;
    const effectiveIncome = isShockActive
      ? Math.round(baseIncome * (1 - incomeDropPct / 100))
      : baseIncome;
    const effectiveExpense = isShockActive
      ? Math.round(baseExpense * (1 - expenseCutPct / 100))
      : baseExpense;
    const netFlowMinor = effectiveIncome - effectiveExpense;
    cashMinor += netFlowMinor;

    if (cashMinor < lowestCashMinor) {
      lowestCashMinor = cashMinor;
    }
    if (depletionMonth === null && cashMinor < 0) {
      depletionMonth = month;
    }

    timeline.push({
      month,
      cashMinor,
      netFlowMinor,
      isShockActive,
    });
  }

  return {
    timeline,
    depletionMonth,
    lowestCashMinor,
    survived: depletionMonth === null,
  };
}

function deterministicTerminalRealMinor(profile: FinanceProfile, feePct: number): number {
  const years = Math.max(0, Math.min(60, Math.round(profile.goalHorizonYears)));
  let balance = Math.max(0, safeMinor(profile.investedAssetsMinor));
  const annualContrib = Math.max(0, safeMinor(profile.monthlyInvestContributionMinor)) * 12;
  const nominalRate = (Number.isFinite(profile.expectedAnnualReturnPct) ? profile.expectedAnnualReturnPct : 0) / 100;
  const inflationRate = (Number.isFinite(profile.annualInflationPct) ? profile.annualInflationPct : 0) / 100;
  const feeRate = Math.max(0, Number.isFinite(feePct) ? feePct : 0) / 100;
  const realNetRate = (1 + nominalRate - feeRate) / (1 + inflationRate) - 1;

  for (let y = 0; y < years; y += 1) {
    balance = Math.round(balance * (1 + realNetRate) + annualContrib * (1 + realNetRate / 2));
  }
  return Math.max(0, balance);
}

export function computeFeeDragComparison(
  profile: FinanceProfile,
  highFeePct = 1.0
): FeeDragComparison {
  const lowFeePct = Math.max(0, Number.isFinite(profile.annualFeePct) ? profile.annualFeePct : 0);
  const effectiveHighFeePct = Math.max(lowFeePct, highFeePct);
  const lowFeeTerminalRealMinor = deterministicTerminalRealMinor(profile, lowFeePct);
  const highFeeTerminalRealMinor = deterministicTerminalRealMinor(profile, effectiveHighFeePct);
  const feeDragRealMinor = Math.max(0, lowFeeTerminalRealMinor - highFeeTerminalRealMinor);
  const feeDragPctOfWealth =
    lowFeeTerminalRealMinor > 0
      ? Math.round((feeDragRealMinor / lowFeeTerminalRealMinor) * 1000) / 10
      : 0;

  return {
    lowFeePct,
    highFeePct: effectiveHighFeePct,
    lowFeeTerminalRealMinor,
    highFeeTerminalRealMinor,
    feeDragRealMinor,
    feeDragPctOfWealth,
  };
}
