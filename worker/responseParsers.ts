export type TutorStreamMode = 'explain-error' | 'check-code' | 'ask-quirk';

export const ALLOWED_TUTOR_MODES = new Set<TutorStreamMode>([
  'explain-error',
  'check-code',
  'ask-quirk',
]);

export function parseMentorResponse(rawText: string): Record<string, unknown> {
  const normalized = rawText.replace(/\r\n/g, '\n').trim();
  let title = 'Mastery Guidance';
  let body = normalized;

  const titleMatch = body.match(/^\s*TITLE:\s*([^\n]+)\n?/i);
  if (titleMatch) {
    title = titleMatch[1].trim().slice(0, 90) || title;
    body = body.slice(titleMatch[0].length);
  }

  const extractSection = (marker: string): string => {
    const regex = new RegExp(
      `---${marker}---\\s*([\\s\\S]*?)(?=---(?:CITATIONS|ACTIONS|FOLLOWUPS)---|$)`,
      'i'
    );
    const match = body.match(regex);
    return match ? match[1].trim() : '';
  };

  const citationsRaw = extractSection('CITATIONS');
  const followupsRaw = extractSection('FOLLOWUPS');
  const prose = body.replace(/---(?:CITATIONS|ACTIONS|FOLLOWUPS)---[\s\S]*$/i, '').trim();

  const specCitations = citationsRaw
    ? citationsRaw
        .split(/[\n,]+/)
        .map((c) => c.replace(/^[-*•\s]+/, '').trim())
        .filter((c) => c.length >= 2 && c.length <= 24)
        .slice(0, 4)
    : [];

  const followUpPrompts = followupsRaw
    ? followupsRaw
        .split('\n')
        .map((line) => line.replace(/^[-*•\d.)\s]+/, '').trim())
        .filter((line) => line.length >= 4 && line.length <= 120)
        .slice(0, 3)
    : [];

  return {
    title,
    content: prose || 'Keep going—review the key concept and try the next step.',
    specCitations,
    actions: [],
    followUpPrompts,
    fallback: false,
  };
}

export function parseTutorResponse(
  mode: TutorStreamMode,
  rawText: string
): Record<string, unknown> {
  const normalized = rawText.replace(/\r\n/g, '\n').trim();
  let title =
    mode === 'explain-error'
      ? 'Error Breakdown'
      : mode === 'check-code'
        ? 'Code Review'
        : 'Rust Reference Q&A';
  let verdict: 'pass' | 'needs-work' | 'info' = mode === 'check-code' ? 'needs-work' : 'info';
  const specCitations: string[] = [];
  const hints: string[] = [];
  const followUpSuggestions: string[] = [];

  const titleMatch = normalized.match(/^TITLE:\s*([^\n]+)/im);
  if (titleMatch) title = titleMatch[1].trim().slice(0, 90) || title;

  const verdictMatch = normalized.match(/^VERDICT:\s*(pass|needs-work|info)/im);
  if (verdictMatch && mode === 'check-code') {
    verdict = verdictMatch[1].toLowerCase() === 'pass' ? 'pass' : 'needs-work';
  }

  const citeMatch = normalized.match(/^CITATIONS:\s*([^\n]+)/im);
  if (citeMatch) {
    for (const part of citeMatch[1].split(',')) {
      const clean = part.trim().slice(0, 24);
      if (clean.length >= 2 && specCitations.length < 4) specCitations.push(clean);
    }
  }

  const hintsMatch = normalized.match(/^HINTS:\s*\n([\s\S]*?)(?=^FOLLOWUPS:|$)/im);
  if (hintsMatch) {
    for (const line of hintsMatch[1].split('\n')) {
      const clean = line.replace(/^[-*•\d.)\s]+/, '').trim();
      if (clean.length >= 4 && hints.length < 4) hints.push(clean);
    }
  }

  const followMatch = normalized.match(/^FOLLOWUPS:\s*\n([\s\S]*)$/im);
  if (followMatch) {
    for (const line of followMatch[1].split('\n')) {
      const clean = line.replace(/^[-*•\d.)\s]+/, '').trim();
      if (clean.length >= 4 && followUpSuggestions.length < 3) followUpSuggestions.push(clean);
    }
  }

  const explanation = normalized
    .replace(/^TITLE:[^\n]*\n?/im, '')
    .replace(/^VERDICT:[^\n]*\n?/im, '')
    .replace(/^CITATIONS:[^\n]*\n?/im, '')
    .replace(/^HINTS:[\s\S]*$/im, '')
    .replace(/^FOLLOWUPS:[\s\S]*$/im, '')
    .trim();

  return {
    mode,
    title,
    explanation: explanation || normalized || 'Review the highlighted rule and re-run rustc.',
    specCitations,
    hints,
    ...(followUpSuggestions.length > 0 ? { followUpSuggestions } : {}),
    verdict,
    compilerVerified: false,
    fallback: false,
  };
}
