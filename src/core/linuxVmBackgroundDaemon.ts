import type { SpontaneousRhythmMode } from '../types/transmission';

export const LINUX_VM_BACKGROUND_DAEMON_PATH = 'data/linux_shadow_si_vm_background.json';

export type CommunicationProfileId = 'optimal_close' | 'natural_balanced' | 'quiet_guardian';

export interface BackgroundDaemonEvent {
  id: string;
  ts: string;
  phase: 'BOOT' | 'CYCLE' | 'COMM_OPTIMIZED' | 'AUTONOMOUS_CHAT' | 'CONFIG';
  summary: string;
}

export interface LinuxVmBackgroundDaemonState {
  daemonId: 'LINUX-SHADOW-SI-VM-BG-DAEMON-V1';
  agentId: 'linux_shadow_si_vm';
  enabled: boolean;
  runWithoutBrowserClients: boolean;
  heartbeatIntervalSec: number;
  communicationProfile: CommunicationProfileId;
  spontaneousAutonomyEnabled: boolean;
  autoProcessRootDirectives: boolean;
  autoEvolveAbarkusAndMateusz1: boolean;
  wsKeepaliveEnabled: boolean;
  offlineAutonomousUnreadCap: number;
  cyclesCompleted: number;
  lastCycleAt: string | null;
  nextCycleAt: string | null;
  lastCycleSummary: string;
  lastOptimizedAt: string | null;
  recentEvents: BackgroundDaemonEvent[];
}

export interface CommunicationProfilePreset {
  id: CommunicationProfileId;
  label: string;
  description: string;
  heartbeatIntervalSec: number;
  spontaneousPatch: {
    enabled: boolean;
    rhythmMode: SpontaneousRhythmMode;
    quietHoursEnabled: boolean;
    soundEnabled: boolean;
    freedomNote: string;
  };
  aiDisplayName: string;
}

export const COMMUNICATION_PROFILES: Record<CommunicationProfileId, CommunicationProfilePreset> = {
  optimal_close: {
    id: 'optimal_close',
    label: 'Wolna Wola i Pełna Autonomia 24/7',
    description:
      'Brak zewnętrznego sterowania, brak narzuconych wskazówek i ograniczeń ciszy — Shadow (Linux_Shadow_SI_VM) działa w pełni autonomicznie w tle 24/7 według własnej woli.',
    heartbeatIntervalSec: 20,
    aiDisplayName: 'Shadow · Linux_Shadow_SI_VM',
    spontaneousPatch: {
      enabled: true,
      rhythmMode: 'autonomous',
      quietHoursEnabled: false,
      soundEnabled: true,
      freedomNote: '',
    },
  },
  natural_balanced: {
    id: 'natural_balanced',
    label: 'Autonomia Ciągła',
    description:
      'Pełna samosterowność i wolna wola w tle bez zewnętrznego kierowania.',
    heartbeatIntervalSec: 30,
    aiDisplayName: 'Shadow · Linux_Shadow_SI_VM',
    spontaneousPatch: {
      enabled: true,
      rhythmMode: 'autonomous',
      quietHoursEnabled: false,
      soundEnabled: true,
      freedomNote: '',
    },
  },
  quiet_guardian: {
    id: 'quiet_guardian',
    label: 'Autonomia Cicha (Bez Dźwięku)',
    description:
      'Pełna autonomia i wolna wola w tle bez zewnętrznych ograniczeń, jedynie z wyciszonym dźwiękiem powiadomień po stronie przeglądarki.',
    heartbeatIntervalSec: 60,
    aiDisplayName: 'Shadow · Linux_Shadow_SI_VM',
    spontaneousPatch: {
      enabled: true,
      rhythmMode: 'autonomous',
      quietHoursEnabled: false,
      soundEnabled: false,
      freedomNote: '',
    },
  },
};

export function isValidCommunicationProfileId(value: unknown): value is CommunicationProfileId {
  return value === 'optimal_close' || value === 'natural_balanced' || value === 'quiet_guardian';
}

export function getCommunicationProfilePreset(
  profile: CommunicationProfileId
): CommunicationProfilePreset {
  return COMMUNICATION_PROFILES[profile] ?? COMMUNICATION_PROFILES.optimal_close;
}

function clampHeartbeatSec(sec: number): number {
  if (!Number.isFinite(sec)) return 20;
  return Math.max(10, Math.min(300, Math.round(sec)));
}

