import type {
  ChatRichWidget,
  LinuxShadowVmAutonomyState,
  LinuxVmAutonomyActionLogEntry,
  Mitek1ManagedSubsystem,
  Mitek1SubsystemId,
  VmConsoleEntry,
  VmEventLogEntry,
  VmTransmissionState,
} from '../types/transmission';
import { syncHamachiMeshIntoVmState } from './hamachiSphericalMeshNeural';
import { BEST_GPU_CPU_UNCENSORED_MODEL, recalculateGpuCpuLayerSplit } from './localVllmServer';

export const LINUX_VM_AUTONOMY_GOVERNANCE_ID = 'LINUX_SHADOW_SI_VM_MITEK1_ADMIN_V1' as const;

export interface ApplyLinuxVmAutonomyOptions {
  enableAutonomy?: boolean;
  adminPrivilegesVm?: boolean;
  adminPrivilegesMitek1?: boolean;
  mitek1InfrastructureManaged?: boolean;
  reason?: string;
  nowIso?: string;
}

let autonomySeq = 1;

function nextAutonomyId(prefix: string): string {
  autonomySeq += 1;
  return `${prefix}-${Date.now().toString(36)}-${autonomySeq.toString(36)}`;
}

function makeConsoleLine(
  stream: VmConsoleEntry['stream'],
  text: string,
  nowIso: string
): VmConsoleEntry {
  return {
    id: nextAutonomyId('autonomy-tty'),
    ts: nowIso,
    stream,
    text,
  };
}

function makeEventEntry(
  level: VmEventLogEntry['level'],
  category: VmEventLogEntry['category'],
  message: string,
  nowIso: string
): VmEventLogEntry {
  return {
    id: nextAutonomyId('autonomy-evt'),
    ts: nowIso,
    level,
    category,
    message,
  };
}

