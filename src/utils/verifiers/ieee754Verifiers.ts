import {
  defineTaskVerifier,
  doesActiveBindingMatchSymbolicFormula,
  doesActiveCodeContainIntMask,
  extractActiveLetBindings,
  extractLetBindings,
  isBindingPrintedInPrintln,
  type MiniTaskVerifierFn,
} from './helpers.ts';
import { IEEE754_SPECIAL_VALUES_VERIFIERS } from './ieee754SpecialValuesVerifiers.ts';

function hasPrecisionCliffComparisons(code: string): {
  hasF32Cliff: boolean;
  hasF64Distinct: boolean;
} {
  const bindings = extractActiveLetBindings(code);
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
  return doesActiveBindingMatchSymbolicFormula(code, [
    { env: { emax: 127n, p: 24n }, expected: -126n },
    { env: { emax: 1023n, p: 53n }, expected: -1022n },
  ]);
}

function has11BitExponentMask(code: string): boolean {
  return doesActiveCodeContainIntMask(code, 0x7ffn);
}

function hasFourBitMask(code: string): boolean {
  return doesActiveCodeContainIntMask(code, 0x0fn);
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

  ...IEEE754_SPECIAL_VALUES_VERIFIERS,
};
