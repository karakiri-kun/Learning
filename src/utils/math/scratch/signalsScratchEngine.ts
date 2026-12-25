import { formatComplexNumber } from '../complexMathEvaluator.ts';
import { evaluateMathExpression, formatEvalNumber } from '../safeMathEvaluator.ts';

const MAX_SEQUENCE_LEN = 1024;

export interface DftBin {
  k: number;
  re: number;
  im: number;
  mag: number;
  phaseDeg: number;
  formatted: string;
}

export interface DftAnalysis {
  bins: DftBin[];
  timeEnergy: number;
  freqEnergyNormalized: number;
}

export type TransformDomain = 'Laplace' | 'CTFT' | 'Z-Transform';

export interface SignalTransformPair {
  id: string;
  domain: TransformDomain;
  timeDomain: string;
  transform: string;
  roc: string;
  note: string;
}

export type RocPlaneKind = 's' | 'z';
export type RocRegionMode = 'causal' | 'anticausal' | 'strip';

export interface RocPlaneInput {
  plane: RocPlaneKind;
  rocMode: RocRegionMode;
  pole1: number;
  pole2?: number | null;
}

export interface RocPlaneAnalysis {
  valid: boolean;
  rocText: string;
  isStable: boolean;
  isCausal: boolean;
  boundaryName: string;
  sortedPoles: number[];
  summary: string;
}

/**
 * Parses a comma- or whitespace-separated sequence of real numbers/expressions
 * (e.g. "1, 0.5, -0.5, 0" or "1 1/2 1/4"). Caps at 16 samples for instant UI evaluation.
 */
export function parseSequenceInput(raw: string): number[] | null {
  const tokens = raw
    .trim()
    .replace(/^\[|\]$/g, '')
    .split(/[\s,;]+/)
    .map((t) => t.trim())
    .filter(Boolean);
  if (tokens.length === 0 || tokens.length > 16) return null;
  const out: number[] = [];
  for (const tok of tokens) {
    const res = evaluateMathExpression(tok);
    if (!res.ok || !Number.isFinite(res.value)) return null;
    out.push(res.value);
  }
  return out;
}

/** Computes the exact N-point DFT X[k] = sum_{n=0}^{N-1} x[n] * exp(-j 2 pi k n / N) + Parseval energy check. */
export function computeDft(x: readonly number[]): DftAnalysis {
  const n = Math.min(MAX_SEQUENCE_LEN, x.length);
  const bins: DftBin[] = [];
  let freqEnergySum = 0;

  for (let k = 0; k < n; k++) {
    let re = 0;
    let im = 0;
    for (let idx = 0; idx < n; idx++) {
      const angle = (-2 * Math.PI * k * idx) / n;
      re += x[idx] * Math.cos(angle);
      im += x[idx] * Math.sin(angle);
    }
    const cleanRe = Math.abs(re) < 1e-10 ? 0 : re;
    const cleanIm = Math.abs(im) < 1e-10 ? 0 : im;
    const mag = Math.hypot(cleanRe, cleanIm);
    const phaseDeg = mag < 1e-10 ? 0 : (Math.atan2(cleanIm, cleanRe) * 180) / Math.PI;
    freqEnergySum += mag * mag;
    bins.push({
      k,
      re: cleanRe,
      im: cleanIm,
      mag,
      phaseDeg,
      formatted: formatComplexNumber(cleanRe, cleanIm),
    });
  }

  let timeEnergy = 0;
  for (let idx = 0; idx < n; idx++) {
    timeEnergy += x[idx] * x[idx];
  }
  return {
    bins,
    timeEnergy,
    freqEnergyNormalized: n > 0 ? freqEnergySum / n : 0,
  };
}

/** Computes linear convolution (x * h)[n] of length Lx + Lh - 1. */
export function computeLinearConvolution(x: readonly number[], h: readonly number[]): number[] {
  const lx = Math.min(MAX_SEQUENCE_LEN, x.length);
  const lh = Math.min(MAX_SEQUENCE_LEN, h.length);
  if (lx === 0 || lh === 0) return [];
  const len = lx + lh - 1;
  const y = Array.from({ length: len }, () => 0);
  for (let i = 0; i < lx; i++) {
    for (let j = 0; j < lh; j++) {
      y[i + j] += x[i] * h[j];
    }
  }
  return y.map((v) => (Math.abs(v) < 1e-12 ? 0 : v));
}

