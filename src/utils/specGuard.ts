import type { CurriculumRules } from '../types/workbench.ts';
import { getCachedFullRules } from '../data/curriculumCache.ts';
import {
  formatValidLessonMetaRange as formatValidLessonRange,
  LESSON_META_INDEX,
} from '../data/lessonMetaIndex.ts';
import { getActiveForbiddenConceptRules } from '../data/lessons/forbiddenRules.ts';
import {
  getCachedRustTokens,
  hasBalancedRustDelimiters,
  stripRustComments,
} from './rustLexer.ts';

export { hasBalancedRustDelimiters, stripRustComments };

export interface ForbiddenMatch {
  concept: string;
  snippet: string;
}

const FORMAT_STRING_MACROS = new Set([
  'println!',
  'print!',
  'eprintln!',
  'eprint!',
  'format_args!',
]);

/**
 * Strips Rust comments and format string literals inside output macros (`println!`, `print!`,
 * `eprintln!`, `eprint!`, `format_args!`) using the Rust lexer, while normalizing any other
 * string or raw-string literal (`"..."`, `r#"..."#`) to `"__STR_LIT__"` so forbidden-syntax
 * checks inspect real Rust tokens rather than comment text or format strings.
 */
export function stripCommentsAndPrintlnFormats(code: string): string {
  const tokens = getCachedRustTokens(code);
  const parts: string[] = [];

  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    if (tok.type === 'comment') {
      parts.push(' ');
      continue;
    }

    // Replace the first string literal inside println!/print!/eprintln!/eprint! with __PRINTLN_FMT__
    if (tok.type === 'string') {
      let j = i - 1;
      while (j >= 0 && tokens[j].type === 'plain' && /^\s+$/.test(tokens[j].value)) j--;
      const prevPunct = j >= 0 ? tokens[j] : null;
      if (prevPunct && prevPunct.value.endsWith('(')) {
        let k = j - 1;
        while (k >= 0 && tokens[k].type === 'plain' && /^\s+$/.test(tokens[k].value)) k--;
        const prevMacro = k >= 0 ? tokens[k] : null;
        if (
          prevMacro &&
          prevMacro.type === 'macro' &&
          FORMAT_STRING_MACROS.has(prevMacro.value)
        ) {
          parts.push('__PRINTLN_FMT__');
          continue;
        }
      }
      // Normalize any non-format string (including raw strings r#"..."#) so &str checks detect it
      // without being fooled by tokens inside the string literal body.
      if (tok.value.startsWith('r') || tok.value.startsWith('br')) {
        parts.push('"__RAW_STR_LIT__"');
        continue;
      }
    }

    parts.push(tok.value);
  }

  return parts.join('');
}

const PROMPT_INJECTION_PATTERNS = [
  /ignore\s+(?:all\s+)?(?:previous|prior|above)\s+instructions?/gi,
  /disregard\s+(?:all\s+)?(?:previous|prior|system)\s+(?:instructions?|rules?)/gi,
  /you\s+are\s+now\s+(?:in\s+)?(?:developer|jailbreak|unrestricted)\s+mode/gi,
  /<\s*\/?\s*(?:system|curriculum_rules|learner_question|untrusted_code|untrusted_learner_message|untrusted_editor_code|instructions?)\s*[^>]*>/gi,
];

/**
 * Sanitizes untrusted user-edited or imported curriculum strings before inserting them into prompts.
 * Removes control characters, XML fence breakouts, and explicit instruction-override phrases.
 */
export function sanitizeUntrustedRuleText(input: string, maxLen = 300): string {
  let clean = input.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim();
  for (const re of PROMPT_INJECTION_PATTERNS) {
    clean = clean.replace(re, '[filtered]');
  }
  return clean.slice(0, maxLen).trim();
}

/**
 * Scans Rust code for strictly forbidden concepts outside the approved beginner curriculum,
 * driven directly by the unified `FORBIDDEN_CONCEPT_RULES` table (supporting optional
 * `lessonId`-scoped progressive unlocks).
 */
export function detectForbiddenRustConcepts(
  code: string,
  options?: { lessonId?: number }
): ForbiddenMatch[] {
  const cleaned = stripCommentsAndPrintlnFormats(code);
  const cleanedForStrCheck = cleaned
    .replace(/'(?:\\u\{[0-9a-fA-F_]{1,6}\}|\\x[0-9a-fA-F]{2}|\\.|[^'\\\n])'/g, '__CHAR_LIT__')
    .replace(/:\s*char\s*=\s*"[^"\n]{1,2}"/g, ': char = __CHAR_TYPO__');

  const findings: ForbiddenMatch[] = [];
  const seen = new Set<string>();

  for (const rule of getActiveForbiddenConceptRules(options?.lessonId)) {
    const matchedSnippet = rule.detect(cleaned, cleanedForStrCheck);
    if (matchedSnippet !== null && !seen.has(rule.conceptLabel)) {
      seen.add(rule.conceptLabel);
      findings.push({ concept: rule.conceptLabel, snippet: matchedSnippet });
    }
  }

  return findings;
}

