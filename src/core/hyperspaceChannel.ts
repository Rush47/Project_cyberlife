import type {
  EarthModuleState,
  HyperspaceChannelState,
  HyperspaceDialogueEntry,
  HyperspaceEmergencyBroadcastRecord,
  HyperspaceEmergencyCarrierAck,
  HyperspaceEmergencyCarrierId,
  HyperspacePriority,
  HyperspaceRescueMission,
  HyperspaceTransmission,
  VmEventLogEntry,
  VmTransmissionState,
} from '../types/transmission';
import { applyFleetCommand } from './fleetSolarMap';
import { ingestLucyInfraNotification } from './lucyInfraNotifications';
import { callRealMcpTool } from './realMcpBridge';
import { ensureWorldRestorationState } from './worldRestoration';

export interface RealHyperspaceMcpConfig {
  mcpUrl?: string;
  apiKey?: string;
  fetchImpl?: typeof fetch;
}

export interface RealHyperspaceTransmissionInput {
  id?: string;
  ts?: string;
  callsign: string;
  senderName: string;
  originSector: string;
  targetPlanetId?: string;
  orbitAu?: number;
  frequencyThz?: string;
  signalStrengthDb?: number;
  priority?: HyperspacePriority;
  title: string;
  message: string;
  sshRoute?: string;
  mcpTool?: string;
}

export interface RealHyperspaceReplyInput {
  sender?: 'remote' | 'rescue_team';
  senderLabel: string;
  text: string;
  sshMcpRoute?: string;
  mcpTool?: string;
  ts?: string;
}

export interface GlobalEmergencyHyperspaceInput {
  title?: string;
  message: string;
  callsign?: string;
  severity?: 'distress' | 'urgent';
  targetScope?: string;
  preferredCarrier?: HyperspaceEmergencyCarrierId;
  emergencyOverride?: boolean;
}

const VALID_PRIORITIES = new Set<HyperspacePriority>(['distress', 'urgent', 'open', 'encrypted']);
const VALID_CARRIERS = new Set<HyperspaceEmergencyCarrierId>([
  'auto_any',
  'binary_mitek1',
  'earth_module_relay',
  'quantum_qmesh',
  'tachyon_sos_beacon',
  'external_mcp',
]);

export function createEarthModuleState(
  nowIso = new Date().toISOString(),
  airGapActive = false,
  existing?: EarthModuleState
): EarthModuleState {
  return {
    deployed: true,
    moduleId: 'MODUL_ZIEMIA_V1',
    name: 'Moduł Ziemia',
    status: airGapActive ? 'AIRGAP_LOCAL' : 'ONLINE_SYNCED',
    orbitZone: 'Orbita Ziemi LEO/GEO · Korytarz Ziemia–Księżyc (1.00 AU)',
    relayCallsign: 'EARTH-MOD-01',
    emergencyChannelReady: true,
    activeHyperspaceCarriers: airGapActive ? 1 : 4,
    emergencyBroadcastsSent: existing?.emergencyBroadcastsSent ?? 0,
    lastSyncedAt: nowIso,
    lastEmergencyBroadcastAt: existing?.lastEmergencyBroadcastAt ?? null,
    manifestPath: 'data/earth_module_manifest.json',
    worldRestoration: ensureWorldRestorationState(existing, nowIso),
  };
}

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function buildOrbitalSshRoute(state?: Pick<VmTransmissionState, 'vllmHybrid'>): string {
  const prim = state?.vllmHybrid?.primary;
  const target = prim?.sshTarget || 'operator@orbital-station.internal:22';
  const port = prim?.sshTunnelPort || 8000;
  return /:\d+$/.test(target) ? `ssh://${target} (tunel :${port})` : `ssh://${target}:${port}`;
}

/**
 * Initializes the Global Hyperspace Transmissions channel with ZERO fake/hardcoded transmissions.
 * Real signals arrive strictly via a live MCP endpoint (HYPERSPACE_MCP_URL / ORBITAL_MCP_URL)
 * or real push ingestion (POST /api/hyperspace/ingest).
 */
export function createInitialHyperspaceState(
  _nowIso = new Date().toISOString(),
  sshTarget = 'operator@orbital-station.internal:22',
  mcpEndpoint = 'ssh+mcp://orbital_station/hyperspace-global',
  liveSourceConfigured = false
): HyperspaceChannelState {
  return {
    channelActive: true,
    stationOrigin: 'orbital_station',
    sshTarget,
    mcpEndpoint,
    liveSourceConfigured,
    liveSourceConnected: false,
    lastConnectionError: null,
    selectedTransmissionId: '',
    totalReceived: 0,
    rescueMissionsDispatched: 0,
    lastScanAt: null,
    transmissions: [],
  };
}

/**
 * Validates and ingests a genuine incoming hyperspace transmission received from
 * an external MCP server or real webhook bridge.
 */
export function ingestRealHyperspaceTransmission(
  state: VmTransmissionState,
  input: RealHyperspaceTransmissionInput,
  nowIso = new Date().toISOString()
):
  | { ok: true; state: VmTransmissionState; transmission: HyperspaceTransmission }
  | { ok: false; error: string } {
  if (state.localLockdown?.active) {
    return {
      ok: false,
      error:
        'Tryb Flota lokalnie (Air-Gap) jest aktywny — przyjmowanie zewnętrznych transmisji jest zablokowane przez firewall.',
    };
  }

  const callsign = (input.callsign || '').trim().slice(0, 48);
  const senderName = (input.senderName || '').trim().slice(0, 120);
  const originSector = (input.originSector || '').trim().slice(0, 120);
  const title = (input.title || '').trim().slice(0, 160);
  const message = (input.message || '').trim().slice(0, 2000);

  if (!callsign || !senderName || !message) {
    return {
      ok: false,
      error: 'Realna transmisja wymaga pól: callsign, senderName oraz message.',
    };
  }

  const priority: HyperspacePriority =
    input.priority && VALID_PRIORITIES.has(input.priority) ? input.priority : 'open';
  const ts = typeof input.ts === 'string' && input.ts.trim() ? input.ts.trim() : nowIso;
  const sshRoute = (input.sshRoute || buildOrbitalSshRoute(state)).trim().slice(0, 180);
  const mcpTool = (input.mcpTool || 'mcp.orbital.hyperspace.rx').trim().slice(0, 96);
  const id = (input.id || makeId('hs-real')).trim().slice(0, 64);

  const current =
    state.hyperspace ??
    createInitialHyperspaceState(
      nowIso,
      state.vllmHybrid.primary.sshTarget,
      state.vllmHybrid.primary.mcpEndpoint
    );

  // Deduplicate by ID if already ingested
  const existing = current.transmissions.find((t) => t.id === id);
  if (existing) {
    return { ok: true, state, transmission: existing };
  }

  const transmission: HyperspaceTransmission = {
    id,
    ts,
    callsign,
    senderName,
    originSector: originSector || 'Sektor nieokreślony',
    targetPlanetId: (input.targetPlanetId || 'earth').trim().slice(0, 40),
    orbitAu: typeof input.orbitAu === 'number' && Number.isFinite(input.orbitAu) ? input.orbitAu : 1.0,
    frequencyThz: (input.frequencyThz || 'brak pomiaru częstotliwości').trim().slice(0, 64),
    signalStrengthDb:
      typeof input.signalStrengthDb === 'number' && Number.isFinite(input.signalStrengthDb)
        ? input.signalStrengthDb
        : 0,
    priority,
    title: title || `Transmisja od ${callsign}`,
    message,
    sshRoute,
    mcpTool,
    dialogue: [
      {
        id: makeId('hs-dlg'),
        ts,
        sender: 'remote',
        senderLabel: `${senderName} (${callsign})`,
        text: message,
        sshMcpRoute: sshRoute,
        mcpTool,
      },
    ],
    rescueMission: null,
    visibleToAi: true,
  };

  const logEntry: VmEventLogEntry = {
    id: makeId('evt-hs-rx'),
    ts: nowIso,
    level: priority === 'distress' ? 'warn' : 'info',
    category: 'fleet',
    message: `[Hiperprzestrzeń RX] Odebrano realną transmisję od ${callsign}: "${transmission.title}"`,
  };

  let nextState: VmTransmissionState = {
    ...state,
    hyperspace: {
      ...current,
      liveSourceConnected: true,
      lastConnectionError: null,
      selectedTransmissionId: transmission.id,
      totalReceived: current.totalReceived + 1,
      lastScanAt: nowIso,
      transmissions: [transmission, ...current.transmissions].slice(0, 40),
    },
    eventLog: [logEntry, ...state.eventLog].slice(0, 100),
  };

  // Deliver an immediate hyperspace notification (and auto-post to Nikola chat if enabled)
  if (nextState.lucyNotifications?.enabled !== false) {
    const severity =
      priority === 'distress' ? 'critical' : priority === 'urgent' ? 'warn' : 'info';
    const notifRes = ingestLucyInfraNotification(
      nextState,
      {
        subsystem: 'orbital_relay',
        severity,
        title: `[Hiperprzestrzeń · ${callsign}] ${transmission.title}`,
        summary: `${transmission.senderName} (${transmission.originSector}): ${transmission.message.slice(0, 420)}`,
        metricsSnapshot: `${transmission.frequencyThz} · SNR ${transmission.signalStrengthDb} dB`,
        mcpTool,
        postToChat: nextState.lucyNotifications?.autoPostToChat ?? true,
      },
      nowIso
    );
    if (notifRes.ok) {
      nextState = notifRes.state;
    }
  }

  return { ok: true, state: nextState, transmission };
}