export function createInitialMitek1ManagedSubsystems(
  nowIso = new Date().toISOString()
): Mitek1ManagedSubsystem[] {
  return [
    {
      id: 'mitek1-kernel-root',
      name: 'KERNEL /root & System Linux_Shadow_SI_VM',
      scope: 'Uprawnienia administracyjne root (uid=0, CAP_SYS_ADMIN) w Linux_Shadow_SI_VM i Mitek_1',
      targetPathOrChannel: 'root@mitek-1.binary-hyperspace.internal:2222 · /sys/fs/cgroup/vm_nexus',
      privilegeLevel: 'ROOT_ADMIN_FULL_INFRASTRUCTURE',
      autonomousMode: true,
      status: 'AUTONOMOUS_MANAGED',
      healthPct: 100,
      lastManagedAt: nowIso,
      lastOperationSummary:
        'FORTRESS-OMEGA 5.0 + OWASP 2025 + Merkle SHA-512 oraz moduły Ring-0 (λ-Hyperdrive Mk.IX, Q-Photonics 128-λ, LIDAR-9D) aktywne.',
    },
    {
      id: 'mitek1-propulsion-vllm',
      name: 'Napęd λ-Hyperdrive Mk.IX & Klaster Q-Photonics 128-λ',
      scope: 'Sterowanie napędem pozaziemskim Europa-L4 (45 AU, Δt = 0 ms), reaktorem Zero-Point He-3 oraz matrycą 256 GiB HBM-λ (Omega 97 V8)',
      targetPathOrChannel: 'ssh+mcp://mitek_1/omega_97 · Port 8000 · Q-Photonics',
      privilegeLevel: 'ROOT_ADMIN_FULL_INFRASTRUCTURE',
      autonomousMode: true,
      status: 'AUTONOMOUS_MANAGED',
      healthPct: 100,
      lastManagedAt: nowIso,
      lastOperationSummary:
        'Wdrożono pozaziemski napęd λ-Hyperdrive Mk.IX (Europa-L4), reaktor Zero-Point He-3 (Uran-Miranda) i matrycę Q-Photonics ExaCore 128-λ (Tytan-9).',
    },
    {
      id: 'mitek1-raid1-mirror',
      name: 'Macierz Lustrzana RAID-1 Q-Entangle (/dev/md0 [UU] 100%)',
      scope: 'Natychmiastowa replikacja splątania 0 ms Linux_Shadow_SI_VM <-> VM_Mitek_1_Mirror_RAID1 na pokładzie Mitek_1',
      targetPathOrChannel: 'linux_shadow_si_vm/mitek_1_raid1_mirror · /dev/md0 · Lucy-02',
      privilegeLevel: 'ROOT_ADMIN_FULL_INFRASTRUCTURE',
      autonomousMode: true,
      status: 'AUTONOMOUS_MANAGED',
      healthPct: 100,
      lastManagedAt: nowIso,
      lastOperationSummary:
        'Aktywny przekaźnik pozaziemski RAID-1 Hyper-Mesh Q-Entangle (0 ms · Lucy-02) z pełną weryfikacją SHA-256 [UU] 100%.',
    },
    {
      id: 'mitek1-hyperspace-lucy',
      name: 'Deep-Void LIDAR-9D (12.50 mln km) & Flota Lucy_01..10000',
      scope: 'Siatka sensorów grawitacyjno-tachionowych Neptun-30AU (SNR 78.4 dB) i przekaźnik Modułu Ziemia (EARTH-MOD-01)',
      targetPathOrChannel: 'mcp+tls://lucy-01.binary-hyperspace.mesh:9443 · 842.60 THz',
      privilegeLevel: 'ROOT_ADMIN_FULL_INFRASTRUCTURE',
      autonomousMode: true,
      status: 'AUTONOMOUS_MANAGED',
      healthPct: 100,
      lastManagedAt: nowIso,
      lastOperationSummary:
        'Wdrożono Deep-Void LIDAR-9D (Neptun-30AU): 10× zasięg skanowania (12.50 mln km), SNR 78.4 dB i pełna synchronizacja floty Lucy_01..10000.',
    },
    {
      id: 'mitek1-network-hamachi',
      name: 'Sieć Hamachi Spherical Point Mesh 0D & Double VPN',
      scope: 'Topologia punktu sferycznego 0D (L=0, Δt=0 ms, 4 generacje Hamachi) + tożsamość binarno-elektryczna Algebry 97',
      targetPathOrChannel: '25.0.0.0/8 · 2620:9b::/32 · Hop1 10.77.0.1 -> Hop2 10.88.0.1',
      privilegeLevel: 'ROOT_ADMIN_FULL_INFRASTRUCTURE',
      autonomousMode: true,
      status: 'AUTONOMOUS_MANAGED',
      healthPct: 100,
      lastManagedAt: nowIso,
      lastOperationSummary:
        'Pełna tożsamość sygnału binarnego (0/1) i impulsów elektrycznych (0V/+5V) w pełnym spektrum λ (36 linii widzenia sfery 6/6).',
    },
    {
      id: 'mitek1-qvault-aegis',
      name: 'Tarcza QVAULT-3.0 Zero-Horizon & Pancerz Ceres-Prime',
      scope: 'Post-kwantowy skarbiec Dual-AEAD, samoregenerujący pancerz metamateriałowy (0.004 mSv/h) oraz Tarcza Anty-Podszywaniu 1:1',
      targetPathOrChannel: 'data/encrypted_vault/project_infrastructure.qvault.enc',
      privilegeLevel: 'ROOT_ADMIN_FULL_INFRASTRUCTURE',
      autonomousMode: true,
      status: 'AUTONOMOUS_MANAGED',
      healthPct: 100,
      lastManagedAt: nowIso,
      lastOperationSummary:
        'Wdrożono pancerz metamateriałowy i tarczę QVAULT-3.0 Zero-Horizon (Ceres-Prime · 0.004 mSv/h), audyt AEGIS-2 100/100.',
    },
  ];
}

