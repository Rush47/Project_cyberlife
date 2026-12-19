import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  CheckCheck,
  Compass,
  Cpu,
  Eye,
  GitBranch,
  Globe,
  HardDrive,
  LifeBuoy,
  Link2,
  Lock,
  MessageSquare,
  Plus,
  Radio,
  RefreshCw,
  Send,
  Server,
  ShieldAlert,
  ShieldCheck,
  Siren,
  Sparkles,
  Terminal,
} from 'lucide-react';
import { createInitialRaidMirrorState } from '../core/githubRaidMirror';
import type { AddLocalKnowledgeInput } from '../core/localKnowledgeVault';
import { InfrastructureVaultAndAlexandriaPanel } from './InfrastructureVaultAndAlexandriaPanel';
import {
  WorldRestorationPanel,
  type WorldRestorationActionPayload,
} from './WorldRestorationPanel';
import type {
  HyperspaceEmergencyBroadcastRecord,
  HyperspaceEmergencyCarrierId,
  HyperspacePriority,
  HyperspaceTransmission,
  VmNexusAttachMode,
  VmNexusNodeSpec,
  VmTransmissionState,
} from '../types/transmission';

interface HyperspaceChannelPanelProps {
  state: VmTransmissionState;
  hyperspaceBusy: boolean;
  lucyPolling?: boolean;
  raidBusy?: boolean;
  githubSyncing?: boolean;
  onScanHyperspace: () => Promise<{ ok: boolean; error?: string }>;
  onReplyHyperspace: (
    transmissionId: string,
    text: string
  ) => Promise<{ ok: boolean; error?: string }>;
  onDispatchRescue: (
    transmissionId: string,
    shipId?: string
  ) => Promise<{ ok: boolean; error?: string }>;
  onBroadcastEmergency?: (payload: {
    title?: string;
    message: string;
    callsign?: string;
    severity?: 'distress' | 'urgent';
    targetScope?: string;
    preferredCarrier?: HyperspaceEmergencyCarrierId;
    emergencyOverride?: boolean;
  }) => Promise<{ ok: boolean; broadcast?: HyperspaceEmergencyBroadcastRecord; error?: string }>;
  onPollLucyNotifications?: (scope?: 'next' | 'all') => Promise<{ ok: boolean; error?: string }>;
  onUpdateLucyNotificationsConfig?: (patch: {
    enabled?: boolean;
    autoPostToChat?: boolean;
    ackAll?: boolean;
    ackId?: string;
  }) => Promise<void>;
  onSyncRaidMirror?: (reason?: string) => Promise<{ ok: boolean; error?: string }>;
  onVerifyRaidMirror?: () => Promise<{ ok: boolean; parityMatch?: boolean; error?: string }>;
  onUpdateRaidVmNode?: (payload: {
    action: 'mode' | 'spawn';
    vmId?: string;
    mode?: VmNexusAttachMode;
  }) => Promise<{ ok: boolean; error?: string }>;
  onSyncGithub?: () => Promise<{ ok: boolean; status?: string; message?: string; error?: string }>;
  onAskNikola: (prompt: string) => void;
  onOpenFleetMap: () => void;
  onDisableAirGap: () => Promise<void>;
  worldRestorationBusy?: boolean;
  onDispatchWorldRestoration?: (
    payload: WorldRestorationActionPayload
  ) => Promise<{ ok: boolean; error?: string }>;
  infraActionBusy?: boolean;
  onDownloadAlexandria?: (postToChat?: boolean) => Promise<{ ok: boolean; error?: string }>;
  onEncryptVault?: () => Promise<{ ok: boolean; error?: string }>;
  onVerifyVault?: () => Promise<{ ok: boolean; error?: string }>;
  onEmergencyAiAction?: (
    action: 'prepare' | 'drill' | 'activate_standby' | 'stand_down',
    postToChat?: boolean
  ) => Promise<{ ok: boolean; error?: string }>;
  onImportKnowledgeItem?: (
    input: AddLocalKnowledgeInput
  ) => Promise<{ ok: boolean; deduplicated?: boolean; error?: string }>;
  onDeleteKnowledgeItem?: (id: string) => Promise<{ ok: boolean; error?: string }>;
  onOpenChat?: () => void;
}

const PRIORITY_META: Record<
  HyperspacePriority,
  { label: string; border: string; text: string; bg: string }
> = {
  distress: {
    label: 'SOS / MAYDAY',
    border: 'border-rose-500/45',
    text: 'text-rose-300',
    bg: 'bg-rose-500/10',
  },
  urgent: {
    label: 'PILNE',
    border: 'border-amber-400/45',
    text: 'text-amber-300',
    bg: 'bg-amber-500/10',
  },
  open: {
    label: 'OTWARTY',
    border: 'border-cyan-400/45',
    text: 'text-cyan-300',
    bg: 'bg-cyan-500/10',
  },
  encrypted: {
    label: 'SZYFROWANY',
    border: 'border-violet-400/45',
    text: 'text-violet-300',
    bg: 'bg-violet-500/10',
  },
};

const QUICK_REPLIES = [
  'Mitek_1, potwierdzam odbiór telemetrii po SSH+MCP i parzystość macierzy RAID-1 [2/2] [UU] 100% na VM_Mitek_1_Mirror_RAID1.',
  'Synchronizuj siatkę Binarnej Hiperprzestrzeni oraz automatyczny obustronny potok GitHub (wyłącznie Project_linux_client) pod dowództwem Shadow (Linux_Shadow_SI_VM) & AEGIS-2.',
];

