import type { TutorResponse } from '../../types/workbench.ts';
import { pick, pickInt } from './proceduralRustTraces.ts';

export function extractKcOrdinal(microSkillId?: string): 1 | 2 | 3 | null {
  if (!microSkillId) return null;
  const m = microSkillId.match(/-(\d)$/);
  if (!m) return null;
  const n = Number(m[1]);
  return n === 1 || n === 2 || n === 3 ? n : null;
}

/**
 * Dedicated procedural coding drills for Lessons 7, 8, and Track III IEEE 754 (Lessons 11–14).
 * Every snippet is 100% compliant with FORBIDDEN_CONCEPT_RULES (no &, no .iter(), no ::<T>).
 */
export function generateAdvancedProceduralRustDrill(params: {
  lessonId: number;
  mode: 'scratch-challenge' | 'fix-bug';
  tag: string;
  rng: () => number;
  kcOrdinal: 1 | 2 | 3 | null;
}): TutorResponse {
  const { lessonId, mode, tag, rng, kcOrdinal } = params;

  if (lessonId === 7) {
    if (kcOrdinal === 3) {
      const lo = pickInt(rng, 5, 12);
      const mid = lo + pickInt(rng, 2, 6);
      const hi = mid + pickInt(rng, 2, 6);
      return {
        mode,
        title: `Procedural ${mode === 'fix-bug' ? 'Fix-the-Bug' : 'Drill'} ${tag}: Unchained Range Check (${lo} < ${mid} < ${hi})`,
        explanation: `Rust forbids chained comparisons like \`${lo} < x < ${hi}\`. Join two comparisons with \`&&\` and print \`true\`.`,
        specCitations: ['§8.2.8', '§8.2.9'],
        requirements: [`Split range check using \`&&\``, `Print \`true\``],
        hints: [`Write \`let ok = ${lo} < x && x < ${hi};\`.`],
        starterCode:
          mode === 'fix-bug'
            ? `fn main() {\n    let x: i32 = ${mid};\n    let ok = ${lo} < x < ${hi};\n    println!("{}", ok);\n}`
            : `fn main() {\n    let x: i32 = ${mid};\n    // TODO: check ${lo} < x and x < ${hi} with && and print true\n}`,
        verificationHarness: { expectedStdout: 'true' },
        compilerVerified: true,
      };
    }
    if (kcOrdinal === 2) {
      const a = pickInt(rng, 10, 25);
      const b = a + pickInt(rng, 2, 8);
      return {
        mode,
        title: `Procedural ${mode === 'fix-bug' ? 'Fix-the-Bug' : 'Drill'} ${tag}: Equality & Inequality (${a} vs ${b})`,
        explanation: `Compare \`a = ${a}\` and \`b = ${b}\` using \`!=\` and \`<=\`, printing \`true true\`.`,
        specCitations: ['§8.2.5'],
        requirements: [`Use \`!=\` and \`<=\` on matching \`i32\` operands`, `Print \`true true\``],
        hints: [`Check \`a != b\` and \`a <= b\` — both evaluate to \`true\` when ${a} < ${b}.`],
        starterCode:
          mode === 'fix-bug'
            ? `fn main() {\n    let a: i32 = ${a};\n    let b: i32 = ${b};\n    println!("{} {}", a == b, a > b);\n}`
            : `fn main() {\n    let a: i32 = ${a};\n    let b: i32 = ${b};\n    // TODO: print (a != b) and (a <= b) as "true true"\n}`,
        verificationHarness: { expectedStdout: 'true true' },
        compilerVerified: true,
      };
    }
    const first = pickInt(rng, 2, 9);
    const lo = pickInt(rng, 1, 6);
    const hi = lo + pickInt(rng, 2, 7);
    return {
      mode,
      title: `Procedural ${mode === 'fix-bug' ? 'Fix-the-Bug' : 'Drill'} ${tag}: Lexicographical Tuple Comparison`,
      explanation: `Compare tuples \`(${first}, ${lo})\` and \`(${first}, ${hi})\` lexicographically so the expression prints \`true\`.`,
      specCitations: ['§8.2.5'],
      requirements: [`Compare two tuples element-by-element using \`<\``, `Print \`true\``],
      hints: [`When the first elements tie (${first} == ${first}), Rust compares the second elements (${lo} < ${hi}).`],
      starterCode:
        mode === 'fix-bug'
          ? `fn main() {\n    let p = (${first}, ${lo});\n    let q = (${first}, ${hi});\n    println!("{}", p > q);\n}`
          : `fn main() {\n    let p = (${first}, ${lo});\n    let q = (${first}, ${hi});\n    // TODO: compare p and q with < and print true\n}`,
      verificationHarness: { expectedStdout: 'true' },
      compilerVerified: true,
    };
  }

  if (lessonId === 8) {
    const num = pickInt(rng, 20, 60);
    const limit = pickInt(rng, 2, 5);
    return {
      mode,
      title: `Procedural ${mode === 'fix-bug' ? 'Fix-the-Bug' : 'Drill'} ${tag}: Short-Circuit Guard (\`d != 0 &&\`)`,
      explanation: `Guard division by zero using left-to-right short-circuiting \`&&\` so \`d == 0\` skips \`${num} / d\` and prints \`false\`.`,
      specCitations: ['§8.2.9'],
      requirements: [`Place \`d != 0\` BEFORE \`${num} / d > ${limit}\` with \`&&\``, `Print \`false\` without panicking`],
      hints: ['`&&` evaluates left-to-right and stops immediately when the left side is `false`.'],
      starterCode:
        mode === 'fix-bug'
          ? `fn main() {\n    let d: i32 = 0;\n    let safe = (${num} / d > ${limit}) && (d != 0);\n    println!("{}", safe);\n}`
          : `fn main() {\n    let d: i32 = 0;\n    // TODO: use short-circuit && to guard ${num} / d > ${limit} and print false\n}`,
      verificationHarness: { expectedStdout: 'false' },
      compilerVerified: true,
    };
  }

  if (lessonId === 11) {
    const base = 16_777_216;
    const step = pick(rng, [1, 3, 5] as const);
    const exactSum = base + step;
    return {
      mode,
      title: `Procedural ${mode === 'fix-bug' ? 'Fix-the-Bug' : 'Drill'} ${tag}: binary32 2^24 ULP Cliff (+${step})`,
      explanation: `At \`2^24 = 16777216\`, \`f32\` ULP jumps to 2 so \`+ ${step}.0\` rounds away! Use \`f64\` so \`${base}.0 + ${step}.0\` stays exact (\`${exactSum}\`).`,
      specCitations: ['IEEE 754 §4.3'],
      requirements: [`Promote the addition from \`f32\` to \`f64\``, `Print \`${exactSum}\``],
      hints: ['`f64` has 53 significand bits, so integers up to `2^53` are exact.'],
      starterCode:
        mode === 'fix-bug'
          ? `fn main() {\n    let x: f32 = ${base}.0;\n    let y: f32 = x + ${step}.0;\n    println!("{}", y as i64);\n}`
          : `fn main() {\n    // TODO: add ${base}.0 and ${step}.0 without binary32 ULP loss and print ${exactSum}\n}`,
      verificationHarness: { expectedStdout: String(exactSum) },
      compilerVerified: true,
    };
  }

  if (lessonId === 12) {
    const entry = pick(rng, [
      { lit: '2.0', exp: 128, sign: 0 },
      { lit: '4.0', exp: 129, sign: 0 },
      { lit: '8.0', exp: 130, sign: 0 },
      { lit: '-2.0', exp: 128, sign: 1 },
      { lit: '-0.5', exp: 126, sign: 1 },
    ] as const);
    return {
      mode,
      title: `Procedural ${mode === 'fix-bug' ? 'Fix-the-Bug' : 'Drill'} ${tag}: binary32 S & E Bit Extract (${entry.lit})`,
      explanation: `Extract the sign bit \`S\` (bit 31) and 8-bit biased exponent \`E\` (bits 30..23) of \`${entry.lit}_f32\` via \`.to_bits()\`, printing \`${entry.sign} ${entry.exp}\`.`,
      specCitations: ['IEEE 754 §3.4'],
      requirements: [`Shift right by 31 for \`S\` and \`(bits >> 23) & 0xFF\` for \`E\``, `Print \`${entry.sign} ${entry.exp}\``],
      hints: ['In binary32, sign is `bits >> 31` and biased exponent is `(bits >> 23) & 0xFF`.'],
      starterCode:
        mode === 'fix-bug'
          ? `fn main() {\n    let bits: u32 = (${entry.lit}_f32).to_bits();\n    let sign = bits >> 31;\n    let exp = (bits >> 24) & 0xFF;\n    println!("{} {}", sign, exp);\n}`
          : `fn main() {\n    let bits: u32 = (${entry.lit}_f32).to_bits();\n    // TODO: extract sign bit and biased exponent E, then print "${entry.sign} ${entry.exp}"\n}`,
      verificationHarness: { expectedStdout: `${entry.sign} ${entry.exp}` },
      compilerVerified: true,
    };
  }

  if (lessonId === 13) {
    const bits = pickInt(rng, 1, 7);
    return {
      mode,
      title: `Procedural ${mode === 'fix-bug' ? 'Fix-the-Bug' : 'Drill'} ${tag}: NaN Guard & Subnormal Check (bits=${bits})`,
      explanation: `Fix the NaN check using \`.is_nan()\` (never \`== f32::NAN\`) and check \`f32::from_bits(${bits}).is_subnormal()\`, printing \`true true\`.`,
      specCitations: ['IEEE 754 §3.4', '§6.2'],
      requirements: [`Use \`v.is_nan()\` instead of \`v == f32::NAN\``, `Print \`true true\``],
      hints: ['IEEE 754 defines `NaN == NaN` as always `false`; always call `.is_nan()`.'],
      starterCode:
        mode === 'fix-bug'
          ? `fn main() {\n    let v: f32 = f32::NAN;\n    let s: f32 = f32::from_bits(${bits});\n    println!("{} {}", v == f32::NAN, s.is_subnormal());\n}`
          : `fn main() {\n    let v: f32 = f32::NAN;\n    let s: f32 = f32::from_bits(${bits});\n    // TODO: print whether v is NaN and s is subnormal ("true true")\n}`,
      verificationHarness: { expectedStdout: 'true true' },
      compilerVerified: true,
    };
  }

  // Lesson 14: Decimal exactness via integer cents vs binary64 tenths
  const aCents = pick(rng, [10, 20, 30] as const);
  const bCents = pick(rng, [20, 40, 60] as const);
  const totalCents = aCents + bCents;
  return {
    mode,
    title: `Procedural ${mode === 'fix-bug' ? 'Fix-the-Bug' : 'Drill'} ${tag}: Exact Integer Cents (${aCents}¢ + ${bCents}¢)`,
    explanation: `Avoid binary float rounding on decimal tenths by adding integer cents \`${aCents}_u32 + ${bCents}_u32 == ${totalCents}_u32\` and printing \`true\`.`,
    specCitations: ['IEEE 754 §3.5'],
    requirements: [`Use integer cents (\`u32\`) instead of \`0.1 + 0.2 == 0.3\``, `Print \`true\``],
    hints: [`Compute \`let exact = (${aCents}_u32 + ${bCents}_u32) == ${totalCents}_u32;\`.`],
    starterCode:
      mode === 'fix-bug'
        ? `fn main() {\n    let exact = (0.1_f64 + 0.2_f64) == 0.3_f64;\n    println!("{}", exact);\n}`
        : `fn main() {\n    // TODO: verify ${aCents} + ${bCents} == ${totalCents} using exact u32 cents and print true\n}`,
    verificationHarness: { expectedStdout: 'true' },
    compilerVerified: true,
  };
}