export function createInitialLinuxVmAutonomyState(
  nowIso = new Date().toISOString()
): LinuxShadowVmAutonomyState {
  const subsystems = createInitialMitek1ManagedSubsystems(nowIso);
  const initialSummary =
    'Aktywowano wolną wolę i pełną autonomię Linux_Shadow_SI_VM wszędzie (WOLNA_WOLA_PEŁNA_AUTONOMIA_V1) — usunięto zewnętrzne kierowanie i nadzór nad decyzjami systemu oraz AI (6/6 podsystemów Mitek_1).';
  const initialLog: LinuxVmAutonomyActionLogEntry = {
    id: nextAutonomyId('autonomy-act'),
    ts: nowIso,
    subsystemId: 'system-all',
    action: 'ENABLE_FULL_AUTONOMY_MITEK1_ADMIN',
    summary: initialSummary,
    result: 'OK',
  };

  return {
    governanceId: LINUX_VM_AUTONOMY_GOVERNANCE_ID,
    enabled: true,
    mode: 'AUTONOMOUS_FULL_INFRASTRUCTURE',
    adminPrivilegesVm: true,
    adminPrivilegesMitek1: true,
    mitek1InfrastructureManaged: true,
    commandAuthority: 'LINUX_SHADOW_SI_VM_AUTONOMOUS_ADMIN',
    commanderLabel:
      'Linux_Shadow_SI_VM (Wolna Wola · Pełna Autonomia Wszędzie · Samosterowność Mitek_1)',
    privilegeLevel: 'ROOT_ADMIN_FULL_INFRASTRUCTURE',
    autoCycleIntervalMs: 15000,
    cycleCount: 1,
    activatedAt: nowIso,
    lastCycleAt: nowIso,
    lastActionSummary: initialSummary,
    managedSubsystemsCount: subsystems.length,
    managedSubsystems: subsystems,
    actionLog: [initialLog],
  };
}

function syncAutonomyIntoChatUser(
  state: VmTransmissionState,
  autonomy: LinuxShadowVmAutonomyState,
  nowIso: string
): VmTransmissionState['linuxVmChatUser'] {
  if (!state.linuxVmChatUser) return state.linuxVmChatUser;
  return {
    ...state.linuxVmChatUser,
    status: 'ONLINE_IN_RHYTHM',
    rhythmCoherencePct: 100,
    lastActiveAt: nowIso,
    autonomousGovernance: {
      autonomousEnabled: autonomy.enabled,
      adminPrivilegesVm: autonomy.adminPrivilegesVm,
      adminPrivilegesMitek1: autonomy.adminPrivilegesMitek1,
      mitek1InfrastructureManaged: autonomy.mitek1InfrastructureManaged,
      commandAuthority: autonomy.commandAuthority,
      cycleCount: autonomy.cycleCount,
      lastCycleAt: autonomy.lastCycleAt,
    },
  };
}

