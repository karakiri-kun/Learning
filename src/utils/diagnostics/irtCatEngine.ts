/**
 * 1PL Item Response Theory (Rasch) Computerized Adaptive Testing (CAT) engine.
 * EAP estimation over a 41-point quadrature grid on [-3.5, +3.5] with prior N(0, 1.25^2).
 */

export interface CatItem {
  readonly id: string;
  readonly moduleId: string;
  readonly moduleNumber: number;
  readonly difficulty: number;
}

export interface CatResponse {
  readonly itemId: string;
  readonly moduleId: string;
  readonly difficulty: number;
  readonly correct: boolean;
}

export interface ThetaEstimate {
  readonly theta: number;
  readonly se: number;
}

export interface PlacementModuleInput {
  readonly id: string;
  readonly number: number;
  readonly title: string;
  readonly shortTitle?: string;
}

export interface PlacementRecommendation {
  readonly theta: number;
  readonly se: number;
  readonly conservativeTheta: number;
  readonly readinessPct: number;
  readonly placeOutModuleIds: readonly string[];
  readonly frontierModuleId: string | null;
  readonly frontierModuleNumber: number | null;
  readonly remainingModuleIds: readonly string[];
}

const GRID_MIN = -3.5;
const GRID_MAX = 3.5;
const GRID_POINTS = 41;
const GRID_STEP = (GRID_MAX - GRID_MIN) / (GRID_POINTS - 1);
const PRIOR_MEAN = 0;
const PRIOR_SD = 1.25;
const PRIOR_VAR = PRIOR_SD * PRIOR_SD;
const PROB_EPS = 1e-12;
const MODULE_SPREAD_PENALTY = 0.015;

const QUADRATURE_GRID: readonly number[] = Array.from(
  { length: GRID_POINTS },
  (_, i) => GRID_MIN + i * GRID_STEP,
);

const LOG_PRIOR_WEIGHTS: readonly number[] = QUADRATURE_GRID.map((theta) => {
  const diff = theta - PRIOR_MEAN;
  return -(diff * diff) / (2 * PRIOR_VAR);
});

/** 1PL IRT probability: P(theta, b) = 1 / (1 + exp(-(theta - b))). */
export function irtProbability(theta: number, difficulty: number): number {
  const x = theta - difficulty;
  if (x >= 0) return 1 / (1 + Math.exp(-x));
  const ex = Math.exp(x);
  return ex / (1 + ex);
}

/** 1PL IRT Fisher information: I(theta, b) = P(theta, b) * (1 - P(theta, b)). */
export function irtFisherInformation(theta: number, difficulty: number): number {
  const p = irtProbability(theta, difficulty);
  return p * (1 - p);
}

/** EAP ability estimate and posterior SE on the 41-point grid [-3.5, +3.5] with N(0, 1.25^2) prior. */
export function estimateThetaEap(responses: readonly CatResponse[]): ThetaEstimate {
  const logPost = new Array<number>(GRID_POINTS);
  let maxLogPost = -Infinity;

  for (let k = 0; k < GRID_POINTS; k += 1) {
    const theta = QUADRATURE_GRID[k];
    let lp = LOG_PRIOR_WEIGHTS[k];
    for (let i = 0; i < responses.length; i += 1) {
      const r = responses[i];
      const p = Math.min(1 - PROB_EPS, Math.max(PROB_EPS, irtProbability(theta, r.difficulty)));
      lp += r.correct ? Math.log(p) : Math.log(1 - p);
    }
    logPost[k] = lp;
    if (lp > maxLogPost) maxLogPost = lp;
  }

  let weightSum = 0;
  const weights = new Array<number>(GRID_POINTS);
  for (let k = 0; k < GRID_POINTS; k += 1) {
    const w = Math.exp(logPost[k] - maxLogPost);
    weights[k] = w;
    weightSum += w;
  }
  if (weightSum <= 0 || !Number.isFinite(weightSum)) {
    return { theta: PRIOR_MEAN, se: PRIOR_SD };
  }

  let mean = 0;
  for (let k = 0; k < GRID_POINTS; k += 1) {
    mean += (weights[k] / weightSum) * QUADRATURE_GRID[k];
  }
  let variance = 0;
  for (let k = 0; k < GRID_POINTS; k += 1) {
    const d = QUADRATURE_GRID[k] - mean;
    variance += (weights[k] / weightSum) * d * d;
  }
  return { theta: mean, se: Math.sqrt(Math.max(0, variance)) };
}

