import type {
  CampExactRecallChallenge,
  CampExplainWhyChallenge,
  CampSpotFaultChallenge,
  CampVerdictChallenge,
} from './campNuances.ts';

export const IEEE754_VERDICT_BLITZ: readonly CampVerdictChallenge[] = [
  {
    id: 'camp-vb-ieee754-f32-cliff',
    microSkillId: 'kc-l11-3',
    format: 'verdict-blitz',
    nuanceId: 'ieee754-radix2-precision-cliff',
    title: 'Precision Cliff `16_777_216.0_f32 == 16_777_217.0_f32`',
    lessons: [2, 7, 9, 11],
    skillFocus: 'ieee754-formats-bits',
    difficulty: 'edge-case',
    specRefs: ['IEEE 754 §3.3', 'Table 3.2'],
    code: `fn main() {\n    let a: f32 = 16_777_216.0_f32;\n    let b: f32 = 16_777_217.0_f32;\n    println!("{}", a == b);\n}`,
    prompt: 'Does this compile and print `true`, print `false`, or fail to compile?',
    expectedOutcome: 'compiles',
    observedOutput: 'true',
    explanation:
      'In IEEE 754 Table 3.2, `binary32` (`f32`) has `p = 24` bits of precision (`2^24 = 16,777,216`). At `e = 24`, the quantum step `2^(e - 23)` is `2`, so `16,777,217.0_f32` rounds to even (`16,777,216.0_f32`) and `a == b` prints `true`.',
    propertyTakeaway:
      '`binary32` (`p = 24`) cannot distinguish `2^24 + 1` from `2^24` because adjacent floats at `e = 24` are spaced by `2`.',
    source: 'curated',
    compilerVerified: true,
  },
  {
    id: 'camp-vb-ieee754-to-bits-width-mismatch',
    microSkillId: 'kc-l12-1',
    format: 'verdict-blitz',
    nuanceId: 'ieee754-biased-exp-hidden-bit',
    title: 'Binding `f64::to_bits()` Into a `u32` Variable',
    lessons: [2, 10, 12],
    skillFocus: 'ieee754-formats-bits',
    difficulty: 'standard',
    specRefs: ['IEEE 754 §3.6 Table 3.5', '§10.1.2'],
    code: `fn main() {\n    let val: f64 = 1.5_f64;\n    let bits: u32 = val.to_bits();\n    println!("{}", bits);\n}`,
    prompt: 'How does `rustc` handle `let bits: u32 = val.to_bits();` when `val` is `f64`?',
    expectedOutcome: 'compile-error',
    observedOutput: 'error[E0308]: mismatched types: expected `u32`, found `u64`',
    explanation:
      '`f64` is IEEE 754 `binary64` (`k = 64` bits: `1 + 11 + 52`), so `val.to_bits()` returns a 64-bit `u64` that cannot bind to `u32` without an explicit cast.',
    propertyTakeaway: '`f32::to_bits()` returns `u32` (`k = 32`) and `f64::to_bits()` returns `u64` (`k = 64`).',
    source: 'curated',
    compilerVerified: true,
  },
];

export const IEEE754_EXACT_RECALL: readonly CampExactRecallChallenge[] = [
  {
    id: 'camp-er-ieee754-pack-normal-bits',
    microSkillId: 'kc-l12-3',
    format: 'exact-recall',
    nuanceId: 'ieee754-biased-exp-hidden-bit',
    title: 'Decode Packed `binary32` `(S, E, T)` With Implicit Leading `1`',
    lessons: [6, 10, 12],
    skillFocus: 'ieee754-formats-bits',
    difficulty: 'edge-case',
    specRefs: ['IEEE 754 §3.4(c)', 'Table 3.5'],
    code: `fn main() {\n    let s: u32 = 1;\n    let e: u32 = 128;\n    let t: u32 = 1u32 << 22;\n    let x: f32 = f32::from_bits((s << 31) | (e << 23) | t);\n    println!("{:?}", x);\n}`,
    prompt: 'Type the exact `f32` debug value printed to stdout.',
    expectedStdout: '-3.0',
    formatHint: 'Signed decimal float with .0 (e.g. -3.0)',
    explanation:
      'In `binary32`, `S = 1` means negative, `E = 128` means unbiased exponent `e = 128 - 127 = 1`, and `T = 1 << 22` sets `d1 = 1` (`0.5`) after the implicit leading `d0 = 1`. Thus `v = -1 * 2^1 * (1 + 0.5) = -3.0`.',
    propertyTakeaway:
      'Normal `binary32` floats decode as `(-1)^S * 2^(E - 127) * (1 + T * 2^-23)` with implicit `d0 = 1`.',
    source: 'curated',
    compilerVerified: true,
  },
  {
    id: 'camp-er-ieee754-qnan-payload-cast',
    microSkillId: 'kc-l14-1',
    format: 'exact-recall',
    nuanceId: 'ieee754-nan-inf-payload-cohorts',
    title: 'Extract `qNaN` Bit `d1`, Payload & Saturating Casts',
    lessons: [6, 12, 14],
    skillFocus: 'ieee754-formats-bits',
    difficulty: 'spec-deep-dive',
    specRefs: ['IEEE 754 §3.4(a)–(b)', '§8.2.15'],
    code: `fn main() {\n    let qnan: f32 = f32::from_bits(0x7fc0_0007);\n    let bits: u32 = qnan.to_bits();\n    let d1: u32 = (bits >> 22) & 1;\n    let payload: u32 = bits & 0x3f_ffff;\n    let inf_u8: u8 = f32::INFINITY as u8;\n    let nan_i32: i32 = qnan as i32;\n    println!("{} {} {} {}", d1, payload, inf_u8, nan_i32);\n}`,
    prompt: 'Type the exact four space-separated integers printed to stdout.',
    expectedStdout: '1 7 255 0',
    formatHint: 'Four space-separated integers (e.g. 1 7 255 0)',
    explanation:
      '`0x7fc0_0007` has `E = 255`, quiet bit `d1 = 1` (bit 22), and payload `7`. Casting `f32::INFINITY as u8` saturates to `255`, and casting `qnan as i32` maps `NaN` to `0`.',
    propertyTakeaway:
      'In `binary32` NaNs (`E = 255, T != 0`), bit 22 is `d1` (`1` = `qNaN`, `0` = `sNaN`), bits `21..=0` hold the payload, `+inf as u8` is `255`, and `NaN as i32` is `0`.',
    source: 'curated',
    compilerVerified: true,
  },
];

