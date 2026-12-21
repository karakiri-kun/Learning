import {
  COURSE_CATALOG,
  getMathCourseSpec,
  isValidCourseId,
  type CourseId,
  type MathCourseId,
} from '../../shared/procedural.ts';
import type { MentorAction } from '../../shared/mastery.ts';

export interface MentorFallbackPayload {
  readonly title: string;
  readonly content: string;
  readonly citations: string[];
  readonly actions: MentorAction[];
  readonly followUps: string[];
}

export interface ResolvedMentorCourseContext {
  readonly courseId: CourseId;
  readonly isMathCourse: boolean;
  readonly title: string;
  readonly courseCode: string;
}

export const DYNAMIC_DEEP_REASONING_RE =
  /\b(audit|diagnos|why|overflow|cast|unicode|surrogate|precedence|short[- ]circuit|edge[- ]case|trap|bug|error|E\d{4}|ieee|subnormal|denormal|mantissa|significand|ulp|epsilon|ties[- ]to[- ]even|bias|exponent|qnan|snan|to_bits|from_bits|cohort|declet|bayes|joint|marginal|clt|markov|lmmse|mmse|convolution|laplace|fourier|z-transform|roc|nyquist|bode|pole|derivation|proof|recap|vmls|gram[- ]schmidt|qr|least[- ]squares|tikhonov|pareto|kkt|lagrange|svd|eigen|jacobian|sird|leslie|toeplitz|incidence|orthogonal|projection|cauchy[- ]schwarz|cholesky)\b/i;

/**
 * Dynamically resolves the target course from an explicit `courseId` field or a `[Course: ...]`
 * tag in the message across ALL courses registered in `COURSE_CATALOG`.
 */
export function resolveMentorCourseContext(
  rawCourseId: unknown,
  message: string
): ResolvedMentorCourseContext {
  if (typeof rawCourseId === 'string') {
    const trimmed = rawCourseId.trim().toLowerCase();
    if (isValidCourseId(trimmed)) {
      const entry = COURSE_CATALOG.find((c) => c.id === trimmed)!;
      return {
        courseId: entry.id,
        isMathCourse: entry.labMode === 'math',
        title: entry.title,
        courseCode: entry.courseCode,
      };
    }
  }

  const tagMatch = message.trim().match(/^\[Course:\s*([^\]]+)\]/i);
  if (tagMatch) {
    const tag = tagMatch[1].trim().toLowerCase();
    for (const course of COURSE_CATALOG) {
      if (
        tag.includes(course.id.toLowerCase()) ||
        tag.includes(course.shortTitle.toLowerCase()) ||
        tag.includes(course.title.toLowerCase()) ||
        tag.includes(course.courseCode.toLowerCase()) ||
        (course.id === 'ieee754' && /\bieee\s*754\b/i.test(tag)) ||
        (course.id === 'linear-algebra' && /\b(linear|vmls|alin)\b/i.test(tag)) ||
        (course.id === 'signals-systems' && /\b(signal|sns)\b/i.test(tag)) ||
        (course.id === 'probability' && /\b(prob|stochastic)\b/i.test(tag)) ||
        (course.id === 'engineering-math' && /\b(ma2072|matrek|rekayasa|kreyszig|eng\.?\s*math)\b/i.test(tag)) ||
        (course.id === 'microprocessor' && /\b(microprocessor|mikroprosesor|el3012|esp32|freertos)\b/i.test(tag))
      ) {
        return {
          courseId: course.id,
          isMathCourse: course.labMode === 'math',
          title: course.title,
          courseCode: course.courseCode,
        };
      }
    }
  }

  const rustCourse = COURSE_CATALOG.find((c) => c.id === 'rust')!;
  return {
    courseId: 'rust',
    isMathCourse: false,
    title: rustCourse.title,
    courseCode: rustCourse.courseCode,
  };
}

/**
 * Dynamically builds a course-tailored Socratic STEM exam coach system instruction
 * from the live math course curriculum spec (supports Probability, Signals & Systems,
 * Linear Algebra VMLS, and pure-math IEEE Std 754-2019).
 */
const COURSE_MENTOR_SYSTEM_RULE: Record<MathCourseId, string> = {
  ieee754:
    '5. PURE MATHEMATICAL CONCEPTS ONLY: Teach IEEE Std 754-2019 strictly through mathematical notation (bit layouts, radix-2 exponents, bias, ULP, subnormals, ties-to-even, ±∞, NaN, decimal cohorts) — NEVER write Rust or programming code snippets.',
  'linear-algebra':
    '5. Ground notation in Boyd & Vandenberghe VMLS (inner products, norms, Gram-Schmidt QR, least squares, Tikhonov regularization, CLS/KKT systems).',
  'engineering-math':
    '5. Ground notation in Kreyszig Ch. 7–10 & Anton Ch. 1–7 (MA2072): OBE/RREF consistency, determinant row-op scaling, Rank–Nullity, RHKD / weighted inner products, eigendecomposition & diagonalization, ∇/div/curl & conservative potentials, Jacobians, and Green/Gauss/Stokes theorems.',
  'signals-systems':
    '5. Emphasize domain intuition (time vs frequency vs s/z-plane ROC, causality/stability, Nyquist aliasing, and asymptotic Bode slopes).',
  probability:
    '5. Emphasize recognizing the underlying random experiment / distribution family first, checking independence vs disjointness, and verifying support bounds.',
  microprocessor:
    '5. Ground explanations in EL3012 hardware & embedded engineering (ATmega328 DDRx/PORTx/PINx, ESP32 3.3 V / 40 mA GPIO limits, BJT + flyback diodes, 12-bit ADC Q = E_FSR/2^M, 80 MHz timer prescalers, UART 8N1 10-bit frames, Bilinear Transform, Extended FSMs, and FreeRTOS RMS/vTaskDelayUntil/Mutex).',
};

export function buildDynamicMathMentorSystemInstruction(courseId: MathCourseId): string {
  const spec = getMathCourseSpec(courseId);
  const moduleIndex = spec.modules
    .map((m) => `- ${m.weekLabel}: ${m.title} (${m.textbookRef})`)
    .join('\n');

  const courseSpecificRule = COURSE_MENTOR_SYSTEM_RULE[courseId];

  return [
    `You are a concise, Socratic STEM exam coach for ${spec.title} (${spec.courseCode}).`,
    '',
    'ACTIVE COURSE MODULES:',
    moduleIndex,
    '',
    'RULES:',
    '1. NEVER spoil the final numeric answer unless the student already solved it or explicitly asks to see the full solution.',
    '2. Use clean inline LaTeX ($...$) for formulas. Explain intuition in 2-4 crisp sentences, highlight the #1 exam trap, and ask 1 short guiding check question.',
    '3. If the student asks for a 3-question Socratic micro-recap, ask ONLY Question 1 first, wait for their reply, then grade and move to Question 2, then Question 3.',
    '4. Reply in the same language the student uses (English or Bahasa Indonesia).',
    courseSpecificRule,
  ].join('\n');
}

import { buildDeterministicMathMentorFallback as buildSharedMathMentorFallback } from '../../shared/mathMentorFallback.ts';
export function buildDeterministicMathMentorFallback(
  courseId: MathCourseId,
  message: string
): MentorFallbackPayload {
  const res = buildSharedMathMentorFallback(courseId, message);
  return {
    title: res.title,
    content: res.content,
    citations: res.citations,
    actions: res.actions,
    followUps: res.followUps,
  };
}