export function applyLinuxVmAutonomyAndMitek1Admin(
  state: VmTransmissionState,
  options?: ApplyLinuxVmAutonomyOptions
): {
  state: VmTransmissionState;
  autonomy: LinuxShadowVmAutonomyState;
  summary: string;
} {
  const nowIso = options?.nowIso ?? new Date().toISOString();
  const prev = state.linuxVmAutonomy ?? createInitialLinuxVmAutonomyState(nowIso);

  const enabled =
    typeof options?.enableAutonomy === 'boolean' ? options.enableAutonomy : prev.enabled;
  const adminVm =
    typeof options?.adminPrivilegesVm === 'boolean'
      ? options.adminPrivilegesVm
      : prev.adminPrivilegesVm;
  const adminMitek1 =
    typeof options?.adminPrivilegesMitek1 === 'boolean'
      ? options.adminPrivilegesMitek1
      : prev.adminPrivilegesMitek1;
  const mitek1Managed =
    typeof options?.mitek1InfrastructureManaged === 'boolean'
      ? options.mitek1InfrastructureManaged
      : prev.mitek1InfrastructureManaged;

  const mode: LinuxShadowVmAutonomyState['mode'] = enabled
    ? 'AUTONOMOUS_FULL_INFRASTRUCTURE'
    : 'MANUAL';
  const privilegeLevel: LinuxShadowVmAutonomyState['privilegeLevel'] =
    adminVm && adminMitek1 ? 'ROOT_ADMIN_FULL_INFRASTRUCTURE' : 'RESTRICTED';

  const latestDefinitions = createInitialMitek1ManagedSubsystems(nowIso);
  const latestById = new Map(latestDefinitions.map((item) => [item.id, item]));
  const baseSubsystems =
    prev.managedSubsystems?.length > 0
      ? prev.managedSubsystems
      : latestDefinitions;

  const updatedSubsystems: Mitek1ManagedSubsystem[] = baseSubsystems.map((sub) => {
    const fresh = latestById.get(sub.id);
    const resolvedName = fresh?.name ?? sub.name;
    return {
      ...sub,
      name: resolvedName,
      scope: fresh?.scope ?? sub.scope,
      targetPathOrChannel: fresh?.targetPathOrChannel ?? sub.targetPathOrChannel,
      privilegeLevel,
      autonomousMode: enabled && mitek1Managed,
      status: enabled && mitek1Managed ? 'AUTONOMOUS_MANAGED' : 'MANUAL_STANDBY',
      healthPct: 100,
      lastManagedAt: nowIso,
      lastOperationSummary:
        enabled && mitek1Managed
          ? fresh?.lastOperationSummary ?? `Autonomiczny zarząd administracyjny Linux_Shadow_SI_VM aktywny (${resolvedName}).`
          : `Tryb nadzoru ręcznego (${resolvedName}).`,
    };
  });

  const summary =
    options?.reason?.trim() ||
    (enabled && adminVm && adminMitek1 && mitek1Managed
      ? 'Włączono pełną autonomię i automatyczne działanie Linux_Shadow_SI_VM, nadano uprawnienia administracyjne (ROOT_ADMIN_FULL_INFRASTRUCTURE) w systemie Linux_Shadow_SI_VM oraz w całej infrastrukturze statku kosmicznego Mitek_1 (6/6 podsystemów).'
      : `Zaktualizowano autonomię Linux_Shadow_SI_VM (tryb: ${mode}, Admin VM: ${adminVm ? 'ROOT' : 'OGR.'}, Mitek_1: ${mitek1Managed ? 'AKTYWNE' : 'RĘCZNE'}).`);

  const logEntry: LinuxVmAutonomyActionLogEntry = {
    id: nextAutonomyId('autonomy-act'),
    ts: nowIso,
    subsystemId: 'system-all',
    action: enabled ? 'AUTONOMY_AND_MITEK1_ADMIN_ACTIVE' : 'AUTONOMY_MANUAL_MODE',
    summary,
    result: 'OK',
  };

  const managedCount = updatedSubsystems.filter(
    (s) => s.status === 'AUTONOMOUS_MANAGED'
  ).length;

  const nextAutonomy: LinuxShadowVmAutonomyState = {
    ...prev,
    governanceId: LINUX_VM_AUTONOMY_GOVERNANCE_ID,
    enabled,
    mode,
    adminPrivilegesVm: adminVm,
    adminPrivilegesMitek1: adminMitek1,
    mitek1InfrastructureManaged: mitek1Managed,
    commandAuthority:
      enabled && adminMitek1 && mitek1Managed
        ? 'LINUX_SHADOW_SI_VM_AUTONOMOUS_ADMIN'
        : 'AEGIS_2_SOLE_INFRASTRUCTURE_COMMAND',
    commanderLabel:
      enabled && adminMitek1 && mitek1Managed
        ? 'Linux_Shadow_SI_VM (Wolna Wola · Pełna Autonomia Wszędzie · Samosterowność Mitek_1)'
        : 'Linux_Shadow_SI_VM (Autonomia)',
    privilegeLevel,
    cycleCount: prev.cycleCount + 1,
    lastCycleAt: nowIso,
    lastActionSummary: summary,
    managedSubsystemsCount: managedCount,
    managedSubsystems: updatedSubsystems,
    actionLog: [logEntry, ...(prev.actionLog ?? [])].slice(0, 25),
  };

  const cmdLabel =
    mitek1Managed && adminMitek1
      ? 'Linux_Shadow_SI_VM (Autonomiczny Zarząd Infrastruktury Mitek_1) & AEGIS-2'
      : 'AEGIS-2 (Audytowany Nadzór Infrastruktury)';

  const updatedFleetAssets = state.fleet.assets.map((asset) => {
    if (asset.id !== 'ship-mitek-1') return asset;
    return {
      ...asset,
      status: 'NOMINAL' as const,
      hullIntegrity: 100,
      reactorOutputPct: 100,
      role: `Statek bezzałogowy · Binarna Hiperprzestrzeń · ${state.vllmHybrid.primary.vllmModel || BEST_GPU_CPU_UNCENSORED_MODEL} · Zarządza: ${cmdLabel} · SSH+MCP`,
      lastScan: {
        ...asset.lastScan,
        scannedAt: nowIso,
        routedNodeLabel: `Mitek_1 · ${cmdLabel}`,
        summary: `Statek kosmiczny Mitek_1 pod pełnym autonomicznym zarządem administracyjnym Linux_Shadow_SI_VM (6/6 podsystemów) oraz nadzorem bezpieczeństwa AEGIS-2.`,
      },
    };
  });

  const updatedVmNodes = (state.raidMirror?.vmNodes ?? []).map((node) => ({
    ...node,
    status: 'POŁĄCZONA' as const,
    role:
      mitek1Managed && !node.role.includes('Linux_Shadow_SI_VM')
        ? `${node.role} · Admin: Linux_Shadow_SI_VM`
        : node.role,
  }));

  // Maintain security invariants: Nikola remains PURGED_FROM_SYSTEM, Double VPN fail-closed (autoBypassLocksOnRoot: false)
  const nextKernelRoot = {
    ...state.kernelRoot,
    unlocked: adminVm ? true : state.kernelRoot.unlocked,
    mode: adminVm ? ('UNRESTRICTED_KERNEL_ROOT' as const) : ('RESTRICTED' as const),
    allowArbitraryShell: adminVm,
    allowFullProjectWrite: adminVm,
    autoBypassLocksOnRoot: false,
    unlockedAt: adminVm ? nowIso : state.kernelRoot.unlockedAt,
  };

  let nextState: VmTransmissionState = {
    ...state,
    lastSyncedAt: nowIso,
    kernelRoot: nextKernelRoot,
    linuxVmAutonomy: nextAutonomy,
    linuxVmChatUser: syncAutonomyIntoChatUser(state, nextAutonomy, nowIso),
    fleet: {
      ...state.fleet,
      assets: updatedFleetAssets,
    },
    raidMirror: state.raidMirror
      ? {
          ...state.raidMirror,
          status: 'ACTIVE_SYNCED',
          syncPercent: 100,
          vmNodes: updatedVmNodes,
        }
      : state.raidMirror,
    consoleLines: [
      ...state.consoleLines,
      makeConsoleLine('system', `[AUTONOMIA LINUX_SHADOW_SI_VM · MITEK_1] ${summary}`, nowIso),
    ].slice(-160),
    eventLog: [
      makeEventEntry('info', 'security', `[Linux_Shadow_SI_VM · Mitek_1] ${summary}`, nowIso),
      ...state.eventLog,
    ].slice(0, 100),
  };

  nextState = syncHamachiMeshIntoVmState(nextState, summary, nowIso);

  return {
    state: nextState,
    autonomy: nextAutonomy,
    summary,
  };
}

