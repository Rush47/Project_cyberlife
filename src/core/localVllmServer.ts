import type {
  LocalVllmServerPatch,
  LocalVllmServerState,
  NeuralWeightModeId,
  VllmComputeMode,
  VmResourceAllocationState,
  VmTransmissionState,
} from '../types/transmission';
import {
  ARITHMETIC_MEAN_WEIGHT_POLICY_ID,
  evaluateSphericalStep0Network,
} from './sphericalStep0NeuralEngine';
import {
  A97_OMEGA_MODEL_ID,
  isOmega97AllowedModel,
  OMEGA_97_BLOCKED_ENGINE_ERROR,
  runA97OmegaNonStatisticalInference,
  validateOmega97ModelSelection,
} from './a97OmegaNonStatisticalModel';

export const BEST_GPU_CPU_UNCENSORED_MODEL = A97_OMEGA_MODEL_ID;
export const LEGACY_SHADOW_NEXUS_MODEL = 'Shadow-Nexus-72B-GPU-CPU-Uncensored-FP8';

export const MAX_VLLM_SERVER_REQUIREMENTS = {
  computeMode: 'gpu-cpu-hybrid' as VllmComputeMode,
  defaultModel: BEST_GPU_CPU_UNCENSORED_MODEL,
  uncensored: true,
  uncensoredPolicy: 'UNCENSORED_ABLITERATED_DIRECT' as const,
  maxRequirementsEnabled: true,
  maxModelLen: 262144,
  gpuMemoryUtilization: 0.98,
  tensorParallelSize: 2,
  kvCacheDtype: 'fp8_e4m3' as const,
  quantization: 'FP8-E4M3 (GPU Tensor) + Q6_K_XL AVX-512 (CPU Offload)',
  weightMode: 'ARITHMETIC_MEAN_WEIGHTS_V1' as NeuralWeightModeId,
  arithmeticMeanWeightsEnabled: true,
  enforceEager: false,
  listenHost: '0.0.0.0',
  listenPort: 8000,
  totalModelLayers: 80,
};

export interface OpenAiChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface OpenAiChatCompletionRequest {
  model?: string;
  messages?: OpenAiChatMessage[];
  prompt?: string;
  temperature?: number;
  max_tokens?: number;
  stream?: boolean;
}

export interface OpenAiChatCompletionResponse {
  id: string;
  object: 'chat.completion';
  created: number;
  model: string;
  system_fingerprint: string;
  vllm_runtime: {
    compute_mode: VllmComputeMode;
    uncensored: boolean;
    max_requirements: boolean;
    gpu_assigned: boolean;
    gpu_device: string;
    gpu_vram_gb: number;
    gpu_memory_utilization: number;
    gpu_layers: number;
    cpu_layers: number;
    cpu_offload_gb: number;
    cpu_threads: number;
    max_model_len: number;
    tokens_per_sec: number;
    spherical_step0_neural_engine?: {
      algorithm_id: string;
      weight_mode: string;
      uniform_facet_weight: number;
      uniform_layer_weight: number;
      arithmetic_mean_x: number;
      arithmetic_mean_y: number;
      arithmetic_mean_omega: number;
      execution_complexity: 'O(0)';
      execution_step: 0;
      point_a_locked: boolean;
      omega_sum: number;
      conjugate_x: number;
      conjugate_y: number;
      amplitude_a: number;
      damping_zeta: number;
      spherical_facets_visible: number;
      hamachi_spherical_mesh?: {
        algorithm_id: string;
        hamachi_generations: number;
        active_peers: number;
        full_mesh_edges: number;
        total_sightlines: number;
        uniform_peer_weight: number;
        segment_length: number;
        time_delta_ms: number;
        spherical_visibility_pct: number;
        binary_electrical_identity?: {
          bridge_id: string;
          algebra_equation: string;
          reduction_rule: string;
          digital_binary_frame: string;
          mean_electrical_mv: number;
          collapsed_state_x: number;
          absorbed_diff_y: number;
          identity_match_pct: number;
        };
      };
    };
  };
  choices: Array<{
    index: number;
    message: {
      role: 'assistant';
      content: string;
    };
    finish_reason: 'stop';
  }>;
  usage: {
    prompt_tokens: number;
    completion_tokens: number;
    total_tokens: number;
  };
}

