/**
 * Shared Anti-Guessing Choice Normalizer for procedural Cram / Drill problems.
 *
 * 1. Strips self-incriminating ("confessional") parentheticals and dash-tails
 *    like `(forgot the square root)`, `(ignoring λ)`, `(= 25 + 25)`, or
 *    `— shifted the opposite direction` from distractor labels so learners
 *    cannot guess the right answer by spotting mistake descriptions.
 * 2. Deduplicates colliding choice labels (always preserving the correct option).
 * 3. Optionally backfills missing numeric distractors up to 4 unique choices
 *    while matching decimal precision and unit suffixes.
 */

import type { GeneratedChoiceOption, SeededRng } from './types.ts';

export interface RawChoiceOption {
  readonly label: string;
  readonly isCorrect: boolean;
  readonly diagnosticBug?: string;
}

/**
 * Matches confessional or formula-leaking clauses inside a choice label.
 * Exported so Doctor Check [12] enforces the exact same rule across all courses.
 */
export const CONFESSIONAL_LABEL_RE =
  /\s*(?:\(\s*(?:=|forgot\b|forgetting\b|ignor(?:e|ed|ing)\b|dropp(?:ed|ing)\b|flipp(?:ed|ing)\b|omitt(?:ed|ing)\b|skipp(?:ed|ing)\b|miss(?:ed|ing)\b|wrong\b|swapp(?:ed|ing)\b|invert(?:ed|ing)\b|arithmetic\s+slip\b|sign\s+slip\b|sign\s+error\b|off\s+by\b|without\s+(?:the\s+)?(?:sqrt|square|divid|bias|hidden|subtract|penalty|regularization)|no\s+(?:sqrt|square\s+root|penalty|regularization|bias|divide))[^)]*\)|[—–]\s*(?:shifted\s+the\s+opposite|forgot\b|ignor(?:e|ed|ing)\b|wrong\b|swapp(?:ed|ing)\b|invert(?:ed|ing)\b|dropp(?:ed|ing)\b|omitt(?:ed|ing)\b)[^]*$)/gi;

/**
 * Scrubs confessional/formula-leaking tails from a choice label while leaving
 * legitimate domain suffixes like `(0x24)`, `(BIBO stable)`, or `(qNaN)` intact.
 */
export function sanitizeChoiceLabel(label: string): string {
  const trimmed = label.trim();
  const scrubbed = trimmed.replace(CONFESSIONAL_LABEL_RE, '').replace(/\s{2,}/g, ' ').trim();
  return scrubbed.length > 0 ? scrubbed : trimmed;
}

/**
 * Formats a fallback numeric distractor matching the prefix, decimal places, and
 * unit suffix of the canonical label (e.g. `12.50 V` -> `18.75 V`, `x̂ = 2` -> `x̂ = 3`).
 */
function formatMatchingNumericLabel(canonicalLabel: string, value: number): string {
  const match = canonicalLabel.trim().match(/^([^-\d]*)(-?\d+(?:\.\d+)?)(.*)$/);
  if (!match) return `${value}`;
  const [, prefix, numPart, suffix] = match;
  const dotIdx = numPart.indexOf('.');
  const decimals = dotIdx >= 0 ? numPart.length - dotIdx - 1 : 0;
  const formatted = decimals > 0 ? value.toFixed(decimals) : `${Math.round(value)}`;
  return `${prefix}${formatted}${suffix}`;
}

export interface NormalizeChoicesOptions {
  /** When true and a numeric canonical value is known, backfill collisions up to 4 choices. */
  readonly padToFour?: boolean;
  readonly expectedNumeric?: number;
}

/**
 * Sanitizes, deduplicates, optionally backfills to 4 unique choices, and
 * deterministically shuffles options into `'a'..'d'`.
 */
export function buildNormalizedChoices(
  rng: SeededRng,
  rawOptions: readonly RawChoiceOption[],
  options: NormalizeChoicesOptions = {}
): { choices: readonly GeneratedChoiceOption[]; correctChoiceId: 'a' | 'b' | 'c' | 'd' } {
  const sanitized = rawOptions.map((opt) => ({
    ...opt,
    label: sanitizeChoiceLabel(opt.label),
  }));

  // Keep the correct option first when deduplicating so a colliding distractor never hides it.
  const correctOpt = sanitized.find((o) => o.isCorrect);
  const seen = new Set<string>();
  const deduped: RawChoiceOption[] = [];

  if (correctOpt) {
    seen.add(correctOpt.label.toLowerCase());
    deduped.push(correctOpt);
  }
  for (const opt of sanitized) {
    if (opt === correctOpt) continue;
    const key = opt.label.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      deduped.push(opt);
    }
  }

  // Backfill if deduplication dropped choices or caller requested 4 unique choices.
  const targetCount = options.padToFour ? 4 : Math.min(4, rawOptions.length);
  const parsedLead = correctOpt?.label.trim().match(/^[^-\d]*(-?\d+(?:\.\d+)?)/);
  const inferredNumeric =
    typeof options.expectedNumeric === 'number' && Number.isFinite(options.expectedNumeric)
      ? options.expectedNumeric
      : parsedLead
        ? Number(parsedLead[1])
        : undefined;

  if (
    deduped.length < targetCount &&
    correctOpt &&
    typeof inferredNumeric === 'number' &&
    Number.isFinite(inferredNumeric)
  ) {
    const base = inferredNumeric;
    const step = Math.abs(base) >= 10 ? Math.max(1, Math.round(Math.abs(base) * 0.25)) : Math.max(0.25, Math.abs(base) * 0.25);
    const candidates = [
      base + step,
      base - step,
      base + step * 2,
      base * 1.5,
      base * 0.5,
      base + 1,
      base + 2,
    ];
    for (const cand of candidates) {
      if (deduped.length >= targetCount) break;
      if (base > 0 && cand <= 0) continue;
      const label = formatMatchingNumericLabel(correctOpt.label, cand);
      const key = label.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        deduped.push({
          label,
          isCorrect: false,
          diagnosticBug: 'Recheck the formula substitution and units carefully.',
        });
      }
    }
  }

  const copy = [...deduped];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng.next() * (i + 1));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }

  const letters = ['a', 'b', 'c', 'd'] as const;
  let correctChoiceId: 'a' | 'b' | 'c' | 'd' = 'a';
  const choices: GeneratedChoiceOption[] = copy.slice(0, 4).map((opt, idx) => {
    const id = letters[idx];
    if (opt.isCorrect) correctChoiceId = id;
    return {
      id,
      label: opt.label,
      diagnosticBug: opt.diagnosticBug,
    };
  });

  return { choices, correctChoiceId };
}
