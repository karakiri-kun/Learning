import type { MathProblem } from '../../types/course.ts';

export interface RustInteractiveLabSpec {
  readonly lessonId: number;
  readonly badge: string;
  readonly problem: MathProblem;
}

/**
 * Phase 3 Rust Design & Flowchart Labs (Lessons 6, 8, and 10)
 * Reuses the exact same 0ms deterministic Design & Flowchart engines as the 5 math courses.
 */
export const RUST_L6_AS_CAST_FLOWCHART: RustInteractiveLabSpec = {
  lessonId: 6,
  badge: 'Lesson 6 · Flowchart',
  problem: {
    id: 'rust-l6-as-cast-flowchart',
    moduleId: 'rust-l6',
    stepNumber: 1,
    title: 'Rust `as`-Cast Legality & Behavior Flowchart',
    category: 'case-study',
    caseStudyTitle: 'Compile-Time Cast Safety vs. Runtime Wrapping/Saturation',
    prompt:
      'Wire the Rust `as`-cast decision flowchart to classify any `(src as dst)` cast into: Compile Error (E0604/E0605), Saturating (float → int), Lossless Widening, or Truncating/Wrapping.',
    givenBullets: [
      'Casting to `char` is ONLY legal from `u8` (`u16 as char` is Compile Error E0604)',
      'Rust 1.45+ `f32/f64 as integer` casts saturate to `MIN`/`MAX` (never UB)',
      'Integer-to-integer casts widen losslessly if `dst_bits >= src_bits` (same sign), else truncate/wrap',
    ],
    formulaHint: 'Check illegal `non-u8 as char` first, then `float → int` saturation, then widening vs truncation.',
    inputLabel: 'Wire the Rust `as`-cast decision tree',
    inputPlaceholder: 'Use the Decision Flowchart Builder',
    answerSpec: {
      kind: 'flowchart',
      mode: 'decision',
      initialNodeId: 'to_char',
      nodes: [
        { id: 'to_char', label: 'non-u8 → char?', shape: 'decision', x: 110, y: 65, predicateKey: 'illegalChar' },
        { id: 'float_int', label: 'float → int?', shape: 'decision', x: 265, y: 130, predicateKey: 'floatToInt' },
        { id: 'widens', label: 'dst ≥ src bits?', shape: 'decision', x: 415, y: 130, predicateKey: 'widens' },
        { id: 'err', label: 'Compile Err', shape: 'terminal', x: 110, y: 225, output: 'Compile Error' },
        { id: 'sat', label: 'Saturating', shape: 'terminal', x: 245, y: 225, output: 'Saturating' },
        { id: 'lossless', label: 'Lossless', shape: 'terminal', x: 370, y: 225, output: 'Lossless' },
        { id: 'trunc', label: 'Truncating', shape: 'terminal', x: 480, y: 225, output: 'Truncating' },
      ],
      slots: [
        { id: 'tc-y', from: 'to_char', conditionLabel: 'Yes', matchInput: 'yes', defaultTarget: 'trunc', allowedTargets: ['err', 'sat', 'lossless', 'trunc'] },
        { id: 'tc-n', from: 'to_char', conditionLabel: 'No', matchInput: 'no', defaultTarget: 'float_int', locked: true },
        { id: 'fi-y', from: 'float_int', conditionLabel: 'Yes', matchInput: 'yes', defaultTarget: 'trunc', allowedTargets: ['err', 'sat', 'lossless', 'trunc'] },
        { id: 'fi-n', from: 'float_int', conditionLabel: 'No', matchInput: 'no', defaultTarget: 'widens', locked: true },
        { id: 'wd-y', from: 'widens', conditionLabel: 'Yes', matchInput: 'yes', defaultTarget: 'trunc', allowedTargets: ['lossless', 'trunc', 'sat'] },
        { id: 'wd-n', from: 'widens', conditionLabel: 'No', matchInput: 'no', defaultTarget: 'lossless', allowedTargets: ['lossless', 'trunc', 'err'] },
      ],
      testCases: [
        {
          id: 'u16-char',
          label: '`65_u16 as char` → Compile Error (E0604)',
          predicates: { illegalChar: 'yes', floatToInt: 'no', widens: 'yes' },
          expectedTerminal: 'Compile Error',
          hint: 'Only `u8 as char` is valid in Rust; `u16 as char` fails with E0604.',
        },
        {
          id: 'f32-u8',
          label: '`300.0_f32 as u8` → Saturating (clamps to 255)',
          predicates: { illegalChar: 'no', floatToInt: 'yes', widens: 'no' },
          expectedTerminal: 'Saturating',
          hint: 'Float-to-int `as` casts saturate cleanly to the target bounds (0..=255 for u8).',
        },
        {
          id: 'u8-u32',
          label: '`200_u8 as u32` → Lossless widening',
          predicates: { illegalChar: 'no', floatToInt: 'no', widens: 'yes' },
          expectedTerminal: 'Lossless',
          hint: 'Widening u8 into u32 preserves every bit losslessly.',
        },
        {
          id: 'i32-u8',
          label: '`300_i32 as u8` → Truncating / wrapping (44)',
          predicates: { illegalChar: 'no', floatToInt: 'no', widens: 'no' },
          expectedTerminal: 'Truncating',
          hint: 'Narrowing integer casts keep only the lowest 8 bits (300 mod 256 = 44).',
        },
      ],
      canonicalSolution: {
        edges: {
          'tc-y': 'err',
          'tc-n': 'float_int',
          'fi-y': 'sat',
          'fi-n': 'widens',
          'wd-y': 'lossless',
          'wd-n': 'trunc',
        },
      },
      canonicalFlawedAttempt: {
        edges: {
          'tc-y': 'trunc',
          'tc-n': 'float_int',
          'fi-y': 'trunc',
          'fi-n': 'widens',
          'wd-y': 'trunc',
          'wd-n': 'lossless',
        },
      },
      canonicalDisplay: 'non-u8→char: Compile Error; float→int: Saturating; dst≥src: Lossless; else Truncating',
    },
    derivationSteps: [
      'Rust forbids casting any integer wider than `u8` directly to `char` (E0604).',
      'Float-to-integer `as` casts saturate cleanly instead of wrapping.',
      'Integer casts widen losslessly or truncate low bits when narrowing.',
    ],
    takeaway: 'Memorizing this 3-diamond flowchart prevents silent truncation bugs and E0604 compiler errors.',
  },
};

