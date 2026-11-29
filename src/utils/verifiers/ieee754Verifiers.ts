import type { TaskSpecCheck } from '../../types/workbench.ts';
import {
  buildResult,
  extractLetBindings,
  isBindingPrintedInPrintln,
  type MiniTaskVerifierFn,
} from './helpers.ts';

function hasCommutativeDyadicSum(code: string): boolean {
  const bindings = extractLetBindings(code);
  const sources = [code, ...bindings.map((b) => b.rhs)];
  const hasHalfAndQuarter = sources.some(
    (src) =>
      /0\.5(?:_?f(?:32|64))?\s*\+\s*0\.25(?:_?f(?:32|64))?/.test(src) ||
      /0\.25(?:_?f(?:32|64))?\s*\+\s*0\.5(?:_?f(?:32|64))?/.test(src)
  );
  const hasThreeQuarters = sources.some((src) => /0\.75(?:_?f(?:32|64))?/.test(src));
  if (hasHalfAndQuarter && hasThreeQuarters) return true;

  // Also support indirect bindings: e.g. let a = 0.5; let b = 0.25; (a + b) == 0.75
  const hasHalfBinding = bindings.some((b) => /^0\.5(?:_?f(?:32|64))?$/.test(b.rhs.trim()));
  const hasQuarterBinding = bindings.some((b) => /^0\.25(?:_?f(?:32|64))?$/.test(b.rhs.trim()));
  return hasHalfBinding && hasQuarterBinding && hasThreeQuarters;
}

function hasPrecisionCliffComparisons(code: string): { hasF32Cliff: boolean; hasF64Distinct: boolean } {
  const bindings = extractLetBindings(code);
  const mentions24BitPair =
    /16_?777_?216\.0/.test(code) && /16_?777_?217\.0/.test(code);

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
      (f32Bindings.length >= 2 || bindings.some((b) => b.name === 'f32_collides' && /==/.test(b.rhs))));
  const hasF64Distinct =
    directF64 ||
    (mentions24BitPair &&
      (f64Bindings.length >= 2 || bindings.some((b) => b.name === 'f64_distinct' && /!=/.test(b.rhs))));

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
  const hasHalf = /0\.5(?:_?f(?:32|64))?\b/.test(code);
  const hasQuarter = /0\.25(?:_?f(?:32|64))?\b/.test(code);
  const hasEighth = /0\.125(?:_?f(?:32|64))?\b/.test(code);
  const hasTarget = /0\.875(?:_?f(?:32|64))?\b/.test(code);
  return hasHalf && hasQuarter && hasEighth && hasTarget;
}

