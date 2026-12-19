import type {
  ConnectedOperator,
  ConsoleStreamKind,
  KernelRootState,
  KeyInputEvent,
  LiveFramePacket,
  LogCategory,
  LogLevel,
  PointerInputEvent,
  QualitySpec,
  StreamQualityProfile,
  TelemetrySample,
  TransmissionEndpointConfig,
  VmConsoleEntry,
  VmDesktopWindow,
  VmEventLogEntry,
  VmPowerAction,
  VmSnapshot,
  VmTransmissionState,
} from '../types/transmission';
import { createInitialDoubleVpnPolicy } from './doubleVpnGuard';
import { advanceFleetOrbits, createInitialFleetState } from './fleetSolarMap';
import {
  createInitialGithubSyncState,
  createInitialRaidMirrorState,
} from './githubRaidMirror';
import { createInitialHyperspaceState } from './hyperspaceChannel';
import { createInitialLocalKnowledgeVaultState } from './localKnowledgeVault';
import { createInitialLocalLockdownState } from './localFleetLockdown';
import { createInitialLinuxVmChatUserState } from './linuxVmRhythmChat';
import { createInitialLucyNotificationsState } from './lucyInfraNotifications';
import { createInitialMashaCodeMatrixState } from './mashaNumericalAiSystem';
import {
  createInitialUniversalRhythmicsState,
  syncUniversalRhythmicsWithSystem,
} from './universalRhythmicsEngine';
import {
  createInitialMatrixTranspositionState,
  syncMatrixTranspositionWithSystem,
} from './matrixTranspositionSystem';
import {
  createInitialHamachiSphericalMeshState,
  evaluateHamachiSphericalMesh,
  syncHamachiMeshIntoVmState,
} from './hamachiSphericalMeshNeural';
import {
  SHADOW_KERNEL_ARCHITECTURE,
  SHADOW_KERNEL_CAPABILITIES,
  SHADOW_KERNEL_CODENAME,
  SHADOW_KERNEL_EXECUTION_ENGINE,
  SHADOW_KERNEL_VERSION,
  createShadowKernelOmegaModules,
  formatShadowKernelRelease,
} from './shadowKernelMetadata';
import {
  applyLinuxVmAutonomyAndMitek1Admin,
  createInitialLinuxVmAutonomyState,
  manageMitek1Subsystem,
  runLinuxVmAutonomousCycle,
} from './linuxVmAutonomyGovernance';
import { createInitialStateMatrixSigmaState } from './stateMatrixSigmaEngine';
import { createInitialStructuralInfinity8dState } from './structuralInfinity8dAi';
import { createInitialMitekAsaEvolutionState } from './mitekAsaEvolutionEngine';
import { createInitialMateusz1SystemState } from './mateusz1DatabaseHealingEvolution';
import { createInitialMitek1NonPositionalState } from './mitek1NonPositionalSystem';
import { createInitialMitek1AbarkusState } from './mitek1AbarkusSystem';
import {
  BEST_GPU_CPU_UNCENSORED_MODEL,
  createInitialLocalVllmServerState,
  recalculateGpuCpuLayerSplit,
} from './localVllmServer';
import {
  createInitialResourceAllocation,
  evaluateDynamicAllocation,
} from './resourceAllocator';
import {
  CURRENT_SCHEMA_VERSION,
  CURRENT_SYSTEM_VERSION,
  createDefaultSovereignLink,
} from './systemMigration';
import type { RealHostTelemetrySnapshot } from './realHostTelemetry';

export const QUALITY_PROFILES: Record<StreamQualityProfile, QualitySpec> = {
  '720p30': {
    id: '720p30',
    label: '1280×720 · 30 FPS (30Hz)',
    width: 1280,
    height: 720,
    targetFps: 30,
    refreshRateHz: 30,
    baseBitrateMbps: 4.2,
  },
  '1080p30': {
    id: '1080p30',
    label: '1920×1080 · 30 FPS (30Hz)',
    width: 1920,
    height: 1080,
    targetFps: 30,
    refreshRateHz: 30,
    baseBitrateMbps: 8.6,
  },
  '1080p60': {
    id: '1080p60',
    label: '1920×1080 · 60 FPS (60Hz)',
    width: 1920,
    height: 1080,
    targetFps: 60,
    refreshRateHz: 60,
    baseBitrateMbps: 14.4,
  },
  '1080p120': {
    id: '1080p120',
    label: '1920×1080 · 120 FPS (120Hz)',
    width: 1920,
    height: 1080,
    targetFps: 120,
    refreshRateHz: 120,
    baseBitrateMbps: 24.8,
  },
  '1440p30': {
    id: '1440p30',
    label: '2560×1440 · 30 FPS (30Hz)',
    width: 2560,
    height: 1440,
    targetFps: 30,
    refreshRateHz: 30,
    baseBitrateMbps: 16.8,
  },
};

const MAX_CONSOLE_LINES = 160;
const MAX_EVENT_LOG = 100;
const MAX_TELEMETRY_HISTORY = 48;
const MAX_SNAPSHOTS = 12;

let idCounter = 1;

