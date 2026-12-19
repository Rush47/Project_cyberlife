import assert from 'node:assert/strict';
import test from 'node:test';
import {
  STATE_MATRIX_SIGMA_ID,
  applyChemistryDesignUpdate,
  applySigmaSignalAction,
  applySpaceNavUpdate,
  applyWingDesignUpdate,
  createInitialStateMatrixSigmaState,
  evaluateChemistryO1,
  evaluateSpaceNavigationO1,
  evaluateWingO1,
  formatStateMatrixSigmaReport,
} from './stateMatrixSigmaEngine';
import { createInitialVmState } from './vmEngine';
import { executeSubagentToolCall } from './nikolaProjectSubagent';
import { shouldEnableSubagentTools } from './subagentToolGating';

test('evaluateWingO1 returns instant O(1) aerodynamic lift, drag, and eliminates 48h CFD', () => {
  const lowAoa = evaluateWingO1({
    airfoilProfile: 'bionic_laminar',
    angleOfAttackDeg: 2.0,
    airspeedMs: 240,
  });
  const highAoa = evaluateWingO1({
    airfoilProfile: 'bionic_laminar',
    angleOfAttackDeg: 8.0,
    airspeedMs: 240,
  });

  assert.equal(lowAoa.cfdHoursEliminated, 48);
  assert.ok(highAoa.liftCoeffCl > lowAoa.liftCoeffCl, 'Higher AoA should increase CL');
  assert.ok(highAoa.liftForceKn > lowAoa.liftForceKn, 'Higher AoA should increase Lift kN');
  assert.notEqual(lowAoa.stateHashO1, highAoa.stateHashO1);
});

test('evaluateSpaceNavigationO1 builds 6x6 vector chessboard with zero mid-flight course corrections', () => {
  const toMars = evaluateSpaceNavigationO1({ origin: 'earth', destination: 'mars' });
  const toJupiter = evaluateSpaceNavigationO1({ origin: 'earth', destination: 'jupiter' });

  assert.equal(toMars.courseCorrectionsNeeded, 0);
  assert.equal(toMars.vectorGrid.length, 36);
  assert.ok(toMars.trajectoryCells.length >= 2);
  assert.ok(toMars.vectorGrid.some((c) => c.onActiveTrajectory));
  assert.ok(toJupiter.distanceMkm > toMars.distanceMkm);
  assert.ok(toJupiter.deltaVKms > toMars.deltaVKms);
});

test('evaluateChemistryO1 computes deterministic O(1) drug and material design profiles', () => {
  const drug = evaluateChemistryO1({
    mode: 'drug',
    targetName: 'Inhibitor 97-Test',
    molecularWeightDa: 340,
    polarityIndex: 0.45,
  });
  const material = evaluateChemistryO1({
    mode: 'material',
    targetName: 'Nadprzewodnik 97-Test',
    crystalSymmetry: 10,
    dopingRatioPct: 9.5,
  });

  assert.equal(drug.mode, 'drug');
  assert.ok(drug.bindingAffinityKcal < 0, 'Drug binding ΔG should be negative');
  assert.ok(drug.bioavailabilityPct > 0 && drug.bioavailabilityPct <= 100);
  assert.equal(material.mode, 'material');
  assert.ok(material.tensileStrengthGpa > 0);
  assert.ok(material.criticalTempK > 0);
  assert.notEqual(drug.stateHashO1, material.stateHashO1);
});

