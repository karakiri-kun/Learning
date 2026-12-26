import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applyGraphPinchGesture,
  applyGraphWheelEvent,
  clampGraphScale,
  clampGraphViewportPan,
  MAX_GRAPH_SCALE,
  MIN_GRAPH_SCALE,
  type GraphViewport,
  type GraphViewportBounds,
} from './knowledgeGraphViewport.ts';

test('trackpad pinch (ctrlKey: true) zooms smoothly and keeps world point under cursor invariant', () => {
  const initial: GraphViewport = { x: 120, y: -40, scale: 1.0 };
  const cursorX = 420;
  const cursorY = 260;
  const worldBeforeX = (cursorX - initial.x) / initial.scale;
  const worldBeforeY = (cursorY - initial.y) / initial.scale;

  const zoomedIn = applyGraphWheelEvent(initial, {
    deltaX: 0,
    deltaY: -18,
    deltaMode: 0,
    ctrlKey: true,
    cursorX,
    cursorY,
  });

  assert.ok(zoomedIn.scale > initial.scale, 'negative deltaY with ctrlKey should zoom in');
  assert.ok(zoomedIn.scale < initial.scale + 0.25, 'pinch zoom should be smooth, not a coarse jump');

  const worldAfterX = (cursorX - zoomedIn.x) / zoomedIn.scale;
  const worldAfterY = (cursorY - zoomedIn.y) / zoomedIn.scale;
  assert.ok(Math.abs(worldAfterX - worldBeforeX) < 1e-9, `expected invariant worldX: ${worldAfterX} vs ${worldBeforeX}`);
  assert.ok(Math.abs(worldAfterY - worldBeforeY) < 1e-9, `expected invariant worldY: ${worldAfterY} vs ${worldBeforeY}`);

  const zoomedOut = applyGraphWheelEvent(zoomedIn, {
    deltaX: 0,
    deltaY: 18,
    deltaMode: 0,
    ctrlKey: true,
    cursorX,
    cursorY,
  });
  assert.ok(Math.abs(zoomedOut.scale - initial.scale) < 1e-9, 'symmetric pinch in/out should return to initial scale');
  assert.ok(Math.abs(zoomedOut.x - initial.x) < 1e-9);
  assert.ok(Math.abs(zoomedOut.y - initial.y) < 1e-9);
});

test('two-finger trackpad pan pans smoothly without changing scale', () => {
  const initial: GraphViewport = { x: 80, y: 50, scale: 1.15 };

  const diagonalPan = applyGraphWheelEvent(initial, {
    deltaX: 14,
    deltaY: -9,
    deltaMode: 0,
    ctrlKey: false,
    cursorX: 300,
    cursorY: 200,
  });
  assert.equal(diagonalPan.scale, initial.scale);
  assert.equal(diagonalPan.x, initial.x - 14);
  assert.equal(diagonalPan.y, initial.y + 9);

  const verticalPixelPan = applyGraphWheelEvent(initial, {
    deltaX: 0,
    deltaY: 12,
    deltaMode: 0,
    ctrlKey: false,
    cursorX: 300,
    cursorY: 200,
  });
  assert.equal(verticalPixelPan.scale, initial.scale);
  assert.equal(verticalPixelPan.x, initial.x);
  assert.equal(verticalPixelPan.y, initial.y - 12);
});

test('discrete mouse wheel zooms smoothly around cursor and respects [0.35, 2.2] scale clamps', () => {
  const initial: GraphViewport = { x: 60, y: 40, scale: 1.0 };
  const cursorX = 500;
  const cursorY = 300;
  const worldBeforeX = (cursorX - initial.x) / initial.scale;
  const worldBeforeY = (cursorY - initial.y) / initial.scale;

  // Pixel-mode discrete mouse wheel notch (>= 40px)
  const wheelIn = applyGraphWheelEvent(initial, {
    deltaX: 0,
    deltaY: -100,
    deltaMode: 0,
    ctrlKey: false,
    cursorX,
    cursorY,
  });
  assert.ok(wheelIn.scale > initial.scale);
  assert.ok(Math.abs((cursorX - wheelIn.x) / wheelIn.scale - worldBeforeX) < 1e-9);
  assert.ok(Math.abs((cursorY - wheelIn.y) / wheelIn.scale - worldBeforeY) < 1e-9);

  // Line-mode discrete mouse wheel (Firefox)
  const lineWheelOut = applyGraphWheelEvent(initial, {
    deltaX: 0,
    deltaY: 3,
    deltaMode: 1,
    ctrlKey: false,
    cursorX,
    cursorY,
  });
  assert.ok(lineWheelOut.scale < initial.scale);

  // Clamp bounds
  assert.equal(clampGraphScale(0.05), MIN_GRAPH_SCALE);
  assert.equal(clampGraphScale(5.0), MAX_GRAPH_SCALE);

  let maxState = initial;
  for (let i = 0; i < 40; i += 1) {
    maxState = applyGraphWheelEvent(maxState, {
      deltaX: 0,
      deltaY: -120,
      deltaMode: 0,
      ctrlKey: false,
      cursorX,
      cursorY,
    });
  }
  assert.equal(maxState.scale, MAX_GRAPH_SCALE);

  let minState = initial;
  for (let i = 0; i < 40; i += 1) {
    minState = applyGraphWheelEvent(minState, {
      deltaX: 0,
      deltaY: 120,
      deltaMode: 0,
      ctrlKey: false,
      cursorX,
      cursorY,
    });
  }
  assert.equal(minState.scale, MIN_GRAPH_SCALE);
});

