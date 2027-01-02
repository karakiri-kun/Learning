import type { LocalChatMessage } from '../ai/localLlmClient.ts';
import type {
  EmpiricalIrregularIncomeEstimate,
  EmpiricalVariableExpenseEstimate,
} from './financeEmpiricalEstimator.ts';
import type { FinanceLedgerAnalytics } from './financeLedgerAnalytics.ts';
import type { MonteCarloForecastResult } from './financeMonteCarlo.ts';
import {
  compareDebtStrategies,
  computeCashFlowMetrics,
  computeFeeDragComparison,
} from './financeOracle.ts';
import { evaluateFinanceGoal, summarizeFinanceGoals } from './financeGoalOracle.ts';
import { formatMinorUnits, type FinanceProfile } from './financeTypes.ts';

export interface FinanceDossierInput {
  readonly profile: FinanceProfile;
  readonly monteCarlo: MonteCarloForecastResult;
  readonly ledgerAnalytics: FinanceLedgerAnalytics | null;
  readonly extraMonthlyDebtMinor?: number;
  readonly variableEstimate?: EmpiricalVariableExpenseEstimate;
  readonly irregularIncomeEstimate?: EmpiricalIrregularIncomeEstimate;
}

/**
 * Compiles a 100% deterministic Markdown financial dossier from all oracle modules.
 * Works completely offline with zero AI dependency.
 */
