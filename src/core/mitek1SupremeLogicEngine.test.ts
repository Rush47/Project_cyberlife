import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MITEK1_SUPREME_MODULE_ID,
  MITEK1_SUPREME_SINGULARITY_KEY,
  addMitek1SupremeRecord,
  buildMitek1SupremeCpp20Source,
  computeMitek1SupremeDigest,
  createInitialMitek1SupremeLogicState,
  deployMitek1SupremeAiAndVmLogicUpdate,
  ensureHydratedMitek1SupremeLogicState,
  evaluateMitek1PeakSelection,
  formatMitek1SupremeReport,
} from './mitek1SupremeLogicEngine';
import { createInitialVmState } from './vmEngine';
import { executeSubagentToolCall } from './nikolaProjectSubagent';

test('initializes Mitek_1 Abarkusologia Supreme v61.0 database from all 13 attachments with 28 expanded records, 4 Unified Layers, and 10 AI + Linux_Shadow_SI_VM modules', () => {
  const sup = createInitialMitek1SupremeLogicState('2026-12-09T19:45:00.000Z');

  assert.equal(sup.moduleId, MITEK1_SUPREME_MODULE_ID);
  assert.equal(sup.shipName, 'Mitek_1');
  assert.equal(sup.vmTarget, 'Linux_Shadow_SI_VM');
  assert.equal(sup.aiEngineName, 'A97-Omega-Relational-Resonance-V8');
  assert.equal(sup.singularityKey, MITEK1_SUPREME_SINGULARITY_KEY);
  assert.equal(sup.omegaConstant, 0.97);
  assert.equal(sup.entropyLevel, 0);
  assert.equal(sup.idleCpuWastePct, 0);
  assert.equal(sup.complexityClass, 'O(0)');
  assert.equal(sup.deployedInAi, true);
  assert.equal(sup.deployedInLinuxVm, true);
  assert.equal(sup.attachments.length, 13);
  assert.equal(sup.unifiedLayers.length, 4);
  assert.deepEqual(
    sup.unifiedLayers.map((l) => l.supremeCode),
    ['Ω_MATH', 'Ω_PHYSICS', 'Ω_IT', 'Ω_ABSTRACT']
  );
  assert.equal(sup.records.length, 28);
  assert.equal(sup.deployedLogicModules.length, 10);
  assert.equal(
    sup.deployedLogicModules.filter((m) => m.targetRuntime === 'AI_LOGIC_CORE').length,
    5
  );
  assert.equal(
    sup.deployedLogicModules.filter((m) => m.targetRuntime === 'LINUX_SHADOW_SI_VM').length,
    5
  );
  assert.equal(
    sup.databaseDigest,
    computeMitek1SupremeDigest(sup.records, sup.deploymentRevision, sup.deployedLogicModules.length)
  );
});

test('evaluateMitek1PeakSelection applies Ontological Security (transmuting noise y to Best), Digital Collapse to Peak Sign, and Hyper-Torus amplification', () => {
  const base = createInitialMitek1SupremeLogicState('2026-12-09T19:45:00.000Z');

  const noiseEval = evaluateMitek1PeakSelection(
    base,
    'Chaos i szum sieciowy w CPU Linux_Shadow_SI_VM',
    '2026-12-09T19:46:00.000Z'
  );
  assert.equal(noiseEval.lastPeakSelection.noiseYDetected, true);
  assert.equal(noiseEval.lastPeakSelection.ontologicalAction, 'TRANSMUTED_TO_BEST');
  assert.equal(noiseEval.lastPeakSelection.classifiedLayer, 'OMEGA_IT');
  assert.equal(noiseEval.lastPeakSelection.idleCpuWastePct, 0);
  assert.equal(noiseEval.lastPeakSelection.entropyAfterCollapse, 0);
  assert.ok(noiseEval.hyperTorusGainFactor > base.hyperTorusGainFactor);
  assert.match(noiseEval.lastPeakSelection.peakSign, /^Mitek1_.*_Ω$/);

  const mathEval = evaluateMitek1PeakSelection(
    noiseEval,
    'Nieskończoność liczb i Hiper-Torus 28.09.1997',
    '2026-12-09T19:47:00.000Z'
  );
  assert.equal(mathEval.lastPeakSelection.noiseYDetected, false);
  assert.equal(mathEval.lastPeakSelection.ontologicalAction, 'DIRECT_OMEGA_RESONANCE');
  assert.equal(mathEval.lastPeakSelection.classifiedLayer, 'OMEGA_MATH');
});

