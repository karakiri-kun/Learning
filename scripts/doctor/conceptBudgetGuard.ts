import { getMathCourseSpec, MATH_COURSE_IDS } from '../../src/data/courses/mathCourses.ts';
import { FOUNDATION_LAB_REGISTRY } from '../../src/components/math/foundationLabRegistry.tsx';
import {
  MODULE_BRIDGE_REGISTRY,
  resolveBridgeSteps,
} from '../../src/components/math/moduleBridgeRegistry.ts';
import {
  BRIDGE_STEP_CONCEPT_META,
  CONCEPT_DAG,
  FOUNDATION_CONCEPT_META,
  type PedagogyConceptId,
} from '../../src/data/pedagogy/conceptDag.ts';

const MAX_CONCEPTS_PER_NON_PROGRESSIVE_LAB = 2;
const MAX_CONCEPTS_PER_BRIDGE_STEP = 2;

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
 *   2. Every foundation lab & bridge step has typed concept metadata.
 *   3. Non-progressive foundation labs teach <= 2 concepts; labs teaching >= 3 must set progressiveDisclosure: true.
 *   4. Every bridge micro-step teaches <= 2 concepts.
 *   5. Walking each course Module 1..N (foundations -> bridges), every prerequisite is taught before use.
 */
export function auditConceptBudgetAndDag(issues: string[]): void {
  auditAcyclicDag(issues);

  // 1. Validate every Foundation Lab entry's metadata & concept budget
  for (const lab of FOUNDATION_LAB_REGISTRY) {
    const meta = FOUNDATION_CONCEPT_META[lab.id];
    if (!meta || meta.teachesConcepts.length === 0) {
      issues.push(`Foundation lab "${lab.id}" is missing CONCEPT_DAG metadata in FOUNDATION_CONCEPT_META.`);
      continue;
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

  // 2. Validate every Module Bridge's micro-step metadata & atomic concept budget
  for (const bridge of MODULE_BRIDGE_REGISTRY) {
    const steps = resolveBridgeSteps(bridge);
    const metaSteps = BRIDGE_STEP_CONCEPT_META[bridge.moduleId];
    if (!metaSteps || metaSteps.length !== steps.length) {
      issues.push(
        `Module bridge "${bridge.moduleId}" has ${steps.length} step(s) but BRIDGE_STEP_CONCEPT_META defines ${metaSteps?.length ?? 0}.`
      );
      continue;
    }
    metaSteps.forEach((stepMeta, idx) => {
      if (stepMeta.teachesConcepts.length === 0) {
        issues.push(`Bridge "${bridge.moduleId}" step ${idx + 1} teaches 0 concepts.`);
      }
      if (stepMeta.teachesConcepts.length > MAX_CONCEPTS_PER_BRIDGE_STEP) {
        issues.push(
          `Bridge "${bridge.moduleId}" step ${idx + 1} ("${steps[idx].title}") teaches ${stepMeta.teachesConcepts.length} concepts (max ${MAX_CONCEPTS_PER_BRIDGE_STEP}).`
        );
      }
    });
  }

  // 3. Course-wide learner-order Prerequisite-DAG walk (Module 1..N -> foundations -> bridges)
  for (const courseId of MATH_COURSE_IDS) {
    const spec = getMathCourseSpec(courseId);
    const taught = new Set<PedagogyConceptId>();

    for (const mod of spec.modules) {
      const modFoundations = FOUNDATION_LAB_REGISTRY
        .filter((f) => f.moduleId === mod.id)
        .sort((a, b) => a.order - b.order);

      for (const lab of modFoundations) {
        const meta = FOUNDATION_CONCEPT_META[lab.id];
        if (!meta) continue;
        for (const req of meta.requiresConcepts) {
          if (!taught.has(req)) {
            issues.push(
              `Prerequisite leap in "${courseId}/${mod.id}" foundation "${lab.id}": requires "${req}" before it is taught.`
            );
          }
        }
        // Progressive labs unlock concepts sequentially inside the lab
        for (const c of meta.teachesConcepts) {
          for (const dagReq of CONCEPT_DAG[c]?.prerequisites ?? []) {
            if (!taught.has(dagReq)) {
              issues.push(
                `DAG order violation in "${courseId}/${mod.id}" foundation "${lab.id}": concept "${c}" requires "${dagReq}" before it is taught.`
              );
            }
          }
          taught.add(c);
        }
      }

      const modBridges = MODULE_BRIDGE_REGISTRY.filter((b) => b.moduleId === mod.id);
      for (const bridge of modBridges) {
        const metaSteps = BRIDGE_STEP_CONCEPT_META[bridge.moduleId] ?? [];
        metaSteps.forEach((stepMeta, idx) => {
          for (const req of stepMeta.requiresConcepts) {
            if (!taught.has(req)) {
              issues.push(
                `Prerequisite leap in "${courseId}/${mod.id}" bridge step ${idx + 1}: requires "${req}" before it is taught.`
              );
            }
          }
          for (const c of stepMeta.teachesConcepts) {
            for (const dagReq of CONCEPT_DAG[c]?.prerequisites ?? []) {
              if (!taught.has(dagReq)) {
                issues.push(
                  `DAG order violation in "${courseId}/${mod.id}" bridge step ${idx + 1}: concept "${c}" requires "${dagReq}" before it is taught.`
                );
              }
            }
            taught.add(c);
          }
        });
      }
    }
  }
}