export function compileDeterministicFinanceDossier(input: FinanceDossierInput): string {
  const { profile, monteCarlo, ledgerAnalytics } = input;
  const currency = profile.currency;
  const fmt = (minor: number) => formatMinorUnits(minor, currency);

  const metrics = computeCashFlowMetrics(profile);
  const extraDebtMinor =
    input.extraMonthlyDebtMinor ?? Math.max(0, metrics.monthlySurplusMinor);
  const debtComparison = compareDebtStrategies(profile.debts, extraDebtMinor);
  const feeDrag = computeFeeDragComparison(profile, 1.0);
  const highestApr = profile.debts.reduce((max, d) => Math.max(max, d.aprPct), 0);

  const savingsRateLabel =
    metrics.savingsRatePct === null ? 'N/A (No Income)' : `${metrics.savingsRatePct.toFixed(1)}%`;
  const dtiLabel =
    metrics.debtToIncomePct === null ? 'N/A (No Income)' : `${metrics.debtToIncomePct.toFixed(1)}%`;

  const runwayDays = Math.round(metrics.normalRunwayMonths * 30);
  const normalRunwayLabel =
    metrics.normalRunwayMonths > 0
      ? `${metrics.normalRunwayMonths.toFixed(1)} months (~${runwayDays} days)`
      : `${metrics.normalRunwayMonths.toFixed(1)} months`;

  const partialSpans: number[] = [];
  if (input.variableEstimate?.isPartialMonth) partialSpans.push(input.variableEstimate.spanDays);
  if (profile.incomeMode === 'irregular' && input.irregularIncomeEstimate?.isPartialMonth) {
    partialSpans.push(input.irregularIncomeEstimate.spanDays);
  }
  const hasPartialMonth = partialSpans.length > 0;
  const partialSpanDays = hasPartialMonth ? Math.max(...partialSpans) : 0;

  const lines: string[] = [
    '# Personal Finance Deterministic Brief',
    '',
    '> **Educational Simulation Notice:** Deterministic mathematical simulation for financial literacy — not licensed financial, tax, or investment advice.',
    '',
    '## 1. Cash Flow & Emergency Runway',
    `- **Income Pattern:** ${profile.incomeMode}`,
    `- **Effective Monthly Income:** ${fmt(metrics.effectiveMonthlyIncomeMinor)}`,
    `- **Fixed Burn:** ${fmt(profile.monthlyFixedExpensesMinor)} / month`,
    `- **Variable Burn:** ${fmt(profile.monthlyVariableExpensesMinor)} / month`,
    `- **Daily Burn:** ${fmt(metrics.dailyBurnMinor)}/day`,
    `- **Monthly Surplus:** ${fmt(metrics.monthlySurplusMinor)} (**Savings Rate:** ${savingsRateLabel})`,
    ...(hasPartialMonth
      ? [
          `- **Observation Window:** Partial month (${partialSpanDays} ${partialSpanDays === 1 ? 'day' : 'days'} logged — running totals are NOT a full 30-day month; treat deficit, savings rate, and runway as provisional)`,
        ]
      : []),
    `- **Debt-to-Income (Minimums):** ${dtiLabel}`,
    `- **Normal Runway:** ${normalRunwayLabel} · **Austerity Runway:** ${metrics.austerityRunwayMonths.toFixed(1)} months · **${metrics.runwayTargetSource === 'goal' ? 'Goal Runway Target' : 'Recommended Runway'}:** ${metrics.recommendedRunwayMonths} months`,
  ];

  if (metrics.netCashOutMonths !== null) {
    lines.push(`- **Net Cash-Out Horizon:** ${metrics.netCashOutMonths.toFixed(1)} months`);
  }

  if (profile.incomeMode === 'irregular') {
    const floorSurplus = metrics.floorSurplusMinor ?? 0;
    const spreadLabel = metrics.incomeSpreadPct !== null ? `${metrics.incomeSpreadPct}%` : 'N/A';
    lines.push(
      `- **Slow-Month Floor Surplus/Deficit:** ${fmt(floorSurplus)}`,
      `- **Income Spread:** ${spreadLabel}`
    );
  }

  lines.push(
    `- **Net Worth:** ${fmt(metrics.netWorthMinor)} (Liquid: ${fmt(profile.liquidCashMinor)}, Invested: ${fmt(profile.investedAssetsMinor)}, Debt: ${fmt(metrics.totalDebtMinor)})`
  );

  if (profile.accounts.length > 0) {
    lines.push('', '### Account Balances');
    for (const acc of profile.accounts) {
      lines.push(`- **${acc.name}** (${acc.type}): ${fmt(acc.balanceMinor)}`);
    }
  }

  if (profile.goals.length > 0) {
    const goalContext = {
      metrics,
      variableConfidence: input.variableEstimate?.confidence,
    };
    const goalSummary = summarizeFinanceGoals(
      profile.goals,
      profile.accounts,
      metrics.monthlySurplusMinor,
      goalContext
    );
    const liquidNames = profile.accounts.filter((a) => a.isLiquid).map((a) => a.name);
    lines.push('', '### Financial Goals');
    for (const goal of profile.goals) {
      const ev = evaluateFinanceGoal(goal, profile.accounts, goalContext);
      const uncertainNote = ev.isUncertain ? ' · Uncertain' : '';
      const paceSegment = !ev.hasDeadline
        ? `ETA ${ev.projectedMonthsAtPace !== null ? `${ev.projectedMonthsAtPace} mo` : 'stalled'}`
        : `Required ${fmt(ev.requiredMonthlyMinor)}/mo`;
      const fundingSource =
        ev.linkedAccountName === 'All Liquid Cash'
          ? liquidNames.length > 0
            ? `All Liquid Cash (${liquidNames.join(', ')})`
            : 'All Liquid Cash'
          : ev.linkedAccountName
            ? ev.linkedAccountName
            : 'Manual balance';
      lines.push(
        `- **${goal.name}** (${ev.status}): ${ev.progressPct}% · ${ev.targetSummaryLabel} · ${paceSegment} · Funded by: ${fundingSource}${uncertainNote}`
      );
    }
    if (goalSummary.overcommittedByMinor > 0) {
      lines.push(
        `- **Overcommitment Warning:** Goal commitments (${fmt(goalSummary.totalCommittedMonthlyMinor)}/mo) exceed available monthly surplus by ${fmt(goalSummary.overcommittedByMinor)}/mo.`
      );
    }
  }

  lines.push(
    '',
    '## 2. Debt Payoff Oracle (Avalanche vs. Snowball)',
  );

  if (profile.debts.length === 0) {
    lines.push('- No active debt accounts recorded.');
  } else {
    lines.push(
      `- **Total Debt Balance:** ${fmt(metrics.totalDebtMinor)} across ${profile.debts.length} account(s)`,
      `- **Highest APR:** ${highestApr.toFixed(1)}%`,
      `- **Avalanche Interest Saved vs. Snowball:** ${fmt(Math.max(0, debtComparison.interestSavedMinor))}`,
      `- **Months Saved (Avalanche vs. Snowball):** ${debtComparison.monthsSaved}`,
      `- **Projected Debt-Free Horizon (Avalanche):** ${
        debtComparison.avalanche.monthsToDebtFree !== null
          ? `${debtComparison.avalanche.monthsToDebtFree} months`
          : 'Capped (>600 months)'
      }`
    );
  }

  lines.push(
    '',
    '## 3. Monte Carlo Goal Forecast',
    `- **Simulation Paths:** ${monteCarlo.pathsCount.toLocaleString()} (${monteCarlo.realMode ? 'Real / Inflation-Adjusted' : 'Nominal'} mode)`,
    `- **Target Goal:** ${fmt(profile.goalTargetMinor)} in **${profile.goalHorizonYears} years**`,
    `- **Success Probability:** ${monteCarlo.successProbabilityPct.toFixed(1)}%`,
    `- **Terminal Wealth Percentiles:** P10 ${fmt(monteCarlo.p10TerminalMinor)} · P50 ${fmt(monteCarlo.medianTerminalMinor)} · P90 ${fmt(monteCarlo.p90TerminalMinor)}`,
    `- **Shortfall at Median (P50):** ${fmt(monteCarlo.shortfallAtP50Minor)}`,
    '',
    '## 4. Fee Drag Analysis',
    `- **Your Portfolio Fee:** ${feeDrag.lowFeePct.toFixed(2)}% vs. **1.00% High-Fee Benchmark**`,
    `- **Real Wealth Lost to 1.00% Fee:** ${fmt(feeDrag.feeDragRealMinor)} (${feeDrag.feeDragPctOfWealth.toFixed(1)}% of terminal real wealth)`,
    '',
    '## 5. Ledger & Temporal Continuity'
  );

  if (!ledgerAnalytics || ledgerAnalytics.totalTransactions === 0) {
    lines.push('- No imported ledger transactions yet. Import a bank/card CSV in the **Ledger & CSV** tab to verify actual burn.');
  } else {
    const gapCount = ledgerAnalytics.continuityReport.gaps.length;
    const statusLabel = ledgerAnalytics.continuityReport.isContinuous
      ? 'Continuous'
      : ledgerAnalytics.continuityReport.summary ?? `${gapCount} gap(s) detected`;
    lines.push(
      `- **Imported Transactions:** ${ledgerAnalytics.totalTransactions} (${ledgerAnalytics.transferCount} internal transfers excluded)`,
      `- **Months Covered:** ${ledgerAnalytics.monthCount}`,
      `- **Temporal Continuity:** ${statusLabel} (${gapCount} gap(s))`
    );
  }

  if (input.variableEstimate || input.irregularIncomeEstimate) {
    lines.push('', '## 6. Statistical Confidence & Uncertainty');
    if (input.variableEstimate) {
      const v = input.variableEstimate;
      lines.push(
        `- **Variable Expenses Confidence:** ${v.confidence} (${v.label})`,
        v.confidence === 'unobserved'
          ? '- **Caution:** Variable expenses are unobserved; surplus and runway figures reflect fixed expenses only.'
          : v.isPartialMonth
            ? `- **Caution:** Partial-month sample for variable expenses (${v.entryCount} ${v.entryCount === 1 ? 'entry' : 'entries'} over ${v.spanDays} ${v.spanDays === 1 ? 'day' : 'days'} — NOT a full month); observed running total ${fmt(v.estimatedMonthlyMinor)}.`
            : v.confidence === 'low'
              ? `- **Caution:** Low sample size for variable expenses (${v.entryCount} entries across ${v.monthsObserved} month(s)); range ${fmt(v.minMonthlyMinor)} – ${fmt(v.maxMonthlyMinor)}/mo.`
              : `- **Observed Variable Range:** ${fmt(v.minMonthlyMinor)} – ${fmt(v.maxMonthlyMinor)}/mo`
      );
    }
    if (profile.incomeMode === 'irregular' && input.irregularIncomeEstimate) {
      const inc = input.irregularIncomeEstimate;
      lines.push(
        `- **Irregular Income Confidence:** ${inc.confidence} (${inc.label})`,
        inc.confidence === 'calibrated'
          ? `- **Observed Income Bounds:** Floor ${fmt(inc.floorMonthlyMinor)} · Typical ${fmt(inc.typicalMonthlyMinor)} · Peak ${fmt(inc.peakMonthlyMinor)}`
          : inc.confidence === 'unobserved'
            ? '- **Caution:** Irregular income is unobserved (0 entries logged); treat projections as provisional until 3+ months are logged.'
            : inc.isPartialMonth
              ? `- **Caution:** Partial-month irregular income sample (${inc.entryCount} ${inc.entryCount === 1 ? 'entry' : 'entries'} over ${inc.spanDays} ${inc.spanDays === 1 ? 'day' : 'days'} — NOT a full month); running total ${fmt(inc.typicalMonthlyMinor)}.`
              : `- **Caution:** Low sample size for irregular income (${inc.entryCount} ${inc.entryCount === 1 ? 'entry' : 'entries'} across ${inc.monthsObserved} month(s)); treat projections as provisional until 3+ months are logged.`
      );
    }
  }

  return lines.join('\n');
}

