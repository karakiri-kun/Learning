import {
  defineTaskVerifier,
  doesActiveBindingMatchSymbolicFormula,
  doesActiveCodeContainIntMask,
  extractLetBindings,
  type MiniTaskVerifierFn,
} from './helpers.ts';

function has22BitPayloadMask(code: string): boolean {
  return doesActiveCodeContainIntMask(code, 0x3f_ffffn);
}

function has23BitSignificandMask(code: string): boolean {
  return doesActiveCodeContainIntMask(code, 0x7f_ffffn);
}

function hasCommutativeDecimal64Bias(code: string): boolean {
  return doesActiveBindingMatchSymbolicFormula(code, [
    { env: { emax: 384n, p: 16n, n_digits: 3n }, expected: 398n },
    { env: { emax: 6144n, p: 34n, n_digits: 3n }, expected: 6176n },
  ]);
}

export const IEEE754_SPECIAL_VALUES_VERIFIERS: Record<string, MiniTaskVerifierFn> = {
  // -----------------------------------------------------------------------
  // Lesson 13: Subnormal Numbers & Signed Zeros (Reserved Exponent E = 0)
  // -----------------------------------------------------------------------
  'l13-t1': defineTaskVerifier({
    checks: [
      {
        label: 'Constructs subnormals from raw bit strings via f32::from_bits',
        test: ({ cleanCode }) => /\bf32::from_bits\s*\(/.test(cleanCode),
      },
      {
        label: 'Updated two_sub to f32::from_bits(2) so is_double = true, exp_field = 0',
        test: ({ stdout }) =>
          /is_double\s*=\s*true\b/.test(stdout) && /exp_field\s*=\s*0\b/.test(stdout),
        detail: 'Change two_sub from f32::from_bits(3) to f32::from_bits(2)',
      },
    ],
    passMessage:
      'Step 1 passed! At `E = 0`, subnormals step linearly in multiples of the smallest subnormal quantum `2^-149` (`f32::from_bits(1) + f32::from_bits(1) == f32::from_bits(2)`).',
    partialMessage:
      'Ran cleanly! Now change `two_sub` from `f32::from_bits(3)` to `f32::from_bits(2)` so `is_double = true` prints.',
    failMessage: 'Check your `f32::from_bits(2)` call.',
  }),

  'l13-t2': defineTaskVerifier({
    checks: [
      {
        label: 'Compares +0.0 and -0.0 by value (==), by .to_bits(), and by 1.0 / z reciprocals',
        test: ({ cleanCode }) =>
          /\.to_bits\s*\(\s*\)/.test(cleanCode) &&
          /1\.0(?:_?f32)?\s*\/\s*(?:pos_z|neg_z|0\.0|-0\.0)/.test(cleanCode),
        detail:
          'Compare pos_z == neg_z, pos_z.to_bits() != neg_z.to_bits(), and (1.0_f32 / pos_z) != (1.0_f32 / neg_z)',
      },
      {
        label: 'Prints values_eq = true, bits_neq = true, recips_opposite = true',
        test: ({ stdout }) =>
          /values_eq\s*=\s*true\b/.test(stdout) &&
          /bits_neq\s*=\s*true\b/.test(stdout) &&
          /recips_opposite\s*=\s*true\b/.test(stdout),
      },
    ],
    passMessage:
      'Step 2 passed! In IEEE 754 §3.4(e), `+0.0` (`0x0000_0000`) and `-0.0` (`0x8000_0000`) compare equal via `==`, but `.to_bits()` and `1.0 / ±0.0` (`+inf` vs `-inf`) distinguish their sign bit `S`.',
    partialMessage:
      'Compiles! Now set `values_eq`, `bits_neq`, and `recips_opposite` using `pos_z` and `neg_z`.',
    failMessage:
      'Make sure all three comparisons compare matching types (`f32` vs `f32` or `u32` vs `u32`).',
  }),

  'l13-t3': defineTaskVerifier({
    compileLabel: 'Compiles cleanly without E0308 u32/f32 comparison mismatch',
    checks: [
      {
        label: 'Inspects largest binary32 subnormal 0x007f_ffff (E = 0, T = 2^23 - 1)',
        requiresCompile: true,
        test: ({ cleanCode }) => has23BitSignificandMask(cleanCode),
      },
      {
        label: 'Prints exp_zero = true, is_positive_float = true',
        test: ({ stdout }) =>
          /exp_zero\s*=\s*true\b/.test(stdout) && /is_positive_float\s*=\s*true\b/.test(stdout),
      },
    ],
    passMessage:
      'Step 3 passed! `0x007F_FFFF` has `E = 0` and all 23 trailing significand bits set to `1`, making it a positive `f32` one quantum (`2^-149`) below `f32::MIN_POSITIVE` (`0x0080_0000`).',
    partialMessage: 'Compiles! Make sure it prints `exp_zero = true, is_positive_float = true`.',
    failMessage:
      'Compare `largest_sub > 0.0_f32` (`f32` vs `f32`) instead of `largest_sub.to_bits() > 0.0_f32`.',
  }),

  // -----------------------------------------------------------------------
  // Lesson 14: Infinities, Quiet/Signaling NaNs & Decimal Cohorts (E = 2^w - 1)
  // -----------------------------------------------------------------------
  'l14-t1': defineTaskVerifier({
    checks: [
      {
        label: 'Uses unordered NaN inequality check `qnan != qnan`',
        test: ({ cleanCode }) => {
          const bindings = extractLetBindings(cleanCode);
          return (
            /\b([A-Za-z_][A-Za-z0-9_]*)\s*!=\s*\1\b/.test(cleanCode) ||
            bindings.some((b) => /\b([A-Za-z_][A-Za-z0-9_]*)\s*!=\s*\1\b/.test(b.rhs))
          );
        },
        detail: 'Change `qnan == qnan` to `qnan != qnan`',
      },
      {
        label: 'Prints inf_eq = true, nan_check = true',
        test: ({ stdout }) =>
          /inf_eq\s*=\s*true\b/.test(stdout) && /nan_check\s*=\s*true\b/.test(stdout),
      },
    ],
    passMessage:
      'Step 1 passed! At `E = 255`, `T = 0` (`0x7F80_0000`) equals `f32::INFINITY`, whereas `T != 0` (`0x7FC0_0001`) is `NaN`—the only IEEE 754 value where `x != x` is `true`!',
    partialMessage:
      'Ran cleanly! Now change `qnan == qnan` to `qnan != qnan` so `nan_check = true` prints.',
    failMessage: 'Check your `qnan != qnan` comparison.',
  }),

  'l14-t2': defineTaskVerifier({
    checks: [
      {
        label:
          'Extracts qNaN discriminator bit d1 (>> 22) and 22-bit payload (& 0x3f_ffff or (1 << 22) - 1)',
        test: ({ cleanCode }) =>
          (/>>\s*22/.test(cleanCode) || /0x0*40_?0000\b/i.test(cleanCode)) &&
          has22BitPayloadMask(cleanCode),
      },
      {
        label: 'Combines IEEE 754 special values with §8.2.15 `as u8` and `as i32` casts',
        test: ({ cleanCode }) =>
          /\bas\s+u8\b/.test(cleanCode) && /\bas\s+i32\b/.test(cleanCode),
      },
      {
        label: 'Prints d1_bit = 1, payload = 42, inf_u8 = 255, nan_i32 = 0',
        test: ({ stdout }) =>
          /d1_bit\s*=\s*1\b/.test(stdout) &&
          /payload\s*=\s*42\b/.test(stdout) &&
          /inf_u8\s*=\s*255\b/.test(stdout) &&
          /nan_i32\s*=\s*0\b/.test(stdout),
      },
    ],
    passMessage:
      'Step 2 passed! Bit 22 (`d1 = 1`) marks `0x7FC0_002A` as a quiet NaN with diagnostic payload `42`, while Rust §8.2.15 saturates `+inf as u8` to `255` and maps `NaN as i32` to `0`.',
    partialMessage:
      'Compiles! Now extract `d1_bit = (qnan_bits >> 22) & 1`, `payload = qnan_bits & 0x3f_ffff`, `inf_u8 = f32::INFINITY as u8`, and `nan_i32 = qnan as i32`.',
    failMessage: 'Check your shift/mask widths and `as` cast types.',
  }),

  'l14-t3': defineTaskVerifier({
    compileLabel: 'Compiles cleanly without E0308 i32/u32 mismatch',
    checks: [
      {
        label: 'Computes IEEE 754 §3.5 decimal64 bias (emax + p - 2) and cohort size (p - n + 1)',
        requiresCompile: true,
        test: ({ cleanCode }) => hasCommutativeDecimal64Bias(cleanCode),
      },
      {
        label:
          'Prints dec64_bias = 398, cohort_size = 14, non_canonical_declets = 24 (and is_snan = true when present)',
        test: ({ cleanCode, stdout }) =>
          /dec64_bias\s*=\s*398\b/.test(stdout) &&
          /cohort_size\s*=\s*14\b/.test(stdout) &&
          /non_canonical_declets\s*=\s*24\b/.test(stdout) &&
          (!/\bis_snan\b/.test(cleanCode) || /is_snan\s*=\s*true\b/.test(stdout)),
      },
    ],
    passMessage:
      'Step 3 passed! `0x7F80_0001` decodes as a signaling `sNaN` (`E = 255, d1 = 0, payload = 1`), and in IEEE 754 §3.5 (Table 3.6), `decimal64` (`p = 16, emax = 384`) has exponent bias `398`, `16 - 3 + 1 = 14` cohort members for a 3-digit significand, and `1024 - 1000 = 24` non-canonical 10-bit declet patterns.',
    partialMessage:
      'Compiles! Make sure it prints `dec64_bias = 398, cohort_size = 14, non_canonical_declets = 24`.',
    failMessage:
      'Change `n_digits` from `u32` to `i32` (or cast `n_digits as i32`) so `p - n_digits + 1` has matching integer types.',
  }),
};
