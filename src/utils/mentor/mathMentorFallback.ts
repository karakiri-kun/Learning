import { PROBABILITY_MODULES } from '../../data/courses/probability/index.ts';
import { SIGNALS_MODULES } from '../../data/courses/signals/index.ts';
import type { MathModuleSpec } from '../../types/course.ts';
import type { ParsedMentorResponse } from './mentorSnapshot.ts';

function pickBestMathModule(
  modules: readonly MathModuleSpec[],
  rawMessage: string
): MathModuleSpec {
  const modMatch = rawMessage.match(/Module\s+(\d+)/i);
  if (modMatch) {
    const num = Number(modMatch[1]);
    const exact = modules.find((m) => m.number === num);
    if (exact) return exact;
  }

  const lower = rawMessage.toLowerCase();
  let bestMod = modules[0];
  let bestScore = 0;
  for (const mod of modules) {
    let score = 0;
    const hay = `${mod.title} ${mod.shortTitle} ${mod.summary} ${mod.formulas.map((f) => f.label).join(' ')}`.toLowerCase();
    for (const token of lower.split(/[^a-z0-9]+/)) {
      if (token.length >= 4 && hay.includes(token)) score += 1;
    }
    if (score > bestScore) {
      bestScore = score;
      bestMod = mod;
    }
  }
  return bestMod;
}

/**
 * Course-aware deterministic offline fallback for Probability & Signals & Systems.
 * Returns null for Rust / IEEE-754 prompts so the Rust fallback handles them.
 */
export function buildMathCourseMentorFallback(userMessage: string): ParsedMentorResponse | null {
  const isProb =
    /\[Course:\s*Probability/i.test(userMessage) ||
    /\b(bayes|binomial|poisson|erlang|gaussian|lmmse|markov|clt|tower property)\b/i.test(userMessage);
  const isSignals =
    /\[Course:\s*Signals/i.test(userMessage) ||
    /\b(laplace|z-transform|nyquist|bode|convolution|dtft|dft|fft|fourier|bibo|roc)\b/i.test(userMessage);

  if (!isProb && !isSignals) return null;

  const isSignalsCourse = /\[Course:\s*Signals/i.test(userMessage) || (!/\[Course:\s*Probability/i.test(userMessage) && isSignals);
  const modules = isSignalsCourse ? SIGNALS_MODULES : PROBABILITY_MODULES;
  const courseLabel = isSignalsCourse ? 'Signals & Systems (EE-SNS)' : 'Probability & Stochastics (ENCE605020)';
  const mod = pickBestMathModule(modules, userMessage);

  const topFormulas = mod.formulas
    .slice(0, 2)
    .map((f) => `- **${f.label}:** \`${f.expression}\`${f.condition ? ` (${f.condition})` : ''}`)
    .join('\n');

  const topTrap = mod.traps[0];
  const trapLine = topTrap
    ? `\n\n**#1 Exam Trap (${topTrap.title}):** ${topTrap.examRule}`
    : '';

  const content = [
    `**Offline Course Reference · ${courseLabel} — M${mod.number}: ${mod.title}**`,
    '',
    mod.summary,
    '',
    '**Key Formulas to Check First:**',
    topFormulas,
    trapLine,
    '',
    '_Tip: Connect a free local Ollama / LM Studio model in **Preferences → Local AI** for live interactive Socratic dialogue at $0._',
  ].join('\n');

  return {
    title: `M${mod.number} · ${mod.shortTitle} (Offline Guide)`,
    content,
    specCitations: [`${courseLabel} · M${mod.number} (${mod.weekLabel})`],
    actions: [],
    followUpPrompts: [
      `Walk me through the #1 exam trap in M${mod.number} (${mod.shortTitle})`,
      `Give me a 20-second plain-English intuition check for ${mod.formulas[0]?.label ?? mod.shortTitle}`,
    ],
    fallback: true,
  };
}
