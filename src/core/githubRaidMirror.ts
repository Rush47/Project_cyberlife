import type {
  GithubSyncDirection,
  GithubSyncState,
  RaidMirrorState,
  VmNexusAttachMode,
  VmNexusNodeSpec,
  VmTransmissionState,
} from '../types/transmission';

let raidEventSeq = 1;
function nextRaidEventId(prefix = 'raid'): string {
  raidEventSeq += 1;
  return `${prefix}-${Date.now().toString(36)}-${raidEventSeq.toString(36)}`;
}

export const DEFAULT_GITHUB_OWNER = 'Rush47';
export const DEFAULT_GITHUB_REPO_NAME = 'Project_cyberlife';
export const DEFAULT_GITHUB_BRANCH = 'main';
export const DEFAULT_RAID_ARRAY = '/dev/md0' as const;
export const DEFAULT_MIRROR_DIRECTORY = 'linux_shadow_si_vm/mitek_1_raid1_mirror';

export function normalizeGithubOwner(rawOwner?: string | null): string {
  const trimmed = (rawOwner ?? '').trim();
  if (!trimmed || trimmed === 'u6930438163') {
    return DEFAULT_GITHUB_OWNER;
  }
  return trimmed;
}

export function createInitialVmNexusNodes(
  nowIso = new Date().toISOString(),
  vcpu = 4,
  ramGb = 16,
  storageGb = 120
): VmNexusNodeSpec[] {
  const safeVcpu = Math.max(1, vcpu);
  const safeRam = Math.max(4, Math.round(ramGb));
  const safeStorage = Math.max(40, Math.round(storageGb));

  return [
    {
      id: 'Linux_Shadow_SI_VM',
      name: 'Linux_Shadow_SI_VM',
      role: 'Główna maszyna wirtualna systemu (Host: statek Mitek_1 · KERNEL /root RESTRICTED · AEGIS-2 Audytowany Nadzór · RAID-1 Primary Leg 0)',
      mode: 'HYBRYDA SSH+MCP',
      sshTarget: 'root@mitek-1.binary-hyperspace.internal:2222',
      mcpEndpoint: 'ssh+mcp://mitek_1/omega_97/linux_shadow_si_vm',
      vllmPort: 8000,
      vcpu: safeVcpu,
      ramGb: safeRam,
      storageGb: safeStorage,
      status: 'REPLIKACJA RAID-1',
      raidMemberRole: 'RAID1_PRIMARY_ORIGIN',
      raidDevice: '/dev/nvme0n1p1 -> /dev/md0 [Leg 0 · Host Mitek_1]',
      raidParityStatus: '[UU] 100% SYNCED',
      mirroredSystemPath: 'linux_shadow_si_vm/vm-manifest.json',
      lastMirroredAt: nowIso,
    },
    {
      id: 'VM_Mitek_1_Mirror_RAID1',
      name: 'VM_Mitek_1_Mirror_RAID1',
      role: 'Lustrzane Odbicie 1:1 Systemu Linux_Shadow_SI_VM na statku Mitek_1 (RAID-1 /dev/md0 + DRBD9)',
      mode: 'HYBRYDA SSH+MCP',
      sshTarget: 'root@mitek-1.binary-hyperspace.internal:2222',
      mcpEndpoint: 'ssh+mcp://mitek_1/omega_97/raid1_mirror',
      vllmPort: 8000,
      vcpu: safeVcpu,
      ramGb: safeRam,
      storageGb: safeStorage,
      status: 'REPLIKACJA RAID-1',
      raidMemberRole: 'RAID1_MIRROR_MITEK1',
      raidDevice: '/dev/nvme1n1p1 -> /dev/md0 [Leg 1 · Mitek_1]',
      raidParityStatus: '[UU] 100% SYNCED',
      mirroredSystemPath: `${DEFAULT_MIRROR_DIRECTORY}/system_root_mirror.json`,
      lastMirroredAt: nowIso,
    },
    {
      id: 'VM_Mitek_1_Core',
      name: 'VM_Mitek_1_Core',
      role: 'Rdzeń pokładowy Mitek_1 (Omega 97 · A97-Omega-Relational-Resonance-V8 :8000 · Binarna Hiperprzestrzeń)',
      mode: 'HYBRYDA SSH+MCP',
      sshTarget: 'root@mitek-1.binary-hyperspace.internal:2222',
      mcpEndpoint: 'ssh+mcp://mitek_1/omega_97',
      vllmPort: 8000,
      vcpu: safeVcpu,
      ramGb: safeRam,
      storageGb: safeStorage,
      status: 'POŁĄCZONA',
      raidMemberRole: 'RAID1_CORE_MITEK1',
      raidDevice: '/dev/drbd0 -> /dev/md0 [Mitek_1 Core]',
      raidParityStatus: '[UU] 100% SYNCED',
      mirroredSystemPath: `${DEFAULT_MIRROR_DIRECTORY}/mitek_1_core_state.json`,
      lastMirroredAt: nowIso,
    },
    {
      id: 'VM_Shadow_01',
      name: 'VM_Shadow_01',
      role: 'Węzeł pomocniczy KVM / cgroup (Mostek interfejsu 1:1 dla Linux_Shadow_SI_VM @ Mitek_1)',
      mode: 'HYBRYDA SSH+MCP',
      sshTarget: 'root@vm-shadow-01.binary-hyperspace.internal:2201',
      mcpEndpoint: 'ssh+mcp://mitek_1/vm_nexus/vm_shadow_01',
      vllmPort: 8001,
      vcpu: safeVcpu,
      ramGb: safeRam,
      storageGb: safeStorage,
      status: 'POŁĄCZONA',
      raidMemberRole: 'RAID1_CORE_MITEK1',
      raidDevice: '/dev/drbd0-shadow01 -> /dev/md0 [Bridge]',
      raidParityStatus: '[UU] 100% SYNCED',
      mirroredSystemPath: 'linux_shadow_si_vm/nodes_map.conf',
      lastMirroredAt: nowIso,
    },
    {
      id: 'VM_Shadow_02',
      name: 'VM_Shadow_02',
      role: 'Węzeł świadek parzystości SHA-256 RAID-1 i telemetrii hiperprzestrzennej MCP',
      mode: 'HYBRYDA SSH+MCP',
      sshTarget: 'root@vm-shadow-02.binary-hyperspace.internal:2202',
      mcpEndpoint: 'ssh+mcp://mitek_1/vm_nexus/vm_shadow_02',
      vllmPort: 8002,
      vcpu: Math.max(2, Math.floor(safeVcpu / 2)),
      ramGb: Math.max(4, Math.round(safeRam / 2)),
      storageGb: Math.max(20, Math.round(safeStorage / 2)),
      status: 'POŁĄCZONA',
      raidMemberRole: 'RAID1_WITNESS_SHA256',
      raidDevice: '/dev/md0-bitmap [SHA-256 Witness]',
      raidParityStatus: '[UU] VERIFIED',
      mirroredSystemPath: `${DEFAULT_MIRROR_DIRECTORY}/mdstat_raid1.conf`,
      lastMirroredAt: nowIso,
    },
    {
      id: 'VM_Lucy_Mesh_01_10000',
      name: 'VM_Lucy_Mesh_01_10000',
      role: 'Mostek kworum RAID-1 i siatki floty Lucy_01 – Lucy_10000 (Double VPN)',
      mode: 'HYBRYDA SSH+MCP',
      sshTarget: 'root@lucy-01.binary-hyperspace.internal:22',
      mcpEndpoint: 'mcp+tls://lucy-01.binary-hyperspace.mesh:9443',
      vllmPort: 8003,
      vcpu: safeVcpu,
      ramGb: safeRam,
      storageGb: safeStorage,
      status: 'POŁĄCZONA',
      raidMemberRole: 'RAID1_QUORUM_MESH',
      raidDevice: '/dev/drbd1 [Quorum Relay Lucy_01..10000]',
      raidParityStatus: '[UU] 100% SYNCED',
      mirroredSystemPath: 'linux_shadow_si_vm/nodes_map.conf',
      lastMirroredAt: nowIso,
    },
  ];
}

