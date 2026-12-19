import { startTransition, useCallback, useEffect, useRef, useState } from 'react';
import { createInitialAegisSecurityAuditState } from '../core/aegisSecurityAudit';
import type { AddLocalKnowledgeInput } from '../core/localKnowledgeVault';
import { createInitialLucyNotificationChatMessages } from '../core/lucyInfraNotifications';
import { createInitialShadowMessages } from '../core/nikolaChat';
import {
  createInitialSpontaneousChatState,
  type SpontaneousConfigPatch,
} from '../core/spontaneousChatEngine';
import {
  mergeChatMessagesPreservingConcurrent,
  mergeClientVmStatePreservingChat,
} from '../core/serverChatMerge';
import { createInitialVmState } from '../core/vmEngine';
import { BUILT_IN_CHAT_MODEL } from '../core/vllmHybrid';
import {
  buildAuthenticatedWsUrl,
  buildAuthenticatedWsProtocols,
  ensureOperatorShieldSession,
  setOperatorShieldSession,
  shieldFetch,
} from '../core/clientShieldSession';
import type {
  AegisSecurityAuditState,
  ChatSendPayload,
  DoubleVpnPatch,
  FleetCommandRequest,
  FleetScanRequest,
  GithubSyncDirection,
  HamachiSphericalMeshState,
  HamachiVersionFilter,
  HyperspaceEmergencyBroadcastRecord,
  HyperspaceEmergencyCarrierId,
  KeyInputEvent,
  LinuxShadowVmAutonomyState,
  LocalVllmServerPatch,
  LocalVllmServerState,
  MashaConvergenceResult,
  MashaQnAPair,
  Mateusz1SystemState,
  MatrixCellValue,
  MatrixTranspositionOperation,
  MatrixTranspositionPresetId,
  MatrixTranspositionSystemState,
  Mitek1AbarkusSystemState,
  Mitek1NonPositionalState,
  Mitek1Np10EvaluationResult,
  Mitek1SubsystemId,
  MitekAsaEvolutionState,
  PointerInputEvent,
  SpontaneousChatState,
  StateMatrixSigmaState,
  StructuralInfinity8dState,
  SubagentAgentId,
  SubagentCommandExecutionRecord,
  SubagentNikolaStatusPayload,
  TransmissionEndpointConfig,
  UniversalBotAiConfig,
  UniversalRhythmicsAppliedResult,
  UniversalRhythmicsDomain,
  UniversalRhythmicsMethod,
  UniversalRhythmicsSelfLearningState,
  VllmHybridPatch,
  VmNexusAttachMode,
  VmPowerAction,
  VmResourcePatch,
  VmTransmissionState,
  WorldRestorationDomain,
  WsClientMessage,
  WsServerMessage,
} from '../types/transmission';

let sharedAudioCtx: AudioContext | null = null;

function playSharedTone(
  type: OscillatorType,
  freqStart: number,
  freqEnd: number,
  peakGain: number,
  durationSec: number
): void {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
      sharedAudioCtx = new AudioCtx();
    }
    const ctx = sharedAudioCtx;
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(freqEnd, now + Math.min(0.14, durationSec * 0.45));
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(peakGain, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.onended = () => {
      osc.disconnect();
      gain.disconnect();
    };
    osc.start(now);
    osc.stop(now + durationSec + 0.02);
  } catch {
    // Browser autoplay policy may block audio before user gesture
  }
}

export type WsConnectionStatus = 'connecting' | 'connected' | 'reconnecting';

export interface LiveTransmissionApi {
  state: VmTransmissionState;
  clientId: string | null;
  wsStatus: WsConnectionStatus;
  rttMs: number | null;
  syncing: boolean;
  chatSending: boolean;
  fleetScanning: boolean;
  lucyPolling: boolean;
  lockdownBusy: boolean;
  hyperspaceBusy: boolean;
  unlockBusy: boolean;
  kernelBusy: boolean;
  proactiveBusy: boolean;
  githubSyncing: boolean;
  raidBusy: boolean;
  subagentStatus: SubagentNikolaStatusPayload | null;
  aegis2SubagentStatus: SubagentNikolaStatusPayload | null;
  linuxVmSubagentStatus: SubagentNikolaStatusPayload | null;
  subagentBusy: boolean;
  worldRestorationBusy: boolean;
  syncNotice: string | null;
  errorMessage: string | null;
  clearError: () => void;
  applyExternalState: (nextState: VmTransmissionState) => void;
  sendCommand: (command: string) => Promise<void>;
  sendPower: (action: VmPowerAction) => Promise<void>;
  sendPointer: (input: PointerInputEvent) => void;
  sendKey: (input: KeyInputEvent) => void;
  sendChatMessage: (payload: ChatSendPayload) => Promise<{ ok: boolean; error?: string }>;
  clearChat: () => Promise<void>;
  pollLucyNotifications: (scope?: 'next' | 'all') => Promise<{ ok: boolean; error?: string }>;
  updateLucyNotificationsConfig: (patch: {
    enabled?: boolean;
    autoPostToChat?: boolean;
    ackAll?: boolean;
    ackId?: string;
  }) => Promise<void>;
  toggleLocalFleetLockdown: (active?: boolean) => Promise<{ ok: boolean; error?: string }>;
  scanHyperspace: () => Promise<{ ok: boolean; error?: string }>;
  replyHyperspace: (
    transmissionId: string,
    text: string
  ) => Promise<{ ok: boolean; error?: string }>;
  dispatchHyperspaceRescue: (
    transmissionId: string,
    shipId?: string
  ) => Promise<{ ok: boolean; error?: string }>;
  broadcastEmergencyHyperspace: (payload: {
    title?: string;
    message: string;
    callsign?: string;
    severity?: 'distress' | 'urgent';
    targetScope?: string;
    preferredCarrier?: HyperspaceEmergencyCarrierId;
    emergencyOverride?: boolean;
  }) => Promise<{
    ok: boolean;
    broadcast?: HyperspaceEmergencyBroadcastRecord;
    error?: string;
  }>;
  scanFleet: (req: FleetScanRequest) => Promise<{ ok: boolean; error?: string }>;
  sendFleetCommand: (req: FleetCommandRequest) => Promise<{ ok: boolean; error?: string }>;
  updateEndpoint: (
    patch: Partial<TransmissionEndpointConfig>
  ) => Promise<{ ok: boolean; error?: string }>;
  updateVllmHybrid: (patch: VllmHybridPatch) => Promise<{ ok: boolean; error?: string }>;
  vllmServerBusy: boolean;
  configureVllmServer: (
    patch: LocalVllmServerPatch
  ) => Promise<{ ok: boolean; message?: string; server?: LocalVllmServerState; error?: string }>;
  testVllmServer: (
    prompt: string,
    model?: string
  ) => Promise<{
    ok: boolean;
    replyText?: string;
    latencyMs?: number;
    tokensPerSec?: number;
    error?: string;
  }>;
  updateResources: (patch: VmResourcePatch) => Promise<{ ok: boolean; error?: string }>;
  updateDoubleVpn: (
    patch: DoubleVpnPatch
  ) => Promise<{ ok: boolean; blocked?: boolean; message?: string; error?: string }>;
  triggerSync: (reason?: string) => Promise<void>;
  unlockSystem: (reason?: string) => Promise<{ ok: boolean; error?: string }>;
  executeUniversalKernelCommand: (
    command: string
  ) => Promise<{ ok: boolean; layer?: string; summary?: string; error?: string }>;
  upgradeShadowKernel: (
    reason?: string
  ) => Promise<{ ok: boolean; summary?: string; error?: string }>;
  triggerProactiveNikola: () => Promise<{ ok: boolean; error?: string }>;
  syncGithub: (
    direction?: GithubSyncDirection,
    commitMessage?: string
  ) => Promise<{ ok: boolean; status?: string; message?: string; error?: string }>;
  updateGithubConfig: (patch: {
    repoName?: string;
    owner?: string;
    branch?: string;
    syncMode?: GithubSyncDirection;
    autoSyncOnSystemSync?: boolean;
  }) => Promise<{ ok: boolean; error?: string }>;
  syncRaidMirror: (reason?: string) => Promise<{ ok: boolean; error?: string }>;
  verifyRaidMirror: () => Promise<{ ok: boolean; parityMatch?: boolean; error?: string }>;
  updateRaidVmNode: (payload: {
    action: 'mode' | 'spawn';
    vmId?: string;
    mode?: VmNexusAttachMode;
  }) => Promise<{ ok: boolean; error?: string }>;
  saveSnapshot: (dataUrl: string, label?: string) => Promise<boolean>;
  deleteSnapshot: (id: string) => Promise<void>;
  refreshSubagentStatus: (agentId?: SubagentAgentId) => Promise<void>;
  launchAegis2Subagent: (postToChat?: boolean) => Promise<{
    ok: boolean;
    execution?: SubagentCommandExecutionRecord;
    error?: string;
  }>;
  launchLinuxVmSubagent: (postToChat?: boolean) => Promise<{
    ok: boolean;
    execution?: SubagentCommandExecutionRecord;
    error?: string;
  }>;
  executeSubagentCommand: (payload: {
    agentId?: SubagentAgentId;
    command: string;
    mode?: 'auto' | 'ai' | 'direct';
    runAsRoot?: boolean;
    postToChat?: boolean;
  }) => Promise<{
    ok: boolean;
    execution?: SubagentCommandExecutionRecord;
    error?: string;
  }>;
  dispatchWorldRestoration: (payload: {
    action: 'activate_all' | 'toggle' | 'boost' | 'create';
    initiativeId?: string;
    title?: string;
    domain?: WorldRestorationDomain;
    summary?: string;
    postToChat?: boolean;
  }) => Promise<{ ok: boolean; error?: string }>;
  infraActionBusy: boolean;
  reprocessPendingRoot: () => Promise<{ ok: boolean; processedCount?: number; error?: string }>;
  summonChatWidget: (
    kind: 'tabs' | 'poll' | 'checklist' | 'chart' | 'alexandria'
  ) => Promise<{ ok: boolean; error?: string }>;
  downloadAlexandriaArchive: (postToChat?: boolean) => Promise<{ ok: boolean; error?: string }>;
  encryptCryptoVault: () => Promise<{ ok: boolean; error?: string }>;
  verifyCryptoVault: () => Promise<{ ok: boolean; error?: string }>;
  triggerEmergencyAiAction: (
    action: 'prepare' | 'drill' | 'activate_standby' | 'stand_down',
    postToChat?: boolean
  ) => Promise<{ ok: boolean; error?: string }>;
  runAegisSecurityAudit: (
    postToChat?: boolean,
    autoRevokeIfSuspicious?: boolean
  ) => Promise<{ ok: boolean; revoked?: boolean; securityAudit?: AegisSecurityAuditState; error?: string }>;
  updateNikolaPrivileges: (
    action: 'revoke' | 'restore_restricted',
    reason?: string
  ) => Promise<{ ok: boolean; error?: string }>;
  importKnowledgeItem: (
    input: AddLocalKnowledgeInput
  ) => Promise<{ ok: boolean; deduplicated?: boolean; error?: string }>;
  deleteKnowledgeItem: (id: string) => Promise<{ ok: boolean; error?: string }>;
  mashaBusy: boolean;
  calculateMashaConvergence: (
    inputs: number[],
    symbols?: string[]
  ) => Promise<{ ok: boolean; convergence?: MashaConvergenceResult; error?: string }>;
  generateMashaQnA: (
    domain?: string,
    prompt?: string
  ) => Promise<{ ok: boolean; qna?: MashaQnAPair; error?: string }>;
  clearMashaBuffer: () => Promise<{ ok: boolean; message?: string; clearedCount?: number; error?: string }>;
  simulateMashaBufferLock: (
    label?: string,
    reason?: string
  ) => Promise<{ ok: boolean; error?: string }>;
  configureUniversalBot: (
    patch: Partial<UniversalBotAiConfig>
  ) => Promise<{ ok: boolean; error?: string }>;
  exportMashaIntegration: () => Promise<{
    ok: boolean;
    bundle?: {
      jsonConfig: string;
      curlSnippet: string;
      pythonSnippet: string;
      nodeSnippet: string;
      mcpToolSnippet: string;
    };
    error?: string;
  }>;
  rhythmicsBusy: boolean;
  applyRhythmicsMethod: (payload: {
    methodId?: string;
    targetSlots?: number;
    targetDomain?: UniversalRhythmicsDomain;
  }) => Promise<{
    ok: boolean;
    result?: UniversalRhythmicsAppliedResult;
    universalRhythmics?: UniversalRhythmicsSelfLearningState;
    error?: string;
  }>;
  learnRhythmicsMethod: (payload: {
    name?: string;
    exampleInput: string;
    targetSlots?: number;
    unitPerSlot?: number;
    domain?: UniversalRhythmicsDomain;
  }) => Promise<{
    ok: boolean;
    learnedMethod?: UniversalRhythmicsMethod;
    appliedResult?: UniversalRhythmicsAppliedResult;
    universalRhythmics?: UniversalRhythmicsSelfLearningState;
    error?: string;
  }>;
  matrixNumericBusy: boolean;
  transposeMatrixNumeric: (payload: {
    presetId?: MatrixTranspositionPresetId;
    matrix?: MatrixCellValue[][];
    rawText?: string;
    label?: string;
    toggleCell?: { row: number; col: number };
  }) => Promise<{
    ok: boolean;
    operation?: MatrixTranspositionOperation;
    matrixNumericSystem?: MatrixTranspositionSystemState;
    error?: string;
  }>;
  hamachiMeshBusy: boolean;
  triggerHamachiMeshAction: (payload: {
    action: 'pulse' | 'inject_signal' | 'set_version_filter' | 'toggle_isolate' | 'restore_all';
    versionFilter?: HamachiVersionFilter;
    nodeId?: string;
    binaryFrame?: string;
    message?: string;
  }) => Promise<{
    ok: boolean;
    hamachiSphericalMesh?: HamachiSphericalMeshState;
    error?: string;
  }>;
  linuxVmAutonomyBusy: boolean;
  triggerLinuxVmAutonomyAction: (payload: {
    action:
      | 'enable_all'
      | 'toggle_autonomy'
      | 'toggle_vm_admin'
      | 'toggle_mitek1_admin'
      | 'run_cycle'
      | 'manage_subsystem';
    enabled?: boolean;
    subsystemId?: Mitek1SubsystemId;
    operation?: 'sync' | 'optimize' | 'toggle_auto';
    reason?: string;
  }) => Promise<{
    ok: boolean;
    linuxVmAutonomy?: LinuxShadowVmAutonomyState;
    error?: string;
  }>;
  stateMatrixBusy: boolean;
  triggerStateMatrixAction: (payload: {
    domain: 'wing' | 'space-nav' | 'chemistry' | 'sigma';
    [key: string]: unknown;
  }) => Promise<{
    ok: boolean;
    stateMatrixSigma?: StateMatrixSigmaState;
    error?: string;
  }>;
  structural8dBusy: boolean;
  triggerStructural8dAction: (payload: {
    action: 'impulse' | 'test-zero' | 'sprawdz-pion' | 'anti-equation' | 'dimensions';
    [key: string]: unknown;
  }) => Promise<{
    ok: boolean;
    structuralInfinity8d?: StructuralInfinity8dState;
    error?: string;
  }>;
  mitekAsaBusy: boolean;
  triggerMitekAsaAction: (payload: {
    action:
      | 'records'
      | 'asa-gate'
      | 'not-infinity'
      | 'fusion'
      | 'resonance-test'
      | 'evolve'
      | 'saturation-quantization'
      | 'scale-space'
      | 'piip'
      | 'logosemantics'
      | 'full-ai-upgrade'
      | 'ouroboros-format'
      | 'ouroboros-hysteresis'
      | 'dpa'
      | 'fourier-fs'
      | 'pythagorean-omnix'
      | 'supreme-deploy'
      | 'supreme-peak-select'
      | 'supreme-records';
    [key: string]: unknown;
  }) => Promise<{
    ok: boolean;
    mitekAsaEvolution?: MitekAsaEvolutionState;
    error?: string;
  }>;
  mateusz1Busy: boolean;
  triggerMateusz1Action: (payload: {
    action: 'add_record' | 'expand_max' | 'heal' | 'evolve_input' | 'update_config';
    [key: string]: unknown;
  }) => Promise<{
    ok: boolean;
    mateusz1System?: Mateusz1SystemState;
    summary?: string;
    error?: string;
  }>;
  mitek1Np10Busy: boolean;
  triggerMitek1Np10Action: (payload: {
    action: 'evaluate' | 'add_record' | 'expand_max' | 'deploy_update' | 'teach';
    [key: string]: unknown;
  }) => Promise<{
    ok: boolean;
    mitek1NonPositional?: Mitek1NonPositionalState;
    evaluation?: Mitek1Np10EvaluationResult;
    encodedNotation?: string;
    error?: string;
  }>;
  mitek1AbarkusBusy: boolean;
  triggerMitek1AbarkusAction: (payload: {
    action: 'eval' | 'expand' | 'evolve' | 'deploy';
    [key: string]: unknown;
  }) => Promise<{
    ok: boolean;
    mitek1Abarkus?: Mitek1AbarkusSystemState;
    result?: unknown;
    summary?: string;
    error?: string;
  }>;
  spontaneousChat: SpontaneousChatState;
  spontaneousTypingReason: string | null;
  spontaneousBusy: boolean;
  sendSpontaneousMessage: (text: string) => Promise<{ ok: boolean; error?: string }>;
  nudgeSpontaneousAi: (markRead?: boolean) => Promise<{ ok: boolean; wrote?: boolean; error?: string }>;
  updateSpontaneousConfig: (patch: SpontaneousConfigPatch) => Promise<{ ok: boolean; error?: string }>;
  markSpontaneousRead: () => Promise<void>;
  toggleSpontaneousMessagePin: (messageId: string) => Promise<void>;
  mutateSpontaneousMemory: (payload: {
    action: 'add' | 'remove';
    text?: string;
    memoryId?: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  clearSpontaneousChat: () => Promise<void>;
}

function buildWsUrl(): string {
  return buildAuthenticatedWsUrl();
}

export interface UseLiveTransmissionOptions {
  highFreqTelemetry?: boolean;
}

export function useLiveTransmission(
  options?: UseLiveTransmissionOptions
): LiveTransmissionApi {
  const [state, setState] = useState<VmTransmissionState>(() => {
    const initial = createInitialVmState();
    return {
      ...initial,
      vllmHybrid: {
        ...initial.vllmHybrid,
        primary: {
          ...initial.vllmHybrid.primary,
          vllmModel: BUILT_IN_CHAT_MODEL,
        },
        fallback: {
          ...initial.vllmHybrid.fallback,
          vllmModel: BUILT_IN_CHAT_MODEL,
        },
        telemetry: {
          ...initial.vllmHybrid.telemetry,
          model: BUILT_IN_CHAT_MODEL,
        },
      },
      ...(initial.localVllmServer
        ? {
            localVllmServer: {
              ...initial.localVllmServer,
              defaultModel: BUILT_IN_CHAT_MODEL,
            },
          }
        : {}),
      securityAudit: createInitialAegisSecurityAuditState(initial.lastSyncedAt),
      chatMessages: [
        ...createInitialShadowMessages(initial.lastSyncedAt),
        ...createInitialLucyNotificationChatMessages(initial.lucyNotifications),
      ],
    };
  });
  const [clientId, setClientId] = useState<string | null>(null);
  const [wsStatus, setWsStatus] = useState<WsConnectionStatus>('connecting');
  const [rttMs, setRttMs] = useState<number | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [chatSending, setChatSending] = useState(false);
  const [fleetScanning, setFleetScanning] = useState(false);
  const [lucyPolling, setLucyPolling] = useState(false);
  const [lockdownBusy, setLockdownBusy] = useState(false);
  const [hyperspaceBusy, setHyperspaceBusy] = useState(false);
  const [unlockBusy, setUnlockBusy] = useState(false);
  const [kernelBusy, setKernelBusy] = useState(false);
  const [vllmServerBusy, setVllmServerBusy] = useState(false);
  const [proactiveBusy, setProactiveBusy] = useState(false);
  const [githubSyncing, setGithubSyncing] = useState(false);
  const [raidBusy, setRaidBusy] = useState(false);
  const [subagentStatus, setSubagentStatus] = useState<SubagentNikolaStatusPayload | null>(null);
  const [aegis2SubagentStatus, setAegis2SubagentStatus] =
    useState<SubagentNikolaStatusPayload | null>(null);
  const [linuxVmSubagentStatus, setLinuxVmSubagentStatus] =
    useState<SubagentNikolaStatusPayload | null>(null);
  const [subagentBusy, setSubagentBusy] = useState(false);
  const [worldRestorationBusy, setWorldRestorationBusy] = useState(false);
  const [infraActionBusy, setInfraActionBusy] = useState(false);
  const [mashaBusy, setMashaBusy] = useState(false);
  const [rhythmicsBusy, setRhythmicsBusy] = useState(false);
  const [matrixNumericBusy, setMatrixNumericBusy] = useState(false);
  const [hamachiMeshBusy, setHamachiMeshBusy] = useState(false);
  const [linuxVmAutonomyBusy, setLinuxVmAutonomyBusy] = useState(false);
  const [stateMatrixBusy, setStateMatrixBusy] = useState(false);
  const [structural8dBusy, setStructural8dBusy] = useState(false);
  const [mitekAsaBusy, setMitekAsaBusy] = useState(false);
  const [mateusz1Busy, setMateusz1Busy] = useState(false);
  const [mitek1Np10Busy, setMitek1Np10Busy] = useState(false);
  const [mitek1AbarkusBusy, setMitek1AbarkusBusy] = useState(false);
  const [spontaneousChat, setSpontaneousChat] = useState<SpontaneousChatState>(() =>
    createInitialSpontaneousChatState()
  );
  const [spontaneousTypingReason, setSpontaneousTypingReason] = useState<string | null>(null);
  const [spontaneousBusy, setSpontaneousBusy] = useState(false);
  const lastSpontaneousAutoCountRef = useRef<number>(0);
  const seenNotifIdsRef = useRef<Set<string> | null>(null);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<number | null>(null);
  const pingTimerRef = useRef<number | null>(null);
  const noticeTimerRef = useRef<number | null>(null);
  const reconnectAttemptRef = useRef(0);
  const unmountedRef = useRef(false);
  const highFreqTelemetryRef = useRef(options?.highFreqTelemetry ?? true);
  const lastFrameAppliedMsRef = useRef(0);
  const lastFramePowerRef = useRef<VmTransmissionState['powerState'] | null>(null);
  const pendingFrameRef = useRef<Extract<WsServerMessage, { type: 'vm:frame' }>['frame'] | null>(null);
  const lastRttRef = useRef<number | null>(null);
  const lastVisibilitySyncMsRef = useRef(0);
  const hasHydratedFromServerRef = useRef(false);

  const lastSyncedSigRef = useRef<string>('');
  const lastPresenceSigRef = useRef<string>('');
  const connectFnRef = useRef<(() => void) | null>(null);

  highFreqTelemetryRef.current = options?.highFreqTelemetry ?? true;

  useEffect(() => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(
        JSON.stringify({
          type: 'telemetry:mode',
          highFreq: Boolean(options?.highFreqTelemetry),
        } satisfies WsClientMessage)
      );
    }
    if (!highFreqTelemetryRef.current || !pendingFrameRef.current) return;
    const frame = pendingFrameRef.current;
    pendingFrameRef.current = null;
    lastFrameAppliedMsRef.current = Date.now();
    startTransition(() => {
      setState((prev) => {
        const nextHistory = [...prev.telemetryHistory, frame.sample];
        const trimmed =
          nextHistory.length > 36 ? nextHistory.slice(nextHistory.length - 36) : nextHistory;
        return {
          ...prev,
          powerState: frame.powerState,
          metrics: frame.metrics,
          telemetryHistory: trimmed,
          cursor: frame.cursor,
          windows: frame.windows,
          activeInputBuffer: frame.activeInputBuffer,
        };
      });
    });
  }, [options?.highFreqTelemetry]);