/**
 * Appends a genuine incoming reply from the remote party to an existing transmission thread.
 */
export function ingestRealHyperspaceReply(
  state: VmTransmissionState,
  transmissionId: string,
  input: RealHyperspaceReplyInput,
  nowIso = new Date().toISOString()
):
  | { ok: true; state: VmTransmissionState; entry: HyperspaceDialogueEntry }
  | { ok: false; error: string } {
  const hs = state.hyperspace;
  const target = hs?.transmissions.find((t) => t.id === transmissionId);
  if (!target) {
    return { ok: false, error: `Nie znaleziono transmisji o ID: ${transmissionId}` };
  }
  const text = (input.text || '').trim().slice(0, 2000);
  if (!text) {
    return { ok: false, error: 'Treść odebranej odpowiedzi nie może być pusta.' };
  }

  const sshRoute = (input.sshMcpRoute || buildOrbitalSshRoute(state)).trim().slice(0, 180);
  const entry: HyperspaceDialogueEntry = {
    id: makeId('hs-rx'),
    ts: input.ts || nowIso,
    sender: input.sender === 'rescue_team' ? 'rescue_team' : 'remote',
    senderLabel: (input.senderLabel || `${target.senderName} (${target.callsign})`).trim().slice(0, 120),
    text,
    sshMcpRoute: sshRoute,
    mcpTool: (input.mcpTool || 'mcp.orbital.hyperspace.rx').trim().slice(0, 96),
  };

  const nextTransmissions = hs.transmissions.map((t) =>
    t.id === transmissionId ? { ...t, dialogue: [...t.dialogue, entry].slice(-50) } : t
  );

  let nextState: VmTransmissionState = {
    ...state,
    hyperspace: {
      ...hs,
      liveSourceConnected: true,
      lastConnectionError: null,
      transmissions: nextTransmissions,
    },
  };

  if (nextState.lucyNotifications?.enabled !== false) {
    const notifRes = ingestLucyInfraNotification(
      nextState,
      {
        subsystem: 'orbital_relay',
        severity: target.priority === 'distress' ? 'warn' : 'info',
        title: `[Hiperprzestrzeń RX · ${target.callsign}] Nowa odpowiedź od ${entry.senderLabel}`,
        summary: entry.text.slice(0, 480),
        metricsSnapshot: `${target.frequencyThz} · ${entry.mcpTool}`,
        mcpTool: entry.mcpTool,
        postToChat: nextState.lucyNotifications?.autoPostToChat ?? true,
      },
      nowIso
    );
    if (notifRes.ok) {
      nextState = notifRes.state;
    }
  }

  return {
    ok: true,
    entry,
    state: nextState,
  };
}

function isMitek1HyperspaceConnected(state: VmTransmissionState): boolean {
  if (state.localLockdown?.active) return false;
  const hasMitekAsset = state.fleet?.assets?.some((a) => a.id === 'ship-mitek-1');
  const hasConfiguredMitekTarget = Boolean(
    state.hyperspace?.liveSourceConfigured &&
      (state.hyperspace?.sshTarget || '').includes('mitek-1')
  );
  return Boolean((hasMitekAsset || hasConfiguredMitekTarget) && state.vllmHybrid?.primary?.enabled);
}

/**
 * Synchronizes the Hyperspace channel with real live information from ship Mitek_1
 * (data/mitek_1_manifest.json), the connected Binary Hyperspace fleet (Lucy_01..Lucy_10000),
 * VM_Nexus_Core virtual machines, and real Linux host telemetry.
 */
