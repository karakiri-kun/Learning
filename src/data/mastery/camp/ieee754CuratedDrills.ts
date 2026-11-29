import type { CampCuratedCodingDrill } from './scalarCompoundCuratedDrills.ts';

/**
 * Track III — IEEE Std 754-2019 Clause 3 (Lessons 11–14) curated coding drills.
 */
export const IEEE754_CURATED_DRILLS: readonly CampCuratedCodingDrill[] = [
  {
    id: 'camp-bug-ieee754-exp-unpack',
    mode: 'fix-bug',
    nuanceId: 'ieee754-biased-exp-hidden-bit',
    skillFocus: 'ieee754-formats-bits',
    lessons: [6, 10, 12],
    drill: {
      mode: 'fix-bug',
      title: 'Fix `binary64` Biased Exponent Type Mismatch (`E0308`)',
      explanation:
        'In IEEE Std 754-2019 Table 3.5, `binary64` (`f64`) has storage width `k = 64` bits (`1/11/52`, `bias = 1023`), so `val.to_bits()` returns `u64`. Subtracting `1023_i32` from a `u64` fails with `E0308` unless you explicitly cast `biased_e as i32` first.',
      requirements: [
        'Keep `val: f64 = 8.0_f64` and `biased_e: u64 = (bits >> 52) & 0x7ff`.',
        'Cast `biased_e as i32` before subtracting `1023` to compute `unbiased_e: i32`.',
        'Compile cleanly and print `(1026, 3)`.',
      ],
      specCitations: ['IEEE 754 §3.4(c)', 'IEEE 754 §3.6 Table 3.5', '§8.2.15'],
      hints: [
        'Change `biased_e - 1023` to `(biased_e as i32) - 1023`.',
      ],
      starterCode: `fn main() {\n    let val: f64 = 8.0_f64;\n    let bits: u64 = val.to_bits();\n    let biased_e: u64 = (bits >> 52) & 0x7ff;\n    let unbiased_e: i32 = biased_e - 1023;\n    println!("{:?}", (biased_e, unbiased_e));\n}`,
      verdict: 'needs-work',
      compilerVerified: true,
      verificationHarness: {
        expectedStdout: '(1026, 3)',
        rustAssertions: [
          'assert_eq!(val.to_bits(), 8.0_f64.to_bits());',
          'assert_eq!(biased_e, 1026u64);',
          'assert_eq!(unbiased_e, 3i32);',
        ],
        requireExplicitCast: true,
      },
    },
  },
  {
    id: 'curated-l11-bug-emin-qmin',
    mode: 'fix-bug',
    nuanceId: 'ieee754-biased-exp-hidden-bit',
    skillFocus: 'ieee754-formats-bits',
    lessons: [11],
    drill: {
      mode: 'fix-bug',
      title: 'Fix IEEE 754 `binary32` `emin` and `qmin` Formula Bug',
      explanation:
        'In Lesson 11 (IEEE 754 §3.3 Table 3.2), `binary32` has `p = 24` and `emax = 127`. The minimum normal exponent is `emin = 1 - emax` (`-126`, not `-emax`), and the minimum quantum exponent is `qmin = emin - (p - 1)` (`-149`, not `emin - p`).',
      requirements: [
        'Keep `p: i32 = 24` and `emax: i32 = 127`.',
        'Fix `emin: i32 = 1 - emax;` (`-126`) and `qmin: i32 = emin - (p - 1);` (`-149`).',
        'Print `(-126, -149)` to stdout.',
      ],
      specCitations: ['IEEE 754 §3.3', 'Table 3.2'],
      hints: [
        'Change `-emax` to `1 - emax` and `emin - p` to `emin - (p - 1)`.',
      ],
      starterCode: `fn main() {\n    let p: i32 = 24;\n    let emax: i32 = 127;\n    let emin: i32 = -emax;\n    let qmin: i32 = emin - p;\n    println!("{:?}", (emin, qmin));\n}`,
      verdict: 'needs-work',
      compilerVerified: true,
      verificationHarness: {
        expectedStdout: '(-126, -149)',
        rustAssertions: [
          'assert_eq!(emin, -126i32);',
          'assert_eq!(qmin, -149i32);',
        ],
      },
    },
  },
  {
    id: 'curated-l12-bug-binary32-unpack',
    mode: 'fix-bug',
    nuanceId: 'ieee754-biased-exp-hidden-bit',
    skillFocus: 'ieee754-formats-bits',
    lessons: [12],
    drill: {
      mode: 'fix-bug',
      title: 'Fix `binary32` `(S, E, T)` Shift & Mask Off-By-One Bug',
      explanation:
        'In Lesson 12 (IEEE 754 §3.4 Table 3.5), `binary32` packs `1` sign bit (`>> 31`), `8` exponent bits (`(bits >> 23) & 0xff`), and `23` trailing significand bits (`bits & 0x7f_ffff`). Fix the shift count from `24` to `23`.',
      requirements: [
        'Keep `bits: u32 = (-3.0_f32).to_bits();` (`0xc040_0000`).',
        'Fix `exp_e: u32 = (bits >> 23) & 0xff;` (`128`) and `trail_t: u32 = bits & 0x7f_ffff;` (`4194304`).',
        'Print `(1, 128, 4194304)` to stdout.',
      ],
      specCitations: ['IEEE 754 §3.4(c)', 'Table 3.5'],
      hints: [
        'Change `bits >> 24` to `bits >> 23` because the trailing significand field is `t = 23` bits wide.',
      ],
      starterCode: `fn main() {\n    let bits: u32 = (-3.0_f32).to_bits();\n    let sign_s: u32 = bits >> 31;\n    let exp_e: u32 = (bits >> 24) & 0xff;\n    let trail_t: u32 = bits & 0x7f_ffff;\n    println!("{:?}", (sign_s, exp_e, trail_t));\n}`,
      verdict: 'needs-work',
      compilerVerified: true,
      verificationHarness: {
        expectedStdout: '(1, 128, 4194304)',
        rustAssertions: [
          'assert_eq!(sign_s, 1u32);',
          'assert_eq!(exp_e, 128u32);',
          'assert_eq!(trail_t, 0x40_0000u32);',
        ],
      },
    },
  },
  {
    id: 'curated-l13-bug-subnormal-bridge',
    mode: 'fix-bug',
    nuanceId: 'ieee754-biased-exp-hidden-bit',
    skillFocus: 'ieee754-formats-bits',
    lessons: [13],
    drill: {
      mode: 'fix-bug',
      title: 'Fix Subnormal-to-Normal Bit Carry & Signed Zero Check',
      explanation:
        'In Lesson 13 (IEEE 754 §3.4(d)–(e)), the largest `binary32` subnormal has `E = 0` and all 23 `T` bits set (`0x007f_ffff`). Adding `1` to that raw `u32` carries into `E = 1, T = 0` (`0x0080_0000 = f32::MIN_POSITIVE`).',
      requirements: [
        'Fix `max_sub_bits: u32 = 0x007f_ffff;` (all 23 trailing bits set, `E = 0`).',
        'Verify `min_norm: f32 = f32::from_bits(max_sub_bits + 1);` equals `f32::MIN_POSITIVE`.',
        'Keep `neg_zero_bits: u32 = (-0.0_f32).to_bits();` and print `(true, 2147483648)`.',
      ],
      specCitations: ['IEEE 754 §3.4(d)', 'IEEE 754 §3.4(e)'],
      hints: [
        'Change `0x003f_ffff` to `0x007f_ffff` so all 23 trailing significand bits are `1`.',
      ],
      starterCode: `fn main() {\n    let max_sub_bits: u32 = 0x003f_ffff;\n    let min_norm: f32 = f32::from_bits(max_sub_bits + 1);\n    let neg_zero_bits: u32 = (-0.0_f32).to_bits();\n    println!("{:?}", (min_norm == f32::MIN_POSITIVE, neg_zero_bits));\n}`,
      verdict: 'needs-work',
      compilerVerified: true,
      verificationHarness: {
        expectedStdout: '(true, 2147483648)',
        rustAssertions: [
          'assert_eq!(max_sub_bits, 0x007f_ffffu32);',
          'assert_eq!(min_norm, f32::MIN_POSITIVE);',
          'assert_eq!(neg_zero_bits, 0x8000_0000u32);',
        ],
      },
    },
  },
  {
    id: 'curated-l14-bug-qnan-payload',
    mode: 'fix-bug',
    nuanceId: 'ieee754-biased-exp-hidden-bit',
    skillFocus: 'ieee754-formats-bits',
    lessons: [14],
    drill: {
      mode: 'fix-bug',
      title: 'Fix Quiet NaN (`qNaN`) `d1` Bit & 22-Bit Payload Mask',
      explanation:
        'In Lesson 14 (IEEE 754 §3.4(b) & §6.2.1), `binary32` `qNaN` sets `E = 255` (`0x7f80_0000`) and top trailing bit `d1 = 1` (bit 22: `0x0040_0000`), leaving the lower 22 bits (`& 0x3f_ffff`) for the diagnostic payload.',
      requirements: [
        'Keep `qnan_bits: u32 = 0x7fc0_002a;`.',
        'Fix `payload: u32 = qnan_bits & 0x3f_ffff;` (22-bit payload mask) so it isolates `42` without including bit 22 (`d1`).',
        'Print `(true, 1, 42)` to stdout.',
      ],
      specCitations: ['IEEE 754 §3.4(b)', 'IEEE 754 §6.2.1'],
      hints: [
        'Change the mask `0x7f_ffff` (23 bits) to `0x3f_ffff` (22 bits) so the quiet bit `d1` at bit 22 is excluded from `payload`.',
      ],
      starterCode: `fn main() {\n    let qnan_bits: u32 = 0x7fc0_002a;\n    let val: f32 = f32::from_bits(qnan_bits);\n    let d1: u32 = (qnan_bits >> 22) & 1;\n    let payload: u32 = qnan_bits & 0x7f_ffff;\n    println!("{:?}", (val != val, d1, payload));\n}`,
      verdict: 'needs-work',
      compilerVerified: true,
      verificationHarness: {
        expectedStdout: '(true, 1, 42)',
        rustAssertions: [
          'assert_eq!(d1, 1u32);',
          'assert_eq!(payload, 42u32);',
        ],
      },
    },
  },
  {
    id: 'camp-scratch-ieee754-pack-and-unpack',
    mode: 'scratch-challenge',
    nuanceId: 'ieee754-biased-exp-hidden-bit',
    skillFocus: 'ieee754-formats-bits',
    lessons: [10, 11, 12, 13, 14],
    drill: {
      mode: 'scratch-challenge',
      title: 'Synthesize a `binary32` Normal Float & Decode a `qNaN` Payload',
      explanation:
        'Combine IEEE Std 754-2019 §3.4(c) normal `(S, E, T)` bit packing (bias `127`, implicit leading `d0 = 1`) with §3.4(b) quiet NaN (`E = 255, d1 = 1`) payload extraction.',
      requirements: [
        'Pack `S = 0, E = 129, T = 1u32 << 22` into `let built: f32 = f32::from_bits((0u32 << 31) | (129u32 << 23) | (1u32 << 22));` (`+6.0_f32`).',
        'Inspect `let qnan_bits: u32 = 0x7fc0_002a;` and extract `let d1: u32 = (qnan_bits >> 22) & 1;` and `let payload: u32 = qnan_bits & 0x3f_ffff;`.',
        'Print `(built, d1, payload)` with `{:?}` so stdout is `(6.0, 1, 42)`.',
      ],
      specCitations: ['IEEE 754 §3.4(b)', 'IEEE 754 §3.4(c)', 'Table 3.5'],
      hints: [
        'With `E = 129`, `e = 129 - 127 = 2`, and `T = 1 << 22` adds `0.5` to the implicit leading `1.0`, giving `1.5 * 2^2 = 6.0`.',
      ],
      starterCode: `fn main() {\n    // TODO: Pack +6.0_f32 via f32::from_bits, unpack d1 & payload from 0x7fc0_002a, and print (6.0, 1, 42)\n}`,
      verdict: 'info',
      compilerVerified: true,
      verificationHarness: {
        expectedStdout: '(6.0, 1, 42)',
        rustAssertions: [
          'assert_eq!(built.to_bits(), 0x40c0_0000u32);',
          'assert_eq!(d1, 1u32);',
          'assert_eq!(payload, 42u32);',
        ],
      },
    },
  },
];
