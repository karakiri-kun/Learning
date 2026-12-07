import type { CampCuratedCodingDrill } from './scalarCompoundCuratedDrills.ts';

/**
 * Track III — IEEE Std 754-2019 Clause 3 (Lessons 11–14) curated coding drills.
 * Every atomic Knowledge Component (KC 11.1..14.3) has a dedicated self-contained drill
 * with non-spoiler behavioral contracts.
 */
export const IEEE754_CURATED_DRILLS: readonly CampCuratedCodingDrill[] = [
  // --- Lesson 11: KC 11.1, KC 11.2, KC 11.3 ---
  {
    id: 'curated-l11-kc1-four-levels',
    mode: 'fix-bug',
    nuanceId: 'ieee754-biased-exp-hidden-bit',
    skillFocus: 'ieee754-formats-bits',
    microSkillId: 'kc-l11-1',
    lessons: [11],
    drill: {
      mode: 'fix-bug',
      title: 'KC 11.1 · Contrast Level 2 Algebraic Value Equality (`+0.0 == -0.0`) Against Level 4 Bit Strings',
      explanation:
        'In Lesson 11 (IEEE 754 §3.2 Figure 3.1), Level 2 collapses `+0.0` and `-0.0` under numeric `==` (`true`), whereas Level 3/Level 4 distinguishes their sign triples and 32-bit interchange encodings (`0x0000_0000` vs. `0x8000_0000`).',
      requirements: [
        'Keep `pos_z: f32 = 0.0_f32` and `neg_z: f32 = -0.0_f32`.',
        'Bind `level2_equal: bool` to the numerical equality comparison of `pos_z` and `neg_z` (`true`), and fix `level4_bits_differ: bool` so it tests inequality between their `.to_bits()` encodings (`true`).',
        'Emit `(true, true)` to stdout.',
      ],
      specCitations: ['IEEE 754 §3.2', 'Figure 3.1'],
      hints: [
        'Change `pos_z.to_bits() == neg_z.to_bits()` to `pos_z.to_bits() != neg_z.to_bits()`.',
      ],
      starterCode: `fn main() {\n    let pos_z: f32 = 0.0_f32;\n    let neg_z: f32 = -0.0_f32;\n    let level2_equal: bool = pos_z == neg_z;\n    let level4_bits_differ: bool = pos_z.to_bits() == neg_z.to_bits();\n    println!("{:?}", (level2_equal, level4_bits_differ));\n}`,
      verdict: 'needs-work',
      compilerVerified: true,
      verificationHarness: {
        expectedStdout: '(true, true)',
        rustAssertions: [
          'assert_eq!(level2_equal, true);',
          'assert_eq!(level4_bits_differ, true);',
        ],
      },
    },
  },
  {
    id: 'curated-l11-kc2-format-parameters',
    mode: 'fix-bug',
    nuanceId: 'ieee754-biased-exp-hidden-bit',
    skillFocus: 'ieee754-formats-bits',
    microSkillId: 'kc-l11-2',
    lessons: [11],
    drill: {
      mode: 'fix-bug',
      title: 'KC 11.2 · Fix IEEE 754 Table 3.2 Significand Precision `p` (`p = t + 1`) for `binary32` & `binary64`',
      explanation:
        'In Lesson 11 (IEEE 754 §3.3 Table 3.2), format precision `p` counts BOTH the trailing significand bits `t` AND the implicit leading bit `d0` (`p = t + 1`). Thus `binary32` has `p = 24` (not `23`) and `binary64` has `p = 53` (not `52`).',
      requirements: [
        'Keep `t32: i32 = 23` and `t64: i32 = 52` as the trailing significand field widths.',
        'Correct `p32: i32` and `p64: i32` so they include the implicit leading significand bit `d0` per IEEE 754 Table 3.2 (`24` and `53`).',
        'Emit `(24, 53)` to stdout.',
      ],
      specCitations: ['IEEE 754 §3.3', 'Table 3.2'],
      hints: [
        'Compute `let p32: i32 = t32 + 1;` (`24`) and `let p64: i32 = t64 + 1;` (`53`).',
      ],
      starterCode: `fn main() {\n    let t32: i32 = 23;\n    let t64: i32 = 52;\n    let p32: i32 = t32;\n    let p64: i32 = t64;\n    println!("{:?}", (p32, p64));\n}`,
      verdict: 'needs-work',
      compilerVerified: true,
      verificationHarness: {
        expectedStdout: '(24, 53)',
        rustAssertions: [
          'assert_eq!(p32, 24i32);',
          'assert_eq!(p64, 53i32);',
        ],
      },
    },
  },
  {
    id: 'curated-l11-bug-emin-qmin',
    mode: 'fix-bug',
    nuanceId: 'ieee754-biased-exp-hidden-bit',
    skillFocus: 'ieee754-formats-bits',
    microSkillId: 'kc-l11-3',
    lessons: [11],
    drill: {
      mode: 'fix-bug',
      title: 'KC 11.3 · Derive IEEE 754 `binary32` `emin` and Subnormal Quantum `qmin` From `(p, emax)`',
      explanation:
        'In Lesson 11 (IEEE 754 §3.3 Table 3.2), `binary32` has `p = 24` and `emax = 127`. The minimum normal exponent `emin` is defined asymmetrically as `1 - emax`, and the minimum subnormal quantum exponent `qmin` is shifted by `p - 1` below `emin`.',
      requirements: [
        'Preserve `p: i32 = 24` and `emax: i32 = 127`.',
        'Repair the off-by-one formulas on `emin: i32` and `qmin: i32` so they evaluate to `-126` and `-149` respectively.',
        'Emit `(-126, -149)` to stdout.',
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

  // --- Lesson 12: KC 12.1, KC 12.2, KC 12.3 ---
  {
    id: 'curated-l12-bug-binary32-unpack',
    mode: 'fix-bug',
    nuanceId: 'ieee754-biased-exp-hidden-bit',
    skillFocus: 'ieee754-formats-bits',
    microSkillId: 'kc-l12-1',
    lessons: [12],
    drill: {
      mode: 'fix-bug',
      title: 'KC 12.1 · Repair `binary32` `(S, E, T)` Interchange Bit-Field Shift Off-By-One Bug',
      explanation:
        'In Lesson 12 (IEEE 754 §3.4 Table 3.5), `binary32` partitions 32 bits into `1` sign bit (`>> 31`), `w = 8` exponent bits above `t = 23` trailing significand bits (`bits & 0x7f_ffff`). Shifting `E` by `p = 24` instead of `t = 23` drops the lowest exponent bit!',
      requirements: [
        'Keep `bits: u32 = (-3.0_f32).to_bits()` (`0xc040_0000`).',
        'Correct the bit-shift offset on `exp_e: u32` so all 8 biased exponent bits (`128`) are extracted above the 23-bit trailing field `trail_t` (`4194304`).',
        'Emit `(1, 128, 4194304)` to stdout.',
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
    id: 'curated-l12-kc2-biased-exponent-decode',
    mode: 'fix-bug',
    nuanceId: 'ieee754-biased-exp-hidden-bit',
    skillFocus: 'ieee754-formats-bits',
    microSkillId: 'kc-l12-2',
    lessons: [12],
    drill: {
      mode: 'fix-bug',
      title: 'KC 12.2 · Decode Unbiased Exponent `e = E - bias` From `binary32` Biased Field `E`',
      explanation:
        'In Lesson 12 (IEEE 754 §3.4(c)), a normal `binary32` datum stores a biased exponent `E = e + 127` (`bias = 2^(8-1) - 1 = 127`). For `0.25_f32 = 2^-2`, `E` is `125`, so `e = (E as i32) - 127 = -2`.',
      requirements: [
        'Keep `sample: f32 = 0.25_f32` and `biased_e: u32 = (sample.to_bits() >> 23) & 0xff` (`125`).',
        'Fix the bias subtraction on `unbiased_e: i32` so it subtracts the `binary32` exponent bias (`127`) from `biased_e as i32`.',
        'Emit `(125, -2)` to stdout.',
      ],
      specCitations: ['IEEE 754 §3.4(c)', 'Table 3.5'],
      hints: [
        'Change `(biased_e as i32) - 128` to `(biased_e as i32) - 127`.',
      ],
      starterCode: `fn main() {\n    let sample: f32 = 0.25_f32;\n    let biased_e: u32 = (sample.to_bits() >> 23) & 0xff;\n    let unbiased_e: i32 = (biased_e as i32) - 128;\n    println!("{:?}", (biased_e, unbiased_e));\n}`,
      verdict: 'needs-work',
      compilerVerified: true,
      verificationHarness: {
        expectedStdout: '(125, -2)',
        rustAssertions: [
          'assert_eq!(biased_e, 125u32);',
          'assert_eq!(unbiased_e, -2i32);',
        ],
      },
    },
  },
  {
    id: 'curated-l12-kc3-hidden-bit-synthesis',
    mode: 'fix-bug',
    nuanceId: 'ieee754-biased-exp-hidden-bit',
    skillFocus: 'ieee754-formats-bits',
    microSkillId: 'kc-l12-3',
    lessons: [12],
    drill: {
      mode: 'fix-bug',
      title: 'KC 12.3 · Synthesize `+1.5_f32` via `f32::from_bits` Accounting for Implicit Leading `d0 = 1`',
      explanation:
        'In Lesson 12 (IEEE 754 §3.4(c)), normal floats already include an implicit leading bit `d0 = 1.0`. To encode `+1.5_f32 = 1.5 * 2^0`, `E = 127` (`e = 0`) and `T` only needs the fractional `0.5` bit (`1u32 << 22 = 0x0040_0000`), NOT `1.5`!',
      requirements: [
        'Keep `sign_s: u32 = 0` and `exp_e: u32 = 127` (`e = 0`).',
        'Fix `trail_t: u32` so it sets only bit 22 (`0.5` fractional weight beyond the implicit `1.0`), producing `0x3fc0_0000` (`1.5_f32`).',
        'Emit `(1069547520, 1.5)` to stdout.',
      ],
      specCitations: ['IEEE 754 §3.4(c)'],
      hints: [
        'Change `1u32 << 23` (which overflows `T` into `E`!) to `1u32 << 22`.',
      ],
      starterCode: `fn main() {\n    let sign_s: u32 = 0;\n    let exp_e: u32 = 127;\n    let trail_t: u32 = 1u32 << 23;\n    let raw_bits: u32 = (sign_s << 31) | (exp_e << 23) | trail_t;\n    let value: f32 = f32::from_bits(raw_bits);\n    println!("{:?}", (raw_bits, value));\n}`,
      verdict: 'needs-work',
      compilerVerified: true,
      verificationHarness: {
        expectedStdout: '(1069547520, 1.5)',
        rustAssertions: [
          'assert_eq!(trail_t, 0x0040_0000u32);',
          'assert_eq!(raw_bits, 0x3fc0_0000u32);',
          'assert_eq!(value, 1.5_f32);',
        ],
      },
    },
  },
  {
    id: 'camp-bug-ieee754-exp-unpack',
    mode: 'fix-bug',
    nuanceId: 'ieee754-biased-exp-hidden-bit',
    skillFocus: 'ieee754-formats-bits',
    microSkillId: 'kc-l12-2',
    lessons: [6, 10, 11, 12],
    drill: {
      mode: 'fix-bug',
      title: 'Fix `binary64` Biased Exponent Type Mismatch (`E0308`)',
      explanation:
        'In IEEE Std 754-2019 Table 3.5, `binary64` (`f64`) has storage width `k = 64` bits (`1/11/52`, `bias = 1023`), so `val.to_bits()` returns `u64`. Subtracting `1023_i32` from a `u64` fails with `E0308` unless you explicitly cast `biased_e` to `i32` first.',
      requirements: [
        'Keep `val: f64 = 8.0_f64` and `biased_e: u64 = (bits >> 52) & 0x7ff`.',
        'Convert `biased_e` to `i32` via an explicit `as` cast before subtracting the `binary64` bias (`1023`) to compute `unbiased_e: i32`.',
        'Compile cleanly and emit `(1026, 3)`.',
      ],
      specCitations: ['IEEE 754 §3.4(c)', 'IEEE 754 §3.6 Table 3.5', '§8.2.7'],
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

  // --- Lesson 13: KC 13.1, KC 13.2, KC 13.3 ---
  {
    id: 'curated-l13-kc1-signed-zero-reciprocals',
    mode: 'fix-bug',
    nuanceId: 'ieee754-biased-exp-hidden-bit',
    skillFocus: 'ieee754-formats-bits',
    microSkillId: 'kc-l13-1',
    lessons: [13],
    drill: {
      mode: 'fix-bug',
      title: 'KC 13.1 · Construct `-0.0_f32` From Raw Bit `0x8000_0000` & Verify Signed Zero Equality',
      explanation:
        'In Lesson 13 (IEEE 754 §3.4(e)), when `E = 0` and `T = 0`, setting `S = 1` (`0x8000_0000`) encodes `-0.0_f32`. Even though `+0.0 == -0.0` is `true`, their reciprocals diverge (`1.0 / +0.0 == +inf`, `1.0 / -0.0 == -inf`).',
      requirements: [
        'Fix `neg_zero_bits: u32` so only sign bit 31 is set (`S = 1, E = 0, T = 0`).',
        'Verify `zeros_equal: bool = 0.0_f32 == neg_zero` (`true`) and `recip_neg_inf: bool = (1.0_f32 / neg_zero) == f32::NEG_INFINITY` (`true`).',
        'Emit `(2147483648, true, true)` to stdout.',
      ],
      specCitations: ['IEEE 754 §3.4(e)', 'IEEE 754 §5.11'],
      hints: [
        'Change `0x8000_0001` (which is the smallest negative subnormal!) to `0x8000_0000`.',
      ],
      starterCode: `fn main() {\n    let neg_zero_bits: u32 = 0x8000_0001;\n    let neg_zero: f32 = f32::from_bits(neg_zero_bits);\n    let zeros_equal: bool = 0.0_f32 == neg_zero;\n    let recip_neg_inf: bool = (1.0_f32 / neg_zero) == f32::NEG_INFINITY;\n    println!("{:?}", (neg_zero_bits, zeros_equal, recip_neg_inf));\n}`,
      verdict: 'needs-work',
      compilerVerified: true,
      verificationHarness: {
        expectedStdout: '(2147483648, true, true)',
        rustAssertions: [
          'assert_eq!(neg_zero_bits, 0x8000_0000u32);',
          'assert_eq!(zeros_equal, true);',
          'assert_eq!(recip_neg_inf, true);',
        ],
      },
    },
  },
  {
    id: 'curated-l13-kc2-subnormal-exponent-law',
    mode: 'fix-bug',
    nuanceId: 'ieee754-biased-exp-hidden-bit',
    skillFocus: 'ieee754-formats-bits',
    microSkillId: 'kc-l13-2',
    lessons: [13],
    drill: {
      mode: 'fix-bug',
      title: 'KC 13.2 · Fix the Subnormal Exponent Trap (`e = emin = -126`, NOT `0 - 127 = -127`)',
      explanation:
        'In Lesson 13 (IEEE 754 §3.4(d)), when `E = 0` and `T != 0`, the unbiased exponent does NOT become `0 - 127 = -127`! Instead, the exponent clamps at `emin = 1 - 127 = -126` while the implicit leading bit drops from `1` to `0`, so `T = 1` has exponent `qmin = -126 - 23 = -149`.',
      requirements: [
        'Keep `min_sub_bits: u32 = 0x0000_0001` (`E = 0, T = 1`) and `bias: i32 = 127`.',
        'Fix `subnormal_exp: i32` so it equals the clamped subnormal exponent `1 - bias` (`-126`), and compute `min_ulp_power: i32 = subnormal_exp - 23` (`-149`).',
        'Emit `(-126, -149)` to stdout.',
      ],
      specCitations: ['IEEE 754 §3.4(d)'],
      hints: [
        'Change `0 - bias` (`-127`) to `1 - bias` (`-126`).',
      ],
      starterCode: `fn main() {\n    let min_sub_bits: u32 = 0x0000_0001;\n    let bias: i32 = 127;\n    let subnormal_exp: i32 = (min_sub_bits as i32 & 0) - bias;\n    let min_ulp_power: i32 = subnormal_exp - 23;\n    println!("{:?}", (subnormal_exp, min_ulp_power));\n}`,
      verdict: 'needs-work',
      compilerVerified: true,
      verificationHarness: {
        expectedStdout: '(-126, -149)',
        rustAssertions: [
          'assert_eq!(min_sub_bits, 1u32);',
          'assert_eq!(subnormal_exp, -126i32);',
          'assert_eq!(min_ulp_power, -149i32);',
        ],
      },
    },
  },
  {
    id: 'curated-l13-bug-subnormal-bridge',
    mode: 'fix-bug',
    nuanceId: 'ieee754-biased-exp-hidden-bit',
    skillFocus: 'ieee754-formats-bits',
    microSkillId: 'kc-l13-3',
    lessons: [13],
    drill: {
      mode: 'fix-bug',
      title: 'KC 13.3 · Verify Smooth Subnormal-to-Normal 1-ULP Carry Into `f32::MIN_POSITIVE`',
      explanation:
        'In Lesson 13 (IEEE 754 §3.4(d)–(e)), the largest `binary32` subnormal has `E = 0` and all 23 trailing `T` bits set (`0x007f_ffff`). Adding `1` integer ULP carries seamlessly into `E = 1, T = 0` (`0x0080_0000 = f32::MIN_POSITIVE`).',
      requirements: [
        'Fix `max_sub_bits: u32` so all 23 trailing significand bits are set to `1` while `S = 0` and `E = 0`.',
        'Confirm `min_norm: f32 = f32::from_bits(max_sub_bits + 1)` equals `f32::MIN_POSITIVE`.',
        'Keep `neg_zero_bits: u32 = (-0.0_f32).to_bits()` and emit `(true, 2147483648)`.',
      ],
      specCitations: ['IEEE 754 §3.4(d)', 'IEEE 754 §3.4(e)'],
      hints: [
        'Change `0x003f_ffff` (22 bits) to `0x007f_ffff` (all 23 trailing significand bits set).',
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

  // --- Lesson 14: KC 14.1, KC 14.2, KC 14.3 ---
  {
    id: 'curated-l14-kc1-infinity-vs-nan-boundary',
    mode: 'fix-bug',
    nuanceId: 'ieee754-biased-exp-hidden-bit',
    skillFocus: 'ieee754-formats-bits',
    microSkillId: 'kc-l14-1',
    lessons: [14],
    drill: {
      mode: 'fix-bug',
      title: 'KC 14.1 · Distinguish Exact Infinity (`E = 255, T = 0`) From `NaN` (`E = 255, T != 0`)',
      explanation:
        'In Lesson 14 (IEEE 754 §3.4(a)–(b)), when `E = 255` (`0xff`), `T` must be identically `0` to encode `±Infinity` (`0x7f80_0000` / `0xff80_0000`). Any non-zero bit in `T` turns the datum into `NaN`!',
      requirements: [
        'Fix `pos_inf_bits: u32` so it has `S = 0, E = 255, T = 0` (`f32::INFINITY`).',
        'Keep `nan_bits: u32 = 0x7fc0_0001` (`E = 255, T != 0`) and verify `is_inf: bool = f32::from_bits(pos_inf_bits) == f32::INFINITY` (`true`).',
        'Emit `(2139095040, true, true)` to stdout.',
      ],
      specCitations: ['IEEE 754 §3.4(a)', 'IEEE 754 §3.4(b)'],
      hints: [
        'Change `0x7f80_0001` (which has `T = 1` and is therefore `NaN`!) to `0x7f80_0000`.',
      ],
      starterCode: `fn main() {\n    let pos_inf_bits: u32 = 0x7f80_0001;\n    let nan_bits: u32 = 0x7fc0_0001;\n    let is_inf: bool = f32::from_bits(pos_inf_bits) == f32::INFINITY;\n    let is_nan: bool = f32::from_bits(nan_bits) != f32::from_bits(nan_bits);\n    println!("{:?}", (pos_inf_bits, is_inf, is_nan));\n}`,
      verdict: 'needs-work',
      compilerVerified: true,
      verificationHarness: {
        expectedStdout: '(2139095040, true, true)',
        rustAssertions: [
          'assert_eq!(pos_inf_bits, 0x7f80_0000u32);',
          'assert_eq!(is_inf, true);',
          'assert_eq!(is_nan, true);',
        ],
      },
    },
  },
  {
    id: 'curated-l14-bug-qnan-payload',
    mode: 'fix-bug',
    nuanceId: 'ieee754-biased-exp-hidden-bit',
    skillFocus: 'ieee754-formats-bits',
    microSkillId: 'kc-l14-2',
    lessons: [14],
    drill: {
      mode: 'fix-bug',
      title: 'KC 14.2 · Isolate 22-Bit `qNaN` Diagnostic Payload Excluding Quiet Bit `d1` (Bit 22)',
      explanation:
        'In Lesson 14 (IEEE 754 §3.4(b) & §6.2.1), `binary32` `qNaN` sets `E = 255` (`0x7f80_0000`) and top trailing bit `d1 = 1` (bit 22: `0x0040_0000`), leaving only the lower 22 bits (`bits 0..=21`) for the diagnostic payload.',
      requirements: [
        'Keep `qnan_bits: u32 = 0x7fc0_002a` and `d1: u32 = (qnan_bits >> 22) & 1` (`1`).',
        'Narrow the bitmask on `payload: u32` from 23 bits down to 22 bits so it extracts the diagnostic payload `42` without including quiet bit `d1`.',
        'Emit `(true, 1, 42)` to stdout.',
      ],
      specCitations: ['IEEE 754 §3.4(b)', 'IEEE 754 §6.2.1'],
      hints: [
        'Change the mask `0x7f_ffff` (23 bits) to `0x3f_ffff` (22 bits) so bit 22 (`d1`) is excluded from `payload`.',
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
    id: 'curated-l14-kc3-binary-cohort-uniqueness',
    mode: 'fix-bug',
    nuanceId: 'ieee754-biased-exp-hidden-bit',
    skillFocus: 'ieee754-formats-bits',
    microSkillId: 'kc-l14-3',
    lessons: [14],
    drill: {
      mode: 'fix-bug',
      title: 'KC 14.3 · Prove Binary Format Cohort Uniqueness (`1.0_f32` Has Exactly One Canonical Encoding)',
      explanation:
        'In Lesson 14 (IEEE 754 §3.5), because `binary32` normalizes every normal significand to an implicit leading `1.T`, any finite nonzero value has a 1-member cohort (a unique bit string). Attempting to encode `1.0` as unnormalized `0.5 * 2^1` (`E = 128, T = 1 << 22`) actually encodes `1.5 * 2^1 = 3.0_f32`!',
      requirements: [
        'Keep `canonical_one: u32 = 1.0_f32.to_bits()` (`0x3f80_0000`) and `unnormalized_attempt: u32 = (128u32 << 23) | (1u32 << 22)` (`0x4040_0000` = `3.0_f32`).',
        'Fix `actual_val: f32` to reconstruct the float from `unnormalized_attempt` via `f32::from_bits`, and set `same_cohort: bool` to compare ` 1.0_f32 == actual_val` (`false`).',
        'Emit `(1065353216, 3.0, false)` to stdout.',
      ],
      specCitations: ['IEEE 754 §3.5', 'IEEE 754 §3.4(c)'],
      hints: [
        'Change `f32::from_bits(canonical_one)` on `actual_val` to `f32::from_bits(unnormalized_attempt)`.',
      ],
      starterCode: `fn main() {\n    let canonical_one: u32 = 1.0_f32.to_bits();\n    let unnormalized_attempt: u32 = (128u32 << 23) | (1u32 << 22);\n    let actual_val: f32 = f32::from_bits(canonical_one);\n    let same_cohort: bool = 1.0_f32 == actual_val;\n    println!("{:?}", (canonical_one, actual_val, same_cohort));\n}`,
      verdict: 'needs-work',
      compilerVerified: true,
      verificationHarness: {
        expectedStdout: '(1065353216, 3.0, false)',
        rustAssertions: [
          'assert_eq!(canonical_one, 0x3f80_0000u32);',
          'assert_eq!(actual_val, 3.0_f32);',
          'assert_eq!(same_cohort, false);',
        ],
      },
    },
  },
  {
    id: 'camp-scratch-ieee754-pack-and-unpack',
    mode: 'scratch-challenge',
    nuanceId: 'ieee754-biased-exp-hidden-bit',
    skillFocus: 'ieee754-formats-bits',
    microSkillId: 'kc-l14-2',
    lessons: [10, 11, 12, 13, 14],
    drill: {
      mode: 'scratch-challenge',
      title: 'Synthesize a `binary32` Normal Float & Decode a `qNaN` Payload',
      explanation:
        'Combine IEEE Std 754-2019 §3.4(c) normal `(S, E, T)` bit packing (bias `127`, implicit leading `d0 = 1`) with §3.4(b) quiet NaN (`E = 255, d1 = 1`) payload extraction.',
      requirements: [
        'Pack `S = 0`, biased exponent `E = 129` (`e = 2`), and trailing significand `T = 1u32 << 22` (`0.5` fractional weight) into `built: f32` via `f32::from_bits` (`+6.0_f32`).',
        'Bind `qnan_bits: u32 = 0x7fc0_002a` and extract its quiet indicator bit `d1: u32` (at bit 22) and its 22-bit diagnostic `payload: u32` (`42`).',
        'Emit `(6.0, 1, 42)` for `(built, d1, payload)` using `{:?}` formatting.',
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
