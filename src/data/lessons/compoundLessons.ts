import type { LessonSpec } from '../../types/workbench.ts';

export const COMPOUND_LESSONS: LessonSpec[] = [
  {
    id: 4,
    slug: 'rust-tuples',
    contentRevision: 1,
    track: 'rust-core',
    shortLabel: 'Tuples',
    title: 'Tuple Types & Unit Type',
    primarySkill: 'tuple-shape-unit',
    secondarySkills: ['mutability-shadowing'],
    sections: ['§10.1.6'],
    summary:
      'Group a fixed number of values of DIFFERENT types into one bundle—like pairing a score (u16), a letter grade (char), and a pass flag (bool) together.',
    everydayAnalogy:
      'Unlike single-value **scalar types** (`bool`, numbers, `char` from Lessons 1–3), a tuple groups multiple values into one bundle—this is called a **compound type**. Think of it like a bento lunchbox with fixed compartments: slot 0 holds a number, slot 1 a character, slot 2 a boolean.',
    syntaxBreakdownTitle: 'Decode Tuple Syntax',
    syntaxBreakdown: [
      {
        code: '(u16, char, bool)',
        label: 'Tuple Type',
        meaning:
          'Parentheses listing each slot\'s type in order. Slots can have completely different types (heterogeneous).',
      },
      {
        code: 'record.0  ·  record.1',
        label: 'Dot Indexing (Starts at 0)',
        meaning:
          'Reads a single slot by its position number. Counting positions starting from `0` instead of `1` (`.0` is first, `.1` is second) is called **zero-based indexing**.',
      },
      {
        code: 'let (id, grade, ok) = record;',
        label: 'Destructuring (Unpacking)',
        meaning:
          'Unpacking a tuple\'s slots into separate named variables in one `let` line is called **tuple destructuring**.',
      },
      {
        code: '()',
        label: 'Unit Type (Empty Tuple)',
        meaning:
          'A tuple with 0 elements. It holds no data (0 bytes) and is Rust\'s way of saying "nothing to return".',
      },
      {
        code: '(42,)',
        label: '1-Element Tuple Comma',
        meaning:
          'A single-item tuple MUST have a trailing comma so Rust knows you mean a 1-slot tuple and not just parentheses around 42.',
      },
    ],
    howToCode: [
      'Bundle mixed values in parentheses: let student: (u16, char, bool) = (101, \'A\', true);.',
      'Read individual slots with student.0, student.1, student.2—or unpack all of them with let (id, grade, passed) = student;.',
      'Mark the tuple let mut if you want to update a field like student.1 = \'B\';.',
    ],
    compilerMentalModel:
      'A tuple\'s length and every slot\'s type are locked at compile time. Trying to access .3 on a 3-item tuple fails to compile immediately, and you cannot pick a tuple slot using a variable.',
    glossaryTerms: [
      {
        term: 'Heterogeneous',
        plainEnglish:
          'Allowed to hold different types mixed together—for example, a tuple (u8, bool, char) mixes a number, a boolean, and a character.',
      },
      {
        term: 'Arity (Fixed Length)',
        plainEnglish:
          'The exact number of slots in a tuple. A 2-tuple (pair) always has 2 slots; a 3-tuple always has 3.',
      },
      {
        term: 'Destructuring',
        plainEnglish:
          'Breaking a grouped value apart into individual variables in a single let statement.',
        example: 'let (x, y) = (10, 20);',
      },
      {
        term: 'Unit Type ()',
        plainEnglish:
          'The empty 0-element tuple. It has only one value—also written ()—and takes 0 bytes of memory.',
        example: 'let empty: () = ();',
      },
    ],
    referenceNotes: [
      '§10.1.6: Tuple types are a family of structural types for heterogeneous lists of other types.',
      '§10.1.6: A tuple type has a fixed arity (number of fields) known at compile time.',
      '§10.1.6: The 0-tuple () is called the unit type; it has exactly one value, also written (), and occupies 0 bytes.',
      '§10.1.6: A 1-tuple requires a trailing comma in both type and value syntax: let single: (i32,) = (7,);.',
      '§10.1.6: Tuple fields are accessed by constant integer indices (.0, .1, ...)—not by runtime variables.',
    ],
    specTableHeading: '§10.1.6 Tuple Specification',
    specTable: [
      { item: '()', specDetail: 'Unit type (0-tuple)', rangeOrRule: 'Size 0 bytes · single value ()' },
      { item: '(T,)', specDetail: '1-element tuple', rangeOrRule: 'Trailing comma mandatory to distinguish from (T)' },
      { item: '(T1, T2, ...)', specDetail: 'Heterogeneous tuple', rangeOrRule: 'Mixed types allowed · fixed length at compile time' },
      { item: 't.0 / let (a, b) = t;', specDetail: 'Field access & destructuring', rangeOrRule: 'Zero-based compile-time field index' },
    ],
    starterCode: `fn main() {
    // Bundle 3 different types into one tuple
    let reading: (u16, f32, bool) = (1024, 21.5, true);

    // Read by dot-index (starts at 0)
    println!("first slot (.0) = {:?}", reading.0);

    // Unpack (destructure) all 3 slots into named variables
    let (sensor_id, temp_c, is_valid) = reading;
    println!("id = {:?}, temp = {:?}, valid = {:?}", sensor_id, temp_c, is_valid);

    // Special tuples: 0-tuple (unit) and 1-tuple (trailing comma!)
    let unit_val: () = ();
    let single: (char,) = ('Z',);
    println!("unit = {:?}, single = {:?}", unit_val, single.0);
}`,
    miniTasks: [
      {
        id: 'l4-t1',
        slug: 'tuple-destructure',
        stepNumber: 1,
        level: 'Warm-up',
        title: 'Inspect & Destructure a Tuple',
        goal: 'Run this snippet to see dot-indexing (.0, .1) and destructuring in action. Then print the third slot (status.2) as well.',
        hint: 'Add status.2 to the println! or destructure all three fields: let (code, tag, ok) = status;.',
        expectedCue: 'Prints slot 0 = 200 and unpacked values',
        starterCode: `fn main() {
    let status: (u16, char, bool) = (200, 'K', true);
    println!("slot 0 = {:?}", status.0);

    let (code, tag, ok) = status;
    println!("code = {:?}, tag = {:?}, ok = {:?}", code, tag, ok);
}`,
      },
      {
        id: 'l4-t2',
        slug: 'tuple-mutate-field',
        stepNumber: 2,
        level: 'Hands-on',
        title: 'Mutate a Tuple Field',
        goal: 'Make coordinate mutable with let mut, uncomment the line that updates coordinate.1 to -12, and verify the new x and y values print.',
        hint: 'Change "let coordinate:" to "let mut coordinate:" and remove // before "coordinate.1 = -12;".',
        expectedCue: 'Prints x = 10, y = -12',
        starterCode: `fn main() {
    let coordinate: (i32, i32) = (10, 25);

    // Uncomment after adding "mut" above:
    // coordinate.1 = -12;
    let (x, y) = coordinate;
    println!("x = {:?}, y = {:?}", x, y);
}`,
      },
      {
        id: 'l4-t3',
        slug: 'tuple-single-comma',
        stepNumber: 3,
        level: 'Fix the Error',
        title: 'Fix the Missing 1-Tuple Trailing Comma',
        goal: 'Run this code to see rustc reject (99) as an i32 instead of a 1-tuple (i32,). Add the required trailing comma so wrapped is a real 1-element tuple.',
        hint: 'Change "(99)" to "(99,)".',
        expectedCue: 'First fails with E0308 mismatched types; after fix prints wrapped.0 = 99',
        starterCode: `fn main() {
    // Missing trailing comma makes (99) a plain number instead of a 1-tuple
    let wrapped: (i32,) = (99);
    println!("wrapped.0 = {:?}", wrapped.0);
}`,
      },
    ],
    coachNote:
      'Explain tuples with everyday grouping analogies, then cover 0-tuple unit (), mandatory trailing comma on 1-tuples (x,), zero-based dot indexing (.0), and destructuring.',
    crossLessonKeywords: /\b(tuple|unit|\(\)|trailing comma|destructure|\.\d)\b/,
    topicCheck: {
      match: (stripped) =>
        /(?<![a-zA-Z0-9_!])\(\s*[^()\s][^()]*,\s*[^()]*\)|\.\d+\b|:\s*\(\s*\)/.test(stripped),
      mismatchReason:
        'Lesson 4 bug drills must include a tuple literal, tuple type/destructuring, .0/.1 indexing, or unit ().',
    },
  },
  {
    id: 5,
    slug: 'rust-arrays',
    contentRevision: 1,
    track: 'rust-core',
    shortLabel: 'Arrays',
    title: 'Fixed-Size Array Types',
    primarySkill: 'array-types-bounds',
    sections: ['§10.1.7'],
    summary:
      'Store a fixed number of values that ALL share the exact same type in a row. Both the element type T and the exact count N are baked into the array\'s type [T; N].',
    everydayAnalogy:
      'Think of an array like a row of identical numbered lockers: every locker holds the same kind of item (e.g., all i16 temperatures), numbered starting at 0, and you cannot bolt on extra lockers later.',
    syntaxBreakdownTitle: 'Decode Array Syntax',
    syntaxBreakdown: [
      {
        code: '[i16; 4]',
        label: 'Array Type [Type; Length]',
        meaning:
          'Square brackets with the element type, a semicolon, and the fixed count. [i16; 4] means "exactly four i16 integers".',
      },
      {
        code: '[18, 21, 19, 23]',
        label: 'Array Literal',
        meaning:
          'Lists every element inside square brackets, separated by commas. Every element must have the exact same type.',
      },
      {
        code: '[0; 4]',
        label: 'Repeat Shorthand',
        meaning:
          'Fills all 4 slots with the same starting value 0—identical to writing [0, 0, 0, 0].',
      },
      {
        code: 'readings[0]',
        label: 'Bracket Indexing (usize)',
        meaning:
          'Picks one slot by position using **zero-based indexing** (`0` is first, `3` is fourth in a 4-item array). Any variable used inside `[...]` must have type `usize`.',
      },
    ],
    howToCode: [
      'Write the array type as [ElementType; Count], like let scores: [u8; 3] = [90, 85, 100];.',
      'Use repeat syntax [value; Count] when you want every slot to start with the same value, like [false; 3].',
      'Read or update items with arr[0], arr[1], etc. (add let mut if you want to modify elements).',
    ],
    compilerMentalModel:
      'In Rust, the length is part of the type: `[i32; 3]` and `[i32; 4]` are incompatible types! Verifying that every index stays inside `0..length` is called **bounds checking**: a constant out-of-bounds index like `arr[4]` fails at compile time, while a bad runtime index triggers a safe **panic** (immediately halting instead of reading corrupt memory).',
    glossaryTerms: [
      {
        term: 'Homogeneous',
        plainEnglish:
          'Every item in the collection must be the EXACT same type—unlike tuples, an array cannot mix u8 and bool.',
      },
      {
        term: 'Contiguous Memory',
        plainEnglish:
          'All elements sit right next to each other in memory with no gaps, making array indexing very fast.',
      },
      {
        term: 'Zero-Based Indexing',
        plainEnglish:
          'Counting positions starting from 0 instead of 1. In a 3-item array, valid indices are 0, 1, and 2 (index 3 is out of bounds!).',
      },
      {
        term: 'Bounds Check & Panic',
        plainEnglish:
          'Rust verifies every array index is inside 0..length. If an index is invalid at runtime, the program immediately stops with a safe "panic" error instead of reading corrupt memory.',
      },
    ],
    referenceNotes: [
      '§10.1.7: An array type [T; N] is a fixed-size sequence of N elements of type T.',
      '§10.1.7: The length N must be a compile-time constant expression of type usize.',
      '§10.1.7: All elements are stored contiguously in memory; total size is N × (size of one T) — e.g., [i16; 4] takes 4 × 2 = 8 bytes.',
      '§10.1.7: Every element in an array must share the exact same type T (homogeneous, unlike tuples).',
      '§10.1.7: Bounds checking — constant out-of-bounds indexing is denied by rustc at compile time; dynamic out-of-bounds indexing panics at runtime.',
    ],
    specTableHeading: '§10.1.7 Array Specification',
    specTable: [
      { item: '[T; N]', specDetail: 'Homogeneous fixed array', rangeOrRule: 'N is part of the type (compile-time usize)' },
      { item: '[val; N]', specDetail: 'Repeat expression', rangeOrRule: 'Initializes all N slots with val' },
      { item: 'arr[idx]', specDetail: 'Zero-based indexing', rangeOrRule: 'idx must be usize (0..N)' },
      { item: 'Out-of-bounds', specDetail: 'Memory-safe check', rangeOrRule: 'Const idx: compile error · runtime idx: panic' },
    ],
    starterCode: `fn main() {
    // 4 identical i16 numbers stored side by side
    let readings: [i16; 4] = [18, 21, 19, 23];

    // Repeat syntax: 3 booleans all starting as false
    let mut flags: [bool; 3] = [false; 3];
    flags[1] = true; // Update the middle slot (index 1)

    let last_idx: usize = 3; // Index variables must be usize
    println!("first = {:?}, last = {:?}", readings[0], readings[last_idx]);
    println!("flags = {:?}", flags);
}`,
    miniTasks: [
      {
        id: 'l5-t1',
        slug: 'array-index-last',
        stepNumber: 1,
        level: 'Warm-up',
        title: 'Create & Index Your First Array',
        goal: 'Run this snippet to print the entire array and its first item (index 0). Then change index 0 to index 2 to print the last score (100).',
        hint: 'Remember zero-based indexing: 90 is at [0], 85 is at [1], and 100 is at [2].',
        expectedCue: 'Prints [90, 85, 100] and picked = 90 (then 100)',
        starterCode: `fn main() {
    let scores: [u8; 3] = [90, 85, 100];
    let picked: u8 = scores[0];

    println!("all scores = {:?}", scores);
    println!("picked = {:?}", picked);
}`,
      },
      {
        id: 'l5-t2',
        slug: 'array-length-type',
        stepNumber: 2,
        level: 'Hands-on',
        title: 'Fix an Array Length Mismatch',
        goal: 'In Rust, [i32; 3] and [i32; 4] are different types! Run this code to see rustc catch the mismatch, then fix the type annotation to [i32; 4].',
        hint: 'Change "[i32; 3]" to "[i32; 4]" so it matches the 4-element repeat expression [7; 4].',
        expectedCue: 'Prints grid = [7, 7, 42, 7]',
        starterCode: `fn main() {
    // Type says 3 items, but [7; 4] creates 4 items!
    let mut grid: [i32; 3] = [7; 4];
    grid[2] = 42;
    println!("grid = {:?}", grid);
}`,
      },
      {
        id: 'l5-t3',
        slug: 'array-bounds-fix',
        stepNumber: 3,
        level: 'Fix the Error',
        title: 'Trigger & Fix a Compile-Time Bounds Error',
        goal: 'Run this code to see rustc catch channels[4] at compile time on a 3-item array (§10.1.7). Fix the index to a valid position (0, 1, or 2) so it compiles.',
        hint: 'For [u8; 3], only indices 0, 1, and 2 exist. Try channels[2].',
        expectedCue: 'First fails with index out of bounds at compile time; after fix prints picked = 30',
        starterCode: `fn main() {
    let channels: [u8; 3] = [10, 20, 30];

    // Index 4 does not exist in a 3-item array -> compile-time error!
    let picked: u8 = channels[4];
    println!("picked = {:?}", picked);
}`,
      },
    ],
    coachNote:
      'Explain homogeneous [T; N] arrays, zero-based usize indexing, repeat syntax [val; N], and compile-time vs runtime out-of-bounds checks.',
    crossLessonKeywords: /\b(array|fixed-size|bounds|index|homogeneous|\[.*;.*\])\b/,
    topicCheck: {
      match: (stripped) =>
        /\[[^[\]]+;\s*\d+\]|\[[^[\]]*,[^[\]]*\]|\b[a-zA-Z_][a-zA-Z0-9_]*\s*\[\s*[^[\]]+\]/.test(
          stripped
        ),
      mismatchReason:
        'Lesson 5 bug drills must include a fixed-size array [T; N], array literal, repeat syntax, or array indexing.',
    },
  },
];
