export interface GraphViewport {
  readonly x: number;
  readonly y: number;
  readonly scale: number;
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

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export function clampGraphScale(scale: number): number {
  return Number.isFinite(scale) ? clamp(scale, MIN_GRAPH_SCALE, MAX_GRAPH_SCALE) : 1;
}

export function normalizeWheelDelta(delta: number, deltaMode: number): number {
  if (!Number.isFinite(delta)) return 0;
  if (deltaMode === 1) return delta * LINE_HEIGHT_PX;
  if (deltaMode === 2) return delta * PAGE_HEIGHT_PX;
  return delta;
}

export function zoomViewportAtPoint(viewport: GraphViewport, anchorX: number, anchorY: number, nextScale: number): GraphViewport {
  const clampedScale = clampGraphScale(nextScale);
  if (clampedScale === viewport.scale) return viewport;
  const worldX = (anchorX - viewport.x) / viewport.scale;
  const worldY = (anchorY - viewport.y) / viewport.scale;
  return { x: anchorX - worldX * clampedScale, y: anchorY - worldY * clampedScale, scale: clampedScale };
}

export function applyGraphWheelEvent(viewport: GraphViewport, input: GraphWheelInput): GraphViewport {
  const normDeltaX = normalizeWheelDelta(input.deltaX, input.deltaMode);
  const normDeltaY = normalizeWheelDelta(input.deltaY, input.deltaMode);

  if (input.ctrlKey) {
    const factor = Math.exp(-clamp(normDeltaY, -80, 80) * 0.01);
    return zoomViewportAtPoint(viewport, input.cursorX, input.cursorY, viewport.scale * factor);
  }

  const isTrackpadPan =
    Math.abs(input.deltaX) > 0 || (input.deltaMode === 0 && Math.abs(input.deltaY) < TRACKPAD_PAN_MAX_DELTA_Y);
  if (isTrackpadPan) {
    return { ...viewport, x: viewport.x - normDeltaX, y: viewport.y - normDeltaY };
  }

  const factor = Math.exp(-clamp(normDeltaY, -120, 120) * 0.0022);
  return zoomViewportAtPoint(viewport, input.cursorX, input.cursorY, viewport.scale * factor);
}

export function applyGraphPinchGesture(viewport: GraphViewport, input: GraphPinchInput): GraphViewport {
  const panDeltaX = input.panDeltaX ?? 0;
  const panDeltaY = input.panDeltaY ?? 0;
  const panned: GraphViewport =
    panDeltaX !== 0 || panDeltaY !== 0 ? { ...viewport, x: viewport.x + panDeltaX, y: viewport.y + panDeltaY } : viewport;
  if (!Number.isFinite(input.scaleFactor) || input.scaleFactor <= 0) return panned;
  return zoomViewportAtPoint(panned, input.centerX, input.centerY, panned.scale * input.scaleFactor);
}
