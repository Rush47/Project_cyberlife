import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addMateusz1DbRecord,
  createInitialMateusz1SystemState,
  decodeMateusz1BssSignal,
  encodeMateusz1Roman,
  evolveMateusz1FromIncomingData,
  executeMateusz1HealingProcedure,
  expandMateusz1DatabaseMax,
  formatMateusz1Report,
  hydrateMateusz1SystemState,
  updateMateusz1AutoEvolveConfig,
  VALID_MATEUSZ1_DOMAINS,
} from './mateusz1DatabaseHealingEvolution';

test('initial Mateusz_1 system seeds 24 records across all 7 attachment domains and completes initial S_H healing', () => {
  const state = createInitialMateusz1SystemState('2026-12-09T17:00:00.000Z');
  assert.equal(state.shipName, 'Mateusz_1');
  assert.equal(state.vmTarget, 'Linux_Shadow_SI_VM');
  assert.equal(state.attachmentsProcessedCount, 64);
  assert.equal(state.records.length, 24);
  assert.equal(state.resonanceConstants.length, 8);

  const domainsCovered = new Set(state.records.map((r) => r.domain));
  for (const d of VALID_MATEUSZ1_DOMAINS) {
    assert.ok(domainsCovered.has(d), `Missing domain ${d}`);
  }

  assert.equal(state.healing.overallCoherencePct, 100);
  assert.equal(state.healing.subsystems.length, 10);
  assert.equal(state.healing.totalHealingRuns, 1);
  assert.equal(state.healing.sessions.length, 1);
  assert.ok(state.databaseDigest.startsWith('MATEUSZ1-DB-'));
});

test('BSS autonomous Roman numeral decoding and encoding work accurately', () => {
  const xvi = decodeMateusz1BssSignal('XVI');
  assert.equal(xvi.amplitude, 16);
  assert.equal(xvi.isAutonomousRoman, true);

  const xcvii = decodeMateusz1BssSignal('XCVII');
  assert.equal(xcvii.amplitude, 97);
  assert.equal(encodeMateusz1Roman(97), 'XCVII');
  assert.equal(encodeMateusz1Roman(13), 'XIII');
});

test('adding a custom record and running maximal database expansion mutate records, expansion level, and digest', () => {
  const base = createInitialMateusz1SystemState('2026-12-09T17:00:00.000Z');
  const added = addMateusz1DbRecord(base, {
    title: 'Rezonans Kwantowy Silnika Mateusz_1',
    domain: 'RESONANT_RESILIANTICS',
    formula: 'Ω_M1 = x / S_H = 1.0',
    summary: 'Nowa reguła rezonansu zapisana na statku Mateusz_1.',
    bssSymbol: 'XLII',
  });
  assert.equal(added.state.records.length, base.records.length + 1);
  assert.equal(added.record.bssSymbol, 'XLII');
  assert.notEqual(added.state.databaseDigest, base.databaseDigest);

  const expanded = expandMateusz1DatabaseMax(added.state);
  assert.equal(expanded.addedCount, 2);
  assert.equal(expanded.state.expansionLevel, base.expansionLevel + 1);
  assert.equal(expanded.state.records.length, added.state.records.length + 2);
  assert.equal(expanded.state.evolution.triad.dimensions, base.evolution.triad.dimensions + 1);
  assert.ok(expanded.state.evolution.triad.S > base.evolution.triad.S);
});

test('adding a record rejects empty title or summary', () => {
  const base = createInitialMateusz1SystemState('2026-12-09T17:00:00.000Z');
  assert.throws(() =>
    addMateusz1DbRecord(base, {
      title: '   ',
      domain: 'ASA_FUNDAMENTALS',
      formula: 'x=1',
      summary: 'Opis',
    })
  );
  assert.throws(() =>
    addMateusz1DbRecord(base, {
      title: 'Poprawny tytuł',
      domain: 'ASA_FUNDAMENTALS',
      formula: 'x=1',
      summary: '',
    })
  );
});

