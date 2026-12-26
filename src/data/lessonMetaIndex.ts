import type { CurriculumTrackId, DrillSkillFocus, LessonSpec, MiniTask } from '../types/workbench.ts';

type NonAutoSkill = Exclude<DrillSkillFocus, 'auto'>;

export interface LessonTaskMeta {
  readonly id: string;
  readonly slug: string;
  readonly stepNumber: number;
  readonly level: MiniTask['level'];
  readonly title: string;
  readonly contentRevision?: number;
}

export interface LessonMeta {
  readonly id: number;
  readonly slug: string;
  readonly contentRevision: number;
  readonly shortLabel: string;
  readonly title: string;
  readonly track: CurriculumTrackId;
  readonly primarySkill: NonAutoSkill;
  readonly secondarySkills?: readonly NonAutoSkill[];
  readonly sectionRef: string;
  readonly tasks: readonly LessonTaskMeta[];
}

type TaskTuple = readonly [string, string, number, MiniTask['level'], string, number?];
type LessonTuple = readonly [number, string, number, string, string, CurriculumTrackId, NonAutoSkill, readonly NonAutoSkill[] | undefined, string, readonly TaskTuple[]];

const RAW_META: readonly LessonTuple[] = [
  [1, 'rust-bool', 2, 'bool', 'First Steps in Rust, Bindings & Booleans', 'rust-core', 'mutability-shadowing', ['numeric-overflow-casts', 'operators-precedence-logic'], '§10.1.1', [
    ['l1-t1', 'bool-first-program', 1, 'Warm-up', 'Run Your Very First Rust Program'],
    ['l1-t2', 'bool-let-mut-flip', 2, 'Hands-on', 'Unlock a Variable with let mut'],
    ['l1-t3', 'bool-shadow-not-number', 3, 'Fix the Error', 'Fix a Number-as-Bool Error & Shadow Cleanly'],
  ]],
  [2, 'rust-numbers', 2, 'Numbers', 'Numeric Types & Literals', 'rust-core', 'numeric-overflow-casts', ['mutability-shadowing', 'ieee754-formats-bits'], '§10.1.2', [
    ['l2-t1', 'num-literals-f64', 1, 'Warm-up', 'Read Underscores, Suffixes & Binary'],
    ['l2-t2', 'num-wider-u16', 2, 'Hands-on', 'Choose a Wider Integer Type'],
    ['l2-t3', 'num-align-types', 3, 'Fix the Error', 'Fix Mismatched Numeric Types'],
  ]],
  [3, 'rust-char', 1, 'char', 'Character Type & Literals', 'rust-core', 'unicode-scalars', undefined, '§10.1.3', [
    ['l3-t1', 'char-unicode-heart', 1, 'Warm-up', 'Print ASCII, Symbol & Emoji Chars'],
    ['l3-t2', 'char-single-quotes', 2, 'Hands-on', 'Fix Single-Quote vs. Double-Quote'],
    ['l3-t3', 'char-no-surrogate', 3, 'Fix the Error', 'Catch a Forbidden Surrogate Code Point'],
  ]],
  [4, 'rust-tuples', 1, 'Tuples', 'Tuple Types & Unit Type', 'rust-core', 'tuple-shape-unit', ['mutability-shadowing'], '§10.1.6', [
    ['l4-t1', 'tuple-destructure', 1, 'Warm-up', 'Inspect & Destructure a Tuple'],
    ['l4-t2', 'tuple-mutate-field', 2, 'Hands-on', 'Mutate a Tuple Field'],
    ['l4-t3', 'tuple-single-comma', 3, 'Fix the Error', 'Fix the Missing 1-Tuple Trailing Comma'],
  ]],
  [5, 'rust-arrays', 1, 'Arrays', 'Fixed-Size Array Types', 'rust-core', 'array-types-bounds', undefined, '§10.1.7', [
    ['l5-t1', 'array-index-last', 1, 'Warm-up', 'Create & Index Your First Array'],
    ['l5-t2', 'array-length-type', 2, 'Hands-on', 'Fix an Array Length Mismatch'],
    ['l5-t3', 'array-bounds-fix', 3, 'Fix the Error', 'Trigger & Fix a Compile-Time Bounds Error'],
  ]],
  [6, 'rust-casts', 1, 'Type Casts', 'Type Casting & Type Alignment (as)', 'expressions-bits', 'numeric-overflow-casts', ['unicode-scalars', 'ieee754-formats-bits'], '§8.2.15', [
    ['l6-t1', 'cast-widen-truncate', 1, 'Warm-up', 'Widen an Integer & Truncate a Float with as'],
    ['l6-t2', 'cast-u8-char-u32', 2, 'Hands-on', 'Cast Between u8, char, and u32 Code Points'],
    ['l6-t3', 'cast-fix-u16-char', 3, 'Fix the Error', 'Fix a Forbidden u16 as char Cast'],
  ]],
  [7, 'rust-comparisons', 1, 'Comparisons', 'Comparison Operators', 'expressions-bits', 'operators-precedence-logic', ['tuple-shape-unit', 'ieee754-formats-bits'], '§8.2.8', [
    ['l7-t1', 'cmp-altitude-target', 1, 'Warm-up', 'Compare Altitude Against Minimum & Target'],
    ['l7-t2', 'cmp-tuple-version', 2, 'Hands-on', 'Compare Tuple Versions Lexicographically'],
    ['l7-t3', 'cmp-align-widths', 3, 'Fix the Error', 'Align Mismatched Types in a Comparison (u8 vs u16)'],
  ]],
  [8, 'rust-logical-ops', 1, 'Logical Ops', 'Logical & Boolean Operators', 'expressions-bits', 'operators-precedence-logic', undefined, '§8.2.4', [
    ['l8-t1', 'logic-launch-and', 1, 'Warm-up', 'Combine Launch Checks with >= and &&'],
    ['l8-t2', 'logic-gate-precedence', 2, 'Hands-on', 'Combine !, &&, and || with Precedence'],
    ['l8-t3', 'logic-no-chaining', 3, 'Fix the Error', 'Rewrite a Chained Comparison Using &&'],
  ]],
  [9, 'bit-binary-fractions', 2, 'Binary & Fractions', 'Nibble-to-Hex Grouping, Binary Fractions & Scientific Notation', 'expressions-bits', 'ieee754-formats-bits', ['numeric-overflow-casts'], 'Track II · Binary & Scientific Notation', [
    ['l9-t1', 'bit-nibble-hex-grouping', 1, 'Warm-up', 'Group an 8-Bit Byte into Two 4-Bit Hex Nibbles'],
    ['l9-t2', 'bit-dyadic-vs-tenth', 2, 'Hands-on', 'Build 0.875 from Binary Fractions (1/2 + 1/4 + 1/8)'],
    ['l9-t3', 'bit-scientific-exponent', 3, 'Fix the Error', 'Fix `^` Used as Exponent in Binary Scientific Notation (1.5 × 2²)'],
  ]],
  [10, 'bit-shifts-masks', 1, 'Shifts, Masks & Bits', 'Bit Shifts, Masks & Peeking Inside Floats (<<, >>, &, |, .to_bits())', 'expressions-bits', 'ieee754-formats-bits', ['operators-precedence-logic'], 'Track II · Bitwise Tools & .to_bits()', [
    ['l10-t1', 'bit-shift-mask-nibble', 1, 'Warm-up', 'Shift a Bit Left (<<) and Mask the Bottom 4 Bits (&)'],
    ['l10-t2', 'bit-pack-unpack-byte', 2, 'Hands-on', 'Pack and Unpack Two 4-Bit Fields in One Byte (<<, |, >>, &)'],
    ['l10-t3', 'bit-to-bits-sign', 3, 'Fix the Error', "Use .to_bits() Before Shifting a Float's Sign Bit (Fix E0369)"],
  ]],
  [11, 'ieee-levels', 2, 'IEEE 754 Levels & Precision', 'Why Floats Run Out of Precision (IEEE 754 Radix & Quantum)', 'ieee-754', 'ieee754-formats-bits', ['numeric-overflow-casts'], 'IEEE 754 §3.1', [
    ['l11-t1', 'ieee-levels-quantum-ulp', 1, 'Warm-up', 'Measure Quantum Spacing (ULP = 2^-23) at 1.0_f32 (§3.3)'],
    ['l11-t2', 'ieee-levels-precision-cliff', 2, 'Hands-on', 'Prove the binary32 (p = 24) vs binary64 (p = 53) Precision Cliff (§3.3)'],
    ['l11-t3', 'ieee-levels-emin-formula', 3, 'Fix the Error', 'Fix the binary32 emin & Quantum Exponent Formula (§3.3)'],
  ]],
  [12, 'ieee-bit-layout', 1, 'Binary32/64 Bit Layout', 'Inside a 32-Bit Float (Sign, Exponent & Fraction Bits)', 'ieee-754', 'ieee754-formats-bits', ['operators-precedence-logic'], 'IEEE 754 §3.4', [
    ['l12-t1', 'ieee-bits-unpack-f32', 1, 'Warm-up', 'Unpack (S, E, T) from a binary32 Float (§3.4)'],
    ['l12-t2', 'ieee-bits-build-one-half', 2, 'Hands-on', 'Synthesize +1.5_f32 from Raw (S, E, T) Bit Fields (§3.4(c))'],
    ['l12-t3', 'ieee-bits-unpack-f64', 3, 'Fix the Error', 'Fix a binary64 (1/11/52, bias 1023) Exponent Unpack Bug (§3.6)'],
  ]],
  [13, 'ieee-subnormals', 1, 'Subnormals & Signed Zero', 'Reaching Zero Smoothly (Subnormal Numbers & Signed Zeros)', 'ieee-754', 'ieee754-formats-bits', ['operators-precedence-logic'], 'IEEE 754 §3.3', [
    ['l13-t1', 'ieee-subnormal-quanta', 1, 'Warm-up', 'Step Across Subnormal Quanta at E = 0 (§3.4(d))'],
    ['l13-t2', 'ieee-signed-zero-paradox', 2, 'Hands-on', 'Prove the Signed Zero Paradox (+0.0 vs -0.0) (§3.4(e))'],
    ['l13-t3', 'ieee-largest-subnormal', 3, 'Fix the Error', 'Fix a Type Mismatch Comparing Subnormal Bits with f32 (§3.4(d))'],
  ]],
  [14, 'ieee-special-values', 1, 'Infinities, NaNs & Cohorts', 'Handling Overflow, Errors & Exact Decimals (Inf, NaN & Decimal64)', 'ieee-754', 'ieee754-formats-bits', ['numeric-overflow-casts', 'operators-precedence-logic'], 'IEEE 754 §3.4(a)–(b)', [
    ['l14-t1', 'ieee-inf-vs-nan', 1, 'Warm-up', 'Contrast +Infinity (T = 0) with Unordered NaN (T != 0) (§3.4(a)–(b))'],
    ['l14-t2', 'ieee-qnan-payload-casts', 2, 'Hands-on', 'Extract qNaN Bit d1, Diagnostic Payload & Saturating Casts (§3.4(b) & §8.2.15)'],
    ['l14-t3', 'ieee-snan-decimal-cohorts', 3, 'Fix the Error', 'Decode Signaling sNaN (`d1 = 0, payload != 0`) & Decimal64 Cohorts (§3.4(b) & §3.5)'],
  ]],
];