function nextId(prefix: string): string {
  idCounter += 1;
  return `${prefix}-${Date.now().toString(36)}-${idCounter.toString(36)}`;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function round(value: number, digits = 2): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

export function getProfileSpec(profile: StreamQualityProfile): QualitySpec {
  return QUALITY_PROFILES[profile] ?? QUALITY_PROFILES['1080p120'];
}

export function makeConsoleEntry(
  stream: ConsoleStreamKind,
  text: string,
  nowIso = new Date().toISOString()
): VmConsoleEntry {
  return {
    id: nextId('tty'),
    ts: nowIso,
    stream,
    text,
  };
}

export function makeLogEntry(
  level: LogLevel,
  category: LogCategory,
  message: string,
  nowIso = new Date().toISOString()
): VmEventLogEntry {
  return {
    id: nextId('evt'),
    ts: nowIso,
    level,
    category,
    message,
  };
}

function appendConsole(
  existing: VmConsoleEntry[],
  added: VmConsoleEntry[]
): VmConsoleEntry[] {
  const merged = [...existing, ...added];
  return merged.length > MAX_CONSOLE_LINES
    ? merged.slice(merged.length - MAX_CONSOLE_LINES)
    : merged;
}

function appendLog(
  existing: VmEventLogEntry[],
  entry: VmEventLogEntry
): VmEventLogEntry[] {
  const merged = [entry, ...existing];
  return merged.length > MAX_EVENT_LOG ? merged.slice(0, MAX_EVENT_LOG) : merged;
}

export function createDefaultWindows(): VmDesktopWindow[] {
  return [
    {
      id: 'win-tty',
      title: 'root@Linux_Shadow_SI_VM: ~ (tty1)',
      process: 'bash · orbital-tty',
      x: 0.03,
      y: 0.09,
      w: 0.56,
      h: 0.82,
      focused: true,
    },
    {
      id: 'win-encoder',
      title: 'orbital-linkd · Live Encoder',
      process: 'orbital-linkd --rfb-ws',
      x: 0.61,
      y: 0.09,
      w: 0.36,
      h: 0.4,
      focused: false,
    },
    {
      id: 'win-kernel',
      title: 'KVM Monitor · Linux_Shadow_SI_VM',
      process: 'qemu-system-x86_64',
      x: 0.61,
      y: 0.52,
      w: 0.36,
      h: 0.39,
      focused: false,
    },
  ];
}

export function createInitialKernelRootState(
  nowIso = new Date().toISOString(),
  kernelRelease = 'Linux 6.12.14-ai-studio-local x86_64',
  cwd = '/app/applet'
): KernelRootState {
  return {
    unlocked: true,
    mode: 'UNRESTRICTED_KERNEL_ROOT',
    allowArbitraryShell: true,
    allowFullProjectWrite: true,
    autoBypassLocksOnRoot: false,
    cwd,
    kernelRelease: formatShadowKernelRelease(kernelRelease),
    executedCount: 0,
    lastCommand: null,
    lastExitCode: null,
    unlockedAt: nowIso,
    kernelCodename: SHADOW_KERNEL_CODENAME,
    kernelVersion: SHADOW_KERNEL_VERSION,
    architecture: SHADOW_KERNEL_ARCHITECTURE,
    executionEngine: SHADOW_KERNEL_EXECUTION_ENGINE,
    universalMode: true,
    capabilities: [...SHADOW_KERNEL_CAPABILITIES],
    modulesLoaded: createShadowKernelOmegaModules(),
    lastPipelineLayer: 'KERNEL_SYSCALL',
    totalUniversalHandled: 0,
    upgradedAt: nowIso,
    kernelHistory: [],
  };
}

export function createInitialVmState(
  nowIso = new Date().toISOString()
): VmTransmissionState {
  const initialSamples: TelemetrySample[] = [];
  for (let i = 0; i < 16; i += 1) {
    const cpu = round(18 + Math.sin(i * 0.45) * 4.5 + (i % 3) * 0.8, 1);
    const bitrate = round(8.2 + Math.cos(i * 0.35) * 0.9, 2);
    initialSamples.push({
      seq: i + 1,
      ts: nowIso,
      cpuPercent: cpu,
      bitrateMbps: bitrate,
      netTxMbps: round(bitrate * 1.04, 2),
    });
  }

  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    systemVersion: CURRENT_SYSTEM_VERSION,
    migrationHistory: [
      {
        fromSchemaVersion: 3,
        toSchemaVersion: CURRENT_SCHEMA_VERSION,
        fromVersion: '10.0.0-SOVEREIGN-APEX',
        toVersion: CURRENT_SYSTEM_VERSION,
        migratedAt: nowIso,
        executedBy: 'Linux_Shadow_SI_VM@Mitek_1',
        summary:
          'Inicjalizacja Linux_shadow_signal 5.0 Fortress (Linux_Shadow_SI_VM 5.0): tarcza OWASP 2025, drzewo integralności Merkle SHA-512 dla wszystkich baz danych, AES-256-GCM z AAD, scrypt, pełnowymiarowe spektrum λ, Unreal Engine 5.6, QVAULT-2.0, RAID-1 i wyłączne połączenie 1:1 Shadow.',
      },
    ],
    sovereignLink: createDefaultSovereignLink(nowIso),
    syncRevision: 1,
    lastSyncedAt: nowIso,
    powerState: 'RUNNING',
    endpoint: {
      stationName: 'Mitek_1',
      vmName: 'Linux_Shadow_SI_VM',
      engineName:
        `${CURRENT_SYSTEM_VERSION} · Fortress OWASP 2025 · Full-Spectrum λ · Unreal Engine 5.6 Enterprise Apex · Mitek_1 (Omega 97 · ${BEST_GPU_CPU_UNCENSORED_MODEL} · RAID-1 [UU] 100%)`,
      kernelVersion: 'LINUX_SHADOW_SIGNAL 5.0 · FORTRESS-OMEGA · KERNEL-OMEGA',
      ipAddress: '127.0.0.1',
      transportMode: 'ue5-pixel-streaming',
      remoteWsUrl: 'ws://localhost:3000/ws/live-transmission',
      quality: '1080p120',
      refreshRateHz: 120,
      encryptionLabel:
        `QVAULT-2.0 Dual-AEAD + AES-256-GCM AAD + scrypt + Double VPN + 1:1 Lock · Mitek_1 ⇄ ${CURRENT_SYSTEM_VERSION} Fortress (${BEST_GPU_CPU_UNCENSORED_MODEL})`,
    },
    kernelRoot: createInitialKernelRootState(nowIso),
    vllmHybrid: {
      autoFailover: true,
      primary: {
        id: 'orbital_station',
        label: `Mitek_1 + orbital_station · Omega 97 (${BEST_GPU_CPU_UNCENSORED_MODEL})`,
        role: 'primary',
        sshTarget: 'root@mitek-1.binary-hyperspace.internal:2222',
        sshTunnelPort: 8000,
        mcpEndpoint: 'ssh+mcp://mitek_1/omega_97',
        vllmModel: BEST_GPU_CPU_UNCENSORED_MODEL,
        enabled: true,
        health: 'ONLINE',
        remoteUrlConfigured: false,
      },
      fallback: {
        id: 'lucy_01',
        label: `Lucy_01 · Omega 97 Mirror (${BEST_GPU_CPU_UNCENSORED_MODEL})`,
        role: 'fallback',
        sshTarget: 'bridge@lucy-01.fleet.internal:2222',
        sshTunnelPort: 8001,
        mcpEndpoint: 'ssh+mcp://lucy_01/omega_97',
        vllmModel: BEST_GPU_CPU_UNCENSORED_MODEL,
        enabled: true,
        health: 'ONLINE',
        remoteUrlConfigured: false,
      },
      telemetry: {
        activeNodeId: 'orbital_station',
        activeNodeLabel: `Mitek_1 + orbital_station · Omega 97 (${BEST_GPU_CPU_UNCENSORED_MODEL})`,
        transportPath:
          'SSH+MCP(root@mitek-1.binary-hyperspace.internal:2222) -> Omega 97:8000',
        model: BEST_GPU_CPU_UNCENSORED_MODEL,
        usedFallback: false,
        executionMode: 'hybrid-bridge',
        lastCommand: null,
        lastMcpTool: null,
        lastLatencyMs: null,
        totalProcessed: 0,
        fallbackCount: 0,
        lastProcessedAt: null,
      },
    },
    resources: (() => {
      return createInitialResourceAllocation(nowIso);
    })(),
    localVllmServer: createInitialLocalVllmServerState(
      createInitialResourceAllocation(nowIso),
      nowIso
    ),
    doubleVpn: createInitialDoubleVpnPolicy(nowIso),
    localLockdown: createInitialLocalLockdownState(),
    fleet: createInitialFleetState(nowIso),
    lucyNotifications: createInitialLucyNotificationsState(
      nowIso,
      'bridge@lucy-01.fleet.internal:2222',
      'ssh+mcp://lucy_01/vm-exec-fallback'
    ),
    hyperspace: createInitialHyperspaceState(
      nowIso,
      'root@mitek-1.binary-hyperspace.internal:2222',
      'ssh+mcp://mitek_1/omega_97'
    ),
    raidMirror: createInitialRaidMirrorState(nowIso),
    githubSync: createInitialGithubSyncState(nowIso),
    localKnowledgeVault: createInitialLocalKnowledgeVaultState(nowIso),
    linuxVmChatUser: createInitialLinuxVmChatUserState(nowIso),
    mashaAi: createInitialMashaCodeMatrixState(nowIso),
    universalRhythmics: createInitialUniversalRhythmicsState(nowIso),
    matrixNumericSystem: createInitialMatrixTranspositionState(nowIso),
    hamachiSphericalMesh: createInitialHamachiSphericalMeshState(nowIso),
    linuxVmAutonomy: createInitialLinuxVmAutonomyState(nowIso),
    stateMatrixSigma: createInitialStateMatrixSigmaState(nowIso),
    structuralInfinity8d: createInitialStructuralInfinity8dState(nowIso),
    mitekAsaEvolution: createInitialMitekAsaEvolutionState(nowIso),
    mateusz1System: createInitialMateusz1SystemState(nowIso),
    mitek1NonPositional: createInitialMitek1NonPositionalState(nowIso, {
      resources: createInitialResourceAllocation(nowIso),
    }),
    mitek1Abarkus: createInitialMitek1AbarkusState(nowIso, {
      resources: createInitialResourceAllocation(nowIso),
    }),
    chatMessages: [],
    metrics: {
      frameSeq: 16,
      fps: 120,
      refreshRateHz: 120,
      bitrateMbps: 24.8,
      droppedFrames: 0,
      cpuPercent: 19.4,
      memUsedGb: 4.8,
      memTotalGb: 16,
      diskUsedGb: 38.4,
      diskTotalGb: 120,
      netRxMbps: 1.4,
      netTxMbps: 25.4,
      uptimeSec: 14820,
      loadAvg: [0.42, 0.38, 0.31],
    },
    telemetryHistory: initialSamples,
    windows: createDefaultWindows(),
    cursor: {
      x: 0.32,
      y: 0.44,
      pressed: false,
      lastEventAt: nowIso,
    },
    activeInputBuffer: '',
    consoleLines: [
      makeConsoleEntry(
        'system',
        `[SILNIK WYŁĄCZNY: OMEGA 97] System Linux_Shadow_SI_VM na statku kosmicznym Mitek_1 (MITEK-1 · ${BEST_GPU_CPU_UNCENSORED_MODEL} · inne silniki zablokowane · RAID-1 /dev/md0 [2/2] [UU] 100%).`,
        nowIso
      ),
      makeConsoleEntry(
        'vllm',
        '[Host: Statek kosmiczny Mitek_1 · Subagent AEGIS-2] Zachowano ten sam interfejs WebSocket/REST (127.0.0.1:3000 ⇄ root@mitek-1.binary-hyperspace.internal:2222).',
        nowIso
      ),
      makeConsoleEntry(
        'stdout',
        'Linux Linux_Shadow_SI_VM @ Host Mitek_1 — realna telemetria systemu Linux, macierz RAID-1 i Unreal Engine 5.6 Enterprise Apex aktywne',
        nowIso
      ),
    ],
    snapshots: [],
    eventLog: [
      makeLogEntry(
        'info',
        'sync',
        'Zmigrowano hosta maszyny Linux_Shadow_SI_VM bezpośrednio na statek kosmiczny Mitek_1 z zachowaniem tego samego interfejsu operatora.',
        nowIso
      ),
      makeLogEntry(
        'info',
        'stream',
        'Tunel interfejsu WebSocket (/ws/live-transmission ⇄ Mitek_1 SSH+MCP) i macierz lustrzana RAID-1 aktywne.',
        nowIso
      ),
    ],
    operators: [],
  };
}

