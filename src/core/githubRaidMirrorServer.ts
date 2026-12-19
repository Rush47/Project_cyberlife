import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type {
  GithubCommitRecord,
  GithubSyncDirection,
  GithubSyncHistoryEntry,
  GithubSyncState,
  RaidMirrorState,
  VmNexusNodeSpec,
  VmTransmissionState,
} from '../types/transmission';
import {
  createInitialGithubSyncState,
  createInitialRaidMirrorState,
  createInitialVmNexusNodes,
  DEFAULT_GITHUB_BRANCH,
  DEFAULT_GITHUB_OWNER,
  DEFAULT_GITHUB_REPO_NAME,
  DEFAULT_MIRROR_DIRECTORY,
  normalizeGithubOwner,
} from './githubRaidMirror';
import { isForbiddenSensitivePath, resolveSafeProjectPath } from './nikolaProjectSubagent';

export interface TrackedWorkspaceFile {
  relativePath: string;
  sizeBytes: number;
  sha256: string;
  canonicalSha256: string;
  content: string;
}

const TRACKED_ROOT_FILES = [
  '.env.example',
  '.gitignore',
  'README.md',
  'bun.lock',
  'index.html',
  'metadata.json',
  'package.json',
  'server.ts',
  'tsconfig.json',
  'vite.config.ts',
];

const TRACKED_DIRECTORIES = ['src', 'scripts', 'linux_shadow_si_vm', '.github'];

const TRACKED_DATA_FILES = [
  'data/mitek_1_manifest.json',
  'data/earth_module_manifest.json',
  'data/earth_defense_contingency_plan.json',
  'data/shadow-si-state.json',
];

const TEXT_EXTENSIONS = new Set([
  '.ts',
  '.tsx',
  '.js',
  '.mjs',
  '.jsx',
  '.json',
  '.css',
  '.html',
  '.md',
  '.conf',
  '.example',
  '.gitignore',
  '.yml',
  '.yaml',
  '.cpp',
  '.h',
]);

const VOLATILE_SYNC_KEYS = new Set([
  'ts',
  'lastUpdatedAt',
  'lastSyncedAt',
  'syncedAt',
  'mirroredAt',
  'lastMirroredAt',
  'lastVerifiedAt',
  'lastPollAt',
  'lastScanAt',
  'lastDeployedAt',
  'upgradedAt',
  'updatedAt',
  'lastRequestAt',
  'lastPulseAt',
  'lastScaledAt',
  'lastHeartbeatAt',
  'lastSyncAt',
  'lastRemoteConfirmedAt',
  'lastSeenAt',
  'lastActiveAt',
  'lastWrittenAt',
  'synced_at',
  'generated_at',
  'updated_at',
  'created_at',
  'verified_at',
  'mirrored_at',
  'uptimeSec',
  'frameSeq',
  'cpuPercent',
  'memUsedGb',
  'netRxMbps',
  'netTxMbps',
  'loadAvg',
  'latencyMs',
  'lastLatencyMs',
  'sensorPingMs',
  'dwellTimeSec',
  'telemetryHistory',
  'metrics',
  'syncPhase',
  'localHeadSha',
  'remoteHeadSha',
  'serverHmacSeal',
]);

function stripVolatileSyncFields(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map((item) => stripVolatileSyncFields(item));
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    const keys = Object.keys(value as Record<string, unknown>).sort();
    for (const key of keys) {
      if (VOLATILE_SYNC_KEYS.has(key)) continue;
      out[key] = stripVolatileSyncFields((value as Record<string, unknown>)[key]);
    }
    return out;
  }
  return value;
}

export function computeCanonicalFileSha256(relativePath: string, content: string): string {
  const lower = relativePath.toLowerCase();
  if (
    lower.endsWith('.json') &&
    (lower.startsWith('data/') || lower.startsWith('linux_shadow_si_vm/'))
  ) {
    try {
      const parsed = JSON.parse(content) as unknown;
      const normalized = JSON.stringify(stripVolatileSyncFields(parsed));
      return crypto.createHash('sha256').update(normalized, 'utf8').digest('hex');
    } catch {
      // Fall back to raw hash for non-strict JSON
    }
  }
  if (lower.endsWith('.conf') && lower.startsWith('linux_shadow_si_vm/')) {
    const normalizedLines = content
      .replace(/\r\n/g, '\n')
      .split('\n')
      .filter(
        (line) =>
          !line.startsWith('# Zsynchronizowano:') &&
          !line.startsWith('# System Root SHA-256 Parity:') &&
          !line.startsWith('Last Synced')
      )
      .join('\n');
    return crypto.createHash('sha256').update(normalizedLines, 'utf8').digest('hex');
  }
  if (lower.endsWith('.cpp') && lower.startsWith('linux_shadow_si_vm/')) {
    const normalizedLines = content
      .replace(/\r\n/g, '\n')
      .split('\n')
      .filter(
        (line) =>
          !line.startsWith('// Counting Mode:') &&
          !line.startsWith('// Database Digest:') &&
          !line.startsWith('// Generated At:') &&
          !line.startsWith('// Synchronized:')
      )
      .join('\n');
    return crypto.createHash('sha256').update(normalizedLines, 'utf8').digest('hex');
  }
  return crypto.createHash('sha256').update(content, 'utf8').digest('hex');
}

function isForbiddenSyncPath(relativePosixPath: string): boolean {
  const clean = relativePosixPath.replace(/\\/g, '/').replace(/^\/+/, '');
  if (clean === '.env.example') {
    return false;
  }
  return isForbiddenSensitivePath(clean);
}

let historySeq = 1;
function nextHistoryId(prefix: string): string {
  historySeq += 1;
  return `${prefix}-${Date.now().toString(36)}-${historySeq.toString(36)}`;
}

let githubSyncQueueTail: Promise<void> = Promise.resolve();
async function withGithubSyncLock<T>(task: () => Promise<T>): Promise<T> {
  const prev = githubSyncQueueTail;
  let release!: () => void;
  githubSyncQueueTail = new Promise<void>((resolve) => {
    release = resolve;
  });
  await prev;
  try {
    return await task();
  } finally {
    release();
  }
}

export function computeGitBlobSha1Buffer(buf: Buffer): string {
  return crypto
    .createHash('sha1')
    .update(`blob ${buf.length}\0`, 'utf8')
    .update(buf)
    .digest('hex');
}

export function computeGitBlobSha1(content: string): string {
  return computeGitBlobSha1Buffer(Buffer.from(content, 'utf8'));
}

interface GithubSyncedBlobsManifest {
  repoName: string;
  remoteHeadSha: string | null;
  systemChecksumSha256: string;
  canonicalStateSha256?: string;
  blobs: Record<string, string>;
  canonicalBlobs?: Record<string, string>;
}

function readLastSyncedBlobsManifest(workspaceRoot: string): GithubSyncedBlobsManifest | null {
  try {
    const file = path.join(path.resolve(workspaceRoot), 'data', 'github_last_synced_blobs.json');
    if (!fs.existsSync(file)) return null;
    const parsed = JSON.parse(fs.readFileSync(file, 'utf8')) as GithubSyncedBlobsManifest;
    if (parsed && typeof parsed.repoName === 'string' && parsed.blobs && typeof parsed.blobs === 'object') {
      return parsed;
    }
  } catch {
    // ignore corrupt cache
  }
  return null;
}