export const IEEE754_TASK_VERIFIERS: Record<string, MiniTaskVerifierFn> = {
  // -----------------------------------------------------------------------
  // Lesson 9 (Prelim 1): Binary Numbers, Fractions & Why Floating Point Exists
  // -----------------------------------------------------------------------
  'l9-t1': ({ taskId, cleanCode, stdout: out, compiled }) => {
    const hasBinFifteen = /0b0*1111(?:_?u8)?\b/i.test(cleanCode);
    const hasHexFifteen = /0x0*f(?:_?u8)?\b/i.test(cleanCode);
    const printsExpected =
      /matches_ten\s*=\s*true\b/.test(out) && /matches_fifteen\s*=\s*true\b/.test(out);
    const checks: TaskSpecCheck[] = [
      { label: 'Compiles cleanly with rustc', passed: compiled },
      {
        label: 'Uses binary 0b1111 and hex 0x0F (both equal to 15)',
        passed: hasBinFifteen && hasHexFifteen,
        detail: !(hasBinFifteen && hasHexFifteen)
          ? 'Set bin_fifteen to 0b1111 and hex_fifteen to 0x0F'
          : undefined,
      },
      {
        label: 'Prints matches_ten = true, matches_fifteen = true',
        passed: printsExpected,
      },
    ];
    return buildResult(
      taskId,
      checks,
      'Step 1 passed! `0b1111`, `0x0F`, and `15` are three notations for the exact same 4-bit pattern (8 + 4 + 2 + 1).',
      'Ran cleanly! Now update `bin_fifteen` to `0b1111` and `hex_fifteen` to `0x0F` so `matches_fifteen = true` prints.',
      'Check your binary (`0b`) and hex (`0x`) literal syntax.',
      compiled
    );
  },

  'l9-t2': ({ taskId, cleanCode, stdout: out, compiled }) => {
    const hasSum = hasEighthsBinarySum(cleanCode);
    const hasTenthCheck =
      /0\.1(?:_?f(?:32|64))?/.test(cleanCode) &&
      /0\.2(?:_?f(?:32|64))?/.test(cleanCode) &&
      /0\.3(?:_?f(?:32|64))?/.test(cleanCode);
    const printsExpected =
      /binary_fraction_exact\s*=\s*true\b/.test(out) &&
      /decimal_tenth_rounds\s*=\s*true\b/.test(out);
    const checks: TaskSpecCheck[] = [
      { label: 'Compiles cleanly with rustc', passed: compiled },
      {
        label: 'Checks binary fraction sum (0.5 + 0.25 + 0.125 == 0.875) and non-exact 0.1 + 0.2 != 0.3',
        passed: hasSum && hasTenthCheck,
        detail: !(hasSum && hasTenthCheck)
          ? 'Compare (0.5_f64 + 0.25_f64 + 0.125_f64) == 0.875_f64 and (0.1_f64 + 0.2_f64) != 0.3_f64'
          : undefined,
      },
      {
        label: 'Prints binary_fraction_exact = true, decimal_tenth_rounds = true',
        passed: printsExpected,
      },
    ];
    return buildResult(
      taskId,
      checks,
      'Step 2 passed! Fractions built from 1/2, 1/4, and 1/8 terminate cleanly in base 2, whereas 0.1 repeats forever just like 1/3 does in base 10.',
      'Compiles! Now set `binary_fraction_exact` to `(0.5_f64 + 0.25_f64 + 0.125_f64) == 0.875_f64` and `decimal_tenth_rounds` to `(0.1_f64 + 0.2_f64) != 0.3_f64`.',
      'Make sure both sides of each comparison use `_f64` floats.',
      compiled
    );
  },

  'l9-t3': ({ taskId, cleanCode, stdout: out, compiled }) => {
    const multipliesSci = /\*/.test(cleanCode) && /1\.5(?:_?f64)?/.test(cleanCode);
    const printsExpected =
      /sci_value\s*=\s*6\.0\b/.test(out) && /matches_six\s*=\s*true\b/.test(out);
    const checks: TaskSpecCheck[] = [
      { label: 'Compiles cleanly without f64 * i32 type mismatch', passed: compiled },
      {
        label: 'Multiplies significand (1.5_f64) by power-of-two scale (4.0_f64)',
        passed: compiled && multipliesSci,
      },
      {
        label: 'Prints sci_value = 6.0, matches_six = true',
        passed: printsExpected,
      },
    ];
    return buildResult(
      taskId,
      checks,
      'Step 3 passed! `6.0 = 1.5 * 2^2` (`1.1_2 * 2^2`) is binary scientific notation—and Rust ensures both sides are `f64` before multiplying.',
      'Compiles! Make sure `sci_value = 6.0, matches_six = true` prints.',
      'Change `power_of_two` from `i32` (`4`) to `f64` (`4.0_f64`), or cast `power_of_two as f64`.',
      compiled
    );
  },

  // -----------------------------------------------------------------------
  // Lesson 10 (Prelim 2): Bit Shifts, Masks & Peeking Inside Floats
  // -----------------------------------------------------------------------
  'l10-t1': ({ taskId, cleanCode, stdout: out, compiled }) => {
    const hasShift = /<<\s*3\b/.test(cleanCode);
    const hasMask = hasFourBitMask(cleanCode);
    const printsExpected = /shifted\s*=\s*8\b/.test(out) && /low_nibble\s*=\s*6\b/.test(out);
    const checks: TaskSpecCheck[] = [
      { label: 'Compiles cleanly with rustc', passed: compiled },
      {
        label: 'Uses left shift (<< 3) and 4-bit mask (& 0x0f or & 0b0000_1111)',
        passed: hasShift && hasMask,
        detail: !hasMask ? 'Update the mask from 0x03 to 0x0f (or 0b0000_1111)' : undefined,
      },
      {
        label: 'Prints shifted = 8, low_nibble = 6',
        passed: printsExpected,
      },
    ];
    return buildResult(
      taskId,
      checks,
      'Step 1 passed! `1u8 << 3` builds `2^3 = 8`, and `& 0x0f` acts like a 4-bit stencil keeping only the lower nibble (`0b0110 = 6`).',
      'Ran cleanly! Now change `& 0x03` to `& 0x0f` (or `& 0b0000_1111`) so `low_nibble = 6` prints.',
      'Check your shift and bitwise AND mask syntax.',
      compiled
    );
  },

  'l10-t2': ({ taskId, cleanCode, stdout: out, compiled }) => {
    const packs = /<<\s*4\b/.test(cleanCode) && /\|/.test(cleanCode);
    const unpacks = />>\s*4\b/.test(cleanCode) && hasFourBitMask(cleanCode);
    const printsExpected =
      /packed\s*=\s*165\b/.test(out) &&
      /high_back\s*=\s*10\b/.test(out) &&
      /low_back\s*=\s*5\b/.test(out);
    const checks: TaskSpecCheck[] = [
      { label: 'Compiles cleanly with rustc', passed: compiled },
      {
        label: 'Packs two 4-bit fields with (high << 4) | low and unpacks with >> 4 and & 0x0f',
        passed: packs && unpacks,
        detail: !(packs && unpacks)
          ? 'Use (high << 4) | low to pack, (packed >> 4) & 0x0f for high_back, and packed & 0x0f for low_back'
          : undefined,
      },
      {
        label: 'Prints packed = 165, high_back = 10, low_back = 5',
        passed: printsExpected,
      },
    ];
    return buildResult(
      taskId,
      checks,
      'Step 2 passed! You just used the exact pack (`<<` + `|`) and unpack (`>>` + `&`) pattern that IEEE 754 uses for `(S, E, T)` fields!',
      'Compiles! Now set `packed = (high << 4) | low`, `high_back = (packed >> 4) & 0x0f`, and `low_back = packed & 0x0f`.',
      'Wrap shifts in parentheses like `(high << 4) | low` and `(packed >> 4) & 0x0f`.',
      compiled
    );
  },

  'l10-t3': ({ taskId, cleanCode, stdout: out, compiled }) => {
    const usesToBits = /\.to_bits\s*\(\s*\)/.test(cleanCode) && />>\s*31\b/.test(cleanCode);
    const printsExpected =
      /as_int\s*=\s*-1\b/.test(out) && /sign_bit\s*=\s*1\b/.test(out);
    const checks: TaskSpecCheck[] = [
      { label: 'Compiles cleanly without E0369 float shift error', passed: compiled },
      {
        label: 'Calls .to_bits() before shifting right by 31 bits (>> 31)',
        passed: compiled && usesToBits,
      },
      {
        label: 'Prints as_int = -1, sign_bit = 1',
        passed: printsExpected,
      },
    ];
    return buildResult(
      taskId,
      checks,
      'Step 3 passed! `num as i32` converts the math value (`-1`), while `num.to_bits() >> 31` X-rays the raw 32-bit switchboard to read the sign bit (`1` = negative).',
      'Compiles! Make sure it prints `as_int = -1, sign_bit = 1`.',
      'Call `num.to_bits() >> 31` because Rust only allows `>>` on integer bit patterns (`u32`), not directly on `f32`.',
      compiled
    );
  },

  // -----------------------------------------------------------------------
  // Lesson 11: IEEE 754-2019 Levels, Radix & Precision (p, emax, emin)
  // -----------------------------------------------------------------------
  'l11-t1': ({ taskId, cleanCode, stdout: out, compiled }) => {
    const hasDyadicComparison = hasCommutativeDyadicSum(cleanCode);
    const printsBindings =
      isBindingPrintedInPrintln(cleanCode, 'exact_dyadic') || /exact_dyadic\s*=/.test(out);
    const printsExpected =
      /non_dyadic\s*=\s*false\b/.test(out) && /exact_dyadic\s*=\s*true\b/.test(out);
    const checks: TaskSpecCheck[] = [
      { label: 'Compiles cleanly with rustc', passed: compiled },
      {
        label: 'Compares dyadic sum (0.5_f64 + 0.25_f64) == 0.75_f64',
        passed: hasDyadicComparison && printsBindings,
        detail: !hasDyadicComparison
          ? 'Set exact_dyadic to (0.5_f64 + 0.25_f64) == 0.75_f64 (or 0.25_f64 + 0.5_f64 == 0.75_f64)'
          : undefined,
      },
      {
        label: 'Prints non_dyadic = false, exact_dyadic = true',
        passed: printsExpected,
        detail: !printsExpected
          ? 'Ensure non_dyadic prints false and exact_dyadic prints true'
          : undefined,
      },
    ];
    return buildResult(
      taskId,
      checks,
      'Step 1 passed! In radix 2 (IEEE 754 §3.2), 0.1 + 0.2 rounds at Level 2, whereas dyadic fractions (2^-1 + 2^-2 = 0.75) are represented with zero rounding error.',
      'Ran cleanly! Now update `exact_dyadic` to `(0.5_f64 + 0.25_f64) == 0.75_f64` so `exact_dyadic = true` prints.',
      'Check your floating-point comparison syntax.',
      compiled
    );
  },

  'l11-t2': ({ taskId, cleanCode, stdout: out, compiled }) => {
    const { hasF32Cliff, hasF64Distinct } = hasPrecisionCliffComparisons(cleanCode);
    const printsExpected =
      /f32_collides\s*=\s*true\b/.test(out) && /f64_distinct\s*=\s*true\b/.test(out);
    const checks: TaskSpecCheck[] = [
      { label: 'Compiles cleanly with rustc', passed: compiled },
      {
        label: 'Tests 2^24 vs 2^24 + 1 in both binary32 (f32, p=24) and binary64 (f64, p=53)',
        passed: hasF32Cliff && hasF64Distinct,
        detail: !(hasF32Cliff && hasF64Distinct)
          ? 'Compare 16_777_216.0_f32 == 16_777_217.0_f32 and 16_777_216.0_f64 != 16_777_217.0_f64'
          : undefined,
      },
      {
        label: 'Prints f32_collides = true, f64_distinct = true',
        passed: printsExpected,
      },
    ];
    return buildResult(
      taskId,
      checks,
      'Step 2 passed! At 2^24 = 16,777,216, binary32 (p = 24) has quantum step 2^1 = 2 so 16,777,217.0_f32 rounds back to 16,777,216.0_f32, while binary64 (p = 53) keeps them distinct.',
      'Compiles! Now write `16_777_216.0_f32 == 16_777_217.0_f32` and `16_777_216.0_f64 != 16_777_217.0_f64`.',
      'Make sure you use `_f32` on the first comparison and `_f64` on the second.',
      compiled
    );
  },

  'l11-t3': ({ taskId, cleanCode, stdout: out, compiled }) => {
    const usesEminFormula = hasEminFormula(cleanCode);
    const printsExpected =
      /emin\s*=\s*-126\b/.test(out) && /q_min_normal\s*=\s*-149\b/.test(out);
    const checks: TaskSpecCheck[] = [
      { label: 'Compiles cleanly without E0308 f32/i32 mismatch', passed: compiled },
      {
        label: 'Computes emin = 1 - emax in integer arithmetic (§3.3)',
        passed: compiled && usesEminFormula,
      },
      {
        label: 'Prints emin = -126, q_min_normal = -149',
        passed: printsExpected,
      },
    ];
    return buildResult(
      taskId,
      checks,
      'Step 3 passed! In IEEE 754 §3.3, `emin = 1 - emax` (`-126` for `binary32`), and `q_min_normal = emin - (p - 1) = -149`.',
      'Compiles! Make sure `emin` uses `1 - emax` so `emin = -126, q_min_normal = -149` prints.',
      'Replace `1.0_f32 - emax` with integer `1 - emax` so both operands have type `i32`.',
      compiled
    );
  },

  // -----------------------------------------------------------------------
  // Lesson 12: Binary Interchange Bit Layout (S, E, T & Implicit Leading Bit)
  // -----------------------------------------------------------------------
  'l12-t1': ({ taskId, cleanCode, stdout: out, compiled }) => {
    const usesToBits = /\.to_bits\s*\(\s*\)/.test(cleanCode);
    const printsExpected =
      /sign_s\s*=\s*0\b/.test(out) &&
      /biased_e\s*=\s*129\b/.test(out) &&
      /trailing_t\s*=\s*5242880\b/.test(out);
    const checks: TaskSpecCheck[] = [
      { label: 'Compiles cleanly with rustc', passed: compiled },
      { label: 'Inspects raw binary32 bit string via .to_bits()', passed: usesToBits },
      {
        label: 'Updated sample to 6.5_f32 so sign_s = 0, biased_e = 129, trailing_t = 5242880',
        passed: printsExpected,
        detail: !printsExpected
          ? 'Change sample from -6.5_f32 to 6.5_f32 so sign_s flips from 1 to 0'
          : undefined,
      },
    ];
    return buildResult(
      taskId,
      checks,
      'Step 1 passed! Changing `-6.5_f32` to `6.5_f32` flipped sign bit `S` from `1` to `0` while keeping `E = 129` (`e = 2`) and `T = 5242880` (`0x50_0000`) identical.',
      'Ran cleanly! Now change `sample` from `-6.5_f32` to `6.5_f32` so `sign_s = 0` prints.',
      'Check your `sample.to_bits()` expression.',
      compiled
    );
  },

  'l12-t2': ({ taskId, cleanCode, stdout: out, compiled }) => {
    const usesFromBits = /\bf32::from_bits\s*\(/.test(cleanCode);
    const packsFields = /<<\s*31/.test(cleanCode) && /<<\s*23/.test(cleanCode);
    const printsExpected = /reconstructed\s*=\s*1\.5\b/.test(out);
    const checks: TaskSpecCheck[] = [
      { label: 'Compiles cleanly with rustc', passed: compiled },
      {
        label: 'Packs (S << 31) | (E << 23) | T into f32::from_bits(...)',
        passed: usesFromBits && packsFields,
      },
      {
        label: 'Sets E = 127 and T = 1 << 22 (0x40_0000) so reconstructed = 1.5',
        passed: printsExpected,
        detail: !printsExpected
          ? 'Set biased_e = 127 and trailing_t = 1u32 << 22 (because the leading 1. is implicit!)'
          : undefined,
      },
    ];
    return buildResult(
      taskId,
      checks,
      'Step 2 passed! With `S = 0`, `E = 127` (`e = 0`), and `T = 1 << 22` (`d1 = 1` after the implicit leading `d0 = 1`), `f32::from_bits` synthesized `+1.5_f32` (`0x3FC0_0000`).',
      'Compiles! Now set `biased_e = 127` and `trailing_t = 1u32 << 22` (`0x40_0000`) so `reconstructed = 1.5` prints.',
      'Make sure `biased_e` and `trailing_t` have type `u32`.',
      compiled
    );
  },

  'l12-t3': ({ taskId, cleanCode, stdout: out, compiled }) => {
    const unpacksExp52 = />>\s*52/.test(cleanCode) && has11BitExponentMask(cleanCode);
    const printsExpected =
      /biased_e\s*=\s*1026\b/.test(out) && /unbiased_e\s*=\s*3\b/.test(out);
    const checks: TaskSpecCheck[] = [
      { label: 'Compiles cleanly without E0308 u64/i32 mismatch', passed: compiled },
      {
        label: 'Extracts 11-bit binary64 biased exponent ((bits >> 52) & 0x7ff)',
        passed: compiled && unpacksExp52,
      },
      {
        label: 'Prints biased_e = 1026, unbiased_e = 3 for 8.0_f64',
        passed: printsExpected,
      },
    ];
    return buildResult(
      taskId,
      checks,
      'Step 3 passed! In `binary64` (`f64`, Table 3.5), `w = 11`, `t = 52`, and `bias = 1023`, so `8.0_f64 = 1.0 * 2^3` has `E = 1026` and `e = 3`.',
      'Compiles! Make sure it prints `biased_e = 1026, unbiased_e = 3`.',
      'Cast `(biased_e as i32) - 1023` so both operands of `-` have type `i32`.',
      compiled
    );
  },

  // -----------------------------------------------------------------------
  // Lesson 13: Subnormal Numbers & Signed Zeros (Reserved Exponent E = 0)
  // -----------------------------------------------------------------------
  'l13-t1': ({ taskId, cleanCode, stdout: out, compiled }) => {
    const usesFromBits = /\bf32::from_bits\s*\(/.test(cleanCode);
    const printsExpected =
      /is_double\s*=\s*true\b/.test(out) && /exp_field\s*=\s*0\b/.test(out);
    const checks: TaskSpecCheck[] = [
      { label: 'Compiles cleanly with rustc', passed: compiled },
      { label: 'Constructs subnormals from raw bit strings via f32::from_bits', passed: usesFromBits },
      {
        label: 'Updated two_sub to f32::from_bits(2) so is_double = true, exp_field = 0',
        passed: printsExpected,
        detail: !printsExpected
          ? 'Change two_sub from f32::from_bits(3) to f32::from_bits(2)'
          : undefined,
      },
    ];
    return buildResult(
      taskId,
      checks,
      'Step 1 passed! At `E = 0`, subnormals step linearly in multiples of the smallest subnormal quantum `2^-149` (`f32::from_bits(1) + f32::from_bits(1) == f32::from_bits(2)`).',
      'Ran cleanly! Now change `two_sub` from `f32::from_bits(3)` to `f32::from_bits(2)` so `is_double = true` prints.',
      'Check your `f32::from_bits(2)` call.',
      compiled
    );
  },

  'l13-t2': ({ taskId, cleanCode, stdout: out, compiled }) => {
    const usesToBits = /\.to_bits\s*\(\s*\)/.test(cleanCode);
    const usesReciprocal = /1\.0(?:_?f32)?\s*\/\s*(?:pos_z|neg_z|0\.0|-0\.0)/.test(cleanCode);
    const printsExpected =
      /values_eq\s*=\s*true\b/.test(out) &&
      /bits_neq\s*=\s*true\b/.test(out) &&
      /recips_opposite\s*=\s*true\b/.test(out);
    const checks: TaskSpecCheck[] = [
      { label: 'Compiles cleanly with rustc', passed: compiled },
      {
        label: 'Compares +0.0 and -0.0 by value (==), by .to_bits(), and by 1.0 / z reciprocals',
        passed: usesToBits && usesReciprocal,
        detail: !(usesToBits && usesReciprocal)
          ? 'Compare pos_z == neg_z, pos_z.to_bits() != neg_z.to_bits(), and (1.0_f32 / pos_z) != (1.0_f32 / neg_z)'
          : undefined,
      },
      {
        label: 'Prints values_eq = true, bits_neq = true, recips_opposite = true',
        passed: printsExpected,
      },
    ];
    return buildResult(
      taskId,
      checks,
      'Step 2 passed! In IEEE 754 §3.4(e), `+0.0` (`0x0000_0000`) and `-0.0` (`0x8000_0000`) compare equal via `==`, but `.to_bits()` and `1.0 / ±0.0` (`+inf` vs `-inf`) distinguish their sign bit `S`.',
      'Compiles! Now set `values_eq`, `bits_neq`, and `recips_opposite` using `pos_z` and `neg_z`.',
      'Make sure all three comparisons compare matching types (`f32` vs `f32` or `u32` vs `u32`).',
      compiled
    );
  },

  'l13-t3': ({ taskId, cleanCode, stdout: out, compiled }) => {
    const hasLargestSub = has23BitSignificandMask(cleanCode);
    const printsExpected =
      /exp_zero\s*=\s*true\b/.test(out) && /is_positive_float\s*=\s*true\b/.test(out);
    const checks: TaskSpecCheck[] = [
      { label: 'Compiles cleanly without E0308 u32/f32 comparison mismatch', passed: compiled },
      {
        label: 'Inspects largest binary32 subnormal 0x007f_ffff (E = 0, T = 2^23 - 1)',
        passed: compiled && hasLargestSub,
      },
      {
        label: 'Prints exp_zero = true, is_positive_float = true',
        passed: printsExpected,
      },
    ];
    return buildResult(
      taskId,
      checks,
      'Step 3 passed! `0x007F_FFFF` has `E = 0` and all 23 trailing significand bits set to `1`, making it a positive `f32` one quantum (`2^-149`) below `f32::MIN_POSITIVE` (`0x0080_0000`).',
      'Compiles! Make sure it prints `exp_zero = true, is_positive_float = true`.',
      'Compare `largest_sub > 0.0_f32` (`f32` vs `f32`) instead of `largest_sub.to_bits() > 0.0_f32`.',
      compiled
    );
  },

  // -----------------------------------------------------------------------
  // Lesson 14: Infinities, Quiet/Signaling NaNs & Decimal Cohorts (E = 2^w - 1)
  // -----------------------------------------------------------------------
  'l14-t1': ({ taskId, cleanCode, stdout: out, compiled }) => {
    const bindings = extractLetBindings(cleanCode);
    const usesNanSelfNeq =
      /\b([A-Za-z_][A-Za-z0-9_]*)\s*!=\s*\1\b/.test(cleanCode) ||
      bindings.some((b) => /\b([A-Za-z_][A-Za-z0-9_]*)\s*!=\s*\1\b/.test(b.rhs));
    const printsExpected =
      /inf_eq\s*=\s*true\b/.test(out) && /nan_check\s*=\s*true\b/.test(out);
    const checks: TaskSpecCheck[] = [
      { label: 'Compiles cleanly with rustc', passed: compiled },
      {
        label: 'Uses unordered NaN inequality check `qnan != qnan`',
        passed: usesNanSelfNeq,
        detail: !usesNanSelfNeq ? 'Change `qnan == qnan` to `qnan != qnan`' : undefined,
      },
      {
        label: 'Prints inf_eq = true, nan_check = true',
        passed: printsExpected,
      },
    ];
    return buildResult(
      taskId,
      checks,
      'Step 1 passed! At `E = 255`, `T = 0` (`0x7F80_0000`) equals `f32::INFINITY`, whereas `T != 0` (`0x7FC0_0001`) is `NaN`—the only IEEE 754 value where `x != x` is `true`!',
      'Ran cleanly! Now change `qnan == qnan` to `qnan != qnan` so `nan_check = true` prints.',
      'Check your `qnan != qnan` comparison.',
      compiled
    );
  },

  'l14-t2': ({ taskId, cleanCode, stdout: out, compiled }) => {
    const extractsD1 = />>\s*22/.test(cleanCode) || /0x0*40_?0000\b/i.test(cleanCode);
    const extractsPayload = has22BitPayloadMask(cleanCode);
    const hasCasts = /\bas\s+u8\b/.test(cleanCode) && /\bas\s+i32\b/.test(cleanCode);
    const printsExpected =
      /d1_bit\s*=\s*1\b/.test(out) &&
      /payload\s*=\s*42\b/.test(out) &&
      /inf_u8\s*=\s*255\b/.test(out) &&
      /nan_i32\s*=\s*0\b/.test(out);
    const checks: TaskSpecCheck[] = [
      { label: 'Compiles cleanly with rustc', passed: compiled },
      {
        label: 'Extracts qNaN discriminator bit d1 (>> 22) and 22-bit payload (& 0x3f_ffff or (1 << 22) - 1)',
        passed: extractsD1 && extractsPayload,
      },
      {
        label: 'Combines IEEE 754 special values with §8.2.15 `as u8` and `as i32` casts',
        passed: hasCasts,
      },
      {
        label: 'Prints d1_bit = 1, payload = 42, inf_u8 = 255, nan_i32 = 0',
        passed: printsExpected,
      },
    ];
    return buildResult(
      taskId,
      checks,
      'Step 2 passed! Bit 22 (`d1 = 1`) marks `0x7FC0_002A` as a quiet NaN with diagnostic payload `42`, while Rust §8.2.15 saturates `+inf as u8` to `255` and maps `NaN as i32` to `0`.',
      'Compiles! Now extract `d1_bit = (qnan_bits >> 22) & 1`, `payload = qnan_bits & 0x3f_ffff`, `inf_u8 = f32::INFINITY as u8`, and `nan_i32 = qnan as i32`.',
      'Check your shift/mask widths and `as` cast types.',
      compiled
    );
  },

  'l14-t3': ({ taskId, cleanCode, stdout: out, compiled }) => {
    const computesDec64 = hasCommutativeDecimal64Bias(cleanCode);
    const printsDec64 =
      /dec64_bias\s*=\s*398\b/.test(out) &&
      /cohort_size\s*=\s*14\b/.test(out) &&
      /non_canonical_declets\s*=\s*24\b/.test(out);
    const hasSnanCheck = !/\bis_snan\b/.test(cleanCode) || /is_snan\s*=\s*true\b/.test(out);
    const printsExpected = printsDec64 && hasSnanCheck;
    const checks: TaskSpecCheck[] = [
      { label: 'Compiles cleanly without E0308 i32/u32 mismatch', passed: compiled },
      {
        label: 'Computes IEEE 754 §3.5 decimal64 bias (emax + p - 2) and cohort size (p - n + 1)',
        passed: compiled && computesDec64,
      },
      {
        label: 'Prints dec64_bias = 398, cohort_size = 14, non_canonical_declets = 24 (and is_snan = true when present)',
        passed: printsExpected,
      },
    ];
    return buildResult(
      taskId,
      checks,
      'Step 3 passed! `0x7F80_0001` decodes as a signaling `sNaN` (`E = 255, d1 = 0, payload = 1`), and in IEEE 754 §3.5 (Table 3.6), `decimal64` (`p = 16, emax = 384`) has exponent bias `398`, `16 - 3 + 1 = 14` cohort members for a 3-digit significand, and `1024 - 1000 = 24` non-canonical 10-bit declet patterns.',
      'Compiles! Make sure it prints `dec64_bias = 398, cohort_size = 14, non_canonical_declets = 24`.',
      'Change `n_digits` from `u32` to `i32` (or cast `n_digits as i32`) so `p - n_digits + 1` has matching integer types.',
      compiled
    );
  },
};
