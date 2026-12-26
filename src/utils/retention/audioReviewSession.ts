import type { CourseId } from '../../types/course.ts';
import type { FsrsRating } from '../../types/fsrs.ts';

export const THINK_PAUSE_OPTIONS = [3, 5, 8] as const;

export type ThinkPauseSeconds = (typeof THINK_PAUSE_OPTIONS)[number];

export type AudioReviewPhase =
  | 'idle'
  | 'speaking-prompt'
  | 'thinking-pause'
  | 'speaking-answer'
  | 'awaiting-rating'
  | 'done';

export interface SpeechCardInput {
  courseId: CourseId;
  title: string;
  subtitle?: string;
  answer?: string;
  takeaway?: string;
  statusLabel?: string;
}

export interface FormattedSpeechCard {
  promptSpeech: string;
  answerSpeech: string;
  locale: 'de-DE' | 'en-US';
}

const LATEX_SYMBOLS: ReadonlyArray<readonly [RegExp, string]> = [
  [/\\(?:times|cdot)\b/g, ' times '],
  [/\\pm\b/g, ' plus or minus '],
  [/\\approx\b/g, ' approximately '],
  [/\\(?:le|leq)\b/g, ' less than or equal to '],
  [/\\(?:ge|geq)\b/g, ' greater than or equal to '],
  [/\\(?:ne|neq)\b/g, ' not equal to '],
  [/\\infty\b/g, ' infinity '],
  [/\\(?:to|rightarrow)\b/g, ' approaches '],
  [/\\sum\b/g, ' sum '],
  [/\\int\b/g, ' integral '],
  [/\\pi\b/g, ' pi '],
  [/\\theta\b/g, ' theta '],
  [/\\lambda\b/g, ' lambda '],
  [/\\sigma\b/g, ' sigma '],
  [/\\mu\b/g, ' mu '],
  [/\\omega\b/g, ' omega '],
  [/\\alpha\b/g, ' alpha '],
  [/\\beta\b/g, ' beta '],
  [/\\Delta\b/g, ' delta '],
  [/\\left\b|\\right\b/g, ' '],
];

/**
 * Resolves the Web Speech API BCP-47 locale for a course.
 * Returns `'de-DE'` for `'german-reading'` and `'en-US'` for all STEM/Rust courses.
 */
export function resolveSpeechLocale(courseId: CourseId): 'de-DE' | 'en-US' {
  return courseId === 'german-reading' ? 'de-DE' : 'en-US';
}

/**
 * Cleans LaTeX delimiters/commands and raw Markdown into natural spoken text
 * so Web Speech API never reads "backslash frac" or raw markdown punctuation.
 */
export function cleanTextForSpeech(raw: string): string {
  if (!raw) return '';
  let text = raw;

  // Strip fenced code block markers while keeping readable inner text
  text = text.replace(/```[a-zA-Z0-9_-]*\n?([\s\S]*?)```/g, ' $1 ');

  // Strip LaTeX math delimiters ($$...$$, $...$, \(...\), \[...\])
  text = text
    .replace(/\$\$([\s\S]*?)\$\$/g, ' $1 ')
    .replace(/\$([^$]+)\$/g, ' $1 ')
    .replace(/\\\(([\s\S]*?)\\\)/g, ' $1 ')
    .replace(/\\\[([\s\S]*?)\\\]/g, ' $1 ');

  // Convert \frac{a}{b}, \dfrac{a}{b}, \tfrac{a}{b} (iterate for nested fractions)
  for (let i = 0; i < 3; i += 1) {
    const next = text.replace(/\\(?:d|t)?frac\{([^{}]+)\}\{([^{}]+)\}/g, '$1 over $2');
    if (next === text) break;
    text = next;
  }

  // Convert \sqrt[n]{x} and \sqrt{x}
  text = text
    .replace(/\\sqrt\[([^\]]+)\]\{([^{}]+)\}/g, 'root $1 of $2')
    .replace(/\\sqrt\{([^{}]+)\}/g, 'square root of $1');

  // Unwrap \text{...}, \mathrm{...}, \mathbf{...}, \mathbb{...}, \operatorname{...}
  text = text.replace(/\\(?:text|mathrm|mathbf|mathbb|mathit|operatorname)\{([^{}]+)\}/g, '$1');

  // Convert exponents (^2 -> squared, ^3 -> cubed, ^{n} / ^n -> to the power of n)
  text = text
    .replace(/\^\{2\}|\^2(?![0-9])/g, ' squared')
    .replace(/\^\{3\}|\^3(?![0-9])/g, ' cubed')
    .replace(/\^\{([^{}]+)\}/g, ' to the power of $1')
    .replace(/\^([a-zA-Z0-9]+)/g, ' to the power of $1');

  // Convert common LaTeX operators and Greek letters
  for (const [pattern, replacement] of LATEX_SYMBOLS) {
    text = text.replace(pattern, replacement);
  }

  // Strip any remaining unknown backslash commands (\cmd -> cmd) and stray braces
  text = text.replace(/\\([a-zA-Z]+)/g, ' $1 ').replace(/[{}]/g, ' ');

  // Strip raw Markdown formatting
  text = text
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/(\*\*|__)(.*?)\1/g, '$2')
    .replace(/(\*|_)(.*?)\1/g, '$2')
    .replace(/~~(.*?)~~/g, '$1')
    .replace(/^\s{0,3}#{1,6}\s+/gm, '')
    .replace(/^\s*>\s?/gm, '')
    .replace(/^\s*[-*+]\s+/gm, '');

  return text.replace(/\s+/g, ' ').trim();
}

/**
 * Formats an FSRS review card into natural spoken prompt & answer strings
 * plus the appropriate Web Speech API locale.
 */
export function formatCardForSpeech(card: SpeechCardInput): FormattedSpeechCard {
  const locale = resolveSpeechLocale(card.courseId);
  const promptSpeech = cleanTextForSpeech(card.title);
  const rawAnswer = card.answer ?? card.takeaway ?? card.subtitle ?? card.statusLabel ?? '';
  const answerSpeech =
    cleanTextForSpeech(rawAnswer) ||
    (locale === 'de-DE' ? 'Bewerte jetzt deine Erinnerung.' : 'Rate your recall now.');

  return {
    promptSpeech,
    answerSpeech,
    locale,
  };
}

const VOICE_RATING_PATTERNS: ReadonlyArray<readonly [FsrsRating, RegExp]> = [
  [1, /\b(?:again|forgot|repeat|ulang|lupa|one|1)\b/],
  [2, /\b(?:hard|difficult|struggled|sulit|susah|two|2)\b/],
  [3, /\b(?:good|got it|next|recalled|baik|ingat|three|3)\b/],
  [4, /\b(?:easy|instant|mudah|cepat|four|4)\b/],
];

/**
 * Maps a Web Speech Recognition transcript to an FSRS-6 rating (1-4),
 * or returns `null` when the transcript does not match a known command.
 */
export function parseVoiceRatingCommand(transcript: string): FsrsRating | null {
  const normalized = transcript
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!normalized) return null;

  for (const [rating, pattern] of VOICE_RATING_PATTERNS) {
    if (pattern.test(normalized)) {
      return rating;
    }
  }
  return null;
}