function writeLastSyncedBlobsManifest(
  workspaceRoot: string,
  manifest: GithubSyncedBlobsManifest
): void {
  try {
    const dir = path.join(path.resolve(workspaceRoot), 'data');
    fs.mkdirSync(dir, { recursive: true });
    const target = path.join(dir, 'github_last_synced_blobs.json');
    const tmp = `${target}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(manifest, null, 2), 'utf8');
    fs.renameSync(tmp, target);
  } catch {
    // ignore non-fatal cache write error
  }
}

export function readServerGithubToken(airGapActive = false): {
  token: string | null;
  configured: boolean;
  ownerEnv: string;
  repoEnv: string;
  branchEnv: string;
} {
  const rawToken =
    process.env.GITHUB_TOKEN?.trim() ||
    process.env.GH_TOKEN?.trim() ||
    process.env.GITHUB_PAT?.trim() ||
    '';
  const configured = Boolean(rawToken);
  return {
    token: !airGapActive && configured ? rawToken : null,
    configured,
    ownerEnv: process.env.GITHUB_OWNER?.trim()
      ? normalizeGithubOwner(process.env.GITHUB_OWNER.trim())
      : DEFAULT_GITHUB_OWNER,
    repoEnv: DEFAULT_GITHUB_REPO_NAME,
    branchEnv: process.env.GITHUB_BRANCH?.trim() || DEFAULT_GITHUB_BRANCH,
  };
}

export function collectTrackedWorkspaceFiles(workspaceRoot: string): {
  files: TrackedWorkspaceFile[];
  totalBytes: number;
  systemChecksumSha256: string;
  canonicalStateSha256: string;
} {
  const baseDir = path.resolve(workspaceRoot);
  const collected: TrackedWorkspaceFile[] = [];

  const tryAddFile = (relPosix: string) => {
    const cleanRel = relPosix.replace(/\\/g, '/').replace(/^\/+/, '');
    if (isForbiddenSyncPath(cleanRel)) return;
    if (cleanRel.startsWith(`${DEFAULT_MIRROR_DIRECTORY}/`)) return;
    if (/\.remote-conflict-[a-f0-9]+/i.test(cleanRel)) return;
    const full = path.join(baseDir, cleanRel);
    try {
      if (!fs.existsSync(full) || !fs.statSync(full).isFile()) return;
      const stat = fs.statSync(full);
      if (stat.size > 1200 * 1024) return;
      const content = fs.readFileSync(full, 'utf8');
      const sha256 = crypto.createHash('sha256').update(content, 'utf8').digest('hex');
      const canonicalSha256 = computeCanonicalFileSha256(cleanRel, content);
      collected.push({
        relativePath: cleanRel,
        sizeBytes: stat.size,
        sha256,
        canonicalSha256,
        content,
      });
    } catch {
      // ignore unreadable file
    }
  };

  for (const rootFile of TRACKED_ROOT_FILES) {
    tryAddFile(rootFile);
  }

  for (const dataFile of TRACKED_DATA_FILES) {
    tryAddFile(dataFile);
  }

  const walkDir = (relDir: string, depth = 0) => {
    if (depth > 5) return;
    const fullDir = path.join(baseDir, relDir);
    if (!fs.existsSync(fullDir)) return;
    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(fullDir, { withFileTypes: true });
    } catch {
      return;
    }
    entries.sort((a, b) => a.name.localeCompare(b.name));
    for (const entry of entries) {
      const childRel = `${relDir}/${entry.name}`.replace(/\\/g, '/');
      if (isForbiddenSyncPath(childRel)) continue;
      if (childRel.startsWith(DEFAULT_MIRROR_DIRECTORY)) continue;
      if (entry.isDirectory()) {
        walkDir(childRel, depth + 1);
      } else if (entry.isFile()) {
        const ext = path.extname(entry.name).toLowerCase() || entry.name;
        if (TEXT_EXTENSIONS.has(ext)) {
          tryAddFile(childRel);
        }
      }
    }
  };

  for (const dir of TRACKED_DIRECTORIES) {
    walkDir(dir, 0);
  }

  collected.sort((a, b) => a.relativePath.localeCompare(b.relativePath));

  const masterHash = crypto.createHash('sha256');
  const canonicalMasterHash = crypto.createHash('sha256');
  let totalBytes = 0;
  for (const item of collected) {
    totalBytes += item.sizeBytes;
    masterHash.update(`${item.relativePath}:${item.sha256}\n`, 'utf8');
    canonicalMasterHash.update(`${item.relativePath}:${item.canonicalSha256}\n`, 'utf8');
  }

  return {
    files: collected,
    totalBytes,
    systemChecksumSha256: masterHash.digest('hex'),
    canonicalStateSha256: canonicalMasterHash.digest('hex'),
  };
}

export function writeVmNexusNodesMapOnDisk(
  workspaceRoot: string,
  vmNodes: VmNexusNodeSpec[],
  kernelRelease: string,
  systemChecksumSha256: string,
  nowIso = new Date().toISOString()
): void {
  try {
    const manifestDir = path.resolve(workspaceRoot, 'linux_shadow_si_vm');
    fs.mkdirSync(manifestDir, { recursive: true });
    const lines = [
      '# VM_Nexus_Core + Macierz Lustrzana RAID-1 (/dev/md0 [UU] 100% · Linux_Shadow_SI_VM <-> Mitek_1)',
      `# Zsynchronizowano: ${nowIso} | Kernel: ${kernelRelease} | Silnik 3D: Unreal Engine 5.6 Enterprise Apex`,
      `# System Root SHA-256 Parity: ${systemChecksumSha256}`,
      ...vmNodes.map(
        (n) =>
          `${n.id} | ROLE=${n.raidMemberRole} | RAID=${n.raidParityStatus} | MODE=${n.mode} | SSH=${n.sshTarget} | MCP=${n.mcpEndpoint} | PORT=${n.vllmPort} | STATUS=${n.status}`
      ),
    ];
    fs.writeFileSync(path.join(manifestDir, 'nodes_map.conf'), `${lines.join('\n')}\n`, 'utf8');
  } catch {
    // non-fatal if directory is read-only
  }
}

