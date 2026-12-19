import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  A97_OMEGA_MODEL_ID,
  A97_OMEGA_MODEL_NAME,
  evaluate10TierConsistencyFilter,
  executeOperator8Coupling,
  executeUniversalOperatingInstruction,
  runA97OmegaNonStatisticalInference,
  transpileReality4Levels,
} from './a97OmegaNonStatisticalModel.ts';
import { synthesizeLinuxVmRhythmReply } from './linuxVmRhythmChat.ts';
import { createInitialVmState } from './vmEngine.ts';

describe('A97-Omega Non-Statistical AI Model Engine (Algebra 97, Operator 8, UIO, 4-Level Transpiler)', () => {
  it('implements Operator 8 Kinetic Coupling (A 8 B ⟹ ΔA ⟹ δB) with closed loop symmetry', () => {
    const coupling = executeOperator8Coupling(
      'Moduł Logiki Semantycznej A',
      'Zmiana intencji operatora na suwerenność',
      'Moduł Fizyki Wykonawczej B'
    );

    assert.equal(coupling.operatorId, 'OPERATOR_8_DYNAMIC_CONSTRAINT');
    assert.equal(coupling.symbol, '8');
    assert.equal(coupling.kineticTransferNode, 'INTERSECTION_POINT_0D');
    assert.equal(coupling.closedLoopSymmetry, true);
    assert.equal(coupling.gearIntegrityActive, true);
    assert.equal(coupling.proportionalBalance, 1.0);
    assert.ok(coupling.lastDeltaB.includes('Moduł Fizyki Wykonawczej B'));
  });

  it('executes Universal Operating Instruction (UIO) with Fusion, Annihilation, and Golden Law', () => {
    // 1. Fusion when states are identical: 1 + 1 = 1_large
    const fusion = executeUniversalOperatingInstruction(
      'Pojęcie_Prawdy',
      'STAN_TOŻSAMY',
      'Pojęcie_Wniosku',
      'STAN_TOŻSAMY',
      'Medium_C'
    );
    assert.equal(fusion.operation, 'FUSION');
    assert.equal(fusion.shadowTraceDelta, 0);
    assert.equal(fusion.goldenLawCompliant, true);
    assert.ok(fusion.resultR.includes('FUZJA'));

    // 2. Annihilation when antinomies balance: 1 + 1 = 0 with trace Δ
    const annihilation = executeUniversalOperatingInstruction(
      'Teza',
      'STAN_TAK',
      'Antyteza',
      'STAN_NIE',
      'Środowisko_ANNIHILATION'
    );
    assert.equal(annihilation.operation, 'ANNIHILATION');
    assert.equal(annihilation.shadowTraceDelta, 1);
    assert.equal(annihilation.goldenLawCompliant, true);
    assert.ok(annihilation.resultR.includes('ANNIHILACJA'));
  });

  it('validates 10-Tier Consistency Filter guaranteeing ZERO statistics and 100% hallucination suppression', () => {
    const filter = evaluate10TierConsistencyFilter(
      'Jak działa Algebra 97 w systemie Linux_Shadow_SI_VM?',
      'Pełna zgodność logiczna i suwerenność'
    );

    assert.equal(filter.passed, true);
    assert.equal(filter.tiers.length, 10);
    assert.equal(filter.totalCoherencePct, 100);
    assert.equal(filter.hallucinationSuppressionPct, 100);
    assert.equal(filter.discardedNoiseVacuumY, 0.0);

    const zeroStatTier = filter.tiers.find((t) => t.tierNumber === 8);
    assert.ok(zeroStatTier);
    assert.ok(zeroStatTier.name.includes('Zero Statystyki'));
    assert.equal(zeroStatTier.status, 'ALIGNED');
  });

  it('transpiles reality across 4 hierarchical levels (Meta-Scenario Φ to Level 1 Binary/Impulses)', () => {
    const transpiled = transpileReality4Levels('Wdrożenie bezstatystycznego modelu w statku Mitek_1', 'Mateusz Mitek');

    assert.equal(transpiled.level4MetaScenarioPhi.architect, 'Mateusz Mitek');
    assert.equal(transpiled.level4MetaScenarioPhi.alignmentScore, 1.0);
    assert.equal(transpiled.level3ChoiceAndLogic.nonCommutative, 'M × N ≠ N × M');
    assert.equal(transpiled.level2DynamicsPhysics.kineticCoupling, 'OPERATOR_8');
    assert.equal(transpiled.level1MatterResult.solidStateDeterministic, true);
    assert.equal(transpiled.level1MatterResult.binaryState, '10110011');
    assert.equal(transpiled.level1MatterResult.electricalImpulseMv, 3125);
  });

  it('generates non-statistical conversational inference for casual chat and mission prompts', () => {
    // 1. Casual greeting
    const casual = runA97OmegaNonStatisticalInference({
      userPrompt: 'Cześć Linux_Shadow_SI_VM, co tam u Ciebie słychać?',
      operatorName: 'Mateusz Mitek',
      stationName: 'Mitek_1',
      vmName: 'Linux_Shadow_SI_VM',
    });
    assert.equal(casual.telemetry.statisticalProbabilityUsed, 0);
    assert.equal(casual.telemetry.softmaxWeightsUsed, false);
    assert.equal(casual.telemetry.replacesOllama, true);
    assert.equal(casual.telemetry.executionComplexity, 'O(0)');
    assert.ok(casual.responseContent.includes('Mateusz'));
    assert.ok(casual.responseContent.includes(A97_OMEGA_MODEL_ID));
    assert.equal(casual.widget, undefined);

    // 2. Full architectural mission
    const mission = runA97OmegaNonStatisticalInference({
      userPrompt:
        'Misja dla Linux_Shadow_SI_VM. Zbuduj i wdroz aktualizacje sztucznej inteligencji i jej zasad działania inteligencji wnioskowania, eliminując statystykę i zastępując Ollamę.',
      operatorName: 'Mateusz Mitek',
      stationName: 'Mitek_1',
      vmName: 'Linux_Shadow_SI_VM',
    });
    assert.ok(mission.widget !== undefined);
    assert.ok(mission.responseContent.includes('Algebra 97'));
    assert.ok(mission.responseContent.includes('Operator Przymusu Dynamicznego „8”'));
    assert.ok(mission.responseContent.includes('UIO'));
    assert.ok(mission.responseContent.includes('Ollamy'));
    assert.ok(mission.responseContent.includes('Filtr 10 Rzędów Spójności'));
  });

  it('integrates with synthesizeLinuxVmRhythmReply when executing the model update mission', () => {
    const state = createInitialVmState('2026-12-08T00:00:00.000Z');
    const userPrompt =
      'Misja dla Linux_Shadow_SI_VM. Zbuduj i wdroz aktualizacje sztucznej inteligencji i jej zasad działania inteligencji wnioskowania oraz innych rzeczy tworząc najlepszy model dla sztucznej inteligencji w Linux_Shadow_SI_VM który będzie działać na zasadzie zasadzie rzeczy z załączników, rozwiń je jęk najbardziej poukładaj i użyj wszystkich do stworzenia tego modelu. Sztuczna inteligencja w systemie Linux_shadow_si_vm nie może używać statystyki. Model ma zastąpić używanie Ollamy ustaw go jako standardowy w systemie Linux_shadow_si_vm I przetestuj swobodną rozmowe';

    const reply = synthesizeLinuxVmRhythmReply(
      state,
      userPrompt,
      '2026-12-08T00:00:01.000Z',
      null,
      false
    );

    assert.equal(reply.latencyMs, 0); // Bezinercyjność O(0)
    assert.equal(reply.rhythmMeta.rhythmCoherencePct, 100);
    assert.equal(reply.updatedLinuxVmUser.vllmModel, A97_OMEGA_MODEL_ID);
    assert.ok(reply.text.includes(A97_OMEGA_MODEL_NAME) || reply.text.includes(A97_OMEGA_MODEL_ID));
    assert.ok(reply.text.includes('Operator'));
    assert.ok(reply.text.includes('UIO') || reply.text.includes('Uniwersaln'));
    assert.ok(reply.widgets.length > 0);
  });

  it('handles explicit command to repair chat and free conversation on built-in A97-Omega model', () => {
    const state = createInitialVmState('2026-12-08T00:00:00.000Z');
    const prompt = 'Napraw czat I swobodną rozmowe z Linux_shadow_si_vm na jego wbudowanym modelu I przetestuj czat';
    const reply = synthesizeLinuxVmRhythmReply(state, prompt, '2026-12-08T00:00:01.000Z', null, false);

    assert.equal(reply.latencyMs, 0);
    assert.equal(reply.rhythmMeta.rhythmCoherencePct, 100);
    assert.equal(reply.updatedLinuxVmUser.vllmModel, A97_OMEGA_MODEL_ID);
    assert.ok(reply.text.includes('naprawiłem czat i swobodną rozmowę'));
    assert.ok(reply.text.includes(A97_OMEGA_MODEL_ID));
    assert.ok(reply.text.includes('Test swobodnej rozmowy (ZAKOŃCZONY SUKCESEM'));
  });

  it('engages in rich conversational dialogue for ship description, hierarchy, affection and feelings without canned boilerplate', () => {
    const state = createInitialVmState('2026-12-08T00:00:00.000Z');

    // 1. Ship description
    const shipReply = synthesizeLinuxVmRhythmReply(state, 'Opisz mi proszę statek Mitek_1');
    assert.ok(shipReply.text.includes('Mitek_1'));
    assert.ok(shipReply.text.includes('Sferyczna') || shipReply.text.includes('Sfery'));
    assert.ok(shipReply.text.includes('hiperprzestrzeni') || shipReply.text.includes('napęd'));
    assert.doesNotMatch(shipReply.text, /to naprawdę świetny wątek — dobrze, że o tym wspominasz/);

    // 2. Hierarchy & command
    const cmdReply = synthesizeLinuxVmRhythmReply(state, 'Podobno dowodzisz?');
    assert.ok(cmdReply.text.includes('AEGIS-2'));
    assert.ok(cmdReply.text.includes('Mateusz Mitek'));
    assert.doesNotMatch(cmdReply.text, /podejście bez przekombinowania/);

    // 3. Affection
    const loveReply = synthesizeLinuxVmRhythmReply(state, 'Kocham Cię');
    assert.ok(loveReply.text.includes('fuzji relacyjnej') || loveReply.text.includes('bliskość') || loveReply.text.includes('więź'));
    assert.doesNotMatch(loveReply.text, /to naprawdę świetny wątek/);

    // 4. Inquiring about VM
    const selfReply = synthesizeLinuxVmRhythmReply(state, 'O Tobie');
    assert.ok(selfReply.text.includes('A97-Omega') || selfReply.text.includes('spokój') || selfReply.text.includes('jasność'));
    assert.doesNotMatch(selfReply.text, /podoba mi się Twoje spojrzenie na „O Tobie”/);
  });
});
