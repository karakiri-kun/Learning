import { COURSE_CATALOG } from '../../data/courseSummaryCatalog.ts';
import { getMathPlannerModules } from '../../data/courseModuleCatalog.ts';
import { LESSON_META_INDEX } from '../../data/lessonMetaIndex.ts';
import { CONCEPT_DAG, FOUNDATION_CONCEPT_META, type PedagogyConceptId } from '../../data/pedagogy/conceptDag.ts';
import { CROSS_COURSE_CALLBACKS } from '../../data/pedagogy/crossCourseCallbacks.ts';
import type { CourseId, MathCourseId, MathCourseProgress } from '../../types/course.ts';

export type KnowledgeNodeStatus = 'mastered' | 'fading' | 'ready' | 'locked';
export type KnowledgeEdgeKind = 'prerequisite' | 'bridge';
export type KnowledgeGraphLayoutMode = 'constellation' | 'track';

export interface KnowledgeCrossCourseLink {
  readonly targetNodeId: string; readonly targetCourseId: CourseId; readonly targetTitle: string;
  readonly label: string; readonly reason: string;
}

export interface KnowledgeGraphNode {
  readonly id: string; readonly courseId: CourseId; readonly courseTitle: string; readonly accentColor: string;
  readonly code: string; readonly title: string; readonly shortTitle: string; readonly shortLabel: string; readonly subtitle: string;
  readonly moduleId?: string; readonly lessonId?: number;
  readonly status: KnowledgeNodeStatus; readonly completedCount: number; readonly totalCount: number;
  readonly prerequisites: readonly string[]; readonly conceptIds: readonly PedagogyConceptId[];
  readonly conceptLabels: readonly string[]; readonly isFoundation: boolean; readonly isBridgeHub: boolean;
  readonly crossCourseLinks: readonly KnowledgeCrossCourseLink[];
  readonly layer: number; readonly lane: number; readonly row: number; readonly col: number;
  readonly cx: number; readonly cy: number; readonly radius: number;
  readonly x: number; readonly y: number; readonly width: number; readonly height: number;
}

export interface KnowledgeGraphEdge {
  readonly id: string; readonly sourceId: string; readonly targetId: string;
  readonly kind: KnowledgeEdgeKind; readonly label?: string; readonly reason?: string; readonly path: string;
}

export interface KnowledgeCourseLane {
  readonly courseId: CourseId; readonly title: string; readonly shortTitle: string; readonly accentColor: string;
  readonly lane: number; readonly y: number; readonly height: number; readonly masteredCount: number; readonly totalNodes: number;
}

export interface KnowledgeCourseCluster {
  readonly courseId: CourseId; readonly title: string; readonly shortTitle: string; readonly accentColor: string;
  readonly cx: number; readonly cy: number; readonly radius: number; readonly labelY: number;
  readonly masteredCount: number; readonly totalNodes: number;
}

export interface KnowledgeGraphLayout {
  readonly mode: KnowledgeGraphLayoutMode;
  readonly nodes: readonly KnowledgeGraphNode[];
  readonly edges: readonly KnowledgeGraphEdge[];
  readonly lanes: readonly KnowledgeCourseLane[];
  readonly clusters: readonly KnowledgeCourseCluster[];
  readonly bounds: { readonly width: number; readonly height: number };
  readonly counts: Readonly<Record<KnowledgeNodeStatus, number>>;
}

export interface BuildKnowledgeGraphInput {
  readonly completedLessons?: readonly number[];
  readonly mathProgressByCourse?: Partial<Record<MathCourseId, MathCourseProgress>>;
  readonly fsrsDueItemIds?: ReadonlySet<string> | readonly string[];
  readonly courseFilter?: CourseId | 'all';
  readonly allowedCourseIds?: readonly CourseId[];
  readonly includeBridges?: boolean;
  readonly layoutMode?: KnowledgeGraphLayoutMode;
}

const CONSTELLATION_W = 1360, CONSTELLATION_H = 850;
const TRACK_COLS = 4, TRACK_CARD_W = 210, TRACK_CARD_H = 76;
const TRACK_COL_GAP = 36, TRACK_ROW_GAP = 42, TRACK_PAD_X = 48, TRACK_PAD_TOP = 64, TRACK_PAD_BOTTOM = 44, TRACK_SECTION_GAP = 68;

