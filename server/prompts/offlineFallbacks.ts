import { getQuickErrorCard } from '../../src/data/rustcQuickCards.ts';
import { parseRustcStderr } from '../../src/utils/rustcParser.ts';
import type { LessonSpec, TaskSpecCheck, TutorResponse } from '../../src/types/workbench.ts';
import { findCrossLessonReferenceNotes } from './templates.ts';

/**
 * 0-token deterministic fallback for `explain-error` when upstream Gemini models are temporarily
 * unavailable (503/timeout). Synthesizes an accurate beginner breakdown directly from rustc spans,
 * rustc's own `help:` guidance, and our offline Rust Reference quick cards.
 */
export function buildDeterministicExplainFallback(
  lesson: LessonSpec,
  compilerStderr: string
): TutorResponse | null {
  const diags = parseRustcStderr(compilerStderr).filter((d) => d.severity === 'error');
  if (diags.length === 0 && !compilerStderr.trim()) return null;

  const primary = diags[0] ?? {
    severity: 'error' as const,
    code: null,
    message: compilerStderr.trim().split('\n')[0] || 'Compiler error',
    line: null,
  };
  const card = getQuickErrorCard(diags, compilerStderr);
  const linePrefix = primary.line ? `On line ${primary.line}, ` : '';
  const caretNote = primary.detail ? ` Specifically, rustc pointed at: "${primary.detail}".` : '';
  const helpHint = primary.help ? `rustc's own clue: ${primary.help}` : null;

  if (card) {
    const hints = [card.quickCheck, ...(helpHint ? [helpHint] : [])];
    return {
      mode: 'explain-error',
      title: `${card.code}: ${card.headline}`,
      explanation: `${linePrefix}rustc reported "${primary.message}".${caretNote}\n\n${card.plainEnglish}`,
      specCitations: [card.specRef],
      hints,
      verdict: 'info',
      fallback: true,
    };
  }

  return {
    mode: 'explain-error',
    title: primary.code ? `${primary.code}: ${primary.message}` : primary.message,
    explanation: `${linePrefix}rustc stopped with: "${primary.message}".${caretNote} Review the types, quotes, mutability, casts, and bounds on that line against ${lesson.sections.join(' & ')}.`,
    specCitations: lesson.sections,
    hints: [
      ...(helpHint ? [helpHint] : []),
      'Check the exact line highlighted in red and verify every value matches its declared Rust type.',
    ],
    verdict: 'info',
    fallback: true,
  };
}

/**
 * 0-token deterministic fallback for `ask-quirk` when upstream Gemini models are temporarily
 * unavailable (503/timeout). Matches the learner's question against targeted Ch. 8 & 10 rules
 * (`E0604`, `E0054`, chained comparisons, short-circuit `&&`/`||` vs `&`/`|`/`^`, precedence)
 * as well as the lesson's official Rust Reference notes, syntax pieces, and glossary terms.
 */