  const flashNotice = useCallback((text: string) => {
    setSyncNotice(text);
    if (noticeTimerRef.current !== null) {
      window.clearTimeout(noticeTimerRef.current);
    }
    noticeTimerRef.current = window.setTimeout(() => {
      setSyncNotice(null);
    }, 3200);
  }, []);

  const notifyIncomingInfraAlerts = useCallback(
    (incomingState: VmTransmissionState, seedOnly = false) => {
      const items = incomingState.lucyNotifications?.items ?? [];
      if (seedOnly || seenNotifIdsRef.current === null) {
        seenNotifIdsRef.current = new Set(items.map((item) => item.id));
        return;
      }
      const unseen = items.filter(
        (item) => !item.acknowledged && !seenNotifIdsRef.current!.has(item.id)
      );
      for (const item of items) {
        seenNotifIdsRef.current.add(item.id);
      }
      if (unseen.length === 0) return;

      const emergency = unseen.find(
        (item) =>
          item.severity === 'critical' ||
          item.mcpTool.toLowerCase().includes('emergency') ||
          item.title.toLowerCase().includes('alarm globalny')
      );
      const top = emergency ?? unseen[0];
      flashNotice(
        emergency
          ? `ALARM GLOBALNY: ${emergency.title}`
          : `Nowe powiadomienie infrastruktury (${unseen.length}): ${top.title}`
      );

      playSharedTone(emergency ? 'triangle' : 'sine', emergency ? 880 : 620, emergency ? 1175 : 784, emergency ? 0.065 : 0.04, 0.38);
    },
    [flashNotice]
  );