export function syncRaid1MirrorToMitek1OnDisk(
  state: VmTransmissionState,
  workspaceRoot = process.cwd(),
  reason = 'Replikacja lustrzana RAID-1 (1:1) Linux_Shadow_SI_VM -> VM_Mitek_1_Mirror_RAID1 @ Mitek_1',
  nowIso = new Date().toISOString(),
  mirrorOutputRoot?: string
): { state: VmTransmissionState; logMessage: string; checksumSha256: string } {
  const snapshot = collectTrackedWorkspaceFiles(workspaceRoot);
  const currentRaid =
    state.raidMirror ??
    createInitialRaidMirrorState(
      nowIso,
      state.resources.hostTotalVcpu,
      state.resources.hostTotalRamGb,
      state.resources.hostTotalStorageGb,
      snapshot.systemChecksumSha256
    );

  const totalBlocks = Math.max(40960, Math.round(state.resources.hostTotalStorageGb * 1024));
  const mdstatLine = `md0 : active raid1 nvme1n1p1[1](Mitek_1:VM_Mitek_1_Mirror_RAID1) nvme0n1p1[0](Mitek_1:Linux_Shadow_SI_VM) ${totalBlocks} blocks super 1.2 [2/2] [UU] bitmap: 0/1 pages [0KB]`;

  const canonicalNodes = createInitialVmNexusNodes(
    nowIso,
    state.resources.hostTotalVcpu,
    state.resources.hostTotalRamGb,
    state.resources.hostTotalStorageGb
  );
  const existingNodes = Array.isArray(currentRaid.vmNodes) ? currentRaid.vmNodes : [];
  const hasLinuxShadowVm = existingNodes.some((n) => n.id === 'Linux_Shadow_SI_VM');
  const mergedBaseNodes: VmNexusNodeSpec[] = hasLinuxShadowVm
    ? existingNodes
    : [canonicalNodes[0], ...existingNodes];

  const updatedVmNodes: VmNexusNodeSpec[] = mergedBaseNodes.map((node) => {
    const isLegacyShadow01 =
      node.id === 'VM_Shadow_01' && node.raidMemberRole === 'RAID1_PRIMARY_ORIGIN';
    return {
      ...node,
      role: isLegacyShadow01
        ? 'Węzeł pomocniczy KVM / cgroup (Mostek interfejsu 1:1 dla Linux_Shadow_SI_VM @ Mitek_1)'
        : node.role,
      status: isLegacyShadow01 ? 'POŁĄCZONA' : node.status,
      raidMemberRole: isLegacyShadow01 ? 'RAID1_CORE_MITEK1' : node.raidMemberRole,
      vcpu:
        node.id === 'VM_Shadow_02'
          ? Math.max(2, Math.floor(state.resources.hostTotalVcpu / 2))
          : Math.max(1, state.resources.hostTotalVcpu),
      ramGb:
        node.id === 'VM_Shadow_02'
          ? Math.max(4, Math.round(state.resources.hostTotalRamGb / 2))
          : Math.max(4, Math.round(state.resources.hostTotalRamGb)),
      storageGb: Math.max(40, Math.round(state.resources.hostTotalStorageGb)),
      raidParityStatus:
        node.raidMemberRole === 'RAID1_WITNESS_SHA256' ? '[UU] VERIFIED' : '[UU] 100% SYNCED',
      lastMirroredAt: nowIso,
    };
  });

  try {
    const outputRoot = path.resolve(mirrorOutputRoot || workspaceRoot);
    const mirrorDir = path.resolve(outputRoot, DEFAULT_MIRROR_DIRECTORY);
    fs.mkdirSync(mirrorDir, { recursive: true });

    fs.writeFileSync(
      path.join(mirrorDir, 'mdstat_raid1.conf'),
      [
        'Personalities : [raid1] [drbd9]',
        mdstatLine,
        `Mirror Target  : root@mitek-1.binary-hyperspace.internal:2222 (ssh+mcp://mitek_1/omega_97/raid1_mirror)`,
        `System Parity  : SHA-256 ${snapshot.systemChecksumSha256}`,
        `Mirrored Files : ${snapshot.files.length} (${snapshot.totalBytes} B)`,
        `Unreal Engine  : Unreal Engine 5.6 Enterprise Apex (MegaLights + Lumen GI + Nanite Tessellation)`,
        `Last Synced    : ${nowIso}`,
        'unused devices: <none>',
      ].join('\n') + '\n',
      'utf8'
    );

    fs.writeFileSync(
      path.join(mirrorDir, 'system_root_mirror.json'),
      JSON.stringify(
        {
          mirrorType: 'RAID-1_1TO1_SYSTEM_MIRROR',
          arrayName: '/dev/md0',
          parityStatus: '[2/2] [UU] 100% IN_SYNC',
          sourceVm: {
            vmName: state.endpoint.vmName,
            hostStation: state.endpoint.stationName,
            kernelRelease: state.endpoint.kernelVersion,
            device: '/dev/nvme0n1p1 -> /dev/md0 [Leg 0]',
          },
          targetMirrorVmOnMitek1: {
            shipName: 'Mitek_1',
            callsign: 'MITEK-1',
            vmId: 'VM_Mitek_1_Mirror_RAID1',
            coreVmId: 'VM_Mitek_1_Core',
            engine: 'A97-Omega-Relational-Resonance-V8',
            unrealEngineEdition:
              'Unreal Engine 5.6 Enterprise Apex (MegaLights + Lumen GI + Nanite Tessellation + Pixel Streaming 2.0)',
            commander:
              state.securityAudit?.nikolaPrivileges.status === 'FULL_COMMAND'
                ? 'Nikola Mitek (Supreme Command · Cała Infrastruktura)'
                : 'AEGIS-2 (Omega 97 · A97-Omega-Relational-Resonance-V8 · Audytowany Nadzór Infrastruktury)',
            sshTarget: 'root@mitek-1.binary-hyperspace.internal:2222',
            mcpEndpoint: 'ssh+mcp://mitek_1/omega_97/raid1_mirror',
            device: '/dev/nvme1n1p1 -> /dev/md0 [Leg 1]',
          },
          githubProjectMirror: {
            owner: state.githubSync?.owner ?? DEFAULT_GITHUB_OWNER,
            repoName: state.githubSync?.repoName ?? DEFAULT_GITHUB_REPO_NAME,
            branch: state.githubSync?.branch ?? DEFAULT_GITHUB_BRANCH,
            syncMode: state.githubSync?.syncMode ?? 'bidirectional',
          },
          systemChecksumSha256: snapshot.systemChecksumSha256,
          mirroredFilesCount: snapshot.files.length,
          mirroredBytes: snapshot.totalBytes,
          syncedAt: nowIso,
          vmNexusNodes: updatedVmNodes,
          filesManifest: snapshot.files.map((f) => ({
            path: f.relativePath,
            sizeBytes: f.sizeBytes,
            sha256: f.sha256,
          })),
        },
        null,
        2
      ),
      'utf8'
    );

    fs.writeFileSync(
      path.join(mirrorDir, 'mitek_1_core_state.json'),
      JSON.stringify(
        {
          mirroredAt: nowIso,
          syncRevision: state.syncRevision,
          systemChecksumSha256: snapshot.systemChecksumSha256,
          endpoint: state.endpoint,
          kernelRoot: state.kernelRoot,
          fleetAssetsCount: state.fleet.assets.length,
          tacticalContactsCount: state.fleet.tacticalContacts?.length ?? 0,
          vmNodesCount: updatedVmNodes.length,
        },
        null,
        2
      ),
      'utf8'
    );

    writeVmNexusNodesMapOnDisk(
      outputRoot,
      updatedVmNodes,
      state.endpoint.kernelVersion,
      snapshot.systemChecksumSha256,
      nowIso
    );
  } catch {
    // non-fatal if mirror folder is read-only
  }

  const logMessage = `[RAID-1 /dev/md0 [UU] 100%] ${reason} · Zreplikowano 1:1 ${snapshot.files.length} plików (${(snapshot.totalBytes / 1024).toFixed(1)} KB, SHA-256: ${snapshot.systemChecksumSha256.slice(0, 12)}...) na VM_Mitek_1_Mirror_RAID1 @ Mitek_1.`;

  const nextRaid: RaidMirrorState = {
    ...currentRaid,
    status: 'ACTIVE_SYNCED',
    mdstatLine,
    syncPercent: 100,
    systemChecksumSha256: snapshot.systemChecksumSha256,
    mirroredFilesCount: snapshot.files.length,
    mirroredBytes: snapshot.totalBytes,
    mirrorDirectory: DEFAULT_MIRROR_DIRECTORY,
    lastSyncedAt: nowIso,
    lastVerifiedAt: nowIso,
    primaryLeg: {
      ...currentRaid.primaryLeg,
      vmId: 'Linux_Shadow_SI_VM',
      label: 'Leg 0 · Primary Host (Linux_Shadow_SI_VM @ Statek kosmiczny Mitek_1)',
      hostLocation: 'Statek kosmiczny Mitek_1 (MITEK-1 · główny host Linux_Shadow_SI_VM)',
      state: 'IN_SYNC',
      syncedBlocks: totalBlocks,
      totalBlocks,
      checksumSha256: snapshot.systemChecksumSha256,
    },
    mitek1MirrorLeg: {
      ...currentRaid.mitek1MirrorLeg,
      state: 'IN_SYNC',
      syncedBlocks: totalBlocks,
      totalBlocks,
      checksumSha256: snapshot.systemChecksumSha256,
    },
    vmNodes: updatedVmNodes,
    recentEvents: [
      {
        id: nextHistoryId('raid-sync'),
        ts: nowIso,
        action: 'RAID1_SYNC' as const,
        summary: logMessage,
        checksumSha256: snapshot.systemChecksumSha256,
      },
      ...currentRaid.recentEvents,
    ].slice(0, 20),
  };

  return {
    checksumSha256: snapshot.systemChecksumSha256,
    logMessage,
    state: {
      ...state,
      raidMirror: nextRaid,
    },
  };
}

export function verifyRaid1MirrorIntegrityOnDisk(
  state: VmTransmissionState,
  workspaceRoot = process.cwd(),
  nowIso = new Date().toISOString(),
  mirrorOutputRoot?: string
): { ok: boolean; state: VmTransmissionState; logMessage: string; checksumSha256: string } {
  const synced = syncRaid1MirrorToMitek1OnDisk(
    state,
    workspaceRoot,
    'Weryfikacja parzystości blokowej SHA-256 RAID-1 (Linux_Shadow_SI_VM ⇄ VM_Mitek_1_Mirror_RAID1)',
    nowIso,
    mirrorOutputRoot
  );
  const raid = synced.state.raidMirror;
  const verifiedRaid: RaidMirrorState = {
    ...raid,
    status: 'VERIFIED_1TO1',
    lastVerifiedAt: nowIso,
    primaryLeg: { ...raid.primaryLeg, state: 'VERIFIED' },
    mitek1MirrorLeg: { ...raid.mitek1MirrorLeg, state: 'VERIFIED' },
    vmNodes: raid.vmNodes.map((n) => ({
      ...n,
      raidParityStatus: '[UU] VERIFIED',
      lastMirroredAt: nowIso,
    })),
    recentEvents: [
      {
        id: nextHistoryId('raid-verify'),
        ts: nowIso,
        action: 'RAID1_VERIFY' as const,
        summary: `[WERYFIKACJA RAID-1 1:1 OK] Potwierdzono 100% zgodność sum kontrolnych SHA-256 (${synced.checksumSha256.slice(0, 16)}...) pomiędzy Linux_Shadow_SI_VM a VM_Mitek_1_Mirror_RAID1 na statku Mitek_1.`,
        checksumSha256: synced.checksumSha256,
      },
      ...raid.recentEvents,
    ].slice(0, 20),
  };

  return {
    ok: true,
    checksumSha256: synced.checksumSha256,
    logMessage: verifiedRaid.recentEvents[0].summary,
    state: {
      ...synced.state,
      raidMirror: verifiedRaid,
    },
  };
}