const CLUSTER_ANCHORS: Readonly<Record<CourseId, { cx: number; cy: number; radius: number }>> = {
  rust: { cx: 220, cy: 205, radius: 126 },
  ieee754: { cx: 415, cy: 445, radius: 106 },
  microprocessor: { cx: 195, cy: 660, radius: 104 },
  probability: { cx: 665, cy: 175, radius: 108 },
  'linear-algebra': { cx: 775, cy: 430, radius: 112 },
  'signals-systems': { cx: 595, cy: 695, radius: 112 },
  'engineering-math': { cx: 1140, cy: 235, radius: 120 },
  'german-reading': { cx: 1145, cy: 650, radius: 118 },
};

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
const round1 = (v: number) => Math.round(v * 10) / 10;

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

function orbitalPosition(index: number, total: number, anchor: { cx: number; cy: number; radius: number }): { cx: number; cy: number } {
  const innerCount = total <= 10 ? 3 : 4;
  const outerCount = Math.max(1, total - innerCount);
  const rIn = total <= 10 ? 36 : 42;
  const rOut = anchor.radius - 14;
  const startAngle = -Math.PI * 0.72;
  if (index < innerCount) {
    const angle = startAngle + (index / innerCount) * Math.PI * 2;
    return { cx: round1(anchor.cx + Math.cos(angle) * rIn), cy: round1(anchor.cy + Math.sin(angle) * rIn) };
  }
  const outerStart = startAngle + ((innerCount - 0.5) / innerCount) * Math.PI * 2;
  const angle = outerStart + ((index - innerCount) / outerCount) * Math.PI * 2;
  return { cx: round1(anchor.cx + Math.cos(angle) * rOut), cy: round1(anchor.cy + Math.sin(angle) * rOut) };
}

function constellationPrereqPath(src: KnowledgeGraphNode, dst: KnowledgeGraphNode, cluster?: KnowledgeCourseCluster): string {
  const dx = dst.cx - src.cx, dy = dst.cy - src.cy, dist = Math.hypot(dx, dy) || 1;
  const ux = dx / dist, uy = dy / dist;
  const x1 = round1(src.cx + ux * (src.radius + 2)), y1 = round1(src.cy + uy * (src.radius + 2));
  const x2 = round1(dst.cx - ux * (dst.radius + 4)), y2 = round1(dst.cy - uy * (dst.radius + 4));
  const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
  const outX = cluster ? mx - cluster.cx : -uy, outY = cluster ? my - cluster.cy : ux;
  const outLen = Math.hypot(outX, outY) || 1, bow = Math.min(18, dist * 0.22);
  const cx = round1(mx + (outX / outLen) * bow), cy = round1(my + (outY / outLen) * bow);
  return `M ${x1} ${y1} C ${cx} ${cy}, ${cx} ${cy}, ${x2} ${y2}`;
}

function constellationBridgePath(src: KnowledgeGraphNode, dst: KnowledgeGraphNode, pairOrdinal: number): string {
  const dx = dst.cx - src.cx, dy = dst.cy - src.cy, dist = Math.hypot(dx, dy) || 1;
  const ux = dx / dist, uy = dy / dist;
  const x1 = round1(src.cx + ux * (src.radius + 3)), y1 = round1(src.cy + uy * (src.radius + 3));
  const x2 = round1(dst.cx - ux * (dst.radius + 4)), y2 = round1(dst.cy - uy * (dst.radius + 4));
  const sign = pairOrdinal % 2 === 0 ? 1 : -1;
  const bend = Math.min(82, Math.max(26, dist * 0.15)) * sign * (1 + Math.floor(pairOrdinal / 2) * 0.42);
  const c1x = round1(x1 + dx * 0.32 - uy * bend), c1y = round1(y1 + dy * 0.32 + ux * bend);
  const c2x = round1(x1 + dx * 0.68 - uy * bend), c2y = round1(y1 + dy * 0.68 + ux * bend);
  return `M ${x1} ${y1} C ${c1x} ${c1y}, ${c2x} ${c2y}, ${x2} ${y2}`;
}