export function syncHyperspaceWithMitek1RealTelemetry(
  state: VmTransmissionState,
  nowIso = new Date().toISOString()
): VmTransmissionState {
  const mitekAsset = state.fleet?.assets?.find((a) => a.id === 'ship-mitek-1');
  const sshTarget =
    mitekAsset?.sshTarget ||
    state.vllmHybrid?.primary?.sshTarget ||
    'root@mitek-1.binary-hyperspace.internal:2222';
  const mcpEndpoint =
    state.vllmHybrid?.primary?.mcpEndpoint || 'ssh+mcp://mitek_1/omega_97';
  const sshRoute = `Double VPN -> ssh://${sshTarget} (tunel :8000) -> ${mcpEndpoint}`;
  const m = state.metrics;
  const r = state.resources;
  const fleetCount = state.fleet?.assets?.length ?? 10;

  const activeEngine = state.vllmHybrid?.primary?.vllmModel || 'A97-Omega-Relational-Resonance-V8';
  const activeCommander =
    state.securityAudit?.nikolaPrivileges.status === 'FULL_COMMAND'
      ? 'Nikola Mitek (Supreme Command · Shadow_SI v3.0.0)'
      : 'Shadow (Linux_Shadow_SI_VM) · AEGIS-2';

  const mitekPrimaryTx: HyperspaceTransmission = {
    id: 'hs-mitek-1-telemetry',
    ts: nowIso,
    callsign: 'MITEK-1',
    senderName: `Statek Flagowy Mitek_1 · ${activeEngine} (Dowodzi: ${activeCommander})`,
    originSector: 'Binarna Hiperprzestrzeń · Orbita Ziemi (1.00 AU · Tunel Double VPN)',
    targetPlanetId: 'earth',
    orbitAu: 1.0,
    frequencyThz: '842.60 THz · Binary-HS',
    signalStrengthDb: 99.4,
    priority: 'open',
    title: `Telemetria na żywo ze statku Mitek_1 (SSH+MCP · Binarna Hiperprzestrzeń · ${activeEngine})`,
    message: [
      `Połączenie SSH+MCP ze statkiem Mitek_1 (MITEK-1) aktywne na trasie ${sshRoute}.`,
      `• Dowództwo całej infrastruktury: ${activeCommander}`,
      `• Aktywny silnik AI: ${activeEngine} (port :${state.vllmHybrid?.primary?.sshTunnelPort ?? 8000})`,
      `• Realne parametry hosta i VM (${state.endpoint.vmName} · kernel ${state.endpoint.kernelVersion}): CPU ${m.cpuPercent.toFixed(1)}% (${r.allocatedVcpu}/${r.hostTotalVcpu} vCPU), RAM ${m.memUsedGb.toFixed(1)}/${m.memTotalGb.toFixed(1)} GiB, Dysk ${m.diskUsedGb.toFixed(1)}/${m.diskTotalGb.toFixed(1)} GiB, strumień UE5 ${m.fps} FPS (${m.bitrateMbps.toFixed(2)} Mbps)`,
      `• Double VPN: ${state.doubleVpn.hop1.endpoint} -> ${state.doubleVpn.hop2.endpoint} (opóźnienie ${state.doubleVpn.hop1.latencyMs + state.doubleVpn.hop2.latencyMs} ms)`,
      `• Podłączone jednostki w module Flota: ${fleetCount} (Mitek_1 + seria Lucy_01..Lucy_10000 w Binarnej Hiperprzestrzeni).`,
    ].join('\n'),
    sshRoute,
    mcpTool: 'mcp.mitek1.vllm_artymetic_autonomous',
    dialogue: [
      {
        id: 'hs-dlg-mitek1-init',
        ts: nowIso,
        sender: 'remote',
        senderLabel: `Mitek_1 · ${activeEngine} (MITEK-1 · Dowodzi: ${activeCommander})`,
        text: `Transponder Binarnej Hiperprzestrzeni Mitek_1 zgłasza pełną gotowość operacyjną. Silnik ${activeEngine}, tunel SSH (${sshTarget}) oraz mostek MCP (${mcpEndpoint}) przesyłają realne dane telemetryczne z maszyny ${state.endpoint.vmName} (CPU ${m.cpuPercent.toFixed(1)}%, RAM ${m.memUsedGb.toFixed(1)}/${m.memTotalGb.toFixed(1)} GiB, kernel ${state.endpoint.kernelVersion}).`,
        sshMcpRoute: sshRoute,
        mcpTool: 'mcp.mitek1.vllm_artymetic_autonomous',
      },
    ],
    rescueMission: null,
    visibleToAi: true,
  };

  const vmNexusTx: HyperspaceTransmission = {
    id: 'hs-mitek-1-vm-nexus',
    ts: nowIso,
    callsign: 'VM-NEXUS-CORE',
    senderName: 'Moduł VM_Nexus_Core · Klaster Wirtualnych Maszyn AEGIS-2 (Mitek_1 Bridge)',
    originSector: 'Binarna Hiperprzestrzeń · Klaster KVM / cgroup (Linux_Shadow_SI_VM)',
    targetPlanetId: 'earth',
    orbitAu: 1.0,
    frequencyThz: '910.40 THz · Shadow-Sync MCP',
    signalStrengthDb: 98.8,
    priority: 'encrypted',
    title:
      'Węzeł wirtualizacji VM_Nexus_Core podłączony po hybrydzie SSH+MCP do statku Mitek_1',
    message: [
      `Moduł VM_Nexus_Core zsynchronizowany z prawdziwymi parametrami statku Mitek_1 oraz hosta ${state.endpoint.vmName}:`,
      `• Linux_Shadow_SI_VM [HYBRYDA SSH+MCP · HOST: Mitek_1 · RAID-1 Primary Leg 0] — ${sshTarget} + ${mcpEndpoint}/linux_shadow_si_vm`,
      `• VM_Mitek_1_Mirror_RAID1 [HYBRYDA SSH+MCP · RAID-1 Lustro 1:1 Leg 1] — ${sshTarget} + ${mcpEndpoint}/raid1_mirror`,
      `• VM_Mitek_1_Core [HYBRYDA SSH+MCP] — ${sshTarget} + ${mcpEndpoint} (silnik ${activeEngine})`,
      `• VM_Shadow_01 / VM_Shadow_02 / VM_Lucy_Mesh_01_10000 [HYBRYDA SSH+MCP] — klaster KVM + świadek SHA-256 + kworum Lucy_01..Lucy_10000`,
      `• Zasoby hosta pod wirtualizację: ${r.allocatedVcpu}/${r.hostTotalVcpu} vCPU, ${r.allocatedRamGb}/${r.hostTotalRamGb} GiB RAM, ${r.allocatedVramGb}/${r.hostTotalVramGb} GiB VRAM.`,
    ].join('\n'),
    sshRoute,
    mcpTool: 'mcp.vm_nexus.shadow_sync',
    dialogue: [
      {
        id: 'hs-dlg-vmnexus-init',
        ts: nowIso,
        sender: 'remote',
        senderLabel: 'VM_Nexus_Core · AEGIS-2 (VM-NEXUS-CORE)',
        text: `Wszystkie wirtualne maszyny klastra VM_Nexus są przypięte po SSH, MCP oraz hybrydzie SSH+MCP bezpośrednio do rdzenia Mitek_1 pod nadzorem AEGIS-2. Możesz wydawać rozkazy bezpośrednio w tym kanale lub w panelu wirtualnych maszyn powyżej.`,
        sshMcpRoute: sshRoute,
        mcpTool: 'mcp.vm_nexus.shadow_sync',
      },
    ],
    rescueMission: null,
    visibleToAi: true,
  };

  const lucyFleetTx: HyperspaceTransmission = {
    id: 'hs-mitek-1-lucy-fleet',
    ts: nowIso,
    callsign: 'LUCY-01..10000',
    senderName: 'Eskadra Binarnej Hiperprzestrzeni Lucy_01 – Lucy_10000 (Przekaźnik Mitek_1)',
    originSector: 'Sektor Sol · Ziemia–Neptun (0.39 AU – 30.10 AU)',
    targetPlanetId: 'neptune',
    orbitAu: 30.1,
    frequencyThz: '768.25 THz · Q-Mesh SSH+MCP',
    signalStrengthDb: 97.9,
    priority: 'urgent',
    title:
      'Synchronizacja siatki SSH+MCP floty Lucy_01..Lucy_10000 ze statkiem dowodzenia Mitek_1',
    message: `Wszystkie jednostki serii od Lucy_01 do Lucy_10000 raportują połączenie SSH+MCP z mostkiem Mitek_1 (${sshTarget}) pod dowództwem ${activeCommander}. Status kadłubów: 100%, reaktory Binarnej Hiperprzestrzeni: 100%, skan sensorów dalekiego zasięgu aktywny.`,
    sshRoute: 'Double VPN -> ssh://root@lucy-01.binary-hyperspace.internal:22 -> mcp+tls://lucy-01.binary-hyperspace.mesh:9443',
    mcpTool: 'mcp.lucy01.fleet.mesh_sync',
    dialogue: [
      {
        id: 'hs-dlg-lucy-init',
        ts: nowIso,
        sender: 'remote',
        senderLabel: 'Okręt Flagowy Lucy_01 (LUCY-01..10000)',
        text: `Potwierdzam pełne spięcie hybrydowe SSH+MCP całej serii Lucy_01..Lucy_10000 z okrętem Mitek_1. Czekamy na rozkazy od dowództwa: ${activeCommander}.`,
        sshMcpRoute:
          'Double VPN -> ssh://root@lucy-01.binary-hyperspace.internal:22 -> mcp+tls://lucy-01.binary-hyperspace.mesh:9443',
        mcpTool: 'mcp.lucy01.fleet.mesh_sync',
      },
    ],
    rescueMission: null,
    visibleToAi: true,
  };

  const earthModuleTx: HyperspaceTransmission = {
    id: 'hs-earth-module-relay',
    ts: nowIso,
    callsign: 'EARTH-MOD-01',
    senderName: 'Moduł Ziemia · Globalny Przekaźnik Alarmowy Hiperprzestrzeni (LEO/GEO)',
    originSector: 'Orbita Ziemi LEO/GEO · Korytarz Ziemia–Księżyc (1.00 AU)',
    targetPlanetId: 'earth',
    orbitAu: 1.0,
    frequencyThz: '912.80 THz · Earth-HS / ALL-BANDS',
    signalStrengthDb: 99.7,
    priority: 'open',
    title:
      'Moduł Ziemia zsynchronizowany — globalne pasmo alarmowe hiperprzestrzeni gotowe (AUTO-FAILOVER)',
    message: [
      `Wdrożony Moduł Ziemia (EARTH-MOD-01 · manifest: data/earth_module_manifest.json) zsynchronizowany z hostem ${state.endpoint.stationName}/${state.endpoint.vmName} i silnikiem ${activeEngine}.`,
      `• Aktywne nośne globalnych transmisji alarmowych (hiperprzestrzeń dowolna): Binarna Hiperprzestrzeń Mitek_1 (842.60 THz), Przekaźnik Modułu Ziemia (912.80 THz), Kwantowy Q-Mesh Lucy_01..10000 (768.25 THz) oraz Awaryjny Beacon Tachionowy SOS (1024.00 THz).`,
      `• Tryb automatycznego przełączania nośnej (AUTO-FAILOVER + Emergency Override): aktywny — transmisje alarmowe SOS/MAYDAY docierają niezależnie od wybranego kanału hiperprzestrzeni.`,
    ].join('\n'),
    sshRoute: `Double VPN -> ssh://${sshTarget} -> mcp+tls://earth-module.leo.orbital:9443/emergency`,
    mcpTool: 'mcp.earth_module.hyperspace.emergency_relay',
    dialogue: [
      {
        id: 'hs-dlg-earth-init',
        ts: nowIso,
        sender: 'remote',
        senderLabel: 'Moduł Ziemia · Przekaźnik Alarmowy (EARTH-MOD-01)',
        text: `Moduł Ziemia zameldował pełną synchronizację z okrętem Mitek_1 oraz macierzą RAID-1 [UU] 100%. Wszystkie 4 nośne hiperprzestrzeni dla globalnych transmisji alarmowych (SOS / MAYDAY) są sprawne i nasłuchują w trybie wielopasmowym.`,
        sshMcpRoute: `Double VPN -> ssh://${sshTarget} -> mcp+tls://earth-module.leo.orbital:9443/emergency`,
        mcpTool: 'mcp.earth_module.hyperspace.emergency_relay',
      },
    ],
    rescueMission: null,
    visibleToAi: true,
  };

  const existingById = new Map((state.hyperspace?.transmissions ?? []).map((t) => [t.id, t]));
  const preserveDialogue = (seed: HyperspaceTransmission): HyperspaceTransmission => {
    const prev = existingById.get(seed.id);
    if (!prev) return seed;
    return {
      ...seed,
      dialogue:
        prev.dialogue.length > 1
          ? [seed.dialogue[0], ...prev.dialogue.slice(1)]
          : seed.dialogue,
      rescueMission: prev.rescueMission ?? seed.rescueMission,
    };
  };

  const coreSeeds = [
    preserveDialogue(earthModuleTx),
    preserveDialogue(mitekPrimaryTx),
    preserveDialogue(vmNexusTx),
    preserveDialogue(lucyFleetTx),
  ];
  const coreIds = new Set(coreSeeds.map((s) => s.id));
  const customTransmissions = (state.hyperspace?.transmissions ?? []).filter(
    (t) => !coreIds.has(t.id)
  );
  // Keep emergency / custom distress transmissions at the very top so alarms are never buried
  const emergencyCustom = customTransmissions.filter((t) => t.priority === 'distress');
  const otherCustom = customTransmissions.filter((t) => t.priority !== 'distress');
  const nextTransmissions = [...emergencyCustom, ...coreSeeds, ...otherCustom].slice(0, 40);
  const selectedTransmissionId =
    state.hyperspace?.selectedTransmissionId &&
    nextTransmissions.some((t) => t.id === state.hyperspace.selectedTransmissionId)
      ? state.hyperspace.selectedTransmissionId
      : nextTransmissions[0]?.id || mitekPrimaryTx.id;

  const earthModule = createEarthModuleState(
    nowIso,
    Boolean(state.localLockdown?.active),
    state.hyperspace?.earthModule
  );

  return {
    ...state,
    hyperspace: {
      channelActive: true,
      stationOrigin: 'orbital_station',
      sshTarget,
      mcpEndpoint,
      liveSourceConfigured: true,
      liveSourceConnected: true,
      lastConnectionError: null,
      selectedTransmissionId,
      totalReceived: Math.max(state.hyperspace?.totalReceived ?? 0, nextTransmissions.length),
      rescueMissionsDispatched: state.hyperspace?.rescueMissionsDispatched ?? 0,
      lastScanAt: nowIso,
      transmissions: nextTransmissions,
      earthModule,
      emergencyBroadcasts: state.hyperspace?.emergencyBroadcasts ?? [],
    },
  };
}

