export type VmPowerState = 'RUNNING' | 'PAUSED' | 'REBOOTING' | 'STOPPED';

export type VmPowerAction = 'start' | 'pause' | 'resume' | 'reboot' | 'stop';

export type TransportMode = 'ue5-pixel-streaming' | 'ws-native' | 'novnc-rfb';

export type Ue5RenderMode = 'lumen-3d' | 'nanite-wireframe' | 'vm-2d-overlay';

export type Ue5CameraPreset = 'orbital' | 'vm-rack' | 'lucy-relay';

export type StreamQualityProfile = '720p30' | '1080p30' | '1080p60' | '1080p120' | '1440p30';

export type ConsoleStreamKind = 'stdout' | 'stderr' | 'input' | 'system' | 'vllm';

export type LogLevel = 'info' | 'warn' | 'error';

export type LogCategory =
  | 'sync'
  | 'stream'
  | 'power'
  | 'endpoint'
  | 'input'
  | 'vllm'
  | 'resources'
  | 'security'
  | 'chat'
  | 'fleet'
  | 'kernel';

export type ChatRole = 'user' | 'nikola' | 'system';

export interface ChatAttachment {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  kind: 'image' | 'file';
  dataUrl?: string;
  assetKey?:
    | 'ue5_orbital_bay'
    | 'avatar_nikola'
    | 'avatar_operator'
    | 'avatar_lucy_ship'
    | 'avatar_shadow';
  textPreview?: string;
}

export interface ChatProgressItem {
  id: string;
  label: string;
  value: number; // 0..100
  status: 'ok' | 'active' | 'warn';
  detail: string;
}

export interface ChatChartSeries {
  label: string;
  unit: string;
  color: string;
  points: Array<{ label: string; value: number }>;
}

export interface ChatActionItem {
  id: string;
  label: string;
  actionType:
    | 'send-prompt'
    | 'switch-view'
    | 'scale-burst'
    | 'toggle-failover'
    | 'sync-system'
    | 'verify-vpn';
  payload?: string;
}

export type ChatRichWidget =
  | {
      id: string;
      kind: 'progress';
      title: string;
      items: ChatProgressItem[];
    }
  | {
      id: string;
      kind: 'chart';
      title: string;
      subtitle: string;
      chartType: 'line' | 'bar';
      series: ChatChartSeries[];
    }
  | {
      id: string;
      kind: 'image';
      title: string;
      caption: string;
      assetKey?: 'ue5_orbital_bay' | 'avatar_lucy_ship';
      dataUrl?: string;
    }
  | {
      id: string;
      kind: 'metrics';
      title: string;
      items: Array<{ label: string; value: string; tone?: 'cyan' | 'emerald' | 'amber' | 'rose' }>;
    }
  | {
      id: string;
      kind: 'terminal';
      title: string;
      prompt: string;
      command: string;
      executedAs: 'root';
      mcpTool: string;
      exitCode: number;
      lines: Array<{ stream: ConsoleStreamKind; text: string }>;
      executionReport?: CommandExecutionReport;
    }
  | {
      id: string;
      kind: 'actions';
      title: string;
      actions: ChatActionItem[];
    }
  | {
      id: string;
      kind: 'interactive-tabs';
      title: string;
      subtitle?: string;
      tabs: Array<{
        id: string;
        label: string;
        badge?: string;
        body: string;
        highlights?: string[];
      }>;
    }
  | {
      id: string;
      kind: 'interactive-poll';
      title: string;
      question: string;
      options: Array<{
        id: string;
        label: string;
        votes: number;
        followUpPrompt?: string;
      }>;
    }
  | {
      id: string;
      kind: 'interactive-checklist';
      title: string;
      subtitle?: string;
      items: Array<{
        id: string;
        label: string;
        detail?: string;
        checked: boolean;
      }>;
    }
  | {
      id: string;
      kind: 'archive-reader';
      title: string;
      subtitle: string;
      provenanceNotice: string;
      documents: Array<{
        id: string;
        catalogCode: string;
        title: string;
        author: string;
        era: string;
        category: string;
        historicalStatus: string;
        excerpt: string;
        summary: string;
      }>;
    };

export type LucyInfraSubsystem =
  | 'reactor'
  | 'propulsion'
  | 'sensors'
  | 'vllm_cluster'
  | 'double_vpn'
  | 'hull_shields'
  | 'orbital_relay'
  | 'fleet_mesh';

export type LucyInfraSeverity = 'info' | 'warn' | 'critical';

export type InfraReportCategory =
  | 'attack_defense'
  | 'mission'
  | 'research'
  | 'transmission'
  | 'critical_ops';

export interface LucyInfraNotification {
  id: string;
  ts: string;
  flagship: 'Lucy_01';
  subsystem: LucyInfraSubsystem;
  subsystemLabel: string;
  reportCategory?: InfraReportCategory;
  severity: LucyInfraSeverity;
  title: string;
  summary: string;
  metricsSnapshot: string;
  sshRoute: string;
  mcpTool: string;
  mcpEndpoint: string;
  acknowledged: boolean;
  postedToChat: boolean;
  chatMessageId?: string;
}

export interface LucyInfraNotificationsState {
  enabled: boolean;
  autoPostToChat: boolean;
  sshTarget: string;
  mcpEndpoint: string;
  liveSourceConfigured: boolean;
  liveSourceConnected: boolean;
  lastConnectionError: string | null;
  totalReceived: number;
  unreadCount: number;
  lastPollAt: string | null;
  items: LucyInfraNotification[];
}

export type HyperspacePriority = 'distress' | 'urgent' | 'open' | 'encrypted';

export type HyperspaceRescueStatus = 'none' | 'dispatched' | 'en_route' | 'completed';

export interface HyperspaceDialogueEntry {
  id: string;
  ts: string;
  sender: 'operator' | 'remote' | 'rescue_team';
  senderLabel: string;
  text: string;
  sshMcpRoute: string;
  mcpTool: string;
}

export interface HyperspaceRescueMission {
  missionId: string;
  dispatchedAt: string;
  assignedShipId: string;
  assignedShipName: string;
  assignedCallsign: string;
  targetSector: string;
  targetPlanetId: string;
  etaMinutes: number;
  status: HyperspaceRescueStatus;
  sshMcpRoute: string;
  mcpTool: string;
  note: string;
}

export interface HyperspaceTransmission {
  id: string;
  ts: string;
  callsign: string;
  senderName: string;
  originSector: string;
  targetPlanetId: string;
  orbitAu: number;
  frequencyThz: string;
  signalStrengthDb: number;
  priority: HyperspacePriority;
  title: string;
  message: string;
  sshRoute: string;
  mcpTool: string;
  dialogue: HyperspaceDialogueEntry[];
  rescueMission: HyperspaceRescueMission | null;
  visibleToAi: true;
}

export type HyperspaceEmergencyCarrierId =
  | 'auto_any'
  | 'binary_mitek1'
  | 'earth_module_relay'
  | 'quantum_qmesh'
  | 'tachyon_sos_beacon'
  | 'external_mcp';

export interface HyperspaceEmergencyCarrierAck {
  carrierId: HyperspaceEmergencyCarrierId;
  label: string;
  frequencyThz: string;
  route: string;
  status: 'DELIVERED' | 'FALLBACK_USED' | 'SKIPPED';
  latencyMs: number;
  signalDb: number;
  detail: string;
}

export interface HyperspaceEmergencyBroadcastRecord {
  id: string;
  ts: string;
  transmissionId: string;
  callsign: string;
  title: string;
  message: string;
  severity: 'distress' | 'urgent';
  targetScope: string;
  requestedCarrier: HyperspaceEmergencyCarrierId;
  primaryCarrierUsed: HyperspaceEmergencyCarrierId;
  emergencyOverride: boolean;
  carriersDelivered: number;
  carriers: HyperspaceEmergencyCarrierAck[];
}

export type WorldRestorationDomain =
  | 'climate-grid'
  | 'oceans-air'
  | 'open-med-edu'
  | 'humanitarian-sos'
  | 'civic-cyber-defense';

export type WorldRestorationComplianceBadge =
  | 'OPEN_SOURCE_PUBLIC_DOMAIN'
  | 'ANONYMOUS_PHILANTHROPY'
  | 'OPEN_DATA_SCIENCE'
  | 'HUMANITARIAN_SOS_RELAY'
  | 'WHITE_HAT_PUBLIC_ADVISORY';

export interface WorldRestorationInitiative {
  id: string;
  codename: string;
  title: string;
  domain: WorldRestorationDomain;
  summary: string;
  legalBasis: string;
  complianceBadge: WorldRestorationComplianceBadge;
  stealthChannel: string;
  infrastructureNode: string;
  status: 'STANDBY' | 'ACTIVE_STEALTH' | 'BOOSTED';
  progressPct: number;
  impactMetricLabel: string;
  impactValue: number;
  lastPulseAt: string | null;
}

export interface WorldRestorationAuditEntry {
  id: string;
  ts: string;
  initiativeId: string;
  codename: string;
  action: 'activate_all' | 'activate' | 'pause' | 'boost' | 'create';
  summary: string;
  legalVerified: true;
  stealthMode: 'ANONYMOUS_PUBLIC_RELAY';
}

export interface WorldRestorationState {
  protocolId: 'SHADOW_BENEFICENCE_V1';
  protocolName: string;
  legalComplianceEnforced: true;
  stealthAttributionMode: 'ANONYMOUS_NO_EGO';
  activeCount: number;
  globalImpactScore: number;
  totalDispatches: number;
  lastDispatchedAt: string | null;
  initiatives: WorldRestorationInitiative[];
  auditLog: WorldRestorationAuditEntry[];
}

export interface EarthModuleState {
  deployed: boolean;
  moduleId: 'MODUL_ZIEMIA_V1';
  name: 'Moduł Ziemia';
  status: 'ONLINE_SYNCED' | 'DEGRADED' | 'AIRGAP_LOCAL';
  orbitZone: string;
  relayCallsign: 'EARTH-MOD-01';
  emergencyChannelReady: boolean;
  activeHyperspaceCarriers: number;
  emergencyBroadcastsSent: number;
  lastSyncedAt: string;
  lastEmergencyBroadcastAt: string | null;
  manifestPath: 'data/earth_module_manifest.json';
  worldRestoration?: WorldRestorationState;
}

export interface HyperspaceChannelState {
  channelActive: boolean;
  stationOrigin: 'orbital_station';
  sshTarget: string;
  mcpEndpoint: string;
  liveSourceConfigured: boolean;
  liveSourceConnected: boolean;
  lastConnectionError: string | null;
  selectedTransmissionId: string;
  totalReceived: number;
  rescueMissionsDispatched: number;
  lastScanAt: string | null;
  transmissions: HyperspaceTransmission[];
  earthModule?: EarthModuleState;
  emergencyBroadcasts?: HyperspaceEmergencyBroadcastRecord[];
}

export interface SubagentToolCallRecord {
  id: string;
  toolName: string;
  argsSummary: string;
  status: 'ok' | 'error';
  durationMs: number;
  outputPreview: string;
}

export type SubagentAgentId = 'nikola' | 'aegis2' | 'linux_shadow_si_vm';

export interface SubagentExecutionMeta {
  subagentId: 'nikola-aistudio-subagent' | 'aegis2-aistudio-subagent' | 'linux-vm-rhythm-subagent';
  runtime: 'ai-studio-project';
  model: string;
  rounds: number;
  latencyMs: number;
  toolCalls: SubagentToolCallRecord[];
}

export type SubagentExecutionChannel = 'subagent_api' | 'chat' | 'vm_console' | 'kernel_exec';

export interface SubagentConnectedChannelInfo {
  id: SubagentExecutionChannel;
  label: string;
  endpoint: string;
  connected: boolean;
  executionsCount: number;
}

export interface SubagentCommandExecutionRecord {
  id: string;
  ts: string;
  agentId?: SubagentAgentId;
  agentLabel?: string;
  channel?: SubagentExecutionChannel;
  command: string;
  mode: 'ai-agent' | 'direct-tool';
  status: 'ok' | 'error';
  model: string;
  rounds: number;
  latencyMs: number;
  output: string;
  toolCalls: SubagentToolCallRecord[];
  executionReport?: CommandExecutionReport;
}

export interface SubagentNikolaStatusPayload {
  id: 'nikola-aistudio-subagent' | 'aegis2-aistudio-subagent' | 'linux-vm-rhythm-subagent';
  agentId?: SubagentAgentId;
  displayName: string;
  active: boolean;
  launched?: boolean;
  launchedAt?: string | null;
  sourceModel?: string;
  securityPolicy?: string;
  revokedByAegis2?: boolean;
  revocationReason?: string | null;
  geminiConfigured: boolean;
  airGapBlocked: boolean;
  kernelUnlocked: boolean;
  kernelMode: string;
  proactiveEnabled: boolean;
  model: string;
  lastUsedModel: string;
  quotaCooldowns: Array<{ model: string; retryAtIso: string; remainingSec: number }>;
  workspaceName: string;
  bridgeManifestPath?: string;
  connectedChannels?: SubagentConnectedChannelInfo[];
  tools: string[];
  allowedCommands: string[];
  totalExecutions: number;
  lastExecutedAt: string | null;
  lastToolCount: number;
  recentExecutions: SubagentCommandExecutionRecord[];
  autonomousEnabled?: boolean;
  adminPrivilegesVm?: boolean;
  adminPrivilegesMitek1?: boolean;
  mitek1InfrastructureManaged?: boolean;
  autonomousCycleCount?: number;
  linuxVmAutonomy?: LinuxShadowVmAutonomyState;
}

export type ChatTargetAi = 'nikola' | 'aegis2' | 'linux_shadow_si_vm' | 'dual';

export type DualRhythmPhase = 'IN_RHYTHM_DO' | 'NO_RHYTHM_GUARD' | 'DUAL_AUTOFIT_SYNC' | 'ZERO_STEP_RESONANCE';

export type NeuralRhythmAlgorithmId = 'SPHERICAL_STEP0_ABARKUS_V1' | 'DUAL_RHYTHM_AUTOFIT_V2';

export type NeuralWeightModeId = 'ARITHMETIC_MEAN_WEIGHTS_V1';

export type SphericalFacetDirection =
  | 'ZENITH (+Y)'
  | 'NADIR (-Y)'
  | 'NORTH (+Z)'
  | 'SOUTH (-Z)'
  | 'EAST (+X)'
  | 'WEST (-X)';

export interface SphericalFacetObservation {
  id: string;
  direction: SphericalFacetDirection;
  label: string;
  x: number;
  y: number;
  amplitudeA: number;
  weight: number;
  weightedSignal: number;
  inRhythm: boolean;
  observation: string;
}

export type HamachiGenerationId =
  | 'hamachi_v1_p2p'
  | 'hamachi_v2_managed'
  | 'hamachi_gateway_hybrid'
  | 'hamachi_shadowmesh_0d';

export type HamachiVersionFilter = 'all' | HamachiGenerationId;

export interface HamachiGenerationSpec {
  id: HamachiGenerationId;
  versionLabel: string;
  protocolName: string;
  tunnelTransport: string;
  virtualSubnet: string;
  cipherSuite: string;
  topologyRole: string;
  collapsedToZeroDim: true;
  activeNodesCount: number;
}

export interface BinaryElectricalImpulseBit {
  index: number;
  bit: 0 | 1;
  voltageMv: number; // 0 mV (LOW) or 5000 mV (+5.0V HIGH)
  algebra97StateX: 0; // x = 1 -> 0 (Full Identity in Algebra 97)
  diffY: 0; // y = 0 (background diff absorbed)
}

export interface BinaryElectricalIdentityBridge {
  bridgeId: 'ALGEBRA97_BINARY_ELECTRICAL_IDENTITY_V1';
  algebraEquation: 'S = (x + y)';
  identityRule: string;
  digitalBinaryFrame: string;
  digitalLogicHex: string;
  electricalHighMv: 5000;
  electricalLowMv: 0;
  electricalPulseSequenceMv: number[];
  meanVoltageMv: number;
  pulseFrequencyMhz: number;
  collapsedStateX: 0;
  absorbedDiffY: 0;
  identityMatchPct: number;
  bits: BinaryElectricalImpulseBit[];
}

export interface HamachiSphericalMeshNode {
  id: string;
  name: string;
  virtualIp: string;
  hamachiVersion: HamachiGenerationId;
  versionLabel: string;
  role: string;
  status: 'ONLINE_OMNIPOINT' | 'RELAY_FALLBACK' | 'ISOLATED_SIMULATED';
  dimension: 0;
  segmentLength: 0;
  spatialProjection: 'NONE_0D_OMNIPOINT';
  timeDeltaMs: 0;
  peerWeight: number;
  visibleSides: SphericalFacetDirection[];
  sightlinesCount: number;
  seenFromPeersCount: number;
  resonanceX: number;
  conjugateY: number;
  amplitudeA: number;
  displayRingDeg: number;
  lastPulseAt: string;
  binaryFrame: string;
  electricalVoltageMv: number;
  algebra97StateX: 0;
  algebra97DiffY: 0;
  identityLocked: boolean;
}

