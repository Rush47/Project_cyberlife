import test from 'node:test';
import assert from 'node:assert/strict';
import {
  HAMACHI_GENERATIONS_CATALOG,
  HAMACHI_SPHERICAL_POINT_MESH_ID,
  buildHamachiSphericalMeshWidget,
  createInitialHamachiSphericalMeshState,
  evaluateHamachiSphericalMesh,
  syncHamachiMeshIntoVmState,
} from './hamachiSphericalMeshNeural.ts';
import { createInitialVmState, executeVmCommand, synchronizeSystemState } from './vmEngine.ts';
import { synthesizeLinuxVmRhythmReply } from './linuxVmRhythmChat.ts';
import { evaluateSphericalStep0Network } from './sphericalStep0NeuralEngine.ts';

test('Hamachi Spherical Point Mesh unifies all 4 Hamachi generations at 0D (L=0, Δt=0)', () => {
  const mesh = createInitialHamachiSphericalMeshState('2026-12-08T12:00:00.000Z');

  assert.equal(mesh.algorithmId, HAMACHI_SPHERICAL_POINT_MESH_ID);
  assert.equal(mesh.dimension, 0);
  assert.equal(mesh.collapsedSegmentLength, 0);
  assert.equal(mesh.timeDeltaMs, 0);
  assert.equal(mesh.timeIndependenceVerified, true);
  assert.equal(mesh.nonSegmentInvariantVerified, true);

  assert.equal(HAMACHI_GENERATIONS_CATALOG.length, 4);
  assert.deepEqual(
    mesh.generations.map((g) => g.id),
    ['hamachi_v1_p2p', 'hamachi_v2_managed', 'hamachi_gateway_hybrid', 'hamachi_shadowmesh_0d']
  );

  // Every node in 0D spherical point has L=0, Δt=0, no spatial segment projection, and sees all 6 spherical directions
  assert.equal(mesh.activeNodesCount, 6);
  assert.equal(mesh.totalNodesCount, 6);
  assert.equal(mesh.fullMeshEdgesCount, 15); // 6*5/2 = 15 edges
  assert.equal(mesh.totalSphericalSightlines, 36); // 6*6 = 36 sightlines
  assert.equal(mesh.sphericalVisibilityPct, 100);
  assert.equal(mesh.blindSpotsCount, 0);

  const weightSum = mesh.nodes.reduce((acc, n) => acc + n.peerWeight, 0);
  assert.ok(Math.abs(weightSum - 1) < 1e-4, `Expected Σ w_peer = 1, got ${weightSum}`);

  for (const node of mesh.nodes) {
    // Existing assertions remain + verify Algebra 97 Binary <-> Electrical identity
    assert.equal(node.dimension, 0);
    assert.equal(node.segmentLength, 0);
    assert.equal(node.spatialProjection, 'NONE_0D_OMNIPOINT');
    assert.equal(node.timeDeltaMs, 0);
    assert.equal(node.visibleSides.length, 6);
    assert.equal(node.sightlinesCount, 6);
    assert.equal(node.seenFromPeersCount, 5);
    assert.equal(node.algebra97StateX, 0);
    assert.equal(node.algebra97DiffY, 0);
    assert.equal(node.identityLocked, true);
  }

  assert.equal(mesh.binaryElectricalIdentity.bridgeId, 'ALGEBRA97_BINARY_ELECTRICAL_IDENTITY_V1');
  assert.equal(mesh.binaryElectricalIdentity.algebraEquation, 'S = (x + y)');
  assert.equal(mesh.binaryElectricalIdentity.collapsedStateX, 0);
  assert.equal(mesh.binaryElectricalIdentity.absorbedDiffY, 0);
  assert.equal(mesh.binaryElectricalIdentity.identityMatchPct, 100);
  assert.equal(mesh.binaryElectricalIdentity.bits.length, 8);
});

test('Hamachi mesh preserves 6/6 spherical visibility and uniform arithmetic weights under node isolation and version filters', () => {
  const vmState = createInitialVmState('2026-12-08T12:00:00.000Z');

  // Isolate node-aegis2-guard -> remaining 5 nodes retain 5*4/2 = 10 edges & 5*6 = 30 sightlines (100%, 0 blind spots)
  const isolated = evaluateHamachiSphericalMesh({
    state: vmState,
    toggleIsolateNodeId: 'node-aegis2-guard',
    incrementPulse: true,
    nowIso: '2026-12-08T12:00:05.000Z',
  });

  assert.equal(isolated.activeNodesCount, 5);
  assert.equal(isolated.fullMeshEdgesCount, 10);
  assert.equal(isolated.totalSphericalSightlines, 30);
  assert.equal(isolated.blindSpotsCount, 0);
  assert.equal(isolated.sphericalVisibilityPct, 100);
  assert.ok(Math.abs(isolated.uniformPeerWeight - 0.2) < 1e-6);

  const isoGuard = isolated.nodes.find((n) => n.id === 'node-aegis2-guard');
  assert.equal(isoGuard?.status, 'ISOLATED_SIMULATED');
  assert.equal(isoGuard?.peerWeight, 0);
  assert.equal(isoGuard?.identityLocked, false);

  // Switch filter to Hamachi v1 P2P, inject custom binary frame 11001010, and restore all nodes
  const restored = evaluateHamachiSphericalMesh({
    state: { ...vmState, hamachiSphericalMesh: isolated },
    versionFilter: 'hamachi_v1_p2p',
    binaryFrame: '11001010',
    restoreAll: true,
    incrementPulse: true,
    nowIso: '2026-12-08T12:00:10.000Z',
  });

  assert.equal(restored.activeVersionFilter, 'hamachi_v1_p2p');
  assert.equal(restored.activeNodesCount, 6);
  assert.equal(restored.totalSphericalSightlines, 36);
  assert.equal(restored.blindSpotsCount, 0);
  assert.equal(restored.pulseSeq, 3);
  assert.equal(restored.binaryElectricalIdentity.digitalBinaryFrame, '11001010');
  assert.equal(restored.binaryElectricalIdentity.digitalLogicHex, '0xCA');
  assert.deepEqual(
    restored.binaryElectricalIdentity.electricalPulseSequenceMv,
    [5000, 5000, 0, 0, 5000, 0, 5000, 0]
  );
  assert.equal(restored.binaryElectricalIdentity.meanVoltageMv, 2500);
});