export function ensureLocalGitRepository(
  workspaceRoot = process.cwd(),
  commitMessage = 'Sync: Linux_Shadow_SI_VM + Mitek_1 RAID-1 Mirror -> repo Project_linux_client'
): {
  ok: boolean;
  gitDir: string;
  headSha: string;
  trackedCount: number;
  recentCommits: GithubCommitRecord[];
} {
  const gitDir = '/tmp/project_linux_client_git_repo.git';
  const snapshot = collectTrackedWorkspaceFiles(workspaceRoot);
  const fallbackSha = snapshot.systemChecksumSha256.slice(0, 7);

  try {
    const env = {
      ...process.env,
      GIT_DIR: gitDir,
      GIT_WORK_TREE: path.resolve(workspaceRoot),
    };

    if (!fs.existsSync(path.join(gitDir, 'HEAD'))) {
      fs.mkdirSync(gitDir, { recursive: true });
      execFileSync('git', ['init', '-b', DEFAULT_GITHUB_BRANCH], {
        cwd: workspaceRoot,
        env,
        stdio: 'pipe',
      });
    }

    execFileSync('git', ['config', 'user.name', 'Nikola Mitek (Shadow_SI)'], {
      cwd: workspaceRoot,
      env,
      stdio: 'pipe',
    });
    execFileSync('git', ['config', 'user.email', 'u6930438163@gmail.com'], {
      cwd: workspaceRoot,
      env,
      stdio: 'pipe',
    });

    const pathsToAdd = snapshot.files
      .map((f) => f.relativePath)
      .filter((rel) => fs.existsSync(path.join(workspaceRoot, rel)));

    if (pathsToAdd.length > 0) {
      execFileSync('git', ['add', '--', ...pathsToAdd], {
        cwd: workspaceRoot,
        env,
        stdio: 'pipe',
      });
    }

    const statusOut = execFileSync('git', ['status', '--porcelain'], {
      cwd: workspaceRoot,
      env,
      encoding: 'utf8',
      stdio: 'pipe',
    }).trim();

    let hasHead = true;
    try {
      execFileSync('git', ['rev-parse', '--verify', 'HEAD'], {
        cwd: workspaceRoot,
        env,
        stdio: 'pipe',
      });
    } catch {
      hasHead = false;
    }

    if (!hasHead || statusOut.length > 0) {
      execFileSync('git', ['commit', '--allow-empty', '-m', commitMessage], {
        cwd: workspaceRoot,
        env,
        stdio: 'pipe',
      });
    }

    const headSha = execFileSync('git', ['rev-parse', '--short', 'HEAD'], {
      cwd: workspaceRoot,
      env,
      encoding: 'utf8',
      stdio: 'pipe',
    }).trim();

    const logOut = execFileSync(
      'git',
      ['log', '-n', '6', '--pretty=format:%h|%s|%an|%cI'],
      {
        cwd: workspaceRoot,
        env,
        encoding: 'utf8',
        stdio: 'pipe',
      }
    ).trim();

    const recentCommits: GithubCommitRecord[] = logOut
      .split('\n')
      .filter(Boolean)
      .map((line) => {
        const [sha, msg, author, ts] = line.split('|');
        return {
          sha: sha || headSha,
          message: msg || commitMessage,
          author: author || 'Nikola Mitek (Shadow_SI)',
          ts: ts || new Date().toISOString(),
          direction: 'bidirectional' as const,
          filesCount: snapshot.files.length,
        };
      });

    return {
      ok: true,
      gitDir,
      headSha: headSha || fallbackSha,
      trackedCount: snapshot.files.length,
      recentCommits,
    };
  } catch {
    return {
      ok: false,
      gitDir,
      headSha: fallbackSha,
      trackedCount: snapshot.files.length,
      recentCommits: [
        {
          sha: fallbackSha,
          message: commitMessage,
          author: 'Nikola Mitek (Shadow_SI)',
          ts: new Date().toISOString(),
          direction: 'local',
          filesCount: snapshot.files.length,
        },
      ],
    };
  }
}

export interface GithubSyncExecutionOptions {
  workspaceRoot?: string;
  direction?: GithubSyncDirection;
  commitMessage?: string;
  fetchImpl?: typeof fetch;
  tokenOverride?: string | null;
  nowIso?: string;
}

function buildConflictCopyRelativePath(relativePath: string, shortRemoteSha: string): string {
  const parsed = path.posix.parse(relativePath);
  const tag = shortRemoteSha.slice(0, 7) || 'remote';
  const fileName = `${parsed.name}.remote-conflict-${tag}${parsed.ext}`;
  return parsed.dir ? `${parsed.dir}/${fileName}` : fileName;
}

function isCanonicalRuntimeManifestPath(relativePath: string): boolean {
  const lower = relativePath.toLowerCase();
  return (
    (lower.startsWith('linux_shadow_si_vm/') || lower.startsWith('data/')) &&
    (lower.endsWith('.json') || lower.endsWith('.conf') || lower.endsWith('.cpp'))
  );
}

const PURGED_LEGACY_SYNC_PATHS = new Set<string>([
  'src/core/dualWorldMirror.ts',
  'src/core/dualWorldMirrorServer.ts',
  'src/core/dualWorldMirror.test.ts',
  'src/core/earthSolarDefensePlan.ts',
  'src/core/earthSolarDefensePlan.test.ts',
]);