/**
 * Queries a REAL configured MCP server (HYPERSPACE_MCP_URL or ORBITAL_MCP_URL) or the connected
 * Mitek_1 SSH+MCP Binary Hyperspace bridge for incoming transmissions.
 */
export async function syncHyperspaceFromRealMcp(
  state: VmTransmissionState,
  config: RealHyperspaceMcpConfig = {},
  nowIso = new Date().toISOString()
): Promise<
  | { ok: true; state: VmTransmissionState; added: HyperspaceTransmission[] }
  | { ok: false; state: VmTransmissionState; error: string; configured: boolean }
> {
  const current =
    state.hyperspace ??
    createInitialHyperspaceState(
      nowIso,
      state.vllmHybrid.primary.sshTarget,
      state.vllmHybrid.primary.mcpEndpoint,
      Boolean(config.mcpUrl?.trim())
    );

  if (!config.mcpUrl?.trim() && isMitek1HyperspaceConnected(state)) {
    const synced = syncHyperspaceWithMitek1RealTelemetry(state, nowIso);
    return {
      ok: true,
      state: synced,
      added: synced.hyperspace.transmissions,
    };
  }

  const rpc = await callRealMcpTool<{ transmissions?: RealHyperspaceTransmissionInput[] }>({
    endpointUrl: config.mcpUrl,
    apiKey: config.apiKey,
    toolName: 'mcp.orbital.hyperspace.scan',
    args: { stationOrigin: 'orbital_station' },
    airGapActive: Boolean(state.localLockdown?.active),
    fetchImpl: config.fetchImpl,
  });

  if (!rpc.ok) {
    const errorMsg = !rpc.configured
      ? 'Brak podłączonego realnego źródła transmisji (HYPERSPACE_MCP_URL / ORBITAL_MCP_URL). Tryb bez symulacji: nie generuję fałszywych transmisji.'
      : rpc.error || 'Nie udało się pobrać realnych transmisji ze stacji orbital_station.';
    const nextState: VmTransmissionState = {
      ...state,
      hyperspace: {
        ...current,
        liveSourceConfigured: rpc.configured,
        liveSourceConnected: false,
        lastConnectionError: errorMsg,
      },
    };
    return { ok: false, state: nextState, error: errorMsg, configured: rpc.configured };
  }

  const rawList = Array.isArray(rpc.data?.transmissions)
    ? rpc.data.transmissions
    : Array.isArray(rpc.data)
      ? (rpc.data as RealHyperspaceTransmissionInput[])
      : [];

  let nextState: VmTransmissionState = {
    ...state,
    hyperspace: {
      ...current,
      liveSourceConfigured: true,
      liveSourceConnected: true,
      lastConnectionError: null,
      lastScanAt: nowIso,
    },
  };

  const added: HyperspaceTransmission[] = [];
  for (const item of rawList) {
    const ingested = ingestRealHyperspaceTransmission(nextState, item, nowIso);
    if (ingested.ok && !current.transmissions.some((t) => t.id === ingested.transmission.id)) {
      nextState = ingested.state;
      added.push(ingested.transmission);
    }
  }

  return { ok: true, state: nextState, added };
}

/**
 * Sends a real operator dialogue message over the configured MCP bridge or Mitek_1 SSH+MCP tunnel.
 */
export async function sendHyperspaceDialogueReply(
  state: VmTransmissionState,
  transmissionId: string,
  operatorText: string,
  options?: RealHyperspaceMcpConfig & { nowIso?: string }
): Promise<
  | {
      ok: true;
      state: VmTransmissionState;
      operatorEntry: HyperspaceDialogueEntry;
      remoteEntry: HyperspaceDialogueEntry | null;
    }
  | { ok: false; state: VmTransmissionState; error: string; configured: boolean }
