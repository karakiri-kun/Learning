import { memo, useCallback, useEffect, useMemo, useRef, useState, type PointerEvent } from 'react';
import { Compass, GitBranch, LayoutGrid, Maximize2, Minus, Network, Plus, Search, X } from 'lucide-react';
import { COURSE_CATALOG } from '../../data/courseSummaryCatalog';
import type { CourseId, MathCourseId, MathCourseProgress } from '../../types/course';
import { buildKnowledgeGraphLayout, type KnowledgeGraphLayoutMode, type KnowledgeGraphNode } from '../../utils/pedagogy/knowledgeGraphLayout';
import {
  applyGraphPinchGesture, applyGraphWheelEvent, clampGraphScale, clampGraphViewportPan,
  zoomViewportAtPoint, type GraphViewport, type GraphViewportBounds,
} from '../../utils/pedagogy/knowledgeGraphViewport';
import { openUtilityOverlay } from '../../utils/ui/utilityOverlayBus';
import { Button } from '../ui/Button';
import { OverlayShell } from '../ui/OverlayShell';
import { KnowledgeGraphCanvas } from './KnowledgeGraphCanvas';
import { KnowledgeGraphInspector, STATUS_STYLE } from './KnowledgeGraphInspector';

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
  enrolledCourseIds?: readonly CourseId[];
  onJumpToTarget: (target: KnowledgeGraphJumpTarget) => void;
}

