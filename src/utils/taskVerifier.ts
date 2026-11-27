import type {
  RustExecuteResult,
  TaskSpecCheck,
  TaskVerificationResult,
} from '../types/workbench.ts';
import { detectForbiddenRustConcepts, stripRustComments } from './specGuard.ts';

function buildResult(
  taskId: string,
  checks: TaskSpecCheck[],
  passMessage: string,
  partialMessage: string,
  failMessage: string,
  compiledCleanly: boolean
): TaskVerificationResult {
  if (!compiledCleanly) {
    return {
      taskId,
      status: 'fail',
      message: failMessage,
      checks,
    };
  }
  const allPassed = checks.every((c) => c.passed);
  return {
    taskId,
    status: allPassed ? 'pass' : 'partial',
    message: allPassed ? passMessage : partialMessage,
    checks,
  };
}

export interface MiniTaskVerifierContext {
  taskId: string;
  code: string;
  cleanCode: string;
  stdout: string;
  stderr: string;
  compiled: boolean;
  result: RustExecuteResult;
}

export type MiniTaskVerifierFn = (ctx: MiniTaskVerifierContext) => TaskVerificationResult;

const CUSTOM_TASK_VERIFIERS = new Map<string, MiniTaskVerifierFn>();

/**
 * Single source of truth for all built-in deterministic mini-task verifiers.
 * Adding a new built-in verifier key here automatically updates BUILT_IN_TASK_VERIFIER_IDS,
 * hasMiniTaskVerifier(), and curriculum integrity validation.
 */