export function tickVmFrame(
  state: VmTransmissionState,
  nowIso = new Date().toISOString(),
  realHost?: RealHostTelemetrySnapshot
): { state: VmTransmissionState; frame: LiveFramePacket } {
  const spec = getProfileSpec(state.endpoint.quality);
  const nextSeq = state.metrics.frameSeq + 1;
  const linkAllowed = state.doubleVpn.tunnelActive || Boolean(state.localLockdown?.active);

  if (state.powerState !== 'RUNNING' || !linkAllowed) {
    const frozenMetrics = {
      ...state.metrics,
      fps: 0,
      refreshRateHz: spec.refreshRateHz ?? spec.targetFps,
      bitrateMbps: 0,
      netTxMbps: 0,
      netRxMbps: 0,
      cpuPercent: realHost ? realHost.cpuPercent : 0,
      memUsedGb: realHost ? realHost.memUsedGb : state.metrics.memUsedGb,
      memTotalGb: realHost ? realHost.memTotalGb : state.metrics.memTotalGb,
      diskUsedGb: realHost && realHost.diskTotalGb > 0 ? realHost.diskUsedGb : state.metrics.diskUsedGb,
      diskTotalGb: realHost && realHost.diskTotalGb > 0 ? realHost.diskTotalGb : state.metrics.diskTotalGb,
      uptimeSec: realHost ? realHost.uptimeSec : state.metrics.uptimeSec,
      loadAvg: realHost ? realHost.loadAvg : state.metrics.loadAvg,
    };
    const sample: TelemetrySample = {
      seq: nextSeq,
      ts: nowIso,
      cpuPercent: frozenMetrics.cpuPercent,
      bitrateMbps: 0,
      netTxMbps: 0,
    };
    const nextState: VmTransmissionState = {
      ...state,
      endpoint: realHost
        ? { ...state.endpoint, kernelVersion: realHost.kernelRelease }
        : state.endpoint,
      metrics: frozenMetrics,
    };
    return {
      state: nextState,
      frame: {
        frameSeq: frozenMetrics.frameSeq,
        ts: nowIso,
        powerState: state.powerState,
        metrics: frozenMetrics,
        sample,
        cursor: state.cursor,
        windows: state.windows,
        activeInputBuffer: state.activeInputBuffer,
      },
    };
  }

  // Use genuine Linux host OS metrics whenever realHost is supplied (always on server.ts).
  let cpuPercent: number;
  let memTotalGb: number;
  let memUsedGb: number;
  let diskUsedGb: number;
  let diskTotalGb: number;
  let uptimeSec: number;
  let loadAvg: [number, number, number];
  let bitrateMbps: number;
  let fps: number;
  let netTxMbps: number;
  let netRxMbps: number;

  if (realHost) {
    cpuPercent = round(
      clamp(realHost.cpuPercent + (state.resources.simulatedLoadBoost ?? 0), 0, 99.5),
      1
    );
    memTotalGb =
      state.resources.allocatedRamGb > realHost.memTotalGb
        ? state.resources.allocatedRamGb
        : realHost.memTotalGb;
    memUsedGb = realHost.memUsedGb;
    diskUsedGb = realHost.diskTotalGb > 0 ? realHost.diskUsedGb : state.metrics.diskUsedGb;
    diskTotalGb =
      state.resources.allocatedStorageGb > realHost.diskTotalGb
        ? state.resources.allocatedStorageGb
        : realHost.diskTotalGb > 0
          ? realHost.diskTotalGb
          : state.metrics.diskTotalGb;
    uptimeSec = realHost.uptimeSec;
    loadAvg = realHost.loadAvg;
    bitrateMbps = spec.baseBitrateMbps;
    fps = spec.targetFps;
    netTxMbps = round(bitrateMbps, 2);
    netRxMbps = 0;
  } else {
    const waveA = Math.sin(nextSeq * 0.27);
    const waveB = Math.cos(nextSeq * 0.13);
    const loadBoost = state.resources.simulatedLoadBoost ?? 0;
    const vcpuRelief = Math.max(0, (state.resources.allocatedVcpu - 8) * 1.4);
    cpuPercent = round(
      clamp(27.5 + loadBoost - vcpuRelief + waveA * 6.4 + waveB * 2.8, 6.2, 96.5),
      1
    );
    memTotalGb = state.resources.allocatedRamGb;
    const ramBoostGb = (loadBoost / 60) * Math.min(18, memTotalGb * 0.65);
    memUsedGb = round(
      clamp(5.2 + ramBoostGb + waveB * 0.35, 2.4, Math.max(2.6, memTotalGb - 0.5)),
      2
    );
    diskUsedGb = state.metrics.diskUsedGb;
    diskTotalGb = state.resources.allocatedStorageGb;
    uptimeSec = state.metrics.uptimeSec + 1;
    bitrateMbps = round(
      clamp(spec.baseBitrateMbps + waveA * 0.75 + waveB * 0.35, 1.2, spec.baseBitrateMbps * 1.35),
      2
    );
    const fpsJitter = nextSeq % 17 === 0 ? -1 : 0;
    fps = Math.max(1, spec.targetFps + fpsJitter);
    netTxMbps = round(bitrateMbps * 1.05 + 0.18, 2);
    netRxMbps = round(clamp(1.1 + Math.abs(waveB) * 0.65, 0.2, 6.0), 2);
    const load1 = round(clamp(0.35 + (cpuPercent / 100) * 1.45, 0.08, 6.0), 2);
    loadAvg = [load1, state.metrics.loadAvg[1], state.metrics.loadAvg[2]];
  }

  const nextMetrics = {
    ...state.metrics,
    frameSeq: nextSeq,
    fps,
    refreshRateHz: spec.refreshRateHz ?? spec.targetFps,
    bitrateMbps,
    cpuPercent,
    memUsedGb,
    memTotalGb,
    diskUsedGb,
    diskTotalGb,
    netRxMbps,
    netTxMbps,
    uptimeSec,
    loadAvg,
  };

  const sample: TelemetrySample = {
    seq: nextSeq,
    ts: nowIso,
    cpuPercent,
    bitrateMbps,
    netTxMbps,
  };

  const history = [...state.telemetryHistory, sample];
  const trimmedHistory =
    history.length > MAX_TELEMETRY_HISTORY
      ? history.slice(history.length - MAX_TELEMETRY_HISTORY)
      : history;

  let nextState: VmTransmissionState = {
    ...state,
    fleet: advanceFleetOrbits(state.fleet, 1),
    metrics: nextMetrics,
    telemetryHistory: trimmedHistory,
  };

  const evaluated = evaluateDynamicAllocation(nextState, nowIso, false);
  nextState = evaluated.state;
  if (evaluated.scaled) {
    if (nextState.localVllmServer) {
      nextState = {
        ...nextState,
        localVllmServer: recalculateGpuCpuLayerSplit(
          nextState.localVllmServer,
          nextState.resources
        ),
      };
    }
    if (evaluated.logMessage) {
      nextState = {
        ...nextState,
        eventLog: appendLog(
          nextState.eventLog,
          makeLogEntry('info', 'resources', evaluated.logMessage, nowIso)
        ),
      };
    }
  }

  return {
    state: nextState,
    frame: {
      frameSeq: nextSeq,
      ts: nowIso,
      powerState: nextState.powerState,
      metrics: nextState.metrics,
      sample,
      cursor: nextState.cursor,
      windows: nextState.windows,
      activeInputBuffer: nextState.activeInputBuffer,
    },
  };
}