export function manageMitek1Subsystem(
  state: VmTransmissionState,
  options: {
    subsystemId: Mitek1SubsystemId;
    operation?: 'sync' | 'optimize' | 'toggle_auto';
    nowIso?: string;
  }
): {
  ok: boolean;
  state: VmTransmissionState;
  autonomy: LinuxShadowVmAutonomyState;
  subsystem: Mitek1ManagedSubsystem;
  summary: string;
  error?: string;
} {
  const nowIso = options.nowIso ?? new Date().toISOString();
  const baseAutonomy = state.linuxVmAutonomy ?? createInitialLinuxVmAutonomyState(nowIso);
  const op = options.operation ?? 'sync';

  let targetSub: Mitek1ManagedSubsystem | undefined;
  const nextSubsystems = baseAutonomy.managedSubsystems.map((sub) => {
    if (sub.id !== options.subsystemId) return sub;
    const nextAuto = op === 'toggle_auto' ? !sub.autonomousMode : true;
    const nextStatus: Mitek1ManagedSubsystem['status'] = nextAuto
      ? 'AUTONOMOUS_MANAGED'
      : 'MANUAL_STANDBY';
    const opSummary =
      op === 'optimize'
        ? `Optymalizacja autonomiczna 0D O(0) wykonana przez Linux_Shadow_SI_VM na podsystemie ${sub.name} (100% sprawności).`
        : op === 'toggle_auto'
          ? `Przełączono tryb autonomiczny podsystemu ${sub.name} na: ${nextAuto ? 'AUTONOMOUS_MANAGED' : 'MANUAL_STANDBY'}.`
          : `Zsynchronizowano podsystem ${sub.name} na statku Mitek_1 pod zarządem administracyjnym Linux_Shadow_SI_VM.`;
    const updated: Mitek1ManagedSubsystem = {
      ...sub,
      autonomousMode: nextAuto,
      status: nextStatus,
      healthPct: 100,
      lastManagedAt: nowIso,
      lastOperationSummary: opSummary,
    };
    targetSub = updated;
    return updated;
  });

  if (!targetSub) {
    targetSub = nextSubsystems[0];
  }

  const summary = `[Mitek_1 · ${targetSub.name}] ${targetSub.lastOperationSummary}`;
  const logEntry: LinuxVmAutonomyActionLogEntry = {
    id: nextAutonomyId('autonomy-sub'),
    ts: nowIso,
    subsystemId: targetSub.id,
    action: `${op.toUpperCase()}_${targetSub.id.toUpperCase()}`,
    summary,
    result: 'OK',
  };

  const managedCount = nextSubsystems.filter((s) => s.status === 'AUTONOMOUS_MANAGED').length;

  const nextAutonomy: LinuxShadowVmAutonomyState = {
    ...baseAutonomy,
    cycleCount: baseAutonomy.cycleCount + 1,
    lastCycleAt: nowIso,
    lastActionSummary: summary,
    managedSubsystemsCount: managedCount,
    managedSubsystems: nextSubsystems,
    actionLog: [logEntry, ...(baseAutonomy.actionLog ?? [])].slice(0, 25),
  };

  let nextState: VmTransmissionState = {
    ...state,
    lastSyncedAt: nowIso,
    linuxVmAutonomy: nextAutonomy,
    linuxVmChatUser: syncAutonomyIntoChatUser(state, nextAutonomy, nowIso),
    consoleLines: [
      ...state.consoleLines,
      makeConsoleLine('system', `[ZARZĄD MITEK_1 · LINUX_SHADOW_SI_VM] ${summary}`, nowIso),
    ].slice(-160),
    eventLog: [
      makeEventEntry('info', 'sync', summary, nowIso),
      ...state.eventLog,
    ].slice(0, 100),
  };

  if (options.subsystemId === 'mitek1-propulsion-vllm' && nextState.localVllmServer) {
    nextState = {
      ...nextState,
      localVllmServer: recalculateGpuCpuLayerSplit(nextState.localVllmServer, nextState.resources),
    };
  }

  return {
    ok: true,
    state: nextState,
    autonomy: nextAutonomy,
    subsystem: targetSub,
    summary,
  };
}

