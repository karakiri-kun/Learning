export interface BodePoint {
  omega: number;
  magLinear: number;
  magDb: number;
  phaseDeg: number;
}

export interface ZPlaneAnalysis {
  impulse: number[];
  bode: BodePoint[];
  peakDb: number;
  peakOmega: number;
  isBiboStable: boolean;
  rocLabel: string;
}

export interface SPlaneAnalysis {
  impulse: Array<{ t: number; h: number }>;
  bode: BodePoint[];
  peakDb: number;
  peakOmega: number;
  zeta: number | null;
  omegaN: number;
  isBiboStable: boolean;
  rocLabel: string;
}

function toDb(mag: number): number {
  return Math.max(-40, Math.min(36, 20 * Math.log10(Math.max(1e-4, mag))));
}

/**
 * Evaluates conjugate z-plane pole pair p = r * e^(±j*theta) with optional zero at z = 1 or -1.
 */
export function evaluateZPlaneSystem(params: {
  radius: number;
  angleDeg: number;
  causal: boolean;
  zeroMode: 'none' | 'dc-notch' | 'nyquist-notch';
  rocMode?: 'causal' | 'anticausal' | 'annular';
  outerRadius?: number;
}): ZPlaneAnalysis {
  const { radius: r, angleDeg, causal, zeroMode } = params;
  const rocMode = params.rocMode ?? (causal ? 'causal' : 'anticausal');
  const r2 = params.outerRadius ?? 1.35;
  const rMin = Math.min(r, r2);
  const rMax = Math.max(r, r2);
  const theta = (angleDeg * Math.PI) / 180;
  const a1 = -2 * r * Math.cos(theta);
  const a2 = r * r;

  // Impulse response h[n] for n = 0..24
  const impulse: number[] = [];
  for (let n = 0; n <= 24; n++) {
    let val: number;
    if (rocMode === 'causal') {
      val =
        Math.abs(Math.sin(theta)) < 0.02
          ? (n + 1) * Math.pow(r, n)
          : (Math.pow(r, n) * Math.sin((n + 1) * theta)) / Math.sin(theta);
    } else if (rocMode === 'annular') {
      // Two-sided preview: causal inner mode + anti-causal outer mode
      const rightPart = Math.pow(rMin, n) * Math.cos(n * theta * 0.5);
      const leftPart = rMax > 0.05 ? -0.45 * Math.pow(1 / rMax, n) : 0;
      val = rightPart + leftPart;
    } else {
      // Anti-causal magnitude preview for n = 0..24 mirrored
      val =
        r > 0.05
          ? -Math.pow(1 / r, n) * Math.cos(n * theta)
          : 0;
    }
    impulse.push(Math.max(-6, Math.min(6, val)));
  }

  // Frequency response H(e^{jω}) across ω ∈ [0, π]
  const bode: BodePoint[] = [];
  let peakDb = -40;
  let peakOmega = 0;
  const steps = 64;
  for (let i = 0; i <= steps; i++) {
    const omega = (i / steps) * Math.PI;
    // Denominator: 1 + a1 * e^{-jω} + a2 * e^{-j2ω}
    const denRe = 1 + a1 * Math.cos(omega) + a2 * Math.cos(2 * omega);
    const denIm = -a1 * Math.sin(omega) - a2 * Math.sin(2 * omega);

    // Optional numerator zero: (1 - z0 * e^{-jω})
    let numRe = 1;
    let numIm = 0;
    if (zeroMode === 'dc-notch') {
      // Zero at z = +1 -> 1 - e^{-jω}
      numRe = 1 - Math.cos(omega);
      numIm = Math.sin(omega);
    } else if (zeroMode === 'nyquist-notch') {
      // Zero at z = -1 -> 1 + e^{-jω}
      numRe = 1 + Math.cos(omega);
      numIm = -Math.sin(omega);
    }

    const denMagSq = Math.max(1e-8, denRe * denRe + denIm * denIm);
    const hRe = (numRe * denRe + numIm * denIm) / denMagSq;
    const hIm = (numIm * denRe - numRe * denIm) / denMagSq;
    const magLinear = Math.hypot(hRe, hIm);
    const magDb = toDb(magLinear);
    const phaseDeg = (Math.atan2(hIm, hRe) * 180) / Math.PI;
    if (magDb > peakDb) {
      peakDb = magDb;
      peakOmega = omega;
    }
    bode.push({ omega, magLinear, magDb, phaseDeg });
  }

  const isBiboStable =
    rocMode === 'causal'
      ? r < 1
      : rocMode === 'anticausal'
        ? r > 1
        : rMin < 1 && rMax > 1;
  const rocLabel =
    rocMode === 'causal'
      ? `|z| > ${r.toFixed(2)}`
      : rocMode === 'anticausal'
        ? `|z| < ${r.toFixed(2)}`
        : `${rMin.toFixed(2)} < |z| < ${rMax.toFixed(2)}`;
  return { impulse, bode, peakDb, peakOmega, isBiboStable, rocLabel };
}