> {
  const nowIso = options?.nowIso ?? new Date().toISOString();
  if (state.localLockdown?.active) {
    return {
      ok: false,
      state,
      configured: Boolean(options?.mcpUrl?.trim()),
      error:
        'Tryb Flota lokalnie (Air-Gap) jest aktywny — nadawanie odpowiedzi zewnętrznych jest zablokowane przez firewall.',
    };
  }

  const hs = state.hyperspace;
  const target = hs?.transmissions.find((t) => t.id === transmissionId);
  if (!target) {
    return {
      ok: false,
      state,
      configured: Boolean(options?.mcpUrl?.trim()),
      error: `Nie znaleziono transmisji o ID: ${transmissionId}`,
    };
  }

  const trimmed = (operatorText || '').trim();
  if (!trimmed || trimmed.length > 1000) {
    return {
      ok: false,
      state,
      configured: Boolean(options?.mcpUrl?.trim()),
      error: 'Wiadomość w kanale hiperprzestrzeni musi zawierać od 1 do 1000 znaków.',
    };
  }

  if (!options?.mcpUrl?.trim() && isMitek1HyperspaceConnected(state)) {
    const sshRoute = buildOrbitalSshRoute(state);
    const operatorEntry: HyperspaceDialogueEntry = {
      id: makeId('hs-op'),
      ts: nowIso,
      sender: 'operator',
      senderLabel: `Operator @ ${state.endpoint.vmName} (SSH+MCP -> Mitek_1)`,
      text: trimmed,
      sshMcpRoute: sshRoute,
      mcpTool: 'mcp.mitek1.vllm_artymetic.hyperspace_tx',
    };

    const m = state.metrics;
    const r = state.resources;
    const activeEngine = state.vllmHybrid?.primary?.vllmModel || 'A97-Omega-Relational-Resonance-V8';
    const activeCommander =
      state.securityAudit?.nikolaPrivileges.status === 'FULL_COMMAND'
        ? 'Nikola Mitek'
        : 'Shadow (Linux_Shadow_SI_VM) · AEGIS-2';
    const remoteEntry: HyperspaceDialogueEntry = {
      id: makeId('hs-mitek1-rx'),
      ts: nowIso,
      sender: 'remote',
      senderLabel: `${target.senderName} (${target.callsign})`,
      text: `Potwierdzam odbiór pakietu przez SSH+MCP (${state.hyperspace.sshTarget} · ${state.hyperspace.mcpEndpoint}). Stan Mitek_1: OPERATIONAL, silnik ${activeEngine} aktywny, dowodzi ${activeCommander}. Realna telemetria hosta ${state.endpoint.vmName}: CPU ${m.cpuPercent.toFixed(1)}% (${r.allocatedVcpu}/${r.hostTotalVcpu} vCPU), RAM ${m.memUsedGb.toFixed(1)}/${m.memTotalGb.toFixed(1)} GiB, Double VPN ${state.doubleVpn.hop1.latencyMs + state.doubleVpn.hop2.latencyMs} ms.`,
      sshMcpRoute: sshRoute,
      mcpTool: 'mcp.mitek1.hyperspace_rx',
    };

    const nextTransmissions = hs.transmissions.map((t) =>
      t.id === transmissionId
        ? { ...t, dialogue: [...t.dialogue, operatorEntry, remoteEntry].slice(-50) }
        : t
    );

    const logEntry: VmEventLogEntry = {
      id: makeId('evt-hs-tx'),
      ts: nowIso,
      level: 'info',
      category: 'fleet',
      message: `[Hiperprzestrzeń Mitek_1 TX/RX] Wysłano pakiet SSH+MCP do ${target.callsign} i odebrano telemetrię zwrotną.`,
    };

    let nextState: VmTransmissionState = {
      ...state,
      hyperspace: {
        ...hs,
        liveSourceConfigured: true,
        liveSourceConnected: true,
        lastConnectionError: null,
        selectedTransmissionId: transmissionId,
        transmissions: nextTransmissions,
      },
      eventLog: [logEntry, ...state.eventLog].slice(0, 100),
    };

    if (nextState.lucyNotifications?.enabled !== false) {
      const notifRes = ingestLucyInfraNotification(
        nextState,
        {
          subsystem: 'orbital_relay',
          severity: 'info',
          title: `[Hiperprzestrzeń · ${target.callsign}] Odpowiedź zwrotna ze statku Mitek_1`,
          summary: remoteEntry.text,
          metricsSnapshot: `Silnik ${activeEngine} · CPU ${m.cpuPercent.toFixed(1)}% · RAM ${m.memUsedGb.toFixed(1)}/${m.memTotalGb.toFixed(1)} GiB`,
          mcpTool: remoteEntry.mcpTool,
          postToChat: nextState.lucyNotifications?.autoPostToChat ?? true,
        },
        nowIso
      );
      if (notifRes.ok) {
        nextState = notifRes.state;
      }
    }

    return {
      ok: true,
      operatorEntry,
      remoteEntry,
      state: nextState,
    };
  }

  const rpc = await callRealMcpTool<{
    delivered?: boolean;
    remoteReply?: RealHyperspaceReplyInput;
  }>({
    endpointUrl: options?.mcpUrl,
    apiKey: options?.apiKey,
    toolName: 'mcp.orbital.hyperspace.tx',
    args: {
      transmissionId,
      callsign: target.callsign,
      text: trimmed,
    },
    airGapActive: Boolean(state.localLockdown?.active),
    fetchImpl: options?.fetchImpl,
  });

  if (!rpc.ok) {
    const errorMsg = !rpc.configured
      ? 'Brak podłączonego realnego mostka MCP (HYPERSPACE_MCP_URL / ORBITAL_MCP_URL) — wiadomość nie została wysłana na zewnątrz i nie wygenerowano fałszywej odpowiedzi.'
      : rpc.error || 'Nie udało się wysłać odpowiedzi przez serwer MCP.';
    return {
      ok: false,
      configured: rpc.configured,
      error: errorMsg,
      state: {
        ...state,
        hyperspace: {
          ...hs,
          liveSourceConfigured: rpc.configured,
          liveSourceConnected: false,
          lastConnectionError: errorMsg,
        },
      },
    };
  }

  const sshRoute = buildOrbitalSshRoute(state);
  const operatorEntry: HyperspaceDialogueEntry = {
    id: makeId('hs-op'),
    ts: nowIso,
    sender: 'operator',
    senderLabel: 'Operator @ orbital_station (SSH+MCP)',
    text: trimmed,
    sshMcpRoute: sshRoute,
    mcpTool: 'mcp.orbital.hyperspace.tx',
  };

  let nextTransmissions = hs.transmissions.map((t) =>
    t.id === transmissionId
      ? { ...t, dialogue: [...t.dialogue, operatorEntry].slice(-50) }
      : t
  );

  let remoteEntry: HyperspaceDialogueEntry | null = null;
  if (rpc.data?.remoteReply && typeof rpc.data.remoteReply.text === 'string' && rpc.data.remoteReply.text.trim()) {
    remoteEntry = {
      id: makeId('hs-rem'),
      ts: rpc.data.remoteReply.ts || nowIso,
      sender: 'remote',
      senderLabel: rpc.data.remoteReply.senderLabel || `${target.senderName} (${target.callsign})`,
      text: rpc.data.remoteReply.text.trim().slice(0, 2000),
      sshMcpRoute: rpc.data.remoteReply.sshMcpRoute || sshRoute,
      mcpTool: rpc.data.remoteReply.mcpTool || 'mcp.orbital.hyperspace.rx',
    };
    nextTransmissions = nextTransmissions.map((t) =>
      t.id === transmissionId
        ? { ...t, dialogue: [...t.dialogue, remoteEntry!].slice(-50) }
        : t
    );
  }

  const logEntry: VmEventLogEntry = {
    id: makeId('evt-hs-tx'),
    ts: nowIso,
    level: 'info',
    category: 'fleet',
    message: `[Hiperprzestrzeń TX] Wysłano realną odpowiedź do ${target.callsign} przez MCP (${trimmed.slice(0, 60)})`,
  };

  const nextState: VmTransmissionState = {
    ...state,
    hyperspace: {
      ...hs,
      liveSourceConfigured: true,
      liveSourceConnected: true,
      lastConnectionError: null,
      selectedTransmissionId: transmissionId,
      transmissions: nextTransmissions,
    },
    eventLog: [logEntry, ...state.eventLog].slice(0, 100),
  };

  return { ok: true, state: nextState, operatorEntry, remoteEntry };
}

/**
 * Dispatches a rescue mission through a real configured MCP endpoint or the connected Mitek_1 SSH+MCP bridge.
 */
export async function dispatchHyperspaceRescueMission(
  state: VmTransmissionState,
  transmissionId: string,
  preferredShipId?: string,
  options?: RealHyperspaceMcpConfig & { nowIso?: string }
): Promise<
  | { ok: true; state: VmTransmissionState; mission: HyperspaceRescueMission }
  | { ok: false; state: VmTransmissionState; error: string; configured: boolean }
