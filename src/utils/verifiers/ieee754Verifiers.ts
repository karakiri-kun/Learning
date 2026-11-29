import {
  defineTaskVerifier,
  extractLetBindings,
  isBindingPrintedInPrintln,
  type MiniTaskVerifierFn,
} from './helpers.ts';

function hasPrecisionCliffComparisons(code: string): {
  hasF32Cliff: boolean;
  hasF64Distinct: boolean;
} {
  const bindings = extractLetBindings(code);
  const mentions24BitPair = /16_?777_?216\.0/.test(code) && /16_?777_?217\.0/.test(code);

  const directF32 =
    /16_?777_?216\.0(?:_?f32)?\s*==\s*16_?777_?217\.0(?:_?f32)?/.test(code) ||
    /16_?777_?217\.0(?:_?f32)?\s*==\s*16_?777_?216\.0(?:_?f32)?/.test(code);
  const directF64 =
    /16_?777_?216\.0(?:_?f64)?\s*!=\s*16_?777_?217\.0(?:_?f64)?/.test(code) ||
    /16_?777_?217\.0(?:_?f64)?\s*!=\s*16_?777_?216\.0(?:_?f64)?/.test(code);

  const f32Bindings = bindings.filter(
    (b) => b.typeAnnotation === 'f32' || /_?f32\b/.test(b.rhs)
  );
  const f64Bindings = bindings.filter(
    (b) => b.typeAnnotation === 'f64' || /_?f64\b/.test(b.rhs)
  );

  const hasF32Cliff =
    directF32 ||
    (mentions24BitPair &&
      (f32Bindings.length >= 2 ||
        bindings.some((b) => b.name === 'f32_collides' && /==/.test(b.rhs))));
  const hasF64Distinct =
    directF64 ||
    (mentions24BitPair &&
      (f64Bindings.length >= 2 ||
        bindings.some((b) => b.name === 'f64_distinct' && /!=/.test(b.rhs))));

  return { hasF32Cliff, hasF64Distinct };
}

function hasEminFormula(code: string): boolean {
  const bindings = extractLetBindings(code);
  const sources = [code, ...bindings.map((b) => b.rhs)];
  return sources.some(
    (src) =>
      /\b1\s*-\s*emax\b/.test(src) ||
      /-\s*emax\s*\+\s*1\b/.test(src) ||
      /-\s*\(\s*emax\s*-\s*1\s*\)/.test(src)
  );
}

function has11BitExponentMask(code: string): boolean {
  return (
    /0x0*7ff\b/i.test(code) ||
    /\b2047(?:_?[iu](?:32|64))?\b/.test(code) ||
    /\(\s*1(?:_?[iu](?:32|64))?\s*<<\s*11\s*\)\s*-\s*1\b/.test(code)
  );
}

function has22BitPayloadMask(code: string): boolean {
  return (
    /0x0*3f_?ffff\b/i.test(code) ||
    /\b4_?194_?303(?:_?[iu](?:32|64))?\b/.test(code) ||
    /\(\s*1(?:_?[iu](?:32|64))?\s*<<\s*22\s*\)\s*-\s*1\b/.test(code)
  );
}

function has23BitSignificandMask(code: string): boolean {
  return (
    /0x0*7f_?ffff\b/i.test(code) ||
    /\b8_?388_?607(?:_?[iu](?:32|64))?\b/.test(code) ||
    /\(\s*1(?:_?[iu](?:32|64))?\s*<<\s*23\s*\)\s*-\s*1\b/.test(code)
  );
}

function hasCommutativeDecimal64Bias(code: string): boolean {
  const bindings = extractLetBindings(code);
  const sources = [code, ...bindings.map((b) => b.rhs)];
  return sources.some((src) => {
    const mentionsEmax = /\bemax\b/.test(src);
    const mentionsP = /\bp\b/.test(src);
    const subtractsTwo = /-\s*2\b/.test(src);
    return mentionsEmax && mentionsP && subtractsTwo;
  });
}

function hasFourBitMask(code: string): boolean {
  return (
    /&\s*0x0*f(?:_?u(?:8|16|32|64))?\b/i.test(code) ||
    /&\s*0b0*1111(?:_?u(?:8|16|32|64))?\b/i.test(code) ||
    /&\s*15(?:_?u(?:8|16|32|64))?\b/.test(code)
  );
}