export const BUILT_IN_TASK_VERIFIERS: Record<string, MiniTaskVerifierFn> = {
  // -----------------------------------------------------------------------
  // Lesson 1: Booleans (§10.1.1)
  // -----------------------------------------------------------------------
  'l1-t1': ({ taskId, cleanCode, stdout: out, compiled }) => {
    // Spec: Load, run, then change `true` to `false` and run again.
    const hasVar = /\blet\s+(?:mut\s+)?door_locked\b/.test(cleanCode);
    const printedBool = /door_locked\s*=\s*(true|false)/.test(out);
    const hardcodedFalseInPrintln = /\bprintln!\s*\([^;]*door_locked\s*=\s*false/.test(
      cleanCode
    );
    const changedToFalse =
      hasVar && !hardcodedFalseInPrintln && /door_locked\s*=\s*false\b/.test(out);
    const checks: TaskSpecCheck[] = [
      { label: 'Compiles and runs with rustc', passed: compiled },
      { label: 'Declares door_locked and prints it', passed: hasVar && printedBool },
      {
        label: 'Changed door_locked from true to false and ran again',
        passed: changedToFalse,
        detail: !changedToFalse && printedBool ? 'Currently prints true — edit true to false' : undefined,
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
    // Spec: Add `mut` after `let` on `power_on`, uncomment reassignment & print -> before: false, after: true
    const hasMut = /\blet\s+mut\s+power_on\b/.test(cleanCode);
    const hasReassign = /\bpower_on\s*=\s*/.test(cleanCode);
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
    // Spec: Fix `is_active` (replace 1 with `true` or any valid bool expression like `5 > 3`) and print `allowed = true`.
    const hasIsActive = /\blet\s+(?:mut\s+)?is_active\b[^;]*=\s*([^;]+);/.exec(cleanCode);
    const rhs = hasIsActive?.[1]?.trim() ?? '';
    const isPlainNumberLiteral = /^-?\d[\d_]*(?:\.\d+)?$/.test(rhs);
    const validBoolExpr =
      Boolean(hasIsActive) &&
      !isPlainNumberLiteral &&
      (compiled ||
        rhs === 'true' ||
        rhs === 'false' ||
        /[!&|]|==|!=|[<>]=?/.test(rhs));
    const usesAnd = /&&/.test(cleanCode);
    const printsAllowedTrue = /allowed\s*=\s*true\b/.test(out);
    const checks: TaskSpecCheck[] = [
      { label: 'Compiles cleanly without E0308 bool mismatch', passed: compiled },
      {
        label: 'Sets is_active to a real bool (e.g. true or 5 > 3)',
        passed: validBoolExpr,
      },
      { label: 'Combines flags with && and prints "allowed = true"', passed: usesAnd && printsAllowedTrue },
    ];
    return buildResult(
      taskId,
      checks,
      'Step 3 passed! You fixed the bool type mismatch and printed `allowed = true`.',
      'Compiles! Make sure `is_active` is a real bool (`true` or a comparison like `5 > 3`) combined with `&&` so `allowed = true` prints.',
      'You triggered the real rustc E0308 error! Replace `1` with `true` (or a comparison like `5 > 3`) and run again.',
      compiled
    );
  },

  // -----------------------------------------------------------------------
  // Lesson 2: Numeric Types & Literals (§10.1.2, §8.2.1)
  // -----------------------------------------------------------------------
  'l2-t1': ({ taskId, cleanCode, stdout: out, compiled }) => {
    // Spec: Prints coins (1000), binary_ten (10), answer (42), AND adds learner's own f64 variable and prints it.
    const printsOriginal = out.includes('1000') && out.includes('10') && out.includes('42');
    const f64DeclMatch =
      /\blet\s+(?:mut\s+)?([a-zA-Z_][a-zA-Z0-9_]*)\s*:\s*f64\s*=\s*([^;]+);/.exec(cleanCode) ||
      /\blet\s+(?:mut\s+)?([a-zA-Z_][a-zA-Z0-9_]*)\s*=\s*(-?\d[\d_]*\.\d[\d_]*(?:_?f64)?)\s*;/.exec(
        cleanCode
      ) ||
      /\blet\s+(?:mut\s+)?([a-zA-Z_][a-zA-Z0-9_]*)\s*=\s*(-?\d[\d_]*_?f64)\s*;/.exec(cleanCode);
    const declaresF64 = Boolean(f64DeclMatch);
    const f64VarName = f64DeclMatch?.[1] ?? '';
    const f64Rhs = f64DeclMatch?.[2]?.trim() ?? '';
    const wholeFloatMatch =
      /^(-?\d[\d_]*)\.0+(?:_?f64)?$|^(-?\d[\d_]*)_?f64$/.exec(f64Rhs);
    const wholeFloatVal = (wholeFloatMatch?.[1] ?? wholeFloatMatch?.[2] ?? '').replace(/_/g, '');
    const f64PassedToPrintln = Boolean(
      f64VarName &&
        new RegExp(`\\bprintln!\\s*\\([^;]*\\b${f64VarName}\\b[^;]*\\)`).test(cleanCode)
    );
    const stdoutLines = out.trim().split(/\r?\n/).filter(Boolean);
    const printsDecimal =
      /-?\d+\.\d+/.test(out) ||
      (f64PassedToPrintln &&
        (stdoutLines.length >= 4 || (Boolean(wholeFloatVal) && out.includes(wholeFloatVal))));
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
        passed: printsDecimal,
        detail: !printsDecimal ? 'Add a println! showing your f64 variable' : undefined,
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
    // Spec: Change `sensors` from `u8` to `u16` (or wider integer type, annotation, suffixed literal, or inferred i32) so 300 fits safely and prints `sensors = 300`.
    const widerSensors =
      /\blet\s+(?:mut\s+)?sensors\s*:\s*(?:u16|u32|u64|u128|usize|i16|i32|i64|i128|isize)\s*=\s*300(?:_?(?:u16|u32|u64|u128|usize|i16|i32|i64|i128|isize))?\b/.test(
        cleanCode
      ) ||
      /\blet\s+(?:mut\s+)?sensors\s*=\s*300(?:_?(?:u16|u32|u64|u128|usize|i16|i32|i64|i128|isize))?\b/.test(
        cleanCode
      );
    const printsSensors = /sensors\s*=\s*300\b/.test(out);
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
    // Spec: Align both `base` (200) and `bonus` (60) to the same type (u16 or wider) and compute `base + bonus` -> `total = 260`.
    const hasBase = /\blet\s+(?:mut\s+)?base\b/.test(cleanCode);
    const hasBonus = /\blet\s+(?:mut\s+)?bonus\b/.test(cleanCode);
    const addsVars = /\bbase\s*\+\s*bonus\b|\bbonus\s*\+\s*base\b/.test(cleanCode);
    const printsTotal = /total\s*=\s*260\b/.test(out);
    const checks: TaskSpecCheck[] = [
      { label: 'Compiles with matching numeric operand types', passed: compiled },
      { label: 'Declares both base and bonus and adds them (base + bonus)', passed: hasBase && hasBonus && addsVars },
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
    // Spec: Print 'A', 'Ω', and change `\u{2605}` (★) to `\u{2764}` (❤) and run again.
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
        detail: !updatedEscape ? "Replace \\u{2605} with \\u{2764}" : undefined,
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
    // Spec: Change double quotes "R" to single quotes 'R' -> initial = 'R' (or R), badge = '🦀' (or 🦀)
    const usesSingleQuoteR =
      cleanCode.includes("'R'") ||
      /'\\x52'/i.test(cleanCode) ||
      /'\\u\{0*52\}'/i.test(cleanCode);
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
    // Spec: Replace forbidden surrogate `\u{D800}` with a valid Unicode scalar like `\u{1F680}` (🚀).
    const declaresSymbol = /\blet\s+(?:mut\s+)?symbol\b/.test(cleanCode);
    const codeWithoutStrings = cleanCode.replace(/"(?:\\.|[^"\\])*"/g, '""');
    const noSurrogateInCode =
      !/\\u\{0*d[89ab][0-9a-f]{2}\}/i.test(codeWithoutStrings) &&
      !/D800/i.test(codeWithoutStrings);
    const printsSymbol = /symbol\s*=\s*\S+/.test(out);
    const checks: TaskSpecCheck[] = [
      { label: 'Compiles without invalid surrogate escape error', passed: compiled },
      { label: 'Declares symbol with a valid Unicode scalar char', passed: declaresSymbol && noSurrogateInCode },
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

  // -----------------------------------------------------------------------
  // Lesson 4: Tuples & Unit Type (§10.1.6)
  // -----------------------------------------------------------------------
  'l4-t1': ({ taskId, cleanCode, stdout: out, compiled }) => {
    // Spec: Inspect & destructure `status`, AND print the third slot (`status.2`) as well.
    const printsStarter = out.includes('slot 0 = 200') && out.includes('code = 200');
    const accessesSlot2 = /\bstatus\.2\b/.test(cleanCode);
    const slot2PassedToPrintln =
      /\bprintln!\s*\([^;]*\bstatus\.2\b[^;]*\)/.test(cleanCode) ||
      /\b(?:let\s+(?:mut\s+)?([a-zA-Z_]\w*)[^;]*=\s*status\.2\s*;[\s\S]*println!\s*\([^;]*\b\1\b)/.test(
        cleanCode
      );
    const printedSlot2 = accessesSlot2 && slot2PassedToPrintln && /\btrue\b/.test(out);
    const checks: TaskSpecCheck[] = [
      { label: 'Compiles cleanly with rustc', passed: compiled },
      { label: 'Prints slot 0 = 200 and destructured tuple fields', passed: printsStarter },
      {
        label: 'Dot-indexes the third slot using status.2',
        passed: accessesSlot2,
        detail: !accessesSlot2 ? 'Add status.2 to a println! statement' : undefined,
      },
      {
        label: 'Prints status.2 (true) in stdout',
        passed: printedSlot2,
        detail: accessesSlot2 && !printedSlot2 ? 'Make sure status.2 is passed into println!' : undefined,
      },
    ];
    return buildResult(
      taskId,
      checks,
      'Step 1 passed! You dot-indexed `.0` and `.2` and destructured all tuple fields cleanly.',
      'Starter output ran! Now complete the spec by printing the third slot (`status.2`) as well.',
      'Fix the compiler error to inspect and destructure the tuple.',
      compiled
    );
  },

  'l4-t2': ({ taskId, cleanCode, stdout: out, compiled }) => {
    // Spec: Make `coordinate` mutable (`let mut`), update `coordinate.1 = -12`, destructure, print `x = 10, y = -12`.
    const hasMut = /\blet\s+mut\s+coordinate\b/.test(cleanCode);
    const mutatesField1 = /\bcoordinate\s*\.\s*1\s*(?:=|\+=|-=|\*=|\/=)\s*[^;]+;/.test(cleanCode);
    const destructures =
      /\blet\s*\(\s*(?:mut\s+)?[a-zA-Z_][a-zA-Z0-9_]*\s*,\s*(?:mut\s+)?[a-zA-Z_][a-zA-Z0-9_]*\s*\)\s*=\s*coordinate\b/.test(
        cleanCode
      );
    const printsCoords = out.includes('x = 10, y = -12');
    const checks: TaskSpecCheck[] = [
      { label: 'Compiles cleanly with rustc', passed: compiled },
      { label: 'Marks tuple mutable with let mut coordinate', passed: hasMut },
      { label: 'Updates second slot with coordinate.1 = -12', passed: mutatesField1 },
      { label: 'Destructures (x, y) and prints "x = 10, y = -12"', passed: destructures && printsCoords },
    ];
    return buildResult(
      taskId,
      checks,
      'Step 2 passed! You mutated `coordinate.1` to `-12` and printed `x = 10, y = -12`.',
      'Compiles, but make sure you added `let mut coordinate` and uncommented `coordinate.1 = -12;` so output shows `x = 10, y = -12`.',
      'Remember to add `mut` to `let mut coordinate` so `coordinate.1` can be updated.',
      compiled
    );
  },

  'l4-t3': ({ taskId, cleanCode, stdout: out, compiled }) => {
    // Spec: Add trailing comma `(99,)` so `wrapped` is a real 1-tuple `(i32,)` and prints `wrapped.0 = 99`.
    const hasOneTuple = /\(\s*99\s*,\s*\)/.test(cleanCode);
    const hasType = /\bwrapped\s*:\s*\(\s*i32\s*,\s*\)/.test(cleanCode);
    const printsWrapped = out.includes('wrapped.0 = 99');
    const checks: TaskSpecCheck[] = [
      { label: 'Compiles cleanly without E0308 mismatch', passed: compiled },
      { label: 'Creates 1-tuple (99,) with trailing comma', passed: hasOneTuple && hasType },
      { label: 'Prints "wrapped.0 = 99"', passed: printsWrapped },
    ];
    return buildResult(
      taskId,
      checks,
      'Step 3 passed! The trailing comma turned `(99,)` into a real 1-element tuple (§10.1.6).',
      'Compiles! Make sure `wrapped: (i32,)` uses `(99,)` and prints `wrapped.0 = 99`.',
      'rustc treated `(99)` as a plain integer! Add a trailing comma `(99,)` to make a 1-tuple.',
      compiled
    );
  },

  // -----------------------------------------------------------------------
  // Lesson 5: Arrays (§10.1.7)
  // -----------------------------------------------------------------------
  'l5-t1': ({ taskId, cleanCode, stdout: out, compiled }) => {
    // Spec: Print `[90, 85, 100]` AND change index `0` to index `2` to print `picked = 100`.
    const printsArray = out.includes('[90, 85, 100]');
    const indexesSlot2 = /\bscores\s*\[\s*2\s*\]/.test(cleanCode);
    const prints100 = /picked\s*=\s*100\b/.test(out);
    const checks: TaskSpecCheck[] = [
      { label: 'Compiles cleanly with rustc', passed: compiled },
      { label: 'Prints full array [90, 85, 100]', passed: printsArray },
      {
        label: 'Changed index from scores[0] to scores[2]',
        passed: indexesSlot2,
        detail: !indexesSlot2 ? 'Update scores[0] to scores[2]' : undefined,
      },
      { label: 'Prints "picked = 100"', passed: prints100 },
    ];
    return buildResult(
      taskId,
      checks,
      'Step 1 passed! You indexed `scores[2]` and printed the last score (`100`).',
      'Array printed! Now complete the spec by changing `scores[0]` to `scores[2]` so it prints `picked = 100`.',
      'Check your array syntax and zero-based index.',
      compiled
    );
  },

  'l5-t2': ({ taskId, cleanCode, stdout: out, compiled }) => {
    // Spec: Fix type annotation on `grid` to `[i32; 4]` matching `[7; 4]` -> `grid = [7, 7, 42, 7]`.
    const hasAnnotation4 = /\bgrid\s*:\s*\[\s*i32\s*;\s*4\s*\]/.test(cleanCode);
    const usesRepeat4 = /\[\s*7\s*;\s*4\s*\]/.test(cleanCode);
    const printsGrid = out.includes('[7, 7, 42, 7]');
    const checks: TaskSpecCheck[] = [
      { label: 'Compiles cleanly without array length mismatch', passed: compiled },
      { label: 'Updates type annotation on grid to [i32; 4]', passed: hasAnnotation4 },
      { label: 'Uses repeat expression [7; 4] and prints "[7, 7, 42, 7]"', passed: usesRepeat4 && printsGrid },
    ];
    return buildResult(
      taskId,
      checks,
      'Step 2 passed! Aligning the array type annotation to `[i32; 4]` matched `[7; 4]`.',
      'Compiles! Make sure `grid` keeps the explicit `: [i32; 4]` annotation with `[7; 4]` and prints `grid = [7, 7, 42, 7]`.',
      'rustc caught the length mismatch between `[i32; 3]` and `[7; 4]`! Update the annotation to `[i32; 4]`.',
      compiled
    );
  },

  'l5-t3': ({ taskId, cleanCode, stdout: out, compiled }) => {
    // Spec: Fix `channels[4]` to a valid index (`0`, `1`, or `2`) so it compiles and prints `picked = 10|20|30`.
    const indexesChannels =
      /\bchannels\s*\[\s*[^\]\s][^\]]*\]/.test(cleanCode) &&
      !/\bchannels\s*\[\s*4\s*\]/.test(cleanCode);
    const printsPicked = /picked\s*=\s*(10|20|30)\b/.test(out);
    const checks: TaskSpecCheck[] = [
      { label: 'Compiles cleanly without out-of-bounds error', passed: compiled },
      { label: 'Indexes channels with a valid position (0, 1, or 2)', passed: indexesChannels },
      { label: 'Prints the picked element (10, 20, or 30)', passed: printsPicked },
    ];
    return buildResult(
      taskId,
      checks,
      'Step 3 passed! Your index is now safely within `0..3` and compiled cleanly.',
      'Compiles! Make sure it indexes `channels[0]`, `channels[1]`, or `channels[2]` and prints `picked = ...`.',
      'rustc caught `channels[4]` out of bounds at compile time! Change index 4 to 0, 1, or 2.',
      compiled
    );
  },

  // -----------------------------------------------------------------------
  // Lesson 6: Type Casting & Type Alignment (as) (§8.2.15)
  // -----------------------------------------------------------------------
  'l6-t1': ({ taskId, cleanCode, stdout: out, compiled }) => {
    // Spec: Widen small as u16 and truncate float_temp as i32, changing float_temp to 36.8 so wide = 200, whole_temp = 36.
    const hasAsCasts =
      /\bas\s+u16\b/.test(cleanCode) && /\bas\s+i32\b/.test(cleanCode);
    const printsExpected =
      /wide\s*=\s*200\b/.test(out) && /whole_temp\s*=\s*36\b/.test(out);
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
    // Spec: Write `ascii_byte as char` and `'🦀' as u32` (or `crab as u32`) so letter = 'R' and crab_code = 129408.
    const hasCharAndU32Casts =
      /\bas\s+char\b/.test(cleanCode) && /\bas\s+u32\b/.test(cleanCode);
    const printsExpected =
      /letter\s*=\s*'R'/.test(out) && /crab_code\s*=\s*129408\b/.test(out);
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
    // Spec: Fix forbidden u16 as char cast (E0604) by changing code_u16 to u8 or casting (code_u16 as u8) as char so badge = 'Z'.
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
    // Spec: Compare altitude_m against min_altitude_m (>=) and target_altitude_m (==), and update altitude_m to 500 so cleared_min = true and at_target = true.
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
    // Spec: Compare `(u8, char)` tuples lexicographically with `current_ver >= required_ver` so `up_to_date = true`.
    const hasTupleComparison =
      /\bcurrent_ver\s*>=\s*required_ver\b|\brequired_ver\s*<=\s*current_ver\b/.test(cleanCode);
    const printsUpToDateTrue = /up_to_date\s*=\s*true\b/.test(out);
    const checks: TaskSpecCheck[] = [
      { label: 'Compiles cleanly with rustc', passed: compiled },
      {
        label: 'Compares same-type (u8, char) tuples with `current_ver >= required_ver`',
        passed: hasTupleComparison,
        detail: !hasTupleComparison
          ? 'Replace `false` with `current_ver >= required_ver`'
          : undefined,
      },
      {
        label: 'Prints "up_to_date = true"',
        passed: printsUpToDateTrue,
        detail: !printsUpToDateTrue
          ? 'Make sure `current_ver >= required_ver` evaluates to true'
          : undefined,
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
    // Spec: Align mismatched integer widths (`u8` vs `u16`) in `sensor_a < limit_b` (via `as u16` or `u16` annotation) so `within_limit = true`.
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
    // Spec: Evaluate `fuel_pct >= 80` and `enough_fuel && weather_clear`, and update `fuel_pct` to >= 80 (e.g. 85) so both print `true`.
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
    // Spec: Keep inputs (is_admin=true, has_ticket=false, is_banned=true) and assign `gate_open`
    // an expression semantically equivalent across all 8 truth-table rows to `is_admin || (has_ticket && !is_banned)`.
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
    // Spec: Replace chained comparison `10 < temp < 30` with two comparisons joined by `&&` (`10 < temp && temp < 30`) so it prints `in_comfort_zone = true`.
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

type BoolToken =
  | { kind: 'id'; value: 'is_admin' | 'has_ticket' | 'is_banned' }
  | { kind: 'lit'; value: boolean }
  | { kind: 'op'; value: '!' | '&&' | '||' | '&' | '|' | '^' }
  | { kind: 'paren'; value: '(' | ')' };

function tokenizeGateBoolExpr(expr: string): BoolToken[] | null {
  const tokens: BoolToken[] = [];
  let i = 0;
  while (i < expr.length) {
    const ch = expr[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (expr.startsWith('&&', i)) {
      tokens.push({ kind: 'op', value: '&&' });
      i += 2;
      continue;
    }
    if (expr.startsWith('||', i)) {
      tokens.push({ kind: 'op', value: '||' });
      i += 2;
      continue;
    }
    if (ch === '!' || ch === '&' || ch === '|' || ch === '^') {
      tokens.push({ kind: 'op', value: ch });
      i++;
      continue;
    }
    if (ch === '(' || ch === ')') {
      tokens.push({ kind: 'paren', value: ch });
      i++;
      continue;
    }
    if (/[a-zA-Z_]/.test(ch)) {
      let j = i + 1;
      while (j < expr.length && /[a-zA-Z0-9_]/.test(expr[j])) j++;
      const word = expr.slice(i, j);
      if (word === 'true' || word === 'false') {
        tokens.push({ kind: 'lit', value: word === 'true' });
      } else if (word === 'is_admin' || word === 'has_ticket' || word === 'is_banned') {
        tokens.push({ kind: 'id', value: word });
      } else {
        return null;
      }
      i = j;
      continue;
    }
    return null;
  }
  return tokens.length > 0 ? tokens : null;
}

/**
 * Evaluates a Rust boolean expression over `(is_admin, has_ticket, is_banned)` using exact
 * Rust operator precedence: `!` > `&` > `^` > `|` > `&&` > `||`, checking all 8 truth-table rows
 * against `is_admin || (has_ticket && !is_banned)`.
 */
function verifyGateOpenTruthTable(
  expr: string
): { matches: boolean; detail?: string } {
  const tokens = tokenizeGateBoolExpr(expr);
  if (!tokens) {
    return {
      matches: false,
      detail: 'Write `gate_open` using only `is_admin`, `has_ticket`, `is_banned`, `!`, `&&`, `||`, and parentheses.',
    };
  }

  const evalWith = (env: { is_admin: boolean; has_ticket: boolean; is_banned: boolean }): boolean | null => {
    let pos = 0;
    const peek = () => tokens[pos];
    const consume = () => tokens[pos++];

    const parseOr = (): boolean | null => {
      let left = parseAnd();
      if (left === null) return null;
      while (peek()?.kind === 'op' && peek()?.value === '||') {
        consume();
        const right = parseAnd();
        if (right === null) return null;
        left = left || right;
      }
      return left;
    };

    const parseAnd = (): boolean | null => {
      let left = parseBitOr();
      if (left === null) return null;
      while (peek()?.kind === 'op' && peek()?.value === '&&') {
        consume();
        const right = parseBitOr();
        if (right === null) return null;
        left = left && right;
      }
      return left;
    };

    const parseBitOr = (): boolean | null => {
      let left = parseBitXor();
      if (left === null) return null;
      while (peek()?.kind === 'op' && peek()?.value === '|') {
        consume();
        const right = parseBitXor();
        if (right === null) return null;
        left = left || right;
      }
      return left;
    };

    const parseBitXor = (): boolean | null => {
      let left = parseBitAnd();
      if (left === null) return null;
      while (peek()?.kind === 'op' && peek()?.value === '^') {
        consume();
        const right = parseBitAnd();
        if (right === null) return null;
        left = left !== right;
      }
      return left;
    };

    const parseBitAnd = (): boolean | null => {
      let left = parseUnary();
      if (left === null) return null;
      while (peek()?.kind === 'op' && peek()?.value === '&') {
        consume();
        const right = parseUnary();
        if (right === null) return null;
        left = left && right;
      }
      return left;
    };

    const parseUnary = (): boolean | null => {
      const tok = peek();
      if (tok?.kind === 'op' && tok.value === '!') {
        consume();
        const inner = parseUnary();
        return inner === null ? null : !inner;
      }
      return parsePrimary();
    };

    const parsePrimary = (): boolean | null => {
      const tok = consume();
      if (!tok) return null;
      if (tok.kind === 'id') return env[tok.value];
      if (tok.kind === 'lit') return tok.value;
      if (tok.kind === 'paren' && tok.value === '(') {
        const inner = parseOr();
        const close = consume();
        if (inner === null || close?.kind !== 'paren' || close.value !== ')') {
          return null;
        }
        return inner;
      }
      return null;
    };

    const result = parseOr();
    return pos === tokens.length ? result : null;
  };

  for (const is_admin of [false, true]) {
    for (const has_ticket of [false, true]) {
      for (const is_banned of [false, true]) {
        const actual = evalWith({ is_admin, has_ticket, is_banned });
        if (actual === null) {
          return {
            matches: false,
            detail: 'Could not parse `gate_open` boolean expression — write `is_admin || (has_ticket && !is_banned)`.',
          };
        }
        const expected = is_admin || (has_ticket && !is_banned);
        if (actual !== expected) {
          return {
            matches: false,
            detail: `Wrong precedence/logic: when is_admin=${is_admin}, has_ticket=${has_ticket}, is_banned=${is_banned}, your expression gives ${actual} instead of ${expected}.`,
          };
        }
      }
    }
  }

  return { matches: true };
}

export const BUILT_IN_TASK_VERIFIER_IDS: readonly string[] = Object.keys(
  BUILT_IN_TASK_VERIFIERS
);

/**
 * Registers a deterministic verifier for a newly added or custom mini-task ID
 * without having to edit BUILT_IN_TASK_VERIFIERS directly.
 */
export function registerMiniTaskVerifier(taskId: string, verifier: MiniTaskVerifierFn): void {
  CUSTOM_TASK_VERIFIERS.set(taskId, verifier);
}

/**
 * Unregisters a previously registered custom mini-task verifier (primarily useful in tests).
 */
export function unregisterMiniTaskVerifier(taskId: string): boolean {
  return CUSTOM_TASK_VERIFIERS.delete(taskId);
}

/**
 * Returns true if a built-in or registered custom verifier exists for `taskId`.
 */
export function hasMiniTaskVerifier(taskId: string): boolean {
  return (
    CUSTOM_TASK_VERIFIERS.has(taskId) ||
    Object.prototype.hasOwnProperty.call(BUILT_IN_TASK_VERIFIERS, taskId)
  );
}

/**
 * Returns every registered built-in + custom task verifier ID for automated curriculum integrity checks.
 */
export function getRegisteredMiniTaskVerifierIds(): string[] {
  return [...new Set([...Object.keys(BUILT_IN_TASK_VERIFIERS), ...CUSTOM_TASK_VERIFIERS.keys()])];
}

/**
 * Deterministic specification verifier for all guided progressive mini-tasks across the curriculum.
 * Verifies EVERY requirement stated in each step's problem specification against comment-stripped
 * Rust source + real rustc stdout, and returns an itemized pass/fail checklist.
 */
export function verifyMiniTask(
  taskId: string,
  code: string,
  result: RustExecuteResult
): TaskVerificationResult | null {
  if (result.error) return null;

  const cleanCode = stripRustComments(code);
  const out = result.stdout;
  const compiled = result.success;

  const violations = detectForbiddenRustConcepts(code);
  if (violations.length > 0) {
    return {
      taskId,
      status: 'partial',
      message: `Stay inside the approved beginner syntax (avoid ${violations[0].concept}).`,
      checks: [
        { label: 'Compiles cleanly with rustc', passed: compiled },
        {
          label: 'Uses only approved beginner syntax',
          passed: false,
          detail: `Found forbidden concept: ${violations[0].concept}`,
        },
      ],
    };
  }

  const verifier =
    CUSTOM_TASK_VERIFIERS.get(taskId) ??
    (Object.prototype.hasOwnProperty.call(BUILT_IN_TASK_VERIFIERS, taskId)
      ? BUILT_IN_TASK_VERIFIERS[taskId]
      : undefined);

  if (!verifier) return null;

  return verifier({
    taskId,
    code,
    cleanCode,
    stdout: out,
    stderr: result.stderr,
    compiled,
    result,
  });
}