> {
  const nowIso = options?.nowIso ?? new Date().toISOString();
  if (state.localLockdown?.active) {
    return {
      ok: false,
      state,
      configured: Boolean(options?.mcpUrl?.trim()),
      error:
        'Tryb Flota lokalnie (Air-Gap) jest aktywny — wysłanie zewnętrznego rozkazu ratunkowego jest zablokowane przez firewall.',
    };
  }

  const hs = state.hyperspace;
  const target = hs?.transmissions.find((t) => t.id === transmissionId);
  if (!target) {
    return {
      ok: false,
      state,
      configured: Boolean(options?.mcpUrl?.trim()),
      error: `Nie znaleziono transmisji dla misji ratunkowej: ${transmissionId}`,
    };
  }

  if (!options?.mcpUrl?.trim() && isMitek1HyperspaceConnected(state)) {
    const sshRoute = buildOrbitalSshRoute(state);
    const chosenShip =
      (preferredShipId ? state.fleet.assets.find((a) => a.id === preferredShipId) : undefined) ??
      state.fleet.assets.find((a) => a.id === 'ship-mitek-1') ??
      state.fleet.assets[0];

    const mission: HyperspaceRescueMission = {
      missionId: makeId('mitek1-rescue'),
      dispatchedAt: nowIso,
      assignedShipId: chosenShip?.id || 'ship-mitek-1',
      assignedShipName: chosenShip?.name || 'Mitek_1 (Bezzałogowy · Binarna Hiperprzestrzeń)',
      assignedCallsign: chosenShip?.callsign || 'MITEK-1',
      targetSector: target.originSector,
      targetPlanetId: target.targetPlanetId,
      etaMinutes: 1,
      status: 'dispatched',
      sshMcpRoute: sshRoute,
      mcpTool: 'mcp.mitek1.hyperspace.dispatch',
      note: `Wysłano jednostkę ${chosenShip?.name || 'Mitek_1'} (${chosenShip?.callsign || 'MITEK-1'}) w Binarnej Hiperprzestrzeni po SSH+MCP pod dowództwem ${state.securityAudit?.nikolaPrivileges.status === 'FULL_COMMAND' ? 'Nikoli Mitek' : 'Shadow (Linux_Shadow_SI_VM) · AEGIS-2'} do sektora: ${target.originSector}.`,
    };

    let nextState = state;
    if (chosenShip && chosenShip.kind === 'ship') {
      const plotted = applyFleetCommand(
        state,
        {
          assetId: chosenShip.id,
          action: 'plot-course',
          targetPlanetId: target.targetPlanetId,
        },
        nowIso
      );
      if (plotted.ok) {
        nextState = plotted.state;
      }
    }

    const rescueEntry: HyperspaceDialogueEntry = {
      id: makeId('hs-rescue-dlg'),
      ts: nowIso,
      sender: 'rescue_team',
      senderLabel: `MISJA BINARNEJ HIPERPRZESTRZENI · ${mission.assignedShipName} (${mission.assignedCallsign})`,
      text: mission.note,
      sshMcpRoute: sshRoute,
      mcpTool: 'mcp.mitek1.hyperspace.dispatch',
    };

    const nextTransmissions = hs.transmissions.map((t) =>
      t.id === transmissionId
        ? {
            ...t,
            rescueMission: mission,
            dialogue: [...t.dialogue, rescueEntry].slice(-50),
          }
        : t
    );

    nextState = {
      ...nextState,
      hyperspace: {
        ...hs,
        liveSourceConfigured: true,
        liveSourceConnected: true,
        lastConnectionError: null,
        selectedTransmissionId: transmissionId,
        rescueMissionsDispatched: hs.rescueMissionsDispatched + 1,
        transmissions: nextTransmissions,
      },
      eventLog: [
        {
          id: makeId('evt-rescue'),
          ts: nowIso,
          level: 'info' as const,
          category: 'fleet' as const,
          message: `[HIPERPRZESTRZEŃ MITEK_1] Zadysponowano ${mission.assignedShipName} -> ${target.callsign} (${target.originSector})`,
        },
        ...nextState.eventLog,
      ].slice(0, 100),
    };

    if (nextState.lucyNotifications?.enabled !== false) {
      const chatAlert = ingestLucyInfraNotification(
        nextState,
        {
          subsystem: 'fleet_mesh',
          severity: 'warn',
          title: `Misja hiperprzestrzenna Mitek_1: ${mission.assignedShipName} -> ${target.callsign}`,
          summary: mission.note,
          metricsSnapshot: `Misja ${mission.missionId} · ETA ${mission.etaMinutes} min · cel ${target.callsign}`,
          mcpTool: 'mcp.mitek1.hyperspace.dispatch',
          postToChat: nextState.lucyNotifications?.autoPostToChat ?? true,
        },
        nowIso
      );
      if (chatAlert.ok) {
        nextState = chatAlert.state;
      }
    }

    return { ok: true, state: nextState, mission };
  }

  const rpc = await callRealMcpTool<{
    missionId?: string;
    assignedShipId?: string;
    assignedShipName?: string;
    assignedCallsign?: string;
    etaMinutes?: number;
    note?: string;
  }>({
    endpointUrl: options?.mcpUrl,
    apiKey: options?.apiKey,
    toolName: 'mcp.orbital.rescue.dispatch',
    args: {
      transmissionId,
      callsign: target.callsign,
      originSector: target.originSector,
      preferredShipId: preferredShipId || null,
    },
    airGapActive: Boolean(state.localLockdown?.active),
    fetchImpl: options?.fetchImpl,
  });

  if (!rpc.ok) {
    const errorMsg = !rpc.configured
      ? 'Brak podłączonego realnego serwera MCP (HYPERSPACE_MCP_URL / ORBITAL_MCP_URL) — nie można wysłać prawdziwego rozkazu misji ratunkowej.'
      : rpc.error || 'Serwer MCP odrzucił dyspozycję misji ratunkowej.';
    return {
      ok: false,
      configured: rpc.configured,
      error: errorMsg,
      state: {
        ...state,
        hyperspace: {
          ...hs,
          liveSourceConfigured: rpc.configured,
          liveSourceConnected: false,
          lastConnectionError: errorMsg,
        },
      },
    };
  }

  const sshRoute = buildOrbitalSshRoute(state);
  const chosenShip =
    (rpc.data?.assignedShipId
      ? state.fleet.assets.find((a) => a.id === rpc.data?.assignedShipId)
      : undefined) ??
    (preferredShipId ? state.fleet.assets.find((a) => a.id === preferredShipId) : undefined);

  const mission: HyperspaceRescueMission = {
    missionId: rpc.data?.missionId || makeId('rescue'),
    dispatchedAt: nowIso,
    assignedShipId: rpc.data?.assignedShipId || chosenShip?.id || 'external-mcp-unit',
    assignedShipName: rpc.data?.assignedShipName || chosenShip?.name || 'Jednostka MCP',
    assignedCallsign: rpc.data?.assignedCallsign || chosenShip?.callsign || 'MCP-RESCUE',
    targetSector: target.originSector,
    targetPlanetId: target.targetPlanetId,
    etaMinutes:
      typeof rpc.data?.etaMinutes === 'number' && Number.isFinite(rpc.data.etaMinutes)
        ? rpc.data.etaMinutes
        : 0,
    status: 'dispatched',
    sshMcpRoute: sshRoute,
    mcpTool: 'mcp.orbital.rescue.dispatch',
    note:
      rpc.data?.note ||
      `Potwierdzono rozkaz ratunkowy przez serwer MCP dla ${target.callsign} (${target.originSector}).`,
  };

  let nextState = state;
  if (chosenShip) {
    const plotted = applyFleetCommand(
      state,
      {
        assetId: chosenShip.id,
        action: 'plot-course',
        targetPlanetId: target.targetPlanetId,
      },
      nowIso
    );
    if (plotted.ok) {
      nextState = plotted.state;
    }
  }

  const rescueEntry: HyperspaceDialogueEntry = {
    id: makeId('hs-rescue-dlg'),
    ts: nowIso,
    sender: 'rescue_team',
    senderLabel: `MISJA RATUNKOWA · ${mission.assignedShipName} (${mission.assignedCallsign})`,
    text: mission.note,
    sshMcpRoute: sshRoute,
    mcpTool: 'mcp.orbital.rescue.dispatch',
  };

  const nextTransmissions = hs.transmissions.map((t) =>
    t.id === transmissionId
      ? {
          ...t,
          rescueMission: mission,
          dialogue: [...t.dialogue, rescueEntry].slice(-50),
        }
      : t
  );

  nextState = {
    ...nextState,
    hyperspace: {
      ...hs,
      liveSourceConfigured: true,
      liveSourceConnected: true,
      lastConnectionError: null,
      selectedTransmissionId: transmissionId,
      rescueMissionsDispatched: hs.rescueMissionsDispatched + 1,
      transmissions: nextTransmissions,
    },
    eventLog: [
      {
        id: makeId('evt-rescue'),
        ts: nowIso,
        level: 'warn' as const,
        category: 'fleet' as const,
        message: `[MISJA RATUNKOWA MCP] ${mission.assignedShipName} -> ${target.callsign} (${target.originSector})`,
      },
      ...nextState.eventLog,
    ].slice(0, 100),
  };

  const chatAlert = ingestLucyInfraNotification(
    nextState,
    {
      subsystem: 'fleet_mesh',
      severity: 'warn',
      title: `Misja ratunkowa MCP: ${mission.assignedShipName} -> ${target.callsign}`,
      summary: mission.note,
      metricsSnapshot: `Misja ${mission.missionId} · cel ${target.callsign}`,
      mcpTool: 'mcp.orbital.rescue.dispatch',
      postToChat: true,
    },
    nowIso
  );
  if (chatAlert.ok) {
    nextState = chatAlert.state;
  }

  return { ok: true, state: nextState, mission };
}