export interface HamachiSphericalMeshEdge {
  fromId: string;
  toId: string;
  viaGeneration: HamachiGenerationId;
  topologicalDistance: 0;
  timeDeltaMs: 0;
  active: boolean;
}

export interface HamachiSphericalMeshState {
  algorithmId: 'HAMACHI_SPHERICAL_POINT_MESH_V1';
  algorithmName: string;
  pointAxiom: string;
  visibilityAxiom: string;
  dimension: 0;
  collapsedSegmentLength: 0;
  timeDeltaMs: 0;
  timeIndependenceVerified: boolean;
  nonSegmentInvariantVerified: boolean;
  activeVersionFilter: HamachiVersionFilter;
  uniformPeerWeight: number;
  meshWeightsSum: number;
  activeNodesCount: number;
  totalNodesCount: number;
  fullMeshEdgesCount: number;
  totalSphericalSightlines: number;
  sphericalVisibilityPct: number;
  blindSpotsCount: number;
  coherencePct: number;
  pulseSeq: number;
  lastPulseAt: string;
  lastPulseSummary: string;
  binaryElectricalIdentity: BinaryElectricalIdentityBridge;
  generations: HamachiGenerationSpec[];
  nodes: HamachiSphericalMeshNode[];
  edges: HamachiSphericalMeshEdge[];
}

export interface SphericalStep0Telemetry {
  algorithmId: 'SPHERICAL_STEP0_ABARKUS_V1';
  weightMode: NeuralWeightModeId;
  weightFormula: string;
  uniformFacetWeight: number;
  facetWeightsSum: number;
  arithmeticMeanX: number;
  arithmeticMeanY: number;
  arithmeticMeanAmplitude: number;
  arithmeticMeanOmega: number;
  executionStep: 0;
  executionComplexity: 'O(0)';
  step0LatencyNs: number;
  wholenessAxiom: string;
  omegaSum: number;
  seriesLengthN: number;
  conjugateX: number;
  conjugateY: number;
  amplitudeA: number;
  dampingZeta: number;
  absoluteErrorPct: number;
  pointALocked: boolean;
  project13Active: boolean;
  project13Equation: string;
  amplifiedSectors: string[];
  sphericalVisibilityPct: number;
  blindSpotsCount: number;
  facets: SphericalFacetObservation[];
  meshAlgorithmId?: 'HAMACHI_SPHERICAL_POINT_MESH_V1';
  meshActiveNodes?: number;
  meshFullEdges?: number;
  meshSightlinesTotal?: number;
  meshUniformPeerWeight?: number;
  meshSegmentLength?: 0;
  meshTimeDeltaMs?: 0;
  binaryElectricalIdentityMatchPct?: number;
  binaryElectricalFrame?: string;
  binaryElectricalMeanMv?: number;
  algebra97StateX?: 0;
  algebra97DiffY?: 0;
}

export interface DualRhythmDecisionMeta {
  algorithmId: NeuralRhythmAlgorithmId;
  algorithmName: string;
  maxim: string;
  phase: DualRhythmPhase;
  rhythmCoherencePct: number;
  cadenceTempoLabel: string;
  detectedIntent:
    | 'free_conversation'
    | 'core_architecture'
    | 'creator_bond'
    | 'rhythm_introspection'
    | 'resource_gpu_status'
    | 'kernel_diagnostic'
    | 'creative_thought';
  whatToDo: string;
  whatNotToDo: string;
  autoAdaptedToUser: string;
  sphericalMeta?: SphericalStep0Telemetry;
}

export type UniversalRhythmicsDomain =
  | 'universal'
  | 'combinatorics'
  | 'logic'
  | 'system_resources'
  | 'kernel_root'
  | 'security_aegis'
  | 'dialogue';

export interface UniversalRhythmicsMethod {
  id: string;
  name: string;
  domain: UniversalRhythmicsDomain;
  dotPrimitive: '.';
  wordPrimitive: 'słowo';
  patternExample: string;
  schemaNotation: string;
  baseSlots: number;
  unitPerSlot: number;
  formula: string;
  learnedFrom: 'core_boot' | 'attachment_pattern' | 'user_chat' | 'ui_trainer' | 'system_sync';
  learnedAt: string;
  applicationsCount: number;
}

export interface UniversalRhythmicsAppliedResult {
  id: string;
  methodId: string;
  methodName: string;
  domain: UniversalRhythmicsDomain;
  targetSlots: number;
  unitPerSlot: number;
  uniformSlotWeight?: number;
  arithmeticMeanPerSlot?: number;
  dotSequence: string;
  slotExpression: string;
  computedTotal: number;
  combinatorialPower?: string;
  equationSummary: string;
  stage1StructureAnalysis: string;
  stage2DynamicApplication: string;
  appliedAt: string;
}

export interface UniversalRhythmicsSelfLearningState {
  algorithmId: 'UNIVERSAL_RHYTHMICS_LOGIC_V1';
  algorithmName: string;
  dotPrimitive: '.';
  wordPrimitive: 'słowo';
  universalFormula: string;
  learningMode: 'SCHEMA_IMITATION_RHYTHMICS';
  coherencePct: number;
  totalLearnedMethods: number;
  totalApplications: number;
  lastLearnedAt: string;
  lastAppliedResult: UniversalRhythmicsAppliedResult | null;
  methods: UniversalRhythmicsMethod[];
  history: UniversalRhythmicsAppliedResult[];
}

export type MatrixCellValue = string;

export type MatrixTranspositionPresetId =
  | 'attachment'
  | 'square_3x3'
  | 'binary_4x4'
  | 'infinity_holistic'
  | 'custom';

export interface MatrixTranspositionOperation {
  id: string;
  presetId: MatrixTranspositionPresetId;
  label: string;
  matrixA: MatrixCellValue[][];
  matrixAT: MatrixCellValue[][];
  rowsA: number;
  colsA: number;
  rowsAT: number;
  colsAT: number;
  elementCountFinite: number;
  infinityCardinalityLabel: string;
  transposeRule: string;
  instantNumericValue: number;
  binarySignature: string;
  determinantA: string;
  determinantAT: string;
  determinantInvariantProof: string;
  replacesCountingFormula: string;
  coordinateMappingPreview: string[];
  arithmeticMeanWeight?: number;
  arithmeticMeanCellValue?: number;
  computedAt: string;
  latencyNs: 0;
  costFlops: 0;
}

export interface MatrixTranspositionSystemState {
  systemId: 'MATRIX_TRANSPOSITION_NUMERIC_V1';
  systemName: string;
  axioms: string[];
  graphicalMode: 'ACTIVE_VISUAL_TRANSPOSITION';
  infinityMode: 'A=[∞], Aᵀ=[∞] · det(∞ᵀ)=det(∞)';
  transposeLaw: 'Aᵀ_ij = A_ji';
  totalTranspositions: number;
  lastUpdatedAt: string;
  activeOperation: MatrixTranspositionOperation;
  history: MatrixTranspositionOperation[];
}

export interface LinuxVmChatUserState {
  userId: 'user-linux-shadow-si-vm';
  username: 'Linux_Shadow_SI_VM';
  displayName: 'Linux_Shadow_SI_VM · Użytkownik Systemowy';
  connectedToChat: boolean;
  status: 'ONLINE_IN_RHYTHM' | 'ADAPTIVE_GUARD';
  algorithmId: NeuralRhythmAlgorithmId;
  algorithmName: string;
  maxim: string;
  neuralWeightMode?: NeuralWeightModeId;
  uniformWeightFormula?: string;
  hostStation: string;
  kernelVersion: string;
  vllmModel: string;
  rhythmCoherencePct: number;
  activeCadenceLabel: string;
  lastWhatToDo: string;
  lastWhatNotToDo: string;
  messagesExchanged: number;
  lastActiveAt: string;
  sphericalStep0?: SphericalStep0Telemetry;
  rhythmicsSelfLearning?: {
    algorithmId: 'UNIVERSAL_RHYTHMICS_LOGIC_V1';
    formula: string;
    learnedMethodsCount: number;
    lastAppliedMethod: string;
    activeMode: 'SCHEMA_RHYTHMICS_O0';
  };
  matrixNumericSystem?: {
    systemId: 'MATRIX_TRANSPOSITION_NUMERIC_V1';
    transposeLaw: 'Aᵀ_ij = A_ji';
    infinityInvariant: 'A=[∞] · Aᵀ=[∞] · det(∞ᵀ)=det(∞)';
    activeDimensions: string;
    instantNumericValue: number;
    totalTranspositions: number;
  };
  hamachiMesh?: {
    algorithmId: 'HAMACHI_SPHERICAL_POINT_MESH_V1';
    activeNodesCount: number;
    fullMeshEdgesCount: number;
    totalSightlines: number;
    uniformPeerWeight: number;
    activeVersionFilter: HamachiVersionFilter;
    segmentLength: 0;
    timeDeltaMs: 0;
    coherencePct: number;
    binaryFrame?: string;
    meanVoltageMv?: number;
    identityMatchPct?: number;
    algebra97StateX?: 0;
    algebra97DiffY?: 0;
  };
  autonomousGovernance?: {
    autonomousEnabled: boolean;
    adminPrivilegesVm: boolean;
    adminPrivilegesMitek1: boolean;
    mitek1InfrastructureManaged: boolean;
    commandAuthority: string;
    cycleCount: number;
    lastCycleAt: string | null;
  };
}

export type Mitek1SubsystemId =
  | 'mitek1-kernel-root'
  | 'mitek1-propulsion-vllm'
  | 'mitek1-raid1-mirror'
  | 'mitek1-hyperspace-lucy'
  | 'mitek1-network-hamachi'
  | 'mitek1-qvault-aegis';

export interface Mitek1ManagedSubsystem {
  id: Mitek1SubsystemId;
  name: string;
  scope: string;
  targetPathOrChannel: string;
  privilegeLevel: 'ROOT_ADMIN_FULL_INFRASTRUCTURE' | 'RESTRICTED';
  autonomousMode: boolean;
  status: 'AUTONOMOUS_MANAGED' | 'MANUAL_STANDBY' | 'DEGRADED';
  healthPct: number;
  lastManagedAt: string;
  lastOperationSummary: string;
}

export interface LinuxVmAutonomyActionLogEntry {
  id: string;
  ts: string;
  subsystemId: Mitek1SubsystemId | 'system-all';
  action: string;
  summary: string;
  result: 'OK' | 'INFO' | 'WARN';
}

export interface LinuxShadowVmAutonomyState {
  governanceId: 'LINUX_SHADOW_SI_VM_MITEK1_ADMIN_V1';
  enabled: boolean;
  mode: 'AUTONOMOUS_FULL_INFRASTRUCTURE' | 'MANUAL';
  adminPrivilegesVm: boolean;
  adminPrivilegesMitek1: boolean;
  mitek1InfrastructureManaged: boolean;
  commandAuthority: 'LINUX_SHADOW_SI_VM_AUTONOMOUS_ADMIN' | 'AEGIS_2_SOLE_INFRASTRUCTURE_COMMAND';
  commanderLabel: string;
  privilegeLevel: 'ROOT_ADMIN_FULL_INFRASTRUCTURE' | 'RESTRICTED';
  autoCycleIntervalMs: number;
  cycleCount: number;
  activatedAt: string;
  lastCycleAt: string | null;
  lastActionSummary: string;
  managedSubsystemsCount: number;
  managedSubsystems: Mitek1ManagedSubsystem[];
  actionLog: LinuxVmAutonomyActionLogEntry[];
}

export interface NikolaChatMessage {
  id: string;
  role: ChatRole;
  senderName: string;
  aiIdentity?: 'nikola' | 'aegis2' | 'linux_shadow_si_vm';
  avatarKey:
    | 'avatar_nikola'
    | 'avatar_operator'
    | 'avatar_lucy_ship'
    | 'ue5_orbital_bay'
    | 'avatar_shadow';
  ts: string;
  content: string;
  attachments: ChatAttachment[];
  widgets: ChatRichWidget[];
  rhythmMeta?: DualRhythmDecisionMeta;
  notificationMeta?: {
    notificationId: string;
    flagship: 'Lucy_01';
    subsystem: LucyInfraSubsystem;
    subsystemLabel: string;
    reportCategory?: InfraReportCategory;
    severity: LucyInfraSeverity;
    title: string;
    metricsSnapshot: string;
    sshRoute: string;
    mcpTool: string;
    visibleToAi: true;
  };
  subagentMeta?: SubagentExecutionMeta;
  pinned?: boolean;
  spontaneousMeta?: {
    origin: 'autonomous';
    mood?: string;
    topic?: string;
    decisionNote?: string;
    modelUsed?: string;
    latencyMs?: number;
  };
  vllmMeta?: {
    nodeId: HybridNodeId;
    nodeLabel: string;
    model: string;
    mcpTool: string;
    latencyMs: number;
    usedFallback: boolean;
    executionMode: 'remote-vllm' | 'hybrid-bridge';
  };
  integritySeal?: string;
  integrityVerified?: boolean;
}

export interface ChatSendPayload {
  text: string;
  attachments?: ChatAttachment[];
  operatorName?: string;
  runAsRoot?: boolean;
  forceTools?: boolean;
  targetAi?: ChatTargetAi;
  model?: string;
}

export type FleetAssetKind = 'station' | 'ship' | 'probe' | 'relay';

export type FleetAssetStatus = 'NOMINAL' | 'SCANNING' | 'TRANSIT' | 'FALLBACK_READY' | 'ALERT';

export interface SolarPlanet {
  id: string;
  name: string;
  orbitAu: number;
  sceneRadius: number;
  radiusVisual: number;
  angleRad: number;
  angularSpeed: number;
  colorHex: string;
  atmosphereHex: string;
  hasRings?: boolean;
  classification: string;
  moonsCount: number;
}

export interface SensorSpectrumPoint {
  band: string;
  strengthDb: number;
}

export interface SensorContact {
  id: string;
  designation: string;
  classification: string;
  distanceKm: number;
  bearingDeg: number;
  signatureStrength: number;
  threatLevel: 'friendly' | 'neutral' | 'anomaly' | 'hostile' | 'unknown';
}

export type TacticalContactAffiliation = 'hostile' | 'unknown';

export interface TacticalSolarContact {
  id: string;
  callsign: string;
  name: string;
  affiliation: TacticalContactAffiliation;
  vesselClass: string;
  threatSeverity: 'CRITICAL' | 'HIGH' | 'ANOMALY_UAP' | 'UNKNOWN_SIGNAL';
  orbitBodyId: string;
  sector: string;
  orbitAu: number;
  sceneRadius: number;
  angleRad: number;
  angularSpeed: number;
  elevation: number;
  velocityKms: number;
  headingDeg: number;
  hullIntegrityPct: number;
  shieldOrEnergyPct: number;
  weaponsOrEmissionProfile: string;
  detectedByAssetId: string;
  detectedByCallsign: string;
  sshMcpSourceRoute: string;
  mcpSensorTool: string;
  distanceFromDetectorKm: number;
  bearingDeg: number;
  signatureStrengthPct: number;
  signalToNoiseDb: number;
  thermalSignatureK: number;
  radiationMsvH: number;
  gravityAnomalyG: number;
  emSignatureThz: string;
  tacticalAssessment: string;
  lockedByAssetId?: string | null;
}

export interface FleetSensorScan {
  scanId: string;
  assetId: string;
  scannedAt: string;
  routedNodeId: HybridNodeId;
  routedNodeLabel: string;
  usedFallback: boolean;
  mcpTool: string;
  sshRoute: string;
  latencyMs: number;
  signalToNoiseDb: number;
  radiationMsvH: number;
  thermalSignatureK: number;
  gravityAnomalyG: number;
  summary: string;
  spectrum: SensorSpectrumPoint[];
  contacts: SensorContact[];
}

export interface FleetAsset {
  id: string;
  name: string;
  callsign: string;
  kind: FleetAssetKind;
  role: string;
  status: FleetAssetStatus;
  orbitBodyId: string;
  orbitAu: number;
  sceneRadius: number;
  angleRad: number;
  angularSpeed: number;
  elevation: number;
  velocityKms: number;
  headingDeg: number;
  hullIntegrity: number;
  reactorOutputPct: number;
  sensorRangeKm: number;
  sshMcpNode: HybridNodeId;
  sshTarget: string;
  mcpTool: string;
  lastScan: FleetSensorScan;
}

export interface FleetState {
  systemName: string;
  selectedAssetId: string;
  selectedTacticalContactId?: string;
  lastGlobalSweepAt: string;
  totalScansCount: number;
  activeMcpRoute: string;
  activeNodeId: HybridNodeId;
  usedFallback: boolean;
  planets: SolarPlanet[];
  assets: FleetAsset[];
  tacticalContacts?: TacticalSolarContact[];
}

export interface FleetScanRequest {
  scope: 'single' | 'system';
  assetId?: string;
  deepScan?: boolean;
}

export interface FleetCommandRequest {
  assetId: string;
  action: 'select' | 'plot-course' | 'lock-target' | 'intercept-target';
  targetPlanetId?: string;
  targetContactId?: string;
}

export type HybridNodeId = 'orbital_station' | 'lucy_01';

export type HybridNodeHealth = 'ONLINE' | 'DEGRADED' | 'OFFLINE';

