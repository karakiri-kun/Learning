import type { ModuleConceptSequence } from '../../components/math/conceptEngine/types';

export const RUST_1_TO_7_CONCEPTS: readonly ModuleConceptSequence[] = [
  {
    moduleId: 'rust-1',
    shortLabel: 'Bindings & Bool',
    headline: 'Locked Boxes, Editable Boxes, and True-or-False Flags',
    subtitle: 'See how Rust labels every value box as locked by default, opt-in editable, or holding a simple yes-or-no flag.',
    stages: [
      {
        id: 'rust-1-value-boxes',
        shortLabel: '1. Value Boxes',
        headline: 'Inside a One-Byte True-or-False Binding Box',
        subtitle: 'Tap each chamber to see how even a single yes-or-no flag sits inside one locked byte in memory — never accepting plain numbers like 1 or 0.',
        visual: {
          kind: 'bit-partition',
          defaultPresetId: 'bool-byte',
          presets: [
            {
              id: 'bool-byte',
              label: 'bool (1 byte = 8 bits)',
              totalBits: 8,
              chambers: [
                { id: 'bool-pad', label: 'Always Zero', bitCount: 7, tone: 'sky', plainRole: 'Memory addresses whole bytes, so these seven upper boxes stay locked at zero for safety.', symbolReveal: 'Upper 7 bits = 0 (strictly bool, not int)' },
                { id: 'bool-val', label: 'Flag Bit', bitCount: 1, tone: 'emerald', plainRole: 'Holds strictly false (0) or true (1). Rust refuses raw numbers where a flag is expected.', symbolReveal: 'let ready: bool = true; (0x01 or 0x00)' },
              ],
            },
            {
              id: 'binding-lock',
              label: 'Locked vs Editable Slot',
              totalBits: 8,
              chambers: [
                { id: 'imm-half', label: 'Default (let)', bitCount: 4, tone: 'sky', plainRole: 'Locked Box: refuses accidental overwrites for the rest of its scope.', symbolReveal: 'let count = 5; (immutable by default)' },
                { id: 'mut-half', label: 'Opt-In (let mut)', bitCount: 4, tone: 'amber', plainRole: 'Editable Box: explicitly grants permission to swap the value while keeping the same type.', symbolReveal: 'let mut score = 0; score = 10;' },
              ],
            },
          ],
        },
        prompt: 'Switch between bool (1 byte) and Locked vs Editable Slot to inspect each chamber.',
        ahaText: 'Rust locks bindings by default and gives bool its own strict 1-byte representation so accidental overwrites are caught before running.',
      },
      {
        id: 'rust-1-reassign-flow',
        shortLabel: '2. Update Rules',
        headline: 'When Replacing a Value Works or Fails',
        subtitle: 'Test assigning a new value to a locked box, an editable box, or a fresh shadowed label.',
        visual: {
          kind: 'decision-flow',
          promptLabel: 'Choose an update attempt',
          cases: [
            { id: 'imm-reassign', inputLabel: 'let x = 1; x = 2;', ruleHeadline: 'Compiler checks if the original box is marked mutable', outputValue: 'Compile Error', tone: 'rose', plainWhy: 'Because x was created without mut, Rust stops you before the program runs rather than letting state change silently.', formalRule: 'error[E0384]: cannot assign twice to immutable variable' },
            { id: 'mut-reassign', inputLabel: 'let mut x = 1; x = 2;', ruleHeadline: 'Box is mutable and the new value has the same type', outputValue: 'x is now 2', tone: 'emerald', plainWhy: 'Adding mut gives permission to swap the contents, while the box type stays fixed.', formalRule: 'x = 2; (mutates existing binding in place)' },
            { id: 'shadowing', inputLabel: 'let x = 1; let x = "hi";', ruleHeadline: 'A new let creates a brand-new box hiding the old label', outputValue: 'x is now "hi"', tone: 'sky', plainWhy: 'Shadowing keeps each box immutable and even lets the new box have a completely different type.', formalRule: 'let x = new_expr; (variable shadowing)' },
          ],
        },
        prompt: 'Compare the compile error against mutable update and shadowing.',
        ahaText: 'Use mut to update the same box; use a fresh let to shadow the name with a new immutable box.',
      },
      {
        id: 'rust-1-put-together',
        shortLabel: '3. Put It Together',
        headline: 'Assemble a Compile-Safe Counter, Constant, and Flag',
        subtitle: 'Pick the right binding keyword and strict type for each slot so the Rust compiler approves cleanly.',
        visual: {
          kind: 'assembly-pipeline',
          promptLabel: 'Choose a binding pattern:',
          presets: [
            {
              id: 'compile-safe-counter',
              label: 'Compile-Safe Counter + Ready Flag',
              inputLabel: 'let mut score: i32 + bool',
              goalSummary: 'Combine a locked limit, an editable counter, and a strict bool flag into valid Rust.',
              finalArtifactLabel: 'Live Rust Snippet · Compiler Ready',
              formalFormula: 'let limit = 10; let mut score = 0; let ready: bool = true;',
              steps: [
                {
                  id: 'limit',
                  stepLabel: '1. Locked Constant',
                  sourceCallback: 'From: Value Boxes',
                  prompt: 'You want a max limit of 10 that must never be overwritten later. Which binding locks it?',
                  choices: [
                    { id: 'let', label: 'let limit = 10;', isCorrect: true, feedback: 'Immutable by default — Rust blocks any accidental reassignment.' },
                    { id: 'mut', label: 'let mut limit = 10;', isCorrect: false, feedback: 'Adding mut gives permission to overwrite limit when you wanted it locked.' },
                  ],
                  outputChip: 'let limit = 10;',
                  tone: 'sky',
                },
                {
                  id: 'score',
                  stepLabel: '2. Editable Counter',
                  sourceCallback: 'From: Update Rules',
                  prompt: 'Score starts at 0 and needs to update in place during gameplay. Which binding allows mutation?',
                  choices: [
                    { id: 'mut', label: 'let mut score = 0;', isCorrect: true, feedback: 'Opt-in mut allows updating score in place while keeping its integer type fixed.' },
                    { id: 'imm', label: 'let score = 0;', isCorrect: false, feedback: 'Without mut, score += 1 triggers compiler error E0384.' },
                  ],
                  outputChip: 'let mut score = 0;',
                  tone: 'amber',
                },
                {
                  id: 'flag',
                  stepLabel: '3. Strict Bool Flag',
                  sourceCallback: 'From: Value Boxes',
                  prompt: 'Store a yes-or-no ready flag that Rust accepts as a boolean condition.',
                  choices: [
                    { id: 'bool', label: 'let ready: bool = true;', isCorrect: true, feedback: 'Strict 1-byte bool holds only true or false — zero ambiguity.' },
                    { id: 'num', label: 'let ready: bool = 1;', isCorrect: false, feedback: 'Rust refuses raw integers like 1 where a bool flag is expected.' },
                  ],
                  outputChip: 'let ready: bool = true;',
                  tone: 'emerald',
                },
                {
                  id: 'verdict',
                  stepLabel: '4. Compiler Verdict',
                  sourceCallback: 'From: Update Rules',
                  prompt: 'All three bindings follow Rust’s ownership and type rules. What happens on build?',
                  choices: [
                    { id: 'ok', label: 'Compiles cleanly — zero silent overwrites', isCorrect: true, feedback: 'Immutable limit stays safe, score updates explicitly, and ready is strictly typed.' },
                    { id: 'err', label: 'Fails with E0384', isCorrect: false, feedback: 'No immutable box is reassigned, so the compiler passes all three bindings.' },
                  ],
                  outputChip: 'Compiles cleanly',
                  tone: 'emerald',
                },
              ],
              finalChambers: [
                { label: 'Locked Box', value: 'let limit = 10;', tone: 'sky', stepId: 'limit' },
                { label: 'Editable Box', value: 'let mut score = 0;', tone: 'amber', stepId: 'score' },
                { label: 'Strict Flag', value: 'ready: bool = true', tone: 'emerald', stepId: 'flag' },
              ],
            },
            {
              id: 'shadowing-new-type',
              label: 'Shadowing With a New Type',
              inputLabel: 'raw: &str → i32',
              goalSummary: 'Reuse one clean name across a type change without turning the binding mutable.',
              finalArtifactLabel: 'Live Shadowing Pattern · Immutable Reuse',
              formalFormula: 'let raw = "42"; let raw: i32 = 42; // new immutable binding',
              steps: [
                {
                  id: 'text',
                  stepLabel: '1. Start With Text',
                  sourceCallback: 'From: Value Boxes',
                  prompt: 'Capture the raw incoming string "42" inside an immutable binding.',
                  choices: [
                    { id: 'str', label: 'let raw = "42";', isCorrect: true, feedback: 'Creates a locked text box named raw holding "42".' },
                    { id: 'mut-str', label: 'let mut raw = "42";', isCorrect: false, feedback: 'Even with mut, Rust still forbids changing a box’s type from text to integer.' },
                  ],
                  outputChip: 'let raw = "42";',
                  tone: 'sky',
                },
                {
                  id: 'shadow',
                  stepLabel: '2. Rebind With Fresh let',
                  sourceCallback: 'From: Update Rules',
                  prompt: 'Reuse the name raw to hold the parsed integer 42 instead of text.',
                  choices: [
                    { id: 'rebind', label: 'let raw: i32 = 42;', isCorrect: true, feedback: 'A fresh let shadows the old name and builds a new i32 box.' },
                    { id: 'assign', label: 'raw = 42;', isCorrect: false, feedback: 'Plain assignment keeps the old box — failing on both immutability and mismatched type.' },
                  ],
                  outputChip: 'let raw: i32 = 42;',
                  tone: 'amber',
                },
                {
                  id: 'result',
                  stepLabel: '3. Compiler Outcome',
                  sourceCallback: 'From: Update Rules',
                  prompt: 'What happened to the original "42" binding?',
                  choices: [
                    { id: 'hide', label: 'New immutable box hides old name', isCorrect: true, feedback: 'Shadowing keeps both boxes immutable while letting the name shift cleanly to i32.' },
                    { id: 'mutate', label: 'Mutated the old string in place', isCorrect: false, feedback: 'Shadowing never mutates in place; it introduces a brand-new binding.' },
                  ],
                  outputChip: 'New immutable box hides old name',
                  tone: 'emerald',
                },
              ],
              finalChambers: [
                { label: 'Old Box', value: 'let raw = "42";', tone: 'sky', stepId: 'text' },
                { label: 'Shadow Box', value: 'let raw: i32 = 42;', tone: 'amber', stepId: 'shadow' },
                { label: 'Safety', value: 'Immutable & Typed', tone: 'emerald', stepId: 'result' },
              ],
            },
          ],
        },
        prompt: 'Build the Compile-Safe Counter first, then try Shadowing With a New Type to see when fresh let beats mut.',
        ahaText: 'Immutable let protects constants, let mut enables same-type edits, and shadowing lets you change types cleanly with a fresh locked box.',
      },
    ],
  },
  {
    moduleId: 'rust-2',
    shortLabel: 'Numeric Types',
    headline: 'How Bit Count and Sign Shape Whole Numbers',
    subtitle: 'See how integer boxes divide their bits and why signed types split their range around zero.',
    stages: [
      {
        id: 'rust-2-bit-boxes',
        shortLabel: '1. Bit Widths',
        headline: 'Comparing Unsigned, Signed, and 32-Bit Boxes',
        subtitle: 'Toggle between presets to see how the exact same row of bit boxes can hold only non-negative numbers or reserve one box for the sign.',
        visual: {
          kind: 'bit-partition',
          defaultPresetId: 'i8',
          presets: [
            { id: 'u8', label: '8-bit unsigned', totalBits: 8, chambers: [{ id: 'u8-mag', label: 'Magnitude', bitCount: 8, tone: 'emerald', plainRole: 'All 8 switches count upward from zero, reaching 255.', symbolReveal: 'u8: range 0 ..= 255' }] },
            {
              id: 'i8',
              label: '8-bit signed',
              totalBits: 8,
              chambers: [
                { id: 'i8-sign', label: 'Sign', bitCount: 1, tone: 'sky', plainRole: 'The leftmost box marks whether the number is negative or not.', symbolReveal: 'Two’s complement sign bit (weight −128)' },
                { id: 'i8-mag', label: 'Value', bitCount: 7, tone: 'amber', plainRole: 'The remaining 7 switches offset upward from −128 or 0.', symbolReveal: 'i8: range −128 ..= +127' },
              ],
            },
            {
              id: 'i32',
              label: '32-bit signed',
              totalBits: 32,
              chambers: [
                { id: 'i32-sign', label: 'Sign', bitCount: 1, tone: 'sky', plainRole: 'One top switch separates negative values from zero and positives.', symbolReveal: 'i32 default integer literal type' },
                { id: 'i32-mag', label: 'Value', bitCount: 31, tone: 'emerald', plainRole: 'Thirty-one switches reach roughly two billion above or below zero.', symbolReveal: 'i32: range −2,147,483,648 ..= +2,147,483,647' },
              ],
            },
          ],
        },
        prompt: 'Switch between 8-bit unsigned, 8-bit signed, and 32-bit signed to inspect how the sign box trades range.',
        ahaText: 'Every bit width has the exact same total slot count; signed types simply spend the top bit to mirror half of them below zero.',
      },
      {
        id: 'rust-2-signed-range',
        shortLabel: '2. Range Shift',
        headline: 'Sliding Across All 256 Patterns of One Byte',
        subtitle: 'With 8 bits you get 256 distinct patterns. See how unsigned reads them from 0 to 255 while signed centers them around zero.',
        visual: {
          kind: 'zone-number-line',
          defaultPresetId: 'byte',
          showBiasShift: true,
          zoneCopy: {
            leftChip: 'Lower Bound',
            midChip: 'Safe In-Range Integers',
            rightChip: 'Upper Limit / Overflow',
            leftTitle: 'Lower Bound: Minimum Storable Integer',
            leftDetail: 'At bit pattern 0000_0000, u8 holds 0 while two’s-complement i8 starts at −128 — subtracting 1 below the minimum underflows or panics in debug builds.',
            midTitle: 'Safe In-Range Integers: All 256 Patterns',
            midDetail: 'Every code inside this track fits cleanly inside one 8-bit integer without losing precision; unsigned starts at 0 while signed centers around zero.',
            rightTitle: 'Upper Limit / Overflow: Wrap or Panic Ceiling',
            rightDetail: 'At 1111_1111, u8 hits 255 (and i8 hits +127 at code 127) — pushing past the upper limit cannot fit in 8 bits, so Rust panics in debug mode or wraps in release.',
            hideLeadingBitPill: true,
          },
          presets: [
            { id: 'byte', label: '8-bit byte (256 patterns)', bitWidth: 8, maxCode: 255, bias: 128, defaultCode: 128, normalRangeLabel: 'u8: 0..255 | i8: −128..+127', formulaReveal: 'Total patterns = 256' },
          ],
        },
        prompt: 'Slide from 0 to Middle (128) and Max (255) to see how signed and unsigned split the same 256 patterns.',
        ahaText: 'Unsigned types shift all 256 codes to non-negative values; signed types place half below zero and include zero on the non-negative side.',
      },
    ],
  },
  {
    moduleId: 'rust-3',
    shortLabel: 'Characters',
    headline: 'Why a Rust Character Always Uses Four Bytes',
    subtitle: 'Compare a single compact ASCII byte against a full Unicode scalar box that can hold any emoji or alphabet.',
    stages: [
      {
        id: 'rust-3-scalar-width',
        shortLabel: '1. Four-Byte Box',
        headline: 'Every Single Character Gets 32 Bits',
        subtitle: 'Toggle between an ASCII byte and a Rust character to see why letters and emojis take the exact same fixed slot size.',
        visual: {
          kind: 'bit-partition',
          defaultPresetId: 'char32',
          presets: [
            {
              id: 'ascii8',
              label: 'ASCII byte',
              totalBits: 8,
              chambers: [
                { id: 'ascii-low', label: 'ASCII Code', bitCount: 7, tone: 'emerald', plainRole: 'Stores basic English letters, digits, and punctuation (0 to 127).', symbolReveal: 'b\'a\' (type u8, value 97)' },
                { id: 'ascii-pad', label: 'Top Bit', bitCount: 1, tone: 'sky', plainRole: 'Always zero for plain ASCII characters.', symbolReveal: 'Single byte: 8 bits total' },
              ],
            },
            {
              id: 'char32',
              label: 'Rust char',
              totalBits: 32,
              chambers: [
                { id: 'char-lead', label: 'Reserved', bitCount: 11, tone: 'sky', plainRole: 'Top padding stays zero because Unicode only fills up to 21 active bits.', symbolReveal: 'Valid Unicode scalar range: U+0000..U+10FFFF' },
                { id: 'char-code', label: 'Scalar Code', bitCount: 21, tone: 'amber', plainRole: 'Enough room for every world alphabet, accented letter, symbol, and emoji.', symbolReveal: 'char is always 4 bytes (32 bits)' },
              ],
            },
          ],
        },
        prompt: 'Compare ASCII byte against Rust char to see how one fixed 4-byte slot holds both plain letters and emojis.',
        ahaText: 'In Rust, \'a\' and \'🦀\' occupy the exact same 4-byte char size so indexing scalar code points stays uniform.',
      },
      {
        id: 'rust-3-quote-rules',
        shortLabel: '2. Quote Gate',
        headline: 'Single Quotes Mean One Character, Double Quotes Mean Text',
        subtitle: 'Pick a literal below to see whether Rust accepts it as a character, a string slice, or rejects it outright.',
        visual: {
          kind: 'decision-flow',
          promptLabel: 'Test a character or string literal',
          cases: [
            { id: 'single-ascii', inputLabel: "'a'", ruleHeadline: 'Single quotes around exactly one Unicode scalar', outputValue: 'char (U+0061)', tone: 'emerald', plainWhy: 'Single quotes always promise one character value, never a slice of text.', formalRule: "let letter: char = 'a';" },
            { id: 'single-emoji', inputLabel: "'🦀'", ruleHeadline: 'Single quotes around one 4-byte emoji scalar', outputValue: 'char (U+1F980)', tone: 'emerald', plainWhy: 'Even though an emoji looks wide, it is a single Unicode scalar and fits cleanly in one char.', formalRule: "let crab: char = '🦀';" },
            { id: 'double-quote', inputLabel: '"a"', ruleHeadline: 'Double quotes always create a string slice', outputValue: '&str (not char)', tone: 'sky', plainWhy: 'Double quotes denote UTF-8 text of any length — even when there is only one letter inside.', formalRule: 'let text: &str = "a";' },
            { id: 'multi-char', inputLabel: "'ab'", ruleHeadline: 'More than one character inside single quotes', outputValue: 'Compile Error', tone: 'rose', plainWhy: 'A single char slot can only store one scalar code point; use double quotes for two or more.', formalRule: 'error: character literal may only contain one codepoint' },
          ],
        },
        prompt: 'Check how single quotes, double quotes, and multi-character literals behave.',
        ahaText: 'Quotes choose the type in Rust: single quotes always mean one char; double quotes always mean a text slice.',
      },
    ],
  },
  {
    moduleId: 'rust-4',
    shortLabel: 'Tuples & Unit',
    headline: 'Bundling Mixed Types Into Numbered Slots',
    subtitle: 'See how tuples group different types into one fixed package and why an empty tuple represents nothing returned.',
    stages: [
      {
        id: 'rust-4-tuple-slots',
        shortLabel: '1. Mixed Slots',
        headline: 'Packing Different Types Side by Side Inside One Tuple',
        subtitle: 'Toggle between a compact two-type tuple and a three-type tuple to see how numbered slots hold totally different widths side by side.',
        visual: {
          kind: 'bit-partition',
          defaultPresetId: 'tup-16',
          presets: [
            {
              id: 'tup-16',
              label: '(bool, u8) = 16 bits',
              totalBits: 16,
              chambers: [
                { id: 't16-flag', label: '.0 bool', bitCount: 8, tone: 'amber', plainRole: 'Slot 0 holds one full true/false byte accessed directly via pair.0.', symbolReveal: 'pair.0 -> bool (1 byte)' },
                { id: 't16-num', label: '.1 u8', bitCount: 8, tone: 'emerald', plainRole: 'Slot 1 holds a completely independent unsigned number right beside it — unpack with let (a, b) = pair;.', symbolReveal: 'pair.1 -> u8 (1 byte)' },
              ],
            },
            {
              id: 'tup-96',
              label: '(i32, char, bool) = 96 bits',
              totalBits: 96,
              chambers: [
                { id: 't96-int', label: '.0 i32', bitCount: 32, tone: 'sky', plainRole: 'First slot holds a 4-byte signed whole number accessed with .0.', symbolReveal: 'tuple.0 -> i32 (4 bytes)' },
                { id: 't96-chr', label: '.1 char', bitCount: 32, tone: 'emerald', plainRole: 'Second slot holds a full 4-byte Unicode character accessed with .1.', symbolReveal: 'tuple.1 -> char (4 bytes)' },
                { id: 't96-bool', label: '.2 bool', bitCount: 8, tone: 'amber', plainRole: 'Third slot holds a single yes/no byte accessed with .2.', symbolReveal: 'tuple.2 -> bool (1 byte)' },
                { id: 't96-pad', label: 'Align Pad', bitCount: 24, tone: 'sky', plainRole: 'Three silent padding bytes keep the bundle aligned to 4-byte boundaries in memory.', symbolReveal: 'Total size = 12 bytes (96 bits)' },
              ],
            },
          ],
        },
        prompt: 'Switch between (bool, u8) and (i32, char, bool) and tap each slot to inspect its size.',
        ahaText: 'Unlike arrays, a tuple lets every slot hold a different type — accessed with .0, .1, or destructured into named variables.',
      },
      {
        id: 'rust-4-unit-comma',
        shortLabel: '2. Comma Rule',
        headline: 'Empty Unit vs One-Item Trailing Comma',
        subtitle: 'Watch how parentheses alone group math expressions, while a comma signals a genuine tuple.',
        visual: {
          kind: 'decision-flow',
          promptLabel: 'Pick a parenthesized expression',
          cases: [
            { id: 'unit', inputLabel: '()', ruleHeadline: 'Zero items inside parentheses creates the empty unit value', outputValue: '() (unit, 0 bytes)', tone: 'sky', plainWhy: 'Functions that finish without handing back a number implicitly return this empty placeholder.', formalRule: 'fn log() -> () { }' },
            { id: 'grouped', inputLabel: '(5)', ruleHeadline: 'No comma present — treated as normal math grouping', outputValue: '5 (i32, not tuple)', tone: 'amber', plainWhy: 'Without a trailing comma, parentheses only control order of operations and unwrap straight to the inner value.', formalRule: 'let n: i32 = (5);' },
            { id: 'single-tuple', inputLabel: '(5,)', ruleHeadline: 'Trailing comma forces Rust to build a 1-element tuple', outputValue: '(5,) ((i32,))', tone: 'emerald', plainWhy: 'Adding that one comma tells the parser you want a bundle box containing one slot accessible at .0.', formalRule: 'let one: (i32,) = (5,);' },
          ],
        },
        prompt: 'Compare (), (5), and (5,) to spot when parentheses make a tuple.',
        ahaText: 'A trailing comma is the signal that turns a single value in parentheses into a real 1-item tuple.',
      },
    ],
  },
  {
    moduleId: 'rust-5',
    shortLabel: 'Fixed Arrays',
    headline: 'Uniform Slots Packed Side by Side in Memory',
    subtitle: 'See how arrays keep every element identical in type and length, and how Rust blocks bad index reads.',
    stages: [
      {
        id: 'rust-5-contiguous',
        shortLabel: '1. Packed Slots',
        headline: 'Every Element Shares the Exact Same Box Size',
        subtitle: 'Unlike tuples, every slot in a fixed array holds the same type laid out right next to each other with zero gaps.',
        visual: {
          kind: 'bit-partition',
          defaultPresetId: 'arr4',
          presets: [
            { id: 'arr4', label: '[i32; 4] slots', totalBits: 16, chambers: [
              { id: 'el0', label: '[0]', bitCount: 4, tone: 'sky', plainRole: 'First slot sits at index 0, never index 1.', symbolReveal: 'arr[0] (offset 0)' },
              { id: 'el1', label: '[1]', bitCount: 4, tone: 'emerald', plainRole: 'Second slot sits immediately after slot 0.', symbolReveal: 'arr[1] (offset 1 slot)' },
              { id: 'el2', label: '[2]', bitCount: 4, tone: 'amber', plainRole: 'Third slot sits immediately after slot 1.', symbolReveal: 'arr[2] (offset 2 slots)' },
              { id: 'el3', label: '[3]', bitCount: 4, tone: 'sky', plainRole: 'Fourth and final slot sits at index 3 (length minus one).', symbolReveal: 'arr[3] (last valid index)' },
            ] },
          ],
        },
        prompt: 'Tap slots [0] through [3] to verify why a 4-item array stops at index 3.',
        ahaText: 'Zero-based indexing measures how many slots to step forward from the start, so length N always ends at index N − 1.',
      },
      {
        id: 'rust-5-bounds-init',
        shortLabel: '2. Bounds Gate',
        headline: 'Safe Indexing vs Out-of-Bounds Stop',
        subtitle: 'Check valid lookups, repeat initialization, and what happens when code asks for a slot that does not exist.',
        visual: {
          kind: 'decision-flow',
          promptLabel: 'Try an array operation on length 4',
          cases: [
            { id: 'repeat-init', inputLabel: '[0; 4]', ruleHeadline: 'Fill 4 identical slots with the starting value 0', outputValue: '[0, 0, 0, 0]', tone: 'sky', plainWhy: 'Repeat syntax builds fixed arrays cleanly without typing the same starting value over and over.', formalRule: 'let zeros: [i32; 4] = [0; 4];' },
            { id: 'valid-idx', inputLabel: 'arr[3]', ruleHeadline: 'Index 3 is strictly less than length 4', outputValue: 'Returns 4th item', tone: 'emerald', plainWhy: 'Because 3 sits inside 0..=3, Rust reads the exact slot directly with zero guesswork.', formalRule: '0 <= idx && idx < arr.len()' },
            { id: 'oob-idx', inputLabel: 'arr[4]', ruleHeadline: 'Index 4 walks past the final slot of a 4-item array', outputValue: 'Blocked / Panic', tone: 'rose', plainWhy: 'Instead of reading garbage neighbor memory, Rust stops immediately at compile time or panics safely at runtime.', formalRule: 'index out of bounds: len is 4 but index is 4' },
          ],
        },
        prompt: 'Compare repeat init, valid index 3, and out-of-bounds index 4.',
        ahaText: 'Rust never silently reads past the end of an array — the last valid index of length N is always N − 1.',
      },
    ],
  },
  {
    moduleId: 'rust-6',
    shortLabel: 'Type Casts',
    headline: 'What Happens When Values Change Box Width',
    subtitle: 'Rust never converts number types automatically. Watch widening, truncation, and sign reinterpretation explicitly.',
    stages: [
      {
        id: 'rust-6-cast-rules',
        shortLabel: '1. Cast Outcomes',
        headline: 'Widening, Chopping, and Wrapping With as',
        subtitle: 'Pick a cast below to watch whether Rust preserves the value, chops off upper bits, or reinterprets the sign bit.',
        visual: {
          kind: 'decision-flow',
          promptLabel: 'Choose an explicit cast',
          cases: [
            { id: 'widen', inputLabel: '42u8 as u16', ruleHeadline: 'Moving into a wider box adds harmless leading zeros', outputValue: '42u16 (exact)', tone: 'emerald', plainWhy: 'Every small number fits completely inside a larger container of the same sign family.', formalRule: 'Widening cast: lossless' },
            { id: 'narrow', inputLabel: '300u16 as u8', ruleHeadline: 'Shrinking keeps only the bottom 8 bits and drops the rest', outputValue: '44u8 (wrapped)', tone: 'amber', plainWhy: '300 minus 256 leaves 44 because the bit above the 8-bit wall gets sliced off cleanly.', formalRule: '300 % 256 = 44 (low-byte truncation)' },
            { id: 'sign-wrap', inputLabel: '(-1i8) as u8', ruleHeadline: 'Raw 1111_1111 pattern stays identical, sign label removed', outputValue: '255u8 (reinterpreted)', tone: 'sky', plainWhy: 'The physical switches do not move at all — only the rule for reading the leftmost switch changes.', formalRule: 'Same 8 bits (0xFF), unsigned reading = 255' },
          ],
        },
        prompt: 'Compare widening, narrowing truncation, and negative-to-unsigned reinterpretation.',
        ahaText: 'Explicit as casts never fail at runtime; when narrowing, Rust simply keeps the bottom bits that still fit.',
      },
      {
        id: 'rust-6-bit-drop',
        shortLabel: '2. Dropped Bits',
        headline: 'Watching the Top Byte Fall Off a Narrowing Cast',
        subtitle: 'Compare the full 16-bit source box against the 8-bit slice kept after casting down to one byte.',
        visual: {
          kind: 'bit-partition',
          defaultPresetId: 'u16-to-u8',
          presets: [
            { id: 'u16-to-u8', label: 'u16 → u8 slice', totalBits: 16, chambers: [
              { id: 'dropped', label: 'Dropped Top Byte', bitCount: 8, tone: 'amber', plainRole: 'Everything above the 8-bit wall is discarded silently when narrowing.', symbolReveal: 'Bits 15..8 thrown away (for 300, this holds 1)' },
              { id: 'kept', label: 'Kept Low Byte', bitCount: 8, tone: 'emerald', plainRole: 'Only these lower 8 switches survive inside the new smaller box.', symbolReveal: 'Bits 7..0 preserved (for 300, this holds 44)' },
            ] },
          ],
        },
        prompt: 'Tap Dropped Top Byte and Kept Low Byte to see why 300 turns into 44.',
        ahaText: 'Casting a wider integer into a smaller one works like a cookie cutter — only the lowest target bits remain.',
      },
    ],
  },
  {
    moduleId: 'rust-7',
    shortLabel: 'Comparisons',
    headline: 'Asking True-or-False Questions Between Values',
    subtitle: 'Comparisons always require matching types on both sides and return one boolean flag instead of chaining.',
    stages: [
      {
        id: 'rust-7-cmp-gate',
        shortLabel: '1. Matching Rule',
        headline: 'Same Type In, One Boolean Out',
        subtitle: 'Try comparing matching numbers, mismatched types, and chained inequalities to see what Rust accepts.',
        visual: {
          kind: 'decision-flow',
          promptLabel: 'Test a comparison expression',
          cases: [
            { id: 'same-type', inputLabel: '5i32 < 10i32', ruleHeadline: 'Both sides share the exact same numeric type', outputValue: 'true (bool)', tone: 'emerald', plainWhy: 'Once types match, operators like ==, !=, <, <=, >, and >= cleanly emit a yes-or-no flag.', formalRule: 'a < b -> bool' },
            { id: 'mismatch', inputLabel: '5i32 == 5.0f64', ruleHeadline: 'Integer and float boxes cannot be compared directly', outputValue: 'Compile Error', tone: 'rose', plainWhy: 'Rust refuses to guess which side to convert; cast explicitly first so intent stays unmistakable.', formalRule: 'error[E0308]: mismatched types' },
            { id: 'chained', inputLabel: '1 < 2 < 3', ruleHeadline: 'Left side (1 < 2) produces bool, then tries bool < 3', outputValue: 'Compile Error', tone: 'amber', plainWhy: 'Instead of chaining three values, join two separate comparisons with the logical AND operator.', formalRule: 'Write (1 < 2) && (2 < 3) instead' },
          ],
        },
        prompt: 'Compare the valid check against the type mismatch and chained comparison errors.',
        ahaText: 'Every comparison turns two matching values into a bool — which is why 1 < 2 < 3 fails trying to compare true < 3.',
      },
      {
        id: 'rust-7-number-line',
        shortLabel: '2. Order Line',
        headline: 'Checking Position Along an Ordered Track',
        subtitle: 'Slide the marker across the track to see how every comparison tests whether a value sits left of, at, or right of a boundary.',
        visual: {
          kind: 'zone-number-line',
          defaultPresetId: 'order',
          showBiasShift: false,
          zoneCopy: {
            leftChip: 'Below Target',
            midChip: 'Inside Window',
            rightChip: 'At/Above Ceiling',
            leftTitle: 'Below Target: Strictly Less Than Lower Bound',
            leftDetail: 'Any value at the left edge sits below the allowed window, so x < low is true and a range check like (low..high).contains(&x) returns false.',
            midTitle: 'Inside Window: Strictly Between Both Bounds',
            midDetail: 'Because Rust cannot chain 0 < x < 255, combine two separate checks with && so both left and right comparisons return true together.',
            rightTitle: 'At/Above Ceiling: Meets or Passes Upper Limit',
            rightDetail: 'At the right edge, strict < turns false while inclusive <= stays true — matching half-open ranges (0..255) versus inclusive ranges (0..=255).',
            hideLeadingBitPill: true,
          },
          presets: [
            { id: 'order', label: 'Ordered byte scale', bitWidth: 8, maxCode: 255, bias: 128, defaultCode: 128, normalRangeLabel: '1..254 strictly inside' },
          ],
        },
        prompt: 'Slide to 0, Middle (128), and Max (255) to visualize strictly less-than vs equal boundaries.',
        ahaText: 'To check if a number sits between two bounds, test each boundary separately and combine both yes-or-no results.',
      },
    ],
  },
];
