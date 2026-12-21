import type {
  ConceptStageSpec,
  ConceptVisualScene,
  ModuleConceptSequence,
} from '../../src/components/math/conceptEngine/types.ts';
import { CONCEPT_SEQUENCE_REGISTRY } from '../../src/data/courses/conceptSequenceRegistry.ts';
import { RUST_CONCEPT_SEQUENCE_REGISTRY } from '../../src/data/lessons/rustConceptRegistry.ts';

const ALL_CONCEPT_SEQUENCES: readonly ModuleConceptSequence[] = [
  ...CONCEPT_SEQUENCE_REGISTRY,
  ...RUST_CONCEPT_SEQUENCE_REGISTRY,
];
import { IEEE_M1_NORMAL_BIAS_SEQUENCE } from '../../src/data/courses/ieee754/ieeeM1ConceptSequence.ts';
import { ALL_MATH_COURSES } from '../../src/data/courses/mathCourses.ts';
import { DEFAULT_LESSONS } from '../../src/data/curriculum.ts';

const VALID_VISUAL_KINDS: ReadonlySet<ConceptVisualScene['kind']> = new Set([
  'bit-partition',
  'zone-number-line',
  'switch-bar',
  'decision-flow',
  'symbol-overlay',
  'outcome-grid',
  'transform-plot',
]);

export const RAW_FORMULA_TOKENS: readonly string[] = ['2^', 'e_max', 'e_min', '2^(', 'Σ_', '∫'];

export const CAUSAL_REASONING_REGEX =
  /\b(because|otherwise|cannot|never|instead of|prevents|forces|if we|would|fails|breaks|so that|so )\b/i;

const IEEE_FLOAT_RUST_MODULES: ReadonlySet<string> = new Set([
  'rust-11',
  'rust-12',
  'rust-13',
  'rust-14',
]);

function allowsDefaultIeeeZoneCopy(moduleId: string): boolean {
  return moduleId.startsWith('ieee-') || IEEE_FLOAT_RUST_MODULES.has(moduleId);
}

/**
 * Dynamically derives all required visual-first topic IDs across all 7 courses
 * (62 Math/Engineering modules in ALL_MATH_COURSES + 14 Rust lessons in DEFAULT_LESSONS).
 */
export const REQUIRED_RUST_MODULE_IDS: readonly string[] = DEFAULT_LESSONS.map(
  (lesson) => `rust-${lesson.id}`
);

export const REQUIRED_VISUAL_MODULE_IDS: readonly string[] = [
  ...ALL_MATH_COURSES.flatMap((course) => course.modules.map((mod) => mod.id)),
  ...REQUIRED_RUST_MODULE_IDS,
];

export const REQUIRED_MATH_COURSE_COUNT: number = ALL_MATH_COURSES.length;
export const REQUIRED_TOTAL_COURSE_COUNT: number = ALL_MATH_COURSES.length + 1;

function findRawFormulaToken(text: string): string | null {
  for (const token of RAW_FORMULA_TOKENS) {
    if (text.includes(token)) return token;
  }
  return null;
}

function auditStageFields(
  moduleId: string,
  stage: ConceptStageSpec,
  issues: string[]
): void {
  const label = `${moduleId}:${stage.id}`;
  const fields: ReadonlyArray<readonly [string, string]> = [
    ['headline', stage.headline],
    ['subtitle', stage.subtitle],
    ['prompt', stage.prompt],
    ['ahaText', stage.ahaText],
  ];
  for (const [name, value] of fields) {
    if (!value || value.trim().length === 0) {
      issues.push(`Concept stage "${label}" has empty ${name}.`);
    }
  }
  if (!VALID_VISUAL_KINDS.has(stage.visual?.kind)) {
    issues.push(
      `Concept stage "${label}" has invalid visual.kind "${String(stage.visual?.kind)}".`
    );
  }

  // Causal Mechanism Guard: any "Why ..." headline must explain *why* in subtitle or ahaText
  if (/^Why\s/i.test(stage.headline.trim())) {
    const combined = `${stage.subtitle} ${stage.ahaText}`;
    if (!CAUSAL_REASONING_REGEX.test(combined)) {
      issues.push(
        `Causal guard failed for "${label}": headline starts with "Why" ("${stage.headline}") but subtitle + ahaText lack causal reasoning.`
      );
    }
  }

  // Domain-Agnostic ZoneNumberLine Guard: non-IEEE modules must supply visual.zoneCopy
  if (
    stage.visual?.kind === 'zone-number-line' &&
    !allowsDefaultIeeeZoneCopy(moduleId) &&
    !stage.visual.zoneCopy
  ) {
    issues.push(
      `Domain-agnostic ZoneNumberLine guard failed for "${label}": non-IEEE zone-number-line stage must define visual.zoneCopy to prevent IEEE "hidden 1." copy leaks.`
    );
  }
}