export const IEEE754_SPOT_FAULT: readonly CampSpotFaultChallenge[] = [
  {
    id: 'camp-sf-ieee754-subnormal-bits-vs-float',
    microSkillId: 'kc-l13-1',
    format: 'spot-fault',
    nuanceId: 'ieee754-subnormal-signed-zero',
    title: 'Locate the `to_bits()` Type Mismatch When Inspecting a Subnormal',
    lessons: [7, 12, 13],
    skillFocus: 'ieee754-formats-bits',
    difficulty: 'edge-case',
    specRefs: ['IEEE 754 §3.4(d)', '§8.2.8'],
    code: `fn main() {\n    let sub: f32 = f32::from_bits(0x007f_ffff);\n    let exp_is_zero: bool = ((sub.to_bits() >> 23) & 0xff) == 0;\n    let is_pos: bool = sub.to_bits() > 0.0_f32;\n    println!("{} {}", exp_is_zero, is_pos);\n}`,
    prompt: 'Click the exact line where `rustc` reports a type mismatch (`E0308`).',
    faultLine: 4,
    errorCode: 'E0308',
    faultSummary:
      'Line 4 compares `sub.to_bits()` (`u32`) directly against `0.0_f32` (`f32`) with `>`, violating §8.2.8 same-type comparison rules.',
    explanation:
      '`sub.to_bits()` returns a 32-bit unsigned integer (`u32`), whereas `0.0_f32` is a floating-point `f32`. You must either compare `sub > 0.0_f32` or `sub.to_bits() > 0u32`.',
    propertyTakeaway:
      'Never mix Level 4 bit strings (`u32` from `.to_bits()`) with Level 2 float literals (`0.0_f32`) in comparisons.',
    source: 'curated',
    compilerVerified: true,
  },
];

export const IEEE754_EXPLAIN_WHY: readonly CampExplainWhyChallenge[] = [
  {
    id: 'camp-ew-ieee754-subnormal-bridge',
    microSkillId: 'kc-l13-2',
    format: 'explain-why',
    nuanceId: 'ieee754-subnormal-signed-zero',
    title: 'Why `0x007F_FFFF + 1` Smoothly Bridges Subnormals to `f32::MIN_POSITIVE`',
    lessons: [12, 13],
    skillFocus: 'ieee754-formats-bits',
    difficulty: 'spec-deep-dive',
    specRefs: ['IEEE 754 §3.3', 'IEEE 754 §3.4(c)–(d)'],
    code: `fn main() {\n    let largest_sub: f32 = f32::from_bits(0x007f_ffff);\n    let smallest_norm: f32 = f32::from_bits(0x0080_0000);\n    let step: f32 = f32::from_bits(1);\n    println!("{} {}", (largest_sub + step) == smallest_norm, smallest_norm == f32::MIN_POSITIVE);\n}`,
    prompt:
      'Explain why IEEE 754 sets the unbiased exponent of `E = 0` subnormals to `emin = -126` (the same exponent as `E = 1`) instead of `0 - 127 = -127`, and how the implicit leading bit `d0` changes between `E = 0` and `E = 1`.',
    expectedOutcome: 'compiles',
    observedOutput: 'true true',
    canonicalRule:
      'At `E = 0` (subnormals), IEEE 754 clamps the unbiased exponent to `emin = 1 - emax = -126` (the exact same exponent as `E = 1`) while switching the implicit leading bit from `d0 = 1` to `d0 = 0`. That way `0x007F_FFFF` is `(1 - 2^-23) * 2^-126` and adding one `2^-149` quantum reaches `0x0080_0000` (`1.0 * 2^-126 = f32::MIN_POSITIVE`) with no gap.',
    requiredConcepts: [
      'emin / -126 clamped exponent',
      'implicit leading bit d0 switches 0 to 1',
      'seamless quantum step / no gap to MIN_POSITIVE',
    ],
    explanation:
      'Clamping `E = 0` to `emin = -126` and setting `d0 = 0` makes the largest subnormal `(1 - 2^-23) * 2^-126` sit exactly one `2^-149` quantum below the smallest normal `1.0 * 2^-126` (`E = 1, T = 0, d0 = 1`).',
    propertyTakeaway:
      'Subnormals (`E = 0, T != 0`) share exponent `emin = 1 - emax` with `E = 1` normals while dropping `d0` from `1` to `0` so gradual underflow has uniform `2^(emin + 1 - p)` spacing.',
    source: 'curated',
    compilerVerified: true,
  },
];