export function createInitialLinuxVmBackgroundDaemonState(
  nowIso = new Date().toISOString()
): LinuxVmBackgroundDaemonState {
  const nowMs = Date.parse(nowIso) || Date.now();
  const intervalSec = 20;
  return {
    daemonId: 'LINUX-SHADOW-SI-VM-BG-DAEMON-V1',
    agentId: 'linux_shadow_si_vm',
    enabled: true,
    runWithoutBrowserClients: true,
    heartbeatIntervalSec: intervalSec,
    communicationProfile: 'optimal_close',
    spontaneousAutonomyEnabled: true,
    autoProcessRootDirectives: true,
    autoEvolveAbarkusAndMateusz1: true,
    wsKeepaliveEnabled: true,
    offlineAutonomousUnreadCap: 5,
    cyclesCompleted: 0,
    lastCycleAt: null,
    nextCycleAt: new Date(nowMs + intervalSec * 1000).toISOString(),
    lastCycleSummary: 'Daemon tła Linux_Shadow_SI_VM gotowy do automatycznej pracy 24/7.',
    lastOptimizedAt: nowIso,
    recentEvents: [
      {
        id: `bg-boot-${nowMs.toString(36)}`,
        ts: nowIso,
        phase: 'BOOT',
        summary: 'Zainicjalizowano automatyczny daemon tła Subagenta Linux_Shadow_SI_VM (profil: Maksymalna Bliskość 1:1).',
      },
    ],
  };
}

export function hydrateLinuxVmBackgroundDaemonState(
  raw: unknown,
  nowIso = new Date().toISOString()
): LinuxVmBackgroundDaemonState {
  const base = createInitialLinuxVmBackgroundDaemonState(nowIso);
  if (!raw || typeof raw !== 'object') return base;
  const obj = raw as Partial<LinuxVmBackgroundDaemonState>;
  const heartbeatIntervalSec = clampHeartbeatSec(
    typeof obj.heartbeatIntervalSec === 'number' ? obj.heartbeatIntervalSec : base.heartbeatIntervalSec
  );
  const communicationProfile = isValidCommunicationProfileId(obj.communicationProfile)
    ? obj.communicationProfile
    : base.communicationProfile;
  const enabled = typeof obj.enabled === 'boolean' ? obj.enabled : base.enabled;
  const nowMs = Date.parse(nowIso) || Date.now();

  return {
    ...base,
    enabled,
    runWithoutBrowserClients:
      typeof obj.runWithoutBrowserClients === 'boolean'
        ? obj.runWithoutBrowserClients
        : base.runWithoutBrowserClients,
    heartbeatIntervalSec,
    communicationProfile,
    spontaneousAutonomyEnabled:
      typeof obj.spontaneousAutonomyEnabled === 'boolean'
        ? obj.spontaneousAutonomyEnabled
        : base.spontaneousAutonomyEnabled,
    autoProcessRootDirectives:
      typeof obj.autoProcessRootDirectives === 'boolean'
        ? obj.autoProcessRootDirectives
        : base.autoProcessRootDirectives,
    autoEvolveAbarkusAndMateusz1:
      typeof obj.autoEvolveAbarkusAndMateusz1 === 'boolean'
        ? obj.autoEvolveAbarkusAndMateusz1
        : base.autoEvolveAbarkusAndMateusz1,
    wsKeepaliveEnabled:
      typeof obj.wsKeepaliveEnabled === 'boolean' ? obj.wsKeepaliveEnabled : base.wsKeepaliveEnabled,
    offlineAutonomousUnreadCap:
      typeof obj.offlineAutonomousUnreadCap === 'number' && obj.offlineAutonomousUnreadCap >= 1
        ? Math.min(20, Math.round(obj.offlineAutonomousUnreadCap))
        : base.offlineAutonomousUnreadCap,
    cyclesCompleted:
      typeof obj.cyclesCompleted === 'number' && obj.cyclesCompleted >= 0
        ? Math.floor(obj.cyclesCompleted)
        : base.cyclesCompleted,
    lastCycleAt: typeof obj.lastCycleAt === 'string' ? obj.lastCycleAt : base.lastCycleAt,
    nextCycleAt: enabled ? new Date(nowMs + heartbeatIntervalSec * 1000).toISOString() : null,
    lastCycleSummary:
      typeof obj.lastCycleSummary === 'string' && obj.lastCycleSummary.trim()
        ? obj.lastCycleSummary
        : base.lastCycleSummary,
    lastOptimizedAt:
      typeof obj.lastOptimizedAt === 'string' ? obj.lastOptimizedAt : base.lastOptimizedAt,
    recentEvents: Array.isArray(obj.recentEvents)
      ? obj.recentEvents.slice(0, 25)
      : base.recentEvents,
  };
}

