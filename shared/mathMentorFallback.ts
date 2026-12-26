/**
 * Shared 4-Course Deterministic Math Mentor Fallback (`/shared/mathMentorFallback.ts`).
 *
 * Single source of truth used by both server (`mentorCourseHelper.ts`) and client
 * (`src/utils/mentor/mathMentorFallback.ts`) across all 4 active math courses:
 * `probability`, `signals-systems`, `linear-algebra`, and `ieee754`.
 */
import { COURSE_CATALOG } from '../src/data/courseSummaryCatalog.ts';
import { getMathCourseSpec } from '../src/data/courses/mathCourses.ts';
import type { MathCourseId, MathModuleSpec } from '../src/types/course.ts';

export interface SharedMathMentorFallback {
  readonly courseId: MathCourseId;
  readonly courseLabel: string;
  readonly module: MathModuleSpec;
  readonly title: string;
  readonly content: string;
  readonly citations: string[];
  readonly actions: [];
  readonly followUps: string[];
}

const COURSE_MENTOR_KEYWORDS: Record<MathCourseId, RegExp> = {
  'signals-systems': /\b(laplace|z-transform|nyquist|bode|convolution|dtft|dft|fft|fourier|bibo|roc)\b/i,
  'linear-algebra': /\b(vmls|least squares|normal equations|tikhonov|pareto|kkt|least norm|leslie|sird|dirichlet|toeplitz|jacobian)\b/i,
  'engineering-math': /\b(ma2072|kreyszig|rref|obe|cramer|rank-nullity|rhkd|gram-schmidt|eigenvalue|eigenvector|diagonaliz|gradient|divergence|curl|jacobian|green'?s theorem|stokes|gauss divergence|conservative field)\b/i,
  ieee754: /\b(ieee\s*754|binary32|binary64|subnormal|denormal|significand|ulp|ties-to-even|quiet nan|signaling nan)\b/i,
  probability: /\b(bayes|binomial|poisson|erlang|gaussian|lmmse|markov|clt|tower property)\b/i,
  microprocessor: /\b(el3012|esp32|atmega328|ddrc|portc|pinc|gpio|bjt|flyback|h-bridge|prescaler|uart|8n1|spi|i2c|bilinear|freertos|vtaskdelayuntil|mutex|hyperperiod)\b/i,
  'german-reading': /\b(german|ger-101|cognate|krankenhaus|nominative|accusative|dative|genitive|umlaut|preposition|vor|seit|beim|also sprach|v2 word order)\b/i,
};

export function inferMathMentorCourseId(userMessage: string): MathCourseId | null {
  const tagMatch = userMessage.match(/\[Course:\s*([^\]]+)\]/i);
  if (tagMatch) {
    const tag = tagMatch[1].trim().toLowerCase();
    for (const course of COURSE_CATALOG) {
      if (course.labMode !== 'math') continue;
      if (
        tag.includes(course.id.toLowerCase()) ||
        tag.includes(course.shortTitle.toLowerCase()) ||
        tag.includes(course.title.toLowerCase()) ||
        tag.includes(course.courseCode.toLowerCase())
      ) {
        return course.id as MathCourseId;
      }
    }
  }

  for (const course of COURSE_CATALOG) {
    if (course.labMode !== 'math') continue;
    const id = course.id as MathCourseId;
    if (COURSE_MENTOR_KEYWORDS[id].test(userMessage)) return id;
  }
  return null;
}

export function pickBestMathModuleForQuery(
  modules: readonly MathModuleSpec[],
  message: string
): MathModuleSpec {
  const modMatch = message.match(/\b(?:Module|M)\s*(\d+)\b/i);
  if (modMatch) {
    const num = Number(modMatch[1]);
    const exact = modules.find((m) => m.number === num);
    if (exact) return exact;
  }

  const tokens = message
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(
      (w) =>
        w.length >= 3 &&
        !['course', 'help', 'what', 'explain', 'how', 'the', 'and', 'for'].includes(w)
    );

  let bestMod = modules[0];
  let bestScore = -1;
  for (const mod of modules) {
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
  return bestMod;
}

export function buildDeterministicMathMentorFallback(
  courseId: MathCourseId,
  message: string
): SharedMathMentorFallback {
  const spec = getMathCourseSpec(courseId);
  const catalogEntry = COURSE_CATALOG.find((c) => c.id === courseId);
  const bestMod = pickBestMathModuleForQuery(spec.modules, message);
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
    courseId,
    courseLabel: `${spec.title} (${spec.courseCode})`,
    module: bestMod,
    title: `${catalogEntry?.shortTitle ?? spec.title} Coach (${bestMod.weekLabel})`,
    content: proseParts.join('\n\n'),
    citations: [bestMod.textbookRef],
    actions: [],
    followUps: [
      `Walk me through ${bestMod.shortTitle} step-by-step`,
      primaryTrap
        ? `Why is "${primaryTrap.title}" a trap?`
        : `Show a quick ${bestMod.shortTitle} check`,
      `Give me a 3-question Socratic recap on ${bestMod.shortTitle}`,
    ],
  };
}