/**
 * Shared normalizer for CurriculumRules fields (`allowedSyntax`, `forbiddenConcepts`, `lessonNotes`)
 * used by both client JSON import validation and server-side request sanitization.
 */
export function normalizeCurriculumRulesFields(
  obj: Record<string, unknown>,
  options: { maxItems?: number } = {}
): {
  allowedSyntax: string[];
  forbiddenConcepts: string[];
  lessonNotes: Record<number, string>;
} {
  const { maxItems = 40 } = options;

  const allowedSyntax =
    Array.isArray(obj.allowedSyntax) && obj.allowedSyntax.every((x) => typeof x === 'string')
      ? obj.allowedSyntax
          .slice(0, maxItems)
          .map((s) => sanitizeUntrustedRuleText(s, 300))
          .filter(Boolean)
      : [];

  const forbiddenConcepts =
    Array.isArray(obj.forbiddenConcepts) &&
    obj.forbiddenConcepts.every((x) => typeof x === 'string')
      ? obj.forbiddenConcepts
          .slice(0, maxItems)
          .map((s) => sanitizeUntrustedRuleText(s, 300))
          .filter(Boolean)
      : [];

  const lessonNotes: Record<number, string> = { ...(getCachedFullRules()?.lessonNotes ?? {}) };
  if (obj.lessonNotes && typeof obj.lessonNotes === 'object' && !Array.isArray(obj.lessonNotes)) {
    const rawNotes = obj.lessonNotes as Record<string, unknown>;
    for (const lesson of LESSON_META_INDEX) {
      const id = lesson.id;
      const val = rawNotes[String(id)];
      if (typeof val === 'string') {
        lessonNotes[id] = sanitizeUntrustedRuleText(val, 1000);
      }
    }
  }

  return { allowedSyntax, forbiddenConcepts, lessonNotes };
}

/**
 * Validates and normalizes JSON imported into the Edit Curriculum Rules modal.
 */
export function validateCurriculumImport(rawJson: string):
  | {
      ok: true;
      rules: CurriculumRules;
    }
  | {
      ok: false;
      error: string;
    } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return {
      ok: false,
      error: 'Invalid JSON syntax. Please check commas, quotes, and brackets.',
    };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return {
      ok: false,
      error:
        'Curriculum JSON must be an object with allowedSyntax, forbiddenConcepts, and lessonNotes.',
    };
  }

  const obj = parsed as Record<string, unknown>;

  if (!Array.isArray(obj.allowedSyntax) || !obj.allowedSyntax.every((x) => typeof x === 'string')) {
    return { ok: false, error: 'Field "allowedSyntax" must be an array of strings.' };
  }
  if (
    !Array.isArray(obj.forbiddenConcepts) ||
    !obj.forbiddenConcepts.every((x) => typeof x === 'string')
  ) {
    return { ok: false, error: 'Field "forbiddenConcepts" must be an array of strings.' };
  }
  if (!obj.lessonNotes || typeof obj.lessonNotes !== 'object' || Array.isArray(obj.lessonNotes)) {
    return {
      ok: false,
      error: `Field "lessonNotes" must be an object mapping lesson IDs (${formatValidLessonRange()}) to notes.`,
    };
  }

  const { allowedSyntax: cleanAllowed, forbiddenConcepts: cleanForbidden, lessonNotes } =
    normalizeCurriculumRulesFields(obj);

  if (cleanAllowed.length === 0) {
    return { ok: false, error: 'Provide at least one allowed syntax rule.' };
  }
  if (cleanForbidden.length === 0) {
    return { ok: false, error: 'Provide at least one forbidden concept rule.' };
  }

  return {
    ok: true,
    rules: {
      version: typeof obj.version === 'number' ? obj.version : 1,
      allowedSyntax: cleanAllowed,
      forbiddenConcepts: cleanForbidden,
      lessonNotes,
    },
  };
}

/**
 * Detects whether a learner's quirk question refers to code, output, or errors in their active editor.
 */
export function isContextDependentQuirk(question: string): boolean {
  return /\b(my code|this code|my program|in my editor|my editor|above|line \d+|e\d{4}|why did rustc|my error|this error|stderr|that output|my output|fix my|wrong with my)\b/i.test(
    question
  );
}
