import type { QuickErrorCard, RustcDiagnostic } from '../types/workbench.ts';

/**
 * Instant 0 ms offline beginner reference cards for common rustc compiler diagnostics.
 * Gives learners immediate clarity before they even click the AI coach button.
 */
export function getQuickErrorCard(diagnostics: RustcDiagnostic[], stderr: string): QuickErrorCard | null {
  const firstError = diagnostics.find((d) => d.severity === 'error');
  if (!firstError && !stderr.trim()) return null;

  const code = firstError?.code ?? '';
  const rawText = `${firstError?.message ?? ''}\n${stderr}`;
  const msg = (firstError?.message ?? stderr).toLowerCase();

  if (code === 'E0604' || msg.includes('only `u8` can be cast as `char`') || msg.includes('only u8 can be cast as char')) {
    return {
      code: 'E0604',
      headline: 'Invalid `as char` Cast — only `u8` can be cast directly to `char`',
      plainEnglish:
        'In Rust Reference §8.2.15, every `u8` (`0..=255`) is guaranteed to be a valid Unicode scalar value, so `u8 as char` is always safe. Wider integers (`u16`, `u32`, `i32`) could hold forbidden surrogate code points (`0xD800..=0xDFFF`) or values above `0x10FFFF`, so `rustc` rejects casting them directly `as char`.',
      specRef: '§8.2.15 Type cast expressions & §10.1.3',
      quickCheck:
        'Cast an in-range ASCII/Latin-1 value to `u8` first — for example, `(code as u8) as char` — or store the byte in a `u8` variable before casting `as char`.',
    };
  }

  if (
    code === 'E0054' ||
    (msg.includes('cannot cast') && (msg.includes('as `bool`') || msg.includes('as bool')))
  ) {
    return {
      code: 'E0054',
      headline: 'Forbidden `as bool` Cast — compare with `!= 0` instead',
      plainEnglish:
        'Rust allows casting a `bool` to an integer (`true as u8` -> `1`, `false as u8` -> `0`), but forbids casting any numeric or character type `as bool`. Requiring an explicit comparison prevents C-style truthiness bugs.',
      specRef: '§8.2.15 Type cast expressions & §10.1.1',
      quickCheck:
        'Replace `value as bool` with an explicit comparison such as `value != 0` or `value == 1`.',
    };
  }

  if (msg.includes('comparison operators cannot be chained')) {
    return {
      code: code || 'CHAINED_CMP',
      headline: 'Chained Comparison Rejected — join two comparisons with `&&`',
      plainEnglish:
        'In Rust Reference §8.2.8, a comparison like `10 < temp` immediately produces a `bool` (`true` or `false`). Writing `10 < temp < 30` tries to compare that `bool` against `30`, so the Rust parser rejects chained comparisons outright.',
      specRef: '§8.2.8 Comparison expressions & §8.2.9',
      quickCheck:
        'Split the range check into two comparisons joined by logical AND (`&&`): `10 < temp && temp < 30`.',
    };
  }

  if (code === 'E0308' || msg.includes('mismatched types')) {
    const typeMatch = rawText.match(/expected `([^`]+)`,\s*found `([^`]+)`/i);
    const expectedTy = typeMatch?.[1];
    const foundTy = typeMatch?.[2];
    return {
      code: 'E0308',
      headline:
        expectedTy && foundTy
          ? `Type Mismatch — expected \`${expectedTy}\`, found \`${foundTy}\``
          : 'Type Mismatch — rustc expected a different type',
      plainEnglish:
        'Rust never silently converts between types (like 1 into bool, "R" into char, or u8 into u16). The value on the right side must match the exact type expected on the left.',
      specRef: '§10.1.1 / §10.1.2 / §10.1.3 / §10.1.6 / §8.2.15',
      quickCheck:
        expectedTy && foundTy
          ? `Convert or change your \`${foundTy}\` value to match \`${expectedTy}\` (or use an explicit \`as ${expectedTy}\` cast if both are numeric).`
          : 'Compare the type label (after `:`) with the literal or variable value you assigned to it, or use an explicit `as` cast (§8.2.15) to align numeric widths.',
    };
  }

  if (code === 'E0384' || msg.includes('cannot assign twice to immutable variable')) {
    const varMatch = rawText.match(/immutable variable `([^`]+)`/i);
    const varName = varMatch?.[1];
    return {
      code: 'E0384',
      headline: varName
        ? `Locked Variable \`${varName}\` — missing \`mut\` keyword`
        : 'Locked Variable — missing `mut` keyword',
      plainEnglish:
        'In Rust, every `let` variable is locked (immutable) by default so values cannot change accidentally. To reassign it on a later line, you must unlock it with `let mut`.',
      specRef: 'Beginner Scaffolding · let mut',
      quickCheck: varName
        ? `Find \`let ${varName}\` and change it to \`let mut ${varName}\` (or shadow it with a new \`let ${varName} = ...\`).`
        : 'Find the `let` declaration for that variable and change `let name` to `let mut name`.',
    };
  }

  if (code === 'E0425' || msg.includes('cannot find value')) {
    const varMatch = rawText.match(/cannot find value `([^`]+)`/i);
    const varName = varMatch?.[1];
    return {
      code: 'E0425',
      headline: varName ? `Unknown Variable \`${varName}\`` : 'Unknown Variable Name',
      plainEnglish:
        'rustc could not find a variable with that exact spelling in `fn main()`. Variable names are case-sensitive and must be declared with `let` before they are used.',
      specRef: 'Beginner Scaffolding · let bindings',
      quickCheck: varName
        ? `Check the exact spelling of \`${varName}\` and confirm its \`let ${varName} = ...;\` line is declared above and not commented out.`
        : 'Check for typos, underscores, or whether the `let` line is still commented out with `//`.',
    };
  }

  if (msg.includes('literal out of range') || msg.includes('overflowing_literals')) {
    return {
      code: code || 'OVERFLOW',
      headline: 'Number Too Big (or Negative) for Its Type',
      plainEnglish:
        'Fixed-width integer types have strict min/max limits (for example, `u8` only holds 0..=255 and `i8` only holds -128..=127). rustc stops you before the value spills over.',
      specRef: '§10.1.2 Numeric types',
      quickCheck: 'Either pick a wider integer type (like `u16` or `i16`) or bring the value inside the valid range.',
    };
  }

  if (msg.includes('index out of bounds') || code === 'PANIC') {
    return {
      code: code || 'BOUNDS',
      headline: 'Array Index Out of Bounds',
      plainEnglish:
        'Array positions start at 0, so a 3-item array `[T; 3]` only has indices 0, 1, and 2. Accessing index 3 or higher is stopped at compile time (constant index) or panics safely at runtime.',
      specRef: '§10.1.7 Array types',
      quickCheck: 'Verify your index is at least 0 and strictly less than the array length `N`.',
    };
  }

  if (code === 'E0609' || msg.includes('no field')) {
    const fieldMatch = rawText.match(/no field `([^`]+)` on type `([^`]+)`/i);
    const field = fieldMatch?.[1];
    const targetTy = fieldMatch?.[2];
    return {
      code: 'E0609',
      headline:
        field && targetTy
          ? `No Field \`.${field}\` on \`${targetTy}\``
          : 'Tuple Field Index Does Not Exist',
      plainEnglish:
        'Tuple slots are zero-based (`.0`, `.1`, `.2`). Asking for `.3` on a 3-element tuple fails at compile time because a tuple\'s length is fixed.',
      specRef: '§10.1.6 Tuple types',
      quickCheck:
        field && targetTy
          ? `Check that \`${targetTy}\` is actually a tuple (1-tuples need a trailing comma \`(x,)\`) and that slot \`.${field}\` is in range.`
          : 'Count your tuple slots starting from `.0` and check the field number.',
    };
  }

  if (msg.includes('unicode') || msg.includes('surrogate') || msg.includes('character literal may only contain one codepoint')) {
    return {
      code: code || 'CHAR',
      headline: 'Invalid Character Literal',
      plainEnglish:
        'A Rust `char` holds exactly ONE valid Unicode scalar value inside single quotes (`\'a\'`, `\'🦀\'`). Surrogate code points (`0xD800..=0xDFFF`) and multi-character quotes (`\'ab\'`) are forbidden.',
      specRef: '§10.1.3 & §8.2.1 Character literals',
      quickCheck: 'Use single quotes around exactly one valid Unicode scalar character.',
    };
  }

  if (code === 'E0369' || msg.includes('cannot add') || msg.includes('no implementation for')) {
    const opMatch = rawText.match(/no implementation for `([^`]+)`/i);
    const opExpr = opMatch?.[1];
    return {
      code: 'E0369',
      headline: opExpr
        ? `Operator Cannot Run \`${opExpr}\``
        : 'Operator Cannot Mix Those Types',
      plainEnglish:
        'Math and comparison operators (`+`, `-`, `*`, `/`, `==`, `<`) require both sides to have the exact same type—for example, `u16 + u16` or `u16 < u16` works, but mixing `u8` and `u16` or `i32` and `f64` does not.',
      specRef: '§10.1.2 Numeric types & §8.2.15',
      quickCheck: 'Make sure both variables or literals share the exact same type, or cast one side explicitly with `as`.',
    };
  }

  return null;
}