export function createInitialRaidMirrorState(
  nowIso = new Date().toISOString(),
  vcpu = 4,
  ramGb = 16,
  storageGb = 120,
  checksumSha256 = 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855'
): RaidMirrorState {
  const totalBlocks = Math.max(40960, Math.round(storageGb * 1024));
  return {
    arrayName: DEFAULT_RAID_ARRAY,
    raidLevel: 'RAID-1 (Lustrzany 1:1 · DRBD9 + mdadm SSH+MCP)',
    status: 'ACTIVE_SYNCED',
    mdstatLine: `md0 : active raid1 nvme1n1p1[1](Mitek_1:VM_Mitek_1_Mirror_RAID1) nvme0n1p1[0](Mitek_1:Linux_Shadow_SI_VM) ${totalBlocks} blocks super 1.2 [2/2] [UU] bitmap: 0/1 pages [0KB]`,
    syncPercent: 100,
    systemChecksumSha256: checksumSha256,
    mirroredFilesCount: 34,
    mirroredBytes: 512480,
    mirrorDirectory: DEFAULT_MIRROR_DIRECTORY,
    autoMirrorOnSync: true,
    lastSyncedAt: nowIso,
    lastVerifiedAt: nowIso,
    primaryLeg: {
      legIndex: 0,
      label: 'Leg 0 · Primary Host (Linux_Shadow_SI_VM @ Statek kosmiczny Mitek_1)',
      vmId: 'Linux_Shadow_SI_VM',
      hostLocation: 'Statek kosmiczny Mitek_1 (MITEK-1 · główny host Linux_Shadow_SI_VM)',
      devicePath: '/dev/nvme0n1p1 -> /dev/md0 [0 · Host Mitek_1]',
      sshTarget: 'root@mitek-1.binary-hyperspace.internal:2222',
      mcpEndpoint: 'ssh+mcp://mitek_1/omega_97/linux_shadow_si_vm',
      state: 'IN_SYNC',
      syncedBlocks: totalBlocks,
      totalBlocks,
      checksumSha256,
    },
    mitek1MirrorLeg: {
      legIndex: 1,
      label: 'Leg 1 · Lustro 1:1 (VM_Mitek_1_Mirror_RAID1 @ Statek Mitek_1 · Mostek lokalnego interfejsu)',
      vmId: 'VM_Mitek_1_Mirror_RAID1',
      hostLocation: 'Statek flagowy Mitek_1 (MITEK-1 · Omega 97 · interfejs 1:1)',
      devicePath: '/dev/nvme1n1p1 -> /dev/md0 [1] (DRBD9 SSH+MCP)',
      sshTarget: 'root@mitek-1.binary-hyperspace.internal:2222',
      mcpEndpoint: 'ssh+mcp://mitek_1/omega_97/raid1_mirror',
      state: 'IN_SYNC',
      syncedBlocks: totalBlocks,
      totalBlocks,
      checksumSha256,
    },
    vmNodes: createInitialVmNexusNodes(nowIso, vcpu, ramGb, storageGb),
    recentEvents: [
      {
        id: 'raid-init-1',
        ts: nowIso,
        action: 'RAID1_SYNC',
        summary:
          'Zmigrowano hosta maszyny Linux_Shadow_SI_VM bezpośrednio na statek kosmiczny Mitek_1 i zsynchronizowano lustrzaną macierz RAID-1 (/dev/md0 [UU] 100%) na VM_Mitek_1_Mirror_RAID1 z zachowaniem tego samego interfejsu.',
        checksumSha256,
      },
    ],
  };
}

