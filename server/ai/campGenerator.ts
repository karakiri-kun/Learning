import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import {
  isValidBugDrillStderr,
  parseRustcStderr,
} from '../../src/utils/rustcParser.ts';
import {
  CAMP_NUANCE_BY_ID,
  type CampInteractiveChallenge,
  type CampInteractiveFormat,
} from '../../src/data/mastery/campChallengeBank.ts';
import { executeOnRustPlayground } from '../rustPlayground.ts';
import {
  acquireGeminiSlot,
  isTransientError,
  ModelCircuitBreaker,
  modelCircuitBreaker,
  resolveGeminiModels,
  runWithAttemptSignal,
} from './routing.ts';
import { recordAiUsage, recordRouteSelection } from './telemetry.ts';
import {
  verifyCandidateRustSnippet,
  type RustExecVerifier,
} from './rustCandidateVerifier.ts';
import type { DrillDifficulty, DrillSkillFocus, LessonSpec } from '../../src/types/workbench.ts';

export interface CampExplanationGradeResult {
  verdict: 'proven' | 'partial' | 'missed';
  critique: string;
  followUpChallenge?: string;
  canonicalRule: string;
}

const CAMP_CHALLENGE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    title: {
      type: Type.STRING,
      description: 'Short crisp title naming the exact Rust nuance or multi-concept collision.',
    },
    code: {
      type: Type.STRING,
      description:
        'Multi-line Rust fn main() { ... } snippet (5-9 lines) using ONLY Ch. 8 & 10 + IEEE 754 Clause 3 beginner syntax (bool, integer/float literals, char, tuples, fixed arrays, as casts, comparisons, logical/bitwise ops including << and >>, f32/f64::to_bits/from_bits/INFINITY/NEG_INFINITY/NAN/MIN_POSITIVE, let/let mut, println!). NO if, loops, fn helpers, String, Vec, match, or slices.',
    },
    prompt: {
      type: Type.STRING,
      description: 'Concise 1-sentence interrogation prompt tailored to the requested format.',
    },
    formatHint: {
      type: Type.STRING,
      description: 'For exact-recall only: short format hint without spoiling the answer (e.g. "Two space-separated integers"). Empty string otherwise.',
    },
    faultSummary: {
      type: Type.STRING,
      description: 'For spot-fault only: 1-sentence summary of why the faulting line fails rustc. Empty string otherwise.',
    },
    canonicalRule: {
      type: Type.STRING,
      description: 'For explain-why only: 1-2 sentence authoritative Rust Reference explanation of the exact underlying invariant. Empty string otherwise.',
    },
    requiredConcepts: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: 'For explain-why only: 2-4 essential technical concepts a proven explanation must mention.',
    },
    specRefs: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: 'Rust Reference citations (e.g. "§8.2.7", "§10.1.3").',
    },
    explanation: {
      type: Type.STRING,
      description: 'Concise, sharp explanation referencing real rustc behavior.',
    },
    propertyTakeaway: {
      type: Type.STRING,
      description: 'One-sentence reusable mental-model invariant.',
    },
  },
  required: [
    'title',
    'code',
    'prompt',
    'specRefs',
    'explanation',
    'propertyTakeaway',
  ],
};

const GRADE_EXPLANATION_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    verdict: {
      type: Type.STRING,
      description: 'One of "proven", "partial", or "missed".',
    },
    critique: {
      type: Type.STRING,
      description: 'Direct, honest 1-2 sentence assessment naming what was nailed or what exact Rust Reference nuance was missing or wrong.',
    },
    followUpChallenge: {
      type: Type.STRING,
      description: 'When verdict is "partial" on attempt 1: a razor-specific 1-sentence pushback question forcing the learner to state the exact missing mechanism. Empty string otherwise.',
    },
    canonicalRule: {
      type: Type.STRING,
      description: 'Concise authoritative 1-2 sentence Rust Reference invariant.',
    },
  },
  required: ['verdict', 'critique', 'canonicalRule'],
};