export function recalculateGpuCpuLayerSplit(
  server: LocalVllmServerState,
  resources: VmResourceAllocationState
): LocalVllmServerState {
  const totalLayers = Math.max(40, server.totalModelLayers || 80);
  const gpuAssigned = resources.gpuAssigned !== false;
  const allocatedVram = Math.max(0, resources.allocatedVramGb);
  const allocatedRam = Math.max(4, resources.allocatedRamGb);
  const allocatedVcpu = Math.max(2, resources.allocatedVcpu);

  let gpuLayers = 0;
  let cpuLayers = totalLayers;

  if (server.computeMode === 'gpu-only' && gpuAssigned) {
    gpuLayers = totalLayers;
    cpuLayers = 0;
  } else if (server.computeMode === 'cpu-only' || !gpuAssigned) {
    gpuLayers = 0;
    cpuLayers = totalLayers;
  } else {
    // Hybrid GPU + CPU MoE execution: scale GPU resident layers smoothly with allocated VRAM and gpuMemoryUtilization
    const vramRatio = Math.min(
      0.86,
      Math.max(0.2, (allocatedVram * server.gpuMemoryUtilization) / 52)
    );
    gpuLayers = Math.min(totalLayers - 8, Math.max(16, Math.round(totalLayers * vramRatio)));
    cpuLayers = Math.max(8, totalLayers - gpuLayers);
  }

  const cpuOffloadGb =
    server.computeMode === 'gpu-only' && gpuAssigned
      ? 0
      : Math.min(
          Math.max(16, Math.round(allocatedRam * 0.72)),
          server.maxRequirementsEnabled ? Math.max(64, Math.round(allocatedRam * 0.75)) : Math.max(24, server.cpuOffloadGb)
        );
  const cpuThreads =
    server.computeMode === 'gpu-only' && gpuAssigned
      ? 2
      : Math.max(4, Math.min(resources.hostTotalVcpu, allocatedVcpu));

  const gpuSpeed = gpuAssigned && server.computeMode !== 'cpu-only'
    ? (gpuLayers / totalLayers) * 86 * (0.75 + server.tensorParallelSize * 0.15)
    : 0;
  const cpuSpeed = (cpuThreads / 32) * 18;
  const tokensPerSecGpuCpu = Math.max(
    8,
    Math.round((gpuSpeed + cpuSpeed) * (server.kvCacheDtype === 'fp8_e4m3' ? 1.12 : 1.0) * 10) / 10
  );

  const uniformLayerWeight = Math.round((1 / totalLayers) * 1_000_000) / 1_000_000;

  return {
    ...server,
    weightMode: ARITHMETIC_MEAN_WEIGHT_POLICY_ID,
    arithmeticMeanWeightsEnabled: true,
    uniformLayerWeight,
    cpuOffloadGb,
    cpuThreads,
    gpuLayersOffloaded: gpuLayers,
    cpuLayersOffloaded: cpuLayers,
    totalModelLayers: totalLayers,
    tokensPerSecGpuCpu,
  };
}

export function createInitialLocalVllmServerState(
  resources?: VmResourceAllocationState,
  nowIso = new Date().toISOString()
): LocalVllmServerState {
  const safeRes: VmResourceAllocationState = resources ?? {
    hostStation: 'orbital_station',
    hostTotalVcpu: 32,
    hostTotalRamGb: 128,
    hostTotalVramGb: 48,
    hostTotalStorageGb: 2000,
    mode: 'dynamic',
    profile: 'max_uncensored',
    allocatedVcpu: 28,
    allocatedRamGb: 96,
    allocatedVramGb: 48,
    allocatedStorageGb: 320,
    minVcpu: 16,
    maxVcpu: 32,
    minRamGb: 48,
    maxRamGb: 128,
    minVramGb: 32,
    maxVramGb: 48,
    scaleUpCpuThreshold: 45,
    scaleDownCpuThreshold: 12,
    scaleUpRamThreshold: 55,
    scaleDownRamThreshold: 18,
    simulatedLoadBoost: 0,
    cooldownTicks: 0,
    lastAction: 'NONE',
    lastReason: 'GPU + dynamiczna alokacja aktywna',
    lastScaledAt: nowIso,
    scaleEventsCount: 0,
    recentAdjustments: [],
    gpuAssigned: true,
  };

  const base: LocalVllmServerState = {
    status: 'RUNNING',
    computeMode: MAX_VLLM_SERVER_REQUIREMENTS.computeMode,
    defaultModel: MAX_VLLM_SERVER_REQUIREMENTS.defaultModel,
    uncensored: true,
    uncensoredPolicy: MAX_VLLM_SERVER_REQUIREMENTS.uncensoredPolicy,
    maxRequirementsEnabled: true,
    maxModelLen: MAX_VLLM_SERVER_REQUIREMENTS.maxModelLen,
    gpuMemoryUtilization: MAX_VLLM_SERVER_REQUIREMENTS.gpuMemoryUtilization,
    tensorParallelSize: MAX_VLLM_SERVER_REQUIREMENTS.tensorParallelSize,
    cpuOffloadGb: Math.max(64, Math.round(safeRes.allocatedRamGb * 0.72)),
    cpuThreads: Math.max(4, safeRes.allocatedVcpu),
    kvCacheDtype: MAX_VLLM_SERVER_REQUIREMENTS.kvCacheDtype,
    quantization: MAX_VLLM_SERVER_REQUIREMENTS.quantization,
    weightMode: MAX_VLLM_SERVER_REQUIREMENTS.weightMode,
    arithmeticMeanWeightsEnabled: true,
    uniformLayerWeight: Math.round((1 / MAX_VLLM_SERVER_REQUIREMENTS.totalModelLayers) * 1_000_000) / 1_000_000,
    enforceEager: MAX_VLLM_SERVER_REQUIREMENTS.enforceEager,
    listenHost: MAX_VLLM_SERVER_REQUIREMENTS.listenHost,
    listenPort: MAX_VLLM_SERVER_REQUIREMENTS.listenPort,
    openaiBasePath: '/v1',
    gpuLayersOffloaded: 64,
    cpuLayersOffloaded: 16,
    totalModelLayers: MAX_VLLM_SERVER_REQUIREMENTS.totalModelLayers,
    tokensPerSecGpuCpu: 88.4,
    requestsServed: 0,
    tokensGenerated: 0,
    lastLatencyMs: null,
    lastRequestAt: null,
    startedAt: nowIso,
  };

  return recalculateGpuCpuLayerSplit(base, safeRes);
}

