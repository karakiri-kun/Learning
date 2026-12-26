import type { DrillSkillFocus } from '../types/workbench.ts';
import {
  CODING_DRILL_INDEX,
  isCodingDrillRecordSolved,
  PREDICT_BANK_INDEX,
} from './mastery/problemBankIndex.ts';

export type MicroSkillId = `kc-l${number}-${1 | 2 | 3}`;

export interface MicroSkillNode {
  id: MicroSkillId;
  code: string;
  lessonId: number;
  ordinal: 1 | 2 | 3;
  guidedTaskId: string;
  parentSkill: Exclude<DrillSkillFocus, 'auto'>;
  title: string;
  shortLabel: string;
  specRef: string;
  invariant: string;
  failureSignature: string;
  prerequisites: readonly MicroSkillId[];
  classifierPattern: RegExp;
}

type LiteTuple = readonly [
  MicroSkillId,
  string,
  number,
  1 | 2 | 3,
  string,
  Exclude<DrillSkillFocus, 'auto'>,
  string,
  RegExp,
];

const LITE_TUPLES: readonly LiteTuple[] = [
  ["kc-l1-1", "KC 1.1", 1, 1, "l1-t1", "mutability-shadowing", "Immutable let Lock (E0384)", /E0384|immutable|entry|fn main|let\s+[a-z_]+\s*:\s*bool\s*=/i],
  ["kc-l1-2", "KC 1.2", 1, 2, "l1-t2", "mutability-shadowing", "In-Place let mut Reassignment", /let\s+mut|armed\s*=\s*!armed|in-place|mutate|flip/i],
  ["kc-l1-3", "KC 1.3", 1, 3, "l1-t3", "mutability-shadowing", "Lexical let Shadowing & !bool", /shadow|!flag|!false|0x00|0x01|re-bind/i],
  ["kc-l2-1", "KC 2.1", 2, 1, "l2-t1", "numeric-overflow-casts", "Width Isolation & No Auto-Widening", /width|u8.*u16|mismatched|base \+ bonus|implicit widen/i],
  ["kc-l2-2", "KC 2.2", 2, 2, "l2-t2", "numeric-overflow-casts", "Two's-Complement Bounds & Suffixes", /two's-complement|127|-128|255|suffix|0x|0b|radix/i],
  ["kc-l2-3", "KC 2.3", 2, 3, "l2-t3", "numeric-overflow-casts", "Arithmetic Overflow Panic & Int Div", /overflow|panic|division|truncat|remainder|%/i],
  ["kc-l3-1", "KC 3.1", 3, 1, "l3-t1", "unicode-scalars", "Single-Quoted 'c' vs \"c\" (&str)", /double-quoted|single-quoted|&str|grade.*char|E0308.*char/i],
  ["kc-l3-2", "KC 3.2", 3, 2, "l3-t2", "unicode-scalars", "4-Byte UTF-32 & \\u{...} Escapes", /4-byte|32-bit|\\u\{|\\x7[fF]|escape|UTF-32/i],
  ["kc-l3-3", "KC 3.3", 3, 3, "l3-t3", "unicode-scalars", "Surrogate Hole Exclusion (0xD800..0xDFFF)", /surrogate|0xD800|0xDFFF|0x10FFFF|hole|scalar range/i],
  ["kc-l4-1", "KC 4.1", 4, 1, "l4-t1", "tuple-shape-unit", "Tuple Arity/Order & .0 Indexing", /\.0|\.1|heterogeneous|tuple order|field access/i],
  ["kc-l4-2", "KC 4.2", 4, 2, "l4-t2", "tuple-shape-unit", "1-Tuple Trailing Comma (x,)", /trailing comma|1-element|singleton|\([a-z0-9_]+,\)/i],
  ["kc-l4-3", "KC 4.3", 4, 3, "l4-t3", "tuple-shape-unit", "Pattern Destructuring & Unit ()", /destructur|unit|\(\)|per-binding/i],
  ["kc-l5-1", "KC 5.1", 5, 1, "l5-t1", "array-types-bounds", "Array Type Identity [T; N]", /\[[a-z0-9]+;\s*\d+\]|homogeneous|array length|semicolon/i],
  ["kc-l5-2", "KC 5.2", 5, 2, "l5-t2", "array-types-bounds", "Repeat Initializer [val; N]", /repeat|\[[^;\]]+;\s*\d+\]|clone|fill/i],
  ["kc-l5-3", "KC 5.3", 5, 3, "l5-t3", "array-types-bounds", "Strict usize Index (E0277) & Bounds", /usize|E0277|bounds|items\[idx\]|scores\[idx\]/i],
  ["kc-l6-1", "KC 6.1", 6, 1, "l6-t1", "numeric-overflow-casts", "Int-to-Int as Truncation & Sign Ext", /truncat.*low|sign-extend|zero-extend|raw as u8|-1i16|-2i16/i],
  ["kc-l6-2", "KC 6.2", 6, 2, "l6-t2", "numeric-overflow-casts", "Float-to-Int Clamp & Truncation", /reading as i32|-4\.9|saturat|toward zero|float-to-int/i],
  ["kc-l6-3", "KC 6.3", 6, 3, "l6-t3", "unicode-scalars", "Asymmetric char/bool Cast Matrix (E0604)", /E0604|u8 as char|u32 as char|bool as u|E0054/i],
  ["kc-l7-1", "KC 7.1", 7, 1, "l7-t1", "operators-precedence-logic", "Non-Associative Comparisons (No Chaining)", /chained|10 < temp < 30|non-associative|split.*bounds/i],
  ["kc-l7-2", "KC 7.2", 7, 2, "l7-t2", "operators-precedence-logic", "Same-Type Operands & Tuple Ordering", /low < high|lexicographical|same-type|mixed-type relational/i],
  ["kc-l7-3", "KC 7.3", 7, 3, "l7-t3", "operators-precedence-logic", "IEEE 754 NaN Unordered Comparison", /NaN != NaN|unordered|reflexiv|f32::NAN|f64::NAN/i],
  ["kc-l8-1", "KC 8.1", 8, 1, "l8-t1", "operators-precedence-logic", "Precedence Hierarchy (&/^/| vs == vs &&/||)", /precedence|bit2_set|flags & 0b|tighter/i],
  ["kc-l8-2", "KC 8.2", 8, 2, "l8-t2", "operators-precedence-logic", "Short-Circuit &&/|| vs Eager &/|/^", /short-circuit|lazy|eager|\|\||&&/i],
  ["kc-l8-3", "KC 8.3", 8, 3, "l8-t3", "operators-precedence-logic", "Logical !bool vs Bitwise !int (~x)", /!0u8|one's-complement|bitwise NOT|logical NOT|context-sensitive/i],
  ["kc-l9-1", "KC 9.1", 9, 1, "l9-t1", "ieee754-formats-bits", "Dyadic Fractions (m / 2^n) & Hex Nibbles", /dyadic|nibble|scientific|1\.5e2|2\^-|0\.5.*0\.25/i],
  ["kc-l9-2", "KC 9.2", 9, 2, "l9-t2", "ieee754-formats-bits", "Infinite Binary Expansion of 0.1", /0\.1|1\/10|repeating|periodic|prime factor 5/i],
  ["kc-l9-3", "KC 9.3", 9, 3, "l9-t3", "ieee754-formats-bits", "0.1 + 0.2 != 0.3 & .to_bits() Proof", /0\.1.*0\.2.*0\.3|RoundTiesToEven|ULP|to_bits\(\)/i],
  ["kc-l10-1", "KC 10.1", 10, 1, "l10-t1", "ieee754-formats-bits", "Logical vs Arithmetic Right Shift (>>)", /arithmetic.*shift|logical.*shift|>> 31|shift-width/i],
  ["kc-l10-2", "KC 10.2", 10, 2, "l10-t2", "ieee754-formats-bits", "Shift-and-Mask & .to_bits() vs as u32", /to_bits.*as u32|sample as u32|extract.*field|\(packed >>/i],
  ["kc-l10-3", "KC 10.3", 10, 3, "l10-t3", "ieee754-formats-bits", "Bit Packing (<< |) & from_bits()", /pack|from_bits|& !mask|disjoint/i],
  ["kc-l11-1", "KC 11.1", 11, 1, "l11-t1", "ieee754-formats-bits", "IEEE 754 4-Level Specification Hierarchy", /Level 1|Level 2|Level 3|Level 4|four-level|Figure 3\.1/i],
  ["kc-l11-2", "KC 11.2", 11, 2, "l11-t2", "ieee754-formats-bits", "Format Parameters (b, p, emax)", /Table 3\.2|p = 24|p = 53|emax = 127|emax = 1023/i],
  ["kc-l11-3", "KC 11.3", 11, 3, "l11-t3", "ieee754-formats-bits", "Derived Exponents emin & qmin", /emin|qmin|1 - emax|-126|-149|-1022|-1074/i],
  ["kc-l12-1", "KC 12.1", 12, 1, "l12-t1", "ieee754-formats-bits", "Bit Partition (S, E, T): 1/8/23 & 1/11/52", /1\/8\/23|1\/11\/52|bits >> 23|bits >> 52|0x7f_ffff/i],
  ["kc-l12-2", "KC 12.2", 12, 2, "l12-t2", "ieee754-formats-bits", "Biased Exponent Decoding (e = E - bias)", /biased_e|unbiased_e|E - 127|E - 1023|bias/i],
  ["kc-l12-3", "KC 12.3", 12, 3, "l12-t3", "ieee754-formats-bits", "Implicit Hidden Bit (d0 = 1) & Synthesis", /implicit.*leading|hidden bit|d0 = 1|1 \+ T|0x3f80_0000|0x40c0_0000/i],
  ["kc-l13-1", "KC 13.1", 13, 1, "l13-t1", "ieee754-formats-bits", "Signed Zero (+0.0 vs -0.0) & Reciprocals", /-0\.0|0x8000_0000|neg_zero|signed zero|reciprocal/i],
  ["kc-l13-2", "KC 13.2", 13, 2, "l13-t2", "ieee754-formats-bits", "Subnormal Law (E=0, d0=0, exp=emin)", /subnormal.*exponent|d0 = 0|E = 0.*T != 0|0x0000_0001|-126.*not -127/i],
  ["kc-l13-3", "KC 13.3", 13, 3, "l13-t3", "ieee754-formats-bits", "Subnormal-to-Normal ULP Bridge", /0x007f_ffff|0x0080_0000|MIN_POSITIVE|max_sub_bits|gradual underflow/i],
  ["kc-l14-1", "KC 14.1", 14, 1, "l14-t1", "ieee754-formats-bits", "E = all 1s: ±Infinity (T=0) vs NaN (T!=0)", /0x7f80_0000|0xff80_0000|INFINITY|E = 255.*T = 0/i],
  ["kc-l14-2", "KC 14.2", 14, 2, "l14-t2", "ieee754-formats-bits", "qNaN (d1=1) vs sNaN (d1=0) & Payload Mask", /qNaN|sNaN|d1|0x7fc0|0x3f_ffff|payload|bit 22/i],
  ["kc-l14-3", "KC 14.3", 14, 3, "l14-t3", "ieee754-formats-bits", "Floating-Point Cohorts & Canonical Encodings", /cohort|canonical|Clause 3\.5|redundant|decimal format/i],
];

const LITE_NODES: readonly MicroSkillNode[] = LITE_TUPLES.map(
  ([id, code, lessonId, ordinal, guidedTaskId, parentSkill, shortLabel, classifierPattern]) => ({
    id,
    code,
    lessonId,
    ordinal,
    guidedTaskId,
    parentSkill,
    title: shortLabel,
    shortLabel,
    specRef: '',
    invariant: '',
    failureSignature: '',
    prerequisites: [],
    classifierPattern,
  })
);

let activeGraph: readonly MicroSkillNode[] = LITE_NODES;
let byIdMap = new Map<string, MicroSkillNode>(activeGraph.map((n) => [n.id, n]));
let byTaskIdMap = new Map<string, MicroSkillNode>(activeGraph.map((n) => [n.guidedTaskId, n]));
let byLessonMap = buildByLessonMap(activeGraph);

function buildByLessonMap(nodes: readonly MicroSkillNode[]): Map<number, readonly MicroSkillNode[]> {
  const map = new Map<number, MicroSkillNode[]>();
  for (const node of nodes) {
    const list = map.get(node.lessonId) ?? [];
    list.push(node);
    map.set(node.lessonId, list);
  }
  return map;
}

/**
 * Registers the full 42-KC academic prose graph when `rustKcGraphData.ts` is loaded
 * (via lazy Rust CodeLab/Mastery chunks or direct imports in scripts/tests).
 */
export function registerFullMicroSkillGraph(nodes: readonly MicroSkillNode[]): void {
  activeGraph = nodes;
  byIdMap = new Map<string, MicroSkillNode>(nodes.map((n) => [n.id, n]));
  byTaskIdMap = new Map<string, MicroSkillNode>(nodes.map((n) => [n.guidedTaskId, n]));
  byLessonMap = buildByLessonMap(nodes);
}

export function getMicroSkillGraphSnapshot(): readonly MicroSkillNode[] {
  return activeGraph;
}

export function getMicroSkillsForLesson(lessonId: number): readonly MicroSkillNode[] {
  return byLessonMap.get(lessonId) ?? [];
}

export function getMicroSkillById(id: string | undefined): MicroSkillNode | undefined {
  return id ? byIdMap.get(id) : undefined;
}

export function getMicroSkillForTask(taskId: string): MicroSkillNode | undefined {
  return byTaskIdMap.get(taskId);
}

export function inferMicroSkillForItem(params: {
  lessonId: number;
  explicitMicroSkillId?: MicroSkillId;
  text: string;
  fallbackOrdinal?: 1 | 2 | 3;
}): MicroSkillNode {
  if (params.explicitMicroSkillId) {
    const explicit = byIdMap.get(params.explicitMicroSkillId);
    if (explicit) return explicit;
  }

  const lessonNodes = getMicroSkillsForLesson(params.lessonId);
  if (lessonNodes.length === 0) {
    return activeGraph[0];
  }

  for (let i = lessonNodes.length - 1; i >= 0; i--) {
    const node = lessonNodes[i];
    if (node.classifierPattern.test(params.text)) {
      return node;
    }
  }

  const fallbackIdx = (params.fallbackOrdinal ?? 1) - 1;
  return lessonNodes[Math.min(Math.max(0, fallbackIdx), lessonNodes.length - 1)];
}

export interface MicroSkillVerificationItem {
  node: MicroSkillNode;
  taskVerified: boolean;
  predictVerified: boolean;
  drillVerified: boolean;
  evidenceCount: number;
  status: 'verified' | 'in-progress' | 'unverified';
  problemCount: number;
  recommendedDrillId?: string;
  recommendedPredictId?: string;
}

export interface LessonMicroSkillDiagnostic {
  lessonId: number;
  items: readonly MicroSkillVerificationItem[];
  verifiedCount: number;
  totalCount: number;
  nextTargetMicroSkill: MicroSkillNode;
  nextTargetItem: MicroSkillVerificationItem;
}

function toReadonlySet(input?: ReadonlySet<string> | readonly string[]): ReadonlySet<string> {
  if (!input) return new Set();
  return input instanceof Set ? input : new Set(input);
}

export function evaluateLessonMicroSkills(params: {
  lessonId: number;
  verifiedTaskIds?: ReadonlySet<string> | readonly string[];
  passedPredictIds?: ReadonlySet<string> | readonly string[];
  solvedDrillIds?: ReadonlySet<string> | readonly string[];
  drillPassHistory?: readonly { id: string; microSkillId?: string; compilerVerified?: boolean }[];
}): LessonMicroSkillDiagnostic {
  const verifiedTasks = toReadonlySet(params.verifiedTaskIds);
  const passedPredicts = toReadonlySet(params.passedPredictIds);
  const solvedDrills = toReadonlySet(params.solvedDrillIds);
  const drillHistory = params.drillPassHistory ?? [];

  const nodes = getMicroSkillsForLesson(params.lessonId);
  const items: MicroSkillVerificationItem[] = nodes.map((node) => {
    const nodePredicts = PREDICT_BANK_INDEX.filter(
      (r) => r.microSkillId === node.id && r.maxLessonRequired <= params.lessonId
    );
    const nodeDrills = CODING_DRILL_INDEX.filter(
      (r) => r.microSkillId === node.id && r.maxLessonRequired <= params.lessonId
    );

    const taskVerified = verifiedTasks.has(node.guidedTaskId);
    const predictVerified = nodePredicts.some((r) => passedPredicts.has(r.id));
    const drillVerified =
      nodeDrills.some((r) => isCodingDrillRecordSolved(r, solvedDrills)) ||
      drillHistory.some((d) => d.compilerVerified !== false && d.microSkillId === node.id);

    const evidenceCount =
      (taskVerified ? 1 : 0) + (predictVerified ? 1 : 0) + (drillVerified ? 1 : 0);

    const status: 'verified' | 'in-progress' | 'unverified' =
      evidenceCount >= 2 || (taskVerified && (predictVerified || drillVerified))
        ? 'verified'
        : evidenceCount === 1
          ? 'in-progress'
          : 'unverified';

    const unsolvedDrill = nodeDrills.find((r) => !isCodingDrillRecordSolved(r, solvedDrills));
    const unsolvedPredict = nodePredicts.find((r) => !passedPredicts.has(r.id));

    return {
      node,
      taskVerified,
      predictVerified,
      drillVerified,
      evidenceCount,
      status,
      problemCount:
        1 +
        PREDICT_BANK_INDEX.filter((r) => r.microSkillId === node.id).length +
        CODING_DRILL_INDEX.filter((r) => r.microSkillId === node.id).length,
      recommendedDrillId: unsolvedDrill?.id,
      recommendedPredictId: unsolvedPredict?.id,
    };
  });

  const verifiedCount = items.filter((i) => i.status === 'verified').length;
  const nextTargetItem =
    items.find((i) => i.status === 'unverified') ??
    items.find((i) => i.status === 'in-progress') ??
    items[0];

  return {
    lessonId: params.lessonId,
    items,
    verifiedCount,
    totalCount: items.length,
    nextTargetMicroSkill: nextTargetItem.node,
    nextTargetItem,
  };
}
