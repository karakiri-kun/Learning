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

  if (
    /\b(0\.1\s*\+\s*0\.2|dyadic|16_?777_?216|16_?777_?217|2\^24|precision\s+cliff)\b/.test(q)
  ) {
    return {
      mode: 'ask-quirk',
      title: 'Radix-2 Dyadic Rounding & The `binary32` (`p = 24`) Precision Cliff (IEEE 754 §3.2–§3.3)',
      explanation:
        'In IEEE Std 754-2019 §3.2 & §3.3 (Table 3.2), `binary32` (`f32`) has radix `b = 2` and significand precision `p = 24` (`0 <= c < 2^24 = 16,777,216`), while `binary64` (`f64`) has `p = 53`. In radix 2, only dyadic fractions (`k / 2^n`, like `0.5 + 0.25 = 0.75`) terminate; `0.1` and `0.2` are infinite repeating binary fractions that round at Level 2. At `2^24 = 16,777,216.0_f32` (`e = 24`), the quantum step is `2^(e - (p - 1)) = 2^1 = 2`, so `16,777,217.0_f32` rounds to even (`16,777,216.0_f32`).',
      specCitations: ['IEEE 754 §3.2', 'IEEE 754 §3.3', 'Table 3.2'],
      hints: [
        'Use `f64` (`p = 53`, exact integers up to `2^53 = 9,007,199,254,740,992`) when `2^24` integer precision is insufficient.',
      ],
      verdict: 'info',
      fallback: true,
    };
  }

  if (/\b(subnormal|signed\s+zero|-0\.0|min_positive|0x007f_?ffff|0x8000_?0000)\b/.test(q)) {
    return {
      mode: 'ask-quirk',
      title: 'Reserved Exponent `E = 0`: Subnormals (`d0 = 0`) & Signed Zeros `±0.0` (IEEE 754 §3.4(d)–(e))',
      explanation:
        'In IEEE Std 754-2019 §3.4(d)–(e), biased exponent `E = 0` serves two roles. When `T != 0`, it encodes a subnormal number with fixed unbiased exponent `emin = 1 - emax` (`-126` in `f32`, NOT `-127`) and implicit leading bit `d0 = 0`, stepping in uniform `2^-149` quanta up to `0x007F_FFFF` (one quantum below `f32::MIN_POSITIVE = 0x0080_0000`). When `T = 0`, `E = 0` encodes `+0.0` (`0x0000_0000`) and `-0.0` (`0x8000_0000`), which compare equal via `==` (`-0.0 == 0.0` is `true`) but differ in `.to_bits()` and `1.0 / ±0.0` (`+inf` vs `-inf`).',
      specCitations: ['IEEE 754 §3.3', 'IEEE 754 §3.4(d)', 'IEEE 754 §3.4(e)'],
      hints: [
        'Use `val.to_bits() >> 31` or `1.0 / val` to distinguish `-0.0` from `+0.0`.',
      ],
      verdict: 'info',
      fallback: true,
    };
  }

  if (/\b(qnan|snan|nan|infinity|to_bits|from_bits|cohort|declet)\b/.test(q)) {
    return {
      mode: 'ask-quirk',
      title: 'All-Ones Exponent `E = 2^w - 1`: `±Infinity`, `qNaN`/`sNaN` Payloads & Cohorts (IEEE 754 §3.4–§3.7)',
      explanation:
        'In IEEE Std 754-2019 §3.4(a)–(b), when all `w` biased exponent bits are `1` (`E = 255` in `f32`, `E = 2047` in `f64`), `T = 0` encodes `±Infinity` (`0x7F80_0000` / `0xFF80_0000`) and `T != 0` encodes `NaN`. Under IEEE 754 §3.4(b) & §6.2.1 preferred convention (used by Rust on modern targets), top trailing bit `d1 = 1` indicates a quiet `qNaN` and `d1 = 0` (with non-zero remaining payload) indicates a signaling `sNaN`. Because `NaN` is unordered, `nan != nan` is `true` while `nan.to_bits() == nan.to_bits()` is `true`.',
      specCitations: ['IEEE 754 §3.4(a)–(b)', 'IEEE 754 §3.5', 'IEEE 754 §6.2.1', '§8.2.15'],
      hints: [
        'In Rust Reference §8.2.15, float-to-integer `as` casts saturate `+inf` to `MAX`, `-inf` to `MIN`, and map `NaN` to `0`.',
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