export const RUST_L8_SHORT_CIRCUIT_FLOWCHART: RustInteractiveLabSpec = {
  lessonId: 8,
  badge: 'Lesson 8 · Flowchart',
  problem: {
    id: 'rust-l8-short-circuit-flowchart',
    moduleId: 'rust-l8',
    stepNumber: 2,
    title: 'Short-Circuit Boolean Launch-Gate Flowchart',
    category: 'case-study',
    caseStudyTitle: 'Short-Circuit Evaluation of `armed && (fuel_ok || override)`',
    prompt:
      'Wire the short-circuit evaluation flowchart for `armed && (fuel_ok || override)`. When `armed` is false, the right-hand side is skipped immediately (ABORT_SKIP); when `armed` and `fuel_ok` are both true, `override` is skipped (LAUNCH_SKIP).',
    givenBullets: [
      '`&&` short-circuits immediately when its left operand is `false`',
      '`||` short-circuits immediately when its left operand is `true`',
      'Only when `armed == true` AND `fuel_ok == false` does Rust evaluate `override`',
    ],
    formulaHint: '`false && rhs` skips `rhs`; `true || rhs` skips `rhs`.',
    inputLabel: 'Wire the short-circuit boolean evaluation tree',
    inputPlaceholder: 'Use the Decision Flowchart Builder',
    answerSpec: {
      kind: 'flowchart',
      mode: 'decision',
      initialNodeId: 'armed',
      nodes: [
        { id: 'armed', label: 'armed?', shape: 'decision', x: 110, y: 65, predicateKey: 'armed' },
        { id: 'fuel', label: 'fuel_ok?', shape: 'decision', x: 265, y: 125, predicateKey: 'fuelOk' },
        { id: 'ovr', label: 'override?', shape: 'decision', x: 415, y: 125, predicateKey: 'override' },
        { id: 'abort_skip', label: 'ABORT (skip)', shape: 'terminal', x: 110, y: 225, output: 'ABORT_SKIP' },
        { id: 'launch_skip', label: 'LAUNCH (skip)', shape: 'terminal', x: 245, y: 225, output: 'LAUNCH_SKIP' },
        { id: 'launch_ovr', label: 'LAUNCH (ovr)', shape: 'terminal', x: 375, y: 225, output: 'LAUNCH_OVR' },
        { id: 'abort_all', label: 'ABORT (all)', shape: 'terminal', x: 485, y: 225, output: 'ABORT_ALL' },
      ],
      slots: [
        { id: 'arm-y', from: 'armed', conditionLabel: 'true', matchInput: 'yes', defaultTarget: 'fuel', locked: true },
        { id: 'arm-n', from: 'armed', conditionLabel: 'false', matchInput: 'no', defaultTarget: 'abort_all', allowedTargets: ['abort_skip', 'abort_all', 'launch_skip'] },
        { id: 'fl-y', from: 'fuel', conditionLabel: 'true', matchInput: 'yes', defaultTarget: 'launch_ovr', allowedTargets: ['launch_skip', 'launch_ovr', 'abort_skip'] },
        { id: 'fl-n', from: 'fuel', conditionLabel: 'false', matchInput: 'no', defaultTarget: 'ovr', locked: true },
        { id: 'ov-y', from: 'ovr', conditionLabel: 'true', matchInput: 'yes', defaultTarget: 'abort_all', allowedTargets: ['launch_ovr', 'abort_all', 'launch_skip'] },
        { id: 'ov-n', from: 'ovr', conditionLabel: 'false', matchInput: 'no', defaultTarget: 'launch_ovr', allowedTargets: ['launch_ovr', 'abort_all', 'abort_skip'] },
      ],
      testCases: [
        {
          id: 'sc-and',
          label: 'armed=false short-circuits `&&` without evaluating fuel_ok or override',
          predicates: { armed: 'no', fuelOk: 'yes', override: 'yes' },
          expectedTerminal: 'ABORT_SKIP',
          hint: 'When `armed` is false, `&&` short-circuits immediately to ABORT (skip).',
        },
        {
          id: 'sc-or',
          label: 'armed=true, fuel_ok=true short-circuits `||` without evaluating override',
          predicates: { armed: 'yes', fuelOk: 'yes', override: 'no' },
          expectedTerminal: 'LAUNCH_SKIP',
          hint: 'When `fuel_ok` is true inside `(fuel_ok || override)`, Rust skips `override` and launches.',
        },
        {
          id: 'eval-ovr-true',
          label: 'armed=true, fuel_ok=false, override=true launches via override',
          predicates: { armed: 'yes', fuelOk: 'no', override: 'yes' },
          expectedTerminal: 'LAUNCH_OVR',
          hint: 'Only when `fuel_ok` is false does Rust check `override`; `true` leads to LAUNCH (ovr).',
        },
        {
          id: 'eval-ovr-false',
          label: 'armed=true, fuel_ok=false, override=false aborts after full check',
          predicates: { armed: 'yes', fuelOk: 'no', override: 'no' },
          expectedTerminal: 'ABORT_ALL',
          hint: 'When both `fuel_ok` and `override` are false, the launch gate returns false (ABORT all).',
        },
      ],
      canonicalSolution: {
        edges: {
          'arm-y': 'fuel',
          'arm-n': 'abort_skip',
          'fl-y': 'launch_skip',
          'fl-n': 'ovr',
          'ov-y': 'launch_ovr',
          'ov-n': 'abort_all',
        },
      },
      canonicalFlawedAttempt: {
        edges: {
          'arm-y': 'fuel',
          'arm-n': 'abort_all',
          'fl-y': 'launch_ovr',
          'fl-n': 'ovr',
          'ov-y': 'abort_all',
          'ov-n': 'launch_ovr',
        },
      },
      canonicalDisplay: 'armed=false → ABORT_SKIP; fuel_ok=true → LAUNCH_SKIP; override=true → LAUNCH_OVR; else ABORT_ALL',
    },
    derivationSteps: [
      '`armed == false` short-circuits `&&`, skipping the entire right-hand parenthesis.',
      '`armed == true && fuel_ok == true` short-circuits `||`, skipping `override`.',
      'Only when `armed == true && fuel_ok == false` does `override` execute.',
    ],
    takeaway: 'Short-circuiting lets you put cheap or safety-guard checks on the left so risky right-hand expressions never run.',
  },
};