/**
 * Builds tightly constrained system + user messages for the Oracle-gated Gemma coach.
 * Gemma NEVER performs arithmetic and NEVER recommends specific tickers or licensed advice.
 */
export function buildFinanceCoachPrompt(deterministicSummary: string): LocalChatMessage[] {
  const systemPrompt = [
    'You are a direct, plain-spoken Personal Finance Strategist writing an executive diagnostic brief inside an educational simulation lab.',
    'STRICT ANTI-HALLUCINATION, NON-ADVICE & OUTPUT CONTRACT RULES:',
    '1. Use ONLY exact currency figures, percentages, months, and day counts present in the Deterministic Brief — NEVER invent, recalculate, or alter any number.',
    '2. NEVER recommend specific stocks, ETFs, crypto tickers, banks, credit cards, or licensed tax/legal filings.',
    '3. Write in crisp, plain, everyday English — NO academic/robotic jargon (ban phrases like "Income Influx Lever", "Burn Rate Mitigation Lever", "mathematical relationship"), NO Socratic homework questions, and NO reflection questions quizzing the user. Every bullet in the Action Plan MUST be a direct, concrete imperative step (start with a verb: Log, Cut, Build, Prioritize, Allocate).',
    '4. **Partial-Month Honesty:** When the Deterministic Brief flags a **Partial month** observation window (`< 28 days`), NEVER treat a few days of logged income/expenses as a full month\'s rate or issue a false liquidity crisis alarm — explicitly state that the deficit/runway is provisional until a full month is logged.',
    '5. **Account–Goal Ownership:** Respect each goal\'s `Funded by:` source. If a goal is already funded by `All Liquid Cash` or a specific listed account, NEVER advise allocating or moving those exact same accounts "before funding" or "into" that goal — those balances already count toward it.',
    '6. Use EXACTLY these three clean Markdown headings (and NO lettered prefixes like (A)/(B)/(C)):',
    '   - `### Executive Diagnosis` (2–3 crisp bullets summarizing current liquidity runway, monthly surplus/deficit, debt/goal position, and data confidence)',
    '   - `### Priority Action Plan` (3 concrete, numbered imperative actions ordered by urgency — immediate cash survival first when runway < 1 month, logging missing data when unobserved, then debt/goals)',
    '   - `### Data & Risk Watchouts` (1–2 concrete caveats on unobserved variable spending, irregular income floor risk, goal overcommitment, or fee drag)',
  ].join('\n');

  const userPrompt = [
    'Review the following oracle-verified Deterministic Brief and write the executive diagnostic brief using the exact three `###` headings required. Do not add any numbers that are not in the brief.',
    '',
    deterministicSummary,
  ].join('\n');

  return [
    { role: 'system', content: systemPrompt },
    { role: 'user', content: userPrompt },
  ];
}

const FORBIDDEN_ADVICE_PATTERNS: readonly RegExp[] = [
  /\b(buy|sell|short)\s+(this|the)?\s*(stock|etf|crypto|bitcoin|eth|ticker)\b/i,
  /\bguaranteed\s+returns?\b/i,
  /\bfinancial\s+advice\b/i,
  /^#{1,4}\s*\([A-Z]\)/m,
  /\bReflection\s+Question\b/i,
];

/**
 * Deterministic post-generation validator (Oracle-Ownership Law §6.6).
 * Flags any output that violates non-advice guardrails or is empty.
 */
export function validateFinanceCoachOutput(text: string): {
  readonly ok: boolean;
  readonly issues: readonly string[];
} {
  const issues: string[] = [];
  if (!text.trim()) {
    issues.push('Coach output is empty.');
    return { ok: false, issues };
  }
  for (const pattern of FORBIDDEN_ADVICE_PATTERNS) {
    if (pattern.test(text)) {
      issues.push(`Coach output matched restricted advice pattern: ${pattern.source}`);
    }
  }
  return { ok: issues.length === 0, issues };
}
