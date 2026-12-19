import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FULL_DIMENSIONAL_GEOMETRY_97_ID,
  OPERATING_SYSTEM_97_ID,
  SGU_CRYSTAL_97_PROCESSOR_ID,
  SOFTWARE_HARDWARE_BRIDGE_97_ID,
  buildBipolarTriangleGateSchematic,
  buildFullDimensionalGeometry97ChatReport,
  computeDigitalGeometricShape97,
  createFullDimensionalPoint97,
  createInitialFullDimensionalGeometry97State,
  executeFullDimensionalGeometry97Operation,
  isFullDimensionalGeometry97Query,
} from './fullDimensionalGeometry97';

test('Full-Dimensional Point (±n) encapsulates bipolar impulse and collapses to x=0 identity', () => {
  const pt = createFullDimensionalPoint97(54);
  assert.equal(pt.potentialDimensionN, 54);
  assert.equal(pt.signalStateX, 1);
  assert.equal(pt.backgroundStateY, 0);
  assert.equal(pt.reductionToZeroIdentity, true);

  const posVal = parseInt(pt.positivePoleMaskHex, 16);
  const negVal = parseInt(pt.negativePoleMaskHex, 16);
  // Bipolar symmetry: (+n) XOR (-n) covers the entire 8-bit word S = (x + y) = 0xFF
  assert.equal((posVal ^ negVal) & 0xff, 0xff);
  assert.equal(posVal & negVal, 0x00);
});

test('Digital Geometric Shapes (Line, Triangle, Square, Cube) execute in 1 cycle with 0 polygons and exact S = x + y bit conservation', () => {
  const shapes = [
    'DIGITAL_LINE_IMPULSE',
    'BIPOLAR_TRIANGLE',
    'BIPOLAR_SQUARE',
    'BIPOLAR_CUBE',
    'FULL_DIMENSIONAL_POINT',
  ] as const;

  for (const kind of shapes) {
    const res = computeDigitalGeometricShape97(kind, 1, 6);
    assert.equal(res.shapeKind, kind);
    assert.equal(res.grid8x8RowsBinary.length, 8);
    assert.equal(res.grid8x8RowsHex.length, 8);
    assert.equal(res.bipolarSymmetryRowsBinary.length, 8);
    assert.equal(res.singleCycleExecuted, true);
    assert.equal(res.polygonsRendered, 0);
    assert.equal(res.propagationDelayNs, 0);
    assert.equal(res.activeSignalBitsX + res.backgroundVacuumBitsY, res.totalWholeBitsS);
    assert.equal(res.totalWholeBitsS, 64);
    assert.ok(res.activeSignalBitsX > 0);
  }
});

test('Bipolar Triangle gate schematic, Software-to-Hardware Electrical Bridge, SGU Crystal 97, and OS 97 work deterministically', () => {
  const schematic = buildBipolarTriangleGateSchematic(1, 6);
  assert.equal(schematic.length, 8);
  assert.equal(schematic[0]?.outputMaskByteHex, '0x00');
  assert.notEqual(schematic[1]?.outputMaskByteHex, '0x00');
  assert.notEqual(schematic[6]?.outputMaskByteHex, '0x00');
  assert.equal(schematic[7]?.outputMaskByteHex, '0x00');

  const init = createInitialFullDimensionalGeometry97State();
  assert.equal(init.engineId, FULL_DIMENSIONAL_GEOMETRY_97_ID);
  assert.equal(init.zeroStatistics, true);
  assert.equal(init.zeroPolygons, true);
  assert.equal(init.zeroPropagationDelay, true);
  assert.equal(init.wholeRegisters.length, 4);
  assert.equal(init.domainMappings.length, 4);

  // Verify Software <-> Hardware Electrical Bridge
  assert.equal(init.softwareHardwareBridge.bridgeId, SOFTWARE_HARDWARE_BRIDGE_97_ID);
  assert.equal(init.softwareHardwareBridge.physicalHighVoltageMv, 3125);
  assert.equal(init.softwareHardwareBridge.physicalPassiveBackgroundMv, 0);
  assert.equal(init.softwareHardwareBridge.passiveBackgroundPowerMw, 0);
  assert.equal(init.softwareHardwareBridge.dataBackAndForthTransfers, 0);
  assert.equal(
    init.softwareHardwareBridge.activeImpulsePinsCountX +
      init.softwareHardwareBridge.passiveZeroCurrentPinsCountY,
    64
  );
  assert.ok(init.softwareHardwareBridge.energyReductionPercent >= 90);

  // Verify SGU Crystal 97 Processor (3 Pillars)
  assert.equal(init.sguCrystal97.processorId, SGU_CRYSTAL_97_PROCESSOR_ID);
  assert.equal(init.sguCrystal97.paradigm, 'SIGNAL_REALITY_PROJECTOR');
  assert.equal(init.sguCrystal97.executionPrinciple, 'DOES_NOT_COMPUTE_IT_LATCHES');
  assert.equal(init.sguCrystal97.pillar1InstantAi.trainingMonthsRequired, 0);
  assert.equal(init.sguCrystal97.pillar2EnergyBatteryForYears.passiveBackgroundStateYPowerMw, 0);
  const anomalyByte = parseInt(init.sguCrystal97.pillar3DigitalDnaMirror.diseaseSignalAnomalyHex, 16);
  const antiDrugByte = parseInt(init.sguCrystal97.pillar3DigitalDnaMirror.bipolarAntiSignalDrugHex, 16);
  assert.equal((anomalyByte ^ antiDrugByte) & 0xff, 0xff);

  // Verify Operating System 97 (OS 97)
  assert.equal(init.operatingSystem97.osId, OPERATING_SYSTEM_97_ID);
  assert.equal(init.operatingSystem97.interfaceMode, 'SIGNAL_GEOMETRY_NO_ICONS');
  assert.equal(init.operatingSystem97.appLoadLatencyMs, 0);
  assert.equal(init.operatingSystem97.nodes.length, 5);

  const updated = executeFullDimensionalGeometry97Operation(init, {
    shapeKind: 'BIPOLAR_CUBE',
    bipolarStartA: 1,
    bipolarEndB: 5,
    potentialDimensionN: 97,
    os97NodeId: 'OS97_DNA_MIRROR',
    dnaAnomalySeed: 0x33,
  });
  assert.equal(updated.activeShapeKind, 'BIPOLAR_CUBE');
  assert.equal(updated.fullDimensionalPoint.potentialDimensionN, 97);
  assert.equal(updated.operatingSystem97.activeIlluminatedNodeId, 'OS97_DNA_MIRROR');
  assert.equal(updated.totalLatchOperations, 2);

  assert.equal(isFullDimensionalGeometry97Query('Wdróż geometrię pełnowymiarową 97'), true);
  assert.equal(isFullDimensionalGeometry97Query('Pokaż SGU Kryształ 97 i System Operacyjny 97'), true);
  assert.equal(isFullDimensionalGeometry97Query('Przejście z software na hardware impulsów elektrycznych'), true);

  const report = buildFullDimensionalGeometry97ChatReport(updated);
  assert.ok(report.replySummary.includes('Kryształ 97'));
  assert.ok(report.replySummary.includes('System Operacyjny 97'));
  assert.equal(report.widget.kind, 'interactive-tabs');
  if (report.widget.kind === 'interactive-tabs') {
    assert.equal(report.widget.tabs.length, 4);
  }
});