test('Signal Σ maintains Δ=0 non-mutation invariant, detects dead paths, self-seals faults with 0 infections, and saves Dark Silicon energy', () => {
  let vm = createInitialVmState();
  const initial = createInitialStateMatrixSigmaState();
  vm = { ...vm, stateMatrixSigma: initial };

  // 1. Live non-intrusive debug probe
  const probed = applySigmaSignalAction(vm, { action: 'inject_sigma_probe' });
  assert.equal(probed.stateMatrixSigma.sigmaEngine.stateMutationDelta, 0);
  assert.equal(probed.stateMatrixSigma.sigmaEngine.nonMutatingInvariantVerified, true);
  assert.ok(probed.stateMatrixSigma.sigmaEngine.deadPathsFoundCount >= 2);
  assert.equal(
    probed.stateMatrixSigma.sigmaEngine.probeRunsCount,
    initial.sigmaEngine.probeRunsCount + 1
  );

  // 2. Self-sealing fault isolation (0 downstream infections)
  const sealed = applySigmaSignalAction(probed.state, {
    action: 'seal_fault',
    targetGateId: 'G06-BRANCH',
  });
  assert.equal(sealed.stateMatrixSigma.sigmaEngine.infectedDownstreamNodes, 0);
  assert.equal(sealed.stateMatrixSigma.sigmaEngine.faultsSealedCount, 1);
  const sealedGate = sealed.stateMatrixSigma.sigmaEngine.gates.find((g) => g.id === 'G06-BRANCH');
  assert.equal(sealedGate?.status, 'SEALED_FAULT');
  assert.equal(sealedGate?.faultIsolated, true);

  // 3. Dark Silicon toggle reduces active Watt power when enabled vs disabled
  const disabledDark = applySigmaSignalAction(sealed.state, {
    action: 'toggle_dark_silicon',
    darkSiliconEnabled: false,
  });
  const enabledDark = applySigmaSignalAction(disabledDark.state, {
    action: 'toggle_dark_silicon',
    darkSiliconEnabled: true,
  });
  assert.ok(
    enabledDark.stateMatrixSigma.sigmaEngine.activePowerW <
      disabledDark.stateMatrixSigma.sigmaEngine.activePowerW,
    'Dark Silicon enabled must consume less power than disabled'
  );
  assert.ok(enabledDark.stateMatrixSigma.sigmaEngine.energySavedPct > 30);
});

test('State mutation helpers update VmTransmissionState and format full report', () => {
  const vm = createInitialVmState();
  const w = applyWingDesignUpdate(vm, { airfoilProfile: 'hypersonic_wedge', airspeedMs: 360 });
  const s = applySpaceNavUpdate(w.state, { origin: 'earth', destination: 'mitek_1' });
  const c = applyChemistryDesignUpdate(s.state, {
    mode: 'material',
    targetName: 'Grafen Mitek_1',
  });
  assert.equal(c.stateMatrixSigma.moduleId, STATE_MATRIX_SIGMA_ID);
  assert.equal(c.stateMatrixSigma.spaceNav.destination, 'mitek_1');
  const report = formatStateMatrixSigmaReport(c.stateMatrixSigma);
  assert.ok(report.includes('MATRYCA STANÓW O(1)'));
  assert.ok(report.includes('Dark Silicon'));
});

test('Linux_Shadow_SI_VM subagent tool gating and system actions support State Matrix O(1) & Signal Σ', async () => {
  assert.equal(
    shouldEnableSubagentTools('Wstrzyknij sygnał Σ i pokaż martwe ścieżki', null, false, 'linux_shadow_si_vm'),
    true
  );
  assert.equal(
    shouldEnableSubagentTools('Zaprojektuj skrzydło samolotu w Matrycy Stanów', null, false, 'linux_shadow_si_vm'),
    true
  );

  const vm = createInitialVmState();
  const ctx = {
    workspaceRoot: process.cwd(),
    state: vm,
    agentId: 'linux_shadow_si_vm' as const,
    getVllmEnv: () => ({}),
    getHyperspaceMcpEnv: () => ({}),
    getLucyMcpEnv: () => ({}),
  };

  const statusRes = await executeSubagentToolCall(
    'project_system_action',
    { action: 'state_matrix_status' },
    ctx
  );
  assert.equal(statusRes.ok, true);
  assert.ok(statusRes.outputPreview.includes('STATE-MATRIX-O1-SIGMA-97-V1'));

  const sealRes = await executeSubagentToolCall(
    'project_system_action',
    { action: 'sigma_seal_fault' },
    ctx
  );
  assert.equal(sealRes.ok, true);
  assert.equal(sealRes.updatedState?.stateMatrixSigma?.sigmaEngine.faultsSealedCount, 1);
  assert.equal(sealRes.updatedState?.stateMatrixSigma?.sigmaEngine.infectedDownstreamNodes, 0);
});