/**
 * Evaluates continuous-time s-plane conjugate poles s = sigma0 ± j*omega0.
 * H(s) = omegaN^2 / ((s - sigma0)^2 + omega0^2) normalized for clean DC gain.
 */
export function evaluateSPlaneSystem(params: {
  sigma0: number;
  omega0: number;
  rocMode: 'causal' | 'anticausal' | 'strip';
  secondSigma?: number;
}): SPlaneAnalysis {
  const { sigma0, omega0, rocMode } = params;
  const sigma2 = params.secondSigma ?? 0.8;
  const sMin = Math.min(sigma0, sigma2);
  const sMax = Math.max(sigma0, sigma2);
  const omegaN = Math.max(0.2, Math.hypot(sigma0, omega0));
  const zeta = omegaN > 0 ? -sigma0 / omegaN : null;

  // Impulse response h(t) for t ∈ [0, 6] respecting ROC causality
  const impulse: Array<{ t: number; h: number }> = [];
  for (let i = 0; i <= 72; i++) {
    const t = (i / 72) * 6;
    let h = 0;
    if (rocMode === 'causal') {
      const env = Math.exp(Math.max(-10, Math.min(3, sigma0 * t)));
      h = omega0 < 0.15 ? t * env : (env * Math.sin(omega0 * t)) / Math.max(0.4, omega0);
    } else if (rocMode === 'anticausal') {
      // Anti-causal h(t) lives on t <= 0; display mirrored magnitude envelope at |t| = t
      const env = Math.exp(Math.max(-10, Math.min(3, -sigma0 * t)));
      h = omega0 < 0.15 ? -t * env : -(env * Math.sin(omega0 * t)) / Math.max(0.4, omega0);
    } else {
      // Two-sided strip sMin < Re(s) < sMax: causal decay from sMin + anti-causal mirror from sMax
      const causalPart = Math.exp(Math.max(-10, Math.min(3, sMin * t)));
      const antiPart = Math.exp(Math.max(-10, Math.min(3, -sMax * t)));
      h = (causalPart - antiPart) * Math.cos(omega0 * t * 0.5);
    }
    impulse.push({ t, h: Math.max(-4, Math.min(4, h)) });
  }

  // Bode H(jω) across ω ∈ [0, 8]
  const bode: BodePoint[] = [];
  let peakDb = -40;
  let peakOmega = 0;
  const gain = omegaN * omegaN;
  for (let i = 0; i <= 64; i++) {
    const omega = (i / 64) * 8;
    // (jω - sigma0)^2 + omega0^2 = (sigma0^2 + omega0^2 - ω^2) + j(-2*sigma0*ω)
    const denRe = sigma0 * sigma0 + omega0 * omega0 - omega * omega;
    const denIm = -2 * sigma0 * omega;
    const denMagSq = Math.max(1e-8, denRe * denRe + denIm * denIm);
    const hRe = (gain * denRe) / denMagSq;
    const hIm = (-gain * denIm) / denMagSq;
    const magLinear = Math.hypot(hRe, hIm);
    const magDb = toDb(magLinear);
    const phaseDeg = (Math.atan2(hIm, hRe) * 180) / Math.PI;
    if (magDb > peakDb) {
      peakDb = magDb;
      peakOmega = omega;
    }
    bode.push({ omega, magLinear, magDb, phaseDeg });
  }

  const isBiboStable =
    rocMode === 'causal'
      ? sigma0 < 0
      : rocMode === 'anticausal'
        ? sigma0 > 0
        : sMin < 0 && sMax > 0;
  const rocLabel =
    rocMode === 'causal'
      ? `Re(s) > ${sigma0.toFixed(2)}`
      : rocMode === 'anticausal'
        ? `Re(s) < ${sigma0.toFixed(2)}`
        : `${sMin.toFixed(2)} < Re(s) < ${sMax.toFixed(2)}`;
  return { impulse, bode, peakDb, peakOmega, zeta, omegaN, isBiboStable, rocLabel };
}