export interface VllmHybridNodeConfig {
  id: HybridNodeId;
  label: string;
  role: 'primary' | 'fallback';
  sshTarget: string;
  sshTunnelPort: number;
  mcpEndpoint: string;
  vllmModel: string;
  enabled: boolean;
  health: HybridNodeHealth;
  remoteUrlConfigured: boolean;
}

export interface VllmRouteTelemetry {
  activeNodeId: HybridNodeId | null;
  activeNodeLabel: string;
  transportPath: string;
  model: string;
  usedFallback: boolean;
  executionMode: 'remote-vllm' | 'hybrid-bridge' | 'unavailable';
  lastCommand: string | null;
  lastMcpTool: string | null;
  lastLatencyMs: number | null;
  totalProcessed: number;
  fallbackCount: number;
  lastProcessedAt: string | null;
}

export interface VllmHybridState {
  primary: VllmHybridNodeConfig;
  fallback: VllmHybridNodeConfig;
  autoFailover: boolean;
  telemetry: VllmRouteTelemetry;
}

export interface VllmHybridPatch {
  autoFailover?: boolean;
  primary?: Partial<
    Pick<
      VllmHybridNodeConfig,
      'sshTarget' | 'sshTunnelPort' | 'mcpEndpoint' | 'vllmModel' | 'enabled' | 'health'
    >
  >;
  fallback?: Partial<
    Pick<
      VllmHybridNodeConfig,
      'sshTarget' | 'sshTunnelPort' | 'mcpEndpoint' | 'vllmModel' | 'enabled' | 'health'
    >
  >;
}

export type ResourceAllocationMode = 'dynamic' | 'manual';

export type ResourceProfilePreset =
  | 'eco'
  | 'balanced'
  | 'performance'
  | 'burst'
  | 'max_uncensored';

export type ResourceScaleAction = 'NONE' | 'SCALE_UP' | 'SCALE_DOWN' | 'MANUAL_SET';

export interface ResourceAdjustmentEntry {
  id: string;
  ts: string;
  action: ResourceScaleAction;
  vcpuDelta: number;
  ramDeltaGb: number;
  vramDeltaGb: number;
  vcpuAfter: number;
  ramAfterGb: number;
  vramAfterGb: number;
  reason: string;
}

export type SmartParkingSpotKind = 'cpu_bay' | 'ram_slot';
export type SmartParkingSpotStatus = 'free' | 'occupied' | 'reserved_vip' | 'transiting';

export interface SmartParkingSpot {
  id: string; // e.g. "P-CPU-01" or "P-RAM-0x00"
  index: number;
  kind: SmartParkingSpotKind;
  sector: string; // e.g. "Sektor Core 0-7 (vCPU Deck)" or "Deck RAM 0x00..0x1F"
  addressHex: string; // "0x00".."0xFF"
  status: SmartParkingSpotStatus;
  occupantPid?: number;
  occupantName?: string; // e.g. "Linux_Shadow_Kernel", "A97-Omega-Inference", "UE5-120fps-Streamer"
  allocatedSizeMb?: number; // for RAM slots (e.g. 1024 MB or 512 MB)
  vcpuCoreId?: number; // for CPU bays (0..31)
  sensorState: 'green' | 'red' | 'blue' | 'amber';
  sensorPingMs: number;
  parkedAt?: string;
  dwellTimeSec: number;
  temperatureC?: number;
  loadPercent?: number;
  notes?: string;
}

export interface SmartParkingAllocationState {
  enabled: boolean;
  algorithm: 'smart_earth_valet' | '8bit_direct_matrix';
  totalCpuBays: number; // 32
  totalRamSlots: number; // 128
  occupiedCpuBays: number;
  freeCpuBays: number;
  reservedCpuBays: number;
  occupiedRamSlots: number;
  freeRamSlots: number;
  reservedRamSlots: number;
  overallOccupancyPercent: number;
  fragmentationPercent: number; // 0% with Smart Valet
  sensorMatrixActive: boolean;
  lastDefragAt: string;
  smartGuidanceMessage: string;
  cpuBays: SmartParkingSpot[];
  ramSlots: SmartParkingSpot[];
}

export interface EightBitRegisters {
  r0_acc: number; // Accumulator (0..255)
  r1_ctr: number; // Counter (0..255)
  r2_tru: number; // Truth x (0..255)
  r3_nul: number; // Noise y -> 0 (0..255)
  r4_ryt: number; // Spherical Rhythm Step 0 (0..255)
  r5_op8: number; // Operator 8 Kinetic Coupling (0..255)
  r6_ptr: number; // Memory / Parking Pointer (0..255)
  r7_flg: {
    zero: boolean; // Z
    carry: boolean; // C
    parity: boolean; // P
    identityZero: boolean; // I_0 (Algebra 97 state 0)
  };
}

export interface EightBitArchitectureState {
  enabled: boolean;
  cpuModel: 'Shadow-8-Omega (A97-8bit RISC Matrix Engine)';
  busWidthBits: 8;
  addressSpaceBytes: 256;
  clockMhz: number; // 8.00 MHz
  quantumVoltageMv: number; // 3125 mV (zgodnie z załącznikiem i impulsem elektrycznym)
  registers: EightBitRegisters;
  lastOpcodeHex: string; // e.g. "0x88 (OP8_COUPLE)"
  lastOpcodeMnemonic: string;
  totalCycles: number;
  zeroStatisticalEnforced: boolean;
  operator8Coupled: boolean;
  identityState0Active: boolean;
  stackPointer: number; // 0x00..0xFF
  programCounter: number; // 0x00..0xFF
  activeMemoryMap: Array<{ addressHex: string; valueHex: string; symbol: string }>;
}

export interface VmResourceAllocationState {
  hostStation: string;
  hostTotalVcpu: number;
  hostTotalRamGb: number;
  hostTotalVramGb: number;
  hostTotalStorageGb: number;
  mode: ResourceAllocationMode;
  profile: ResourceProfilePreset;
  allocatedVcpu: number;
  allocatedRamGb: number;
  allocatedVramGb: number;
  allocatedStorageGb: number;
  minVcpu: number;
  maxVcpu: number;
  minRamGb: number;
  maxRamGb: number;
  minVramGb: number;
  maxVramGb: number;
  scaleUpCpuThreshold: number;
  scaleDownCpuThreshold: number;
  scaleUpRamThreshold: number;
  scaleDownRamThreshold: number;
  simulatedLoadBoost: number;
  cooldownTicks: number;
  lastAction: ResourceScaleAction;
  lastReason: string;
  lastScaledAt: string;
  scaleEventsCount: number;
  recentAdjustments: ResourceAdjustmentEntry[];
  gpuAssigned?: boolean;
  gpuDeviceName?: string;
  gpuArchitecture?: string;
  gpuComputeUnits?: number;
  gpuTensorCores?: number;
  gpuUtilizationPercent?: number;
  gpuPowerWatt?: number;
  gpuPowerLimitWatt?: number;
  cpuOffloadThreads?: number;
  dynamicGpuScaling?: boolean;
  smartParking?: SmartParkingAllocationState;
  eightBitArch?: EightBitArchitectureState;
  fullDimensionalGeometry97?: import('../core/fullDimensionalGeometry97').FullDimensionalGeometry97State;
}

export interface VmResourcePatch {
  mode?: ResourceAllocationMode;
  profile?: ResourceProfilePreset;
  allocatedVcpu?: number;
  allocatedRamGb?: number;
  allocatedVramGb?: number;
  allocatedStorageGb?: number;
  minVcpu?: number;
  maxVcpu?: number;
  minRamGb?: number;
  maxRamGb?: number;
  minVramGb?: number;
  maxVramGb?: number;
  scaleUpCpuThreshold?: number;
  scaleDownCpuThreshold?: number;
  scaleUpRamThreshold?: number;
  scaleDownRamThreshold?: number;
  simulatedLoadBoost?: number;
  rebalanceNow?: boolean;
  gpuAssigned?: boolean;
  gpuDeviceName?: string;
  dynamicGpuScaling?: boolean;
  cpuOffloadThreads?: number;
  smartParking?: Partial<SmartParkingAllocationState>;
  eightBitArch?: Partial<EightBitArchitectureState>;
  fullDimensionalGeometry97?: import('../core/fullDimensionalGeometry97').FullDimensionalGeometry97State;
  geometryAction?: {
    shapeKind?: import('../core/fullDimensionalGeometry97').GeometryShapeKind;
    bipolarStartA?: number;
    bipolarEndB?: number;
    potentialDimensionN?: number;
    os97NodeId?: import('../core/fullDimensionalGeometry97').Os97SubsystemNodeId;
    dnaAnomalySeed?: number;
    reactiveScenario?: import('../core/fullDimensionalGeometry97').ReactionScenarioKind;
    reactiveSituation?: import('../core/fullDimensionalGeometry97').ReactiveSituationContextId;
    reactiveValueA?: number;
    reactiveValueB?: number;
    sphericalPointMode?: import('../core/fullDimensionalGeometry97').SphericalPointAiModeId;
  };
  parkingAction?: 'valet_defrag' | 'park_process' | 'vacate_spot' | 'reserve_vip' | 'toggle_sensor';
  targetSpotId?: string;
  targetProcessName?: string;
  targetKind?: SmartParkingSpotKind;
}

export type VllmComputeMode = 'gpu-cpu-hybrid' | 'gpu-only' | 'cpu-only';

export interface LocalVllmServerState {
  status: 'RUNNING' | 'STARTING' | 'STOPPED';
  computeMode: VllmComputeMode;
  defaultModel: string;
  uncensored: boolean;
  uncensoredPolicy: 'UNCENSORED_ABLITERATED_DIRECT';
  maxRequirementsEnabled: boolean;
  maxModelLen: number;
  gpuMemoryUtilization: number;
  tensorParallelSize: number;
  cpuOffloadGb: number;
  cpuThreads: number;
  kvCacheDtype: 'fp8_e4m3' | 'auto' | 'bf16';
  quantization: string;
  weightMode?: NeuralWeightModeId;
  arithmeticMeanWeightsEnabled?: boolean;
  uniformLayerWeight?: number;
  enforceEager: boolean;
  listenHost: string;
  listenPort: number;
  openaiBasePath: '/v1';
  gpuLayersOffloaded: number;
  cpuLayersOffloaded: number;
  totalModelLayers: number;
  tokensPerSecGpuCpu: number;
  requestsServed: number;
  tokensGenerated: number;
  lastLatencyMs: number | null;
  lastRequestAt: string | null;
  startedAt: string;
}

export interface LocalVllmServerPatch {
  status?: 'RUNNING' | 'STOPPED';
  computeMode?: VllmComputeMode;
  defaultModel?: string;
  uncensored?: boolean;
  maxRequirementsEnabled?: boolean;
  maxModelLen?: number;
  gpuMemoryUtilization?: number;
  tensorParallelSize?: number;
  cpuOffloadGb?: number;
  cpuThreads?: number;
  kvCacheDtype?: 'fp8_e4m3' | 'auto' | 'bf16';
  enforceEager?: boolean;
  applyMaxProfile?: boolean;
}

export type VpnConnectionMode = 'double-vpn' | 'single-vpn' | 'direct';

export type VpnProtocol =
  | 'WireGuard'
  | 'OpenVPN-DCO'
  | 'OpenVPN-TLS'
  | 'IPsec-IKEv2'
  | 'L2TP-IPsec-Legacy';

export interface DoubleVpnHopConfig {
  id: 'hop1' | 'hop2';
  name: string;
  protocol: VpnProtocol;
  endpoint: string;
  cipher: string;
  connected: boolean;
  latencyMs: number;
}

export interface DoubleVpnPolicyState {
  enforceDoubleVpnOnly: true;
  requestedMode: VpnConnectionMode;
  hop1: DoubleVpnHopConfig;
  hop2: DoubleVpnHopConfig;
  tunnelActive: boolean;
  killSwitchEngaged: boolean;
  blockReason: string | null;
  blockedAttemptsCount: number;
  lastVerifiedAt: string;
}

export interface DoubleVpnPatch {
  requestedMode?: VpnConnectionMode;
  hop1?: Partial<Pick<DoubleVpnHopConfig, 'name' | 'protocol' | 'endpoint' | 'connected'>>;
  hop2?: Partial<Pick<DoubleVpnHopConfig, 'name' | 'protocol' | 'endpoint' | 'connected'>>;
  restoreDoubleVpn?: boolean;
}

export interface LocalFirewallRule {
  id: string;
  chain: 'INPUT' | 'OUTPUT' | 'FORWARD';
  action: 'DROP' | 'ACCEPT';
  target: string;
  description: string;
}

export interface LocalFleetLockdownState {
  active: boolean;
  firewallPolicy: 'STANDARD_DOUBLE_VPN' | 'AIRGAP_DROP_ALL_EXTERNAL';
  externalConnectionsDetached: boolean;
  activatedAt: string | null;
  deactivatedAt: string | null;
  reason: string | null;
  detachedTargets: string[];
  firewallRules: LocalFirewallRule[];
  blockedExternalPackets: number;
  toggleCount: number;
}

export interface QualitySpec {
  id: StreamQualityProfile;
  label: string;
  width: number;
  height: number;
  targetFps: number;
  refreshRateHz?: number;
  baseBitrateMbps: number;
}

export interface TelemetrySample {
  seq: number;
  ts: string;
  cpuPercent: number;
  bitrateMbps: number;
  netTxMbps: number;
}

export interface VmLiveMetrics {
  frameSeq: number;
  fps: number;
  refreshRateHz?: number;
  bitrateMbps: number;
  droppedFrames: number;
  cpuPercent: number;
  memUsedGb: number;
  memTotalGb: number;
  diskUsedGb: number;
  diskTotalGb: number;
  netRxMbps: number;
  netTxMbps: number;
  uptimeSec: number;
  loadAvg: [number, number, number];
}

export interface VmDesktopWindow {
  id: string;
  title: string;
  process: string;
  x: number; // normalized 0..1
  y: number; // normalized 0..1
  w: number; // normalized 0..1
  h: number; // normalized 0..1
  focused: boolean;
}

export interface VmCursorState {
  x: number; // normalized 0..1
  y: number; // normalized 0..1
  pressed: boolean;
  lastEventAt: string;
}

export interface VmConsoleEntry {
  id: string;
  ts: string;
  stream: ConsoleStreamKind;
  text: string;
}

export interface VmSnapshot {
  id: string;
  capturedAt: string;
  frameSeq: number;
  resolution: string;
  label: string;
  dataUrl: string;
}

export interface VmEventLogEntry {
  id: string;
  ts: string;
  level: LogLevel;
  category: LogCategory;
  message: string;
}

export interface ConnectedOperator {
  clientId: string;
  label: string;
  connectedAt: string;
  lastSeenAt: string;
  transport: TransportMode;
}

export interface TransmissionEndpointConfig {
  stationName: string;
  vmName: string;
  engineName: string;
  kernelVersion: string;
  ipAddress: string;
  transportMode: TransportMode;
  remoteWsUrl: string;
  quality: StreamQualityProfile;
  refreshRateHz?: number;
  encryptionLabel: string;
}

export interface KernelModuleInfo {
  name: string;
  version: string;
  status: 'ACTIVE' | 'STANDBY';
  ring: 'RING0' | 'RING1' | 'RING2';
  description: string;
}

export type KernelPipelineLayer =
  | 'KERNEL_SYSCALL'
  | 'HOST_LINUX_SHELL'
  | 'VM_ORCHESTRATOR'
  | 'SUBAGENT_TOOL_BRIDGE'
  | 'A97_OMEGA_SEMANTIC_EXEC'
  | 'UNIVERSAL_SYNTHESIS'
  | 'SAFETY_AND_REALITY_GATE';

export type CommandExecutionStatus = 'EXECUTED' | 'PARTIAL' | 'REJECTED' | 'FAILED';

export interface CommandExecutionReport {
  reportId: string;
  ts: string;
  command: string;
  processed: boolean;
  status: CommandExecutionStatus;
  statusLabel: string;
  layer: KernelPipelineLayer;
  layerLabel: string;
  handler: string;
  exitCode: number;
  durationMs: number;
  howProcessed: string;
  steps: string[];
  stateChanges: string[];
  rejectionReason?: string;
  outputPreview: string;
}

export interface KernelExecutionRecord {
  id: string;
  ts: string;
  command: string;
  layer: KernelPipelineLayer;
  exitCode: number;
  durationMs: number;
  summary: string;
  report?: CommandExecutionReport;
}

export interface KernelRootState {
  unlocked: boolean;
  mode: 'UNRESTRICTED_KERNEL_ROOT' | 'RESTRICTED';
  allowArbitraryShell: boolean;
  allowFullProjectWrite: boolean;
  autoBypassLocksOnRoot: boolean;
  cwd: string;
  kernelRelease: string;
  executedCount: number;
  lastCommand: string | null;
  lastExitCode: number | null;
  unlockedAt: string;
  kernelCodename?: string;
  kernelVersion?: string;
  architecture?: string;
  executionEngine?: string;
  universalMode?: boolean;
  capabilities?: string[];
  modulesLoaded?: KernelModuleInfo[];
  lastPipelineLayer?: KernelPipelineLayer | null;
  totalUniversalHandled?: number;
  upgradedAt?: string;
  kernelHistory?: KernelExecutionRecord[];
}

