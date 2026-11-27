import type { TaskSpecCheck, TutorMode, TutorResponse } from '../../src/types/workbench.ts';

/**
 * Parses the lightweight delimited text format returned by the SSE streaming coach endpoint,
 * including itemized `CHECKS:` (for check-code) and `FOLLOWUPS:` (for ask-quirk).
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
  const lines = raw.replace(/\r\n?/g, '\n').split('\n');
  let title =
    mode === 'explain-error'
      ? 'Beginner Error Breakdown'
      : mode === 'ask-quirk'
        ? 'Rust Quirk Explained'
        : 'Code Review';
  let verdict: 'pass' | 'needs-work' | 'info' = 'info';
  let specCitations: string[] = fallbackSections;
  const bodyLines: string[] = [];
  const hints: string[] = [];
  const parsedChecks: TaskSpecCheck[] = [];
  const followUpSuggestions: string[] = [];
  let section: 'body' | 'checks' | 'hints' | 'followups' = 'body';

  for (const line of lines) {
    const trimmed = line.trim();
    if (section === 'body' && /^TITLE:\s*/i.test(trimmed)) {
      const val = trimmed.replace(/^TITLE:\s*/i, '').trim();
      if (val) title = val;
      continue;
    }
    if (section === 'body' && /^VERDICT:\s*/i.test(trimmed)) {
      const val = trimmed.replace(/^VERDICT:\s*/i, '').trim().toLowerCase();
      if (val === 'pass' || val === 'needs-work' || val === 'info') {
        verdict = val;
      }
      continue;
    }
    if (section === 'body' && /^CITATIONS:\s*/i.test(trimmed)) {
      const val = trimmed.replace(/^CITATIONS:\s*/i, '').trim();
      const parsed = val
        .split(/[,|·]/)
        .map((s) => s.trim())
        .filter(Boolean);
      if (parsed.length > 0) specCitations = parsed;
      continue;
    }
    if (/^CHECKS:\s*$/i.test(trimmed)) {
      section = 'checks';
      continue;
    }
    if (/^HINTS:\s*$/i.test(trimmed)) {
      section = 'hints';
      continue;
    }
    if (/^FOLLOWUPS:\s*$/i.test(trimmed)) {
      section = 'followups';
      continue;
    }

    if (section === 'checks') {
      const checkMatch = trimmed.match(/^(?:[-*•]|\d+\.)?\s*\[(PASS|FAIL|MISSING)\]\s*(.+)$/i);
      if (checkMatch) {
        const passed = checkMatch[1].toUpperCase() === 'PASS';
        const rest = checkMatch[2].trim();
        const splitIdx = rest.search(/\s+[—–-]\s+/);
        if (splitIdx !== -1 && !passed) {
          parsedChecks.push({
            label: rest.slice(0, splitIdx).trim(),
            passed,
            detail: rest.slice(splitIdx).replace(/^\s+[—–-]\s+/, '').trim(),
          });
        } else {
          parsedChecks.push({ label: rest, passed });
        }
      }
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
    explanation: bodyLines.join('\n').trim() || raw.trim(),
    specCitations,
    hints,
    ...(mergedChecks.length > 0 ? { checks: mergedChecks } : {}),
    ...(followUpSuggestions.length > 0 ? { followUpSuggestions } : {}),
    verdict,
  };
}
