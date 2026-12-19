import test from 'node:test';
import assert from 'node:assert/strict';
import {
  REACTIVE_ALGEBRA_PROGRAMMING_97_ID,
  buildReactiveAlgebraProgramming97ChatReport,
  createInitialReactiveAlgebraProgramming97State,
  evaluateConditionalReactionOtimes,
  evaluateDiamondReaction,
  executeReactiveAlgebraProgramming97Operation,
  isReactiveAlgebraProgramming97Query,
} from './reactiveAlgebraProgramming97';

test('Conditional Operator ⊗ adds when both arguments are even and multiplies when at least one is odd', () => {
  const evenCase = evaluateConditionalReactionOtimes(4, 6);
  assert.equal(evenCase.bothEven, true);
  assert.equal(evenCase.operationUsed, 'ADDITION (a + b)');
  assert.equal(evenCase.result, 10);

  const oddCase = evaluateConditionalReactionOtimes(3, 6);
  assert.equal(oddCase.bothEven, false);
  assert.equal(oddCase.operationUsed, 'MULTIPLICATION (a · b)');
  assert.equal(oddCase.result, 18);
});

test('Reactive Algebra Diamond Operator ◊ produces Amplification on Synergy, Reduction on Conflict, and Transformation on Neutral with Trace Δ', () => {
  // 1. Synergy (+1 ◊ +1) -> Amplification + small trace Δ
  const synergy = evaluateDiamondReaction(4, 1, 6, 1, 'SYNERGY_AMPLIFICATION');
  assert.equal(synergy.scenario, 'SYNERGY_AMPLIFICATION');
  assert.equal(synergy.phenomenonType, 'Wzmocnienie');
  assert.equal(synergy.primaryResultValue, 20);
  assert.ok(synergy.traceDelta.deltaMagnitude < 2);

  // 2. Conflict (+1 ◊ -1) -> Reduction + large trace Δ (heat)
  const conflict = evaluateDiamondReaction(4, 1, 6, -1, 'CONFLICT_REDUCTION');
  assert.equal(conflict.scenario, 'CONFLICT_REDUCTION');
  assert.equal(conflict.phenomenonType, 'Redukcja');
  assert.equal(conflict.primaryResultValue, 2);
  assert.ok(conflict.traceDelta.deltaMagnitude > synergy.traceDelta.deltaMagnitude);
  assert.ok(conflict.traceDelta.heatCelsiusDelta > synergy.traceDelta.heatCelsiusDelta);

  // 3. Neutral (+1 ◊ 0) -> Transformation + potential shift
  const neutral = evaluateDiamondReaction(4, 1, 6, 0, 'NEUTRAL_TRANSFORMATION');
  assert.equal(neutral.scenario, 'NEUTRAL_TRANSFORMATION');
  assert.equal(neutral.phenomenonType, 'Transformacja');
  assert.equal(neutral.primaryResultValue, 6.4);
});

test('Reactive Programming 97 state initializes all 5 domains, 5 mathematical paths, Chapters 7-10, and transitions cleanly', () => {
  const init = createInitialReactiveAlgebraProgramming97State();
  assert.equal(init.engineId, REACTIVE_ALGEBRA_PROGRAMMING_97_ID);
  assert.equal(init.multiDomainDefinitions.length, 5);
  assert.equal(init.reactiveInstructions.length, 3);
  assert.equal(init.relationGeometry.nodes.length, 5);
  assert.equal(init.tomorrowMathematicsNumbers.length, 2);

  const next = executeReactiveAlgebraProgramming97Operation(init, {
    scenario: 'CONFLICT_REDUCTION',
    valueA: 5,
    valueB: 8,
  });
  assert.equal(next.activeScenario, 'CONFLICT_REDUCTION');
  assert.equal(next.activeSituation, 'SITUATION_THERMAL_CONFLICT');
  assert.equal(next.totalReactionsExecuted, 2);

  assert.equal(isReactiveAlgebraProgramming97Query('Wdróż programowanie reaktywne i algebrę reaktywną'), true);
  assert.equal(isReactiveAlgebraProgramming97Query('Pokaż geometrię relacji i matematykę jutra'), true);

  const report = buildReactiveAlgebraProgramming97ChatReport(next);
  assert.ok(report.replySummary.includes('Algebry Reaktywnej'));
  assert.equal(report.widget.kind, 'interactive-tabs');
  if (report.widget.kind === 'interactive-tabs') {
    assert.equal(report.widget.tabs.length, 4);
  }
});