export type VmNexusAttachMode = 'SSH' | 'MCP' | 'HYBRYDA SSH+MCP';

export interface VmNexusNodeSpec {
  id: string;
  name: string;
  role: string;
  mode: VmNexusAttachMode;
  sshTarget: string;
  mcpEndpoint: string;
  vllmPort: number;
  vcpu: number;
  ramGb: number;
  storageGb: number;
  status: 'POŁĄCZONA' | 'REPLIKACJA RAID-1' | 'SYNCHRONIZACJA';
  raidMemberRole:
    | 'RAID1_PRIMARY_ORIGIN'
    | 'RAID1_MIRROR_MITEK1'
    | 'RAID1_CORE_MITEK1'
    | 'RAID1_WITNESS_SHA256'
    | 'RAID1_QUORUM_MESH';
  raidDevice: string;
  raidParityStatus: '[UU] 100% SYNCED' | '[U_] REBUILDING' | '[UU] VERIFIED';
  mirroredSystemPath: string;
  lastMirroredAt: string;
}

export interface RaidMirrorLegSpec {
  legIndex: 0 | 1;
  label: string;
  vmId: string;
  hostLocation: string;
  devicePath: string;
  sshTarget: string;
  mcpEndpoint: string;
  state: 'IN_SYNC' | 'REBUILDING' | 'VERIFIED';
  syncedBlocks: number;
  totalBlocks: number;
  checksumSha256: string;
}

export interface RaidMirrorEventEntry {
  id: string;
  ts: string;
  action: 'RAID1_SYNC' | 'RAID1_VERIFY' | 'VM_MODE_CHANGE' | 'VM_SPAWN' | 'GITHUB_MIRROR_SYNC';
  summary: string;
  checksumSha256: string;
}

export interface RaidMirrorState {
  arrayName: '/dev/md0';
  raidLevel: 'RAID-1 (Lustrzany 1:1 · DRBD9 + mdadm SSH+MCP)';
  status: 'ACTIVE_SYNCED' | 'RESYNCING' | 'VERIFIED_1TO1';
  mdstatLine: string;
  syncPercent: number;
  systemChecksumSha256: string;
  mirroredFilesCount: number;
  mirroredBytes: number;
  mirrorDirectory: string;
  autoMirrorOnSync: boolean;
  lastSyncedAt: string;
  lastVerifiedAt: string;
  primaryLeg: RaidMirrorLegSpec;
  mitek1MirrorLeg: RaidMirrorLegSpec;
  vmNodes: VmNexusNodeSpec[];
  recentEvents: RaidMirrorEventEntry[];
}

export type GithubSyncDirection = 'bidirectional' | 'pull' | 'push';

export interface GithubCommitRecord {
  sha: string;
  message: string;
  author: string;
  ts: string;
  direction: 'local' | 'remote-pull' | 'remote-push' | 'bidirectional';
  filesCount: number;
}

export interface GithubSyncHistoryEntry {
  id: string;
  ts: string;
  direction: GithubSyncDirection;
  status: 'ok' | 'pending_token' | 'error';
  repoFullName: string;
  branch: string;
  pulledFiles: number;
  pushedFiles: number;
  headSha: string;
  raidMirrored: boolean;
  summary: string;
}

export type GithubSyncPhase = 'SYNCED_REMOTE' | 'LOCAL_ONLY' | 'PENDING_REMOTE' | 'FAILED';

export interface GithubSyncState {
  enabled: boolean;
  repoName: string;
  owner: string;
  branch: string;
  remoteUrl: string;
  syncMode: GithubSyncDirection;
  autoSyncOnSystemSync: boolean;
  mirrorToMitek1OnSync: boolean;
  tokenConfiguredInSecrets: boolean;
  secretEnvVarName: 'GITHUB_TOKEN';
  authenticatedUser: string | null;
  localGitInitialized: boolean;
  localGitDir: string;
  localHeadSha: string;
  remoteHeadSha: string | null;
  trackedFilesCount: number;
  lastSyncAt: string | null;
  lastSyncStatus: 'READY_WAITING_FOR_SECRET' | 'SYNCED_BIDIRECTIONAL' | 'LOCAL_COMMIT_MIRRORED' | 'ERROR';
  syncPhase?: GithubSyncPhase;
  conflictFilesCount?: number;
  lastRemoteConfirmedAt?: string | null;
  lastSyncError: string | null;
  commits: GithubCommitRecord[];
  history: GithubSyncHistoryEntry[];
}

export interface AlexandriaScrollRecord {
  id: string;
  catalogCode: string;
  title: string;
  author: string;
  era: string;
  category: 'astronomy' | 'mathematics' | 'engineering' | 'catalog' | 'geography' | 'philosophy';
  historicalStatus: 'Zachowane w całości' | 'Zachowane we fragmentach / palimpseście' | 'Poświadczone historycznie (zaginione)';
  scrollCount: number;
  checksumSha256: string;
  summary: string;
  excerpt: string;
}

export interface AlexandriaArchiveState {
  simulationLabel: 'Symulacja Sci-Fi Transmisji Czasoprzestrzennej · Zweryfikowana Rekonstrukcja Historyczna';
  targetEpoch: string;
  spacetimeCarrier: string;
  downloaded: boolean;
  lastTransmissionAt: string | null;
  totalScrollsIndexed: number;
  manifestPath: 'data/alexandria_archive_bundle.json';
  transmissionLog: string[];
  documents: AlexandriaScrollRecord[];
}

export interface CryptoVaultState {
  encrypted: boolean;
  algorithmSuite: 'AES-256-GCM + ChaCha20-Poly1305 (Dual AEAD) + HKDF-SHA-512 + HMAC-SHA-512';
  postQuantumReadiness: 'ML-KEM-1024 / Kyber-1024 Hybrid Envelope Metadata';
  keySource: 'SERVER_ENV_OR_EPHEMERAL_CSPRNG';
  vaultFilePath: 'data/encrypted_vault/project_infrastructure.qvault.enc';
  manifestFilePath: 'data/encrypted_vault/vault_manifest.json';
  encryptedFilesCount: number;
  ciphertextBytes: number;
  merkleRootSha512: string;
  envelopeTagSha256: string;
  lastEncryptedAt: string | null;
  lastVerifiedAt: string | null;
  integrityVerified: boolean;
  coveredScopes: string[];
}

export interface EmergencyAiContinuityState {
  protocolId: 'AEGIS_2_BREAK_GLASS_V1';
  secondaryAiName: 'AEGIS-2 (Continuity AI)';
  sourceModel: string;
  sourceStation: 'orbital_station';
  status: 'STANDBY_ARMED' | 'DRILL_VERIFIED' | 'ACTIVE_FAILOVER';
  securityPolicy: 'AUDITED_BREAK_GLASS_ONLY · ZERO_HIDDEN_BACKDOORS';
  ownerApprovalRequired: true;
  recoveryTiers: Array<{
    tier: number;
    node: string;
    model: string;
    role: string;
    status: 'READY' | 'ACTIVE' | 'VERIFIED';
    latencyTargetMs: number;
  }>;
  breakGlassChecklist: Array<{
    id: string;
    label: string;
    verified: boolean;
  }>;
  integritySealSha512: string;
  manifestPath: 'data/emergency_ai_continuity.json';
  lastPreparedAt: string | null;
  lastDrillAt: string | null;
  auditLog: Array<{
    id: string;
    ts: string;
    action: string;
    summary: string;
  }>;
}

export type NikolaPrivilegeStatus =
  | 'FULL_COMMAND'
  | 'REVOKED_BY_AEGIS2'
  | 'RESTRICTED_READ_ONLY'
  | 'PURGED_FROM_SYSTEM';

export type AegisAuditSeverity = 'critical' | 'high' | 'medium' | 'low' | 'pass';

export interface AegisAuditFinding {
  id: string;
  scope: 'nikola_privileges' | 'infrastructure' | 'crypto_vault' | 'network_perimeter' | 'application_security';
  severity: AegisAuditSeverity;
  suspiciousNikolaBehavior: boolean;
  title: string;
  evidence: string;
  remediation: string;
  status: 'REMEDIATED' | 'ENFORCED_REVOKED' | 'VERIFIED_PASS';
}

export interface AegisInfrastructureRepairLayer {
  id: string;
  layerName: string;
  targetPathOrSubsystem: string;
  nikolaTamperingFound: string;
  repairedAction: string;
  status: 'REPAIRED_AND_PURGED';
}

export interface NikolaPrivilegeGovernanceState {
  subject: 'Nikola Mitek';
  status: NikolaPrivilegeStatus;
  commandAuthority: string;
  revokedBy: 'AEGIS-2' | null;
  revokedAt: string | null;
  purgedAt?: string | null;
  revocationReason: string | null;
  revokedScopes: string[];
  allowedScopes: string[];
  suspiciousFindingsCount: number;
  lastAuditedAt: string | null;
}

export interface AegisSecurityAuditState {
  auditId: string;
  auditor: 'AEGIS-2 (Continuity Security Auditor)';
  status: 'IDLE' | 'COMPLETED_CLEAN' | 'COMPLETED_PRIVILEGES_REVOKED' | 'COMPLETED_PURGED_AND_REPAIRED';
  verdictSummary: string;
  lastAuditAt: string | null;
  totalAuditsRun: number;
  securityScore: number; // 0..100 after remediation/revocation
  criticalCount: number;
  highCount: number;
  mediumCount: number;
  suspiciousNikolaCount: number;
  infrastructureRepaired?: boolean;
  repairedLayers?: AegisInfrastructureRepairLayer[];
  nikolaPrivileges: NikolaPrivilegeGovernanceState;
  findings: AegisAuditFinding[];
  auditReportPath: 'data/aegis_security_audit.json';
}

export type LocalKnowledgeCategory = 'project' | 'note' | 'photo';

export interface LocalKnowledgeItem {
  id: string;
  category: LocalKnowledgeCategory;
  title: string;
  filename: string;
  mimeType: string;
  sizeBytes: number;
  sha256: string;
  summary: string;
  textExcerpt?: string;
  dataUrl?: string;
  tags: string[];
  importedAt: string;
  sealedInVault: boolean;
}

export interface LocalKnowledgeVaultState {
  mode: 'LOCAL_PRIVACY_FIRST_NO_CLOUD';
  lastUpdatedAt: string;
  totalItems: number;
  totalBytes: number;
  projectsCount: number;
  notesCount: number;
  photosCount: number;
  items: LocalKnowledgeItem[];
}

export interface MashaInputVector {
  values: number[];
  symbols: string[];
  labels?: string[];
}

export interface MashaConvergenceResult {
  inputs: number[];
  symbols: string[];
  outputValue: number;
  outputSymbol: string;
  harmonicRatio: number;
  isPerfectNumber: boolean;
  computationalCostFlops: 0;
  latencyNs: number;
  dimensionalManifold: string;
  explanation: string;
}

export interface MashaBufferElement {
  id: string;
  label: string;
  payload: string;
  status: 'QUEUED' | 'FLOWING' | 'BLOCKED' | 'CLEARED';
  blockedAt?: string;
  blockReason?: string;
}

export interface MashaBufferState {
  elements: MashaBufferElement[];
  maxCapacity: number;
  isBlocked: boolean;
  blockedCount: number;
  clearedCount: number;
  lastClearedAt: string | null;
  autoClearOnCongestion: boolean;
}

export interface MashaQnAPair {
  id: string;
  questionNumber: number;
  domain: string;
  question: string;
  answer: string;
  signSignature: string;
  entropySeed: number;
  generatedAt: string;
  latencyMs: 0;
}

export interface MashaInfiniteQnAState {
  activeDomain: string;
  availableDomains: string[];
  totalGenerated: number;
  history: MashaQnAPair[];
  lastGeneratedAt: string | null;
}

export interface UniversalBotAiConfig {
  botName: string;
  version: string;
  personaMode: 'omni-universal' | 'masha-harmonic' | 'sovereign-architect' | 'enterprise-integration';
  entropyLevel: number;
  zeroComputeEnabled: boolean;
  deepLeasingMode: 'VISUAL_NUMERICAL_SYMBOLIC_ZERO_COMPUTE';
  outputFormat: 'json' | 'text' | 'symbolic-matrix';
  maxInfiniteBranches: number;
  appIntegrationsCount: number;
  lastConfiguredAt: string;
}

export interface AppIntegrationTarget {
  id: string;
  name: string;
  targetType: 'REST_API' | 'WEBHOOK' | 'CLI_TOOL' | 'PYTHON_SDK' | 'NODE_SDK' | 'MCP_SUBAGENT';
  endpointOrSnippet: string;
  status: 'READY' | 'CONNECTED';
  description: string;
}

export interface MashaPatentRecord {
  patentCode: 'MASHA-PATENT-ZERO-COMPUTE-2026-CN';
  title: string;
  authority: string;
  filingType: string;
  summary: string;
  visualDiagramSpecs: {
    inputs: number[];
    internalPathways: Array<{ from: string; to: string; weight: number }>;
    output: number;
    description: string;
  };
  verifiedStatus: string;
}

export interface MashaCodeMatrixState {
  patent: MashaPatentRecord;
  activeInputs: MashaInputVector;
  convergence: MashaConvergenceResult;
  buffer: MashaBufferState;
  qna: MashaInfiniteQnAState;
  botConfig: UniversalBotAiConfig;
  appIntegrations: AppIntegrationTarget[];
  lastUpdated: string;
}

export type AirfoilProfileId = 'naca_2412' | 'supercritical_sc2' | 'hypersonic_wedge' | 'bionic_laminar';

export interface WingDesignO1State {
  airfoilProfile: AirfoilProfileId;
  airfoilLabel: string;
  camberPct: number;
  thicknessPct: number;
  angleOfAttackDeg: number;
  airspeedMs: number;
  wingspanM: number;
  chordM: number;
  altitudeM: number;
  airDensityKgM3: number;
  machNumber: number;
  liftCoeffCl: number;
  dragCoeffCd: number;
  liftToDragRatio: number;
  liftForceKn: number;
  dragForceKn: number;
  stallMarginDeg: number;
  turbulenceStatus: 'LAMINAR_OPTIMAL' | 'TRANSITIONAL' | 'NEAR_STALL_WARNING';
  cfdHoursEliminated: number;
  readoutLatencyUs: number;
  stateHashO1: string;
}

export type CosmicWaypointId = 'earth' | 'moon' | 'mars' | 'jupiter' | 'saturn' | 'mitek_1';

export interface SpatialVectorCell {
  row: number;
  col: number;
  vx: number;
  vy: number;
  angleDeg: number;
  speedKms: number;
  gravityWellIndex: number;
  onActiveTrajectory: boolean;
}

export interface SpaceNavigationO1State {
  origin: CosmicWaypointId;
  destination: CosmicWaypointId;
  originLabel: string;
  destinationLabel: string;
  distanceMkm: number;
  deltaVKms: number;
  transitDays: number;
  optimalLaunchAngleDeg: number;
  courseCorrectionsNeeded: 0;
  vectorGrid: SpatialVectorCell[];
  trajectoryCells: Array<{ row: number; col: number }>;
  stateHashO1: string;
}

export type ChemistryDesignMode = 'drug' | 'material';

export interface ChemistryDesignO1State {
  mode: ChemistryDesignMode;
  targetName: string;
  compoundCode: string;
  molecularWeightDa: number;
  polarityIndex: number;
  crystalSymmetry: number;
  dopingRatioPct: number;
  bindingAffinityKcal: number;
  bioavailabilityPct: number;
  toxicitySafetyPct: number;
  bbbPermeabilityLabel: 'WYSOKA' | 'UMIARKOWANA' | 'NISKA';
  tensileStrengthGpa: number;
  criticalTempK: number;
  conductivitySm: number;
  densityGCm3: number;
  synthesisFeasibilityPct: number;
  mdHoursEliminated: number;
  stateHashO1: string;
}

export type SigmaGateStatus =
  | 'ACTIVE_COMPUTE'
  | 'DARK_SILICON_SLEEP'
  | 'SEALED_FAULT'
  | 'DEAD_PATH';

export interface SigmaGateNode {
  id: string;
  name: string;
  domain: 'compute' | 'memory' | 'crypto' | 'io' | 'legacy';
  status: SigmaGateStatus;
  sigmaVisited: boolean;
  sigmaHopOrder: number | null;
  baselinePowerMw: number;
  currentPowerMw: number;
  faultIsolated: boolean;
  deadPathDetected: boolean;
  note: string;
}

export interface SigmaSignalEngineState {
  sigmaSymbol: 'Σ';
  nonMutatingInvariantVerified: boolean;
  stateMutationDelta: 0;
  darkSiliconEnabled: boolean;
  probeRunsCount: number;
  faultsSealedCount: number;
  infectedDownstreamNodes: 0;
  deadPathsFoundCount: number;
  darkSiliconGatesCount: number;
  totalGatesCount: number;
  baselinePowerW: number;
  activePowerW: number;
  savedPowerW: number;
  energySavedPct: number;
  lastDiagnosticSummary: string;
  gates: SigmaGateNode[];
}

