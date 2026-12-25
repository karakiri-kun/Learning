import { resolveMathCourseIdForModule } from '../../data/courses/mathCourseMeta.ts';
import type { MathProblem, MathCourseId } from '../../types/course.ts';
import type { MathVerificationResult } from '../math/mathAnswerVerifier.ts';
import { evaluateMathExpression } from '../math/safeMathEvaluator.ts';
import { decodeIeee754Bits, encodeFloatToBits, type FloatFormat } from './ieee754Bits.ts';

export interface LiveCandidateParse {
  ok: boolean;
  value: number | null;
  isHex: boolean;
  trimmed: string;
}

export function parseLiveAnswerCandidate(rawText: string): LiveCandidateParse {
  const trimmed = rawText.trim();
  if (!trimmed) return { ok: false, value: null, isHex: false, trimmed: '' };

  if (/^0x[0-9a-f_]+$/i.test(trimmed)) {
    const parsed = Number.parseInt(trimmed.replace(/_/g, ''), 16);
    return Number.isFinite(parsed)
      ? { ok: true, value: parsed, isHex: true, trimmed }
      : { ok: false, value: null, isHex: true, trimmed };
  }

  const evalRes = evaluateMathExpression(trimmed);
  if (evalRes.ok && Number.isFinite(evalRes.value)) {
    return { ok: true, value: evalRes.value, isHex: false, trimmed };
  }

  return { ok: false, value: null, isHex: false, trimmed };
}

export type IeeeFocusField = 'exponent' | 'sign-frac' | 'subnormal' | 'special' | 'all';

export type IeeeSendMetricKind = 'exponent' | 'decimal' | 'unbiased-exp' | 'ulp';

export interface IeeeProblemProfile {
  focusField: IeeeFocusField;
  exploratoryPresetId: string;
  setupButtonLabel: string;
  setupBits32: bigint;
  setupFormat: FloatFormat;
  sendMetric: IeeeSendMetricKind;
  sendButtonPrefix: string;
  /** Optional safe exploratory guidance without revealing the final target number. */
  targetEquationHint: string;
}

export function getIeeeProblemProfile(problem?: MathProblem): IeeeProblemProfile {
  if (!problem) {
    return {
      focusField: 'all',
      exploratoryPresetId: 'six',
      setupButtonLabel: 'Reset 6.0',
      setupBits32: encodeFloatToBits(6.0, 'f32'),
      setupFormat: 'f32',
      sendMetric: 'decimal',
      sendButtonPrefix: 'Use x =',
      targetEquationHint: 'Flip any bit or step Exponent E to inspect how IEEE 754 updates.',
    };
  }

  switch (problem.id) {
    case 'ieee-m1-p1':
      return {
        focusField: 'exponent',
        exploratoryPresetId: 'six',
        setupButtonLabel: 'Start 1.5 × 2⁰ (E=127)',
        // 1.5 has E=127, f=0.5 (1.5 × 2^0) — student steps E down 127 -> 126 -> 125 to hit 0.375!
        setupBits32: 0x3fc0_0000n,
        setupFormat: 'f32',
        sendMetric: 'exponent',
        sendButtonPrefix: 'Use E =',
        targetEquationHint: 'Set significand = 1.5, then step Exponent E until value hits target.',
      };
    case 'ieee-m1-p2':
      return {
        focusField: 'sign-frac',
        exploratoryPresetId: 'six',
        setupButtonLabel: 'Set s=1, f=0.5 (−1.5)',
        setupBits32: 0xbfc0_0000n,
        setupFormat: 'f32',
        sendMetric: 'decimal',
        sendButtonPrefix: 'Use x =',
        targetEquationHint: 'Toggle sign, step E to 130, and set fraction 101₂ to decode value.',
      };
    case 'ieee-m2-p1':
      return {
        focusField: 'sign-frac',
        exploratoryPresetId: 'point-one',
        setupButtonLabel: 'Seed E=130, Sign=1',
        setupBits32: 0xc100_0000n,
        setupFormat: 'f32',
        sendMetric: 'decimal',
        sendButtonPrefix: 'Use x =',
        targetEquationHint: 'Match the leading hex nibble bits to inspect sign, E, and fraction.',
      };
    case 'ieee-m3-p1':
      return {
        focusField: 'subnormal',
        exploratoryPresetId: 'min-sub',
        setupButtonLabel: 'Inspect e=25 Binade',
        setupBits32: encodeFloatToBits(Math.pow(2, 25), 'f32'),
        setupFormat: 'f32',
        sendMetric: 'ulp',
        sendButtonPrefix: 'Use ULP =',
        targetEquationHint: 'Watch ULP spacing double every time unbiased exponent e steps +1.',
      };
    case 'ieee-m3-p2':
    case 'ieee-m3-p3':
      return {
        focusField: 'subnormal',
        exploratoryPresetId: 'min-sub',
        setupButtonLabel: 'Subnormal Half (E=0, MSB=1)',
        setupBits32: 0x0040_0000n,
        setupFormat: 'f32',
        sendMetric: 'unbiased-exp',
        sendButtonPrefix: 'Use e =',
        targetEquationHint: 'Notice E = 0 locks unbiased exponent at e_min = 1 − bias (NOT −bias).',
      };
    case 'ieee-m4-p1':
    case 'ieee-m4-p2':
    case 'ieee-m4-p3':
      return {
        focusField: 'special',
        exploratoryPresetId: 'qnan',
        setupButtonLabel: 'Compare −0.0 vs qNaN',
        setupBits32: 0x8000_0000n,
        setupFormat: 'f32',
        sendMetric: 'decimal',
        sendButtonPrefix: 'Use x =',
        targetEquationHint: 'Explore E = max (∞ vs NaN) and sign bit toggles on zero.',
      };
    default:
      return {
        focusField: problem.moduleId === 'ieee-m1' ? 'exponent' : 'all',
        exploratoryPresetId: problem.moduleId === 'ieee-m1' ? 'six' : 'point-one',
        setupButtonLabel: 'Sync Base 1.5',
        setupBits32: 0x3fc0_0000n,
        setupFormat: 'f32',
        sendMetric: 'decimal',
        sendButtonPrefix: 'Use x =',
        targetEquationHint: 'Flip bits interactively to see how IEEE 754 fields combine.',
      };
  }
}