export function buildDeterministicQuirkFallback(
  lesson: LessonSpec,
  rawQuestion: string
): TutorResponse {
  const q = rawQuestion.toLowerCase();

  if (
    /\be0604\b/.test(q) ||
    (/\bas\s+char\b/.test(q) && /\b(u16|u32|i32|only\s+u8|integer)\b/.test(q))
  ) {
    return {
      mode: 'ask-quirk',
      title: 'Why Only `u8` Can Be Cast Directly `as char` (E0604 · §8.2.15)',
      explanation:
        'In Rust Reference §8.2.15 & §10.1.3, every `char` must be a valid Unicode Scalar Value (`0x0000..=0xD7FF` or `0xE000..=0x10FFFF`). Because every `u8` (`0..=255`) falls inside `0x00..=0xFF`, `u8 as char` is guaranteed at compile time to be valid. Wider integers like `u16` or `u32` could hold forbidden surrogate code points (`0xD800..=0xDFFF`) or values above `0x10FFFF`, so `rustc` rejects `u16 as char` and `u32 as char` with `E0604`.',
      specCitations: ['§8.2.15', '§10.1.3'],
      hints: [
        'If your integer is an ASCII/Latin-1 code (`0..=255`), cast it to `u8` first: `(code as u8) as char`.',
        'Casting in the opposite direction (`char as u32` or `char as u8`) is always allowed because every `char` is already a valid number.',
      ],
      verdict: 'info',
      fallback: true,
    };
  }

  if (/\be0054\b/.test(q) || /\bas\s+bool\b/.test(q)) {
    return {
      mode: 'ask-quirk',
      title: 'Why `as bool` Is Forbidden while `bool as u8` Works (E0054 · §8.2.15)',
      explanation:
        'In Rust Reference §8.2.15 & §10.1.1, `false` has the exact numeric value `0` and `true` has `1`, so casting `bool as u8` (or any integer type) is well-defined. However, casting an integer `as bool` is forbidden (`E0054`) because an integer has many non-zero values (`2`, `-1`, `255`), and Rust avoids implicit C-style truthiness. Writing an explicit comparison makes your intent crystal clear.',
      specCitations: ['§8.2.15', '§10.1.1'],
      hints: ['Use `value != 0` (or `value == 1`) instead of `value as bool`.'],
      verdict: 'info',
      fallback: true,
    };
  }

  if (/\bchain(?:ed|ing)?\b/.test(q) || /\d+\s*[<>=!]+\s*\w+\s*[<>=!]+\s*\d+/.test(q)) {
    return {
      mode: 'ask-quirk',
      title: 'Why Comparison Operators Cannot Be Chained (§8.2.8)',
      explanation:
        'In Rust Reference §8.2.8, every comparison operator (`==`, `!=`, `<`, `>`, `<=`, `>=`) immediately evaluates to a `bool`. If you write `10 < temp < 30`, the left half `10 < temp` becomes `true` or `false`, which would leave `true < 30` (a type mismatch between `bool` and an integer). To prevent confusion, Rust forbids chaining comparison operators in the grammar.',
      specCitations: ['§8.2.8', '§8.2.9'],
      hints: [
        'Split any range check into two comparisons joined by `&&`: `10 < temp && temp < 30`.',
      ],
      verdict: 'info',
      fallback: true,
    };
  }

  if (/\b(precedence|short-circuit|short circuit|xor)\b/.test(q) || (/&&/.test(q) && /\|\|/.test(q))) {
    return {
      mode: 'ask-quirk',
      title: 'Logical Precedence (`!` > `&&` > `||`), Short-Circuiting, & Boolean `^` (§8.2.4 & §8.2.9)',
      explanation:
        'In Rust Reference §8.2.4, §8.2.8, and §8.2.9, prefix `!` binds tightest, followed by comparison operators (`==`, `<`, etc.), then `&&` (logical AND), and finally `||` (logical OR). That means `a || b && !c` is grouped as `a || (b && (!c))`. Both `&&` and `||` (§8.2.9) short-circuit (skipping the right operand as soon as the left operand decides the result), whereas single `&`, `|`, and `^` (exclusive OR, §8.2.4) on `bool` always evaluate both sides eagerly.',
      specCitations: ['§8.2.4', '§8.2.8', '§8.2.9'],
      hints: [
        'Add parentheses `(a || b) && c` whenever you want `||` to evaluate before `&&`.',
        'On `bool` values, `a ^ b` (XOR) returns `true` when `a` and `b` differ—matching `a != b`.',
      ],
      verdict: 'info',
      fallback: true,
    };
  }

  const keywords = q
    .replace(/[^a-z0-9_!()[\],.\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2);

  const scoreText = (text: string): number => {
    const lower = text.toLowerCase();
    let score = 0;
    for (const kw of keywords) {
      if (lower.includes(kw)) score += 1;
    }
    return score;
  };

  const bestSyntax = [...lesson.syntaxBreakdown]
    .map((item) => ({ item, score: scoreText(`${item.code} ${item.label} ${item.meaning}`) }))
    .sort((a, b) => b.score - a.score)[0];

  const bestGlossary = [...lesson.glossaryTerms]
    .map((item) => ({ item, score: scoreText(`${item.term} ${item.plainEnglish}`) }))
    .sort((a, b) => b.score - a.score)[0];

  const bestNote = [...lesson.referenceNotes]
    .map((note) => ({ note, score: scoreText(note) }))
    .sort((a, b) => b.score - a.score)[0];

  const crossNotes = findCrossLessonReferenceNotes(lesson.id, rawQuestion);

  const sections: string[] = [];
  if (bestSyntax && bestSyntax.score > 0) {
    sections.push(`${bestSyntax.item.label} (${bestSyntax.item.code}): ${bestSyntax.item.meaning}`);
  }
  if (bestGlossary && bestGlossary.score > 0) {
    sections.push(`${bestGlossary.item.term}: ${bestGlossary.item.plainEnglish}`);
  }
  if (bestNote && bestNote.score > 0) {
    sections.push(`From The Rust Reference — ${bestNote.note}`);
  }
  if (crossNotes.length > 0) {
    sections.push(...crossNotes.slice(0, 2));
  }
  if (sections.length === 0) {
    sections.push(lesson.compilerMentalModel, lesson.referenceNotes[0] ?? lesson.summary);
  }

  return {
    mode: 'ask-quirk',
    title: `Quick Reference Answer (${lesson.sections.join(', ')})`,
    explanation: sections.join('\n\n'),
    specCitations: lesson.sections,
    hints: [
      lesson.compilerMentalModel,
      'Try testing a 2-line experiment in the editor and clicking Run with rustc to verify how the compiler reacts.',
    ],
    verdict: 'info',
    fallback: true,
  };
}

/**
 * 0-token deterministic fallback for `check-code` when upstream Gemini models are unavailable
 * or unconfigured. Surfaces real `rustc` compile truth plus all deterministic task/drill checks.
 */
export function buildDeterministicCheckCodeFallback(params: {
  lesson: LessonSpec;
  compiledCleanly?: boolean;
  compilerStderr?: string;
  deterministicChecks?: TaskSpecCheck[];
}): TutorResponse {
  const {
    lesson,
    compiledCleanly = false,
    compilerStderr = '',
    deterministicChecks = [],
  } = params;

  const failedChecks = deterministicChecks.filter((c) => !c.passed);
  const diags = parseRustcStderr(compilerStderr).filter((d) => d.severity === 'error');
  const primaryError = diags[0];

  if (!compiledCleanly) {
    return {
      mode: 'check-code',
      title: primaryError?.code
        ? `Offline Spec Check: Fix ${primaryError.code} First`
        : 'Offline Spec Check: Fix Compiler Error First',
      explanation: primaryError
        ? `rustc reported "${primaryError.message}"${primaryError.line ? ` on line ${primaryError.line}` : ''}. Resolve this compiler error first, then re-run Check My Code for a full review.`
        : 'Your code did not compile cleanly in rustc. Fix the compiler diagnostic shown above and run again.',
      specCitations: lesson.sections,
      ...(deterministicChecks.length > 0 ? { checks: deterministicChecks } : {}),
      hints: [
        ...(primaryError?.help ? [`rustc hint: ${primaryError.help}`] : []),
        ...failedChecks.map((c) => c.detail || c.label).slice(0, 2),
      ],
      verdict: 'needs-work',
      fallback: true,
    };
  }

  if (failedChecks.length > 0) {
    return {
      mode: 'check-code',
      title: `Offline Spec Check: ${failedChecks.length} Item${failedChecks.length === 1 ? '' : 's'} Still Missing`,
      explanation:
        'Your code compiled cleanly with rustc, and the offline spec checker found objective requirements that still need attention.',
      specCitations: lesson.sections,
      checks: deterministicChecks,
      hints: failedChecks.map((c) => c.detail || c.label).slice(0, 3),
      verdict: 'needs-work',
      fallback: true,
    };
  }

  return {
    mode: 'check-code',
    title: 'Offline Spec Check: Compiled Cleanly',
    explanation:
      deterministicChecks.length > 0
        ? 'Your code compiled cleanly with rustc and passed all deterministic offline checks. Retry with AI when available for a deeper qualitative rubric review.'
        : 'Your code compiled cleanly with rustc with zero beginner spec violations. Retry with AI when available for a full requirement-by-requirement review.',
    specCitations: lesson.sections,
    ...(deterministicChecks.length > 0 ? { checks: deterministicChecks } : {}),
    hints: [
      'Double-check each bullet in the active drill prompt against your printed stdout output.',
    ],
    verdict: 'info',
    fallback: true,
  };
}
