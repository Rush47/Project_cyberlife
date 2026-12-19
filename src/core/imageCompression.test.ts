import assert from 'node:assert/strict';
import test from 'node:test';
import { calculateAspectFitDimensions } from './imageCompression.ts';

test('preserves dimensions when image is within max bounds', () => {
  assert.deepEqual(calculateAspectFitDimensions(800, 600, 960), { width: 800, height: 600 });
  assert.deepEqual(calculateAspectFitDimensions(400, 400, 960), { width: 400, height: 400 });
});

test('scales down portrait phone screenshot preserving aspect ratio', () => {
  // 1080x2340 phone screenshot (Huawei P Smart 2019 / modern smartphones)
  const result = calculateAspectFitDimensions(1080, 2340, 960);
  assert.equal(result.height, 960);
  assert.equal(result.width, Math.round((1080 * 960) / 2340)); // 443
});

test('scales down landscape desktop screenshot preserving aspect ratio', () => {
  // 1920x1080 desktop capture
  const result = calculateAspectFitDimensions(1920, 1080, 960);
  assert.equal(result.width, 960);
  assert.equal(result.height, Math.round((1080 * 960) / 1920)); // 540
});

test('handles edge cases with zero, negative, or square dimensions gracefully', () => {
  assert.deepEqual(calculateAspectFitDimensions(0, 0, 960), { width: 960, height: 960 });
  assert.deepEqual(calculateAspectFitDimensions(-100, 500, 960), { width: 960, height: 960 });
  assert.deepEqual(calculateAspectFitDimensions(2000, 2000, 960), { width: 960, height: 960 });
});