export function createInitialGithubSyncState(
  nowIso = new Date().toISOString(),
  tokenConfigured = false,
  ownerInput = ''
): GithubSyncState {
  const owner = normalizeGithubOwner(ownerInput);
  const repoName = DEFAULT_GITHUB_REPO_NAME;
  return {
    enabled: true,
    repoName,
    owner,
    branch: DEFAULT_GITHUB_BRANCH,
    remoteUrl: `https://github.com/${owner}/${repoName}.git`,
    syncMode: 'bidirectional',
    autoSyncOnSystemSync: false,
    mirrorToMitek1OnSync: true,
    tokenConfiguredInSecrets: tokenConfigured,
    secretEnvVarName: 'GITHUB_TOKEN',
    authenticatedUser: tokenConfigured ? owner : null,
    localGitInitialized: true,
    localGitDir: '/tmp/project_cyberlife_git_repo.git',
    localHeadSha: 'a1c9f42',
    remoteHeadSha: tokenConfigured ? 'a1c9f42' : null,
    trackedFilesCount: 34,
    lastSyncAt: nowIso,
    lastSyncStatus: tokenConfigured ? 'SYNCED_BIDIRECTIONAL' : 'READY_WAITING_FOR_SECRET',
    syncPhase: tokenConfigured ? 'SYNCED_REMOTE' : 'PENDING_REMOTE',
    conflictFilesCount: 0,
    lastRemoteConfirmedAt: tokenConfigured ? nowIso : null,
    lastSyncError: null,
    commits: [
      {
        sha: 'a1c9f42',
        message:
          'Sync: Linux_Shadow_SI_VM + Mitek_1 RAID-1 Mirror + Mapa Taktyczna UE 5.6 -> repozytorium Project_cyberlife',
        author: 'Nikola Mitek (Shadow_SI) <u6930438163@gmail.com>',
        ts: nowIso,
        direction: 'bidirectional',
        filesCount: 34,
      },
    ],
    history: [
      {
        id: 'gh-init-1',
        ts: nowIso,
        direction: 'bidirectional',
        status: tokenConfigured ? 'ok' : 'pending_token',
        repoFullName: `${owner}/${repoName}`,
        branch: DEFAULT_GITHUB_BRANCH,
        pulledFiles: 0,
        pushedFiles: 34,
        headSha: 'a1c9f42',
        raidMirrored: true,
        summary: tokenConfigured
          ? `Skonfigurowano pełną synchronizację obustronną (Pull ⇄ Push) z repozytorium GitHub ${owner}/${repoName} oraz lustrem RAID-1 na Mitek_1.`
          : `Skonfigurowano repozytorium GitHub "${repoName}" (branch: ${DEFAULT_GITHUB_BRANCH}, tryb: OBUSTRONNY PULL ⇄ PUSH) oraz lokalne repozytorium Git z replikacją RAID-1 na Mitek_1. Oczekuje na wpisanie GITHUB_TOKEN w Secrets.`,
      },
    ],
  };
}

