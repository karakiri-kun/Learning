/**
 * Pure math engine for True Log-Frequency Asymptotic Bode Sketching (EE-SNS).
 * Supports DC gain K (dB), origin factor (s^-1, 1, s), real pole wp, real zero wz,
 * and 2nd-order complex conjugate pole pair (wn, zeta).
 */

export interface BodeSketchParams {
  gainDb: number;
  originOrder: -1 | 0 | 1;
  hasRealPole: boolean;
  realPoleOmega: number;
  hasRealZero: boolean;
  realZeroOmega: number;
  hasSecondOrder: boolean;
  omegaN: number;
  zeta: number;
}

export interface LogBodeSample {
  logOmega: number; // log10(omega) in [-1, 3] => omega in [0.1, 1000]
  omega: number;
  exactMagDb: number;
  asymMagDb: number;
  exactPhaseDeg: number;
  asymPhaseDeg: number;
}

export interface BodeSketchAnalysis {
  samples: LogBodeSample[];
  cutoff3DbOmega: number | null;
  phaseAtCutoffDeg: number | null;
  resonantPeakDb: number | null;
  highFreqSlopeDbPerDec: number;
  cornerFrequencies: Array<{ omega: number; label: string; kind: 'pole' | 'zero' | 'wn' }>;
}

const LOG_MIN = -1; // 0.1 rad/s
const LOG_MAX = 3; // 1000 rad/s

function evalRealFactorAsymPhase(omega: number, wc: number, sign: 1 | -1): number {
  const ratio = omega / wc;
  if (ratio <= 0.1) return 0;
  if (ratio >= 10) return sign * 90;
  return sign * 45 * (Math.log10(ratio) + 1);
}

function evalSecondOrderAsymPhase(omega: number, wn: number): number {
  const ratio = omega / wn;
  if (ratio <= 0.1) return 0;
  if (ratio >= 10) return -180;
  return -90 * (Math.log10(ratio) + 1);
}

/** Evaluates exact + piecewise-linear asymptotic Bode magnitude & phase across 4 log decades [0.1, 1000] rad/s. */
export function evaluateAsymptoticBode(params: BodeSketchParams, steps = 120): BodeSketchAnalysis {
  const {
    gainDb,
    originOrder,
    hasRealPole,
    realPoleOmega,
    hasRealZero,
    realZeroOmega,
    hasSecondOrder,
    omegaN,
    zeta,
  } = params;

  const samples: LogBodeSample[] = [];
  for (let i = 0; i <= steps; i++) {
    const logOmega = LOG_MIN + (i / steps) * (LOG_MAX - LOG_MIN);
    const omega = Math.pow(10, logOmega);

    // Exact magnitude (dB) & unwrapped phase (deg)
    let exactMagDb = gainDb + originOrder * 20 * logOmega;
    let asymMagDb = gainDb + originOrder * 20 * logOmega;
    let exactPhaseDeg = originOrder * 90;
    let asymPhaseDeg = originOrder * 90;

    if (hasRealPole && realPoleOmega > 0) {
      const r = omega / realPoleOmega;
      exactMagDb -= 20 * Math.log10(Math.hypot(1, r));
      if (r > 1) asymMagDb -= 20 * Math.log10(r);
      exactPhaseDeg -= (Math.atan(r) * 180) / Math.PI;
      asymPhaseDeg += evalRealFactorAsymPhase(omega, realPoleOmega, -1);
    }

    if (hasRealZero && realZeroOmega > 0) {
      const r = omega / realZeroOmega;
      exactMagDb += 20 * Math.log10(Math.hypot(1, r));
      if (r > 1) asymMagDb += 20 * Math.log10(r);
      exactPhaseDeg += (Math.atan(r) * 180) / Math.PI;
      asymPhaseDeg += evalRealFactorAsymPhase(omega, realZeroOmega, 1);
    }

    if (hasSecondOrder && omegaN > 0) {
      const u = omega / omegaN;
      const re = 1 - u * u;
      const im = 2 * zeta * u;
      const magDen = Math.max(1e-5, Math.hypot(re, im));
      exactMagDb -= 20 * Math.log10(magDen);
      if (u > 1) asymMagDb -= 40 * Math.log10(u);
      // Continuous unwrapped 2nd-order phase from 0 to -180 deg
      const rawRad = Math.atan2(im, re); // in [0, pi] since im >= 0
      exactPhaseDeg -= (rawRad * 180) / Math.PI;
      asymPhaseDeg += evalSecondOrderAsymPhase(omega, omegaN);
    }

    samples.push({
      logOmega,
      omega,
      exactMagDb: Math.max(-80, Math.min(60, exactMagDb)),
      asymMagDb: Math.max(-80, Math.min(60, asymMagDb)),
      exactPhaseDeg,
      asymPhaseDeg,
    });
  }

  // High-frequency asymptotic slope in dB/decade
  const highFreqSlopeDbPerDec =
    20 *
    (originOrder +
      (hasRealZero ? 1 : 0) -
      (hasRealPole ? 1 : 0) -
      (hasSecondOrder ? 2 : 0));

  // Find -3 dB cutoff relative to DC gain (for low-pass-like systems with originOrder === 0)
  let cutoff3DbOmega: number | null = null;
  let phaseAtCutoffDeg: number | null = null;
  if (originOrder === 0 && highFreqSlopeDbPerDec < 0) {
    const targetDb = gainDb - 3.0103;
    for (let i = 1; i < samples.length; i++) {
      const prev = samples[i - 1];
      const curr = samples[i];
      if (prev.exactMagDb >= targetDb && curr.exactMagDb < targetDb) {
        const frac = (prev.exactMagDb - targetDb) / Math.max(1e-6, prev.exactMagDb - curr.exactMagDb);
        const logCut = prev.logOmega + frac * (curr.logOmega - prev.logOmega);
        cutoff3DbOmega = Math.pow(10, logCut);
        phaseAtCutoffDeg = prev.exactPhaseDeg + frac * (curr.exactPhaseDeg - prev.exactPhaseDeg);
        break;
      }
    }
  }

  // Analytical 2nd-order resonant peak M_r (dB above DC) when 0 < zeta < 1/sqrt(2)
  const resonantPeakDb =
    hasSecondOrder && zeta > 0 && zeta < Math.SQRT1_2
      ? -20 * Math.log10(2 * zeta * Math.sqrt(1 - zeta * zeta))
      : null;

  const cornerFrequencies: BodeSketchAnalysis['cornerFrequencies'] = [];
  if (hasRealZero) cornerFrequencies.push({ omega: realZeroOmega, label: `ωz=${realZeroOmega}`, kind: 'zero' });
  if (hasRealPole) cornerFrequencies.push({ omega: realPoleOmega, label: `ωp=${realPoleOmega}`, kind: 'pole' });
  if (hasSecondOrder) cornerFrequencies.push({ omega: omegaN, label: `ωn=${omegaN}`, kind: 'wn' });

  return {
    samples,
    cutoff3DbOmega,
    phaseAtCutoffDeg,
    resonantPeakDb,
    highFreqSlopeDbPerDec,
    cornerFrequencies,
  };
}
