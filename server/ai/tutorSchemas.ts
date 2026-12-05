import { Type } from '@google/genai';
import type { FunctionDeclaration } from '@google/genai';
import { formatRustCode } from '../../shared/verifiers.ts';
import type { TutorMode, TutorResponse } from '../../shared/types.ts';

export const TUTOR_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    title: {
      type: Type.STRING,
      description: 'Short plain-English headline.',
    },
    explanation: {
      type: Type.STRING,
      description: 'Concise beginner explanation, challenge prompt, or code review.',
    },
    requirements: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description:
        'For scratch-challenge or fix-bug: 2-4 concrete, testable specification criteria the learner solution must satisfy.',
    },
    specCitations: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: 'Rust Reference citations used (e.g., "§10.1.2").',
    },
    hints: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: '2-3 guiding hints without revealing the exact fixed line.',
    },
    starterCode: {
      type: Type.STRING,
      description:
        'For scratch-challenge or fix-bug only: multi-line Rust inside fn main() with \\n newlines and 4-space indent. Empty string otherwise.',
    },
    verdict: {
      type: Type.STRING,
      description: 'One of "pass", "needs-work", or "info".',
    },
  },
  required: ['title', 'explanation', 'requirements', 'specCitations', 'hints', 'verdict'],
};

// Token-optimized schema for final tool-verified drills where starterCode is already locked
export const DRILL_FINAL_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    title: TUTOR_RESPONSE_SCHEMA.properties.title,
    explanation: TUTOR_RESPONSE_SCHEMA.properties.explanation,
    requirements: TUTOR_RESPONSE_SCHEMA.properties.requirements,
    specCitations: TUTOR_RESPONSE_SCHEMA.properties.specCitations,
    hints: TUTOR_RESPONSE_SCHEMA.properties.hints,
    verdict: TUTOR_RESPONSE_SCHEMA.properties.verdict,
  },
  required: ['title', 'explanation', 'requirements', 'specCitations', 'hints', 'verdict'],
};

export const verifyBugCandidateTool: FunctionDeclaration = {
  name: 'verify_rust_bug_candidate',
  description:
    'Checks a candidate Rust Fix-the-Bug snippet against the beginner Curriculum Spec Guard (forbidden concepts), active lesson topic relevance, AND the real rustc compiler. Also optionally compiles and runs your referenceSolution + rustAssertions so the learner solution can be graded deterministically by rustc.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      code: {
        type: Type.STRING,
        description: 'Multi-line buggy Rust program inside fn main() { ... } to verify.',
      },
      referenceSolution: {
        type: Type.STRING,
        description:
          'Optional clean, compiling fn main() { ... } reference fix so rustc can lock expectedStdout and test rustAssertions.',
      },
      rustAssertions: {
        type: Type.ARRAY,
        items: { type: Type.STRING },
        description:
          'Optional 1-3 single-line assert_eq!/assert! statements checking exact binding names, static types, and values in referenceSolution (e.g. "assert_eq!(result, 42u8);"). No strings/comments/blocks.',
      },
      forbidMut: {
        type: Type.BOOLEAN,
        description: 'Optional: true if the drill specifically requires zero `mut` bindings (shadowing only).',
      },
      requireExplicitCast: {
        type: Type.BOOLEAN,
        description: 'Optional: true if the drill specifically requires an explicit `as` type cast.',
      },
    },
    required: ['code'],
  },
};

export const verifyScratchStarterTool: FunctionDeclaration = {
  name: 'verify_rust_scratch_starter',
  description:
    'Checks a candidate Write-from-Scratch starter template against BOTH the beginner Curriculum Spec Guard AND the real rustc compiler. Also optionally compiles and runs your referenceSolution + rustAssertions so the learner solution can be graded deterministically by rustc.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      code: {
        type: Type.STRING,
        description: 'Minimal multi-line compiling fn main() { // TODO ... } starter template to verify.',
      },
      referenceSolution: {
        type: Type.STRING,
        description:
          'Optional complete, compiling fn main() { ... } reference solution so rustc can lock expectedStdout and test rustAssertions.',
      },
      rustAssertions: {
        type: Type.ARRAY,
        items: { type: Type.STRING },
        description:
          'Optional 1-3 single-line assert_eq!/assert! statements checking exact binding names, static types, and values in referenceSolution (e.g. "assert_eq!(pair, (1u8, false));"). No strings/comments/blocks.',
      },
      forbidMut: {
        type: Type.BOOLEAN,
        description: 'Optional: true if the challenge forbids `mut` bindings (shadowing only).',
      },
      requireExplicitCast: {
        type: Type.BOOLEAN,
        description: 'Optional: true if the challenge requires an explicit `as` cast.',
      },
    },
    required: ['code'],
  },
};

export function parseTutorJsonPayload(
  rawText: string,
  mode: TutorMode,
  fallbackSections: string[]
): TutorResponse {
  const parsed = JSON.parse((rawText || '{}').trim()) as Partial<TutorResponse>;
  const verdict =
    parsed.verdict === 'pass' || parsed.verdict === 'needs-work' || parsed.verdict === 'info'
      ? parsed.verdict
      : 'info';

  const requirements = Array.isArray(parsed.requirements)
    ? parsed.requirements
        .filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
        .map((x) => x.trim())
        .slice(0, 6)
    : undefined;

  return {
    mode,
    title:
      typeof parsed.title === 'string' && parsed.title.trim()
        ? parsed.title.trim()
        : 'Coach Response',
    explanation: typeof parsed.explanation === 'string' ? parsed.explanation.trim() : '',
    ...(requirements && requirements.length > 0 ? { requirements } : {}),
    specCitations: Array.isArray(parsed.specCitations)
      ? parsed.specCitations.filter((x): x is string => typeof x === 'string')
      : fallbackSections,
    hints: Array.isArray(parsed.hints)
      ? parsed.hints.filter((x): x is string => typeof x === 'string')
      : [],
    starterCode:
      typeof parsed.starterCode === 'string' && parsed.starterCode.trim()
        ? formatRustCode(parsed.starterCode)
        : undefined,
    verdict,
  };
}