export function extractSendValueFromIeeeDecoded(
  metric: IeeeSendMetricKind,
  bits: bigint,
  format: FloatFormat
): string {
  const decoded = decodeIeee754Bits(bits, format);
  if (metric === 'exponent') return String(decoded.exponentRaw);
  if (metric === 'unbiased-exp') return String(decoded.unbiasedExponent);
  if (metric === 'ulp') {
    const exp = decoded.unbiasedExponent - decoded.fracBitCount;
    const ulp = Math.pow(2, exp);
    return Number.isInteger(ulp) ? String(ulp) : ulp.toPrecision(4);
  }
  return decoded.decimalDisplay;
}

/**
 * Generates a live, non-spoiler simulation trace for whatever numeric draft
 * the learner is currently typing in an IEEE 754 problem.
 */
export function buildIeeeDraftPreview(
  problem: MathProblem | undefined,
  candidate: LiveCandidateParse,
  format: FloatFormat,
  currentBits: bigint
): string | null {
  if (!problem || !candidate.ok || candidate.value === null) return null;
  const val = candidate.value;
  const bias = format === 'f32' ? 127 : 1023;
  const maxE = format === 'f32' ? 255 : 2047;

  if (problem.id === 'ieee-m1-p1' && Number.isInteger(val)) {
    if (val < 0 || val > maxE) {
      return `Draft E = ${val}: out of ${format} unsigned range [0, ${maxE}].`;
    }
    if (val === 0) return `Draft E = 0: reserved for zero & subnormals (not normal 1.5 × 2^e).`;
    if (val === maxE) return `Draft E = ${maxE}: reserved for ±∞ and NaN.`;
    const e = val - bias;
    const decodedCurrent = decodeIeee754Bits(currentBits, format);
    const sigApprox = decodedCurrent.exponentRaw > 0 && decodedCurrent.exponentRaw < maxE ? 1.5 : 1.0;
    const computed = sigApprox * Math.pow(2, e);
    const formatted =
      Math.abs(computed) < 1e-4 || Math.abs(computed) >= 1e6
        ? computed.toExponential(3)
        : Number(computed.toPrecision(6)).toString();
    return `Draft E = ${val} → unbiased e = ${val} − ${bias} = ${e} → 1.5 × 2^(${e}) = ${formatted}`;
  }

  if (problem.answerSpec.kind === 'numeric') {
    const encoded = encodeFloatToBits(val, format);
    const decoded = decodeIeee754Bits(encoded, format);
    return `Your draft ${val} → ${decoded.hex} (E = ${decoded.exponentRaw}, s = ${decoded.sign})`;
  }

  return null;
}