export const RUST_L10_BITFIELD_DESIGN: RustInteractiveLabSpec = {
  lessonId: 10,
  badge: 'Lesson 10 · Design',
  problem: {
    id: 'rust-l10-bitfield-design',
    moduleId: 'rust-l10',
    stepNumber: 3,
    title: 'Packed `u16` Telemetry Register Bitfield Designer',
    category: 'case-study',
    caseStudyTitle: 'Non-Overlapping Shift & Mask Layout in 16 Bits',
    prompt:
      'Pack 4 telemetry fields into a single Rust `u16` (bits 0..15) with ZERO overlap: `valid` (1 bit), `mode` (3 bits), `sensor_id` (4 bits), and `reading` (8 bits). Choose any non-overlapping bit shift offsets `s_valid`, `s_mode`, `s_id`, `s_reading` so round-trip `unpack(pack(v)) == v` holds.',
    givenBullets: [
      'Field widths: valid = 1 bit (0x1), mode = 3 bits (0x7), sensor_id = 4 bits (0xF), reading = 8 bits (0xFF)',
      'Total width: 1 + 3 + 4 + 8 = 16 bits (every bit of `u16` is used with zero waste!)',
      'Any non-overlapping permutation of offsets inside bits 0..15 is valid',
    ],
    formulaHint: 'Each field occupies `[shift .. shift + width - 1]`; check `(mask_i << s_i) & (mask_j << s_j) == 0`.',
    inputLabel: 'Assign bit-shift offsets inside `u16` (bits 0..15)',
    inputPlaceholder: 'Use the Engineering Design Workbench',
    answerSpec: {
      kind: 'design',
      params: [
        { id: 'sValid', kind: 'number', label: '`valid` (1-bit) shift offset', unit: 'bit', min: 0, max: 15, step: 1, defaultValue: 0 },
        { id: 'sMode', kind: 'number', label: '`mode` (3-bit) shift offset', unit: 'bit', min: 0, max: 13, step: 1, defaultValue: 0 },
        { id: 'sId', kind: 'number', label: '`sensor_id` (4-bit) shift offset', unit: 'bit', min: 0, max: 12, step: 1, defaultValue: 4 },
        { id: 'sReading', kind: 'number', label: '`reading` (8-bit) shift offset', unit: 'bit', min: 0, max: 8, step: 1, defaultValue: 8 },
      ],
      evaluate: (values) => {
        const sV = Math.trunc(Number(values.sValid ?? 0));
        const sM = Math.trunc(Number(values.sMode ?? 0));
        const sI = Math.trunc(Number(values.sId ?? 4));
        const sR = Math.trunc(Number(values.sReading ?? 8));

        const fields = [
          { name: 'valid', shift: sV, width: 1, mask: 0x1, sample: 1 },
          { name: 'mode', shift: sM, width: 3, mask: 0x7, sample: 5 },
          { name: 'sensor_id', shift: sI, width: 4, mask: 0xf, sample: 11 },
          { name: 'reading', shift: sR, width: 8, mask: 0xff, sample: 173 },
        ];

        const fits16 = fields.every((f) => f.shift >= 0 && f.shift + f.width <= 16);
        let overlapPair: string | null = null;
        for (let i = 0; i < fields.length; i++) {
          for (let j = i + 1; j < fields.length; j++) {
            const mi = fields[i].mask << fields[i].shift;
            const mj = fields[j].mask << fields[j].shift;
            if ((mi & mj) !== 0) {
              overlapPair = `${fields[i].name} & ${fields[j].name}`;
            }
          }
        }
        const packed = fields.reduce((acc, f) => acc | ((f.sample & f.mask) << f.shift), 0);
        const roundTripOk =
          fits16 &&
          overlapPair === null &&
          fields.every((f) => ((packed >>> f.shift) & f.mask) === f.sample);
        const unionMask = fields.reduce((acc, f) => acc | (f.mask << f.shift), 0) & 0xffff;

        return {
          metrics: [
            { label: 'Occupied u16 Mask', value: `0x${unionMask.toString(16).toUpperCase().padStart(4, '0')}`, tone: unionMask === 0xffff ? 'accent' : 'warn' },
            { label: 'Packed Sample', value: `0x${(packed & 0xffff).toString(16).toUpperCase().padStart(4, '0')}`, tone: 'neutral' },
            { label: 'Overlap Status', value: overlapPair ? `Collision: ${overlapPair}` : '0 Collisions', tone: overlapPair ? 'warn' : 'accent' },
          ],
          checks: [
            {
              id: 'fits-u16',
              label: 'All 4 fields fit cleanly inside 16 bits (shift + width ≤ 16)',
              passed: fits16,
              detail: fits16 ? 'Bits 0..15' : 'Overflow > bit 15',
              hint: 'Keep shift + field_width ≤ 16 for every field.',
            },
            {
              id: 'no-overlap',
              label: 'Zero bit collisions across all field masks ((m_i << s_i) & (m_j << s_j) == 0)',
              passed: overlapPair === null,
              detail: overlapPair ? `Overlap: ${overlapPair}` : 'Disjoint masks',
              hint: `Move ${overlapPair ?? 'colliding fields'} so their bit ranges do not overlap (e.g., valid@15, mode@12, id@8, reading@0).`,
            },
            {
              id: 'round-trip',
              label: 'Round-trip `unpack(pack(values)) == values` verified on sample telemetry',
              passed: roundTripOk,
              detail: roundTripOk ? 'Exact round-trip' : 'Corrupted bits',
            },
          ],
          summary: `valid@${sV}, mode@${sM}, id@${sI}, reading@${sR}`,
        };
      },
      canonicalSolution: { sValid: 15, sMode: 12, sId: 8, sReading: 0 },
      canonicalFlawedAttempt: { sValid: 0, sMode: 0, sId: 4, sReading: 8 },
      canonicalDisplay: 'Any disjoint 16-bit layout, e.g. valid@15, mode@12, sensor_id@8, reading@0 (or 0, 1, 4, 8)',
    },
    derivationSteps: [
      'Total width is 1 + 3 + 4 + 8 = 16 bits, so fields pack edge-to-edge in any order.',
      'For example: reading at bits 0..7 (shift 0), sensor_id at bits 8..11 (shift 8), mode at bits 12..14 (shift 12), valid at bit 15 (shift 15).',
      'Pack with bitwise OR (`|`) and unpack with right-shift + mask (`(word >> shift) & mask`).',
    ],
    takeaway: 'Bitfield layout design is non-unique: any disjoint `(shift, mask)` assignment guarantees lossless `pack`/`unpack` round-trips.',
  },
};

export const RUST_DESIGN_FLOWCHART_LABS: readonly RustInteractiveLabSpec[] = [
  RUST_L6_AS_CAST_FLOWCHART,
  RUST_L8_SHORT_CIRCUIT_FLOWCHART,
  RUST_L10_BITFIELD_DESIGN,
];
