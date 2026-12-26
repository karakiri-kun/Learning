import { memo, useCallback, useEffect, useMemo, useRef, useState, type PointerEvent, type WheelEvent } from 'react';
import { ArrowUpRight, GitBranch, Maximize2, Minus, Network, Plus, Sparkles, X } from 'lucide-react';
import { COURSE_CATALOG } from '../../data/courseSummaryCatalog';
import type { CourseId, MathCourseId, MathCourseProgress } from '../../types/course';
import { buildKnowledgeGraphLayout, type KnowledgeGraphNode, type KnowledgeNodeStatus } from '../../utils/pedagogy/knowledgeGraphLayout';
import { Button } from '../ui/Button';
import { OverlayShell } from '../ui/OverlayShell';

export interface KnowledgeGraphJumpTarget {
  readonly courseId: CourseId;
  readonly moduleId?: string;
  readonly lessonId?: number;
}

export interface KnowledgeGraphModalProps {
  isOpen: boolean;
  onClose: () => void;
  completedLessons?: readonly number[];
  mathProgressByCourse?: Partial<Record<MathCourseId, MathCourseProgress>>;
  fsrsDueItemIds?: ReadonlySet<string> | readonly string[];
  onJumpToTarget: (target: KnowledgeGraphJumpTarget) => void;
}

const STATUS_STYLE: Record<
  KnowledgeNodeStatus,
  { label: string; stroke: string; fill: string; dot: string; badgeClass: string; opacity: number }
> = {
  mastered: { label: 'Mastered', stroke: 'var(--tone-ok)', fill: 'rgba(52, 211, 153, 0.14)', dot: 'var(--tone-ok)', badgeClass: 'bg-tone-ok/15 text-tone-ok border-tone-ok/30', opacity: 1 },
  ready: { label: 'Ready Next', stroke: 'var(--tone-info)', fill: 'rgba(56, 189, 248, 0.14)', dot: 'var(--tone-info)', badgeClass: 'bg-tone-info/15 text-tone-info border-tone-info/30', opacity: 1 },
  fading: { label: 'Fading / Due', stroke: 'var(--tone-warn)', fill: 'rgba(251, 191, 36, 0.16)', dot: 'var(--tone-warn)', badgeClass: 'bg-tone-warn/15 text-tone-warn border-tone-warn/30', opacity: 1 },
  locked: { label: 'Locked', stroke: 'var(--border-strong)', fill: 'rgba(23, 28, 38, 0.78)', dot: 'var(--text-muted)', badgeClass: 'bg-surface-elevated text-ink-muted border-subtle', opacity: 0.65 },
};

const clampScale = (v: number) => Math.min(1.65, Math.max(0.35, v));
const truncateText = (text: string, max: number) => (text.length > max ? `${text.slice(0, max - 1)}…` : text);