test('Whole-system integration: VM signal command, synchronization, Step-0 telemetry, and Algebra 97 Binary-Electrical chat share Mesh', () => {
  const vm0 = createInitialVmState('2026-12-08T12:00:00.000Z');
  assert.equal(vm0.hamachiSphericalMesh?.algorithmId, HAMACHI_SPHERICAL_POINT_MESH_ID);
  assert.equal(vm0.linuxVmChatUser?.hamachiMesh?.totalSightlines, 36);

  // Executing console signal command injects binary pulse across Linux_Shadow_SI_VM
  const cmdOut = executeVmCommand(vm0, 'signal 11110000', '2026-12-08T12:00:01.000Z');
  assert.ok(cmdOut.outputLines.some((l) => l.text.includes('Algebra 97')));
  assert.equal(cmdOut.state.hamachiSphericalMesh?.binaryElectricalIdentity.digitalBinaryFrame, '11110000');
  assert.equal(cmdOut.state.hamachiSphericalMesh?.binaryElectricalIdentity.meanVoltageMv, 2500);
  assert.equal(cmdOut.state.hamachiSphericalMesh?.pulseSeq, 2);

  // Synchronization preserves invariants and bumps pulse
  const synced = synchronizeSystemState(cmdOut.state, 'Test sync', '2026-12-08T12:00:02.000Z');
  assert.equal(synced.hamachiSphericalMesh?.pulseSeq, 3);
  assert.equal(synced.linuxVmChatUser?.hamachiMesh?.fullMeshEdgesCount, 15);
  assert.equal(synced.linuxVmChatUser?.hamachiMesh?.binaryFrame, '11110000');

  // Step-0 Spherical Neural Engine exposes Binary-Electrical Identity alongside Hamachi mesh telemetry
  const step0 = evaluateSphericalStep0Network({
    state: synced,
    userText: 'diagnostyka',
  });
  assert.equal(step0.telemetry.meshAlgorithmId, HAMACHI_SPHERICAL_POINT_MESH_ID);
  assert.equal(step0.telemetry.meshSightlinesTotal, 36);
  assert.equal(step0.telemetry.meshSegmentLength, 0);
  assert.equal(step0.telemetry.meshTimeDeltaMs, 0);
  assert.equal(step0.telemetry.binaryElectricalFrame, '11110000');
  assert.equal(step0.telemetry.algebra97StateX, 0);
  assert.equal(step0.telemetry.algebra97DiffY, 0);

  // Helper syncHamachiMeshIntoVmState updates both root and linuxVmChatUser
  const pulsed = syncHamachiMeshIntoVmState(synced, 'Fleet Sync', '2026-12-08T12:00:03.000Z', '10101010');
  assert.equal(pulsed.hamachiSphericalMesh?.pulseSeq, 4);
  assert.equal(pulsed.linuxVmChatUser?.hamachiMesh?.binaryFrame, '10101010');

  // Widget builds 3 rich interactive tabs including Algebra 97 Binary <-> Electrical identity tab
  const widget = buildHamachiSphericalMeshWidget(pulsed, pulsed.hamachiSphericalMesh!);
  assert.equal(widget.kind, 'interactive-tabs');
  if (widget.kind === 'interactive-tabs') {
    assert.equal(widget.tabs.length, 3);
    assert.ok(widget.tabs[0].body.includes('Algebrą 97'));
    assert.ok(widget.tabs[1].body.includes('nie jest odcinkiem'));
  }

  // Chat synthesis triggers Binary-Electrical Identity + Hamachi Spherical Point Mesh handler cleanly
  const chatRes = synthesizeLinuxVmRhythmReply(
    pulsed,
    'Połącz w całym systemie Linux_Shadow_SI_VM sygnał cyfrowy w postaci BINARNEJ (świat cyfrowy) z sygnałem cyfrowym w postaci impulsów elektrycznych (świat rzeczywisty) siecią mesh na bazie wszystkich wersji hamachi w pełnej tożsamości Algebra 97 11001100.',
    '2026-12-08T12:00:04.000Z'
  );
  assert.ok(chatRes.text.includes('ALGEBRA97_BINARY_ELECTRICAL_IDENTITY_V1'));
  assert.ok(chatRes.text.includes('11001100'));
  assert.ok(chatRes.widgets && chatRes.widgets.length > 0);
  assert.ok(chatRes.updatedHamachiMesh);
  assert.equal(chatRes.updatedHamachiMesh?.binaryElectricalIdentity.digitalBinaryFrame, '11001100');
  assert.equal(chatRes.updatedLinuxVmUser.hamachiMesh?.totalSightlines, 36);
});

