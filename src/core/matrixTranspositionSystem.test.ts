import assert from 'node:assert/strict';
import test from 'node:test';
import {
  MATRIX_NUMERIC_SYSTEM_ID,
  SQUARE_3X3_MATRIX,
  applyMatrixTransposition,
  buildMatrixTranspositionWidget,
  computeSquareDeterminant,
  createInitialMatrixTranspositionState,
  parseMatrixInput,
  transposeMatrixInstant,
} from './matrixTranspositionSystem.ts';
import { createInitialVmState } from './vmEngine.ts';

test('parseMatrixInput parses attachment 6x1 column vector with Xnm and rectangular matrices', () => {
  const parsedAttachment = parseMatrixInput('[1]\n[0]\n[1]\n[1]\n[0]\n[Xnm]');
  assert.ok(parsedAttachment);
  assert.equal(parsedAttachment.length, 6);
  assert.equal(parsedAttachment[0].length, 1);
  assert.deepEqual(parsedAttachment, [['1'], ['0'], ['1'], ['1'], ['0'], ['Xnm']]);

  const parsedRect = parseMatrixInput('1 0 1\n0 1 0');
  assert.ok(parsedRect);
  assert.equal(parsedRect.length, 2);
  assert.equal(parsedRect[0].length, 3);
  assert.deepEqual(parsedRect, [
    ['1', '0', '1'],
    ['0', '1', '0'],
  ]);
});

test('transposeMatrixInstant enforces A^T_ij = A_ji, 0 FLOPs, and infinity invariants', () => {
  const parsed = parseMatrixInput('[1]\n[0]\n[1]\n[1]\n[0]\n[Xnm]')!;
  const op6x1 = transposeMatrixInstant(parsed, { presetId: 'attachment' });

  assert.equal(op6x1.rowsA, 6);
  assert.equal(op6x1.colsA, 1);
  assert.equal(op6x1.rowsAT, 1);
  assert.equal(op6x1.colsAT, 6);
  assert.equal(op6x1.costFlops, 0);
  assert.equal(op6x1.latencyNs, 0);
  assert.equal(op6x1.transposeRule, 'Aᵀ_ij = A_ji');
  assert.match(op6x1.infinityCardinalityLabel, /L\. elementów = ∞/);
  assert.match(op6x1.determinantInvariantProof, /det\(∞ᵀ\) = det\(∞\)/);

  for (let i = 0; i < op6x1.rowsAT; i += 1) {
    for (let j = 0; j < op6x1.colsAT; j += 1) {
      assert.equal(op6x1.matrixAT[i][j], op6x1.matrixA[j][i]);
    }
  }

  const op3x3 = transposeMatrixInstant(SQUARE_3X3_MATRIX, { presetId: 'square_3x3' });
  for (let i = 0; i < op3x3.rowsAT; i += 1) {
    for (let j = 0; j < op3x3.colsAT; j += 1) {
      assert.equal(op3x3.matrixAT[i][j], op3x3.matrixA[j][i]);
    }
  }
});

test('computeSquareDeterminant proves det(A^T) === det(A) for square matrices', () => {
  const detPresetA = computeSquareDeterminant([
    [1, 0, 1],
    [0, 1, 1],
    [1, 1, 0],
  ]);
  const detPresetAT = computeSquareDeterminant([
    [1, 0, 1],
    [0, 1, 1],
    [1, 1, 0],
  ]);
  assert.equal(detPresetA, -2);
  assert.equal(detPresetAT, detPresetA);

  const asym = [
    [2, 1, 3],
    [0, 4, 5],
    [1, 2, 1],
  ];
  const asymT = asym[0].map((_, c) => asym.map((row) => row[c]));
  const dA = computeSquareDeterminant(asym);
  const dAT = computeSquareDeterminant(asymT);
  assert.equal(dA, dAT);
  assert.equal(dA, -19);
});

test('applyMatrixTransposition cycles cells graphically, updates VM state, and builds 3-tab widget', () => {
  const vmState = createInitialVmState('2026-12-08T12:00:00.000Z');
  assert.equal(vmState.matrixNumericSystem?.systemId, MATRIX_NUMERIC_SYSTEM_ID);

  // Cell [0,0] starts as '1' -> cycles '1' -> '0' -> 'Xnm' -> '∞' -> '1'
  const step1 = applyMatrixTransposition(vmState, { toggleCell: { row: 0, col: 0 } });
  assert.equal(step1.operation.matrixA[0][0], '0');
  assert.equal(step1.operation.matrixAT[0][0], '0');

  const step2 = applyMatrixTransposition(step1.state, { toggleCell: { row: 0, col: 0 } });
  assert.equal(step2.operation.matrixA[0][0], 'Xnm');

  const step3 = applyMatrixTransposition(step2.state, { toggleCell: { row: 0, col: 0 } });
  assert.equal(step3.operation.matrixA[0][0], '∞');
  assert.equal(
    step3.state.linuxVmChatUser?.matrixNumericSystem?.systemId,
    MATRIX_NUMERIC_SYSTEM_ID
  );

  const step4 = applyMatrixTransposition(step3.state, { toggleCell: { row: 0, col: 0 } });
  assert.equal(step4.operation.matrixA[0][0], '1');

  const widget = buildMatrixTranspositionWidget(step4.state, step4.operation);
  assert.equal(widget.kind, 'interactive-tabs');
  assert.equal(widget.tabs.length, 3);
  assert.match(widget.title, /Aᵀ_ij = A_ji/);
});

test('createInitialMatrixTranspositionState loads attachment preset with 0 FLOPs', () => {
  const init = createInitialMatrixTranspositionState('2026-12-08T12:00:00.000Z');
  assert.equal(init.systemId, MATRIX_NUMERIC_SYSTEM_ID);
  assert.equal(init.activeOperation.rowsA, 6);
  assert.equal(init.activeOperation.colsA, 1);
  assert.equal(init.activeOperation.rowsAT, 1);
  assert.equal(init.activeOperation.colsAT, 6);
  assert.equal(init.activeOperation.costFlops, 0);
});