export const KnowledgeGraphModal = memo(function KnowledgeGraphModal({
  isOpen, onClose, completedLessons, mathProgressByCourse, fsrsDueItemIds, enrolledCourseIds, onJumpToTarget,
}: KnowledgeGraphModalProps) {
  const [courseFilter, setCourseFilter] = useState<CourseId | 'all'>('all');
  const [showAllCourses, setShowAllCourses] = useState(false);
  const [layoutMode, setLayoutMode] = useState<KnowledgeGraphLayoutMode>('constellation');
  const [showBridges, setShowBridges] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);
  const [viewport, setViewport] = useState<GraphViewport>({ x: 24, y: 16, scale: 0.86 });
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{ pointerId: number; startX: number; startY: number; origX: number; origY: number } | null>(null);
  const activePointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchRef = useRef<{ dist: number; midX: number; midY: number } | null>(null);

  const canScopeEnrolled = Boolean(enrolledCourseIds !== undefined && enrolledCourseIds.length < COURSE_CATALOG.length);
  const scopedToEnrolled = canScopeEnrolled && !showAllCourses;
  const isEmptyEnrolled = Boolean(enrolledCourseIds !== undefined && enrolledCourseIds.length === 0 && !showAllCourses);
  const visibleCatalog = useMemo(
    () => (scopedToEnrolled && enrolledCourseIds ? COURSE_CATALOG.filter((c) => enrolledCourseIds.includes(c.id)) : COURSE_CATALOG),
    [enrolledCourseIds, scopedToEnrolled]
  );

  const layout = useMemo(
    () => buildKnowledgeGraphLayout({
      completedLessons, mathProgressByCourse, fsrsDueItemIds, courseFilter,
      allowedCourseIds: scopedToEnrolled ? enrolledCourseIds : undefined, includeBridges: showBridges, layoutMode,
    }),
    [completedLessons, courseFilter, enrolledCourseIds, fsrsDueItemIds, layoutMode, mathProgressByCourse, scopedToEnrolled, showBridges]
  );

  const nodeById = useMemo(() => new Map(layout.nodes.map((n) => [n.id, n])), [layout.nodes]);
  const selectedNode = selectedNodeId ? nodeById.get(selectedNodeId) ?? null : null;
  const hoveredNode = hoveredNodeId ? nodeById.get(hoveredNodeId) ?? null : null;
  const activeFocusId = hoveredNodeId ?? selectedNodeId;

  const searchMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return new Set<string>();
    const hits = new Set<string>();
    for (const n of layout.nodes) {
      const hay = `${n.code} ${n.title} ${n.shortTitle} ${n.courseTitle} ${n.conceptLabels.join(' ')} ${n.crossCourseLinks.map((l) => l.label).join(' ')}`.toLowerCase();
      if (hay.includes(q)) hits.add(n.id);
    }
    return hits;
  }, [layout.nodes, searchQuery]);

  const focusSet = useMemo(() => {
    if (!activeFocusId) return null;
    const nodeIds = new Set<string>([activeFocusId]);
    const edgeIds = new Set<string>();
    for (const edge of layout.edges) {
      if (edge.sourceId === activeFocusId || edge.targetId === activeFocusId) {
        edgeIds.add(edge.id);
        nodeIds.add(edge.sourceId);
        nodeIds.add(edge.targetId);
      }
    }
    return { nodeIds, edgeIds };
  }, [activeFocusId, layout.edges]);

  const fitToView = useCallback(() => {
    const el = viewportRef.current;
    if (!el) {
      setViewport({ x: 24, y: 16, scale: layout.mode === 'constellation' ? 0.85 : 0.96 });
      return;
    }
    const rect = el.getBoundingClientRect();
    const availW = Math.max(320, rect.width - 36);
    const availH = Math.max(240, rect.height - 36);
    const scale = clampGraphScale(Math.min(availW / layout.bounds.width, availH / layout.bounds.height, layout.mode === 'track' ? 1.06 : 1.12));
    setViewport({
      x: Math.round((rect.width - layout.bounds.width * scale) / 2),
      y: Math.round(Math.max(12, (rect.height - layout.bounds.height * scale) / 2)),
      scale,
    });
  }, [layout.bounds.height, layout.bounds.width, layout.mode]);

  const getViewportBounds = useCallback((rect: DOMRect): GraphViewportBounds => ({
    containerWidth: rect.width,
    containerHeight: rect.height,
    contentWidth: layout.bounds.width,
    contentHeight: layout.bounds.height,
  }), [layout.bounds.height, layout.bounds.width]);

  const centerOnNode = useCallback((node: KnowledgeGraphNode) => {
    const el = viewportRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const bounds = getViewportBounds(rect);
    setViewport((prev) => {
      const nextScale = clampGraphScale(Math.max(prev.scale, layout.mode === 'constellation' ? 1.08 : 1.0));
      return clampGraphViewportPan(
        { x: Math.round(rect.width / 2 - node.cx * nextScale), y: Math.round(rect.height / 2 - node.cy * nextScale), scale: nextScale },
        bounds
      );
    });
  }, [getViewportBounds, layout.mode]);

  useEffect(() => {
    if (!isOpen) return;
    const frame = typeof requestAnimationFrame !== 'undefined' ? requestAnimationFrame(fitToView) : 0;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); onClose(); }
    };
    if (typeof window !== 'undefined') window.addEventListener('keydown', onKeyDown);
    return () => {
      if (typeof cancelAnimationFrame !== 'undefined' && frame) cancelAnimationFrame(frame);
      if (typeof window !== 'undefined') window.removeEventListener('keydown', onKeyDown);
    };
  }, [fitToView, isOpen, onClose]);

  useEffect(() => {
    if (!isOpen) return;
    const el = viewportRef.current;
    if (!el) return;

    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      event.stopPropagation();
      const rect = el.getBoundingClientRect();
      const bounds = getViewportBounds(rect);
      setViewport((prev) =>
        applyGraphWheelEvent(
          prev,
          { deltaX: event.deltaX, deltaY: event.deltaY, deltaMode: event.deltaMode, ctrlKey: event.ctrlKey, cursorX: event.clientX - rect.left, cursorY: event.clientY - rect.top },
          bounds
        )
      );
    };

    let lastGestureScale = 1;
    const onGestureStart = (event: Event) => {
      event.preventDefault(); event.stopPropagation();
      const scale = (event as Event & { scale?: number }).scale;
      lastGestureScale = typeof scale === 'number' && scale > 0 ? scale : 1;
    };
    const onGestureChange = (event: Event) => {
      event.preventDefault(); event.stopPropagation();
      const gesture = event as Event & { scale?: number; clientX?: number; clientY?: number };
      const scale = typeof gesture.scale === 'number' && gesture.scale > 0 ? gesture.scale : lastGestureScale;
      const scaleFactor = scale / (lastGestureScale || 1);
      lastGestureScale = scale;
      if (!Number.isFinite(scaleFactor) || scaleFactor === 1) return;
      const rect = el.getBoundingClientRect();
      const centerX = typeof gesture.clientX === 'number' ? gesture.clientX - rect.left : rect.width / 2;
      const centerY = typeof gesture.clientY === 'number' ? gesture.clientY - rect.top : rect.height / 2;
      setViewport((prev) => applyGraphPinchGesture(prev, { scaleFactor, centerX, centerY }, getViewportBounds(rect)));
    };
    const onGestureEnd = (event: Event) => { event.preventDefault(); event.stopPropagation(); lastGestureScale = 1; };

    el.addEventListener('wheel', onWheel, { passive: false });
    el.addEventListener('gesturestart', onGestureStart, { passive: false });
    el.addEventListener('gesturechange', onGestureChange, { passive: false });
    el.addEventListener('gestureend', onGestureEnd, { passive: false });
    return () => {
      el.removeEventListener('wheel', onWheel); el.removeEventListener('gesturestart', onGestureStart);
      el.removeEventListener('gesturechange', onGestureChange); el.removeEventListener('gestureend', onGestureEnd);
      activePointersRef.current.clear(); dragRef.current = null; pinchRef.current = null;
    };
  }, [getViewportBounds, isOpen, layout.mode]);

  const handleSelectCourseFilter = useCallback((next: CourseId | 'all') => {
    setCourseFilter(next);
    setLayoutMode(next === 'all' ? 'constellation' : 'track');
    setSelectedNodeId(null);
    setHoveredNodeId(null);
  }, []);

  const handleZoomBy = useCallback((delta: number) => {
    const el = viewportRef.current;
    setViewport((prev) => {
      const nextScale = clampGraphScale(Number((prev.scale + delta).toFixed(2)));
      if (!el) return { ...prev, scale: nextScale };
      const rect = el.getBoundingClientRect();
      return zoomViewportAtPoint(prev, rect.width / 2, rect.height / 2, nextScale, getViewportBounds(rect));
    });
  }, [getViewportBounds]);

  const handlePointerDown = useCallback((event: PointerEvent<HTMLDivElement>) => {
    const pointers = activePointersRef.current;
    if (pointers.size === 0 && (event.target as HTMLElement).closest('[data-graph-node="true"], [data-graph-cluster="true"]')) {
      return;
    }
    event.currentTarget.setPointerCapture?.(event.pointerId);
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });

    if (pointers.size === 1) {
      pinchRef.current = null;
      dragRef.current = { pointerId: event.pointerId, startX: event.clientX, startY: event.clientY, origX: viewport.x, origY: viewport.y };
    } else if (pointers.size >= 2) {
      dragRef.current = null;
      const [p1, p2] = Array.from(pointers.values());
      pinchRef.current = { dist: Math.hypot(p2.x - p1.x, p2.y - p1.y), midX: (p1.x + p2.x) / 2, midY: (p1.y + p2.y) / 2 };
    }
  }, [viewport.x, viewport.y]);

  const handlePointerMove = useCallback((event: PointerEvent<HTMLDivElement>) => {
    const pointers = activePointersRef.current;
    if (!pointers.has(event.pointerId)) return;
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });

    if (pointers.size >= 2) {
      const [p1, p2] = Array.from(pointers.values());
      const nextDist = Math.hypot(p2.x - p1.x, p2.y - p1.y);
      const nextMidX = (p1.x + p2.x) / 2, nextMidY = (p1.y + p2.y) / 2;
      const prevPinch = pinchRef.current;
      if (prevPinch && prevPinch.dist > 0 && nextDist > 0) {
        const rect = viewportRef.current?.getBoundingClientRect();
        const bounds = rect ? getViewportBounds(rect) : undefined;
        setViewport((prev) => applyGraphPinchGesture(prev, {
          scaleFactor: nextDist / prevPinch.dist,
          centerX: rect ? nextMidX - rect.left : nextMidX, centerY: rect ? nextMidY - rect.top : nextMidY,
          panDeltaX: nextMidX - prevPinch.midX, panDeltaY: nextMidY - prevPinch.midY,
        }, bounds));
      }
      pinchRef.current = { dist: nextDist, midX: nextMidX, midY: nextMidY };
      return;
    }

    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const rect = viewportRef.current?.getBoundingClientRect();
    const bounds = rect ? getViewportBounds(rect) : undefined;
    setViewport((prev) => {
      const next = { ...prev, x: drag.origX + (event.clientX - drag.startX), y: drag.origY + (event.clientY - drag.startY) };
      return bounds ? clampGraphViewportPan(next, bounds) : next;
    });
  }, [getViewportBounds]);

  const handlePointerUp = useCallback((event: PointerEvent<HTMLDivElement>) => {
    activePointersRef.current.delete(event.pointerId);
    if (activePointersRef.current.size < 2) pinchRef.current = null;
    if (dragRef.current?.pointerId === event.pointerId) dragRef.current = null;
  }, []);

  const handleSelectLinkedNode = useCallback((targetCourseId: CourseId, targetNodeId: string) => {
    if (courseFilter !== 'all' && courseFilter !== targetCourseId) {
      setCourseFilter('all');
      setLayoutMode('constellation');
    }
    setSelectedNodeId(targetNodeId);
    const target = nodeById.get(targetNodeId);
    if (target) centerOnNode(target);
  }, [centerOnNode, courseFilter, nodeById]);

  const handleSearchEnter = useCallback(() => {
    const firstId = searchMatches.values().next().value as string | undefined;
    if (!firstId) return;
    setSelectedNodeId(firstId);
    const node = nodeById.get(firstId);
    if (node) centerOnNode(node);
  }, [centerOnNode, nodeById, searchMatches]);

  const handleJump = useCallback((node: KnowledgeGraphNode) => {
    onJumpToTarget({ courseId: node.courseId, moduleId: node.moduleId, lessonId: node.lessonId });
    onClose();
  }, [onClose, onJumpToTarget]);

  if (!isOpen) return null;

  const hasSearch = searchQuery.trim().length > 0;
  const tooltipPos = hoveredNode
    ? {
        left: Math.max(12, Math.min((viewportRef.current?.clientWidth ?? 900) - 270, hoveredNode.cx * viewport.scale + viewport.x + 18)),
        top: Math.max(12, Math.min((viewportRef.current?.clientHeight ?? 560) - 116, hoveredNode.y * viewport.scale + viewport.y - 12)),
      }
    : null;

  return (
    <div
      role="dialog" aria-modal="true" aria-label="Interactive Cross-Course Knowledge Graph"
      data-testid="knowledge-graph-backdrop"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 sm:p-5 backdrop-blur-sm overscroll-contain"
      onClick={onClose}
    >
      <div className="w-full max-w-6xl h-[89vh]" onClick={(e) => e.stopPropagation()}>
        <OverlayShell
          title="Cross-Course Knowledge Graph & Skill Tree"
          icon={<Network className="w-4 h-4 text-sky-400" aria-hidden="true" />}
          headerExtra={
            <div className="flex items-center gap-1.5">
              <div className="hidden md:flex items-center rounded-lg border border-subtle bg-surface-elevated p-0.5">
                <button
                  type="button" data-testid="knowledge-graph-mode-constellation" onClick={() => setLayoutMode('constellation')}
                  className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium transition-colors ${layoutMode === 'constellation' ? 'bg-sky-500/20 text-sky-200' : 'text-ink-muted hover:text-ink-primary'}`}
                >
                  <Compass className="w-3 h-3" aria-hidden="true" />
                  <span>Constellation</span>
                </button>
                <button
                  type="button" data-testid="knowledge-graph-mode-track" onClick={() => setLayoutMode('track')}
                  className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium transition-colors ${layoutMode === 'track' ? 'bg-sky-500/20 text-sky-200' : 'text-ink-muted hover:text-ink-primary'}`}
                >
                  <LayoutGrid className="w-3 h-3" aria-hidden="true" />
                  <span>Track</span>
                </button>
              </div>
              <button
                type="button" data-testid="knowledge-graph-bridges-toggle" onClick={() => setShowBridges((prev) => !prev)}
                className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-medium transition-colors ${showBridges ? 'border-sky-500/40 bg-sky-500/15 text-sky-300' : 'border-subtle bg-surface-elevated text-ink-muted hover:text-ink-primary'}`}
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
          onClose={onClose} closeAriaLabel="Close knowledge graph" data-testid="knowledge-graph-modal" className="h-full"
        >
          <div className="flex flex-wrap items-center gap-2 border-b border-subtle bg-surface-panel px-3.5 py-2 shrink-0">
            <div className="relative flex items-center w-52 sm:w-60 shrink-0">
              <Search className="pointer-events-none absolute left-2.5 w-3.5 h-3.5 text-ink-muted" aria-hidden="true" />
              <input
                type="search" value={searchQuery} data-testid="knowledge-graph-search"
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); handleSearchEnter(); } }}
                placeholder="Search topics or concepts..." aria-label="Search topics or concepts"
                className="w-full rounded-lg border border-subtle bg-surface-canvas pl-8 pr-7 py-1 text-xs text-ink-primary placeholder:text-ink-muted focus:border-sky-400/60 focus:outline-none"
              />
              {hasSearch && (
                <button type="button" aria-label="Clear search" onClick={() => setSearchQuery('')} className="absolute right-2 text-ink-muted hover:text-ink-primary">
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
            {hasSearch && (
              <span className="font-mono text-[11px] text-sky-300 shrink-0">
                {searchMatches.size} {searchMatches.size === 1 ? 'match' : 'matches'}
              </span>
            )}
            <div className="flex items-center gap-1.5 overflow-x-auto min-w-0 flex-1">
              {canScopeEnrolled && enrolledCourseIds && (
                <button
                  type="button" data-testid="kg-scope-toggle"
                  onClick={() => {
                    const nextShowAll = !showAllCourses;
                    setShowAllCourses(nextShowAll);
                    if (!nextShowAll && courseFilter !== 'all' && !enrolledCourseIds.includes(courseFilter)) handleSelectCourseFilter('all');
                  }}
                  className="shrink-0 rounded-full border border-strong bg-surface-interactive px-2.5 py-1 text-xs font-medium text-ink-primary hover:border-sky-400/50 transition-colors"
                >
                  {scopedToEnrolled ? `My Courses (${enrolledCourseIds.length}) · Show All` : `All Courses (${COURSE_CATALOG.length}) · My Courses (${enrolledCourseIds.length})`}
                </button>
              )}
              <button
                type="button" data-testid="knowledge-graph-filter-all" onClick={() => handleSelectCourseFilter('all')}
                className={`shrink-0 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors ${courseFilter === 'all' ? 'border-sky-400/50 bg-sky-500/20 text-sky-200' : 'border-subtle bg-surface-elevated text-ink-secondary hover:text-ink-primary'}`}
              >
                {scopedToEnrolled ? `My Courses (${visibleCatalog.length})` : `All Courses (${COURSE_CATALOG.length})`}
              </button>
              {visibleCatalog.map((course) => (
                <button
                  key={course.id} type="button" data-testid={`knowledge-graph-filter-${course.id}`}
                  onClick={() => handleSelectCourseFilter(course.id)}
                  className={`shrink-0 inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors ${courseFilter === course.id ? 'border-strong bg-surface-interactive text-ink-primary' : 'border-subtle bg-surface-elevated text-ink-secondary hover:text-ink-primary'}`}
                >
                  <span className="h-2 w-2 rounded-full shrink-0" style={{ backgroundColor: course.accentColor }} aria-hidden="true" />
                  <span>{course.shortTitle}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="relative flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden bg-surface-canvas">
            {isEmptyEnrolled ? (
              <div data-testid="kg-empty-enrolled-state" className="flex flex-1 flex-col items-center justify-center p-6 text-center">
                <div className="max-w-md rounded-2xl border border-subtle bg-surface-panel p-6 space-y-4 shadow-lg">
                  <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl border border-sky-500/30 bg-sky-500/10">
                    <Network className="w-5 h-5 text-sky-400" aria-hidden="true" />
                  </div>
                  <div className="space-y-1.5">
                    <h2 className="text-base font-semibold text-ink-primary">No courses in My Courses yet</h2>
                    <p className="text-xs leading-relaxed text-ink-secondary">
                      Add a course to My Courses to view its knowledge graph, or explore the full 8-course catalog.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                    <Button variant="primary" data-testid="kg-open-manage-courses-btn" onClick={() => openUtilityOverlay('manage-courses')}>Manage Courses</Button>
                    <Button variant="secondary" data-testid="kg-explore-all-btn" onClick={() => setShowAllCourses(true)}>Explore All 8 Courses</Button>
                  </div>
                </div>
              </div>
            ) : (
              <>
                <div
                  ref={viewportRef} onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove} onPointerUp={handlePointerUp} onPointerCancel={handlePointerUp}
                  data-testid="knowledge-graph-canvas"
                  className="relative flex-1 min-h-0 overflow-hidden cursor-grab active:cursor-grabbing select-none touch-none overscroll-contain"
                >
                  <KnowledgeGraphCanvas
                    layout={layout} viewport={viewport} selectedNodeId={selectedNodeId} hoveredNodeId={hoveredNodeId}
                    focusSet={focusSet} hasSearch={hasSearch} searchMatches={searchMatches}
                    onSelectCluster={handleSelectCourseFilter} onSelectNode={setSelectedNodeId} onHoverNode={setHoveredNodeId}
                  />

                  {hoveredNode && tooltipPos && (
                    <div
                      data-testid="knowledge-graph-tooltip"
                      style={{ left: tooltipPos.left, top: tooltipPos.top }}
                      className="pointer-events-none absolute z-20 w-64 rounded-xl border border-strong bg-surface-overlay/95 p-3 shadow-xl backdrop-blur-md space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-ink-secondary">
                          <span className="h-2 w-2 rounded-full" style={{ backgroundColor: hoveredNode.accentColor }} aria-hidden="true" />
                          {hoveredNode.courseTitle} · {hoveredNode.code}
                        </span>
                        <span className={`rounded border px-1.5 py-0.5 text-[11px] font-medium ${STATUS_STYLE[hoveredNode.status].badgeClass}`}>
                          {STATUS_STYLE[hoveredNode.status].label}
                        </span>
                      </div>
                      <div className="text-xs font-semibold text-ink-primary leading-snug">{hoveredNode.title}</div>
                      <div className="flex items-center justify-between text-[11px] text-ink-muted font-mono">
                        <span>{hoveredNode.totalCount > 0 ? `${hoveredNode.completedCount}/${hoveredNode.totalCount} done` : hoveredNode.subtitle}</span>
                        {hoveredNode.crossCourseLinks.length > 0 && <span className="text-sky-300">↔ {hoveredNode.crossCourseLinks.length} bridges</span>}
                      </div>
                    </div>
                  )}
                </div>

                {selectedNode && (
                  <KnowledgeGraphInspector
                    node={selectedNode} nodeById={nodeById} onClose={() => setSelectedNodeId(null)}
                    onSelectNode={(id) => { setSelectedNodeId(id); const n = nodeById.get(id); if (n) centerOnNode(n); }}
                    onSelectLinkedNode={handleSelectLinkedNode} onJump={handleJump}
                  />
                )}
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-subtle bg-surface-panel px-3.5 py-2 text-xs text-ink-muted shrink-0">
            <div className="flex flex-wrap items-center gap-3">
              {(['mastered', 'ready', 'fading', 'locked'] as const).map((status) => (
                <span key={status} className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: STATUS_STYLE[status].dot }} aria-hidden="true" />
                  <span>{STATUS_STYLE[status].label} <span className="font-mono text-ink-secondary">({isEmptyEnrolled ? 0 : layout.counts[status]})</span></span>
                </span>
              ))}
            </div>
            <span className="hidden sm:inline text-[11px]">
              {layout.mode === 'constellation'
                ? 'Click any cluster header to drill into Track · Hover to trace connections · Scroll to zoom'
                : 'Drag to pan · Scroll to zoom · Click any skill card to inspect'}
            </span>
          </div>
        </OverlayShell>
      </div>
    </div>
  );
});