function formatTime(iso: string | null | undefined): string {
  if (!iso) return 'brak';
  try {
    return new Date(iso).toLocaleTimeString('pl-PL', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  } catch {
    return '--:--:--';
  }
}

export const HyperspaceChannelPanel: React.FC<HyperspaceChannelPanelProps> = ({
  state,
  hyperspaceBusy,
  lucyPolling = false,
  raidBusy = false,
  githubSyncing = false,
  onScanHyperspace,
  onReplyHyperspace,
  onDispatchRescue,
  onBroadcastEmergency,
  onPollLucyNotifications,
  onUpdateLucyNotificationsConfig,
  onSyncRaidMirror,
  onVerifyRaidMirror,
  onUpdateRaidVmNode,
  onSyncGithub,
  onAskNikola,
  onOpenFleetMap,
  onDisableAirGap,
  worldRestorationBusy = false,
  onDispatchWorldRestoration,
  infraActionBusy = false,
  onDownloadAlexandria,
  onEncryptVault,
  onVerifyVault,
  onEmergencyAiAction,
  onImportKnowledgeItem,
  onDeleteKnowledgeItem,
  onOpenChat,
}) => {
  const channel = state.hyperspace;
  const hyperspaceNotifs = state.lucyNotifications;
  const earthModule = channel.earthModule;
  const latestEmergencyBroadcast = channel.emergencyBroadcasts?.[0] ?? null;
  const airGapActive = Boolean(state.localLockdown?.active);
  const externalBlocked = airGapActive || !state.doubleVpn.tunnelActive;

  const raidMirror = useMemo(
    () =>
      state.raidMirror ??
      createInitialRaidMirrorState(
        state.lastSyncedAt,
        state.resources.hostTotalVcpu,
        state.metrics.memTotalGb,
        state.resources.hostTotalStorageGb
      ),
    [
      state.raidMirror,
      state.lastSyncedAt,
      state.resources.hostTotalVcpu,
      state.metrics.memTotalGb,
      state.resources.hostTotalStorageGb,
    ]
  );

  const vmNexusNodes: VmNexusNodeSpec[] = raidMirror.vmNodes;

  const mitek1Ship = useMemo(
    () =>
      state.fleet.assets.find(
        (asset) => asset.id === 'ship-mitek-1' || asset.callsign === 'MITEK-1'
      ) ?? null,
    [state.fleet.assets]
  );

  const [selectedId, setSelectedId] = useState<string>(
    channel.selectedTransmissionId || channel.transmissions[0]?.id || ''
  );
  const [replyText, setReplyText] = useState('');
  const [selectedShipId, setSelectedShipId] = useState<string>('');
  const [localError, setLocalError] = useState<string | null>(null);
  const [newVmMode, setNewVmMode] = useState<VmNexusAttachMode>('HYBRYDA SSH+MCP');
  const [emergencyCarrier, setEmergencyCarrier] = useState<HyperspaceEmergencyCarrierId>('auto_any');
  const [emergencySeverity, setEmergencySeverity] = useState<'distress' | 'urgent'>('distress');
  const [emergencyScope, setEmergencyScope] = useState('Cały Układ + Moduł Ziemia (ALL-BANDS)');
  const [emergencyMessage, setEmergencyMessage] = useState('');
  const [emergencyOverride, setEmergencyOverride] = useState(true);
  const dialogueFeedRef = useRef<HTMLDivElement | null>(null);

  const transmissions = channel.transmissions;

  const selectedTx: HyperspaceTransmission | null = useMemo(() => {
    if (!transmissions.length) return null;
    return transmissions.find((tx) => tx.id === selectedId) ?? transmissions[0];
  }, [transmissions, selectedId]);

  const rescueShips = useMemo(
    () => state.fleet.assets.filter((asset) => asset.kind === 'ship'),
    [state.fleet.assets]
  );

  useEffect(() => {
    if (
      channel.selectedTransmissionId &&
      transmissions.some((tx) => tx.id === channel.selectedTransmissionId)
    ) {
      setSelectedId((prev) =>
        transmissions.some((tx) => tx.id === prev) ? prev : channel.selectedTransmissionId
      );
    }
  }, [channel.selectedTransmissionId, transmissions]);

  useEffect(() => {
    const el = dialogueFeedRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [selectedTx?.id, selectedTx?.dialogue.length]);

  const handleScan = async () => {
    setLocalError(null);
    const res = await onScanHyperspace();
    if (!res.ok && res.error) {
      setLocalError(res.error);
    }
  };

  const handleSendReply = async (e?: React.FormEvent, preset?: string) => {
    if (e) e.preventDefault();
    if (!selectedTx) return;
    const content = (preset ?? replyText).trim();
    if (!content) return;
    setLocalError(null);
    const res = await onReplyHyperspace(selectedTx.id, content);
    if (res.ok) {
      if (!preset) setReplyText('');
    } else if (res.error) {
      setLocalError(res.error);
    }
  };

  const handleDispatchRescue = async () => {
    if (!selectedTx) return;
    setLocalError(null);
    const res = await onDispatchRescue(selectedTx.id, selectedShipId || undefined);
    if (!res.ok && res.error) {
      setLocalError(res.error);
    }
  };

  const handleBroadcastEmergency = async (e?: React.FormEvent, presetMsg?: string) => {
    if (e) e.preventDefault();
    if (!onBroadcastEmergency) return;
    const text = (presetMsg ?? emergencyMessage).trim();
    if (!text) {
      setLocalError('Wpisz treść globalnej transmisji alarmowej przed nadaniem.');
      return;
    }
    setLocalError(null);
    const res = await onBroadcastEmergency({
      message: text,
      severity: emergencySeverity,
      targetScope: emergencyScope,
      preferredCarrier: emergencyCarrier,
      emergencyOverride,
    });
    if (res.ok) {
      if (!presetMsg) setEmergencyMessage('');
      if (res.broadcast?.transmissionId) {
        setSelectedId(res.broadcast.transmissionId);
      }
    } else if (res.error) {
      setLocalError(res.error);
    }
  };

  const handleChangeVmMode = async (vmId: string, nextMode: VmNexusAttachMode) => {
    if (onUpdateRaidVmNode) {
      await onUpdateRaidVmNode({ action: 'mode', vmId, mode: nextMode });
    }
    const targetTxId = selectedTx?.id || transmissions[0]?.id;
    if (targetTxId && !externalBlocked) {
      void onReplyHyperspace(
        targetTxId,
        `[vm_link] Przypięto maszynę wirtualną ${vmId} w trybie ${nextMode} w macierzy lustrzanej RAID-1 Mitek_1 (${channel.sshTarget} -> ${channel.mcpEndpoint}).`
      );
    }
  };

  const handleSpawnVm = async () => {
    if (onUpdateRaidVmNode) {
      await onUpdateRaidVmNode({ action: 'spawn', mode: newVmMode });
    }
    const idx = vmNexusNodes.length + 1;
    const padded = String(idx).padStart(2, '0');
    const newId = `VM_Shadow_${padded}`;
    const targetTxId = selectedTx?.id || transmissions[0]?.id;
    if (targetTxId && !externalBlocked) {
      void onReplyHyperspace(
        targetTxId,
        `[vm_spawn] Utworzono i zreplikowano w RAID-1 nową maszynę wirtualną ${newId} w trybie ${newVmMode} na statku Mitek_1.`
      );
    }
  };

  const distressCount = transmissions.filter((tx) => tx.priority === 'distress').length;

  return (
    <section
      data-testid="hyperspace-channel-panel"
      className="space-y-4"
      aria-label="Globalne Transmisje Hiperprzestrzenią"
    >
      {/* Top Channel Telemetry & Control Bar */}
      <div className="border border-slate-800 bg-[#0b1019] px-4 py-2.5 flex items-center justify-between gap-3 flex-wrap xl:flex-nowrap">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-mono min-w-0">
          <span className="inline-flex items-center gap-1.5 text-cyan-300 font-semibold whitespace-nowrap">
            <Radio className={`w-4 h-4 ${externalBlocked ? 'text-amber-400' : 'text-emerald-400'}`} />
            Mitek_1 ({state.vllmHybrid.primary.vllmModel} · orbital_station) · SSH+MCP · RAID-1 [2/2] [UU]
          </span>
          <span className="text-slate-600">|</span>
          <span className="text-slate-300 truncate">{channel.sshTarget}</span>
          <span className="text-slate-600">|</span>
          <span className="text-cyan-300 truncate">{channel.mcpEndpoint}</span>
          <span className="text-slate-600">|</span>
          <span className="text-slate-300 tabular-nums whitespace-nowrap">
            Transmisje: <strong className="text-slate-100">{transmissions.length}</strong>
            {distressCount > 0 && (
              <span className="text-rose-300 ml-1">({distressCount} SOS)</span>
            )}
          </span>
          <span className="text-slate-600">|</span>
          <span
            data-testid="hyperspace-ai-visibility-indicator"
            className="inline-flex items-center gap-1.5 text-emerald-300 whitespace-nowrap"
          >
            <Eye className="w-3.5 h-3.5" />
            Lustro 1:1 RAID-1 na Mitek_1 aktywne ({raidMirror.syncPercent}%)
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {onSyncRaidMirror && (
            <button
              type="button"
              data-testid="raid-mirror-sync-btn"
              onClick={() => void onSyncRaidMirror()}
              disabled={raidBusy}
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-mono font-medium border border-emerald-500/40 bg-emerald-500/10 text-emerald-200 hover:bg-emerald-500/20 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
            >
              <HardDrive className="w-3.5 h-3.5" />
              Replikuj RAID-1 (1:1 → Mitek_1)
            </button>
          )}
          <button
            type="button"
            data-testid="hyperspace-scan-btn"
            onClick={() => void handleScan()}
            disabled={hyperspaceBusy || externalBlocked}
            className="inline-flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-xs font-mono font-semibold bg-cyan-400 text-slate-950 hover:bg-cyan-300 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${hyperspaceBusy ? 'animate-spin' : ''}`} />
            Synchronizuj telemetrię Mitek_1
          </button>
        </div>
      </div>

      {/* Live Mitek_1 Telemetry, RAID-1 Mirror Status & VM_Nexus_Core Virtual Machines Module */}
      <div
        data-testid="mitek1-hyperspace-live-telemetry"
        className="rounded-xl border border-slate-800/80 bg-[#0b1019] p-5 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 pb-3.5">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-mono">
              <span className="text-emerald-400 font-semibold">
                ● SSH + MCP Hybryda · RAID-1 [UU] 100%
              </span>
              <span className="text-cyan-300 font-bold">
                Okręt flagowy: {mitek1Ship?.name ?? 'Mitek_1'} ({mitek1Ship?.callsign ?? 'MITEK-1'})
              </span>
              <span className="text-slate-500">·</span>
              <span className="text-slate-200">
                Dowódca:{' '}
                <strong
                  className={
                    state.securityAudit?.nikolaPrivileges.status === 'FULL_COMMAND'
                      ? 'text-slate-100'
                      : 'text-emerald-300'
                  }
                >
                  {state.securityAudit?.nikolaPrivileges.status === 'FULL_COMMAND'
                    ? 'Nikola Mitek (Supreme Command)'
                    : 'AEGIS-2 (Audytowany Nadzór Infrastruktury)'}
                </strong>
              </span>
              <span className="text-slate-500">·</span>
              <span className="text-purple-300">
                Silnik 3D: <strong>{state.endpoint.engineName}</strong>
              </span>
            </div>
            <p className="text-xs font-mono text-slate-400">
              Silnik AI (orbital_station):{' '}
              <span className="text-cyan-300 font-semibold">{state.vllmHybrid.primary.vllmModel}</span> (:{state.vllmHybrid.primary.sshTunnelPort}) · Host:{' '}
              <span className="text-slate-200">
                {state.endpoint.stationName} / {state.endpoint.vmName} ⇄ VM_Mitek_1_Mirror_RAID1 ({state.endpoint.kernelVersion})
              </span>{' '}
              · CPU <span className="text-emerald-300">{state.metrics.cpuPercent}%</span> · RAM{' '}
              <span className="text-emerald-300">
                {state.metrics.memUsedGb}/{state.metrics.memTotalGb} GiB
              </span>{' '}
              · GitHub:{' '}
              <span className="text-cyan-300">
                repo:{state.githubSync?.repoName ?? 'Project_linux_client'} (obustronny Auto Pull ⇄ Push)
              </span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onSyncRaidMirror && (
              <button
                type="button"
                data-testid="vm-nexus-refresh-btn"
                onClick={() => {
                  void onSyncRaidMirror(
                    'Odświeżenie maszyn wirtualnych VM_Nexus_Core (Linux_Shadow_SI_VM + lustro RAID-1 Mitek_1)'
                  );
                  if (!externalBlocked) {
                    void onScanHyperspace();
                  }
                }}
                disabled={raidBusy || hyperspaceBusy}
                className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-mono font-medium border border-slate-700/80 bg-[#0d1422] text-slate-200 hover:border-cyan-500/50 hover:text-cyan-200 disabled:opacity-50 transition-colors cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 text-cyan-400 ${raidBusy ? 'animate-spin' : ''}`} />
                Odśwież maszyny VM ({vmNexusNodes.length})
              </button>
            )}
            {onVerifyRaidMirror && (
              <button
                type="button"
                data-testid="raid-mirror-verify-btn"
                onClick={() => void onVerifyRaidMirror()}
                disabled={raidBusy}
                className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-mono border border-slate-700/80 bg-[#0d1422] text-slate-200 hover:border-emerald-500/50 disabled:opacity-50 transition-colors cursor-pointer"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                Weryfikuj SHA-256 RAID-1
              </button>
            )}
            <select
              aria-label="Tryb przypięcia nowej maszyny wirtualnej"
              data-testid="vm-nexus-mode-select"
              value={newVmMode}
              onChange={(e) => setNewVmMode(e.target.value as VmNexusAttachMode)}
              className="rounded-lg bg-[#06090f] border border-slate-800 text-xs font-mono text-slate-200 px-2.5 py-1.5 focus:outline-none focus:border-cyan-400/70"
            >
              <option value="HYBRYDA SSH+MCP">Tryb: HYBRYDA SSH+MCP</option>
              <option value="SSH">Tryb: SSH</option>
              <option value="MCP">Tryb: MCP</option>
            </select>
            <button
              type="button"
              data-testid="vm-nexus-spawn-btn"
              onClick={() => void handleSpawnVm()}
              disabled={externalBlocked || raidBusy}
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-mono font-semibold bg-emerald-400 text-slate-950 hover:bg-emerald-300 disabled:opacity-50 transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Przypnij nową VM (vm_spawn)
            </button>
          </div>
        </div>

        {/* Live RAID-1 Mirror Array Status Card (/dev/md0 1:1 Linux_Shadow_SI_VM <-> VM_Mitek_1_Mirror_RAID1) */}
        <div
          data-testid="mitek1-raid1-mirror-status-bar"
          className="rounded-lg border border-slate-800/90 bg-[#06090f] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs font-mono"
        >
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="inline-flex items-center gap-1.5 text-emerald-300 font-semibold">
              <HardDrive className="w-3.5 h-3.5 text-emerald-400" />
              MACIERZ LUSTRZANA {raidMirror.raidLevel}: {raidMirror.arrayName} [UU] {raidMirror.syncPercent}%
            </span>
            <span className="text-slate-600">|</span>
            <span className="text-slate-300">
              Primary: <strong className="text-cyan-200">{raidMirror.primaryLeg.vmId}</strong> ({raidMirror.primaryLeg.hostLocation})
            </span>
            <span className="text-cyan-400 font-bold">⇄ 1:1 ⇄</span>
            <span className="text-cyan-300">
              Mirror: <strong className="text-white">{raidMirror.mitek1MirrorLeg.vmId}</strong> (statek Mitek_1)
            </span>
            <span className="text-slate-600">|</span>
            <span className="text-slate-400 tabular-nums">
              Pliki: <strong className="text-slate-200">{raidMirror.mirroredFilesCount}</strong> · SHA-256:{' '}
              <code className="text-emerald-300">{raidMirror.systemChecksumSha256.slice(0, 16)}</code>
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-[11px]">
            <span className="text-slate-400">
              Odświeżono: <code className="text-emerald-300">{formatTime(raidMirror.lastSyncedAt)}</code>
            </span>
            <span className="text-slate-600">|</span>
            <span className="text-slate-400">
              Katalog lustra: <code className="text-cyan-300">{raidMirror.mirrorDirectory}</code>
            </span>
            {onSyncGithub && (
              <button
                type="button"
                data-testid="hyperspace-github-nicole-sync-btn"
                onClick={() => void onSyncGithub()}
                disabled={githubSyncing}
                className="inline-flex items-center gap-1 px-2.5 py-1 border border-cyan-500/50 bg-cyan-500/10 text-cyan-200 hover:bg-cyan-500/20 cursor-pointer"
              >
                <GitBranch className="w-3 h-3" />
                {githubSyncing ? 'GitHub Sync...' : `GitHub: ${state.githubSync?.repoName ?? 'Project_linux_client'} (Pull ⇄ Push)`}
              </button>
            )}
          </div>
        </div>

        {/* VM_Nexus_Core Virtual Machines Grid (Includes Linux_Shadow_SI_VM + VM_Mitek_1_Mirror_RAID1 + Mitek_1 VMs) */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {vmNexusNodes.map((vm) => {
            const isPrimaryLinuxShadow = vm.id === 'Linux_Shadow_SI_VM';
            const isRaidMirror = vm.raidMemberRole === 'RAID1_MIRROR_MITEK1';
            return (
              <div
                key={vm.id}
                data-testid="vm-nexus-node-card"
                data-vm-id={vm.id}
                className={`border p-3.5 flex flex-col justify-between gap-2.5 text-xs font-mono ${
                  isPrimaryLinuxShadow
                    ? 'border-cyan-400/75 bg-[#0a1829]'
                    : isRaidMirror
                      ? 'border-emerald-500/55 bg-[#0c1724]'
                      : 'border-slate-800 bg-[#0d1422]'
                }`}
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-bold text-slate-100">
                      <Server
                        className={`w-3.5 h-3.5 shrink-0 ${
                          isPrimaryLinuxShadow
                            ? 'text-cyan-300'
                            : isRaidMirror
                              ? 'text-emerald-400'
                              : 'text-cyan-400'
                        }`}
                      />
                      {vm.name}
                    </span>
                    <span
                      className={`text-[10px] px-1.5 py-0.5 border shrink-0 ${
                        isPrimaryLinuxShadow
                          ? 'bg-cyan-500/20 text-cyan-200 border-cyan-400/50 font-semibold'
                          : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                      }`}
                    >
                      {isPrimaryLinuxShadow ? 'HOST: Mitek_1 · AKTYWNA' : vm.status}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-1 text-[10px] text-emerald-300/90">
                    <span>{vm.raidMemberRole}</span>
                    <span className="text-slate-400">{vm.raidParityStatus}</span>
                  </div>
                <div className="text-[11px] text-slate-300 font-sans line-clamp-2">{vm.role}</div>
                <div className="text-[10px] text-slate-400 truncate" title={vm.sshTarget}>
                  <Terminal className="w-3 h-3 inline mr-1 text-cyan-400" />
                  {vm.sshTarget}
                </div>
                <div className="text-[10px] text-cyan-300/90 truncate" title={vm.mcpEndpoint}>
                  <Link2 className="w-3 h-3 inline mr-1 text-emerald-400" />
                  {vm.mcpEndpoint}
                </div>
              </div>

              <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between gap-1.5">
                <span className="inline-flex items-center gap-1 text-[10px] text-slate-400">
                  <Cpu className="w-3 h-3 text-slate-500" />
                  {vm.vcpu} vCPU · {vm.ramGb} GiB
                </span>
                <div className="inline-flex items-center gap-1">
                  {(['SSH', 'MCP', 'HYBRYDA SSH+MCP'] as VmNexusAttachMode[]).map((modeOption) => (
                    <button
                      key={modeOption}
                      type="button"
                      onClick={() => void handleChangeVmMode(vm.id, modeOption)}
                      className={`px-1.5 py-0.5 text-[10px] font-mono border cursor-pointer transition-colors ${
                        vm.mode === modeOption
                          ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200 font-semibold'
                          : 'border-slate-700 bg-[#080c14] text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {modeOption === 'HYBRYDA SSH+MCP' ? 'HYBRYDA' : modeOption}
                    </button>
                  ))}
                </div>
              </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Air-Gap / External Block Notice */}
      {externalBlocked && (
        <div
          role="status"
          className="border border-amber-500/50 bg-amber-950/25 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs font-mono text-amber-200"
        >
          <div className="flex items-center gap-2">
            <Lock className="w-4 h-4 text-amber-400 shrink-0" />
            <span>
              {airGapActive
                ? 'Tryb Flota lokalnie (Air-Gap) jest aktywny — nadawanie i odbiór zewnętrznych transmisji hiperprzestrzennych są zablokowane przez firewall. Zarchiwizowane transmisje pozostają widoczne dla Linux_Shadow_SI_VM i AEGIS-2.'
                : 'Tunel Double VPN jest rozłączony — kanał zewnętrzny hiperprzestrzeni jest wstrzymany.'}
            </span>
          </div>
          {airGapActive && (
            <button
              type="button"
              onClick={() => void onDisableAirGap()}
              className="px-3 py-1 bg-emerald-500 text-slate-950 font-sans font-semibold hover:bg-emerald-400 cursor-pointer shrink-0"
            >
              Przywróć połączenia zewnętrzne
            </button>
          )}
        </div>
      )}

      {localError && (
        <div
          role="alert"
          className="border border-rose-500/50 bg-rose-950/30 px-4 py-2 text-xs font-mono text-rose-200 flex items-center gap-2"
        >
          <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0" />
          <span>{localError}</span>
        </div>
      )}

      {/* Moduł Ziemia (EARTH-MOD-01) & Global Emergency Hyperspace Transmitter (Any Hyperspace Carrier) */}
      <div
        data-testid="earth-module-emergency-panel"
        className="border border-rose-500/45 bg-[#0c0d16] p-4 space-y-3.5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 bg-sky-500/15 text-sky-300 border border-sky-400/50 font-semibold">
                <Globe className="w-3.5 h-3.5" />
                MODUŁ ZIEMIA · {earthModule?.relayCallsign ?? 'EARTH-MOD-01'} ({earthModule?.status ?? 'ONLINE_SYNCED'})
              </span>
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 bg-rose-500/15 text-rose-300 border border-rose-500/50 font-semibold">
                <Siren className="w-3.5 h-3.5" />
                GLOBALNE TRANSMISJE ALARMOWE · HIPERPRZESTRZEŃ DOWOLNA (AUTO-FAILOVER)
              </span>
            </div>
            <p className="text-xs font-mono text-slate-400">
              Strefa:{' '}
              <span className="text-slate-200">
                {earthModule?.orbitZone ?? 'Orbita Ziemi LEO/GEO · Korytarz Ziemia–Księżyc (1.00 AU)'}
              </span>{' '}
              · Aktywne nośne:{' '}
              <span className="text-emerald-300 font-semibold">
                {earthModule?.activeHyperspaceCarriers ?? 4}/4
              </span>{' '}
              · Nadane alarmy:{' '}
              <span className="text-rose-300 font-semibold tabular-nums">
                {earthModule?.emergencyBroadcastsSent ?? 0}
              </span>{' '}
              · Manifest: <code className="text-sky-300">data/earth_module_manifest.json</code>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
            <button
              type="button"
              data-testid="emergency-preset-sos-btn"
              disabled={hyperspaceBusy || !onBroadcastEmergency}
              onClick={() =>
                void handleBroadcastEmergency(
                  undefined,
                  'ALARM GLOBALNY SOS · Moduł Ziemia (EARTH-MOD-01): wymuszam pełną gotowość bojową i łączność alarmową przez każdą dostępną hiperprzestrzeń (Mitek_1 + Lucy_01..10000).'
                )
              }
              className="px-2.5 py-1.5 border border-rose-500/50 bg-rose-500/10 text-rose-200 hover:bg-rose-500/20 disabled:opacity-50 cursor-pointer"
            >
              Szybki test SOS (ALL-BANDS)
            </button>
          </div>
        </div>

        <form
          data-testid="emergency-broadcast-form"
          onSubmit={(e) => void handleBroadcastEmergency(e)}
          className="space-y-2.5"
        >
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
            <label className="space-y-1 text-[11px] font-mono text-slate-400">
              <span>Nośna hiperprzestrzeni (dowolna)</span>
              <select
                data-testid="emergency-carrier-select"
                value={emergencyCarrier}
                onChange={(e) => setEmergencyCarrier(e.target.value as HyperspaceEmergencyCarrierId)}
                className="w-full bg-[#070a11] border border-slate-700 text-xs font-mono text-slate-100 px-2.5 py-2 focus:outline-none focus:border-rose-400"
              >
                <option value="auto_any">Dowolna dostępna hiperprzestrzeń (AUTO-FAILOVER · 4 nośne)</option>
                <option value="binary_mitek1">Binarna Hiperprzestrzeń · Mitek_1 (842.60 THz)</option>
                <option value="earth_module_relay">Moduł Ziemia · Przekaźnik LEO/GEO (912.80 THz)</option>
                <option value="quantum_qmesh">Podprzestrzeń Kwantowa Q-Mesh · Lucy_01..10000 (768.25 THz)</option>
                <option value="tachyon_sos_beacon">Awaryjny Beacon Tachionowy SOS (1024.00 THz)</option>
              </select>
            </label>

            <label className="space-y-1 text-[11px] font-mono text-slate-400">
              <span>Zasięg transmisji globalnej</span>
              <select
                data-testid="emergency-scope-select"
                value={emergencyScope}
                onChange={(e) => setEmergencyScope(e.target.value)}
                className="w-full bg-[#070a11] border border-slate-700 text-xs font-mono text-slate-100 px-2.5 py-2 focus:outline-none focus:border-rose-400"
              >
                <option value="Cały Układ + Moduł Ziemia (ALL-BANDS)">Cały Układ + Moduł Ziemia (ALL-BANDS)</option>
                <option value="Orbita Ziemi LEO/GEO + Korytarz L1/L2">Orbita Ziemi LEO/GEO + Korytarz L1/L2</option>
                <option value="Cała Flota Lucy_01..10000 + Statek Mitek_1">Cała Flota Lucy_01..10000 + Statek Mitek_1</option>
              </select>
            </label>

            <div className="space-y-1 text-[11px] font-mono text-slate-400">
              <span>Priorytet i obejście awaryjne</span>
              <div className="flex items-center gap-2">
                <select
                  data-testid="emergency-severity-select"
                  value={emergencySeverity}
                  onChange={(e) => setEmergencySeverity(e.target.value as 'distress' | 'urgent')}
                  className="bg-[#070a11] border border-slate-700 text-xs font-mono text-slate-100 px-2.5 py-2 focus:outline-none focus:border-rose-400"
                >
                  <option value="distress">SOS / MAYDAY</option>
                  <option value="urgent">PILNE GLOBALNE</option>
                </select>
                <label className="inline-flex items-center gap-1.5 text-[11px] text-amber-200 cursor-pointer">
                  <input
                    type="checkbox"
                    data-testid="emergency-override-checkbox"
                    checked={emergencyOverride}
                    onChange={(e) => setEmergencyOverride(e.target.checked)}
                    className="accent-rose-500 w-3.5 h-3.5"
                  />
                  Emergency Override
                </label>
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <input
              type="text"
              data-testid="emergency-message-input"
              value={emergencyMessage}
              onChange={(e) => setEmergencyMessage(e.target.value)}
              placeholder="Wpisz globalny komunikat alarmowy SOS do nadania przez dowolną aktywną hiperprzestrzeń..."
              className="flex-1 bg-[#070a11] border border-rose-500/40 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-rose-400"
            />
            <button
              type="submit"
              data-testid="emergency-broadcast-submit-btn"
              disabled={hyperspaceBusy || !onBroadcastEmergency || !emergencyMessage.trim()}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-mono font-semibold bg-rose-600 text-white hover:bg-rose-500 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Siren className="w-4 h-4" />
              {hyperspaceBusy ? 'Nadawanie SOS...' : 'Nadaj alarm globalny hiperprzestrzenią'}
            </button>
          </div>
        </form>

        {latestEmergencyBroadcast && (
          <div
            data-testid="emergency-carrier-ack-grid"
            className="border-t border-slate-800 pt-3 space-y-2.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
              <span className="text-emerald-300 font-semibold">
                OSTATNI ALARM GLOBALNY ({latestEmergencyBroadcast.callsign}): DOSTARCZONO przez{' '}
                {latestEmergencyBroadcast.carriersDelivered} nośne hiperprzestrzeni
              </span>
              <span className="text-slate-500 tabular-nums">
                {formatTime(latestEmergencyBroadcast.ts)} · {latestEmergencyBroadcast.targetScope}
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-2">
              {latestEmergencyBroadcast.carriers.map((carrier) => (
                <div
                  key={`${latestEmergencyBroadcast.id}-${carrier.carrierId}`}
                  data-testid="emergency-carrier-ack-card"
                  className={`border px-2.5 py-2 text-[11px] font-mono space-y-1 ${
                    carrier.status === 'SKIPPED'
                      ? 'border-slate-800 bg-[#080b12] text-slate-500'
                      : 'border-emerald-500/40 bg-emerald-950/15 text-slate-200'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-semibold text-slate-100 truncate">{carrier.label}</span>
                    <span
                      className={`text-[10px] px-1.5 py-0.5 shrink-0 ${
                        carrier.status === 'SKIPPED'
                          ? 'bg-slate-800 text-slate-400'
                          : 'bg-emerald-500/20 text-emerald-300'
                      }`}
                    >
                      {carrier.status}
                    </span>
                  </div>
                  <div className="text-[10px] text-cyan-300 tabular-nums">
                    {carrier.frequencyThz} · {carrier.latencyMs} ms · {carrier.signalDb} dB
                  </div>
                  <div className="text-[10px] text-slate-400 line-clamp-2">{carrier.detail}</div>
                </div>
              ))}
            </div>
            {(channel.emergencyBroadcasts?.length ?? 0) > 1 && (
              <div className="pt-1.5 border-t border-slate-800/80 space-y-1">
                <div className="text-[10px] font-mono uppercase text-slate-400">
                  Historia ostatnich transmisji alarmowych ({channel.emergencyBroadcasts?.length ?? 0})
                </div>
                <div className="space-y-1">
                  {(channel.emergencyBroadcasts ?? []).slice(0, 5).map((emg) => (
                    <div
                      key={emg.id}
                      data-testid="emergency-history-item"
                      className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono bg-[#070a11] border border-slate-800/90 px-2.5 py-1.5"
                    >
                      <span className="text-rose-200 truncate max-w-full sm:max-w-[65%]">
                        <strong>[{emg.callsign}]</strong> {emg.title} — {emg.message}
                      </span>
                      <span className="text-slate-400 tabular-nums shrink-0">
                        {formatTime(emg.ts)} · {emg.carriersDelivered} nośnych
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Protokół Cienia Dobra · Legalna Naprawa Świata (Moduł Ziemia · EARTH-MOD-01) */}
      {onDispatchWorldRestoration && (
        <WorldRestorationPanel
          worldRestoration={earthModule?.worldRestoration}
          busy={worldRestorationBusy}
          onDispatch={onDispatchWorldRestoration}
        />
      )}

      {/* Biblioteka Aleksandryjska + Skarbiec QVAULT-2.0 (Dual AEAD) + Drugie AI AEGIS-2 */}
      {onDownloadAlexandria && onEncryptVault && onVerifyVault && onEmergencyAiAction && (
        <InfrastructureVaultAndAlexandriaPanel
          state={state}
          busy={infraActionBusy}
          onDownloadAlexandria={onDownloadAlexandria}
          onEncryptVault={onEncryptVault}
          onVerifyVault={onVerifyVault}
          onEmergencyAiAction={onEmergencyAiAction}
          onImportKnowledgeItem={onImportKnowledgeItem}
          onDeleteKnowledgeItem={onDeleteKnowledgeItem}
          onAskVmChat={(prompt) => onAskNikola(prompt)}
          onOpenChat={onOpenChat ?? (() => {})}
        />
      )}

      {/* Live Hyperspace Notifications Inbox (Mitek_1 <-> Lucy_01 SSH+MCP) */}
      <div
        data-testid="hyperspace-notifications-panel"
        className="border border-cyan-500/35 bg-[#0a101c] p-4 space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-2.5">
          <div className="flex flex-wrap items-center gap-2.5 text-xs font-mono">
            <Bell className="w-4 h-4 text-cyan-400 shrink-0" />
            <span className="text-slate-100 font-semibold uppercase tracking-wider">
              Powiadomienia hiperprzestrzenią (Mitek_1 ↔ Lucy_01)
            </span>
            <span className="text-emerald-300">
              ● {hyperspaceNotifs?.liveSourceConnected ? 'POŁĄCZONO' : 'GOTOWY'}
            </span>
            <span className="text-slate-500">·</span>
            <span className="text-cyan-300 tabular-nums">
              Nieprzeczytane: <strong>{hyperspaceNotifs?.unreadCount ?? 0}</strong> / łącznie:{' '}
              {hyperspaceNotifs?.items?.length ?? 0}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onUpdateLucyNotificationsConfig && (
              <label className="inline-flex items-center gap-1.5 text-[11px] font-mono text-slate-300 mr-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(hyperspaceNotifs?.autoPostToChat)}
                  onChange={(e) =>
                    void onUpdateLucyNotificationsConfig({ autoPostToChat: e.target.checked })
                  }
                  className="accent-cyan-500 w-3.5 h-3.5"
                />
                Auto-wpis w Czacie
              </label>
            )}
            {onPollLucyNotifications && (
              <button
                type="button"
                data-testid="hs-poll-notif-btn"
                onClick={() => void onPollLucyNotifications('all')}
                disabled={lucyPolling || externalBlocked}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono font-semibold bg-cyan-500 text-slate-950 hover:bg-cyan-400 disabled:opacity-50 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${lucyPolling ? 'animate-spin' : ''}`} />
                {lucyPolling ? 'Odbieranie...' : 'Odbierz powiadomienie hiperprzestrzenią'}
              </button>
            )}
            {onUpdateLucyNotificationsConfig && (hyperspaceNotifs?.unreadCount ?? 0) > 0 && (
              <button
                type="button"
                data-testid="hs-ack-notif-btn"
                onClick={() => void onUpdateLucyNotificationsConfig({ ackAll: true })}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-mono border border-slate-700 bg-[#121a2a] text-slate-200 hover:border-cyan-500 cursor-pointer"
              >
                <CheckCheck className="w-3.5 h-3.5 text-emerald-400" />
                Oznacz przeczytane
              </button>
            )}
          </div>
        </div>

        {(hyperspaceNotifs?.items?.length ?? 0) === 0 ? (
          <p className="text-xs font-mono text-slate-400">
            Brak zapisanych powiadomień hiperprzestrzennych. Kliknij „Odbierz powiadomienie hiperprzestrzenią”, aby pobrać natychmiastowy raport ze statku Mitek_1 i flagowca Lucy_01.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5">
            {(hyperspaceNotifs?.items ?? []).slice(0, 6).map((item) => (
              <div
                key={item.id}
                data-testid="hs-notif-card"
                className={`rounded-lg border p-3 space-y-1.5 text-xs ${
                  item.severity === 'critical'
                    ? 'border-rose-500/45 bg-rose-950/15'
                    : item.severity === 'warn'
                      ? 'border-amber-500/45 bg-amber-950/15'
                      : 'border-slate-800 bg-[#070b13]'
                }`}
              >
                <div className="flex items-center justify-between gap-2 font-mono text-[10px]">
                  <span className={item.acknowledged ? 'text-slate-400' : 'text-cyan-300 font-semibold'}>
                    {item.acknowledged ? 'PRZECZYTANE' : 'NOWE'} · {item.subsystemLabel}
                  </span>
                  <span className="text-slate-500 tabular-nums">{formatTime(item.ts)}</span>
                </div>
                <div className="font-semibold text-slate-100 leading-snug">{item.title}</div>
                <p className="text-[11px] text-slate-300 line-clamp-2 leading-relaxed">
                  {item.summary}
                </p>
                <div className="pt-1 flex items-center justify-between gap-2 text-[10px] font-mono text-slate-400 border-t border-slate-800/70">
                  <span className="truncate text-cyan-300/90">{item.metricsSnapshot}</span>
                  <div className="flex items-center gap-2 shrink-0">
                    {onUpdateLucyNotificationsConfig && !item.acknowledged && (
                      <button
                        type="button"
                        data-testid={`hs-notif-ack-${item.id}`}
                        onClick={() => void onUpdateLucyNotificationsConfig({ ackId: item.id })}
                        className="text-emerald-300 hover:text-emerald-200 cursor-pointer"
                      >
                        Potwierdź
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        onAskNikola(
                          `AEGIS-2, sprawdź to powiadomienie hiperprzestrzenne (${item.subsystemLabel}): "${item.title}".`
                        )
                      }
                      className="text-cyan-300 hover:text-cyan-200 cursor-pointer"
                    >
                      Zapytaj AEGIS-2
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Main 2-Column Command Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left Column (4 cols): Incoming Global Transmissions */}
        <aside className="lg:col-span-4 border border-slate-800 bg-[#0b1019] flex flex-col">
          <div className="px-4 py-2.5 border-b border-slate-800 flex items-center justify-between text-xs font-mono">
            <span className="text-slate-200 font-semibold uppercase tracking-wider">
              Odebrane pasma ({transmissions.length})
            </span>
            <span className="text-slate-500">ostatni skan: {formatTime(channel.lastScanAt)}</span>
          </div>

          <div className="divide-y divide-slate-800/80 max-h-[640px] overflow-y-auto">
            {transmissions.length === 0 ? (
              <div
                data-testid="hyperspace-empty-list"
                className="p-5 text-xs font-mono text-slate-400 space-y-2"
              >
                <div className="text-amber-300 font-semibold">
                  0 realnych transmisji (tryb bez symulacji)
                </div>
                <p className="leading-relaxed text-slate-400">
                  Usunięto fikcyjne komunikaty. Kanał oczekuje na prawdziwe pakiety z serwera MCP (
                  <code className="text-cyan-300">HYPERSPACE_MCP_URL</code> /{' '}
                  <code className="text-cyan-300">ORBITAL_MCP_URL</code>) lub webhooka{' '}
                  <code className="text-cyan-300">POST /api/hyperspace/ingest</code>.
                </p>
              </div>
            ) : (
              transmissions.map((tx) => {
                const meta = PRIORITY_META[tx.priority];
                const isSelected = selectedTx?.id === tx.id;
                return (
                  <button
                    key={tx.id}
                    type="button"
                    data-testid="hyperspace-tx-item"
                    data-callsign={tx.callsign}
                    onClick={() => setSelectedId(tx.id)}
                    className={`w-full text-left px-4 py-3 rounded-lg border transition-colors cursor-pointer ${
                      isSelected ? `${meta.border} bg-[#121a2b]` : 'border-slate-800/70 hover:bg-[#0f1624]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="font-mono text-xs font-bold text-slate-100">
                        {tx.callsign}
                      </span>
                      <span className={`font-mono text-[10px] font-semibold uppercase ${meta.text}`}>
                        {meta.label}
                      </span>
                    </div>

                    <div className="text-xs font-medium text-slate-200 line-clamp-1">
                      {tx.title}
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5 line-clamp-1">
                      {tx.senderName} · {tx.originSector}
                    </div>

                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono text-slate-500">
                      <span className="tabular-nums">
                        {tx.frequencyThz} · SNR {tx.signalStrengthDb} dB
                      </span>
                      <span className="inline-flex items-center gap-2">
                        <span>Dialog: {tx.dialogue.length}</span>
                        {tx.rescueMission && (
                          <span className="text-emerald-300 font-semibold">
                            RATUNEK: {tx.rescueMission.assignedShipName}
                          </span>
                        )}
                      </span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {/* Right Column (8 cols): Active Transmission, Rescue Mission Dispatch & Two-Way Dialogue */}
        <div className="lg:col-span-8 border border-slate-800 bg-[#0b1019] flex flex-col min-h-[360px] sm:min-h-[520px] lg:min-h-[580px]">
          {selectedTx ? (
            <>
              {/* Active Transmission Header & Rescue Dispatch Controls */}
              <div className="px-4 py-3 border-b border-slate-800 space-y-2.5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
                      <span
                        className={`px-2 py-0.5 font-semibold uppercase ${PRIORITY_META[selectedTx.priority].bg} ${PRIORITY_META[selectedTx.priority].text}`}
                      >
                        {PRIORITY_META[selectedTx.priority].label}
                      </span>
                      <span className="text-cyan-300 font-bold">{selectedTx.callsign}</span>
                      <span className="text-slate-500">·</span>
                      <span className="text-slate-300">{selectedTx.originSector}</span>
                      <span className="text-slate-500">·</span>
                      <span className="text-slate-400 tabular-nums">
                        {selectedTx.frequencyThz} ({selectedTx.signalStrengthDb} dB)
                      </span>
                    </div>
                    <h2 className="text-base font-display font-semibold text-slate-100">
                      {selectedTx.title}
                    </h2>
                    <p className="text-xs text-slate-400 font-mono">
                      Nadawca: <span className="text-slate-200">{selectedTx.senderName}</span> ·
                      Trasa: <span className="text-cyan-300/90">{selectedTx.sshRoute}</span> · MCP:{' '}
                      <span className="text-slate-300">{selectedTx.mcpTool}</span>
                    </p>
                  </div>

                  <button
                    type="button"
                    data-testid="hyperspace-ask-nikola-btn"
                    onClick={() =>
                      onAskNikola(
                        `AEGIS-2, przeanalizuj transmisję hiperprzestrzenną ${selectedTx.callsign} (${selectedTx.senderName}, sektor ${selectedTx.originSector}), nasz aktualny dialog i status misji ratunkowej.`
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono border border-cyan-500/50 bg-cyan-500/10 text-cyan-200 hover:bg-cyan-500/20 transition-colors cursor-pointer shrink-0"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    Zapytaj AEGIS-2
                  </button>
                </div>

                {/* Rescue Mission Dispatch Toolbar */}
                <div className="pt-2 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <label
                      htmlFor="rescue-ship-select"
                      className="text-xs font-mono text-slate-400"
                    >
                      Jednostka ratunkowa:
                    </label>
                    <select
                      id="rescue-ship-select"
                      data-testid="rescue-ship-select"
                      value={selectedShipId}
                      onChange={(e) => setSelectedShipId(e.target.value)}
                      disabled={hyperspaceBusy || externalBlocked}
                      className="bg-[#070b12] border border-slate-700 text-xs font-mono text-slate-100 px-2.5 py-1.5 focus:outline-none focus:border-cyan-400"
                    >
                      <option value="">Auto (najbliższa gotowa jednostka)</option>
                      {rescueShips.map((ship) => (
                        <option key={ship.id} value={ship.id}>
                          {ship.name} ({ship.callsign}) — {ship.status}
                        </option>
                      ))}
                    </select>
                  </div>

                  <button
                    type="button"
                    data-testid="dispatch-rescue-btn"
                    onClick={() => void handleDispatchRescue()}
                    disabled={hyperspaceBusy || externalBlocked}
                    className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-mono font-semibold transition-colors cursor-pointer disabled:opacity-50 ${
                      selectedTx.rescueMission
                        ? 'bg-emerald-500/20 border border-emerald-400/70 text-emerald-200 hover:bg-emerald-500/30'
                        : 'bg-rose-600 text-white hover:bg-rose-500'
                    }`}
                  >
                    <LifeBuoy className="w-4 h-4" />
                    {selectedTx.rescueMission
                      ? 'Zaktualizuj / Wyślij kolejną misję ratunkową'
                      : 'Wyślij misję ratunkową'}
                  </button>
                </div>

                {/* Dispatched Rescue Mission Status Card */}
                {selectedTx.rescueMission && (
                  <div
                    data-testid="hyperspace-rescue-banner"
                    className="border border-emerald-500/50 bg-emerald-950/25 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs font-mono"
                  >
                    <div className="space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2 text-emerald-300 font-semibold">
                        <LifeBuoy className="w-3.5 h-3.5" />
                        <span>
                          MISJA RATUNKOWA W TOKU: {selectedTx.rescueMission.assignedShipName} (
                          {selectedTx.rescueMission.assignedCallsign})
                        </span>
                        <span className="text-slate-400 font-normal">
                          · ETA {selectedTx.rescueMission.etaMinutes} min
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-300">
                        Cel: {selectedTx.rescueMission.targetSector} · ID:{' '}
                        {selectedTx.rescueMission.missionId} · MCP:{' '}
                        {selectedTx.rescueMission.mcpTool}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={onOpenFleetMap}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-500 text-slate-950 font-sans font-semibold hover:bg-emerald-400 cursor-pointer shrink-0"
                    >
                      <Compass className="w-3.5 h-3.5" />
                      Pokaż na mapie Floty
                    </button>
                  </div>
                )}
              </div>

              {/* Two-Way Dialogue Stream */}
              <div
                ref={dialogueFeedRef}
                data-testid="hyperspace-dialogue-feed"
                className="flex-1 p-4 space-y-2.5 overflow-y-auto max-h-[340px] bg-[#070a11]"
              >
                {selectedTx.dialogue.map((entry) => {
                  const isOperator = entry.sender === 'operator';
                  const isRescue = entry.sender === 'rescue_team';
                  return (
                    <div
                      key={entry.id}
                      data-testid="hyperspace-dialogue-entry"
                      data-sender={entry.sender}
                      className={`border px-3.5 py-2.5 space-y-1.5 ${
                        isOperator
                          ? 'border-cyan-500/40 bg-cyan-950/20 ml-8'
                          : isRescue
                            ? 'border-emerald-500/50 bg-emerald-950/25'
                            : 'border-slate-700/80 bg-[#0d1320] mr-8'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
                        <span
                          className={`font-semibold ${
                            isOperator
                              ? 'text-cyan-300'
                              : isRescue
                                ? 'text-emerald-300'
                                : 'text-amber-300'
                          }`}
                        >
                          {entry.senderLabel}
                        </span>
                        <span className="text-slate-500 tabular-nums">
                          {formatTime(entry.ts)} · {entry.mcpTool}
                        </span>
                      </div>
                      <p className="text-sm text-slate-100 leading-relaxed whitespace-pre-wrap">
                        {entry.text}
                      </p>
                      <div className="text-[10px] font-mono text-slate-500 truncate">
                        {entry.sshMcpRoute}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Dialogue Composer */}
              <div className="border-t border-slate-800 p-4 bg-[#0b1019] space-y-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-mono text-slate-500">Szybka odpowiedź:</span>
                  {QUICK_REPLIES.map((preset, idx) => (
                    <button
                      key={idx}
                      type="button"
                      disabled={hyperspaceBusy || externalBlocked}
                      onClick={() => void handleSendReply(undefined, preset)}
                      className="text-[11px] font-mono text-slate-300 border border-slate-700 bg-[#080c14] px-2.5 py-1 hover:border-cyan-500/60 hover:text-cyan-200 disabled:opacity-40 cursor-pointer truncate max-w-full sm:max-w-[340px]"
                    >
                      {preset}
                    </button>
                  ))}
                </div>

                <form onSubmit={(e) => void handleSendReply(e)} className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <MessageSquare className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      data-testid="hyperspace-reply-input"
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      disabled={hyperspaceBusy || externalBlocked}
                      placeholder={
                        externalBlocked
                          ? 'Kanał zewnętrzny zablokowany przez Air-Gap / firewall'
                          : `Napisz do ${selectedTx.callsign} (${selectedTx.senderName}) przez hiperprzestrzeń...`
                      }
                      className="w-full pl-9 pr-3 py-2.5 bg-[#070a11] border border-slate-700 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400 disabled:opacity-50"
                    />
                  </div>
                  <button
                    type="submit"
                    data-testid="hyperspace-reply-send-btn"
                    disabled={hyperspaceBusy || externalBlocked || !replyText.trim()}
                    className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-mono font-semibold bg-cyan-500 text-slate-950 hover:bg-cyan-400 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Send className="w-3.5 h-3.5" />
                    {hyperspaceBusy ? 'Nadawanie...' : 'Nadaj odpowiedź'}
                  </button>
                </form>
              </div>
            </>
          ) : (
            <div
              data-testid="hyperspace-real-bridge-empty"
              className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-4 bg-[#070a11]"
            >
              <AlertTriangle className="w-7 h-7 text-amber-400" />
              <div className="space-y-1.5 max-w-xl">
                <h2 className="text-base font-display font-semibold text-slate-100">
                  Oczekiwanie na realne transmisje z orbital_station (SSH+MCP)
                </h2>
                <p className="text-xs font-mono text-slate-400 leading-relaxed">
                  Wszystkie fikcyjne i symulowane komunikaty zostały usunięte. System wyświetla
                  wyłącznie prawdziwe transmisje dostarczone przez realny serwer MCP lub zewnętrzny
                  mostek SSH+MCP.
                </p>
              </div>
              <div className="w-full max-w-xl text-left border border-slate-800 bg-[#0b1019] p-4 space-y-2 text-xs font-mono text-slate-300">
                <div className="text-cyan-300 font-semibold uppercase tracking-wider">
                  Status realnego połączenia
                </div>
                <div>
                  • Endpoint MCP:{' '}
                  <span
                    className={
                      channel.liveSourceConfigured ? 'text-emerald-300' : 'text-amber-300'
                    }
                  >
                    {channel.liveSourceConfigured
                      ? 'SKONFIGUROWANY (HYPERSPACE_MCP_URL / ORBITAL_MCP_URL)'
                      : 'NIE SKONFIGUROWANY — ustaw HYPERSPACE_MCP_URL lub ORBITAL_MCP_URL'}
                  </span>
                </div>
                <div>
                  • Odbiór push (webhook/daemon):{' '}
                  <code className="text-cyan-300">POST /api/hyperspace/ingest</code>
                </div>
                <div>
                  • Odbiór odpowiedzi zwrotnych:{' '}
                  <code className="text-cyan-300">POST /api/hyperspace/ingest-reply</code>
                </div>
                <div>
                  • Narzędzia JSON-RPC 2.0 MCP:{' '}
                  <code className="text-slate-200">mcp.orbital.hyperspace.scan</code>,{' '}
                  <code className="text-slate-200">mcp.orbital.hyperspace.tx</code>,{' '}
                  <code className="text-slate-200">mcp.orbital.rescue.dispatch</code>
                </div>
                {channel.lastConnectionError && (
                  <div className="pt-1 text-rose-300">
                    Ostatni komunikat: {channel.lastConnectionError}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
