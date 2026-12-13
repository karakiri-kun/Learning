import { getMicroSkillsForLesson } from '../../data/microSkillGraph.ts';
import { LESSON_TO_PRIMARY_SKILL } from '../mastery/masteryModel.ts';
import type {
  DrillDifficulty,
  PredictChoice,
  PredictOutcomeCategory,
  PredictQuestion,
} from '../../types/workbench.ts';
import { createSeededRng, floatToIeee32Hex, pick, pickInt } from './proceduralRustTraces.ts';

type ChoiceSpec = { label: string; category: PredictOutcomeCategory };

function makeChoices(
  rng: () => number,
  correct: ChoiceSpec,
  distractors: readonly ChoiceSpec[]
): { choices: PredictChoice[]; correctChoiceId: string } {
  const unique: (ChoiceSpec & { isCorrect: boolean })[] = [{ ...correct, isCorrect: true }];
  const seen = new Set<string>([correct.label]);
  for (const d of distractors) {
    if (!seen.has(d.label) && unique.length < 4) {
      seen.add(d.label);
      unique.push({ ...d, isCorrect: false });
    }
  }
  while (unique.length < 4) {
    const fallbackLabel = `Runtime panic at index ${unique.length}`;
    if (!seen.has(fallbackLabel)) {
      seen.add(fallbackLabel);
      unique.push({ label: fallbackLabel, category: 'runtime-panic', isCorrect: false });
    }
  }
  for (let i = unique.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [unique[i], unique[j]] = [unique[j], unique[i]];
  }
  const ids = ['a', 'b', 'c', 'd'] as const;
  let correctChoiceId = 'a';
  const choices: PredictChoice[] = unique.map((item, idx) => {
    const id = ids[idx];
    if (item.isCorrect) correctChoiceId = id;
    return { id, label: item.label, category: item.category };
  });
  return { choices, correctChoiceId };
}

/**
 * Generates an instant 0ms deterministic procedural Predict-rustc question for Lessons 1..14.
 */
