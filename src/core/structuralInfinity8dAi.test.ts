import test from 'node:test';
import assert from 'node:assert/strict';
import {
  HALL_COLS,
  HALL_ROWS,
  STRUCTURAL_INFINITY_8D_MODULE_ID,
  applyAntiEquationUpdate,
  applyDimensionsTuning,
  applyImpulseToSeat,
  applySprawdzPionUpdate,
  buildInfinityCatalog,
  createInitialStructuralInfinity8dState,
  runTestZeroCalibration,
} from './structuralInfinity8dAi';
import { shouldEnableSubagentTools } from './subagentToolGating';
import { executeSubagentToolCall } from './nikolaProjectSubagent';
import { createInitialVmState } from './vmEngine';

test('initializes Structural Infinity 8D AI state with Punkt Zero, 24 fractal seats, and Vacuum fuse invariant', () => {
  const mod = createInitialStructuralInfinity8dState('2026-12-08T22:10:00.000Z');
  assert.equal(mod.moduleId, STRUCTURAL_INFINITY_8D_MODULE_ID);
  assert.equal(mod.seats.length, HALL_ROWS * HALL_COLS);
  assert.equal(mod.punktZero.x, 0);
  assert.equal(mod.punktZero.y, 1);
  assert.equal(mod.punktZero.m, 0);
  assert.equal(mod.saturationCrashes, 0);
  assert.equal(mod.dimensions8d.vacuumInvariantHeld, true);
  assert.ok(mod.dimensions8d.vacuumFuseV >= mod.tunables.vacuumMinReservePct);
  assert.match(mod.structuralFingerprint, /^A97-8D-[0-9A-F]{8}-[0-9A-F]{8}$/);
});

test('Test Zero calibrates anchor from (0,0,0) and records Black-Box trace', () => {
  const initial = createInitialStructuralInfinity8dState();
  const afterZero = runTestZeroCalibration(initial);
  assert.equal(afterZero.punktZero.testZeroRuns, initial.punktZero.testZeroRuns + 1);
  assert.equal(afterZero.punktZero.driftDirection, 'CENTERED');
  assert.equal(afterZero.blackBoxTrace[0].eventType, 'TEST_ZERO');
  assert.ok(afterZero.totalImpulsesProcessed > initial.totalImpulsesProcessed);
});

test('Overflow Rule shifts excess impulses to deeper layer with zero saturation crashes and updates fingerprint', () => {
  let mod = createInitialStructuralInfinity8dState();
  const fpBefore = mod.structuralFingerprint;
  const shiftsBefore = mod.totalOverflowShifts;

  // Send heavy repeated impulses to seat R1-M1 until overflow triggers
  for (let i = 0; i < 4; i += 1) {
    mod = applyImpulseToSeat(mod, 1, 1, 3);
  }
  const seatR1M1 = mod.seats.find((s) => s.id === 'R1-M1');
  assert.ok(seatR1M1);
  assert.ok(seatR1M1.overflowLayer >= 1);
  assert.ok(mod.totalOverflowShifts > shiftsBefore);
  assert.equal(mod.saturationCrashes, 0);
  assert.notEqual(mod.structuralFingerprint, fpBefore);
  assert.equal(mod.dimensions8d.vacuumInvariantHeld, true);
});

test('sprawdzPion distinguishes two halls with identical apparent sum 1.0000 via Transparency Coefficient and Fingerprint', () => {
  const initial = createInitialStructuralInfinity8dState();
  const checked = applySprawdzPionUpdate(initial, 'R1-M2');
  const eq = checked.verticalCheck.equalSumComparison;

  assert.equal(eq.solidHall.apparentSum, 1.0);
  assert.equal(eq.fragileHall.apparentSum, 1.0);
  assert.equal(eq.sameScalarSumVerified, true);
  assert.equal(eq.fingerprintsDistinctVerified, true);
  assert.notEqual(eq.solidHall.structuralFingerprint, eq.fragileHall.structuralFingerprint);
  assert.ok(eq.solidHall.transparencyCoefficient > eq.fragileHall.transparencyCoefficient);
  assert.ok(eq.solidHall.foundationHealthPct > eq.fragileHall.foundationHealthPct);
});