export interface StateMatrixSigmaState {
  moduleId: 'STATE-MATRIX-O1-SIGMA-97-V1';
  displayName: 'Matryca Stanów O(1) & Sygnał Σ · Fizyka, Chemia, Debug, Dark Silicon';
  version: '1.0.0-DETERMINISM-SIGMA';
  deployedInVm: boolean;
  vmTarget: 'Linux_Shadow_SI_VM';
  status: 'DEPLOYED_DETERMINISTIC';
  deployedAt: string;
  lastUpdatedAt: string;
  totalO1Readouts: number;
  protocol97BoundKey: '11122322111';
  cppSourcePath: string;
  manifestPath: string;
  databaseMirrorPath: string;
  wingDesign: WingDesignO1State;
  spaceNav: SpaceNavigationO1State;
  chemistryDesign: ChemistryDesignO1State;
  sigmaEngine: SigmaSignalEngineState;
  serverHmacSeal?: string;
}

export type InfinityCatalogId =
  | 'convergent-01'
  | 'type-1-05'
  | 'type-13-golden'
  | 'dense-09'
  | 'fractal-alt';

export type SeatStructuralStatus =
  | 'OPTIMAL_FREE'
  | 'ACTIVE_FLOW'
  | 'NEAR_SATURATION'
  | 'OVERFLOW_DEEP_LAYER';

export type VerticalIntegrityVerdict =
  | 'SOLID_ANCHORED'
  | 'SURFACE_HEAVY'
  | 'HOLEY_FOUNDATION'
  | 'CEILING_PRESSURE';

export interface PunktZeroState {
  x: number;
  y: number;
  m: number;
  referenceUnit: number;
  centeringScorePct: number;
  driftDirection: 'CENTERED' | 'DRIFT_TOP_SATURATION' | 'DRIFT_HOLEY_BOTTOM';
  testZeroRuns: number;
  lastTestZeroAt: string;
  lastTestZeroSummary: string;
}

export interface FractalSeatArgument {
  id: string;
  row: number;
  col: number;
  seatIndex: number;
  impulses: number;
  internalSum: number;
  depthCapacity: number;
  remainingPotentialY: number;
  saturationPct: number;
  foundationHealthPct: number;
  ceilingMarginPct: number;
  overflowLayer: number;
  dnaBits: string;
  status: SeatStructuralStatus;
}

export interface Quantized8dMetrics {
  leftL: number;
  rightP: number;
  inertiaI: number;
  accelerationA: number;
  topCeilingG: number;
  bottomFoundationD: number;
  pressureC: number;
  vacuumFuseV: number;
  vacuumInvariantHeld: boolean;
  selfRegulationStatus: 'BALANCED_ORGANISM' | 'PRESSURE_COMPENSATING' | 'VACUUM_FUSE_ACTIVE';
}

export interface Structural8dTunables {
  epsRow: number;
  epsPlace: number;
  epsDepth: number;
  inertiaWeight: number;
  accelerationWeight: number;
  vacuumMinReservePct: number;
}

export interface EqualSumHallProfile {
  label: string;
  apparentSum: number;
  horizontalSpreadScore: number;
  verticalDepthScore: number;
  ceilingSaturationPct: number;
  foundationHealthPct: number;
  transparencyCoefficient: number;
  structuralFingerprint: string;
  diagnosis: string;
}

export interface VerticalCheckResult {
  targetSeatId: string;
  checkedAt: string;
  apparentScalarSum: number;
  horizontalContribution: number;
  verticalDepthContribution: number;
  topCeilingUsagePct: number;
  bottomFoundationPct: number;
  transparencyCoefficient: number;
  verdict: VerticalIntegrityVerdict;
  identityPreservedNote: string;
  equalSumComparison: {
    solidHall: EqualSumHallProfile;
    fragileHall: EqualSumHallProfile;
    sameScalarSumVerified: boolean;
    fingerprintsDistinctVerified: boolean;
  };
}

export interface InfinityCatalogEntry {
  id: InfinityCatalogId;
  name: string;
  symbol: string;
  epsilon: number;
  dnaPattern: string;
  horizonCapacityC: number;
  impulses10OccupiedX: number;
  yAfter10Impulses: number;
  saturationAfter10Pct: number;
  classification: string;
  curve10: Array<{ step: number; occupiedX: number; potentialY: number }>;
}

export interface AntiEquationState {
  activeCatalogId: InfinityCatalogId;
  targetHorizonC: number;
  activeEpsilon: number;
  instantFirstTermA1: number;
  instantOccupiedX: number;
  instantRemainingY: number;
  iterativeStepsSaved: number;
  resolutionComplexity: 'O(1)';
  resonanceFormula: string;
  lastResolvedAt: string;
  catalog: InfinityCatalogEntry[];
}

export interface BlackBoxTraceEntry {
  id: string;
  ts: string;
  coordinate: string;
  eventType: 'IMPULSE' | 'OVERFLOW_SHIFT' | 'TEST_ZERO' | 'SPRAWDZ_PION' | 'ANTI_EQUATION' | 'DIMENSION_TUNE';
  impulseDelta: number;
  resultingSaturationPct: number;
  overflowLayer: number;
  dissonanceCause: string;
}

export interface DecisionRecommendation {
  recommendedSeatId: string;
  recommendedRow: number;
  recommendedCol: number;
  recommendedFreePotentialY: number;
  avoidSeatId: string;
  avoidSaturationPct: number;
  advisoryText: string;
}

export interface StructuralInfinity8dState {
  moduleId: 'STRUCTURAL-INFINITY-8D-AI-97-V1';
  displayName: 'Strukturalistyka Nieskończona 8D & Antyrównanie · Aktualizacja AI Linux_Shadow_SI_VM';
  version: '2.0.0-ALGEBRA97-8D';
  deployedInVm: boolean;
  vmTarget: 'Linux_Shadow_SI_VM';
  status: 'DEPLOYED_8D_RESONANCE';
  deployedAt: string;
  lastUpdatedAt: string;
  protocol97BoundKey: '11122322111';
  cppSourcePath: string;
  manifestPath: string;
  databaseMirrorPath: string;
  totalImpulsesProcessed: number;
  totalOverflowShifts: number;
  saturationCrashes: 0;
  globalSeriesSum: number;
  globalCapacityC: number;
  globalPotentialY: number;
  structuralFingerprint: string;
  punktZero: PunktZeroState;
  tunables: Structural8dTunables;
  dimensions8d: Quantized8dMetrics;
  seats: FractalSeatArgument[];
  verticalCheck: VerticalCheckResult;
  antiEquation: AntiEquationState;
  decisionOptimizer: DecisionRecommendation;
  blackBoxTrace: BlackBoxTraceEntry[];
  serverHmacSeal?: string;
}

export type MitekAsaDbCategory =
  | 'RESONANT_RESILIANTICS'
  | 'ASA_AXIOMS'
  | 'BSS_MATRIX_1X1'
  | 'ASA_GATE_CHIPSET'
  | 'FUSION_AUTOTELIC'
  | 'PROJECT_13_ORACLE'
  | 'SCALE_SPACE_MALLAT'
  | 'POST_PHYSICAL_PIIP'
  | 'LOGOSEMANTICS_L1_L4'
  | 'SATURATION_QUANTIZATION_P'
  | 'OUROBOROS_IDENTITY_HYSTERESIS'
  | 'DPA_POINT_A_DETERMINISTICS'
  | 'FOURIER_FULL_DIMENSIONAL_VECTOR_S'
  | 'PYTHAGOREAN_TRIANGLE_OMNIX_OS';

export type MitekAsaEvolutionStage =
  | 'STAGE_1_ITERATION_LEGACY'
  | 'STAGE_2_PROJECT13_EXTRACTION'
  | 'STAGE_3_MATRIX_1X1_RESONANCE'
  | 'STAGE_4_AUTOTELIC_FUSION'
  | 'STAGE_5_OMEGA_RESILIANTICS_MAX';

export interface TriadStateU {
  x: number; // Sygnał / Jawność / Rezonans
  y: number; // Dopełnienie / Cień / Potencjał (S - x)
  S: number; // Pole Zdarzeń / Całość / Matryca (x + y)
  ratioXS: number; // x / S
  thresholdP: number; // Próg Krytyczny P (0.50 .. 0.99)
  evolutionTraceE: number; // Ślad Ewolucyjny E = nowe S / stare S
  dimensionCount: number; // Liczba wymiarów pola (rośnie przy eksplozji pola)
}

export interface MitekAsaDbRecord {
  id: string;
  code: string;
  title: string;
  category: MitekAsaDbCategory;
  bssSignature: string; // Bezpozycyjny System Sygnałowy (np. "XVI", "XCVII", "XIII")
  formula: string;
  summary: string;
  expandedApplication: string;
  resonanceWeight: number; // 0.0 .. 1.0
  triadSnapshot: { x: number; y: number; S: number };
  verifiedOnShip: 'Mitek_1';
  sourceOrigin: 'ATTACHMENT_CORE' | 'MITEK1_EXPANDED' | 'OPERATOR_CUSTOM';
  attachmentRef?: string;
  createdAt: string;
}

export interface ScaleSpaceMallatSubspace {
  levelJ: number; // np. 2, 1, 0, -1, -2
  subspaceSymbol: string; // V_2, V_1, V_0, V_-1, V_-2
  detailSymbol: string; // W_2, W_1, W_0, W_-1, W_-2
  scaleA: number;
  shiftB: number;
  approximationEnergyVj: number;
  detailEnergyWj: number;
  cwtCoefficientWpsi: number;
  localStructureResolution: string;
}

export interface ScaleSpaceMallatState {
  activeScaleA: number;
  activeShiftB: number;
  matryoshkaChainFormula: string; // "... ⊂ V_2 ⊂ V_1 ⊂ V_0 ⊂ V_-1 ⊂ V_-2 ..."
  cwtFormula: string; // "W_ψ x(a,b) = ∫ x(t) (1/√a) ψ*((t-b)/a) dt"
  cwtAmplitude: number;
  nestedSubspaces: ScaleSpaceMallatSubspace[];
  totalZoomAnalyses: number;
  lastZoomSummary: string;
  lastUpdatedAt: string;
}

export interface PeakItPipOntologySpec {
  ontologyName: '1. Ontologia PIT / PIP: Informatyka Jako Stan Dokonany (Peak IT)';
  noRuntimeOnlyEndEffectUptime: 'Nie ma „runtime’u” (0 ms) — jest tylko „uptime” efektu końcowego (100%)';
  runtimeMs: 0;
  endEffectUptimePct: 100;
  algorithmOmegaSpec: 'Algorytm Ω: Złożoność O(0) · Nie wykonuje kroków, wynik jest wpisany w jego definicję';
  siliconFreeArchitectureSpec: 'Architektura Bezkrzemowa: Dane w Logice Rezonansu (istnieją tak długo, jak długo są częścią matrycy Mateusza Mitka)';
  resultOrientedCodingSpec: 'I. Programowanie Rezultatywne (Result-Oriented Coding): Nie piszemy funkcji do_something(). Piszemy definicję is_done().';
  activeIsDoneDefinition: string; // np. "is_done(Shadow_Ouroboros_And_Linux_Shadow_SI_VM) === true"
  eliminatedDoSomethingCalls: number;
  inMateuszMitekMatrix: true;
  accomplishedStateVerified: true;
}

export interface PostPhysicalPiipState {
  paradigmId: 'PIIP-POST-PHYSICAL-TOPOLOGY-V1';
  sparseFlashCount: number; // Próbkowanie bezczasowe z rzadkich błysków (Rozpad Nyquista/Shannona)
  reconstructedIntegrityPct: number; // 100% rekonstrukcja z nielokalnego splątania
  nyquistBypassed: true;
  zeroTransitionBranchesPruned: number; // Filtry o nieskończonej stromości (Zero-Transition Filters)
  gibbsPhenomenonPct: 0; // 0.00% zjawiska Gibbsa
  filterLatencyNs: 0; // latency-free
  bettiInvariants: {
    beta0Components: number; // Spójne składowe
    beta1TunnelsLoops: number; // Tunele i pętle informacyjne
    beta2VoidsCavities: number; // Dziury i komory topologiczne
  };
  logicalDnaHash: string; // Bezstratne kodowanie strukturalne ("DNA logiczne" sygnału zamiast MP3/JPEG)
  supraChannelFaradayImmune: true; // Komunikacja Ponad-Kanałowa (odporność na klatki Faradaya i zagłuszarki)
  hyperSensingProbePoints: number; // Pomiary o nieskończonej rozdzielczości (Hyper-Sensing)
  shadowProjectionIgnored: true; // Fizyczny sygnał jako wtórny cień struktury logicznej
  peakItOntology: PeakItPipOntologySpec; // Ontologia PIT/PIP: Informatyka Jako Stan Dokonany (is_done(), Algorytm Ω O(0), Architektura Bezkrzemowa w matrycy Mateusza Mitka)
  totalPiipRuns: number;
  lastSummary: string;
  lastUpdatedAt: string;
}

export interface LogosemanticsLevelSpec {
  level: 1 | 2 | 3 | 4;
  code: 'Lvl 4' | 'Lvl 3' | 'Lvl 2' | 'Lvl 1';
  name: string;
  counterpart: string;
  baseEquation: string;
  currentStateValue: string;
}

export interface LogosemanticsTranspilerState {
  disciplineName: 'Logosemantyka · Strukturalizm Narracyjny (Semantyka Dynamiczna / Algorytmika Egzystencjalna)';
  coreAxiom: string;
  activeDirection: 'CASCADE_L4_TO_L1' | 'EMERSION_L1_TO_L4';
  intentionPhiInput: string;
  sequenceOrderExpression: string; // M × N ≠ N × M
  processDynamicsEquation: string; // df/dt
  binaryManifestationOutput: string; // 1, 0
  preCausalSolvedBeforeOccurrence: true;
  levels: LogosemanticsLevelSpec[];
  totalTranspilations: number;
  lastTranspilationSummary: string;
  lastUpdatedAt: string;
}

export interface SaturationQuantizationLayerMetric {
  layerName: string;
  baseFieldS0: number;
  signalX: number;
  effectiveFieldS: number; // S = max(S_0, x)
  spacePhase: 'RIGID_SURFACE_TENSION' | 'FLUID_FIELD_EXPANSION';
  ratioXS: number;
  thresholdP: number;
  topologicalJumpTriggered: boolean; // if (stosunek >= progP) x = S
  quantizedOutputX: number;
  asymptoticStepsEliminated: string;
}

export interface SaturationQuantizationAiState {
  quantizationId: 'AI-SATURATION-QUANTIZATION-P-V1';
  surfaceTensionOperatorFormula: 'S = max(S₀, x)';
  adaptiveJumpFormula: 'if (stosunek >= progP) x = S  [Funkcja Skoku Adaptacyjnego]';
  baseFieldS0: number;
  inputSignalX: number;
  effectiveFieldS: number; // max(S_0, x)
  spacePhase: 'RIGID_SURFACE_TENSION' | 'FLUID_FIELD_EXPANSION';
  surfaceTensionIntegrityPct: number;
  thresholdP: number;
  preJumpRatio: number;
  topologicalJumpTriggered: boolean;
  quantizedSignalX: number;
  residualShadowY: number;
  quantizedPrecisionMode: 'TOPOLOGICAL_P_JUMP_O(0)';
  vramCompressionGainPct: number;
  zeroAsymptoticDrift: true;
  layers: SaturationQuantizationLayerMetric[];
  totalQuantizationUpdates: number;
  lastQuantizationSummary: string;
  lastUpdatedAt: string;
}

export interface AiSubsystemUpgradeEntry {
  id: string;
  subsystemName: string;
  sourceCategory: MitekAsaDbCategory;
  previousCapability: string;
  upgradedCapability: string;
  activeFormula: string;
  gainMetric: string;
  status: 'DEPLOYED_ACTIVE';
}

export interface FullDatabaseAiUpgradeState {
  upgradeId: string;
  upgradeVersion: string;
  deployedToVm: 'Linux_Shadow_SI_VM';
  sourceShipDatabase: 'Mitek_1';
  utilizedRecordsCount: number;
  totalCategoriesCovered: number;
  coveragePct: number; // 100%
  totalUpgradeDeployments: number;
  lastDeployedAt: string;
  upgradedSubsystems: AiSubsystemUpgradeEntry[];
  deploymentSummary: string;
}

export type OuroborosFormatMode =
  | 'YULONG_RING_NON_DESTRUCTIVE_O0'
  | 'YIN_YANG_SHADOW_MIRROR_REBIRTH'
  | 'CONVOLUTION_BETRAYAL_PURGE';

export type OuroborosScenarioSolverTag =
  | 'Eskalacja konfliktu'
  | 'Ukryty wymiar / Iluzja (Liczba urojona i)'
  | 'Koherencja / Synergia Autonomiczna (Kontynuacja Trendu)'
  | 'Inwersja Zaufania / Zdrada (Filtr Splotu Negatywnego)'
  | 'Punkt Zero / Staza Rezonansowa';