export const LESSON_META_INDEX: readonly LessonMeta[] = RAW_META.map(
  ([id, slug, contentRevision, shortLabel, title, track, primarySkill, secondarySkills, sectionRef, tasks]) => ({
    id, slug, contentRevision, shortLabel, title, track, primarySkill,
    ...(secondarySkills ? { secondarySkills } : {}),
    sectionRef,
    tasks: tasks.map(([tid, tslug, stepNumber, level, ttitle, trev]) => ({
      id: tid, slug: tslug, stepNumber, level, title: ttitle, ...(trev !== undefined ? { contentRevision: trev } : {}),
    })),
  })
);

export const LESSON_META_BY_ID: ReadonlyMap<number, LessonMeta> = new Map(LESSON_META_INDEX.map((l) => [l.id, l]));
export const LESSON_META_BY_SLUG: ReadonlyMap<string, LessonMeta> = new Map(LESSON_META_INDEX.map((l) => [l.slug, l]));
export const LESSON_META_SLUG_BY_ID: ReadonlyMap<number, string> = new Map(LESSON_META_INDEX.map((l) => [l.id, l.slug]));
export const TASK_META_SLUG_BY_ID: ReadonlyMap<string, string> = new Map(LESSON_META_INDEX.flatMap((l) => l.tasks.map((t) => [t.id, t.slug] as const)));
export const TASK_META_ID_BY_SLUG: ReadonlyMap<string, string> = new Map(LESSON_META_INDEX.flatMap((l) => l.tasks.map((t) => [t.slug, t.id] as const)));
export const ALL_LESSON_META_IDS: readonly number[] = LESSON_META_INDEX.map((l) => l.id);
export const VALID_LESSON_META_ID_SET: ReadonlySet<number> = new Set(ALL_LESSON_META_IDS);
export const VALID_TASK_ID_SET: ReadonlySet<string> = new Set(LESSON_META_INDEX.flatMap((l) => l.tasks.map((t) => t.id)));
export const TOTAL_LESSONS_META: number = LESSON_META_INDEX.length;
export const TOTAL_MINI_TASKS_META: number = LESSON_META_INDEX.reduce((s, l) => s + l.tasks.length, 0);