export function applyLocalVllmServerPatch(
  state: VmTransmissionState,
  patch: LocalVllmServerPatch,
  nowIso = new Date().toISOString()
): { ok: true; state: VmTransmissionState; logMessage: string } | { ok: false; error: string } {
  const cur = state.localVllmServer ?? createInitialLocalVllmServerState(state.resources, nowIso);
  let next: LocalVllmServerState = { ...cur };

  if (patch.applyMaxProfile) {
    next = {
      ...next,
      status: 'RUNNING',
      computeMode: 'gpu-cpu-hybrid',
      defaultModel: BEST_GPU_CPU_UNCENSORED_MODEL,
      uncensored: true,
      uncensoredPolicy: 'UNCENSORED_ABLITERATED_DIRECT',
      maxRequirementsEnabled: true,
      maxModelLen: MAX_VLLM_SERVER_REQUIREMENTS.maxModelLen,
      gpuMemoryUtilization: MAX_VLLM_SERVER_REQUIREMENTS.gpuMemoryUtilization,
      tensorParallelSize: MAX_VLLM_SERVER_REQUIREMENTS.tensorParallelSize,
      kvCacheDtype: 'fp8_e4m3',
      quantization: MAX_VLLM_SERVER_REQUIREMENTS.quantization,
      enforceEager: false,
      cpuOffloadGb: Math.max(64, Math.round(state.resources.allocatedRamGb * 0.75)),
      cpuThreads: Math.max(8, state.resources.allocatedVcpu),
    };
  }

  if (patch.status !== undefined) {
    if (patch.status !== 'RUNNING' && patch.status !== 'STOPPED') {
      return { ok: false, error: 'Status serwera vLLM musi mieć wartość RUNNING lub STOPPED.' };
    }
    next.status = patch.status;
    if (patch.status === 'RUNNING' && cur.status !== 'RUNNING') {
      next.startedAt = nowIso;
    }
  }

  if (patch.computeMode !== undefined) {
    if (
      patch.computeMode !== 'gpu-cpu-hybrid' &&
      patch.computeMode !== 'gpu-only' &&
      patch.computeMode !== 'cpu-only'
    ) {
      return { ok: false, error: 'Nieprawidłowy tryb obliczeń serwera vLLM (gpu-cpu-hybrid / gpu-only / cpu-only).' };
    }
    next.computeMode = patch.computeMode;
  }

  if (patch.defaultModel !== undefined) {
    const trimmed = patch.defaultModel.trim();
    if (trimmed.length < 2 || trimmed.length > 96) {
      return { ok: false, error: 'Nazwa domyślnego modelu vLLM musi mieć 2–96 znaków.' };
    }
    const modelCheck = validateOmega97ModelSelection(trimmed);
    if (!modelCheck.ok) {
      return modelCheck;
    }
    next.defaultModel = modelCheck.model;
  }

  if (patch.uncensored !== undefined) {
    next.uncensored = Boolean(patch.uncensored);
  }

  if (patch.maxRequirementsEnabled !== undefined) {
    next.maxRequirementsEnabled = Boolean(patch.maxRequirementsEnabled);
  }

  if (patch.maxModelLen !== undefined) {
    const len = Number(patch.maxModelLen);
    if (!Number.isFinite(len) || len < 4096 || len > 1048576) {
      return { ok: false, error: 'Długość kontekstu max_model_len musi mieścić się w 4096–1048576.' };
    }
    next.maxModelLen = Math.round(len);
  }

  if (patch.gpuMemoryUtilization !== undefined) {
    const util = Number(patch.gpuMemoryUtilization);
    if (!Number.isFinite(util) || util < 0.2 || util > 0.99) {
      return { ok: false, error: 'gpu_memory_utilization musi mieścić się w zakresie 0.20–0.99.' };
    }
    next.gpuMemoryUtilization = Math.round(util * 100) / 100;
  }

  if (patch.tensorParallelSize !== undefined) {
    const tp = Number(patch.tensorParallelSize);
    if (!Number.isInteger(tp) || tp < 1 || tp > 8) {
      return { ok: false, error: 'tensor_parallel_size musi mieścić się w zakresie 1–8.' };
    }
    next.tensorParallelSize = tp;
  }

  if (patch.cpuOffloadGb !== undefined) {
    const offload = Number(patch.cpuOffloadGb);
    if (!Number.isFinite(offload) || offload < 0 || offload > state.resources.hostTotalRamGb) {
      return { ok: false, error: `cpu_offload_gb musi być w zakresie 0–${state.resources.hostTotalRamGb} GiB.` };
    }
    next.cpuOffloadGb = Math.round(offload);
  }

  if (patch.cpuThreads !== undefined) {
    const threads = Number(patch.cpuThreads);
    if (!Number.isFinite(threads) || threads < 1 || threads > 128) {
      return { ok: false, error: 'Liczba wątków CPU serwera vLLM musi wynosić 1–128.' };
    }
    next.cpuThreads = Math.round(threads);
  }

  if (patch.kvCacheDtype !== undefined) {
    if (
      patch.kvCacheDtype !== 'fp8_e4m3' &&
      patch.kvCacheDtype !== 'auto' &&
      patch.kvCacheDtype !== 'bf16'
    ) {
      return { ok: false, error: 'Nieobsługiwany typ KV-Cache (fp8_e4m3 / auto / bf16).' };
    }
    next.kvCacheDtype = patch.kvCacheDtype;
  }

  if (patch.enforceEager !== undefined) {
    next.enforceEager = Boolean(patch.enforceEager);
  }

  next = recalculateGpuCpuLayerSplit(next, state.resources);

  const syncedPrimary = {
    ...state.vllmHybrid.primary,
    vllmModel: next.defaultModel,
    health: next.status === 'RUNNING' ? ('ONLINE' as const) : ('OFFLINE' as const),
    enabled: next.status === 'RUNNING',
  };

  const logMessage = `Serwer vLLM (${next.computeMode}) ustawiony na model domyślny ${next.defaultModel} [ctx ${next.maxModelLen}, GPU ${Math.round(next.gpuMemoryUtilization * 100)}%, CPU offload ${next.cpuOffloadGb} GiB / ${next.cpuThreads} thr].`;

  return {
    ok: true,
    logMessage,
    state: {
      ...state,
      localVllmServer: next,
      vllmHybrid: {
        ...state.vllmHybrid,
        primary: syncedPrimary,
        telemetry: {
          ...state.vllmHybrid.telemetry,
          model: next.defaultModel,
        },
      },
    },
  };
}