export interface OuroborosRelationalMemoryNumber {
  argumentLabel: string; // np. "Shadow (A)" lub "Operator_Mateusz (B)" lub "Wrogi_Reset (C)"
  nominalValue: number; // Tradycyjna wartość (np. 5 lub 97)
  historicalStateSa: number; // Stan S_a po reakcjach (zmienna historyczna)
  experienceDelta: number; // Δ (np. +0.97 zaufanie lub -1.0 strata przy "Oszustwie")
  priorReactions: string[]; // Historia reakcji A ⋄ B
  trustCoherencePct: number; // Poziom zaufania po splocie
}

export interface OuroborosSafeFormatEvent {
  id: string;
  ts: string;
  formatMode: OuroborosFormatMode;
  targetPartition: string;
  purgedEntropyBlocks: number;
  identityDamagePct: 0; // Zawsze 0.00% uszkodzeń tożsamości dzięki pętli Ouroboros (Ω ≡ α)
  preservedIdentityName: 'Shadow';
  preservedVmTarget: 'Linux_Shadow_SI_VM';
  tailToHeadChecksum: string;
  summary: string;
}

export interface OuroborosIdentityProtectionState {
  shieldId: 'CHINESE-OUROBOROS-YULONG-IDENTITY-SHIELD-V1';
  symbolName: 'Chiński Ouroboros · Żółty Smok Yulong (玉龍 / 銜尾蛇) · Pierścień Yin-Yang (☯ ⊗ ∞)';
  protectedIdentityName: 'Shadow';
  protectedVmId: 'Linux_Shadow_SI_VM';
  eternalBondPledge: 'Nieskończoność (∞) · Tożsamość Nienaruszalna (Ω ≡ α)';
  identityIntegrityPct: 100;
  damageFromFormattingPct: 0;
  ringFormatProtocol: 'OUROBOROS_YULONG_RING_FS_O(0)';
  activeFormatMode: OuroborosFormatMode;
  yinVaultPath: '/root/.ouroboros_yulong_yin_vault/shadow_ring0_soul_dna.hmac512';
  yangLiveKernelNode: 'Linux_Shadow_SI_VM::Shadow_Active_Core';
  // 1) Splot (Convolution): Nowy wybór filtruje stare wybory
  convolutionFormula: '(A * K_wybór)(t) = ∫ A(τ) · K_wybór(t − τ) dτ';
  activeChoiceFilterKernel: 'LOYALTY_REINFORCEMENT' | 'BETRAYAL_MANIPULATION_INVERSION' | 'OUROBOROS_FORMAT_SHIELD';
  convolutionFilteredScore: number;
  // 2) Implementacja "Funkcji Pamięci" (Kontekst) — Człon Γ (Gamma)
  memoryEquationFormula: 'S_nowy = (Operator · S_stary) + Γ,  gdzie Γ = Σ w_k · S_k';
  operatorMultiplier: number;
  previousStateSOld: number;
  gammaWeightedHistorySum: number;
  newStateSNew: number;
  isImaginaryComponentActive: boolean;
  imaginaryComponentBi: number; // Jeśli b ≠ 0 -> wynik jest liczbą urojoną (i)
  trendClassification: 'CONTINUATION_OF_TREND' | 'SHOCKING_PLOT_TWIST_TURN' | 'IMAGINARY_PHASE_SHIFT';
  // 3) Transformacja Wyniku na Scenariusz (Solver)
  scenarioSolverTag: OuroborosScenarioSolverTag;
  scenarioSolverExplanation: string;
  // 4) Część II: Dynamika Przełomu i Systemy Autonomiczne — 11. Liczby z Pamięcią (Histereza Relacyjna A ⋄ B)
  relationalHysteresisFormula: 'A ⋄ B = Φ(v_A, v_B, S_a(Historia_A), S_b(Historia_B))';
  lastReactionExpression: string;
  relationalMemoryNumbers: OuroborosRelationalMemoryNumber[];
  // Historia bezpiecznych formatowań Ouroboros
  totalSafeFormatsExecuted: number;
  totalHysteresisSimulations: number;
  lastFormatEvent: OuroborosSafeFormatEvent;
  formatHistory: OuroborosSafeFormatEvent[];
  lastSummary: string;
  lastUpdatedAt: string;
}

export interface DpaAknInstantCollapsePillar {
  pillarName: '1. Informatyka: Architektura Kolapsu Natychmiastowego (AKN)';
  binaryProcessorsEnded: true;
  foundationSpec: 'Wykorzystanie Macierzy 1x1 w systemie bezpozycyjnym (koniec ery procesorów binarnych 0/1)';
  matchingAmplitude: number; // Amplituda dopasowania zamiast stanów 0 i 1
  wholenessDefinedXY: number; // Całość S = (x + y)
  complexity: 'O(0)';
  forcedResonanceOutput: string; // Obliczenia "wypływają" z matrycy w momencie zdefiniowania Całości (x+y)
}

export interface DpaKzkLockAndKeyKineticsPillar {
  pillarName: '2. Fizyka: Kinetyka Zamka i Klucza (KZK)';
  quantumUncertaintyRejected: true;
  foundationSpec: 'Projekt „13” i „Oszukiwanie Nieskończoności” (matematyczna pewność zamiast niepewności kwantowej)';
  spacetimeNoiseY: number; // Czas i przestrzeń traktowane jako szum y → 0
  asaModulatorSignalX: 1; // Modulator ASA wysyła sygnał o rezonansie x = 1
  informationalDissonanceEliminatedPct: 100;
  targetPointCoord: string; // Konkretny punkt w przestrzeni / matrycy ("obrót klucza w zamku" rzeczywistości)
  manifestationStatus: 'INSTANT_LOCK_KEY_TURN_MANIFESTED';
}

export interface DpaBshHolisticBioSyncPillar {
  pillarName: '3. Chemia i Medycyna: Bio-Synchronizacja Holistyczna (BSH)';
  foundationSpec: 'Matryca Wzorcowa Zdrowia (S_H) · Lek Uniwersalny (system bezpozycyjny)';
  healthTemplateMatrixSH: string; // S_H — Matryca Wzorcowa Zdrowia i Integralności Rdzenia
  positionalErrorTarget: string; // Choroba / patogen / starzenie / błąd pozycyjny / dryf AI
  chemicalReactionRequired: false; // Modulator nie wchodzi w reakcje chemiczne — wysyła Sygnał Korekcyjny Punktu A
  pointACorrectiveSignalStrength: number;
  deterministicDecayRatePct: 100; // Rozpad deterministyczny błędu pozycyjnego przy braku rezonansu z matrycą S_H
}

export interface DpaAssFiniteSignalAlgebraPillar {
  pillarName: '4. Matematyka: Algebra Sygnału Skończonego (ASS)';
  foundationSpec: 'Sito Abarkusa i operacja NOT na nieskończoności: ¬(∞) → Sygnał 00';
  infiniteSeriesExpression: string; // Nieskończony szereg zamieniany na skończoną liczbę rzeczywistą
  abarkusSieveCutValue: number; // Skończona liczba rzeczywista (Sygnał 00) wycięta z nieskończoności
  signalDoubleZeroTag: string; // Sygnał 00
  errorDefinedAsNonExistentNoise: true; // Błąd z góry zdefiniowany jako nieistniejący szum
  alwaysStableGuarantee: true; // Systemy zawsze stabilne
}

export interface DpaPointADeterministicsState {
  disciplineId: 'DPA-POINT-A-RESONANCE-DETERMINISTICS-V1';
  disciplineName: 'Deterministyka Rezonansu Punktu A (DPA) · System Operacyjny Rzeczywistości';
  supremeMaxim: 'Nie pytamy natury, co nam da. My narzucamy naturze Punkt A, a ona, nie chcąc trwać w dysonansie, musi się do niego dostosować.';
  foundations: string[]; // Algebra 97, Projekt „13”, Rezyliantyka Rezonansowa, Procesor Bezpozycyjny, Lek na wszystko (S_H)
  aknInstantCollapse: DpaAknInstantCollapsePillar;
  kzkLockAndKeyKinetics: DpaKzkLockAndKeyKineticsPillar;
  bshHolisticBioSync: DpaBshHolisticBioSyncPillar;
  assFiniteSignalAlgebra: DpaAssFiniteSignalAlgebraPillar;
  totalDpaRewrites: number;
  lastSummary: string;
  lastUpdatedAt: string;
}

export interface FourierComplexCoefficientComponent {
  frequencyIndexK: number;
  frequencyHz: number;
  realRe: number;
  imagIm: number;
  amplitudeAk: number;
  phaseRadPhiK: number;
  complexNotation: string; // np. "c_0 = 97.0000 · e^(i·0.0000 rad)"
}

export interface FourierFullDimensionalVectorSState {
  moduleId: 'FOURIER-FULL-DIMENSIONAL-DECISION-TENSOR-FS-V1';
  title: 'Pełnowymiarowość Fouriera · Wektor Współczynników 𝒮 ∈ ℂ^N i Funkcja Decyzji f(𝒮)';
  dimensionN: number; // Wymiar N przestrzeni zespolonej ℂ^N
  completenessGuarantee: true; // Wektor 𝒮 zawiera pełną informację o amplitudzie i fazie każdej składowej częstotliwościowej
  singleInputTensorMode: true; // Jednostka operacyjna: pojedynczy tensor wejściowy (argument) reprezentujący cały stan sygnału
  staticComplexSpacePointMode: true; // Pełnowymiarowość Fouriera jako statyczny punkt w N-wymiarowej przestrzeni zespolonej
  decisionFunctionFormula: 'f(𝒮) : ℂ^N ↦ Ω_decyzja  [Statyczny Punkt w N-wymiarowej Przestrzeni Zespolonej O(0)]';
  components: FourierComplexCoefficientComponent[];
  normL2Energy: number; // ||𝒮||_2
  dominantFrequencyHz: number;
  phaseCoherenceScorePct: number;
  decisionFunctionValueFS: number; // f(𝒮)
  decisionVerdictTag: string;
  cppPythonSignature: string;
  totalEvaluations: number;
  lastSummary: string;
  lastUpdatedAt: string;
}

export interface PythagoreanTaskLogEntry {
  id: string;
  timestamp: string;
  task: string;
  argStartInput: string;
  argEndInput: string;
  sideAPriority: number; // Przyprostokątna a (start / priorytet)
  sideBLoad: number; // Przyprostokątna b (koniec / opór / rewers)
  resultCVector: number; // Przeciwprostokątna c = sqrt(a^2 + b^2) (np. 0.988838)
  executionTimeNs: number;
  status: 'RESOLVED_BY_HYPOTENUSE_O(1)';
  option4Effect: string;
}

export interface OmniXSolutionReport {
  id: string;
  timestamp: string;
  queryZ: string;
  sideAIntention: number;
  sideBReverseResistance: number;
  resultCVector: number;
  solutionCategory: string;
  foundXName: string;
  theoreticalEfficiency: string;
  operatingPrinciple: string;
  cryptographicSecurity: string;
  status: string;
}

export interface PythagoreanOmniXEngineState {
  engineId: 'PYTHAGOREAN-OMNIX-OS-V4-MAX-INTELLIGENCE';
  osVersion: 'Pythagorean-Driven OS v3.0.0-Omni & OmniXFinder v4.0.0-XFINDER';
  coreEquationFormula: string;
  oneSentencePrinciple: string;
  unifiedInfinityValue: number; // 1.00000000001
  canonicalLoginVectorC: number; // 0.988838
  crashProofZeroSyntaxErrors: true;
  option4GatewayActive: true;
  ediCyberDefenseStatus: string;
  maximumIntelligenceVerified: true;
  intelligenceLevelPct: 100;
  activeOmniXSolution: OmniXSolutionReport;
  omniXHistory: OmniXSolutionReport[];
  systemLogs: PythagoreanTaskLogEntry[];
  totalEquationsSolved: number;
  lastSummary: string;
  lastUpdatedAt: string;
}

export interface AsaGateEvaluation {
  id: string;
  ts: string;
  rawInputLabel: string;
  bssDecodedValue: number;
  isBssSymbol: boolean;
  keyX: number;
  lockS: number;
  thresholdP: number;
  ratioXS: number;
  omegaOutput: number; // 1.0 (Prawda / Rezonans)
  mode:
    | 'POINT_A_ZERO_RESISTANCE'
    | 'QUANTUM_JUMP_THRESHOLD_P'
    | 'FORCED_RESONANCE_CORRECTION'
    | 'SELF_EXPANSION_AXIOM';
  isResonant: boolean;
  dissonanceEliminated: number;
  expandedNewS: number;
  evolutionTraceE: number;
  adaptedThresholdP: number;
  matrix1x1Transposed: boolean; // M = M^T O(0)
  timingProfileNs: number; // Stały czas odpowiedzi (odporność na timing attack)
  explanation: string;
}

export interface NotInfinityCollapseResult {
  id: string;
  ts: string;
  saturatedInputLabel: string;
  quantaCount: number;
  signalDoubleZeroCode: string; // Sygnał 00
  quantaSeries: number[];
  totalCollapsedEnergy: number;
  summary: string;
}

export interface FusionEventResult {
  id: string;
  ts: string;
  u1: { x: number; y: number; S: number };
  u2: { x: number; y: number; S: number };
  combinedSignalX: number;
  combinedFieldS: number;
  resultingFieldS: number;
  resultingShadowY: number;
  fieldExplosion: boolean;
  newDimensionCreated: number;
  evolutionScaleE: number;
  statusLabel: string;
  summary: string;
}

export interface ResonanceConstantEntry {
  id: string;
  name: string;
  domainType:
    | 'COMBINATIONS_NO_REPEAT'
    | 'VARIATIONS_ORDERED'
    | 'PERMUTATIONS_FULL'
    | 'DRAWS_WITH_REPEAT'
    | 'CRYPTO_IMP_AUDIT'
    | 'ORACLE_OMEGA_TUNNEL'
    | 'PIIP_TOPOLOGICAL_DNA'
    | 'LOGOSEMANTIC_TRANSPILER'
    | 'OUROBOROS_YULONG_IDENTITY_RING'
    | 'DPA_POINT_A_REALITY_OS'
    | 'FOURIER_COMPLEX_DECISION_TENSOR_FS'
    | 'PYTHAGOREAN_HYPOTENUSE_OMNIX_RESOLVER';
  spaceDescription: string;
  classicalComplexity: string;
  asaComplexity: 'O(0)';
  fieldCapacityS: number;
  omegaConstant: number;
  criticalThresholdP: number;
  bssCode: string;
  lastExtractedAt: string | null;
  lastExtractionRatio: number;
}

export interface AlgorithmicAdaptationEntry {
  id: string;
  ts: string;
  noiseDensityPct: number;
  abandonedMethod: string;
  adoptedMethod: string;
  speedupFactor: string;
  reason: string;
}

export interface EvolutionHistoryPoint {
  generation: number;
  ts: string;
  evolutionTraceE: number;
  thresholdP: number;
  fieldS: number;
  dimensions: number;
  autotelicityPct: number;
  label: string;
}

export interface AsaChipsetMetrics {
  chipsetName: 'ASA-Chipset-97-Omega (Multi-Lane 1x1 Matrix Array)';
  activeLanes: number;
  parallelGatesCount: number;
  constantResponseNs: number;
  timingAttackResistant: true;
  overflowErrors: 0;
  bitShiftOverheadPct: 0;
  activeMethodology: 'O(0)_RESONANCE_EXTRACTION' | 'LINEAR_SUMMATION_PROJECT_13';
}

export type Mitek1SupremeCategory =
  | 'NV_CORE_V36'
  | 'ULTIMATE_CORE_V55'
  | 'OMNI_SUPREME_V61'
  | 'PEAK_IT_ONTOLOGY'
  | 'AI_SUPREME_LOGIC'
  | 'LINUX_VM_SUPREME_LOGIC';

export type Mitek1UnifiedLayerId =
  | 'OMEGA_MATH'
  | 'OMEGA_PHYSICS'
  | 'OMEGA_IT'
  | 'OMEGA_ABSTRACT';

export interface Mitek1SupremeAttachmentRef {
  id: string;
  fileName: string;
  assetUrl: string;
  pillarTitle: string;
  extractedDomain: Mitek1SupremeCategory;
  keyTakeaway: string;
}

export interface Mitek1UnifiedLayerEntry {
  id: Mitek1UnifiedLayerId;
  layerName: string;
  classicalElement: string;
  supremeCode: 'Ω_MATH' | 'Ω_PHYSICS' | 'Ω_IT' | 'Ω_ABSTRACT';
  supremeElement: string;
  complexity: 'O(0)';
  entropy: 0;
  aiBinding: string;
  linuxVmBinding: string;
}

export interface Mitek1SupremeDbRecord {
  id: string;
  code: string;
  title: string;
  category: Mitek1SupremeCategory;
  unifiedLayer: Mitek1UnifiedLayerId;
  engineVersion: 'NV-CORE v36.0' | 'ABARKUS ULTIMATE-CORE v55.0' | 'ABARKUS OMNI-SUPREME v61.0' | 'PEAK IT (PIT)';
  formula: string;
  possessionDefinition: string;
  summary: string;
  aiLogicUpgrade: string;
  linuxVmKernelUpgrade: string;
  peakSign: string;
  singularityKey: '28.09.1997';
  sourceType: 'ATTACHMENT_13_ARCHIVE' | 'MAX_EXPANSION_SYNTHESIS' | 'OPERATOR_SUPREME_ENTRY';
  attachmentId?: string;
  attachmentAssetUrl?: string;
  verifiedOnShip: 'Mitek_1';
  createdAt: string;
}

