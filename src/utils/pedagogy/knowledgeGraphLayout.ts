import { COURSE_CATALOG } from '../../data/courseSummaryCatalog.ts';
import { getMathPlannerModules } from '../../data/courseModuleCatalog.ts';
import { LESSON_META_INDEX } from '../../data/lessonMetaIndex.ts';
import { CONCEPT_DAG, FOUNDATION_CONCEPT_META, type PedagogyConceptId } from '../../data/pedagogy/conceptDag.ts';
import { CROSS_COURSE_CALLBACKS } from '../../data/pedagogy/crossCourseCallbacks.ts';
import type { CourseId, MathCourseId, MathCourseProgress } from '../../types/course.ts';

export type KnowledgeNodeStatus = 'mastered' | 'fading' | 'ready' | 'locked';
export type KnowledgeEdgeKind = 'prerequisite' | 'bridge';

export interface KnowledgeCrossCourseLink {
  readonly targetNodeId: string; readonly targetCourseId: CourseId; readonly targetTitle: string;
  readonly label: string; readonly reason: string;
}

export interface KnowledgeGraphNode {
  readonly id: string; readonly courseId: CourseId; readonly courseTitle: string; readonly accentColor: string;
  readonly title: string; readonly shortTitle: string; readonly subtitle: string;
  readonly moduleId?: string; readonly lessonId?: number;
  readonly status: KnowledgeNodeStatus; readonly completedCount: number; readonly totalCount: number;
  readonly prerequisites: readonly string[]; readonly conceptIds: readonly PedagogyConceptId[];
  readonly conceptLabels: readonly string[]; readonly isFoundation: boolean;
  readonly crossCourseLinks: readonly KnowledgeCrossCourseLink[];
  readonly layer: number; readonly lane: number; readonly x: number; readonly y: number; readonly width: number; readonly height: number;
}

export interface KnowledgeGraphEdge {
  readonly id: string; readonly sourceId: string; readonly targetId: string;
  readonly kind: KnowledgeEdgeKind; readonly label?: string; readonly path: string;
}

export interface KnowledgeCourseLane {
  readonly courseId: CourseId; readonly title: string; readonly shortTitle: string; readonly accentColor: string;
  readonly lane: number; readonly y: number; readonly height: number; readonly masteredCount: number; readonly totalNodes: number;
}

export interface KnowledgeGraphLayout {
  readonly nodes: readonly KnowledgeGraphNode[];
  readonly edges: readonly KnowledgeGraphEdge[];
  readonly lanes: readonly KnowledgeCourseLane[];
  readonly bounds: { readonly width: number; readonly height: number };
  readonly counts: Readonly<Record<KnowledgeNodeStatus, number>>;
}

export interface BuildKnowledgeGraphInput {
  readonly completedLessons?: readonly number[];
  readonly mathProgressByCourse?: Partial<Record<MathCourseId, MathCourseProgress>>;
  readonly fsrsDueItemIds?: ReadonlySet<string> | readonly string[];
  readonly courseFilter?: CourseId | 'all';
  readonly includeBridges?: boolean;
}

export const NODE_WIDTH = 176, NODE_HEIGHT = 56;
const COL_SPACING = 224, LANE_HEIGHT = 104, PAD_LEFT = 176, PAD_TOP = 32, PAD_RIGHT = 64, PAD_BOTTOM = 40;

const CONCEPT_PREFIX_TO_COURSE: ReadonlyArray<readonly [string, CourseId]> = [
  ['ieee-', 'ieee754'], ['prob-', 'probability'], ['la-', 'linear-algebra'],
  ['sns-', 'signals-systems'], ['mp-', 'microprocessor'], ['em-', 'engineering-math'],
];