test('Omega Health S_H healing procedure clears injected anomaly on AI & Linux_Shadow_SI_VM with 100% effectiveness and 4 phases', () => {
  const base = createInitialMateusz1SystemState('2026-12-09T17:00:00.000Z');
  const healed = executeMateusz1HealingProcedure(base, {
    targetScope: 'ALL',
    anomalyDescription: 'Mutujący dryf wag AI oraz wyciek buforów jądra Linux_Shadow_SI_VM',
    severityPct: 28,
  });

  assert.equal(healed.session.effectivenessPct, 100);
  assert.equal(healed.session.totalSubsystemsHealed, 10);
  assert.equal(healed.session.phases.length, 4);
  assert.ok(healed.session.avgPreHealCoherencePct < 90);
  assert.equal(healed.session.avgPostHealCoherencePct, 100);
  assert.ok(healed.session.noiseEliminatedTotal > 100);
  assert.equal(healed.state.healing.totalHealingRuns, base.healing.totalHealingRuns + 1);
  assert.equal(
    healed.state.healing.subsystems.every((s) => s.postHealSignalX === 100 && s.postHealNoiseY === 0),
    true
  );
});

test('input-driven adaptive evolution processes incoming data, computes reaction Ek/entropy, handles noisy micro-heal, and promotes high-value insight', () => {
  const base = createInitialMateusz1SystemState('2026-12-09T17:00:00.000Z');

  // 1) High-value rich signal triggers reaction & promotion
  const res1 = evolveMateusz1FromIncomingData(base, {
    rawData:
      'Nowa architektura równoległych bramek ASA 1x1 dla statku Mateusz_1 łącząca energię kinetyczną reakcji z szybką fuzją wielowymiarową dla Linux_Shadow_SI_VM.',
    sourceChannel: 'OPERATOR_INPUT',
    promoteToDatabase: true,
  });
  assert.equal(res1.state.evolution.generation, base.evolution.generation + 1);
  assert.equal(res1.state.evolution.totalInputsProcessed, base.evolution.totalInputsProcessed + 1);
  assert.ok(res1.event.reaction.kineticEnergyEk > 15);
  assert.ok(res1.event.reaction.entropyDeltaH > 0);
  assert.ok(res1.event.matchedRecordCodes.length >= 3);
  assert.ok(res1.event.promotedToRecordId !== null);
  assert.equal(res1.state.records.length, base.records.length + 1);
  assert.ok(res1.state.evolution.fitnessIndexPct >= base.evolution.fitnessIndexPct);

  // 2) Noisy anomaly stream triggers automatic Micro-Heal S_H & NOT(∞) methodology adaptation
  const res2 = evolveMateusz1FromIncomingData(res1.state, {
    rawData: 'Wykryto błąd, wirus, korupcja, dysonans, atak i wyciek pamięci w module VM',
    sourceChannel: 'TELEMETRY_FEED',
    noiseHintPct: 36,
  });
  assert.equal(res2.event.microHealApplied, true);
  assert.equal(res2.event.methodologyAdopted, 'NOT_INFINITY_SIEVE_00');
  assert.equal(res2.event.detectedNoiseY, 0);
  assert.equal(res2.state.evolution.totalMicroHeals, res1.state.evolution.totalMicroHeals + 1);
});

test('config update, hydration, and formatted report stay consistent', () => {
  const base = createInitialMateusz1SystemState('2026-12-09T17:00:00.000Z');
  const updated = updateMateusz1AutoEvolveConfig(base, {
    autoEvolveFromIncomingStreams: false,
    thresholdP: 0.88,
  });
  assert.equal(updated.evolution.autoEvolveFromIncomingStreams, false);
  assert.equal(updated.evolution.triad.thresholdP, 0.88);

  const hydrated = hydrateMateusz1SystemState(updated);
  assert.equal(hydrated.records.length, updated.records.length);
  assert.equal(hydrated.evolution.triad.thresholdP, 0.88);

  const report = formatMateusz1Report(hydrated);
  assert.ok(report.includes('Mateusz_1'));
  assert.ok(report.includes('Linux_Shadow_SI_VM'));
});