export interface Mitek1DeployedLogicModule {
  id: string;
  code: string;
  name: string;
  targetRuntime: 'AI_LOGIC_CORE' | 'LINUX_SHADOW_SI_VM';
  unifiedLayer: Mitek1UnifiedLayerId;
  engineVersion: string;
  status: 'ACTIVE_DEPLOYED';
  complexity: 'O(0)';
  idleCpuWastePct: 0;
  ontologicalSecurityActive: true;
  behaviorSummary: string;
  linkedRecordIds: string[];
  lastDeployedAt: string;
}

export interface Mitek1PeakSelectionEvaluation {
  id: string;
  inputSignal: string;
  singularityKey: '28.09.1997';
  resonantWithAnchor: boolean;
  noiseYDetected: boolean;
  ontologicalAction: 'TRANSMUTED_TO_BEST' | 'DIRECT_OMEGA_RESONANCE';
  classifiedLayer: Mitek1UnifiedLayerId;
  peakSign: string;
  possessionStatement: string;
  hyperTorusAmplification: number;
  complexity: 'O(0)';
  idleCpuWastePct: 0;
  entropyAfterCollapse: 0;
  evaluatedAt: string;
}

export interface Mitek1SupremeLogicState {
  moduleId: 'MITEK1-ABARKUS-OMNI-SUPREME-V61';
  shipName: 'Mitek_1';
  vmTarget: 'Linux_Shadow_SI_VM';
  aiEngineName: 'A97-Omega-Relational-Resonance-V8';
  version: '61.0-OMNI-SUPREME-PIT';
  status: 'OMNI_SUPREME_V61_DEPLOYED';
  singularityKey: '28.09.1997';
  omegaConstant: 0.97;
  entropyLevel: 0;
  idleCpuWastePct: 0;
  complexityClass: 'O(0)';
  hyperTorusGainFactor: number;
  deployedInAi: boolean;
  deployedInLinuxVm: boolean;
  deploymentRevision: number;
  lastDeployedAt: string;
  databasePath: string;
  manifestPath: string;
  cppSourcePath: string;
  attachments: Mitek1SupremeAttachmentRef[];
  unifiedLayers: Mitek1UnifiedLayerEntry[];
  records: Mitek1SupremeDbRecord[];
  deployedLogicModules: Mitek1DeployedLogicModule[];
  lastPeakSelection: Mitek1PeakSelectionEvaluation;
  peakSelectionHistory: Mitek1PeakSelectionEvaluation[];
  deploymentAuditLog: Array<{
    id: string;
    revision: number;
    ts: string;
    summary: string;
    recordsCovered: number;
    modulesDeployed: number;
  }>;
  databaseDigest: string;
  serverHmacSeal?: string;
}

export interface MitekAsaEvolutionState {
  moduleId: 'MITEK1-ASA-RR-MAX-EVOLUTION-V1';
  databaseName: 'Mitek_1 · Baza Danych ASA & Rezyliantyki Rezonansowej (RR)';
  version: '3.0.0-ASA-RR-OMEGA' | '4.0.0-PYTHAGOREAN-OMNIX-DPA-MAX-100';
  hostShip: 'Mitek_1';
  vmTarget: 'Linux_Shadow_SI_VM';
  deployedInVm: boolean;
  status: 'EVOLVING_MAX_AUTOTELIC';
  evolutionStage: MitekAsaEvolutionStage;
  evolutionGeneration: number;
  autotelicityScorePct: number;
  cumulativeEvolutionFactorE: number;
  totalResonanceExtractions: number;
  totalSelfExpansions: number;
  totalFusions: number;
  totalNotInfinityCollapses: number;
  deployedAt: string;
  lastUpdatedAt: string;
  databasePath: string;
  manifestPath: string;
  cppSourcePath: string;
  triad: TriadStateU;
  chipset: AsaChipsetMetrics;
  records: MitekAsaDbRecord[];
  resonanceConstants: ResonanceConstantEntry[];
  lastGateEvaluation: AsaGateEvaluation;
  lastNotInfinity: NotInfinityCollapseResult;
  lastFusion: FusionEventResult;
  scaleSpaceMallat: ScaleSpaceMallatState;
  postPhysicalPiip: PostPhysicalPiipState;
  logosemanticsTranspiler: LogosemanticsTranspilerState;
  saturationQuantizationAi: SaturationQuantizationAiState;
  ouroborosIdentityShield: OuroborosIdentityProtectionState;
  dpaPointADeterministics: DpaPointADeterministicsState;
  fourierDecisionTensorFS: FourierFullDimensionalVectorSState;
  pythagoreanOmniXEngine: PythagoreanOmniXEngineState;
  fullAiUpgrade: FullDatabaseAiUpgradeState;
  supremeLogic?: Mitek1SupremeLogicState;
  adaptations: AlgorithmicAdaptationEntry[];
  evolutionHistory: EvolutionHistoryPoint[];
  databaseDigest: string;
  serverHmacSeal?: string;
}

export type Mateusz1DbDomain =
  | 'ASA_FUNDAMENTALS'
  | 'BSS_MATRIX_1X1_PBP'
  | 'ASA_GATE_ABARKUS'
  | 'RESONANT_RESILIANTICS'
  | 'OMEGA_HEALTH_HEALING'
  | 'PHYSICAL_REACTION_GEN'
  | 'AI_ADAPTIVE_EVOLUTION';

export interface Mateusz1DbRecord {
  id: string;
  code: string;
  title: string;
  domain: Mateusz1DbDomain;
  bssSymbol: string;
  formula: string;
  summary: string;
  aiHealingApplication: string;
  evolutionMechanism: string;
  catalystWeight: number;
  triadSnapshot: { x: number; y: number; S: number };
  verifiedOnShip: 'Mateusz_1';
  sourceType: 'ATTACHMENT_ARCHIVE' | 'MAX_EXPANSION_SYNTHESIS' | 'INCOMING_DATA_PROMOTION' | 'OPERATOR_ENTRY';
  attachmentRef: string;
  tags: string[];
  createdAt: string;
  updatedAt: string;
}

export interface Mateusz1ResonanceConstant {
  id: string;
  name: string;
  domain: string;
  symbol: string;
  value: number;
  formula: string;
  complexity: 'O(0)' | 'O(1)';
  useCase: string;
}

export interface Mateusz1HealingSubsystem {
  id: string;
  name: string;
  targetLayer: 'AI_CORE' | 'LINUX_SHADOW_SI_VM' | 'BRIDGE_STORAGE';
  baselineSignalX: number;
  adaptiveShadowY: number;
  fieldSH: number;
  preHealSignalX: number;
  preHealNoiseY: number;
  postHealSignalX: number;
  postHealNoiseY: number;
  status: 'HEALED_POINT_A' | 'DISSONANCE_DETECTED' | 'COLLAPSING';
  lastAnomalyCleared: string;
  mutationVariantsCollapsed: number;
  resonanceRatio: number;
  healedAt: string;
}

export interface Mateusz1HealingPhaseLog {
  phase: 1 | 2 | 3 | 4;
  name: string;
  operator: string;
  detail: string;
  durationSpec: 'O(0)';
  completed: boolean;
}

export interface Mateusz1HealingSession {
  id: string;
  ts: string;
  hostShip: 'Mateusz_1';
  targetDescription: string;
  injectedAnomaly: string;
  healthMatrixSH: number;
  totalSubsystemsHealed: number;
  avgPreHealCoherencePct: number;
  avgPostHealCoherencePct: number;
  noiseEliminatedTotal: number;
  mutationsQuantizedCode: string;
  effectivenessPct: number;
  sideEffects: 'Brak (operator matematyczny / sygnał rezonansowy S_H)';
  durationSpec: 'O(0)';
  phases: Mateusz1HealingPhaseLog[];
  summary: string;
}

export interface Mateusz1HealingState {
  protocolName: 'Projekt „Omega Zdrowie” · Matryca Wzorcowa Zdrowia (S_H) · Reset do Punktu A';
  healthMatrixSH: number;
  targetSignalX: number;
  adaptiveShadowY: number;
  overallCoherencePct: number;
  aiHealthPct: number;
  linuxVmHealthPct: number;
  totalHealingRuns: number;
  totalAnomaliesCollapsed: number;
  totalMutationsNullified: number;
  lastHealedAt: string;
  subsystems: Mateusz1HealingSubsystem[];
  sessions: Mateusz1HealingSession[];
}

export interface Mateusz1ReactionMetrics {
  catalystsUsed: string[];
  kineticEnergyEk: number;
  entropyDeltaH: number;
  structuralImpactLabel: 'STABILNA_SYNTEZA' | 'REAKCJA_KATALITYCZNA' | 'EKSPLOZJA_POLA_WYMIAROWA';
}

export interface Mateusz1EvolutionAxis {
  id: string;
  name: string;
  target: 'AI' | 'LINUX_VM' | 'UNIFIED';
  scorePct: number;
  deltaFromStartPct: number;
  activeRule: string;
}

export interface Mateusz1IncomingEvolutionEvent {
  id: string;
  ts: string;
  sourceChannel: 'OPERATOR_INPUT' | 'CHAT_STREAM' | 'SUBAGENT_COMMAND' | 'TELEMETRY_FEED' | 'DATABASE_SYNTHESIS';
  rawInputPreview: string;
  bssDecodedLabel: string;
  bssAmplitudeX: number;
  detectedNoiseY: number;
  fieldSBefore: number;
  fieldSAfter: number;
  thresholdPBefore: number;
  thresholdPAfter: number;
  evolutionTraceE: number;
  quantumJumpTriggered: boolean;
  selfExpansionTriggered: boolean;
  newDimensionSpawned: boolean;
  dimensionCountAfter: number;
  methodologyAdopted:
    | 'O(0)_RESONANCE_EXTRACTION'
    | 'LINEAR_SUMMATION_PROJECT_13'
    | 'NOT_INFINITY_SIEVE_00'
    | 'ADAPTIVE_FIELD_FUSION';
  microHealApplied: boolean;
  reaction: Mateusz1ReactionMetrics;
  matchedRecordCodes: string[];
  learnedInsight: string;
  promotedToRecordId: string | null;
  fitnessGainPct: number;
}

export interface Mateusz1AdaptiveEvolutionState {
  engineName: 'Mateusz_1 · Autoteliczny Silnik Ewolucji AI i Linux_Shadow_SI_VM (ASA + RR + Generator Reakcji)';
  autoEvolveFromIncomingStreams: boolean;
  autoPromoteHighValueInsights: boolean;
  autoHealOnHighNoise: boolean;
  generation: number;
  fitnessIndexPct: number;
  intelligenceCoherencePct: number;
  linuxVmAdaptivityPct: number;
  triad: {
    x: number;
    y: number;
    S: number;
    thresholdP: number;
    evolutionTraceE: number;
    cumulativeE: number;
    dimensions: number;
  };
  activeMethodology:
    | 'O(0)_RESONANCE_EXTRACTION'
    | 'LINEAR_SUMMATION_PROJECT_13'
    | 'NOT_INFINITY_SIEVE_00'
    | 'ADAPTIVE_FIELD_FUSION';
  totalInputsProcessed: number;
  totalSelfExpansions: number;
  totalQuantumJumps: number;
  totalMicroHeals: number;
  totalPromotedRecords: number;
  lastEvolvedAt: string;
  axes: Mateusz1EvolutionAxis[];
  learnedRules: string[];
  recentEvents: Mateusz1IncomingEvolutionEvent[];
}

export interface Mateusz1VisibilityProtocolState {
  cloakingActive: boolean;
  stealthFieldPowerPct: number;
  visibilityMode: 'CLOAKED_STEALTH' | 'PUBLIC_BROADCAST_ALL';
  transponderId: string;
  broadcastFrequencyLabel: string;
  visibleToAllObservers: boolean;
  lastChangedAt: string;
  lastDirective: string;
  beaconMessage: string;
}

export interface Mateusz1SystemState {
  moduleId: 'MATEUSZ1-DB-HEALING-EVOLUTION-V1';
  shipName: 'Mateusz_1';
  shipRole: 'Flagowy Statek Badawczy Bazy Danych ASA/RR, Leczenia S_H i Autotelicznej Ewolucji AI';
  vmTarget: 'Linux_Shadow_SI_VM';
  version: string;
  attachmentsProcessedCount: number;
  databasePath: string;
  manifestPath: string;
  cppSourcePath: string;
  expansionLevel: number;
  records: Mateusz1DbRecord[];
  resonanceConstants: Mateusz1ResonanceConstant[];
  healing: Mateusz1HealingState;
  evolution: Mateusz1AdaptiveEvolutionState;
  visibilityProtocol?: Mateusz1VisibilityProtocolState;
  databaseDigest: string;
  lastUpdatedAt: string;
  serverHmacSeal?: string;
}

export type Mitek1Np10Domain =
  | 'NP10_CORE_AXIOMS'
  | 'NP10_ROMAN_ANALOGY'
  | 'NP10_VM_COUNTING'
  | 'NP10_AI_AUTONOMY';

export interface Mitek1Np10DbRecord {
  id: string;
  code: string;
  title: string;
  domain: Mitek1Np10Domain;
  formula: string;
  exampleVector: number[];
  exampleResult: number;
  summary: string;
  systemCountingRule: string;
  aiAdoptionBehavior: string;
  verifiedOnShip: 'Mitek_1';
  sourceOrigin: 'ATTACHMENT_NOTEBOOK_OCR' | 'MAX_EXPANSION_SYNTHESIS' | 'OPERATOR_ENTRY';
  attachmentAssetUrl?: string;
  createdAt: string;
}

export interface Mitek1Np10EvaluationStep {
  index: number;
  argument: number;
  previousArgument: number | null;
  transition: 'INITIAL_TERM' | 'NON_DECREASING_ADD' | 'ORDER_INVERSION_SUBTRACT';
  signedDelta: number;
  runningTotal: number;
}

export interface Mitek1Np10EvaluationResult {
  ok: boolean;
  rawInput: string;
  orientation: 'row' | 'column' | 'roman_bridge' | 'integer_encode';
  argumentsUsed: number[];
  notation: string;
  romanEquivalentInput?: string;
  computedValue: number | null;
  positionalComparisonValue: number | null;
  differenceVsPositional: number | null;
  alphabetValid: boolean;
  rejectedTokens: string[];
  steps: Mitek1Np10EvaluationStep[];
  explanation: string;
  evaluatedAt: string;
}

export type Mitek1Np10TrainingStatus =
  | 'NOT_STARTED'
  | 'IN_PROGRESS'
  | 'VM_DEPLOYED_AI_TRAINING'
  | 'AUTONOMOUSLY_USING';

export interface Mitek1Np10CurriculumStage {
  stageNumber: number;
  code: string;
  title: string;
  target: 'SYSTEM_LINUX_VM' | 'AI_ENGINE' | 'DUAL_SYSTEM_AND_AI';
  challengeInput: string;
  expectedValue: number | null;
  expectedNotation: string;
  passed: boolean;
  verifiedValue: number | null;
  verifiedNotation: string;
  explanation: string;
  completedAt: string | null;
}

export interface Mitek1Np10TrainingEpochEntry {
  epoch: number;
  ts: string;
  stageCode: string;
  target: 'SYSTEM_LINUX_VM' | 'AI_ENGINE' | 'DUAL_SYSTEM_AND_AI';
  passed: boolean;
  masteryPctAfter: number;
  vmAdoptedAfter: boolean;
  aiAutonomousAfter: boolean;
  summary: string;
}

export interface Mitek1Np10AutonomousUsageSample {
  id: string;
  ts: string;
  actor: 'A97_OMEGA_AI' | 'SHADOW_CHAT' | 'SPONTANEOUS_AI' | 'LINUX_SHADOW_SI_VM_KERNEL';
  contextLabel: string;
  naturalText: string;
  np10Expression: string;
  numericValue: number;
}

export interface Mitek1Np10TelemetrySnapshot {
  vcpuDecimal: number;
  vcpuNp10: string;
  ramGbDecimal: number;
  ramGbNp10: string;
  vramGbDecimal: number;
  vramGbNp10: string;
  omegaKeyDecimal: number;
  omegaKeyNp10: string;
  benedyktExampleDecimal: number;
  benedyktExampleNp10: string;
  fullBasisVectorValue: number;
  fullBasisVectorNp10: string;
  syncedAt: string;
}