  const sendWsMessage = useCallback((msg: WsClientMessage): boolean => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(msg));
      return true;
    }
    return false;
  }, []);

  useEffect(() => {
    unmountedRef.current = false;
    let receivedWsInit = false;

    // Defer fallback REST hydration by 1800ms so WebSocket sync:init hydrates once without downloading
    // and parsing ~870 KB of JSON twice in the first 300ms on mobile browsers.
    const restFallbackTimer = window.setTimeout(() => {
      if (unmountedRef.current || receivedWsInit) return;
      shieldFetch('/api/state')
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (!unmountedRef.current && !receivedWsInit && data?.ok && data.state) {
            const alreadyHydrated = hasHydratedFromServerRef.current;
            hasHydratedFromServerRef.current = true;
            setState((prev) =>
              alreadyHydrated ? mergeClientVmStatePreservingChat(prev, data.state) : data.state
            );
            notifyIncomingInfraAlerts(data.state, seenNotifIdsRef.current === null);
          }
        })
        .catch(() => {
          // WebSocket will hydrate once connected
        });
    }, 1800);

    function connect(): void {
      if (unmountedRef.current) return;
      if (typeof document !== 'undefined' && document.hidden) return;
      if (wsRef.current) {
        try {
          wsRef.current.onclose = null;
          wsRef.current.onerror = null;
          wsRef.current.onmessage = null;
          wsRef.current.close();
        } catch {
          // ignore
        }
        wsRef.current = null;
      }
      setWsStatus(reconnectAttemptRef.current === 0 ? 'connecting' : 'reconnecting');

      const ws = new WebSocket(buildWsUrl(), buildAuthenticatedWsProtocols());
      wsRef.current = ws;

      ws.onopen = () => {
        if (unmountedRef.current) return;
        reconnectAttemptRef.current = 0;
        setWsStatus('connected');
        setErrorMessage(null);
        ws.send(
          JSON.stringify({
            type: 'telemetry:mode',
            highFreq: Boolean(highFreqTelemetryRef.current),
          } satisfies WsClientMessage)
        );
        ws.send(JSON.stringify({ type: 'ping', t0: Date.now() } satisfies WsClientMessage));

        if (pingTimerRef.current !== null) {
          window.clearInterval(pingTimerRef.current);
        }
        pingTimerRef.current = window.setInterval(() => {
          if (
            ws.readyState === WebSocket.OPEN &&
            (typeof document === 'undefined' || !document.hidden)
          ) {
            ws.send(JSON.stringify({ type: 'ping', t0: Date.now() } satisfies WsClientMessage));
          }
        }, 45_000);
      };

      let lastLinuxSubagentSig = '';
      let lastAegisSubagentSig = '';
      let lastNikolaSubagentSig = '';
      let lastSpontaneousSig = '';

      const subagentSig = (s: SubagentNikolaStatusPayload): string =>
        [
          s.totalExecutions,
          s.lastExecutedAt ?? '',
          s.active ? 1 : 0,
          s.kernelUnlocked ? 1 : 0,
          s.recentExecutions?.[0]?.id ?? '',
        ].join('|');

      const spontaneousSig = (sc: SpontaneousChatState): string =>
        [
          sc.enabled ? 1 : 0,
          sc.rhythmMode,
          sc.aiThinking ? 1 : 0,
          sc.unreadCount,
          sc.autonomousMessagesSent,
          sc.messages?.length ?? 0,
          sc.messages?.[0]?.id ?? '',
          sc.messages?.[sc.messages.length - 1]?.id ?? '',
          sc.nextCheckAt ?? '',
          sc.lastError ?? '',
          sc.freedomNote ?? '',
          sc.memories?.length ?? 0,
          sc.soundEnabled ? 1 : 0,
          sc.quietHoursEnabled ? 1 : 0,
        ].join('|');

      ws.onmessage = (event) => {
        if (unmountedRef.current) return;
        let msg: WsServerMessage;
        try {
          msg = JSON.parse(String(event.data)) as WsServerMessage;
        } catch {
          return;
        }

        switch (msg.type) {
          case 'sync:init': {
            receivedWsInit = true;
            const alreadyHydrated = hasHydratedFromServerRef.current;
            hasHydratedFromServerRef.current = true;
            lastSyncedSigRef.current = `${msg.state.syncRevision}|${msg.state.chatMessages.length}|${msg.state.chatMessages[msg.state.chatMessages.length - 1]?.id ?? ''}`;
            setClientId(msg.clientId);
            setState((prev) =>
              alreadyHydrated ? mergeClientVmStatePreservingChat(prev, msg.state) : msg.state
            );
            notifyIncomingInfraAlerts(msg.state, true);
            break;
          }
          case 'chat:append': {
            hasHydratedFromServerRef.current = true;
            setState((prev) => ({
              ...prev,
              ...(typeof msg.syncRevision === 'number' ? { syncRevision: msg.syncRevision } : {}),
              chatMessages: mergeChatMessagesPreservingConcurrent(
                prev.chatMessages,
                [msg.message],
                80
              ),
            }));
            break;
          }
          case 'chat:sync': {
            hasHydratedFromServerRef.current = true;
            setState((prev) => ({
              ...prev,
              ...(typeof msg.syncRevision === 'number' ? { syncRevision: msg.syncRevision } : {}),
              chatMessages: mergeChatMessagesPreservingConcurrent(
                prev.chatMessages,
                msg.chatMessages,
                80
              ),
            }));
            break;
          }
          case 'vm:frame': {
            if (typeof document !== 'undefined' && document.hidden) {
              break;
            }
            const nowMs = Date.now();
            const powerChanged = msg.frame.powerState !== lastFramePowerRef.current;
            lastFramePowerRef.current = msg.frame.powerState;
            // On Chat and non-telemetry panels, do NOT re-render the entire React root tree on periodic frames.
            // Store latest frame in ref and flush only when powerState changes or user switches to a live telemetry view.
            if (!highFreqTelemetryRef.current && !powerChanged) {
              pendingFrameRef.current = msg.frame;
              break;
            }
            const minIntervalMs = 1200;
            if (!powerChanged && nowMs - lastFrameAppliedMsRef.current < minIntervalMs) {
              pendingFrameRef.current = msg.frame;
              break;
            }
            pendingFrameRef.current = null;
            lastFrameAppliedMsRef.current = nowMs;
            startTransition(() => {
              setState((prev) => {
                const nextHistory = [...prev.telemetryHistory, msg.frame.sample];
                const trimmed =
                  nextHistory.length > 36
                    ? nextHistory.slice(nextHistory.length - 36)
                    : nextHistory;
                return {
                  ...prev,
                  powerState: msg.frame.powerState,
                  metrics: msg.frame.metrics,
                  telemetryHistory: trimmed,
                  cursor: msg.frame.cursor,
                  windows: msg.frame.windows,
                  activeInputBuffer: msg.frame.activeInputBuffer,
                };
              });
            });
            break;
          }
          case 'vm:state': {
            const alreadyHydrated = hasHydratedFromServerRef.current;
            hasHydratedFromServerRef.current = true;
            startTransition(() => {
              setState((prev) =>
                alreadyHydrated ? mergeClientVmStatePreservingChat(prev, msg.state) : msg.state
              );
            });
            notifyIncomingInfraAlerts(msg.state, false);
            break;
          }
          case 'subagent:status': {
            const sig = subagentSig(msg.subagent);
            if (msg.agentId === 'linux_shadow_si_vm') {
              if (sig !== lastLinuxSubagentSig) {
                lastLinuxSubagentSig = sig;
                startTransition(() => {
                  setLinuxVmSubagentStatus(msg.subagent);
                });
              }
            } else if (msg.agentId === 'aegis2') {
              if (sig !== lastAegisSubagentSig) {
                lastAegisSubagentSig = sig;
                startTransition(() => {
                  setAegis2SubagentStatus(msg.subagent);
                });
              }
            } else {
              if (sig !== lastNikolaSubagentSig) {
                lastNikolaSubagentSig = sig;
                startTransition(() => {
                  setSubagentStatus(msg.subagent);
                });
              }
            }
            break;
          }
          case 'spontaneous:state': {
            const incoming = msg.spontaneousChat;
            const prevCount = lastSpontaneousAutoCountRef.current;
            if (
              incoming.autonomousMessagesSent > prevCount &&
              incoming.soundEnabled &&
              typeof window !== 'undefined'
            ) {
              playSharedTone('sine', 528, 660, 0.045, 0.32);
            }
            lastSpontaneousAutoCountRef.current = incoming.autonomousMessagesSent;
            const sig = spontaneousSig(incoming);
            if (sig !== lastSpontaneousSig) {
              lastSpontaneousSig = sig;
              startTransition(() => {
                setSpontaneousChat(incoming);
              });
            }
            if (!incoming.aiThinking) {
              setSpontaneousTypingReason(null);
            }
            break;
          }
          case 'spontaneous:typing': {
            setSpontaneousTypingReason(msg.active ? msg.reason || 'Pisze do Ciebie...' : null);
            break;
          }
          case 'system:sync': {
            const alreadyHydrated = hasHydratedFromServerRef.current;
            hasHydratedFromServerRef.current = true;
            startTransition(() => {
              setState((prev) =>
                alreadyHydrated
                  ? mergeClientVmStatePreservingChat(prev, msg.state, { reason: msg.reason })
                  : msg.state
              );
            });
            setSyncing(false);
            notifyIncomingInfraAlerts(msg.state, false);
            flashNotice(`Zsynchronizowano system (rewizja #${msg.state.syncRevision})`);
            break;
          }
          case 'presence:update': {
            const pSig = msg.operators.map((op) => `${op.clientId}:${op.label}`).join('|');
            if (pSig === lastPresenceSigRef.current) {
              break;
            }
            lastPresenceSigRef.current = pSig;
            startTransition(() => {
              setState((prev) => ({ ...prev, operators: msg.operators }));
            });
            break;
          }
          case 'pong': {
            const delta = Math.max(1, Date.now() - msg.t0);
            if (
              lastRttRef.current === null ||
              (highFreqTelemetryRef.current && Math.abs(delta - lastRttRef.current) >= 15)
            ) {
              lastRttRef.current = delta;
              setRttMs(delta);
            }
            break;
          }
          case 'error': {
            setErrorMessage(msg.message);
            break;
          }
        }
      };

      ws.onclose = (ev) => {
        if (pingTimerRef.current !== null) {
          window.clearInterval(pingTimerRef.current);
          pingTimerRef.current = null;
        }
        if (unmountedRef.current) return;
        setWsStatus('reconnecting');
        if (typeof document !== 'undefined' && document.hidden) {
          return;
        }
        const exp = Math.min(reconnectAttemptRef.current, 5);
        const delay = ev.code === 4403 ? Math.min(30_000, 2000 * 2 ** exp) : Math.min(30_000, 1500 * 2 ** exp);
        reconnectAttemptRef.current += 1;
        if (ev.code === 4403) {
          setOperatorShieldSession(null);
          void ensureOperatorShieldSession('Mateusz Mitek').finally(() => {
            if (!unmountedRef.current && (typeof document === 'undefined' || !document.hidden)) {
              reconnectTimerRef.current = window.setTimeout(connect, delay);
            }
          });
          return;
        }
        reconnectTimerRef.current = window.setTimeout(connect, delay);
      };

      ws.onerror = () => {
        // onclose handles reconnect cleanly
      };
    }

    connectFnRef.current = connect;

    let initialConnectTimer: number | null = null;
    void Promise.race([
      ensureOperatorShieldSession('Mateusz Mitek'),
      new Promise<null>((resolve) => {
        window.setTimeout(() => resolve(null), 800);
      }),
    ]).finally(() => {
      if (!unmountedRef.current) {
        initialConnectTimer = window.setTimeout(connect, 15);
      }
    });

    return () => {
      unmountedRef.current = true;
      window.clearTimeout(restFallbackTimer);
      if (initialConnectTimer !== null) {
        window.clearTimeout(initialConnectTimer);
      }
      if (reconnectTimerRef.current !== null) {
        window.clearTimeout(reconnectTimerRef.current);
      }
      if (pingTimerRef.current !== null) {
        window.clearInterval(pingTimerRef.current);
      }
      if (noticeTimerRef.current !== null) {
        window.clearTimeout(noticeTimerRef.current);
      }
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [flashNotice]);

  // Resilient HTTP state fallback when WebSocket is persistently unavailable (throttled to 45s for mobile battery/RAM)
  useEffect(() => {
    if (wsStatus === 'connected') return;
    let active = true;
    const poll = () => {
      if (typeof document !== 'undefined' && document.hidden) return;
      if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
      if (reconnectAttemptRef.current < 2) return;
      shieldFetch('/api/state')
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (active && !unmountedRef.current && data?.ok && data.state) {
            const incomingSig = `${data.state.syncRevision}|${data.state.chatMessages?.length ?? 0}|${data.state.chatMessages?.[data.state.chatMessages.length - 1]?.id ?? ''}`;
            if (hasHydratedFromServerRef.current && incomingSig === lastSyncedSigRef.current) {
              return;
            }
            lastSyncedSigRef.current = incomingSig;
            const alreadyHydrated = hasHydratedFromServerRef.current;
            hasHydratedFromServerRef.current = true;
            startTransition(() => {
              setState((prev) =>
                alreadyHydrated ? mergeClientVmStatePreservingChat(prev, data.state) : data.state
              );
            });
            notifyIncomingInfraAlerts(data.state, false);
          }
        })
        .catch(() => {
          // Retry on next interval
        });
    };
    const timer = window.setInterval(poll, 45_000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [wsStatus, notifyIncomingInfraAlerts]);

  // Instant foreground resync when returning from a background tab or regaining connectivity
  useEffect(() => {
    const syncNow = () => {
      if (document.visibilityState === 'hidden') return;
      const ws = wsRef.current;
      const wsOpen = Boolean(ws && ws.readyState === WebSocket.OPEN);
      if (wsOpen && ws) {
        ws.send(JSON.stringify({ type: 'ping', t0: Date.now() } satisfies WsClientMessage));
      } else if (
        (!ws || ws.readyState === WebSocket.CLOSED) &&
        connectFnRef.current
      ) {
        if (reconnectTimerRef.current !== null) {
          window.clearTimeout(reconnectTimerRef.current);
          reconnectTimerRef.current = null;
        }
        reconnectAttemptRef.current = 0;
        connectFnRef.current();
      }
      if (pendingFrameRef.current && highFreqTelemetryRef.current) {
        const frame = pendingFrameRef.current;
        pendingFrameRef.current = null;
        lastFrameAppliedMsRef.current = Date.now();
        startTransition(() => {
          setState((prev) => ({
            ...prev,
            powerState: frame.powerState,
            metrics: frame.metrics,
            cursor: frame.cursor,
            windows: frame.windows,
            activeInputBuffer: frame.activeInputBuffer,
          }));
        });
      }
      const nowMs = Date.now();
      if (nowMs - lastVisibilitySyncMsRef.current < 60_000) {
        return;
      }
      lastVisibilitySyncMsRef.current = nowMs;
      if (wsOpen) {
        shieldFetch('/api/spontaneous-chat/state')
          .then((res) => (res.ok ? res.json() : null))
          .then((data) => {
            if (!unmountedRef.current && data?.ok && data.spontaneousChat) {
              startTransition(() => {
                setSpontaneousChat(data.spontaneousChat);
              });
            }
          })
          .catch(() => {
            // Non-fatal
          });
      }
    };
    document.addEventListener('visibilitychange', syncNow);
    window.addEventListener('online', syncNow);
    return () => {
      document.removeEventListener('visibilitychange', syncNow);
      window.removeEventListener('online', syncNow);
    };
  }, [notifyIncomingInfraAlerts]);

  const sendCommand = useCallback(
    async (command: string) => {
      const trimmed = command.trim();
      if (!trimmed) return;
      if (sendWsMessage({ type: 'vm:command', command: trimmed })) {
        return;
      }
      const res = await shieldFetch('/api/vm/command', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ command: trimmed }),
      });
      const data = await res.json();
      if (data?.subagent) {
        setLinuxVmSubagentStatus(data.subagent);
      }
      if (data?.ok && data.state) {
        setState((prev) => mergeClientVmStatePreservingChat(prev, data.state));
      } else if (data?.error) {
        setErrorMessage(data.error);
      }
    },
    [sendWsMessage]
  );

  const sendPower = useCallback(
    async (action: VmPowerAction) => {
      if (sendWsMessage({ type: 'vm:power', action })) {
        return;
      }
      const res = await shieldFetch('/api/vm/power', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
      });
      const data = await res.json();
      if (data?.ok && data.state) {
        setState((prev) => mergeClientVmStatePreservingChat(prev, data.state));
      }
    },
    [sendWsMessage]
  );

  const sendPointer = useCallback(
    (input: PointerInputEvent) => {
      sendWsMessage({ type: 'vm:pointer', input });
    },
    [sendWsMessage]
  );

  const sendKey = useCallback(
    (input: KeyInputEvent) => {
      sendWsMessage({ type: 'vm:key', input });
    },
    [sendWsMessage]
  );

  const updateEndpoint = useCallback(
    async (
      patch: Partial<TransmissionEndpointConfig>
    ): Promise<{ ok: boolean; error?: string }> => {
      try {
        const res = await shieldFetch('/api/vm/endpoint', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(patch),
        });
        const data = await res.json();
        if (data?.ok && data.state) {
          setState((prev) => mergeClientVmStatePreservingChat(prev, data.state));
          flashNotice('Zapisano ustawienia połączenia');
          return { ok: true };
        }
        const err = data?.error || 'Nie udało się zapisać konfiguracji połączenia.';
        setErrorMessage(err);
        return { ok: false, error: err };
      } catch {
        const err = 'Błąd komunikacji z serwerem transmisji.';
        setErrorMessage(err);
        return { ok: false, error: err };
      }
    },
    [flashNotice]
  );

  const updateVllmHybrid = useCallback(
    async (patch: VllmHybridPatch): Promise<{ ok: boolean; error?: string }> => {
      try {
        const res = await shieldFetch('/api/vm/vllm-hybrid', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(patch),
        });
        const data = await res.json();
        if (data?.ok && data.state) {
          setState((prev) => mergeClientVmStatePreservingChat(prev, data.state));
          flashNotice('Zaktualizowano trasę hybrydy vLLM (SSH+MCP)');
          return { ok: true };
        }
        const err = data?.error || 'Nie udało się zaktualizować konfiguracji vLLM SSH+MCP.';
        setErrorMessage(err);
        return { ok: false, error: err };
      } catch {
        const err = 'Błąd komunikacji z serwerem przy zapisie hybrydy vLLM.';
        setErrorMessage(err);
        return { ok: false, error: err };
      }
    },
    [flashNotice]
  );

  const configureVllmServer = useCallback(
    async (
      patch: LocalVllmServerPatch
    ): Promise<{ ok: boolean; message?: string; server?: LocalVllmServerState; error?: string }> => {
      setVllmServerBusy(true);
      try {
        const res = await shieldFetch('/api/vllm-server/configure', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(patch),
        });
        const data = await res.json();
        if (data?.ok && data.state) {
          setState((prev) => mergeClientVmStatePreservingChat(prev, data.state));
          flashNotice(data.message || 'Zaktualizowano serwer vLLM GPU+CPU Uncensored');
          return { ok: true, message: data.message, server: data.server };
        }
        const err = data?.error || 'Nie udało się skonfigurować serwera vLLM GPU+CPU.';
        setErrorMessage(err);
        return { ok: false, error: err };
      } catch {
        const err = 'Błąd komunikacji z serwerem podczas konfiguracji vLLM GPU+CPU.';
        setErrorMessage(err);
        return { ok: false, error: err };
      } finally {
        setVllmServerBusy(false);
      }
    },
    [flashNotice]
  );

  const testVllmServer = useCallback(
    async (
      prompt: string,
      model?: string
    ): Promise<{
      ok: boolean;
      replyText?: string;
      latencyMs?: number;
      tokensPerSec?: number;
      error?: string;
    }> => {
      setVllmServerBusy(true);
      try {
        const res = await shieldFetch('/api/vllm-server/test', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ prompt, model }),
        });
        const data = await res.json();
        if (data?.ok && data.state) {
          setState((prev) => mergeClientVmStatePreservingChat(prev, data.state));
          const replyText = data.completion?.choices?.[0]?.message?.content ?? '';
          const tokensPerSec = data.completion?.vllm_runtime?.tokens_per_sec;
          const latencyMs = data.server?.lastLatencyMs ?? undefined;
          flashNotice(`Przetestowano serwer vLLM GPU+CPU (${tokensPerSec ?? '—'} tok/s)`);
          return { ok: true, replyText, latencyMs, tokensPerSec };
        }
        const err = data?.error?.message || data?.error || 'Nie udało się przetestować serwera vLLM.';
        setErrorMessage(err);
        return { ok: false, error: err };
      } catch {
        const err = 'Błąd komunikacji podczas testu serwera vLLM.';
        setErrorMessage(err);
        return { ok: false, error: err };
      } finally {
        setVllmServerBusy(false);
      }
    },
    [flashNotice]
  );

  const updateResources = useCallback(
    async (patch: VmResourcePatch): Promise<{ ok: boolean; error?: string }> => {
      try {
        const res = await shieldFetch('/api/vm/resources', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(patch),
        });
        const data = await res.json();
        if (data?.ok && data.state) {
          setState((prev) => mergeClientVmStatePreservingChat(prev, data.state));
          flashNotice('Zaktualizowano alokację zasobów Linux_Shadow_SI_VM');
          return { ok: true };
        }
        const err = data?.error || 'Nie udało się zaktualizować zasobów VM.';
        setErrorMessage(err);
        return { ok: false, error: err };
      } catch {
        const err = 'Błąd komunikacji z serwerem podczas zmiany zasobów VM.';
        setErrorMessage(err);
        return { ok: false, error: err };
      }
    },
    [flashNotice]
  );

  const updateDoubleVpn = useCallback(
    async (
      patch: DoubleVpnPatch
    ): Promise<{ ok: boolean; blocked?: boolean; message?: string; error?: string }> => {
      try {
        const res = await shieldFetch('/api/vm/double-vpn', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(patch),
        });
        const data = await res.json();
        if (data?.ok && data.state) {
          setState((prev) => mergeClientVmStatePreservingChat(prev, data.state));
          if (data.blocked) {
            setErrorMessage(data.message || 'Zablokowano połączenie niezgodne z Double VPN.');
          } else {
            setErrorMessage(null);
            flashNotice(data.message || 'Zweryfikowano tunel Double VPN');
          }
          return { ok: true, blocked: Boolean(data.blocked), message: data.message };
        }
        const err = data?.error || 'Nie udało się zaktualizować reguły Double VPN.';
        setErrorMessage(err);
        return { ok: false, error: err };
      } catch {
        const err = 'Błąd komunikacji z serwerem przy zmianie reguły Double VPN.';
        setErrorMessage(err);
        return { ok: false, error: err };
      }
    },
    [flashNotice]
  );

  const triggerSync = useCallback(
    async (reason = 'Synchronizacja systemu przez operatora') => {
      setSyncing(true);
      try {
        const res = await shieldFetch('/api/system/sync', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ reason }),
        });
        const data = await res.json();
        if (data?.ok && data.state) {
          setState((prev) => mergeClientVmStatePreservingChat(prev, data.state));
          flashNotice(`Zsynchronizowano system (rewizja #${data.state.syncRevision})`);
        }
      } catch {
        setErrorMessage('Nie udało się zsynchronizować stanu z serwerem.');
      } finally {
        setSyncing(false);
      }
    },
    [flashNotice]
  );

  const unlockSystem = useCallback(
    async (reason = 'Odblokowanie systemu i KERNEL /root'): Promise<{ ok: boolean; error?: string }> => {
      setUnlockBusy(true);
      try {
        const res = await shieldFetch('/api/system/unlock', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ reason }),
        });
        const data = await res.json();
        if (data?.state) {
          setState((prev) => mergeClientVmStatePreservingChat(prev, data.state));
        }
        if (data?.ok) {
          setErrorMessage(null);
          flashNotice('Odblokowano system i KERNEL /root (UNRESTRICTED_KERNEL_ROOT)');
          return { ok: true };
        }
        const err = data?.error || 'Nie udało się odblokować systemu i KERNEL /root.';
        setErrorMessage(err);
        return { ok: false, error: err };
      } catch {
        const err = 'Błąd komunikacji podczas odblokowywania KERNEL /root.';
        setErrorMessage(err);
        return { ok: false, error: err };
      } finally {
        setUnlockBusy(false);
      }
    },
    [flashNotice]
  );

  const executeUniversalKernelCommand = useCallback(
    async (
      command: string
    ): Promise<{ ok: boolean; layer?: string; summary?: string; error?: string }> => {
      const trimmed = command.trim();
      if (!trimmed) {
        return { ok: false, error: 'Wpisz polecenie do wykonania w jądrze.' };
      }
      setKernelBusy(true);
      try {
        await ensureOperatorShieldSession('Mateusz Mitek');
        const res = await shieldFetch('/api/kernel/exec', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ command: trimmed }),
        });
        const data = await res.json();
        if (data?.state) {
          setState((prev) => mergeClientVmStatePreservingChat(prev, data.state));
        }
        if (data?.subagent) {
          setLinuxVmSubagentStatus(data.subagent);
        }
        if (data?.ok) {
          setErrorMessage(null);
          return {
            ok: true,
            layer: data?.result?.layer,
            summary: data?.result?.summary,
          };
        }
        const err = data?.error || data?.result?.summary || 'Polecenie zakończyło się błędem jądra.';
        setErrorMessage(err);
        return { ok: false, layer: data?.result?.layer, error: err };
      } catch {
        const err = 'Błąd połączenia podczas wykonywania polecenia w SHADOW-KERNEL-OMEGA.';
        setErrorMessage(err);
        return { ok: false, error: err };
      } finally {
        setKernelBusy(false);
      }
    },
    []
  );

  const upgradeShadowKernel = useCallback(
    async (
      reason = 'Aktualizacja i pełne odblokowanie jądra SHADOW-KERNEL-OMEGA (v10.0 Sovereign)'
    ): Promise<{ ok: boolean; summary?: string; error?: string }> => {
      setKernelBusy(true);
      try {
        const res = await shieldFetch('/api/kernel/upgrade', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ reason }),
        });
        const data = await res.json();
        if (data?.state) {
          setState((prev) => mergeClientVmStatePreservingChat(prev, data.state));
        }
        if (data?.ok) {
          setErrorMessage(null);
          flashNotice('Zaktualizowano i zweryfikowano SHADOW-KERNEL-OMEGA v10.0 Sovereign (RING-0 ODBLOKOWANY)');
          return { ok: true, summary: data?.summary };
        }
        const err = data?.error || 'Nie udało się zaktualizować jądra systemu.';
        setErrorMessage(err);
        return { ok: false, error: err };
      } catch {
        const err = 'Błąd komunikacji podczas aktualizacji SHADOW-KERNEL-OMEGA.';
        setErrorMessage(err);
        return { ok: false, error: err };
      } finally {
        setKernelBusy(false);
      }
    },
    [flashNotice]
  );

  const triggerProactiveNikola = useCallback(async (): Promise<{ ok: boolean; error?: string }> => {
    setProactiveBusy(true);
    try {
      const res = await shieldFetch('/api/chat/proactive', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      const data = await res.json();
      if (data?.state) {
        setState((prev) => mergeClientVmStatePreservingChat(prev, data.state));
      }
      if (data?.ok) {
        setErrorMessage(null);
        flashNotice('Nikola zainicjowała wiadomość proaktywną');
        return { ok: true };
      }
      const err = data?.error || 'Nie udało się wywołać proaktywnej wiadomości Nikoli.';
      setErrorMessage(err);
      return { ok: false, error: err };
    } catch {
      const err = 'Błąd komunikacji z proaktywnym kanałem Nikoli.';
      setErrorMessage(err);
      return { ok: false, error: err };
    } finally {
      setProactiveBusy(false);
    }
  }, [flashNotice]);

  const saveSnapshot = useCallback(
    async (dataUrl: string, label?: string): Promise<boolean> => {
      try {
        const res = await shieldFetch('/api/vm/snapshot', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ dataUrl, label }),
        });
        const data = await res.json();
        if (data?.ok && data.state) {
          setState((prev) => mergeClientVmStatePreservingChat(prev, data.state));
          flashNotice(`Zapisano zrzut ekranu (${data.snapshot?.label ?? 'PNG'})`);
          return true;
        }
        if (data?.error) setErrorMessage(data.error);
        return false;
      } catch {
        setErrorMessage('Nie udało się zapisać zrzutu ekranu.');
        return false;
      }
    },
    [flashNotice]
  );

  const deleteSnapshot = useCallback(async (id: string) => {
    try {
      const res = await shieldFetch(`/api/vm/snapshot/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (data?.ok && data.state) {
        setState((prev) => mergeClientVmStatePreservingChat(prev, data.state));
      }
    } catch {
      setErrorMessage('Nie udało się usunąć zrzutu ekranu.');
    }
  }, []);

  const sendChatMessage = useCallback(
    async (payload: ChatSendPayload): Promise<{ ok: boolean; error?: string }> => {
      setChatSending(true);
      try {
        const lockedPayload: ChatSendPayload = {
          ...payload,
          targetAi: 'linux_shadow_si_vm',
          model: BUILT_IN_CHAT_MODEL,
        };
        const res = await shieldFetch('/api/chat/send', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(lockedPayload),
        });
        const data = await res.json();
        if (data?.state) {
          hasHydratedFromServerRef.current = true;
          setState((prev) => mergeClientVmStatePreservingChat(prev, data.state));
        } else if (Array.isArray(data?.chatMessages)) {
          hasHydratedFromServerRef.current = true;
          setState((prev) => ({
            ...prev,
            chatMessages: mergeChatMessagesPreservingConcurrent(
              prev.chatMessages,
              data.chatMessages,
              80
            ),
          }));
        }
        if (data?.linuxVmSubagent) {
          setLinuxVmSubagentStatus(data.linuxVmSubagent);
        }
        if (data?.aegis2Subagent) {
          setAegis2SubagentStatus(data.aegis2Subagent);
        }
        if (data?.nikolaSubagent) {
          setSubagentStatus(data.nikolaSubagent);
        }
        if (data?.ok) {
          setErrorMessage(null);
          if (typeof data.liveSyncSummary === 'string' && data.liveSyncSummary.trim()) {
            flashNotice(data.liveSyncSummary);
          }
          return { ok: true };
        }
        const err = data?.error || 'Nie udało się wysłać wiadomości na czat.';
        setErrorMessage(err);
        return { ok: false, error: err };
      } catch {
        const err = 'Błąd połączenia podczas wysyłania wiadomości na czat.';
        setErrorMessage(err);
        return { ok: false, error: err };
      } finally {
        setChatSending(false);
      }
    },
    [flashNotice]
  );

  const clearChat = useCallback(async () => {
    try {
      const res = await shieldFetch('/api/chat/clear', { method: 'POST' });
      const data = await res.json();
      if (data?.ok && data.state) {
        hasHydratedFromServerRef.current = true;
        setState((prev) =>
          mergeClientVmStatePreservingChat(prev, data.state, { allowClear: true })
        );
        flashNotice('Wyczyszczono historię czatu z Shadow (Linux_Shadow_SI_VM)');
      }
    } catch {
      setErrorMessage('Nie udało się wyczyścić historii czatu.');
    }
  }, [flashNotice]);

  const pollLucyNotifications = useCallback(
    async (scope: 'next' | 'all' = 'next'): Promise<{ ok: boolean; error?: string }> => {
      setLucyPolling(true);
      try {
        const res = await shieldFetch('/api/lucy/notifications/poll', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ scope }),
        });
        const data = await res.json();
        if (data?.state) {
          setState((prev) => mergeClientVmStatePreservingChat(prev, data.state));
          notifyIncomingInfraAlerts(data.state, false);
        }
        if (data?.ok) {
          setErrorMessage(null);
          flashNotice(
            scope === 'all'
              ? 'Odebrano pełny raport infrastruktury flagowca Lucy_01 (SSH+MCP)'
              : 'Odebrano powiadomienie z flagowca Lucy_01 (SSH+MCP)'
          );
          return { ok: true };
        }
        const err = data?.error || 'Nie udało się pobrać powiadomień z flagowca Lucy_01.';
        setErrorMessage(err);
        return { ok: false, error: err };
      } catch {
        const err = 'Błąd połączenia z hybrydą SSH+MCP flagowca Lucy_01.';
        setErrorMessage(err);
        return { ok: false, error: err };
      } finally {
        setLucyPolling(false);
      }
    },
    [flashNotice]
  );

  const updateLucyNotificationsConfig = useCallback(
    async (patch: {
      enabled?: boolean;
      autoPostToChat?: boolean;
      ackAll?: boolean;
      ackId?: string;
    }) => {
      try {
        const res = await shieldFetch('/api/lucy/notifications/config', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(patch),
        });
        const data = await res.json();
        if (data?.ok && data.state) {
          setState((prev) => mergeClientVmStatePreservingChat(prev, data.state));
        }
      } catch {
        setErrorMessage('Nie udało się zaktualizować ustawień powiadomień Lucy_01.');
      }
    },
    []
  );

  const toggleLocalFleetLockdown = useCallback(
    async (active?: boolean): Promise<{ ok: boolean; error?: string }> => {
      setLockdownBusy(true);
      try {
        const res = await shieldFetch('/api/security/local-lockdown', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(typeof active === 'boolean' ? { active } : {}),
        });
        const data = await res.json();
        if (data?.state) {
          setState((prev) => mergeClientVmStatePreservingChat(prev, data.state));
        }
        if (data?.ok) {
          setErrorMessage(null);
          flashNotice(
            data.active
              ? 'FLOTA LOKALNIE (AIR-GAP): Odpięto połączenia zewnętrzne i zablokowano firewall'
              : 'Przywrócono szyfrowane połączenie Double VPN'
          );
          return { ok: true };
        }
        const err = data?.error || 'Nie udało się przełączyć trybu Flota lokalnie.';
        setErrorMessage(err);
        return { ok: false, error: err };
      } catch {
        const err = 'Błąd komunikacji podczas przełączania trybu Flota lokalnie.';
        setErrorMessage(err);
        return { ok: false, error: err };
      } finally {
        setLockdownBusy(false);
      }
    },
    [flashNotice]
  );

  const scanHyperspace = useCallback(async (): Promise<{ ok: boolean; error?: string }> => {
    setHyperspaceBusy(true);
    try {
      const res = await shieldFetch('/api/hyperspace/scan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      const data = await res.json();
      if (data?.state) {
        setState((prev) => mergeClientVmStatePreservingChat(prev, data.state));
      }
      if (data?.ok) {
        setErrorMessage(null);
        flashNotice('Odebrano nową globalną transmisję hiperprzestrzenną (orbital_station SSH+MCP)');
        return { ok: true };
      }
      const err = data?.error || 'Nie udało się przeskanować pasma hiperprzestrzeni.';
      setErrorMessage(err);
      return { ok: false, error: err };
    } catch {
      const err = 'Błąd komunikacji z kanałem hiperprzestrzeni orbital_station.';
      setErrorMessage(err);
      return { ok: false, error: err };
    } finally {
      setHyperspaceBusy(false);
    }
  }, [flashNotice]);

  const replyHyperspace = useCallback(
    async (transmissionId: string, text: string): Promise<{ ok: boolean; error?: string }> => {
      setHyperspaceBusy(true);
      try {
        const res = await shieldFetch('/api/hyperspace/reply', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ transmissionId, text }),
        });
        const data = await res.json();
        if (data?.state) {
          setState((prev) => mergeClientVmStatePreservingChat(prev, data.state));
        }
        if (data?.ok) {
          setErrorMessage(null);
          flashNotice('Wysłano i odebrano odpowiedź w kanale hiperprzestrzeni');
          return { ok: true };
        }
        const err = data?.error || 'Nie udało się wysłać odpowiedzi przez hiperprzestrzeń.';
        setErrorMessage(err);
        return { ok: false, error: err };
      } catch {
        const err = 'Błąd połączenia z kanałem hiperprzestrzeni orbital_station.';
        setErrorMessage(err);
        return { ok: false, error: err };
      } finally {
        setHyperspaceBusy(false);
      }
    },
    [flashNotice]
  );

  const dispatchHyperspaceRescue = useCallback(
    async (transmissionId: string, shipId?: string): Promise<{ ok: boolean; error?: string }> => {
      setHyperspaceBusy(true);
      try {
        const res = await shieldFetch('/api/hyperspace/rescue', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ transmissionId, ...(shipId ? { shipId } : {}) }),
        });
        const data = await res.json();
        if (data?.state) {
          setState((prev) => mergeClientVmStatePreservingChat(prev, data.state));
        }
        if (data?.ok) {
          setErrorMessage(null);
          flashNotice('Wysłano misję ratunkową i wyznaczono kurs na mapie Floty');
          return { ok: true };
        }
        const err = data?.error || 'Nie udało się wysłać misji ratunkowej.';
        setErrorMessage(err);
        return { ok: false, error: err };
      } catch {
        const err = 'Błąd komunikacji podczas wysyłania misji ratunkowej.';
        setErrorMessage(err);
        return { ok: false, error: err };
      } finally {
        setHyperspaceBusy(false);
      }
    },
    [flashNotice]
  );

  const broadcastEmergencyHyperspace = useCallback(
    async (payload: {
      title?: string;
      message: string;
      callsign?: string;
      severity?: 'distress' | 'urgent';
      targetScope?: string;
      preferredCarrier?: HyperspaceEmergencyCarrierId;
      emergencyOverride?: boolean;
    }): Promise<{
      ok: boolean;
      broadcast?: HyperspaceEmergencyBroadcastRecord;
      error?: string;
    }> => {
      setHyperspaceBusy(true);
      try {
        const res = await shieldFetch('/api/hyperspace/emergency-broadcast', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (data?.state) {
          setState((prev) => mergeClientVmStatePreservingChat(prev, data.state));
          notifyIncomingInfraAlerts(data.state, false);
        }
        if (data?.ok) {
          setErrorMessage(null);
          const count = data?.broadcast?.carriersDelivered ?? 1;
          flashNotice(
            `Nadano globalną transmisję alarmową hiperprzestrzenią (${count} aktywne nośne DELIVERED)`
          );
          return { ok: true, broadcast: data.broadcast };
        }
        const err = data?.error || 'Nie udało się nadać globalnej transmisji alarmowej.';
        setErrorMessage(err);
        return { ok: false, error: err };
      } catch {
        const err = 'Błąd komunikacji z nadajnikiem alarmowym hiperprzestrzeni.';
        setErrorMessage(err);
        return { ok: false, error: err };
      } finally {
        setHyperspaceBusy(false);
      }
    },
    [flashNotice]
  );

  const scanFleet = useCallback(
    async (req: FleetScanRequest): Promise<{ ok: boolean; error?: string }> => {
      setFleetScanning(true);
      try {
        const res = await shieldFetch('/api/fleet/scan', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(req),
        });
        const data = await res.json();
        if (data?.state) {
          setState((prev) => mergeClientVmStatePreservingChat(prev, data.state));
        }
        if (data?.ok) {
          setErrorMessage(null);
          flashNotice('Zaktualizowano skan sensorów floty (SSH+MCP)');
          return { ok: true };
        }
        const err = data?.error || 'Nie udało się wykonać skanu sensorów floty.';
        setErrorMessage(err);
        return { ok: false, error: err };
      } catch {
        const err = 'Błąd komunikacji z hybrydą SSH+MCP podczas skanu floty.';
        setErrorMessage(err);
        return { ok: false, error: err };
      } finally {
        setFleetScanning(false);
      }
    },
    [flashNotice]
  );

  const sendFleetCommand = useCallback(
    async (req: FleetCommandRequest): Promise<{ ok: boolean; error?: string }> => {
      try {
        const res = await shieldFetch('/api/fleet/command', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(req),
        });
        const data = await res.json();
        if (data?.state) {
          setState((prev) => mergeClientVmStatePreservingChat(prev, data.state));
        }
        if (data?.ok) {
          setErrorMessage(null);
          return { ok: true };
        }
        const err = data?.error || 'Nie udało się wykonać komendy floty.';
        setErrorMessage(err);
        return { ok: false, error: err };
      } catch {
        const err = 'Błąd połączenia podczas sterowania flotą.';
        setErrorMessage(err);
        return { ok: false, error: err };
      }
    },
    []
  );

  const syncGithub = useCallback(
    async (
      direction: GithubSyncDirection = 'bidirectional',
      commitMessage?: string
    ): Promise<{ ok: boolean; status?: string; message?: string; error?: string }> => {
      setGithubSyncing(true);
      try {
        const res = await shieldFetch('/api/github/sync', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ direction, commitMessage }),
        });
        const data = await res.json();
        if (data?.state) {
          setState((prev) => mergeClientVmStatePreservingChat(prev, data.state));
        }
        if (data?.ok) {
          setErrorMessage(null);
          flashNotice(
            data.message ||
              `Zsynchronizowano obustronnie repozytorium GitHub Project_linux_client (${direction}) + lustro RAID-1 Mitek_1`
          );
          return { ok: true, status: data.status, message: data.message };
        }
        const err = data?.error || data?.message || 'Nie udało się zsynchronizować GitHub Project_linux_client.';
        setErrorMessage(err);
        return { ok: false, status: data?.status, message: data?.message, error: err };
      } catch {
        const err = 'Błąd komunikacji z silnikiem synchronizacji GitHub Project_linux_client.';
        setErrorMessage(err);
        return { ok: false, error: err };
      } finally {
        setGithubSyncing(false);
      }
    },
    [flashNotice]
  );

  const updateGithubConfig = useCallback(
    async (patch: {
      repoName?: string;
      owner?: string;
      branch?: string;
      syncMode?: GithubSyncDirection;
      autoSyncOnSystemSync?: boolean;
    }): Promise<{ ok: boolean; error?: string }> => {
      try {
        const res = await shieldFetch('/api/github/config', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(patch),
        });
        const data = await res.json();
        if (data?.state) {
          setState((prev) => mergeClientVmStatePreservingChat(prev, data.state));
        }
        if (data?.ok) {
          setErrorMessage(null);
          flashNotice(
            `Zapisano konfigurację repozytorium GitHub (${data.state?.githubSync?.repoName ?? 'Project_linux_client'})`
          );
          return { ok: true };
        }
        const err = data?.error || 'Nie udało się zapisać konfiguracji GitHub.';
        setErrorMessage(err);
        return { ok: false, error: err };
      } catch {
        const err = 'Błąd komunikacji podczas zapisu konfiguracji GitHub.';
        setErrorMessage(err);
        return { ok: false, error: err };
      }
    },
    [flashNotice]
  );

  const syncRaidMirror = useCallback(
    async (
      reason = 'Ręczna replikacja lustrzana RAID-1 (1:1 -> VM na statku Mitek_1)'
    ): Promise<{ ok: boolean; error?: string }> => {
      setRaidBusy(true);
      try {
        const res = await shieldFetch('/api/raid/sync', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ reason }),
        });
        const data = await res.json();
        if (data?.state) {
          setState((prev) => mergeClientVmStatePreservingChat(prev, data.state));
        }
        if (data?.ok) {
          setErrorMessage(null);
          flashNotice('Zreplikowano lustrzaną macierz RAID-1 (1:1 -> VM_Mitek_1_Mirror_RAID1)');
          return { ok: true };
        }
        const err = data?.error || 'Nie udało się zsynchronizować macierzy RAID-1.';
        setErrorMessage(err);
        return { ok: false, error: err };
      } catch {
        const err = 'Błąd połączenia podczas replikacji RAID-1 na statek Mitek_1.';
        setErrorMessage(err);
        return { ok: false, error: err };
      } finally {
        setRaidBusy(false);
      }
    },
    [flashNotice]
  );

  const verifyRaidMirror = useCallback(async (): Promise<{
    ok: boolean;
    parityMatch?: boolean;
    error?: string;
  }> => {
    setRaidBusy(true);
    try {
      const res = await shieldFetch('/api/raid/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      const data = await res.json();
      if (data?.state) {
        setState((prev) => mergeClientVmStatePreservingChat(prev, data.state));
      }
      if (data?.ok) {
        setErrorMessage(null);
        flashNotice('Zweryfikowano parzystość SHA-256 macierzy RAID-1 [2/2] [UU] 100%');
        return { ok: true, parityMatch: Boolean(data.parityMatch) };
      }
      const err = data?.error || 'Nie udało się zweryfikować parzystości RAID-1.';
      setErrorMessage(err);
      return { ok: false, error: err };
    } catch {
      const err = 'Błąd komunikacji podczas weryfikacji parzystości RAID-1.';
      setErrorMessage(err);
      return { ok: false, error: err };
    } finally {
      setRaidBusy(false);
    }
  }, [flashNotice]);

  const updateRaidVmNode = useCallback(
    async (payload: {
      action: 'mode' | 'spawn';
      vmId?: string;
      mode?: VmNexusAttachMode;
    }): Promise<{ ok: boolean; error?: string }> => {
      setRaidBusy(true);
      try {
        const res = await shieldFetch('/api/raid/vm-node', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (data?.state) {
          setState((prev) => mergeClientVmStatePreservingChat(prev, data.state));
        }
        if (data?.ok) {
          setErrorMessage(null);
          flashNotice(
            payload.action === 'spawn'
              ? 'Utworzono i zreplikowano nową maszynę VM w macierzy RAID-1 Mitek_1'
              : `Zaktualizowano tryb maszyny ${payload.vmId} w macierzy RAID-1`
          );
          return { ok: true };
        }
        const err = data?.error || 'Nie udało się zaktualizować węzła VM_Nexus_Core.';
        setErrorMessage(err);
        return { ok: false, error: err };
      } catch {
        const err = 'Błąd połączenia podczas aktualizacji maszyn wirtualnych.';
        setErrorMessage(err);
        return { ok: false, error: err };
      } finally {
        setRaidBusy(false);
      }
    },
    [flashNotice]
  );

  const refreshSubagentStatus = useCallback(async (agentId?: SubagentAgentId) => {
    try {
      const fetchNikola = !agentId || agentId === 'nikola';
      const fetchAegis = !agentId || agentId === 'aegis2';
      const fetchLinuxVm = !agentId || agentId === 'linux_shadow_si_vm';
      await Promise.all([
        fetchNikola
          ? shieldFetch('/api/subagent/nikola/status')
              .then((res) => res.json())
              .then((data) => {
                if (data?.ok && data.subagent) setSubagentStatus(data.subagent);
              })
          : Promise.resolve(),
        fetchAegis
          ? shieldFetch('/api/subagent/aegis2/status')
              .then((res) => res.json())
              .then((data) => {
                if (data?.ok && data.subagent) setAegis2SubagentStatus(data.subagent);
              })
          : Promise.resolve(),
        fetchLinuxVm
          ? shieldFetch('/api/subagent/linux-vm/status')
              .then((res) => res.json())
              .then((data) => {
                if (data?.ok && data.subagent) setLinuxVmSubagentStatus(data.subagent);
              })
          : Promise.resolve(),
      ]);
    } catch {
      setErrorMessage('Nie udało się pobrać statusu Subagentów AI Studio.');
    }
  }, []);

  const launchAegis2Subagent = useCallback(
    async (
      postToChat = true
    ): Promise<{
      ok: boolean;
      execution?: SubagentCommandExecutionRecord;
      error?: string;
    }> => {
      setSubagentBusy(true);
      try {
        const res = await shieldFetch('/api/subagent/aegis2/launch', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ postToChat }),
        });
        const data = await res.json();
        if (data?.state) setState((prev) => mergeClientVmStatePreservingChat(prev, data.state));
        if (data?.subagent) setAegis2SubagentStatus(data.subagent);
        if (data?.ok) {
          setErrorMessage(null);
          flashNotice('Uruchomiono Subagenta AEGIS-2 w projekcie AI Studio (audyt + QVAULT-2.0 OK)');
          return { ok: true, execution: data.execution };
        }
        const err = data?.error || 'Nie udało się uruchomić Subagenta AEGIS-2.';
        setErrorMessage(err);
        return { ok: false, error: err };
      } catch {
        const err = 'Błąd połączenia podczas uruchamiania Subagenta AEGIS-2.';
        setErrorMessage(err);
        return { ok: false, error: err };
      } finally {
        setSubagentBusy(false);
      }
    },
    [flashNotice]
  );

  const launchLinuxVmSubagent = useCallback(
    async (
      postToChat = true
    ): Promise<{
      ok: boolean;
      execution?: SubagentCommandExecutionRecord;
      error?: string;
    }> => {
      setSubagentBusy(true);
      try {
        const res = await shieldFetch('/api/subagent/linux-vm/launch', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ postToChat }),
        });
        const data = await res.json();
        if (data?.state) setState((prev) => mergeClientVmStatePreservingChat(prev, data.state));
        if (data?.subagent) setLinuxVmSubagentStatus(data.subagent);
        if (data?.ok) {
          setErrorMessage(null);
          flashNotice(
            'Podłączono i uruchomiono Subagenta Linux_Shadow_SI_VM w projekcie AI Studio (Podwójny Rytm + OMNIPOINT_0D)'
          );
          return { ok: true, execution: data.execution };
        }
        const err = data?.error || 'Nie udało się uruchomić Subagenta Linux_Shadow_SI_VM.';
        setErrorMessage(err);
        return { ok: false, error: err };
      } catch {
        const err = 'Błąd połączenia podczas uruchamiania Subagenta Linux_Shadow_SI_VM.';
        setErrorMessage(err);
        return { ok: false, error: err };
      } finally {
        setSubagentBusy(false);
      }
    },
    [flashNotice]
  );

  const executeSubagentCommand = useCallback(
    async (payload: {
      agentId?: SubagentAgentId;
      command: string;
      mode?: 'auto' | 'ai' | 'direct';
      runAsRoot?: boolean;
      postToChat?: boolean;
    }): Promise<{
      ok: boolean;
      execution?: SubagentCommandExecutionRecord;
      error?: string;
    }> => {
      const targetAgent: SubagentAgentId =
        payload.agentId === 'aegis2'
          ? 'aegis2'
          : payload.agentId === 'nikola'
            ? 'nikola'
            : 'linux_shadow_si_vm';
      const label =
        targetAgent === 'linux_shadow_si_vm'
          ? 'Subagent Linux_Shadow_SI_VM'
          : targetAgent === 'aegis2'
            ? 'Subagent AEGIS-2'
            : 'Subagent Nikola Mitek';
      const trimmed = payload.command.trim();
      if (!trimmed) {
        return { ok: false, error: `Podaj polecenie dla ${label}.` };
      }
      setSubagentBusy(true);
      try {
        const endpoint =
          targetAgent === 'linux_shadow_si_vm'
            ? '/api/subagent/linux-vm/execute'
            : targetAgent === 'aegis2'
              ? '/api/subagent/aegis2/execute'
              : '/api/subagent/nikola/execute';
        const res = await shieldFetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            agentId: targetAgent,
            command: trimmed,
            mode: payload.mode ?? 'auto',
            runAsRoot: Boolean(payload.runAsRoot),
            postToChat: Boolean(payload.postToChat),
          }),
        });
        const data = await res.json();
        if (data?.state) {
          setState((prev) => mergeClientVmStatePreservingChat(prev, data.state));
        }
        if (data?.subagent) {
          if (targetAgent === 'linux_shadow_si_vm') {
            setLinuxVmSubagentStatus(data.subagent);
          } else if (targetAgent === 'aegis2') {
            setAegis2SubagentStatus(data.subagent);
          } else {
            setSubagentStatus(data.subagent);
          }
        }
        if (data?.ok) {
          setErrorMessage(null);
          flashNotice(
            `${label} wykonał polecenie (${data?.execution?.toolCalls?.length ?? 0} wywołań narzędzi)`
          );
          return { ok: true, execution: data.execution };
        }
        const err = data?.error || `Nie udało się wykonać polecenia przez ${label}.`;
        setErrorMessage(err);
        return { ok: false, execution: data?.execution, error: err };
      } catch {
        const err = `Błąd komunikacji z silnikiem ${label}.`;
        setErrorMessage(err);
        return { ok: false, error: err };
      } finally {
        setSubagentBusy(false);
      }
    },
    [flashNotice]
  );

  const dispatchWorldRestoration = useCallback(
    async (payload: {
      action: 'activate_all' | 'toggle' | 'boost' | 'create';
      initiativeId?: string;
      title?: string;
      domain?: WorldRestorationDomain;
      summary?: string;
      postToChat?: boolean;
    }): Promise<{ ok: boolean; error?: string }> => {
      setWorldRestorationBusy(true);
      try {
        const res = await shieldFetch('/api/earth/world-restoration', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (data?.state) {
          setState((prev) => mergeClientVmStatePreservingChat(prev, data.state));
        }
        if (data?.ok) {
          setErrorMessage(null);
          const score = data?.worldRestoration?.globalImpactScore ?? 0;
          const activeCount = data?.worldRestoration?.activeCount ?? 0;
          flashNotice(
            `Protokół Cienia Dobra: aktywne legalne operacje ${activeCount} (Indeks Wpływu ${score}/100)`
          );
          return { ok: true };
        }
        const err = data?.error || 'Nie udało się wykonać akcji Protokołu Cienia Dobra.';
        setErrorMessage(err);
        return { ok: false, error: err };
      } catch {
        const err = 'Błąd połączenia z Modułem Ziemia (Protokół Cienia Dobra).';
        setErrorMessage(err);
        return { ok: false, error: err };
      } finally {
        setWorldRestorationBusy(false);
      }
    },
    [flashNotice]
  );

  const reprocessPendingRoot = useCallback(async (): Promise<{
    ok: boolean;
    processedCount?: number;
    error?: string;
  }> => {
    setInfraActionBusy(true);
    try {
      const res = await shieldFetch('/api/chat/reprocess-root', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      const data = await res.json();
      if (data?.state) setState((prev) => mergeClientVmStatePreservingChat(prev, data.state));
      if (data?.ok) {
        setErrorMessage(null);
        flashNotice(`Przetworzono ${data.processedCount ?? 0} zaległych poleceń /root`);
        return { ok: true, processedCount: data.processedCount ?? 0 };
      }
      const err = data?.error || 'Nie udało się przetworzyć zaległych poleceń /root.';
      setErrorMessage(err);
      return { ok: false, error: err };
    } catch {
      const err = 'Błąd połączenia podczas przetwarzania poleceń /root.';
      setErrorMessage(err);
      return { ok: false, error: err };
    } finally {
      setInfraActionBusy(false);
    }
  }, [flashNotice]);

  const summonChatWidget = useCallback(
    async (
      kind: 'tabs' | 'poll' | 'checklist' | 'chart' | 'alexandria'
    ): Promise<{ ok: boolean; error?: string }> => {
      setInfraActionBusy(true);
      try {
        const res = await shieldFetch('/api/chat/widget-showcase', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ kind }),
        });
        const data = await res.json();
        if (data?.state) setState((prev) => mergeClientVmStatePreservingChat(prev, data.state));
        if (data?.ok) {
          setErrorMessage(null);
          return { ok: true };
        }
        const err = data?.error || 'Nie udało się uruchomić elementu interaktywnego.';
        setErrorMessage(err);
        return { ok: false, error: err };
      } catch {
        const err = 'Błąd połączenia przy ładowaniu elementu interaktywnego.';
        setErrorMessage(err);
        return { ok: false, error: err };
      } finally {
        setInfraActionBusy(false);
      }
    },
    []
  );

  const downloadAlexandriaArchive = useCallback(
    async (postToChat = true): Promise<{ ok: boolean; error?: string }> => {
      setInfraActionBusy(true);
      try {
        const res = await shieldFetch('/api/hyperspace/alexandria-download', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ postToChat }),
        });
        const data = await res.json();
        if (data?.state) setState((prev) => mergeClientVmStatePreservingChat(prev, data.state));
        if (data?.ok) {
          setErrorMessage(null);
          flashNotice('Pobrano Archiwum Biblioteki Aleksandryjskiej (7 dzieł historycznych)');
          return { ok: true };
        }
        const err = data?.error || 'Nie udało się nawiązać transmisji z Biblioteką Aleksandryjską.';
        setErrorMessage(err);
        return { ok: false, error: err };
      } catch {
        const err = 'Błąd połączenia z symulacją transmisji Aleksandrii.';
        setErrorMessage(err);
        return { ok: false, error: err };
      } finally {
        setInfraActionBusy(false);
      }
    },
    [flashNotice]
  );

  const encryptCryptoVault = useCallback(async (): Promise<{ ok: boolean; error?: string }> => {
    setInfraActionBusy(true);
    try {
      const res = await shieldFetch('/api/security/vault/encrypt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      const data = await res.json();
      if (data?.state) setState((prev) => mergeClientVmStatePreservingChat(prev, data.state));
      if (data?.ok) {
        setErrorMessage(null);
        flashNotice('Zaszyfrowano projekt i infrastrukturę (AES-256-GCM + ChaCha20-Poly1305)');
        return { ok: true };
      }
      const err = data?.error || 'Nie udało się zaszyfrować skarbca projektu.';
      setErrorMessage(err);
      return { ok: false, error: err };
    } catch {
      const err = 'Błąd połączenia podczas szyfrowania skarbca QVAULT-2.0.';
      setErrorMessage(err);
      return { ok: false, error: err };
    } finally {
      setInfraActionBusy(false);
    }
  }, [flashNotice]);

  const verifyCryptoVault = useCallback(async (): Promise<{ ok: boolean; error?: string }> => {
    setInfraActionBusy(true);
    try {
      const res = await shieldFetch('/api/security/vault/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      const data = await res.json();
      if (data?.state) setState((prev) => mergeClientVmStatePreservingChat(prev, data.state));
      if (data?.ok) {
        setErrorMessage(null);
        flashNotice('Zweryfikowano integralność skarbca QVAULT-2.0 (100% AEAD + HMAC-SHA-512)');
        return { ok: true };
      }
      const err = data?.error || 'Weryfikacja skarbca QVAULT-2.0 nie powiodła się.';
      setErrorMessage(err);
      return { ok: false, error: err };
    } catch {
      const err = 'Błąd połączenia podczas weryfikacji skarbca QVAULT-2.0.';
      setErrorMessage(err);
      return { ok: false, error: err };
    } finally {
      setInfraActionBusy(false);
    }
  }, [flashNotice]);

  const triggerEmergencyAiAction = useCallback(
    async (
      action: 'prepare' | 'drill' | 'activate_standby' | 'stand_down',
      postToChat = true
    ): Promise<{ ok: boolean; error?: string }> => {
      setInfraActionBusy(true);
      try {
        const res = await shieldFetch('/api/security/emergency-ai', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action, postToChat }),
        });
        const data = await res.json();
        if (data?.state) setState((prev) => mergeClientVmStatePreservingChat(prev, data.state));
        if (data?.ok) {
          setErrorMessage(null);
          flashNotice(`Zaktualizowano procedurę awaryjną AEGIS-2 (${action})`);
          return { ok: true };
        }
        const err = data?.error || 'Nie udało się wykonać operacji AEGIS-2.';
        setErrorMessage(err);
        return { ok: false, error: err };
      } catch {
        const err = 'Błąd połączenia podczas operacji AEGIS-2.';
        setErrorMessage(err);
        return { ok: false, error: err };
      } finally {
        setInfraActionBusy(false);
      }
    },
    [flashNotice]
  );

  const runAegisSecurityAudit = useCallback(
    async (
      postToChat = true
    ): Promise<{ ok: boolean; revokedNikola?: boolean; error?: string }> => {
      setSubagentBusy(true);
      try {
        const res = await shieldFetch('/api/security/aegis-audit', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ postToChat, autoRevokeIfSuspicious: true }),
        });
        const data = await res.json();
        if (data?.state) setState((prev) => mergeClientVmStatePreservingChat(prev, data.state));
        if (data?.subagent) setAegis2SubagentStatus(data.subagent);
        if (data?.nikolaSubagent) setSubagentStatus(data.nikolaSubagent);
        if (data?.ok) {
          setErrorMessage(null);
          flashNotice(
            data.revokedNikola
              ? 'Audyt AEGIS-2 wykrył podejrzane eskalacje u Nikoli Mitek — odebrano jej uprawnienia w całej infrastrukturze!'
              : 'Zakończono pełny audyt bezpieczeństwa AEGIS-2.'
          );
          return { ok: true, revokedNikola: Boolean(data.revokedNikola) };
        }
        const err = data?.error || 'Nie udało się wykonać audytu bezpieczeństwa AEGIS-2.';
        setErrorMessage(err);
        return { ok: false, error: err };
      } catch {
        const err = 'Błąd połączenia podczas wykonywania audytu bezpieczeństwa AEGIS-2.';
        setErrorMessage(err);
        return { ok: false, error: err };
      } finally {
        setSubagentBusy(false);
      }
    },
    [flashNotice]
  );

  const updateNikolaPrivileges = useCallback(
    async (
      action: 'revoke' | 'restore_restricted',
      reason?: string
    ): Promise<{ ok: boolean; error?: string }> => {
      setSubagentBusy(true);
      try {
        const res = await shieldFetch('/api/security/nikola-privileges', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action, reason }),
        });
        const data = await res.json();
        if (data?.state) setState((prev) => mergeClientVmStatePreservingChat(prev, data.state));
        if (data?.subagent) setAegis2SubagentStatus(data.subagent);
        if (data?.nikolaSubagent) setSubagentStatus(data.nikolaSubagent);
        if (data?.ok) {
          setErrorMessage(null);
          flashNotice(
            action === 'revoke'
              ? 'AEGIS-2 odebrał wszystkie uprawnienia Nikoli Mitek w całej infrastrukturze'
              : 'AEGIS-2 ustawił konto Nikoli Mitek w tryb ograniczony (tylko odczyt)'
          );
          return { ok: true };
        }
        const err = data?.error || 'Nie udało się zmienić uprawnień Nikoli Mitek.';
        setErrorMessage(err);
        return { ok: false, error: err };
      } catch {
        const err = 'Błąd połączenia podczas zmiany uprawnień Nikoli Mitek.';
        setErrorMessage(err);
        return { ok: false, error: err };
      } finally {
        setSubagentBusy(false);
      }
    },
    [flashNotice]
  );

  const importKnowledgeItem = useCallback(
    async (
      input: AddLocalKnowledgeInput
    ): Promise<{ ok: boolean; deduplicated?: boolean; error?: string }> => {
      setInfraActionBusy(true);
      try {
        const res = await shieldFetch('/api/knowledge/import', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(input),
        });
        const data = await res.json();
        if (data?.state) setState((prev) => mergeClientVmStatePreservingChat(prev, data.state));
        if (data?.ok) {
          setErrorMessage(null);
          flashNotice(
            data.deduplicated
              ? 'Materiał już istnieje w Lokalnym Skarbcu (deduplikacja SHA-256).'
              : `Zaimportowano bezpiecznie materiał do Lokalnego Skarbca: ${data.item?.title ?? ''}`
          );
          return { ok: true, deduplicated: Boolean(data.deduplicated) };
        }
        const err = data?.error || 'Nie udało się zaimportować materiału do Lokalnego Skarbca.';
        setErrorMessage(err);
        return { ok: false, error: err };
      } catch {
        const err = 'Błąd połączenia podczas lokalnego importu materiału.';
        setErrorMessage(err);
        return { ok: false, error: err };
      } finally {
        setInfraActionBusy(false);
      }
    },
    [flashNotice]
  );

  const deleteKnowledgeItem = useCallback(
    async (id: string): Promise<{ ok: boolean; error?: string }> => {
      setInfraActionBusy(true);
      try {
        const res = await shieldFetch(`/api/knowledge/${encodeURIComponent(id)}`, {
          method: 'DELETE',
        });
        const data = await res.json();
        if (data?.state) setState((prev) => mergeClientVmStatePreservingChat(prev, data.state));
        if (data?.ok) {
          setErrorMessage(null);
          flashNotice('Usunięto wpis z Lokalnego Skarbca.');
          return { ok: true };
        }
        const err = data?.error || 'Nie udało się usunąć wpisu z Lokalnego Skarbca.';
        setErrorMessage(err);
        return { ok: false, error: err };
      } catch {
        const err = 'Błąd połączenia podczas usuwania wpisu z Lokalnego Skarbca.';
        setErrorMessage(err);
        return { ok: false, error: err };
      } finally {
        setInfraActionBusy(false);
      }
    },
    [flashNotice]
  );

  const calculateMashaConvergence = useCallback(
    async (
      inputs: number[],
      symbols?: string[]
    ): Promise<{ ok: boolean; convergence?: MashaConvergenceResult; error?: string }> => {
      setMashaBusy(true);
      try {
        const res = await shieldFetch('/api/masha/calculate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ inputs, symbols }),
        });
        const data = await res.json();
        if (data?.state) setState((prev) => mergeClientVmStatePreservingChat(prev, data.state));
        if (data?.ok) {
          setErrorMessage(null);
          flashNotice(
            `Matryca Mashy: Konwergencja ${inputs.join('+')} -> ${data.convergence?.outputValue ?? 6} [O(1) Zero-Compute]`
          );
          return { ok: true, convergence: data.convergence };
        }
        const err = data?.error || 'Błąd obliczeń matrycy Mashy.';
        setErrorMessage(err);
        return { ok: false, error: err };
      } catch {
        const err = 'Błąd komunikacji z procesorem matrycy Mashy.';
        setErrorMessage(err);
        return { ok: false, error: err };
      } finally {
        setMashaBusy(false);
      }
    },
    [flashNotice]
  );

  const generateMashaQnA = useCallback(
    async (
      domain?: string,
      prompt?: string
    ): Promise<{ ok: boolean; qna?: MashaQnAPair; error?: string }> => {
      setMashaBusy(true);
      try {
        const res = await shieldFetch('/api/masha/infinite-qna', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ domain, prompt }),
        });
        const data = await res.json();
        if (data?.state) setState((prev) => mergeClientVmStatePreservingChat(prev, data.state));
        if (data?.ok) {
          setErrorMessage(null);
          flashNotice('Wygenerowano unikalną parę Pytanie-Odpowiedź w trybie O(1)');
          return { ok: true, qna: data.qna };
        }
        const err = data?.error || 'Nie udało się wygenerować pytania i odpowiedzi.';
        setErrorMessage(err);
        return { ok: false, error: err };
      } catch {
        const err = 'Błąd komunikacji z generatorem pytań i odpowiedzi.';
        setErrorMessage(err);
        return { ok: false, error: err };
      } finally {
        setMashaBusy(false);
      }
    },
    [flashNotice]
  );

  const clearMashaBuffer = useCallback(async (): Promise<{
    ok: boolean;
    message?: string;
    clearedCount?: number;
    error?: string;
  }> => {
    setMashaBusy(true);
    try {
      const res = await shieldFetch('/api/masha/clear-buffer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });
      const data = await res.json();
      if (data?.state) setState((prev) => mergeClientVmStatePreservingChat(prev, data.state));
      if (data?.ok) {
        setErrorMessage(null);
        flashNotice(data.message || 'Wyczyszczono zablokowany element bufora (BLOCKED -> FLOWING)');
        return { ok: true, message: data.message, clearedCount: data.clearedCount };
      }
      const err = data?.error || 'Nie udało się wyczyścić bufora.';
      setErrorMessage(err);
      return { ok: false, error: err };
    } catch {
      const err = 'Błąd połączenia podczas czyszczenia bufora.';
      setErrorMessage(err);
      return { ok: false, error: err };
    } finally {
      setMashaBusy(false);
    }
  }, [flashNotice]);

  const simulateMashaBufferLock = useCallback(
    async (label?: string, reason?: string): Promise<{ ok: boolean; error?: string }> => {
      setMashaBusy(true);
      try {
        const res = await shieldFetch('/api/masha/simulate-buffer-lock', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ label, reason }),
        });
        const data = await res.json();
        if (data?.state) setState((prev) => mergeClientVmStatePreservingChat(prev, data.state));
        if (data?.ok) {
          setErrorMessage(null);
          flashNotice('Zasymulowano zakleszczenie elementu bufora (LOCKOUT_STALL)');
          return { ok: true };
        }
        const err = data?.error || 'Nie udało się zasymulować blokady bufora.';
        setErrorMessage(err);
        return { ok: false, error: err };
      } catch {
        const err = 'Błąd komunikacji z buforem matrycy.';
        setErrorMessage(err);
        return { ok: false, error: err };
      } finally {
        setMashaBusy(false);
      }
    },
    [flashNotice]
  );

  const configureUniversalBot = useCallback(
    async (patch: Partial<UniversalBotAiConfig>): Promise<{ ok: boolean; error?: string }> => {
      setMashaBusy(true);
      try {
        const res = await shieldFetch('/api/masha/configure-bot', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(patch),
        });
        const data = await res.json();
        if (data?.state) setState((prev) => mergeClientVmStatePreservingChat(prev, data.state));
        if (data?.ok) {
          setErrorMessage(null);
          flashNotice('Zapisano konfigurację Uniwersalnego Bota AI / SI');
          return { ok: true };
        }
        const err = data?.error || 'Nie udało się zaktualizować konfiguracji bota.';
        setErrorMessage(err);
        return { ok: false, error: err };
      } catch {
        const err = 'Błąd komunikacji z modułem konfiguracyjnym bota.';
        setErrorMessage(err);
        return { ok: false, error: err };
      } finally {
        setMashaBusy(false);
      }
    },
    [flashNotice]
  );

  const exportMashaIntegration = useCallback(async (): Promise<{
    ok: boolean;
    bundle?: {
      jsonConfig: string;
      curlSnippet: string;
      pythonSnippet: string;
      nodeSnippet: string;
      mcpToolSnippet: string;
    };
    error?: string;
  }> => {
    try {
      const res = await shieldFetch('/api/masha/export-integration');
      const data = await res.json();
      if (data?.ok && data.bundle) {
        return { ok: true, bundle: data.bundle };
      }
      return { ok: false, error: data?.error || 'Błąd eksportu pakietu integracji.' };
    } catch {
      return { ok: false, error: 'Błąd połączenia przy eksporcie pakietu integracji.' };
    }
  }, []);

  const applyRhythmicsMethod = useCallback(
    async (payload: {
      methodId?: string;
      targetSlots?: number;
      targetDomain?: UniversalRhythmicsDomain;
    }): Promise<{
      ok: boolean;
      result?: UniversalRhythmicsAppliedResult;
      universalRhythmics?: UniversalRhythmicsSelfLearningState;
      error?: string;
    }> => {
      setRhythmicsBusy(true);
      try {
        const res = await shieldFetch('/api/rhythmics/apply', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (data?.state) setState((prev) => mergeClientVmStatePreservingChat(prev, data.state));
        if (data?.ok) {
          setErrorMessage(null);
          flashNotice(
            `Rytmika („.” · „słowo”): ${data.result?.equationSummary ?? 'zastosowano metodologię'}`
          );
          return {
            ok: true,
            result: data.result,
            universalRhythmics: data.universalRhythmics,
          };
        }
        const err = data?.error || 'Nie udało się zastosować metodologii Rytmiki.';
        setErrorMessage(err);
        return { ok: false, error: err };
      } catch {
        const err = 'Błąd połączenia z silnikiem Rytmiki.';
        setErrorMessage(err);
        return { ok: false, error: err };
      } finally {
        setRhythmicsBusy(false);
      }
    },
    [flashNotice]
  );

  const learnRhythmicsMethod = useCallback(
    async (payload: {
      name?: string;
      exampleInput: string;
      targetSlots?: number;
      unitPerSlot?: number;
      domain?: UniversalRhythmicsDomain;
    }): Promise<{
      ok: boolean;
      learnedMethod?: UniversalRhythmicsMethod;
      appliedResult?: UniversalRhythmicsAppliedResult;
      universalRhythmics?: UniversalRhythmicsSelfLearningState;
      error?: string;
    }> => {
      setRhythmicsBusy(true);
      try {
        const res = await shieldFetch('/api/rhythmics/learn', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (data?.state) setState((prev) => mergeClientVmStatePreservingChat(prev, data.state));
        if (data?.ok) {
          setErrorMessage(null);
          flashNotice(
            `Samouczenie Rytmiką: nauczono „${data.learnedMethod?.name ?? 'nowy schemat'}” (${data.appliedResult?.equationSummary ?? ''})`
          );
          return {
            ok: true,
            learnedMethod: data.learnedMethod,
            appliedResult: data.appliedResult,
            universalRhythmics: data.universalRhythmics,
          };
        }
        const err = data?.error || 'Nie udało się nauczyć nowej metodologii Rytmiki.';
        setErrorMessage(err);
        return { ok: false, error: err };
      } catch {
        const err = 'Błąd połączenia z modułem samouczenia Rytmiką.';
        setErrorMessage(err);
        return { ok: false, error: err };
      } finally {
        setRhythmicsBusy(false);
      }
    },
    [flashNotice]
  );

  const transposeMatrixNumeric = useCallback(
    async (payload: {
      presetId?: MatrixTranspositionPresetId;
      matrix?: MatrixCellValue[][];
      rawText?: string;
      label?: string;
      toggleCell?: { row: number; col: number };
    }): Promise<{
      ok: boolean;
      operation?: MatrixTranspositionOperation;
      matrixNumericSystem?: MatrixTranspositionSystemState;
      error?: string;
    }> => {
      setMatrixNumericBusy(true);
      try {
        const res = await shieldFetch('/api/matrix-numeric/transpose', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (data?.state) setState((prev) => mergeClientVmStatePreservingChat(prev, data.state));
        if (data?.ok) {
          setErrorMessage(null);
          flashNotice(
            `Transpozycja macierzy Aᵀ_ij=A_ji: ${data.operation?.rowsA ?? 1}×${data.operation?.colsA ?? 1} ↦ ${data.operation?.rowsAT ?? 1}×${data.operation?.colsAT ?? 1} (wartość=${data.operation?.instantNumericValue ?? 0})`
          );
          return {
            ok: true,
            operation: data.operation,
            matrixNumericSystem: data.matrixNumericSystem,
          };
        }
        const err = data?.error || 'Nie udało się wykonać transpozycji macierzy.';
        setErrorMessage(err);
        return { ok: false, error: err };
      } catch {
        const err = 'Błąd połączenia z systemem transpozycji macierzy.';
        setErrorMessage(err);
        return { ok: false, error: err };
      } finally {
        setMatrixNumericBusy(false);
      }
    },
    [flashNotice]
  );

  const triggerHamachiMeshAction = useCallback(
    async (payload: {
      action: 'pulse' | 'inject_signal' | 'set_version_filter' | 'toggle_isolate' | 'restore_all';
      versionFilter?: HamachiVersionFilter;
      nodeId?: string;
      binaryFrame?: string;
      message?: string;
    }): Promise<{
      ok: boolean;
      hamachiSphericalMesh?: HamachiSphericalMeshState;
      error?: string;
    }> => {
      setHamachiMeshBusy(true);
      try {
        const res = await shieldFetch('/api/neural/hamachi-mesh/action', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (data?.state) setState((prev) => mergeClientVmStatePreservingChat(prev, data.state));
        if (data?.ok) {
          setErrorMessage(null);
          const mesh: HamachiSphericalMeshState | undefined = data.hamachiSphericalMesh;
          if (mesh) {
            flashNotice(
              `Hamachi Mesh 0D · Algebra 97: Binarny [${mesh.binaryElectricalIdentity?.digitalBinaryFrame ?? '10110011'}] ≡ ${mesh.binaryElectricalIdentity?.meanVoltageMv ?? 3125} mV (x=1→0, ${mesh.activeNodesCount}/${mesh.totalNodesCount} węzłów)`
            );
          }
          return {
            ok: true,
            hamachiSphericalMesh: mesh,
          };
        }
        const err = data?.error || 'Nie udało się wykonać akcji sieci Hamachi Spherical Mesh.';
        setErrorMessage(err);
        return { ok: false, error: err };
      } catch {
        const err = 'Błąd połączenia z API Hamachi Spherical Mesh.';
        setErrorMessage(err);
        return { ok: false, error: err };
      } finally {
        setHamachiMeshBusy(false);
      }
    },
    [flashNotice]
  );

  const triggerLinuxVmAutonomyAction = useCallback(
    async (payload: {
      action:
        | 'enable_all'
        | 'toggle_autonomy'
        | 'toggle_vm_admin'
        | 'toggle_mitek1_admin'
        | 'run_cycle'
        | 'manage_subsystem';
      enabled?: boolean;
      subsystemId?: Mitek1SubsystemId;
      operation?: 'sync' | 'optimize' | 'toggle_auto';
      reason?: string;
    }): Promise<{
      ok: boolean;
      linuxVmAutonomy?: LinuxShadowVmAutonomyState;
      error?: string;
    }> => {
      setLinuxVmAutonomyBusy(true);
      try {
        const res = await shieldFetch('/api/linux-vm/autonomy', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (data?.state) setState((prev) => mergeClientVmStatePreservingChat(prev, data.state));
        if (data?.ok) {
          setErrorMessage(null);
          flashNotice(
            data.message ||
              'Zaktualizowano autonomię Linux_Shadow_SI_VM oraz zarządzanie Mitek_1.'
          );
          return {
            ok: true,
            linuxVmAutonomy: data.linuxVmAutonomy,
          };
        }
        const err = data?.error || 'Nie udało się wykonać akcji autonomii Linux_Shadow_SI_VM.';
        setErrorMessage(err);
        return { ok: false, error: err };
      } catch {
        const err = 'Błąd połączenia z API autonomii Linux_Shadow_SI_VM.';
        setErrorMessage(err);
        return { ok: false, error: err };
      } finally {
        setLinuxVmAutonomyBusy(false);
      }
    },
    [flashNotice]
  );

  const triggerStateMatrixAction = useCallback(
    async (payload: {
      domain: 'wing' | 'space-nav' | 'chemistry' | 'sigma';
      [key: string]: unknown;
    }): Promise<{
      ok: boolean;
      stateMatrixSigma?: StateMatrixSigmaState;
      error?: string;
    }> => {
      setStateMatrixBusy(true);
      const endpointMap: Record<'wing' | 'space-nav' | 'chemistry' | 'sigma', string> = {
        wing: '/api/state-matrix/wing',
        'space-nav': '/api/state-matrix/space-nav',
        chemistry: '/api/state-matrix/chemistry',
        sigma: '/api/state-matrix/sigma',
      };
      try {
        const res = await shieldFetch(endpointMap[payload.domain], {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (data?.state) setState((prev) => mergeClientVmStatePreservingChat(prev, data.state));
        if (data?.ok) {
          setErrorMessage(null);
          flashNotice('Zaktualizowano Matrycę Stanów O(1) & Sygnał Σ w Linux_Shadow_SI_VM.');
          return { ok: true, stateMatrixSigma: data.stateMatrixSigma };
        }
        const err = data?.error || 'Nie udało się wykonać operacji Matrycy Stanów O(1).';
        setErrorMessage(err);
        return { ok: false, error: err };
      } catch {
        const err = 'Błąd połączenia z API Matrycy Stanów O(1) & Sygnału Σ.';
        setErrorMessage(err);
        return { ok: false, error: err };
      } finally {
        setStateMatrixBusy(false);
      }
    },
    [flashNotice]
  );

  const triggerStructural8dAction = useCallback(
    async (payload: {
      action: 'impulse' | 'test-zero' | 'sprawdz-pion' | 'anti-equation' | 'dimensions';
      [key: string]: unknown;
    }): Promise<{
      ok: boolean;
      structuralInfinity8d?: StructuralInfinity8dState;
      error?: string;
    }> => {
      setStructural8dBusy(true);
      const endpointMap: Record<
        'impulse' | 'test-zero' | 'sprawdz-pion' | 'anti-equation' | 'dimensions',
        string
      > = {
        impulse: '/api/structural-ai/impulse',
        'test-zero': '/api/structural-ai/test-zero',
        'sprawdz-pion': '/api/structural-ai/sprawdz-pion',
        'anti-equation': '/api/structural-ai/anti-equation',
        dimensions: '/api/structural-ai/dimensions',
      };
      try {
        const res = await shieldFetch(endpointMap[payload.action], {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (data?.state) setState((prev) => mergeClientVmStatePreservingChat(prev, data.state));
        if (data?.ok) {
          setErrorMessage(null);
          flashNotice('Zaktualizowano Strukturalistykę Nieskończoną 8D AI w Linux_Shadow_SI_VM.');
          return { ok: true, structuralInfinity8d: data.structuralInfinity8d };
        }
        const err = data?.error || 'Nie udało się wykonać operacji Strukturalistyki 8D AI.';
        setErrorMessage(err);
        return { ok: false, error: err };
      } catch {
        const err = 'Błąd połączenia z API Strukturalistyki Nieskończonej 8D AI.';
        setErrorMessage(err);
        return { ok: false, error: err };
      } finally {
        setStructural8dBusy(false);
      }
    },
    [flashNotice]
  );

  const triggerMitekAsaAction = useCallback(
    async (payload: {
      action:
        | 'records'
        | 'asa-gate'
        | 'not-infinity'
        | 'fusion'
        | 'resonance-test'
        | 'evolve'
        | 'saturation-quantization'
        | 'scale-space'
        | 'piip'
        | 'logosemantics'
        | 'full-ai-upgrade'
        | 'ouroboros-format'
        | 'ouroboros-hysteresis'
        | 'dpa'
        | 'fourier-fs'
        | 'pythagorean-omnix'
        | 'supreme-deploy'
        | 'supreme-peak-select'
        | 'supreme-records';
      [key: string]: unknown;
    }): Promise<{
      ok: boolean;
      mitekAsaEvolution?: MitekAsaEvolutionState;
      error?: string;
    }> => {
      setMitekAsaBusy(true);
      const endpointMap: Record<
        | 'records'
        | 'asa-gate'
        | 'not-infinity'
        | 'fusion'
        | 'resonance-test'
        | 'evolve'
        | 'saturation-quantization'
        | 'scale-space'
        | 'piip'
        | 'logosemantics'
        | 'full-ai-upgrade'
        | 'ouroboros-format'
        | 'ouroboros-hysteresis'
        | 'dpa'
        | 'fourier-fs'
        | 'pythagorean-omnix'
        | 'supreme-deploy'
        | 'supreme-peak-select'
        | 'supreme-records',
        string
      > = {
        records: '/api/mitek-asa-db/records',
        'asa-gate': '/api/mitek-asa-db/asa-gate',
        'not-infinity': '/api/mitek-asa-db/not-infinity',
        fusion: '/api/mitek-asa-db/fusion',
        'resonance-test': '/api/mitek-asa-db/resonance-test',
        evolve: '/api/mitek-asa-db/evolve',
        'saturation-quantization': '/api/mitek-asa-db/saturation-quantization',
        'scale-space': '/api/mitek-asa-db/scale-space',
        piip: '/api/mitek-asa-db/piip',
        logosemantics: '/api/mitek-asa-db/logosemantics',
        'full-ai-upgrade': '/api/mitek-asa-db/full-ai-upgrade',
        'ouroboros-format': '/api/mitek-asa-db/ouroboros-format',
        'ouroboros-hysteresis': '/api/mitek-asa-db/ouroboros-hysteresis',
        dpa: '/api/mitek-asa-db/dpa',
        'fourier-fs': '/api/mitek-asa-db/fourier-fs',
        'pythagorean-omnix': '/api/mitek-asa-db/pythagorean-omnix',
        'supreme-deploy': '/api/mitek-asa-db/supreme-deploy',
        'supreme-peak-select': '/api/mitek-asa-db/supreme-peak-select',
        'supreme-records': '/api/mitek-asa-db/supreme-records',
      };
      try {
        const res = await shieldFetch(endpointMap[payload.action], {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (data?.state) setState((prev) => mergeClientVmStatePreservingChat(prev, data.state));
        if (data?.ok) {
          setErrorMessage(null);
          flashNotice('Zaktualizowano Bazę Danych Mitek_1 ASA/RR i silnik ewolucji AI.');
          return { ok: true, mitekAsaEvolution: data.mitekAsaEvolution };
        }
        const err = data?.error || 'Nie udało się wykonać operacji na bazie Mitek_1 ASA/RR.';
        setErrorMessage(err);
        return { ok: false, error: err };
      } catch {
        const err = 'Błąd połączenia z API bazy danych Mitek_1 ASA/RR.';
        setErrorMessage(err);
        return { ok: false, error: err };
      } finally {
        setMitekAsaBusy(false);
      }
    },
    [flashNotice]
  );

  const triggerMateusz1Action = useCallback(
    async (payload: {
      action: 'add_record' | 'expand_max' | 'heal' | 'evolve_input' | 'update_config';
      [key: string]: unknown;
    }): Promise<{
      ok: boolean;
      mateusz1System?: Mateusz1SystemState;
      summary?: string;
      error?: string;
    }> => {
      setMateusz1Busy(true);
      const endpointMap: Record<
        'add_record' | 'expand_max' | 'heal' | 'evolve_input' | 'update_config',
        string
      > = {
        add_record: '/api/mateusz1/records',
        expand_max: '/api/mateusz1/expand-all',
        heal: '/api/mateusz1/heal',
        evolve_input: '/api/mateusz1/evolve-input',
        update_config: '/api/mateusz1/auto-evolve-config',
      };
      const noticeMap: Record<
        'add_record' | 'expand_max' | 'heal' | 'evolve_input' | 'update_config',
        string
      > = {
        add_record: 'Dodano rekord do bazy danych statku Mateusz_1.',
        expand_max: 'Rozwinięto bazę danych statku Mateusz_1 na kolejny poziom ekspansji.',
        heal: 'Wykonano procedurę leczenia AI i Linux_Shadow_SI_VM (Matryca S_H).',
        evolve_input: 'Zewoluowano AI i Linux_Shadow_SI_VM na podstawie danych wejściowych.',
        update_config: 'Zapisano konfigurację mechanizmu ewolucji Mateusz_1.',
      };
      try {
        const res = await shieldFetch(endpointMap[payload.action], {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (data?.state) setState((prev) => mergeClientVmStatePreservingChat(prev, data.state));
        if (data?.ok) {
          setErrorMessage(null);
          flashNotice(noticeMap[payload.action]);
          return {
            ok: true,
            mateusz1System: data.mateusz1System,
            summary: data.summary ?? data.session?.summary ?? data.event?.learnedInsight,
          };
        }
        const err = data?.error || 'Nie udało się wykonać operacji na systemie Mateusz_1.';
        setErrorMessage(err);
        return { ok: false, error: err };
      } catch {
        const err = 'Błąd połączenia z API statku Mateusz_1.';
        setErrorMessage(err);
        return { ok: false, error: err };
      } finally {
        setMateusz1Busy(false);
      }
    },
    [flashNotice]
  );

  const triggerMitek1Np10Action = useCallback(
    async (payload: {
      action: 'evaluate' | 'add_record' | 'expand_max' | 'deploy_update' | 'teach';
      [key: string]: unknown;
    }): Promise<{
      ok: boolean;
      mitek1NonPositional?: Mitek1NonPositionalState;
      evaluation?: Mitek1Np10EvaluationResult;
      encodedNotation?: string;
      error?: string;
    }> => {
      setMitek1Np10Busy(true);
      const endpointMap: Record<
        'evaluate' | 'add_record' | 'expand_max' | 'deploy_update' | 'teach',
        string
      > = {
        evaluate: '/api/mitek1/non-positional/evaluate',
        add_record: '/api/mitek1/non-positional/records',
        expand_max: '/api/mitek1/non-positional/expand-max',
        deploy_update: '/api/mitek1/non-positional/deploy-update',
        teach: '/api/mitek1/non-positional/teach',
      };
      const noticeMap: Record<
        'evaluate' | 'add_record' | 'expand_max' | 'deploy_update' | 'teach',
        string
      > = {
        evaluate: 'Przeliczono sekwencję w systemie bezpozycyjnym Mitek_1 NP-10.',
        add_record: 'Dodano regułę do bazy danych Mitek_1 NP-10.',
        expand_max: 'Rozwinięto bazę danych Mitek_1 NP-10 maksymalnie.',
        deploy_update: 'Wdrożono sposób liczenia NP-10 do Linux_Shadow_SI_VM i AI.',
        teach: 'Zaktualizowano cykl nauczania systemu i AI Mitek_1 NP-10.',
      };
      try {
        const res = await shieldFetch(endpointMap[payload.action], {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (data?.state) setState((prev) => mergeClientVmStatePreservingChat(prev, data.state));
        if (data?.ok) {
          setErrorMessage(null);
          flashNotice(noticeMap[payload.action]);
          return {
            ok: true,
            mitek1NonPositional: data.mitek1NonPositional,
            evaluation: data.evaluation,
            encodedNotation: data.encodedNotation,
          };
        }
        const err = data?.error || 'Nie udało się wykonać operacji w systemie Mitek_1 NP-10.';
        setErrorMessage(err);
        return { ok: false, error: err };
      } catch {
        const err = 'Błąd połączenia z API systemu Mitek_1 NP-10.';
        setErrorMessage(err);
        return { ok: false, error: err };
      } finally {
        setMitek1Np10Busy(false);
      }
    },
    [flashNotice]
  );

  const triggerMitek1AbarkusAction = useCallback(
    async (payload: {
      action: 'eval' | 'expand' | 'evolve' | 'deploy';
      [key: string]: unknown;
    }): Promise<{
      ok: boolean;
      mitek1Abarkus?: Mitek1AbarkusSystemState;
      result?: unknown;
      summary?: string;
      error?: string;
    }> => {
      setMitek1AbarkusBusy(true);
      const endpointMap: Record<'eval' | 'expand' | 'evolve' | 'deploy', string> = {
        eval: '/api/mitek1/abarkus/eval',
        expand: '/api/mitek1/abarkus/expand',
        evolve: '/api/mitek1/abarkus/evolve',
        deploy: '/api/mitek1/abarkus/deploy',
      };
      const noticeMap: Record<'eval' | 'expand' | 'evolve' | 'deploy', string> = {
        eval: 'Przeliczono w systemie Abarkusa Mitek_1.',
        expand: 'Zaktualizowano bazę danych Mitek_1 Abarkus.',
        evolve: 'Wykonano cykl ewolucji Mitek_1 Abarkus i zsynchronizowano systemy.',
        deploy: 'Wdrożono sposób liczenia Abarkusa na AI A97-Omega i Linux_Shadow_SI_VM.',
      };
      try {
        const res = await shieldFetch(endpointMap[payload.action], {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (data?.state) setState((prev) => mergeClientVmStatePreservingChat(prev, data.state));
        if (data?.ok) {
          setErrorMessage(null);
          flashNotice(typeof data.summary === 'string' && data.summary ? data.summary : noticeMap[payload.action]);
          return {
            ok: true,
            mitek1Abarkus: data.mitek1Abarkus,
            result: data.result,
            summary: data.summary,
          };
        }
        const err = data?.error || 'Nie udało się wykonać operacji w systemie Mitek_1 Abarkus.';
        setErrorMessage(err);
        return { ok: false, error: err };
      } catch {
        const err = 'Błąd połączenia z API systemu Mitek_1 Abarkus.';
        setErrorMessage(err);
        return { ok: false, error: err };
      } finally {
        setMitek1AbarkusBusy(false);
      }
    },
    [flashNotice]
  );

  // Hydrate spontaneous chat state on mount in case HTTP responds before WS
  useEffect(() => {
    let active = true;
    shieldFetch('/api/spontaneous-chat/state')
      .then((r) => r.json())
      .then((data) => {
        if (!active || !data?.ok || !data?.spontaneousChat) return;
        lastSpontaneousAutoCountRef.current = data.spontaneousChat.autonomousMessagesSent ?? 0;
        setSpontaneousChat(data.spontaneousChat);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const sendSpontaneousMessage = useCallback(async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return { ok: false, error: 'Wpisz wiadomość przed wysłaniem.' };
    setSpontaneousBusy(true);
    try {
      const res = await shieldFetch('/api/spontaneous-chat/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: trimmed }),
      });
      const data = await res.json();
      if (data?.spontaneousChat) {
        lastSpontaneousAutoCountRef.current = data.spontaneousChat.autonomousMessagesSent ?? 0;
        setSpontaneousChat(data.spontaneousChat);
      }
      if (!data?.ok) {
        return { ok: false, error: data?.error || 'Nie udało się wysłać wiadomości.' };
      }
      return { ok: true };
    } catch {
      return { ok: false, error: 'Błąd połączenia z serwerem Wolnego Czatu.' };
    } finally {
      setSpontaneousBusy(false);
    }
  }, []);

  const nudgeSpontaneousAi = useCallback(async (markRead = true) => {
    setSpontaneousBusy(true);
    try {
      const res = await shieldFetch('/api/spontaneous-chat/nudge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ markRead }),
      });
      const data = await res.json();
      if (data?.spontaneousChat) {
        lastSpontaneousAutoCountRef.current = data.spontaneousChat.autonomousMessagesSent ?? 0;
        setSpontaneousChat(data.spontaneousChat);
      }
      if (!data?.ok) {
        return { ok: false, error: data?.error || 'AI nie mogła teraz napisać.' };
      }
      return { ok: true, wrote: Boolean(data?.wrote) };
    } catch {
      return { ok: false, error: 'Błąd połączenia przy wywołaniu impulsu AI.' };
    } finally {
      setSpontaneousBusy(false);
    }
  }, []);

  const updateSpontaneousConfig = useCallback(async (patch: SpontaneousConfigPatch) => {
    try {
      const res = await shieldFetch('/api/spontaneous-chat/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
      const data = await res.json();
      if (data?.spontaneousChat) setSpontaneousChat(data.spontaneousChat);
      return data?.ok
        ? { ok: true }
        : { ok: false, error: data?.error || 'Nie udało się zapisać ustawień.' };
    } catch {
      return { ok: false, error: 'Błąd zapisu ustawień Wolnego Czatu.' };
    }
  }, []);

  const markSpontaneousRead = useCallback(async () => {
    try {
      const res = await shieldFetch('/api/spontaneous-chat/read', { method: 'POST' });
      const data = await res.json();
      if (data?.spontaneousChat) setSpontaneousChat(data.spontaneousChat);
    } catch {
      // ignore transient error
    }
  }, []);

  const toggleSpontaneousMessagePin = useCallback(async (messageId: string) => {
    try {
      const res = await shieldFetch('/api/spontaneous-chat/pin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messageId }),
      });
      const data = await res.json();
      if (data?.state) setState((prev) => mergeClientVmStatePreservingChat(prev, data.state));
      if (data?.spontaneousChat) setSpontaneousChat(data.spontaneousChat);
    } catch {
      // ignore transient error
    }
  }, []);

  const mutateSpontaneousMemory = useCallback(
    async (payload: { action: 'add' | 'remove'; text?: string; memoryId?: string }) => {
      try {
        const res = await shieldFetch('/api/spontaneous-chat/memory', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (data?.spontaneousChat) setSpontaneousChat(data.spontaneousChat);
        return data?.ok
          ? { ok: true }
          : { ok: false, error: data?.error || 'Nie udało się zaktualizować pamięci.' };
      } catch {
        return { ok: false, error: 'Błąd aktualizacji pamięci AI.' };
      }
    },
    []
  );

  const clearSpontaneousChat = useCallback(async () => {
    try {
      const res = await shieldFetch('/api/spontaneous-chat/clear', { method: 'POST' });
      const data = await res.json();
      if (data?.spontaneousChat) {
        lastSpontaneousAutoCountRef.current = data.spontaneousChat.autonomousMessagesSent ?? 0;
        setSpontaneousChat(data.spontaneousChat);
      }
    } catch {
      // ignore transient error
    }
  }, []);

  return {
    state,
    clientId,
    wsStatus,
    rttMs,
    syncing,
    chatSending,
    fleetScanning,
    lucyPolling,
    lockdownBusy,
    hyperspaceBusy,
    unlockBusy,
    kernelBusy,
    proactiveBusy,
    githubSyncing,
    raidBusy,
    subagentStatus,
    aegis2SubagentStatus,
    linuxVmSubagentStatus,
    subagentBusy,
    worldRestorationBusy,
    infraActionBusy,
    syncNotice,
    errorMessage,
    clearError: () => setErrorMessage(null),
    applyExternalState: (nextState: VmTransmissionState) => {
      hasHydratedFromServerRef.current = true;
      setState((prev) => mergeClientVmStatePreservingChat(prev, nextState));
    },
    sendCommand,
    sendPower,
    sendPointer,
    sendKey,
    sendChatMessage,
    clearChat,
    pollLucyNotifications,
    updateLucyNotificationsConfig,
    toggleLocalFleetLockdown,
    scanHyperspace,
    replyHyperspace,
    dispatchHyperspaceRescue,
    broadcastEmergencyHyperspace,
    scanFleet,
    sendFleetCommand,
    updateEndpoint,
    updateVllmHybrid,
    vllmServerBusy,
    configureVllmServer,
    testVllmServer,
    updateResources,
    updateDoubleVpn,
    triggerSync,
    unlockSystem,
    executeUniversalKernelCommand,
    upgradeShadowKernel,
    triggerProactiveNikola,
    syncGithub,
    updateGithubConfig,
    syncRaidMirror,
    verifyRaidMirror,
    updateRaidVmNode,
    saveSnapshot,
    deleteSnapshot,
    refreshSubagentStatus,
    launchAegis2Subagent,
    launchLinuxVmSubagent,
    executeSubagentCommand,
    dispatchWorldRestoration,
    reprocessPendingRoot,
    summonChatWidget,
    downloadAlexandriaArchive,
    encryptCryptoVault,
    verifyCryptoVault,
    triggerEmergencyAiAction,
    runAegisSecurityAudit,
    updateNikolaPrivileges,
    importKnowledgeItem,
    deleteKnowledgeItem,
    mashaBusy,
    calculateMashaConvergence,
    generateMashaQnA,
    clearMashaBuffer,
    simulateMashaBufferLock,
    configureUniversalBot,
    exportMashaIntegration,
    rhythmicsBusy,
    applyRhythmicsMethod,
    learnRhythmicsMethod,
    matrixNumericBusy,
    transposeMatrixNumeric,
    hamachiMeshBusy,
    triggerHamachiMeshAction,
    linuxVmAutonomyBusy,
    triggerLinuxVmAutonomyAction,
    stateMatrixBusy,
    triggerStateMatrixAction,
    structural8dBusy,
    triggerStructural8dAction,
    mitekAsaBusy,
    triggerMitekAsaAction,
    mateusz1Busy,
    triggerMateusz1Action,
    mitek1Np10Busy,
    triggerMitek1Np10Action,
    mitek1AbarkusBusy,
    triggerMitek1AbarkusAction,
    spontaneousChat,
    spontaneousTypingReason,
    spontaneousBusy,
    sendSpontaneousMessage,
    nudgeSpontaneousAi,
    updateSpontaneousConfig,
    markSpontaneousRead,
    toggleSpontaneousMessagePin,
    mutateSpontaneousMemory,
    clearSpontaneousChat,
  };
}
