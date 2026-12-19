import assert from 'node:assert/strict';
import test from 'node:test';
import {
  FEATURED_ABARKUS_ATTACHMENTS,
  MITEK1_ABARKUS_MODULE_ID,
  MITEK1_ABARKUS_PILLARS,
  addCustomMitek1AbarkusRecord,
  buildMitek1AbarkusUltimateCoreCpp20,
  compileCrossDomainMetaTemplate,
  createInitialMitek1AbarkusState,
  deployAbarkusCountingSystemAndAiUpgrade,
  evaluateAbarkusOperator,
  evaluateAcscParametricField,
  expandMitek1AbarkusDatabaseMax,
  runAbarkusEvolutionCycle,
  runDkaResonanceSolver,
  runHybridPenetrationPde,
} from './mitek1AbarkusSystem.ts';

test('Initial Mitek_1 Abarkus Mega-Database covers all 7 pillars with >= 42 records and valid local attachment paths', () => {
  const state = createInitialMitek1AbarkusState();
  assert.equal(state.moduleId, MITEK1_ABARKUS_MODULE_ID);
  assert.equal(state.countingMode, 'ABARKUS_PRIMARY');
  assert.equal(state.aiAbarkusAdopted, true);
  assert.equal(state.vmAbarkusCountingActive, true);
  assert.ok(state.records.length >= 42, `Expected >=42 records, got ${state.records.length}`);

  const representedPillars = new Set(state.records.map((r) => r.pillar));
  for (const pillar of MITEK1_ABARKUS_PILLARS) {
    assert.ok(representedPillars.has(pillar.id), `Missing pillar ${pillar.id}`);
  }

  for (const att of FEATURED_ABARKUS_ATTACHMENTS) {
    assert.ok(
      att.assetUrl.startsWith('/assets/aistudio/Screenshot_20261211_14'),
      `Invalid asset URL ${att.assetUrl}`
    );
  }
});

test('Operator Abarkus evaluates arithmetic, Basel series, integral, Fermat, BHP loop guard, Collapse ∅, and pulsating sin(t)', () => {
  const arith = evaluateAbarkusOperator('(97 + 3) * 2');
  assert.equal(arith.ok, true);
  assert.equal(arith.numericValue, 200);

  const bhp = evaluateAbarkusOperator('Ab(Ab(97*2))');
  assert.equal(bhp.ok, true);
  assert.ok(bhp.bhpWarnings.length > 0);
  assert.equal(bhp.numericValue, 194);

  const basel = evaluateAbarkusOperator('sum(1/n^2)');
  assert.equal(basel.ok, true);
  assert.ok(basel.displayResult.includes('π²/6'));

  const integral = evaluateAbarkusOperator('int_0^2 2x dx');
  assert.equal(integral.ok, true);
  assert.equal(integral.numericValue, 4);

  const fermat = evaluateAbarkusOperator('X^n + Y^n = Z^n');
  assert.equal(fermat.ok, true);
  assert.equal(fermat.outputKind, 'SYMBOLIC_INSIGHT');
  assert.ok(fermat.displayResult.includes('STOP'));

  const divZero = evaluateAbarkusOperator('12/0');
  assert.equal(divZero.outputKind, 'COLLAPSE_VOID');
  assert.ok(divZero.displayResult.includes('∅'));

  const zeroPowZero = evaluateAbarkusOperator('0^0');
  assert.equal(zeroPowZero.outputKind, 'COLLAPSE_VOID');

  const pulsating = evaluateAbarkusOperator('sin(t)');
  assert.equal(pulsating.outputKind, 'PULSATING');
  assert.ok(pulsating.abarkusNotation.includes('≈'));

  const holo = evaluateAbarkusOperator('holograf');
  assert.equal(holo.ok, true);
  assert.ok(holo.explanation.length > 10);
});