const CURATED_BRIDGES: ReadonlyArray<readonly [string, string, string, string]> = [
  ['rust-l9', 'ieee-m1', 'Binary Fractions → IEEE 754', 'Rust binary fractions & hex nibbles underpin IEEE 754 normalization and bias.'],
  ['rust-l10', 'ieee-m2', 'Rust .to_bits() ↔ binary32/64', 'Bit shifts and `.to_bits()` unpack the exact 1|8|23 and 1|11|52 IEEE 754 fields.'],
  ['rust-l10', 'mp-m2', 'Bitmasks ↔ GPIO Registers', 'Shift/mask patterns (`<<`, `&`, `|`) govern both Rust bit manipulation and GPIO registers.'],
  ['rust-l13', 'ieee-m3', 'Subnormals & Signed Zero', 'Rust subnormal quanta exercises mirror IEEE 754 gradual underflow and ULP spacing.'],
  ['la-m3', 'prob-m6', 'Cosine Angle ↔ Correlation ρ', 'Vector correlation in VMLS is the geometric counterpart of statistical covariance and correlation.'],
  ['la-m4', 'sns-m8', 'Toeplitz Matrix ↔ Convolution', 'Toeplitz matrix multiplication in Linear Algebra implements discrete-time LTI convolution.'],
  ['sns-m11', 'la-m1', 'DFT Basis ↔ Inner Products', 'DFT/FFT projects signals onto orthogonal complex exponential basis vectors via inner products.'],
  ['prob-m10', 'la-m6', 'Markov Pⁿ ↔ Linear Dynamics', 'Markov chain state evolution πPⁿ is a row-stochastic linear dynamical system.'],
  ['prob-m8', 'la-m7', 'MMSE ↔ Least Squares', 'Linear MMSE estimation solves the same orthogonal projection problem as Least Squares.'],
];

const FOUNDATION_CONCEPTS = new Set<PedagogyConceptId>(
  Object.values(FOUNDATION_CONCEPT_META).flatMap((m) => m.teachesConcepts)
);

function conceptsForCourse(courseId: CourseId): PedagogyConceptId[] {
  const pair = CONCEPT_PREFIX_TO_COURSE.find(([, cid]) => cid === courseId);
  return pair ? (Object.keys(CONCEPT_DAG) as PedagogyConceptId[]).filter((id) => id.startsWith(pair[0])) : [];
}

function hasDueItem(dueSet: ReadonlySet<string>, courseId: CourseId, nodeId: string, items: readonly string[]): boolean {
  if (dueSet.size === 0) return false;
  if (dueSet.has(nodeId) || dueSet.has(`${courseId}:${nodeId}`)) return true;
  return items.some((id) => dueSet.has(id) || dueSet.has(`${courseId}:${id}`));
}

function computeLayers(ids: readonly string[], prereqMap: ReadonlyMap<string, readonly string[]>): Map<string, number> {
  const memo = new Map<string, number>();
  const visiting = new Set<string>();
  const visit = (id: string): number => {
    const hit = memo.get(id);
    if (hit !== undefined) return hit;
    if (visiting.has(id)) return 0;
    visiting.add(id);
    let maxP = -1;
    for (const p of prereqMap.get(id) ?? []) {
      if (prereqMap.has(p)) maxP = Math.max(maxP, visit(p));
    }
    visiting.delete(id);
    const layer = maxP + 1;
    memo.set(id, layer);
    return layer;
  };
  ids.forEach(visit);
  return memo;
}

function edgePath(src: KnowledgeGraphNode, dst: KnowledgeGraphNode, kind: KnowledgeEdgeKind): string {
  if (kind === 'prerequisite') {
    const x1 = src.x + src.width, y1 = src.y + src.height / 2, x2 = dst.x, y2 = dst.y + dst.height / 2;
    const dx = Math.max(28, (x2 - x1) * 0.5);
    return `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`;
  }
  const down = dst.y >= src.y;
  const sx = src.x + src.width / 2, sy = down ? src.y + src.height : src.y;
  const tx = dst.x + dst.width / 2, ty = down ? dst.y : dst.y + dst.height;
  const dy = Math.max(36, Math.abs(ty - sy) * 0.45);
  return `M ${sx} ${sy} C ${sx} ${down ? sy + dy : sy - dy}, ${tx} ${down ? ty - dy : ty + dy}, ${tx} ${ty}`;
}