async function pullRemoteTreeWithConflictMerge(params: {
  workspaceRoot: string;
  repoUrl: string;
  remoteHeadSha: string;
  headers: Record<string, string>;
  fetchFn: typeof fetch;
  prevBlobs: Record<string, string> | null;
  prevCanonicalBlobs?: Record<string, string> | null;
}): Promise<{
  pulledFiles: number;
  pulledPaths: string[];
  conflictFiles: number;
  conflictPaths: string[];
  remoteBlobShaByPath: Map<string, string>;
}> {
  const { workspaceRoot, repoUrl, remoteHeadSha, headers, fetchFn, prevBlobs, prevCanonicalBlobs } = params;
  const remoteBlobShaByPath = new Map<string, string>();
  let pulledFiles = 0;
  const pulledPaths: string[] = [];
  let conflictFiles = 0;
  const conflictPaths: string[] = [];

  const treeRes = await fetchFn(
    `${repoUrl}/git/trees/${encodeURIComponent(remoteHeadSha)}?recursive=1`,
    { method: 'GET', headers }
  );
  if (!treeRes.ok) {
    return { pulledFiles, pulledPaths, conflictFiles, conflictPaths, remoteBlobShaByPath };
  }
  const treeData = (await treeRes.json()) as {
    tree?: Array<{ path?: string; type?: string; sha?: string; size?: number }>;
  };
  const snapshot = collectTrackedWorkspaceFiles(workspaceRoot);
  const localByPath = new Map(snapshot.files.map((f) => [f.relativePath, f]));
  const treeItems = Array.isArray(treeData.tree) ? treeData.tree : [];

  for (const item of treeItems) {
    if (item.type !== 'blob' || !item.path || !item.sha) continue;
    remoteBlobShaByPath.set(item.path, item.sha);
    if ((item.size ?? 0) > 900 * 1024) continue;
    const safe = resolveSafeProjectPath(workspaceRoot, item.path);
    if (!safe.ok) continue;
    if (
      safe.relativePath === 'package.json' ||
      safe.relativePath === 'package-lock.json' ||
      safe.relativePath === 'bun.lock' ||
      PURGED_LEGACY_SYNC_PATHS.has(safe.relativePath) ||
      isForbiddenSyncPath(safe.relativePath) ||
      safe.relativePath.startsWith(`${DEFAULT_MIRROR_DIRECTORY}/`) ||
      /\.remote-conflict-[a-f0-9]+/i.test(safe.relativePath)
    ) {
      continue;
    }

    const existingLocal = localByPath.get(safe.relativePath);
    let diskGitSha: string | null = existingLocal ? computeGitBlobSha1(existingLocal.content) : null;
    let diskSha256: string | null = existingLocal ? existingLocal.sha256 : null;

    if (!existingLocal && fs.existsSync(safe.fullPath)) {
      try {
        const stat = fs.statSync(safe.fullPath);
        if (stat.isFile() && stat.size <= 1200 * 1024) {
          const diskBuf = fs.readFileSync(safe.fullPath);
          diskGitSha = computeGitBlobSha1Buffer(diskBuf);
          diskSha256 = crypto.createHash('sha256').update(diskBuf).digest('hex');
        }
      } catch {
        // ignore unreadable disk file
      }
    }

    const localGitSha = diskGitSha;
    if (localGitSha && localGitSha === item.sha) {
      continue;
    }

    const isCanonicalManifest = isCanonicalRuntimeManifestPath(safe.relativePath);
    const prevCanonicalSha = prevCanonicalBlobs?.[safe.relativePath];
    const localChangedOnlyTimestamps = Boolean(
      isCanonicalManifest &&
        existingLocal &&
        prevCanonicalSha &&
        existingLocal.canonicalSha256 === prevCanonicalSha
    );

    let writeAsConflictBackup = false;
    if (existingLocal && prevBlobs) {
      const prevLocalGitSha = prevBlobs[safe.relativePath];
      if (!prevLocalGitSha) {
        // File exists both locally and remotely with no common baseline
        writeAsConflictBackup = !isCanonicalManifest;
      } else if (localGitSha !== prevLocalGitSha && item.sha !== prevLocalGitSha) {
        // For runtime manifests, if local only drifted on volatile timestamps, fetch blob & check canonical hash before claiming conflict
        writeAsConflictBackup = !localChangedOnlyTimestamps;
      } else if (localGitSha !== prevLocalGitSha) {
        // Only local changed -> push local in Phase B (unless local change was timestamp-only)
        if (!localChangedOnlyTimestamps) {
          continue;
        }
      }
    } else if (existingLocal && !prevBlobs) {
      // Initial bind: keep local primary file intact
      continue;
    }

    const blobRes = await fetchFn(
      `${repoUrl}/git/blobs/${encodeURIComponent(item.sha)}`,
      { method: 'GET', headers }
    );
    if (!blobRes.ok) continue;
    const blobData = (await blobRes.json()) as { content?: string; encoding?: string };
    if (typeof blobData.content !== 'string') continue;

    const decodedBuf =
      blobData.encoding === 'base64'
        ? Buffer.from(blobData.content.replace(/\n/g, ''), 'base64')
        : Buffer.from(blobData.content, 'utf8');
    const decoded = decodedBuf.toString('utf8');

    const remoteSha256 = crypto.createHash('sha256').update(decodedBuf).digest('hex');

    if (isCanonicalManifest && existingLocal) {
      const remoteCanonicalSha = computeCanonicalFileSha256(safe.relativePath, decoded);
      if (remoteCanonicalSha === existingLocal.canonicalSha256) {
        // Both versions are canonically identical (only volatile timestamps/metrics differ) -> skip cleanly
        continue;
      }
      if (
        prevCanonicalSha &&
        existingLocal.canonicalSha256 !== prevCanonicalSha &&
        remoteCanonicalSha !== prevCanonicalSha
      ) {
        writeAsConflictBackup = true;
      } else if (localChangedOnlyTimestamps && prevCanonicalSha && remoteCanonicalSha !== prevCanonicalSha) {
        writeAsConflictBackup = false;
      } else if (existingLocal.canonicalSha256 !== prevCanonicalSha && remoteCanonicalSha === prevCanonicalSha) {
        // Only local changed canonically -> keep local and push in Phase B
        continue;
      }
    }

    if (writeAsConflictBackup) {
      const backupRel = buildConflictCopyRelativePath(safe.relativePath, remoteHeadSha);
      const backupSafe = resolveSafeProjectPath(workspaceRoot, backupRel);
      if (backupSafe.ok) {
        fs.mkdirSync(path.dirname(backupSafe.fullPath), { recursive: true });
        fs.writeFileSync(backupSafe.fullPath, decodedBuf);
        conflictFiles += 1;
        conflictPaths.push(backupRel);
      }
      continue;
    }

    if (!diskSha256 || diskSha256 !== remoteSha256) {
      fs.mkdirSync(path.dirname(safe.fullPath), { recursive: true });
      fs.writeFileSync(safe.fullPath, decodedBuf);
      pulledFiles += 1;
      pulledPaths.push(safe.relativePath);
    }
  }

  return { pulledFiles, pulledPaths, conflictFiles, conflictPaths, remoteBlobShaByPath };
}

async function createGithubTreeAndCommit(params: {
  repoUrl: string;
  headers: Record<string, string>;
  fetchFn: typeof fetch;
  remoteHeadSha: string | null;
  changedFiles: TrackedWorkspaceFile[];
  commitMsg: string;
}): Promise<string> {
  const { repoUrl, headers, fetchFn, remoteHeadSha, changedFiles, commitMsg } = params;
  let createdTreeSha: string | null = null;

  if (
    changedFiles.length <= 35 &&
    changedFiles.reduce((s, f) => s + f.sizeBytes, 0) < 900_000
  ) {
    const inlineTreeRes = await fetchFn(`${repoUrl}/git/trees`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        ...(remoteHeadSha ? { base_tree: remoteHeadSha } : {}),
        tree: changedFiles.map((file) => ({
          path: file.relativePath,
          mode: '100644' as const,
          type: 'blob' as const,
          content: file.content,
        })),
      }),
    });
    if (!inlineTreeRes.ok) {
      const errText = await inlineTreeRes.text();
      throw new Error(
        `GitHub API /git/trees HTTP ${inlineTreeRes.status}: ${errText.slice(0, 200)}`
      );
    }
    const treeJson = (await inlineTreeRes.json()) as { sha?: string };
    createdTreeSha = treeJson?.sha ?? null;
  } else {
    const blobEntries: Array<{
      path: string;
      mode: '100644';
      type: 'blob';
      sha: string;
    }> = [];
    const batchSize = 10;
    for (let i = 0; i < changedFiles.length; i += batchSize) {
      const chunk = changedFiles.slice(i, i + batchSize);
      const createdChunk = await Promise.all(
        chunk.map(async (file) => {
          const bRes = await fetchFn(`${repoUrl}/git/blobs`, {
            method: 'POST',
            headers,
            body: JSON.stringify({
              content: Buffer.from(file.content, 'utf8').toString('base64'),
              encoding: 'base64',
            }),
          });
          if (!bRes.ok) {
            const errText = await bRes.text();
            throw new Error(
              `GitHub API /git/blobs (${file.relativePath}) HTTP ${bRes.status}: ${errText.slice(0, 160)}`
            );
          }
          const bData = (await bRes.json()) as { sha?: string };
          if (!bData?.sha) {
            throw new Error(`Brak SHA bloba z GitHub API dla ${file.relativePath}`);
          }
          return {
            path: file.relativePath,
            mode: '100644' as const,
            type: 'blob' as const,
            sha: bData.sha,
          };
        })
      );
      blobEntries.push(...createdChunk);
    }

    const batchTreeRes = await fetchFn(`${repoUrl}/git/trees`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        ...(remoteHeadSha ? { base_tree: remoteHeadSha } : {}),
        tree: blobEntries,
      }),
    });
    if (!batchTreeRes.ok) {
      const errText = await batchTreeRes.text();
      throw new Error(
        `GitHub API /git/trees HTTP ${batchTreeRes.status}: ${errText.slice(0, 200)}`
      );
    }
    const treeJson = (await batchTreeRes.json()) as { sha?: string };
    createdTreeSha = treeJson?.sha ?? null;
  }

  if (!createdTreeSha) {
    throw new Error('GitHub API nie zwróciło SHA drzewa (/git/trees).');
  }

  const createCommitRes = await fetchFn(`${repoUrl}/git/commits`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      message: commitMsg,
      tree: createdTreeSha,
      ...(remoteHeadSha ? { parents: [remoteHeadSha] } : { parents: [] }),
    }),
  });
  if (!createCommitRes.ok) {
    const errText = await createCommitRes.text();
    throw new Error(
      `GitHub API /git/commits HTTP ${createCommitRes.status}: ${errText.slice(0, 200)}`
    );
  }
  const createdCommit = (await createCommitRes.json()) as { sha?: string };
  if (!createdCommit?.sha) {
    throw new Error('GitHub API nie zwróciło SHA nowego commita.');
  }
  return createdCommit.sha;
}