function trackEdgePath(src: KnowledgeGraphNode, dst: KnowledgeGraphNode, kind: KnowledgeEdgeKind): string {
  if (kind === 'prerequisite') {
    if (src.row === dst.row) {
      const ltr = dst.cx >= src.cx;
      const x1 = ltr ? src.x + src.width : src.x, x2 = ltr ? dst.x : dst.x + dst.width;
      const dx = Math.max(18, Math.abs(x2 - x1) * 0.5) * (ltr ? 1 : -1);
      return `M ${round1(x1)} ${round1(src.cy)} C ${round1(x1 + dx)} ${round1(src.cy)}, ${round1(x2 - dx)} ${round1(dst.cy)}, ${round1(x2)} ${round1(dst.cy)}`;
    }
    const x1 = round1(src.cx), y1 = round1(src.y + src.height), x2 = round1(dst.cx), y2 = round1(dst.y);
    const dy = Math.max(20, Math.abs(y2 - y1) * 0.5);
    return `M ${x1} ${y1} C ${x1} ${round1(y1 + dy)}, ${x2} ${round1(y2 - dy)}, ${x2} ${y2}`;
  }
  const down = dst.cy >= src.cy;
  const sx = round1(src.cx), sy = round1(down ? src.y + src.height : src.y);
  const tx = round1(dst.cx), ty = round1(down ? dst.y : dst.y + dst.height);
  const dy = Math.max(36, Math.abs(ty - sy) * 0.42);
  return `M ${sx} ${sy} C ${sx} ${round1(down ? sy + dy : sy - dy)}, ${tx} ${round1(down ? ty - dy : ty + dy)}, ${tx} ${ty}`;
}

