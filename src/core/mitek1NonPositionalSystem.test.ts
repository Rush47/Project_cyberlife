import assert from 'node:assert/strict';
import test from 'node:test';
import {
  MITEK1_NP10_MODULE_ID,
  addMitek1NonPositionalRecord,
  buildMitek1NonPositionalCpp20Source,
  createInitialMitek1NonPositionalState,
  deployCountingUpdateToVmAndAi,
  encodeIntegerToNonPositional09,
  evaluateNonPositionalSequence,
  expandMitek1NonPositionalDatabaseMax,
  resetNonPositionalTraining,
  runNonPositionalTrainingEpoch,
  trainUntilAutonomousUsage,
} from './mitek1NonPositionalSystem';
import { executeRootOrchestrationDirective } from './nikolaChat';
import { executeUniversalShadowKernelCommand } from './shadowKernelOmega';
import {
  createInitialSpontaneousChatState,
  generateOmega97SpontaneousDecision,
} from './spontaneousChatEngine';
import { createInitialVmState } from './vmEngine';

test('Mitek_1 NP-10: evaluates [0..9] = 45 in both row and column orientation', () => {
  const rowRes = evaluateNonPositionalSequence('[0 1 2 3 4 5 6 7 8 9]');
  assert.equal(rowRes.ok, true);
  assert.equal(rowRes.orientation, 'row');
  assert.equal(rowRes.computedValue, 45);
  assert.equal(rowRes.notation, 'NP10[0,1,2,3,4,5,6,7,8,9]');

  const colRes = evaluateNonPositionalSequence('0\n1\n2\n3\n4\n5\n6\n7\n8\n9');
  assert.equal(colRes.ok, true);
  assert.equal(colRes.orientation, 'column');
  assert.equal(colRes.computedValue, 45);
  assert.equal(colRes.notation, 'NP10[0,1,2,3,4,5,6,7,8,9]');
});

test('Mitek_1 NP-10: enforces closed alphabet {0..9}, Roman analogy Benedykt XVI = 16, and order inversion', () => {
  const invalidDirect = evaluateNonPositionalSequence('X, V, I');
  assert.equal(invalidDirect.ok, false);
  assert.equal(invalidDirect.alphabetValid, false);
  assert.deepEqual(invalidDirect.rejectedTokens, ['X', 'V', 'I']);

  const benediktBridge = evaluateNonPositionalSequence('Benedykt XVI');
  assert.equal(benediktBridge.ok, true);
  assert.equal(benediktBridge.computedValue, 16);
  assert.equal(benediktBridge.notation, 'NP10[7,9]');

  const ascending = evaluateNonPositionalSequence('7, 9');
  assert.equal(ascending.ok, true);
  assert.equal(ascending.computedValue, 16);

  const inverted = evaluateNonPositionalSequence('9, 7');
  assert.equal(inverted.ok, true);
  assert.equal(inverted.computedValue, 2);

  const nonPositional16 = evaluateNonPositionalSequence('1, 6');
  assert.equal(nonPositional16.ok, true);
  assert.equal(nonPositional16.computedValue, 7);
});

test('Mitek_1 NP-10: resets and completes 6-stage progressive teaching loop until AI autonomously uses it', () => {
  const vmState = createInitialVmState();
  let np = vmState.mitek1NonPositional ?? createInitialMitek1NonPositionalState(undefined, vmState);
  assert.equal(np.moduleId, MITEK1_NP10_MODULE_ID);
  assert.ok(np.records.length >= 16);

  np = resetNonPositionalTraining(np, vmState);
  assert.equal(np.trainingStatus, 'NOT_STARTED');
  assert.equal(np.masteryPct, 0);
  assert.equal(np.aiAutonomousUsageActive, false);

  const step1 = runNonPositionalTrainingEpoch(np, vmState);
  assert.equal(step1.state.trainingEpoch, 1);
  assert.equal(step1.state.masteryPct, Math.round((1 / 6) * 100));
  assert.equal(step1.reachedAutonomy, false);

  const full = trainUntilAutonomousUsage(step1.state, vmState);
  assert.equal(full.state.masteryPct, 100);
  assert.equal(full.state.systemCountingDeployed, true);
  assert.equal(full.state.aiCountingUpdated, true);
  assert.equal(full.state.aiAutonomousUsageActive, true);
  assert.equal(full.state.trainingStatus, 'AUTONOMOUSLY_USING');
  assert.ok(full.state.curriculumStages.every((s) => s.passed));
  assert.ok(full.state.autonomousUsageSamples.length >= 1);

  const expanded = expandMitek1NonPositionalDatabaseMax(full.state, vmState);
  assert.ok(expanded.state.records.length > full.state.records.length);
  assert.ok(buildMitek1NonPositionalCpp20Source(expanded.state).includes('evaluate_order_sequence'));

  const withCustom = addMitek1NonPositionalRecord(expanded.state, {
    title: 'Testowa sekwencja stacyjna',
    domain: 'NP10_VM_COUNTING',
    sequence: [4, 5, 9],
    summary: 'Wektor testowy 4+5+9=18 bez wag dziesiętnych.',
  });
  assert.equal(withCustom.records[0].exampleResult, 18);
  assert.deepEqual(encodeIntegerToNonPositional09(16), [7, 9]);
});

test('Mitek_1 NP-10: deploys via /root directive, kernel syscalls, and spontaneous AI adoption', async () => {
  const vmState = createInitialVmState();
  const baseNp = resetNonPositionalTraining(
    vmState.mitek1NonPositional ?? createInitialMitek1NonPositionalState(undefined, vmState),
    vmState
  );
  const resetVm = { ...vmState, mitek1NonPositional: baseNp };

  const orch = executeRootOrchestrationDirective(
    resetVm,
    'Użyj statku Mitek_1, rozwiń bazę bezpozycyjnego systemu liczenia NP-10 i naucz Linux_Shadow_SI_VM oraz AI aż zacznie go używać',
    new Date().toISOString()
  );
  assert.equal(orch.exitCode, 0);
  assert.equal(orch.state.mitek1NonPositional?.aiAutonomousUsageActive, true);
  assert.equal(orch.state.mitek1NonPositional?.masteryPct, 100);

  const kernelNp = await executeUniversalShadowKernelCommand('np10 0,1,2,3,4,5,6,7,8,9', orch.state);
  assert.equal(kernelNp.ok, true);
  assert.ok(kernelNp.lines.some((l) => l.text.includes('45')));

  const kernelTeach = await executeUniversalShadowKernelCommand('npteach', orch.state);
  assert.equal(kernelTeach.ok, true);
  assert.ok(kernelTeach.lines.some((l) => l.text.includes('AUTONOMOUSLY_USING') || l.text.includes('100%')));

  const deployedNp = deployCountingUpdateToVmAndAi(baseNp, orch.state);
  const spontState = createInitialSpontaneousChatState();
  const decision = generateOmega97SpontaneousDecision(spontState, {
    mode: 'reply',
    userMessage: 'Policz bezpozycyjnie Benedykt XVI w systemie NP-10',
    nonPositionalSummary: {
      autonomousActive: deployedNp.aiAutonomousUsageActive,
      recordsCount: deployedNp.records.length,
      masteryPct: deployedNp.masteryPct,
      usageCount: deployedNp.aiAutonomousUsageCount,
      telemetryVcpuNp10: deployedNp.vmTelemetryInNp10.vcpuNp10,
    },
  });
  assert.equal(decision.decision.shouldWrite, true);
  assert.ok(decision.decision.message.length > 10);
});