/** Picks the unanswered item maximizing Fisher information at theta with mild module-spread tie-breaking. */
export function selectNextCatItem<T extends CatItem>(
  items: readonly T[],
  answeredIds: ReadonlySet<string>,
  theta: number,
): T | null {
  const seenModuleCounts = new Map<string, number>();
  for (let i = 0; i < items.length; i += 1) {
    const item = items[i];
    if (answeredIds.has(item.id)) {
      seenModuleCounts.set(item.moduleId, (seenModuleCounts.get(item.moduleId) ?? 0) + 1);
    }
  }

  let bestItem: T | null = null;
  let bestScore = -Infinity;
  for (let i = 0; i < items.length; i += 1) {
    const item = items[i];
    if (answeredIds.has(item.id)) continue;
    const score =
      irtFisherInformation(theta, item.difficulty) -
      MODULE_SPREAD_PENALTY * (seenModuleCounts.get(item.moduleId) ?? 0);
    if (score > bestScore) {
      bestScore = score;
      bestItem = item;
    }
  }
  return bestItem;
}

/** Terminates once count >= maxItems, or count >= minItems and posterior SE <= seThreshold. */
export function shouldTerminateCat(
  responses: readonly CatResponse[],
  se: number,
  minItems = 5,
  maxItems = 8,
  seThreshold = 0.45,
): boolean {
  if (responses.length >= maxItems) return true;
  if (responses.length < minItems) return false;
  return se <= seThreshold;
}

/** Maps module/problem order onto [-2.0, +2.0] logits as an offline prior when live IRT stats are unavailable. */
export function normalizeModuleDifficulty(
  moduleIndex: number,
  totalModules: number,
  problemIndex = 0,
  totalProblemsInModule = 1,
): number {
  if (totalModules <= 1) {
    if (totalProblemsInModule <= 1) return 0;
    return Number((-1.0 + (2.0 * problemIndex) / (totalProblemsInModule - 1)).toFixed(3));
  }
  const clampedMod = Math.max(0, Math.min(totalModules - 1, moduleIndex));
  const base = -2.0 + (4.0 * clampedMod) / (totalModules - 1);
  const stepSpan = 4.0 / (totalModules - 1);
  const probFrac = totalProblemsInModule > 1 ? problemIndex / (totalProblemsInModule - 1) - 0.5 : 0;
  const raw = base + probFrac * Math.min(0.45, stepSpan * 0.4);
  return Number(Math.max(-2.0, Math.min(2.0, raw)).toFixed(3));
}

/** Maps ability logit theta to an intuitive 0..100 readiness percentage. */
export function thetaToReadinessPct(theta: number): number {
  return Math.round(irtProbability(theta, 0) * 100);
}

/**
 * Maps final (theta, se) to "Place Out" foundation modules vs. Recommended Starting Frontier
 * using conservative lower confidence bound (theta - 0.5 * se) so foundations are never over-skipped.
 */
export function computePlacementRecommendations(
  courseModules: readonly PlacementModuleInput[],
  theta: number,
  se: number,
): PlacementRecommendation {
  const conservativeTheta = theta - 0.5 * se;
  const readinessPct = thetaToReadinessPct(theta);
  if (courseModules.length === 0) {
    return {
      theta,
      se,
      conservativeTheta,
      readinessPct,
      placeOutModuleIds: [],
      frontierModuleId: null,
      frontierModuleNumber: null,
      remainingModuleIds: [],
    };
  }

  const ordered = [...courseModules].sort((a, b) => a.number - b.number);
  const total = ordered.length;
  const placeOutModuleIds: string[] = [];

  if (total > 1) {
    for (let i = 0; i < total - 1; i += 1) {
      const threshold = -1.2 + (2.8 * i) / (total - 1);
      if (conservativeTheta >= threshold) {
        placeOutModuleIds.push(ordered[i].id);
      } else {
        break;
      }
    }
  }

  const frontierIndex = Math.min(placeOutModuleIds.length, total - 1);
  const frontier = ordered[frontierIndex];
  return {
    theta,
    se,
    conservativeTheta,
    readinessPct,
    placeOutModuleIds,
    frontierModuleId: frontier.id,
    frontierModuleNumber: frontier.number,
    remainingModuleIds: ordered.slice(frontierIndex).map((m) => m.id),
  };
}