export function applyPowerAction(
  state: VmTransmissionState,
  action: VmPowerAction,
  nowIso = new Date().toISOString()
): VmTransmissionState {
  const spec = getProfileSpec(state.endpoint.quality);

  switch (action) {
    case 'start':
    case 'resume': {
      const wasStopped = state.powerState === 'STOPPED';
      const nextUptime = wasStopped ? 1 : state.metrics.uptimeSec;
      const msg = wasStopped
        ? 'Uruchomiono maszynę wirtualną Linux_Shadow_SI_VM.'
        : 'Wznowiono transmisję na żywo Linux_Shadow_SI_VM.';
      return {
        ...state,
        powerState: 'RUNNING',
        metrics: {
          ...state.metrics,
          fps: spec.targetFps,
          refreshRateHz: spec.refreshRateHz ?? spec.targetFps,
          bitrateMbps: spec.baseBitrateMbps,
          uptimeSec: nextUptime,
        },
        consoleLines: appendConsole(state.consoleLines, [
          makeConsoleEntry('system', msg, nowIso),
        ]),
        eventLog: appendLog(state.eventLog, makeLogEntry('info', 'power', msg, nowIso)),
      };
    }

    case 'pause': {
      const msg = 'Wstrzymano obraz i cykl zegara Linux_Shadow_SI_VM.';
      return {
        ...state,
        powerState: 'PAUSED',
        metrics: {
          ...state.metrics,
          fps: 0,
          refreshRateHz: spec.refreshRateHz ?? spec.targetFps,
          bitrateMbps: 0,
        },
        consoleLines: appendConsole(state.consoleLines, [
          makeConsoleEntry('system', msg, nowIso),
        ]),
        eventLog: appendLog(state.eventLog, makeLogEntry('warn', 'power', msg, nowIso)),
      };
    }

    case 'reboot': {
      const msg = 'Wykonano miękki restart Linux_Shadow_SI_VM — przywrócono sesję transmisji.';
      return {
        ...state,
        powerState: 'RUNNING',
        metrics: {
          ...state.metrics,
          fps: spec.targetFps,
          refreshRateHz: spec.refreshRateHz ?? spec.targetFps,
          bitrateMbps: spec.baseBitrateMbps,
          uptimeSec: 1,
          droppedFrames: 0,
        },
        consoleLines: appendConsole(state.consoleLines, [
          makeConsoleEntry('system', 'reboot: Restarting system Linux_Shadow_SI_VM...', nowIso),
          makeConsoleEntry(
            'stdout',
            'systemd[1]: Started orbital-linkd.service - Orbital Station Live VM Transmission.',
            nowIso
          ),
        ]),
        eventLog: appendLog(state.eventLog, makeLogEntry('warn', 'power', msg, nowIso)),
      };
    }

    case 'stop': {
      const msg = 'Zatrzymano maszynę wirtualną Linux_Shadow_SI_VM (ACPI poweroff).';
      return {
        ...state,
        powerState: 'STOPPED',
        metrics: {
          ...state.metrics,
          fps: 0,
          bitrateMbps: 0,
          cpuPercent: 0,
          netRxMbps: 0,
          netTxMbps: 0,
        },
        consoleLines: appendConsole(state.consoleLines, [
          makeConsoleEntry('system', msg, nowIso),
        ]),
        eventLog: appendLog(state.eventLog, makeLogEntry('warn', 'power', msg, nowIso)),
      };
    }
  }
}

