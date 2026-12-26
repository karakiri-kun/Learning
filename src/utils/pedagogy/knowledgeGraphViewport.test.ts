import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applyGraphPinchGesture,
  applyGraphWheelEvent,
  clampGraphScale,
  MAX_GRAPH_SCALE,
  MIN_GRAPH_SCALE,
  type GraphViewport,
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