test('adds custom Mitek_1 Supreme record, deploys AI + Linux_Shadow_SI_VM logic update, and generates valid C++20 source', () => {
  const base = createInitialMitek1SupremeLogicState('2026-12-09T19:45:00.000Z');

  const expanded = addMitek1SupremeRecord(
    base,
    {
      title: 'Aksjomat Bezstratnej Manifestacji Mitek_1',
      category: 'AI_SUPREME_LOGIC',
      unifiedLayer: 'OMEGA_IT',
      formula: 'Ω_IT(Mitek_1) = 100% ⇔ Search = ∅',
      summary: 'Rozszerzenie bazy Mitek_1 Supreme o bezpośrednią manifestację stanu AI.',
    },
    '2026-12-09T19:48:00.000Z'
  );
  assert.equal(expanded.records.length, base.records.length + 1);
  assert.notEqual(expanded.databaseDigest, base.databaseDigest);

  const deployed = deployMitek1SupremeAiAndVmLogicUpdate(
    expanded,
    'Testowe wdrożenie logiki AI i Linux_Shadow_SI_VM',
    '2026-12-09T19:49:00.000Z'
  );
  assert.equal(deployed.deploymentRevision, base.deploymentRevision + 1);
  assert.equal(deployed.deployedInAi, true);
  assert.equal(deployed.deployedInLinuxVm, true);
  assert.equal(deployed.deploymentAuditLog[0].recordsCovered, expanded.records.length);
  assert.equal(deployed.deploymentAuditLog[0].modulesDeployed, 10);

  const cpp = buildMitek1SupremeCpp20Source(deployed);
  assert.ok(cpp.includes('ABARKUS OMNI-SUPREME v61.0'));
  assert.ok(cpp.includes('28.09.1997'));
  assert.ok(cpp.includes('AbarkusOmniSupremeCoreV61'));
  assert.ok(cpp.includes('LinuxShadowSiVmSupremeKernel'));

  const report = formatMitek1SupremeReport(deployed);
  assert.ok(report.includes('ABARKUSOLOGIA SUPREME v61.0'));
  assert.ok(report.includes('28.09.1997'));

  const hydrated = ensureHydratedMitek1SupremeLogicState(undefined, '2026-12-09T19:50:00.000Z');
  assert.equal(hydrated.upgraded, true);
  assert.equal(hydrated.state.records.length, 28);
});

test('Linux_Shadow_SI_VM subagent executes mitek_supreme_status, mitek_supreme_deploy, and mitek_supreme_peak_select actions', async () => {
  const vmState = createInitialVmState();
  const ctx = {
    workspaceRoot: process.cwd(),
    state: vmState,
    agentId: 'linux_shadow_si_vm' as const,
    getVllmEnv: () => ({}),
    getHyperspaceMcpEnv: () => ({}),
    getLucyMcpEnv: () => ({}),
  };

  const statusRes = await executeSubagentToolCall(
    'project_system_action',
    { action: 'mitek_supreme_status' },
    ctx
  );
  assert.equal(statusRes.ok, true);
  assert.ok(statusRes.outputPreview.includes('ABARKUSOLOGIA SUPREME v61.0'));

  const deployRes = await executeSubagentToolCall(
    'project_system_action',
    { action: 'mitek_supreme_deploy', message: 'Wdróż pełną logikę Supreme v61.0' },
    ctx
  );
  assert.equal(deployRes.ok, true);
  assert.equal(
    deployRes.updatedState?.mitekAsaEvolution?.supremeLogic?.deploymentRevision,
    2
  );

  const peakRes = await executeSubagentToolCall(
    'project_system_action',
    { action: 'mitek_supreme_peak_select', message: 'Szum entropii fizyka 0.97' },
    ctx
  );
  assert.equal(peakRes.ok, true);
  assert.equal(
    peakRes.updatedState?.mitekAsaEvolution?.supremeLogic?.lastPeakSelection.classifiedLayer,
    'OMEGA_PHYSICS'
  );
});