/** Computes N-point circular convolution (x ⊛_N h)[n] via periodic aliasing of linear convolution. */
export function computeCircularConvolution(
  x: readonly number[],
  h: readonly number[],
  n: number
): number[] {
  const size = Math.max(1, Math.min(32, Math.floor(n)));
  const lin = computeLinearConvolution(x, h);
  const circ = Array.from({ length: size }, () => 0);
  for (let i = 0; i < lin.length; i++) {
    circ[i % size] += lin[i];
  }
  return circ.map((v) => (Math.abs(v) < 1e-12 ? 0 : v));
}

/** Evaluates s-plane or z-plane ROC, BIBO stability, and causality from 1 or 2 real/radius pole values. */
export function analyzeRocPlane(input: RocPlaneInput): RocPlaneAnalysis {
  const { plane, rocMode } = input;
  const boundaryName = plane === 's' ? 'jω-axis (Re(s) = 0)' : 'unit circle (|z| = 1)';
  const rawPoles =
    typeof input.pole2 === 'number' && Number.isFinite(input.pole2)
      ? [input.pole1, input.pole2]
      : [input.pole1];
  const normalizedPoles =
    plane === 'z' ? rawPoles.map((p) => Math.abs(p)) : rawPoles;
  const sortedPoles = [...normalizedPoles].sort((a, b) => a - b);
  const minP = sortedPoles[0];
  const maxP = sortedPoles[sortedPoles.length - 1];

  if (rocMode === 'strip') {
    if (sortedPoles.length < 2 || Math.abs(maxP - minP) < 1e-6) {
      return {
        valid: false,
        rocText: 'Requires 2 distinct pole boundaries',
        isStable: false,
        isCausal: false,
        boundaryName,
        sortedPoles,
        summary: 'Enable a 2nd distinct pole to form a two-sided strip/annulus ROC.',
      };
    }
    const isStable = plane === 's' ? minP < 0 && maxP > 0 : minP < 1 && maxP > 1;
    const rocText =
      plane === 's'
        ? `${formatEvalNumber(minP)} < Re(s) < ${formatEvalNumber(maxP)}`
        : `${formatEvalNumber(minP)} < |z| < ${formatEvalNumber(maxP)}`;
    return {
      valid: true,
      rocText,
      isStable,
      isCausal: false,
      boundaryName,
      sortedPoles,
      summary: isStable
        ? `Two-sided ROC includes ${boundaryName} → BIBO Stable, Non-Causal.`
        : `Two-sided ROC misses ${boundaryName} → Unstable, Non-Causal.`,
    };
  }

  if (rocMode === 'causal') {
    const isStable = plane === 's' ? maxP < 0 : maxP < 1;
    const rocText =
      plane === 's'
        ? `Re(s) > ${formatEvalNumber(maxP)}`
        : `|z| > ${formatEvalNumber(maxP)}`;
    return {
      valid: true,
      rocText,
      isStable,
      isCausal: true,
      boundaryName,
      sortedPoles,
      summary: isStable
        ? `Right-sided ROC includes ${boundaryName} → Causal & BIBO Stable.`
        : `Right-sided ROC excludes ${boundaryName} → Causal but Unstable.`,
    };
  }

  // anticausal (left-sided)
  const isStable = plane === 's' ? minP > 0 : minP > 1;
  const rocText =
    plane === 's'
      ? `Re(s) < ${formatEvalNumber(minP)}`
      : `|z| < ${formatEvalNumber(minP)}`;
  return {
    valid: true,
    rocText,
    isStable,
    isCausal: false,
    boundaryName,
    sortedPoles,
    summary: isStable
      ? `Left-sided ROC includes ${boundaryName} → Anti-Causal & BIBO Stable.`
      : `Left-sided ROC excludes ${boundaryName} → Anti-Causal & Unstable.`,
  };
}