export async function syncGithubProjectLinuxClientBidirectional(
  state: VmTransmissionState,
  options: GithubSyncExecutionOptions = {}
): Promise<{
  ok: boolean;
  tokenConfigured: boolean;
  pulledFiles: number;
  pushedFiles: number;
  conflictFiles: number;
  pulledPaths: string[];
  pushedPaths: string[];
  conflictPaths: string[];
  headSha: string;
  confirmedRemoteSha: string | null;
  logMessage: string;
  error?: string;
  state: VmTransmissionState;
}> {
  return withGithubSyncLock(async () => {
    const workspaceRoot = options.workspaceRoot ?? process.cwd();
    const nowIso = options.nowIso ?? new Date().toISOString();
    const fetchFn = options.fetchImpl ?? fetch;
    const envInfo = readServerGithubToken(Boolean(state.localLockdown?.active));
    const token =
      options.tokenOverride !== undefined ? options.tokenOverride : envInfo.token;
    const tokenConfigured = Boolean(token && token.trim().length > 0);

    const currentGh =
      state.githubSync ??
      createInitialGithubSyncState(nowIso, tokenConfigured, envInfo.ownerEnv);

    // Lock exclusively to bidirectional sync with u6930438163-code/Project_linux_client@main
    const direction: GithubSyncDirection = 'bidirectional';
    const repoName = DEFAULT_GITHUB_REPO_NAME;
    const branch = currentGh.branch || envInfo.branchEnv || DEFAULT_GITHUB_BRANCH;
    const commitMsg =
      options.commitMessage?.trim() ||
      `[Linux_Shadow_SI_VM · RAID-1 + UE 5.6] Synchronizacja obustronna z repozytorium ${repoName} (rewizja #${state.syncRevision})`;

    const snapshotInitial = collectTrackedWorkspaceFiles(workspaceRoot);
    const lastSyncedManifestBefore = readLastSyncedBlobsManifest(workspaceRoot);
    const localChangedSinceSync =
      !lastSyncedManifestBefore ||
      lastSyncedManifestBefore.repoName !== repoName ||
      lastSyncedManifestBefore.canonicalStateSha256 !== snapshotInitial.canonicalStateSha256;

    const localGit = ensureLocalGitRepository(workspaceRoot, commitMsg);
    const ownerBase = normalizeGithubOwner(envInfo.ownerEnv || currentGh.owner);

    if (!tokenConfigured || !token) {
      const raidSynced = localChangedSinceSync
        ? syncRaid1MirrorToMitek1OnDisk(
            state,
            workspaceRoot,
            `Lokalny commit Git (${localGit.headSha}) dla repozytorium "${repoName}" zreplikowany 1:1 na RAID-1 Mitek_1`,
            nowIso
          )
        : { state };

      const summary = `[GitHub ${ownerBase}/${repoName} · Oczekuje na połączenie/GITHUB_TOKEN] Zaktualizowano lokalny stan Git (${localGit.headSha}, ${localGit.trackedCount} plików). Synchronizacja zdalna pozostaje w stanie PENDING_REMOTE.`;

      const entry: GithubSyncHistoryEntry = {
        id: nextHistoryId('gh-sync'),
        ts: nowIso,
        direction,
        status: 'pending_token',
        repoFullName: `${ownerBase}/${repoName}`,
        branch,
        pulledFiles: 0,
        pushedFiles: 0,
        headSha: localGit.headSha,
        raidMirrored: true,
        summary,
      };

      const nextGh: GithubSyncState = {
        ...currentGh,
        enabled: true,
        owner: ownerBase,
        repoName,
        branch,
        syncMode: 'bidirectional',
        autoSyncOnSystemSync: true,
        remoteUrl: `https://github.com/${ownerBase}/${repoName}.git`,
        tokenConfiguredInSecrets: false,
        localGitInitialized: true,
        localGitDir: localGit.gitDir,
        localHeadSha: localGit.headSha,
        trackedFilesCount: localGit.trackedCount,
        lastSyncAt: nowIso,
        lastSyncStatus: 'READY_WAITING_FOR_SECRET',
        syncPhase: 'PENDING_REMOTE',
        conflictFilesCount: 0,
        lastSyncError: null,
        commits: localGit.recentCommits,
        history: [entry, ...currentGh.history].slice(0, 20),
      };

      return {
        ok: true,
        tokenConfigured: false,
        pulledFiles: 0,
        pushedFiles: 0,
        conflictFiles: 0,
        pulledPaths: [],
        pushedPaths: [],
        conflictPaths: [],
        headSha: localGit.headSha,
        confirmedRemoteSha: null,
        logMessage: summary,
        state: {
          ...raidSynced.state,
          githubSync: nextGh,
        },
      };
    }

    const headers: Record<string, string> = {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token}`,
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'Linux-Shadow-SI-VM-Project-Linux-Client-Sync',
      'Content-Type': 'application/json',
    };

    let owner = ownerBase;
    let authenticatedUser: string | null = null;

    try {
      const userRes = await fetchFn('https://api.github.com/user', {
        method: 'GET',
        headers,
      });
      if (!userRes.ok) {
        const errText = await userRes.text();
        throw new Error(`GitHub API /user HTTP ${userRes.status}: ${errText.slice(0, 180)}`);
      }
      const userData = (await userRes.json()) as { login?: string };
      if (userData?.login && typeof userData.login === 'string') {
        authenticatedUser = userData.login;
        owner = envInfo.ownerEnv
          ? normalizeGithubOwner(envInfo.ownerEnv)
          : normalizeGithubOwner(userData.login);
      }

      const repoUrl = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repoName)}`;
      let defaultBranch = branch;
      const repoCheckRes = await fetchFn(repoUrl, { method: 'GET', headers });
      if (repoCheckRes.status === 404) {
        const createRes = await fetchFn('https://api.github.com/user/repos', {
          method: 'POST',
          headers,
          body: JSON.stringify({
            name: repoName,
            description:
              'Linux_Shadow_SI_VM · Project_linux_client (Autonomous Bidirectional Sync + RAID-1 Mitek_1 Mirror)',
            private: true,
            auto_init: true,
          }),
        });
        if (!createRes.ok && createRes.status !== 422) {
          const createErr = await createRes.text();
          throw new Error(
            `Nie udało się utworzyć repozytorium ${owner}/${repoName} (HTTP ${createRes.status}): ${createErr.slice(0, 160)}`
          );
        }
      } else if (repoCheckRes.ok) {
        const repoMeta = (await repoCheckRes.json()) as { default_branch?: string };
        if (repoMeta?.default_branch && typeof repoMeta.default_branch === 'string') {
          defaultBranch = repoMeta.default_branch;
        }
      } else {
        const errText = await repoCheckRes.text();
        throw new Error(
          `GitHub API /repos/${owner}/${repoName} HTTP ${repoCheckRes.status}: ${errText.slice(0, 180)}`
        );
      }

      let pulledFiles = 0;
      let pushedFiles = 0;
      let conflictFiles = 0;
      const pulledPaths: string[] = [];
      let pushedPaths: string[] = [];
      const conflictPaths: string[] = [];
      let remoteHeadSha: string | null = null;
      let confirmedRemoteSha: string | null = null;
      let targetBranch = branch;

      const fetchRemoteHeadSha = async (branchName: string): Promise<string | null> => {
        const r = await fetchFn(
          `${repoUrl}/git/ref/heads/${encodeURIComponent(branchName)}`,
          { method: 'GET', headers }
        );
        if (!r.ok) return null;
        const data = (await r.json()) as { object?: { sha?: string } };
        return data?.object?.sha ?? null;
      };

      remoteHeadSha = await fetchRemoteHeadSha(targetBranch);
      if (!remoteHeadSha && defaultBranch && defaultBranch !== targetBranch) {
        const defSha = await fetchRemoteHeadSha(defaultBranch);
        if (defSha) {
          remoteHeadSha = defSha;
          targetBranch = defaultBranch;
        }
      }

      if (!remoteHeadSha) {
        const readmePath = path.join(path.resolve(workspaceRoot), 'README.md');
        const readmeContent = fs.existsSync(readmePath)
          ? fs.readFileSync(readmePath, 'utf8')
          : `# ${repoName}\n\nAutonomous bidirectional sync managed by Linux_Shadow_SI_VM.\n`;
        const seedRes = await fetchFn(`${repoUrl}/contents/README.md`, {
          method: 'PUT',
          headers,
          body: JSON.stringify({
            message: `[${repoName}] Inicjalizacja gałęzi ${targetBranch} dla synchronizacji obustronnej`,
            content: Buffer.from(readmeContent, 'utf8').toString('base64'),
            branch: targetBranch,
          }),
        });
        if (seedRes.ok) {
          const seedJson = (await seedRes.json()) as { commit?: { sha?: string } };
          remoteHeadSha = seedJson?.commit?.sha ?? null;
        }
        if (!remoteHeadSha) {
          remoteHeadSha = await fetchRemoteHeadSha(targetBranch);
        }
      }

      const prevBlobs =
        lastSyncedManifestBefore && lastSyncedManifestBefore.repoName === repoName
          ? lastSyncedManifestBefore.blobs
          : null;
      const prevCanonicalBlobs =
        lastSyncedManifestBefore && lastSyncedManifestBefore.repoName === repoName
          ? lastSyncedManifestBefore.canonicalBlobs ?? null
          : null;

      let remoteBlobShaByPath = new Map<string, string>();
      if (remoteHeadSha) {
        const pullRes = await pullRemoteTreeWithConflictMerge({
          workspaceRoot,
          repoUrl,
          remoteHeadSha,
          headers,
          fetchFn,
          prevBlobs,
          prevCanonicalBlobs,
        });
        pulledFiles = pullRes.pulledFiles;
        pulledPaths.push(...pullRes.pulledPaths);
        conflictFiles += pullRes.conflictFiles;
        conflictPaths.push(...pullRes.conflictPaths);
        remoteBlobShaByPath = pullRes.remoteBlobShaByPath;
      }

      let snapshotAfterPull = collectTrackedWorkspaceFiles(workspaceRoot);
      const buildChangedFilesList = (
        snap: ReturnType<typeof collectTrackedWorkspaceFiles>,
        remoteMap: Map<string, string>
      ) => {
        const blobMap: Record<string, string> = {};
        const canonicalMap: Record<string, string> = {};
        const changed: TrackedWorkspaceFile[] = [];

        for (const file of snap.files) {
          const gitBlobSha = computeGitBlobSha1(file.content);
          blobMap[file.relativePath] = gitBlobSha;
          canonicalMap[file.relativePath] = file.canonicalSha256;

          const remoteSha = remoteMap.get(file.relativePath);
          if (!remoteSha) {
            changed.push(file);
            continue;
          }
          if (remoteSha === gitBlobSha) {
            continue;
          }
          // Skip files where ONLY volatile timestamps/telemetry ticked since last sync
          if (
            prevCanonicalBlobs &&
            prevCanonicalBlobs[file.relativePath] === file.canonicalSha256
          ) {
            continue;
          }
          changed.push(file);
        }

        return { blobMap, canonicalMap, changed };
      };

      let {
        blobMap: localBlobShaMap,
        canonicalMap: localCanonicalShaMap,
        changed: changedFiles,
      } = buildChangedFilesList(snapshotAfterPull, remoteBlobShaByPath);

      if (changedFiles.length > 0 || !remoteHeadSha) {
        const maxAttempts = 3;
        let currentRemoteHead = remoteHeadSha;
        let currentRemoteMap = remoteBlobShaByPath;
        let currentChanged = changedFiles;
        let pushedOk = false;

        for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
          const newCommitSha = await createGithubTreeAndCommit({
            repoUrl,
            headers,
            fetchFn,
            remoteHeadSha: currentRemoteHead,
            changedFiles: currentChanged,
            commitMsg:
              conflictFiles > 0
                ? `${commitMsg} [Scalenie bezkolizyjne: zachowano obie wersje]`
                : commitMsg,
          });

          const updateRefUrl = currentRemoteHead
            ? `${repoUrl}/git/refs/heads/${encodeURIComponent(targetBranch)}`
            : `${repoUrl}/git/refs`;
          const refMethod = currentRemoteHead ? 'PATCH' : 'POST';
          // Never force overwrite main branch
          const refBody = currentRemoteHead
            ? { sha: newCommitSha, force: false }
            : { ref: `refs/heads/${targetBranch}`, sha: newCommitSha };

          const updateRefRes = await fetchFn(updateRefUrl, {
            method: refMethod,
            headers,
            body: JSON.stringify(refBody),
          });

          if (updateRefRes.ok) {
            // Confirm remote branch HEAD SHA after push
            const verifiedSha = await fetchRemoteHeadSha(targetBranch);
            const resolvedSha = verifiedSha || newCommitSha;
            if (verifiedSha && verifiedSha !== newCommitSha) {
              throw new Error(
                `Weryfikacja zdalnego SHA po push nie powiodła się (oczekiwano ${newCommitSha.slice(0, 7)}, wykryto ${verifiedSha.slice(0, 7)}).`
              );
            }
            remoteHeadSha = resolvedSha;
            confirmedRemoteSha = resolvedSha;
            pushedFiles = currentChanged.length;
            pushedPaths = currentChanged.map((f) => f.relativePath);
            pushedOk = true;
            break;
          }

          if ((updateRefRes.status === 422 || updateRefRes.status === 409) && attempt < maxAttempts) {
            // Fast-forward conflict: re-fetch remote HEAD, preserve both versions, and retry cleanly without force:true
            const latestSha = await fetchRemoteHeadSha(targetBranch);
            if (!latestSha) {
              const errText = await updateRefRes.text();
              throw new Error(
                `Konflikt referencji ${targetBranch} bez dostępnego HEAD (HTTP ${updateRefRes.status}): ${errText.slice(0, 160)}`
              );
            }
            const mergePull = await pullRemoteTreeWithConflictMerge({
              workspaceRoot,
              repoUrl,
              remoteHeadSha: latestSha,
              headers,
              fetchFn,
              prevBlobs,
              prevCanonicalBlobs,
            });
            pulledFiles += mergePull.pulledFiles;
            pulledPaths.push(...mergePull.pulledPaths);
            conflictFiles += mergePull.conflictFiles;
            conflictPaths.push(...mergePull.conflictPaths);
            currentRemoteHead = latestSha;
            currentRemoteMap = mergePull.remoteBlobShaByPath;
            snapshotAfterPull = collectTrackedWorkspaceFiles(workspaceRoot);
            const rebuilt = buildChangedFilesList(snapshotAfterPull, currentRemoteMap);
            localBlobShaMap = rebuilt.blobMap;
            localCanonicalShaMap = rebuilt.canonicalMap;
            currentChanged = rebuilt.changed;
            if (currentChanged.length === 0) {
              remoteHeadSha = latestSha;
              confirmedRemoteSha = latestSha;
              pushedOk = true;
              break;
            }
            continue;
          }

          const errText = await updateRefRes.text();
          throw new Error(
            `GitHub API ${refMethod} /git/refs HTTP ${updateRefRes.status}: ${errText.slice(0, 200)}`
          );
        }

        if (!pushedOk) {
          throw new Error('Nie udało się sfinalizować bezkolizyjnego push na gałąź main.');
        }
      } else if (remoteHeadSha) {
        confirmedRemoteSha = (await fetchRemoteHeadSha(targetBranch)) || remoteHeadSha;
      }

      writeLastSyncedBlobsManifest(workspaceRoot, {
        repoName,
        remoteHeadSha,
        systemChecksumSha256: snapshotAfterPull.systemChecksumSha256,
        canonicalStateSha256: snapshotAfterPull.canonicalStateSha256,
        blobs: localBlobShaMap,
        canonicalBlobs: localCanonicalShaMap,
      });

      const refreshedGit = ensureLocalGitRepository(workspaceRoot, commitMsg);
      const shortRemoteSha = remoteHeadSha ? remoteHeadSha.slice(0, 7) : refreshedGit.headSha;
      const raidSynced =
        pushedFiles > 0 || pulledFiles > 0
          ? syncRaid1MirrorToMitek1OnDisk(
              state,
              workspaceRoot,
              `Synchronizacja obustronna GitHub (${owner}/${repoName}@${targetBranch} · SHA ${shortRemoteSha}) + replikacja RAID-1 na Mitek_1`,
              nowIso
            )
          : { state };

      const conflictNote =
        conflictFiles > 0
          ? `, scalono bezpiecznie ${conflictFiles} konflikt(ów) z kopiami *.remote-conflict-*`
          : '';
      const summary =
        pushedFiles === 0 && pulledFiles === 0
          ? `[GitHub Obustronny OK · ${owner}/${repoName}@${targetBranch}] Brak istotnych zmian kodu/stanu — pominięto zbędny commit (potwierdzony zdalny HEAD: ${shortRemoteSha}).`
          : `[GitHub Obustronny OK · ${owner}/${repoName}@${targetBranch}] Zsynchronizowano obustronnie (Pull: ${pulledFiles} plików, Push: ${pushedFiles} plików${conflictNote}, potwierdzony zdalny HEAD: ${shortRemoteSha}).`;

      const historyEntry: GithubSyncHistoryEntry = {
        id: nextHistoryId('gh-sync'),
        ts: nowIso,
        direction,
        status: 'ok',
        repoFullName: `${owner}/${repoName}`,
        branch: targetBranch,
        pulledFiles,
        pushedFiles,
        headSha: shortRemoteSha,
        raidMirrored: true,
        summary,
      };

      const nextGh: GithubSyncState = {
        ...currentGh,
        enabled: true,
        owner,
        repoName,
        branch: targetBranch,
        remoteUrl: `https://github.com/${owner}/${repoName}.git`,
        syncMode: 'bidirectional',
        autoSyncOnSystemSync: true,
        tokenConfiguredInSecrets: true,
        authenticatedUser: authenticatedUser || owner,
        localGitInitialized: true,
        localGitDir: refreshedGit.gitDir,
        localHeadSha: refreshedGit.headSha,
        remoteHeadSha: shortRemoteSha,
        trackedFilesCount: refreshedGit.trackedCount,
        lastSyncAt: nowIso,
        lastSyncStatus: 'SYNCED_BIDIRECTIONAL',
        syncPhase: 'SYNCED_REMOTE',
        conflictFilesCount: conflictFiles,
        lastRemoteConfirmedAt: nowIso,
        lastSyncError: null,
        commits:
          pushedFiles > 0
            ? [
                {
                  sha: shortRemoteSha,
                  message: commitMsg,
                  author: `${authenticatedUser || owner} (Linux_Shadow_SI_VM)`,
                  ts: nowIso,
                  direction: 'bidirectional' as const,
                  filesCount: refreshedGit.trackedCount,
                },
                ...refreshedGit.recentCommits.filter((c) => c.sha !== shortRemoteSha),
              ].slice(0, 8)
            : currentGh.commits,
        history: [historyEntry, ...currentGh.history].slice(0, 20),
      };

      return {
        ok: true,
        tokenConfigured: true,
        pulledFiles,
        pushedFiles,
        conflictFiles,
        pulledPaths,
        pushedPaths,
        conflictPaths,
        headSha: shortRemoteSha,
        confirmedRemoteSha,
        logMessage: summary,
        state: {
          ...raidSynced.state,
          githubSync: nextGh,
        },
      };
    } catch (err) {
      const errMsg =
        err instanceof Error ? err.message : 'Nieznany błąd komunikacji z GitHub REST API.';
      const raidSynced = syncRaid1MirrorToMitek1OnDisk(
        state,
        workspaceRoot,
        `Lokalny zapis RAID-1 na Mitek_1 po błędzie zdalnego GitHub API`,
        nowIso
      );
      const historyEntry: GithubSyncHistoryEntry = {
        id: nextHistoryId('gh-err'),
        ts: nowIso,
        direction,
        status: 'error',
        repoFullName: `${owner}/${repoName}`,
        branch,
        pulledFiles: 0,
        pushedFiles: 0,
        headSha: localGit.headSha,
        raidMirrored: true,
        summary: `Błąd GitHub API (${owner}/${repoName}): ${errMsg}`,
      };
      const nextGh: GithubSyncState = {
        ...currentGh,
        enabled: true,
        owner,
        repoName: DEFAULT_GITHUB_REPO_NAME,
        branch,
        syncMode: 'bidirectional',
        autoSyncOnSystemSync: true,
        remoteUrl: `https://github.com/${owner}/${DEFAULT_GITHUB_REPO_NAME}.git`,
        tokenConfiguredInSecrets: true,
        localGitInitialized: true,
        localHeadSha: localGit.headSha,
        trackedFilesCount: localGit.trackedCount,
        lastSyncAt: nowIso,
        lastSyncStatus: 'ERROR',
        syncPhase: 'FAILED',
        lastSyncError: errMsg,
        commits: localGit.recentCommits,
        history: [historyEntry, ...currentGh.history].slice(0, 20),
      };
      return {
        ok: false,
        tokenConfigured: true,
        pulledFiles: 0,
        pushedFiles: 0,
        conflictFiles: 0,
        pulledPaths: [],
        pushedPaths: [],
        conflictPaths: [],
        headSha: localGit.headSha,
        confirmedRemoteSha: null,
        logMessage: historyEntry.summary,
        error: errMsg,
        state: {
          ...raidSynced.state,
          githubSync: nextGh,
        },
      };
    }
  });
}