export function buildProceduralRustPredict(
  lessonId: number,
  seed: number,
  preferredMicroSkillId?: string
): PredictQuestion {
  const rng = createSeededRng(seed * 104729 + lessonId * 997);
  const kcs = getMicroSkillsForLesson(lessonId);
  const targetKc =
    kcs.find((kc) => kc.id === preferredMicroSkillId) ??
    kcs[Math.abs(seed) % Math.max(1, kcs.length)];
  const skillFocus = LESSON_TO_PRIMARY_SKILL[lessonId] ?? 'mutability-shadowing';
  const difficulty: DrillDifficulty = pick(rng, ['standard', 'edge-case']);
  const id = `proc-rust-predict-l${lessonId}-${seed}`;

  const assemble = (spec: {
    title: string;
    specRefs: string[];
    code: string;
    prompt: string;
    correct: ChoiceSpec;
    distractors: readonly ChoiceSpec[];
    explanation: string;
    propertyTakeaway: string;
    fallbackKc: string;
  }): PredictQuestion => {
    const { choices, correctChoiceId } = makeChoices(rng, spec.correct, spec.distractors);
    return {
      id,
      title: spec.title,
      lessons: [lessonId],
      skillFocus,
      difficulty,
      specRefs: spec.specRefs,
      code: spec.code,
      prompt: spec.prompt,
      choices,
      correctChoiceId,
      expectedOutcome: spec.correct.category,
      explanation: spec.explanation,
      propertyTakeaway: spec.propertyTakeaway,
      microSkillId: targetKc?.id ?? spec.fallbackKc,
      compilerVerified: true,
      source: 'ai',
    };
  };

  switch (lessonId) {
    case 1: {
      const n = pickInt(rng, 3, 17);
      const kcOrd = preferredMicroSkillId?.match(/-(\d)$/)?.[1];
      const useMutability = kcOrd === '1' || kcOrd === '3' ? true : kcOrd === '2' ? false : seed % 2 === 1;
      if (useMutability) {
        return assemble({
          title: `Procedural L1: Binding Mutability (${n})`,
          specRefs: ['§8.1', '§10.1'],
          code: `fn main() {\n    let score = ${n};\n    score = ${n + 4};\n    println!("{}", score);\n}`,
          prompt: 'Predict what rustc does when compiling and running this snippet.',
          correct: { label: 'Compile error: cannot assign twice to immutable variable', category: 'compile-error' },
          distractors: [
            { label: `Compiles and prints ${n + 4}`, category: 'compiles' },
            { label: `Compiles and prints ${n}`, category: 'compiles' },
            { label: 'Runtime panic on reassignment', category: 'runtime-panic' },
          ],
          explanation: `\`score\` was bound with \`let\` without \`mut\`, so reassigning \`score = ${n + 4}\` triggers E0384 at compile time.`,
          propertyTakeaway: 'Rust bindings are immutable by default; require `let mut` to reassign or `let` to shadow.',
          fallbackKc: 'kc-l1-1',
        });
      }
      const thr = n - 1;
      return assemble({
        title: `Procedural L1: Type-Changing Shadowing (${n})`,
        specRefs: ['§8.1'],
        code: `fn main() {\n    let v = ${n};\n    let v = v > ${thr};\n    println!("{}", v);\n}`,
        prompt: 'What happens when rustc compiles this shadowed binding?',
        correct: { label: 'Compiles and prints true', category: 'compiles' },
        distractors: [
          { label: 'Compile error: mismatched types (expected i32, found bool)', category: 'compile-error' },
          { label: `Compiles and prints ${n}`, category: 'compiles' },
          { label: 'Compile error: cannot shadow immutable variable', category: 'compile-error' },
        ],
        explanation: `Re-declaring \`let v\` shadows the \`i32\` binding with a new \`bool\` binding (${n} > ${thr} == true).`,
        propertyTakeaway: '`let` shadowing creates a new binding that can change type even without `mut`.',
        fallbackKc: 'kc-l1-2',
      });
    }
    case 2: {
      const a = pickInt(rng, 210, 250);
      const b = pickInt(rng, 20, 45);
      const wrap = (a + b) & 0xff;
      return assemble({
        title: `Procedural L2: wrapping_add on u8 (${a} + ${b})`,
        specRefs: ['§10.1.1'],
        code: `fn main() {\n    let a: u8 = ${a};\n    let b: u8 = ${b};\n    println!("{}", a.wrapping_add(b));\n}`,
        prompt: 'What does `wrapping_add` print?',
        correct: { label: `Compiles and prints ${wrap}`, category: 'compiles' },
        distractors: [
          { label: 'Compiles and prints 255', category: 'compiles' },
          { label: `Compiles and prints ${a + b}`, category: 'compiles' },
          { label: 'Runtime panic: attempt to add with overflow', category: 'runtime-panic' },
        ],
        explanation: `${a} + ${b} = ${a + b}; wrapping modulo 256 yields ${a + b} - 256 = ${wrap}.`,
        propertyTakeaway: '`wrapping_add` explicitly performs modular 2^N arithmetic without panicking in debug mode.',
        fallbackKc: 'kc-l2-2',
      });
    }
    case 3: {
      const chosen = pick(rng, [
        { ch: 'é', bytes: 2, codePoint: 233 },
        { ch: '€', bytes: 3, codePoint: 8364 },
        { ch: '🦀', bytes: 4, codePoint: 129408 },
      ] as const);
      return assemble({
        title: `Procedural L3: char Scalar Code Point & UTF-8 Width ('${chosen.ch}')`,
        specRefs: ['§10.1.2'],
        code: `fn main() {\n    let c: char = '${chosen.ch}';\n    println!("{} {}", c as u32, c.len_utf8());\n}`,
        prompt: 'Predict the two integers printed by this program.',
        correct: { label: `Compiles and prints ${chosen.codePoint} ${chosen.bytes}`, category: 'compiles' },
        distractors: [
          { label: `Compiles and prints ${chosen.bytes} ${chosen.bytes}`, category: 'compiles' },
          { label: `Compiles and prints 4 ${chosen.bytes}`, category: 'compiles' },
          { label: 'Compile error: character literal too wide for char', category: 'compile-error' },
        ],
        explanation: `Every \`char\` is a 4-byte Unicode scalar value (\`c as u32\` = ${chosen.codePoint}), while '${chosen.ch}' encodes in ${chosen.bytes} UTF-8 bytes.`,
        propertyTakeaway: 'Rust `char` is always a 4-byte Unicode scalar value (`u32` code point); UTF-8 length varies from 1 to 4 bytes.',
        fallbackKc: 'kc-l3-1',
      });
    }
    case 4: {
      const n = pickInt(rng, 7, 29);
      const kcOrd = preferredMicroSkillId?.match(/-(\d)$/)?.[1];
      const useMissingComma = kcOrd === '1' ? true : kcOrd === '2' || kcOrd === '3' ? false : seed % 2 === 1;
      if (useMissingComma) {
        return assemble({
          title: `Procedural L4: Missing 1-Tuple Comma (${n})`,
          specRefs: ['§10.2.1'],
          code: `fn main() {\n    let t = (${n});\n    println!("{}", t.0);\n}`,
          prompt: `What does rustc report for \`let t = (${n}); t.0\`?`,
          correct: { label: 'Compile error: no field `0` on type `{integer}`', category: 'compile-error' },
          distractors: [
            { label: `Compiles and prints ${n}`, category: 'compiles' },
            { label: 'Compiles and prints ()', category: 'compiles' },
            { label: 'Runtime panic: tuple index out of bounds', category: 'runtime-panic' },
          ],
          explanation: `Without a trailing comma, \`(${n})\` is just a parenthesized integer, not a 1-tuple \`(${n},)\`.`,
          propertyTakeaway: 'A 1-element tuple requires a trailing comma `(x,)` to distinguish it from grouping parentheses.',
          fallbackKc: 'kc-l4-1',
        });
      }
      const m = pickInt(rng, 2, 9);
      return assemble({
        title: `Procedural L4: Tuple Field Access & Sum (${n}, ${m})`,
        specRefs: ['§10.2.1'],
        code: `fn main() {\n    let t = ((${n},), ${m});\n    println!("{}", (t.0).0 + t.1);\n}`,
        prompt: 'What does this nested tuple expression print?',
        correct: { label: `Compiles and prints ${n + m}`, category: 'compiles' },
        distractors: [
          { label: 'Compile error: mismatched tuple arity', category: 'compile-error' },
          { label: `Compiles and prints ${n}`, category: 'compiles' },
          { label: `Compiles and prints ${m}`, category: 'compiles' },
        ],
        explanation: `\`t.0\` is the 1-tuple \`(${n},)\`, so \`(t.0).0\` is ${n}, and ${n} + ${m} = ${n + m}.`,
        propertyTakeaway: 'Nested tuple fields chain with `.0` (parenthesized as `(t.0).0` so lexer does not parse `0.0` as float).',
        fallbackKc: 'kc-l4-2',
      });
    }
    case 5: {
      const v = pickInt(rng, 2, 8);
      const len = pickInt(rng, 3, 6);
      const sumExpr = Array.from({ length: len }, (_, i) => `arr[${i}]`).join(' + ');
      return assemble({
        title: `Procedural L5: Array Repeat & Sum ([${v}; ${len}])`,
        specRefs: ['§10.2.2'],
        code: `fn main() {\n    let arr: [i32; ${len}] = [${v}; ${len}];\n    let sum: i32 = ${sumExpr};\n    println!("{}", sum);\n}`,
        prompt: 'What does this fixed-size array program print?',
        correct: { label: `Compiles and prints ${v * len}`, category: 'compiles' },
        distractors: [
          { label: `Compiles and prints ${v + len}`, category: 'compiles' },
          { label: 'Compile error: array index must be i32', category: 'compile-error' },
          { label: 'Runtime panic: index out of bounds', category: 'runtime-panic' },
        ],
        explanation: `\`[${v}; ${len}]\` creates ${len} copies of ${v}; their sum is ${v} × ${len} = ${v * len}.`,
        propertyTakeaway: 'Repeat syntax `[val; N]` fills all `N` elements with `val` and gives static type `[T; N]`.',
        fallbackKc: 'kc-l5-1',
      });
    }
    case 6: {
      const big = pickInt(rng, 260, 315);
      const mod = big & 0xff;
      return assemble({
        title: `Procedural L6: Explicit \`as u8\` Truncation (${big})`,
        specRefs: ['§8.2.9'],
        code: `fn main() {\n    let x: u16 = ${big};\n    println!("{}", x as u8);\n}`,
        prompt: 'What does `x as u8` output?',
        correct: { label: `Compiles and prints ${mod}`, category: 'compiles' },
        distractors: [
          { label: 'Compiles and prints 255', category: 'compiles' },
          { label: 'Runtime panic: integer cast overflow', category: 'runtime-panic' },
          { label: 'Compile error: narrowing cast forbidden', category: 'compile-error' },
        ],
        explanation: `\`as u8\` truncates to the low 8 bits: ${big} mod 256 = ${mod}.`,
        propertyTakeaway: 'Narrowing integer `as` casts silently keep only the lowest N bits (modulo 2^N).',
        fallbackKc: 'kc-l6-2',
      });
    }
    case 7: {
      const k = pickInt(rng, 2, 6);
      const odd = 2 * k + 1;
      return assemble({
        title: `Procedural L7: Negative Integer / and % (-${odd} / 2)`,
        specRefs: ['§8.2.3'],
        code: `fn main() {\n    println!("{} {}", -${odd} / 2, -${odd} % 2);\n}`,
        prompt: `What quotient and remainder does Rust compute for \`-${odd} / 2\` and \`-${odd} % 2\`?`,
        correct: { label: `Compiles and prints ${-k} -1`, category: 'compiles' },
        distractors: [
          { label: `Compiles and prints ${-(k + 1)} 1`, category: 'compiles' },
          { label: `Compiles and prints ${-k} 1`, category: 'compiles' },
          { label: 'Runtime panic: signed division overflow', category: 'runtime-panic' },
        ],
        explanation: `Rust truncates division toward zero: -${odd} / 2 = ${-k}, and remainder keeps the dividend sign: -${odd} % 2 = -1.`,
        propertyTakeaway: 'Rust `/` truncates toward zero and `%` keeps the sign of the left operand.',
        fallbackKc: 'kc-l7-2',
      });
    }
    case 8: {
      const x = pickInt(rng, 4, 15);
      return assemble({
        title: `Procedural L8: Lazy \`&&\` Guard Against Zero (${x})`,
        specRefs: ['§8.2.5'],
        code: `fn main() {\n    let d = 0;\n    let ok = d != 0 && (${x} / d > 0);\n    println!("{}", ok);\n}`,
        prompt: 'Does this expression panic or print a boolean?',
        correct: { label: 'Compiles and prints false', category: 'compiles' },
        distractors: [
          { label: 'Runtime panic: attempt to divide by zero', category: 'runtime-panic' },
          { label: 'Compiles and prints true', category: 'compiles' },
          { label: 'Compile error: division by zero constant', category: 'compile-error' },
        ],
        explanation: `Because \`d != 0\` is \`false\`, lazy \`&&\` short-circuits and never evaluates \`${x} / d\`.`,
        propertyTakeaway: 'Short-circuit `&&` skips evaluating the right operand whenever the left operand is `false`.',
        fallbackKc: 'kc-l8-2',
      });
    }
    case 9: {
      const a = pickInt(rng, 2, 5);
      const b = pickInt(rng, 2, 4);
      const xorAns = a ^ b;
      const powAns = Math.pow(a, b);
      return assemble({
        title: `Procedural L9: \`^\` Is Bitwise XOR, Not Power (${a} ^ ${b})`,
        specRefs: ['§8.2.3'],
        code: `fn main() {\n    let r: u32 = ${a} ^ ${b};\n    println!("{}", r);\n}`,
        prompt: 'What integer does `^` produce in Rust?',
        correct: { label: `Compiles and prints ${xorAns}`, category: 'compiles' },
        distractors: [
          { label: `Compiles and prints ${powAns}`, category: 'compiles' },
          { label: `Compiles and prints ${a & b}`, category: 'compiles' },
          { label: 'Compile error: `^` requires float operands', category: 'compile-error' },
        ],
        explanation: `In Rust, \`^\` is bitwise XOR (NOT exponentiation ${powAns}): ${a} XOR ${b} = ${xorAns}.`,
        propertyTakeaway: '`^` is bitwise XOR in Rust; use `.pow()` for exponentiation.',
        fallbackKc: 'kc-l9-3',
      });
    }
    case 10: {
      const shift = pickInt(rng, 1, 3);
      const val = pickInt(rng, 0x24, 0x6f);
      const ans = (val >>> shift) & 0x07;
      return assemble({
        title: 'Procedural L10: Shift-and-Mask Field Extract',
        specRefs: ['§8.2.3'],
        code: `fn main() {\n    let w: u8 = 0x${val.toString(16).toUpperCase()};\n    println!("{}", (w >> ${shift}) & 0x07);\n}`,
        prompt: 'What 3-bit value is extracted?',
        correct: { label: `Compiles and prints ${ans}`, category: 'compiles' },
        distractors: [
          { label: `Compiles and prints ${val & 0x07}`, category: 'compiles' },
          { label: `Compiles and prints ${val >>> shift}`, category: 'compiles' },
          { label: 'Compile error: shift count must be u8', category: 'compile-error' },
        ],
        explanation: `0x${val.toString(16).toUpperCase()} >> ${shift} = ${val >>> shift}; masking with \`& 0x07\` (low 3 bits) gives ${ans}.`,
        propertyTakeaway: '`(word >> k) & ((1 << width) - 1)` extracts a `width`-bit field starting at bit `k`.',
        fallbackKc: 'kc-l10-2',
      });
    }
    case 11: {
      const k = pickInt(rng, 1, 4);
      const step = Math.pow(2, k - 24);
      const base = Math.pow(2, k);
      return assemble({
        title: `Procedural L11: Half-ULP Ties-to-Even Absorption at ${base}.0_f32`,
        specRefs: ['IEEE 754 §3.3'],
        code: `fn main() {\n    let x: f32 = ${base}.0;\n    let half_ulp: f32 = ${step};\n    println!("{}", (x + half_ulp) == x);\n}`,
        prompt: 'Under roundTiesToEven, does adding half an ULP to an even-LSB power of two change `x`?',
        correct: { label: 'Compiles and prints true', category: 'compiles' },
        distractors: [
          { label: 'Compiles and prints false', category: 'compiles' },
          { label: 'Compile error: cannot compare f32 values', category: 'compile-error' },
          { label: 'Runtime panic: precision underflow', category: 'runtime-panic' },
        ],
        explanation: `At ${base}.0 = 2^${k}, ULP = 2^${k - 23} and LSB is 0 (even), so adding half an ULP (2^${k - 24}) rounds back to ${base}.0!`,
        propertyTakeaway: 'Adding half-ULP to an even-significand float ties halfway and rounds back to the even neighbor.',
        fallbackKc: 'kc-l11-1',
      });
    }
    case 12: {
      const v = pick(rng, [1.0, 2.0, 4.0, 8.0, 0.5] as const);
      const info = floatToIeee32Hex(v);
      return assemble({
        title: `Procedural L12: Biased Exponent Field of ${v}_f32`,
        specRefs: ['IEEE 754 §3.4'],
        code: `fn main() {\n    let bits = (${v}_f32).to_bits();\n    let biased_e = (bits >> 23) & 0xFF;\n    println!("{}", biased_e);\n}`,
        prompt: 'What 8-bit biased exponent E is printed?',
        correct: { label: `Compiles and prints ${info.expBits}`, category: 'compiles' },
        distractors: [
          { label: `Compiles and prints ${info.expBits - 127}`, category: 'compiles' },
          { label: `Compiles and prints ${info.expBits + 1}`, category: 'compiles' },
          { label: 'Compiles and prints 127', category: 'compiles' },
        ],
        explanation: `For ${v} = 2^(${info.expBits - 127}), the binary32 biased exponent is E = (${info.expBits - 127}) + 127 = ${info.expBits}.`,
        propertyTakeaway: 'binary32 stores exponent `e` as unsigned `E = e + 127` in bits 30..23.',
        fallbackKc: 'kc-l12-1',
      });
    }
    case 13: {
      const bits = pickInt(rng, 1, 9);
      return assemble({
        title: 'Procedural L13: Subnormal Detection & NaN Reflexivity',
        specRefs: ['IEEE 754 §3.4', '§6.2'],
        code: `fn main() {\n    let s = f32::from_bits(${bits});\n    println!("{} {}", s.is_subnormal(), f32::NAN == f32::NAN);\n}`,
        prompt: 'What two booleans are printed?',
        correct: { label: 'Compiles and prints true false', category: 'compiles' },
        distractors: [
          { label: 'Compiles and prints true true', category: 'compiles' },
          { label: 'Compiles and prints false false', category: 'compiles' },
          { label: 'Runtime panic: invalid subnormal bit pattern', category: 'runtime-panic' },
        ],
        explanation: `Bit pattern ${bits} has E=0, T=${bits}≠0 (subnormal → \`true\`), while \`NaN == NaN\` is always \`false\`.`,
        propertyTakeaway: 'Subnormals have `E = 0, T ≠ 0`; NaN is unordered so `NaN == NaN` is always `false`.',
        fallbackKc: 'kc-l13-2',
      });
    }
    default: {
      const kcOrd = preferredMicroSkillId?.match(/-(\d)$/)?.[1];
      if (kcOrd === '3' || (!kcOrd && seed % 3 === 2)) {
        const num = pickInt(rng, 2, 9);
        return assemble({
          title: `Procedural L14: Signed Infinity (${num}.0 / 0.0)`,
          specRefs: ['IEEE 754 §6.1'],
          code: `fn main() {\n    let inf = ${num}.0_f32 / 0.0_f32;\n    println!("{} {}", inf.is_infinite(), inf > 0.0);\n}`,
          prompt: 'What does dividing a positive float by 0.0 produce in IEEE 754?',
          correct: { label: 'Compiles and prints true true', category: 'compiles' },
          distractors: [
            { label: 'Runtime panic: attempt to divide by zero', category: 'runtime-panic' },
            { label: 'Compiles and prints false false', category: 'compiles' },
            { label: 'Compile error: division by zero float literal', category: 'compile-error' },
          ],
          explanation: `Unlike integer division (which panics), IEEE 754 float division \`${num}.0 / 0.0\` produces \`+inf\`, so \`is_infinite()\` and \`inf > 0.0\` are both \`true\`.`,
          propertyTakeaway: 'IEEE 754 floating-point division by `0.0` yields `±inf` rather than panicking.',
          fallbackKc: 'kc-l14-3',
        });
      }
      const dyadic = pick(rng, [
        { a: '0.125', b: '0.25', sum: '0.375' },
        { a: '0.25', b: '0.5', sum: '0.75' },
        { a: '0.5', b: '0.125', sum: '0.625' },
      ] as const);
      const dec = pick(rng, [
        { a: '0.1', b: '0.2', sum: '0.3' },
        { a: '0.1', b: '0.7', sum: '0.8' },
        { a: '0.2', b: '0.4', sum: '0.6' },
      ] as const);
      return assemble({
        title: `Procedural L14: Binary Fraction Exactness (${dec.a}+${dec.b} vs ${dyadic.a}+${dyadic.b})`,
        specRefs: ['IEEE 754 §3.5'],
        code: `fn main() {\n    let a = (${dec.a}_f64 + ${dec.b}_f64) == ${dec.sum}_f64;\n    let b = (${dyadic.a}_f64 + ${dyadic.b}_f64) == ${dyadic.sum}_f64;\n    println!("{} {}", a, b);\n}`,
        prompt: 'Which comparison is exact in binary64?',
        correct: { label: 'Compiles and prints false true', category: 'compiles' },
        distractors: [
          { label: 'Compiles and prints true true', category: 'compiles' },
          { label: 'Compiles and prints false false', category: 'compiles' },
          { label: 'Compiles and prints true false', category: 'compiles' },
        ],
        explanation: `${dec.a} and ${dec.b} repeat infinitely in base 2 so \`a\` is \`false\`, whereas ${dyadic.a} and ${dyadic.b} are exact dyadic fractions (k / 2^m) so \`b\` is \`true\`.`,
        propertyTakeaway: 'Dyadic fractions (k / 2^m) are exact in binary floating-point; decimal tenths like 0.1 are not.',
        fallbackKc: 'kc-l14-1',
      });
    }
  }
}
