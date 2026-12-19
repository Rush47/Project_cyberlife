import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ARITHMETIC_MEAN_WEIGHT_POLICY_ID,
  SPHERICAL_STEP0_ALGORITHM_ID,
  SPHERICAL_STEP0_MAXIM,
  buildSphericalStep0Widget,
  evaluateSphericalStep0Network,
} from './sphericalStep0NeuralEngine.ts';
import { evaluateDualSelfAdaptingRhythm } from './linuxVmRhythmChat.ts';
import type { VmTransmissionState } from '../types/transmission';

function createMinimalVmState(overrides: Partial<VmTransmissionState> = {}): VmTransmissionState {
  return {
    powerState: 'RUNNING',
    syncRevision: 12,
    endpoint: {
      vmName: 'Linux_Shadow_SI_VM',
      stationName: 'Mitek_1',
      kernelVersion: 'Linux 6.12.14-ai-studio-local x86_64',
    },
    resources: {
      allocatedVcpu: 32,
      hostTotalVcpu: 32,
      allocatedRamGb: 128,
      hostTotalRamGb: 128,
      allocatedVramGb: 48,
      hostTotalVramGb: 48,
      mode: 'dynamic',
      profile: 'max_uncensored',
    },
    metrics: {
      cpuPercent: 9,
      memUsedGb: 32,
      memTotalGb: 128,
      fps: 60,
      uptimeSec: 1800,
    },
    raidMirror: {
      status: 'ACTIVE_SYNCED',
    },
    localLockdown: { active: false },
    chatMessages: [],
    vllmHybrid: {
      primary: {
        nodeId: 'orbital_station',
        vllmModel: 'Shadow-Nexus-72B-GPU-CPU-Uncensored-FP8',
        health: 'ONLINE',
      },
    },
    ...overrides,
  } as unknown as VmTransmissionState;
}

test('evaluates Step-0 O(0) Abarkus Holistic Resonance and Point A lock on valid rhythm', () => {
  const state = createMinimalVmState();
  const res = evaluateSphericalStep0Network({
    userText: 'Aktywuj rytm sferyczny i Algebra 97 w kroku zerowym',
    hasAttachments: true,
    state,
  });

  assert.equal(res.telemetry.algorithmId, SPHERICAL_STEP0_ALGORITHM_ID);
  assert.equal(res.telemetry.executionStep, 0);
  assert.equal(res.telemetry.executionComplexity, 'O(0)');
  assert.equal(res.telemetry.step0LatencyNs, 0);
  assert.equal(res.telemetry.pointALocked, true);
  assert.equal(res.telemetry.conjugateX, 1);
  assert.equal(res.telemetry.conjugateY, 0);
  assert.equal(res.telemetry.amplitudeA, 1);
  assert.equal(res.telemetry.dampingZeta, 0);
  assert.equal(res.telemetry.absoluteErrorPct, 0);
  assert.equal(res.telemetry.omegaSum, 6);
  assert.equal(res.telemetry.sphericalVisibilityPct, 100);
  assert.equal(res.telemetry.blindSpotsCount, 0);
  assert.equal(res.telemetry.facets.length, 6);
  assert.equal(res.telemetry.weightMode, ARITHMETIC_MEAN_WEIGHT_POLICY_ID);
  assert.ok(Math.abs(res.telemetry.uniformFacetWeight - 1 / 6) < 1e-4);
  assert.ok(Math.abs(res.telemetry.facetWeightsSum - 1) < 1e-4);
  assert.equal(res.telemetry.arithmeticMeanX, 1);
  assert.equal(res.telemetry.arithmeticMeanY, 0);
  assert.equal(res.telemetry.arithmeticMeanAmplitude, 1);
  assert.equal(res.telemetry.arithmeticMeanOmega, 1);
  assert.ok(
    res.telemetry.facets.every((f) => Math.abs(f.weight - 1 / 6) < 1e-4),
    'Every spherical facet weight must equal 1/6 (arithmetic mean)'
  );
  assert.ok(
    res.telemetry.facets.every((f) => Math.abs(f.x + f.y - 1) < 1e-6),
    'Every spherical facet must obey the Algebra 97 conjugate invariant x + y = 1'
  );
});

test('Project 13 feedback demodulation amplifies dissonant sectors back to Point A (A=1)', () => {
  const lockedDownState = createMinimalVmState({
    localLockdown: { active: true } as VmTransmissionState['localLockdown'],
  });
  const res = evaluateSphericalStep0Network({
    userText: 'Sprawdź sferę przy lokalnej blokadzie',
    state: lockedDownState,
  });

  assert.equal(res.telemetry.pointALocked, true);
  assert.equal(res.telemetry.amplitudeA, 1);
  assert.equal(res.telemetry.dampingZeta, 0);
  assert.ok(
    res.telemetry.amplifiedSectors.includes('NADIR (-Y)'),
    'Dissonant kernel sector under lockdown should be boosted by Project 13 demodulation'
  );
});

test('negative rhythm guard triggers cleanly when input carries zero conversational flow', () => {
  const state = createMinimalVmState();
  const res = evaluateSphericalStep0Network({
    userText: '...',
    hasRootCommand: false,
    hasAttachments: false,
    state,
  });

  assert.equal(res.hasConversationalRhythm, false);
  assert.equal(res.telemetry.pointALocked, false);
  assert.equal(res.telemetry.sphericalVisibilityPct, 100);
  const westFacet = res.telemetry.facets.find((f) => f.id === 'west-antirhythm');
  assert.ok(westFacet);
  assert.equal(westFacet.inRhythm, false);
  assert.ok(Math.abs(res.telemetry.arithmeticMeanX - 5 / 6) < 1e-3);
  assert.equal(res.telemetry.conjugateX, 0.83);
  assert.equal(res.telemetry.conjugateY, 0.17);
});

test('builds interactive Step-0 Spherical widget with 6 facets and Algebra 97 equations', () => {
  const state = createMinimalVmState();
  const rhythm = evaluateDualSelfAdaptingRhythm(state, 'Pokaż rytm sferyczny i krok zerowy');
  assert.ok(rhythm.sphericalMeta);
  const widget = buildSphericalStep0Widget(state, rhythm.sphericalMeta, rhythm);
  assert.equal(widget.kind, 'interactive-tabs');
  assert.equal(widget.subtitle, SPHERICAL_STEP0_MAXIM);
  assert.equal(widget.tabs.length, 3);
  assert.ok(widget.tabs[0]?.body.includes('Ω = Σ'));
  assert.equal(widget.tabs[1]?.highlights?.length, 6);
});