test('Infinity Catalog 10-impulse test differentiates convergent vs dense infinities and Antyrownanie resolves in O(1)', () => {
  const catalog = buildInfinityCatalog();
  assert.equal(catalog.length, 5);
  const convergent = catalog.find((c) => c.id === 'convergent-01');
  const dense = catalog.find((c) => c.id === 'dense-09');
  assert.ok(convergent && dense);
  assert.equal(convergent.curve10.length, 10);
  assert.equal(dense.curve10.length, 10);
  // Dense infinity retains dramatically larger potential y after 10 impulses than fast convergent infinity
  assert.ok(dense.yAfter10Impulses > convergent.yAfter10Impulses * 100);

  const initial = createInitialStructuralInfinity8dState();
  const resolved = applyAntiEquationUpdate(initial, {
    catalogId: 'type-1-05',
    targetHorizonC: 20,
    epsilon: 0.5,
  });
  assert.equal(resolved.antiEquation.resolutionComplexity, 'O(1)');
  assert.equal(resolved.antiEquation.targetHorizonC, 20);
  assert.equal(resolved.antiEquation.instantFirstTermA1, 10);
});

test('8D dimension tuning clamps unsafe values and enforces Vacuum fuse minimum reserve', () => {
  const initial = createInitialStructuralInfinity8dState();
  const tuned = applyDimensionsTuning(initial, {
    epsRow: 99,
    epsDepth: -5,
    vacuumMinReservePct: 30,
  });
  assert.equal(tuned.tunables.epsRow, 0.95);
  assert.equal(tuned.tunables.epsDepth, 0.1);
  assert.equal(tuned.tunables.vacuumMinReservePct, 30);
  assert.ok(tuned.dimensions8d.vacuumFuseV >= 30);
  assert.equal(tuned.dimensions8d.vacuumInvariantHeld, true);
});

test('AI Decision Optimizer selects an available low-saturation seat with high remaining potential y', () => {
  const mod = createInitialStructuralInfinity8dState();
  const recSeat = mod.seats.find((s) => s.id === mod.decisionOptimizer.recommendedSeatId);
  assert.ok(recSeat);
  assert.equal(recSeat.saturationPct, 0);
  assert.ok(mod.decisionOptimizer.advisoryText.includes(recSeat.id));
});

test('Linux_Shadow_SI_VM subagent tool gating and project_system_action handle 8D Structural Infinity commands', async () => {
  assert.equal(
    shouldEnableSubagentTools('Wykonaj sprawdzPion i uruchom Test Zero', null, false, 'linux_shadow_si_vm'),
    true
  );
  assert.equal(
    shouldEnableSubagentTools('Pokaż katalog nieskończoności i antyrównanie', null, false, 'linux_shadow_si_vm'),
    true
  );

  const vmState = createInitialVmState();
  const ctx = {
    workspaceRoot: process.cwd(),
    state: vmState,
    agentId: 'linux_shadow_si_vm' as const,
    getVllmEnv: () => ({}),
    getHyperspaceMcpEnv: () => ({}),
    getLucyMcpEnv: () => ({}),
  };

  const statusRes = await executeSubagentToolCall('project_system_action', { action: 'structural_8d_status' }, ctx);
  assert.equal(statusRes.ok, true);
  assert.ok(statusRes.outputPreview.includes('STRUCTURAL-INFINITY-8D-AI-97-V1'));

  const zeroRes = await executeSubagentToolCall('project_system_action', { action: 'structural_8d_test_zero' }, ctx);
  assert.equal(zeroRes.ok, true);
  assert.ok(zeroRes.updatedState?.structuralInfinity8d);
  assert.equal(zeroRes.updatedState.structuralInfinity8d.punktZero.testZeroRuns, 2);

  const pionRes = await executeSubagentToolCall('project_system_action', { action: 'structural_8d_sprawdz_pion' }, ctx);
  assert.equal(pionRes.ok, true);
  assert.ok(pionRes.outputPreview.includes('Przejrzystość='));

  const antiRes = await executeSubagentToolCall('project_system_action', { action: 'structural_8d_anti_equation' }, ctx);
  assert.equal(antiRes.ok, true);
  assert.ok(antiRes.outputPreview.includes('O(1) Antyrównanie'));
});
