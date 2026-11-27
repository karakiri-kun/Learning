import type { TaskSpecCheck } from '../../types/workbench.ts';
import { buildResult, verifyGateOpenTruthTable, type MiniTaskVerifierFn } from './helpers.ts';

export const OPERATOR_TASK_VERIFIERS: Record<string, MiniTaskVerifierFn> = {
  // -----------------------------------------------------------------------
  // Lesson 6: Type Casting & Type Alignment (as) (§8.2.15)
  // -----------------------------------------------------------------------
  'l6-t1': ({ taskId, cleanCode, stdout: out, compiled }) => {
    const hasAsCasts = /\bas\s+u16\b/.test(cleanCode) && /\bas\s+i32\b/.test(cleanCode);
    const printsExpected = /wide\s*=\s*200\b/.test(out) && /whole_temp\s*=\s*36\b/.test(out);
    const checks: TaskSpecCheck[] = [
      { label: 'Compiles cleanly with rustc', passed: compiled },
      { label: 'Uses explicit as u16 and as i32 primitive casts', passed: hasAsCasts },
      {
        label: 'Updated float_temp (36.8) so wide = 200 and whole_temp = 36',
        passed: printsExpected,
        detail: !printsExpected
          ? 'Change float_temp from 27.9 to 36.8 so whole_temp truncates to 36'
          : undefined,
      },
    ];
    return buildResult(
      taskId,
      checks,
      'Step 1 passed! `small as u16` widened losslessly to `200`, and `36.8 as i32` truncated toward zero to `36`.',
      'Ran cleanly! Now change `float_temp` from `27.9` to `36.8` so `whole_temp` prints `36`.',
      'Check your `as u16` and `as i32` cast syntax.',
      compiled
    );
  },

  'l6-t2': ({ taskId, cleanCode, stdout: out, compiled }) => {
    const hasCharAndU32Casts = /\bas\s+char\b/.test(cleanCode) && /\bas\s+u32\b/.test(cleanCode);
    const printsExpected = /letter\s*=\s*'R'/.test(out) && /crab_code\s*=\s*129408\b/.test(out);
    const checks: TaskSpecCheck[] = [
      { label: 'Compiles cleanly with rustc', passed: compiled },
      {
        label: 'Writes explicit `as char` (from u8) and `as u32` (from char) casts',
        passed: hasCharAndU32Casts,
        detail: !hasCharAndU32Casts
          ? "Replace the placeholders using `ascii_byte as char` and `'🦀' as u32`"
          : undefined,
      },
      {
        label: "Prints letter = 'R' and crab_code = 129408",
        passed: printsExpected,
        detail: !printsExpected
          ? "Cast ascii_byte (82u8) as char and '🦀' as u32 so letter = 'R' and crab_code = 129408"
          : undefined,
      },
    ];
    return buildResult(
      taskId,
      checks,
      "Step 2 passed! `ascii_byte as char` produced `'R'` and `'🦀' as u32` revealed Unicode scalar `129408`.",
      "Compiles! Now write `ascii_byte as char` for `letter` and `'🦀' as u32` for `crab_code`.",
      'Make sure `ascii_byte` has type `u8` before casting `as char`.',
      compiled
    );
  },

  'l6-t3': ({ taskId, cleanCode, stdout: out, compiled }) => {
    const usesAsChar = /\bas\s+char\b/.test(cleanCode);
    const printsBadgeZ = /badge\s*=\s*'Z'/.test(out);
    const checks: TaskSpecCheck[] = [
      { label: 'Compiles cleanly without E0604 invalid char cast', passed: compiled },
      { label: 'Casts a u8 value to char using as char (§8.2.15)', passed: compiled && usesAsChar },
      { label: 'Prints "badge = \'Z\'"', passed: printsBadgeZ },
    ];
    return buildResult(
      taskId,
      checks,
      'Step 3 passed! In Rust Reference §8.2.15, only `u8` can be cast directly to `char` because every `0..=255` byte is a valid Unicode scalar value.',
      "Compiles! Make sure it casts `90` (`u8`) `as char` and prints `badge = 'Z'`.",
      'rustc forbids `u16 as char` (E0604)! Change `code_u16` to type `u8` or cast `(code_u16 as u8) as char`.',
      compiled
    );
  },

  // -----------------------------------------------------------------------
  // Lesson 7: Comparison Operators (§8.2.8)
  // -----------------------------------------------------------------------
  'l7-t1': ({ taskId, cleanCode, stdout: out, compiled }) => {
    const hasComparisons =
      /\baltitude_m\s*>=\s*min_altitude_m\b|\bmin_altitude_m\s*<=\s*altitude_m\b/.test(cleanCode) &&
      /\baltitude_m\s*==\s*target_altitude_m\b|\btarget_altitude_m\s*==\s*altitude_m\b/.test(cleanCode);
    const printsBothTrue =
      /cleared_min\s*=\s*true\b/.test(out) && /at_target\s*=\s*true\b/.test(out);
    const checks: TaskSpecCheck[] = [
      { label: 'Compiles cleanly with rustc', passed: compiled },
      { label: 'Uses >= and == comparison operators on u16 values', passed: hasComparisons },
      {
        label: 'Updated altitude_m to 500 so cleared_min = true and at_target = true',
        passed: printsBothTrue,
        detail: !printsBothTrue
          ? 'Change altitude_m from 450 to 500 so cleared_min and at_target both evaluate to true'
          : undefined,
      },
    ];
    return buildResult(
      taskId,
      checks,
      'Step 1 passed! Both `>=` and `==` compared matching `u16` values and produced `true`.',
      'Ran cleanly! Now change `altitude_m` from `450` to `500` so `cleared_min` and `at_target` both print `true`.',
      'Check your `>=` and `==` comparison syntax.',
      compiled
    );
  },

  'l7-t2': ({ taskId, cleanCode, stdout: out, compiled }) => {
    const hasTupleComparison =
      /\bcurrent_ver\s*>=\s*required_ver\b|\brequired_ver\s*<=\s*current_ver\b/.test(cleanCode);
    const printsUpToDateTrue = /up_to_date\s*=\s*true\b/.test(out);
    const checks: TaskSpecCheck[] = [
      { label: 'Compiles cleanly with rustc', passed: compiled },
      {
        label: 'Compares same-type (u8, char) tuples with `current_ver >= required_ver`',
        passed: hasTupleComparison,
        detail: !hasTupleComparison ? 'Replace `false` with `current_ver >= required_ver`' : undefined,
      },
      {
        label: 'Prints "up_to_date = true"',
        passed: printsUpToDateTrue,
        detail: !printsUpToDateTrue ? 'Make sure `current_ver >= required_ver` evaluates to true' : undefined,
      },
    ];
    return buildResult(
      taskId,
      checks,
      'Step 2 passed! Same-type `(u8, char)` tuples compared slot `.0` first and slot `.1` second.',
      'Compiles! Now replace `false` with `current_ver >= required_ver` so `up_to_date` prints `true`.',
      'Make sure both tuples have type `(u8, char)` and compare them with `>=`.',
      compiled
    );
  },

  'l7-t3': ({ taskId, cleanCode, stdout: out, compiled }) => {
    const hasLessComparison =
      /</.test(cleanCode) && /\bsensor_a\b/.test(cleanCode) && /\blimit_b\b/.test(cleanCode);
    const printsWithinLimitTrue = /within_limit\s*=\s*true\b/.test(out);
    const checks: TaskSpecCheck[] = [
      { label: 'Compiles cleanly without E0308 type mismatch', passed: compiled },
      { label: 'Compares sensor_a < limit_b with aligned integer types', passed: compiled && hasLessComparison },
      { label: 'Prints "within_limit = true"', passed: printsWithinLimitTrue },
    ];
    return buildResult(
      taskId,
      checks,
      'Step 3 passed! Aligning both operands to the same integer type satisfies Rust Reference §8.2.8.',
      'Compiles! Make sure `sensor_a < limit_b` evaluates to `true` and prints `within_limit = true`.',
      'rustc refuses to compare `u8 < u16` directly! Cast `(sensor_a as u16) < limit_b` or declare `sensor_a: u16`.',
      compiled
    );
  },

  // -----------------------------------------------------------------------
  // Lesson 8: Logical & Boolean Operators (§8.2.4, §8.2.8, §8.2.9)
  // -----------------------------------------------------------------------
  'l8-t1': ({ taskId, cleanCode, stdout: out, compiled }) => {
    const hasComparison = /\bfuel_pct\s*>=\s*80\b|\b80\s*<=\s*fuel_pct\b/.test(cleanCode);
    const hasLogicalAnd = /\benough_fuel\s*&&\s*weather_clear\b|\bweather_clear\s*&&\s*enough_fuel\b/.test(
      cleanCode
    );
    const printsBothTrue =
      /enough_fuel\s*=\s*true\b/.test(out) && /can_launch\s*=\s*true\b/.test(out);
    const checks: TaskSpecCheck[] = [
      { label: 'Compiles cleanly with rustc', passed: compiled },
      { label: 'Uses >= comparison and && logical AND', passed: hasComparison && hasLogicalAnd },
      {
        label: 'Updated fuel_pct (>= 80) so enough_fuel = true and can_launch = true',
        passed: printsBothTrue,
        detail: !printsBothTrue
          ? 'Change fuel_pct from 40 to 85 so enough_fuel and can_launch both evaluate to true'
          : undefined,
      },
    ];
    return buildResult(
      taskId,
      checks,
      'Step 1 passed! `fuel_pct >= 80` and `enough_fuel && weather_clear` both evaluated to `true`.',
      'Ran cleanly! Now change `fuel_pct` from `40` to `85` so `enough_fuel` and `can_launch` both print `true`.',
      'Check your comparison (`>=`) and logical AND (`&&`) syntax.',
      compiled
    );
  },

  'l8-t2': ({ taskId, cleanCode, stdout: out, compiled }) => {
    const keepsInputs =
      /\blet\s+(?:mut\s+)?is_admin(?:\s*:\s*bool)?\s*=\s*true\s*;/.test(cleanCode) &&
      /\blet\s+(?:mut\s+)?has_ticket(?:\s*:\s*bool)?\s*=\s*false\s*;/.test(cleanCode) &&
      /\blet\s+(?:mut\s+)?is_banned(?:\s*:\s*bool)?\s*=\s*true\s*;/.test(cleanCode);

    const gateDeclMatch = cleanCode.match(
      /\blet\s+(?:mut\s+)?gate_open(?:\s*:\s*bool)?\s*=\s*([^;]+);/
    );
    const gateExpr = gateDeclMatch?.[1]?.trim() ?? '';

    const hasRequiredOperators =
      /!/.test(gateExpr) &&
      /&&/.test(gateExpr) &&
      /\|\|/.test(gateExpr) &&
      /\bis_admin\b/.test(gateExpr) &&
      /\bhas_ticket\b/.test(gateExpr) &&
      /\bis_banned\b/.test(gateExpr);

    const exprEquivalence = gateExpr ? verifyGateOpenTruthTable(gateExpr) : null;
    const matchesPrecedenceSpec = Boolean(hasRequiredOperators && exprEquivalence?.matches);
    const printsGateTrue = /gate_open\s*=\s*true\b/.test(out);

    const checks: TaskSpecCheck[] = [
      { label: 'Compiles cleanly with rustc', passed: compiled },
      {
        label: 'Keeps the discriminating inputs (is_admin=true, has_ticket=false, is_banned=true)',
        passed: keepsInputs,
        detail: !keepsInputs
          ? 'Keep `is_admin = true`, `has_ticket = false`, and `is_banned = true` so precedence is genuinely tested'
          : undefined,
      },
      {
        label: 'gate_open matches `is_admin || (has_ticket && !is_banned)` precedence across all cases',
        passed: matchesPrecedenceSpec,
        detail: !matchesPrecedenceSpec
          ? exprEquivalence?.detail ??
            'Replace `false` with `is_admin || (has_ticket && !is_banned)` — note that `(is_admin || has_ticket) && !is_banned` has the wrong precedence'
          : undefined,
      },
      {
        label: 'Prints "gate_open = true"',
        passed: printsGateTrue,
        detail: !printsGateTrue
          ? 'With `is_admin = true` and `is_banned = true`, `is_admin || (has_ticket && !is_banned)` must print `gate_open = true`'
          : undefined,
      },
    ];
    return buildResult(
      taskId,
      checks,
      'Step 2 passed! Because `!` binds tightest, then `&&`, then `||`, `is_admin || (has_ticket && !is_banned)` opens the gate even while `is_banned` is true.',
      'Compiles! Check your precedence: write `is_admin || (has_ticket && !is_banned)` (not `(is_admin || has_ticket) && !is_banned`) while keeping the starter inputs intact.',
      'Check your boolean variables and logical operators (`!`, `&&`, `||`).',
      compiled
    );
  },

  'l8-t3': ({ taskId, cleanCode, stdout: out, compiled }) => {
    const usesLogicalAnd = /&&/.test(cleanCode);
    const comparesLower = /\b10\s*<\s*temp\b|\btemp\s*>\s*10\b/.test(cleanCode);
    const comparesUpper = /\btemp\s*<\s*30\b|\b30\s*>\s*temp\b/.test(cleanCode);
    const printsComfortTrue = /in_comfort_zone\s*=\s*true\b/.test(out);
    const checks: TaskSpecCheck[] = [
      { label: 'Compiles cleanly without chained comparison error', passed: compiled },
      {
        label: 'Splits range check into two comparisons joined by && (10 < temp && temp < 30)',
        passed: usesLogicalAnd && comparesLower && comparesUpper,
      },
      { label: 'Prints "in_comfort_zone = true"', passed: printsComfortTrue },
    ];
    return buildResult(
      taskId,
      checks,
      'Step 3 passed! Joining `10 < temp && temp < 30` with `&&` satisfies Rust Reference §8.2.8 & §8.2.9.',
      'Compiles! Make sure you use `10 < temp && temp < 30` with `temp = 22` and print `in_comfort_zone = true`.',
      'Rust forbids chained comparisons like `10 < temp < 30`. Split it into `10 < temp && temp < 30`.',
      compiled
    );
  },
};
