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
import { INTERPRETIVE_COURSES } from '../../src/data/interpretive/interpretiveCourseRegistry.ts';
import type { InterpretiveCourseSpec } from '../../src/types/interpretive.ts';
import { getFadedExampleCheck } from '../../src/utils/math/fadedExampleChecks.ts';

const VALID_VISUAL_KINDS: ReadonlySet<ConceptVisualScene['kind']> = new Set([
  'bit-partition',
  'zone-number-line',
  'switch-bar',
  'decision-flow',
  'symbol-overlay',
  'outcome-grid',
  'transform-plot',
  'assembly-pipeline',
]);

export const MANIPULABLE_VISUAL_KINDS: ReadonlySet<ConceptVisualScene['kind']> = new Set([
  'bit-partition',
  'zone-number-line',
  'switch-bar',
  'outcome-grid',
  'transform-plot',
  'assembly-pipeline',
]);

export const MIN_MANIPULABLE_RATIO = 0.65;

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
export const MIN_ASSEMBLY_PIPELINE_STAGES: number = REQUIRED_VISUAL_MODULE_IDS.length;

export const REQUIRED_TOPIC1_SYNTHESIS_IDS: readonly string[] = [
  ...ALL_MATH_COURSES.map((course) => course.modules[0]?.id).filter(
    (id): id is string => Boolean(id)
  ),
  ...(REQUIRED_RUST_MODULE_IDS[0] ? [REQUIRED_RUST_MODULE_IDS[0]] : []),
];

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

  // Domain-Agnostic BitPartitionStrip Guard: non-hardware modules must supply visual.unitLabel
  const isHardwareModule =
    moduleId.startsWith('ieee-') ||
    moduleId.startsWith('mp-') ||
    moduleId.startsWith('rust-');
  if (
    stage.visual?.kind === 'bit-partition' &&
    !isHardwareModule &&
    (!stage.visual.unitLabel || stage.visual.unitLabel.trim().length === 0)
  ) {
    issues.push(
      `Domain-agnostic BitPartitionStrip guard failed for "${label}": non-hardware bit-partition stage must define visual.unitLabel to prevent "colored bit boxes" copy leaks.`
    );
  }

  // Assembly Pipeline Synthesis Guard
  if (stage.visual?.kind === 'assembly-pipeline') {
    const { presets } = stage.visual;
    if (!presets || presets.length === 0) {
      issues.push(`Assembly pipeline "${label}" must define at least 1 preset.`);
    } else {
      for (const preset of presets) {
        if (!preset.steps || preset.steps.length < 3) {
          issues.push(
            `Assembly pipeline "${label}" preset "${preset.id}" must have at least 3 steps.`
          );
        } else {
          for (const step of preset.steps) {
            if (!step.sourceCallback || step.sourceCallback.trim().length === 0) {
              issues.push(
                `Assembly pipeline "${label}" preset "${preset.id}" step "${step.id}" has empty sourceCallback.`
              );
            }
            if (!step.choices || !step.choices.some((c) => c.isCorrect)) {
              issues.push(
                `Assembly pipeline "${label}" preset "${preset.id}" step "${step.id}" must have at least 1 correct choice.`
              );
            }
          }
        }
        if (!preset.finalChambers || preset.finalChambers.length < 2) {
          issues.push(
            `Assembly pipeline "${label}" preset "${preset.id}" must have at least 2 finalChambers.`
          );
        }
      }
    }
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

export function countVisualPrimitives(
  sequences: readonly ModuleConceptSequence[],
  ieeeM1Stages: readonly ConceptStageSpec[]
): {
  readonly totalStages: number;
  readonly manipulableStages: number;
  readonly manipulablePct: number;
  readonly byKind: Record<string, number>;
} {
  let totalStages = 0;
  let manipulableStages = 0;
  const byKind: Record<string, number> = {};
  const record = (stage: ConceptStageSpec) => {
    totalStages += 1;
    const kind = stage.visual?.kind;
    if (kind) {
      byKind[kind] = (byKind[kind] ?? 0) + 1;
      if (MANIPULABLE_VISUAL_KINDS.has(kind)) manipulableStages += 1;
    }
  };
  for (const stage of ieeeM1Stages) record(stage);
  for (const seq of sequences) {
    for (const stage of seq.stages) record(stage);
  }
  const manipulablePct = totalStages > 0 ? Math.round((manipulableStages / totalStages) * 100) : 0;
  return { totalStages, manipulableStages, manipulablePct, byKind };
}

/**
 * Pure audit helper for Doctor Check [14]: Pedagogical Readiness & Jargon Gate.
 */
export function auditPedagogySequences(input: {
  readonly sequences: readonly ModuleConceptSequence[];
  readonly ieeeM1Stages: readonly ConceptStageSpec[];
  readonly requiredModuleIds?: readonly string[];
  readonly requiredIeeeModuleIds?: readonly string[];
  readonly requiredTopic1SynthesisIds?: readonly string[];
  readonly minManipulableRatio?: number;
  readonly minAssemblyPipelineStages?: number;
  readonly fadedExampleCheckLookup?: (moduleId: string) => unknown;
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

  const seenRegistryIds = new Set<string>();
  for (const seq of input.sequences) {
    const isIeeeM1Assembly =
      seq.moduleId === 'ieee-m1' &&
      !seenRegistryIds.has('ieee-m1') &&
      seq.stages.some((s) => s.visual?.kind === 'assembly-pipeline');
    if (seenRegistryIds.has(seq.moduleId) || (coveredIds.has(seq.moduleId) && !isIeeeM1Assembly)) {
      issues.push(`Duplicate visual concept sequence registered for module "${seq.moduleId}".`);
    }
    seenRegistryIds.add(seq.moduleId);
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

  const effectiveSynthesisIds =
    input.requiredTopic1SynthesisIds ??
    (input.requiredModuleIds || input.requiredIeeeModuleIds ? [] : requiredIds);
  for (const topicId of effectiveSynthesisIds) {
    const hasPipelineInRegistry = input.sequences.some(
      (seq) =>
        seq.moduleId === topicId &&
        seq.stages.some((stage) => stage.visual?.kind === 'assembly-pipeline')
    );
    const hasPipelineInIeeeM1 =
      topicId === 'ieee-m1' &&
      input.ieeeM1Stages.some((stage) => stage.visual?.kind === 'assembly-pipeline');
    if (!hasPipelineInRegistry && !hasPipelineInIeeeM1) {
      issues.push(
        `Universal synthesis gate failed: "${topicId}" is missing an assembly-pipeline synthesis stage.`
      );
    }
  }

  const stats = countVisualPrimitives(input.sequences, input.ieeeM1Stages);
  const effectiveMinPipelines =
    input.minAssemblyPipelineStages ??
    (input.requiredModuleIds || input.requiredIeeeModuleIds ? 0 : MIN_ASSEMBLY_PIPELINE_STAGES);
  if (effectiveMinPipelines > 0) {
    const pipelineCount = stats.byKind['assembly-pipeline'] ?? 0;
    if (pipelineCount < effectiveMinPipelines) {
      issues.push(
        `Assembly pipeline synthesis gate failed: found ${pipelineCount} assembly-pipeline stages; minimum required is ${effectiveMinPipelines}.`
      );
    }
  }

  // Math assembly-pipeline -> fadedExampleCheck 100% parity guard
  const lookupFaded = input.fadedExampleCheckLookup ?? getFadedExampleCheck;
  const checkFadedParity =
    Boolean(input.fadedExampleCheckLookup) ||
    (!input.requiredModuleIds && !input.requiredIeeeModuleIds);
  if (checkFadedParity) {
    const mathPipelineIds = new Set<string>();
    if (input.ieeeM1Stages.some((s) => s.visual?.kind === 'assembly-pipeline')) {
      mathPipelineIds.add('ieee-m1');
    }
    for (const seq of input.sequences) {
      if (
        !seq.moduleId.startsWith('rust-') &&
        seq.stages.some((s) => s.visual?.kind === 'assembly-pipeline')
      ) {
        mathPipelineIds.add(seq.moduleId);
      }
    }
    for (const moduleId of mathPipelineIds) {
      if (!lookupFaded(moduleId)) {
        issues.push(
          `Faded example parity gate failed: Math module "${moduleId}" has an assembly-pipeline synthesis stage but no getFadedExampleCheck("${moduleId}") entry.`
        );
      }
    }
  }

  const effectiveMinRatio =
    input.minManipulableRatio ??
    (input.requiredModuleIds || input.requiredIeeeModuleIds ? 0 : MIN_MANIPULABLE_RATIO);
  if (effectiveMinRatio > 0) {
    const ratio = stats.totalStages > 0 ? stats.manipulableStages / stats.totalStages : 0;
    if (ratio < effectiveMinRatio) {
      issues.push(
        `Manipulable visual ratio gate failed: ${stats.manipulableStages}/${stats.totalStages} stages (${(ratio * 100).toFixed(1)}%) are manipulable; minimum required is ${(effectiveMinRatio * 100).toFixed(0)}%.`
      );
    }
  }

  return issues;
}

const QUIZMASTER_LANGUAGE_REGEX =
  /\b(correct answer|incorrect answer|wrong answer|verify answer|0\/5 solved)\b/i;

/**
 * Dual-track enforcement guard for Interpretive courses: ensures every topic
 * carries primary passage metadata, >= 2 glosses, >= 2 lenses, >= 2 Socratic
 * prompts, and zero convergent quizmaster verdict phrasing.
 */
export function auditInterpretiveCourses(courses: readonly InterpretiveCourseSpec[]): string[] {
  const issues: string[] = [];
  for (const course of courses) {
    const checkCopy = (label: string, text: string) => {
      const hit = text.match(QUIZMASTER_LANGUAGE_REGEX);
      if (hit) {
        issues.push(
          `Interpretive quizmaster guard failed for ${label}: contains "${hit[0]}".`
        );
      }
    };
    checkCopy(`course "${course.courseId}" title`, course.title);
    checkCopy(`course "${course.courseId}" description`, course.description);

    for (const topic of course.topics) {
      const label = `${course.courseId}:${topic.id}`;
      if (!topic.openingIntuitionPrompt.trim()) {
        issues.push(`Interpretive topic "${label}" has empty openingIntuitionPrompt.`);
      }
      if (!topic.passage.sourceCitation.trim()) {
        issues.push(`Interpretive topic "${label}" has empty passage.sourceCitation.`);
      }
      if (topic.passage.paragraphs.length === 0 || topic.passage.paragraphs.every((p) => !p.trim())) {
        issues.push(`Interpretive topic "${label}" has empty passage.paragraphs.`);
      }
      if (topic.passage.glosses.length < 2) {
        issues.push(`Interpretive topic "${label}" must define at least 2 glosses.`);
      }
      if (topic.lenses.length < 2) {
        issues.push(`Interpretive topic "${label}" must define at least 2 tension lenses.`);
      }
      if (topic.socraticPrompts.length < 2) {
        issues.push(`Interpretive topic "${label}" must define at least 2 socraticPrompts.`);
      }

      checkCopy(`${label} title`, topic.title);
      checkCopy(`${label} subtitle`, topic.subtitle);
      checkCopy(`${label} openingIntuitionPrompt`, topic.openingIntuitionPrompt);
      checkCopy(`${label} passage.title`, topic.passage.title);
      checkCopy(`${label} passage.sourceCitation`, topic.passage.sourceCitation);
      topic.passage.paragraphs.forEach((p, idx) => checkCopy(`${label} paragraph[${idx}]`, p));
      topic.passage.glosses.forEach((g) => {
        checkCopy(`${label} gloss[${g.id}].plainContext`, g.plainContext);
        checkCopy(`${label} gloss[${g.id}].tensionNote`, g.tensionNote);
      });
      topic.lenses.forEach((l) => {
        checkCopy(`${label} lens[${l.id}].label`, l.label);
        checkCopy(`${label} lens[${l.id}].question`, l.question);
        checkCopy(`${label} lens[${l.id}].angle`, l.angle);
      });
      topic.socraticPrompts.forEach((s, idx) => checkCopy(`${label} socraticPrompt[${idx}]`, s));
    }
  }
  return issues;
}

export function auditPedagogicalReadiness(): string[] {
  return [
    ...auditPedagogySequences({
      sequences: ALL_CONCEPT_SEQUENCES,
      ieeeM1Stages: IEEE_M1_NORMAL_BIAS_SEQUENCE,
      minManipulableRatio: MIN_MANIPULABLE_RATIO,
      minAssemblyPipelineStages: MIN_ASSEMBLY_PIPELINE_STAGES,
    }),
    ...auditInterpretiveCourses(INTERPRETIVE_COURSES),
  ];
}

export interface PedagogyAuditSummary {
  readonly checkedModules: number;
  readonly requiredModules: number;
  readonly assemblyPipelineStages: number;
  readonly rustModules: number;
  readonly courseCount: number;
  readonly manipulableStages: number;
  readonly totalStages: number;
  readonly manipulablePct: number;
  readonly issues: string[];
}

export function getPedagogyAuditSummary(): PedagogyAuditSummary {
  const covered = new Set<string>(ALL_CONCEPT_SEQUENCES.map((s) => s.moduleId));
  if (IEEE_M1_NORMAL_BIAS_SEQUENCE.length > 0) covered.add('ieee-m1');
  const checkedModules = REQUIRED_VISUAL_MODULE_IDS.filter((id) => covered.has(id)).length;
  const stats = countVisualPrimitives(ALL_CONCEPT_SEQUENCES, IEEE_M1_NORMAL_BIAS_SEQUENCE);
  return {
    checkedModules,
    requiredModules: REQUIRED_VISUAL_MODULE_IDS.length,
    assemblyPipelineStages: stats.byKind['assembly-pipeline'] ?? 0,
    rustModules: RUST_CONCEPT_SEQUENCE_REGISTRY.length,
    courseCount: REQUIRED_TOTAL_COURSE_COUNT,
    manipulableStages: stats.manipulableStages,
    totalStages: stats.totalStages,
    manipulablePct: stats.manipulablePct,
    issues: auditPedagogicalReadiness(),
  };
}
