import type { FinanceProfile } from './financeTypes.ts';

export interface MonteCarloYearPercentile {
  year: number;
  p10Minor: number;
  p50Minor: number;
  p90Minor: number;
  contributedMinor: number;
}

export interface MonteCarloForecastResult {
  pathsCount: number;
  successProbabilityPct: number;
  realMode: boolean;
  yearlyPercentiles: MonteCarloYearPercentile[];
  medianTerminalMinor: number;
  p10TerminalMinor: number;
  p90TerminalMinor: number;
  shortfallAtP50Minor: number;
}

export interface MonteCarloOptions {
  pathsCount?: number;
  seed?: number;
  realMode?: boolean;
}

/**
 * Deterministic Mulberry32 PRNG for reproducible Monte Carlo simulations.
 */
function createMulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function sampleStandardNormal(rng: () => number): number {
  let u1 = rng();
  while (u1 <= 1e-12) u1 = rng();
  const u2 = rng();
  return Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
}

function percentileFromSorted(sorted: Float64Array, p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.floor(p * (sorted.length - 1))));
  return Math.round(sorted[idx]);
}

export function runMonteCarloForecast(
  profile: FinanceProfile,
  options: MonteCarloOptions = {}
): MonteCarloForecastResult {
  const pathsCount = Math.max(100, Math.min(10000, Math.round(options.pathsCount ?? 5000)));
  const seed = options.seed ?? 20260401;
  const realMode = options.realMode ?? true;
  const years = Math.max(0, Math.min(60, Math.round(profile.goalHorizonYears)));
  const startAssets = Math.max(0, Math.round(profile.investedAssetsMinor));
  const annualContrib = Math.max(0, Math.round(profile.monthlyInvestContributionMinor)) * 12;
  const goalTargetMinor = Math.max(0, Math.round(profile.goalTargetMinor));

  if (years === 0) {
    const met = startAssets >= goalTargetMinor;
    return {
      pathsCount,
      successProbabilityPct: goalTargetMinor <= 0 ? 100 : met ? 100 : 0,
      realMode,
      yearlyPercentiles: [
        {
          year: 0,
          p10Minor: startAssets,
          p50Minor: startAssets,
          p90Minor: startAssets,
          contributedMinor: startAssets,
        },
      ],
      medianTerminalMinor: startAssets,
      p10TerminalMinor: startAssets,
      p90TerminalMinor: startAssets,
      shortfallAtP50Minor: Math.max(0, goalTargetMinor - startAssets),
    };
  }

  const nominalReturn = (Number.isFinite(profile.expectedAnnualReturnPct) ? profile.expectedAnnualReturnPct : 0) / 100;
  const annualVol = Math.max(0, Number.isFinite(profile.annualVolatilityPct) ? profile.annualVolatilityPct : 0) / 100;
  const inflation = realMode
    ? (Number.isFinite(profile.annualInflationPct) ? profile.annualInflationPct : 0) / 100
    : 0;
  const fee = Math.max(0, Number.isFinite(profile.annualFeePct) ? profile.annualFeePct : 0) / 100;

  const effectiveMean = (1 + nominalReturn - fee) / (1 + inflation) - 1;
  const mu = Math.log(Math.max(0.05, 1 + effectiveMean)) - 0.5 * annualVol * annualVol;

  const rng = createMulberry32(seed);
  const paths = new Float64Array(pathsCount);
  paths.fill(startAssets);

  const yearlyPercentiles: MonteCarloYearPercentile[] = [
    {
      year: 0,
      p10Minor: startAssets,
      p50Minor: startAssets,
      p90Minor: startAssets,
      contributedMinor: startAssets,
    },
  ];

  const scratch = new Float64Array(pathsCount);
  let successCount = 0;

  for (let year = 1; year <= years; year += 1) {
    for (let i = 0; i < pathsCount; i += 1) {
      const z = sampleStandardNormal(rng);
      const grossFactor = Math.exp(mu + annualVol * z);
      const nextValue = Math.max(0, paths[i] * grossFactor + annualContrib);
      paths[i] = nextValue;
      scratch[i] = nextValue;
    }

    scratch.sort();
    yearlyPercentiles.push({
      year,
      p10Minor: percentileFromSorted(scratch, 0.1),
      p50Minor: percentileFromSorted(scratch, 0.5),
      p90Minor: percentileFromSorted(scratch, 0.9),
      contributedMinor: startAssets + annualContrib * year,
    });
  }

  for (let i = 0; i < pathsCount; i += 1) {
    if (paths[i] >= goalTargetMinor) {
      successCount += 1;
    }
  }

  const last = yearlyPercentiles[yearlyPercentiles.length - 1];
  const successProbabilityPct =
    goalTargetMinor <= 0 ? 100 : Math.round((successCount / pathsCount) * 1000) / 10;

  return {
    pathsCount,
    successProbabilityPct,
    realMode,
    yearlyPercentiles,
    medianTerminalMinor: last.p50Minor,
    p10TerminalMinor: last.p10Minor,
    p90TerminalMinor: last.p90Minor,
    shortfallAtP50Minor: Math.max(0, goalTargetMinor - last.p50Minor),
  };
}
