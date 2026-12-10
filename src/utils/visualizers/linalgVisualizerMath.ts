/**
 * Pure math helpers for the Linear Algebra (VMLS) interactive visualizers.
 */

export interface VectorGeometryMetrics {
  dot: number;
  normA: number;
  normB: number;
  cosTheta: number;
  angleDeg: number;
  projX: number;
  projY: number;
  cauchyRatio: number;
  distAB: number;
  meanA: number;
  meanB: number;
  deMeanedA: [number, number];
  deMeanedB: [number, number];
  correlationRho: number;
}

export function computeVectorGeometry(
  ax: number,
  ay: number,
  bx: number,
  by: number
): VectorGeometryMetrics {
  const dot = ax * bx + ay * by;
  const normA = Math.hypot(ax, ay);
  const normB = Math.hypot(bx, by);
  const denom = normA * normB;
  const cosTheta = denom > 1e-9 ? Math.max(-1, Math.min(1, dot / denom)) : 0;
  const angleDeg = (Math.acos(cosTheta) * 180) / Math.PI;
  const scale = normA > 1e-9 ? dot / (normA * normA) : 0;
  const meanA = 0.5 * (ax + ay);
  const meanB = 0.5 * (bx + by);
  const da1 = ax - meanA;
  const da2 = ay - meanA;
  const db1 = bx - meanB;
  const db2 = by - meanB;
  const normDa = Math.hypot(da1, da2);
  const normDb = Math.hypot(db1, db2);
  const correlationRho =
    normDa * normDb > 1e-9
      ? Math.max(-1, Math.min(1, (da1 * db1 + da2 * db2) / (normDa * normDb)))
      : 0;
  return {
    dot,
    normA,
    normB,
    cosTheta,
    angleDeg,
    projX: scale * ax,
    projY: scale * ay,
    cauchyRatio: denom > 1e-9 ? Math.abs(dot) / denom : 0,
    distAB: Math.hypot(ax - bx, ay - by),
    meanA,
    meanB,
    deMeanedA: [da1, da2],
    deMeanedB: [db1, db2],
    correlationRho,
  };
}

export interface SirdStep {
  t: number;
  S: number;
  I: number;
  R: number;
  D: number;
}

export function simulateSirdDynamics(params: {
  beta: number;
  gamma: number;
  mu: number;
  steps?: number;
}): SirdStep[] {
  const { beta, gamma, mu, steps = 40 } = params;
  const out: SirdStep[] = [];
  let S = 0.9;
  let I = 0.1;
  let R = 0;
  let D = 0;
  const stayS = Math.max(0, 1 - beta);
  const stayI = Math.max(0, 1 - gamma - mu);
  for (let t = 0; t <= steps; t++) {
    out.push({ t, S, I, R, D });
    const nextS = stayS * S + 0.01 * R;
    const nextI = beta * S + stayI * I;
    const nextR = gamma * I + 0.99 * R;
    const nextD = mu * I + D;
    S = nextS;
    I = nextI;
    R = nextR;
    D = nextD;
  }
  return out;
}

export interface RegularizedLineResult {
  slope: number;
  intercept: number;
  j1DataResidual: number;
  j2ParamNormSq: number;
}

export const SAMPLE_LS_POINTS: ReadonlyArray<{ x: number; y: number }> = [
  { x: -2, y: -1.4 },
  { x: -1, y: -0.2 },
  { x: 0, y: 0.9 },
  { x: 1, y: 1.5 },
  { x: 2, y: 3.1 },
];

/**
 * Solves min ||A theta - y||^2 + lambda ||theta||^2 for 2D affine model y = theta1 + theta2*x.
 */
export function solveTikhonovLine(
  points: ReadonlyArray<{ x: number; y: number }>,
  lambda: number
): RegularizedLineResult {
  let s11 = lambda;
  let s12 = 0;
  let s22 = lambda;
  let b1 = 0;
  let b2 = 0;
  for (const p of points) {
    s11 += 1;
    s12 += p.x;
    s22 += p.x * p.x;
    b1 += p.y;
    b2 += p.x * p.y;
  }
  const det = s11 * s22 - s12 * s12;
  const intercept = det > 1e-9 ? (s22 * b1 - s12 * b2) / det : 0;
  const slope = det > 1e-9 ? (-s12 * b1 + s11 * b2) / det : 0;
  let j1DataResidual = 0;
  for (const p of points) {
    const r = intercept + slope * p.x - p.y;
    j1DataResidual += r * r;
  }
  const j2ParamNormSq = intercept * intercept + slope * slope;
  return { slope, intercept, j1DataResidual, j2ParamNormSq };
}

export interface Cls2dKktResult {
  x1: number;
  x2: number;
  z: number;
  distSq: number;
  normSq: number;
}

/**
 * Solves min ||x - b||^2 subject to c1*x1 + c2*x2 = d via exact 3x3 KKT equations:
 * 2(x - b) + z*c = 0,  c^T x = d  =>  z = 2(c^T b - d) / ||c||^2.
 */
export function solveCls2dKkt(
  b1: number,
  b2: number,
  c1: number,
  c2: number,
  d: number
): Cls2dKktResult {
  const cNormSq = c1 * c1 + c2 * c2;
  if (cNormSq < 1e-9) {
    return { x1: b1, x2: b2, z: 0, distSq: 0, normSq: b1 * b1 + b2 * b2 };
  }
  const z = (2 * (c1 * b1 + c2 * b2 - d)) / cNormSq;
  const x1 = b1 - 0.5 * z * c1;
  const x2 = b2 - 0.5 * z * c2;
  const distSq = (x1 - b1) ** 2 + (x2 - b2) ** 2;
  return { x1, x2, z, distSq, normSq: x1 * x1 + x2 * x2 };
}