export interface CtConvSample {
  tau: number;
  x: number;
  hShifted: number;
  overlap: number;
}

/**
 * Evaluates continuous-time flip-and-slide convolution x(τ) * h(t - τ) for both Box and Exp presets.
 */
export function evaluateCtConvolution(
  preset: 'box' | 'exp',
  tShift: number
): {
  samples: CtConvSample[];
  outputCurve: Array<{ t: number; y: number }>;
  currentY: number;
} {
  const xFn = (tau: number) =>
    preset === 'box'
      ? tau >= 0 && tau <= 2
        ? 1
        : 0
      : tau >= 0
        ? Math.exp(-tau)
        : 0;
  const hFn = (u: number) =>
    preset === 'box'
      ? u >= 0 && u <= 2
        ? 1
        : 0
      : u >= 0
        ? Math.exp(-2 * u)
        : 0;

  const yFn = (t: number) => {
    if (preset === 'box') {
      if (t <= 0 || t >= 4) return 0;
      return t <= 2 ? t : 4 - t;
    }
    if (t <= 0) return 0;
    // Exact analytical: (e^{-t} u(t)) * (e^{-2t} u(t)) = e^{-t} - e^{-2t}
    return Math.exp(-t) - Math.exp(-2 * t);
  };

  const samples: CtConvSample[] = [];
  for (let i = 0; i <= 96; i++) {
    const tau = -1.5 + (i / 96) * 7.5; // [-1.5, 6.0]
    const x = xFn(tau);
    const hShifted = hFn(tShift - tau);
    samples.push({ tau, x, hShifted, overlap: x * hShifted });
  }

  const outputCurve: Array<{ t: number; y: number }> = [];
  for (let i = 0; i <= 80; i++) {
    const t = -1 + (i / 80) * 7; // [-1, 6]
    outputCurve.push({ t, y: yFn(t) });
  }

  return { samples, outputCurve, currentY: yFn(tShift) };
}

/**
 * Evaluates discrete-time flip-and-slide convolution x[k] * h[n - k] for Box and Exp presets.
 */
export function evaluateDtConvolution(
  preset: 'box' | 'exp',
  nShift: number
): {
  kRange: number[];
  xVals: number[];
  hShiftedVals: number[];
  overlapVals: number[];
  yCurve: Array<{ n: number; y: number }>;
  currentY: number;
} {
  const xFn = (k: number) =>
    preset === 'box'
      ? k >= 0 && k <= 2
        ? 1
        : 0
      : k >= 0 && k <= 5
        ? Math.pow(0.7, k)
        : 0;
  const hFn = (m: number) =>
    preset === 'box'
      ? m >= 0 && m <= 2
        ? 1
        : 0
      : m >= 0 && m <= 5
        ? Math.pow(0.5, m)
        : 0;

  const kRange = Array.from({ length: 11 }, (_, i) => i - 2); // -2..8
  const xVals = kRange.map(xFn);
  const hShiftedVals = kRange.map((k) => hFn(nShift - k));
  const overlapVals = kRange.map((_, idx) => xVals[idx] * hShiftedVals[idx]);

  const yCurve: Array<{ n: number; y: number }> = [];
  for (let n = -1; n <= 8; n++) {
    let sum = 0;
    for (let k = -2; k <= 8; k++) sum += xFn(k) * hFn(n - k);
    yCurve.push({ n, y: sum });
  }
  const currentY = yCurve.find((pt) => pt.n === nShift)?.y ?? 0;
  return { kRange, xVals, hShiftedVals, overlapVals, yCurve, currentY };
}