const CAMP_SYSTEM_INSTRUCTION = `You are a relentless, precision-focused Rust Reference (Chapters 8 & 10) + IEEE Std 754-2019 (Clause 3) Examiner.
Your goal is to push a learner's true understanding across all 3 curriculum tracks (14 lessons):
- Track I Core Types (L1–L5): bool & shadowing vs mut, two's-complement integers/floats/overflow, 4-byte Unicode scalar char, tuples & unit (), fixed arrays [T; N] & usize indexing
- Track II Expressions & Bit Foundations (L6–L10): explicit as casts, comparisons & NaN, short-circuit &&/|| vs eager bitwise &/|/^ precedence, 4-bit nibble-to-hex grouping & dyadic binary fractions, bit shifts << / >>, masks, and .to_bits() / from_bits()
- Track III IEEE Std 754-2019 Clause 3 (L11–L14): radix-2 precision p / quantum ULP & 2^24 + 1 cliff, (S, E, T) bias 127/1023 & implicit leading d0 = 1, reserved E = 0 subnormals (d0 = 0, fixed emin) & signed zeros ±0.0, reserved E = 2^w - 1 ±Infinity & qNaN/sNaN d1 payloads, and decimal cohorts.

HARD SYNTAX LOCK (zero exceptions):
- Every Rust snippet MUST be a complete fn main() { ... } program using ONLY:
  let, let mut, shadowing, bool, integer types (i8..i128, u8..u128, isize, usize), f32, f64, char, tuples, unit (), fixed arrays [T; N], as casts, arithmetic, comparisons, &&, ||, !, &, |, ^, <<, >>, f32/f64::to_bits/from_bits/INFINITY/NEG_INFINITY/NAN/MIN_POSITIVE, block expressions { ... }, and println! / format strings.
- NEVER use if, else, match, for, while, loop, extra fn definitions, struct, enum, trait, impl, Vec, String, &str slices, Option, Result, closures, iterators, references (&x), or std:: calls.
- Never leak the exact answer inside code comments.`;

function buildFormatGenerationDirective(format: CampInteractiveFormat, depth: number): string {
  switch (format) {
    case 'verdict-blitz':
      return `FORMAT: verdict-blitz (rapid Compiles / Compile Error / Runtime Panic call at Depth ${depth}).
Craft a deceptive 5-8 line fn main() snippet where intuition often fails (subtle legal Rust, compile-time E0308/E0604/E0054/E0277/E0384/E0369/parse error, or runtime panic like debug overflow / eager & out-of-bounds). Do NOT spoil the outcome in comments.`;
    case 'exact-recall':
      return `FORMAT: exact-recall (zero-choice stdout trace at Depth ${depth}).
Craft a 5-9 line fn main() snippet that MUST COMPILE CLEANLY and print a compact, deterministic, single-line stdout via println!(...) combining 2-4 concepts (e.g., two's-complement as truncation, saturating float cast, nested destructuring, bitwise XOR/shift/mask precedence, short-circuit guard, lexicographic tuple comparison, .to_bits() / from_bits() (S, E, T) unpacking, subnormal/signed-zero bits, or qNaN payload extraction). Output must be concise (under 24 chars, e.g. "254 -2", "false true true", "(129, 2)", "0x80000000").`;
    case 'spot-fault':
      return `FORMAT: spot-fault (clickable fault-line triage at Depth ${depth}).
Craft a 6-9 line fn main() snippet where every line looks plausible except ONE specific line that triggers a clean rustc compile-time error (E0308, E0384, E0604, E0054, E0277, E0369, E0609, or chained-comparison parse error). Do NOT put "// error" comments on the broken line!`;
    case 'explain-why':
      return `FORMAT: explain-why (Socratic 1-2 sentence invariant defense at Depth ${depth}).
Craft a sharp 4-7 line fn main() snippet illustrating a deep Rust Reference or IEEE 754-2019 Clause 3 nuance, and ask a razor-specific "why" question that cannot be answered by hand-waving (require the exact underlying mechanism in requiredConcepts and canonicalRule).`;
  }
}

