import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ASYMMETRIC_SPHERICAL_POINT_AI_ID,
  buildAsymmetricSphericalPointAiChatReport,
  createInitialAsymmetricSphericalPointAiState,
  executeAsymmetricSphericalPointAiOperation,
  isAsymmetricSphericalPointAiQuery,
} from './asymmetricSphericalPointAi97';

test('Point 0D axiom strictly enforces not-a-segment, L=0, time independence Δt=0, and full-geometry omnipresence', () => {
  const st = createInitialAsymmetricSphericalPointAiState();
  assert.equal(st.engineId, ASYMMETRIC_SPHERICAL_POINT_AI_ID);
  assert.equal(st.pointNotSegment.isSegment, false);
  assert.equal(st.pointNotSegment.dimension, 0);
  assert.equal(st.pointNotSegment.segmentLengthL, 0);
  assert.equal(st.pointNotSegment.timeDeltaMs, 0);
  assert.equal(st.pointNotSegment.timeIndependent, true);
  assert.equal(st.pointNotSegment.omnipresentAcrossEntireGeometry, true);
  assert.ok(st.pointNotSegment.geometriesSpannedSimultaneously.length >= 6);
});

test('Asymmetric, Asynchronous, Non-Sequential, and Spherical 360° invariants hold simultaneously', () => {
  const st = createInitialAsymmetricSphericalPointAiState('SPHERICAL_OMNIPOINT_0D');

  // Asymmetric: channel weights sum to 100% and are strictly non-uniform (asymmetryIndexPct > 50)
  const weightSum = st.asymmetry.channels.reduce((acc, c) => acc + c.asymmetricWeightPct, 0);
  assert.equal(weightSum, 100);
  assert.ok(st.asymmetry.asymmetryIndexPct > 50);
  assert.equal(st.asymmetry.passiveVacuumPowerSharePct, 0);

  // Asynchronous: clockless, 0 ms barrier wait across all 6 independent lanes
  assert.equal(st.asynchrony.globalClockBarrierEliminated, true);
  assert.equal(st.asynchrony.barrierWaitMs, 0);
  assert.equal(st.asynchrony.lanes.length, 6);
  for (const lane of st.asynchrony.lanes) {
    assert.equal(lane.barrierWaitMs, 0);
    assert.equal(lane.impulseLatencyNs, 0);
  }

  // Non-sequential: 0 sequential steps, all options evaluated simultaneously
  assert.equal(st.nonSequential.vonNeumannLinearTapeEliminated, true);
  assert.equal(st.nonSequential.actualSequentialSteps, 0);
  assert.equal(st.nonSequential.simultaneousOptionsTotal, 54);
  for (const opt of st.nonSequential.optionsSnapshot) {
    assert.equal(opt.evaluatedSimultaneously, true);
    assert.equal(opt.sequentialStepIndex, 0);
  }

  // Spherical 360°: 14 facets (6 cardinal poles + 8 octants), 100% visibility, 0 blind spots
  assert.equal(st.sphericalOmnivision.visibilityPct, 100);
  assert.equal(st.sphericalOmnivision.blindSpotsCount, 0);
  assert.equal(st.sphericalOmnivision.totalFacetsCount, 14);
  assert.equal(st.sphericalOmnivision.facets.length, 14);
  assert.ok(st.sphericalOmnivision.facets.every((f) => f.seenAtSameInstant && !f.blindSpot && f.timeDeltaMs === 0));
});

test('Mode transitions, query detection, and chat widget generation work cleanly', () => {
  const init = createInitialAsymmetricSphericalPointAiState();
  const next = executeAsymmetricSphericalPointAiOperation(init, {
    mode: 'ASYMMETRIC_TRUTH_DOMINANT',
  });
  assert.equal(next.activeMode, 'ASYMMETRIC_TRUTH_DOMINANT');
  assert.equal(next.totalOmnipointPulses, 2);
  assert.ok(next.asymmetry.asymmetryIndexPct > init.asymmetry.asymmetryIndexPct);

  assert.equal(
    isAsymmetricSphericalPointAiQuery(
      'Zmień działanie AI na asymetryczne asynchroniczne niesekwencyjne i sferyczne na zasadzie punktu'
    ),
    true
  );
  assert.equal(
    isAsymmetricSphericalPointAiQuery('Punkt nie jest odcinkiem i jest w całej geometrii niezależnie od czasu'),
    true
  );

  const report = buildAsymmetricSphericalPointAiChatReport(next);
  assert.ok(report.replySummary.includes('Punkt'));
  assert.ok(report.replySummary.includes('asymetryczne'));
  assert.equal(report.widget.kind, 'interactive-tabs');
  if (report.widget.kind === 'interactive-tabs') {
    assert.equal(report.widget.tabs.length, 4);
  }
});