export const SIGNAL_TRANSFORM_PAIRS: readonly SignalTransformPair[] = [
  {
    id: 'lap-delta',
    domain: 'Laplace',
    timeDomain: 'δ(t)',
    transform: '1',
    roc: 'All s',
    note: 'Impulse has flat spectrum and entire s-plane ROC.',
  },
  {
    id: 'lap-step',
    domain: 'Laplace',
    timeDomain: 'u(t)',
    transform: '1 / s',
    roc: 'Re(s) > 0',
    note: 'Pole at origin (marginally stable, not strictly BIBO stable).',
  },
  {
    id: 'lap-exp-causal',
    domain: 'Laplace',
    timeDomain: 'e^(−at) u(t)',
    transform: '1 / (s + a)',
    roc: 'Re(s) > −a',
    note: 'Stable iff a > 0 (pole in LHP).',
  },
  {
    id: 'lap-exp-anti',
    domain: 'Laplace',
    timeDomain: '−e^(−at) u(−t)',
    transform: '1 / (s + a)',
    roc: 'Re(s) < −a',
    note: 'Same algebraic X(s), opposite ROC! Always check ROC.',
  },
  {
    id: 'lap-te',
    domain: 'Laplace',
    timeDomain: 't · e^(−at) u(t)',
    transform: '1 / (s + a)²',
    roc: 'Re(s) > −a',
    note: 'Repeated pole from −d/ds differentiation property.',
  },
  {
    id: 'lap-cos',
    domain: 'Laplace',
    timeDomain: 'cos(ω₀t) u(t)',
    transform: 's / (s² + ω₀²)',
    roc: 'Re(s) > 0',
    note: 'Numerator has s for cosine, ω₀ for sine.',
  },
  {
    id: 'ctft-exp',
    domain: 'CTFT',
    timeDomain: 'e^(−at) u(t) (a > 0)',
    transform: '1 / (a + jω)',
    roc: 'a > 0',
    note: 'Exists because jω-axis lies inside Laplace ROC.',
  },
  {
    id: 'ctft-rect',
    domain: 'CTFT',
    timeDomain: 'rect(t / τ)',
    transform: 'τ · sinc(ωτ / 2)',
    roc: 'All ω',
    note: 'Unnormalized sinc(x) = sin(x)/x; first zero at ω = 2π/τ.',
  },
  {
    id: 'ctft-cos',
    domain: 'CTFT',
    timeDomain: 'cos(ω₀t)',
    transform: 'π[δ(ω − ω₀) + δ(ω + ω₀)]',
    roc: 'Distributional',
    note: 'Modulation splits spectrum into ±ω₀ with 1/2 scaling.',
  },
  {
    id: 'ctft-shift',
    domain: 'CTFT',
    timeDomain: 'x(t − t₀)',
    transform: 'e^(−jωt₀) X(jω)',
    roc: 'Unchanged',
    note: 'Time shift adds linear phase −ωt₀ without changing |X(jω)|.',
  },
  {
    id: 'z-delta',
    domain: 'Z-Transform',
    timeDomain: 'δ[n]',
    transform: '1',
    roc: 'All z',
    note: 'Unit sample; δ[n − k] ↔ z^(−k) (ROC: z ≠ 0).',
  },
  {
    id: 'z-step',
    domain: 'Z-Transform',
    timeDomain: 'u[n]',
    transform: '1 / (1 − z⁻¹)',
    roc: '|z| > 1',
    note: 'Pole on unit circle at z = 1.',
  },
  {
    id: 'z-an-causal',
    domain: 'Z-Transform',
    timeDomain: 'aⁿ u[n]',
    transform: '1 / (1 − a z⁻¹)',
    roc: '|z| > |a|',
    note: 'Causal & stable iff |a| < 1 (pole inside unit circle).',
  },
  {
    id: 'z-an-anti',
    domain: 'Z-Transform',
    timeDomain: '−aⁿ u[−n − 1]',
    transform: '1 / (1 − a z⁻¹)',
    roc: '|z| < |a|',
    note: 'Anti-causal; stable iff |a| > 1 (ROC includes |z| = 1).',
  },
];
