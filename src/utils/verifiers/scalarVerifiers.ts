import type { TaskSpecCheck } from '../../types/workbench.ts';
import {
  buildResult,
  doesBoolBindingResolveToFalse,
  extractLetBindings,
  findInferredOrAnnotatedF64Binding,
  isBindingPrintedInPrintln,
  type MiniTaskVerifierFn,
} from './helpers.ts';

export const SCALAR_TASK_VERIFIERS: Record<string, MiniTaskVerifierFn> = {
  // -----------------------------------------------------------------------
  // Lesson 1: Booleans (§10.1.1)
  // -----------------------------------------------------------------------
  'l1-t1': ({ taskId, cleanCode, stdout: out, compiled }) => {
    const bindings = extractLetBindings(cleanCode);
    const targetBinding =
      bindings.find((b) => b.name === 'door_locked') ??
      bindings.find((b) => b.typeAnnotation === 'bool' || b.rhs === 'true' || b.rhs === 'false');
    const varName = targetBinding?.name ?? '';
    const hasVar = Boolean(targetBinding);
    const printedVar = isBindingPrintedInPrintln(cleanCode, varName);
    const printedBool =
      /door_locked\s*=\s*(true|false)/.test(out) ||
      (printedVar && /\b(true|false)\b/.test(out));
    const bindingIsFalse = hasVar && doesBoolBindingResolveToFalse(cleanCode, varName);
    const hardcodedLiteralArg =
      /\bprintln!\s*\(\s*"[^"]*"\s*,\s*false\s*\)/.test(cleanCode) ||
      /\bprintln!\s*\([^;]*door_locked\s*=\s*false/.test(cleanCode);
    const changedToFalse =
      hasVar &&
      printedVar &&
      bindingIsFalse &&
      !hardcodedLiteralArg &&
      (/door_locked\s*=\s*false\b/.test(out) || /\bfalse\b/.test(out));

    const checks: TaskSpecCheck[] = [
      { label: 'Compiles and runs with rustc', passed: compiled },
      { label: 'Declares door_locked and prints it', passed: hasVar && printedVar && printedBool },
      {
        label: 'Changed door_locked from true to false and ran again',
        passed: changedToFalse,
        detail:
          !changedToFalse && printedBool
            ? 'Currently evaluates to true — edit door_locked to false'
            : undefined,
      },
    ];
    return buildResult(
      taskId,
      checks,
      'Step 1 passed! You ran the program and edited door_locked to false.',
      'Program ran cleanly! Now complete the step spec by changing true to false and running again.',
      'Fix the compiler error so your program runs cleanly.',
      compiled
    );
  },

  'l1-t2': ({ taskId, cleanCode, stdout: out, compiled }) => {
    const bindings = extractLetBindings(cleanCode);
    const mutBinding =
      bindings.find((b) => b.name === 'power_on' && b.mutable) ??
      bindings.find((b) => b.mutable);
    const hasMut = Boolean(mutBinding);
    const targetName = mutBinding?.name ?? 'power_on';
    const escaped = targetName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const hasReassign = new RegExp(`(?:^|[;{]\\s*)${escaped}\\s*=\\s*[^=]`, 'm').test(cleanCode);
    const printedBefore = out.includes('before: false');
    const printedAfter = out.includes('after: true');
    const checks: TaskSpecCheck[] = [
      { label: 'Compiles and runs with rustc', passed: compiled },
      { label: 'Unlocks variable with let mut power_on', passed: hasMut },
      { label: 'Reassigns power_on to flip its value', passed: hasReassign },
      { label: 'Prints both "before: false" and "after: true"', passed: printedBefore && printedAfter },
    ];
    return buildResult(
      taskId,
      checks,
      'Step 2 passed! You unlocked `power_on` with `let mut` and flipped it from false to true.',
      'Compiles, but make sure you added `let mut power_on` AND uncommented the reassignment + second println!.',
      'Almost—remember to add `mut` right after `let` so `power_on` can be updated.',
      compiled
    );
  },

  'l1-t3': ({ taskId, cleanCode, stdout: out, compiled }) => {
    const bindings = extractLetBindings(cleanCode);
    const activeBindings = bindings.filter((b) => b.name === 'is_active');
    const finalActive = activeBindings[activeBindings.length - 1];
    const rhs = finalActive?.rhs?.trim() ?? '';
    const isPlainNumberLiteral = /^-?\d[\d_]*(?:\.\d+)?$/.test(rhs);
    const validBoolExpr =
      Boolean(finalActive) &&
      !isPlainNumberLiteral &&
      (compiled || rhs === 'true' || rhs === 'false' || /[!&|]|==|!=|[<>]=?/.test(rhs));
    const usesBoolOpOrShadow =
      /!\s*[a-zA-Z_(]/.test(cleanCode) ||
      /&&/.test(cleanCode) ||
      bindings.filter((b) => b.name === 'allowed').length >= 2 ||
      activeBindings.length >= 2;
    const printsAllowedTrue = /allowed\s*=\s*true\b/.test(out);
    const printsActiveTrue =
      !/is_active\s*=/.test(out) || /is_active\s*=\s*true\b/.test(out);
    const checks: TaskSpecCheck[] = [
      { label: 'Compiles cleanly without E0308 bool mismatch', passed: compiled },
      {
        label: 'Sets is_active to a real bool (e.g. true or !false)',
        passed: validBoolExpr,
      },
      {
        label: 'Evaluates bool logic / shadowing and prints "allowed = true"',
        passed: usesBoolOpOrShadow && printsAllowedTrue && printsActiveTrue,
      },
    ];
    return buildResult(
      taskId,
      checks,
      'Step 3 passed! You fixed the bool type mismatch (`1` -> real `bool`) and printed `allowed = true`.',
      'Compiles! Make sure `is_active` is a real bool (`true`) and `allowed = true` prints.',
      'You triggered the real rustc E0308 error! Replace `1` with `true` (or `!false`) and run again.',
      compiled
    );
  },

  // -----------------------------------------------------------------------
  // Lesson 2: Numeric Types & Literals (§10.1.2, §8.2.1)
  // -----------------------------------------------------------------------
  'l2-t1': ({ taskId, cleanCode, stdout: out, compiled }) => {
    const printsOriginal = out.includes('1000') && out.includes('10') && out.includes('42');
    const f64Binding = findInferredOrAnnotatedF64Binding(cleanCode);
    const declaresF64 = Boolean(f64Binding);
    const f64VarName = f64Binding?.name ?? '';
    const f64PassedToPrintln = isBindingPrintedInPrintln(cleanCode, f64VarName);
    const stdoutLines = out.trim().split(/\r?\n/).filter(Boolean);
    const printsDecimal =
      /-?\d+\.\d+/.test(out) ||
      (f64PassedToPrintln &&
        (stdoutLines.length >= 2 ||
          out.replace(/1000|10|42/g, '').match(/-?\d+/)));

    const checks: TaskSpecCheck[] = [
      { label: 'Compiles cleanly with rustc', passed: compiled },
      { label: 'Prints coins (1000), binary_ten (10), and answer (42)', passed: printsOriginal },
      {
        label: 'Declares your own f64 floating-point variable',
        passed: declaresF64,
        detail: !declaresF64 ? 'Add e.g. let speed: f64 = 12.5;' : undefined,
      },
      {
        label: 'Prints your f64 decimal value in stdout',
        passed: Boolean(printsDecimal && f64PassedToPrintln),
        detail: !(printsDecimal && f64PassedToPrintln)
          ? 'Add a println! showing your f64 variable'
          : undefined,
      },
    ];
    return buildResult(
      taskId,
      checks,
      'Step 1 passed! Underscores, binary, type suffix, and your own f64 variable all compiled and printed.',
      'Starter numbers printed! Now complete the spec by adding your own `f64` variable (e.g. `let speed: f64 = 12.5;`) and printing it.',
      'Fix the compiler error so all numeric literals print cleanly.',
      compiled
    );
  },

  'l2-t2': ({ taskId, cleanCode, stdout: out, compiled }) => {
    const widerTypeRe = /^(?:u16|u32|u64|u128|usize|i16|i32|i64|i128|isize)$/;
    const widerSuffixRe = /^300_?(?:u16|u32|u64|u128|usize|i16|i32|i64|i128|isize)$/;
    const bindings = extractLetBindings(cleanCode);
    const widerSensors = bindings.some(
      (b) =>
        (b.typeAnnotation && widerTypeRe.test(b.typeAnnotation) && /^300\b/.test(b.rhs.replace(/_/g, ''))) ||
        widerSuffixRe.test(b.rhs.replace(/_/g, ''))
    );
    const printsSensors = /sensors\s*=\s*300\b/.test(out) || /\b300\b/.test(out);
    const checks: TaskSpecCheck[] = [
      { label: 'Compiles without u8 literal overflow', passed: compiled },
      { label: 'Uses a wider integer type (e.g. u16 or 300u16) for sensors = 300', passed: widerSensors },
      { label: 'Prints "sensors = 300"', passed: printsSensors },
    ];
    return buildResult(
      taskId,
      checks,
      'Step 2 passed! Switching to a wider integer type let 300 fit safely without overflow.',
      'Compiles, but make sure `sensors` uses a wider integer type (like `u16`) holding `300` and prints `sensors = 300`.',
      'rustc caught the u8 overflow! Change `u8` to a wider unsigned type like `u16` and run again.',
      compiled
    );
  },

  'l2-t3': ({ taskId, cleanCode, stdout: out, compiled }) => {
    const bindings = extractLetBindings(cleanCode);
    const hasBaseAndBonus =
      bindings.some((b) => b.name === 'base') && bindings.some((b) => b.name === 'bonus');
    const addsVars =
      /\bbase\s*\+\s*bonus\b|\bbonus\s*\+\s*base\b/.test(cleanCode) ||
      (bindings.length >= 2 && /\b[a-zA-Z_]\w*\s*\+\s*[a-zA-Z_]\w*/.test(cleanCode));
    const printsTotal = /total\s*=\s*260\b/.test(out);
    const checks: TaskSpecCheck[] = [
      { label: 'Compiles with matching numeric operand types', passed: compiled },
      {
        label: 'Declares both base and bonus and adds them (base + bonus)',
        passed: (hasBaseAndBonus || bindings.length >= 3) && addsVars,
      },
      { label: 'Prints "total = 260"', passed: printsTotal },
    ];
    return buildResult(
      taskId,
      checks,
      'Step 3 passed! Both operands match types and rustc computed `total = 260`.',
      'Compiles! Make sure `base` and `bonus` share the same type (e.g. `u16`) and compute `base + bonus` to print `total = 260`.',
      'rustc rejected mixing `u8` and `u16`! Align both variables to the same numeric type (e.g. `u16`).',
      compiled
    );
  },

  // -----------------------------------------------------------------------
  // Lesson 3: Character Type & Literals (§10.1.3, §8.2.1)
  // -----------------------------------------------------------------------
  'l3-t1': ({ taskId, cleanCode, stdout: out, compiled }) => {
    const printsBase =
      (out.includes("'A'") || /grade\s*=\s*A\b/.test(out)) &&
      (out.includes("'Ω'") || /ohm\s*=\s*Ω/.test(out));
    const updatedEscape = /'\\u\{0*2764\}'/i.test(cleanCode) || cleanCode.includes("'❤'");
    const printsHeart = out.includes("'❤'") || out.includes('❤');
    const checks: TaskSpecCheck[] = [
      { label: 'Compiles cleanly with rustc', passed: compiled },
      { label: "Prints grade = 'A' and ohm = 'Ω'", passed: printsBase },
      {
        label: "Changed star from '\\u{2605}' to '\\u{2764}'",
        passed: updatedEscape,
        detail: !updatedEscape ? 'Replace \\u{2605} with \\u{2764}' : undefined,
      },
      { label: "Prints '❤' in stdout", passed: printsHeart },
    ];
    return buildResult(
      taskId,
      checks,
      "Step 1 passed! ASCII, Greek, and your updated Unicode escape `'\\u{2764}'` ('❤') all printed cleanly.",
      "Starter chars printed! Now complete the spec by replacing `\\u{2605}` with `\\u{2764}` (❤) and running again.",
      'Check your single quotes and Unicode escape syntax.',
      compiled
    );
  },

  'l3-t2': ({ taskId, cleanCode, stdout: out, compiled }) => {
    const usesSingleQuoteR =
      cleanCode.includes("'R'") || /'\\x52'/i.test(cleanCode) || /'\\u\{0*52\}'/i.test(cleanCode);
    const printsInitial = /initial\s*=\s*'?R'?/.test(out);
    const printsBadge = /badge\s*=\s*'?🦀'?/.test(out);
    const checks: TaskSpecCheck[] = [
      { label: 'Compiles cleanly without char/string mismatch', passed: compiled },
      { label: "Uses single-quoted char literal 'R' for initial", passed: usesSingleQuoteR },
      { label: "Prints initial = 'R' and badge = '🦀'", passed: printsInitial && printsBadge },
    ];
    return buildResult(
      taskId,
      checks,
      "Step 2 passed! Single quotes `'R'` fixed the char literal mismatch.",
      "Compiles! Make sure `initial` uses `'R'` and prints `initial = 'R', badge = '🦀'`.",
      'rustc rejected double quotes `"R"` for a char! Switch to single quotes `\'R\'`.',
      compiled
    );
  },

  'l3-t3': ({ taskId, cleanCode, stdout: out, compiled }) => {
    const bindings = extractLetBindings(cleanCode);
    const declaresSymbol =
      bindings.some((b) => b.name === 'symbol') ||
      bindings.some((b) => b.typeAnnotation === 'char');
    const codeWithoutStrings = cleanCode.replace(/"(?:\\.|[^"\\])*"/g, '""');
    const noSurrogateInCode =
      !/\\u\{0*d[89ab][0-9a-f]{2}\}/i.test(codeWithoutStrings) &&
      !/D800/i.test(codeWithoutStrings);
    const printsSymbol = /symbol\s*=\s*\S+/.test(out);
    const checks: TaskSpecCheck[] = [
      { label: 'Compiles without invalid surrogate escape error', passed: compiled },
      {
        label: 'Declares symbol with a valid Unicode scalar char',
        passed: declaresSymbol && noSurrogateInCode,
      },
      { label: 'Prints the valid Unicode char value (symbol = ...)', passed: printsSymbol },
    ];
    return buildResult(
      taskId,
      checks,
      'Step 3 passed! You replaced the forbidden surrogate with a valid Unicode scalar value.',
      'Compiles! Make sure `symbol` holds a valid Unicode scalar `char` and prints `symbol = ...`.',
      'rustc enforced §10.1.3 and rejected surrogate `\\u{D800}`! Replace it with a valid Unicode scalar like `\\u{1F680}`.',
      compiled
    );
  },
};
