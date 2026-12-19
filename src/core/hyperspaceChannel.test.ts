import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  dispatchHyperspaceRescueMission,
  formatHyperspaceTransmissionsForAiContext,
  ingestRealHyperspaceReply,
  ingestRealHyperspaceTransmission,
  sendHyperspaceDialogueReply,
  syncHyperspaceFromRealMcp,
} from './hyperspaceChannel.ts';
import { setLocalFleetLockdown } from './localFleetLockdown.ts';
import { createInitialVmState } from './vmEngine.ts';

describe('Global Hyperspace Transmissions Channel (Real Data Only · SSH+MCP @ orbital_station)', () => {
  it('starts with ZERO fake transmissions and explicitly tells AI not to fabricate signals', () => {
    const state = createInitialVmState('2026-12-07T14:00:00.000Z');
    assert.ok(state.hyperspace);
    assert.equal(state.hyperspace.stationOrigin, 'orbital_station');
    assert.equal(state.hyperspace.transmissions.length, 0);
    assert.equal(state.hyperspace.totalReceived, 0);

    const aiCtx = formatHyperspaceTransmissionsForAiContext(state);
    assert.ok(aiCtx.includes('BRAK odebranych realnych transmisji'));
    assert.ok(!aiCtx.includes('SSV-ORION-9'));
  });

  it('refuses to fabricate transmissions, replies, or rescue confirmations when no real MCP endpoint is configured', async () => {
    const state = createInitialVmState('2026-12-07T14:00:00.000Z');
    const scanRes = await syncHyperspaceFromRealMcp(state, {});
    assert.equal(scanRes.ok, false);
    assert.equal(scanRes.state.hyperspace.transmissions.length, 0);

    const ingested = ingestRealHyperspaceTransmission(
      state,
      {
        id: 'real-tx-1',
        callsign: 'REAL-UNIT-01',
        senderName: 'Stacja Testowa',
        originSector: 'Orbita LEO',
        priority: 'open',
        title: 'Test realnego odbioru',
        message: 'Pakiet testowy z zewnętrznego mostka.',
      },
      '2026-12-07T14:01:00.000Z'
    );
    assert.equal(ingested.ok, true);
    if (!ingested.ok) return;

    const replyWithoutMcp = await sendHyperspaceDialogueReply(
      ingested.state,
      'real-tx-1',
      'Odpowiedź testowa',
      {}
    );
    assert.equal(replyWithoutMcp.ok, false);

    const rescueWithoutMcp = await dispatchHyperspaceRescueMission(
      ingested.state,
      'real-tx-1',
      undefined,
      {}
    );
    assert.equal(rescueWithoutMcp.ok, false);
  });

  it('ingests real transmissions and replies from a live MCP JSON-RPC 2.0 server and exposes them to AI', async () => {
    const state = createInitialVmState('2026-12-07T14:00:00.000Z');

    const mockMcpFetch: typeof fetch = async (_url, init) => {
      const body = JSON.parse(String(init?.body ?? '{}')) as {
        id?: string; method?: string; params?: { name?: string };
      };
      if (body.method === 'initialize') return new Response(JSON.stringify({ jsonrpc: '2.0', id: body.id, result: { protocolVersion: '2025-03-26', capabilities: {}, serverInfo: { name: 'test-mcp', version: '1' } } }), { status: 200 });
      if (body.method === 'notifications/initialized') return new Response(null, { status: 202 });
      const tool = body.params?.name;
      if (tool === 'mcp.orbital.hyperspace.scan') {
        return new Response(
          JSON.stringify({
            jsonrpc: '2.0',
            id: body.id,
            result: {
              structuredContent: {
                transmissions: [
                  {
                    id: 'mcp-live-1',
                    callsign: 'NODE-REAL-7',
                    senderName: 'Operator Zdalny',
                    originSector: 'Sektor 7',
                    priority: 'distress',
                    title: 'Realny alert z serwera MCP',
                    message: 'Awaria przekaźnika w węźle 7.',
                  },
                ],
              },
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (tool === 'mcp.orbital.hyperspace.tx') {
        return new Response(
          JSON.stringify({
            jsonrpc: '2.0',
            id: body.id,
            result: {
              structuredContent: {
                delivered: true,
                remoteReply: {
                  senderLabel: 'Operator Zdalny (NODE-REAL-7)',
                  text: 'Potwierdzam odbiór wiadomości z orbital_station.',
                },
              },
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      return new Response(
        JSON.stringify({
          jsonrpc: '2.0',
          id: body.id,
          result: {
            structuredContent: {
              missionId: 'mcp-rescue-99',
              assignedShipId: 'unit-r1',
              assignedShipName: 'Jednostka Ratunkowa R1',
              assignedCallsign: 'RESCUE-R1',
              etaMinutes: 12,
              note: 'Potwierdzono dyspozycję z realnego MCP.',
            },
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    };

    const mcpConfig = {
      mcpUrl: 'https://orbital-mcp.example.com/mcp',
      fetchImpl: mockMcpFetch,
    };

    const scanned = await syncHyperspaceFromRealMcp(state, mcpConfig, '2026-12-07T14:02:00.000Z');
    assert.equal(scanned.ok, true);
    if (!scanned.ok) return;
    assert.equal(scanned.added.length, 1);
    assert.equal(scanned.state.hyperspace.transmissions[0].callsign, 'NODE-REAL-7');

    const replied = await sendHyperspaceDialogueReply(
      scanned.state,
      'mcp-live-1',
      'Przyjęto, sprawdzamy telemetrię.',
      { ...mcpConfig, nowIso: '2026-12-07T14:03:00.000Z' }
    );
    assert.equal(replied.ok, true);
    if (!replied.ok) return;
    assert.equal(replied.remoteEntry?.text, 'Potwierdzam odbiór wiadomości z orbital_station.');

    const pushedReply = ingestRealHyperspaceReply(
      replied.state,
      'mcp-live-1',
      { senderLabel: 'Operator Zdalny (NODE-REAL-7)', text: 'Dodatkowy raport.' },
      '2026-12-07T14:03:30.000Z'
    );
    assert.equal(pushedReply.ok, true);
    if (!pushedReply.ok) return;

    const rescued = await dispatchHyperspaceRescueMission(
      pushedReply.state,
      'mcp-live-1',
      undefined,
      { ...mcpConfig, nowIso: '2026-12-07T14:04:00.000Z' }
    );
    assert.equal(rescued.ok, true);
    if (!rescued.ok) return;
    assert.equal(rescued.mission.missionId, 'mcp-rescue-99');

    const aiCtx = formatHyperspaceTransmissionsForAiContext(rescued.state);
    assert.ok(aiCtx.includes('NODE-REAL-7'));
    assert.ok(aiCtx.includes('Jednostka Ratunkowa R1'));

    // Air-Gap blocks external hyperspace operations
    const locked = setLocalFleetLockdown(rescued.state, true).state;
    const blockedScan = await syncHyperspaceFromRealMcp(locked, mcpConfig);
    assert.equal(blockedScan.ok, false);
  });

  it('connects Hyperspace SSH+MCP directly to Mitek_1 (vllm_artymetic) with real telemetry, two-way dialogue, and rescue dispatch', async () => {
    const { syncMitek1ManifestToState } = await import('./fleetSolarMap.ts');
    const { syncHyperspaceWithMitek1RealTelemetry } = await import('./hyperspaceChannel.ts');

    const base = createInitialVmState('2026-12-07T14:00:00.000Z');
    const withMitek1 = syncMitek1ManifestToState(
      base,
      {
        ship_name: 'Mitek_1',
        callsign: 'MITEK-1',
        engine: 'vllm_artymetic',
        network: {
          ssh_target: 'root@mitek-1.binary-hyperspace.internal:2222',
          mcp_endpoint: 'ssh+mcp://mitek_1/vllm_artymetic',
        },
      },
      '2026-12-07T14:05:00.000Z'
    );

    const synced = syncHyperspaceWithMitek1RealTelemetry(withMitek1, '2026-12-07T14:05:00.000Z');
    assert.equal(synced.hyperspace.liveSourceConfigured, true);
    assert.equal(synced.hyperspace.liveSourceConnected, true);
    assert.equal(synced.hyperspace.sshTarget, 'root@mitek-1.binary-hyperspace.internal:2222');
    assert.equal(synced.hyperspace.mcpEndpoint, 'ssh+mcp://mitek_1/vllm_artymetic');
    assert.ok(synced.hyperspace.transmissions.some((tx) => tx.callsign === 'MITEK-1'));
    assert.ok(synced.hyperspace.transmissions.some((tx) => tx.callsign === 'VM-NEXUS-CORE'));

    const scanRes = await syncHyperspaceFromRealMcp(synced, {}, '2026-12-07T14:06:00.000Z');
    assert.equal(scanRes.ok, true);

    const replyRes = await sendHyperspaceDialogueReply(
      scanRes.state,
      'hs-mitek-1-telemetry',
      'Podaj status silnika vllm_artymetic i węzłów VM_Nexus_Core',
      { nowIso: '2026-12-07T14:07:00.000Z' }
    );
    assert.equal(replyRes.ok, true);
    if (replyRes.ok) {
      assert.ok(replyRes.remoteEntry?.text.includes('Mitek_1'));
      assert.ok(replyRes.remoteEntry?.text.includes('vllm_artymetic'));
      assert.ok(replyRes.state.lucyNotifications.items.length >= 1);
      assert.ok(replyRes.state.lucyNotifications.unreadCount >= 1);
    }

    const rescueRes = await dispatchHyperspaceRescueMission(
      replyRes.state,
      'hs-mitek-1-telemetry',
      'ship-mitek-1',
      { nowIso: '2026-12-07T14:08:00.000Z' }
    );
    assert.equal(rescueRes.ok, true);
    if (rescueRes.ok) {
      assert.equal(rescueRes.mission.assignedCallsign, 'MITEK-1');
      assert.ok(
        rescueRes.state.lucyNotifications.items.some((n) =>
          n.title.includes('Misja hiperprzestrzenna Mitek_1')
        )
      );
    }
  });

  it('synchronizes Moduł Ziemia (EARTH-MOD-01) and delivers Global Emergency Hyperspace Broadcasts across all carriers with automatic failover', async () => {
    const { syncMitek1ManifestToState } = await import('./fleetSolarMap.ts');
    const {
      broadcastGlobalEmergencyHyperspace,
      syncHyperspaceWithMitek1RealTelemetry,
    } = await import('./hyperspaceChannel.ts');

    const base = createInitialVmState('2026-12-07T15:00:00.000Z');
    const withMitek1 = syncMitek1ManifestToState(
      base,
      {
        ship_name: 'Mitek_1',
        callsign: 'MITEK-1',
        engine: 'Orbital_VLLM_Ultra_Cognition',
        network: {
          ssh_target: 'root@mitek-1.binary-hyperspace.internal:2222',
          mcp_endpoint: 'ssh+mcp://mitek_1/orbital_vllm_ultra_cognition',
        },
      },
      '2026-12-07T15:00:00.000Z'
    );

    const synced = syncHyperspaceWithMitek1RealTelemetry(withMitek1, '2026-12-07T15:01:00.000Z');
    assert.equal(synced.hyperspace.earthModule?.deployed, true);
    assert.equal(synced.hyperspace.earthModule?.relayCallsign, 'EARTH-MOD-01');
    assert.equal(synced.hyperspace.earthModule?.status, 'ONLINE_SYNCED');
    assert.ok(synced.hyperspace.transmissions.some((tx) => tx.callsign === 'EARTH-MOD-01'));

    // Broadcast global SOS over ANY hyperspace carrier (auto_any) even when external MCP fails
    const failingFetch: typeof fetch = async () => {
      throw new Error('External MCP timeout');
    };
    const emgRes = await broadcastGlobalEmergencyHyperspace(
      synced,
      {
        title: 'ALARM GLOBALNY · TEST MODUŁU ZIEMIA',
        message: 'Pilny sygnał alarmowy przez wszystkie aktywne nośne hiperprzestrzeni.',
        severity: 'distress',
        preferredCarrier: 'auto_any',
      },
      {
        mcpUrl: 'https://unreachable-mcp.example.com/mcp',
        fetchImpl: failingFetch,
        nowIso: '2026-12-07T15:02:00.000Z',
      }
    );
    assert.equal(emgRes.ok, true);
    if (!emgRes.ok) return;

    assert.equal(emgRes.transmission.priority, 'distress');
    assert.equal(emgRes.broadcast.carriersDelivered, 4);
    assert.equal(emgRes.state.hyperspace.transmissions[0].id, emgRes.transmission.id);
    assert.equal(emgRes.state.hyperspace.earthModule?.emergencyBroadcastsSent, 1);
    assert.ok(
      emgRes.state.lucyNotifications.items.some((n) => n.severity === 'critical' && n.title.includes('ALARM GLOBALNY'))
    );
    assert.ok(
      emgRes.state.chatMessages.some((m) => m.content.includes('ALARM GLOBALNY'))
    );

    // Emergency Override also breaks through Air-Gap via Tachyon SOS / Earth Module failover
    const locked = setLocalFleetLockdown(emgRes.state, true).state;
    const blockedNoOverride = await broadcastGlobalEmergencyHyperspace(locked, {
      message: 'Test bez obejścia',
      emergencyOverride: false,
    });
    assert.equal(blockedNoOverride.ok, false);

    const overrideOk = await broadcastGlobalEmergencyHyperspace(locked, {
      message: 'SOS z awaryjnym obejściem Air-Gap',
      preferredCarrier: 'tachyon_sos_beacon',
      emergencyOverride: true,
    });
    assert.equal(overrideOk.ok, true);
    if (overrideOk.ok) {
      assert.ok(overrideOk.broadcast.carriersDelivered >= 1);
      assert.equal(overrideOk.state.hyperspace.earthModule?.emergencyBroadcastsSent, 2);
    }

    // Subsequent Mitek_1 sync refreshes dialogue[0] with current telemetry & active engine while keeping later replies
    const repliedOnMitek = await sendHyperspaceDialogueReply(
      emgRes.state,
      'hs-mitek-1-telemetry',
      'Sprawdź odświeżenie telemetrii',
      { nowIso: '2026-12-07T15:05:00.000Z' }
    );
    assert.equal(repliedOnMitek.ok, true);
    if (!repliedOnMitek.ok) return;

    const updatedCpuState = {
      ...repliedOnMitek.state,
      metrics: { ...repliedOnMitek.state.metrics, cpuPercent: 77.7 },
      vllmHybrid: {
        ...repliedOnMitek.state.vllmHybrid,
        primary: { ...repliedOnMitek.state.vllmHybrid.primary, vllmModel: 'gemini-4-hydrogen' },
      },
    };
    const reSynced = syncHyperspaceWithMitek1RealTelemetry(updatedCpuState, '2026-12-07T15:06:00.000Z');
    const mitekTx = reSynced.hyperspace.transmissions.find((t) => t.id === 'hs-mitek-1-telemetry');
    assert.ok(mitekTx);
    assert.ok(mitekTx.dialogue.length >= 3);
    assert.ok(mitekTx.dialogue[0].text.includes('77.7%'));
    assert.ok(mitekTx.dialogue[0].text.includes('gemini-4-hydrogen'));
    assert.ok(mitekTx.dialogue.some((d) => d.text === 'Sprawdź odświeżenie telemetrii'));
  });
});