export function buildKnowledgeGraphLayout(input: BuildKnowledgeGraphInput = {}): KnowledgeGraphLayout {
  const completedLessons = new Set(input.completedLessons ?? []);
  const mathProgress = input.mathProgressByCourse ?? {};
  const dueSet = input.fsrsDueItemIds
    ? input.fsrsDueItemIds instanceof Set ? input.fsrsDueItemIds : new Set(input.fsrsDueItemIds)
    : new Set<string>();
  const courseFilter = input.courseFilter ?? 'all';
  const includeBridges = input.includeBridges ?? true;

  const rawNodes = COURSE_CATALOG.flatMap((course) => {
    if (course.id === 'rust') {
      return LESSON_META_INDEX.map((lesson, idx) => {
        const id = `rust-l${lesson.id}`;
        const done = completedLessons.has(lesson.id);
        return {
          id, courseId: 'rust' as CourseId, courseTitle: course.shortTitle, accentColor: course.accentColor,
          title: lesson.title, shortTitle: `L${lesson.id} · ${lesson.shortLabel}`, subtitle: `${lesson.sectionRef} · Lesson ${lesson.id}`,
          lessonId: lesson.id as number | undefined, moduleId: undefined as string | undefined,
          completedCount: done ? lesson.tasks.length : 0, totalCount: lesson.tasks.length,
          isCompleted: done, isFading: hasDueItem(dueSet, 'rust', id, [String(lesson.id), ...lesson.tasks.map((t) => t.id)]),
          prerequisites: idx > 0 ? [`rust-l${LESSON_META_INDEX[idx - 1].id}`] : [],
          conceptIds: [] as PedagogyConceptId[], isFoundation: idx === 0,
        };
      });
    }
    const mods = getMathPlannerModules(course.id);
    const prog = mathProgress[course.id];
    const doneSet = new Set([...(prog?.completedProblemIds ?? []), ...(prog?.passedTrapIds ?? [])]);
    const cConcepts = conceptsForCourse(course.id);
    const perMod = mods.length > 0 ? Math.ceil(cConcepts.length / mods.length) : 0;
    return mods.map((mod, idx) => {
      const items = [...mod.problemIds, ...mod.trapIds];
      const completedCount = items.filter((item) => doneSet.has(item)).length;
      const slice = perMod > 0 ? cConcepts.slice(idx * perMod, (idx + 1) * perMod) : [];
      return {
        id: mod.id, courseId: course.id as CourseId, courseTitle: course.shortTitle, accentColor: course.accentColor,
        title: mod.title, shortTitle: `M${mod.number} · ${mod.shortTitle}`, subtitle: `${course.courseCode} · ${mod.weekLabel}`,
        lessonId: undefined as number | undefined, moduleId: mod.id as string | undefined,
        completedCount, totalCount: items.length,
        isCompleted: items.length > 0 && completedCount >= items.length,
        isFading: hasDueItem(dueSet, course.id, mod.id, items),
        prerequisites: idx > 0 ? [mods[idx - 1].id] : [],
        conceptIds: slice, isFoundation: idx === 0 || slice.some((cid) => FOUNDATION_CONCEPTS.has(cid)),
      };
    });
  });

  const rawById = new Map(rawNodes.map((n) => [n.id, n]));
  const statusById = new Map<string, KnowledgeNodeStatus>();
  for (const n of rawNodes) {
    if (n.isFading) statusById.set(n.id, 'fading');
    else if (n.isCompleted) statusById.set(n.id, 'mastered');
    else {
      const ok = n.prerequisites.every((pid) => statusById.get(pid) === 'mastered' || statusById.get(pid) === 'fading');
      statusById.set(n.id, ok || n.completedCount > 0 ? 'ready' : 'locked');
    }
  }

  const bridges: Array<{ id: string; sourceId: string; targetId: string; label: string; reason: string }> = [];
  const seenPairs = new Set<string>();
  const addBridge = (sourceId: string, targetId: string, label: string, reason: string) => {
    if (!rawById.has(sourceId) || !rawById.has(targetId) || sourceId === targetId) return;
    const key = sourceId < targetId ? `${sourceId}<->${targetId}` : `${targetId}<->${sourceId}`;
    if (seenPairs.has(key)) return;
    seenPairs.add(key);
    bridges.push({ id: `bridge-${sourceId}-${targetId}`, sourceId, targetId, label, reason });
  };
  CROSS_COURSE_CALLBACKS.forEach((cb) => addBridge(cb.jumpModuleId, cb.targetModuleId, cb.title, cb.message));
  CURATED_BRIDGES.forEach(([s, t, label, reason]) => addBridge(s, t, label, reason));

  const linksByNode = new Map<string, KnowledgeCrossCourseLink[]>();
  const linkPair = (from: string, to: string, label: string, reason: string) => {
    const dst = rawById.get(to);
    if (!dst) return;
    const list = linksByNode.get(from) ?? [];
    list.push({ targetNodeId: to, targetCourseId: dst.courseId, targetTitle: dst.shortTitle, label, reason });
    linksByNode.set(from, list);
  };
  bridges.forEach((b) => { linkPair(b.sourceId, b.targetId, b.label, b.reason); linkPair(b.targetId, b.sourceId, b.label, b.reason); });

  const visibleRaw = courseFilter === 'all' ? rawNodes : rawNodes.filter((n) => n.courseId === courseFilter);
  const layers = computeLayers(visibleRaw.map((n) => n.id), new Map(visibleRaw.map((n) => [n.id, n.prerequisites])));
  const activeCourses = COURSE_CATALOG.filter((c) => courseFilter === 'all' || c.id === courseFilter);
  const laneMap = new Map<CourseId, number>(activeCourses.map((c, i) => [c.id, i]));

  const nodes: KnowledgeGraphNode[] = visibleRaw.map((r) => {
    const layer = layers.get(r.id) ?? 0;
    const lane = laneMap.get(r.courseId) ?? 0;
    return {
      id: r.id, courseId: r.courseId, courseTitle: r.courseTitle, accentColor: r.accentColor,
      title: r.title, shortTitle: r.shortTitle, subtitle: r.subtitle,
      ...(r.moduleId ? { moduleId: r.moduleId } : {}), ...(r.lessonId !== undefined ? { lessonId: r.lessonId } : {}),
      status: statusById.get(r.id) ?? 'locked', completedCount: r.completedCount, totalCount: r.totalCount,
      prerequisites: r.prerequisites, conceptIds: r.conceptIds,
      conceptLabels: r.conceptIds.map((cid) => CONCEPT_DAG[cid]?.label ?? cid),
      isFoundation: r.isFoundation, crossCourseLinks: linksByNode.get(r.id) ?? [],
      layer, lane, x: PAD_LEFT + layer * COL_SPACING, y: PAD_TOP + lane * LANE_HEIGHT + (LANE_HEIGHT - NODE_HEIGHT) / 2,
      width: NODE_WIDTH, height: NODE_HEIGHT,
    };
  });

  const nodeById = new Map(nodes.map((n) => [n.id, n]));
  const edges: KnowledgeGraphEdge[] = [];
  for (const n of nodes) {
    for (const pid of n.prerequisites) {
      const src = nodeById.get(pid);
      if (src) edges.push({ id: `prereq-${src.id}-${n.id}`, sourceId: src.id, targetId: n.id, kind: 'prerequisite', path: edgePath(src, n, 'prerequisite') });
    }
  }
  if (includeBridges) {
    for (const b of bridges) {
      const src = nodeById.get(b.sourceId), dst = nodeById.get(b.targetId);
      if (src && dst) edges.push({ id: b.id, sourceId: src.id, targetId: dst.id, kind: 'bridge', label: b.label, path: edgePath(src, dst, 'bridge') });
    }
  }

  const lanes: KnowledgeCourseLane[] = activeCourses.map((c, lane) => {
    const laneNodes = nodes.filter((n) => n.courseId === c.id);
    return {
      courseId: c.id, title: c.title, shortTitle: c.shortTitle, accentColor: c.accentColor, lane,
      y: PAD_TOP + lane * LANE_HEIGHT, height: LANE_HEIGHT,
      masteredCount: laneNodes.filter((n) => n.status === 'mastered' || n.status === 'fading').length,
      totalNodes: laneNodes.length,
    };
  });

  const maxLayer = nodes.reduce((m, n) => Math.max(m, n.layer), 0);
  const counts: Record<KnowledgeNodeStatus, number> = { mastered: 0, fading: 0, ready: 0, locked: 0 };
  nodes.forEach((n) => { counts[n.status] += 1; });

  return {
    nodes, edges, lanes, counts,
    bounds: { width: PAD_LEFT + (maxLayer + 1) * COL_SPACING + PAD_RIGHT, height: PAD_TOP + activeCourses.length * LANE_HEIGHT + PAD_BOTTOM },
  };
}
