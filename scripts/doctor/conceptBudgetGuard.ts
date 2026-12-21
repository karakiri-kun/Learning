import { getMathCourseSpec, MATH_COURSE_IDS } from '../../src/data/courses/mathCourses.ts';
import { FOUNDATION_LAB_REGISTRY } from '../../src/components/math/foundationLabRegistry.tsx';
import { CONCEPT_SEQUENCE_REGISTRY } from '../../src/data/courses/conceptSequenceRegistry.ts';
import {
  CONCEPT_DAG,
  FOUNDATION_CONCEPT_META,
  type PedagogyConceptId,
} from '../../src/data/pedagogy/conceptDag.ts';

const MAX_CONCEPTS_PER_NON_PROGRESSIVE_LAB = 2;
const MAX_STAGES_PER_CONCEPT_SEQUENCE = 4;

function auditAcyclicDag(issues: string[]): void {
  const visiting = new Set<PedagogyConceptId>();
  const visited = new Set<PedagogyConceptId>();

  const dfs = (id: PedagogyConceptId, chain: PedagogyConceptId[]): void => {
    if (visited.has(id)) return;
    if (visiting.has(id)) {
      issues.push(`CONCEPT_DAG cycle detected: ${[...chain, id].join(' -> ')}.`);
      return;
    }
    const node = CONCEPT_DAG[id];
    if (!node) {
      issues.push(`CONCEPT_DAG references unknown concept "${id}".`);
      return;
    }
    visiting.add(id);
    for (const prereq of node.prerequisites) {
      dfs(prereq, [...chain, id]);
    }
    visiting.delete(id);
    visited.add(id);
  };

  for (const id of Object.keys(CONCEPT_DAG) as PedagogyConceptId[]) {
    dfs(id, []);
  }
}

/**
 * Automated Concept-Budget & Prerequisite-DAG Guard wired into Doctor Check [12].
 * Enforces:
 *   1. Acyclic CONCEPT_DAG with valid concept IDs.
 *   2. Every foundation lab has valid typed concept metadata in FOUNDATION_CONCEPT_META.
 *   3. Non-progressive foundation labs teach <= 2 concepts; labs teaching >= 3 must set progressiveDisclosure: true.
 *   4. Every live CONCEPT_SEQUENCE_REGISTRY entry has unique moduleId, 1..4 focused stages, and unique stage IDs.
 *   5. Walking each course Module 1..N, every foundation prerequisite exists in CONCEPT_DAG and obeys learner order.
 */
export function auditConceptBudgetAndDag(issues: string[]): void {
  auditAcyclicDag(issues);

  const foundationTaughtConcepts = new Set<PedagogyConceptId>();

  // 1. Validate every Foundation Lab entry's metadata, DAG refs & concept budget
  for (const lab of FOUNDATION_LAB_REGISTRY) {
    const meta = FOUNDATION_CONCEPT_META[lab.id];
    if (!meta || meta.teachesConcepts.length === 0) {
      issues.push(`Foundation lab "${lab.id}" is missing CONCEPT_DAG metadata in FOUNDATION_CONCEPT_META.`);
      continue;
    }
    for (const req of meta.requiresConcepts) {
      if (!CONCEPT_DAG[req]) {
        issues.push(`Foundation lab "${lab.id}" references unknown prerequisite "${req}" in CONCEPT_DAG.`);
      }
    }
    for (const c of meta.teachesConcepts) {
      if (!CONCEPT_DAG[c]) {
        issues.push(`Foundation lab "${lab.id}" references unknown concept "${c}" in CONCEPT_DAG.`);
      } else {
        foundationTaughtConcepts.add(c);
      }
    }
    if (!meta.progressiveDisclosure && meta.teachesConcepts.length > MAX_CONCEPTS_PER_NON_PROGRESSIVE_LAB) {
      issues.push(
        `Foundation lab "${lab.id}" teaches ${meta.teachesConcepts.length} concepts (> ${MAX_CONCEPTS_PER_NON_PROGRESSIVE_LAB}) without progressiveDisclosure: true.`
      );
    }
    if (meta.teachesConcepts.length >= 3 && !meta.progressiveDisclosure) {
      issues.push(
        `Foundation lab "${lab.id}" teaches ${meta.teachesConcepts.length} concepts and must opt into progressiveDisclosure: true.`
      );
    }
  }

  // 2. Validate every live declarative Visual Concept Sequence
  const seenSequenceModules = new Set<string>();
  for (const seq of CONCEPT_SEQUENCE_REGISTRY) {
    if (seenSequenceModules.has(seq.moduleId)) {
      issues.push(`CONCEPT_SEQUENCE_REGISTRY contains duplicate sequence for moduleId "${seq.moduleId}".`);
    }
    seenSequenceModules.add(seq.moduleId);

    if (seq.stages.length === 0) {
      issues.push(`Concept sequence "${seq.moduleId}" defines 0 stages.`);
      continue;
    }
    if (seq.stages.length > MAX_STAGES_PER_CONCEPT_SEQUENCE) {
      issues.push(
        `Concept sequence "${seq.moduleId}" has ${seq.stages.length} stages (max ${MAX_STAGES_PER_CONCEPT_SEQUENCE} focused stages per sequence).`
      );
    }
    const seenStageIds = new Set<string>();
    for (const stage of seq.stages) {
      if (!stage.id.trim()) {
        issues.push(`Concept sequence "${seq.moduleId}" has a stage with an empty id.`);
      } else if (seenStageIds.has(stage.id)) {
        issues.push(`Concept sequence "${seq.moduleId}" has duplicate stage id "${stage.id}".`);
      }
      seenStageIds.add(stage.id);
      if (!stage.shortLabel.trim()) {
        issues.push(`Concept sequence "${seq.moduleId}" stage "${stage.id}" has an empty shortLabel.`);
      }
    }
  }

  // 3. Course-wide learner-order Prerequisite-DAG walk (Module 1..N foundations)
  for (const courseId of MATH_COURSE_IDS) {
    const spec = getMathCourseSpec(courseId);
    const taught = new Set<PedagogyConceptId>();
    let hasPriorConceptSequence = false;

    for (const mod of spec.modules) {
      const modFoundations = FOUNDATION_LAB_REGISTRY
        .filter((f) => f.moduleId === mod.id)
        .sort((a, b) => a.order - b.order);

      for (const lab of modFoundations) {
        const meta = FOUNDATION_CONCEPT_META[lab.id];
        if (!meta) continue;
        for (const req of meta.requiresConcepts) {
          if (!taught.has(req) && (foundationTaughtConcepts.has(req) || !hasPriorConceptSequence)) {
            issues.push(
              `Prerequisite leap in "${courseId}/${mod.id}" foundation "${lab.id}": requires "${req}" before it is taught.`
            );
          }
        }
        // Progressive labs unlock concepts sequentially inside the lab
        for (const c of meta.teachesConcepts) {
          for (const dagReq of CONCEPT_DAG[c]?.prerequisites ?? []) {
            if (!taught.has(dagReq) && (foundationTaughtConcepts.has(dagReq) || !hasPriorConceptSequence)) {
              issues.push(
                `DAG order violation in "${courseId}/${mod.id}" foundation "${lab.id}": concept "${c}" requires "${dagReq}" before it is taught.`
              );
            }
          }
          taught.add(c);
        }
      }

      if (seenSequenceModules.has(mod.id)) {
        hasPriorConceptSequence = true;
      }
    }
  }
}