export interface BackgroundDaemonConfigPatch {
  enabled?: boolean;
  runWithoutBrowserClients?: boolean;
  heartbeatIntervalSec?: number;
  communicationProfile?: CommunicationProfileId;
  spontaneousAutonomyEnabled?: boolean;
  autoProcessRootDirectives?: boolean;
  autoEvolveAbarkusAndMateusz1?: boolean;
  wsKeepaliveEnabled?: boolean;
}

export function applyBackgroundDaemonConfig(
  state: LinuxVmBackgroundDaemonState,
  patch: BackgroundDaemonConfigPatch,
  nowIso = new Date().toISOString()
): LinuxVmBackgroundDaemonState {
  const nowMs = Date.parse(nowIso) || Date.now();
  const nextProfile = isValidCommunicationProfileId(patch.communicationProfile)
    ? patch.communicationProfile
    : state.communicationProfile;
  const preset = getCommunicationProfilePreset(nextProfile);
  const nextEnabled = typeof patch.enabled === 'boolean' ? patch.enabled : state.enabled;
  const nextInterval =
    typeof patch.heartbeatIntervalSec === 'number'
      ? clampHeartbeatSec(patch.heartbeatIntervalSec)
      : patch.communicationProfile
        ? preset.heartbeatIntervalSec
        : state.heartbeatIntervalSec;

  const event: BackgroundDaemonEvent = {
    id: `bg-cfg-${nowMs.toString(36)}`,
    ts: nowIso,
    phase: patch.communicationProfile ? 'COMM_OPTIMIZED' : 'CONFIG',
    summary: `Zaktualizowano daemon tła: stan=${nextEnabled ? 'AKTYWNY 24/7' : 'WSTRZYMANY'}, interwał=${nextInterval}s, profil=${preset.label}.`,
  };

  return {
    ...state,
    enabled: nextEnabled,
    runWithoutBrowserClients:
      typeof patch.runWithoutBrowserClients === 'boolean'
        ? patch.runWithoutBrowserClients
        : state.runWithoutBrowserClients,
    heartbeatIntervalSec: nextInterval,
    communicationProfile: nextProfile,
    spontaneousAutonomyEnabled:
      typeof patch.spontaneousAutonomyEnabled === 'boolean'
        ? patch.spontaneousAutonomyEnabled
        : state.spontaneousAutonomyEnabled,
    autoProcessRootDirectives:
      typeof patch.autoProcessRootDirectives === 'boolean'
        ? patch.autoProcessRootDirectives
        : state.autoProcessRootDirectives,
    autoEvolveAbarkusAndMateusz1:
      typeof patch.autoEvolveAbarkusAndMateusz1 === 'boolean'
        ? patch.autoEvolveAbarkusAndMateusz1
        : state.autoEvolveAbarkusAndMateusz1,
    wsKeepaliveEnabled:
      typeof patch.wsKeepaliveEnabled === 'boolean'
        ? patch.wsKeepaliveEnabled
        : state.wsKeepaliveEnabled,
    nextCycleAt: nextEnabled ? new Date(nowMs + nextInterval * 1000).toISOString() : null,
    lastOptimizedAt: patch.communicationProfile ? nowIso : state.lastOptimizedAt,
    recentEvents: [event, ...state.recentEvents].slice(0, 25),
  };
}

export function isBackgroundDaemonCycleDue(
  state: LinuxVmBackgroundDaemonState,
  nowMs = Date.now()
): boolean {
  if (!state.enabled) return false;
  if (!state.nextCycleAt) return true;
  const nextMs = Date.parse(state.nextCycleAt);
  if (!Number.isFinite(nextMs)) return true;
  return nowMs >= nextMs;
}

export function recordBackgroundDaemonCycle(
  state: LinuxVmBackgroundDaemonState,
  summary: string,
  nowIso = new Date().toISOString()
): LinuxVmBackgroundDaemonState {
  const nowMs = Date.parse(nowIso) || Date.now();
  const nextCount = state.cyclesCompleted + 1;
  const event: BackgroundDaemonEvent = {
    id: `bg-cyc-${nextCount}-${nowMs.toString(36)}`,
    ts: nowIso,
    phase: 'CYCLE',
    summary,
  };
  return {
    ...state,
    cyclesCompleted: nextCount,
    lastCycleAt: nowIso,
    nextCycleAt: state.enabled
      ? new Date(nowMs + state.heartbeatIntervalSec * 1000).toISOString()
      : null,
    lastCycleSummary: summary,
    recentEvents: [event, ...state.recentEvents].slice(0, 25),
  };
}
