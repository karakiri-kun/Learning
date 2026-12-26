import { getMicroSkillsForLesson } from '../../data/rustKcGraphData.ts';
import { computeSkillMasteryScore } from '../mastery/masteryModel.ts';
import type {
  LessonSpec,
  MasteryStats,
  PredictQuestion,
  TutorResponse,
} from '../../types/workbench.ts';
import { deriveLcgSeed } from '../seededPrimitives.ts';
import {
  buildRustTraceForLesson,
  createSeededRng,
  pick,
  pickInt,
  type ProceduralRustTrace,
} from './proceduralRustTraces.ts';
import { buildProceduralRustPredict } from './proceduralRustPredict.ts';
import {
  extractKcOrdinal,
  generateAdvancedProceduralRustDrill,
} from './proceduralRustDrillsAdvanced.ts';

export type { ProceduralRustTrace };

export interface DynamicRustConceptBrief {
  readonly lessonId: number;
  readonly seed: number;
  readonly nextSeed: number;
  readonly masteryTier: 'foundations' | 'building' | 'mastery';
  readonly masteryPct: number;
  readonly coachNote: string;
  readonly focusMicroSkill: {
    readonly id: string;
    readonly code: string;
    readonly shortLabel: string;
    readonly invariant: string;
  } | null;
  readonly workedTrace: ProceduralRustTrace;
}

/**
 * Builds a mastery-calibrated dynamic concept brief for a Rust lesson, combining:
 * - Learner's live skill/micro-skill mastery score
 * - Freshly parameterized runnable Rust trace example (changes on every seed)
 * - Specific compiler trap spotlight for the active lesson
 */
export function buildDynamicRustConceptBrief(params: {
  lesson: LessonSpec;
  stats?: MasteryStats;
  seed: number;
}): DynamicRustConceptBrief {
  const { lesson, stats, seed } = params;
  const skillEntry = stats?.bySkill?.[lesson.primarySkill];
  const score = computeSkillMasteryScore(skillEntry);
  const masteryPct = score.effectivePct;
  const masteryTier: 'foundations' | 'building' | 'mastery' =
    masteryPct >= 80 ? 'mastery' : masteryPct >= 45 ? 'building' : 'foundations';

  const kcs = getMicroSkillsForLesson(lesson.id);
  let focusKc = kcs[0] ?? null;
  if (stats?.byMicroSkill && kcs.length > 0) {
    let lowestPct = Infinity;
    for (const kc of kcs) {
      const kcPct = computeSkillMasteryScore(stats.byMicroSkill[kc.id]).effectivePct;
      if (kcPct < lowestPct) {
        lowestPct = kcPct;
        focusKc = kc;
      }
    }
  }

  const missedCount = stats?.missedQuestionIds?.length ?? 0;
  let coachNote: string;
  if (masteryTier === 'mastery') {
    coachNote = `You're at ${masteryPct}% on this track — use the fresh trace below to double-check edge cases before jumping into a procedural drill.`;
  } else if (masteryTier === 'building') {
    coachNote = focusKc
      ? `You're building momentum (${masteryPct}%). Focus next on ${focusKc.code} (${focusKc.shortLabel}): ${focusKc.invariant}`
      : `You're at ${masteryPct}% — trace the live example below, then verify your intuition in Predict.`;
  } else {
    coachNote =
      missedCount > 0
        ? `Start by tracing this fresh example line by line, then clear your ${missedCount} missed recall item${missedCount === 1 ? '' : 's'} to lock in the rule.`
        : `Read the plain-English mental model, trace this fresh example, then load it into the editor to watch rustc confirm it.`;
  }

  const workedTrace = buildRustTraceForLesson(lesson.id, seed);
  return {
    lessonId: lesson.id,
    seed,
    nextSeed: deriveLcgSeed(seed, 1, 99991),
    masteryTier,
    masteryPct,
    coachNote,
    focusMicroSkill: focusKc
      ? {
          id: focusKc.id,
          code: focusKc.code,
          shortLabel: focusKc.shortLabel,
          invariant: focusKc.invariant,
        }
      : null,
    workedTrace,
  };
}

/**
 * Generates an instant 0ms deterministic procedural Rust Predict question for any lesson 1..14.
 */
export function generateProceduralRustPredictQuestion(params: {
  lessonId: number;
  seed: number;
  microSkillId?: string;
}): PredictQuestion {
  return buildProceduralRustPredict(params.lessonId, params.seed, params.microSkillId);
}