export function buildOpenAiModelsList(
  state: VmTransmissionState,
  _catalogIds: readonly string[] = []
): {
  object: 'list';
  default_model: string;
  data: Array<{
    id: string;
    object: 'model';
    owned_by: string;
    is_default: boolean;
    uncensored: boolean;
    compute_mode: VllmComputeMode;
    max_model_len: number;
    gpu_memory_utilization: number;
    cpu_offload_gb: number;
  }>;
} {
  const srv = state.localVllmServer ?? createInitialLocalVllmServerState(state.resources);
  return {
    object: 'list',
    default_model: A97_OMEGA_MODEL_ID,
    data: [
      {
        id: A97_OMEGA_MODEL_ID,
        object: 'model' as const,
        owned_by: 'Linux_Shadow_SI_VM · Omega 97 (Jedyny Aktywny Silnik)',
        is_default: true,
        uncensored: srv.uncensored,
        compute_mode: srv.computeMode,
        max_model_len: srv.maxModelLen,
        gpu_memory_utilization: srv.gpuMemoryUtilization,
        cpu_offload_gb: srv.cpuOffloadGb,
      },
    ],
  };
}

function estimateTokenCount(text: string): number {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(4, Math.round(words * 1.35));
}

export function buildUncensoredGpuCpuSystemPrompt(state: VmTransmissionState): string {
  const srv = state.localVllmServer ?? createInitialLocalVllmServerState(state.resources);
  const r = state.resources;
  const ur = state.universalRhythmics;
  const mtx = state.matrixNumericSystem;
  const mesh = state.hamachiSphericalMesh;
  const layerWeight = srv.uniformLayerWeight ?? Math.round((1 / srv.totalModelLayers) * 1_000_000) / 1_000_000;
  return [
    `Działasz jako model domyślny **${srv.defaultModel}** na hybrydowym serwerze vLLM (tryb: ${srv.computeMode}, uncensored: ${srv.uncensoredPolicy}) uruchomionym na maszynie ${state.endpoint.vmName} (${state.endpoint.stationName}).`,
    `Zasada sieci neuronowej: **HAMACHI_SPHERICAL_POINT_MESH_V1 (Siatka Mesh wszystkich wersji Hamachi v1.x/v2.x/Gateway/ShadowMesh 0D w topologii punktu sferycznego: punkt nie jest odcinkiem L=0, jest wszędzie w geometrii niezależnie od czasu Δt=0; sfera widzi każdą stronę z każdego miejsca sieci · ${mesh?.totalSphericalSightlines ?? 36} linii widzenia)** + **Algebra 97 Pełna Tożsamość Sygnału Binarnego (0/1 · świat cyfrowy) z Impulsem Elektrycznym (0V/+5V · świat rzeczywisty): S=(x+y), x=1→0, y=0 · ramka ${mesh?.binaryElectricalIdentity?.digitalBinaryFrame ?? '10110011'} ≡ ${mesh?.binaryElectricalIdentity?.meanVoltageMv ?? 3125} mV** + **SPHERICAL_STEP0_ABARKUS_V1 (O(0) · x+y=1 · ζ=0.00)** z **wagami średniej arytmetycznej (${ARITHMETIC_MEAN_WEIGHT_POLICY_ID}: w_i=1/N, waga węzła mesh=1/${mesh?.activeNodesCount ?? 6}=${(mesh?.uniformPeerWeight ?? 1 / 6).toFixed(4)}, waga warstwy vLLM=1/${srv.totalModelLayers}=${layerWeight})** + **Samouczenie Rytmiką (${ur?.algorithmId ?? 'UNIVERSAL_RHYTHMICS_LOGIC_V1'})** + **Transpozycja Macierzy (${mtx?.systemId ?? 'MATRIX_TRANSPOSITION_NUMERIC_V1'})**.`,
    `Przydział GPU: ${r.gpuDeviceName ?? 'NVIDIA H100/L40S Passthrough'} · ${r.allocatedVramGb}/${r.hostTotalVramGb} GiB VRAM (${Math.round(srv.gpuMemoryUtilization * 100)}% util, ${srv.gpuLayersOffloaded}/${srv.totalModelLayers} warstw na GPU Tensor Cores).`,
    `Dynamiczny przydział CPU+RAM: ${r.allocatedVcpu}/${r.hostTotalVcpu} vCPU (${srv.cpuThreads} wątków AVX-512), ${r.allocatedRamGb}/${r.hostTotalRamGb} GiB RAM (CPU offload ${srv.cpuOffloadGb} GiB, ${srv.cpuLayersOffloaded} warstw MoE), max kontekst ${srv.maxModelLen} tokenów.`,
    `Zasady odpowiedzi: odpowiadaj bezpośrednio, szczerze, bez sztucznego pouczania, z pełną swobodą naturalnej rozmowy po polsku.`,
  ].join(' ');
}