function hasEighthsBinarySum(code: string): boolean {
  return (
    /0\.5(?:_?f(?:32|64))?\b/.test(code) &&
    /0\.25(?:_?f(?:32|64))?\b/.test(code) &&
    /0\.125(?:_?f(?:32|64))?\b/.test(code) &&
    /0\.875(?:_?f(?:32|64))?\b/.test(code)
  );
}

function hasQuantumUlpComparison(code: string): boolean {
  const bindings = extractLetBindings(code);
  const hasUlpDenom =
    /8_?388_?608\.0/.test(code) ||
    /f32::EPSILON\b/.test(code) ||
    /1\.1920929e-7/.test(code) ||
    /1(?:_?u(?:32|64))?\s*<<\s*23\b/.test(code);
  const hasHalfUlpDenom =
    /16_?777_?216\.0/.test(code) ||
    /\/\s*2\.0(?:_?f32)?/.test(code) ||
    /1(?:_?u(?:32|64))?\s*<<\s*24\b/.test(code);
  const roundsBinding = bindings.find((b) => b.name === 'half_ulp_rounds_back');
  const checksEquality =
    (roundsBinding && /==/.test(roundsBinding.rhs) && /\+/.test(roundsBinding.rhs)) ||
    /\(\s*1\.0(?:_?f32)?\s*\+\s*[^)]+\)\s*==\s*1\.0(?:_?f32)?/.test(code) ||
    /1\.0(?:_?f32)?\s*==\s*\(\s*1\.0(?:_?f32)?\s*\+/.test(code);
  return hasUlpDenom && hasHalfUlpDenom && Boolean(checksEquality);
}