export const TRACK_SHORT_TITLES: Readonly<Record<CurriculumTrackId, string>> = {
  'rust-core': 'Track I: Core Types',
  'expressions-bits': 'Track II: Ops & Bits',
  'ieee-754': 'Track III: IEEE 754',
};

export function getLessonMetaById(id: number): LessonMeta | undefined { return LESSON_META_BY_ID.get(id); }
export function getLessonMetaTrack(lesson: Pick<LessonMeta, 'track'> | Pick<LessonSpec, 'track'>): CurriculumTrackId { return lesson.track ?? 'rust-core'; }
export function getAdjacentLessonMeta(lessonId: number, list: readonly LessonMeta[] = LESSON_META_INDEX) {
  const index = list.findIndex((l) => l.id === lessonId);
  if (index === -1) return { index: -1, prev: null as LessonMeta | null, next: null as LessonMeta | null, crossesTrackBoundary: false };
  const prev = index > 0 ? list[index - 1] : null;
  const next = index < list.length - 1 ? list[index + 1] : null;
  return { index, prev, next, crossesTrackBoundary: next !== null && getLessonMetaTrack(list[index]) !== getLessonMetaTrack(next) };
}
export function sanitizeLessonMetaIdList(rawIds: unknown, fallbackLessonId?: number, list: readonly { id: number }[] = LESSON_META_INDEX): number[] {
  const order = new Map<number, number>(list.map((l, idx) => [l.id, idx]));
  const cleaned = [...new Set((Array.isArray(rawIds) ? rawIds : []).map(Number).filter((id) => Number.isInteger(id) && order.has(id)))].sort((a, b) => (order.get(a) ?? 0) - (order.get(b) ?? 0));
  if (cleaned.length > 0) return cleaned;
  if (fallbackLessonId !== undefined && order.has(fallbackLessonId)) return [fallbackLessonId];
  return list[0] ? [list[0].id] : [];
}
export function formatValidLessonMetaRange(list: readonly { id: number }[] = LESSON_META_INDEX): string {
  if (list.length === 0) return 'none';
  if (list.length === 1) return String(list[0].id);
  const sorted = [...new Set(list.map((l) => l.id))].sort((a, b) => a - b);
  return sorted.every((id, idx) => idx === 0 || id === sorted[idx - 1] + 1) ? `${sorted[0]} to ${sorted[sorted.length - 1]}` : sorted.join(', ');
}

