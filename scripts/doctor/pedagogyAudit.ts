import type {
  ConceptStageSpec,
  ConceptVisualScene,
  ModuleConceptSequence,
} from '../../src/components/math/conceptEngine/types.ts';
import { CONCEPT_SEQUENCE_REGISTRY } from '../../src/data/courses/conceptSequenceRegistry.ts';
import { IEEE_M1_NORMAL_BIAS_SEQUENCE } from '../../src/data/courses/ieee754/ieeeM1ConceptSequence.ts';

const VALID_VISUAL_KINDS: ReadonlySet<ConceptVisualScene['kind']> = new Set([
  'bit-partition',
  'zone-number-line',
  'switch-bar',
  'decision-flow',
  'symbol-overlay',
  'outcome-grid',
]);

export const RAW_FORMULA_TOKENS: readonly string[] = ['2^', 'e_max', 'e_min', '2^(', 'Σ_', '∫'];

export const REQUIRED_IEEE_MODULE_IDS: readonly string[] = [
  'ieee-m1',
  'ieee-m2',
  'ieee-m3',
  'ieee-m4',
  'ieee-m5',
  'ieee-m6',
  'ieee-m7',
  'ieee-m8',
  'ieee-m9',
  'ieee-m10',
];

export const REQUIRED_PROB_MODULE_IDS: readonly string[] = [
  'prob-m1',
  'prob-m2',
  'prob-m3',
  'prob-m4',
  'prob-m5',
  'prob-m6',
  'prob-m7',
  'prob-m8',
  'prob-m9',
  'prob-m10',
];

export const REQUIRED_MP_MODULE_IDS: readonly string[] = [
  'mp-m1',
  'mp-m2',
  'mp-m3',
  'mp-m4',
  'mp-m5',
  'mp-m6',
  'mp-m7',
  'mp-m8',
  'mp-m9',
];

export const REQUIRED_VISUAL_MODULE_IDS: readonly string[] = [
  ...REQUIRED_IEEE_MODULE_IDS,
  ...REQUIRED_PROB_MODULE_IDS,
  ...REQUIRED_MP_MODULE_IDS,
];

function findRawFormulaToken(text: string): string | null {
  for (const token of RAW_FORMULA_TOKENS) {
    if (text.includes(token)) return token;
  }
  return null;
}

function auditStageFields(label: string, stage: ConceptStageSpec, issues: string[]): void {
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
      auditStageFields(`ieee-m1:${stage.id}`, stage, issues);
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
      auditStageFields(`${seq.moduleId}:${stage.id}`, stage, issues);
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
    sequences: CONCEPT_SEQUENCE_REGISTRY,
    ieeeM1Stages: IEEE_M1_NORMAL_BIAS_SEQUENCE,
  });
}
