import test from 'node:test';
import assert from 'node:assert/strict';
import type { FleetAsset } from '../types/transmission';
import { createInitialVmState } from './vmEngine';
import {
  advanceFleetOrbits,
  applyFleetCommand,
  createInitialFleetState,
  ingestRealFleetAssets,
  runFleetSensorScan,
  syncAllFleetVesselsFromShadowSi,
  syncMitek1ManifestToState,
} from './fleetSolarMap';

const SAMPLE_REAL_ASSET: FleetAsset = {
  id: 'unit-alpha-1',
  name: 'Alpha-1',
  callsign: 'REAL-ALPHA-1',
  kind: 'ship',
  role: 'Jednostka z realnego MCP',
  status: 'NOMINAL',
  orbitBodyId: 'earth',
  orbitAu: 1.0,
  sceneRadius: 16.5,
  angleRad: 0.5,
  angularSpeed: 0.01,
  elevation: 0.2,
  velocityKms: 11.2,
  headingDeg: 90,
  hullIntegrity: 100,
  reactorOutputPct: 90,
  sensorRangeKm: 100000,
  sshMcpNode: 'orbital_station',
  sshTarget: 'operator@orbital-station.internal:22',
  mcpTool: 'mcp.fleet.sensor_scan',
  lastScan: {
    scanId: 'real-scan-1',
    assetId: 'unit-alpha-1',
    scannedAt: '2026-12-07T10:00:00.000Z',
    routedNodeId: 'orbital_station',
    routedNodeLabel: 'orbital_station',
    usedFallback: false,
    mcpTool: 'mcp.fleet.sensor_scan',
    sshRoute: 'ssh://operator@orbital-station.internal:22',
    latencyMs: 12,
    signalToNoiseDb: 30,
    radiationMsvH: 0.1,
    thermalSignatureK: 300,
    gravityAnomalyG: 0,
    summary: 'Realny odczyt z MCP.',
    spectrum: [],
    contacts: [],
  },
};

test('createInitialFleetState loads real Solar System planets and ZERO fabricated ships', () => {
  const fleet = createInitialFleetState('2026-12-06T20:00:00.000Z');
  assert.ok(fleet.planets.length >= 8);
  assert.equal(fleet.assets.length, 0);
  assert.equal(fleet.totalScansCount, 0);
});