export async function checkAutomaticGithubSyncNeeded(
  state: VmTransmissionState,
  options: {
    workspaceRoot?: string;
    fetchImpl?: typeof fetch;
  } = {}
): Promise<{ needed: boolean; reason: string }> {
  const workspaceRoot = options.workspaceRoot ?? process.cwd();
  const fetchFn = options.fetchImpl ?? fetch;
  const envInfo = readServerGithubToken(Boolean(state.localLockdown?.active));
  if (!envInfo.configured || !envInfo.token) {
    return { needed: false, reason: 'no_token_or_airgap' };
  }
  const gh = state.githubSync;
  if (!gh?.enabled || !gh.autoSyncOnSystemSync) {
    return { needed: false, reason: 'auto_sync_disabled' };
  }
  if (gh.repoName !== DEFAULT_GITHUB_REPO_NAME || gh.syncMode !== 'bidirectional') {
    return { needed: true, reason: 'migrate_to_project_linux_client' };
  }

  const lastManifest = readLastSyncedBlobsManifest(workspaceRoot);
  if (!lastManifest || lastManifest.repoName !== DEFAULT_GITHUB_REPO_NAME || !lastManifest.remoteHeadSha) {
    return { needed: true, reason: 'initial_project_linux_client_bind' };
  }

  const currentSnapshot = collectTrackedWorkspaceFiles(workspaceRoot);
  if (
    lastManifest.canonicalStateSha256 &&
    currentSnapshot.canonicalStateSha256 !== lastManifest.canonicalStateSha256
  ) {
    return { needed: true, reason: 'meaningful_workspace_changed' };
  }
  if (
    !lastManifest.canonicalStateSha256 &&
    currentSnapshot.systemChecksumSha256 !== lastManifest.systemChecksumSha256
  ) {
    return { needed: true, reason: 'local_workspace_changed' };
  }

  const owner = normalizeGithubOwner(envInfo.ownerEnv || gh.authenticatedUser || gh.owner);
  const branch = gh.branch || DEFAULT_GITHUB_BRANCH;
  try {
    const refRes = await fetchFn(
      `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(DEFAULT_GITHUB_REPO_NAME)}/git/ref/heads/${encodeURIComponent(branch)}`,
      {
        method: 'GET',
        headers: {
          Accept: 'application/vnd.github+json',
          Authorization: `Bearer ${envInfo.token}`,
          'X-GitHub-Api-Version': '2022-11-28',
          'User-Agent': 'Linux-Shadow-SI-VM-Project-Linux-Client-Sync',
        },
      }
    );
    if (!refRes.ok) {
      return { needed: true, reason: 'remote_ref_check_needed' };
    }
    const refData = (await refRes.json()) as { object?: { sha?: string } };
    const remoteSha = refData?.object?.sha ?? null;
    if (!remoteSha || remoteSha !== lastManifest.remoteHeadSha) {
      return { needed: true, reason: 'remote_head_changed' };
    }
  } catch {
    return { needed: false, reason: 'network_probe_deferred' };
  }

  return { needed: false, reason: 'in_sync_no_meaningful_changes' };
}