export const KnowledgeGraphModal = memo(function KnowledgeGraphModal({
  isOpen,
  onClose,
  completedLessons,
  mathProgressByCourse,
  fsrsDueItemIds,
  onJumpToTarget,
}: KnowledgeGraphModalProps) {
  const [courseFilter, setCourseFilter] = useState<CourseId | 'all'>('all');
  const [showBridges, setShowBridges] = useState(true);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);
  const [viewport, setViewport] = useState({ x: 16, y: 16, scale: 0.72 });
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{ pointerId: number; startX: number; startY: number; origX: number; origY: number } | null>(null);

  const layout = useMemo(
    () => buildKnowledgeGraphLayout({ completedLessons, mathProgressByCourse, fsrsDueItemIds, courseFilter, includeBridges: showBridges }),
    [completedLessons, courseFilter, fsrsDueItemIds, mathProgressByCourse, showBridges]
  );

  const nodeById = useMemo(() => new Map(layout.nodes.map((n) => [n.id, n])), [layout.nodes]);
  const selectedNode: KnowledgeGraphNode | null = selectedNodeId ? nodeById.get(selectedNodeId) ?? null : null;
  const activeFocusId = hoveredNodeId ?? selectedNodeId;

  const fitToView = useCallback(() => {
    const el = viewportRef.current;
    if (!el) {
      setViewport({ x: 16, y: 16, scale: courseFilter === 'all' ? 0.62 : 0.88 });
      return;
    }
    const rect = el.getBoundingClientRect();
    const availW = Math.max(320, rect.width - 48);
    const availH = Math.max(240, rect.height - 48);
    const scale = clampScale(Math.min(availW / layout.bounds.width, availH / layout.bounds.height, 1.05));
    setViewport({
      x: Math.round((rect.width - layout.bounds.width * scale) / 2),
      y: Math.round(Math.max(12, (rect.height - layout.bounds.height * scale) / 2)),
      scale,
    });
  }, [courseFilter, layout.bounds.height, layout.bounds.width]);

  useEffect(() => {
    if (!isOpen) return;
    const frame = typeof requestAnimationFrame !== 'undefined' ? requestAnimationFrame(fitToView) : 0;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
    };
    if (typeof window !== 'undefined') window.addEventListener('keydown', onKeyDown);
    return () => {
      if (typeof cancelAnimationFrame !== 'undefined' && frame) cancelAnimationFrame(frame);
      if (typeof window !== 'undefined') window.removeEventListener('keydown', onKeyDown);
    };
  }, [fitToView, isOpen, onClose]);

  const handleZoomBy = useCallback((delta: number) => {
    setViewport((prev) => ({ ...prev, scale: clampScale(Number((prev.scale + delta).toFixed(2))) }));
  }, []);

  const handleWheel = useCallback((event: WheelEvent<HTMLDivElement>) => {
    event.preventDefault();
    setViewport((prev) => ({ ...prev, scale: clampScale(Number((prev.scale + (event.deltaY < 0 ? 0.1 : -0.1)).toFixed(2))) }));
  }, []);

  const handlePointerDown = useCallback((event: PointerEvent<HTMLDivElement>) => {
    if ((event.target as HTMLElement).closest('[data-graph-node="true"]')) return;
    event.currentTarget.setPointerCapture?.(event.pointerId);
    dragRef.current = { pointerId: event.pointerId, startX: event.clientX, startY: event.clientY, origX: viewport.x, origY: viewport.y };
  }, [viewport.x, viewport.y]);

  const handlePointerMove = useCallback((event: PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    setViewport((prev) => ({ ...prev, x: drag.origX + (event.clientX - drag.startX), y: drag.origY + (event.clientY - drag.startY) }));
  }, []);

  const handlePointerUp = useCallback((event: PointerEvent<HTMLDivElement>) => {
    if (dragRef.current?.pointerId === event.pointerId) dragRef.current = null;
  }, []);

  const handleSelectLinkedNode = useCallback((targetCourseId: CourseId, targetNodeId: string) => {
    if (courseFilter !== 'all' && courseFilter !== targetCourseId) setCourseFilter('all');
    setSelectedNodeId(targetNodeId);
  }, [courseFilter]);

  const handleJump = useCallback((node: KnowledgeGraphNode) => {
    onJumpToTarget({ courseId: node.courseId, moduleId: node.moduleId, lessonId: node.lessonId });
    onClose();
  }, [onClose, onJumpToTarget]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Interactive Cross-Course Knowledge Graph"
      data-testid="knowledge-graph-backdrop"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 sm:p-6 backdrop-blur-sm"
      onClick={onClose}
    >
      <div className="w-full max-w-6xl h-[88vh]" onClick={(e) => e.stopPropagation()}>
        <OverlayShell
          title="Cross-Course Knowledge Graph & Skill Tree"
          icon={<Network className="w-4 h-4 text-sky-400" aria-hidden="true" />}
          headerExtra={
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                data-testid="knowledge-graph-bridges-toggle"
                onClick={() => setShowBridges((prev) => !prev)}
                className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-medium transition-colors ${
                  showBridges ? 'border-sky-500/40 bg-sky-500/15 text-sky-300' : 'border-subtle bg-surface-elevated text-ink-muted hover:text-ink-primary'
                }`}
              >
                <GitBranch className="w-3 h-3" aria-hidden="true" />
                <span>Bridges</span>
              </button>
              <div className="hidden sm:flex items-center rounded-lg border border-subtle bg-surface-elevated">
                <button type="button" aria-label="Zoom out" data-testid="knowledge-graph-zoom-out" onClick={() => handleZoomBy(-0.15)} className="p-1 text-ink-muted hover:text-ink-primary">
                  <Minus className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
                <span className="px-1.5 font-mono text-[11px] text-ink-secondary tabular-nums">{Math.round(viewport.scale * 100)}%</span>
                <button type="button" aria-label="Zoom in" data-testid="knowledge-graph-zoom-in" onClick={() => handleZoomBy(0.15)} className="p-1 text-ink-muted hover:text-ink-primary">
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
                <button type="button" aria-label="Fit graph to view" data-testid="knowledge-graph-fit" onClick={fitToView} className="border-l border-subtle px-2 py-1 text-[11px] font-medium text-ink-secondary hover:text-ink-primary inline-flex items-center gap-1">
                  <Maximize2 className="w-3 h-3" aria-hidden="true" />
                  <span>Fit</span>
                </button>
              </div>
            </div>
          }
          onClose={onClose}
          closeAriaLabel="Close knowledge graph"
          data-testid="knowledge-graph-modal"
          className="h-full"
        >
          <div className="flex items-center gap-1.5 overflow-x-auto border-b border-subtle bg-surface-panel px-3.5 py-2 shrink-0">
            <button
              type="button"
              data-testid="knowledge-graph-filter-all"
              onClick={() => { setCourseFilter('all'); setSelectedNodeId(null); }}
              className={`shrink-0 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors ${
                courseFilter === 'all' ? 'border-sky-400/50 bg-sky-500/20 text-sky-200' : 'border-subtle bg-surface-elevated text-ink-secondary hover:text-ink-primary'
              }`}
            >
              All Courses ({COURSE_CATALOG.length})
            </button>
            {COURSE_CATALOG.map((course) => (
              <button
                key={course.id}
                type="button"
                data-testid={`knowledge-graph-filter-${course.id}`}
                onClick={() => { setCourseFilter(course.id); setSelectedNodeId(null); }}
                className={`shrink-0 inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors ${
                  courseFilter === course.id ? 'border-strong bg-surface-interactive text-ink-primary' : 'border-subtle bg-surface-elevated text-ink-secondary hover:text-ink-primary'
                }`}
              >
                <span className="h-2 w-2 rounded-full shrink-0" style={{ backgroundColor: course.accentColor }} aria-hidden="true" />
                <span>{course.shortTitle}</span>
              </button>
            ))}
          </div>

          <div className="relative flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden bg-surface-canvas">
            <div
              ref={viewportRef}
              onWheel={handleWheel}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              data-testid="knowledge-graph-canvas"
              className="relative flex-1 min-h-0 overflow-hidden cursor-grab active:cursor-grabbing select-none"
            >
              <svg width="100%" height="100%" role="img" aria-label="Cross-course prerequisite skill tree graph" className="block w-full h-full">
                <defs>
                  <pattern id="kg-grid" width="28" height="28" patternUnits="userSpaceOnUse">
                    <circle cx="1.5" cy="1.5" r="1" fill="rgba(148, 163, 184, 0.14)" />
                  </pattern>
                </defs>
                <rect width="100%" height="100%" fill="url(#kg-grid)" />

                <g transform={`translate(${viewport.x}, ${viewport.y}) scale(${viewport.scale})`}>
                  {layout.lanes.map((lane) => (
                    <g key={lane.courseId}>
                      <rect x={12} y={lane.y + 6} width={layout.bounds.width - 24} height={lane.height - 12} rx={14} fill="rgba(15, 23, 42, 0.56)" stroke="rgba(148, 163, 184, 0.12)" />
                      <rect x={12} y={lane.y + 18} width={4} height={lane.height - 36} rx={2} fill={lane.accentColor} />
                      <text x={26} y={lane.y + 44} fill="var(--text-primary)" fontSize={12} fontWeight={600}>{lane.shortTitle}</text>
                      <text x={26} y={lane.y + 62} fill="var(--text-muted)" fontSize={10.5} fontFamily="ui-monospace, SFMono-Regular, monospace">
                        {lane.masteredCount}/{lane.totalNodes} mastered
                      </text>
                    </g>
                  ))}

                  {layout.edges.map((edge) => {
                    const isConnected = activeFocusId !== null && (edge.sourceId === activeFocusId || edge.targetId === activeFocusId);
                    const isBridge = edge.kind === 'bridge';
                    return (
                      <path
                        key={edge.id}
                        d={edge.path}
                        fill="none"
                        stroke={isBridge ? (isConnected ? 'var(--tone-info)' : 'rgba(167, 139, 250, 0.42)') : (isConnected ? 'var(--text-primary)' : 'rgba(148, 163, 184, 0.28)')}
                        strokeWidth={isConnected ? 2.4 : isBridge ? 1.6 : 1.4}
                        strokeDasharray={isBridge ? '6 4' : undefined}
                        opacity={activeFocusId && !isConnected ? 0.28 : 1}
                      />
                    );
                  })}

                  {layout.nodes.map((node) => {
                    const style = STATUS_STYLE[node.status];
                    const isSelected = node.id === selectedNodeId;
                    const progressText = node.status === 'mastered' ? 'Mastered' : node.totalCount > 0 ? `${node.completedCount}/${node.totalCount}` : style.label;
                    return (
                      <g
                        key={node.id}
                        data-graph-node="true"
                        data-testid={`knowledge-graph-node-${node.id}`}
                        role="button"
                        tabIndex={0}
                        aria-label={`${node.courseTitle}: ${node.title} (${style.label})`}
                        transform={`translate(${node.x}, ${node.y})`}
                        opacity={style.opacity}
                        className="cursor-pointer focus:outline-none"
                        onClick={() => setSelectedNodeId(node.id)}
                        onMouseEnter={() => setHoveredNodeId(node.id)}
                        onMouseLeave={() => setHoveredNodeId((prev) => (prev === node.id ? null : prev))}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setSelectedNodeId(node.id);
                          }
                        }}
                      >
                        <rect width={node.width} height={node.height} rx={11} fill={style.fill} stroke={isSelected ? 'var(--text-primary)' : style.stroke} strokeWidth={isSelected ? 2.4 : 1.3} />
                        <circle cx={14} cy={19} r={4} fill={style.dot} />
                        <text x={24} y={22.5} fill="var(--text-primary)" fontSize={11.5} fontWeight={600}>{truncateText(node.shortTitle, 21)}</text>
                        <text x={14} y={42} fill="var(--text-muted)" fontSize={10} fontFamily="ui-monospace, SFMono-Regular, monospace">{progressText}</text>
                        {node.crossCourseLinks.length > 0 && (
                          <text x={node.width - 10} y={42} textAnchor="end" fill="var(--tone-info)" fontSize={10} fontFamily="ui-monospace, SFMono-Regular, monospace">
                            ↔ {node.crossCourseLinks.length}
                          </text>
                        )}
                      </g>
                    );
                  })}
                </g>
              </svg>
            </div>

            {selectedNode && (
              <aside data-testid="knowledge-graph-inspector" aria-label="Selected topic details" className="w-full lg:w-80 border-t lg:border-t-0 lg:border-l border-subtle bg-surface-panel p-4 overflow-y-auto space-y-3.5 shrink-0 max-h-[42vh] lg:max-h-none">
                <div className="flex items-start justify-between gap-2">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="inline-flex items-center gap-1 rounded-md border border-subtle bg-surface-elevated px-2 py-0.5 text-[11px] font-medium text-ink-primary">
                        <span className="h-2 w-2 rounded-full" style={{ backgroundColor: selectedNode.accentColor }} aria-hidden="true" />
                        {selectedNode.courseTitle}
                      </span>
                      <span className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-medium ${STATUS_STYLE[selectedNode.status].badgeClass}`}>
                        {STATUS_STYLE[selectedNode.status].label}
                      </span>
                    </div>
                    <h3 className="text-sm font-semibold text-ink-primary leading-snug">{selectedNode.title}</h3>
                    <p className="text-xs text-ink-muted">{selectedNode.subtitle}</p>
                  </div>
                  <button type="button" aria-label="Close inspector" onClick={() => setSelectedNodeId(null)} className="p-1 text-ink-muted hover:text-ink-primary">
                    <X className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>

                {selectedNode.prerequisites.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-mono uppercase tracking-wider text-ink-muted">Prerequisites</div>
                    <div className="flex flex-wrap gap-1.5">
                      {selectedNode.prerequisites.map((pid) => (
                        <button key={pid} type="button" onClick={() => setSelectedNodeId(pid)} className="rounded-lg border border-subtle bg-surface-elevated px-2 py-1 text-xs text-ink-secondary hover:text-ink-primary transition-colors">
                          {nodeById.get(pid)?.shortTitle ?? pid}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {selectedNode.conceptLabels.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-ink-muted">
                      <Sparkles className="w-3 h-3 text-sky-400" aria-hidden="true" />
                      <span>Core Concepts</span>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {selectedNode.conceptLabels.map((label) => (
                        <span key={label} className="rounded-md border border-subtle bg-surface-canvas px-2 py-0.5 text-[11px] text-ink-secondary">{label}</span>
                      ))}
                    </div>
                  </div>
                )}

                {selectedNode.crossCourseLinks.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-mono uppercase tracking-wider text-ink-muted">Cross-Course Bridges ({selectedNode.crossCourseLinks.length})</div>
                    <div className="space-y-1.5">
                      {selectedNode.crossCourseLinks.map((link) => (
                        <button key={`${link.targetNodeId}-${link.label}`} type="button" onClick={() => handleSelectLinkedNode(link.targetCourseId, link.targetNodeId)} className="w-full text-left rounded-xl border border-violet-500/25 bg-violet-500/10 hover:bg-violet-500/15 p-2.5 transition-colors space-y-0.5">
                          <div className="text-xs font-medium text-violet-200">{link.label}</div>
                          <div className="text-[11px] text-ink-secondary leading-relaxed">{link.reason}</div>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <Button variant="primary" size="sm" data-testid="knowledge-graph-jump-btn" onClick={() => handleJump(selectedNode)} className="w-full justify-center">
                  <span>Jump to Course / Topic</span>
                  <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                </Button>
              </aside>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-subtle bg-surface-panel px-3.5 py-2 text-xs text-ink-muted shrink-0">
            <div className="flex flex-wrap items-center gap-3">
              {(['mastered', 'ready', 'fading', 'locked'] as const).map((status) => (
                <span key={status} className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: STATUS_STYLE[status].dot }} aria-hidden="true" />
                  <span>{STATUS_STYLE[status].label} <span className="font-mono text-ink-secondary">({layout.counts[status]})</span></span>
                </span>
              ))}
            </div>
            <span className="hidden sm:inline text-[11px]">Drag to pan · Scroll to zoom · Click any node to inspect</span>
          </div>
        </OverlayShell>
      </div>
    </div>
  );
});
