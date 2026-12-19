import test from 'node:test';
import assert from 'node:assert/strict';
import { computeSafeViewportCanvasSize } from './viewportSizing';

test('preserves exact container aspect ratio on 360px mobile screen without forcing 200px height', () => {
  // Huawei P Smart 2019 (360px logical width, 326px inner container, 16:9 height = 183px, DPR 3)
  const size = computeSafeViewportCanvasSize(326, 183, 3, false);
  assert.equal(size.width, 326);
  assert.equal(size.height, 183);
  assert.equal(size.pixelRatio, 2);
  assert.ok(Math.abs(size.aspect - 326 / 183) < 0.0001);
});

test('handles zoomed fractional dimensions and clamps pixel ratio on software WebGL', () => {
  const size = computeSafeViewportCanvasSize(288.4, 162.2, 4.5, true);
  assert.equal(size.width, 288);
  assert.equal(size.height, 162);
  assert.equal(size.pixelRatio, 1);
});

test('falls back safely when container dimensions are zero or invalid', () => {
  const size = computeSafeViewportCanvasSize(0, 0, NaN, false);
  assert.equal(size.width, 320);
  assert.equal(size.height, 180);
  assert.equal(size.pixelRatio, 1);
  assert.ok(Math.abs(size.aspect - 16 / 9) < 0.01);
});

test('caps pixelRatio to 1.25 on mobile DPR 3.0 screens to keep Mali-G51 zoom compositing smooth', () => {
  const size = computeSafeViewportCanvasSize(344, 258, 3, false, 2, true);
  assert.equal(size.width, 344);
  assert.equal(size.height, 258);
  assert.equal(size.pixelRatio, 1.25);
});
