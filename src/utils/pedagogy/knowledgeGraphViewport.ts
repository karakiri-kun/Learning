export interface GraphViewport {
  readonly x: number;
  readonly y: number;
  readonly scale: number;
}

export interface GraphViewportBounds {
  readonly containerWidth: number;
  readonly containerHeight: number;
  readonly contentWidth: number;
  readonly contentHeight: number;
}

export interface GraphWheelInput {
  readonly deltaX: number;
  readonly deltaY: number;
  readonly deltaMode: number;
  readonly ctrlKey: boolean;
  readonly cursorX: number;
  readonly cursorY: number;
}

export interface GraphPinchInput {
  readonly scaleFactor: number;
  readonly centerX: number;
  readonly centerY: number;
  readonly panDeltaX?: number;
  readonly panDeltaY?: number;
}

export const MIN_GRAPH_SCALE = 0.35;
export const MAX_GRAPH_SCALE = 2.2;

const LINE_HEIGHT_PX = 16;
const PAGE_HEIGHT_PX = 400;
const TRACKPAD_PAN_MAX_DELTA_Y = 40;
const DEFAULT_PAN_PADDING_PX = 96;
const FITTED_EDGE_MARGIN_PX = 16;

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export function clampGraphScale(scale: number): number {
  return Number.isFinite(scale) ? clamp(scale, MIN_GRAPH_SCALE, MAX_GRAPH_SCALE) : 1;
}

function clampAxis(
  value: number,
  containerSize: number,
  contentSize: number,
  scale: number,
  padding: number
): number {
  if (!Number.isFinite(containerSize) || !Number.isFinite(contentSize) || containerSize <= 0 || contentSize <= 0) {
    return value;
  }
  const scaled = contentSize * scale;
  if (scaled <= containerSize) {
    const center = (containerSize - scaled) / 2;
    const slack = Math.min(padding, containerSize * 0.15);
    if (scaled + FITTED_EDGE_MARGIN_PX * 2 <= containerSize) {
      const min = Math.max(FITTED_EDGE_MARGIN_PX, center - slack);
      const max = Math.min(containerSize - scaled - FITTED_EDGE_MARGIN_PX, center + slack);
      return clamp(value, min, max);
    }
    return clamp(value, center - slack, center + slack);
  }
  return clamp(value, containerSize - scaled - padding, padding);
}

export function clampGraphViewportPan(
  viewport: GraphViewport,
  bounds: GraphViewportBounds,
  padding = DEFAULT_PAN_PADDING_PX
): GraphViewport {
  const safePadding = Math.max(0, Number.isFinite(padding) ? padding : DEFAULT_PAN_PADDING_PX);
  const x = clampAxis(viewport.x, bounds.containerWidth, bounds.contentWidth, viewport.scale, safePadding);
  const y = clampAxis(viewport.y, bounds.containerHeight, bounds.contentHeight, viewport.scale, safePadding);
  if (x === viewport.x && y === viewport.y) return viewport;
  return { ...viewport, x, y };
}

export function normalizeWheelDelta(delta: number, deltaMode: number): number {
  if (!Number.isFinite(delta)) return 0;
  if (deltaMode === 1) return delta * LINE_HEIGHT_PX;
  if (deltaMode === 2) return delta * PAGE_HEIGHT_PX;
  return delta;
}

export function zoomViewportAtPoint(
  viewport: GraphViewport,
  anchorX: number,
  anchorY: number,
  nextScale: number,
  bounds?: GraphViewportBounds
): GraphViewport {
  const clampedScale = clampGraphScale(nextScale);
  if (clampedScale === viewport.scale) {
    return bounds ? clampGraphViewportPan(viewport, bounds) : viewport;
  }
  const worldX = (anchorX - viewport.x) / viewport.scale;
  const worldY = (anchorY - viewport.y) / viewport.scale;
  const next: GraphViewport = {
    x: anchorX - worldX * clampedScale,
    y: anchorY - worldY * clampedScale,
    scale: clampedScale,
  };
  return bounds ? clampGraphViewportPan(next, bounds) : next;
}

export function applyGraphWheelEvent(
  viewport: GraphViewport,
  input: GraphWheelInput,
  bounds?: GraphViewportBounds
): GraphViewport {
  const normDeltaX = normalizeWheelDelta(input.deltaX, input.deltaMode);
  const normDeltaY = normalizeWheelDelta(input.deltaY, input.deltaMode);

  if (input.ctrlKey) {
    const factor = Math.exp(-clamp(normDeltaY, -80, 80) * 0.01);
    return zoomViewportAtPoint(viewport, input.cursorX, input.cursorY, viewport.scale * factor, bounds);
  }

  const isTrackpadPan =
    Math.abs(input.deltaX) > 0 || (input.deltaMode === 0 && Math.abs(input.deltaY) < TRACKPAD_PAN_MAX_DELTA_Y);
  if (isTrackpadPan) {
    const panned: GraphViewport = { ...viewport, x: viewport.x - normDeltaX, y: viewport.y - normDeltaY };
    return bounds ? clampGraphViewportPan(panned, bounds) : panned;
  }

  const factor = Math.exp(-clamp(normDeltaY, -120, 120) * 0.0022);
  return zoomViewportAtPoint(viewport, input.cursorX, input.cursorY, viewport.scale * factor, bounds);
}

export function applyGraphPinchGesture(
  viewport: GraphViewport,
  input: GraphPinchInput,
  bounds?: GraphViewportBounds
): GraphViewport {
  const panDeltaX = input.panDeltaX ?? 0;
  const panDeltaY = input.panDeltaY ?? 0;
  const panned: GraphViewport =
    panDeltaX !== 0 || panDeltaY !== 0 ? { ...viewport, x: viewport.x + panDeltaX, y: viewport.y + panDeltaY } : viewport;
  if (!Number.isFinite(input.scaleFactor) || input.scaleFactor <= 0) {
    return bounds ? clampGraphViewportPan(panned, bounds) : panned;
  }
  return zoomViewportAtPoint(panned, input.centerX, input.centerY, panned.scale * input.scaleFactor, bounds);
}