export interface LiveVisualBridgeSummary {
  courseId: MathCourseId;
  candidate: LiveCandidateParse;
  statusTone: 'idle' | 'probing' | 'passed' | 'error';
  headline: string;
  subline: string | null;
}

export function deriveCourseFromProblemId(problem?: MathProblem): MathCourseId {
  if (problem?.moduleId) {
    return resolveMathCourseIdForModule(problem.moduleId);
  }
  const id = problem?.id ?? '';
  if (id.startsWith('ieee-')) return 'ieee754';
  if (id.startsWith('la-')) return 'linear-algebra';
  if (id.startsWith('sns-')) return 'signals-systems';
  if (id.startsWith('mp-')) return 'microprocessor';
  if (id.startsWith('em-')) return 'engineering-math';
  if (id.startsWith('ger-')) return 'german-reading';
  return 'probability';
}

export function buildGeneralVisualBridgeSummary(
  problem: MathProblem | undefined,
  draftAnswerText: string,
  verification: MathVerificationResult | null | undefined
): LiveVisualBridgeSummary {
  const courseId = deriveCourseFromProblemId(problem);
  const candidate = parseLiveAnswerCandidate(draftAnswerText);

  if (verification?.passed) {
    return {
      courseId,
      candidate,
      statusTone: 'passed',
      headline: `Verified: ${candidate.ok && candidate.value !== null ? candidate.value : draftAnswerText.trim()}`,
      subline: 'Adjust sliders above to generate a fresh mental check or test edge cases.',
    };
  }

  if (verification && !verification.passed) {
    return {
      courseId,
      candidate,
      statusTone: 'error',
      headline: candidate.ok && candidate.value !== null
        ? `Checked draft = ${Number(candidate.value.toPrecision(6))} (needs adjustment)`
        : 'Input needs adjustment',
      subline: verification.feedback,
    };
  }

  if (candidate.ok && candidate.value !== null) {
    const v = candidate.value;
    if (courseId === 'probability' && v >= 0 && v <= 1) {
      return {
        courseId,
        candidate,
        statusTone: 'probing',
        headline: `Live input probe: ${v.toPrecision(4).replace(/\.?0+$/, '')} (${(v * 100).toFixed(1)}%)`,
        subline: 'Compare your live probability against the shaded curve or funnel bar above.',
      };
    }
    if (courseId === 'signals-systems') {
      const dbHint = v > 0 ? ` · 20log₁₀ = ${(20 * Math.log10(v)).toFixed(1)} dB` : '';
      return {
        courseId,
        candidate,
        statusTone: 'probing',
        headline: `Live expression = ${Number(v.toPrecision(6))}${dbHint}`,
        subline: 'Real-time preview updates before you submit.',
      };
    }
    if (courseId === 'linear-algebra' || courseId === 'engineering-math') {
      return {
        courseId,
        candidate,
        statusTone: 'probing',
        headline: `Live value = ${Number(v.toPrecision(6))}`,
        subline: 'Match signs, pivots, eigenvalues, or integral bounds against the visual lab above.',
      };
    }
    if (courseId === 'microprocessor') {
      const hexHint = Number.isInteger(v) && v >= 0 && v <= 0xffff ? ` (0x${v.toString(16).toUpperCase()})` : '';
      return {
        courseId,
        candidate,
        statusTone: 'probing',
        headline: `Live value = ${Number(v.toPrecision(6))}${hexHint}`,
        subline: 'Check units (Ω, mA, mV, ms, ticks) and bit weights against the hardware lab above.',
      };
    }
    if (courseId === 'german-reading') {
      return {
        courseId,
        candidate,
        statusTone: 'probing',
        headline: `Draft selected: ${candidate.trimmed}`,
        subline: 'Check case articles, verb slot, and ending signals in the Clause & Case Decoder above.',
      };
    }
    return {
      courseId,
      candidate,
      statusTone: 'probing',
      headline: `Live draft = ${candidate.trimmed} (${Number(v.toPrecision(6))})`,
      subline: 'Watch bit fields & binary scales update as you test values.',
    };
  }

  return {
    courseId,
    candidate,
    statusTone: 'idle',
    headline: 'Interactive Visual Linked',
    subline: 'Move controls or type an answer to test live values.',
  };
}