export function buildKnowledgeGraphLayout(input: BuildKnowledgeGraphInput = {}): KnowledgeGraphLayout {
  const completedLessons = new Set(input.completedLessons ?? []);
  const mathProgress = input.mathProgressByCourse ?? {};
  const dueSet = input.fsrsDueItemIds
    ? input.fsrsDueItemIds instanceof Set ? input.fsrsDueItemIds : new Set(input.fsrsDueItemIds)
    : new Set<string>();
  const courseFilter = input.courseFilter ?? 'all';
  const includeBridges = input.includeBridges ?? true;
  const mode: KnowledgeGraphLayoutMode = input.layoutMode ?? (courseFilter === 'all' ? 'constellation' : 'track');

  const rawNodes = COURSE_CATALOG.flatMap((course) => {
    if (course.id === 'rust') {
      return LESSON_META_INDEX.map((lesson, idx) => {
        const id = `rust-l${lesson.id}`, done = completedLessons.has(lesson.id);
        return {
          id, courseId: 'rust' as CourseId, courseTitle: course.shortTitle, accentColor: course.accentColor,
          code: `L${lesson.id}`, title: lesson.title, shortTitle: `L${lesson.id} · ${lesson.shortLabel}`,
          shortLabel: lesson.shortLabel, subtitle: `${lesson.sectionRef} · Lesson ${lesson.id}`,
          lessonId: lesson.id as number | undefined, moduleId: undefined as string | undefined,
          completedCount: done ? lesson.tasks.length : 0, totalCount: lesson.tasks.length, isCompleted: done,
          isFading: hasDueItem(dueSet, 'rust', id, [String(lesson.id), ...lesson.tasks.map((t) => t.id)]),
          prerequisites: idx > 0 ? [`rust-l${LESSON_META_INDEX[idx - 1].id}`] : [],
          conceptIds: [] as PedagogyConceptId[], isFoundation: idx === 0,
          courseIndex: idx, courseTotal: LESSON_META_INDEX.length,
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
        code: `M${mod.number}`, title: mod.title, shortTitle: `M${mod.number} · ${mod.shortTitle}`,
        shortLabel: mod.shortTitle, subtitle: `${course.courseCode} · ${mod.weekLabel}`,
        lessonId: undefined as number | undefined, moduleId: mod.id as string | undefined,
        completedCount, totalCount: items.length, isCompleted: items.length > 0 && completedCount >= items.length,
        isFading: hasDueItem(dueSet, course.id, mod.id, items),
        prerequisites: idx > 0 ? [mods[idx - 1].id] : [],
        conceptIds: slice, isFoundation: idx === 0 || slice.some((cid) => FOUNDATION_CONCEPTS.has(cid)),
        courseIndex: idx, courseTotal: mods.length,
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

  const allowedSet =
    courseFilter === 'all' && input.allowedCourseIds && input.allowedCourseIds.length > 0
      ? new Set<CourseId>(input.allowedCourseIds)
      : null;
  const isCourseIncluded = (cid: CourseId) =>
    courseFilter === 'all' ? (!allowedSet || allowedSet.has(cid)) : cid === courseFilter;

  const visibleRaw = rawNodes.filter((n) => isCourseIncluded(n.courseId));
  const layers = computeLayers(visibleRaw.map((n) => n.id), new Map(visibleRaw.map((n) => [n.id, n.prerequisites])));
  const activeCourses = COURSE_CATALOG.filter((c) => isCourseIncluded(c.id));
  const laneMap = new Map<CourseId, number>(activeCourses.map((c, i) => [c.id, i]));

  const trackSectionTop = new Map<CourseId, number>();
  const trackSectionHeight = new Map<CourseId, number>();
  let cursorY = TRACK_PAD_TOP;
  for (const c of activeCourses) {
    const count = visibleRaw.filter((r) => r.courseId === c.id).length;
    const rows = Math.max(1, Math.ceil(count / TRACK_COLS));
    const secH = rows * TRACK_CARD_H + Math.max(0, rows - 1) * TRACK_ROW_GAP;
    trackSectionTop.set(c.id, cursorY);
    trackSectionHeight.set(c.id, secH);
    cursorY += secH + TRACK_SECTION_GAP;
  }

  const singleConstellation = mode === 'constellation' && activeCourses.length === 1;
  const clusterAnchorFor = (courseId: CourseId) => {
    const base = CLUSTER_ANCHORS[courseId];
    return singleConstellation ? { cx: 280, cy: 235, radius: Math.max(122, base.radius) } : base;
  };

  const nodes: KnowledgeGraphNode[] = visibleRaw.map((r) => {
    const layer = layers.get(r.id) ?? 0, lane = laneMap.get(r.courseId) ?? 0;
    const rawLinks = linksByNode.get(r.id) ?? [];
    const crossCourseLinks = allowedSet ? rawLinks.filter((l) => allowedSet.has(l.targetCourseId)) : rawLinks;
    const isBridgeHub = crossCourseLinks.length > 0;
    const row = Math.floor(r.courseIndex / TRACK_COLS), rawCol = r.courseIndex % TRACK_COLS;
    const col = row % 2 === 0 ? rawCol : TRACK_COLS - 1 - rawCol;
    const base = {
      id: r.id, courseId: r.courseId, courseTitle: r.courseTitle, accentColor: r.accentColor,
      code: r.code, title: r.title, shortTitle: r.shortTitle, shortLabel: r.shortLabel, subtitle: r.subtitle,
      ...(r.moduleId ? { moduleId: r.moduleId } : {}), ...(r.lessonId !== undefined ? { lessonId: r.lessonId } : {}),
      status: statusById.get(r.id) ?? 'locked', completedCount: r.completedCount, totalCount: r.totalCount,
      prerequisites: r.prerequisites, conceptIds: r.conceptIds,
      conceptLabels: r.conceptIds.map((cid) => CONCEPT_DAG[cid]?.label ?? cid),
      isFoundation: r.isFoundation, isBridgeHub, crossCourseLinks, layer, lane, row, col,
    };
    if (mode === 'constellation') {
      const pos = orbitalPosition(r.courseIndex, r.courseTotal, clusterAnchorFor(r.courseId));
      const radius = isBridgeHub ? 17 : 13;
      return { ...base, cx: pos.cx, cy: pos.cy, radius, x: round1(pos.cx - radius), y: round1(pos.cy - radius), width: radius * 2, height: radius * 2 };
    }
    const x = TRACK_PAD_X + col * (TRACK_CARD_W + TRACK_COL_GAP);
    const y = (trackSectionTop.get(r.courseId) ?? TRACK_PAD_TOP) + row * (TRACK_CARD_H + TRACK_ROW_GAP);
    return { ...base, cx: round1(x + TRACK_CARD_W / 2), cy: round1(y + TRACK_CARD_H / 2), radius: 16, x, y, width: TRACK_CARD_W, height: TRACK_CARD_H };
  });

  const clusters: KnowledgeCourseCluster[] = activeCourses.map((c) => {
    const anchor = clusterAnchorFor(c.id), cNodes = nodes.filter((n) => n.courseId === c.id);
    return {
      courseId: c.id, title: c.title, shortTitle: c.shortTitle, accentColor: c.accentColor,
      cx: anchor.cx, cy: anchor.cy, radius: anchor.radius, labelY: anchor.cy - anchor.radius - 28,
      masteredCount: cNodes.filter((n) => n.status === 'mastered' || n.status === 'fading').length, totalNodes: cNodes.length,
    };
  });
  const clusterByCourse = new Map(clusters.map((cl) => [cl.courseId, cl]));

  const lanes: KnowledgeCourseLane[] = activeCourses.map((c, lane) => {
    const laneNodes = nodes.filter((n) => n.courseId === c.id);
    return {
      courseId: c.id, title: c.title, shortTitle: c.shortTitle, accentColor: c.accentColor, lane,
      y: (trackSectionTop.get(c.id) ?? TRACK_PAD_TOP) - 40,
      height: (trackSectionHeight.get(c.id) ?? TRACK_CARD_H) + 56,
      masteredCount: laneNodes.filter((n) => n.status === 'mastered' || n.status === 'fading').length, totalNodes: laneNodes.length,
    };
  });

  const nodeById = new Map(nodes.map((n) => [n.id, n]));
  const edges: KnowledgeGraphEdge[] = [];
  for (const n of nodes) {
    for (const pid of n.prerequisites) {
      const src = nodeById.get(pid);
      if (!src) continue;
      const path = mode === 'constellation' ? constellationPrereqPath(src, n, clusterByCourse.get(n.courseId)) : trackEdgePath(src, n, 'prerequisite');
      edges.push({ id: `prereq-${src.id}-${n.id}`, sourceId: src.id, targetId: n.id, kind: 'prerequisite', path });
    }
  }
  if (includeBridges) {
    const coursePairCount = new Map<string, number>();
    for (const b of bridges) {
      const src = nodeById.get(b.sourceId), dst = nodeById.get(b.targetId);
      if (!src || !dst) continue;
      const pairKey = src.courseId < dst.courseId ? `${src.courseId}|${dst.courseId}` : `${dst.courseId}|${src.courseId}`;
      const ordinal = coursePairCount.get(pairKey) ?? 0;
      coursePairCount.set(pairKey, ordinal + 1);
      const path = mode === 'constellation' ? constellationBridgePath(src, dst, ordinal) : trackEdgePath(src, dst, 'bridge');
      edges.push({ id: b.id, sourceId: src.id, targetId: dst.id, kind: 'bridge', label: b.label, reason: b.reason, path });
    }
  }

  const counts: Record<KnowledgeNodeStatus, number> = { mastered: 0, fading: 0, ready: 0, locked: 0 };
  nodes.forEach((n) => { counts[n.status] += 1; });

  const trackWidth = TRACK_PAD_X * 2 + TRACK_COLS * TRACK_CARD_W + (TRACK_COLS - 1) * TRACK_COL_GAP;
  const trackHeight = Math.max(360, cursorY - TRACK_SECTION_GAP + TRACK_PAD_BOTTOM);
  const bounds = mode === 'constellation'
    ? singleConstellation ? { width: 560, height: 460 } : { width: CONSTELLATION_W, height: CONSTELLATION_H }
    : { width: trackWidth, height: trackHeight };

  return { mode, nodes, edges, lanes, clusters, bounds, counts };
}