test('two-finger touch/Safari pinch gesture zooms around midpoint and applies pan delta', () => {
  const initial: GraphViewport = { x: 40, y: 20, scale: 1.0 };
  const prevMidX = 240;
  const prevMidY = 180;
  const panDeltaX = 15;
  const panDeltaY = -10;
  const nextMidX = prevMidX + panDeltaX;
  const nextMidY = prevMidY + panDeltaY;
  const worldBeforeX = (prevMidX - initial.x) / initial.scale;
  const worldBeforeY = (prevMidY - initial.y) / initial.scale;

  const next = applyGraphPinchGesture(initial, {
    scaleFactor: 1.25,
    centerX: nextMidX,
    centerY: nextMidY,
    panDeltaX,
    panDeltaY,
  });

  assert.equal(next.scale, 1.25);
  assert.ok(Math.abs((nextMidX - next.x) / next.scale - worldBeforeX) < 1e-9);
  assert.ok(Math.abs((nextMidY - next.y) / next.scale - worldBeforeY) < 1e-9);
});

test('clampGraphViewportPan hard-stops panning when zoomed in larger than viewport', () => {
  const bounds: GraphViewportBounds = {
    containerWidth: 1000,
    containerHeight: 600,
    contentWidth: 1200,
    contentHeight: 800,
  };
  const scale = 1.5; // scaledW = 1800 > 1000, scaledH = 1200 > 600
  const padding = 96;

  const farNegative = clampGraphViewportPan({ x: -10000, y: -10000, scale }, bounds, padding);
  assert.equal(farNegative.x, bounds.containerWidth - bounds.contentWidth * scale - padding);
  assert.equal(farNegative.y, bounds.containerHeight - bounds.contentHeight * scale - padding);
  assert.equal(farNegative.scale, scale);

  const farPositive = clampGraphViewportPan({ x: 10000, y: 10000, scale }, bounds, padding);
  assert.equal(farPositive.x, padding);
  assert.equal(farPositive.y, padding);
  assert.equal(farPositive.scale, scale);

  const inBounds = clampGraphViewportPan({ x: -300, y: -200, scale }, bounds, padding);
  assert.equal(inBounds.x, -300);
  assert.equal(inBounds.y, -200);
});

test('clampGraphViewportPan keeps fitted graph centered within tight bounds', () => {
  const bounds: GraphViewportBounds = {
    containerWidth: 1000,
    containerHeight: 700,
    contentWidth: 800,
    contentHeight: 500,
  };
  const scale = 0.8; // scaledW = 640 <= 1000, scaledH = 400 <= 700
  const centerX = (1000 - 640) / 2; // 180
  const centerY = (700 - 400) / 2; // 150
  const slackX = Math.min(96, 1000 * 0.15); // 96
  const slackY = Math.min(96, 700 * 0.15); // 96

  const pushedLeft = clampGraphViewportPan({ x: -5000, y: -5000, scale }, bounds);
  assert.equal(pushedLeft.x, Math.max(16, centerX - slackX));
  assert.equal(pushedLeft.y, Math.max(16, centerY - slackY));

  const pushedRight = clampGraphViewportPan({ x: 5000, y: 5000, scale }, bounds);
  assert.equal(pushedRight.x, Math.min(1000 - 640 - 16, centerX + slackX));
  assert.equal(pushedRight.y, Math.min(700 - 400 - 16, centerY + slackY));

  // Near-container-width content (scaled + 32 > container) falls back to [center - slack, center + slack]
  const tightBounds: GraphViewportBounds = {
    containerWidth: 1000,
    containerHeight: 600,
    contentWidth: 990,
    contentHeight: 590,
  };
  const tightMin = clampGraphViewportPan({ x: -5000, y: -5000, scale: 1 }, tightBounds);
  assert.equal(tightMin.x, (1000 - 990) / 2 - Math.min(96, 1000 * 0.15));
  assert.equal(tightMin.y, (600 - 590) / 2 - Math.min(96, 600 * 0.15));
});

test('applyGraphWheelEvent stops cleanly at clamped boundary under repeated massive pan deltas', () => {
  const bounds: GraphViewportBounds = {
    containerWidth: 1000,
    containerHeight: 600,
    contentWidth: 1200,
    contentHeight: 800,
  };
  let state: GraphViewport = { x: 0, y: 0, scale: 1.5 };

  for (let i = 0; i < 10; i += 1) {
    state = applyGraphWheelEvent(
      state,
      { deltaX: 5000, deltaY: 5000, deltaMode: 0, ctrlKey: false, cursorX: 500, cursorY: 300 },
      bounds
    );
  }
  assert.equal(state.x, 1000 - 1200 * 1.5 - 96);
  assert.equal(state.y, 600 - 800 * 1.5 - 96);
  assert.equal(state.scale, 1.5);

  for (let i = 0; i < 10; i += 1) {
    state = applyGraphWheelEvent(
      state,
      { deltaX: -5000, deltaY: -5000, deltaMode: 0, ctrlKey: false, cursorX: 500, cursorY: 300 },
      bounds
    );
  }
  assert.equal(state.x, 96);
  assert.equal(state.y, 96);
  assert.equal(state.scale, 1.5);
});
