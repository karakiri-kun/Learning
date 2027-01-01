export type FinanceConceptCategory =
  | 'debt_priority'
  | 'emergency_runway'
  | 'real_vs_nominal'
  | 'fee_drag'
  | 'sequence_risk'
  | 'opportunity_cost'
  | 'cashflow_leakage';

export type FinanceDrillDifficulty = 'foundational' | 'intermediate' | 'advanced';

export interface FinanceConceptDrillOption {
  readonly id: string;
  readonly label: string;
  readonly detail: string;
}

export interface FinanceConceptDrill {
  readonly id: string;
  readonly title: string;
  readonly category: FinanceConceptCategory;
  readonly difficulty: FinanceDrillDifficulty;
  readonly scenarioPrompt: string;
  readonly options: readonly FinanceConceptDrillOption[];
  readonly correctOptionId: string;
  readonly oracleProof: string;
}

export const FINANCE_CATEGORY_META: Record<
  FinanceConceptCategory,
  { readonly label: string; readonly shortLabel: string }
> = {
  debt_priority: { label: 'Debt Priority', shortLabel: 'Debt' },
  emergency_runway: { label: 'Emergency Runway', shortLabel: 'Runway' },
  real_vs_nominal: { label: 'Real vs. Nominal', shortLabel: 'Inflation' },
  fee_drag: { label: 'Fee Drag', shortLabel: 'Fees' },
  sequence_risk: { label: 'Sequence Risk', shortLabel: 'Sequence' },
  opportunity_cost: { label: 'Opportunity Cost', shortLabel: 'Opportunity' },
  cashflow_leakage: { label: 'Cash-Flow Leakage', shortLabel: 'Cash Flow' },
};