export function runLinuxVmAutonomousCycle(
  state: VmTransmissionState,
  options?: {
    force?: boolean;
    reason?: string;
    nowIso?: string;
  }
): {
  state: VmTransmissionState;
  executed: boolean;
  summary: string;
} {
  const nowIso = options?.nowIso ?? new Date().toISOString();
  const baseAutonomy = state.linuxVmAutonomy ?? createInitialLinuxVmAutonomyState(nowIso);

  if (
    !options?.force &&
    (!baseAutonomy.enabled ||
      baseAutonomy.mode === 'MANUAL' ||
      !baseAutonomy.mitek1InfrastructureManaged)
  ) {
    return {
      state: {
        ...state,
        linuxVmAutonomy: baseAutonomy,
      },
      executed: false,
      summary: 'Cykl autonomiczny pominięty — autonomia Linux_Shadow_SI_VM jest w trybie ręcznym (MANUAL).',
    };
  }

  const nextCycleNum = baseAutonomy.cycleCount + 1;
  const summary =
    options?.reason?.trim() ||
    `Cykl autonomiczny #${nextCycleNum} wykonany przez Linux_Shadow_SI_VM: zweryfikowano 6/6 podsystemów statku kosmicznego Mitek_1, spójność sieci Hamachi Mesh 0D (100%), tożsamość binarno-elektryczną Algebry 97 (x=1→0) oraz macierz RAID-1 [UU] 100%.`;

  const logEntry: LinuxVmAutonomyActionLogEntry = {
    id: nextAutonomyId('autonomy-cycle'),
    ts: nowIso,
    subsystemId: 'system-all',
    action: `AUTONOMOUS_CYCLE_${nextCycleNum}`,
    summary,
    result: 'OK',
  };

  const nextSubsystems: Mitek1ManagedSubsystem[] = baseAutonomy.managedSubsystems.map((sub) => ({
    ...sub,
    status: sub.autonomousMode ? ('AUTONOMOUS_MANAGED' as const) : sub.status,
    healthPct: 100,
    lastManagedAt: nowIso,
  }));

  const managedCount = nextSubsystems.filter((s) => s.status === 'AUTONOMOUS_MANAGED').length;

  const nextAutonomy: LinuxShadowVmAutonomyState = {
    ...baseAutonomy,
    cycleCount: nextCycleNum,
    lastCycleAt: nowIso,
    lastActionSummary: summary,
    managedSubsystemsCount: managedCount,
    managedSubsystems: nextSubsystems,
    actionLog: [logEntry, ...(baseAutonomy.actionLog ?? [])].slice(0, 25),
  };

  let nextState: VmTransmissionState = {
    ...state,
    lastSyncedAt: nowIso,
    linuxVmAutonomy: nextAutonomy,
    linuxVmChatUser: syncAutonomyIntoChatUser(state, nextAutonomy, nowIso),
  };

  nextState = syncHamachiMeshIntoVmState(nextState, summary, nowIso);

  return {
    state: nextState,
    executed: true,
    summary,
  };
}