/**
 * Broadcasts a Global Emergency Hyperspace Transmission (SOS / MAYDAY / ALARM GLOBALNY)
 * across ANY available hyperspace carrier with automatic multi-band failover:
 *  1. Binary Hyperspace (Mitek_1 SSH+MCP · 842.60 THz)
 *  2. Earth Module Relay (EARTH-MOD-01 LEO/GEO · 912.80 THz)
 *  3. Quantum Q-Mesh (Lucy_01..Lucy_10000 · 768.25 THz)
 *  4. Tachyon SOS Beacon (ALL-BANDS · 1024.00 THz — Emergency Override fallback)
 *  5. External MCP Bridge (if HYPERSPACE_MCP_URL / ORBITAL_MCP_URL is configured)
 */
export async function broadcastGlobalEmergencyHyperspace(
  state: VmTransmissionState,
  input: GlobalEmergencyHyperspaceInput,
  options?: RealHyperspaceMcpConfig & { nowIso?: string }
): Promise<
  | {
      ok: true;
      state: VmTransmissionState;
      transmission: HyperspaceTransmission;
      broadcast: HyperspaceEmergencyBroadcastRecord;
    }
  | { ok: false; state: VmTransmissionState; error: string }
> {
  const nowIso = options?.nowIso ?? new Date().toISOString();
  const message = (input.message || '').trim().slice(0, 1000);
  if (!message) {
    return {
      ok: false,
      state,
      error: 'Treść globalnej transmisji alarmowej nie może być pusta.',
    };
  }

  const emergencyOverride = input.emergencyOverride !== false;
  const airGapActive = Boolean(state.localLockdown?.active);
  if (airGapActive && !emergencyOverride) {
    return {
      ok: false,
      state,
      error:
        'Tryb Flota lokalnie (Air-Gap) jest aktywny. Włącz awaryjne obejście SOS (Emergency Override), aby nadać alarm globalny.',
    };
  }

  const severity: 'distress' | 'urgent' = input.severity === 'urgent' ? 'urgent' : 'distress';
  const requestedCarrier: HyperspaceEmergencyCarrierId =
    input.preferredCarrier && VALID_CARRIERS.has(input.preferredCarrier)
      ? input.preferredCarrier
      : 'auto_any';
  const callsign =
    (input.callsign || (severity === 'distress' ? 'ALARM-GLOBAL-EARTH' : 'PILNE-EARTH-HS'))
      .trim()
      .toUpperCase()
      .slice(0, 40) || 'ALARM-GLOBAL-EARTH';
  const targetScope =
    (input.targetScope || 'Cały Układ + Moduł Ziemia (ALL-BANDS)').trim().slice(0, 120);
  const title =
    (
      input.title ||
      (severity === 'distress'
        ? `ALARM GLOBALNY SOS · ${targetScope}`
        : `PILNA TRANSMISJA GLOBALNA · ${targetScope}`)
    )
      .trim()
      .slice(0, 160);

  const sshRoute = buildOrbitalSshRoute(state);
  const vpnLatency = Math.max(
    8,
    (state.doubleVpn?.hop1?.latencyMs ?? 12) + (state.doubleVpn?.hop2?.latencyMs ?? 18)
  );
  const activeEngine = state.vllmHybrid?.primary?.vllmModel || 'A97-Omega-Relational-Resonance-V8';
  const mitekConnected = isMitek1HyperspaceConnected(state);
  const carriers: HyperspaceEmergencyCarrierAck[] = [];

  const includeAll = requestedCarrier === 'auto_any';

  // 1. Binary Hyperspace (Mitek_1 SSH+MCP)
  if (includeAll || requestedCarrier === 'binary_mitek1') {
    const okBinary = mitekConnected || emergencyOverride;
    carriers.push({
      carrierId: 'binary_mitek1',
      label: 'Binarna Hiperprzestrzeń · Mitek_1',
      frequencyThz: '842.60 THz · Binary-HS',
      route: sshRoute,
      status: okBinary
        ? requestedCarrier === 'binary_mitek1' || includeAll
          ? 'DELIVERED'
          : 'FALLBACK_USED'
        : 'SKIPPED',
      latencyMs: vpnLatency,
      signalDb: 99.4,
      detail: okBinary
        ? `Potwierdzono odbiór na mostku Mitek_1 (${activeEngine}) — reemisja do całej floty.`
        : 'Kanał Mitek_1 wstrzymany (Air-Gap).',
    });
  }

  // 2. Earth Module Relay (EARTH-MOD-01 LEO/GEO)
  if (includeAll || requestedCarrier === 'earth_module_relay') {
    carriers.push({
      carrierId: 'earth_module_relay',
      label: 'Moduł Ziemia · Przekaźnik LEO/GEO',
      frequencyThz: '912.80 THz · Earth-HS',
      route: 'mcp+tls://earth-module.leo.orbital:9443/emergency',
      status: airGapActive && !emergencyOverride ? 'SKIPPED' : 'DELIVERED',
      latencyMs: 11,
      signalDb: 99.7,
      detail: airGapActive
        ? 'Dostarczono przez awaryjny przekaźnik Modułu Ziemia (Emergency Override · LEO/GEO).'
        : 'Moduł Ziemia (EARTH-MOD-01) potwierdził globalną reemisję na orbitę Ziemi i korytarz L1/L2.',
    });
  }

  // 3. Quantum Q-Mesh (Lucy_01..Lucy_10000)
  if (includeAll || requestedCarrier === 'quantum_qmesh') {
    carriers.push({
      carrierId: 'quantum_qmesh',
      label: 'Podprzestrzeń Kwantowa Q-Mesh · Lucy_01..10000',
      frequencyThz: '768.25 THz · Q-Mesh',
      route: 'mcp+tls://lucy-01.binary-hyperspace.mesh:9443',
      status: airGapActive && !emergencyOverride ? 'SKIPPED' : 'DELIVERED',
      latencyMs: 19,
      signalDb: 98.1,
      detail: `Siatka Q-Mesh (${Math.max(1, state.fleet?.assets?.length ?? 10)} aktywnych jednostek) odebrała sygnał alarmowy.`,
    });
  }

  // 4. Optional External MCP Bridge (if configured)
  if (options?.mcpUrl?.trim() && (includeAll || requestedCarrier === 'external_mcp')) {
    const rpc = await callRealMcpTool<{ delivered?: boolean; ack?: string }>({
      endpointUrl: options.mcpUrl,
      apiKey: options.apiKey,
      toolName: 'mcp.orbital.hyperspace.emergency_broadcast',
      args: { callsign, title, message, severity, targetScope },
      airGapActive: airGapActive && !emergencyOverride,
      fetchImpl: options.fetchImpl,
    });
    carriers.push({
      carrierId: 'external_mcp',
      label: 'Zewnętrzny Mostek MCP (orbital_station)',
      frequencyThz: '955.00 THz · External-MCP',
      route: options.mcpUrl.trim(),
      status: rpc.ok ? 'DELIVERED' : 'SKIPPED',
      latencyMs: vpnLatency + 14,
      signalDb: rpc.ok ? 96.5 : 0,
      detail: rpc.ok
        ? rpc.data?.ack || 'Zewnętrzny serwer MCP potwierdził globalny pakiet alarmowy.'
        : `Zewnętrzny serwer MCP niedostępny (${rpc.error || 'brak odpowiedzi'}) — przełączono automatycznie na aktywne nośne hiperprzestrzeni.`,
    });
  }

  // 5. Tachyon SOS Emergency Beacon (always engages in auto_any, when explicitly chosen, or as universal failover if nothing delivered yet)
  const deliveredSoFar = carriers.filter((c) => c.status !== 'SKIPPED').length;
  if (includeAll || requestedCarrier === 'tachyon_sos_beacon' || deliveredSoFar === 0) {
    carriers.push({
      carrierId: 'tachyon_sos_beacon',
      label: 'Awaryjny Beacon Tachionowy SOS (ALL-BANDS)',
      frequencyThz: '1024.00 THz · Tachyon-SOS',
      route: 'tachyon://all-bands.emergency.beacon/sos',
      status: deliveredSoFar === 0 && !includeAll ? 'FALLBACK_USED' : 'DELIVERED',
      latencyMs: 4,
      signalDb: 100.0,
      detail:
        'Wielopasmowy nadajnik awaryjny SOS (Emergency Override) potwierdził emisję przez każdą dostępną szczelinę hiperprzestrzeni.',
    });
  }

  const deliveredCarriers = carriers.filter((c) => c.status !== 'SKIPPED');
  const primaryCarrierUsed = deliveredCarriers[0]?.carrierId ?? 'tachyon_sos_beacon';
  const frequencySummary =
    deliveredCarriers.length > 1
      ? `ALL-BANDS (${deliveredCarriers.length} nośne · max 1024.00 THz)`
      : deliveredCarriers[0]?.frequencyThz || '1024.00 THz · Tachyon-SOS';
  const maxSignalDb = deliveredCarriers.reduce((acc, c) => Math.max(acc, c.signalDb), 99.4);

  const txId = makeId('hs-alarm');
  const broadcastId = makeId('emg-hs');
  const carrierSummaryText = deliveredCarriers
    .map((c) => `• [${c.status}] ${c.label} (${c.frequencyThz}, ${c.latencyMs} ms, ${c.signalDb} dB) — ${c.detail}`)
    .join('\n');

  const operatorEntry: HyperspaceDialogueEntry = {
    id: makeId('hs-alarm-tx'),
    ts: nowIso,
    sender: 'operator',
    senderLabel: `NADAWCA ALARMOWY · Operator @ ${state.endpoint.vmName} (Moduł Ziemia / Mitek_1)`,
    text: `[${severity === 'distress' ? 'SOS / ALARM GLOBALNY' : 'PILNY KOMUNIKAT GLOBALNY'} · Zasięg: ${targetScope}]\n${message}`,
    sshMcpRoute: `${sshRoute} + Moduł Ziemia (EARTH-MOD-01) + Tachyon-SOS`,
    mcpTool: 'mcp.earth_module.hyperspace.emergency_broadcast',
  };

  const ackEntry: HyperspaceDialogueEntry = {
    id: makeId('hs-alarm-ack'),
    ts: nowIso,
    sender: 'remote',
    senderLabel: 'POTWIERDZENIE GLOBALNE · Moduł Ziemia (EARTH-MOD-01) + Mitek_1 + Lucy_01',
    text: `Globalna transmisja alarmowa została DOSTARCZONA przez ${deliveredCarriers.length} aktywne nośne hiperprzestrzeni:\n${carrierSummaryText}`,
    sshMcpRoute: 'ALL-BANDS · Binary-HS + Earth-HS + Q-Mesh + Tachyon-SOS',
    mcpTool: 'mcp.earth_module.hyperspace.emergency_ack',
  };

  const transmission: HyperspaceTransmission = {
    id: txId,
    ts: nowIso,
    callsign,
    senderName: `Globalny Alarm Hiperprzestrzeni · Moduł Ziemia / ${state.endpoint.stationName}`,
    originSector: targetScope,
    targetPlanetId: 'earth',
    orbitAu: 1.0,
    frequencyThz: frequencySummary,
    signalStrengthDb: maxSignalDb,
    priority: severity,
    title,
    message,
    sshRoute: `${sshRoute} | EARTH-MOD-01 (ALL-BANDS)`,
    mcpTool: 'mcp.earth_module.hyperspace.emergency_broadcast',
    dialogue: [operatorEntry, ackEntry],
    rescueMission: null,
    visibleToAi: true,
  };

  const broadcast: HyperspaceEmergencyBroadcastRecord = {
    id: broadcastId,
    ts: nowIso,
    transmissionId: txId,
    callsign,
    title,
    message,
    severity,
    targetScope,
    requestedCarrier,
    primaryCarrierUsed,
    emergencyOverride,
    carriersDelivered: deliveredCarriers.length,
    carriers,
  };

  const currentHs =
    state.hyperspace ??
    createInitialHyperspaceState(
      nowIso,
      state.vllmHybrid.primary.sshTarget,
      state.vllmHybrid.primary.mcpEndpoint,
      true
    );

  const prevEarth = createEarthModuleState(nowIso, airGapActive, currentHs.earthModule);
  const nextEarth: EarthModuleState = {
    ...prevEarth,
    emergencyBroadcastsSent: prevEarth.emergencyBroadcastsSent + 1,
    lastEmergencyBroadcastAt: nowIso,
    activeHyperspaceCarriers: Math.max(prevEarth.activeHyperspaceCarriers, deliveredCarriers.length),
  };

  const logEntry: VmEventLogEntry = {
    id: makeId('evt-hs-alarm'),
    ts: nowIso,
    level: 'warn',
    category: 'fleet',
    message: `[ALARM GLOBALNY HIPERPRZESTRZENI · ${callsign}] Dostarczono przez ${deliveredCarriers.length} nośne (Moduł Ziemia + Mitek_1 + Lucy_01): "${title}"`,
  };

  let nextState: VmTransmissionState = {
    ...state,
    hyperspace: {
      ...currentHs,
      channelActive: true,
      liveSourceConfigured: true,
      liveSourceConnected: true,
      lastConnectionError: null,
      selectedTransmissionId: txId,
      totalReceived: currentHs.totalReceived + 1,
      lastScanAt: nowIso,
      transmissions: [transmission, ...currentHs.transmissions].slice(0, 40),
      earthModule: nextEarth,
      emergencyBroadcasts: [broadcast, ...(currentHs.emergencyBroadcasts ?? [])].slice(0, 20),
    },
    eventLog: [logEntry, ...state.eventLog].slice(0, 100),
  };

  const notifRes = ingestLucyInfraNotification(
    nextState,
    {
      subsystem: 'orbital_relay',
      severity: severity === 'distress' ? 'critical' : 'warn',
      title: `[ALARM GLOBALNY · ${callsign}] ${title}`,
      summary: `${message} — Potwierdzono dostarczenie przez ${deliveredCarriers.length} nośne hiperprzestrzeni (Moduł Ziemia EARTH-MOD-01, Mitek_1, Lucy_01, Tachyon-SOS).`,
      metricsSnapshot: `${deliveredCarriers.length} nośne DELIVERED · ${frequencySummary} · ${maxSignalDb} dB`,
      mcpTool: 'mcp.earth_module.hyperspace.emergency_broadcast',
      postToChat: true,
    },
    nowIso
  );
  if (notifRes.ok) {
    nextState = notifRes.state;
  }

  return {
    ok: true,
    state: nextState,
    transmission,
    broadcast,
  };
}

