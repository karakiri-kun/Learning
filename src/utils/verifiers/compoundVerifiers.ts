import type { TaskSpecCheck } from '../../types/workbench.ts';
import {
  buildResult,
  extractLetBindings,
  isBindingPrintedInPrintln,
  type MiniTaskVerifierFn,
} from './helpers.ts';

function normalizeType(typeAnn: string | null): string {
  return (typeAnn ?? '').replace(/\s+/g, '');
}

export const COMPOUND_TASK_VERIFIERS: Record<string, MiniTaskVerifierFn> = {
  // -----------------------------------------------------------------------
  // Lesson 4: Tuples & Unit Type (§10.1.6)
  // -----------------------------------------------------------------------
  'l4-t1': ({ taskId, cleanCode, stdout: out, compiled }) => {
    const bindings = extractLetBindings(cleanCode);
    const printsStarter = out.includes('slot 0 = 200') && out.includes('code = 200');
    const accessesSlot2 = /\bstatus\s*\.\s*2\b/.test(cleanCode);
    const directPrintlnSlot2 = /\b(?:println|print)!\s*\(\s*"[^"]*"\s*,[^;)]*\bstatus\s*\.\s*2\b/.test(
      cleanCode
    );
    const slot2Binding = bindings.find((b) => /\bstatus\s*\.\s*2\b/.test(b.rhs));
    const slot2PassedToPrintln =
      directPrintlnSlot2 ||
      (slot2Binding !== undefined && isBindingPrintedInPrintln(cleanCode, slot2Binding.name));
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
        detail:
          accessesSlot2 && !printedSlot2 ? 'Make sure status.2 is passed into println!' : undefined,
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
    const bindings = extractLetBindings(cleanCode);
    const coordBinding = bindings.find((b) => b.name === 'coordinate');
    const hasMut = Boolean(coordBinding?.mutable);
    const mutatesField1 = /\bcoordinate\s*\.\s*1\s*(?:=|\+=|-=|\*=|\/=)\s*[^;]+;/.test(cleanCode);
    const destructures =
      /\blet\s*\(\s*(?:mut\s+)?[a-zA-Z_][a-zA-Z0-9_]*\s*,\s*(?:mut\s+)?[a-zA-Z_][a-zA-Z0-9_]*\s*\)\s*(?::[^=;]+)?=\s*coordinate\b/.test(
        cleanCode
      );
    const printsCoords = out.includes('x = 10, y = -12');

    const checks: TaskSpecCheck[] = [
      { label: 'Compiles cleanly with rustc', passed: compiled },
      { label: 'Marks tuple mutable with let mut coordinate', passed: hasMut },
      { label: 'Updates second slot with coordinate.1 = -12', passed: mutatesField1 },
      {
        label: 'Destructures (x, y) and prints "x = 10, y = -12"',
        passed: destructures && printsCoords,
      },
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
    const bindings = extractLetBindings(cleanCode);
    const wrapped = bindings.find((b) => b.name === 'wrapped');
    const hasType = normalizeType(wrapped?.typeAnnotation ?? null) === '(i32,)';
    const hasOneTuple = Boolean(wrapped && /^\(\s*99(?:_?i32)?\s*,\s*\)$/.test(wrapped.rhs));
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
    const bindings = extractLetBindings(cleanCode);
    const printsArray = out.includes('[90, 85, 100]');
    const slot2Re = /\bscores\s*\[\s*2(?:_?usize)?\s*\]/;
    const slot2Binding = bindings.find((b) => slot2Re.test(b.rhs));
    const indexesSlot2 =
      Boolean(slot2Binding && isBindingPrintedInPrintln(cleanCode, slot2Binding.name)) ||
      /\b(?:println|print)!\s*\(\s*"[^"]*"\s*,[^;)]*\bscores\s*\[\s*2(?:_?usize)?\s*\]/.test(
        cleanCode
      ) ||
      slot2Re.test(cleanCode);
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
    const bindings = extractLetBindings(cleanCode);
    const grid = bindings.find((b) => b.name === 'grid');
    const hasAnnotation4 = normalizeType(grid?.typeAnnotation ?? null) === '[i32;4]';
    const usesRepeat4 = Boolean(
      grid && /^\[\s*7(?:_?i32)?\s*;\s*4(?:_?usize)?\s*\]$/.test(grid.rhs)
    );
    const printsGrid = out.includes('[7, 7, 42, 7]');

    const checks: TaskSpecCheck[] = [
      { label: 'Compiles cleanly without array length mismatch', passed: compiled },
      { label: 'Updates type annotation on grid to [i32; 4]', passed: hasAnnotation4 },
      {
        label: 'Uses repeat expression [7; 4] and prints "[7, 7, 42, 7]"',
        passed: usesRepeat4 && printsGrid,
      },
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
    const bindings = extractLetBindings(cleanCode);
    const hasOutOfBounds4 = /\bchannels\s*\[\s*4(?:_?usize)?\s*\]/.test(cleanCode);
    const indexedBinding = bindings.find((b) => /\bchannels\s*\[\s*[^\]\s][^\]]*\]/.test(b.rhs));
    const directPrintlnChannel =
      /\b(?:println|print)!\s*\(\s*"[^"]*"\s*,[^;)]*\bchannels\s*\[\s*[^\]\s][^\]]*\]/.test(
        cleanCode
      );
    const indexesChannels =
      !hasOutOfBounds4 &&
      ((indexedBinding !== undefined && isBindingPrintedInPrintln(cleanCode, indexedBinding.name)) ||
        directPrintlnChannel ||
        /\bchannels\s*\[\s*[^\]\s][^\]]*\]/.test(cleanCode));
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
};