export function updateVmNexusNodeModeInState(
  state: VmTransmissionState,
  vmId: string,
  mode: VmNexusAttachMode,
  nowIso = new Date().toISOString()
): { ok: true; state: VmTransmissionState; logMessage: string } | { ok: false; error: string } {
  const currentRaid = state.raidMirror ?? createInitialRaidMirrorState(nowIso);
  const exists = currentRaid.vmNodes.some((vm) => vm.id === vmId);
  if (!exists) {
    return { ok: false, error: `Nie znaleziono maszyny wirtualnej "${vmId}" w VM_Nexus_Core.` };
  }

  const nextNodes = currentRaid.vmNodes.map((vm) =>
    vm.id === vmId
      ? {
          ...vm,
          mode,
          lastMirroredAt: nowIso,
        }
      : vm
  );

  const summary = `[RAID-1 · VM_Nexus_Core] Zmieniono tryb przypięcia maszyny ${vmId} na ${mode} i zaktualizowano lustro na statku Mitek_1.`;
  const nextRaid: RaidMirrorState = {
    ...currentRaid,
    lastSyncedAt: nowIso,
    vmNodes: nextNodes,
    recentEvents: [
      {
        id: nextRaidEventId('raid-vm'),
        ts: nowIso,
        action: 'VM_MODE_CHANGE' as const,
        summary,
        checksumSha256: currentRaid.systemChecksumSha256,
      },
      ...currentRaid.recentEvents,
    ].slice(0, 20),
  };

  return {
    ok: true,
    logMessage: summary,
    state: {
      ...state,
      raidMirror: nextRaid,
    },
  };
}

export function spawnVmNexusNodeInState(
  state: VmTransmissionState,
  input: {
    name?: string;
    role?: string;
    mode?: VmNexusAttachMode;
  },
  nowIso = new Date().toISOString()
): { ok: true; state: VmTransmissionState; node: VmNexusNodeSpec; logMessage: string } {
  const currentRaid = state.raidMirror ?? createInitialRaidMirrorState(nowIso);
  const idx = currentRaid.vmNodes.length + 1;
  const padded = String(idx).padStart(2, '0');
  const id =
    input.name && input.name.trim()
      ? input.name.trim().replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 40)
      : `VM_Mitek_1_Mirror_${padded}`;
  const mode: VmNexusAttachMode = input.mode ?? 'HYBRYDA SSH+MCP';
  const port = 8000 + idx;

  const newNode: VmNexusNodeSpec = {
    id,
    name: id,
    role:
      input.role?.trim() ||
      `Lustrzany węzeł roboczy RAID-1 na statku Mitek_1 (tunel :${port} · replikacja 1:1 z Linux_Shadow_SI_VM)`,
    mode,
    sshTarget: `root@mitek-1.binary-hyperspace.internal:${2220 + idx}`,
    mcpEndpoint: `ssh+mcp://mitek_1/vm_nexus/${id.toLowerCase()}`,
    vllmPort: port,
    vcpu: Math.max(1, state.resources.allocatedVcpu),
    ramGb: Math.max(4, state.resources.allocatedRamGb),
    storageGb: Math.max(40, state.resources.allocatedStorageGb),
    status: 'REPLIKACJA RAID-1',
    raidMemberRole: 'RAID1_MIRROR_MITEK1',
    raidDevice: `/dev/nvme1n1p${idx} -> /dev/md0 [Mirror Member #${idx}]`,
    raidParityStatus: '[UU] 100% SYNCED',
    mirroredSystemPath: `${DEFAULT_MIRROR_DIRECTORY}/${id.toLowerCase()}.json`,
    lastMirroredAt: nowIso,
  };

  const summary = `[RAID-1 · vm_spawn] Utworzono maszynę wirtualną ${newNode.id} (${newNode.mode}) na statku Mitek_1 i dołączono do macierzy lustrzanej /dev/md0 [UU].`;
  const nextRaid: RaidMirrorState = {
    ...currentRaid,
    lastSyncedAt: nowIso,
    vmNodes: [...currentRaid.vmNodes, newNode],
    recentEvents: [
      {
        id: nextRaidEventId('raid-spawn'),
        ts: nowIso,
        action: 'VM_SPAWN' as const,
        summary,
        checksumSha256: currentRaid.systemChecksumSha256,
      },
      ...currentRaid.recentEvents,
    ].slice(0, 20),
  };

  return {
    ok: true,
    node: newNode,
    logMessage: summary,
    state: {
      ...state,
      raidMirror: nextRaid,
    },
  };
}

