/**
 * Single Source of Truth for Beginner-Curriculum Forbidden Concepts.
 *
 * Unifies three previously duplicated sites:
 *  1. `DEFAULT_FORBIDDEN_CONCEPTS` displayed in the Rules Modal & full system prompt (`rules.ts`)
 *  2. The `Hard Rules: 1. Never use ...` summary line in `buildSpecLockedSystemPrompt` (`specGuard.ts`)
 *  3. The deterministic regex/AST scanners inside `detectForbiddenRustConcepts()` (`specGuard.ts`)
 *
 * Each rule may optionally declare `unlockedAtLesson` so future curriculum tracks can progressively
 * unlock constructs (e.g., `const`, `if`, helper `fn`s) without weakening earlier-lesson guards.
 */

export interface ForbiddenConceptRule {
  id: string;
  /** Human-readable rule shown in Edit Curriculum Rules & full AI system prompt. */
  ruleText: string;
  /** Compact phrase used in `Hard Rules: 1. Never use ...`. */
  promptPhrase: string;
  /** Concept label reported in `ForbiddenMatch.concept`. */
  conceptLabel: string;
  /** Default snippet label reported in `ForbiddenMatch.snippet`. */
  defaultSnippet: string;
  /** Optional lesson ID at which this concept becomes allowed (undefined = always forbidden). */
  unlockedAtLesson?: number;
  /**
   * Returns a non-null matched snippet string if the rule is violated, or `null` if clean.
   * Receives both `cleaned` (comments & println! format strings stripped) and `cleanedForStrCheck`
   * (valid char literals & single-char quote typos masked out).
   */
  detect: (cleaned: string, cleanedForStrCheck: string) => string | null;
}