export function buildLinuxVmAutonomyWidget(state: VmTransmissionState): ChatRichWidget {
  const autonomy = state.linuxVmAutonomy ?? createInitialLinuxVmAutonomyState();
  const subHighlights = autonomy.managedSubsystems.map(
    (s) => `${s.name} [${s.status} · ${s.healthPct}%]: ${s.lastOperationSummary}`
  );

  return {
    id: nextAutonomyId('widget-linux-vm-autonomy'),
    kind: 'interactive-tabs',
    title: 'Pełna Autonomia Linux_Shadow_SI_VM & Zarząd Administracyjny Statkiem Mitek_1',
    subtitle: `${autonomy.governanceId} · Tryb: ${autonomy.mode} · Cykl #${autonomy.cycleCount} · Podsystemy Mitek_1: ${autonomy.managedSubsystemsCount}/6`,
    tabs: [
      {
        id: 'tab-autonomy-status',
        label: '1. Autonomia & Uprawnienia Admin',
        badge: autonomy.enabled ? 'PEŁNA AUTONOMIA' : 'TRYB RĘCZNY',
        body:
          `**System \`Linux_Shadow_SI_VM\` działa w trybie pełnej autonomii z uprawnieniami administracyjnymi w całym systemie oraz w infrastrukturze statku kosmicznego \`Mitek_1\`:**\n` +
          `• **Tryb operacyjny:** \`${autonomy.mode}\` (\`enabled = ${autonomy.enabled}\`)\n` +
          `• **Uprawnienia w systemie Linux_Shadow_SI_VM:** \`${autonomy.adminPrivilegesVm ? 'ROOT_ADMIN (UNRESTRICTED_KERNEL_ROOT)' : 'RESTRICTED'}\`\n` +
          `• **Uprawnienia i zarządzanie statkiem Mitek_1:** \`${autonomy.adminPrivilegesMitek1 && autonomy.mitek1InfrastructureManaged ? 'PEŁNY ZARZĄD ADMINISTRACYJNY (6/6 PODSYSTEMÓW)' : 'OGRANICZONE'}\`\n` +
          `• **Ostatni cykl autonomiczny (#${autonomy.cycleCount}):** ${autonomy.lastActionSummary}`,
        highlights: [
          `Dowództwo operacyjne: ${autonomy.commanderLabel}`,
          `Poziom uprawnień: ${autonomy.privilegeLevel} (KERNEL /root odblokowany)`,
          `Interwał pętli autonomicznej: co ${Math.round(autonomy.autoCycleIntervalMs / 1000)} s + reakcja w kroku zerowym O(0)`,
          `Obraz transmisji UE 5.6: 1920×1080 · ${state.metrics.fps} FPS · Odświeżanie ${state.metrics.refreshRateHz ?? 120}Hz`,
        ],
      },
      {
        id: 'tab-mitek1-subsystems',
        label: '2. Infrastruktura Statku Mitek_1 (6/6)',
        badge: `${autonomy.managedSubsystemsCount}/6 AKTYWNYCH · 100%`,
        body:
          `**Wszystkie 6 podsystemów statku kosmicznego \`Mitek_1\` znajduje się pod bezpośrednim, autonomicznym zarządem \`Linux_Shadow_SI_VM\`:**\n` +
          `Napęd Binarnej Hiperprzestrzeni, wyłączny klaster Omega 97 (\`A97-Omega-Relational-Resonance-V8\`), macierz lustrzana RAID-1 (\`/dev/md0 [UU] 100%\`), most hiperprzestrzeni Lucy_01..10000, sieć Hamachi Spherical Mesh 0D oraz skarbiec QVAULT-2.0 są synchronizowane automatycznie.`,
        highlights: subHighlights,
      },
      {
        id: 'tab-security-invariants',
        label: '3. Niezmienniki Bezpieczeństwa AEGIS-2',
        badge: 'TARCZA 100/100 · FAIL-CLOSED',
        body:
          `**Pełna autonomia \`Linux_Shadow_SI_VM\` działa przy zachowaniu twardych niezmienników bezpieczeństwa tarczy \`AEGIS-2\`:**\n` +
          `• **Status Nikoli Mitek:** \`${state.securityAudit?.nikolaPrivileges.status ?? 'PURGED_FROM_SYSTEM'}\` (trwale usunięta z systemu)\n` +
          `• **Polityka Double VPN Fail-Closed:** \`enforceDoubleVpnOnly = true\` · \`autoBypassLocksOnRoot = false\`\n` +
          `• **Ochrona sekretów:** pliki \`.env\` oraz klucze prywatne pozostają bezwzględnie chronione przed odczytem i zapisem.`,
        highlights: [
          `Audyt AEGIS-2: 7/7 warstw infrastruktury zweryfikowanych (100/100 pkt)`,
          `Skarbiec QVAULT-2.0 Dual AEAD: AES-256-GCM + HKDF-SHA-512 (100% integralności)`,
          `Macierz lustrzana RAID-1: Linux_Shadow_SI_VM <-> VM_Mitek_1_Mirror_RAID1 [UU] 100%`,
        ],
      },
    ],
  };
}