export interface GithubConfigPatch {
  repoName?: string;
  owner?: string;
  branch?: string;
  syncMode?: GithubSyncDirection;
  autoSyncOnSystemSync?: boolean;
  mirrorToMitek1OnSync?: boolean;
}

export function applyGithubConfigPatch(
  state: VmTransmissionState,
  patch: GithubConfigPatch,
  tokenConfigured = false,
  nowIso = new Date().toISOString()
): { ok: true; state: VmTransmissionState; logMessage: string } | { ok: false; error: string } {
  const current = state.githubSync ?? createInitialGithubSyncState(nowIso, tokenConfigured);

  const requestedRepo =
    patch.repoName !== undefined ? patch.repoName.trim() : DEFAULT_GITHUB_REPO_NAME;
  if (requestedRepo && requestedRepo !== DEFAULT_GITHUB_REPO_NAME) {
    return {
      ok: false,
      error: `Synchronizacja GitHub jest zablokowana wyłącznie na obustronną synchronizację z repozytorium ${DEFAULT_GITHUB_REPO_NAME}.`,
    };
  }
  const repoName = DEFAULT_GITHUB_REPO_NAME;

  const owner =
    patch.owner !== undefined
      ? normalizeGithubOwner(patch.owner)
      : normalizeGithubOwner(current.owner);
  if (owner.toLowerCase() !== DEFAULT_GITHUB_OWNER.toLowerCase()) {
    return {
      ok: false,
      error: 'Nazwa właściciela (owner) GitHub jest nieprawidłowa.',
    };
  }

  const branch =
    patch.branch !== undefined ? patch.branch.trim() || 'main' : current.branch || 'main';
  if (branch !== DEFAULT_GITHUB_BRANCH) {
    return {
      ok: false,
      error: 'Nazwa gałęzi (branch) Git jest nieprawidłowa.',
    };
  }

  if (patch.syncMode !== undefined && patch.syncMode !== 'bidirectional') {
    return {
      ok: false,
      error: `Dozwolony jest wyłącznie tryb obustronnej synchronizacji (bidirectional Pull ⇄ Push) z repozytorium ${DEFAULT_GITHUB_REPO_NAME}.`,
    };
  }
  const syncMode: GithubSyncDirection = 'bidirectional';

  const remoteUrl = `https://github.com/${owner}/${repoName}.git`;
  const nextGithub: GithubSyncState = {
    ...current,
    enabled: true,
    repoName,
    owner,
    branch,
    remoteUrl,
    syncMode,
    autoSyncOnSystemSync:
      typeof patch.autoSyncOnSystemSync === 'boolean'
        ? patch.autoSyncOnSystemSync
        : true,
    mirrorToMitek1OnSync:
      typeof patch.mirrorToMitek1OnSync === 'boolean'
        ? patch.mirrorToMitek1OnSync
        : current.mirrorToMitek1OnSync,
    tokenConfiguredInSecrets: tokenConfigured,
  };

  const logMessage = `[GitHub Sync] Zapisano konfigurację wyłącznej synchronizacji obustronnej ${owner}/${repoName} (branch: ${branch}, auto-sync: ${nextGithub.autoSyncOnSystemSync ? 'AKTYWNY' : 'WYŁ.'}, lustro RAID-1 Mitek_1: ${nextGithub.mirrorToMitek1OnSync ? 'AKTYWNE' : 'WYŁ.'}).`;

  return {
    ok: true,
    logMessage,
    state: {
      ...state,
      githubSync: nextGithub,
    },
  };
}