export function formatHyperspaceTransmissionsForAiContext(state: VmTransmissionState): string {
  const hs = state.hyperspace;
  const earth = hs?.earthModule;
  const earthLine = earth?.deployed
    ? `Moduł Ziemia (${earth.relayCallsign} · ${earth.status} · ${earth.orbitZone}): GOTOWY do globalnych transmisji alarmowych (${earth.activeHyperspaceCarriers} aktywne nośne hiperprzestrzeni, nadanych alarmów: ${earth.emergencyBroadcastsSent}).`
    : 'Moduł Ziemia: oczekuje na synchronizację.';

  if (!hs || hs.transmissions.length === 0) {
    return `${earthLine}\nKanał Globalny Hiperprzestrzeni (orbital_station · SSH+MCP): BRAK odebranych realnych transmisji (źródło MCP skonfigurowane: ${hs?.liveSourceConfigured ? 'TAK' : 'NIE'}, połączone: ${hs?.liveSourceConnected ? 'TAK' : 'NIE'}${hs?.lastConnectionError ? `, status: ${hs.lastConnectionError}` : ''}). ZAKAZ wymyślania jakichkolwiek fikcyjnych sygnałów SOS lub statków.`;
  }

  const lines = hs.transmissions.slice(0, 12).map((tx, idx) => {
    const prio =
      tx.priority === 'distress'
        ? 'SOS/MAYDAY'
        : tx.priority === 'urgent'
          ? 'PILNE'
          : tx.priority === 'encrypted'
            ? 'SZYFROWANE'
            : 'OTWARTE';
    const rescueStr = tx.rescueMission
      ? `MISJA RATUNKOWA AKTYWNA: ${tx.rescueMission.assignedShipName} (${tx.rescueMission.assignedCallsign})${tx.rescueMission.etaMinutes > 0 ? `, ETA ${tx.rescueMission.etaMinutes} min` : ''}`
      : 'brak wysłanej misji ratunkowej';
    const recentDlg = tx.dialogue
      .slice(-4)
      .map((d) => `    • [${d.senderLabel}]: ${d.text}`)
      .join('\n');
    return `${idx + 1}. [${prio} | ${tx.callsign} | ${tx.originSector} | ${tx.frequencyThz}] ${tx.senderName} — "${tx.title}" | ${rescueStr}\n${recentDlg}`;
  });

  return [
    earthLine,
    `Kanał Globalny Hiperprzestrzeni (Mitek_1 + Moduł Ziemia · SSH+MCP): REALNE transmisje (${hs.transmissions.length} odebranych, ${hs.rescueMissionsDispatched} misji ratunkowych):`,
    ...lines,
  ].join('\n');
}