export function formatUptime(uptimeSec: number): string {
  const safe = Math.max(0, Math.floor(uptimeSec));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function executeVmCommand(
  state: VmTransmissionState,
  rawCommand: string,
  nowIso = new Date().toISOString()
): { state: VmTransmissionState; outputLines: VmConsoleEntry[] } {
  const trimmed = rawCommand.trim();
  if (!trimmed) {
    return { state, outputLines: [] };
  }

  const inputLine = makeConsoleEntry(
    'input',
    `root@${state.endpoint.vmName}:~# ${trimmed}`,
    nowIso
  );

  if (state.powerState === 'STOPPED') {
    const errLine = makeConsoleEntry(
      'stderr',
      'Kanał szeregowy nieaktywny: maszyna Linux_Shadow_SI_VM jest zatrzymana. Uruchom VM, aby wykonywać polecenia.',
      nowIso
    );
    const added = [inputLine, errLine];
    return {
      state: {
        ...state,
        consoleLines: appendConsole(state.consoleLines, added),
      },
      outputLines: added,
    };
  }

  const lower = trimmed.toLowerCase();
  if (lower === 'clear') {
    const cleared = [
      makeConsoleEntry(
        'system',
        `Wyczyszczono bufor konsoli (${state.endpoint.vmName}).`,
        nowIso
      ),
    ];
    return {
      state: {
        ...state,
        consoleLines: cleared,
      },
      outputLines: cleared,
    };
  }

  if (lower === 'sync') {
    const synced = synchronizeSystemState(state, 'Polecenie konsoli VM: sync', nowIso);
    const okLine = makeConsoleEntry(
      'stdout',
      `sync: bufory dyskowe i stan transmisji zsynchronizowane (rewizja #${synced.syncRevision}).`,
      nowIso
    );
    return {
      state: {
        ...synced,
        consoleLines: appendConsole(synced.consoleLines, [inputLine, okLine]),
      },
      outputLines: [inputLine, okLine],
    };
  }

  const spec = getProfileSpec(state.endpoint.quality);
  const m = state.metrics;
  let responseLines: Array<{ stream: ConsoleStreamKind; text: string }> = [];

  if (
    lower === 'autonomia' ||
    lower === 'autonomia status' ||
    lower === 'autonomia on' ||
    lower === 'autonomia off' ||
    lower === 'admin' ||
    lower === 'admin status' ||
    lower.startsWith('mitek1')
  ) {
    let nextState = state;
    let linesOut: Array<{ stream: ConsoleStreamKind; text: string }> = [];

    if (lower === 'autonomia on') {
      const res = applyLinuxVmAutonomyAndMitek1Admin(state, {
        enableAutonomy: true,
        adminPrivilegesVm: true,
        adminPrivilegesMitek1: true,
        mitek1InfrastructureManaged: true,
        reason: 'Polecenie konsoli VM: autonomia on',
        nowIso,
      });
      nextState = res.state;
      linesOut = [
        { stream: 'system', text: `[AUTONOMIA] ${res.summary}` },
        {
          stream: 'stdout',
          text: `Tryb: ${res.autonomy.mode} · Podsystemy Mitek_1: ${res.autonomy.managedSubsystemsCount}/6 · KERNEL /root: ${nextState.kernelRoot.mode}`,
        },
      ];
    } else if (lower === 'autonomia off') {
      const res = applyLinuxVmAutonomyAndMitek1Admin(state, {
        enableAutonomy: false,
        reason: 'Polecenie konsoli VM: autonomia off',
        nowIso,
      });
      nextState = res.state;
      linesOut = [
        { stream: 'system', text: `[AUTONOMIA] ${res.summary}` },
        { stream: 'stdout', text: `Tryb autonomii: ${res.autonomy.mode}` },
      ];
    } else if (lower === 'mitek1 sync' || lower === 'mitek1 optimize') {
      const op = lower.endsWith('optimize') ? 'optimize' : 'sync';
      const subRes = manageMitek1Subsystem(state, {
        subsystemId: 'mitek1-hyperspace-lucy',
        operation: op,
        nowIso,
      });
      const cycleRes = runLinuxVmAutonomousCycle(subRes.state, { force: true, nowIso });
      nextState = cycleRes.state;
      linesOut = [
        { stream: 'stdout', text: `[Mitek_1 ${op.toUpperCase()}] ${subRes.summary}` },
        { stream: 'stdout', text: cycleRes.summary },
      ];
    } else if (lower === 'mitek1 cycle') {
      const cycleRes = runLinuxVmAutonomousCycle(state, { force: true, nowIso });
      nextState = cycleRes.state;
      linesOut = [{ stream: 'stdout', text: cycleRes.summary }];
    } else {
      const aut = state.linuxVmAutonomy ?? createInitialLinuxVmAutonomyState(nowIso);
      linesOut = [
        {
          stream: 'stdout',
          text: `Linux_Shadow_SI_VM · Autonomia: ${aut.enabled ? 'WŁĄCZONA' : 'WYŁĄCZONA'} (${aut.mode}) · Cykl #${aut.cycleCount}`,
        },
        {
          stream: 'stdout',
          text: `Uprawnienia Admin VM: ${aut.adminPrivilegesVm ? 'ROOT_ADMIN (UNRESTRICTED_KERNEL_ROOT)' : 'RESTRICTED'} · Mitek_1 Admin: ${aut.adminPrivilegesMitek1 && aut.mitek1InfrastructureManaged ? 'PEŁNE ZARZĄDZANIE (6/6)' : 'OGRANICZONE'}`,
        },
        ...aut.managedSubsystems.map((s) => ({
          stream: 'stdout' as const,
          text: `  - ${s.name}: [${s.status} · ${s.healthPct}%] ${s.lastOperationSummary}`,
        })),
      ];
    }

    const consoleBatch = [
      inputLine,
      ...linesOut.map((l) => makeConsoleEntry(l.stream, l.text, nowIso)),
    ];
    return {
      state: {
        ...nextState,
        consoleLines: appendConsole(nextState.consoleLines, consoleBatch),
      },
      outputLines: consoleBatch,
    };
  }

  if (lower === 'help') {
    responseLines = [
      {
        stream: 'stdout',
        text: 'Dostępne polecenia VM: help, autonomia [on|off], mitek1 [sync|optimize|cycle], admin, hamachi, mesh, neural, signal [bity], algebra97, tozsamosc, uname -a, hostnamectl, uptime, free -h, df -h, ip a, ps aux, systemctl status, systemctl list-units, dmesg, date, whoami, ls, cat /etc/os-release, sync, clear',
      },
    ];
  } else if (
    lower === 'hamachi' ||
    lower === 'mesh' ||
    lower === 'hamachi status' ||
    lower === 'neural' ||
    lower === 'algebra97' ||
    lower === 'tozsamosc' ||
    lower === 'tożsamość' ||
    lower.startsWith('signal')
  ) {
    const bitMatch = lower.match(/\b[01]{4,16}\b/);
    const mesh = bitMatch
      ? syncHamachiMeshIntoVmState(
          state,
          `Terminal VM signal ${bitMatch[0]}`,
          nowIso,
          bitMatch[0]
        ).hamachiSphericalMesh!
      : state.hamachiSphericalMesh ?? createInitialHamachiSphericalMeshState(nowIso);
    const bridge = mesh.binaryElectricalIdentity;
    const bitMapStr = bridge
      ? bridge.bits.map((b) => `${b.bit}≡${b.voltageMv === 5000 ? '+5V' : '0V'}`).join(' ')
      : '1≡+5V 0≡0V';
    responseLines = [
      {
        stream: 'stdout',
        text: `${mesh.algorithmId} · Topologia: 0D Punkt Sferyczny (L=${mesh.collapsedSegmentLength}, Δt=${mesh.timeDeltaMs} ms, wymiar=${mesh.dimension})`,
      },
      {
        stream: 'stdout',
        text: `Algebra 97 (${bridge?.algebraEquation ?? 'S=(x+y)'}): x=1→0 (Tożsamość), y=${bridge?.absorbedDiffY ?? 0} · Binarny [${bridge?.digitalBinaryFrame ?? '10110011'}] ≡ Impuls [${bridge?.meanVoltageMv ?? 3125} mV]`,
      },
      {
        stream: 'stdout',
        text: `Mapowanie Świat Cyfrowy ↔ Rzeczywisty: ${bitMapStr}`,
      },
      {
        stream: 'stdout',
        text: `Generacje Hamachi: v1.x P2P NAT-T + v2.x Managed Full-Mesh + Gateway Hub-and-Spoke + ShadowMesh 0D`,
      },
      {
        stream: 'stdout',
        text: `Węzły aktywne: ${mesh.activeNodesCount}/${mesh.totalNodesCount} · Krawędzie full-mesh: ${mesh.fullMeshEdgesCount} · Waga równomierna: 1/${mesh.activeNodesCount}=${mesh.uniformPeerWeight.toFixed(4)}`,
      },
      {
        stream: 'stdout',
        text: `Widzialność sfery: ${mesh.totalSphericalSightlines}/${mesh.activeNodesCount * 6} linii (100% · ${mesh.blindSpotsCount} ślepych pól) · Impuls #${mesh.pulseSeq}`,
      },
    ];
  } else if (lower === 'uname' || lower === 'uname -a') {
    responseLines = [
      {
        stream: 'stdout',
        text: `${state.endpoint.kernelVersion} #1 SMP PREEMPT_DYNAMIC GNU/Linux`,
      },
    ];
  } else if (lower === 'whoami') {
    responseLines = [{ stream: 'stdout', text: 'root' }];
  } else if (lower === 'date') {
    responseLines = [{ stream: 'stdout', text: nowIso }];
  } else if (lower === 'hostnamectl') {
    responseLines = [
      { stream: 'stdout', text: `   Static hostname: ${state.endpoint.vmName}` },
      {
        stream: 'stdout',
        text: `      Host runtime: ${state.endpoint.stationName} (Statek kosmiczny Mitek_1 · MITEK-1 · SSH+MCP RAID-1)`,
      },
      { stream: 'stdout', text: '    Virtualization: kvm-mitek1-hyperspace-raid1' },
      {
        stream: 'stdout',
        text: '  Operating System: Linux (Host: Statek kosmiczny Mitek_1 · Ten sam interfejs dostępny)',
      },
      { stream: 'stdout', text: `            Kernel: ${state.endpoint.kernelVersion}` },
    ];
  } else if (lower === 'uptime') {
    responseLines = [
      {
        stream: 'stdout',
        text: ` up ${formatUptime(m.uptimeSec)}, ${Math.max(1, state.operators.length)} operator(s), load average: ${m.loadAvg.join(', ')}`,
      },
    ];
  } else if (lower === 'free' || lower === 'free -h') {
    const avail = round(m.memTotalGb - m.memUsedGb, 2);
    responseLines = [
      {
        stream: 'stdout',
        text: '               total        used        free   available',
      },
      {
        stream: 'stdout',
        text: `Mem:         ${m.memTotalGb.toFixed(1)}Gi      ${m.memUsedGb.toFixed(1)}Gi      ${avail.toFixed(1)}Gi      ${avail.toFixed(1)}Gi`,
      },
    ];
  } else if (lower === 'df' || lower === 'df -h') {
    const avail = round(m.diskTotalGb - m.diskUsedGb, 1);
    const pct = Math.round((m.diskUsedGb / Math.max(0.1, m.diskTotalGb)) * 100);
    responseLines = [
      {
        stream: 'stdout',
        text: 'Filesystem      Size  Used Avail Use% Mounted on',
      },
      {
        stream: 'stdout',
        text: `/dev/md0        ${m.diskTotalGb}G  ${m.diskUsedGb}G  ${avail}G  ${pct}% / (RAID-1 Host Mitek_1)`,
      },
    ];
  } else if (lower === 'ip a' || lower === 'ip addr') {
    responseLines = [
      { stream: 'stdout', text: '1: lo: <LOOPBACK,UP> inet 127.0.0.1/8 scope host lo' },
      {
        stream: 'stdout',
        text: `2: mitek0: <UP> inet ${state.endpoint.ipAddress} (Host: Statek kosmiczny ${state.endpoint.stationName} · tunel interfejsu SSH+MCP)`,
      },
    ];
  } else if (lower === 'ps aux' || lower === 'top') {
    responseLines = [
      { stream: 'stdout', text: 'USER       PID %CPU %MEM COMMAND' },
      {
        stream: 'stdout',
        text: `root       101  ${round(m.cpuPercent, 1)}  ${round((m.memUsedGb / Math.max(0.1, m.memTotalGb)) * 100, 1)} tsx server.ts (Linux_Shadow_SI_VM @ Host: Statek kosmiczny Mitek_1)`,
      },
      {
        stream: 'stdout',
        text: 'root       102  0.2  0.8 nikola-aistudio-subagent (Omega 97 · A97-Omega-Relational-Resonance-V8 · Mitek_1 SSH+MCP)',
      },
    ];
  } else if (lower.startsWith('systemctl status')) {
    responseLines = [
      {
        stream: 'stdout',
        text: '● linux-shadow-si-vm.service - Linux_Shadow_SI_VM (Host: Statek kosmiczny Mitek_1)',
      },
      {
        stream: 'stdout',
        text: '     Host: Mitek_1 (zmigrowano na statek kosmiczny Mitek_1 · ten sam interfejs aktywny)',
      },
      {
        stream: 'stdout',
        text: `     Active: active (running) · uptime ${formatUptime(m.uptimeSec)}`,
      },
      {
        stream: 'stdout',
        text: `     Stream: ${spec.width}x${spec.height} @ ${m.fps} FPS (${spec.refreshRateHz ?? spec.targetFps}Hz) · frame #${m.frameSeq}`,
      },
    ];
  } else if (lower.startsWith('dmesg')) {
    responseLines = [
      { stream: 'stdout', text: `[    0.000000] ${state.endpoint.kernelVersion}` },
      {
        stream: 'stdout',
        text: '[    0.840000] linux-shadow-si-vm: host migrated to spaceship Mitek_1 (RAID-1 /dev/md0 [2/2] [UU] 100%)',
      },
      {
        stream: 'stdout',
        text: '[    1.120000] ws-bridge: preserving identical UI & WebSocket interface on port 3000 (/ws/live-transmission)',
      },
    ];
  } else if (lower === 'ls' || lower === 'ls -la') {
    responseLines = [
      {
        stream: 'stdout',
        text: 'linux_shadow_si_vm/  src/  data/  server.ts  package.json  index.html',
      },
    ];
  } else if (lower === 'lscpu' || lower === 'resources') {
    const r = state.resources;
    responseLines = [
      {
        stream: 'stdout',
        text: `${state.endpoint.stationName} Dynamic Allocator (${r.mode}, profil: ${r.profile})`,
      },
      {
        stream: 'stdout',
        text: `  vCPU: ${r.allocatedVcpu} / ${r.hostTotalVcpu} (zakres ${r.minVcpu}–${r.maxVcpu})`,
      },
      {
        stream: 'stdout',
        text: `  RAM:  ${r.allocatedRamGb} / ${r.hostTotalRamGb} GiB (zakres ${r.minRamGb}–${r.maxRamGb} GiB)`,
      },
      {
        stream: 'stdout',
        text: `  VRAM: ${r.allocatedVramGb} / ${r.hostTotalVramGb} GiB · NVMe: ${r.allocatedStorageGb} / ${r.hostTotalStorageGb} GiB`,
      },
    ];
  } else if (lower === 'vpn status') {
    const vpn = state.doubleVpn;
    responseLines = [
      {
        stream: 'stdout',
        text: `Double VPN Only: WYMAGANY dla łączy zewn. (tunel: ${vpn.tunnelActive ? 'AKTYWNY' : 'ZABLOKOWANY'}) · Host VM: ${state.endpoint.stationName} (lokalny)`,
      },
      {
        stream: 'stdout',
        text: `  Hop 1: ${vpn.hop1.protocol} ${vpn.hop1.endpoint} (${vpn.hop1.connected ? 'UP' : 'DOWN'})`,
      },
      {
        stream: 'stdout',
        text: `  Hop 2: ${vpn.hop2.protocol} ${vpn.hop2.endpoint} (${vpn.hop2.connected ? 'UP' : 'DOWN'})`,
      },
    ];
  } else if (lower === 'fleet status' || lower === 'fleet') {
    responseLines = [
      {
        stream: 'stdout',
        text: `Flota Układu Słonecznego (${state.fleet.assets.length} realnych jednostek · host lokalny: ${state.endpoint.stationName})`,
      },
      ...state.fleet.assets.map((asset) => ({
        stream: 'stdout' as const,
        text: `  ${asset.callsign.padEnd(16)} ${asset.name.padEnd(16)} ${asset.orbitAu.toFixed(2)} AU · ${asset.velocityKms.toFixed(1)} km/s · ${asset.status} · SNR ${asset.lastScan.signalToNoiseDb} dB`,
      })),
    ];
  } else if (lower === 'cat /etc/os-release') {
    responseLines = [
      { stream: 'stdout', text: 'PRETTY_NAME="Linux — AI Studio Project Runtime (Linux_Shadow_SI_VM)"' },
      { stream: 'stdout', text: 'MIGRATED_FROM="orbital_station"' },
      { stream: 'stdout', text: `HOST_RUNTIME="${state.endpoint.stationName}"` },
      { stream: 'stdout', text: `VM_HOSTNAME="${state.endpoint.vmName}"` },
    ];
  } else if (lower === 'pwd') {
    responseLines = [{ stream: 'stdout', text: '/app/applet' }];
  } else if (lower === 'id') {
    responseLines = [
      {
        stream: 'stdout',
        text: 'uid=0(root) gid=0(root) groups=0(root) · local AI Studio project runtime',
      },
    ];
  } else if (lower === 'hostname') {
    responseLines = [{ stream: 'stdout', text: state.endpoint.vmName }];
  } else if (lower === 'nproc') {
    responseLines = [{ stream: 'stdout', text: String(state.resources.allocatedVcpu) }];
  } else if (lower === 'env') {
    responseLines = [
      { stream: 'stdout', text: `HOST_RUNTIME=${state.endpoint.stationName}` },
      { stream: 'stdout', text: 'MIGRATED_FROM=orbital_station' },
      { stream: 'stdout', text: `VM_NAME=${state.endpoint.vmName}` },
      { stream: 'stdout', text: `CLIENT_ENGINE=${state.endpoint.engineName}` },
      { stream: 'stdout', text: `LOCAL_LOCKDOWN=${state.localLockdown.active ? 'AIRGAP_ACTIVE' : 'OFF'}` },
    ];
  } else if (lower.startsWith('echo ')) {
    responseLines = [{ stream: 'stdout', text: trimmed.slice(5) }];
  } else if (lower.startsWith('ss') || lower.startsWith('netstat')) {
    responseLines = [
      { stream: 'stdout', text: 'Netid  State   Local Address:Port            Process' },
      { stream: 'stdout', text: 'tcp    LISTEN  127.0.0.1:3000                node (server.ts · Linux_Shadow_SI_VM)' },
    ];
  } else if (lower.startsWith('systemctl list-units')) {
    responseLines = [
      { stream: 'stdout', text: 'UNIT                           LOAD   ACTIVE SUB     DESCRIPTION' },
      { stream: 'stdout', text: 'linux-shadow-si-vm.service     loaded active running Linux_Shadow_SI_VM @ ai_studio_project (zmigrowano z orbital_station)' },
      { stream: 'stdout', text: 'hamachi-spherical-mesh.service loaded active running HAMACHI_SPHERICAL_POINT_MESH_V1 (v1/v2/Gateway/0D Full-Mesh)' },
      { stream: 'stdout', text: 'spherical-step0-neural.service loaded active running SPHERICAL_STEP0_ABARKUS_V1 O(0) Algebra 97 + Projekt 13' },
      { stream: 'stdout', text: 'aegis2-subagent.service        loaded active running Subagent AEGIS-2 (AI Studio Project Tools)' },
      { stream: 'stdout', text: 'ws-live-bridge.service         loaded active running Local WebSocket Bridge (:3000)' },
    ];
  } else {
    const cmdToken = trimmed.split(/\s+/)[0];
    responseLines = [
      {
        stream: 'stderr',
        text: `bash: ${cmdToken}: nie znaleziono polecenia (wpisz "help")`,
      },
    ];
  }

  const entries = [
    inputLine,
    ...responseLines.map((line) => makeConsoleEntry(line.stream, line.text, nowIso)),
  ];

  const baseState: VmTransmissionState = {
    ...state,
    consoleLines: appendConsole(state.consoleLines, entries),
    eventLog: appendLog(
      state.eventLog,
      makeLogEntry('info', 'input', `Polecenie konsoli VM: ${trimmed}`, nowIso)
    ),
  };

  const bitMatchGlobal = trimmed.match(/\b[01]{4,16}\b/);
  return {
    state: syncHamachiMeshIntoVmState(baseState, `Terminal VM: ${trimmed}`, nowIso, bitMatchGlobal?.[0]),
    outputLines: entries,
  };
}

export function applyPointerInput(
  state: VmTransmissionState,
  input: PointerInputEvent,
  nowIso = new Date().toISOString()
): VmTransmissionState {
  const x = round(clamp(input.x, 0, 1), 4);
  const y = round(clamp(input.y, 0, 1), 4);

  let nextWindows = state.windows;
  if (input.kind === 'click') {
    const hitWindow = [...state.windows]
      .reverse()
      .find(
        (win) =>
          x >= win.x && x <= win.x + win.w && y >= win.y && y <= win.y + win.h
      );
    if (hitWindow) {
      nextWindows = state.windows.map((win) => ({
        ...win,
        focused: win.id === hitWindow.id,
      }));
    }
  }

  return {
    ...state,
    cursor: {
      x,
      y,
      pressed: input.kind === 'click',
      lastEventAt: nowIso,
    },
    windows: nextWindows,
  };
}

export function applyKeyboardInput(
  state: VmTransmissionState,
  input: KeyInputEvent,
  nowIso = new Date().toISOString()
): VmTransmissionState {
  if (state.powerState !== 'RUNNING') {
    return state;
  }

  if (input.ctrl && input.alt && input.key.toLowerCase() === 'delete') {
    return applyPowerAction(state, 'reboot', nowIso);
  }

  if (input.key === 'Enter') {
    const command = state.activeInputBuffer.trim();
    if (!command) {
      return { ...state, activeInputBuffer: '' };
    }
    const executed = executeVmCommand(
      { ...state, activeInputBuffer: '' },
      command,
      nowIso
    );
    return executed.state;
  }

  if (input.key === 'Backspace') {
    return {
      ...state,
      activeInputBuffer: state.activeInputBuffer.slice(0, -1),
    };
  }

  if (input.key.length === 1 && !input.ctrl && !input.alt) {
    const nextBuf = (state.activeInputBuffer + input.key).slice(0, 120);
    return {
      ...state,
      activeInputBuffer: nextBuf,
    };
  }

  return state;
}

export function validateEndpointPatch(
  patch: Partial<TransmissionEndpointConfig>
): { ok: true; value: Partial<TransmissionEndpointConfig> } | { ok: false; error: string } {
  const cleaned: Partial<TransmissionEndpointConfig> = {};

  if (patch.stationName !== undefined) {
    const val = patch.stationName.trim();
    if (!val || val.length > 64) {
      return { ok: false, error: 'Nazwa stacji musi zawierać od 1 do 64 znaków.' };
    }
    cleaned.stationName = val;
  }

  if (patch.vmName !== undefined) {
    const val = patch.vmName.trim();
    if (!val || val.length > 64) {
      return { ok: false, error: 'Nazwa VM musi zawierać od 1 do 64 znaków.' };
    }
    cleaned.vmName = val;
  }

  if (patch.transportMode !== undefined) {
    if (
      patch.transportMode !== 'ue5-pixel-streaming' &&
      patch.transportMode !== 'ws-native' &&
      patch.transportMode !== 'novnc-rfb'
    ) {
      return { ok: false, error: 'Nieprawidłowy tryb transportu transmisji.' };
    }
    cleaned.transportMode = patch.transportMode;
  }

  if (patch.quality !== undefined) {
    if (!(patch.quality in QUALITY_PROFILES)) {
      return { ok: false, error: 'Nieobsługiwany profil jakości obrazu.' };
    }
    cleaned.quality = patch.quality;
  }

  if (patch.remoteWsUrl !== undefined) {
    const urlStr = patch.remoteWsUrl.trim();
    if (urlStr.length > 0) {
      let parsed: URL;
      try {
        parsed = new URL(urlStr);
      } catch {
        return {
          ok: false,
          error: 'Adres serwera noVNC/WebSocket musi być poprawnym URL (ws:// lub wss://).',
        };
      }
      if (parsed.protocol !== 'wss:') {
        return {
          ok: false,
          error:
            'Reguła Double VPN Only wymaga szyfrowanego protokołu wss:// (nieszyfrowany ws:// jest zablokowany).',
        };
      }
      cleaned.remoteWsUrl = urlStr;
      cleaned.encryptionLabel = 'Double VPN (2× WireGuard) + UE5 WSS';
    }
  }

  if (cleaned.transportMode === 'ws-native' || cleaned.transportMode === 'ue5-pixel-streaming') {
    cleaned.encryptionLabel = 'Double VPN (2× WireGuard) + UE5 WSS';
  }

  return { ok: true, value: cleaned };
}

export function updateEndpointConfig(
  state: VmTransmissionState,
  patch: Partial<TransmissionEndpointConfig>,
  nowIso = new Date().toISOString()
): { ok: true; state: VmTransmissionState } | { ok: false; error: string } {
  const validated = validateEndpointPatch(patch);
  if (!validated.ok) {
    return validated;
  }

  const nextEndpoint: TransmissionEndpointConfig = {
    ...state.endpoint,
    ...validated.value,
  };
  const spec = getProfileSpec(nextEndpoint.quality);
  const resolvedEndpoint: TransmissionEndpointConfig = {
    ...nextEndpoint,
    refreshRateHz: spec.refreshRateHz ?? spec.targetFps,
  };

  const msg = `Zaktualizowano konfigurację połączenia: ${resolvedEndpoint.stationName}/${resolvedEndpoint.vmName} (${resolvedEndpoint.transportMode}, ${spec.label}).`;

  return {
    ok: true,
    state: {
      ...state,
      endpoint: resolvedEndpoint,
      metrics:
        state.powerState === 'RUNNING'
          ? {
              ...state.metrics,
              fps: spec.targetFps,
              refreshRateHz: spec.refreshRateHz ?? spec.targetFps,
              bitrateMbps: spec.baseBitrateMbps,
            }
          : {
              ...state.metrics,
              refreshRateHz: spec.refreshRateHz ?? spec.targetFps,
            },
      eventLog: appendLog(state.eventLog, makeLogEntry('info', 'endpoint', msg, nowIso)),
    },
  };
}

export function synchronizeSystemState(
  state: VmTransmissionState,
  reason = 'Ręczna synchronizacja operatora',
  nowIso = new Date().toISOString()
): VmTransmissionState {
  const nextRevision = state.syncRevision + 1;
  const spec = getProfileSpec(state.endpoint.quality);
  const msg = `Synchronizacja systemu #${nextRevision} zakończona (${reason}) — ${state.endpoint.stationName} / ${state.endpoint.vmName}.`;

  const nextRhythmics = syncUniversalRhythmicsWithSystem(state, nowIso);
  const nextMatrixSys = syncMatrixTranspositionWithSystem(state, nowIso);
  const nextHamachiMesh = evaluateHamachiSphericalMesh({
    state,
    incrementPulse: true,
    pulseMessage: reason,
    nowIso,
  });
  const nextLocalVllm = state.localVllmServer
    ? recalculateGpuCpuLayerSplit(state.localVllmServer, state.resources)
    : state.localVllmServer;

  return {
    ...state,
    syncRevision: nextRevision,
    lastSyncedAt: nowIso,
    localVllmServer: nextLocalVllm,
    universalRhythmics: nextRhythmics,
    matrixNumericSystem: nextMatrixSys,
    hamachiSphericalMesh: nextHamachiMesh,
    linuxVmChatUser: state.linuxVmChatUser
      ? {
          ...state.linuxVmChatUser,
          lastActiveAt: nowIso,
          neuralWeightMode: 'ARITHMETIC_MEAN_WEIGHTS_V1',
          uniformWeightFormula:
            state.linuxVmChatUser.uniformWeightFormula ??
            'w_i = 1/N · Σw_i = 1 · μ = (1/N)·Σx_i',
          rhythmicsSelfLearning: {
            algorithmId: nextRhythmics.algorithmId,
            formula: nextRhythmics.universalFormula,
            learnedMethodsCount: nextRhythmics.totalLearnedMethods,
            lastAppliedMethod:
              nextRhythmics.lastAppliedResult?.equationSummary ?? '10+10+10+10+10+10 = 60',
            activeMode: 'SCHEMA_RHYTHMICS_O0',
          },
          matrixNumericSystem: {
            systemId: nextMatrixSys.systemId,
            transposeLaw: 'Aᵀ_ij = A_ji',
            infinityInvariant: 'A=[∞] · Aᵀ=[∞] · det(∞ᵀ)=det(∞)',
            activeDimensions: `${nextMatrixSys.activeOperation.rowsA}×${nextMatrixSys.activeOperation.colsA} ↦ ${nextMatrixSys.activeOperation.rowsAT}×${nextMatrixSys.activeOperation.colsAT}`,
            instantNumericValue: nextMatrixSys.activeOperation.instantNumericValue,
            totalTranspositions: nextMatrixSys.totalTranspositions,
          },
          hamachiMesh: {
            algorithmId: nextHamachiMesh.algorithmId,
            activeNodesCount: nextHamachiMesh.activeNodesCount,
            fullMeshEdgesCount: nextHamachiMesh.fullMeshEdgesCount,
            totalSightlines: nextHamachiMesh.totalSphericalSightlines,
            uniformPeerWeight: nextHamachiMesh.uniformPeerWeight,
            activeVersionFilter: nextHamachiMesh.activeVersionFilter,
            segmentLength: 0,
            timeDeltaMs: 0,
            coherencePct: nextHamachiMesh.coherencePct,
            binaryFrame: nextHamachiMesh.binaryElectricalIdentity.digitalBinaryFrame,
            meanVoltageMv: nextHamachiMesh.binaryElectricalIdentity.meanVoltageMv,
            identityMatchPct: nextHamachiMesh.binaryElectricalIdentity.identityMatchPct,
            algebra97StateX: 0,
            algebra97DiffY: 0,
          },
          autonomousGovernance: state.linuxVmAutonomy
            ? {
                autonomousEnabled: state.linuxVmAutonomy.enabled,
                adminPrivilegesVm: state.linuxVmAutonomy.adminPrivilegesVm,
                adminPrivilegesMitek1: state.linuxVmAutonomy.adminPrivilegesMitek1,
                mitek1InfrastructureManaged: state.linuxVmAutonomy.mitek1InfrastructureManaged,
                commandAuthority: state.linuxVmAutonomy.commandAuthority,
                cycleCount: state.linuxVmAutonomy.cycleCount,
                lastCycleAt: state.linuxVmAutonomy.lastCycleAt,
              }
            : state.linuxVmChatUser.autonomousGovernance,
        }
      : state.linuxVmChatUser,
    metrics: {
      ...state.metrics,
      droppedFrames: 0,
      fps: state.powerState === 'RUNNING' ? spec.targetFps : 0,
      refreshRateHz: spec.refreshRateHz ?? spec.targetFps,
    },
    eventLog: appendLog(state.eventLog, makeLogEntry('info', 'sync', msg, nowIso)),
  };
}

export function unlockSystemAndKernel(
  state: VmTransmissionState,
  reason = 'Odblokowanie pełnego dostępu systemowego i KERNEL /root',
  nowIso = new Date().toISOString()
): { state: VmTransmissionState; logMessage: string } {
  const nextRevision = state.syncRevision + 1;
  const spec = getProfileSpec(state.endpoint.quality);
  const kernelRelease = state.kernelRoot?.kernelRelease || state.endpoint.kernelVersion;
  const msg = `[KERNEL /root ODBLOKOWANY #${nextRevision}] Odblokowano system Linux_Shadow_SI_VM (${reason}) — pełne przetwarzanie każdego polecenia /root aktywne.`;

  const prevKernel = state.kernelRoot ?? createInitialKernelRootState(nowIso, kernelRelease);

  const consoleEntries = [
    makeConsoleEntry('input', `root@${state.endpoint.vmName}:~# kernel-unlock --all --root-unrestricted`, nowIso),
    makeConsoleEntry(
      'system',
      `[KERNEL /root] System i jądro ${kernelRelease} zostały ODBLOKOWANE (tryb UNRESTRICTED_KERNEL_ROOT).`,
      nowIso
    ),
    makeConsoleEntry(
      'stdout',
      `[OK] VM=${state.endpoint.vmName} · Double VPN=AKTYWNY · Air-Gap=WYŁĄCZONY · /root przetwarza każde polecenie.`,
      nowIso
    ),
  ];

  const nextUnlockedState: VmTransmissionState = {
    ...state,
    syncRevision: nextRevision,
    lastSyncedAt: nowIso,
    powerState: 'RUNNING',
    kernelRoot: {
      ...prevKernel,
      unlocked: true,
      mode: 'UNRESTRICTED_KERNEL_ROOT',
      allowArbitraryShell: true,
      allowFullProjectWrite: true,
      autoBypassLocksOnRoot: false,
      kernelRelease: formatShadowKernelRelease(kernelRelease),
      unlockedAt: nowIso,
      kernelCodename: SHADOW_KERNEL_CODENAME,
      kernelVersion: SHADOW_KERNEL_VERSION,
      architecture: SHADOW_KERNEL_ARCHITECTURE,
      executionEngine: SHADOW_KERNEL_EXECUTION_ENGINE,
      universalMode: true,
      capabilities: [...SHADOW_KERNEL_CAPABILITIES],
      modulesLoaded: createShadowKernelOmegaModules(),
      upgradedAt: nowIso,
    },
    linuxVmAutonomy: state.linuxVmAutonomy
      ? {
          ...state.linuxVmAutonomy,
          adminPrivilegesVm: true,
          lastCycleAt: nowIso,
        }
      : createInitialLinuxVmAutonomyState(nowIso),
    localLockdown: {
      ...state.localLockdown,
      active: false,
      firewallPolicy: 'STANDARD_DOUBLE_VPN',
      externalConnectionsDetached: false,
      deactivatedAt: nowIso,
      reason: 'System i KERNEL /root odblokowane przez operatora.',
    },
    doubleVpn: {
      ...state.doubleVpn,
      requestedMode: 'double-vpn',
      hop1: { ...state.doubleVpn.hop1, connected: true },
      hop2: { ...state.doubleVpn.hop2, connected: true },
      tunnelActive: true,
      killSwitchEngaged: false,
      blockReason: null,
      lastVerifiedAt: nowIso,
    },
    vllmHybrid: {
      ...state.vllmHybrid,
      primary: {
        ...state.vllmHybrid.primary,
        enabled: true,
        health: 'ONLINE',
      },
      fallback: {
        ...state.vllmHybrid.fallback,
        enabled: true,
        health: 'ONLINE',
      },
    },
    endpoint: {
      ...state.endpoint,
      encryptionLabel: 'Lokalny host AI Studio (KERNEL /root odblokowany)',
    },
    metrics: {
      ...state.metrics,
      droppedFrames: 0,
      fps: spec.targetFps,
      refreshRateHz: spec.refreshRateHz ?? spec.targetFps,
    },
    consoleLines: appendConsole(state.consoleLines, consoleEntries),
    eventLog: appendLog(state.eventLog, makeLogEntry('info', 'kernel', msg, nowIso)),
  };

  return {
    logMessage: msg,
    state: syncHamachiMeshIntoVmState(nextUnlockedState, `KERNEL /root unlock: ${reason}`, nowIso),
  };
}

export function upsertOperatorPresence(
  state: VmTransmissionState,
  operator: ConnectedOperator
): VmTransmissionState {
  const exists = state.operators.some((op) => op.clientId === operator.clientId);
  const operators = exists
    ? state.operators.map((op) =>
        op.clientId === operator.clientId ? { ...op, ...operator } : op
      )
    : [...state.operators, operator];

  return {
    ...state,
    operators,
  };
}

export function removeOperatorPresence(
  state: VmTransmissionState,
  clientId: string
): VmTransmissionState {
  return {
    ...state,
    operators: state.operators.filter((op) => op.clientId !== clientId),
  };
}

export function addSnapshotRecord(
  state: VmTransmissionState,
  input: { label?: string; dataUrl: string },
  nowIso = new Date().toISOString()
): { ok: true; state: VmTransmissionState; snapshot: VmSnapshot } | { ok: false; error: string } {
  const dataUrl = input.dataUrl.trim();
  if (!dataUrl.startsWith('data:image/png;base64,') && !dataUrl.startsWith('data:image/jpeg;base64,')) {
    return { ok: false, error: 'Nieprawidłowy format obrazu zrzutu ekranu.' };
  }
  if (dataUrl.length > 4_000_000) {
    return { ok: false, error: 'Zrzut ekranu przekracza dopuszczalny rozmiar.' };
  }

  const spec = getProfileSpec(state.endpoint.quality);
  const snapshot: VmSnapshot = {
    id: nextId('snap'),
    capturedAt: nowIso,
    frameSeq: state.metrics.frameSeq,
    resolution: `${spec.width}×${spec.height}`,
    label: (input.label?.trim() || `Klatka #${state.metrics.frameSeq}`).slice(0, 80),
    dataUrl,
  };

  const snapshots = [snapshot, ...state.snapshots].slice(0, MAX_SNAPSHOTS);
  const msg = `Zapisano zrzut ekranu ${snapshot.label} (${snapshot.resolution}).`;

  return {
    ok: true,
    snapshot,
    state: {
      ...state,
      snapshots,
      eventLog: appendLog(state.eventLog, makeLogEntry('info', 'stream', msg, nowIso)),
    },
  };
}

export function deleteSnapshotRecord(
  state: VmTransmissionState,
  snapshotId: string,
  nowIso = new Date().toISOString()
): VmTransmissionState {
  const nextSnapshots = state.snapshots.filter((s) => s.id !== snapshotId);
  if (nextSnapshots.length === state.snapshots.length) {
    return state;
  }
  return {
    ...state,
    snapshots: nextSnapshots,
    eventLog: appendLog(
      state.eventLog,
      makeLogEntry('info', 'stream', `Usunięto zrzut ekranu (${snapshotId}).`, nowIso)
    ),
  };
}
