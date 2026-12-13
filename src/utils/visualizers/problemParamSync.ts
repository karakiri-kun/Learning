import { encodeFloatToBits, type DecodedIeee754, type FloatFormat } from './ieee754Bits.ts';

/**
 * Pure parameter extractors that sync active procedural or curated MathProblem
 * statements directly into interactive visualizers (Binomial/Poisson, Least Squares,
 * Pole-Zero Bode, and IEEE 754 BitLab).
 */

export function convertDecodedIeeeFormatBits(
  decoded: DecodedIeee754,
  nextFormat: FloatFormat,
  fallbackBits: bigint
): bigint {
  const cls = decoded.classification;
  if (cls === 'qNaN' || cls === 'sNaN') return encodeFloatToBits(Number.NaN, nextFormat);
  if (cls === '+Infinity') return encodeFloatToBits(Number.POSITIVE_INFINITY, nextFormat);
  if (cls === '-Infinity') return encodeFloatToBits(Number.NEGATIVE_INFINITY, nextFormat);
  if (cls === '-0.0') return encodeFloatToBits(-0, nextFormat);
  const parsedVal = Number(decoded.decimalDisplay);
  return Number.isFinite(parsedVal) ? encodeFloatToBits(parsedVal, nextFormat) : fallbackBits;
}

export function extractBinomialPoissonParams(statement?: string): {
  n?: number;
  lambda?: number;
} | null {
  if (!statement) return null;
  const nMatch = statement.match(/\bn\s*=\s*(\d{1,4})\b/i);
  const pMatch = statement.match(/\bp\s*=\s*(0?\.\d+)\b/i);
  const lamMatch = statement.match(/(?:λ|lambda)\s*=\s*(\d+(?:\.\d+)?)/i);

  const n = nMatch ? Math.max(2, Math.min(200, Number(nMatch[1]))) : undefined;
  let lambda: number | undefined;
  if (lamMatch) {
    lambda = Math.max(0.2, Math.min(8, Number(lamMatch[1])));
  } else if (n !== undefined && pMatch) {
    const p = Number(pMatch[1]);
    if (Number.isFinite(p) && p > 0 && p < 1) {
      lambda = Math.max(0.2, Math.min(8, Math.round(n * p * 10) / 10));
    }
  }
  if (n === undefined && lambda === undefined) return null;
  return { n, lambda };
}

export function extractRegularizationLambda(statement?: string): number | null {
  if (!statement) return null;
  const m = statement.match(/(?:λ|lambda)\s*=\s*(\d+(?:\.\d+)?)/i);
  if (!m) return null;
  const val = Number(m[1]);
  if (!Number.isFinite(val) || val <= 0) return null;
  return Math.max(0.01, Math.min(100, val));
}

export function extractPoleParam(
  statement: string | undefined,
  domain: 's' | 'z'
): { radius?: number; sigma0?: number } | null {
  if (!statement) return null;
  if (domain === 'z') {
    const m =
      statement.match(/\b(?:pole|p_cl|p|a|z)\s*=\s*(-?0?\.\d+|-?1(?:\.\d+)?)/i) ??
      statement.match(/\|z\|\s*[<>]\s*(\d+(?:\.\d+)?)/i);
    if (!m) return null;
    const raw = Math.abs(Number(m[1]));
    if (!Number.isFinite(raw) || raw === 0) return null;
    return { radius: Math.max(0.15, Math.min(1.45, raw)) };
  }
  const m =
    statement.match(/\bs\s*=\s*(-\d+(?:\.\d+)?|\d+(?:\.\d+)?)/i) ??
    statement.match(/s\s*\+\s*(\d+(?:\.\d+)?)/i);
  if (!m) return null;
  const val = statement.match(/s\s*\+\s*(\d+(?:\.\d+)?)/i) ? -Number(m[1]) : Number(m[1]);
  if (!Number.isFinite(val)) return null;
  return { sigma0: Math.max(-2.5, Math.min(1.5, val)) };
}

export function extractIeee754TargetBits(
  statement?: string
): { hexBits?: bigint; floatValue?: number } | null {
  if (!statement) return null;
  const hexMatch = statement.match(/\b0x([0-9a-fA-F]{8})\b/);
  if (hexMatch) {
    return { hexBits: BigInt(`0x${hexMatch[1]}`) };
  }
  const floatMatch = statement.match(
    /(?:encode|represent|value|float|number|convert)\s+(-?\d+\.\d+)\b/i
  );
  if (floatMatch) {
    const v = Number(floatMatch[1]);
    if (Number.isFinite(v)) return { floatValue: v };
  }
  return null;
}
