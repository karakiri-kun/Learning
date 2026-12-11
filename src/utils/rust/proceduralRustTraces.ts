import type { PredictOutcomeCategory } from '../../types/workbench.ts';

export interface ProceduralRustTrace {
  readonly title: string;
  readonly code: string;
  readonly expectedVerdict: PredictOutcomeCategory;
  readonly verdictLabel: string;
  readonly stdoutOrError: string;
  readonly traceSteps: readonly string[];
  readonly trapSpotlight: string;
  readonly takeaway: string;
}

export function createSeededRng(seed: number): () => number {
  let state = (Math.trunc(seed) ^ 0x9e3779b9) >>> 0;
  if (state === 0) state = 0x6d2b79f5;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function pick<T>(rng: () => number, items: readonly T[]): T {
  return items[Math.floor(rng() * items.length) % items.length];
}

export function pickInt(rng: () => number, min: number, max: number): number {
  return min + Math.floor(rng() * (max - min + 1));
}

export function floatToIeee32Hex(val: number): {
  hex: string;
  sign: number;
  expBits: number;
  fracHex: string;
} {
  const buf = new ArrayBuffer(4);
  const view = new DataView(buf);
  view.setFloat32(0, val, false);
  const bits = view.getUint32(0, false);
  const sign = (bits >>> 31) & 1;
  const expBits = (bits >>> 23) & 0xff;
  const frac = bits & 0x7fffff;
  return {
    hex: `0x${bits.toString(16).toUpperCase().padStart(8, '0')}`,
    sign,
    expBits,
    fracHex: `0x${frac.toString(16).toUpperCase().padStart(6, '0')}`,
  };
}

/**
 * Generates a freshly parameterized worked Rust trace for any of Lessons 1..14.
 */
export function buildRustTraceForLesson(lessonId: number, seed: number): ProceduralRustTrace {
  const rng = createSeededRng(seed * 7919 + lessonId * 313);
  const vName = pick(rng, ['score', 'count', 'level', 'reading', 'quota', 'delta']);

  switch (lessonId) {
    case 1: {
      const n = pickInt(rng, 4, 19);
      if (rng() > 0.4) {
        return {
          title: `Shadowing \`${vName}\` across types (int → bool)`,
          code: `fn main() {\n    let ${vName} = ${n};\n    let ${vName} = ${vName} > ${n - 2};\n    println!("{} {}", ${vName}, !${vName});\n}`,
          expectedVerdict: 'compiles',
          verdictLabel: 'Compiles & prints',
          stdoutOrError: 'true false',
          traceSteps: [
            `Line 2 binds immutable \`${vName}: i32 = ${n}\`.`,
            `Line 3 introduces a NEW binding with \`let\` (shadowing) of type \`bool\` (${n} > ${n - 2} is \`true\`).`,
            `Line 4 prints \`true\` and logical NOT \`!true\` → \`false\`.`,
          ],
          trapSpotlight: `Replacing \`let ${vName} = ...\` with \`${vName} = ...\` fails twice: immutability (E0384) AND type mismatch (E0308).`,
          takeaway: '`let` shadowing creates a brand-new variable that may even change type; `mut` only mutates values of the same type.',
        };
      }
      return {
        title: `Immutability trap on \`${vName}\``,
        code: `fn main() {\n    let ${vName} = ${n};\n    ${vName} = ${n + 5};\n    println!("{}", ${vName});\n}`,
        expectedVerdict: 'compile-error',
        verdictLabel: 'Compile error (E0384)',
        stdoutOrError: `error[E0384]: cannot assign twice to immutable variable \`${vName}\``,
        traceSteps: [
          `Line 2 binds \`${vName}\` without \`mut\`, so rustc marks it read-only.`,
          `Line 3 tries to reassign \`${vName} = ${n + 5}\` without \`let\`.`,
          `rustc rejects at compile time with E0384 before any binary is built.`,
        ],
        trapSpotlight: `Unlike Python/JS, Rust bindings are immutable by default — add \`mut\` or shadow with \`let\`.`,
        takeaway: 'Every `let` binding is immutable unless explicitly marked `let mut` or shadowed with a new `let`.',
      };
    }
    case 2: {
      const a = pickInt(rng, 190, 245);
      const b = pickInt(rng, 25, 60);
      const wrapped = (a + b) & 0xff;
      return {
        title: `Explicit wrapping vs saturating \`u8\` addition (${a} + ${b})`,
        code: `fn main() {\n    let x: u8 = ${a};\n    let y: u8 = ${b};\n    println!("wrap={} sat={}", x.wrapping_add(y), x.saturating_add(y));\n}`,
        expectedVerdict: 'compiles',
        verdictLabel: 'Compiles & prints',
        stdoutOrError: `wrap=${wrapped} sat=255`,
        traceSteps: [
          `Exact mathematical sum is ${a} + ${b} = ${a + b}, which exceeds \`u8::MAX\` (255).`,
          `\`wrapping_add\` reduces modulo 256: ${a + b} - 256 = ${wrapped}.`,
          `\`saturating_add\` clamps at the ceiling \`u8::MAX\` = 255.`,
        ],
        trapSpotlight: `Plain \`x + y\` panics in debug builds (attempt to add with overflow) and wraps silently in release builds!`,
        takeaway: 'Never rely on plain `+` near integer bounds; choose `checked_add`, `wrapping_add`, or `saturating_add`.',
      };
    }
    case 3: {
      const pairs = [
        { ch: 'A', cp: 'U+0041', bytes: 1 },
        { ch: 'é', cp: 'U+00E9', bytes: 2 },
        { ch: 'π', cp: 'U+03C0', bytes: 2 },
        { ch: '€', cp: 'U+20AC', bytes: 3 },
        { ch: '🦀', cp: 'U+1F980', bytes: 4 },
      ] as const;
      const item = pick(rng, pairs);
      return {
        title: `4-byte \`char\` vs UTF-8 \`len_utf8()\` for '${item.ch}'`,
        code: `fn main() {\n    let c: char = '${item.ch}';\n    println!("mem={} utf8={}", std::mem::size_of_val(&c), c.len_utf8());\n}`,
        expectedVerdict: 'compiles',
        verdictLabel: 'Compiles & prints',
        stdoutOrError: `mem=4 utf8=${item.bytes}`,
        traceSteps: [
          `'${item.ch}' is Unicode scalar ${item.cp}.`,
          `In memory, EVERY Rust \`char\` occupies exactly 4 bytes (UTF-32 scalar).`,
          `When encoded in UTF-8 (inside \`&str\` / \`String\`), '${item.ch}' uses ${item.bytes} byte${item.bytes === 1 ? '' : 's'}.`,
        ],
        trapSpotlight: `Single quotes '${item.ch}' denote a \`char\`, whereas double quotes "${item.ch}" denote a \`&str\` slice.`,
        takeaway: 'Every Rust `char` is 4 bytes in memory, while its UTF-8 string encoding takes 1–4 bytes.',
      };
    }
    case 4: {
      const x = pickInt(rng, 3, 18);
      const y = pickInt(rng, 20, 49);
      return {
        title: `1-element tuple trailing comma & destructuring (${x}, ${y})`,
        code: `fn main() {\n    let single = (${x},);\n    let pair = (single.0, ${y});\n    let (a, b) = pair;\n    println!("{} {}", a, b - a);\n}`,
        expectedVerdict: 'compiles',
        verdictLabel: 'Compiles & prints',
        stdoutOrError: `${x} ${y - x}`,
        traceSteps: [
          `\`(${x},)\` has a trailing comma, so its type is the 1-tuple \`(i32,)\` (not bare \`i32\`).`,
          `\`single.0\` accesses index 0 → ${x}, building \`pair = (${x}, ${y})\`.`,
          `Destructuring \`let (a, b) = pair;\` binds a=${x}, b=${y}, printing \`${x} ${y - x}\`.`,
        ],
        trapSpotlight: `Omitting the trailing comma in \`(${x})\` makes it plain parenthesized \`i32\`, so \`.0\` fails to compile!`,
        takeaway: '1-element tuples require a trailing comma `(val,)`; empty tuple `()` is the unit type.',
      };
    }
    case 5: {
      const val = pickInt(rng, 2, 9);
      const len = pickInt(rng, 4, 7);
      const idx = pickInt(rng, 1, len - 1);
      return {
        title: `Fixed-size array repeat syntax [${val}; ${len}]`,
        code: `fn main() {\n    let mut buf: [i32; ${len}] = [${val}; ${len}];\n    buf[${idx}] = ${val * 3};\n    println!("len={} at{}={}", buf.len(), ${idx}, buf[${idx}]);\n}`,
        expectedVerdict: 'compiles',
        verdictLabel: 'Compiles & prints',
        stdoutOrError: `len=${len} at${idx}=${val * 3}`,
        traceSteps: [
          `\`[${val}; ${len}]\` initializes all ${len} slots to ${val} with compile-time type \`[i32; ${len}]\`.`,
          `Updating \`buf[${idx}]\` mutates slot ${idx} (valid since ${idx} < ${len}).`,
          `Output prints \`len=${len} at${idx}=${val * 3}\`.`,
        ],
        trapSpotlight: `Indexing \`buf[${len}]\` panics at runtime (or fails const check) because valid indices are \`0..${len - 1}\`.`,
        takeaway: 'Array length is part of the static type `[T; N]`, and indexing must use `usize` in `0..N`.',
      };
    }
    case 6: {
      const big = pickInt(rng, 257, 310);
      const truncated = big & 0xff;
      return {
        title: `Lossy \`as\` truncation (${big}_u16 as u8)`,
        code: `fn main() {\n    let wide: u16 = ${big};\n    let narrow = wide as u8;\n    println!("{} -> {}", wide, narrow);\n}`,
        expectedVerdict: 'compiles',
        verdictLabel: 'Compiles & prints',
        stdoutOrError: `${big} -> ${truncated}`,
        traceSteps: [
          `Rust refuses implicit integer narrowing, requiring explicit \`as u8\`.`,
          `\`as u8\` keeps only the lowest 8 bits: ${big} mod 256 = ${truncated}.`,
          `Unlike checked conversions (\`u8::try_from\`), \`as\` never panics on truncation.`,
        ],
        trapSpotlight: `Casting a negative \`i32\` to \`u32\` reinterprets its two's-complement bit pattern rather than clamping to 0.`,
        takeaway: 'Rust has zero implicit numeric coercions; `as` truncates silently while `TryFrom` catches out-of-range values.',
      };
    }
    case 7: {
      const a = pickInt(rng, 2, 6);
      const b = pickInt(rng, 3, 7);
      const c = pickInt(rng, 2, 5);
      const res = a + b * c;
      return {
        title: `Operator precedence & integer division (${a} + ${b} * ${c})`,
        code: `fn main() {\n    let p = ${a} + ${b} * ${c};\n    let q = -${b * 2 + 1} / 2;\n    println!("p={} q={}", p, q);\n}`,
        expectedVerdict: 'compiles',
        verdictLabel: 'Compiles & prints',
        stdoutOrError: `p=${res} q=${-b}`,
        traceSteps: [
          `\`*\` binds tighter than \`+\`: ${b} * ${c} = ${b * c}, then + ${a} = ${res}.`,
          `Signed integer division truncates toward ZERO (not −∞): -${b * 2 + 1} / 2 = ${-b}.`,
          `Prints \`p=${res} q=${-b}\`.`,
        ],
        trapSpotlight: `Unlike Python's \`//\` floor division, Rust's \`/\` truncates toward zero: \`-7 / 2 == -3\`, not \`-4\`.`,
        takeaway: 'Rust integer division truncates toward zero, and `*`/`/`/`%` bind tighter than `+`/`-`.',
      };
    }
    case 8: {
      const x = pickInt(rng, 5, 14);
      return {
        title: `Short-circuit \`&&\` and \`||\` evaluation guard`,
        code: `fn main() {\n    let denom = 0;\n    let safe = denom != 0 && (${x} / denom > 1);\n    let ready = true || (${x} / denom > 1);\n    println!("{} {}", safe, ready);\n}`,
        expectedVerdict: 'compiles',
        verdictLabel: 'Compiles & prints',
        stdoutOrError: 'false true',
        traceSteps: [
          `In \`safe\`, \`denom != 0\` is \`false\`, so \`&&\` short-circuits and NEVER evaluates \`${x} / 0\`.`,
          `In \`ready\`, the left operand is \`true\`, so \`||\` short-circuits and skips the right operand.`,
          `Both expressions succeed safely without a divide-by-zero panic.`,
        ],
        trapSpotlight: `Using bitwise \`&\` or \`|\` on booleans evaluates BOTH sides eagerly and would panic on \`${x} / 0\`!`,
        takeaway: '`&&` and `||` short-circuit lazily; `&` and `|` always evaluate both operands.',
      };
    }
    case 9: {
      const hi = pickInt(rng, 10, 15);
      const lo = pickInt(rng, 1, 9);
      const byte = (hi << 4) | lo;
      const hex = `0x${byte.toString(16).toUpperCase().padStart(2, '0')}`;
      const bin = `0b${hi.toString(2).padStart(4, '0')}_${lo.toString(2).padStart(4, '0')}`;
      const xorVal = hi ^ lo;
      return {
        title: `Nibble-to-hex grouping (${bin} == ${hex}) & \`^\` XOR`,
        code: `fn main() {\n    let byte: u8 = ${bin};\n    let xor_res = ${hi} ^ ${lo};\n    println!("hex=0x{:02X} xor={}", byte, xor_res);\n}`,
        expectedVerdict: 'compiles',
        verdictLabel: 'Compiles & prints',
        stdoutOrError: `hex=${hex} xor=${xorVal}`,
        traceSteps: [
          `High nibble \`${hi.toString(2).padStart(4, '0')}\` = ${hi} (0x${hi.toString(16).toUpperCase()}), low nibble \`${lo.toString(2).padStart(4, '0')}\` = ${lo}.`,
          `Combined byte equals \`${hex}\` (${byte} decimal).`,
          `\`^\` in Rust is bitwise XOR (NOT exponentiation): ${hi} ^ ${lo} = ${xorVal}.`,
        ],
        trapSpotlight: `Writing \`2 ^ 3\` in Rust computes \`2 XOR 3 = 1\`, NOT \`8\` — use \`2_i32.pow(3)\` for powers!`,
        takeaway: 'Every 4 binary bits map directly to 1 hex digit, and `^` is bitwise XOR rather than power.',
      };
    }
    case 10: {
      const shift = pickInt(rng, 2, 4);
      const raw = pickInt(rng, 0x35, 0x7e);
      const extracted = (raw >>> shift) & 0x0f;
      return {
        title: `Bitfield extract: (0x${raw.toString(16).toUpperCase()} >> ${shift}) & 0x0F`,
        code: `fn main() {\n    let packed: u8 = 0x${raw.toString(16).toUpperCase()};\n    let field = (packed >> ${shift}) & 0x0F;\n    println!("field={}", field);\n}`,
        expectedVerdict: 'compiles',
        verdictLabel: 'Compiles & prints',
        stdoutOrError: `field=${extracted}`,
        traceSteps: [
          `\`packed\` = 0x${raw.toString(16).toUpperCase()} = 0b${raw.toString(2).padStart(8, '0')}.`,
          `Unsigned right-shift \`>> ${shift}\` moves bits right with zero-fill → ${raw >>> shift}.`,
          `Masking \`& 0x0F\` keeps the bottom 4 bits → \`${extracted}\`.`,
        ],
        trapSpotlight: `Bitwise \`&\` has LOWER precedence than \`==\` in Rust — always parenthesize \`(x & mask) == target\`.`,
        takeaway: 'Extract any bitfield cleanly with `(word >> offset) & mask`, always parenthesizing around `==`.',
      };
    }
    case 11: {
      const k = pickInt(rng, 0, 3);
      const base = Math.pow(2, k);
      const ulpExp = k - 23;
      return {
        title: `Quantum / ULP spacing at ${base}.0_f32 (2^${ulpExp})`,
        code: `fn main() {\n    let x: f32 = ${base}.0;\n    let next = f32::from_bits(x.to_bits() + 1);\n    println!("bits_diff={} ulp={:e}", next.to_bits() - x.to_bits(), next - x);\n}`,
        expectedVerdict: 'compiles',
        verdictLabel: 'Compiles & prints',
        stdoutOrError: `bits_diff=1 ulp=${Math.pow(2, ulpExp).toExponential()}`,
        traceSteps: [
          `At x = ${base}.0 = 2^${k}, the binary32 exponent is e = ${k}.`,
          `Adding 1 to \`x.to_bits()\` steps to the very next representable float (+1 ULP).`,
          `The ULP gap equals 2^(e − 23) = 2^(${ulpExp}).`,
        ],
        trapSpotlight: `ULP scales with magnitude: doubling x doubles the gap between adjacent floats.`,
        takeaway: 'In binary32, `ulp(2^k) = 2^(k - 23)` and adding 1 to `.to_bits()` steps by 1 ULP for positive finite floats.',
      };
    }
    case 12: {
      const val = pick(rng, [1.5, -2.5, 3.25, -6.5, 12.5, -0.75] as const);
      const info = floatToIeee32Hex(val);
      return {
        title: `Decoding binary32 fields of ${val}_f32`,
        code: `fn main() {\n    let bits = (${val}_f32).to_bits();\n    let sign = bits >> 31;\n    let exp = (bits >> 23) & 0xFF;\n    println!("s={} E={} hex=0x{:08X}", sign, exp, bits);\n}`,
        expectedVerdict: 'compiles',
        verdictLabel: 'Compiles & prints',
        stdoutOrError: `s=${info.sign} E=${info.expBits} hex=${info.hex}`,
        traceSteps: [
          `Sign bit s = ${info.sign} (${val < 0 ? 'negative' : 'positive'}).`,
          `Biased exponent E = e + 127 = ${info.expBits} (so unbiased e = ${info.expBits - 127}).`,
          `Full 32-bit IEEE 754 word is \`${info.hex}\`.`,
        ],
        trapSpotlight: `Normal numbers ALWAYS have an implicit leading \`1.\` bit that is NOT stored in the 23-bit fraction field.`,
        takeaway: 'binary32 packs 1 sign bit, 8 biased exponent bits (bias 127), and 23 explicit trailing significand bits.',
      };
    }
    case 13: {
      const subBits = pickInt(rng, 1, 7);
      return {
        title: `Subnormal vs NaN bit patterns (raw bits = ${subBits})`,
        code: `fn main() {\n    let sub = f32::from_bits(${subBits});\n    let nan = f32::NAN;\n    println!("subnormal={} nan_eq={}", sub.is_subnormal(), nan == nan);\n}`,
        expectedVerdict: 'compiles',
        verdictLabel: 'Compiles & prints',
        stdoutOrError: 'subnormal=true nan_eq=false',
        traceSteps: [
          `Raw bit pattern ${subBits} has E = 0 and nonzero fraction T = ${subBits} → subnormal!`,
          `Subnormals drop the hidden 1 (using \`0.T × 2^-126\`) for gradual underflow.`,
          `IEEE 754 mandates \`NaN == NaN\` is ALWAYS \`false\` — use \`.is_nan()\`.`,
        ],
        trapSpotlight: `Checking \`x == f32::NAN\` ALWAYS returns \`false\`, even when \`x\` IS NaN!`,
        takeaway: 'E = 0 with T ≠ 0 is subnormal; E = 255 with T ≠ 0 is NaN, and `NaN != NaN`.',
      };
    }
    default: {
      const tenths = pickInt(rng, 1, 4);
      const scaled = tenths * 10;
      return {
        title: `Why binary float ${tenths / 10} + 0.2 drifts vs integer decimal cents`,
        code: `fn main() {\n    let bin_eq = (0.1_f64 + 0.2_f64) == 0.3_f64;\n    let cents: i64 = ${scaled} + 20;\n    println!("bin_eq={} cents={}", bin_eq, cents);\n}`,
        expectedVerdict: 'compiles',
        verdictLabel: 'Compiles & prints',
        stdoutOrError: `bin_eq=false cents=${scaled + 20}`,
        traceSteps: [
          `0.1 = 1/10 has factor 5 in the denominator, so it repeats forever in base 2.`,
          `Rounding 0.1 and 0.2 in binary64 yields 0.30000000000000004 ≠ 0.3.`,
          `Exact base-10 scaled integers (cents = ${scaled + 20}) or IEEE decimal64 avoid binary rounding drift.`,
        ],
        trapSpotlight: `Never compare financial binary floats with \`==\`; store integer minor units or decimal formats.`,
        takeaway: 'Only fractions whose reduced denominator is a power of 2 are exact in binary32/binary64.',
      };
    }
  }
}
