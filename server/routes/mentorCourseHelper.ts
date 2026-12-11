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
        (course.id === 'probability' && /\b(prob|stochastic)\b/i.test(tag))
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
export function buildDynamicMathMentorSystemInstruction(courseId: MathCourseId): string {
  const spec = getMathCourseSpec(courseId);
  const moduleIndex = spec.modules
    .map((m) => `- ${m.weekLabel}: ${m.title} (${m.textbookRef})`)
    .join('\n');

  const courseSpecificRule =
    courseId === 'ieee754'
      ? '5. PURE MATHEMATICAL CONCEPTS ONLY: Teach IEEE Std 754-2019 strictly through mathematical notation (bit layouts, radix-2 exponents, bias, ULP, subnormals, ties-to-even, ±∞, NaN, decimal cohorts) — NEVER write Rust or programming code snippets.'
      : courseId === 'linear-algebra'
        ? '5. Ground notation in Boyd & Vandenberghe VMLS (inner products, norms, Gram-Schmidt QR, least squares, Tikhonov regularization, CLS/KKT systems).'
        : courseId === 'signals-systems'
          ? '5. Emphasize domain intuition (time vs frequency vs s/z-plane ROC, causality/stability, Nyquist aliasing, and asymptotic Bode slopes).'
          : '5. Emphasize recognizing the underlying random experiment / distribution family first, checking independence vs disjointness, and verifying support bounds.';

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

/**
 * Course-aware deterministic Socratic fallback when cloud/local AI is unavailable
 * for any mathematical course (`probability`, `signals-systems`, `linear-algebra`, `ieee754`).
 */
export function buildDeterministicMathMentorFallback(
  courseId: MathCourseId,
  message: string
): MentorFallbackPayload {
  const spec = getMathCourseSpec(courseId);
  const catalogEntry = COURSE_CATALOG.find((c) => c.id === courseId);
  const queryLower = message.toLowerCase();
  const tokens = queryLower
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 3 && !['course', 'help', 'what', 'explain', 'how', 'the', 'and', 'for'].includes(w));

  let bestMod = spec.modules[0];
  let bestScore = -1;
  for (const mod of spec.modules) {
    const haystack = [
      mod.weekLabel,
      mod.title,
      mod.shortTitle,
      mod.summary,
      ...mod.formulas.map((f) => `${f.label} ${f.expression} ${f.note ?? ''}`),
      ...mod.traps.map((t) => `${t.title} ${t.statement}`),
    ]
      .join(' ')
      .toLowerCase();
    let score = 0;
    for (const tok of tokens) {
      if (haystack.includes(tok)) score += 1;
    }
    if (score > bestScore) {
      bestScore = score;
      bestMod = mod;
    }
  }

  const primaryFormula = bestMod.formulas[0];
  const primaryTrap = bestMod.traps[0];

  const proseParts = [
    `**${bestMod.weekLabel} — ${bestMod.title}:** ${bestMod.summary}`,
    primaryFormula
      ? `**Key Rule (${primaryFormula.label}):** \`${primaryFormula.expression}\`${primaryFormula.note ? ` — ${primaryFormula.note}` : ''}`
      : '',
    primaryTrap
      ? `**#1 Exam Trap (${primaryTrap.title}):** ${primaryTrap.explanation}`
      : '',
    `Before looking at the full derivation, which assumption or parameter in **${bestMod.title}** determines the formula you should pick first?`,
  ].filter(Boolean);

  return {
    title: `${catalogEntry?.shortTitle ?? spec.title} Coach (${bestMod.weekLabel})`,
    content: proseParts.join('\n\n'),
    citations: [bestMod.textbookRef],
    actions: [],
    followUps: [
      `Walk me through ${bestMod.shortTitle} step-by-step`,
      primaryTrap ? `Why is "${primaryTrap.title}" a trap?` : `Show a quick ${bestMod.shortTitle} check`,
      `Give me a 3-question Socratic recap on ${bestMod.shortTitle}`,
    ],
  };
}