test('ACSC Parametric Field enforces y = S - x, Threshold P jump, Strict Paradox, DFA Expansion, and 12-tick wave clock', () => {
  const jump = evaluateAcscParametricField({ x: 97, S: 100, P: 0.97, mode: 'DFA_EXPANSION' });
  assert.equal(jump.complementY, 3);
  assert.equal(jump.thresholdJumpTriggered, true);
  assert.equal(jump.effectiveOutput, 1);
  assert.equal(jump.waveClockPoints.length, 12);

  const strictParadox = evaluateAcscParametricField({
    x: 120,
    S: 100,
    P: 0.97,
    mode: 'STRICT_PARADOX',
  });
  assert.equal(strictParadox.paradoxDetected, true);
  assert.equal(strictParadox.fieldExpanded, false);

  const dfaExpand = evaluateAcscParametricField({
    x: 120,
    S: 100,
    P: 0.97,
    mode: 'DFA_EXPANSION',
  });
  assert.equal(dfaExpand.fieldExpanded, true);
  assert.equal(dfaExpand.paradoxDetected, false);
  assert.ok(dfaExpand.activeFieldS > 120);
  assert.ok(dfaExpand.expansionTraceE > 1.2);
});

test('DKA Forced Resonance solver converges to (LHS/RHS)*lambda = 1 with Lyapunov damping and collapses on rhs=0', () => {
  const conv = runDkaResonanceSolver({ lhs: 120, rhs: 97, eta: 0.45, maxSteps: 24 });
  assert.equal(conv.ok, true);
  assert.ok(Math.abs(conv.finalResonance - 1) < 0.01);

  const damped = runDkaResonanceSolver({ lhs: 200, rhs: 10, eta: 5.0, maxSteps: 24 });
  assert.equal(damped.ok, true);
  assert.equal(damped.etaClamped, true);
  assert.ok(Number.isFinite(damped.finalLambda));

  const zeroCollapse = runDkaResonanceSolver({ lhs: 120, rhs: 0, eta: 0.45 });
  assert.equal(zeroCollapse.ok, false);
});

test('Hybrid Penetration PDE enforces CFL stability and Meta-Template Transpiler bounds exponents', () => {
  const pde = runHybridPenetrationPde({ advectionA: 2.5, diffusionD: 1.2, dt: 0.8, dx: 1.0 });
  assert.equal(pde.stable, true);
  assert.equal(pde.gridAfter.length, pde.gridBefore.length);

  const erosion = compileCrossDomainMetaTemplate({
    templateId: 'EROSION',
    domain: 'PSYCHOLOGY',
    paramA: 10,
    paramB: 0,
    paramC: 99,
  });
  assert.equal(erosion.ok, true);
  assert.ok(Number.isFinite(erosion.computedValue));
  assert.ok(erosion.l1ToL4Cascade.l4Intent.includes('Psychologia'));

  const arch = compileCrossDomainMetaTemplate({
    templateId: 'DENSITY_ARCHIMEDES',
    domain: 'ECONOMY',
    paramA: 40,
    paramB: 8,
    paramC: 2,
  });
  assert.equal(arch.ok, true);
  assert.ok(arch.computedValue > 0);
});

test('Database expansion, custom record insertion, Evolution Cycle, Deployment, and C++20 code generation work end-to-end', () => {
  const init = createInitialMitek1AbarkusState();
  const expanded = expandMitek1AbarkusDatabaseMax(init);
  assert.ok(expanded.state.records.length > init.records.length);
  assert.ok(expanded.state.evolution.fieldHorizonS > init.evolution.fieldHorizonS);

  const added = addCustomMitek1AbarkusRecord(expanded.state, {
    title: 'Testowa Reguła Rezonansu Mitek_1',
    pillar: 'DKA_RESONANCE',
    formula: '𝔸_b[(LHS/RHS)*λ] → 1',
    summary: 'Weryfikacja dodawania rekordu.',
  });
  assert.equal(added.state.records.length, expanded.state.records.length + 1);

  const evolved = runAbarkusEvolutionCycle(added.state);
  assert.equal(evolved.state.evolution.generation, added.state.evolution.generation + 1);
  assert.ok(evolved.state.evolution.fitnessPct >= added.state.evolution.fitnessPct);

  const deployed = deployAbarkusCountingSystemAndAiUpgrade(evolved.state);
  assert.equal(deployed.state.countingMode, 'ABARKUS_PRIMARY');
  assert.equal(deployed.state.deploymentRevision, evolved.state.deploymentRevision + 1);

  const cpp = buildMitek1AbarkusUltimateCoreCpp20(deployed.state);
  assert.ok(cpp.includes('namespace mitek1::abarkus'));
  assert.ok(cpp.includes('solveDkaResonance'));
  assert.ok(cpp.includes('evaluateAcscDfa'));
});