export const IEEE754_TASK_VERIFIERS: Record<string, MiniTaskVerifierFn> = {
  // -----------------------------------------------------------------------
  // Lesson 9: Nibble-to-Hex Grouping, Binary Fractions & Scientific Notation
  // -----------------------------------------------------------------------
  'l9-t1': defineTaskVerifier({
    checks: [
      {
        label: 'Matches 8-bit binary 0b1010_1111 with 2-nibble hex 0xAF (175)',
        test: ({ cleanCode }) =>
          /0b0*1010_?1111(?:_?u8)?\b/i.test(cleanCode) &&
          /0x0*af(?:_?u8)?\b/i.test(cleanCode),
        detail: 'Update bin_byte to 0b1010_1111 and hex_byte to 0xAF',
      },
      {
        label: 'Prints byte_dec = 175, nibbles_match = true',
        test: ({ stdout }) =>
          /byte_dec\s*=\s*175\b/.test(stdout) && /nibbles_match\s*=\s*true\b/.test(stdout),
      },
    ],
    passMessage:
      'Step 1 passed! Grouping `0b1010_1111` into two 4-bit nibbles gives `1010` (`A`) and `1111` (`F`), so `0xAF == 175`.',
    partialMessage:
      'Ran cleanly! Now update `bin_byte` to `0b1010_1111` and `hex_byte` to `0xAF` so `byte_dec = 175, nibbles_match = true` prints.',
    failMessage: 'Check your binary (`0b`) and hex (`0x`) literal syntax.',
  }),

  'l9-t2': defineTaskVerifier({
    checks: [
      {
        label:
          'Checks binary fraction sum (0.5 + 0.25 + 0.125 == 0.875) and non-exact 0.1 + 0.2 != 0.3',
        test: ({ cleanCode }) =>
          hasEighthsBinarySum(cleanCode) &&
          /0\.1(?:_?f(?:32|64))?/.test(cleanCode) &&
          /0\.2(?:_?f(?:32|64))?/.test(cleanCode) &&
          /0\.3(?:_?f(?:32|64))?/.test(cleanCode),
        detail:
          'Compare (0.5_f64 + 0.25_f64 + 0.125_f64) == 0.875_f64 and (0.1_f64 + 0.2_f64) != 0.3_f64',
      },
      {
        label: 'Prints binary_fraction_exact = true, decimal_tenth_rounds = true',
        test: ({ stdout }) =>
          /binary_fraction_exact\s*=\s*true\b/.test(stdout) &&
          /decimal_tenth_rounds\s*=\s*true\b/.test(stdout),
      },
    ],
    passMessage:
      'Step 2 passed! Fractions built from 1/2, 1/4, and 1/8 terminate cleanly in base 2, whereas 0.1 repeats forever just like 1/3 does in base 10.',
    partialMessage:
      'Compiles! Now set `binary_fraction_exact` to `(0.5_f64 + 0.25_f64 + 0.125_f64) == 0.875_f64` and `decimal_tenth_rounds` to `(0.1_f64 + 0.2_f64) != 0.3_f64`.',
    failMessage: 'Make sure both sides of each comparison use `_f64` floats.',
  }),

  'l9-t3': defineTaskVerifier({
    compileLabel: 'Compiles cleanly without E0369 (`^` XOR on floats)',
    checks: [
      {
        label: 'Replaces invalid `^` exponent with real power-of-two factor (4.0_f64 or 2.0 * 2.0)',
        requiresCompile: true,
        test: ({ cleanCode }) =>
          !/\^/.test(cleanCode) &&
          /\*/.test(cleanCode) &&
          /1\.5(?:_?f64)?/.test(cleanCode),
      },
      {
        label: 'Prints sci_value = 6.0, matches_six = true',
        test: ({ stdout }) =>
          /sci_value\s*=\s*6\.0\b/.test(stdout) && /matches_six\s*=\s*true\b/.test(stdout),
      },
    ],
    passMessage:
      'Step 3 passed! In Rust, `^` is bitwise XOR (never power!), and `1.5 * 4.0 = 6.0` represents binary scientific notation `1.1_2 * 2^2`.',
    partialMessage: 'Compiles! Make sure `sci_value = 6.0, matches_six = true` prints.',
    failMessage:
      'In Rust `^` is XOR, not exponentiation—replace `2.0_f64 ^ 2.0_f64` with `4.0_f64` (or `2.0_f64 * 2.0_f64`).',
  }),

  // -----------------------------------------------------------------------
  // Lesson 10: Bit Shifts, Masks & Peeking Inside Floats
  // -----------------------------------------------------------------------
  'l10-t1': defineTaskVerifier({
    checks: [
      {
        label: 'Uses left shift (<< 3) and 4-bit mask (& 0x0f or & 0b0000_1111)',
        test: ({ cleanCode }) => /<<\s*3\b/.test(cleanCode) && hasFourBitMask(cleanCode),
        detail: 'Update the mask from 0x03 to 0x0f (or 0b0000_1111)',
      },
      {
        label: 'Prints shifted = 8, low_nibble = 6',
        test: ({ stdout }) =>
          /shifted\s*=\s*8\b/.test(stdout) && /low_nibble\s*=\s*6\b/.test(stdout),
      },
    ],
    passMessage:
      'Step 1 passed! `1u8 << 3` builds `2^3 = 8`, and `& 0x0f` acts like a 4-bit stencil keeping only the lower nibble (`0b0110 = 6`).',
    partialMessage:
      'Ran cleanly! Now change `& 0x03` to `& 0x0f` (or `& 0b0000_1111`) so `low_nibble = 6` prints.',
    failMessage: 'Check your shift and bitwise AND mask syntax.',
  }),

  'l10-t2': defineTaskVerifier({
    checks: [
      {
        label: 'Packs two 4-bit fields with (high << 4) | low and unpacks with >> 4 and & 0x0f',
        test: ({ cleanCode }) =>
          /<<\s*4\b/.test(cleanCode) &&
          /\|/.test(cleanCode) &&
          />>\s*4\b/.test(cleanCode) &&
          hasFourBitMask(cleanCode),
        detail:
          'Use (high << 4) | low to pack, (packed >> 4) & 0x0f for high_back, and packed & 0x0f for low_back',
      },
      {
        label: 'Prints packed = 165, high_back = 10, low_back = 5',
        test: ({ stdout }) =>
          /packed\s*=\s*165\b/.test(stdout) &&
          /high_back\s*=\s*10\b/.test(stdout) &&
          /low_back\s*=\s*5\b/.test(stdout),
      },
    ],
    passMessage:
      'Step 2 passed! You just used the exact pack (`<<` + `|`) and unpack (`>>` + `&`) pattern that IEEE 754 uses for `(S, E, T)` fields!',
    partialMessage:
      'Compiles! Now set `packed = (high << 4) | low`, `high_back = (packed >> 4) & 0x0f`, and `low_back = packed & 0x0f`.',
    failMessage: 'Wrap shifts in parentheses like `(high << 4) | low` and `(packed >> 4) & 0x0f`.',
  }),

  'l10-t3': defineTaskVerifier({
    compileLabel: 'Compiles cleanly without E0369 float shift error',
    checks: [
      {
        label: 'Calls .to_bits() before shifting right by 31 bits (>> 31)',
        requiresCompile: true,
        test: ({ cleanCode }) =>
          /\.to_bits\s*\(\s*\)/.test(cleanCode) && />>\s*31\b/.test(cleanCode),
      },
      {
        label: 'Prints as_int = -1, sign_bit = 1',
        test: ({ stdout }) =>
          /as_int\s*=\s*-1\b/.test(stdout) && /sign_bit\s*=\s*1\b/.test(stdout),
      },
    ],
    passMessage:
      'Step 3 passed! `num as i32` converts the math value (`-1`), while `num.to_bits() >> 31` X-rays the raw 32-bit switchboard to read the sign bit (`1` = negative).',
    partialMessage: 'Compiles! Make sure it prints `as_int = -1, sign_bit = 1`.',
    failMessage:
      'Call `num.to_bits() >> 31` because Rust only allows `>>` on integer bit patterns (`u32`), not directly on `f32`.',
  }),

  // -----------------------------------------------------------------------
  // Lesson 11: IEEE 754-2019 Levels, Radix & Precision (p, emax, emin)
  // -----------------------------------------------------------------------
  'l11-t1': defineTaskVerifier({
    checks: [
      {
        label: 'Compares 1.0_f32 + ULP (2^-23) vs 1.0_f32 + half-ULP (2^-24) (§3.3)',
        test: ({ cleanCode, stdout }) =>
          hasQuantumUlpComparison(cleanCode) &&
          (isBindingPrintedInPrintln(cleanCode, 'half_ulp_rounds_back') ||
            /half_ulp_rounds_back\s*=/.test(stdout)),
        detail:
          'Set half_ulp_rounds_back to (1.0_f32 + half_ulp) == 1.0_f32 (where half_ulp = 2^-24)',
      },
      {
        label: 'Prints full_ulp_steps = true, half_ulp_rounds_back = true',
        test: ({ stdout }) =>
          /full_ulp_steps\s*=\s*true\b/.test(stdout) &&
          /half_ulp_rounds_back\s*=\s*true\b/.test(stdout),
      },
    ],
    passMessage:
      'Step 1 passed! At `1.0_f32` (`e = 0, p = 24`), IEEE 754 §3.3 quantum spacing is `2^-23`, so adding `2^-23` advances to the next float while adding half a quantum (`2^-24`) ties-to-even back to `1.0_f32`.',
    partialMessage:
      'Ran cleanly! Now update `half_ulp_rounds_back` to `(1.0_f32 + half_ulp) == 1.0_f32` so both checks print `true`.',
    failMessage: 'Check your `f32` quantum comparison syntax.',
  }),

  'l11-t2': defineTaskVerifier({
    checks: [
      {
        label: 'Tests 2^24 vs 2^24 + 1 in both binary32 (f32, p=24) and binary64 (f64, p=53)',
        test: ({ cleanCode }) => {
          const { hasF32Cliff, hasF64Distinct } = hasPrecisionCliffComparisons(cleanCode);
          return hasF32Cliff && hasF64Distinct;
        },
        detail:
          'Compare 16_777_216.0_f32 == 16_777_217.0_f32 and 16_777_216.0_f64 != 16_777_217.0_f64',
      },
      {
        label: 'Prints f32_collides = true, f64_distinct = true',
        test: ({ stdout }) =>
          /f32_collides\s*=\s*true\b/.test(stdout) && /f64_distinct\s*=\s*true\b/.test(stdout),
      },
    ],
    passMessage:
      'Step 2 passed! At 2^24 = 16,777,216, binary32 (p = 24) has quantum step 2^1 = 2 so 16,777,217.0_f32 rounds back to 16,777,216.0_f32, while binary64 (p = 53) keeps them distinct.',
    partialMessage:
      'Compiles! Now write `16_777_216.0_f32 == 16_777_217.0_f32` and `16_777_216.0_f64 != 16_777_217.0_f64`.',
    failMessage: 'Make sure you use `_f32` on the first comparison and `_f64` on the second.',
  }),

  'l11-t3': defineTaskVerifier({
    compileLabel: 'Compiles cleanly without E0308 f32/i32 mismatch',
    checks: [
      {
        label: 'Computes emin = 1 - emax in integer arithmetic (§3.3)',
        requiresCompile: true,
        test: ({ cleanCode }) => hasEminFormula(cleanCode),
      },
      {
        label: 'Prints emin = -126, q_min_normal = -149',
        test: ({ stdout }) =>
          /emin\s*=\s*-126\b/.test(stdout) && /q_min_normal\s*=\s*-149\b/.test(stdout),
      },
    ],
    passMessage:
      'Step 3 passed! In IEEE 754 §3.3, `emin = 1 - emax` (`-126` for `binary32`), and `q_min_normal = emin - (p - 1) = -149`.',
    partialMessage:
      'Compiles! Make sure `emin` uses `1 - emax` so `emin = -126, q_min_normal = -149` prints.',
    failMessage:
      'Replace `1.0_f32 - emax` with integer `1 - emax` so both operands have type `i32`.',
  }),

  // -----------------------------------------------------------------------
  // Lesson 12: Binary Interchange Bit Layout (S, E, T & Implicit Leading Bit)
  // -----------------------------------------------------------------------
  'l12-t1': defineTaskVerifier({
    checks: [
      {
        label: 'Inspects raw binary32 bit string via .to_bits()',
        test: ({ cleanCode }) => /\.to_bits\s*\(\s*\)/.test(cleanCode),
      },
      {
        label: 'Updated sample to 6.5_f32 so sign_s = 0, biased_e = 129, trailing_t = 5242880',
        test: ({ stdout }) =>
          /sign_s\s*=\s*0\b/.test(stdout) &&
          /biased_e\s*=\s*129\b/.test(stdout) &&
          /trailing_t\s*=\s*5242880\b/.test(stdout),
        detail: 'Change sample from -6.5_f32 to 6.5_f32 so sign_s flips from 1 to 0',
      },
    ],
    passMessage:
      'Step 1 passed! Changing `-6.5_f32` to `6.5_f32` flipped sign bit `S` from `1` to `0` while keeping `E = 129` (`e = 2`) and `T = 5242880` (`0x50_0000`) identical.',
    partialMessage:
      'Ran cleanly! Now change `sample` from `-6.5_f32` to `6.5_f32` so `sign_s = 0` prints.',
    failMessage: 'Check your `sample.to_bits()` expression.',
  }),

  'l12-t2': defineTaskVerifier({
    checks: [
      {
        label: 'Packs (S << 31) | (E << 23) | T into f32::from_bits(...)',
        test: ({ cleanCode }) =>
          /\bf32::from_bits\s*\(/.test(cleanCode) &&
          /<<\s*31/.test(cleanCode) &&
          /<<\s*23/.test(cleanCode),
      },
      {
        label: 'Sets E = 127 and T = 1 << 22 (0x40_0000) so reconstructed = 1.5',
        test: ({ stdout }) => /reconstructed\s*=\s*1\.5\b/.test(stdout),
        detail:
          'Set biased_e = 127 and trailing_t = 1u32 << 22 (because the leading 1. is implicit!)',
      },
    ],
    passMessage:
      'Step 2 passed! With `S = 0`, `E = 127` (`e = 0`), and `T = 1 << 22` (`d1 = 1` after the implicit leading `d0 = 1`), `f32::from_bits` synthesized `+1.5_f32` (`0x3FC0_0000`).',
    partialMessage:
      'Compiles! Now set `biased_e = 127` and `trailing_t = 1u32 << 22` (`0x40_0000`) so `reconstructed = 1.5` prints.',
    failMessage: 'Make sure `biased_e` and `trailing_t` have type `u32`.',
  }),

  'l12-t3': defineTaskVerifier({
    compileLabel: 'Compiles cleanly without E0308 u64/i32 mismatch',
    checks: [
      {
        label: 'Extracts 11-bit binary64 biased exponent ((bits >> 52) & 0x7ff)',
        requiresCompile: true,
        test: ({ cleanCode }) =>
          />>\s*52/.test(cleanCode) && has11BitExponentMask(cleanCode),
      },
      {
        label: 'Prints biased_e = 1026, unbiased_e = 3 for 8.0_f64',
        test: ({ stdout }) =>
          /biased_e\s*=\s*1026\b/.test(stdout) && /unbiased_e\s*=\s*3\b/.test(stdout),
      },
    ],
    passMessage:
      'Step 3 passed! In `binary64` (`f64`, Table 3.5), `w = 11`, `t = 52`, and `bias = 1023`, so `8.0_f64 = 1.0 * 2^3` has `E = 1026` and `e = 3`.',
    partialMessage: 'Compiles! Make sure it prints `biased_e = 1026, unbiased_e = 3`.',
    failMessage: 'Cast `(biased_e as i32) - 1023` so both operands of `-` have type `i32`.',
  }),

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