export async function generateCampChallenge(params: {
  ai: GoogleGenAI;
  format: CampInteractiveFormat;
  depth: number;
  lesson: LessonSpec;
  lessonIds: number[];
  skillFocus: Exclude<DrillSkillFocus, 'auto'>;
  difficulty: DrillDifficulty;
  nuanceId: string;
  targetAngle: string;
  previousTitles: string[];
  abortSignal?: AbortSignal;
  verifyExec?: RustExecVerifier;
  breaker?: ModelCircuitBreaker;
}): Promise<CampInteractiveChallenge> {
  const {
    ai,
    format,
    depth,
    lesson,
    lessonIds,
    skillFocus,
    difficulty,
    nuanceId,
    targetAngle,
    previousTitles,
    abortSignal,
    verifyExec = executeOnRustPlayground,
    breaker = modelCircuitBreaker,
  } = params;

  const { fast: fastModel, reasoning: reasoningModel } = resolveGeminiModels();
  const attempts = breaker.orderAttempts([
    { model: reasoningModel, useThinking: true },
    { model: fastModel, useThinking: false },
  ]);

  const nuanceSpec = CAMP_NUANCE_BY_ID[nuanceId];
  const promptText = [
    buildFormatGenerationDirective(format, depth),
    `Target Lessons: L${lessonIds.join(', L')} (primary: Lesson ${lesson.id} — ${lesson.title})`,
    `Target Skill: ${skillFocus} | Difficulty: ${difficulty} | Depth: ${depth}`,
    nuanceSpec
      ? `Specific Nuance to Probe: ${nuanceSpec.label} (Invariant: ${nuanceSpec.invariant})`
      : `Target Edge Angle: ${targetAngle}`,
    targetAngle ? `Combination Focus: ${targetAngle}` : '',
    previousTitles.length > 0
      ? `Avoid repeating these recent titles/scenarios: ${previousTitles.slice(-12).join('; ')}`
      : '',
  ]
    .filter(Boolean)
    .join('\n');

  let lastErr: unknown;

  for (const attempt of attempts) {
    if (abortSignal?.aborted) throw new Error('CLIENT_ABORTED');
    recordRouteSelection(attempt.model);
    try {
      const release = await acquireGeminiSlot(abortSignal);
      let resp;
      try {
        resp = await runWithAttemptSignal(13_000, abortSignal, (attemptSignal) =>
          ai.models.generateContent({
            model: attempt.model,
            contents: promptText,
            config: {
              systemInstruction: CAMP_SYSTEM_INSTRUCTION,
              responseMimeType: 'application/json',
              responseSchema: CAMP_CHALLENGE_SCHEMA,
              abortSignal: attemptSignal,
              ...(attempt.useThinking
                ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
                : {}),
            },
          })
        );
        recordAiUsage(resp.usageMetadata);
      } finally {
        release();
      }

      const raw = JSON.parse((resp.text ?? '{}').trim()) as Record<string, unknown>;
      const verified = await verifyCandidateRustSnippet({
        rawCode: raw.code,
        requireFnMain: true,
        timeoutMs: 5_000,
        maxStderrChars: 500,
        abortSignal,
        verifyExec,
      });
      if (!verified.ok) {
        throw new Error(verified.reason);
      }

      const {
        formattedCode,
        exec,
        outcomeCategory: actualOutcome,
        stdoutTrim,
        compactStderr: stderrCompact,
      } = verified;
      const specRefs = Array.isArray(raw.specRefs)
        ? raw.specRefs
            .filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
            .slice(0, 4)
        : nuanceSpec?.specRefs ?? lesson.sections;

      const base = {
        id: `ai-camp-${format}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        nuanceId: nuanceSpec ? nuanceSpec.id : nuanceId || 'shadowing-vs-mut',
        title:
          typeof raw.title === 'string' && raw.title.trim()
            ? raw.title.trim().slice(0, 90)
            : `Depth ${depth} Rust Edge`,
        lessons: lessonIds,
        skillFocus,
        difficulty,
        specRefs: specRefs.length > 0 ? specRefs : lesson.sections,
        code: formattedCode,
        prompt:
          typeof raw.prompt === 'string' && raw.prompt.trim()
            ? raw.prompt.trim()
            : 'Analyze the exact rustc behavior.',
        explanation:
          typeof raw.explanation === 'string' && raw.explanation.trim()
            ? raw.explanation.trim()
            : nuanceSpec?.invariant ?? 'Check the Rust Reference rule for this expression.',
        propertyTakeaway:
          typeof raw.propertyTakeaway === 'string' && raw.propertyTakeaway.trim()
            ? raw.propertyTakeaway.trim()
            : nuanceSpec?.invariant ?? 'Verify exact type and evaluation rules.',
        source: 'ai' as const,
        compilerVerified: true,
      };

      if (format === 'verdict-blitz') {
        breaker.recordSuccess(attempt.model);
        return {
          ...base,
          format: 'verdict-blitz',
          expectedOutcome: actualOutcome,
          observedOutput:
            actualOutcome === 'compiles'
              ? stdoutTrim || '(compiled with empty stdout)'
              : stderrCompact || stdoutTrim,
        };
      }

      if (format === 'exact-recall') {
        if (actualOutcome !== 'compiles' || !stdoutTrim || stdoutTrim.length > 80) {
          throw new Error(
            `exact-recall snippet must compile and print concise stdout (got ${actualOutcome}).`
          );
        }
        breaker.recordSuccess(attempt.model);
        return {
          ...base,
          format: 'exact-recall',
          expectedStdout: stdoutTrim,
          formatHint:
            typeof raw.formatHint === 'string' && raw.formatHint.trim()
              ? raw.formatHint.trim()
              : 'Type the exact stdout printed by rustc',
        };
      }

      if (format === 'spot-fault') {
        if (actualOutcome !== 'compile-error' || !isValidBugDrillStderr(exec.stderr)) {
          throw new Error(
            `spot-fault snippet must produce a clean compile-time error (got ${actualOutcome}).`
          );
        }
        const diagnostics = parseRustcStderr(exec.stderr).filter((d) => d.severity === 'error');
        const primary = diagnostics.find(
          (d) => typeof d.line === 'number' && d.line >= 1 && d.line <= formattedCode.split('\n').length
        );
        if (!primary || !primary.line) {
          throw new Error('Could not extract exact faulting line number from rustc stderr.');
        }
        breaker.recordSuccess(attempt.model);
        return {
          ...base,
          format: 'spot-fault',
          faultLine: primary.line,
          errorCode: primary.code ?? undefined,
          faultSummary:
            typeof raw.faultSummary === 'string' && raw.faultSummary.trim()
              ? raw.faultSummary.trim()
              : primary.message,
        };
      }

      // explain-why
      const requiredConcepts = Array.isArray(raw.requiredConcepts)
        ? raw.requiredConcepts
            .filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
            .slice(0, 5)
        : [];
      breaker.recordSuccess(attempt.model);
      return {
        ...base,
        format: 'explain-why',
        expectedOutcome: actualOutcome,
        observedOutput:
          actualOutcome === 'compiles' ? stdoutTrim : stderrCompact || stdoutTrim,
        canonicalRule:
          typeof raw.canonicalRule === 'string' && raw.canonicalRule.trim()
            ? raw.canonicalRule.trim()
            : base.explanation,
        requiredConcepts,
      };
    } catch (err) {
      lastErr = err;
      if (abortSignal?.aborted) throw err;
      if (isTransientError(err)) {
        breaker.recordFailure(attempt.model);
      }
      continue;
    }
  }

  throw lastErr ?? new Error('Could not generate compiler-verified camp challenge.');
}

/**
 * Epistemically strict Gemini grader for `explain-why` defenses:
 * - `proven`: learner named the real Rust Reference mechanism accurately (not hand-waving).
 * - `partial`: vague or missing a critical half of the invariant (on attempt 1, returns a razor-specific
 *   `followUpChallenge` so the Examiner pushes back live before closing the round).
 * - `missed`: factually wrong mental model or empty/nonsense defense.
 */
export async function gradeCampExplanation(params: {
  ai: GoogleGenAI;
  code: string;
  prompt: string;
  canonicalRule: string;
  requiredConcepts: string[];
  learnerAnswer: string;
  attemptNumber: number;
  priorAnswer?: string;
  abortSignal?: AbortSignal;
  breaker?: ModelCircuitBreaker;
}): Promise<CampExplanationGradeResult> {
  const {
    ai,
    code,
    prompt,
    canonicalRule,
    requiredConcepts,
    learnerAnswer,
    attemptNumber,
    priorAnswer,
    abortSignal,
    breaker = modelCircuitBreaker,
  } = params;

  const { fast: fastModel, reasoning: reasoningModel } = resolveGeminiModels();
  const attempts = breaker.orderAttempts([
    { model: reasoningModel, useThinking: true },
    { model: fastModel, useThinking: false },
  ]);

  const gradingPrompt = [
    'You are grading a Rust learner’s short oral/written defense in an intense Training Camp.',
    'You WANT the learner to genuinely understand the exact Rust Reference mechanism—never accept hand-waving ("Rust doesn’t allow it", "type mismatch", "it panics") as "proven".',
    '',
    'RUST SNIPPET:',
    '```rust',
    code,
    '```',
    `QUESTION: ${prompt}`,
    `AUTHORITATIVE RUST REFERENCE RULE: ${canonicalRule}`,
    requiredConcepts.length > 0
      ? `KEY MECHANISMS TO VERIFY: ${requiredConcepts.join(' | ')}`
      : '',
    priorAnswer ? `LEARNER ATTEMPT 1 (was too vague): ${priorAnswer}` : '',
    `LEARNER ATTEMPT ${attemptNumber}: ${learnerAnswer}`,
    '',
    attemptNumber <= 1
      ? `GRADING RULES (Attempt 1 of 2):
- Return "proven" ONLY if the learner clearly explains the real underlying mechanism (concise plain English is fine; exact textbook phrasing is not required, but the core invariant MUST be right).
- Return "partial" if the learner is on the right track or partially right but hand-waved a key part; provide a sharp 1-sentence followUpChallenge pressing them to name the exact missing piece.
- Return "missed" if their mental model is factually wrong.`
      : `GRADING RULES (Final Attempt 2 of 2):
- Decide strictly between "proven" or "missed" (do NOT return "partial" on attempt 2).
- Keep critique direct, sharp, and 1-2 sentences.`,
  ]
    .filter(Boolean)
    .join('\n');

  let lastErr: unknown;

  for (const attempt of attempts) {
    if (abortSignal?.aborted) throw new Error('CLIENT_ABORTED');
    recordRouteSelection(attempt.model);
    try {
      const release = await acquireGeminiSlot(abortSignal);
      let resp;
      try {
        resp = await runWithAttemptSignal(9_500, abortSignal, (attemptSignal) =>
          ai.models.generateContent({
            model: attempt.model,
            contents: gradingPrompt,
            config: {
              systemInstruction:
                'You are a strict, encouraging Rust Reference examiner. Output valid JSON matching the schema.',
              responseMimeType: 'application/json',
              responseSchema: GRADE_EXPLANATION_SCHEMA,
              abortSignal: attemptSignal,
              ...(attempt.useThinking
                ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
                : {}),
            },
          })
        );
        recordAiUsage(resp.usageMetadata);
      } finally {
        release();
      }

      const raw = JSON.parse((resp.text ?? '{}').trim()) as Record<string, unknown>;
      let verdict: 'proven' | 'partial' | 'missed' =
        raw.verdict === 'proven' || raw.verdict === 'partial' || raw.verdict === 'missed'
          ? raw.verdict
          : 'missed';
      if (attemptNumber >= 2 && verdict === 'partial') {
        verdict = 'missed';
      }

      breaker.recordSuccess(attempt.model);
      return {
        verdict,
        critique:
          typeof raw.critique === 'string' && raw.critique.trim()
            ? raw.critique.trim()
            : verdict === 'proven'
              ? 'Mechanism verified.'
              : 'Your defense missed the core Rust Reference invariant.',
        ...(verdict === 'partial' &&
        typeof raw.followUpChallenge === 'string' &&
        raw.followUpChallenge.trim()
          ? { followUpChallenge: raw.followUpChallenge.trim() }
          : {}),
        canonicalRule:
          typeof raw.canonicalRule === 'string' && raw.canonicalRule.trim()
            ? raw.canonicalRule.trim()
            : canonicalRule,
      };
    } catch (err) {
      lastErr = err;
      if (abortSignal?.aborted) throw err;
      if (isTransientError(err)) {
        breaker.recordFailure(attempt.model);
        await new Promise((r) => setTimeout(r, 600));
        continue;
      }
      throw err;
    }
  }

  throw lastErr ?? new Error('Could not grade explanation.');
}
