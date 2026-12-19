import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DOT_PRIMITIVE,
  UNIVERSAL_RHYTHMICS_FORMULA,
  UNIVERSAL_RHYTHMICS_ID,
  WORD_PRIMITIVE,
  analyzeRhythmicsStructure,
  applyUniversalRhythmicsMethod,
  buildUniversalRhythmicsWidget,
  createInitialUniversalRhythmicsState,
  syncUniversalRhythmicsWithSystem,
  teachUniversalRhythmicsMethod,
} from './universalRhythmicsEngine.ts';
import { createInitialVmState } from './vmEngine.ts';

test('analyzes combinatorics schema "10+10+10+10 = 40 xxxx" into 4 beat slots of 10', () => {
  const analyzed = analyzeRhythmicsStructure('10+10+10+10 = 40 xxxx');
  assert.equal(analyzed.domain, 'combinatorics');
  assert.equal(analyzed.slotCount, 4);
  assert.equal(analyzed.unitPerSlot, 10);
  assert.equal(analyzed.totalValue, 40);
  assert.equal(analyzed.dotSequence, '....');
  assert.equal(analyzed.schemaNotation, 'xxxx');
  assert.equal(analyzed.slotExpression, '10+10+10+10');
});

test('creates initial Universal Rhythmics state grounded in "." and "słowo" primitives', () => {
  const ur = createInitialUniversalRhythmicsState('2026-12-08T12:00:00.000Z');
  assert.equal(ur.algorithmId, UNIVERSAL_RHYTHMICS_ID);
  assert.equal(ur.dotPrimitive, DOT_PRIMITIVE);
  assert.equal(ur.wordPrimitive, WORD_PRIMITIVE);
  assert.equal(ur.universalFormula, UNIVERSAL_RHYTHMICS_FORMULA);
  assert.equal(ur.coherencePct, 100);
  assert.ok(ur.methods.length >= 5);
  assert.equal(ur.lastAppliedResult?.equationSummary, '10+10+10+10+10+10 = 60');
});

test('dynamically adapts 4-digit combinatorics method to 6 digits (60) and 8 digits (80)', () => {
  const vm = createInitialVmState('2026-12-08T12:00:00.000Z');

  const applied6 = applyUniversalRhythmicsMethod(vm, {
    methodId: 'method-combinatorics-slot-beats',
    targetSlots: 6,
  });
  assert.equal(applied6.result.targetSlots, 6);
  assert.equal(applied6.result.computedTotal, 60);
  assert.equal(applied6.result.equationSummary, '10+10+10+10+10+10 = 60');
  assert.equal(applied6.result.dotSequence, '......');
  assert.match(applied6.result.stage1StructureAnalysis, /Analiza struktury/i);
  assert.match(applied6.result.stage2DynamicApplication, /dodano \+2/i);

  const applied8 = applyUniversalRhythmicsMethod(applied6.state, {
    methodId: 'method-combinatorics-slot-beats',
    targetSlots: 8,
  });
  assert.equal(applied8.result.targetSlots, 8);
  assert.equal(applied8.result.computedTotal, 80);
  assert.equal(applied8.result.equationSummary, '10+10+10+10+10+10+10+10 = 80');
  assert.equal(applied8.state.linuxVmChatUser?.rhythmicsSelfLearning?.activeMode, 'SCHEMA_RHYTHMICS_O0');
});

test('teaches new methodology by schema imitation and propagates across system domains', () => {
  const vm = createInitialVmState('2026-12-08T12:00:00.000Z');
  const taught = teachUniversalRhythmicsMethod(vm, {
    name: 'Wzorzec 3×5 Zasobów',
    exampleInput: 'vCPU 5+5+5 = 15',
    domain: 'system_resources',
  });

  assert.equal(taught.learnedMethod.domain, 'system_resources');
  assert.equal(taught.learnedMethod.baseSlots, 3);
  assert.equal(taught.learnedMethod.unitPerSlot, 5);
  assert.equal(taught.appliedResult.computedTotal, 15);
  assert.equal(
    taught.state.universalRhythmics?.totalLearnedMethods,
    (vm.universalRhythmics?.totalLearnedMethods ?? 5) + 1
  );

  const synced = syncUniversalRhythmicsWithSystem(taught.state);
  assert.equal(synced.coherencePct, 100);
  assert.equal(synced.dotPrimitive, '.');
  assert.equal(synced.wordPrimitive, 'słowo');

  const widget = buildUniversalRhythmicsWidget(taught.state, taught.appliedResult);
  assert.equal(widget.kind, 'interactive-tabs');
  assert.equal(widget.tabs?.length, 3);
});