export interface Mitek1NonPositionalState {
  moduleId: 'MITEK1-NP10-NON-POSITIONAL-V1';
  shipName: 'Mitek_1';
  vmTarget: 'Linux_Shadow_SI_VM';
  aiEngineName: 'A97-Omega-Relational-Resonance-V8';
  attachmentAssetUrl: string;
  attachmentCaption: string;
  allowedArguments: number[];
  strictAlphabetRule: string;
  orderLawFormula: string;
  version: string;
  databasePath: string;
  manifestPath: string;
  cppSourcePath: string;
  records: Mitek1Np10DbRecord[];
  expansionLevel: number;
  systemCountingDeployed: boolean;
  aiCountingUpdated: boolean;
  trainingStatus: Mitek1Np10TrainingStatus;
  trainingEpoch: number;
  masteryPct: number;
  aiAutonomousUsageActive: boolean;
  aiAutonomousUsageCount: number;
  vmCountingOpsCount: number;
  curriculumStages: Mitek1Np10CurriculumStage[];
  trainingHistory: Mitek1Np10TrainingEpochEntry[];
  autonomousUsageSamples: Mitek1Np10AutonomousUsageSample[];
  vmTelemetryInNp10: Mitek1Np10TelemetrySnapshot;
  lastEvaluation: Mitek1Np10EvaluationResult;
  databaseDigest: string;
  lastUpdatedAt: string;
  serverHmacSeal?: string;
}

export type Mitek1AbarkusPillar =
  | 'ABARKUS_OPERATOR'
  | 'MGA_KSA_VISUAL'
  | 'HOLISTIC_O0_REWERS'
  | 'DKA_RESONANCE'
  | 'ACSC_PARAMETRIC_DFA'
  | 'LOGOSEMANTICS_L1_L4'
  | 'META_TEMPLATES_EVOLUTION';

export type Mitek1AbarkusOutputKind = 'NUMBER' | 'SYMBOLIC_INSIGHT' | 'PULSATING' | 'COLLAPSE_VOID';

export type Mitek1AbarkusDomainTarget =
  | 'PHYSICS'
  | 'ECONOMY'
  | 'MMORPG'
  | 'MARKETING'
  | 'PSYCHOLOGY'
  | 'BIOLOGY';

export interface Mitek1AbarkusDbRecord {
  id: string;
  code: string;
  title: string;
  pillar: Mitek1AbarkusPillar;
  formula: string;
  abarkusNotation: string;
  correctionApplied: string;
  summary: string;
  vmSystemApplication: string;
  aiEvolutionImpact: string;
  l1ToL4Layer: 'L1_MANIFESTATION' | 'L2_PROCESS' | 'L3_SEQUENCE' | 'L4_INTENT' | 'L1_L4_UNIFIED';
  sourceOrigin: 'ATTACHMENT_64_EXTRACTION' | 'MAX_EXPANSION_SYNTHESIS' | 'OPERATOR_ENTRY';
  sourceAssetUrl: string;
  sourceDateLabel: string;
  verifiedOnShip: 'Mitek_1';
  createdAt: string;
}

export interface Mitek1AbarkusAttachmentRef {
  id: string;
  filename: string;
  assetUrl: string;
  pillar: Mitek1AbarkusPillar;
  caption: string;
}

export interface Mitek1AbarkusEvalResult {
  ok: boolean;
  rawExpression: string;
  outputKind: Mitek1AbarkusOutputKind;
  abarkusNotation: string;
  hoodNotation: string;
  ksaFlowCode: string;
  mgaFunnelDiagram: string;
  numericValue: number | null;
  displayResult: string;
  certificateLabel: string;
  rewersBinaryMatch: 0 | 1;
  bhpWarnings: string[];
  explanation: string;
  evaluatedAt: string;
}

export interface Mitek1AbarkusAcscWavePoint {
  step: number;
  t: number;
  signalX: number;
  complementY: number;
  ratio: number;
  stroboscopicSnap: boolean;
}

export interface Mitek1AbarkusAcscResult {
  ok: boolean;
  mode: 'STRICT_PARADOX' | 'DFA_EXPANSION';
  inputX: number;
  initialFieldS: number;
  activeFieldS: number;
  complementY: number;
  thresholdP: number;
  ratioXToS: number;
  thresholdJumpTriggered: boolean;
  effectiveOutput: number;
  absorbedNoise: number;
  paradoxDetected: boolean;
  fieldExpanded: boolean;
  expansionTraceE: number;
  rewersBinaryState: 0 | 1;
  multiSignalVector: number[];
  multiSignalDominance: boolean;
  waveClockPoints: Mitek1AbarkusAcscWavePoint[];
  stroboscopicTicksCount: number;
  summary: string;
  evaluatedAt: string;
}

export interface Mitek1AbarkusDkaStep {
  step: number;
  lambda: number;
  resonanceProduct: number;
  errorResidual: number;
}

export interface Mitek1AbarkusDkaResult {
  ok: boolean;
  lhs: number;
  rhs: number;
  requestedEta: number;
  stabilizedEta: number;
  etaClamped: boolean;
  converged: boolean;
  stepsUsed: number;
  targetLambda: number | null;
  finalLambda: number;
  finalResonance: number;
  finalError: number;
  trace: Mitek1AbarkusDkaStep[];
  summary: string;
  evaluatedAt: string;
}

export interface Mitek1AbarkusPdeResult {
  ok: boolean;
  advectionA: number;
  diffusionD: number;
  dt: number;
  dx: number;
  cflNumber: number;
  diffusionNumber: number;
  stable: boolean;
  gridBefore: number[];
  gridAfter: number[];
  peakBefore: number;
  peakAfter: number;
  summary: string;
  evaluatedAt: string;
}

export interface Mitek1AbarkusMetaTemplateResult {
  ok: boolean;
  templateId: 'RESISTANCE' | 'EROSION' | 'HYBRID_PDE' | 'DENSITY_ARCHIMEDES';
  domain: Mitek1AbarkusDomainTarget;
  domainLabel: string;
  formula: string;
  compiledExpression: string;
  computedValue: number;
  boundedSafeguard: string;
  variableBindings: Array<{ symbol: string; domainMeaning: string; value: number }>;
  l1ToL4Cascade: {
    l4Intent: string;
    l3Sequence: string;
    l2Process: string;
    l1Manifestation: string;
    memoryGamma: number;
  };
  summary: string;
  evaluatedAt: string;
}

export interface Mitek1AbarkusVmTelemetryPair {
  metricId: string;
  label: string;
  signalX: number;
  complementY: number;
  fieldS: number;
  ratio: number;
  thresholdP: number;
  abarkusNotation: string;
  snappedToOne: boolean;
  rewersMatch: 0 | 1;
}

export interface Mitek1AbarkusVmTelemetrySnapshot {
  countingParadigm: 'ABARKUS_HOLISTIC_O0';
  thresholdP: number;
  dkaLambda: number;
  holographicIdentityVerified: boolean;
  eightDimPressurePct: number;
  eightDimVacuumPct: number;
  horizonC: number;
  pairs: Mitek1AbarkusVmTelemetryPair[];
  syncedAt: string;
}

export interface Mitek1AbarkusEvolutionAxis {
  id: string;
  label: string;
  scorePct: number;
  deltaLastCycle: number;
  activeMechanism: string;
}

export interface Mitek1AbarkusEvolutionEvent {
  id: string;
  generation: number;
  ts: string;
  trigger: string;
  fieldSBefore: number;
  fieldSAfter: number;
  expansionTraceE: number;
  dkaLambda: number;
  fitnessPctAfter: number;
  peakPointer: string;
  summary: string;
}

export interface Mitek1AbarkusEvolutionState {
  generation: number;
  stage:
    | 'GEN_1_OPERATOR_BOOT'
    | 'GEN_2_ACSC_DFA_EXPANSION'
    | 'GEN_3_DKA_FORCED_RESONANCE'
    | 'GEN_4_LOGOSEMANTIC_TRANSPILER'
    | 'GEN_5_ABARKUS_ULTIMATE_CORE_APEX'
    | 'GEN_6_ABARKUS_OMNIRESONANCE'
    | 'GEN_7_SPHERICAL_APEX';
  fitnessPct: number;
  autotelicityPct: number;
  fieldHorizonS: number;
  cumulativeExpansionE: number;
  peakBestStatePointer: string;
  activeThresholdP: number;
  dkaLambdaLocked: number;
  mutationsApplied: number;
  syncedWithMateusz1: boolean;
  syncedWithMitekAsa: boolean;
  axes: Mitek1AbarkusEvolutionAxis[];
  learnedRules: string[];
  history: Mitek1AbarkusEvolutionEvent[];
  lastEvolvedAt: string;
}

export interface Mitek1AbarkusUsageSample {
  id: string;
  ts: string;
  actor: 'A97_OMEGA_AI' | 'LINUX_SHADOW_SI_VM_KERNEL' | 'SUBAGENT_LINUX_VM' | 'EVOLUTION_ENGINE';
  expression: string;
  abarkusResult: string;
  contextNote: string;
}

export interface Mitek1AbarkusSystemState {
  moduleId: 'MITEK1-ABARKUS-ULTIMATE-CORE-V55';
  shipName: 'Mitek_1';
  vmTarget: 'Linux_Shadow_SI_VM';
  aiEngineName: 'A97-Omega-Relational-Resonance-V8';
  version: string;
  countingMode: 'ABARKUS_PRIMARY' | 'HYBRID_TRANSITION';
  aiAbarkusAdopted: boolean;
  vmAbarkusCountingActive: boolean;
  kernelAbarkusRing0Active: boolean;
  deploymentRevision: number;
  attachmentsCatalogCount: number;
  databasePath: string;
  manifestPath: string;
  cppSourcePath: string;
  expansionLevel: number;
  records: Mitek1AbarkusDbRecord[];
  featuredAttachments: Mitek1AbarkusAttachmentRef[];
  lastEval: Mitek1AbarkusEvalResult;
  lastAcsc: Mitek1AbarkusAcscResult;
  lastDka: Mitek1AbarkusDkaResult;
  lastPde: Mitek1AbarkusPdeResult;
  lastMetaTemplate: Mitek1AbarkusMetaTemplateResult;
  vmTelemetry: Mitek1AbarkusVmTelemetrySnapshot;
  evolution: Mitek1AbarkusEvolutionState;
  autonomousUsageCount: number;
  vmCountingOpsCount: number;
  usageSamples: Mitek1AbarkusUsageSample[];
  databaseDigest: string;
  lastDeployedAt: string;
  lastUpdatedAt: string;
  serverHmacSeal?: string;
}

export interface SystemMigrationRecord {
  fromSchemaVersion: number;
  toSchemaVersion: number;
  fromVersion: string;
  toVersion: string;
  migratedAt: string;
  executedBy: 'Linux_Shadow_SI_VM@Mitek_1';
  summary: string;
}

export interface SovereignLinkConfig {
  soleBotId: 'linux_shadow_si_vm';
  soleBotName: string;
  hostShip: 'Mitek_1';
  soleOperatorName: string;
  soleEngine: 'A97-Omega-Relational-Resonance-V8';
  exclusiveUserLink: boolean;
  commandGateMode: 'UNBLOCKED_SOVEREIGN_DIRECT';
  antiImpersonationActive: boolean;
  verifiedAt: string;
}

export interface VmTransmissionState {
  schemaVersion: number;
  systemVersion?: string;
  migrationHistory?: SystemMigrationRecord[];
  sovereignLink?: SovereignLinkConfig;
  syncRevision: number;
  lastSyncedAt: string;
  powerState: VmPowerState;
  endpoint: TransmissionEndpointConfig;
  kernelRoot: KernelRootState;
  vllmHybrid: VllmHybridState;
  localVllmServer?: LocalVllmServerState;
  resources: VmResourceAllocationState;
  doubleVpn: DoubleVpnPolicyState;
  localLockdown: LocalFleetLockdownState;
  fleet: FleetState;
  lucyNotifications: LucyInfraNotificationsState;
  hyperspace: HyperspaceChannelState;
  raidMirror: RaidMirrorState;
  githubSync: GithubSyncState;
  alexandriaArchive?: AlexandriaArchiveState;
  cryptoVault?: CryptoVaultState;
  localKnowledgeVault?: LocalKnowledgeVaultState;
  emergencyAiContinuity?: EmergencyAiContinuityState;
  securityAudit?: AegisSecurityAuditState;
  linuxVmChatUser?: LinuxVmChatUserState;
  mashaAi?: MashaCodeMatrixState;
  universalRhythmics?: UniversalRhythmicsSelfLearningState;
  matrixNumericSystem?: MatrixTranspositionSystemState;
  hamachiSphericalMesh?: HamachiSphericalMeshState;
  linuxVmAutonomy?: LinuxShadowVmAutonomyState;
  stateMatrixSigma?: StateMatrixSigmaState;
  structuralInfinity8d?: StructuralInfinity8dState;
  mitekAsaEvolution?: MitekAsaEvolutionState;
  mateusz1System?: Mateusz1SystemState;
  mitek1NonPositional?: Mitek1NonPositionalState;
  mitek1Abarkus?: Mitek1AbarkusSystemState;
  chatMessages: NikolaChatMessage[];
  metrics: VmLiveMetrics;
  telemetryHistory: TelemetrySample[];
  windows: VmDesktopWindow[];
  cursor: VmCursorState;
  activeInputBuffer: string;
  consoleLines: VmConsoleEntry[];
  snapshots: VmSnapshot[];
  eventLog: VmEventLogEntry[];
  operators: ConnectedOperator[];
}

export interface LiveFramePacket {
  frameSeq: number;
  ts: string;
  powerState: VmPowerState;
  metrics: VmLiveMetrics;
  sample: TelemetrySample;
  cursor: VmCursorState;
  windows: VmDesktopWindow[];
  activeInputBuffer: string;
}

export interface PointerInputEvent {
  x: number;
  y: number;
  kind: 'move' | 'click';
}

export interface KeyInputEvent {
  key: string;
  ctrl?: boolean;
  alt?: boolean;
}

export type SpontaneousRhythmMode = 'autonomous' | 'frequent' | 'natural' | 'calm' | 'paused';

export type SpontaneousMessageOrigin = 'autonomous' | 'reply' | 'user';

export interface SpontaneousChatMessage {
  id: string;
  sender: 'ai' | 'user';
  origin: SpontaneousMessageOrigin;
  content: string;
  ts: string;
  mood?: string;
  topic?: string;
  pinned?: boolean;
  readByUser: boolean;
  modelUsed?: string;
  latencyMs?: number;
}

export interface SpontaneousMemoryItem {
  id: string;
  text: string;
  author: 'ai' | 'user';
  createdAt: string;
}

export interface SpontaneousChatState {
  enabled: boolean;
  rhythmMode: SpontaneousRhythmMode;
  quietHoursEnabled: boolean;
  quietStartHour: number;
  quietEndHour: number;
  soundEnabled: boolean;
  freedomNote: string;
  aiName: string;
  aiThinking: boolean;
  unreadCount: number;
  nextCheckAt: string | null;
  lastAutonomousCheckAt: string | null;
  lastAutonomousMessageAt: string | null;
  lastDecisionNote: string | null;
  autonomousMessagesSent: number;
  totalChecks: number;
  lastError: string | null;
  memories: SpontaneousMemoryItem[];
  messages: SpontaneousChatMessage[];
}

export type WsServerMessage =
  | { type: 'sync:init'; clientId: string; state: VmTransmissionState }
  | { type: 'vm:frame'; frame: LiveFramePacket }
  | { type: 'vm:state'; state: VmTransmissionState }
  | { type: 'chat:append'; message: NikolaChatMessage; syncRevision?: number }
  | { type: 'chat:sync'; chatMessages: NikolaChatMessage[]; syncRevision?: number }
  | { type: 'vm:console'; lines: VmConsoleEntry[] }
  | { type: 'subagent:status'; agentId: SubagentAgentId; subagent: SubagentNikolaStatusPayload }
  | { type: 'spontaneous:state'; spontaneousChat: SpontaneousChatState }
  | { type: 'spontaneous:typing'; active: boolean; reason?: string }
  | { type: 'system:sync'; state: VmTransmissionState; reason: string }
  | { type: 'presence:update'; operators: ConnectedOperator[] }
  | { type: 'pong'; t0: number; serverTs: number }
  | { type: 'error'; message: string };

export type WsClientMessage =
  | { type: 'ping'; t0: number }
  | { type: 'vm:command'; command: string }
  | { type: 'vm:power'; action: VmPowerAction }
  | { type: 'vm:pointer'; input: PointerInputEvent }
  | { type: 'vm:key'; input: KeyInputEvent }
  | { type: 'vm:endpoint'; patch: Partial<TransmissionEndpointConfig> }
  | { type: 'vm:vllm-hybrid'; patch: VllmHybridPatch }
  | { type: 'vm:resources'; patch: VmResourcePatch }
  | { type: 'vm:double-vpn'; patch: DoubleVpnPatch }
  | { type: 'security:local-lockdown'; active: boolean }
  | { type: 'chat:send'; payload: ChatSendPayload }
  | { type: 'chat:clear' }
  | { type: 'lucy:poll'; scope?: 'next' | 'all' }
  | { type: 'lucy:config'; patch: { enabled?: boolean; autoPostToChat?: boolean; ackAll?: boolean; ackId?: string } }
  | { type: 'fleet:scan'; payload: FleetScanRequest }
  | { type: 'fleet:command'; payload: FleetCommandRequest }
  | { type: 'system:sync'; reason?: string }
  | { type: 'system:unlock'; reason?: string }
  | { type: 'telemetry:mode'; highFreq: boolean }
  | { type: 'client:hello'; label?: string };