export const FORBIDDEN_CONCEPT_RULES: readonly ForbiddenConceptRule[] = [
  {
    id: 'str-slices',
    ruleText:
      '§10.1.4 str / &str string slice variables or types (only format templates inside println!)',
    promptPhrase: 'str/&str variables',
    conceptLabel: 'str / &str string slices (§10.1.4)',
    defaultSnippet: '&str / str',
    detect: (cleaned, cleanedForStrCheck) =>
      /\b&str\b|&\s*str\b|:\s*str\b/.test(cleaned) || /"[^"]*"/.test(cleanedForStrCheck)
        ? '&str / str'
        : null,
  },
  {
    id: 'array-slices',
    ruleText: '§10.1.8 [T] dynamically sized slices and slice indexing (&arr[0..2])',
    promptPhrase: '[T] slices',
    conceptLabel: '[T] slices (§10.1.8)',
    defaultSnippet: '[..]',
    detect: (cleaned) => (/\[\s*\d*\s*\.\.=?\s*\d*\s*\]/.test(cleaned) ? '[..]' : null),
  },
  {
    id: 'structs',
    ruleText:
      'Anything from §10.1.9 onward (structs, enums, unions, closures, trait objects, function items)',
    promptPhrase: 'struct',
    conceptLabel: 'struct (§10.1.9+)',
    defaultSnippet: 'struct',
    detect: (cleaned) => (/\bstruct\s+\w+/.test(cleaned) ? 'struct' : null),
  },
  {
    id: 'enums',
    ruleText: '',
    promptPhrase: 'enum',
    conceptLabel: 'enum (§10.1.9+)',
    defaultSnippet: 'enum',
    detect: (cleaned) => (/\benum\s+\w+/.test(cleaned) ? 'enum' : null),
  },
  {
    id: 'closures',
    ruleText: '',
    promptPhrase: 'closures',
    conceptLabel: 'closures',
    defaultSnippet: '|...|',
    detect: (cleaned) =>
      /(?:^|[=(,;\[{?:]|=>|\breturn\b)\s*(?:move\s+)?\|[a-zA-Z_][a-zA-Z0-9_,\s:]*\|/m.test(cleaned)
        ? '|...|'
        : null,
  },
  {
    id: 'heap-string',
    ruleText: 'String and Vec heap-allocated collections',
    promptPhrase: 'String',
    conceptLabel: 'String heap type',
    defaultSnippet: 'String',
    detect: (cleaned) => (/\bString\b/.test(cleaned) ? 'String' : null),
  },
  {
    id: 'heap-vec',
    ruleText: '',
    promptPhrase: 'Vec',
    conceptLabel: 'Vec / vec! collection',
    defaultSnippet: 'Vec',
    detect: (cleaned) => (/\bVec\b|vec!\s*[\[(]/.test(cleaned) ? 'Vec' : null),
  },
  {
    id: 'references',
    ruleText: 'References and borrowing (&x, &mut x) and dereferencing (*x)',
    promptPhrase: 'references (&)',
    conceptLabel: 'references / borrowing (&)',
    defaultSnippet: '&',
    detect: (cleaned) => {
      if (/(^|[^&])&\s*(mut\s+)?([a-zA-Z_\[])/.test(cleaned)) {
        const refRegex = /(?:^|[=(,;\[{!]\s*)&\s*(?:mut\s+)?(?:[a-zA-Z_\[])/m;
        if (refRegex.test(cleaned)) {
          return '&';
        }
      }
      return null;
    },
  },
  {
    id: 'lifetimes',
    ruleText: "Lifetimes ('a, 'static)",
    promptPhrase: 'lifetimes',
    conceptLabel: 'lifetimes',
    defaultSnippet: "'a",
    detect: (_cleaned, cleanedForStrCheck) =>
      /(?:&|<|:|\+)\s*'[a-zA-Z_][a-zA-Z0-9_]*(?!')/.test(cleanedForStrCheck) ||
      /'(?:static|[a-zA-Z_][a-zA-Z0-9_]{2,})(?!')/.test(cleanedForStrCheck)
        ? "'a"
        : null,
  },
  {
    id: 'generics',
    ruleText: 'Generics (<T>) and Traits (impl, trait, derive)',
    promptPhrase: 'generics',
    conceptLabel: 'generics (<T>)',
    defaultSnippet: '<T>',
    detect: (cleaned) =>
      /::\s*<[^>\n]+>/.test(cleaned) ||
      /\b(?:fn|struct|enum|impl|trait)\s+[a-zA-Z_]\w*\s*<[^>\n]+>/.test(cleaned) ||
      /:\s*[A-Z][a-zA-Z0-9_]*\s*<[^>\n]+>/.test(cleaned)
        ? '<T>'
        : null,
  },
  {
    id: 'traits-impl',
    ruleText: '',
    promptPhrase: 'traits',
    conceptLabel: 'traits / impl blocks',
    defaultSnippet: 'trait / impl',
    detect: (cleaned) => (/\b(trait|impl)\b/.test(cleaned) ? 'trait / impl' : null),
  },
  {
    id: 'loops',
    ruleText: 'Loops and iterators (for, while, loop, .iter(), .map())',
    promptPhrase: 'loops',
    conceptLabel: 'loops (for / while / loop)',
    defaultSnippet: 'loop keyword',
    detect: (cleaned) => (/\b(for|while|loop)\b/.test(cleaned) ? 'loop keyword' : null),
  },
  {
    id: 'iterators',
    ruleText: '',
    promptPhrase: 'iterators',
    conceptLabel: 'iterators',
    defaultSnippet: '.iter()',
    detect: (cleaned) =>
      /\.(iter|into_iter|iter_mut|map|filter|collect)\s*\(/.test(cleaned) ? '.iter()' : null,
  },
  {
    id: 'custom-fns',
    ruleText: 'Custom functions beyond fn main()',
    promptPhrase: 'helper fns beyond fn main()',
    conceptLabel: 'custom functions beyond fn main()',
    defaultSnippet: 'fn helper(...)',
    detect: (cleaned) => {
      const fnMatches = [...cleaned.matchAll(/\bfn\s+([a-zA-Z_][a-zA-Z0-9_]*)\s*\(/g)];
      for (const match of fnMatches) {
        if (match[1] !== 'main') {
          return `fn ${match[1]}(...)`;
        }
      }
      return null;
    },
  },
  {
    id: 'option-result',
    ruleText: 'Option, Result, .unwrap(), and .expect()',
    promptPhrase: 'Option, Result',
    conceptLabel: 'Option / Result error-handling types',
    defaultSnippet: 'Option / Result',
    detect: (cleaned) =>
      /\b(Option|Result)\b|\b(Some|Ok|Err)\s*\(|\bNone\b/.test(cleaned)
        ? 'Option / Result'
        : null,
  },
  {
    id: 'unwrap-expect',
    ruleText: '',
    promptPhrase: '.unwrap()',
    conceptLabel: '.unwrap() / .expect()',
    defaultSnippet: '.unwrap()',
    detect: (cleaned) => (/\.(unwrap|expect)\s*\(/.test(cleaned) ? '.unwrap()' : null),
  },
];

/**
 * Returns rules active for a given lesson (honoring optional `unlockedAtLesson`).
 */
export function getActiveForbiddenConceptRules(lessonId?: number): ForbiddenConceptRule[] {
  return FORBIDDEN_CONCEPT_RULES.filter(
    (rule) =>
      rule.unlockedAtLesson === undefined ||
      lessonId === undefined ||
      lessonId < rule.unlockedAtLesson
  );
}

/**
 * Derived list for `DEFAULT_CURRICULUM_RULES.forbiddenConcepts` (zero manual duplication).
 */
export const DEFAULT_FORBIDDEN_CONCEPTS: string[] = FORBIDDEN_CONCEPT_RULES.map(
  (r) => r.ruleText
).filter((text) => text.length > 0);

/**
 * Derived summary line for `Hard Rules: 1. Never use ...` in AI system prompts.
 */
export function formatForbiddenConceptsPromptLine(lessonId?: number): string {
  const phrases = getActiveForbiddenConceptRules(lessonId)
    .map((r) => r.promptPhrase)
    .filter(Boolean);
  if (phrases.length === 0) return '1. Follow the active lesson scope strictly.';
  if (phrases.length === 1) return `1. Never use ${phrases[0]}.`;
  const last = phrases[phrases.length - 1];
  return `1. Never use ${phrases.slice(0, -1).join(', ')}, or ${last}.`;
}