const EMPTY_TOPIC_CHECK = { match: () => true, mismatchReason: '' };
export const PLACEHOLDER_LESSON_SPECS: readonly LessonSpec[] = LESSON_META_INDEX.map((m) => ({
  id: m.id, slug: m.slug, contentRevision: m.contentRevision, shortLabel: m.shortLabel, title: m.title, track: m.track,
  sections: [m.sectionRef], summary: '', everydayAnalogy: '', syntaxBreakdownTitle: '', syntaxBreakdown: [],
  howToCode: [], compilerMentalModel: '', glossaryTerms: [], referenceNotes: [], specTableHeading: '', specTable: [],
  starterCode: '', coachNote: '', primarySkill: m.primarySkill, ...(m.secondarySkills ? { secondarySkills: m.secondarySkills } : {}),
  crossLessonKeywords: /$^/, topicCheck: EMPTY_TOPIC_CHECK,
  miniTasks: m.tasks.map((t) => ({ id: t.id, slug: t.slug, stepNumber: t.stepNumber, level: t.level, title: t.title, goal: '', hint: '', starterCode: '', expectedCue: '', ...(t.contentRevision !== undefined ? { contentRevision: t.contentRevision } : {}) })),
}));
export const PLACEHOLDER_LESSON_SPEC_BY_ID: ReadonlyMap<number, LessonSpec> = new Map(PLACEHOLDER_LESSON_SPECS.map((l) => [l.id, l]));