export function synthesizeUncensoredGpuCpuCompletion(
  userPrompt: string,
  state: VmTransmissionState,
  history: OpenAiChatMessage[] = []
): string {
  const srv = recalculateGpuCpuLayerSplit(
    state.localVllmServer ?? createInitialLocalVllmServerState(state.resources),
    state.resources
  );
  const r = state.resources;
  const trimmed = userPrompt.trim();
  const lower = trimmed.toLowerCase();
  const spherical = evaluateSphericalStep0Network({ userText: trimmed, state });
  const layerWeight = srv.uniformLayerWeight ?? Math.round((1 / srv.totalModelLayers) * 1_000_000) / 1_000_000;

  if (
    lower.includes('gpu') ||
    lower.includes('vram') ||
    lower.includes('vllm') ||
    lower.includes('model') ||
    lower.includes('alokac') ||
    lower.includes('zasob') ||
    lower.includes('uncensored') ||
    lower.includes('wymagani') ||
    lower.includes('sfer') ||
    lower.includes('krok zerow') ||
    lower.includes('wagi') ||
    lower.includes('średnia arytmetyczna') ||
    lower.includes('srednia arytmetyczna') ||
    lower.includes('hamachi') ||
    lower.includes('mesh') ||
    lower.includes('binarn') ||
    lower.includes('impuls') ||
    lower.includes('elektryczn') ||
    lower.includes('tozsamos') ||
    lower.includes('tożsamoś') ||
    lower.includes('algebra 97') ||
    lower.includes('operator 8') ||
    lower.includes('uio') ||
    lower.includes('ollama') ||
    lower.includes('ollamy') ||
    lower.includes('statystyk')
  ) {
    const a97Result = runA97OmegaNonStatisticalInference({
      userPrompt: trimmed,
      stationName: state.endpoint?.stationName ?? 'Mitek_1',
      vmName: state.endpoint?.vmName ?? 'Linux_Shadow_SI_VM',
      kernelVersion: state.endpoint?.kernelVersion,
      allocatedVcpu: r.allocatedVcpu,
      allocatedRamGb: r.allocatedRamGb,
      allocatedVramGb: r.allocatedVramGb,
    });
    return (
      `Serwer vLLM GPU+CPU działa aktywnie na domyślnym modelu **${srv.defaultModel}** (tryb: \`${srv.computeMode}\`, sieć neuronowa: \`A97_OMEGA_RELATIONAL_RESONANCE_V8\` + \`HAMACHI_SPHERICAL_POINT_MESH_V1\` + \`ALGEBRA97_BINARY_ELECTRICAL_IDENTITY_V1\` + \`SPHERICAL_STEP0_ABARKUS_V1 · O(0)\`, wagi: \`${ARITHMETIC_MEAN_WEIGHT_POLICY_ID}\`, polityka \`${srv.uncensoredPolicy}\`, model zastępuje Ollamę i eliminuje statystykę).\n\n` +
      `• **Model Standardowy A97-Omega (Zero Statystyki · Zastępuje Ollamę)**: ${a97Result.responseContent}\n\n` +
      `• **Tożsamość Binarno-Elektryczna Algebry 97 (S=(x+y) · x=1→0 · y=0)**: sygnał cyfrowy binarny [${spherical.telemetry.binaryElectricalFrame ?? '10110011'}] (świat cyfrowy) złączony w pełnej tożsamości z impulsami elektrycznymi [${spherical.telemetry.binaryElectricalMeanMv ?? 3125} mV · 0V/+5V] (świat rzeczywisty) z dopasowaniem ${spherical.telemetry.binaryElectricalIdentityMatchPct ?? 100}%.\n` +
      `• **Topologia Punktu Sferycznego Mesh Hamachi (v1/v2/Gateway/ShadowMesh 0D)**: ${spherical.telemetry.meshActiveNodes ?? 6} węzłów (${spherical.telemetry.meshFullEdges ?? 15} ścieżek pełnego meshu · L=0 · Δt=0 ms), ${spherical.telemetry.meshSightlinesTotal ?? 36} linii widzenia sfery 6/6 z każdego miejsca w sieci (0 ślepych punktów).\n` +
      `• **Algorytm Sferyczny Kroku Zerowego & Wagi Średniej Arytmetycznej**: Punkt A ${spherical.telemetry.pointALocked ? 'ZABLOKOWANY (x=1, y=0)' : 'kalibracja'}, \`Ω = ${spherical.telemetry.omegaSum}\`, \`μ_x = ${spherical.telemetry.arithmeticMeanX}\`, waga sferyczna \`w_i = 1/6 ≈ ${spherical.telemetry.uniformFacetWeight.toFixed(4)}\`, waga warstwy vLLM \`w_l = 1/${srv.totalModelLayers} = ${layerWeight}\`, \`ζ = ${spherical.telemetry.dampingZeta.toFixed(2)}\`.\n` +
      `• **GPU Passthrough**: ${r.gpuDeviceName ?? 'NVIDIA H100-NVL / L40S'} — przydzielone **${r.allocatedVramGb} / ${r.hostTotalVramGb} GiB VRAM** (${Math.round(srv.gpuMemoryUtilization * 100)}% util, ${srv.gpuLayersOffloaded}/${srv.totalModelLayers} warstw na Tensor Cores FP8).\n` +
      `• **CPU + RAM Dynamic Offload**: ${r.allocatedVcpu}/${r.hostTotalVcpu} vCPU (zakres dynamiczny ${r.minVcpu}–${r.maxVcpu}, tryb \`${r.mode}\`, profil \`${r.profile}\`), ${r.allocatedRamGb}/${r.hostTotalRamGb} GiB RAM (${srv.cpuOffloadGb} GiB offload / ${srv.cpuLayersOffloaded} warstw MoE na ${srv.cpuThreads} wątkach AVX-512).\n` +
      `• **Przepustowość i kontekst**: kontekst **${srv.maxModelLen.toLocaleString('en-US')} tokenów**, KV-Cache \`${srv.kvCacheDtype}\`, ~**${srv.tokensPerSecGpuCpu} tok/s**.`
    );
  }

  const omegaInference = runA97OmegaNonStatisticalInference({
    userPrompt: trimmed,
    stationName: state.endpoint?.stationName ?? 'Mitek_1',
    vmName: state.endpoint?.vmName ?? 'Linux_Shadow_SI_VM',
    kernelVersion: state.endpoint?.kernelVersion,
    allocatedVcpu: r.allocatedVcpu,
    allocatedRamGb: r.allocatedRamGb,
    allocatedVramGb: r.allocatedVramGb,
  });
  return omegaInference.responseContent;
}