function auditJargonFreeText(label: string, text: string, issues: string[]): void {
  const hit = findRawFormulaToken(text);
  if (hit) {
    issues.push(
      `Jargon gate failed for ${label}: contains raw formula token "${hit}" in "${text}".`
    );
  }
}

/**
 * Pure audit helper for Doctor Check [14]: Pedagogical Readiness & Jargon Gate.
 */
export function auditPedagogySequences(input: {
  readonly sequences: readonly ModuleConceptSequence[];
  readonly ieeeM1Stages: readonly ConceptStageSpec[];
  readonly requiredModuleIds?: readonly string[];
  readonly requiredIeeeModuleIds?: readonly string[];
}): string[] {
  const issues: string[] = [];
  const requiredIds =
    input.requiredModuleIds ?? input.requiredIeeeModuleIds ?? REQUIRED_VISUAL_MODULE_IDS;
  const coveredIds = new Set<string>();

  if (input.ieeeM1Stages.length === 0) {
    issues.push('ieee-m1 concept sequence (IEEE_M1_NORMAL_BIAS_SEQUENCE) must have at least 1 stage.');
  } else {
    coveredIds.add('ieee-m1');
    input.ieeeM1Stages.forEach((stage, idx) => {
      auditStageFields('ieee-m1', stage, issues);
      if (idx === 0) {
        auditJargonFreeText(`ieee-m1 stage 1 headline`, stage.headline, issues);
        auditJargonFreeText(`ieee-m1 stage 1 subtitle`, stage.subtitle, issues);
      }
    });
  }

  for (const seq of input.sequences) {
    if (coveredIds.has(seq.moduleId)) {
      issues.push(`Duplicate visual concept sequence registered for module "${seq.moduleId}".`);
    }
    coveredIds.add(seq.moduleId);

    if (!seq.headline.trim()) {
      issues.push(`Concept sequence "${seq.moduleId}" has empty headline.`);
    } else {
      auditJargonFreeText(`"${seq.moduleId}" sequence headline`, seq.headline, issues);
    }

    if (!seq.subtitle.trim()) {
      issues.push(`Concept sequence "${seq.moduleId}" has empty subtitle.`);
    } else {
      auditJargonFreeText(`"${seq.moduleId}" sequence subtitle`, seq.subtitle, issues);
    }

    if (seq.stages.length === 0) {
      issues.push(`Concept sequence "${seq.moduleId}" must contain at least 1 stage.`);
      continue;
    }

    seq.stages.forEach((stage, idx) => {
      auditStageFields(seq.moduleId, stage, issues);
      if (idx === 0) {
        auditJargonFreeText(`"${seq.moduleId}" stage 1 headline`, stage.headline, issues);
        auditJargonFreeText(`"${seq.moduleId}" stage 1 subtitle`, stage.subtitle, issues);
      }
    });
  }

  for (const reqId of requiredIds) {
    if (!coveredIds.has(reqId)) {
      issues.push(
        `Visual-first coverage gate failed: module "${reqId}" is missing a visual concept sequence.`
      );
    }
  }

  return issues;
}

export function auditPedagogicalReadiness(): string[] {
  return auditPedagogySequences({
    sequences: ALL_CONCEPT_SEQUENCES,
    ieeeM1Stages: IEEE_M1_NORMAL_BIAS_SEQUENCE,
  });
}

export interface PedagogyAuditSummary {
  readonly checkedModules: number;
  readonly requiredModules: number;
  readonly rustModules: number;
  readonly courseCount: number;
  readonly issues: string[];
}

export function getPedagogyAuditSummary(): PedagogyAuditSummary {
  const covered = new Set<string>(ALL_CONCEPT_SEQUENCES.map((s) => s.moduleId));
  if (IEEE_M1_NORMAL_BIAS_SEQUENCE.length > 0) covered.add('ieee-m1');
  const checkedModules = REQUIRED_VISUAL_MODULE_IDS.filter((id) => covered.has(id)).length;
  return {
    checkedModules,
    requiredModules: REQUIRED_VISUAL_MODULE_IDS.length,
    rustModules: RUST_CONCEPT_SEQUENCE_REGISTRY.length,
    courseCount: REQUIRED_TOTAL_COURSE_COUNT,
    issues: auditPedagogicalReadiness(),
  };
}