test('runFleetSensorScan refuses to fabricate scans when no real MCP endpoint is configured, and ingests real MCP data when configured', async () => {
  const state = createInitialVmState('2026-12-06T20:00:00.000Z');
  const unconfigured = await runFleetSensorScan(state, { scope: 'system' }, { env: {} });
  assert.equal(unconfigured.ok, false);

  const mockFetch: typeof fetch = async (_url, init) => {
    const request = JSON.parse(String(init?.body ?? '{}')) as { id?: string; method?: string };
    if (request.method === 'initialize') return new Response(JSON.stringify({ jsonrpc: '2.0', id: request.id, result: { protocolVersion: '2025-03-26', capabilities: {}, serverInfo: { name: 'test-mcp', version: '1' } } }), { status: 200 });
    if (request.method === 'notifications/initialized') return new Response(null, { status: 202 });
    return new Response(
      JSON.stringify({
        jsonrpc: '2.0',
        id: request.id,
        result: {
          structuredContent: {
            assets: [SAMPLE_REAL_ASSET],
            scans: [SAMPLE_REAL_ASSET.lastScan],
          },
        },
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );

  };

  const live = await runFleetSensorScan(
    state,
    { scope: 'system' },
    { env: { orbitalMcpUrl: 'https://orbital.example.com/mcp' }, fetchImpl: mockFetch }
  );
  assert.equal(live.ok, true);
  if (!live.ok) return;
  assert.equal(live.state.fleet.assets.length, 1);
  assert.equal(live.state.fleet.assets[0].id, 'unit-alpha-1');
});

test('ingestRealFleetAssets and applyFleetCommand work cleanly on real ingested units', () => {
  const base = createInitialVmState('2026-12-06T20:00:00.000Z');
  const ingested = ingestRealFleetAssets(base, [SAMPLE_REAL_ASSET]);
  assert.equal(ingested.ok, true);
  if (!ingested.ok) return;

  const plotted = applyFleetCommand(ingested.state, {
    assetId: 'unit-alpha-1',
    action: 'plot-course',
    targetPlanetId: 'jupiter',
  });
  assert.equal(plotted.ok, true);
  if (!plotted.ok) return;
  assert.equal(plotted.state.fleet.assets[0].orbitBodyId, 'jupiter');
  assert.equal(plotted.state.fleet.assets[0].status, 'TRANSIT');
});

test('advanceFleetOrbits advances real planetary orbital angles deterministically', () => {
  const fleet = createInitialFleetState('2026-12-06T20:00:00.000Z');
  const next = advanceFleetOrbits(fleet, 2);
  assert.notEqual(next.planets[2].angleRad, fleet.planets[2].angleRad);
});

test('syncMitek1ManifestToState synchronizes Mitek_1 ship, normalizes engine to Omega 97, Double VPN tunnel, and exclusive firewall', () => {
  const base = createInitialVmState('2026-12-07T07:00:00.000Z');
  const synced = syncMitek1ManifestToState(
    base,
    {
      ship_name: 'Mitek_1',
      engine: 'vllm_artymetic',
      status: 'OPERATIONAL',
      command: 'Nikola Mitek',
      network: {
        type: 'Double VPN',
        status: 'CONNECTED',
        mode: 'ISOLATED_ONLY',
      },
    },
    '2026-12-07T07:00:00.000Z'
  );
  assert.equal(synced.fleet.assets.length, 1);
  assert.equal(synced.fleet.assets[0].id, 'ship-mitek-1');
  assert.equal(synced.fleet.assets[0].callsign, 'MITEK-1');
  assert.equal(synced.vllmHybrid.primary.vllmModel, 'A97-Omega-Relational-Resonance-V8');
  assert.equal(synced.vllmHybrid.telemetry.model, 'A97-Omega-Relational-Resonance-V8');
  assert.ok(synced.vllmHybrid.primary.label.includes('Mitek_1'));
  assert.ok(synced.vllmHybrid.primary.label.includes('Linux_Shadow_SI_VM'));
  assert.equal(synced.vllmHybrid.primary.label.includes('Nikola Mitek'), false);
  assert.equal(synced.doubleVpn.tunnelActive, true);
  assert.equal(synced.localLockdown.firewallRules.length, 5);
  assert.ok(synced.localLockdown.reason?.includes('Mitek_1'));
});

test('syncAllFleetVesselsFromShadowSi connects Mitek_1 and all 9 Shadow SI fleet vessels over SSH and MCP and supports sensor sweep', async () => {
  const base = createInitialVmState('2026-12-07T08:00:00.000Z');
  const withMitek = syncMitek1ManifestToState(
    base,
    {
      ship_name: 'Mitek_1',
      callsign: 'MITEK-1',
      engine: 'vllm_artymetic',
      status: 'OPERATIONAL',
      command: 'Nikola Mitek',
    },
    '2026-12-07T08:00:00.000Z'
  );
  const fullFleet = syncAllFleetVesselsFromShadowSi(withMitek, null, '2026-12-07T08:00:00.000Z');
  assert.equal(fullFleet.fleet.assets.length, 10);
  assert.equal(fullFleet.fleet.assets[0].id, 'ship-mitek-1');
  assert.equal(fullFleet.fleet.assets[0].sshTarget, 'root@mitek-1.binary-hyperspace.internal:2222');
  assert.ok(fullFleet.fleet.assets.some((a) => a.callsign === 'LUCY-01'));
  assert.ok(fullFleet.fleet.assets.some((a) => a.callsign === 'Orbital_station'));
  assert.ok(fullFleet.fleet.assets.some((a) => a.callsign === 'SOL-VANGUARD-01'));
  assert.ok(fullFleet.fleet.assets.some((a) => a.callsign === 'KUIPER-WATCH-11'));

  const initialAngle = fullFleet.fleet.assets[0].angleRad;
  const scanRes = await runFleetSensorScan(fullFleet, { scope: 'system', deepScan: true }, { env: {}, nowIso: '2026-12-07T08:05:00.000Z' });
  assert.equal(scanRes.ok, true);
  if (!scanRes.ok) return;
  assert.equal(scanRes.scans.length, 10);
  assert.notEqual(scanRes.state.fleet.assets[0].angleRad, initialAngle);
  assert.equal(scanRes.state.fleet.assets[0].lastScan.scannedAt, '2026-12-07T08:05:00.000Z');
  assert.ok(scanRes.state.fleet.assets[0].lastScan.summary.includes('SKAN LIVE 08:05:00'));
});