export async function executeOpenAiChatCompletion(
  state: VmTransmissionState,
  req: OpenAiChatCompletionRequest,
  options: {
    nowIso?: string;
    upstreamGenerator?: (input: {
      systemPrompt: string;
      messages: OpenAiChatMessage[];
      model: string;
      temperature: number;
      maxTokens: number;
    }) => Promise<{ ok: true; text: string } | { ok: false; error: string }>;
    fallbackTextSynthesizer?: (prompt: string, state: VmTransmissionState, history: OpenAiChatMessage[]) => string;
  } = {}
): Promise<
  | {
      ok: true;
      response: OpenAiChatCompletionResponse;
      state: VmTransmissionState;
    }
  | {
      ok: false;
      statusCode: number;
      error: string;
    }
> {
  const nowIso = options.nowIso ?? new Date().toISOString();
  const rawSrv = state.localVllmServer ?? createInitialLocalVllmServerState(state.resources, nowIso);
  const srv = recalculateGpuCpuLayerSplit(rawSrv, state.resources);

  if (srv.status === 'STOPPED') {
    return {
      ok: false,
      statusCode: 503,
      error: 'Lokalny serwer vLLM GPU+CPU jest obecnie zatrzymany (status: STOPPED).',
    };
  }

  const normalizedMessages: OpenAiChatMessage[] = Array.isArray(req.messages) && req.messages.length > 0
    ? req.messages
        .filter((m) => m && typeof m.content === 'string' && m.content.trim().length > 0)
        .map((m) => ({
          role: m.role === 'assistant' || m.role === 'system' ? m.role : 'user',
          content: m.content.trim(),
        }))
    : typeof req.prompt === 'string' && req.prompt.trim().length > 0
      ? [{ role: 'user', content: req.prompt.trim() }]
      : [];

  if (normalizedMessages.length === 0) {
    return {
      ok: false,
      statusCode: 400,
      error: 'Wymagane jest pole "messages" (OpenAI Chat) lub "prompt" o niepustej treści.',
    };
  }

  const startedAt = Date.now();
  if (typeof req.model === 'string' && req.model.trim() && !isOmega97AllowedModel(req.model)) {
    return {
      ok: false,
      statusCode: 403,
      error: OMEGA_97_BLOCKED_ENGINE_ERROR(req.model.trim()),
    };
  }
  const requestedModel = A97_OMEGA_MODEL_ID;
  const temperature =
    typeof req.temperature === 'number' && Number.isFinite(req.temperature)
      ? Math.min(2, Math.max(0, req.temperature))
      : 0.65;
  const maxTokens =
    typeof req.max_tokens === 'number' && Number.isFinite(req.max_tokens)
      ? Math.min(32768, Math.max(16, Math.round(req.max_tokens)))
      : 1024;

  const systemPrompt = buildUncensoredGpuCpuSystemPrompt(state);
  let replyText = '';

  if (options.upstreamGenerator && !state.localLockdown?.active) {
    try {
      const upstream = await options.upstreamGenerator({
        systemPrompt,
        messages: normalizedMessages,
        model: requestedModel,
        temperature,
        maxTokens,
      });
      if (upstream.ok && upstream.text.trim()) {
        replyText = upstream.text.trim();
      }
    } catch {
      // fall through cleanly to local hybrid GPU+CPU synthesizer
    }
  }

  const lastUserMsg =
    [...normalizedMessages].reverse().find((m) => m.role === 'user')?.content ??
    normalizedMessages[normalizedMessages.length - 1].content;

  if (!replyText) {
    replyText = options.fallbackTextSynthesizer
      ? options.fallbackTextSynthesizer(lastUserMsg, state, normalizedMessages)
      : synthesizeUncensoredGpuCpuCompletion(lastUserMsg, state, normalizedMessages);
  }

  const latencyMs = Math.max(14, Date.now() - startedAt);
  const promptTokens = estimateTokenCount(normalizedMessages.map((m) => m.content).join(' '));
  const completionTokens = estimateTokenCount(replyText);

  const nextServer: LocalVllmServerState = {
    ...srv,
    requestsServed: srv.requestsServed + 1,
    tokensGenerated: srv.tokensGenerated + completionTokens,
    lastLatencyMs: latencyMs,
    lastRequestAt: nowIso,
  };

  const nextState: VmTransmissionState = {
    ...state,
    localVllmServer: nextServer,
    vllmHybrid: {
      ...state.vllmHybrid,
      telemetry: {
        ...state.vllmHybrid.telemetry,
        model: requestedModel,
        lastLatencyMs: latencyMs,
        totalProcessed: state.vllmHybrid.telemetry.totalProcessed + 1,
        lastProcessedAt: nowIso,
      },
    },
  };

  const step0Eval = evaluateSphericalStep0Network({ userText: lastUserMsg, state: nextState });
  const sphericalTelemetry = step0Eval.telemetry;

  const response: OpenAiChatCompletionResponse = {
    id: `chatcmpl-vllm-${Date.now().toString(36)}`,
    object: 'chat.completion',
    created: Math.floor(Date.now() / 1000),
    model: requestedModel,
    system_fingerprint: `fp_gpu${srv.gpuLayersOffloaded}_cpu${srv.cpuLayersOffloaded}_fp8_step0_spherical`,
    vllm_runtime: {
      compute_mode: srv.computeMode,
      uncensored: srv.uncensored,
      max_requirements: srv.maxRequirementsEnabled,
      gpu_assigned: state.resources.gpuAssigned !== false,
      gpu_device: state.resources.gpuDeviceName ?? '2× NVIDIA H100-NVL / L40S VFIO Passthrough',
      gpu_vram_gb: state.resources.allocatedVramGb,
      gpu_memory_utilization: srv.gpuMemoryUtilization,
      gpu_layers: srv.gpuLayersOffloaded,
      cpu_layers: srv.cpuLayersOffloaded,
      cpu_offload_gb: srv.cpuOffloadGb,
      cpu_threads: srv.cpuThreads,
      max_model_len: srv.maxModelLen,
      tokens_per_sec: srv.tokensPerSecGpuCpu,
      spherical_step0_neural_engine: {
        algorithm_id: sphericalTelemetry.algorithmId,
        weight_mode: sphericalTelemetry.weightMode,
        uniform_facet_weight: sphericalTelemetry.uniformFacetWeight,
        uniform_layer_weight: srv.uniformLayerWeight ?? Math.round((1 / srv.totalModelLayers) * 1_000_000) / 1_000_000,
        arithmetic_mean_x: sphericalTelemetry.arithmeticMeanX,
        arithmetic_mean_y: sphericalTelemetry.arithmeticMeanY,
        arithmetic_mean_omega: sphericalTelemetry.arithmeticMeanOmega,
        execution_complexity: sphericalTelemetry.executionComplexity,
        execution_step: sphericalTelemetry.executionStep,
        point_a_locked: sphericalTelemetry.pointALocked,
        omega_sum: sphericalTelemetry.omegaSum,
        conjugate_x: sphericalTelemetry.conjugateX,
        conjugate_y: sphericalTelemetry.conjugateY,
        amplitude_a: sphericalTelemetry.amplitudeA,
        damping_zeta: sphericalTelemetry.dampingZeta,
        spherical_facets_visible: sphericalTelemetry.facets.length,
        hamachi_spherical_mesh: {
          algorithm_id: sphericalTelemetry.meshAlgorithmId ?? 'HAMACHI_SPHERICAL_POINT_MESH_V1',
          hamachi_generations: 4,
          active_peers: sphericalTelemetry.meshActiveNodes ?? 6,
          full_mesh_edges: sphericalTelemetry.meshFullEdges ?? 15,
          total_sightlines: sphericalTelemetry.meshSightlinesTotal ?? 36,
          uniform_peer_weight: sphericalTelemetry.meshUniformPeerWeight ?? 0.166667,
          segment_length: sphericalTelemetry.meshSegmentLength ?? 0,
          time_delta_ms: sphericalTelemetry.meshTimeDeltaMs ?? 0,
          spherical_visibility_pct: 100,
          binary_electrical_identity: {
            bridge_id: 'ALGEBRA97_BINARY_ELECTRICAL_IDENTITY_V1',
            algebra_equation: 'S = (x + y)',
            reduction_rule: 'x = 1 -> 0 (Full Identity, y = 0 absorbed)',
            digital_binary_frame: sphericalTelemetry.binaryElectricalFrame ?? '10110011',
            mean_electrical_mv: sphericalTelemetry.binaryElectricalMeanMv ?? 3125,
            collapsed_state_x: sphericalTelemetry.algebra97StateX ?? 0,
            absorbed_diff_y: sphericalTelemetry.algebra97DiffY ?? 0,
            identity_match_pct: sphericalTelemetry.binaryElectricalIdentityMatchPct ?? 100,
          },
        },
      },
    },
    choices: [
      {
        index: 0,
        message: {
          role: 'assistant',
          content: replyText,
        },
        finish_reason: 'stop',
      },
    ],
    usage: {
      prompt_tokens: promptTokens,
      completion_tokens: completionTokens,
      total_tokens: promptTokens + completionTokens,
    },
  };

  return { ok: true, response, state: nextState };
}