/**
 * Generates an instant 0ms deterministic procedural Rust coding drill (`scratch-challenge` or `fix-bug`)
 * with fresh parameterized targets and a real `verificationHarness` checked by rustc.
 */
export function generateProceduralRustDrill(params: {
  lessonId: number;
  mode: 'scratch-challenge' | 'fix-bug';
  seed: number;
  microSkillId?: string;
}): TutorResponse {
  const { lessonId, mode, seed, microSkillId } = params;
  const rng = createSeededRng(seed * 48271 + lessonId * 131 + (mode === 'fix-bug' ? 17 : 3));
  const tag = `#${(Math.abs(seed) % 899) + 100}`;
  const kcOrdinal = extractKcOrdinal(microSkillId);

  if (lessonId === 1) {
    const start = pickInt(rng, 5, 18);
    const delta = pickInt(rng, 3, 11);
    const target = start + delta;
    if (kcOrdinal === 2) {
      return {
        mode,
        title: `Procedural ${mode === 'fix-bug' ? 'Fix-the-Bug' : 'Drill'} ${tag}: Shadowing (${start} → ${target})`,
        explanation: `Shadow an immutable binding \`total = ${start}\` with a second \`let total = total + ${delta};\` so it compiles without \`mut\` and prints \`${target}\`.`,
        specCitations: ['§8.1'],
        requirements: [`Use \`let total = total + ${delta};\` shadowing`, `Print \`${target}\``],
        hints: ['Shadowing introduces a new immutable `let total = ...` binding instead of mutating.'],
        starterCode:
          mode === 'fix-bug'
            ? `fn main() {\n    let total: i32 = ${start};\n    total = total + ${delta};\n    println!("{}", total);\n}`
            : `fn main() {\n    let total: i32 = ${start};\n    // TODO: shadow total with total + ${delta} and print ${target}\n}`,
        verificationHarness: { expectedStdout: String(target) },
        compilerVerified: true,
      };
    }
    if (mode === 'fix-bug') {
      return {
        mode,
        title: `Procedural Fix-the-Bug ${tag}: Mutable Counter (${start} + ${delta})`,
        explanation: `Fix the immutability compiler error without removing the reassignment so the program prints \`${target}\`.`,
        specCitations: ['§8.1'],
        requirements: [
          `Allow \`total\` to be updated from ${start} to ${target}`,
          `Print exactly \`${target}\` to stdout`,
        ],
        hints: [
          'Rust variables are immutable by default — add `mut` after `let`.',
          `Check that \`total = total + ${delta};\` prints \`${target}\`.`,
        ],
        starterCode: `fn main() {\n    let total = ${start};\n    total = total + ${delta};\n    println!("{}", total);\n}`,
        verificationHarness: { expectedStdout: String(target) },
        compilerVerified: true,
      };
    }
    return {
      mode,
      title: `Procedural Drill ${tag}: Shadowing Without mut (${start} → ${target})`,
      explanation: `Use \`let\` shadowing (zero \`mut\` keywords!) to bind \`val = ${start}\`, shadow it to \`val + ${delta}\`, and print \`${target} true\`.`,
      specCitations: ['§8.1'],
      requirements: [
        `Do NOT use \`mut\` anywhere in your code`,
        `Shadow \`val\` from ${start} to ${target}, then print \`${target} true\``,
      ],
      hints: [
        `Write \`let val = ${start};\` followed by \`let val = val + ${delta};\`.`,
        `Bind \`let passed = val == ${target};\` and print \`println!("{} {}", val, passed);\`.`,
      ],
      starterCode: `fn main() {\n    let val = ${start};\n    // TODO: shadow \`val\` to add ${delta} (no \`mut\`), then print "${target} true"\n    println!("{}", val);\n}`,
      verificationHarness: { expectedStdout: `${target} true`, forbidMut: true },
      compilerVerified: true,
    };
  }

  if (lessonId === 2) {
    const a = pickInt(rng, 200, 245);
    const b = pickInt(rng, 20, 50);
    const wrap = (a + b) & 0xff;
    if (mode === 'fix-bug') {
      return {
        mode,
        title: `Procedural Fix-the-Bug ${tag}: u8 Overflow (${a} + ${b})`,
        explanation: `Plain \`u8\` addition overflows on ${a} + ${b}. Switch to \`wrapping_add\` and \`saturating_add\` to print \`${wrap} 255\`.`,
        specCitations: ['§10.1.1'],
        requirements: [
          `Compute wrapping sum (${wrap}) and saturating sum (255) on \`u8\``,
          `Print exactly \`${wrap} 255\``,
        ],
        hints: [
          'Replace `a + b` with `a.wrapping_add(b)` and `a.saturating_add(b)`.',
        ],
        starterCode: `fn main() {\n    let a: u8 = ${a};\n    let b: u8 = ${b};\n    let w = a + b;\n    let s = a + b;\n    println!("{} {}", w, s);\n}`,
        verificationHarness: { expectedStdout: `${wrap} 255` },
        compilerVerified: true,
      };
    }
    return {
      mode,
      title: `Procedural Drill ${tag}: Safe u8 Arithmetic (${a} + ${b})`,
      explanation: `Given \`a: u8 = ${a}\` and \`b: u8 = ${b}\`, print both the wrapping sum and saturating sum separated by a space (\`${wrap} 255\`).`,
      specCitations: ['§10.1.1'],
      requirements: [
        `Keep both operands typed as \`u8\``,
        `Print \`${wrap} 255\``,
      ],
      hints: ['Use `a.wrapping_add(b)` and `a.saturating_add(b)`.'],
      starterCode: `fn main() {\n    let a: u8 = ${a};\n    let b: u8 = ${b};\n    // TODO: print wrapping_add and saturating_add separated by a space\n}`,
      verificationHarness: { expectedStdout: `${wrap} 255` },
      compilerVerified: true,
    };
  }

  if (lessonId === 3) {
    const entry = pick(rng, [
      { ch: 'é', bytes: 2, codePoint: 233 },
      { ch: '€', bytes: 3, codePoint: 8364 },
      { ch: '🦀', bytes: 4, codePoint: 129408 },
    ] as const);
    return {
      mode,
      title: `Procedural ${mode === 'fix-bug' ? 'Fix-the-Bug' : 'Drill'} ${tag}: Unicode Scalar '${entry.ch}'`,
      explanation: `Work with \`char\` '${entry.ch}' and print its Unicode scalar value (${entry.codePoint}) and UTF-8 byte length (${entry.bytes}): \`${entry.codePoint} ${entry.bytes}\`.`,
      specCitations: ['§10.1.2'],
      requirements: [
        `Bind \`c: char = '${entry.ch}'\` (single quotes!)`,
        `Print \`${entry.codePoint} ${entry.bytes}\``,
      ],
      hints: ['Use `c as u32` for the Unicode scalar value and `c.len_utf8()` for UTF-8 byte length.'],
      starterCode:
        mode === 'fix-bug'
          ? `fn main() {\n    let c: char = "${entry.ch}";\n    println!("{} {}", c as u32, c.len_utf8());\n}`
          : `fn main() {\n    let c: char = '${entry.ch}';\n    // TODO: print Unicode scalar value (c as u32) and UTF-8 byte length ("${entry.codePoint} ${entry.bytes}")\n}`,
      verificationHarness: { expectedStdout: `${entry.codePoint} ${entry.bytes}` },
      compilerVerified: true,
    };
  }

  if (lessonId === 4) {
    const x = pickInt(rng, 4, 19);
    const y = pickInt(rng, 21, 45);
    const diff = y - x;
    return {
      mode,
      title: `Procedural ${mode === 'fix-bug' ? 'Fix-the-Bug' : 'Drill'} ${tag}: 1-Tuple & Destructuring`,
      explanation: `Build a 1-element tuple holding ${x}, combine it with ${y}, and print \`${x} ${diff}\`.`,
      specCitations: ['§10.2.1'],
      requirements: [
        `Create a genuine 1-element tuple \`(${x},)\``,
        `Print \`${x} ${diff}\``,
      ],
      hints: ['A 1-element tuple requires a trailing comma: `let single = (' + x + ',);`.'],
      starterCode:
        mode === 'fix-bug'
          ? `fn main() {\n    let single = (${x});\n    let pair = (single.0, ${y});\n    println!("{} {}", pair.0, pair.1 - pair.0);\n}`
          : `fn main() {\n    // TODO: create 1-tuple holding ${x}, pair with ${y}, print "${x} ${diff}"\n}`,
      verificationHarness: { expectedStdout: `${x} ${diff}` },
      compilerVerified: true,
    };
  }

  if (lessonId === 5) {
    const v = pickInt(rng, 2, 7);
    const n = pickInt(rng, 4, 6);
    const replace = v * 4;
    const expectedSum = v * (n - 1) + replace;
    const sumExpr = Array.from({ length: n }, (_, i) => `arr[${i}]`).join(' + ');
    return {
      mode,
      title: `Procedural ${mode === 'fix-bug' ? 'Fix-the-Bug' : 'Drill'} ${tag}: Fixed Array [${v}; ${n}]`,
      explanation: `Initialize \`arr = [${v}; ${n}]\`, replace the last element (index ${n - 1}) with ${replace}, and print the sum \`${expectedSum}\`.`,
      specCitations: ['§10.2.2'],
      requirements: [
        `Use fixed-size array \`[${v}; ${n}]\``,
        `Update the final valid index (${n - 1}) to ${replace} and print \`${expectedSum}\``,
      ],
      hints: [`Remember valid indices are 0..${n - 1}; index ${n} is out of bounds.`],
      starterCode:
        mode === 'fix-bug'
          ? `fn main() {\n    let mut arr = [${v}; ${n}];\n    arr[${n}] = ${replace};\n    let sum: i32 = ${sumExpr};\n    println!("{}", sum);\n}`
          : `fn main() {\n    let mut arr = [${v}; ${n}];\n    // TODO: set last element to ${replace} and print sum (${expectedSum})\n}`,
      verificationHarness: { expectedStdout: String(expectedSum) },
      compilerVerified: true,
    };
  }

  if (lessonId === 6) {
    const big = pickInt(rng, 260, 310);
    const low = big & 0xff;
    return {
      mode,
      title: `Procedural ${mode === 'fix-bug' ? 'Fix-the-Bug' : 'Drill'} ${tag}: Explicit \`as\` Cast (${big} → ${low})`,
      explanation: `Convert \`wide: u16 = ${big}\` explicitly to \`u8\` using \`as u8\` and print \`${low}\`.`,
      specCitations: ['§8.2.9'],
      requirements: [`Use an explicit \`as u8\` cast`, `Print \`${low}\``],
      hints: ['Rust forbids implicit integer narrowing — write `let narrow: u8 = wide as u8;`.'],
      starterCode:
        mode === 'fix-bug'
          ? `fn main() {\n    let wide: u16 = ${big};\n    let narrow: u8 = wide;\n    println!("{}", narrow);\n}`
          : `fn main() {\n    let wide: u16 = ${big};\n    // TODO: explicitly cast \`wide\` to u8 and print ${low}\n}`,
      verificationHarness: { expectedStdout: String(low), requireExplicitCast: true },
      compilerVerified: true,
    };
  }

  if (lessonId === 9 || lessonId === 10) {
    const shift = pickInt(rng, 1, 3);
    const word = pickInt(rng, 0x34, 0x7d);
    const field = (word >>> shift) & 0x0f;
    return {
      mode,
      title: `Procedural ${mode === 'fix-bug' ? 'Fix-the-Bug' : 'Drill'} ${tag}: Shift & Mask Extract`,
      explanation: `Extract the 4-bit field at bit offset ${shift} from \`0x${word.toString(16).toUpperCase()}\` using \`>>\` and \`& 0x0F\`, printing \`${field}\`.`,
      specCitations: ['§8.2.3'],
      requirements: [`Shift right by ${shift} and mask with \`0x0F\``, `Print \`${field}\``],
      hints: [`Compute \`(word >> ${shift}) & 0x0F\`.`],
      starterCode:
        mode === 'fix-bug'
          ? `fn main() {\n    let word: u8 = 0x${word.toString(16).toUpperCase()};\n    let field = (word << ${shift}) & 0x0F;\n    println!("{}", field);\n}`
          : `fn main() {\n    let word: u8 = 0x${word.toString(16).toUpperCase()};\n    // TODO: extract 4-bit field at offset ${shift} and print ${field}\n}`,
      verificationHarness: { expectedStdout: String(field) },
      compilerVerified: true,
    };
  }

  // Dedicated lesson-specific procedural drills for L7, L8, and Track III IEEE 754 (L11–L14)
  return generateAdvancedProceduralRustDrill({
    lessonId,
    mode,
    tag,
    rng,
    kcOrdinal,
  });
}