export const FINANCE_CONCEPT_DRILLS: readonly FinanceConceptDrill[] = [
  {
    id: 'fin-drill-01-high-apr-vs-hysa',
    title: '24% APR Card vs. 4.5% HYSA vs. 0% Promo',
    category: 'debt_priority',
    difficulty: 'foundational',
    scenarioPrompt:
      'You already have a 3-month emergency buffer and receive a $3,000 bonus. You have: (A) $3,000 on a 24% APR credit card, (B) a High-Yield Savings Account earning 4.5% APY before tax, and (C) $3,000 on a 0% APR promo balance due in 14 months. Where does the $3,000 deliver the highest guaranteed net return?',
    options: [
      { id: 'a', label: 'Pay off the 24% APR credit card', detail: 'Eliminate the highest-APR balance immediately.' },
      { id: 'b', label: 'Deposit in the 4.5% HYSA', detail: 'Keep maximum cash earning interest.' },
      { id: 'c', label: 'Pay off the 0% APR promo balance', detail: 'Reduce total account count right away.' },
      { id: 'd', label: 'Split $1,000 into each bucket', detail: 'Diversify across all three options.' },
    ],
    correctOptionId: 'a',
    oracleProof:
      'Paying off a 24% APR balance earns a guaranteed, risk-free, tax-free 24.0% return (~$720/year saved on $3,000). A 4.5% HYSA yields ~$135/year before taxes (~$105 after ~22% marginal tax), leaving a net loss of ~$615/year. Paying a 0% promo early yields 0% while costing $720/year on the 24% card.',
  },
  {
    id: 'fin-drill-02-employer-match-vs-debt',
    title: '100% Employer Match vs. 18% Credit Card',
    category: 'opportunity_cost',
    difficulty: 'foundational',
    scenarioPrompt:
      'Your employer matches 100% of your retirement contributions up to $2,000/year (immediate vesting). You also carry $4,000 on an 18% APR credit card. You have an extra $2,000 to allocate this year. Which move maximizes Year-1 net worth?',
    options: [
      { id: 'a', label: 'Put $2,000 into the matched retirement plan', detail: 'Capture the full 100% employer match.' },
      { id: 'b', label: 'Put $2,000 toward the 18% credit card', detail: 'Avoid all 18% interest before investing.' },
      { id: 'c', label: 'Put $2,000 into a taxable brokerage account', detail: 'Keep money liquid without lock-up.' },
    ],
    correctOptionId: 'a',
    oracleProof:
      'The 100% immediate match is an instant +$2,000 gain (+100% return on contribution) before market returns. Meanwhile, carrying $2,000 extra on the 18% card costs ~$360 in Year-1 interest. Net Year-1 advantage: +$2,000 - $360 = +$1,640 ahead of paying the card first. (After capturing the full match, every extra dollar should attack the 18% card.)',
  },
  {
    id: 'fin-drill-03-avalanche-vs-snowball',
    title: 'Avalanche vs. Snowball Interest Cost',
    category: 'debt_priority',
    difficulty: 'intermediate',
    scenarioPrompt:
      'You have $600/month extra beyond minimums for two debts: Loan A ($3,000 at 6% APR) and Card B ($8,000 at 22% APR). Assuming you stay disciplined on both plans, how does Debt Avalanche compare mathematically to Debt Snowball?',
    options: [
      { id: 'a', label: 'Avalanche pays strictly less total interest', detail: 'Direct extra dollars to 22% APR first.' },
      { id: 'b', label: 'Snowball pays strictly less total interest', detail: 'Clearing $3,000 first frees cash faster.' },
      { id: 'c', label: 'Both cost the exact same total interest', detail: 'The total extra payment is identical.' },
    ],
    correctOptionId: 'a',
    oracleProof:
      'Every dollar directed to 22% APR saves $0.22/year in interest versus $0.06/year on the 6% loan — a 16 percentage-point spread. On $600/month extra, Avalanche attacks the 22% balance from month 1, reducing compounding drag and finishing debt-free with lower total interest. Snowball can still help behaviorally if quick wins prevent quitting, but it is never cheaper mathematically.',
  },
  {
    id: 'fin-drill-04-emergency-liquidity-trap',
    title: 'Emergency Fund Liquidity Trap',
    category: 'emergency_runway',
    difficulty: 'foundational',
    scenarioPrompt:
      'Your monthly essential burn is $3,000 and you have a $9,000 emergency buffer (3 months). To earn more yield, you move the $9,000 into a broad equity index fund. Six months later, a recession causes both a job loss and a 35% equity drawdown. How many months of runway remain?',
    options: [
      { id: 'a', label: 'Under 2 months (~1.95 months)', detail: '35% drop shrinks $9,000 to $5,850.' },
      { id: 'b', label: 'Still 3 months because equities recover', detail: 'Paper losses do not affect runway.' },
      { id: 'c', label: 'About 2.8 months after dividends', detail: 'Dividends cushion most of the drawdown.' },
    ],
    correctOptionId: 'a',
    oracleProof:
      '$9,000 × (1 - 0.35) = $5,850. At $3,000/month burn, $5,850 ÷ $3,000 = 1.95 months of runway — losing over a full month of survival buffer at the exact moment you are forced to sell at a 35% loss. Emergency funds exist to eliminate forced-selling risk, not to maximize yield.',
  },
  {
    id: 'fin-drill-05-real-vs-nominal',
    title: 'Real vs. Nominal Return Illusion',
    category: 'real_vs_nominal',
    difficulty: 'intermediate',
    scenarioPrompt:
      'A savings bond advertises a 5.0% nominal annual yield while inflation runs at 3.5% per year. What is your true annual increase in purchasing power (real return) using the exact Fisher equation?',
    options: [
      { id: 'a', label: 'About 1.45% real return', detail: '(1.05 / 1.035) - 1 = 1.449%.' },
      { id: 'b', label: '5.0% real return', detail: 'The advertised yield equals spending power.' },
      { id: 'c', label: '8.5% combined return', detail: 'Add yield and inflation together.' },
      { id: 'd', label: '3.5% real return', detail: 'Inflation sets the floor for bond yields.' },
    ],
    correctOptionId: 'a',
    oracleProof:
      'By the exact Fisher equation: r_real = (1 + 0.05) / (1 + 0.035) - 1 = 0.01449 ≈ +1.45%. Over 10 years, $10,000 at 5.0% grows to $16,289 nominally, but adjusted for 3.5% inflation it buys only $11,548 in today’s dollars — a real gain of $1,548, not $6,289.',
  },
  {
    id: 'fin-drill-06-fee-drag',
    title: '1.0% Active Fund vs. 0.05% Index Fee Drag',
    category: 'fee_drag',
    difficulty: 'intermediate',
    scenarioPrompt:
      'You invest $50,000 today and add $500/month for 25 years, earning a 7.0% gross annual return before fees. Fund A charges 1.00%/year; Fund B charges 0.05%/year. Roughly how much terminal wealth does Fund A lose purely to the 0.95% fee gap?',
    options: [
      { id: 'a', label: 'Roughly $95,000–$115,000 lost', detail: 'Compounded fee drag destroys ~17% of wealth.' },
      { id: 'b', label: 'Less than $12,000 lost', detail: '0.95% per year is negligible.' },
      { id: 'c', label: 'Roughly $20,000 lost', detail: 'About 1% of your total contributions.' },
    ],
    correctOptionId: 'a',
    oracleProof:
      'At 6.95% net (0.05% fee), $50,000 + $500/month grows to ~$668k over 25 years. At 6.00% net (1.00% fee), the exact same portfolio grows to ~$556k. That seemingly tiny 0.95% annual fee silently confiscates ~$112k — nearly 17% of your ending balance.',
  },
  {
    id: 'fin-drill-07-sequence-risk',
    title: 'Sequence-of-Returns Risk in Withdrawal Phase',
    category: 'sequence_risk',
    difficulty: 'advanced',
    scenarioPrompt:
      'Two retirees each start with $500,000 and withdraw $25,000/year (5%). Both experience the exact same average annual return over 10 years, but Retiree A suffers -20% in Years 1–2 and +15% later, while Retiree B gets +15% in Years 1–2 and -20% later. Who ends with more money?',
    options: [
      { id: 'a', label: 'Retiree B ends with significantly more', detail: 'Early gains protect the principal base.' },
      { id: 'b', label: 'Both end with the exact same balance', detail: 'Same average return guarantees same outcome.' },
      { id: 'c', label: 'Retiree A ends with more', detail: 'Recoveries later compound faster.' },
    ],
    correctOptionId: 'a',
    oracleProof:
      'When you are withdrawing, negative returns first force you to sell a larger fraction of your shrunken portfolio to raise the same $25,000. After Year 1 at -20% plus a $25k withdrawal, Retiree A drops to $375k (losing 25% of capital), leaving far less invested to capture the later +15% rebound. Order of returns does not matter without cash flows — it matters enormously during withdrawals.',
  },
  {
    id: 'fin-drill-08-amortization-frontload',
    title: 'Amortization Front-Loading: Year 1 vs. Year 20',
    category: 'debt_priority',
    difficulty: 'intermediate',
    scenarioPrompt:
      'On a 30-year, 6.5% fixed mortgage, you can afford one single $2,000 extra principal payment. When does that $2,000 save the most lifetime interest?',
    options: [
      { id: 'a', label: 'In Year 1 of the loan', detail: 'Prevents 29 years of compounding interest.' },
      { id: 'b', label: 'In Year 20 of the loan', detail: 'Interest is lower so it clears more balance.' },
      { id: 'c', label: 'Year 1 and Year 20 save the exact same amount', detail: 'Principal reduction is always $2,000.' },
    ],
    correctOptionId: 'a',
    oracleProof:
      'Every $1 of extra principal stops accruing 6.5% interest for every remaining year of the loan. Paying $2,000 extra in Year 1 avoids ~$2,000 × ((1.065)^29 - 1) ≈ $10,430 in future interest (assuming kept to term). Paying it in Year 20 saves only ~$1,750 — nearly 6× less impact.',
  },
  {
    id: 'fin-drill-09-minimum-payment-trap',
    title: 'The 2% Minimum-Payment Credit Card Trap',
    category: 'debt_priority',
    difficulty: 'foundational',
    scenarioPrompt:
      'You owe $5,000 on a 21.9% APR credit card and pay only the typical 2% minimum payment each month (minimum $25 floor). Roughly how much interest is accrued in Month 1 alone, and how much of a $100 minimum actually reduces principal?',
    options: [
      { id: 'a', label: '~$91 interest; only ~$9 hits principal', detail: 'Over 90% of your payment services interest.' },
      { id: 'b', label: '~$20 interest; ~$80 hits principal', detail: 'Most of the minimum reduces the balance.' },
      { id: 'c', label: '~$50 interest; ~$50 hits principal', detail: 'Minimum payments split roughly 50/50.' },
    ],
    correctOptionId: 'a',
    oracleProof:
      'Monthly rate = 21.9% ÷ 12 = 1.825%. Month-1 interest = $5,000 × 0.01825 = $91.25. A 2% minimum payment is $100.00, so only $100.00 - $91.25 = $8.75 reduces the principal. At that pace, paying only minimums stretches payoff over decades and multiplies total cost several times over.',
  },
  {
    id: 'fin-drill-10-transfer-double-count',
    title: 'Credit-Card Payment Double-Counting & Cash-Flow Leaks',
    category: 'cashflow_leakage',
    difficulty: 'foundational',
    scenarioPrompt:
      'In a single month, you spend $800 on groceries and dining using a credit card, and then transfer $800 from checking to pay off that card. If your spreadsheet counts both lines as expenses, how distorted is your reported monthly burn?',
    options: [
      { id: 'a', label: 'Overstated by $800 (double-counted transfer)', detail: 'Card payoff is a transfer, not new spending.' },
      { id: 'b', label: 'Accurate because cash left checking', detail: 'Both transactions reflect real money moving.' },
      { id: 'c', label: 'Understated by $800', detail: 'Credit card charges are not cash outflow.' },
    ],
    correctOptionId: 'a',
    oracleProof:
      'The true economic expense occurred when you bought $800 of groceries/dining. Paying the credit card balance from checking is an internal asset-to-liability transfer ($0 net expense). Counting both inflates monthly expenses to $1,600 — overstating burn by 100% and wrecking savings-rate and runway calculations.',
  },
  {
    id: 'fin-drill-11-sinking-fund-vs-emergency',
    title: 'Sinking Funds vs. True Emergency Fund',
    category: 'emergency_runway',
    difficulty: 'intermediate',
    scenarioPrompt:
      'You know your annual car insurance ($1,200) and scheduled vehicle maintenance ($600) will cost $1,800 every year. How should you budget for these predictable costs?',
    options: [
      { id: 'a', label: 'A dedicated $150/month sinking fund', detail: 'Separate predictable annual bills from shocks.' },
      { id: 'b', label: 'Pull $1,800 from your emergency fund each year', detail: 'Keep all reserve cash in one bucket.' },
      { id: 'c', label: 'Put it on a credit card and pay next quarter', detail: 'Smooth it out with short-term debt.' },
    ],
    correctOptionId: 'a',
    oracleProof:
      '$1,800 ÷ 12 = $150/month. Predictable non-monthly expenses are NOT emergencies — they are recurring liabilities. Treating them as a sinking fund keeps your true emergency runway intact for unpredictable shocks (job loss, medical events, urgent housing repairs).',
  },
  {
    id: 'fin-drill-12-marginal-vs-effective-tax',
    title: 'Marginal vs. Effective Tax Bracket Myth',
    category: 'opportunity_cost',
    difficulty: 'foundational',
    scenarioPrompt:
      'Suppose income up to $50,000 is taxed at 12%, and income ABOVE $50,000 is taxed at 22%. You earn $50,000 and get a $2,000 raise to $52,000. Does the raise lower your take-home pay?',
    options: [
      { id: 'a', label: 'No — your take-home rises by $1,560', detail: 'Only the $2,000 above $50k is taxed at 22%.' },
      { id: 'b', label: 'Yes — all $52,000 gets taxed at 22%', detail: 'Crossing the bracket reduces net pay.' },
      { id: 'c', label: 'Take-home stays flat at $44,000', detail: 'The bracket jump absorbs the entire raise.' },
    ],
    correctOptionId: 'a',
    oracleProof:
      'Under progressive marginal brackets, the first $50,000 is still taxed at 12% ($6,000). Only the new $2,000 is taxed at 22% ($440). Total tax increases from $6,000 to $6,440, so net take-home pay increases by $2,000 - $440 = +$1,560. (Effective rate moves gently from 12.0% to 12.38%.)',
  },
] as const;
