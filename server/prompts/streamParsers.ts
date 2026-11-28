import type { TaskSpecCheck, TutorMode, TutorResponse } from '../../src/types/workbench.ts';

/**
 * Normalizes a potentially markdown-decorated header line (e.g. `**TITLE:** foo`, `### CHECKS:`)
 * into a clean uppercase-keyed form while preserving the value payload.
 */
function stripHeaderDecoration(line: string): string {
  return line
    .trim()
    .replace(/^#{1,6}\s*/, '')
    .replace(/^\*\*([A-Za-z]+:)\*\*\s*/, '$1 ')
    .replace(/^\*\*([A-Za-z]+)\*\*:\s*/, '$1: ')
    .replace(/^__([A-Za-z]+:)__\s*/, '$1 ')
    .trim();
}

/**
 * Strips an accidental outer markdown code fence (e.g. ```text ... ``` or ```json ... ```)
 * if the model wraps the entire streamed response despite plain-text instructions.
 */
function stripOuterCodeFence(raw: string): string {
  const trimmed = raw.trim();
  const match = /^```(?:[a-zA-Z0-9_-]+)?\s*\n([\s\S]*?)\n?```$/.exec(trimmed);
  return match ? match[1] : raw;
}

/**
 * Attempts to recover a structured TutorResponse if the model accidentally responded with a JSON object
 * instead of the plain-text header format.
 */
function tryParseAccidentalJsonResponse(
  raw: string,
  mode: TutorMode,
  fallbackSections: string[]
): Partial<TutorResponse> | null {
  const trimmed = raw.trim();
  if (!trimmed.startsWith('{') || !trimmed.endsWith('}')) return null;
  try {
    const parsed = JSON.parse(trimmed) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    if (typeof parsed.explanation !== 'string' && typeof parsed.title !== 'string') return null;
    const verdictRaw = typeof parsed.verdict === 'string' ? parsed.verdict.toLowerCase() : '';
    const verdict =
      verdictRaw === 'pass' || verdictRaw === 'needs-work' || verdictRaw === 'info'
        ? verdictRaw
        : 'info';
    const specCitations = Array.isArray(parsed.specCitations)
      ? parsed.specCitations.filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
      : fallbackSections;
    const hints = Array.isArray(parsed.hints)
      ? parsed.hints.filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
      : [];
    const followUpSuggestions = Array.isArray(parsed.followUpSuggestions)
      ? parsed.followUpSuggestions
          .filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
          .slice(0, 2)
      : undefined;
    const checks = Array.isArray(parsed.checks)
      ? parsed.checks
          .filter(
            (c): c is { label: string; passed: boolean; detail?: string } =>
              Boolean(c && typeof c === 'object' && typeof (c as Record<string, unknown>).label === 'string')
          )
          .map((c) => ({
            label: c.label.trim(),
            passed: Boolean(c.passed),
            ...(typeof c.detail === 'string' && c.detail.trim() ? { detail: c.detail.trim() } : {}),
          }))
      : undefined;

    return {
      mode,
      title: typeof parsed.title === 'string' && parsed.title.trim() ? parsed.title.trim() : undefined,
      explanation: typeof parsed.explanation === 'string' ? parsed.explanation.trim() : '',
      specCitations: specCitations.length > 0 ? specCitations : fallbackSections,
      hints,
      ...(checks && checks.length > 0 ? { checks } : {}),
      ...(followUpSuggestions && followUpSuggestions.length > 0 ? { followUpSuggestions } : {}),
      verdict,
    };
  } catch {
    return null;
  }
}

function pushCheckLine(target: TaskSpecCheck[], text: string): void {
  const checkMatch = text.match(/^(?:[-*•]|\d+\.)?\s*(?:\*\*?)?\[(PASS|FAIL|MISSING)\](?:\*\*?)?\s*(.+)$/i);
  if (!checkMatch) return;
  const passed = checkMatch[1].toUpperCase() === 'PASS';
  const rest = checkMatch[2].trim();
  const splitIdx = rest.search(/\s+[—–-]\s+/);
  if (splitIdx !== -1 && !passed) {
    target.push({
      label: rest.slice(0, splitIdx).trim(),
      passed,
      detail: rest.slice(splitIdx).replace(/^\s+[—–-]\s+/, '').trim(),
    });
  } else {
    target.push({ label: rest, passed });
  }
}

/**
 * Parses the lightweight delimited text format returned by the SSE streaming coach endpoint,
 * including itemized `CHECKS:` (for check-code) and `FOLLOWUPS:` (for ask-quirk).
 * Resilient to LLM formatting drift (markdown bold/heading headers, accidental outer fences,
 * inline section payloads, or accidental JSON payloads).
 */
export function parseStreamedCoachOutput(
  raw: string,
  mode: TutorMode,
  fallbackSections: string[],
  enforcedChecks?: {
    compiledCleanly?: boolean;
    deterministicChecks?: TaskSpecCheck[];
  }
): TutorResponse {
  const unfenced = stripOuterCodeFence(raw);
  const defaultTitle =
    mode === 'explain-error'
      ? 'Beginner Error Breakdown'
      : mode === 'ask-quirk'
        ? 'Rust Quirk Explained'
        : 'Code Review';

  const accidentalJson = tryParseAccidentalJsonResponse(unfenced, mode, fallbackSections);
  if (accidentalJson) {
    const mergedChecks: TaskSpecCheck[] = [];
    const seen = new Set<string>();
    const addCheck = (chk: TaskSpecCheck) => {
      const norm = chk.label.toLowerCase();
      if (!seen.has(norm)) {
        seen.add(norm);
        mergedChecks.push(chk);
      }
    };
    for (const d of enforcedChecks?.deterministicChecks ?? []) addCheck(d);
    for (const p of accidentalJson.checks ?? []) addCheck(p);

    let verdict = accidentalJson.verdict ?? 'info';
    if (mode === 'check-code') {
      const anyFailed =
        enforcedChecks?.compiledCleanly === false || mergedChecks.some((c) => !c.passed);
      if (anyFailed) verdict = 'needs-work';
      else if (verdict === 'info' && mergedChecks.length > 0) verdict = 'pass';
    }
    return {
      mode,
      title: accidentalJson.title || defaultTitle,
      explanation: accidentalJson.explanation || unfenced.trim(),
      specCitations: accidentalJson.specCitations ?? fallbackSections,
      hints: accidentalJson.hints ?? [],
      ...(mergedChecks.length > 0 ? { checks: mergedChecks } : {}),
      ...(accidentalJson.followUpSuggestions
        ? { followUpSuggestions: accidentalJson.followUpSuggestions }
        : {}),
      verdict,
    };
  }

  const lines = unfenced.replace(/\r\n?/g, '\n').split('\n');
  let title = defaultTitle;
  let verdict: 'pass' | 'needs-work' | 'info' = 'info';
  let specCitations: string[] = fallbackSections;
  const bodyLines: string[] = [];
  const hints: string[] = [];
  const parsedChecks: TaskSpecCheck[] = [];
  const followUpSuggestions: string[] = [];
  let section: 'body' | 'checks' | 'hints' | 'followups' = 'body';

  for (const line of lines) {
    const cleaned = stripHeaderDecoration(line);
    if (section === 'body' && /^TITLE:\s*/i.test(cleaned)) {
      const val = cleaned.replace(/^TITLE:\s*/i, '').trim();
      if (val) title = val;
      continue;
    }
    if (section === 'body' && /^VERDICT:\s*/i.test(cleaned)) {
      const val = cleaned.replace(/^VERDICT:\s*/i, '').trim().toLowerCase();
      if (val === 'pass' || val === 'needs-work' || val === 'info') {
        verdict = val;
      }
      continue;
    }
    if (section === 'body' && /^CITATIONS:\s*/i.test(cleaned)) {
      const val = cleaned.replace(/^CITATIONS:\s*/i, '').trim();
      const parsed = val
        .split(/[,|·]/)
        .map((s) => s.trim())
        .filter(Boolean);
      if (parsed.length > 0) specCitations = parsed;
      continue;
    }
    if (/^CHECKS:\s*/i.test(cleaned)) {
      section = 'checks';
      const remainder = cleaned.replace(/^CHECKS:\s*/i, '').trim();
      if (remainder) pushCheckLine(parsedChecks, remainder);
      continue;
    }
    if (/^HINTS:\s*/i.test(cleaned)) {
      section = 'hints';
      const remainder = cleaned.replace(/^HINTS:\s*/i, '').trim();
      const bullet = remainder.replace(/^(?:[-*•]|\d+\.)\s*/, '').trim();
      if (bullet) hints.push(bullet);
      continue;
    }
    if (/^FOLLOWUPS:\s*/i.test(cleaned)) {
      section = 'followups';
      const remainder = cleaned.replace(/^FOLLOWUPS:\s*/i, '').trim();
      const bullet = remainder.replace(/^(?:[-*•]|\d+\.)\s*/, '').trim();
      if (bullet && followUpSuggestions.length < 2) followUpSuggestions.push(bullet);
      continue;
    }

    const trimmed = line.trim();
    if (section === 'checks') {
      pushCheckLine(parsedChecks, trimmed);
    } else if (section === 'hints') {
      const bullet = trimmed.replace(/^(?:[-*•]|\d+\.)\s*/, '').trim();
      if (bullet) hints.push(bullet);
    } else if (section === 'followups') {
      const bullet = trimmed.replace(/^(?:[-*•]|\d+\.)\s*/, '').trim();
      if (bullet && followUpSuggestions.length < 2) {
        followUpSuggestions.push(bullet);
      }
    } else {
      bodyLines.push(line);
    }
  }

  // Merge deterministic checks with AI requirement checks and enforce honest verdicts
  const mergedChecks: TaskSpecCheck[] = [];
  const seenLabels = new Set<string>();
  const pushCheck = (chk: TaskSpecCheck) => {
    const norm = chk.label.toLowerCase();
    if (!seenLabels.has(norm)) {
      seenLabels.add(norm);
      mergedChecks.push(chk);
    }
  };
  for (const d of enforcedChecks?.deterministicChecks ?? []) pushCheck(d);
  for (const p of parsedChecks) pushCheck(p);

  if (mode === 'check-code') {
    const anyFailed =
      enforcedChecks?.compiledCleanly === false || mergedChecks.some((c) => !c.passed);
    if (anyFailed) {
      verdict = 'needs-work';
    } else if (verdict === 'info' && mergedChecks.length > 0) {
      verdict = 'pass';
    }
  }

  return {
    mode,
    title,
    explanation: bodyLines.join('\n').trim() || unfenced.trim(),
    specCitations,
    hints,
    ...(mergedChecks.length > 0 ? { checks: mergedChecks } : {}),
    ...(followUpSuggestions.length > 0 ? { followUpSuggestions } : {}),
    verdict,
  };
}
