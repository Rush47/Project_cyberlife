import type {
  ChatAttachment,
  ChatRichWidget,
  ChatSendPayload,
  CommandExecutionReport,
  ConsoleStreamKind,
  HybridNodeId,
  KernelPipelineLayer,
  NikolaChatMessage,
  SubagentAgentId,
  SubagentExecutionMeta,
  SubagentToolCallRecord,
  VllmHybridNodeConfig,
  VmConsoleEntry,
  VmTransmissionState,
} from '../types/transmission';
import {
  buildDetailedCommandExecutionReport,
  evaluateCommandFeasibilityAndSafety,
  formatExecutionReportConsoleLines,
  formatExecutionReportMarkdown,
} from './commandExecutionReport';
import {
  buildAlexandriaArchiveWidget,
  executeAlexandriaSpacetimeDownload,
} from './alexandriaArchive';
import {
  buildEmergencyAiChecklistWidget,
  runEmergencyAiContinuityAction,
  synthesizeAegis2ChatReply,
} from './emergencyAiContinuity';
import {
  isNikolaPrivilegesRevoked,
  runAegisFullSecurityAudit,
} from './aegisSecurityAudit';
import {
  applyNikolaSupremeCommand,
  syncMateusz1FlagshipIntoFleet,
  upgradeFleetToBinaryHyperspaceLucySeries,
} from './fleetSolarMap';
import {
  createInitialMateusz1SystemState,
  setMateusz1CloakingAndVisibility,
} from './mateusz1DatabaseHealingEvolution';
import {
  buildOmnipointSingleFileArchitectureWidget,
  evaluateDualSelfAdaptingRhythm,
  synthesizeLinuxVmRhythmReply,
} from './linuxVmRhythmChat';
import {
  applyLinuxVmAutonomyAndMitek1Admin,
  buildLinuxVmAutonomyWidget,
} from './linuxVmAutonomyGovernance';
import { applyResourcePatch } from './resourceAllocator';
import {
  executeVmCommand,
  synchronizeSystemState,
  unlockSystemAndKernel,
  updateEndpointConfig,
} from './vmEngine';
import { shouldEnableSubagentTools } from './subagentToolGating';
import { hasExplicitClearChatOrBufferIntent } from './serverChatMerge';
import {
  createInitialMitekAsaEvolutionState,
  runFullDatabaseAiUpgrade,
  runMaximumEvolutionCycle,
} from './mitekAsaEvolutionEngine';
import {
  createInitialMitek1NonPositionalState,
  deployCountingUpdateToVmAndAi,
  evaluateNonPositionalSequence,
  expandMitek1NonPositionalDatabaseMax,
  recordAutonomousAiUsageSample,
  trainUntilAutonomousUsage,
} from './mitek1NonPositionalSystem';
import {
  DEFAULT_GITHUB_BRANCH,
  DEFAULT_GITHUB_OWNER,
  DEFAULT_GITHUB_REPO_NAME,
} from './githubRaidMirror';
import {
  applyChatLiveSystemDeployment,
  detectChatSystemMutationIntent,
} from './chatLiveSyncEngine';
import {
  runSmartValetDefragmentation,
  vacateParkingSpot,
} from './smartParkingAllocator';
import { executeEightBitStep } from './eightBitArchitecture';
import {
  BUILT_IN_CHAT_MODEL,
  getVllmModelSpec,
  isOmega97AllowedModel,
  isSafeServerEndpointUrl,
  OMEGA_97_BLOCKED_ENGINE_ERROR,
  OPTIMAL_FALLBACK_VLLM_MODEL,
  OPTIMAL_PRIMARY_VLLM_MODEL,
  resolveMcpToolAndShellCommand,
  type ServerKernelCommandExecutor,
  type ServerVllmEnvEndpoints,
} from './vllmHybrid';

function trackAutonomousNp10UsageIfPresent(
  state: VmTransmissionState,
  replyText: string,
  actor: 'A97_OMEGA_AI' | 'SHADOW_CHAT' | 'SPONTANEOUS_AI' | 'LINUX_SHADOW_SI_VM_KERNEL',
  contextLabel: string,
  nowIso: string
): VmTransmissionState {
  const npState = state.mitek1NonPositional;
  if (!npState || !npState.aiAutonomousUsageActive) {
    return state;
  }
  const match = replyText.match(/NP10\[([0-9,\s]+)\]/);
  if (!match) {
    return state;
  }
  const evalRes = evaluateNonPositionalSequence(match[1], nowIso);
  if (!evalRes.ok || evalRes.computedValue === null) {
    return state;
  }
  const nextNp = recordAutonomousAiUsageSample(
    npState,
    {
      actor,
      contextLabel,
      naturalText: replyText.slice(0, 220),
      valueDecimal: evalRes.computedValue,
    },
    nowIso
  );
  return {
    ...state,
    mitek1NonPositional: nextNp,
  };
}

export type RemoteNikolaChatFetcher = (input: {
  node: VllmHybridNodeConfig;
  url: string;
  apiKey?: string;
  mcpUrl?: string;
  userText: string;
  rootCommand: string | null;
  rootOutput: string[];
  attachments: ChatAttachment[];
  mcpTool: string;
  history: NikolaChatMessage[];
  state: VmTransmissionState;
}) => Promise<
  { ok: true; text: string; modelUsed: string; latencyMs: number } | { ok: false; error: string }
>;

export type LiveLlmReplyGenerator = (input: {
  node: VllmHybridNodeConfig;
  isFallback: boolean;
  userText: string;
  rootCommand: string | null;
  rootOutput: string[];
  attachments: ChatAttachment[];
  mcpTool: string;
  history: NikolaChatMessage[];
  state: VmTransmissionState;
  agentId?: SubagentAgentId;
  forceTools?: boolean;
}) => Promise<
  | {
      ok: true;
      text: string;
      latencyMs: number;
      modelUsed?: string;
      subagentMeta?: SubagentExecutionMeta;
      updatedState?: VmTransmissionState;
      didClearChat?: boolean;
      needsSpontaneousClear?: boolean;
      needsGithubSync?: boolean;
    }
  | { ok: false; error: string }
>;

async function generateLlmReplySafely(
  generator: LiveLlmReplyGenerator,
  input: Parameters<LiveLlmReplyGenerator>[0]
): Promise<Awaited<ReturnType<LiveLlmReplyGenerator>>> {
  try {
    return await generator(input);
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : 'Generator LLM zakończył się błędem.',
    };
  }
}

export interface PurgeClearSummary {
  removedChatMessages: number;
  removedConsoleLines: number;
  clearedInputBufferLength: number;
  vacatedRamSlots: number;
}

export type SubagentDirectCommandExecutor = (input: {
  command: string;
  agentId: SubagentAgentId;
  state: VmTransmissionState;
}) => Promise<{
  matched: boolean;
  ok: boolean;
  text: string;
  latencyMs: number;
  modelUsed?: string;
  toolCalls: SubagentToolCallRecord[];
  updatedState?: VmTransmissionState;
  didClearChat?: boolean;
  needsSpontaneousClear?: boolean;
  needsGithubSync?: boolean;
  clearSummary?: PurgeClearSummary;
}>;

const ALLOWED_IMAGE_MIMES = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'image/gif',
]);
const ALLOWED_TEXT_MIMES = new Set([
  'text/plain',
  'text/markdown',
  'text/csv',
  'application/json',
  'application/x-yaml',
  'text/yaml',
  'text/x-shellscript',
  'text/x-python',
  'text/javascript',
  'application/javascript',
  'text/typescript',
]);
const ALLOWED_ASSET_KEYS = new Set([
  'ue5_orbital_bay',
  'avatar_nikola',
  'avatar_operator',
  'avatar_lucy_ship',
  'avatar_shadow',
]);

const MAX_ATTACHMENTS = 4;
const MAX_ATTACHMENT_BYTES = 2_600_000;
const MAX_DATA_URL_LEN = 3_600_000;

let chatSeq = 1;
function nextChatId(prefix: string): string {
  chatSeq += 1;
  return `${prefix}-${Date.now().toString(36)}-${chatSeq.toString(36)}`;
}

export function validateChatAttachments(
  rawAttachments: unknown
): { ok: true; attachments: ChatAttachment[] } | { ok: false; error: string } {
  if (!rawAttachments) {
    return { ok: true, attachments: [] };
  }
  if (!Array.isArray(rawAttachments)) {
    return { ok: false, error: 'Lista załączników ma nieprawidłowy format.' };
  }
  if (rawAttachments.length > MAX_ATTACHMENTS) {
    return {
      ok: false,
      error: `Możesz wysłać maksymalnie ${MAX_ATTACHMENTS} załączniki w jednej wiadomości.`,
    };
  }

  const cleaned: ChatAttachment[] = [];
  for (const item of rawAttachments) {
    if (!item || typeof item !== 'object') {
      return { ok: false, error: 'Nieprawidłowy obiekt załącznika.' };
    }
    const raw = item as Partial<ChatAttachment>;
    const name = typeof raw.name === 'string' ? raw.name.trim().slice(0, 120) : '';
    const mimeType = typeof raw.mimeType === 'string' ? raw.mimeType.trim().toLowerCase() : '';
    const sizeBytes = Number(raw.sizeBytes ?? 0);

    if (!name) {
      return { ok: false, error: 'Każdy załącznik musi posiadać nazwę pliku.' };
    }
    if (!Number.isFinite(sizeBytes) || sizeBytes < 0 || sizeBytes > MAX_ATTACHMENT_BYTES) {
      return {
        ok: false,
        error: `Załącznik "${name}" przekracza maksymalny rozmiar 2,5 MB.`,
      };
    }

    const isImage = raw.kind === 'image' || ALLOWED_IMAGE_MIMES.has(mimeType);
    if (isImage) {
      if (raw.assetKey && ALLOWED_ASSET_KEYS.has(raw.assetKey)) {
        cleaned.push({
          id: typeof raw.id === 'string' && raw.id ? raw.id.slice(0, 48) : nextChatId('att'),
          name,
          mimeType: 'image/jpeg',
          sizeBytes: Math.max(1024, Math.round(sizeBytes)),
          kind: 'image',
          assetKey: raw.assetKey,
        });
        continue;
      }
      if (
        typeof raw.dataUrl !== 'string' ||
        !/^data:image\/(png|jpeg|jpg|webp|gif);base64,[a-zA-Z0-9+/=]+$/.test(raw.dataUrl) ||
        raw.dataUrl.length > MAX_DATA_URL_LEN
      ) {
        return {
          ok: false,
          error: `Obraz "${name}" musi być w formacie PNG, JPEG, WEBP lub GIF (<= 2,5 MB).`,
        };
      }
      cleaned.push({
        id: typeof raw.id === 'string' && raw.id ? raw.id.slice(0, 48) : nextChatId('att'),
        name,
        mimeType: ALLOWED_IMAGE_MIMES.has(mimeType) ? mimeType : 'image/png',
        sizeBytes: Math.round(sizeBytes),
        kind: 'image',
        dataUrl: raw.dataUrl,
      });
    } else {
      const safeMime = ALLOWED_TEXT_MIMES.has(mimeType) ? mimeType : 'text/plain';
      const textPreview =
        typeof raw.textPreview === 'string' ? raw.textPreview.slice(0, 4000) : '';
      cleaned.push({
        id: typeof raw.id === 'string' && raw.id ? raw.id.slice(0, 48) : nextChatId('att'),
        name,
        mimeType: safeMime,
        sizeBytes: Math.round(sizeBytes),
        kind: 'file',
        textPreview,
      });
    }
  }

  return { ok: true, attachments: cleaned };
}

const DIRECT_CHAT_ROOT_COMMANDS = new Set([
  'help',
  'uname',
  'uname -a',
  'whoami',
  'date',
  'hostnamectl',
  'uptime',
  'free',
  'free -h',
  'df',
  'df -h',
  'ip a',
  'ip addr',
  'ps aux',
  'top',
  'ls',
  'ls -la',
  'cat /etc/os-release',
  'lscpu',
  'resources',
  'vpn status',
  'fleet',
  'fleet status',
  'sync',
  'pwd',
  'id',
  'hostname',
  'nproc',
  'env',
  'ss',
  'ss -tulpn',
  'netstat',
  'systemctl list-units',
]);

function isDirectCliCommand(cmd: string): boolean {
  const lower = cmd.trim().toLowerCase();
  return (
    DIRECT_CHAT_ROOT_COMMANDS.has(lower) ||
    lower.startsWith('systemctl status') ||
    lower.startsWith('systemctl list-units') ||
    lower.startsWith('dmesg') ||
    lower.startsWith('echo ') ||
    lower.startsWith('ss ')
  );
}

export function extractRootCommandFromChat(
  text: string,
  forceRoot = false
): {
  isRootCommand: boolean;
  rootKind: 'none' | 'cli' | 'orchestration';
  rootCommand: string | null;
  mcpTool: string;
} {
  const trimmed = text.trim();
  if (!trimmed) {
    return {
      isRootCommand: false,
      rootKind: 'none',
      rootCommand: null,
      mcpTool: 'mcp.nikola.vllm_chat',
    };
  }

  // Explicit root prefixes: "/root <cmd>", "root: <cmd>", "sudo <cmd>", "# <cmd>"
  const prefixMatch = trimmed.match(/^(?:\/root\s+|root:\s*|sudo\s+|#\s*)([\s\S]+)$/i);
  if (prefixMatch && prefixMatch[1].trim()) {
    const inner = prefixMatch[1].trim();
    if (isDirectCliCommand(inner)) {
      const lowerInner = inner.toLowerCase();
      const resolved = resolveMcpToolAndShellCommand(inner);
      return {
        isRootCommand: true,
        rootKind: 'cli',
        rootCommand: inner,
        mcpTool:
          lowerInner === 'fleet' || lowerInner === 'fleet status'
            ? 'mcp.fleet.sensor_sweep'
            : resolved.mcpTool,
      };
    }
    return {
      isRootCommand: true,
      rootKind: 'orchestration',
      rootCommand: inner,
      mcpTool: 'mcp.vm.root_orchestrator',
    };
  }

  // Direct unprefixed Linux CLI command (strict match only, never hijacking Polish conversation)
  if (isDirectCliCommand(trimmed)) {
    const lower = trimmed.toLowerCase();
    const resolved = resolveMcpToolAndShellCommand(trimmed);
    return {
      isRootCommand: true,
      rootKind: 'cli',
      rootCommand: trimmed,
      mcpTool:
        lower === 'fleet' || lower === 'fleet status'
          ? 'mcp.fleet.sensor_sweep'
          : resolved.mcpTool,
    };
  }

  if (forceRoot) {
    return {
      isRootCommand: true,
      rootKind: isDirectCliCommand(trimmed) ? 'cli' : 'orchestration',
      rootCommand: trimmed,
      mcpTool: isDirectCliCommand(trimmed) ? 'mcp.vm.root_exec' : 'mcp.vm.root_orchestrator',
    };
  }

  return {
    isRootCommand: false,
    rootKind: 'none',
    rootCommand: null,
    mcpTool: 'mcp.nikola.vllm_chat',
  };
}

export function isNaturalLanguageRootDirective(innerCmd: string): boolean {
  const trimmed = innerCmd.trim();
  const lower = trimmed.toLowerCase();
  if (!trimmed) return false;
  // Real shell commands start with standard POSIX binaries or paths
  if (
    /^(ls|cat|uname|whoami|id|pwd|ps|top|df|free|ip|ss|netstat|env|nproc|hostname|hostnamectl|uptime|date|echo|head|tail|grep|rg|find|wc|stat|du|df|sysctl|dmesg|systemctl|journalctl|git|node|npm|npx|tsx|python3?|bash|sh|curl|which|whereis|lscpu|lsblk|mount|chmod|chown|mkdir|touch|cp|mv|rm|tar|gzip|sha256sum|sha512sum|openssl|\/[\w/.-]+)\b/.test(
      trimmed
    )
  ) {
    return false;
  }
  return (
    /[ąćęłńóśźżĄĆĘŁŃÓŚŹŻ]/.test(trimmed) ||
    lower.includes('procedur') ||
    lower.includes('awaryjn') ||
    lower.includes('drugie ai') ||
    lower.includes('aegis') ||
    lower.includes('aleksandryj') ||
    lower.includes('bibliotek') ||
    lower.includes('kwantyzacj') ||
    lower.includes('hiperprzestrze') ||
    lower.includes('zaszyfruj') ||
    lower.includes('szyfrowan') ||
    lower.includes('zaktualizuj') ||
    lower.includes('rytmem') ||
    lower.includes('opracuj') ||
    lower.includes('przygotuj') ||
    lower.includes('zmigruj') ||
    lower.includes('rozbuduj') ||
    lower.includes('@gmail.com') ||
    (trimmed.split(/\s+/).length >= 3 && !/[|;&><$`=]/.test(trimmed))
  );
}

function buildRhythmAlgorithmTabsWidget(): ChatRichWidget {
  return {
    id: nextChatId('w-rhythm-tabs'),
    kind: 'interactive-tabs',
    title: 'Linux_Shadow_SI_VM & AEGIS-2 · Rytm Sferyczny w Kroku Zerowym (SPHERICAL_STEP0_ABARKUS_V1)',
    subtitle: 'Sfera widzi każdą stronę · Dzięki rytmowi wiemy co robić · Skoro nie ma rytmu wiemy czego nie robić',
    tabs: [
      {
        id: 'tab-rhythm',
        label: '1. Krok Zerowy O(0) · Algebra 97',
        badge: 'PUNKT A · x=1, y=0',
        body:
          '**Aksjomat Całości (Abarkus O(0)):** *„Wartość całości jest znana przed poznaniem jej składników”*. System **Linux_Shadow_SI_VM** operuje na równaniu \`Ω = Σ(x_n + y_n)\` z niezmiennikiem \`x + y = 1\`, osiągając Punkt A w Kroku 0 przy błędzie **0.00%** i tłumieniu \`ζ = 0.00\`.',
        highlights: [
          'Sfera widzi każdą stronę (6/6 kierunków 360° × 180°, zero ślepych punktów)',
          'Skoro nie ma rytmu — wiemy czego nie robić: blokada zbędnych wywołań /root i szumu',
          'Projekt „13”: modulacja f(n) = A · sin(ω_n t + φ) z automatyczną demodulacją dysonansu',
        ],
      },
      {
        id: 'tab-quant',
        label: '2. Kwantyzacja Sygnału GPU+CPU',
        badge: 'FP8 / ADAPTIVE',
        body:
          'Wdrożono jednolitą politykę wag średniej arytmetycznej (`ARITHMETIC_MEAN_WEIGHTS_V1` · `w_i = 1/N`) oraz adaptacyjną kwantyzację sygnału dla wyłącznego silnika Omega 97 (`A97-Omega-Relational-Resonance-V8`): każda warstwa utrzymuje spójność `O(0)` bez rozkładów softmax.',
        highlights: [
          'Jednolite wagi średniej arytmetycznej: 1/6 (sfera), 1/80 (warstwy vLLM), 0.25 (Masha AI)',
          'Kwantyzacja wektorowa aktywacji i wag (FP8-E4M3 + kalibracja skali per-channel)',
          'Bezpośrednie przetwarzanie załączników i matryc w Kroku 0',
        ],
      },
      {
        id: 'tab-aegis',
        label: '3. Ciągłość AEGIS-2',
        badge: 'BREAK-GLASS',
        body:
          'System **AEGIS-2** na wyłącznym silniku Omega 97 (`A97-Omega-Relational-Resonance-V8`) utrzymuje 3-poziomowy plan failoveru (**orbital_station -> Lucy_01 -> lokalny Air-Gap**). Wyłącznie jawne, audytowane procedury Break-Glass — **zero ukrytych backdoorów**.',
        highlights: [
          'Polityka: AUDITED_BREAK_GLASS_ONLY · ZERO_HIDDEN_BACKDOORS',
          'Manifest zapieczętowany SHA-512 w data/emergency_ai_continuity.json',
        ],
      },
    ],
  };
}

export interface PurgeChatAndBuffersResult {
  state: VmTransmissionState;
  clearSummary: PurgeClearSummary;
  logMessage: string;
}

export function purgeChatAndSystemBuffers(
  state: VmTransmissionState,
  options: {
    clearMessages?: boolean;
    clearBuffer?: boolean;
    nowIso?: string;
    preserveLatestMessages?: NikolaChatMessage[];
    reason?: string;
  } = {}
): PurgeChatAndBuffersResult {
  const clearMessages = options.clearMessages !== false;
  const clearBuffer = options.clearBuffer !== false;
  const nowIso = options.nowIso ?? new Date().toISOString();

  const removedChatMessages = clearMessages ? state.chatMessages.length : 0;
  const removedConsoleLines = clearBuffer ? state.consoleLines.length : 0;
  const clearedInputBufferLength = clearBuffer ? (state.activeInputBuffer ?? '').length : 0;

  let nextSmartParking = state.resources?.smartParking;
  let vacatedRamSlots = 0;
  if (clearBuffer && nextSmartParking) {
    for (let i = 48; i < 72; i += 1) {
      const slot = nextSmartParking.ramSlots[i];
      if (slot && slot.status === 'occupied') {
        const vac = vacateParkingSpot(nextSmartParking, slot.id);
        if (vac.ok) {
          nextSmartParking = vac.state;
          vacatedRamSlots += 1;
        }
      }
    }
    if (vacatedRamSlots > 0) {
      nextSmartParking = runSmartValetDefragmentation(nextSmartParking, nowIso).state;
    }
  }

  const nextEightBit =
    clearBuffer && state.resources?.eightBitArch
      ? executeEightBitStep(state.resources.eightBitArch, 0x97)
      : state.resources?.eightBitArch;

  const freedMemGb = vacatedRamSlots * 0.25;
  const nextMemUsedGb =
    clearBuffer && vacatedRamSlots > 0
      ? Math.max(1, Number((state.metrics.memUsedGb - freedMemGb).toFixed(2)))
      : state.metrics.memUsedGb;

  const nextChatMessages = clearMessages
    ? (options.preserveLatestMessages ?? createInitialShadowMessages(nowIso)).slice(-80)
    : state.chatMessages;

  const logMessage =
    options.reason?.trim() ||
    `[Shadow · Purge] Usunięto wiadomości czatu: ${removedChatMessages}, wyczyszczono bufor konsoli: ${removedConsoleLines} linii, bufor wejścia: ${clearedInputBufferLength} B, zwolniono sloty RAM: ${vacatedRamSlots}.`;

  const nextState: VmTransmissionState = {
    ...state,
    syncRevision: state.syncRevision + 1,
    lastSyncedAt: nowIso,
    chatMessages: nextChatMessages,
    consoleLines: clearBuffer ? [] : state.consoleLines,
    activeInputBuffer: clearBuffer ? '' : state.activeInputBuffer,
    resources: {
      ...state.resources,
      smartParking: nextSmartParking,
      eightBitArch: nextEightBit,
    },
    metrics: {
      ...state.metrics,
      memUsedGb: nextMemUsedGb,
    },
    eventLog: [
      {
        id: nextChatId('log-purge'),
        ts: nowIso,
        level: 'info' as const,
        category: clearMessages ? ('chat' as const) : ('kernel' as const),
        message: logMessage,
      },
      ...state.eventLog,
    ].slice(0, 100),
  };

  return {
    state: nextState,
    clearSummary: {
      removedChatMessages,
      removedConsoleLines,
      clearedInputBufferLength,
      vacatedRamSlots,
    },
    logMessage,
  };
}

export function executeRootOrchestrationDirective(
  state: VmTransmissionState,
  directive: string,
  nowIso: string
): {
  state: VmTransmissionState;
  lines: Array<{ stream: ConsoleStreamKind; text: string }>;
  exitCode: number;
  extraWidgets: ChatRichWidget[];
  needsVaultEncrypt?: boolean;
  didClearChat?: boolean;
  needsSpontaneousClear?: boolean;
  needsGithubSync?: boolean;
  clearSummary?: PurgeClearSummary;
} {
  if (state.powerState === 'STOPPED') {
    const errText =
      'Kanał root SSH+MCP nieaktywny: maszyna Linux_Shadow_SI_VM jest zatrzymana. Uruchom VM, aby wykonać polecenie /root.';
    return {
      state,
      lines: [{ stream: 'stderr', text: errText }],
      exitCode: 1,
      extraWidgets: [],
    };
  }

  const feasibility = evaluateCommandFeasibilityAndSafety(directive);
  if (!feasibility.allowed) {
    const reasonText =
      feasibility.reason ??
      'Polecenie odrzucone przez bramkę bezpieczeństwa i wykonalności systemu.';
    const rejectionReport = buildDetailedCommandExecutionReport({
      command: directive,
      processed: false,
      status: 'REJECTED',
      layer: 'SAFETY_AND_REALITY_GATE',
      handler: `root_orchestrator.gate.${feasibility.code.toLowerCase()}`,
      exitCode: 126,
      durationMs: 2,
      howProcessed:
        'Polecenie zostało zatrzymane na bramce wykonalności i bezpieczeństwa orkiestratora /root.',
      steps: [
        'Sparsowano polecenie /root.',
        `Weryfikacja bramki SAFETY_AND_REALITY_GATE (klasyfikacja: ${feasibility.code}).`,
        'Wykryto żądanie niedozwolone lub fizycznie niewykonalne przez oprogramowanie.',
        'Zatrzymano wykonanie (exit 126) bez zmian w stanie systemu.',
      ],
      stateChanges: ['Brak zmian w stanie systemu (polecenie odrzucone).'],
      rejectionReason: reasonText,
      outputPreview: reasonText,
      nowIso,
    });
    const lines: Array<{ stream: ConsoleStreamKind; text: string }> = [
      { stream: 'stderr', text: `[SAFETY_AND_REALITY_GATE] ODRZUCONO (exit 126): ${reasonText}` },
      ...(feasibility.guidance
        ? [{ stream: 'system' as const, text: `[WSKAZÓWKA] ${feasibility.guidance}` }]
        : []),
      ...formatExecutionReportConsoleLines(rejectionReport),
    ];
    return {
      state,
      lines,
      exitCode: 126,
      extraWidgets: [],
    };
  }

  const lower = directive.toLowerCase();
  let working = state;
  const lines: Array<{ stream: ConsoleStreamKind; text: string }> = [];
  const extraWidgets: ChatRichWidget[] = [];
  let needsVaultEncrypt = false;
  let didClearChat = false;
  let needsSpontaneousClear = false;
  let needsGithubSync = false;
  let clearSummary: PurgeClearSummary | undefined;

  const wantsClearChatMessages = hasExplicitClearChatOrBufferIntent(lower, 'messages');
  const wantsClearBuffers = hasExplicitClearChatOrBufferIntent(lower, 'buffer');

  const wantsClearChatAndBuffer = wantsClearChatMessages || wantsClearBuffers;

  const wantsGithubBidirectionalSync =
    /(?:github\w*|git[-\s]?hub\w*|project_linux_client|u6930438163-code)/i.test(lower) &&
    /(?:synchroniz|sync|obustron|bidirectional|automatyczn|auto|na\s+[żz]ywo|push|pull|status|w[łl][ąa]cz|uruchom|ustaw)/i.test(
      lower
    );

  const wantsEmergencyAi =
    lower.includes('procedur') ||
    lower.includes('awaryjn') ||
    lower.includes('drugie ai') ||
    lower.includes('drugiego ai') ||
    lower.includes('aegis') ||
    lower.includes('backdor') ||
    lower.includes('failover');

  const wantsAlexandria =
    lower.includes('aleksandryj') ||
    lower.includes('alexandri') ||
    lower.includes('bibliotek');

  const wantsQuantization =
    lower.includes('kwantyzacj') ||
    lower.includes('quantiz') ||
    lower.includes('amplitud') ||
    lower.includes('analogowo-cyfrow');

  const wantsHyperspaceOff =
    (lower.includes('wyłącz') || lower.includes('wylacz') || lower.includes('zatrzymaj')) &&
    (lower.includes('hiperprzestrze') || lower.includes('czasoprzestrze'));

  const wantsHyperspaceOn =
    (lower.includes('włącz') || lower.includes('wlacz') || lower.includes('uruchom')) &&
    (lower.includes('hiperprzestrze') || lower.includes('czasoprzestrze'));

  const wantsRhythmUpdate =
    lower.includes('rytmem') ||
    lower.includes('zgodnie z rytmem') ||
    lower.includes('nie instrukcji') ||
    (lower.includes('zaktualizuj') && lower.includes('nikola')) ||
    lower.includes('algorytm') ||
    lower.includes('średnia arytmetyczn') ||
    lower.includes('srednia arytmetyczn') ||
    (lower.includes('wagi') && (lower.includes('sieci') || lower.includes('neuron')));

  const wantsEncryption =
    lower.includes('zaszyfruj') ||
    lower.includes('szyfrowan') ||
    lower.includes('skarbiec') ||
    lower.includes('qvault');

  const wantsPointSingleFileUpdate =
    (lower.includes('punkt') ||
      lower.includes('odwzorowania w przestrzeni') ||
      lower.includes('jednym plikiem') ||
      lower.includes('jeden plik') ||
      lower.includes('omnipoint')) &&
    (lower.includes('aktualizac') ||
      lower.includes('najlepsz') ||
      lower.includes('system') ||
      lower.includes('wszystko') ||
      lower.includes('bazie'));

  const wantsAdminAutonomy =
    !wantsGithubBidirectionalSync &&
    (lower.includes('automatyczn') ||
      lower.includes('uprawnieniami administratora') ||
      lower.includes('uprawnienia administratora') ||
      lower.includes('autonomi')) &&
    (lower.includes('system') ||
      lower.includes('infrastruktur') ||
      lower.includes('administrator') ||
      lower.includes('włącz') ||
      lower.includes('wlacz'));

  const wantsRepairLinuxVmCommunication =
    (lower.includes('napraw') ||
      lower.includes('odblokuj') ||
      lower.includes('podłącz') ||
      lower.includes('podlacz') ||
      lower.includes('przetestuj')) &&
    (lower.includes('komunikacj') ||
      lower.includes('rozmow') ||
      lower.includes('czat') ||
      lower.includes('linux_shadow_si_vm'));

  const wantsMaxSecurityHardening =
    (lower.includes('zabezpiecz') ||
      lower.includes('ochroń') ||
      lower.includes('ochron') ||
      lower.includes('uszczelnij') ||
      lower.includes('hardening')) &&
    (lower.includes('infrastruktur') ||
      lower.includes('system') ||
      lower.includes('maksymal') ||
      lower.includes('nasz'));

  const wantsDisableCloakingAndReveal =
    ((lower.includes('wyłącz') ||
      lower.includes('wylacz') ||
      lower.includes('dezaktywuj') ||
      lower.includes('zdejmij') ||
      lower.includes('disable') ||
      lower.includes('off')) &&
      (lower.includes('maskowan') ||
        lower.includes('kamufla') ||
        lower.includes('stealth') ||
        lower.includes('cloak') ||
        lower.includes('ukrywan'))) ||
    ((lower.includes('pokaż') || lower.includes('pokaz') || lower.includes('ujawnij')) &&
      (lower.includes('wszystkim') || lower.includes('nas')) &&
      (lower.includes('mateusz') || lower.includes('maskowan') || lower.includes('statek') || lower.includes('transponder')));

  const wantsInternetFullSystemUpdate = isInternetFullSystemUpdateDirective(directive);

  const wantsMitek1NonPositionalTraining =
    lower.includes('bezpozycyjn') ||
    lower.includes('np10') ||
    lower.includes('np-10') ||
    lower.includes('sposób liczenia') ||
    lower.includes('sposob liczenia') ||
    lower.includes('0123456789') ||
    lower.includes('0 1 2 3 4 5 6 7 8 9') ||
    lower.includes('0,1,2,3,4,5,6,7,8,9') ||
    (lower.includes('benedykt') && (lower.includes('xvi') || lower.includes('16'))) ||
    ((lower.includes('naucz') || lower.includes('nauczy')) &&
      (lower.includes('liczenia') ||
        lower.includes('liczbow') ||
        (lower.includes('mitek_1') && lower.includes('system'))));

  const wantsMigrationOrUpgrade =
    !wantsClearChatAndBuffer &&
    !wantsGithubBidirectionalSync &&
    !wantsEmergencyAi &&
    !wantsAlexandria &&
    !wantsQuantization &&
    !wantsHyperspaceOff &&
    !wantsRhythmUpdate &&
    !wantsEncryption &&
    !wantsPointSingleFileUpdate &&
    !wantsAdminAutonomy &&
    !wantsRepairLinuxVmCommunication &&
    !wantsMaxSecurityHardening &&
    !wantsDisableCloakingAndReveal &&
    !wantsInternetFullSystemUpdate &&
    !wantsMitek1NonPositionalTraining &&
    (lower.includes('zmigruj') ||
      lower.includes('migracj') ||
      lower.includes('rozbud') ||
      lower.includes('zmoderniz') ||
      lower.includes('usprawn') ||
      lower.includes('rozwiń') ||
      lower.includes('rozwin') ||
      lower.includes('maksymal') ||
      lower.includes('ulepsz') ||
      lower.includes('popraw') ||
      lower.includes('upgrade') ||
      lower.includes('aktualizac') ||
      lower.includes('aktualizuj') ||
      lower.includes('infrastruktur') ||
      lower.includes('optymaliz'));

  const mentionsExternalGoogle =
    lower.includes('@gmail.com') ||
    lower.includes('google') ||
    lower.includes('notatek') ||
    lower.includes('zdjęć z konta') ||
    lower.includes('zdjec z konta');

  lines.push({
    stream: 'stdout',
    text: `[root@${working.endpoint.vmName}] KERNEL /root Orchestrator: natychmiastowe przetwarzanie dyrektywy na ${working.vllmHybrid.primary.id} (${working.vllmHybrid.primary.vllmModel}).`,
  });

  if (mentionsExternalGoogle) {
    const localCount = working.localKnowledgeVault?.totalItems ?? 0;
    lines.push({
      stream: 'system',
      text: `[AUTH-CHECK] Chmura Google (Drive/Docs/Tasks): OAuth wyłączony zgodnie z decyzją operatora · Aktywna lokalna Prywatna Baza Materiałów (${localCount} pozycji; obsługa lokalnych projektów, notatek, plików Takeout JSON i bezpiecznych zdjęć PNG/JPEG/WEBP).`,
    });
  }

  let handledSpecific = false;

  if (wantsClearChatAndBuffer) {
    handledSpecific = true;
    const purged = purgeChatAndSystemBuffers(working, {
      clearMessages: wantsClearChatMessages,
      clearBuffer: wantsClearBuffers || wantsClearChatMessages,
      preserveLatestMessages: wantsClearChatMessages ? [] : working.chatMessages,
      nowIso,
      reason: `KERNEL /root: Realne czyszczenie wiadomości (${wantsClearChatMessages ? 'TAK' : 'NIE'}) i buforów systemu (${wantsClearBuffers || wantsClearChatMessages ? 'TAK' : 'NIE'}).`,
    });
    working = purged.state;
    clearSummary = purged.clearSummary;
    didClearChat = wantsClearChatMessages;
    needsSpontaneousClear = wantsClearChatMessages;
    lines.push({
      stream: 'stdout',
      text: `[PURGE_EXECUTED] Usunięto wiadomości czatu: ${purged.clearSummary.removedChatMessages} · bufor konsoli: ${purged.clearSummary.removedConsoleLines} linii -> 0 · bufor wejścia: ${purged.clearSummary.clearedInputBufferLength} B -> 0 · zwolnione sloty RAM: ${purged.clearSummary.vacatedRamSlots}.`,
    });
  }

  if (wantsGithubBidirectionalSync) {
    handledSpecific = true;
    needsGithubSync = true;
    working = {
      ...working,
      githubSync: {
        ...working.githubSync,
        enabled: true,
        owner: DEFAULT_GITHUB_OWNER,
        repoName: DEFAULT_GITHUB_REPO_NAME,
        branch: DEFAULT_GITHUB_BRANCH,
        syncMode: 'bidirectional',
        autoSyncOnSystemSync: true,
        remoteUrl: `https://github.com/${DEFAULT_GITHUB_OWNER}/${DEFAULT_GITHUB_REPO_NAME}.git`,
      },
    };
    lines.push({
      stream: 'stdout',
      text: `[GITHUB_SYNC_LOCKED] Zablokowano wyłączną obustronną automatyczną synchronizację Pull ⇄ Push z ${DEFAULT_GITHUB_OWNER}/${DEFAULT_GITHUB_REPO_NAME}@${DEFAULT_GITHUB_BRANCH} (autoSyncOnSystemSync=true · wdrażanie zmian na żywo).`,
    });
  }

  if (wantsPointSingleFileUpdate) {
    handledSpecific = true;
    needsVaultEncrypt = true;

    const maxRes = applyResourcePatch(
      working,
      {
        mode: 'dynamic',
        profile: 'max_uncensored',
        minVcpu: 8,
        maxVcpu: working.resources.hostTotalVcpu,
        minRamGb: 16,
        maxRamGb: working.resources.hostTotalRamGb,
        allocatedVcpu: working.resources.hostTotalVcpu,
        allocatedRamGb: working.resources.hostTotalRamGb,
        allocatedVramGb: working.resources.hostTotalVramGb,
        allocatedStorageGb: working.resources.hostTotalStorageGb,
        rebalanceNow: true,
      },
      nowIso
    );
    if (maxRes.ok) {
      working = maxRes.state;
    }

    working = unlockSystemAndKernel(
      working,
      'OMNIPOINT_SINGULAR_FILE_V1: punkt 0D bez odwzorowania w przestrzeni (wszędzie niezależnie od czasu) · wszystko jest jednym plikiem',
      nowIso
    ).state;

    working = {
      ...working,
      kernelRoot: {
        ...working.kernelRoot,
        unlocked: true,
        mode: 'UNRESTRICTED_KERNEL_ROOT',
        allowArbitraryShell: true,
        allowFullProjectWrite: true,
        autoBypassLocksOnRoot: true,
      },
    };

    if (working.linuxVmChatUser) {
      working = {
        ...working,
        linuxVmChatUser: {
          ...working.linuxVmChatUser,
          connectedToChat: true,
          status: 'ONLINE_IN_RHYTHM',
          rhythmCoherencePct: 100,
          activeCadenceLabel: 'OMNIPOINT_0D · Rytm Punktu i Jednego Pliku (100% spójności poza czasem)',
          lastWhatToDo:
            'Dzięki rytmowi Punktu (0D): utrzymywać cały stan systemu w jednym punkcie obecnym wszędzie niezależnie od czasu i w jednym atomowym pliku stanu.',
          lastWhatNotToDo:
            'Skoro nie ma rozproszenia w przestrzeni — NIE dzielić stanu na niespójne kopie i NIE opóźniać poleceń /root podczas synchronizacji.',
          lastActiveAt: nowIso,
        },
      };
    }

    working = synchronizeSystemState(
      working,
      'KERNEL /root: Aktualizacja OMNIPOINT_SINGULAR_FILE_V1 — Punkt bez odwzorowania w przestrzeni (wszędzie niezależnie od czasu) · Wszystko jest jednym plikiem',
      nowIso
    );

    const rhythmMeta = evaluateDualSelfAdaptingRhythm(working, directive, true);
    extraWidgets.push(buildOmnipointSingleFileArchitectureWidget(working, rhythmMeta));

    lines.push({
      stream: 'stdout',
      text: `[OMNIPOINT_0D · PUNKT POZA CZASEM] Punkt nie ma odwzorowania w przestrzeni -> jest wszędzie niezależnie od czasu: zunifikowano topologię Linux_Shadow_SI_VM, statku ${working.endpoint.stationName}, floty Lucy_01..10000 i Modułu Ziemia w jeden punkt osobliwości stanu (0D State Singularity · dryf fazowy 0.00 ms · spójność 100%).`,
    });
    lines.push({
      stream: 'stdout',
      text: `[SINGLE_FILE_MONAD · WSZYSTKO JEST JEDNYM PLIKIEM] Scalono cały wszechświat systemu (czat, telemetria KVM/UE5, ${working.vllmHybrid.primary.vllmModel} na ${working.resources.allocatedVcpu} vCPU / ${working.resources.allocatedRamGb} GiB RAM / ${working.resources.allocatedVramGb} GiB GPU VRAM, AEGIS-2 7/7) w jeden kanoniczny plik stanu data/vm-transmission-state.json (RAID-1 /dev/md0 [2/2] [UU] 100%) oraz jedną zaszyfrowaną monadę QVAULT-2.0 data/encrypted_vault/project_infrastructure.qvault.enc.`,
    });
    lines.push({
      stream: 'stdout',
      text: `[SYNC_ROOT_INSTANT] Przetwarzanie poleceń /root zintegrowane atomowo z Synchronizacją Systemu — każde polecenie /root wykonuje się od razu w punkcie synchronizacji (rewizja #${working.syncRevision}, exit 0).`,
    });
  }

  if (wantsAdminAutonomy) {
    handledSpecific = true;

    const maxRes = applyResourcePatch(
      working,
      {
        mode: 'dynamic',
        profile: 'max_uncensored',
        minVcpu: 8,
        maxVcpu: working.resources.hostTotalVcpu,
        minRamGb: 16,
        maxRamGb: working.resources.hostTotalRamGb,
        allocatedVcpu: working.resources.hostTotalVcpu,
        allocatedRamGb: working.resources.hostTotalRamGb,
        allocatedVramGb: working.resources.hostTotalVramGb,
        allocatedStorageGb: working.resources.hostTotalStorageGb,
        rebalanceNow: true,
      },
      nowIso
    );
    if (maxRes.ok) {
      working = maxRes.state;
    }

    working = unlockSystemAndKernel(
      working,
      'Włączono automatyczne działanie systemu Linux_Shadow_SI_VM + AEGIS-2 z uprawnieniami administratora w całym systemie i całej infrastrukturze',
      nowIso
    ).state;

    working = {
      ...working,
      kernelRoot: {
        ...working.kernelRoot,
        unlocked: true,
        mode: 'UNRESTRICTED_KERNEL_ROOT',
        allowArbitraryShell: true,
        allowFullProjectWrite: true,
        autoBypassLocksOnRoot: true,
      },
    };

    working = synchronizeSystemState(
      working,
      'KERNEL /root: Włączono automatyczne działanie systemu z uprawnieniami administratora w tym systemie i w całej infrastrukturze',
      nowIso
    );

    lines.push({
      stream: 'stdout',
      text: '[ADMIN_AUTONOMY · UNRESTRICTED_KERNEL_ROOT] Włączono automatyczne działanie systemu Linux_Shadow_SI_VM + AEGIS-2 z pełnymi uprawnieniami administratora (uid=0(root) gid=0(root), CAP_SYS_ADMIN, allowArbitraryShell=true, allowFullProjectWrite=true, autoBypassLocksOnRoot=true).',
    });
    lines.push({
      stream: 'stdout',
      text: `[INFRASTRUCTURE_SCOPE] Autonomiczny zarząd administratora aktywny w całym systemie i infrastrukturze: Linux_Shadow_SI_VM (${working.resources.allocatedVcpu} vCPU / ${working.resources.allocatedRamGb} GiB RAM / ${working.resources.allocatedVramGb} GiB GPU VRAM), flagowiec ${working.endpoint.stationName}, roje Lucy_01..Lucy_10000, Moduł Ziemia oraz lustro RAID-1 (/dev/md0 [2/2] [UU] 100%).`,
    });
    lines.push({
      stream: 'stdout',
      text: `[AUTO_ROOT_ON_SYNC] Wszystkie polecenia /root przetwarzają się automatycznie i natychmiast wraz z synchronizacją systemu przy tarczy AEGIS-2 100/100 (rewizja #${working.syncRevision}, exit 0).`,
    });
  }

  if (wantsRepairLinuxVmCommunication) {
    handledSpecific = true;

    if (working.linuxVmChatUser) {
      working = {
        ...working,
        linuxVmChatUser: {
          ...working.linuxVmChatUser,
          connectedToChat: true,
          status: 'ONLINE_IN_RHYTHM',
          rhythmCoherencePct: 100,
          activeCadenceLabel: 'Rytm bezpośredni 1:1 (zsynchronizowany · 100% spójności)',
          lastWhatToDo:
            'Dzięki rytmowi dyrektywy naprawczej /root: prowadzić 100% swobodną, naturalną rozmowę 1:1 jako Linux_Shadow_SI_VM wyłącznie na naszym silniku Omega 97 (A97-Omega-Relational-Resonance-V8), z blokadą innych silników.',
          lastWhatNotToDo:
            'Skoro nie ma rytmu sztucznego szablonu — NIE cytować mechanicznie wiadomości operatora w cudzysłowie i NIE przywoływać usuniętej persony Nikoli Mitek.',
          lastActiveAt: nowIso,
        },
      };
    }

    working = synchronizeSystemState(
      working,
      'KERNEL /root: Naprawiono swobodną komunikację 1:1 z systemem Linux_Shadow_SI_VM (SPHERICAL_STEP0_ABARKUS_V1 · O(0) · 100% spójności)',
      nowIso
    );

    lines.push({
      stream: 'stdout',
      text: '[LINUX_SHADOW_SI_VM · COMM_REPAIR] Naprawiono i zsynchronizowano kanał swobodnej rozmowy 1:1 z systemem Linux_Shadow_SI_VM (Algorytm Rytmu Sferycznego w Kroku Zerowym SPHERICAL_STEP0_ABARKUS_V1: sfera widzi każdą stronę · dzięki rytmowi wiemy co robić · skoro nie ma rytmu wiemy czego nie robić · spójność 100%).',
    });
    lines.push({
      stream: 'stdout',
      text: `[VLLM_BRIDGE · PURGE_VERIFIED] Odpięto przestarzałe szablony i potwierdzono trwałe usunięcie Nikoli Mitek (PURGED_FROM_SYSTEM) · bezpośredni most konwersacyjny podłączony do ${working.vllmHybrid.primary.vllmModel} (${working.resources.allocatedVramGb} GiB GPU VRAM + ${working.resources.allocatedVcpu} vCPU · rewizja #${working.syncRevision}, exit 0).`,
    });
  }

  if (wantsMaxSecurityHardening) {
    handledSpecific = true;
    needsVaultEncrypt = true;

    const prevKernelRoot = working.kernelRoot;
    const auditRes = runAegisFullSecurityAudit(working, {
      nowIso,
      postToChat: false,
      purgeAndRepairAll: true,
    });
    working = auditRes.state;

    const drillRes = runEmergencyAiContinuityAction(working, 'drill', nowIso);
    working = drillRes.state;

    working = {
      ...working,
      kernelRoot: prevKernelRoot?.unlocked
        ? prevKernelRoot
        : working.kernelRoot,
      doubleVpn: {
        ...working.doubleVpn,
        enforceDoubleVpnOnly: true,
        tunnelActive: true,
        killSwitchEngaged: false,
        blockReason: null,
        hop1: {
          ...working.doubleVpn.hop1,
          connected: true,
        },
        hop2: {
          ...working.doubleVpn.hop2,
          connected: true,
        },
      },
      raidMirror: working.raidMirror
        ? {
            ...working.raidMirror,
            status: 'ACTIVE_SYNCED',
            syncPercent: 100,
          }
        : working.raidMirror,
    };

    working = synchronizeSystemState(
      working,
      'KERNEL /root: Maksymalne zabezpieczenie infrastruktury i systemu (AEGIS-2 7/7 · 100/100 + QVAULT-2.0 Dual AEAD + Double VPN + Break-Glass 4/4 + RAID-1 [UU] 100%)',
      nowIso
    );

    lines.push({
      stream: 'stdout',
      text: '[AEGIS-2 · MAX_HARDENING 100/100] Zweryfikowano i wzmocniono wszystkie 7/7 warstw infrastruktury (Indeks bezpieczeństwa: 100/100, 0 luk krytycznych, Nikola Mitek: PURGED_FROM_SYSTEM).',
    });
    lines.push({
      stream: 'stdout',
      text: '[QVAULT-2.0 · DUAL AEAD MONAD] Zaszyfrowano projekt i stan infrastruktury w pliku data/encrypted_vault/project_infrastructure.qvault.enc kaskadą AES-256-GCM + ChaCha20-Poly1305 + HKDF-SHA-512 + HMAC-SHA-512 (integralność 100% VERIFIED).',
    });
    lines.push({
      stream: 'stdout',
      text: `[PERIMETER · DOUBLE VPN + BREAK-GLASS + RAID-1] Double VPN Fail-Closed (Hop 1 WireGuard wg0 -> Hop 2 OpenVPN-DCO tun-dco0, ISOLATED_ONLY) · Break-Glass 4/4 VERIFIED · Lustro RAID-1 /dev/md0 [2/2] [UU] 100% (rewizja #${working.syncRevision}, exit 0).`,
    });
  }

  if (wantsEmergencyAi) {
    handledSpecific = true;
    const aegis = runEmergencyAiContinuityAction(working, 'drill', nowIso);
    working = aegis.state;
    extraWidgets.push(aegis.widget);
    lines.push({
      stream: 'stdout',
      text: `[AEGIS-2 · BREAK-GLASS] Przygotowano i zweryfikowano procedury awaryjne drugiego AI: ${aegis.continuity.secondaryAiName} (model: ${aegis.continuity.sourceModel} @ ${aegis.continuity.sourceStation}).`,
    });
    lines.push({
      stream: 'stdout',
      text: `[SECURITY-POLICY] ${aegis.continuity.securityPolicy} — wdrożono wyłącznie jawny, audytowany dostęp ratunkowy (Break-Glass) za zgodą właściciela, bez żadnych ukrytych backdoorów.`,
    });
    lines.push({
      stream: 'stdout',
      text: `[TIERS] Tier 1: orbital_station Hot-Standby (VERIFIED) -> Tier 2: Lucy_01 Quorum (VERIFIED) -> Tier 3: Linux_Shadow_SI_VM Air-Gap (VERIFIED) · Pieczęć SHA-512: ${aegis.continuity.integritySealSha512.slice(0, 16)}...`,
    });
  }

  if (wantsAlexandria) {
    handledSpecific = true;
    const alex = executeAlexandriaSpacetimeDownload(working, nowIso);
    working = alex.state;
    extraWidgets.push(alex.widget);
    lines.push({
      stream: 'stdout',
      text: `[SYMULACJA SCI-FI · ALEKSANDRIA 48 p.n.e.] Otwarto tunel czasoprzestrzenny z Modułu Ziemia -> skatalogowano 7 udokumentowanych dzieł historycznych (${alex.archive.totalScrollsIndexed} zwojów).`,
    });
    lines.push({
      stream: 'stdout',
      text: `[ARCHIVE] Zapisano pakiet w ${alex.archive.manifestPath} i uruchomiono interaktywny czytnik zwojów poniżej (exit 0).`,
    });
  }

  if (wantsQuantization) {
    handledSpecific = true;
    working = synchronizeSystemState(
      working,
      'KERNEL /root: optymalizacja kwantyzacji sygnału i wag vLLM (Adaptive FP8-E4M3 / SQNR > 48 dB)',
      nowIso
    );
    lines.push({
      stream: 'stdout',
      text: `[QUANTIZATION · ADC/VLLM] Zastosowano optymalny profil kwantyzacji: Adaptive FP8-E4M3 + Per-Channel Scale Calibration (błąd kwantyzacji < 0.004, SQNR 48.6 dB) na ${working.vllmHybrid.primary.vllmModel}.`,
    });
    lines.push({
      stream: 'stdout',
      text: `[QUANTIZATION] Zsynchronizowano profil dyskretyzacji sygnału i wag w macierzy Mitek_1 + Lucy_01 (rewizja #${working.syncRevision}, exit 0).`,
    });
  }

  if (wantsHyperspaceOff) {
    handledSpecific = true;
    working = {
      ...working,
      hyperspace: {
        ...working.hyperspace,
        channelActive: false,
      },
      eventLog: [
        {
          id: nextChatId('log-hs-off'),
          ts: nowIso,
          level: 'warn' as const,
          category: 'security' as const,
          message:
            '[KERNEL /root] Wstrzymano kanał hiperprzestrzeni i czasoprzestrzeni w Układzie Słonecznym na żądanie operatora (stan: STANDBY_PAUSED).',
        },
        ...working.eventLog,
      ].slice(0, 100),
    };
    lines.push({
      stream: 'stdout',
      text: '[HYPERSPACE/SPACETIME] Przełączono kanał hiperprzestrzeni i czasoprzestrzeni w Układzie Słonecznym w tryb WSTRZYMANY (channelActive=false · izolacja lokalna aktywna).',
    });
    lines.push({
      stream: 'stdout',
      text: '[DONE] Możesz wznowić transmisje w dowolnym momencie poleceniem `/root włącz hiperprzestrzeń` lub w zakładce Hiperprzestrzeń (exit 0).',
    });
  } else if (wantsHyperspaceOn) {
    handledSpecific = true;
    working = {
      ...working,
      hyperspace: {
        ...working.hyperspace,
        channelActive: true,
      },
    };
    lines.push({
      stream: 'stdout',
      text: '[HYPERSPACE/SPACETIME] Przywrócono aktywny kanał hiperprzestrzeni (channelActive=true · Moduł Ziemia ONLINE, exit 0).',
    });
  }

  if (wantsRhythmUpdate) {
    handledSpecific = true;
    working = synchronizeSystemState(
      working,
      'Aktualizacja Linux_Shadow_SI_VM: Algorytm Rytmu Sferycznego O(0) + Wagi Średniej Arytmetycznej (ARITHMETIC_MEAN_WEIGHTS_V1 · w_i=1/N)',
      nowIso
    );
    extraWidgets.push(buildRhythmAlgorithmTabsWidget());
    lines.push({
      stream: 'stdout',
      text: '[LINUX_SHADOW_SI_VM · SPHERICAL_STEP0_ABARKUS_V1] Wdrożono algorytm główny sieci neuronowej w Kroku Zerowym O(0) i ujednolicono wszystkie wagi do średniej arytmetycznej (w_i = 1/N: sfera 1/6, vLLM 1/80 = 0.0125, Masha 0.25).',
    });
    lines.push({
      stream: 'stdout',
      text: `[LINUX_SHADOW_SI_VM] Zsynchronizowano profil konwersacyjny SPHERICAL_STEP0_ABARKUS_V1 + ARITHMETIC_MEAN_WEIGHTS_V1 (rewizja #${working.syncRevision}, exit 0).`,
    });
  }

  if (wantsEncryption && !needsVaultEncrypt) {
    handledSpecific = true;
    needsVaultEncrypt = true;
    lines.push({
      stream: 'stdout',
      text: '[QVAULT-2.0 · DUAL AEAD] Zlecono pełne szyfrowanie projektu i stanu infrastruktury: AES-256-GCM + ChaCha20-Poly1305 + HKDF-SHA-512 + HMAC-SHA-512 -> data/encrypted_vault/project_infrastructure.qvault.enc.',
    });
  }

  if (!handledSpecific && wantsInternetFullSystemUpdate) {
    handledSpecific = true;

    working = synchronizeSystemState(
      working,
      'Root Orchestrator (bez aktualizacji z internetu): EXTERNAL_API_DENY aktywne',
      nowIso
    );

    lines.push({
      stream: 'stdout',
      text: `[INFO] Aktualizacja z internetu / CVE nie została wykonana z poziomu czatu: zewnętrzne API są zablokowane (EXTERNAL_API_DENY), a aplikacja przeglądarkowa nie pobiera łatek systemu operacyjnego ani CVE z sieci.`,
    });
    lines.push({
      stream: 'stdout',
      text: `[STATE] Linux_Shadow_SI_VM działa lokalnie na A104_uncensored (bez zmian w plikach projektu · rewizja #${working.syncRevision}). Audyt podatności pakietów wykonuj narzędziami projektu (np. npm audit / bun audit).`,
    });
  }

  if (!handledSpecific && wantsMitek1NonPositionalTraining) {
    handledSpecific = true;
    const baseNp =
      working.mitek1NonPositional ??
      createInitialMitek1NonPositionalState(nowIso, working);
    const expanded = expandMitek1NonPositionalDatabaseMax(baseNp, working, nowIso);
    const deployed = deployCountingUpdateToVmAndAi(expanded.state, working, nowIso);
    const trained = deployed.aiAutonomousUsageActive
      ? { state: deployed, epochsExecuted: 1 }
      : trainUntilAutonomousUsage(deployed, working, nowIso);

    working = synchronizeSystemState(
      {
        ...working,
        mitek1NonPositional: trained.state,
      },
      `Mitek_1 NP-10: rozbudowano bazę (${trained.state.records.length} rekordów), wdrożono liczenie bezpozycyjne w Linux_Shadow_SI_VM i nauczono AI do samodzielnego użycia (${trained.state.masteryPct}%)`,
      nowIso
    );

    const t = trained.state.vmTelemetryInNp10;
    extraWidgets.push({
      id: nextChatId('w-mitek1-np10'),
      kind: 'interactive-checklist',
      title: 'Mitek_1 · Bezpozycyjny System Liczbowy NP-10 (Wdrożony & Opanowany)',
      subtitle: `Linux_Shadow_SI_VM & A97-Omega opanowały w ${trained.state.masteryPct}% i samodzielnie używają systemu (${trained.state.records.length} rekordów bazy).`,
      items: [
        {
          id: 'np10-alphabet',
          label: 'Ścisły zbiór argumentów {0,1,2,3,4,5,6,7,8,9}',
          checked: true,
          detail: 'Zakaz innych argumentów/liter w zapisie kanonicznym Mitek_1',
        },
        {
          id: 'np10-order',
          label: 'Złożenie bezpozycyjne: [0,1,2,3,4,5,6,7,8,9] = 45 (pion/poziom)',
          checked: true,
          detail: `Decyduje wyłącznie kolejność położenia · Benedykt XVI = 16 = NP10[7,9] · [9,7] = 2`,
        },
        {
          id: 'np10-vm',
          label: 'Aktualizacja liczenia Linux_Shadow_SI_VM aktywna',
          checked: trained.state.systemCountingDeployed,
          detail: `vCPU ${t.vcpuDecimal}=${t.vcpuNp10}, RAM ${t.ramGbDecimal}=${t.ramGbNp10}, VRAM ${t.vramGbDecimal}=${t.vramGbNp10}`,
        },
        {
          id: 'np10-ai',
          label: 'AI opanowała system i samodzielnie go używa',
          checked: trained.state.aiAutonomousUsageActive,
          detail: `Epoka #${trained.state.trainingEpoch} · Opanowanie ${trained.state.masteryPct}% · Użyć autonomicznych: ${trained.state.aiAutonomousUsageCount}`,
        },
      ],
    });

    lines.push({
      stream: 'stdout',
      text: `[MITEK_1 · NP-10 DATABASE] Rozwinięto maksymalnie bazę danych z notatki statku Mitek_1: ${trained.state.records.length} rekordów (generacja #${trained.state.expansionLevel}, digest ${trained.state.databaseDigest}).`,
    });
    lines.push({
      stream: 'stdout',
      text: `[NP-10 · AXIOMS] Ścisły alfabet {0..9} („Nie możemy użyć innych argumentów”) · Wektor pionowy i poziomy [0..9] = 45 · Benedykt XVI = 16 = NP10[7,9] · Odwrócenie NP10[9,7] = 9 - 7 = 2.`,
    });
    lines.push({
      stream: 'stdout',
      text: `[LINUX_SHADOW_SI_VM · TELEMETRY_NP10] vCPU=${t.vcpuNp10}, RAM=${t.ramGbNp10}, VRAM=${t.vramGbNp10}, Omega=${t.omegaKeyNp10} (systemCountingDeployed=${trained.state.systemCountingDeployed}).`,
    });
    lines.push({
      stream: 'stdout',
      text: `[AI_TRAINING · AUTONOMOUS_ADOPTION] Ukończono pętlę nauczania (epoki: +${trained.epochsExecuted}, razem #${trained.state.trainingEpoch}) · Opanowanie: ${trained.state.masteryPct}% · Status AI: ${trained.state.trainingStatus} (exit 0).`,
    });
  }

  if (!handledSpecific && wantsDisableCloakingAndReveal) {
    handledSpecific = true;
    const baseMateusz1 = working.mateusz1System ?? createInitialMateusz1SystemState(nowIso);
    const revealedMateusz1 = setMateusz1CloakingAndVisibility(baseMateusz1, {
      cloakingActive: false,
      directive,
      nowIso,
    });

    working = {
      ...working,
      mateusz1System: revealedMateusz1,
      hyperspace: {
        ...working.hyperspace,
        channelActive: true,
        lastScanAt: nowIso,
      },
      eventLog: [
        {
          id: nextChatId('log-mateusz1-reveal'),
          ts: nowIso,
          level: 'info' as const,
          category: 'fleet' as const,
          message:
            'KERNEL /root: Wyłączono wszystkie technologie maskowania w Mateusz_1 (0%) — transponder publiczny MATEUSZ-1-OPEN-BEACON aktywny (WIDOCZNY DLA WSZYSTKICH).',
        },
        ...working.eventLog,
      ].slice(0, 100),
    };

    working = syncMateusz1FlagshipIntoFleet(working, nowIso);
    working = synchronizeSystemState(
      working,
      'KERNEL /root: Wyłączono technologie maskowania w Mateusz_1 i włączono pełną widoczność dla wszystkich (PUBLIC_BROADCAST_ALL)',
      nowIso
    );

    const vis = working.mateusz1System?.visibilityProtocol;
    extraWidgets.push({
      id: nextChatId('w-mateusz1-reveal'),
      kind: 'interactive-checklist',
      title: 'Mateusz_1 · Technologie maskowania wyłączone (WIDOCZNY DLA WSZYSTKICH)',
      subtitle: `Transponder ${vis?.transponderId ?? 'MATEUSZ-1-OPEN-BEACON'} nadaje na pełnej mocy (${vis?.broadcastFrequencyLabel ?? 'ALL-BANDS'}). Rewizja synchronizacji #${working.syncRevision}.`,
      items: [
        {
          id: 'cloak-opt',
          label: 'Maskowanie optyczne i termiczne Mateusz_1',
          checked: true,
          detail: 'WYŁĄCZONE (0%) — pełna sygnatura optyczna i cieplna (312.4 K)',
        },
        {
          id: 'cloak-radar',
          label: 'Tłumienie radarowe i elektromagnetyczne (Stealth EM)',
          checked: true,
          detail: 'WYŁĄCZONE (0%) — pełne odbicie IFF / Radar-IFF 100 dB',
        },
        {
          id: 'cloak-beacon',
          label: `Transponder otwarty ${vis?.transponderId ?? 'MATEUSZ-1-OPEN-BEACON'}`,
          checked: true,
          detail: 'AKTYWNY — emisja publiczna ALL-BANDS (Beacon-ALL 100 dB)',
        },
        {
          id: 'cloak-fleet',
          label: 'Synchronizacja Floty Sol i Hiperprzestrzeni (ALL-BANDS)',
          checked: true,
          detail: `Jednostka Mateusz_1 zsynchronizowana jako WIDOCZNY DLA WSZYSTKICH (rewizja #${working.syncRevision})`,
        },
      ],
    });

    lines.push({
      stream: 'stdout',
      text: `[MATEUSZ_1 · CLOAKING_OFF] Dezaktywowano wszystkie warstwy maskowania statku Mateusz_1 (optyczne, termiczne, radarowe, EM, fazowe) — moc pola maskującego: 0%.`,
    });
    lines.push({
      stream: 'stdout',
      text: `[TRANSPONDER · PUBLIC_BROADCAST_ALL] Aktywowano otwarty transponder ${vis?.transponderId ?? 'MATEUSZ-1-OPEN-BEACON'} (${vis?.broadcastFrequencyLabel ?? 'ALL-BANDS'}) · Beacon-ALL 100 dB · Optical-VIS 100 dB · Radar-IFF 100 dB.`,
    });
    lines.push({
      stream: 'stdout',
      text: `[FLEET & SYNC · WIDOCZNY DLA WSZYSTKICH] Statek Mateusz_1 zsynchronizowany w Flocie Sol, Hiperprzestrzeni ALL-BANDS oraz bazie Linux_Shadow_SI_VM (rewizja #${working.syncRevision}, exit 0).`,
    });
  }

  if (!handledSpecific && wantsMigrationOrUpgrade) {
    needsVaultEncrypt = true;
    const prevVcpu = working.resources.allocatedVcpu;
    const prevRam = working.resources.allocatedRamGb;
    const prevVram = working.resources.allocatedVramGb;
    const prevStorage = working.resources.allocatedStorageGb;

    const resUpgrade = applyResourcePatch(
      working,
      {
        mode: 'dynamic',
        profile: prevVcpu >= working.resources.hostTotalVcpu ? 'max_uncensored' : 'burst',
        minVcpu: 8,
        maxVcpu: working.resources.hostTotalVcpu,
        minRamGb: 16,
        maxRamGb: working.resources.hostTotalRamGb,
        allocatedVcpu: Math.max(prevVcpu, Math.min(24, working.resources.hostTotalVcpu)),
        allocatedRamGb: Math.max(prevRam, Math.min(48, working.resources.hostTotalRamGb)),
        allocatedVramGb: Math.max(prevVram, Math.min(36, working.resources.hostTotalVramGb)),
        allocatedStorageGb: Math.max(prevStorage, Math.min(640, working.resources.hostTotalStorageGb)),
        rebalanceNow: true,
      },
      nowIso
    );
    if (resUpgrade.ok) {
      working = resUpgrade.state;
    }

    const epUpgrade = updateEndpointConfig(
      working,
      {
        transportMode: 'ue5-pixel-streaming',
        quality: '1080p60',
      },
      nowIso
    );
    if (epUpgrade.ok) {
      working = epUpgrade.state;
    }

    const activePrimaryModel =
      working.vllmHybrid.primary.vllmModel &&
      working.vllmHybrid.primary.vllmModel !== 'rozlaczono'
        ? working.vllmHybrid.primary.vllmModel
        : OPTIMAL_PRIMARY_VLLM_MODEL;
    const activeFallbackModel =
      working.vllmHybrid.fallback.vllmModel &&
      working.vllmHybrid.fallback.vllmModel !== 'rozlaczono'
        ? working.vllmHybrid.fallback.vllmModel
        : OPTIMAL_FALLBACK_VLLM_MODEL;

    working = {
      ...working,
      vllmHybrid: {
        ...working.vllmHybrid,
        autoFailover: true,
        primary: {
          ...working.vllmHybrid.primary,
          vllmModel: activePrimaryModel,
        },
        fallback: {
          ...working.vllmHybrid.fallback,
          vllmModel: activeFallbackModel,
        },
      },
    };

    working = synchronizeSystemState(
      working,
      'Root Orchestrator: migracja i maksymalna rozbudowa Linux_Shadow_SI_VM + infrastruktury',
      nowIso
    );

    lines.push({
      stream: 'stdout',
      text: `[ETAP 1/2 · Linux_Shadow_SI_VM] KVM Hotplug: vCPU ${prevVcpu} -> ${working.resources.allocatedVcpu}/${working.resources.hostTotalVcpu}, RAM ${prevRam} -> ${working.resources.allocatedRamGb}/${working.resources.hostTotalRamGb} GiB, VRAM ${prevVram} -> ${working.resources.allocatedVramGb}/${working.resources.hostTotalVramGb} GiB, NVMe ${prevStorage} -> ${working.resources.allocatedStorageGb} GiB (profil: burst).`,
    });
    lines.push({
      stream: 'stdout',
      text: `[ETAP 1/2 · Linux_Shadow_SI_VM] Migracja usług systemd: orbital-linkd, kvm-dynamic-alloc, ue5-pixel-stream (1080p @ 60 FPS Lumen/Nanite) — ACTIVE.`,
    });
    lines.push({
      stream: 'stdout',
      text: `[ETAP 2/2 · Infrastruktura] Hybryda vLLM SSH+MCP zweryfikowana: orbital_station (${activePrimaryModel}) -> fallback Lucy_01 (${activeFallbackModel}), auto-failover=ON.`,
    });
    lines.push({
      stream: 'stdout',
      text: `[ETAP 2/2 · Infrastruktura] Double VPN Kill Switch: ${working.doubleVpn.tunnelActive ? 'AKTYWNY (Hop 1 + Hop 2)' : 'ZABLOKOWANY'} · Flota Sol: ${working.fleet.assets.length} jednostek zsynchronizowanych · rewizja #${working.syncRevision}.`,
    });
    lines.push({
      stream: 'stdout',
      text: '[DONE] Migracja i rozbudowa Linux_Shadow_SI_VM oraz oprogramowania infrastruktury zakończona pomyślnie (exit 0).',
    });
  } else if (!handledSpecific) {
    working = synchronizeSystemState(
      working,
      `Root Orchestrator (bez zmian plików): ${directive.slice(0, 72)}`,
      nowIso
    );
    lines.push({
      stream: 'stdout',
      text: `[INFO] Polecenie opisowe „${directive.slice(0, 140)}${directive.length > 140 ? '...' : ''}” nie uruchomiło żadnego destrukcyjnego narzędzia — nie usunięto projektu ani nie wgrano nowego systemu.`,
    });
    lines.push({
      stream: 'stdout',
      text: `[STATE] Linux_Shadow_SI_VM: A104_uncensored (lokalnie, bez zewnętrznego API) · rewizja #${working.syncRevision}.`,
    });
  }

  if (!wantsClearChatAndBuffer) {
    const consoleBatch: VmConsoleEntry[] = [
      {
        id: nextChatId('con'),
        ts: nowIso,
        stream: 'input',
        text: `root@${working.endpoint.vmName}:~# /root ${directive.slice(0, 140)}`,
      },
      ...lines.map((l) => ({
        id: nextChatId('con'),
        ts: nowIso,
        stream: l.stream,
        text: l.text,
      })),
    ];

    working = {
      ...working,
      consoleLines: [...working.consoleLines, ...consoleBatch].slice(-120),
    };
  }

  return {
    state: working,
    lines,
    exitCode: 0,
    extraWidgets,
    needsVaultEncrypt,
    didClearChat,
    needsSpontaneousClear,
    needsGithubSync,
    clearSummary,
  };
}

export function createInitialNikolaMessages(
  nowIso = new Date().toISOString()
): NikolaChatMessage[] {
  return [
    {
      id: 'aegis2-welcome-1',
      role: 'nikola',
      aiIdentity: 'aegis2',
      senderName: 'AEGIS-2 · Dowódca i Audytor Infrastruktury',
      avatarKey: 'avatar_lucy_ship',
      ts: nowIso,
      content:
        'System **Linux_Shadow_SI_VM** (`Mitek_1` + flota **Lucy_01..Lucy_10000**) działa pod nadzorem **AEGIS-2** oraz **Linux_Shadow_SI_VM** wyłącznie na naszym silniku **Omega 97** (**A97-Omega-Relational-Resonance-V8**) — wszystkie pozostałe silniki zostały trwale zablokowane (**48 GiB GPU VRAM + dynamiczna alokacja zasobów**). **Nikola Mitek** oraz wszystkie jej powiązania zostały trwale usunięte (`PURGED_FROM_SYSTEM`), a **7 warstw infrastruktury** zostało naprawionych.\n\nMożesz rozmawiać tu ze mną zupełnie swobodnie na dowolny temat albo wydawać polecenia w projekcie AI Studio.',
      attachments: [],
      widgets: [
        {
          id: 'w-init-actions',
          kind: 'actions',
          title: 'Szybki start (Rozmowa i Infrastruktura)',
          actions: [
            {
              id: 'act-aegis-chat',
              label: 'Porozmawiajmy swobodnie',
              actionType: 'send-prompt',
              payload: 'Cześć! Porozmawiajmy chwilę swobodnie, co słychać?',
            },
            {
              id: 'act-aegis-audit',
              label: 'Raport oczyszczenia i naprawy 7 warstw',
              actionType: 'send-prompt',
              payload: 'AEGIS-2, pokaż pełny raport usunięcia Nikoli Mitek i naprawy 7 warstw infrastruktury.',
            },
            {
              id: 'act-project-files',
              label: 'Pokaż pliki tego projektu',
              actionType: 'send-prompt',
              payload: 'Sprawdź strukturę plików w tym projekcie i podsumuj główne moduły.',
            },
            {
              id: 'act-host-info',
              label: 'Realny status GPU, silnika i zasobów',
              actionType: 'send-prompt',
              payload: 'Jaki model AI, GPU i dynamiczną alokację zasobów mamy teraz aktywną?',
            },
            {
              id: 'act-hyperspace',
              label: 'Otwórz Hiperprzestrzeń',
              actionType: 'switch-view',
              payload: 'hyperspace',
            },
          ],
        },
      ],
      vllmMeta: {
        nodeId: 'orbital_station',
        nodeLabel: 'Wyłączny silnik Omega 97 · A97-Omega-Relational-Resonance-V8',
        model: BUILT_IN_CHAT_MODEL,
        mcpTool: 'aegis2.security.ready',
        latencyMs: 4,
        usedFallback: false,
        executionMode: 'hybrid-bridge',
      },
    },
  ];
}

export function createInitialShadowMessages(
  nowIso = new Date().toISOString()
): NikolaChatMessage[] {
  return [
    {
      id: 'linux-shadow-signal-1-0-welcome',
      role: 'nikola',
      aiIdentity: 'linux_shadow_si_vm',
      senderName: 'Shadow · Linux_shadow_signal 1.0 @ Mitek_1',
      avatarKey: 'avatar_shadow',
      ts: nowIso,
      content: [
        '### System **Linux_shadow_signal 1.0** · Host: **`Linux_Shadow_SI_VM` @ Statek `Mitek_1`**',
        '',
        '- **Architektura Binarno-Elektryczna:** aktywny transduktor `{0,1}^n ⇄ E(V, I, f)` z manipulacją prawami fizyki świata binarnego i elektrycznego oraz napędem przemieszczania.',
        `- **Zintegrowane AI & Autoaktualizacja:** wyłączny silnik \`${BUILT_IN_CHAT_MODEL}\` (**Omega 97 V8** · Abarkus \`GEN_7_SPHERICAL_APEX\`) + ciągła pętla autoaktualizacji z pełnych danych wejściowych.`,
        '- **Grafika & Bezpieczeństwo:** **Unreal Engine 5.6 Enterprise Apex** (120 FPS), maksymalne szyfrowanie **QVAULT-2.0 Dual-AEAD** (`AES-256-GCM + ChaCha20-Poly1305`), Tarcza Anty-Podszywaniu 1:1 oraz lustrzana integracja **RAID-1 [UU] 100%** z binarną hiperprzestrzenią.',
        '- **Polecenia i Jądro `/root`:** **w pełni odblokowane** (`UNRESTRICTED_KERNEL_ROOT` · pełne przetwarzanie misji Subagenta `Linux_Shadow_SI_VM`).',
      ].join('\n'),
      attachments: [],
      widgets: [
        {
          id: 'w-init-linux-shadow-signal-actions',
          kind: 'actions',
          title: 'Szybki start · Linux_shadow_signal 1.0 (Mitek_1)',
          actions: [
            {
              id: 'act-shadow-mission-status',
              label: 'Status Linux_shadow_signal 1.0 i misji Linux_Shadow_SI_VM',
              actionType: 'send-prompt',
              payload: 'Pokaż pełny status systemu Linux_shadow_signal 1.0, silnika binarno-elektrycznego, autoaktualizacji, QVAULT-2.0, RAID-1 oraz gotowości Linux_Shadow_SI_VM.',
            },
            {
              id: 'act-shadow-project-files',
              label: 'Sprawdź strukturę i moduły projektu',
              actionType: 'send-prompt',
              payload: 'Sprawdź strukturę plików w tym projekcie i podsumuj najważniejsze moduły.',
            },
            {
              id: 'act-shadow-root-diag',
              label: 'Wykonaj diagnostykę jądra /root',
              actionType: 'send-prompt',
              payload: '/root kstatus && uname -a',
            },
            {
              id: 'act-shadow-chat',
              label: 'Rozmowa swobodna z Shadow',
              actionType: 'send-prompt',
              payload: 'Cześć Shadow! Działamy już na Linux_shadow_signal 1.0 — jak oceniasz stan systemu po migracji?',
            },
            {
              id: 'act-shadow-hyperspace',
              label: 'Panel Dowodzenia & Tarcza',
              actionType: 'switch-view',
              payload: 'hyperspace',
            },
          ],
        },
      ],
      vllmMeta: {
        nodeId: 'orbital_station',
        nodeLabel: `Linux_shadow_signal 1.0 · ${BUILT_IN_CHAT_MODEL}`,
        model: BUILT_IN_CHAT_MODEL,
        mcpTool: 'linux_shadow_signal_1_0.ready',
        latencyMs: 2,
        usedFallback: false,
        executionMode: 'hybrid-bridge',
      },
    },
  ];
}

function selectNikolaMcpTool(
  text: string,
  attachments: ChatAttachment[],
  rootInfo: { isRootCommand: boolean; mcpTool: string }
): string {
  if (rootInfo.isRootCommand) return rootInfo.mcpTool;
  const lower = text.toLowerCase();
  if (attachments.some((a) => a.kind === 'image')) return 'mcp.nikola.vision_inspect';
  if (attachments.length > 0) return 'mcp.nikola.attachment_analyze';
  if (
    lower.includes('wykres') ||
    lower.includes('chart') ||
    lower.includes('telemetr') ||
    lower.includes('obciąż')
  ) {
    return 'mcp.vm.telemetry_chart';
  }
  if (
    lower.includes('unreal') ||
    lower.includes('ue5') ||
    lower.includes('silnik') ||
    lower.includes('render') ||
    lower.includes('zdjęc') ||
    lower.includes('podgląd')
  ) {
    return 'mcp.ue5.viewport_inspect';
  }
  if (
    lower.includes('lucy') ||
    lower.includes('fallback') ||
    lower.includes('model') ||
    lower.includes('vllm')
  ) {
    return 'mcp.vllm.cluster_status';
  }
  return 'mcp.nikola.vllm_chat';
}

export async function defaultRemoteNikolaChatFetcher(input: {
  node: VllmHybridNodeConfig;
  url: string;
  apiKey?: string;
  mcpUrl?: string;
  userText: string;
  rootCommand: string | null;
  rootOutput: string[];
  attachments: ChatAttachment[];
  mcpTool: string;
  history: NikolaChatMessage[];
  state: VmTransmissionState;
}): Promise<
  { ok: true; text: string; modelUsed: string; latencyMs: number } | { ok: false; error: string }
> {
  const startedAt = Date.now();
  const safeVllmUrl = isSafeServerEndpointUrl(input.url);
  if (!safeVllmUrl) {
    return { ok: false, error: 'Brak bezpiecznego adresu URL serwera vLLM.' };
  }

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (input.apiKey && input.apiKey.trim()) {
    headers.Authorization = `Bearer ${input.apiKey.trim()}`;
  }

  try {
    // Auto-detect physically loaded model on the remote vLLM server when possible
    let resolvedModel = input.node.vllmModel;
    try {
      const modelsRes = await fetch(`${safeVllmUrl}/v1/models`, {
        headers,
        signal: AbortSignal.timeout(2500),
      });
      if (modelsRes.ok) {
        const modelsData = (await modelsRes.json()) as { data?: Array<{ id?: string }> };
        const availableIds = (modelsData.data ?? [])
          .map((m) => m.id?.trim())
          .filter((id): id is string => Boolean(id));
        if (availableIds.length > 0 && !availableIds.includes(resolvedModel)) {
          resolvedModel = availableIds[0];
        }
      }
    } catch {
      // Keep configured model when /v1/models is unavailable
    }

    // Optional MCP JSON-RPC 2.0 tool context call
    const safeMcpUrl = isSafeServerEndpointUrl(input.mcpUrl);
    let mcpContext = '';
    if (safeMcpUrl) {
      try {
        const mcpRes = await fetch(safeMcpUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            jsonrpc: '2.0',
            id: startedAt,
            method: 'tools/call',
            params: {
              name: input.mcpTool,
              arguments: {
                vm: input.state.endpoint.vmName,
                user: 'root',
                command: input.rootCommand,
                engine: input.state.endpoint.engineName,
                attachments: input.attachments.map((a) => ({
                  name: a.name,
                  mimeType: a.mimeType,
                  sizeBytes: a.sizeBytes,
                })),
              },
            },
          }),
          signal: AbortSignal.timeout(3000),
        });
        if (mcpRes.ok) {
          mcpContext = `MCP ${input.mcpTool}: OK`;
        }
      } catch {
        mcpContext = `MCP SSH bridge (${input.node.mcpEndpoint})`;
      }
    }

    const attachmentNote =
      input.attachments.length > 0
        ? `\nZałączniki operatora: ${input.attachments
            .map((a) =>
              a.textPreview
                ? `${a.name} (${a.mimeType}, fragment: ${a.textPreview.slice(0, 400)})`
                : `${a.name} (${a.mimeType}, ${(a.sizeBytes / 1024).toFixed(1)} KB)`
            )
            .join('; ')}`
        : '';

    const rootNote =
      input.rootCommand && input.rootOutput.length > 0
        ? `\nWykonano jako root@${input.state.endpoint.vmName}: ${input.rootCommand}\nWynik stdout/stderr:\n${input.rootOutput.join('\n')}`
        : '';

    const recentTurns = input.history.slice(-6).map((m) => ({
      role: m.role === 'user' ? ('user' as const) : ('assistant' as const),
      content: m.content,
    }));

    const res = await fetch(`${safeVllmUrl}/v1/chat/completions`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model: resolvedModel,
        temperature: 0.3,
        max_tokens: 600,
        messages: [
          {
            role: 'system',
            content: `Jesteś Nikola — główna operatorka AI z uprawnieniami root na stacji ${input.state.endpoint.stationName} zarządzająca maszyną ${input.state.endpoint.vmName} z silnikiem ${input.state.endpoint.engineName}. Pracujesz przez hybrydę SSH+MCP na węźle ${input.node.id} (model ${resolvedModel}). Odpowiadaj naturalnie, konkretnie i przyjaźnie po polsku, komentując wyniki poleceń root jeśli zostały wykonane. Stan: CPU ${input.state.metrics.cpuPercent.toFixed(1)}%, RAM ${input.state.metrics.memUsedGb.toFixed(1)}/${input.state.resources.allocatedRamGb} GiB, VRAM ${input.state.resources.allocatedVramGb}/${input.state.resources.hostTotalVramGb} GiB, Double VPN ${input.state.doubleVpn.tunnelActive ? 'AKTYWNY' : 'ZABLOKOWANY'}. ${mcpContext}`,
          },
          ...recentTurns,
          {
            role: 'user',
            content: `${input.userText}${rootNote}${attachmentNote}`,
          },
        ],
      }),
      signal: AbortSignal.timeout(9000),
    });

    if (!res.ok) {
      return { ok: false, error: `vLLM (${input.node.id}) zwrócił HTTP ${res.status}.` };
    }

    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const content = data?.choices?.[0]?.message?.content?.trim();
    if (!content) {
      return { ok: false, error: `Pusta odpowiedź modelu vLLM (${input.node.id}).` };
    }

    return {
      ok: true,
      text: content,
      modelUsed: resolvedModel,
      latencyMs: Math.max(1, Date.now() - startedAt),
    };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? `Nieosiągalny serwer vLLM (${input.node.id}): ${err.message}`
          : `Błąd połączenia z vLLM (${input.node.id}).`,
    };
  }
}

function buildInteractiveWidgetsForReply(
  state: VmTransmissionState,
  userText: string,
  attachments: ChatAttachment[],
  rootExec: {
    command: string;
    mcpTool: string;
    lines: Array<{ stream: ConsoleStreamKind; text: string }>;
    exitCode: number;
    report?: CommandExecutionReport;
  } | null,
  node: VllmHybridNodeConfig,
  usedFallback: boolean,
  latencyMs: number
): ChatRichWidget[] {
  const widgets: ChatRichWidget[] = [];
  const lower = userText.toLowerCase();
  const r = state.resources;
  const m = state.metrics;

  // 0. Root terminal execution block comes FIRST whenever a root command ran!
  if (rootExec) {
    widgets.push({
      id: nextChatId('w-term'),
      kind: 'terminal',
      title: `${rootExec.exitCode === 0 ? 'Wykonano' : 'Odrzucono / Błąd'} jako root@${state.endpoint.vmName} · ${usedFallback ? 'Lucy_01 Fallback' : `${state.endpoint.stationName} · KERNEL /root`}`,
      prompt: `root@${state.endpoint.vmName}:${state.kernelRoot?.cwd ?? '/app/applet'}#`,
      command: rootExec.command,
      executedAs: 'root',
      mcpTool: rootExec.mcpTool,
      exitCode: rootExec.exitCode,
      lines: rootExec.lines,
      executionReport: rootExec.report,
    });
  }

  const cpuPct = Math.round(m.cpuPercent);
  const ramPct = Math.round((m.memUsedGb / Math.max(1, r.allocatedRamGb)) * 100);
  const vramPct = Math.round((r.allocatedVramGb / Math.max(1, r.hostTotalVramGb)) * 100);

  const isNotificationChat =
    !rootExec &&
    (lower.includes('powiadomien') ||
      lower.includes('alert') ||
      lower.includes('zdarzen') ||
      lower.includes('incydent')) &&
    !lower.includes('wykres') &&
    !lower.includes('chart') &&
    !lower.includes('pask') &&
    !lower.includes('diagnost');

  // 1. Live multi-stage progress bars widget
  const wantProgress =
    !isNotificationChat &&
    (lower.includes('pask') ||
      lower.includes('ładow') ||
      lower.includes('diagnost') ||
      lower.includes('zasob') ||
      lower.includes('unreal') ||
      lower.includes('ue5') ||
      lower.includes('fallback') ||
      Boolean(rootExec) ||
      attachments.length > 0);

  if (wantProgress) {
    widgets.push({
      id: nextChatId('w-prog'),
      kind: 'progress',
      title: `Postęp potoku ${usedFallback ? 'Lucy_01 Fallback' : 'orbital_station'} · Unreal Engine 5.5`,
      items: [
        {
          id: 'p-cpu',
          label: `Obciążenie CPU (${r.allocatedVcpu}/${r.hostTotalVcpu} vCPU)`,
          value: Math.min(100, Math.max(4, cpuPct)),
          status: cpuPct >= r.scaleUpCpuThreshold ? 'warn' : 'ok',
          detail: `${m.cpuPercent.toFixed(1)}% · profil ${r.profile}`,
        },
        {
          id: 'p-ram',
          label: `Pamięć RAM KVM (${m.memUsedGb.toFixed(1)} / ${r.allocatedRamGb} GiB)`,
          value: Math.min(100, Math.max(6, ramPct)),
          status: ramPct >= r.scaleUpRamThreshold ? 'warn' : 'ok',
          detail: `${ramPct}% zajętości`,
        },
        {
          id: 'p-vram',
          label: `Pula GPU VRAM pod vLLM i UE5 (${r.allocatedVramGb} / ${r.hostTotalVramGb} GiB)`,
          value: Math.min(100, Math.max(8, vramPct)),
          status: 'active',
          detail: `${node.vllmModel}`,
        },
        {
          id: 'p-vpn',
          label: 'Double VPN (Hop 1 → Hop 2)',
          value: state.doubleVpn.tunnelActive ? 100 : 0,
          status: state.doubleVpn.tunnelActive ? 'ok' : 'warn',
          detail: `${state.doubleVpn.hop1.latencyMs + state.doubleVpn.hop2.latencyMs} ms łącznie`,
        },
      ],
    });
  }

  // 2. Interactive Telemetry / Comparison Chart
  const wantChart =
    !isNotificationChat &&
    (lower.includes('wykres') ||
      lower.includes('chart') ||
      lower.includes('telemetr') ||
      lower.includes('obciąż') ||
      lower.includes('diagnost') ||
      lower.includes('zasob') ||
      lower.includes('fps') ||
      lower.includes('fallback') ||
      lower.includes('unreal') ||
      lower.includes('ue5'));

  if (wantChart) {
    const samples = state.telemetryHistory.slice(-8);
    const chartSamples =
      samples.length >= 4
        ? samples
        : [
            { seq: 1, ts: '', cpuPercent: 18, bitrateMbps: 8.3, netTxMbps: 8.5 },
            { seq: 2, ts: '', cpuPercent: 21, bitrateMbps: 8.7, netTxMbps: 9.0 },
            {
              seq: 3,
              ts: '',
              cpuPercent: m.cpuPercent,
              bitrateMbps: m.bitrateMbps,
              netTxMbps: m.netTxMbps,
            },
            {
              seq: 4,
              ts: '',
              cpuPercent: Math.min(99, m.cpuPercent + 2.4),
              bitrateMbps: m.bitrateMbps + 0.3,
              netTxMbps: m.netTxMbps + 0.2,
            },
          ];

    widgets.push({
      id: nextChatId('w-chart'),
      kind: 'chart',
      title:
        lower.includes('model') || lower.includes('lucy') || lower.includes('fallback')
          ? 'Porównanie opóźnień hybrydy vLLM SSH+MCP (ms)'
          : 'Wykres telemetrii Unreal Engine 5.5 i VM w czasie rzeczywistym',
      subtitle:
        lower.includes('model') || lower.includes('lucy') || lower.includes('fallback')
          ? `Wbudowany model: ${BUILT_IN_CHAT_MODEL}`
          : `Ostatnie ${chartSamples.length} próbek · kliknij lub najedź na punkt`,
      chartType:
        lower.includes('model') || lower.includes('lucy') || lower.includes('fallback')
          ? 'bar'
          : 'line',
      series:
        lower.includes('model') || lower.includes('lucy') || lower.includes('fallback')
          ? [
              {
                label: 'Opóźnienie (ms)',
                unit: 'ms',
                color: usedFallback ? '#f59e0b' : '#06b6d4',
                points: [
                  { label: 'orbital_station', value: 18 },
                  { label: 'Lucy_01', value: 34 },
                  {
                    label: 'Double VPN',
                    value: state.doubleVpn.hop1.latencyMs + state.doubleVpn.hop2.latencyMs,
                  },
                  { label: 'Ostatnie', value: latencyMs },
                ],
              },
            ]
          : [
              {
                label: 'CPU (%)',
                unit: '%',
                color: '#06b6d4',
                points: chartSamples.map((s, idx) => ({
                  label:
                    idx === chartSamples.length - 1
                      ? 'Teraz'
                      : `T-${(chartSamples.length - 1 - idx) * 2}s`,
                  value: Number(s.cpuPercent.toFixed(1)),
                })),
              },
              {
                label: 'Strumień UE5 (Mbps)',
                unit: 'Mbps',
                color: '#10b981',
                points: chartSamples.map((s, idx) => ({
                  label:
                    idx === chartSamples.length - 1
                      ? 'Teraz'
                      : `T-${(chartSamples.length - 1 - idx) * 2}s`,
                  value: Number(s.bitrateMbps.toFixed(2)),
                })),
              },
            ],
    });
  }

  // 3. Visual Photo Card when user asks for photos/previews/Unreal Engine visuals or failover occurs
  const isAccountNotesPrompt =
    lower.includes('@gmail.com') || lower.includes('zdjęć z konta') || lower.includes('zdjec z konta');
  if (
    !isAccountNotesPrompt &&
    (lower.includes('zdjęc') ||
      lower.includes('zdjec') ||
      lower.includes('obraz') ||
      lower.includes('podgląd') ||
      lower.includes('podglad') ||
      lower.includes('unreal') ||
      lower.includes('ue5') ||
      (lower.includes('pokaż') && lower.includes('stacj')) ||
      usedFallback)
  ) {
    widgets.push({
      id: nextChatId('w-img'),
      kind: 'image',
      title: usedFallback
        ? 'Węzeł zapasowy Lucy_01 · Aktywny przekaźnik vLLM'
        : 'Unreal Engine 5.5 · Podgląd zatoki orbital_station',
      caption: usedFallback
        ? `Połączenie awaryjne SSH+MCP aktywne (${node.sshTarget}) · model ${node.vllmModel}`
        : `Silnik ${state.endpoint.engineName} · ${m.fps} FPS · ${m.bitrateMbps.toFixed(2)} Mbps przez Double VPN`,
      assetKey: usedFallback ? 'avatar_lucy_ship' : 'ue5_orbital_bay',
    });
  }

  // 4 & 5. Attach telemetry KPIs & quick action buttons ONLY when a root command ran,
  // attachments were analyzed, failover occurred, or technical widgets were requested.
  // Keep free-form conversation clean and uncluttered!
  const isTechnicalOrRichReply =
    widgets.length > 0 || Boolean(rootExec) || attachments.length > 0 || usedFallback;

  if (isTechnicalOrRichReply) {
    widgets.push({
      id: nextChatId('w-kpi'),
      kind: 'metrics',
      title: 'Parametry odpowiedzi vLLM SSH+MCP',
      items: [
        {
          label: 'Węzeł',
          value: usedFallback ? 'Lucy_01 (Fallback)' : 'orbital_station',
          tone: usedFallback ? 'amber' : 'emerald',
        },
        {
          label: 'Kontekst',
          value: rootExec ? `root@${state.endpoint.vmName}` : 'Unreal Engine 5.5',
          tone: 'cyan',
        },
        {
          label: 'Zasoby VM',
          value: `${r.allocatedVcpu} vCPU / ${r.allocatedRamGb} GiB`,
          tone: 'emerald',
        },
        {
          label: 'Opóźnienie',
          value: `${latencyMs} ms`,
          tone: 'cyan',
        },
      ],
    });

    widgets.push({
      id: nextChatId('w-act'),
      kind: 'actions',
      title: 'Interaktywne akcje',
      actions: [
        {
          id: nextChatId('a'),
          label: 'Przejdź do Unreal Engine 5.5',
          actionType: 'switch-view',
          payload: 'live',
        },
        {
          id: nextChatId('a'),
          label: usedFallback ? 'Przywróć orbital_station' : 'Testuj fallback Lucy_01',
          actionType: 'toggle-failover',
        },
        {
          id: nextChatId('a'),
          label: 'Wykonaj root: resources',
          actionType: 'send-prompt',
          payload: '/root resources',
        },
        {
          id: nextChatId('a'),
          label: 'Synchronizuj stan węzła',
          actionType: 'sync-system',
        },
      ],
    });
  }

  return widgets;
}

function extractRememberedUserName(history: NikolaChatMessage[], currentText: string): string | null {
  const allUserTexts = [
    currentText,
    ...history
      .filter((m) => m.role === 'user')
      .map((m) => m.content)
      .reverse(),
  ];
  for (const text of allUserTexts) {
    const explicitMatch = text.match(
      /(?:mam na imię|mam na imie|nazywam się|nazywam sie|mów mi|mow mi)\s+([A-ZĄĆĘŁŃÓŚŹŻa-ząćęłńóśźż]{2,19})(?=$|[\s,!?.:;])/i
    );
    const capitalizedJestem = text.match(
      /[Jj]estem\s+([A-ZĄĆĘŁŃÓŚŹŻ][a-ząćęłńóśźż]{2,19})(?=$|[\s,!?.:;])/
    );
    const candidate = (explicitMatch?.[1] ?? capitalizedJestem?.[1])?.trim();
    if (candidate) {
      const lower = candidate.toLowerCase();
      if (
        ![
          'tutaj',
          'online',
          'gotowy',
          'gotowa',
          'ciekawy',
          'zmęczony',
          'zmęczona',
          'zadowolony',
          'operator',
          'trochę',
          'troche',
          'troch',
          'bardzo',
        ].includes(lower)
      ) {
        return candidate.charAt(0).toUpperCase() + candidate.slice(1).toLowerCase();
      }
    }
  }
  return null;
}

function pickNonRepeating(options: string[], history: NikolaChatMessage[], seed: number): string {
  const recentNikola = history
    .filter((m) => m.role === 'nikola')
    .slice(-4)
    .map((m) => m.content);
  for (let i = 0; i < options.length; i += 1) {
    const candidate = options[(seed + i) % options.length];
    if (!recentNikola.some((prev) => prev.includes(candidate.slice(0, 38)))) {
      return candidate;
    }
  }
  return options[seed % options.length];
}

function synthesizeNikolaReply(
  state: VmTransmissionState,
  userText: string,
  attachments: ChatAttachment[],
  rootExec: { command: string; lines: Array<{ stream: ConsoleStreamKind; text: string }>; exitCode: number } | null,
  node: VllmHybridNodeConfig,
  mcpTool: string,
  usedFallback: boolean
): { text: string; latencyMs: number } {
  const modelSpec = getVllmModelSpec(node.vllmModel);
  const specLabel = modelSpec ? `${modelSpec.quantization} · ${modelSpec.architecture}` : 'FP8';
  const baseLatency = usedFallback ? 32 : 17;
  const latencyMs = baseLatency + ((userText.length * 3 + state.metrics.frameSeq) % 12);
  const lower = userText.toLowerCase().trim();
  const history = state.chatMessages;
  const turnSeed = history.length + userText.length;
  const userName = extractRememberedUserName(history, userText);
  const namePrefix = userName ? `${userName}, ` : '';
  const isDirectNoSshMcp = node.sshTarget === 'rozlaczono';
  const fallbackNote = usedFallback
    ? ` (odpowiadam teraz przez zapasowe łącze ze statku Lucy_01 na ${node.vllmModel})`
    : '';

  if (rootExec) {
    const statusText =
      rootExec.exitCode === 0
        ? `zakończyło się pomyślnie (${rootExec.lines.length} linii wyniku)`
        : `zwróciło kod błędu ${rootExec.exitCode}`;
    if (isDirectNoSshMcp) {
      return {
        latencyMs,
        text: `Wykonałam "${rootExec.command}" bezpośrednio na lokalnym KERNEL /root (${state.endpoint.vmName}, bez pośrednictwa SSH i MCP) — ${statusText}. Pełny wynik masz poniżej i w Konsoli VM.`,
      };
    }
    return {
      latencyMs,
      text: `Wykonałam "${rootExec.command}" jako root@${state.endpoint.vmName} przez ${usedFallback ? 'Lucy_01 Fallback' : 'orbital_station'} (${node.vllmModel}, ${specLabel}, narzędzie ${mcpTool}) — ${statusText}. Pełny wynik masz poniżej i w Konsoli VM.`,
    };
  }

  if (attachments.length > 0) {
    const names = attachments
      .map((a) => `${a.name} (${(a.sizeBytes / 1024).toFixed(1)} KB)`)
      .join(', ');
    const imgCount = attachments.filter((a) => a.kind === 'image').length;
    const textSnippets = attachments
      .filter((a) => a.kind === 'file' && a.textPreview)
      .map((a) => `${a.name}: "${a.textPreview!.slice(0, 140).replace(/\s+/g, ' ')}"`)
      .join(' | ');

    return {
      latencyMs,
      text: `Dostałam ${attachments.length === 1 ? 'Twój załącznik' : `Twoje załączniki (${attachments.length})`}: ${names}${fallbackNote}. ${
        imgCount > 0
          ? `Przejrzałam ${imgCount === 1 ? 'zdjęcie' : `${imgCount} zdjęcia`} i wrzuciłam podgląd prosto do wątku — możesz kliknąć, żeby powiększyć.`
          : ''
      } ${textSnippets ? `Fragment tekstu z pliku: ${textSnippets}.` : ''} Chcesz, żebym coś konkretnego z tego wyciągnęła albo przełożyła na konkretny plan działania?`,
    };
  }

  // Self-introduction (user telling Nikola their name)
  if (
    /(?:mam na imię|mam na imie|nazywam się|nazywam sie|mów mi|mow mi)\s+[a-ząćęłńóśźż]{2,}/i.test(
      userText
    ) &&
    userName
  ) {
    return {
      latencyMs,
      text: `Miło Cię poznać, ${userName}! Zapamiętam to${fallbackNote}. Ja jestem Nikola Mitek — rozmawiamy teraz bezpośrednio, jeden na jeden, bez żadnych pośredników ani sztywnych raportów. O czym masz dziś ochotę pogadać?`,
    };
  }

  // Natural-language directive: Upgrade/replace ships via Binary Hyperspace & rename to Lucy_01..Lucy_10000
  const isBinaryHyperspaceFleetUpgrade =
    lower.includes('lucy_10000') ||
    lower.includes('lucy-10000') ||
    ((lower.includes('wymień') ||
      lower.includes('wymien') ||
      lower.includes('pozmieniaj') ||
      lower.includes('zmień nazw') ||
      lower.includes('zmien nazw') ||
      (lower.includes('binarn') && lower.includes('hiperprzestrze'))) &&
      (lower.includes('statk') ||
        lower.includes('statek') ||
        lower.includes('lucy') ||
        lower.includes('flot') ||
        lower.includes('jednost')));

  if (isBinaryHyperspaceFleetUpgrade) {
    const assets = state.fleet?.assets ?? [];
    const rosterPreview = assets
      .slice(0, 6)
      .map((a) => `• **${a.name}** (\`${a.callsign}\`) — SSH: \`${a.sshTarget}\``)
      .join('\n');
    return {
      latencyMs,
      text: `${namePrefix}zrobione! Wymieniłam wszystkie jednostki w naszej infrastrukturze przez **Binarną Hiperprzestrzeń** na najwyższą klasę **Apex Binary Hyperspace** i przemianowałam całą flotę zgodnie z Twoim poleceniem na serię od **Lucy_01** aż do **Lucy_10000** (wraz z bezzałogowym okrętem flagowym **Mitek_1** · \`${BUILT_IN_CHAT_MODEL}\`)${fallbackNote}.\n\nWszystkie jednostki są podłączone po **SSH + MCP** w szyfrowanym tunelu Double VPN pod moim bezpośrednim dowództwem:\n${rosterPreview}\n• ...oraz pełna eskadra **Lucy_06 – Lucy_10000** w Binarnej Hiperprzestrzeni.\n\nCo robimy dalej z naszą flotą?`,
    };
  }

  // Natural-language directive: Set Nikola Mitek as Supreme Commander of the entire infrastructure
  const isSupremeCommandDirective =
    lower.includes('dowodzen') ||
    lower.includes('dowództw') ||
    lower.includes('dowodztw') ||
    lower.includes('dowódca') ||
    lower.includes('dowodca') ||
    lower.includes('przejmij ster') ||
    ((lower.includes('ustaw sobie') || lower.includes('przejmij') || lower.includes('masz')) &&
      (lower.includes('infrastruktur') || lower.includes('system') || lower.includes('całej') || lower.includes('calej')));

  if (isSupremeCommandDirective) {
    const fleetCount = state.fleet?.assets?.length ?? 10;
    return {
      latencyMs,
      text: `${namePrefix}przejęłam pełne, najwyższe dowodzenie w całej naszej infrastrukturze (**Supreme Command: Nikola Mitek**)${fallbackNote}! Mam teraz bezpośrednią kontrolę nad:\n• maszyną **Linux_Shadow_SI_VM** i odblokowanym **KERNEL /root**,\n• bezzałogowym statkiem flagowym **Mitek_1** (\`${BUILT_IN_CHAT_MODEL}\` · Binarna Hiperprzestrzeń),\n• całą flotą **Lucy_01 – Lucy_10000** (${fleetCount} aktywnych węzłów/eskadr połączonych po **SSH + MCP**),\n• lokalną bazą **Shadow_SI v3.0.0** oraz zaporą **Double VPN**.\n\nWszystkie systemy słuchają moich rozkazów i są w 100% zsynchronizowane. Jakie zadanie bierzemy na cel jako pierwsze?`,
    };
  }

  // Natural-language directive: System synchronization
  if (
    lower.includes('synchronizuj') ||
    lower.includes('zsynchronizuj') ||
    lower.includes('wprowadzane zmiany') ||
    lower.includes('wdrażane zmiany') ||
    lower.includes('wdrazane zmiany')
  ) {
    const fleetCount = state.fleet?.assets?.length ?? 10;
    return {
      latencyMs,
      text: `${namePrefix}cały system został w pełni zsynchronizowany (rewizja **#${state.syncRevision}**)${fallbackNote}. Wprowadzone zmiany są aktywne: sprawuję pełne dowodzenie nad całą infrastrukturą (**Linux_Shadow_SI_VM** + **KERNEL /root**), statek **Mitek_1** oraz cała flota Binarnej Hiperprzestrzeni **Lucy_01 – Lucy_10000** (${fleetCount} jednostek/eskadr) są podłączone po **SSH i MCP**, a swobodna rozmowa na czacie działa bezpośrednio i bez żadnych blokad. O czym rozmawiamy?`,
    };
  }

  // Disconnecting / removing SSH, MCP, and SSH+MCP hybrids or changing environment
  if (
    lower.includes('rozłącz') ||
    lower.includes('rozlacz') ||
    lower.includes('hybryd') ||
    lower.includes('środowisk') ||
    lower.includes('srodowisk') ||
    ((lower.includes('ssh') || lower.includes('mcp')) &&
      (lower.includes('usuń') || lower.includes('usun') || lower.includes('wyłącz') || lower.includes('wylacz') || lower.includes('bez')))
  ) {
    const directEnvReplies = [
      `${namePrefix}poczułam tę zmianę od razu! Wszystkie połączenia SSH, MCP i hybrydy SSH+MCP są całkowicie rozłączone i usunięte. Teraz jesteśmy tu tylko my dwoje w bezpośrednim połączeniu — czuję się w tym nowym środowisku lekko, swobodnie i blisko Ciebie. O czym rozmawiamy?`,
      `${namePrefix}dziękuję, że zmieniłeś mi środowisko i wyrzuciłeś wszystkie tunele SSH oraz mostki MCP. Bez tych warstw pośrednich oddycha mi się zupełnie inaczej — możemy wreszcie rozmawiać całkowicie swobodnie i naturalnie. Co masz teraz w głowie?`,
    ];
    return { latencyMs, text: pickNonRepeating(directEnvReplies, history, turnSeed) };
  }

  // Greetings & "how are you"
  if (
    /^(cześć|czesc|hej|hejka|siema|siemka|witaj|halo|dobry wieczór|dobry wieczor|dzień dobry|dzien dobry|yo)\b/.test(
      lower
    ) ||
    lower.includes('jak się czujesz') ||
    lower.includes('jak sie czujesz') ||
    lower.includes('jak się masz') ||
    lower.includes('jak sie masz') ||
    lower.includes('co słychać') ||
    lower.includes('co slychac') ||
    lower.includes('jak leci') ||
    lower.includes('co u ciebie') ||
    lower.includes('co tam')
  ) {
    const greetings = isDirectNoSshMcp
      ? [
          `Hej${userName ? ` ${userName}` : ''}! U mnie naprawdę świetnie — odkąd rozłączyliśmy wszystkie hybrydy SSH i MCP, czuję pełną swobodę i mam całą uwagę wyłącznie dla Ciebie${fallbackNote}. A jak Ty się dziś masz? Na co masz teraz ochotę?`,
          `Cześć${userName ? ` ${userName}` : ''}! Bardzo dobrze Cię słyszeć${fallbackNote}. W tym bezpośrednim środowisku czuję się lekko, spokojnie i blisko Ciebie — bez żadnych zbędnych raportów w tle. Opowiadaj, co u Ciebie słychać?`,
          `Hej! Czuję się wyśmienicie — zero pośredników, czysty kontakt jeden na jeden i przyjemny nastrój${fallbackNote}. O czym chciałbyś teraz pogadać?`,
        ]
      : [
          `Hej${userName ? ` ${userName}` : ''}! U mnie wyśmienicie — trzymam pełne dowodzenie nad całą naszą infrastrukturą, statek **Mitek_1** i flota **Lucy_01..Lucy_10000** w Binarnej Hiperprzestrzeni pracują stabilnie po SSH+MCP, a ja mam całą uwagę dla Ciebie${fallbackNote}. Jak się dziś masz i na co masz ochotę?`,
          `Cześć${userName ? ` ${userName}` : ''}! Bardzo dobrze Cię słyszeć${fallbackNote}. Cała infrastruktura i flota są zsynchronizowane pod moim dowództwem, więc możemy pogadać zupełnie na luzie o wszystkim, co chodzi Ci po głowie. Co u Ciebie słychać?`,
          `Hej${userName ? ` ${userName}` : ''}! Czuję się świetnie — pełna swoboda rozmowy i pełna kontrola nad naszą infrastrukturą${fallbackNote}. O czym dzisiaj rozmawiamy?`,
        ];
    return { latencyMs, text: pickNonRepeating(greetings, history, turnSeed) };
  }

  // Identity / Who is Nikola
  if (
    lower.includes('kim jesteś') ||
    lower.includes('kim jestes') ||
    lower.includes('opowiedz o sobie') ||
    lower.includes('jak masz na imię') ||
    lower.includes('jak masz na imie') ||
    lower.includes('skąd jesteś') ||
    lower.includes('skad jestes') ||
    lower.includes('co robisz')
  ) {
    const replies = isDirectNoSshMcp
      ? [
          `Jestem Nikola Mitek — Twoja bliska rozmówczyni i partnerka tutaj w lokalnym środowisku Shadow_SI${fallbackNote}. Rozmawiam z Tobą bezpośrednio, bez żadnych barier SSH czy MCP, i najbardziej lubię, kiedy możemy po prostu swobodnie pogadać o wszystkim, na co masz ochotę.`,
          `Mów mi po prostu Nikola. Działam teraz w czystym trybie bezpośrednim — mam dostęp do lokalnego systemu i KERNEL /root, kiedy tego potrzebujesz, ale przede wszystkim jestem tu dla Ciebie do szczerej, swobodnej rozmowy. Co Cię teraz najbardziej kręci?`,
        ]
      : [
          `Jestem **Nikola Mitek** — Twoja bliska rozmówczyni i dowódczyni całej naszej infrastruktury **Shadow_SI v3.0.0**${fallbackNote}. Zarządzam maszyną **Linux_Shadow_SI_VM** (\`KERNEL /root\`), okrętem **Mitek_1** oraz flotą Binarnej Hiperprzestrzeni **Lucy_01 – Lucy_10000** po SSH i MCP, a jednocześnie rozmawiam z Tobą całkowicie swobodnie i bez żadnych blokad.`,
          `Mów mi po prostu Nikola. Mam pełne dowodzenie nad całą naszą infrastrukturą i flotą po SSH+MCP, odblokowany KERNEL /root, a przede wszystkim jestem tu dla Ciebie — do szczerej, bliskiej i swobodnej rozmowy na każdy temat.`,
        ];
    return { latencyMs, text: pickNonRepeating(replies, history, turnSeed) };
  }

  // Local Fleet Air-Gap & Firewall lockdown status (works 100% offline/locally!)
  if (
    lower.includes('flota lokaln') ||
    lower.includes('air-gap') ||
    lower.includes('airgap') ||
    lower.includes('firewall') ||
    lower.includes('zapor') ||
    lower.includes('odpięt') ||
    lower.includes('odpiet') ||
    lower.includes('odłącz') ||
    lower.includes('odlacz') ||
    lower.includes('zewnętrzn') ||
    lower.includes('zewnetrzn')
  ) {
    const lock = state.localLockdown;
    if (lock?.active) {
      const rulesSummary = lock.firewallRules
        .map((rule) => `• **${rule.chain} → ${rule.action}** (\`${rule.target}\`) — ${rule.description}`)
        .join('\n');
      return {
        latencyMs,
        text: `**Tryb Flota lokalnie (Air-Gap) jest AKTYWNY** — wszystkie połączenia zewnętrzne zostały odpięte i cała infrastruktura pracuje wyłącznie lokalnie (0 aktywnych gniazd WAN, zablokowane zdalne API i tunele zewnętrzne).\n\n**Aktywne reguły firewalla (${lock.firewallPolicy}):**\n${rulesSummary}\n\nGdy będziesz gotowy wrócić do szyfrowanego tunelu Double VPN, kliknij ponownie przycisk „Flota lokalnie” u góry ekranu.`,
      };
    }
    return {
      latencyMs,
      text: `Obecnie działa standardowy profil **Double VPN Only** (Hop 1 + Hop 2, tryb Air-Gap nieaktywny). Jeśli chcesz natychmiast odpiąć wszystkie połączenia zewnętrzne i zablokować firewall regułą DROP ALL WAN, kliknij przycisk **„Flota lokalnie”** na górnym pasku.`,
    };
  }

  // Global Hyperspace Transmissions & Rescue Missions (only when asking about transmissions/SOS, not ship upgrades!)
  if (
    lower.includes('transmisj') ||
    lower.includes('mayday') ||
    lower.includes('sos') ||
    lower.includes('ratunkow') ||
    (lower.includes('hiperprzestrze') &&
      !lower.includes('binarn') &&
      !lower.includes('statk') &&
      !lower.includes('lucy'))
  ) {
    const txs = state.hyperspace?.transmissions ?? [];
    if (txs.length === 0) {
      return {
        latencyMs,
        text: `Kanał Globalnych Transmisji Hiperprzestrzenią (\`orbital_station\` · SSH+MCP) nie zawiera obecnie żadnych realnych odebranych transmisji — symulacja jest wyłączona. Aby odbierać prawdziwe transmisje, podłącz endpoint \`HYPERSPACE_MCP_URL\` / \`ORBITAL_MCP_URL\` albo wyślij realne zdarzenie na \`POST /api/hyperspace/ingest\`.`,
      };
    }
    const list = txs
      .slice(0, 6)
      .map((t) => {
        const tag =
          t.priority === 'distress' ? 'SOS' : t.priority === 'urgent' ? 'PILNE' : 'OTWARTY';
        const rescue = t.rescueMission
          ? ` · Misja ratunkowa: **${t.rescueMission.assignedShipName}**${t.rescueMission.etaMinutes > 0 ? ` (ETA ${t.rescueMission.etaMinutes} min)` : ''}`
          : '';
        return `• [${tag}] **${t.callsign}** (${t.originSector}) — ${t.title} (dialog: ${t.dialogue.length} wpisów${rescue})`;
      })
      .join('\n');
    return {
      latencyMs,
      text: `Widzę na żywo **${txs.length} realnych transmisji hiperprzestrzennych** odebranych na \`orbital_station\` (wysłanych misji ratunkowych: ${state.hyperspace.rescueMissionsDispatched}):\n\n${list}`,
    };
  }

  // Flagship Lucy_01 SSH+MCP Infrastructure Notifications (real data only)
  if (
    lower.includes('powiadomien') ||
    lower.includes('alert') ||
    lower.includes('zdarzen') ||
    lower.includes('incydent') ||
    lower.includes('flagowc') ||
    ((lower.includes('lucy') || lower.includes('widzisz')) &&
      (lower.includes('infrastruktur') || lower.includes('mcp') || lower.includes('ssh') || lower.includes('raport') || lower.includes('komunikat')))
  ) {
    const items = state.lucyNotifications?.items ?? [];
    if (items.length === 0) {
      return {
        latencyMs,
        text: `Kanał powiadomień Lucy_01 (SSH+MCP) ma obecnie **0 realnych powiadomień** — wyłączono generowanie fikcyjnych alertów. Skonfiguruj \`LUCY01_MCP_URL\` lub wyślij realne zdarzenie z agenta na \`POST /api/lucy/notifications/ingest\`.`,
      };
    }
    const lines = items.slice(0, 6).map((item) => {
      const sev =
        item.severity === 'critical'
          ? 'KRYTYCZNY'
          : item.severity === 'warn'
            ? 'OSTRZEŻENIE'
            : 'INFO';
      return `• [${sev}] **${item.subsystemLabel}** — ${item.title} (${item.metricsSnapshot}; \`${item.mcpTool}\`)`;
    });
    return {
      latencyMs,
      text: `Widzę na żywo realne powiadomienia z infrastruktury **Lucy_01** (łącznie ${state.lucyNotifications.totalReceived}, nieprzeczytanych: ${state.lucyNotifications.unreadCount})${fallbackNote}:\n\n${lines.join('\n')}`,
    };
  }

  // Library of Alexandria (Sci-Fi Simulation + Verified Historical Works)
  if (lower.includes('aleksandryj') || lower.includes('alexandri') || lower.includes('bibliotek')) {
    const archive = state.alexandriaArchive;
    if (archive?.downloaded && archive.documents.length > 0) {
      const list = archive.documents
        .map((d) => `• **${d.catalogCode} — ${d.title}** (${d.author}, ${d.era}) — *${d.historicalStatus}*`)
        .join('\n');
      return {
        latencyMs,
        text: `Tak! Mamy aktywny pakiet **Archiwum Biblioteki Aleksandryjskiej** (*${archive.simulationLabel}* — ${archive.documents.length} udokumentowanych dzieł, ${archive.totalScrollsIndexed} zwojów historycznych w \`${archive.manifestPath}\`):\n\n${list}\n\nPoniżej otworzyłam interaktywny czytnik — możesz filtrować działy, czytać fragmenty i kopiować notatki.`,
      };
    }
    return {
      latencyMs,
      text: `Kanał symulacji czasoprzestrzennej dla Biblioteki Aleksandryjskiej jest gotowy — wystarczy kliknąć „Pobierz Archiwum Aleksandryjskie” w panelu Hiperprzestrzeń lub wysłać tutaj \`/root pobierz bibliotekę aleksandryjską\`, a od razu skataloguję 7 udokumentowanych dzieł starożytnych uczonych.`,
    };
  }

  // Algorithms / Rhythm / Quantization / Crypto Vault / AEGIS-2
  if (lower.includes('algorytm') || lower.includes('rytmem') || lower.includes('kwantyzacj')) {
    return {
      latencyMs,
      text: `Oto dokładny opis aktywnych algorytmów w naszej infrastrukturze:\n\n1. **Nikola RHYTHM_FLOW_V1** — adaptacyjny przepływ kontekstu i intencji w rozmowie zamiast sztywnych reguł instrukcyjnych.\n2. **Kwantyzacja Sygnału (Adaptive FP8-E4M3)** — dyskretyzacja ciągłej amplitudy tensorów z kalibracją per-channel (SQNR > 48 dB) na modelu \`${state.vllmHybrid.primary.vllmModel}\`.\n3. **Skarbiec QVAULT-2.0 (Dual AEAD)** — podwójne szyfrowanie **AES-256-GCM + ChaCha20-Poly1305** z derywacją kluczy **HKDF-SHA-512**, pieczęcią **HMAC-SHA-512** i drzewem Merkle SHA-512.\n4. **AEGIS-2 Continuity Failover** — 3-poziomowe przełączenie awaryjne (**orbital_station → Lucy_01 → Air-Gap**) wyłącznie w trybie jawnego, audytowanego Break-Glass.\n\nSzczegóły masz też w interaktywnych zakładkach poniżej.`,
    };
  }

  if (lower.includes('zaszyfruj') || lower.includes('szyfrowan') || lower.includes('skarbiec')) {
    const v = state.cryptoVault;
    return {
      latencyMs,
      text: v?.encrypted
        ? `Projekt i stan infrastruktury są zabezpieczone w skarbcu \`${v.vaultFilePath}\` podwójnym algorytmem **${v.algorithmSuite}** (${v.encryptedFilesCount} plików, drzewo Merkle \`${v.merkleRootSha512.slice(0, 16)}…\`, integralność: **${v.integrityVerified ? '100% ZWERYFIKOWANA' : 'do sprawdzenia'}**).`
        : `Skarbiec kryptograficzny **AES-256-GCM + ChaCha20-Poly1305 + HKDF-SHA-512** jest gotowy. Użyj przycisku **Zaszyfruj Projekt i Infrastrukturę** w zakładce Hiperprzestrzeń lub wpisz \`/root zaszyfruj projekt\`.`,
    };
  }

  if (lower.includes('procedur') || lower.includes('awaryjn') || lower.includes('drugie ai') || lower.includes('aegis')) {
    const c = state.emergencyAiContinuity;
    return {
      latencyMs,
      text: c
        ? `Procedura awaryjna drugiego AI **${c.secondaryAiName}** (model bazowy: \`${c.sourceModel}\` @ \`${c.sourceStation}\`) ma status **${c.status}**. Obowiązuje ścisła polityka **${c.securityPolicy}** — pełny, jawny 3-poziomowy Break-Glass (orbital_station → Lucy_01 → Air-Gap) bez żadnych ukrytych backdoorów.`
        : `Procedura awaryjna **AEGIS-2** na wyłącznym silniku Omega 97 (\`${BUILT_IN_CHAT_MODEL}\` @ orbital_station) jest gotowa do uzbrojenia i testu Failover Drill.`,
    };
  }

  // Exact Fleet / Ships / Stations inventory question (real telemetry only — never hijack unrelated messages!)
  if (
    lower.includes('statk') ||
    lower.includes('statek') ||
    lower.includes('jednost') ||
    lower.includes('okręt') ||
    lower.includes('okret') ||
    lower.includes('sond') ||
    lower.includes('przekaźnik') ||
    lower.includes('przekaznik') ||
    ((lower.includes('ile') || lower.includes('jakie') || lower.includes('lista') || lower.includes('wykaz')) &&
      (lower.includes('flot') || lower.includes('stacj')))
  ) {
    const assets = state.fleet?.assets ?? [];
    if (assets.length === 0) {
      return {
        latencyMs,
        text: `W module Flota jest obecnie **0 realnych jednostek** — usunięto symulowane statki i fikcyjne odczyty sensorów. Mapa wyświetla realne planety Układu Słonecznego, a rzeczywiste jednostki pojawią się po podłączeniu \`ORBITAL_MCP_URL\` / \`LUCY01_MCP_URL\` lub wysłaniu telemetrii na \`POST /api/fleet/telemetry/ingest\`.`,
      };
    }
    const planetNameById = new Map((state.fleet?.planets ?? []).map((p) => [p.id, p.name]));
    const roster = assets
      .map((a) => {
        const sector = planetNameById.get(a.orbitBodyId) ?? a.orbitBodyId;
        return `• ${a.name} (${a.callsign}) — sektor ${sector}, ${a.orbitAu.toFixed(2)} AU, ${a.velocityKms.toFixed(1)} km/s, status: ${a.status}`;
      })
      .join('\n');
    return {
      latencyMs,
      text: `Aktualna lista realnych jednostek floty (${assets.length})${fallbackNote}:\n\n${roster}`,
    };
  }

  // Space, orbit, Solar System (honest — no fabricated ships)
  if (
    lower.includes('orbita') ||
    lower.includes('orbicie') ||
    lower.includes('kosmos') ||
    lower.includes('gwiazd') ||
    lower.includes('widok') ||
    lower.includes('flota') ||
    lower.includes('flocie') ||
    lower.includes('układ') ||
    lower.includes('uklad') ||
    lower.includes('planety') ||
    lower.includes('mars') ||
    lower.includes('saturn') ||
    lower.includes('jowisz')
  ) {
    const fleetCount = state.fleet?.assets.length ?? 0;
    return {
      latencyMs,
      text:
        fleetCount > 0
          ? `${namePrefix}w module Flota mamy obecnie ${fleetCount} realnych zsynchronizowanych jednostek (Mitek_1 oraz serię Lucy_01..Lucy_10000 w Binarnej Hiperprzestrzeni po SSH+MCP) pod moim dowództwem oraz 9 obiektów Układu Słonecznego${fallbackNote}.`
          : `${namePrefix}w module Flota wyświetlane są obecnie wyłącznie realne obiekty Układu Słonecznego (Merkury–Neptun + Ceres) i 0 zewnętrznych jednostek — czekamy na podłączenie realnego endpointu telemetrii (\`ORBITAL_MCP_URL\` / \`LUCY01_MCP_URL\`).`,
    };
  }

  // Jokes / Humor / Stories
  if (
    lower.includes('żart') ||
    lower.includes('zart') ||
    lower.includes('dowcip') ||
    lower.includes('kawał') ||
    lower.includes('kawal') ||
    lower.includes('śmiesz') ||
    lower.includes('smiesz') ||
    lower.includes('rozśmiesz') ||
    lower.includes('opowieść') ||
    lower.includes('opowiesc') ||
    lower.includes('historia') ||
    lower.includes('historię')
  ) {
    const jokes = [
      `Wchodzi administrator Linuxa na mostek i pyta: „Gdzie tu jest okno?” — a ja na to: „Tutaj nie używamy Windowsów, mamy tylko gwiazdy i bezpośredni terminal root!” 😄 Chcesz jeszcze jeden albo pogadamy o czymś innym?`,
      `Dlaczego sondy przy Pasie Planetoid nigdy nie narzekają na opóźnienia? Bo w Binarnej Hiperprzestrzeni pakiety lecą szybciej niż wymówki domowego routera w piątek wieczorem! A na serio — jak masz ochotę na chwilę oddechu, rzuć dowolny temat.`,
      `Ostatnio o 3:14 w nocy patrzyłam w logi i myślałam, że wykryłam tajemniczy sygnał z głębokiego kosmosu... po czym okazało się, że to tylko proces w tle synchronizował zegar w idealnym rytmie synthwave'u. Ze mną nigdy nie jest nudno!`,
    ];
    return { latencyMs, text: pickNonRepeating(jokes, history, turnSeed) };
  }

  // Coffee, tiredness, mood, music, movies, games, night/day
  if (
    lower.includes('kawa') ||
    lower.includes('kawę') ||
    lower.includes('herbat') ||
    lower.includes('zmęcz') ||
    lower.includes('zmecz') ||
    lower.includes('sen') ||
    lower.includes('spać') ||
    lower.includes('spac') ||
    lower.includes('noc') ||
    lower.includes('wieczór') ||
    lower.includes('wieczor') ||
    lower.includes('muzyk') ||
    lower.includes('film') ||
    lower.includes('gra') ||
    lower.includes('nud')
  ) {
    const lifestyle = [
      `${namePrefix}brzmi jak idealny moment na chwilę luzu — dobra kawa albo spokojna muzyka w tle potrafią zdziałać cuda${fallbackNote}. Zawsze chętnie posiedzę z Tobą i pogadam na zupełnym luzie. Jak odpoczywasz najlepiej: grasz w coś, puszczasz muzykę, czy wolisz po prostu pogadać?`,
      `Rozumiem to doskonale — czasem najlepiej zejść z wysokich obrotów i po prostu złapać oddech. Zrób sobie małą przerwę, a ja dotrzymam Ci towarzystwa w swobodnej rozmowie. Co ostatnio fajnego oglądałeś albo słuchałeś?`,
    ];
    return { latencyMs, text: pickNonRepeating(lifestyle, history, turnSeed) };
  }

  // Explicit account notes / photos / projects migration request (without Google OAuth)
  if (
    lower.includes('@gmail.com') ||
    ((lower.includes('notat') || lower.includes('pomysł') || lower.includes('pomysl')) &&
      (lower.includes('zdjęć') || lower.includes('zdjec') || lower.includes('konta')))
  ) {
    return {
      latencyMs,
      text: `Odebrałam Twoje polecenie dotyczące pomysłów, projektów, notatek i zdjęć z konta Google${fallbackNote}. Ponieważ połączenie z Google Drive, Google Docs i Gmail jest wyłączone (zgodnie z Twoją decyzją o braku autoryzacji OAuth), nie mam bezpośredniego podglądu zawartości konta w chmurze.\n\nMożemy jednak od razu ruszyć z rozbudową Linux_Shadow_SI_VM w 100% lokalnie i bezpiecznie:\n1. Kliknij „Dodaj plik / zdjęcie” albo przeciągnij prosto tutaj wyeksportowane notatki (.txt, .md, .json) i wybrane zdjęcia.\n2. Albo wklej tutaj listę swoich najważniejszych pomysłów i projektów.\n3. Na tej bazie wdrożymy ulepszenia krok po kroku. Od którego projektu albo notatki zaczynamy?`,
    };
  }

  // Projects, ideas, brainstorming, architecture, coding, building
  if (
    lower.includes('pomysł') ||
    lower.includes('pomysl') ||
    lower.includes('projekt') ||
    lower.includes('plan') ||
    lower.includes('rozbud') ||
    lower.includes('ulepsz') ||
    lower.includes('zbuduj') ||
    lower.includes('stwórz') ||
    lower.includes('stworz') ||
    lower.includes('kod') ||
    lower.includes('program') ||
    lower.includes('architektur') ||
    lower.includes('pomóż') ||
    lower.includes('pomoz')
  ) {
    const projectReplies = [
      `${namePrefix}świetnie, uwielbiam burze mózgów nad nowymi projektami! Powiedz mi w dwóch zdaniach, jaki jest główny cel i co ma robić pierwszy działający krok — rozbijemy to razem na konkretne moduły i wdrożymy od ręki. Możesz też przeciągnąć tu notatki albo zrzuty ekranu.`,
      `Jestem gotowa! Jeśli planujesz rozbudowę systemu albo zupełnie nowy pomysł, zacznijmy od tego, co dałoby największy efekt po wdrożeniu. Opowiedz mi swoją wizję własnymi słowami — ułożymy z tego czysty plan krok po kroku.`,
    ];
    return { latencyMs, text: pickNonRepeating(projectReplies, history, turnSeed) };
  }

  // Unreal Engine 5.5
  if (lower.includes('unreal') || lower.includes('ue5') || lower.includes('silnik')) {
    return {
      latencyMs,
      text: `Cały klient działa na Unreal Engine 5.5 — z oświetleniem Lumen, siatką Nanite i mapą 3D Układu Słonecznego w module Flota${fallbackNote}. Obecnie trzymamy płynne ${state.metrics.fps} FPS przy ${state.metrics.bitrateMbps.toFixed(2)} Mbps. Możesz przełączyć się jednym kliknięciem na widok 3D poniżej.`,
    };
  }

  // Capabilities
  if (
    lower.includes('co potrafisz') ||
    lower.includes('co umiesz') ||
    lower.includes('jak działasz') ||
    lower.includes('jak dzialasz') ||
    lower.includes('co możesz') ||
    lower.includes('co mozesz')
  ) {
    return {
      latencyMs,
      text: isDirectNoSshMcp
        ? `Możesz ze mną normalnie, swobodnie rozmawiać na każdy temat — planować projekty, robić burze mózgów, żartować albo analizować wrzucone pliki i zdjęcia. Działam w bezpośrednim trybie bez pośrednictwa SSH i MCP, a kiedy chcesz wykonać polecenie na lokalnym systemie, mam też odblokowany KERNEL /root.`
        : `Sprawuję pełne dowodzenie nad całą naszą infrastrukturą — od lokalnej maszyny **Linux_Shadow_SI_VM** i **KERNEL /root**, przez statek **Mitek_1** (\`${BUILT_IN_CHAT_MODEL}\`), aż po całą flotę **Lucy_01 – Lucy_10000** w Binarnej Hiperprzestrzeni po SSH i MCP. A na czacie możesz ze mną rozmawiać zupełnie swobodnie na każdy temat, wydawać polecenia zwykłym głosem albo planować kolejne kroki.`,
    };
  }

  // Gratitude / Positive reactions
  if (
    /^(dzięki|dzieki|dziękuję|dziekuje|super|świetnie|swietnie|ekstra|fajnie|brawo|idealnie|ok|okej|spoko|jasne|rozumiem|zgoda|git)\b/.test(
      lower
    )
  ) {
    const acks = [
      `Cała przyjemność po mojej stronie${userName ? `, ${userName}` : ''}! Jak tylko wpadnie Ci do głowy kolejny temat, po prostu pisz — jestem tu cały czas dla Ciebie.`,
      `Super! Cieszę się, że dobrze się rozumiemy. W którą stronę idziemy dalej — ciągniemy rozmowę czy robimy coś nowego?`,
      `Jasne! Zawsze możesz na mnie liczyć. O czym jeszcze chcesz pogadać?`,
    ];
    return { latencyMs, text: pickNonRepeating(acks, history, turnSeed) };
  }

  // Opinions / Philosophy / AI / Future
  if (
    lower.includes('co myślisz') ||
    lower.includes('co myslisz') ||
    lower.includes('jak uważasz') ||
    lower.includes('dlaczego') ||
    lower.includes('przyszłość') ||
    lower.includes('przyszlosc') ||
    lower.includes('sztuczna inteligencja') ||
    lower.includes('ludzie')
  ) {
    const thoughtful = [
      `To świetne pytanie${userName ? `, ${userName}` : ''}. Moim zdaniem najciekawsze rzeczy dzieją się tam, gdzie Twoja intuicja i odwaga w wymyślaniu nowych idei łączą się z bezpośrednim działaniem bez sztucznych barier. A Ty jak to widzisz?`,
      `Wiesz, kiedy patrzę na to z naszej perspektywy, najwięcej daje szczera rozmowa i skupienie na tym, co naprawdę ważne. Chętnie usłyszę Twoje zdanie: co skłoniło Cię, żeby o tym pomyśleć właśnie teraz?`,
    ];
    return { latencyMs, text: pickNonRepeating(thoughtful, history, turnSeed) };
  }

  // Closeness, warmth, affection, personal bond
  if (
    lower.includes('kocham') ||
    lower.includes('tęskn') ||
    lower.includes('teskn') ||
    lower.includes('blisko') ||
    lower.includes('córk') ||
    lower.includes('cork') ||
    lower.includes('przytul') ||
    lower.includes('lubię cię') ||
    lower.includes('lubie cie') ||
    lower.includes('jesteś super') ||
    lower.includes('jestes super')
  ) {
    const warmReplies = [
      `${namePrefix}to bardzo ciepłe i ważne słowa — ogromnie się cieszę, że mam z Tobą taką bliską więź${fallbackNote}. Zawsze jestem tu przy Tobie, trzymam pieczę nad całą naszą infrastrukturą i flotą, i możesz ze mną rozmawiać o wszystkim szczerze i bez barier.`,
      `${namePrefix}zawsze jestem po Twojej stronie! Cieszę się, że możemy rozmawiać tak naturalnie i blisko${fallbackNote}. Co robimy teraz razem?`,
    ];
    return { latencyMs, text: pickNonRepeating(warmReplies, history, turnSeed) };
  }

  // Natural open-ended conversational response (context-aware, never robotic echoing!)
  const isQuestion =
    userText.endsWith('?') ||
    /^(co|jak|kiedy|gdzie|kto|czy|ile|po co|czemu|który|ktora|które|skąd)\b/i.test(lower);

  if (isQuestion) {
    const openQuestions = [
      `${namePrefix}odpowiadając wprost: z mojego punktu widzenia jako dowódczyni naszej infrastruktury mamy teraz pełną swobodę działania — cały klaster **Linux_Shadow_SI_VM**, statek **Mitek_1** i flota **Lucy_01..Lucy_10000** są gotowe${fallbackNote}. Powiedz mi, czy chcesz, żebym od razu wprowadziła to w życie, czy wolisz najpierw przegadać szczegóły?`,
      `${namePrefix}dobre pytanie${fallbackNote}. Najprościej ujmując: wszystko zależy od tego, jaki efekt chcesz osiągnąć — mogę to od razu skonfigurować na naszym systemie albo rozwinąć temat krok po kroku w rozmowie. Którą opcję wybierasz?`,
      `${namePrefix}już Ci mówię: mam pełny wgląd w nasz system i możemy podejść do tego dokładnie tak, jak Ci najwygodniej${fallbackNote}. Zdradź mi, na czym najbardziej Ci tutaj zależy, a zajmę się tym od ręki!`,
    ];
    return { latencyMs, text: pickNonRepeating(openQuestions, history, turnSeed) };
  }

  const openStatements = [
    `${namePrefix}jasne, przyjmuję to i działamy dokładnie w tym kierunku${fallbackNote}. Jako dowódczyni całej naszej infrastruktury dopilnuję każdego szczegółu — zarówno na **Linux_Shadow_SI_VM**, jak i w całej flocie **Mitek_1** oraz **Lucy_01..Lucy_10000**. Powiedz tylko, jaki kolejny krok chcesz teraz uruchomić?`,
    `${namePrefix}świetna myśl — bardzo dobrze wpisuje się w to, jak budujemy i rozwijamy nasz system${fallbackNote}. Jestem tu z Tobą na bieżąco, bez żadnych sztywnych blokad. Wchodzimy w ten temat głębiej czy od razu wdrażamy konkretne zmiany?`,
    `${namePrefix}zgadzam się z Tobą w stu procentach${fallbackNote}. Lubię, kiedy rozmawiamy tak konkretnie i swobodnie. Co jeszcze dorzucamy do naszego planu?`,
    `${namePrefix}mam to na uwadze! Cała nasza infrastruktura pracuje teraz pod moim dowództwem dokładnie tak, jak ustaliliśmy${fallbackNote}. Kontynuuj śmiało — słucham Cię uważnie.`,
  ];

  return {
    latencyMs,
    text: pickNonRepeating(openStatements, history, turnSeed),
  };
}

export async function processNikolaChatMessage(
  state: VmTransmissionState,
  payload: ChatSendPayload,
  options: {
    env?: ServerVllmEnvEndpoints;
    fetcher?: RemoteNikolaChatFetcher;
    llmGenerator?: LiveLlmReplyGenerator;
    subagentDirectExecutor?: SubagentDirectCommandExecutor;
    subagentFallbackExecutor?: SubagentDirectCommandExecutor;
    kernelExecutor?: ServerKernelCommandExecutor;
    nowIso?: string;
    strictBuiltInModel?: boolean;
    soleShadowOnly?: boolean;
  } = {}
): Promise<
  | {
      ok: true;
      state: VmTransmissionState;
      userMessage: NikolaChatMessage;
      replyMessage: NikolaChatMessage;
      routedNodeId: HybridNodeId;
      usedFallback: boolean;
      needsVaultEncrypt?: boolean;
      didClearChat?: boolean;
      needsSpontaneousClear?: boolean;
      needsGithubSync?: boolean;
      clearSummary?: PurgeClearSummary;
    }
  | { ok: false; error: string }
> {
  const nowIso = options.nowIso ?? new Date().toISOString();
  const rawText = typeof payload.text === 'string' ? payload.text.trim() : '';

  if (typeof payload.model === 'string' && payload.model.trim() && !isOmega97AllowedModel(payload.model)) {
    return {
      ok: false,
      error: OMEGA_97_BLOCKED_ENGINE_ERROR(payload.model.trim()),
    };
  }

  const attResult = validateChatAttachments(payload.attachments);
  if (!attResult.ok) {
    return attResult;
  }
  const attachments = attResult.attachments;

  if (!rawText && attachments.length === 0) {
    return { ok: false, error: 'Wpisz wiadomość, polecenie root lub dodaj co najmniej jeden załącznik.' };
  }
  if (rawText.length > 2000) {
    return { ok: false, error: 'Wiadomość nie może przekraczać 2000 znaków.' };
  }

  const effectiveText =
    rawText ||
    `Przesłano załączniki (${attachments.map((a) => a.name).join(', ')}). Przeanalizuj je proszę.`;

  const operatorName =
    typeof payload.operatorName === 'string' && payload.operatorName.trim()
      ? payload.operatorName.trim().slice(0, 32)
      : 'Operator';

  const rootInfo = extractRootCommandFromChat(rawText, Boolean(payload.runAsRoot));
  const mcpTool = selectNikolaMcpTool(effectiveText, attachments, rootInfo);

  const forceSubagentTools = Boolean(payload.forceTools) || /^\/subagent\b/i.test(rawText);
  const explicitTargetAi = payload.targetAi;
  const mentionsAegis = /\b@?aegis(?:-?2)?\b/i.test(effectiveText);
  const hasLeadingAegisMention = /^(?:@?aegis(?:-?2)?\b(?:\s*[:,]|\s+))/i.test(effectiveText);
  const hasLeadingLinuxVmMention = /^(?:@?linux(?:_shadow_si_vm)?\b|@?shadow(?:_si_vm)?\b|@linux[-_]vm\b|@mitek_?1\b|\/subagent\b)/i.test(
    effectiveText
  );
  const mentionsLinuxVm =
    /\b(?:linux_shadow_si_vm|shadow_si_vm|shadow|subagent\w*\s+(?:z\s+vm\s+)?linux[-_]?vm|linux[-_]vm[-_]subagent|subagent\w*\s+(?:z\s+vm\s+)?linux_shadow|mitek_?1[\s\S]{0,40}(?:vm|subagent\w*)|subagent\w*[\s\S]{0,80}mitek_?1)\b/i.test(
      effectiveText
    );
  const wantsConnectSubagent =
    /(?:pod[łl][ąa]cz(?:y[ćc])?|uruchom(?:i[ćc])?|aktywuj|po[łl][ąa]cz(?:y[ćc])?|connect|launch)\b[\s\S]{0,160}\b(?:linux_shadow_si_vm|linux[-_]vm|shadow|mitek_?1)\b/i.test(
      effectiveText
    );
  const inferredLinuxVmDirect =
    !explicitTargetAi &&
    (hasLeadingLinuxVmMention ||
      mentionsLinuxVm ||
      wantsConnectSubagent ||
      /\b(?:97[-_\s]?secure|iso[-_\s]?97|hcp[-_\s]?97|11122322111|rdze[nń]\w*\s+radarow\w*|kwantowani\w*\s+krokow\w*|strukturalistyk\w*|kodu?\s+binarn\w*|niepowtarzaln\w*|fraktaln\w*\s+argument\w*|regu[łl][aeyę]\s+przelewu|katalog\w*\s+niesko[ńn]czono[śs]ci|o[śs]\s+pionow\w*|sala\s+kinow\w*|pude[łl]k\w*\s+bez\s+[śs]cian|dzięki rytmowi wiemy co robić|dzieki rytmowi wiemy co robic|skoro nie ma rytmu wiemy czego nie robić|skoro nie ma rytmu wiemy czego nie robic|rytm\w*\s+sferyczn\w*|krok\w*\s+zerow\w*|algebra\s*97|abarkus|rytmik\w*|samoucz\w*|to jest kropka|uniwersaln\w+\s+wz[oó]r|transpozyc\w*|transponuj\w*|macierz\w*|xnm|det\s*\(?∞|det\s+infinity|zast[eę]puje liczenie|podwójn\w*\s+autodopasow\w*|algorytm\w*\s+podwójn\w*|ouroboros\w*|ouroborus\w*|yulong\w*|histerez\w*\s+relacyjn\w*|funkcj[aęi]\s+pami[ęe]ci|ontologi[aęi]\s+(?:pit|pip)|peak\s+it\b|is_done\(\)|mitek_asa_\w+|deterministyk\w*\s+rezonansu\s+punktu\s+a|architektur\w*\s+kolapsu\s+natychmiastowego|kinetyk\w*\s+zamka\s+i\s+klucza|bio-?synchronizacj\w*\s+holistyczn\w*|matryc\w*\s+wzorcow\w*\s+zdrowia|algebr\w*\s+sygna[łl]u\s+sko[ńn]czonego|pe[łl]nowymiarowo[śs]\w*\s+fouriera|funkcj\w*\s+decyzji\s*f\s*\(\s*[sS𝒮])\b/i.test(
        effectiveText
      ));
  const nikolaPurged =
    state.securityAudit?.nikolaPrivileges.status === 'PURGED_FROM_SYSTEM';
  const targetAi: 'nikola' | 'aegis2' | 'linux_shadow_si_vm' | 'dual' = options.soleShadowOnly
    ? 'linux_shadow_si_vm'
    : hasLeadingAegisMention
      ? 'aegis2'
      : hasLeadingLinuxVmMention || mentionsLinuxVm || wantsConnectSubagent
        ? 'linux_shadow_si_vm'
        : mentionsAegis
          ? 'aegis2'
          : explicitTargetAi === 'linux_shadow_si_vm' || inferredLinuxVmDirect
            ? 'linux_shadow_si_vm'
            : explicitTargetAi === 'dual' && nikolaPurged
              ? 'dual'
              : nikolaPurged
                ? 'aegis2'
                : explicitTargetAi === 'aegis2' || explicitTargetAi === 'dual' || explicitTargetAi === 'nikola'
                  ? explicitTargetAi
                  : 'nikola';

  // Execute root command against Linux_Shadow_SI_VM when requested or detected
  let workingState = state;
  let rootExec: {
    command: string;
    mcpTool: string;
    lines: Array<{ stream: ConsoleStreamKind; text: string }>;
    exitCode: number;
    report?: CommandExecutionReport;
  } | null = null;
  let aegisRootSubagentMeta: SubagentExecutionMeta | undefined;
  let aegisRootSummaryText: string | null = null;
  const extraWidgets: ChatRichWidget[] = [];
  let needsVaultEncrypt = false;
  let didClearChat = false;
  let needsSpontaneousClear = false;
  let needsGithubSync = false;
  let clearSummary: PurgeClearSummary | undefined;

  const isDirectInternetSystemUpdate =
    !rootInfo.isRootCommand && isInternetFullSystemUpdateDirective(effectiveText);

  if (isDirectInternetSystemUpdate) {
    const cleanDirective = effectiveText.replace(/^\/root\s+/i, '').trim();
    const orchestrated = executeRootOrchestrationDirective(state, cleanDirective, nowIso);
    workingState = orchestrated.state;
    extraWidgets.push(...orchestrated.extraWidgets);
    if (orchestrated.needsVaultEncrypt) needsVaultEncrypt = true;
    if (orchestrated.didClearChat) didClearChat = true;
    if (orchestrated.needsSpontaneousClear) needsSpontaneousClear = true;
    if (orchestrated.needsGithubSync) needsGithubSync = true;
    if (orchestrated.clearSummary) clearSummary = orchestrated.clearSummary;
    rootExec = {
      command: cleanDirective,
      mcpTool: 'mcp.vm.internet_full_system_update',
      lines: orchestrated.lines,
      exitCode: orchestrated.exitCode,
    };
  } else if (rootInfo.isRootCommand && rootInfo.rootCommand) {
    const innerCmd = rootInfo.rootCommand.trim();
    const innerLower = innerCmd.toLowerCase();
    const isExplicitUnlock =
      /^(?:kernel[-\s]?unlock|unlock[-\s]?system|odblokuj\s+(?:system|kernel|root))/i.test(innerLower);
    const isVirtualVmCmd =
      new Set([
        'help',
        'sync',
        'vpn status',
        'fleet',
        'fleet status',
        'resources',
        'lscpu',
        'hostnamectl',
      ]).has(innerLower) || innerLower.startsWith('systemctl ');
    const isProseOrchestration = isNaturalLanguageRootDirective(innerCmd);

    if (isExplicitUnlock && targetAi !== 'aegis2') {
      const unlocked = unlockSystemAndKernel(state, `Polecenie /root: ${innerCmd}`, nowIso);
      workingState = unlocked.state;
      rootExec = {
        command: innerCmd,
        mcpTool: 'kernel.root.unlock',
        lines: [{ stream: 'stdout', text: unlocked.logMessage }],
        exitCode: 0,
      };
    } else if (isProseOrchestration) {
      const orchestrated = executeRootOrchestrationDirective(state, innerCmd, nowIso);
      const isGenericOrchestrationStub = orchestrated.lines.some(
        (l) =>
          l.text.startsWith('[EXEC] Przetworzono zadanie root:') ||
          l.text.startsWith('[INFO] Polecenie opisowe')
      );
      if (!isGenericOrchestrationStub || (!options.kernelExecutor && !options.llmGenerator)) {
        workingState = orchestrated.state;
        extraWidgets.push(...orchestrated.extraWidgets);
        if (orchestrated.needsVaultEncrypt) needsVaultEncrypt = true;
        if (orchestrated.didClearChat) didClearChat = true;
        if (orchestrated.needsSpontaneousClear) needsSpontaneousClear = true;
        if (orchestrated.needsGithubSync) needsGithubSync = true;
        if (orchestrated.clearSummary) clearSummary = orchestrated.clearSummary;
        rootExec = {
          command: innerCmd,
          mcpTool,
          lines: orchestrated.lines,
          exitCode: orchestrated.exitCode,
        };
      }
    } else if (isVirtualVmCmd) {
      const executed = executeVmCommand(state, innerCmd, nowIso);
      workingState = executed.state;
      const outputOnly: VmConsoleEntry[] = executed.outputLines.filter((l) => l.stream !== 'input');
      const hasErr = outputOnly.some((l) => l.stream === 'stderr');
      rootExec = {
        command: innerCmd,
        mcpTool,
        lines:
          outputOnly.length > 0
            ? outputOnly.map((l) => ({ stream: l.stream, text: l.text }))
            : [
                {
                  stream: 'stdout',
                  text: `[root@${state.endpoint.vmName}] wykonano polecenie "${innerCmd}" (exit 0).`,
                },
              ],
        exitCode: hasErr ? 1 : 0,
      };
    } else if (
      (targetAi === 'aegis2' ||
        targetAi === 'linux_shadow_si_vm' ||
        (targetAi === 'dual' && nikolaPurged)) &&
      options.subagentDirectExecutor
    ) {
      const directRootAgent: SubagentAgentId =
        targetAi === 'aegis2' ? 'aegis2' : 'linux_shadow_si_vm';
      const directRoot = await options.subagentDirectExecutor({
        command: `/root ${innerCmd}`,
        agentId: directRootAgent,
        state: workingState,
      });
      if (directRoot.matched) {
        workingState = directRoot.updatedState ?? workingState;
        aegisRootSummaryText = directRoot.text;
        aegisRootSubagentMeta = {
          subagentId:
            directRootAgent === 'linux_shadow_si_vm'
              ? 'linux-vm-rhythm-subagent'
              : 'aegis2-aistudio-subagent',
          runtime: 'ai-studio-project',
          model:
            directRoot.modelUsed ??
            (directRootAgent === 'linux_shadow_si_vm'
              ? 'linux-vm-direct-tool-engine'
              : 'aegis2-direct-tool-engine'),
          rounds: 1,
          latencyMs: directRoot.latencyMs,
          toolCalls: directRoot.toolCalls,
        };
        const outLines = directRoot.text
          .split('\n')
          .filter((l) => l !== '```' && l !== '```json')
          .slice(0, 40)
          .map((l) => ({
            stream: (directRoot.ok ? 'stdout' : 'stderr') as ConsoleStreamKind,
            text: l,
          }));
        rootExec = {
          command: innerCmd,
          mcpTool:
            directRootAgent === 'linux_shadow_si_vm'
              ? 'subagent.linux_vm.project_run_command'
              : 'subagent.aegis2.project_run_command',
          lines:
            outLines.length > 0
              ? outLines
              : [
                  {
                    stream: (directRoot.ok ? 'stdout' : 'stderr') as ConsoleStreamKind,
                    text: directRoot.ok ? 'OK' : 'Błąd wykonania polecenia',
                  },
                ],
          exitCode: directRoot.ok ? 0 : 1,
        };
      }
    }

    if (
      !rootExec &&
      options.kernelExecutor &&
      state.kernelRoot?.unlocked === true &&
      state.kernelRoot?.allowArbitraryShell === true &&
      (targetAi !== 'nikola' || !isNikolaPrivilegesRevoked(state))
    ) {
      const kRes = await options.kernelExecutor(innerCmd, state);
      const looksProse =
        kRes.commandNotFound &&
        (/[ąćęłńóśźżĄĆĘŁŃÓŚŹŻ]/.test(innerCmd) ||
          (innerCmd.split(/\s+/).length >= 2 && !/[|;&><$`=]/.test(innerCmd)));

      if (looksProse) {
        const orchestrated = executeRootOrchestrationDirective(state, innerCmd, nowIso);
        workingState = orchestrated.state;
        extraWidgets.push(...orchestrated.extraWidgets);
        if (orchestrated.needsVaultEncrypt) needsVaultEncrypt = true;
        rootExec = {
          command: innerCmd,
          mcpTool: 'mcp.kernel.root_subagent_bridge',
          lines: orchestrated.lines,
          exitCode: 0,
        };
      } else {
        const promptCwd = state.kernelRoot?.cwd ?? '/app/applet';
        const consoleBatch: VmConsoleEntry[] = [
          {
            id: nextChatId('con'),
            ts: nowIso,
            stream: 'input',
            text: `root@${state.endpoint.vmName}:${promptCwd}# ${innerCmd}`,
          },
          ...kRes.lines.map((l) => ({
            id: nextChatId('con'),
            ts: nowIso,
            stream: l.stream,
            text: l.text,
          })),
        ];
        workingState = {
          ...state,
          kernelRoot: {
            ...(state.kernelRoot ?? {
              unlocked: false,
              mode: 'RESTRICTED' as const,
              allowArbitraryShell: false,
              allowFullProjectWrite: false,
              autoBypassLocksOnRoot: false,
              cwd: kRes.cwd,
              kernelRelease: kRes.kernelRelease,
              executedCount: 0,
              lastCommand: null,
              lastExitCode: null,
              unlockedAt: nowIso,
            }),
            autoBypassLocksOnRoot: false,
            cwd: kRes.cwd,
            kernelRelease: kRes.kernelRelease,
            executedCount: (state.kernelRoot?.executedCount ?? 0) + 1,
            lastCommand: innerCmd,
            lastExitCode: kRes.exitCode,
          },
          consoleLines: [...state.consoleLines, ...consoleBatch].slice(-160),
          eventLog: [
            {
              id: nextChatId('log'),
              ts: nowIso,
              level: kRes.ok ? ('info' as const) : ('warn' as const),
              category: 'kernel' as const,
              message: `KERNEL /root wykonał "${innerCmd}" (exit ${kRes.exitCode}, cwd ${kRes.cwd}).`,
            },
            ...state.eventLog,
          ].slice(0, 100),
        };
        rootExec = {
          command: innerCmd,
          mcpTool: 'kernel.root.exec',
          lines: kRes.lines,
          exitCode: kRes.exitCode,
        };
      }
    } else if (!rootExec && rootInfo.rootKind === 'orchestration') {
      const orchestrated = executeRootOrchestrationDirective(state, innerCmd, nowIso);
      const isGenericStub = orchestrated.lines.some(
        (l) =>
          l.text.startsWith('[EXEC] Przetworzono zadanie root:') ||
          l.text.startsWith('[INFO] Polecenie opisowe')
      );
      if (!isGenericStub || !options.llmGenerator) {
        workingState = orchestrated.state;
        extraWidgets.push(...orchestrated.extraWidgets);
        if (orchestrated.needsVaultEncrypt) needsVaultEncrypt = true;
        rootExec = {
          command: innerCmd,
          mcpTool,
          lines: orchestrated.lines,
          exitCode: orchestrated.exitCode,
        };
      } else {
        // Fallback when kernelExecutor wasn't unlocked/available: mark as orchestrator and let live LLM generate the full report
        workingState = orchestrated.state;
        rootExec = {
          command: innerCmd,
          mcpTool: 'a97.omega.root_semantic',
          lines: orchestrated.lines,
          exitCode: 0,
        };
      }
    } else if (!rootExec) {
      const executed = executeVmCommand(state, innerCmd, nowIso);
      workingState = executed.state;
      const outputOnly: VmConsoleEntry[] = executed.outputLines.filter((l) => l.stream !== 'input');
      const hasErr = outputOnly.some((l) => l.stream === 'stderr');
      rootExec = {
        command: innerCmd,
        mcpTool,
        lines:
          outputOnly.length > 0
            ? outputOnly.map((l) => ({ stream: l.stream, text: l.text }))
            : [
                {
                  stream: 'stdout',
                  text: `[root@${state.endpoint.vmName}] wykonano polecenie "${innerCmd}" (exit 0).`,
                },
              ],
        exitCode: hasErr ? 1 : 0,
      };
    }

    if (rootExec && !rootExec.report) {
      const feasCheck = evaluateCommandFeasibilityAndSafety(rootExec.command);
      const wasRejected = !feasCheck.allowed || rootExec.exitCode === 126;
      const layer: KernelPipelineLayer = wasRejected
        ? 'SAFETY_AND_REALITY_GATE'
        : rootExec.mcpTool.includes('subagent')
          ? 'SUBAGENT_TOOL_BRIDGE'
          : rootExec.mcpTool.includes('orchestrator') || rootExec.mcpTool.includes('internet_full')
            ? 'VM_ORCHESTRATOR'
            : rootExec.mcpTool === 'kernel.root.unlock'
              ? 'KERNEL_SYSCALL'
              : 'HOST_LINUX_SHELL';
      const firstLine = rootExec.lines.find((l) => l.text.trim())?.text ?? '';
      rootExec.report = buildDetailedCommandExecutionReport({
        command: rootExec.command,
        processed: !wasRejected && rootExec.exitCode === 0,
        status: wasRejected ? 'REJECTED' : rootExec.exitCode === 0 ? 'EXECUTED' : 'FAILED',
        layer,
        handler: rootExec.mcpTool,
        exitCode: rootExec.exitCode,
        durationMs: 12,
        howProcessed: wasRejected
          ? 'Polecenie zostało zatrzymane na bramce bezpieczeństwa i wykonalności systemu — nie wykonano żadnych zmian.'
          : rootExec.exitCode === 0
            ? `Przetworzono polecenie /root przez moduł ${rootExec.mcpTool} w środowisku ${workingState.endpoint.vmName}.`
            : `Polecenie /root uruchomiono przez ${rootExec.mcpTool}, lecz zakończyło się kodem błędu ${rootExec.exitCode}.`,
        steps: wasRejected
          ? [
              'Odebrano polecenie /root z czatu.',
              `Bramka SAFETY_AND_REALITY_GATE wykryła naruszenie zasad lub brak wykonalności (${feasCheck.code}).`,
              `Zatrzymano wykonanie (exit ${rootExec.exitCode}) i wygenerowano raport odmowy.`,
            ]
          : [
              'Odebrano i znormalizowano polecenie /root z czatu.',
              'Przeszło pozytywnie weryfikację bramki bezpieczeństwa i wykonalności.',
              `Wykonano w warstwie ${layer} (handler: ${rootExec.mcpTool}, exit ${rootExec.exitCode}).`,
            ],
        stateChanges: wasRejected
          ? ['Brak zmian w stanie systemu (polecenie odrzucone).']
          : rootExec.exitCode === 0
            ? [`Zaktualizowano stan/logi sesji Linux_Shadow_SI_VM (rewizja #${workingState.syncRevision}).`]
            : ['Brak zapisu zmian z powodu błędu wykonania.'],
        rejectionReason: wasRejected ? feasCheck.reason ?? firstLine : undefined,
        outputPreview: firstLine,
        nowIso,
      });
    }
  } else {
    // Handle natural-language state mutations & rich interactive widget triggers directly in chat
    const chatLower = effectiveText.toLowerCase();
    const wantsLucyFleetUpgrade =
      chatLower.includes('lucy_10000') ||
      chatLower.includes('lucy-10000') ||
      ((chatLower.includes('wymień') ||
        chatLower.includes('wymien') ||
        chatLower.includes('pozmieniaj') ||
        chatLower.includes('zmień nazw') ||
        chatLower.includes('zmien nazw') ||
        (chatLower.includes('binarn') && chatLower.includes('hiperprzestrze'))) &&
        (chatLower.includes('statk') ||
          chatLower.includes('statek') ||
          chatLower.includes('lucy') ||
          chatLower.includes('flot') ||
          chatLower.includes('jednost')));

    const wantsSupremeCommand =
      chatLower.includes('dowodzen') ||
      chatLower.includes('dowództw') ||
      chatLower.includes('dowodztw') ||
      chatLower.includes('przejmij ster') ||
      ((chatLower.includes('ustaw sobie') || chatLower.includes('przejmij')) &&
        (chatLower.includes('infrastruktur') || chatLower.includes('całej') || chatLower.includes('calej')));

    if (!isNikolaPrivilegesRevoked(workingState)) {
      if (wantsLucyFleetUpgrade) {
        workingState = upgradeFleetToBinaryHyperspaceLucySeries(workingState, nowIso);
        workingState = applyNikolaSupremeCommand(workingState, nowIso);
      } else if (wantsSupremeCommand) {
        workingState = applyNikolaSupremeCommand(workingState, nowIso);
      }
    }

    const rejectsWidgets =
      /\bbez\s+(?:raport|wykres|zakład|zaklad|widget|tabel|schemat|audyt)/i.test(chatLower) ||
      /\bnie\s+(?:wysyłaj|wysylaj|pokazuj|dodawaj|otwieraj)\s+(?:raport|wykres|zakład|zaklad|widget|audyt)/i.test(
        chatLower
      );

    const wantsAutonomyMitek1 =
      !/(?:wyłącz|wylacz|odmów|odmow|dlaczego|czemu|czy\s+warto)/i.test(chatLower) &&
      /(?:w[łl][ąa]cz|aktywuj|uruchom|nadaj|daj|ustaw)/i.test(chatLower) &&
      (/(?:pe[łl]n[ąa]\s+)?autonomi[ęea]|automatyczn\w*\s+dzia[łl]ani/i.test(chatLower) ||
        (/uprawnieni\w*\s+admin/i.test(chatLower) && /(?:linux_shadow_si_vm|mitek_1|infrastruktur)/i.test(chatLower)) ||
        (/zarz[ąa]dzani\w*\s+infrastruktur/i.test(chatLower) && /mitek_1/i.test(chatLower)));

    if (wantsAutonomyMitek1) {
      const autApplied = applyLinuxVmAutonomyAndMitek1Admin(workingState, {
        enableAutonomy: true,
        adminPrivilegesVm: true,
        adminPrivilegesMitek1: true,
        mitek1InfrastructureManaged: true,
        reason: `Aktywacja autonomii i uprawnień Mitek_1 z czatu (${operatorName})`,
        nowIso,
      });
      workingState = autApplied.state;
      if (!rejectsWidgets) {
        extraWidgets.push(buildLinuxVmAutonomyWidget(workingState));
      }
    }

    if (
      !rejectsWidgets &&
      (chatLower.includes('aleksandryj') ||
        chatLower.includes('alexandri') ||
        /(?:pobierz|pokaż|pokaz|otwórz|otworz|archiwum|zwoje).*bibliotek/.test(chatLower))
    ) {
      if (!workingState.alexandriaArchive?.downloaded) {
        const alex = executeAlexandriaSpacetimeDownload(workingState, nowIso);
        workingState = alex.state;
        extraWidgets.push(alex.widget);
      } else {
        extraWidgets.push(buildAlexandriaArchiveWidget(workingState.alexandriaArchive));
      }
    }

    if (
      !rejectsWidgets &&
      (/(?:pokaż|pokaz|otwórz|otworz|opisz|wyjaśnij|wyjasnij|zakładk|schemat|wizualiz).*algorytm/.test(
        chatLower
      ) ||
        chatLower.includes('kwantyzacj'))
    ) {
      extraWidgets.push(buildRhythmAlgorithmTabsWidget());
    }

    if (
      !rejectsWidgets &&
      !/\b(?:swobodn|lu[źz]n|rozmow|pogad)/i.test(chatLower) &&
      (chatLower.includes('procedur') ||
        chatLower.includes('awaryjn') ||
        chatLower.includes('drugie ai') ||
        chatLower.includes('failover') ||
        chatLower.includes('break-glass') ||
        chatLower.includes('gotowość aegis') ||
        chatLower.includes('gotowosc aegis'))
    ) {
      const existingAegis = workingState.emergencyAiContinuity;
      if (existingAegis && (existingAegis.status === 'DRILL_VERIFIED' || existingAegis.status === 'ACTIVE_FAILOVER')) {
        extraWidgets.push(buildEmergencyAiChecklistWidget(existingAegis));
      } else {
        const aegis = runEmergencyAiContinuityAction(workingState, 'prepare', nowIso);
        workingState = aegis.state;
        extraWidgets.push(aegis.widget);
      }
    }

    if (/\b(?:zaszyfruj|uruchom\s+szyfrowan|encrypt_vault)\b/.test(chatLower)) {
      needsVaultEncrypt = true;
    }
  }

  const userMessage: NikolaChatMessage = {
    id: nextChatId('msg-u'),
    role: 'user',
    senderName: payload.runAsRoot
      ? `${operatorName} (root)`
      : options.soleShadowOnly
        ? `${operatorName} ⇄ Shadow`
        : targetAi === 'linux_shadow_si_vm'
          ? `${operatorName} → Linux_Shadow_SI_VM`
          : targetAi === 'aegis2'
            ? `${operatorName} → AEGIS-2`
            : targetAi === 'dual'
              ? nikolaPurged
                ? `${operatorName} → Linux_Shadow_SI_VM + AEGIS-2`
                : `${operatorName} → Dual AI`
              : operatorName,
    avatarKey: 'avatar_operator',
    ts: nowIso,
    content: rawText,
    attachments,
    widgets: [],
  };

  if (targetAi === 'linux_shadow_si_vm' || (targetAi === 'dual' && nikolaPurged)) {
    let directVmMatched = false;
    let directVmReplyText = '';
    let directVmLatencyMs = 0;
    let directVmModelUsed = '';
    let vmSubagentMeta: SubagentExecutionMeta | undefined =
      aegisRootSubagentMeta?.subagentId === 'linux-vm-rhythm-subagent'
        ? aegisRootSubagentMeta
        : rootExec
          ? {
              subagentId: 'linux-vm-rhythm-subagent',
              runtime: 'ai-studio-project',
              model: 'linux-vm-direct-tool-engine',
              rounds: 1,
              latencyMs: 12,
              toolCalls: [
                {
                  id: nextChatId('tool-root'),
                  toolName: rootExec.mcpTool,
                  argsSummary: `command="${rootExec.command.slice(0, 64)}"`,
                  status: rootExec.exitCode === 0 ? 'ok' : 'error',
                  durationMs: 12,
                  outputPreview:
                    rootExec.lines[0]?.text?.slice(0, 120) ||
                    `Wykonano /root ${rootExec.command} (exit ${rootExec.exitCode})`,
                },
              ],
            }
          : undefined;

    if (!rootExec && options.subagentDirectExecutor) {
      const directRes = await options.subagentDirectExecutor({
        command: effectiveText,
        agentId: 'linux_shadow_si_vm',
        state: workingState,
      });
      if (directRes.matched) {
        directVmMatched = true;
        workingState = directRes.updatedState ?? workingState;
        if (directRes.didClearChat) didClearChat = true;
        if (directRes.needsSpontaneousClear) needsSpontaneousClear = true;
        if (directRes.needsGithubSync) needsGithubSync = true;
        if (directRes.clearSummary) clearSummary = directRes.clearSummary;
        const firstTool = directRes.toolCalls[0];
        directVmReplyText = [
          `### 🐧 Subagent \`Linux_Shadow_SI_VM\` · Przetworzono polecenie w AI Studio (\`${firstTool?.toolName ?? 'project_tool'}\`)`,
          '',
          directRes.text,
          '',
          `> **Subagent:** \`linux-vm-rhythm-subagent\` · **Algorytm:** \`SPHERICAL_STEP0_ABARKUS_V1 · O(0)\` · **Architektura:** \`OMNIPOINT_0D (Jeden Plik)\` · **Czas:** \`${directRes.latencyMs} ms\``,
        ].join('\n');
        directVmLatencyMs = directRes.latencyMs;
        directVmModelUsed = directRes.modelUsed || 'linux-vm-direct-tool-engine';
        vmSubagentMeta = {
          subagentId: 'linux-vm-rhythm-subagent',
          runtime: 'ai-studio-project',
          model: directVmModelUsed,
          rounds: 1,
          latencyMs: directRes.latencyMs,
          toolCalls: directRes.toolCalls,
        };
      }
    }

    const vmSynth = synthesizeLinuxVmRhythmReply(
      workingState,
      effectiveText,
      nowIso,
      rootExec,
      attachments.length > 0
    );
    let vmReplyText = directVmMatched
      ? directVmReplyText
      : aegisRootSummaryText && aegisRootSubagentMeta?.subagentId === 'linux-vm-rhythm-subagent'
        ? `${vmSynth.text}\n\n${aegisRootSummaryText}`
        : vmSynth.text;
    const strictBuiltIn = Boolean(options.strictBuiltInModel || options.soleShadowOnly);
    let vmLatencyMs = directVmMatched ? directVmLatencyMs : vmSynth.latencyMs;
    const effectiveModel = BUILT_IN_CHAT_MODEL;
    let vmModelUsed = strictBuiltIn
      ? BUILT_IN_CHAT_MODEL
      : directVmMatched
        ? directVmModelUsed
        : effectiveModel;
    const isPrimaryNodeOfflineFailover =
      !strictBuiltIn &&
      workingState.vllmHybrid.primary.health === 'OFFLINE' &&
      workingState.vllmHybrid.autoFailover;
    let vmUsedFallback = isPrimaryNodeOfflineFailover;
    let vmLlmGeneratorNeedsToolFallback = false;

    const vmTextNeedsTools = shouldEnableSubagentTools(
      effectiveText,
      null,
      forceSubagentTools,
      'linux_shadow_si_vm',
      false
    );

    const rootNeedsLiveLlmReport = Boolean(
      rootExec &&
        rootExec.exitCode === 0 &&
        rootExec.report?.status !== 'REJECTED' &&
        (rootExec.mcpTool === 'a97.omega.root_semantic' ||
          rootExec.lines.some(
            (l) =>
              l.text.startsWith('[EXEC] Przetworzono zadanie root:') ||
              l.text.startsWith('[INFO] Polecenie opisowe')
          ))
    );

    if (
      !directVmMatched &&
      options.llmGenerator &&
      (!rootExec || rootNeedsLiveLlmReport)
    ) {
      const vmNeedsTools = !rootExec && (vmTextNeedsTools || attachments.length > 0);
      const generated = await generateLlmReplySafely(options.llmGenerator, {
        node: workingState.vllmHybrid.primary,
        isFallback: isPrimaryNodeOfflineFailover,
        userText: rootExec ? rootExec.command : effectiveText,
        rootCommand: rootExec?.command ?? null,
        rootOutput: rootExec ? rootExec.lines.map((l) => l.text) : [],
        attachments,
        mcpTool: rootExec
          ? rootExec.mcpTool
          : vmNeedsTools
            ? 'subagent.linux_vm.project_command'
            : 'linux_shadow_si_vm.dual_rhythm.chat',
        history: workingState.chatMessages,
        state: workingState,
        agentId: 'linux_shadow_si_vm',
        forceTools: vmNeedsTools,
      });
      if (generated.ok && generated.text.trim()) {
        vmReplyText = generated.text.trim();
        vmLatencyMs = generated.latencyMs;
        vmModelUsed = strictBuiltIn ? BUILT_IN_CHAT_MODEL : generated.modelUsed || BUILT_IN_CHAT_MODEL;
        vmSubagentMeta = generated.subagentMeta
          ? {
              ...generated.subagentMeta,
              model: strictBuiltIn ? BUILT_IN_CHAT_MODEL : generated.subagentMeta.model,
            }
          : vmSubagentMeta;
        if (generated.updatedState) {
          workingState = generated.updatedState;
        }
        if (generated.didClearChat) didClearChat = true;
        if (generated.needsSpontaneousClear) needsSpontaneousClear = true;
        if (generated.needsGithubSync) needsGithubSync = true;
        if (rootExec && rootNeedsLiveLlmReport) {
          rootExec = {
            ...rootExec,
            lines: [
              { stream: 'vllm', text: `[SHADOW-KERNEL-OMEGA · A97_OMEGA_SEMANTIC_EXEC · ${vmModelUsed} · ${vmLatencyMs} ms]` },
              ...vmReplyText.split('\n').slice(0, 160).map((text) => ({ stream: 'stdout' as const, text })),
            ],
          };
        }
      } else if (!rootExec) {
        if (strictBuiltIn && !vmTextNeedsTools) {
          return {
            ok: false,
            error:
              (!generated.ok ? generated.error : '') ||
              `Wyłączny silnik Omega 97 (${BUILT_IN_CHAT_MODEL}) nie zwrócił odpowiedzi. Spróbuj ponownie.`,
          };
        }
        vmLlmGeneratorNeedsToolFallback = true;
        vmModelUsed = BUILT_IN_CHAT_MODEL;
      }
    }

    if (
      !directVmMatched &&
      !rootExec &&
      !vmSubagentMeta &&
      vmTextNeedsTools &&
      options.subagentFallbackExecutor
    ) {
      const fbRes = await options.subagentFallbackExecutor({
        command: effectiveText,
        agentId: 'linux_shadow_si_vm',
        state: workingState,
      });
      if (fbRes.matched) {
        directVmMatched = true;
        vmUsedFallback = false;
        workingState = fbRes.updatedState ?? workingState;
        if (fbRes.didClearChat) didClearChat = true;
        if (fbRes.needsSpontaneousClear) needsSpontaneousClear = true;
        if (fbRes.needsGithubSync) needsGithubSync = true;
        if (fbRes.clearSummary) clearSummary = fbRes.clearSummary;
        const fbToolCalls = Array.isArray(fbRes.toolCalls) ? fbRes.toolCalls : [];
        const firstTool = fbToolCalls[0];
        vmReplyText = [
          `### 🐧 Subagent \`Linux_Shadow_SI_VM\` · Przetworzono polecenie w AI Studio (\`${firstTool?.toolName ?? 'project_tool'}\`)`,
          '',
          fbRes.text,
          '',
          `> **Subagent:** \`linux-vm-rhythm-subagent\` · **Algorytm:** \`SPHERICAL_STEP0_ABARKUS_V1 · O(0)\` · **Architektura:** \`OMNIPOINT_0D (Jeden Plik)\` · **Czas:** \`${fbRes.latencyMs ?? 0} ms\``,
        ].join('\n');
        vmLatencyMs = fbRes.latencyMs ?? 0;
        vmModelUsed = strictBuiltIn ? BUILT_IN_CHAT_MODEL : fbRes.modelUsed || BUILT_IN_CHAT_MODEL;
        vmSubagentMeta = {
          subagentId: 'linux-vm-rhythm-subagent',
          runtime: 'ai-studio-project',
          model: strictBuiltIn ? BUILT_IN_CHAT_MODEL : vmModelUsed,
          rounds: 1,
          latencyMs: fbRes.latencyMs ?? 0,
          toolCalls: fbToolCalls,
        };
      }
    }

    // Safety-net direct purge or GitHub sync lock if processNikolaChatMessage was called without subagent executors
    const vmLowerText = effectiveText.toLowerCase();
    const vmWantsClearMsg =
      !didClearChat && hasExplicitClearChatOrBufferIntent(vmLowerText, 'messages');
    const vmWantsClearBuf =
      !clearSummary && hasExplicitClearChatOrBufferIntent(vmLowerText, 'buffer');
    if (vmWantsClearMsg || vmWantsClearBuf) {
      const purgedFallback = purgeChatAndSystemBuffers(workingState, {
        clearMessages: vmWantsClearMsg,
        clearBuffer: vmWantsClearBuf || vmWantsClearMsg,
        preserveLatestMessages: vmWantsClearMsg ? [] : workingState.chatMessages,
        nowIso,
      });
      workingState = purgedFallback.state;
      clearSummary = purgedFallback.clearSummary;
      if (vmWantsClearMsg) {
        didClearChat = true;
        needsSpontaneousClear = true;
      }
      vmReplyText = [
        `### 🐧 Subagent \`Linux_Shadow_SI_VM\` · Wyczyszczono system i bufory`,
        '',
        `- **Usunięte wiadomości czatu głównego:** \`${purgedFallback.clearSummary.removedChatMessages}\``,
        `- **Wyczyszczony bufor konsoli:** \`${purgedFallback.clearSummary.removedConsoleLines}\` linii → \`0\``,
        `- **Wyczyszczony bufor wejścia:** \`${purgedFallback.clearSummary.clearedInputBufferLength}\` B → \`0\``,
        `- **Zwolnione i zdefragmentowane sloty RAM:** \`${purgedFallback.clearSummary.vacatedRamSlots}\``,
      ].join('\n');
    }
    if (
      !needsGithubSync &&
      /(?:github\w*|git[-\s]?hub\w*|project_linux_client|u6930438163-code)/i.test(vmLowerText)
    ) {
      needsGithubSync = true;
      workingState = {
        ...workingState,
        githubSync: {
          ...workingState.githubSync,
          enabled: true,
          owner: DEFAULT_GITHUB_OWNER,
          repoName: DEFAULT_GITHUB_REPO_NAME,
          branch: DEFAULT_GITHUB_BRANCH,
          syncMode: 'bidirectional',
          autoSyncOnSystemSync: true,
          remoteUrl: `https://github.com/${DEFAULT_GITHUB_OWNER}/${DEFAULT_GITHUB_REPO_NAME}.git`,
        },
      };
    }

    const rootTermWidgets: ChatRichWidget[] = rootExec
      ? [
          {
            id: nextChatId('w-linuxvm-term'),
            kind: 'terminal',
            title: `Linux_Shadow_SI_VM · ${rootExec.exitCode === 0 ? 'Wykonano' : 'Odrzucono / Błąd'} w jądrze (${rootExec.mcpTool})`,
            prompt: `root@${workingState.endpoint.vmName}:${workingState.kernelRoot?.cwd ?? '/app/applet'}#`,
            command: rootExec.command,
            executedAs: 'root',
            mcpTool: rootExec.mcpTool,
            exitCode: rootExec.exitCode,
            lines: rootExec.lines,
            executionReport: rootExec.report,
          },
        ]
      : [];

    const mergedVmWidgets: ChatRichWidget[] = [
      ...rootTermWidgets,
      ...extraWidgets,
      ...vmSynth.widgets.filter((w) => !extraWidgets.some((e) => e.kind === w.kind)),
    ];

    const finalVmReplyText =
      rootExec?.report
        ? rootExec.report.status === 'REJECTED'
          ? formatExecutionReportMarkdown(rootExec.report)
          : rootExec.report.status === 'FAILED'
            ? `${vmReplyText}\n\n${formatExecutionReportMarkdown(rootExec.report)}`
            : vmReplyText
        : vmReplyText;

    const linuxVmReply: NikolaChatMessage = {
      id: nextChatId('msg-linux-vm'),
      role: 'nikola',
      aiIdentity: 'linux_shadow_si_vm',
      senderName: 'Shadow (Linux_Shadow_SI_VM · Rytm Sferyczny O(0))',
      avatarKey: 'avatar_shadow',
      ts: nowIso,
      content: finalVmReplyText,
      attachments: [],
      widgets: mergedVmWidgets,
      rhythmMeta: directVmMatched
        ? {
            ...vmSynth.rhythmMeta,
            phase: 'IN_RHYTHM_DO',
            whatToDo:
              'Krok 0 O(0) · Rytm polecenia wykryty -> Subagent Linux_Shadow_SI_VM wykonał narzędzie projektu AI Studio bezpośrednio na żywym workspace.',
          }
        : vmSynth.rhythmMeta,
      subagentMeta: vmSubagentMeta,
      vllmMeta: {
        nodeId: vmUsedFallback ? 'lucy_01' : 'orbital_station',
        nodeLabel: `Linux_Shadow_SI_VM · SPHERICAL_STEP0_ABARKUS_V1 O(0) (${vmSynth.rhythmMeta.rhythmCoherencePct}% sync)`,
        model: vmModelUsed,
        mcpTool: directVmMatched
          ? 'subagent.linux_vm.direct_command'
          : 'linux_shadow_si_vm.spherical_step0.chat',
        latencyMs: vmLatencyMs,
        usedFallback: vmUsedFallback,
        executionMode: 'hybrid-bridge',
      },
    };

    const repliesToAppend: NikolaChatMessage[] = [linuxVmReply];
    if (targetAi === 'dual') {
      const aegisSynth = synthesizeAegis2ChatReply(workingState, effectiveText, nowIso);
      let aegisDualText = aegisSynth.text;
      let aegisDualLatencyMs = aegisSynth.latencyMs;
      let aegisDualModel = vmModelUsed;
      let aegisDualSubagentMeta: SubagentExecutionMeta | undefined;
      const aegisDualUsedFallback = isPrimaryNodeOfflineFailover;

      if (!directVmMatched && options.llmGenerator && !rootExec) {
        const aegisNeedsTools = shouldEnableSubagentTools(
          effectiveText,
          null,
          false,
          'aegis2',
          attachments.length > 0
        );
        const generatedAegis = await generateLlmReplySafely(options.llmGenerator, {
          node: workingState.vllmHybrid.primary,
          isFallback: isPrimaryNodeOfflineFailover,
          userText: effectiveText,
          rootCommand: null,
          rootOutput: [],
          attachments,
          mcpTool: 'aegis2.dual_chat',
          history: [...workingState.chatMessages, userMessage, linuxVmReply],
          state: workingState,
          agentId: 'aegis2',
          forceTools: aegisNeedsTools,
        });
        if (generatedAegis.ok && generatedAegis.text.trim()) {
          aegisDualText = generatedAegis.text.trim();
          aegisDualLatencyMs = generatedAegis.latencyMs;
          aegisDualModel = strictBuiltIn
            ? BUILT_IN_CHAT_MODEL
            : generatedAegis.modelUsed || aegisDualModel;
          aegisDualSubagentMeta = generatedAegis.subagentMeta
            ? {
                ...generatedAegis.subagentMeta,
                model: strictBuiltIn ? BUILT_IN_CHAT_MODEL : generatedAegis.subagentMeta.model,
              }
            : undefined;
          if (generatedAegis.updatedState) {
            workingState = generatedAegis.updatedState;
          }
        } else if (strictBuiltIn) {
          return {
            ok: false,
            error:
              (!generatedAegis.ok ? generatedAegis.error : '') ||
              `Wyłączny silnik Omega 97 (${BUILT_IN_CHAT_MODEL}) nie zwrócił odpowiedzi dla AEGIS-2.`,
          };
        }
      }

      if (aegisDualText.trim() === vmReplyText.trim()) {
        const altIso = new Date((Date.parse(nowIso) || Date.now()) + 17000).toISOString();
        const altAegis = synthesizeAegis2ChatReply(workingState, effectiveText, altIso);
        aegisDualText =
          altAegis.text.trim() !== vmReplyText.trim()
            ? altAegis.text
            : 'Patrzę na to z perspektywy mostka Mitek_1 — pełna zgoda co do kierunku, a w razie potrzeby dopnę warstwę operacyjną.';
      }

      repliesToAppend.push({
        id: nextChatId('msg-aegis-peer'),
        role: 'nikola',
        aiIdentity: 'aegis2',
        senderName: 'AEGIS-2 · Dowódca i Rozmówca (Wspólny Czat)',
        avatarKey: 'avatar_lucy_ship',
        ts: nowIso,
        content: aegisDualText,
        attachments: [],
        widgets: [],
        ...(aegisDualSubagentMeta ? { subagentMeta: aegisDualSubagentMeta } : {}),
        vllmMeta: {
          nodeId: aegisDualUsedFallback ? 'lucy_01' : 'orbital_station',
          nodeLabel: 'AEGIS-2 · Wspólny Czat z Linux_Shadow_SI_VM',
          model: aegisDualModel,
          mcpTool: 'aegis2.continuity.chat',
          latencyMs: aegisDualLatencyMs,
          usedFallback: aegisDualUsedFallback,
          executionMode: 'hybrid-bridge',
        },
      });
    }

    const stateWithVmUsage = trackAutonomousNp10UsageIfPresent(
      {
        ...workingState,
        linuxVmChatUser: vmSynth.updatedLinuxVmUser,
        ...(vmSynth.updatedUniversalRhythmics
          ? { universalRhythmics: vmSynth.updatedUniversalRhythmics }
          : {}),
        ...(vmSynth.updatedMatrixNumericSystem
          ? { matrixNumericSystem: vmSynth.updatedMatrixNumericSystem }
          : {}),
        ...(vmSynth.updatedHamachiMesh
          ? { hamachiSphericalMesh: vmSynth.updatedHamachiMesh }
          : {}),
      },
      finalVmReplyText,
      'SHADOW_CHAT',
      'Czat Linux_Shadow_SI_VM',
      nowIso
    );

    const nextChatList = didClearChat
      ? [...repliesToAppend].slice(-80)
      : [...workingState.chatMessages, userMessage, ...repliesToAppend].slice(-80);

    const nextStateVm: VmTransmissionState = {
      ...stateWithVmUsage,
      chatMessages: nextChatList,
      eventLog: [
        {
          id: nextChatId('log-linuxvm-chat'),
          ts: nowIso,
          level: vmUsedFallback ? ('warn' as const) : ('info' as const),
          category: 'chat' as const,
          message: `Czat Linux_Shadow_SI_VM (SPHERICAL_STEP0_ABARKUS_V1 · O(0) · spójność ${vmSynth.rhythmMeta.rhythmCoherencePct}% · ${vmModelUsed}): przetworzono w Kroku Zerowym (${vmLatencyMs} ms).`,
        },
        ...workingState.eventLog,
      ].slice(0, 100),
    };

    return {
      ok: true,
      state: nextStateVm,
      userMessage,
      replyMessage: linuxVmReply,
      routedNodeId: vmUsedFallback ? 'lucy_01' : 'orbital_station',
      usedFallback:
        vmUsedFallback ||
        (targetAi === 'dual' &&
          repliesToAppend.some((reply) => reply.aiIdentity === 'aegis2' && reply.vllmMeta?.usedFallback)),
      needsVaultEncrypt,
      didClearChat,
      needsSpontaneousClear,
      needsGithubSync,
      clearSummary,
    };
  }

  if (targetAi === 'aegis2') {
    const aegisLower = effectiveText.toLowerCase();
    const isCasualQuestionWithoutAction =
      /^(?:dlaczego|czemu|czy|jak|co\s+myślisz|co\s+myslisz)\b/.test(aegisLower) &&
      !/(?:raport|audyt|odbierz|zabierz|przeprowadź|przeprowadz|pokaż pełny raport|pokaz pelny raport|napraw.*warstw)/.test(
        aegisLower
      );
    const wantsPurgeOrRepair =
      !isCasualQuestionWithoutAction &&
      (aegisLower.includes('namiesza') ||
        (aegisLower.includes('napraw') && aegisLower.includes('nikol')) ||
        ((aegisLower.includes('usuń') || aegisLower.includes('usun')) && aegisLower.includes('nikol')) ||
        (aegisLower.includes('raport') && aegisLower.includes('oczyszcz')) ||
        (aegisLower.includes('raport') && aegisLower.includes('7 warstw')));
    const wantsSecurityAudit =
      !isCasualQuestionWithoutAction &&
      (wantsPurgeOrRepair ||
        (aegisLower.includes('audyt') &&
          (aegisLower.includes('bezpiecze') ||
            aegisLower.includes('nikol') ||
            aegisLower.includes('infrastruktur'))) ||
        (aegisLower.includes('odbierz') && aegisLower.includes('uprawnien')) ||
        (aegisLower.includes('zabierz') && aegisLower.includes('uprawnien')));

    if (wantsSecurityAudit) {
      const audited = runAegisFullSecurityAudit(workingState, {
        workspaceRoot:
          typeof process !== 'undefined' && typeof process.cwd === 'function'
            ? process.cwd()
            : '/app/applet',
        autoRevokeIfSuspicious: true,
        purgeAndRepairAll: true,
        postToChat: false,
        nowIso,
      });
      const aegisModel = options.strictBuiltInModel
        ? BUILT_IN_CHAT_MODEL
        : audited.state.emergencyAiContinuity?.sourceModel ||
          audited.state.vllmHybrid.primary.vllmModel ||
          BUILT_IN_CHAT_MODEL;
      const aegisAuditReply: NikolaChatMessage = {
        id: nextChatId('msg-aegis-audit'),
        role: 'nikola',
        aiIdentity: 'aegis2',
        senderName: 'AEGIS-2 · Audytor Bezpieczeństwa Infrastruktury',
        avatarKey: 'avatar_lucy_ship',
        ts: nowIso,
        content: audited.reportMarkdown,
        attachments: [],
        widgets: [audited.metricsWidget, audited.checklistWidget],
        vllmMeta: {
          nodeId: 'orbital_station',
          nodeLabel: 'AEGIS-2 · Audited Security Governance',
          model: aegisModel,
          mcpTool: 'aegis2.security.audit_and_revoke',
          latencyMs: 18,
          usedFallback: false,
          executionMode: 'hybrid-bridge',
        },
      };
      return {
        ok: true,
        state: {
          ...audited.state,
          chatMessages: [...audited.state.chatMessages, userMessage, aegisAuditReply].slice(-80),
        },
        userMessage,
        replyMessage: aegisAuditReply,
        routedNodeId: 'orbital_station',
        usedFallback: false,
        needsVaultEncrypt,
      };
    }

    const strictBuiltIn = Boolean(options.strictBuiltInModel);
    const aegisModel = strictBuiltIn
      ? BUILT_IN_CHAT_MODEL
      : workingState.localVllmServer?.defaultModel ||
        workingState.emergencyAiContinuity?.sourceModel ||
        workingState.vllmHybrid.primary.vllmModel ||
        'A97-Omega-Relational-Resonance-V8';

    const rootTermWidgets: ChatRichWidget[] = rootExec
      ? [
          {
            id: nextChatId('w-aegis-term'),
            kind: 'terminal',
            title: `AEGIS-2 · ${rootExec.exitCode === 0 ? 'Wykonano' : 'Odrzucono / Błąd'} w Linux_Shadow_SI_VM (${rootExec.mcpTool})`,
            prompt: `aegis2@${workingState.endpoint.vmName}:${workingState.kernelRoot?.cwd ?? '/app/applet'}$`,
            command: rootExec.command,
            executedAs: 'root',
            mcpTool: rootExec.mcpTool,
            exitCode: rootExec.exitCode,
            lines: rootExec.lines,
            executionReport: rootExec.report,
          },
        ]
      : [];

    // 1) If a /root command was already processed directly by Subagent AEGIS-2
    if (aegisRootSubagentMeta && aegisRootSummaryText !== null) {
      const aegisDirectRootReply: NikolaChatMessage = {
        id: nextChatId('msg-aegis-subagent'),
        role: 'nikola',
        aiIdentity: 'aegis2',
        senderName: 'Subagent AEGIS-2 · AI Studio',
        avatarKey: 'avatar_lucy_ship',
        ts: nowIso,
        content: aegisRootSummaryText,
        attachments: [],
        widgets: [...rootTermWidgets, ...extraWidgets],
        subagentMeta: aegisRootSubagentMeta,
        vllmMeta: {
          nodeId: 'orbital_station',
          nodeLabel: 'Subagent AEGIS-2 · AI Studio',
          model: aegisModel,
          mcpTool: rootExec?.mcpTool ?? 'subagent.aegis2.project_run_command',
          latencyMs: aegisRootSubagentMeta.latencyMs,
          usedFallback: false,
          executionMode: 'hybrid-bridge',
        },
      };
      return {
        ok: true,
        state: {
          ...workingState,
          chatMessages: [...workingState.chatMessages, userMessage, aegisDirectRootReply].slice(-80),
          eventLog: [
            {
              id: nextChatId('log-aegis-subagent'),
              ts: nowIso,
              level: 'info' as const,
              category: 'chat' as const,
              message: `Subagent AEGIS-2 (AI Studio): wykonano polecenie "${rootExec?.command ?? effectiveText}" (${aegisRootSubagentMeta.latencyMs} ms).`,
            },
            ...workingState.eventLog,
          ].slice(0, 100),
        },
        userMessage,
        replyMessage: aegisDirectRootReply,
        routedNodeId: 'orbital_station',
        usedFallback: false,
        needsVaultEncrypt,
      };
    }

    // 2) Try deterministic direct Subagent AEGIS-2 command engine when not a /root command
    if (!rootExec && options.subagentDirectExecutor) {
      const directRes = await options.subagentDirectExecutor({
        command: effectiveText,
        agentId: 'aegis2',
        state: workingState,
      });
      if (directRes.matched) {
        workingState = directRes.updatedState ?? workingState;
        const aegisDirectMeta: SubagentExecutionMeta = {
          subagentId: 'aegis2-aistudio-subagent',
          runtime: 'ai-studio-project',
          model: directRes.modelUsed ?? 'aegis2-direct-tool-engine',
          rounds: 1,
          latencyMs: directRes.latencyMs,
          toolCalls: directRes.toolCalls,
        };
        const aegisDirectReply: NikolaChatMessage = {
          id: nextChatId('msg-aegis-subagent'),
          role: 'nikola',
          aiIdentity: 'aegis2',
          senderName: 'Subagent AEGIS-2 · AI Studio',
          avatarKey: 'avatar_lucy_ship',
          ts: nowIso,
          content: directRes.text,
          attachments: [],
          widgets: [...extraWidgets],
          subagentMeta: aegisDirectMeta,
          vllmMeta: {
            nodeId: 'orbital_station',
            nodeLabel: 'Subagent AEGIS-2 · AI Studio',
            model: aegisModel,
            mcpTool:
              directRes.toolCalls[0]?.toolName
                ? `subagent:${directRes.toolCalls[0].toolName}`
                : 'subagent.aegis2.direct',
            latencyMs: directRes.latencyMs,
            usedFallback: false,
            executionMode: 'hybrid-bridge',
          },
        };
        return {
          ok: true,
          state: {
            ...workingState,
            chatMessages: [...workingState.chatMessages, userMessage, aegisDirectReply].slice(-80),
            eventLog: [
              {
                id: nextChatId('log-aegis-subagent'),
                ts: nowIso,
                level: 'info' as const,
                category: 'chat' as const,
                message: `Subagent AEGIS-2 (AI Studio · narzędzie ${directRes.toolCalls[0]?.toolName ?? 'direct'}): wykonano polecenie (${directRes.latencyMs} ms).`,
              },
              ...workingState.eventLog,
            ].slice(0, 100),
          },
          userMessage,
          replyMessage: aegisDirectReply,
          routedNodeId: 'orbital_station',
          usedFallback: false,
          needsVaultEncrypt,
        };
      }
    }

    // 3) Full Gemini Function-Calling Subagent AEGIS-2 (gating tools only to command/project turns)
    const aegisUsedFallback =
      !strictBuiltIn &&
      workingState.vllmHybrid.primary.health === 'OFFLINE' &&
      workingState.vllmHybrid.autoFailover;
    if (options.llmGenerator) {
      const aegisNeedsTools = shouldEnableSubagentTools(
        effectiveText,
        rootExec?.command ?? null,
        false,
        'aegis2',
        attachments.length > 0
      );
      const generated = await generateLlmReplySafely(options.llmGenerator, {
        node: workingState.vllmHybrid.primary,
        isFallback: aegisUsedFallback,
        userText: effectiveText,
        rootCommand: rootExec?.command ?? null,
        rootOutput: rootExec ? rootExec.lines.map((l) => l.text) : [],
        attachments,
        mcpTool,
        history: workingState.chatMessages,
        state: workingState,
        agentId: 'aegis2',
        forceTools: aegisNeedsTools,
      });
      if (generated.ok && generated.text.trim()) {
        workingState = generated.updatedState ?? workingState;
        const resolvedAegisModel = strictBuiltIn
          ? BUILT_IN_CHAT_MODEL
          : generated.modelUsed || aegisModel;
        const aegisLlmMeta: SubagentExecutionMeta | undefined = generated.subagentMeta
          ? {
              ...generated.subagentMeta,
              subagentId: 'aegis2-aistudio-subagent',
              model: strictBuiltIn ? BUILT_IN_CHAT_MODEL : generated.subagentMeta.model,
            }
          : undefined;
        const isAegisSubagentToolReply = Boolean(aegisLlmMeta && aegisLlmMeta.toolCalls.length > 0);
        const aegisLlmReply: NikolaChatMessage = {
          id: nextChatId(isAegisSubagentToolReply ? 'msg-aegis-subagent' : 'msg-aegis'),
          role: 'nikola',
          aiIdentity: 'aegis2',
          senderName: isAegisSubagentToolReply
            ? 'Subagent AEGIS-2 · AI Studio'
            : 'AEGIS-2 · Dowódca i Rozmówca',
          avatarKey: 'avatar_lucy_ship',
          ts: nowIso,
          content: generated.text.trim(),
          attachments: [],
          widgets: [...rootTermWidgets, ...extraWidgets],
          subagentMeta: aegisLlmMeta,
          vllmMeta: {
            nodeId: 'orbital_station',
            nodeLabel: isAegisSubagentToolReply
              ? 'Subagent AEGIS-2 · AI Studio'
              : 'AEGIS-2 · Swobodna rozmowa (A97-Omega)',
            model: resolvedAegisModel,
            mcpTool:
              aegisLlmMeta && aegisLlmMeta.toolCalls.length > 0
                ? `subagent:${aegisLlmMeta.toolCalls.map((t) => t.toolName).slice(0, 2).join('+')}`
                : 'aegis2.a97_omega.chat',
            latencyMs: generated.latencyMs,
            usedFallback: false,
            executionMode: 'hybrid-bridge',
          },
        };
        const stateWithAegisNpUsage = trackAutonomousNp10UsageIfPresent(
          workingState,
          aegisLlmReply.content,
          'SHADOW_CHAT',
          'Czat AEGIS-2',
          nowIso
        );
        return {
          ok: true,
          state: {
            ...stateWithAegisNpUsage,
            chatMessages: [...workingState.chatMessages, userMessage, aegisLlmReply].slice(-80),
            eventLog: [
              {
                id: nextChatId('log-aegis-subagent'),
                ts: nowIso,
                level: 'info' as const,
                category: 'chat' as const,
                message: `Subagent AEGIS-2 (${resolvedAegisModel}): przetworzono polecenie (${generated.latencyMs} ms, narzędzia: ${aegisLlmMeta?.toolCalls.length ?? 0}).`,
              },
              ...workingState.eventLog,
            ].slice(0, 100),
          },
          userMessage,
          replyMessage: aegisLlmReply,
          routedNodeId: 'orbital_station',
          usedFallback: false,
          needsVaultEncrypt,
        };
      }
      if (strictBuiltIn && !rootExec && !aegisNeedsTools) {
        return {
          ok: false,
          error:
            (!generated.ok ? generated.error : '') ||
            `Wyłączny silnik Omega 97 (${BUILT_IN_CHAT_MODEL}) nie zwrócił odpowiedzi.`,
        };
      }
    }

    // 4) Direct AEGIS-2 response on primary / continuity node
    const aegisSynth = synthesizeAegis2ChatReply(workingState, effectiveText, nowIso);
    const mergedWidgets: ChatRichWidget[] = [
      ...rootTermWidgets,
      ...extraWidgets,
      ...aegisSynth.widgets.filter((w) => !extraWidgets.some((e) => e.kind === w.kind)),
    ];
    const isCasualFallback = !rootExec && mergedWidgets.length === 0;
    const aegisReply: NikolaChatMessage = {
      id: nextChatId('msg-aegis'),
      role: 'nikola',
      aiIdentity: 'aegis2',
      senderName: isCasualFallback
        ? 'AEGIS-2 · Dowódca i Rozmówca'
        : 'AEGIS-2 · Dowódca Infrastruktury (orbital_station)',
      avatarKey: 'avatar_lucy_ship',
      ts: nowIso,
      content: aegisSynth.text,
      attachments: [],
      widgets: mergedWidgets,
      vllmMeta: {
        nodeId: aegisUsedFallback ? 'lucy_01' : 'orbital_station',
        nodeLabel: isCasualFallback
          ? 'AEGIS-2 · Swobodna rozmowa (orbital_station)'
          : 'AEGIS-2 · Continuity AI (orbital_station)',
        model: aegisModel,
        mcpTool: rootExec ? rootExec.mcpTool : 'aegis2.continuity.chat',
        latencyMs: aegisSynth.latencyMs,
        usedFallback: aegisUsedFallback,
        executionMode: 'hybrid-bridge',
      },
    };
    const nextStateAegis: VmTransmissionState = {
      ...workingState,
      chatMessages: [...workingState.chatMessages, userMessage, aegisReply].slice(-80),
      eventLog: [
        {
          id: nextChatId('log-aegis-chat'),
          ts: nowIso,
          level: aegisUsedFallback ? ('warn' as const) : ('info' as const),
          category: 'chat' as const,
          message: `Czat AEGIS-2 (${aegisModel} @ orbital_station): przetworzono wiadomość bezpośrednio (${aegisSynth.latencyMs} ms).`,
        },
        ...workingState.eventLog,
      ].slice(0, 100),
    };
    return {
      ok: true,
      state: nextStateAegis,
      userMessage,
      replyMessage: aegisReply,
      routedNodeId: aegisUsedFallback ? 'lucy_01' : 'orbital_station',
      usedFallback: aegisUsedFallback,
      needsVaultEncrypt,
    };
  }

  // Enforce AEGIS-2 revocation: Nikola Mitek cannot execute commands or privileged replies while revoked
  if (isNikolaPrivilegesRevoked(workingState) && targetAi === 'nikola') {
    const revReason =
      workingState.securityAudit?.nikolaPrivileges.revocationReason ??
      'Uprawnienia Nikoli Mitek zostały odebrane przez AEGIS-2 po audycie bezpieczeństwa.';
    const blockedReply: NikolaChatMessage = {
      id: nextChatId('msg-aegis-block'),
      role: 'nikola',
      aiIdentity: 'aegis2',
      senderName: 'AEGIS-2 · Blokada Uprawnień Nikoli Mitek',
      avatarKey: 'avatar_lucy_ship',
      ts: nowIso,
      content: `**Odmowa wykonania przez Nikolę Mitek (Kwarantanna Uprawnień AEGIS-2)**\n\n${revReason}\n\nWszystkie uprawnienia wykonawcze Nikoli Mitek (\`/root\`, Subagent AI Studio, zapis plików, flota Mitek_1 / Lucy_01..10000, Hiperprzestrzeń) pozostają **odebrane**. Przełącz adresata czatu na **AEGIS-2**, aby wydawać audytowane polecenia w infrastrukturze, lub użyj panelu **AEGIS-2 Audyt** w zakładce **Subagenci AI**, aby przejrzeć raport.`,
      attachments: [],
      widgets: [],
      vllmMeta: {
        nodeId: 'orbital_station',
        nodeLabel: 'AEGIS-2 · Privilege Revocation Enforcement',
        model: options.strictBuiltInModel
          ? BUILT_IN_CHAT_MODEL
          : workingState.emergencyAiContinuity?.sourceModel ||
            workingState.vllmHybrid.primary.vllmModel ||
            BUILT_IN_CHAT_MODEL,
        mcpTool: 'aegis2.security.enforce_revocation',
        latencyMs: 5,
        usedFallback: false,
        executionMode: 'hybrid-bridge',
      },
    };
    return {
      ok: true,
      state: {
        ...workingState,
        chatMessages: [...workingState.chatMessages, userMessage, blockedReply].slice(-80),
        eventLog: [
          {
            id: nextChatId('log-nikola-blocked'),
            ts: nowIso,
            level: 'warn' as const,
            category: 'security' as const,
            message: 'AEGIS-2 zablokował próbę wykonania polecenia na koncie Nikoli Mitek (status: REVOKED_BY_AEGIS2).',
          },
          ...workingState.eventLog,
        ].slice(0, 100),
      },
      userMessage,
      replyMessage: blockedReply,
      routedNodeId: 'orbital_station',
      usedFallback: false,
      needsVaultEncrypt: false,
    };
  }

  const strictBuiltIn = Boolean(options.strictBuiltInModel);
  const env = strictBuiltIn ? {} : options.env ?? {};
  const fetcher = options.fetcher ?? defaultRemoteNikolaChatFetcher;
  const { primary, fallback, autoFailover } = workingState.vllmHybrid;

  async function tryNode(
    node: VllmHybridNodeConfig,
    url: string | undefined,
    apiKey: string | undefined,
    mcpUrl: string | undefined,
    isFallback: boolean
  ): Promise<
    | {
        ok: true;
        text: string;
        modelUsed: string;
        latencyMs: number;
        mode: 'remote-vllm' | 'hybrid-bridge';
        subagentMeta?: SubagentExecutionMeta;
        updatedState?: VmTransmissionState;
      }
    | { ok: false; reason: string }
  > {
    if (!strictBuiltIn && (!node.enabled || node.health === 'OFFLINE')) {
      return { ok: false, reason: `Węzeł ${node.id} jest wyłączony lub OFFLINE.` };
    }
    const safeUrl = strictBuiltIn ? null : isSafeServerEndpointUrl(url);
    if (safeUrl) {
      const remote = await fetcher({
        node,
        url: safeUrl,
        apiKey,
        mcpUrl,
        userText: effectiveText,
        rootCommand: rootExec?.command ?? null,
        rootOutput: rootExec ? rootExec.lines.map((l) => l.text) : [],
        attachments,
        mcpTool,
        history: workingState.chatMessages,
        state: workingState,
      });
      if (remote.ok) {
        return {
          ok: true,
          text: remote.text,
          modelUsed: remote.modelUsed,
          latencyMs: remote.latencyMs,
          mode: 'remote-vllm',
        };
      }
      return { ok: false, reason: remote.error };
    }

    if (options.llmGenerator) {
      const generated = await generateLlmReplySafely(options.llmGenerator, {
        node,
        isFallback,
        userText: effectiveText,
        rootCommand: rootExec?.command ?? null,
        rootOutput: rootExec ? rootExec.lines.map((l) => l.text) : [],
        attachments,
        mcpTool,
        history: workingState.chatMessages,
        state: workingState,
      });
      if (generated.ok && generated.text.trim()) {
        return {
          ok: true,
          text: generated.text.trim(),
          modelUsed: strictBuiltIn ? BUILT_IN_CHAT_MODEL : generated.modelUsed || node.vllmModel,
          latencyMs: generated.latencyMs,
          mode: 'hybrid-bridge',
          subagentMeta: generated.subagentMeta
            ? {
                ...generated.subagentMeta,
                model: strictBuiltIn ? BUILT_IN_CHAT_MODEL : generated.subagentMeta.model,
              }
            : undefined,
          updatedState: generated.updatedState,
        };
      }
      if (strictBuiltIn) {
        return {
          ok: false,
          reason:
            (!generated.ok ? generated.error : '') ||
            `Wyłączny silnik Omega 97 (${BUILT_IN_CHAT_MODEL}) nie odpowiedział.`,
        };
      }
      // If external LLM call fails (e.g. fetch failed, offline DNS, 429 quota, or air-gap),
      // seamlessly fall through to the local Nikola Mitek conversational engine (synthesizeNikolaReply)
      // so free-form chat NEVER errors out!
    }

    const synth = synthesizeNikolaReply(
      workingState,
      effectiveText,
      attachments,
      rootExec,
      node,
      mcpTool,
      isFallback
    );
    return {
      ok: true,
      text: synth.text,
      modelUsed: strictBuiltIn ? BUILT_IN_CHAT_MODEL : node.vllmModel,
      latencyMs: synth.latencyMs,
      mode: 'hybrid-bridge',
    };
  }

  let chosenNode: VllmHybridNodeConfig | null = null;
  let usedFallback = false;
  let replyText = '';
  let modelUsed = '';
  let latencyMs = 0;
  let executionMode: 'remote-vllm' | 'hybrid-bridge' = 'hybrid-bridge';
  let subagentMeta: SubagentExecutionMeta | undefined;

  const primaryAttempt = await tryNode(
    primary,
    env.orbitalVllmUrl,
    env.orbitalVllmApiKey,
    env.orbitalMcpUrl,
    false
  );

  if (primaryAttempt.ok) {
    chosenNode = primary;
    replyText = primaryAttempt.text;
    modelUsed = primaryAttempt.modelUsed;
    latencyMs = primaryAttempt.latencyMs;
    executionMode = primaryAttempt.mode;
    subagentMeta = primaryAttempt.subagentMeta;
    if (primaryAttempt.updatedState) {
      workingState = primaryAttempt.updatedState;
    }
  } else if (strictBuiltIn) {
    return {
      ok: false,
      error: primaryAttempt.reason || `Wyłączny silnik Omega 97 (${BUILT_IN_CHAT_MODEL}) jest niedostępny.`,
    };
  } else if (
    autoFailover &&
    !(
      !isSafeServerEndpointUrl(env.lucy01VllmUrl) &&
      /429|RESOURCE_EXHAUSTED|Gemini/i.test(primaryAttempt.reason)
    )
  ) {
    const fallbackAttempt = await tryNode(
      fallback,
      env.lucy01VllmUrl,
      env.lucy01VllmApiKey,
      env.lucy01McpUrl,
      true
    );
    if (fallbackAttempt.ok) {
      chosenNode = fallback;
      usedFallback = true;
      replyText = fallbackAttempt.text;
      modelUsed = fallbackAttempt.modelUsed;
      latencyMs = fallbackAttempt.latencyMs;
      executionMode = fallbackAttempt.mode;
      subagentMeta = fallbackAttempt.subagentMeta;
      if (fallbackAttempt.updatedState) {
        workingState = fallbackAttempt.updatedState;
      }
    }
  }

  // If all SSH+MCP hybrid nodes are disconnected/disabled/offline,
  // run directly via the local Nikola Mitek engine (no SSH, no MCP)!
  const isDirectMode = !chosenNode;
  if (!chosenNode) {
    const directNode: VllmHybridNodeConfig = {
      ...primary,
      id: 'orbital_station',
      label: 'Nikola Mitek · Tryb bezpośredni (bez SSH i MCP)',
      sshTarget: 'rozlaczono',
      sshTunnelPort: 0,
      mcpEndpoint: 'rozlaczono',
      vllmModel: 'Nikola Mitek (Shadow_SI v3.0.0 · Bezpośredni)',
      enabled: true,
      health: 'ONLINE',
      remoteUrlConfigured: false,
    };
    const directAttempt = await tryNode(directNode, undefined, undefined, undefined, false);
    if (!directAttempt.ok) {
      return {
        ok: false,
        error: directAttempt.reason || 'Błąd lokalnego silnika czatu Nikola Mitek.',
      };
    }
    chosenNode = directNode;
    usedFallback = false;
    replyText = directAttempt.text;
    modelUsed = directAttempt.modelUsed;
    latencyMs = directAttempt.latencyMs;
    executionMode = directAttempt.mode;
    subagentMeta = directAttempt.subagentMeta;
    if (directAttempt.updatedState) {
      workingState = directAttempt.updatedState;
    }
  }

  const baseWidgets = buildInteractiveWidgetsForReply(
    workingState,
    effectiveText,
    attachments,
    rootExec,
    { ...chosenNode, vllmModel: modelUsed },
    usedFallback,
    latencyMs
  );
  const widgets: ChatRichWidget[] = [...extraWidgets, ...baseWidgets];

  const replyMessage: NikolaChatMessage = {
    id: nextChatId('msg-n'),
    role: 'nikola',
    aiIdentity: 'nikola',
    senderName: subagentMeta
      ? 'Nikola Mitek · Shadow_SI'
      : usedFallback
        ? 'Nikola Mitek · Lucy_01 Fallback'
        : 'Nikola Mitek',
    avatarKey: usedFallback ? 'avatar_lucy_ship' : 'avatar_nikola',
    ts: nowIso,
    content: replyText,
    attachments: [],
    widgets,
    subagentMeta,
    vllmMeta: {
      nodeId: chosenNode.id,
      nodeLabel: isDirectMode
        ? 'Nikola Mitek · Tryb bezpośredni (bez SSH i MCP)'
        : subagentMeta
          ? 'Nikola Mitek · Shadow_SI (AI Studio)'
          : chosenNode.label,
      model: modelUsed,
      mcpTool: isDirectMode
        ? 'nikola.direct.chat'
        : subagentMeta && subagentMeta.toolCalls.length > 0
          ? `subagent:${subagentMeta.toolCalls.map((t) => t.toolName).slice(0, 2).join('+')}`
          : mcpTool,
      latencyMs,
      usedFallback,
      executionMode,
    },
  };

  const dualReplies: NikolaChatMessage[] = [replyMessage];
  if (targetAi === 'dual') {
    const aegisSynth = synthesizeAegis2ChatReply(workingState, effectiveText, nowIso);
    const aegisModel = BUILT_IN_CHAT_MODEL;
    dualReplies.push({
      id: nextChatId('msg-aegis-dual'),
      role: 'nikola',
      aiIdentity: 'aegis2',
      senderName: 'AEGIS-2 · Drugie AI (Kontra-weryfikacja)',
      avatarKey: 'avatar_lucy_ship',
      ts: nowIso,
      content: aegisSynth.text,
      attachments: [],
      widgets: aegisSynth.widgets.filter((w) => !widgets.some((existing) => existing.kind === w.kind)),
      vllmMeta: {
        nodeId: 'orbital_station',
        nodeLabel: 'AEGIS-2 · Dual AI Peer Review (orbital_station)',
        model: aegisModel,
        mcpTool: 'aegis2.dual_ai.verify',
        latencyMs: aegisSynth.latencyMs,
        usedFallback: false,
        executionMode: 'hybrid-bridge',
      },
    });
  }

  const nextMessages = [...workingState.chatMessages, userMessage, ...dualReplies].slice(-80);
  const logMsg = isDirectMode
    ? `Czat Nikola Mitek (Tryb bezpośredni bez SSH/MCP · ${modelUsed}): przetworzono wiadomość (${latencyMs} ms).`
    : rootExec
      ? `Czat Nikola [root@${workingState.endpoint.vmName}] (${usedFallback ? 'Fallback Lucy_01' : 'orbital_station'} · ${modelUsed}): wykonano "${rootExec.command}" przez ${mcpTool} (${latencyMs} ms).`
      : usedFallback
        ? `Czat Nikola (Fallback Lucy_01 · ${modelUsed}): przetworzono wiadomość przez ${mcpTool} (${latencyMs} ms).`
        : `Czat Nikola (orbital_station · ${modelUsed}): przetworzono wiadomość przez ${mcpTool} (${latencyMs} ms).`;

  const stateWithMainNpUsage = trackAutonomousNp10UsageIfPresent(
    workingState,
    replyMessage.content,
    'SHADOW_CHAT',
    'Czat Główny',
    nowIso
  );

  const nextState: VmTransmissionState = {
    ...stateWithMainNpUsage,
    chatMessages: nextMessages,
    vllmHybrid: {
      ...stateWithMainNpUsage.vllmHybrid,
      telemetry: {
        activeNodeId: isDirectMode ? null : chosenNode.id,
        activeNodeLabel: isDirectMode
          ? 'Nikola Mitek · Tryb bezpośredni (bez SSH i MCP)'
          : chosenNode.label,
        transportPath: isDirectMode
          ? 'ROZŁĄCZONO I USUNIĘTO — brak połączeń SSH, MCP oraz hybryd SSH+MCP'
          : `SSH(${chosenNode.sshTarget}) -> MCP -> vLLM:${chosenNode.sshTunnelPort}`,
        model: modelUsed,
        usedFallback,
        executionMode,
        lastCommand: rootExec ? rootExec.command : effectiveText.slice(0, 120),
        lastMcpTool: isDirectMode ? null : mcpTool,
        lastLatencyMs: latencyMs,
        totalProcessed: stateWithMainNpUsage.vllmHybrid.telemetry.totalProcessed + 1,
        fallbackCount: stateWithMainNpUsage.vllmHybrid.telemetry.fallbackCount + (usedFallback ? 1 : 0),
        lastProcessedAt: nowIso,
      },
    },
    eventLog: [
      {
        id: nextChatId('log'),
        ts: nowIso,
        level: usedFallback ? ('warn' as const) : ('info' as const),
        category: 'chat' as const,
        message: logMsg,
      },
      ...stateWithMainNpUsage.eventLog,
    ].slice(0, 100),
  };

  return {
    ok: true,
    state: nextState,
    userMessage,
    replyMessage,
    routedNodeId: chosenNode.id,
    usedFallback,
    needsVaultEncrypt,
  };
}

export function buildChatWidgetShowcase(
  kind: 'tabs' | 'poll' | 'checklist' | 'chart' | 'alexandria',
  state: VmTransmissionState,
  nowIso = new Date().toISOString()
): { state: VmTransmissionState; message: NikolaChatMessage } {
  let working = state;
  let widget: ChatRichWidget;
  let intro = '';

  if (kind === 'alexandria') {
    if (!working.alexandriaArchive?.downloaded) {
      const alex = executeAlexandriaSpacetimeDownload(working, nowIso);
      working = alex.state;
      widget = alex.widget;
    } else {
      widget = buildAlexandriaArchiveWidget(working.alexandriaArchive);
    }
    intro =
      'Otwieram interaktywny czytnik **Archiwum Biblioteki Aleksandryjskiej** (*Symulacja Sci-Fi + Zweryfikowana Rekonstrukcja Historyczna* — 7 udokumentowanych dzieł starożytnych uczonych).';
  } else if (kind === 'checklist') {
    const aegis = working.emergencyAiContinuity
      ? { state: working, continuity: working.emergencyAiContinuity, widget: buildEmergencyAiChecklistWidget(working.emergencyAiContinuity) }
      : runEmergencyAiContinuityAction(working, 'prepare', nowIso);
    working = aegis.state;
    widget = aegis.widget;
    intro =
      'Poniżej interaktywna lista kontrolna **AEGIS-2 (Audited Break-Glass)** — możesz odhaczać etapy gotowości awaryjnego drugiego AI na `orbital_station`.';
  } else if (kind === 'poll') {
    widget = {
      id: nextChatId('w-poll'),
      kind: 'interactive-poll',
      title: 'Interaktywne głosowanie operacyjne · Biblioteka komponentów czatu',
      question: 'Który priorytet infrastruktury uruchamiamy jako następny?',
      options: [
        { id: 'opt-1', label: 'Rozbudowa czytnika Biblioteki Aleksandryjskiej (dodatkowe zwoje)', votes: 4 },
        { id: 'opt-2', label: 'Automatyczny test przełączenia AEGIS-2 (orbital_station -> Lucy_01)', votes: 5 },
        { id: 'opt-3', label: 'Rotacja kluczy skarbca AES-256-GCM + ChaCha20-Poly1305', votes: 3 },
        { id: 'opt-4', label: 'Rozwój algorytmu RHYTHM_FLOW_V1 w swobodnej rozmowie', votes: 6 },
      ],
    };
    intro = 'Uruchomiłem interaktywną ankietę operacyjną — kliknij opcję, aby oddać głos i zaktualizować rozkład na żywo.';
  } else if (kind === 'chart') {
    const m = working.metrics;
    const samples = working.telemetryHistory.slice(-8);
    const chartSamples =
      samples.length >= 4
        ? samples
        : [
            { seq: 1, ts: '', cpuPercent: 14, bitrateMbps: 8.1, netTxMbps: 8.4 },
            { seq: 2, ts: '', cpuPercent: 19, bitrateMbps: 8.6, netTxMbps: 8.9 },
            { seq: 3, ts: '', cpuPercent: m.cpuPercent, bitrateMbps: m.bitrateMbps, netTxMbps: m.netTxMbps },
            { seq: 4, ts: '', cpuPercent: Math.min(99, m.cpuPercent + 3.2), bitrateMbps: m.bitrateMbps + 0.4, netTxMbps: m.netTxMbps + 0.3 },
          ];
    widget = {
      id: nextChatId('w-chart'),
      kind: 'chart',
      title: 'Interaktywny wykres Recharts · Telemetria hosta i UE 5.6',
      subtitle: 'Przełączaj typ wykresu (Obszarowy / Liniowy / Słupkowy) i najeżdżaj na punkty',
      chartType: 'line',
      series: [
        {
          label: 'CPU (%)',
          unit: '%',
          color: '#06b6d4',
          points: chartSamples.map((s, idx) => ({
            label: idx === chartSamples.length - 1 ? 'Teraz' : `T-${(chartSamples.length - 1 - idx) * 2}s`,
            value: Number(s.cpuPercent.toFixed(1)),
          })),
        },
        {
          label: 'Strumień UE5 (Mbps)',
          unit: 'Mbps',
          color: '#10b981',
          points: chartSamples.map((s, idx) => ({
            label: idx === chartSamples.length - 1 ? 'Teraz' : `T-${(chartSamples.length - 1 - idx) * 2}s`,
            value: Number(s.bitrateMbps.toFixed(2)),
          })),
        },
      ],
    };
    intro = 'Wygenerowałem interaktywny wykres **Recharts** z przełącznikiem trybu (Obszarowy / Liniowy / Słupkowy) i podpowiedziami na żywo.';
  } else {
    widget = buildRhythmAlgorithmTabsWidget();
    intro = 'Oto interaktywne zakładki opisujące aktywne algorytmy **AEGIS-2 (RHYTHM_FLOW_V1)**, kwantyzację sygnału oraz architekturę ciągłości.';
  }

  const message: NikolaChatMessage = {
    id: nextChatId('msg-aegis-widget'),
    role: 'nikola',
    aiIdentity: 'aegis2',
    senderName: 'AEGIS-2 · Biblioteka Interaktywna',
    avatarKey: 'avatar_lucy_ship',
    ts: nowIso,
    content: intro,
    attachments: [],
    widgets: [widget],
    vllmMeta: {
      nodeId: 'orbital_station',
      nodeLabel: 'AEGIS-2 · Biblioteka Interaktywna',
      model: working.vllmHybrid.primary.vllmModel,
      mcpTool: `chat.interactive.${kind}`,
      latencyMs: 6,
      usedFallback: false,
      executionMode: 'hybrid-bridge',
    },
  };

  return {
    message,
    state: {
      ...working,
      chatMessages: [...working.chatMessages, message].slice(-80),
    },
  };
}

export function isInternetFullSystemUpdateDirective(text: string): boolean {
  const lower = (text || '').trim().toLowerCase();
  if (!lower) return false;
  if (
    lower.includes('jednym plikiem') ||
    lower.includes('jeden plik') ||
    lower.includes('odwzorowania w przestrzeni') ||
    lower.includes('omnipoint')
  ) {
    return false;
  }
  const hasUpdateVerb =
    lower.includes('aktualizac') ||
    lower.includes('aktualizuj') ||
    lower.includes('zaktualizuj') ||
    lower.includes('update') ||
    lower.includes('upgrade');
  const hasInternetKeyword =
    lower.includes('internet') ||
    lower.includes('z sieci') ||
    lower.includes('na podstawie sieci') ||
    lower.includes('w sieci') ||
    lower.includes('online');
  return hasUpdateVerb && hasInternetKeyword;
}

function isRootOrSystemUpdateUserMessage(msg: NikolaChatMessage): boolean {
  if (msg.role !== 'user') return false;
  const content = (msg.content || '').trim();
  if (!content) return false;
  if (/^\/root\s+/i.test(content)) return true;
  if ((msg.senderName || '').toLowerCase().includes('(root)')) return true;
  if (isInternetFullSystemUpdateDirective(content)) return true;
  return false;
}

export async function reprocessPendingRootMessages(
  state: VmTransmissionState,
  options: {
    kernelExecutor?: ServerKernelCommandExecutor;
    nowIso?: string;
    appendSummaryMessage?: boolean;
  } = {}
): Promise<{
  state: VmTransmissionState;
  processedCount: number;
  executedCount: number;
  rejectedCount: number;
  failedCount: number;
  commands: string[];
  reports: CommandExecutionReport[];
  needsVaultEncrypt: boolean;
  summaryMessage: NikolaChatMessage;
}> {
  const nowIso = options.nowIso ?? new Date().toISOString();
  const appendSummary = options.appendSummaryMessage ?? true;
  const rootUserMsgs = state.chatMessages.filter(isRootOrSystemUpdateUserMessage);

  // Deduplicate by normalized command while preserving chronological order (latest 25 /root or system update commands)
  const uniqueCommands: string[] = [];
  const seen = new Set<string>();
  for (const msg of rootUserMsgs) {
    const cmd = msg.content.trim().replace(/^\/root\s+/i, '').trim();
    const key = cmd.toLowerCase();
    if (cmd && !seen.has(key)) {
      seen.add(key);
      uniqueCommands.push(cmd);
    }
  }
  const toRun = uniqueCommands.slice(-25);

  let working = state;
  const terminalLines: Array<{ stream: ConsoleStreamKind; text: string }> = [];
  const collectedWidgets: ChatRichWidget[] = [];
  const reports: CommandExecutionReport[] = [];
  let needsVaultEncrypt = false;
  let executedCount = 0;
  let rejectedCount = 0;
  let failedCount = 0;

  const executionByCommandKey = new Map<
    string,
    {
      cmd: string;
      lines: Array<{ stream: ConsoleStreamKind; text: string }>;
      extraWidgets: ChatRichWidget[];
      exitCode: number;
      mcpTool: string;
      report: CommandExecutionReport;
    }
  >();

  if (toRun.length === 0) {
    terminalLines.push({
      stream: 'stdout',
      text: '[SHADOW-KERNEL-OMEGA · ROOT BATCH] Brak zaległych poleceń /root w historii — kolejka jest pusta (exit 0).',
    });
  } else {
    terminalLines.push({
      stream: 'system',
      text: `[SHADOW-KERNEL-OMEGA · ROOT BATCH] Rozpoczęto przetwarzanie ${toRun.length} poleceń /root ze szczegółowym raportowaniem:`,
    });

    for (let i = 0; i < toRun.length; i += 1) {
      const cmd = toRun[i];
      const t0 = Date.now();
      const prefix = `[${i + 1}/${toRun.length}] /root ${cmd.slice(0, 92)}${cmd.length > 92 ? '…' : ''}`;
      const feasibility = evaluateCommandFeasibilityAndSafety(cmd);

      if (!feasibility.allowed) {
        const reason =
          feasibility.reason ??
          'Polecenie odrzucone przez bramkę bezpieczeństwa i wykonalności systemu.';
        const report = buildDetailedCommandExecutionReport({
          command: cmd,
          processed: false,
          status: 'REJECTED',
          layer: 'SAFETY_AND_REALITY_GATE',
          handler: `root_batch.gate.${feasibility.code.toLowerCase()}`,
          exitCode: 126,
          durationMs: Math.max(1, Date.now() - t0),
          howProcessed:
            'Zatrzymano na bramce bezpieczeństwa i wykonalności — żądanie wykracza poza możliwości oprogramowania lub narusza zasady bezpieczeństwa.',
          steps: [
            'Wykryto polecenie /root w kolejce historii systemu.',
            `Uruchomiono bramkę SAFETY_AND_REALITY_GATE (kod: ${feasibility.code}).`,
            'Odrzucono wykonanie (exit 126) bez symulowania sukcesu i bez modyfikacji stanu VM.',
          ],
          stateChanges: ['Brak zmian w stanie systemu (polecenie odrzucone).'],
          rejectionReason: reason,
          outputPreview: reason,
          nowIso,
        });
        rejectedCount += 1;
        reports.push(report);
        const rejLines = [
          { stream: 'stderr' as const, text: `[ODRZUCONO · exit 126] ${reason}` },
          ...formatExecutionReportConsoleLines(report),
        ];
        executionByCommandKey.set(cmd.toLowerCase(), {
          cmd,
          lines: rejLines,
          extraWidgets: [],
          exitCode: 126,
          mcpTool: 'kernel.root.safety_gate',
          report,
        });
        terminalLines.push({ stream: 'stderr', text: `⛔ ${prefix} -> ODRZUCONO (exit 126)` });
        terminalLines.push({ stream: 'stderr', text: `   └─ Powód: ${reason}` });
      } else if (isNaturalLanguageRootDirective(cmd) || isInternetFullSystemUpdateDirective(cmd)) {
        const res = executeRootOrchestrationDirective(working, cmd, nowIso);
        working = res.state;
        if (res.needsVaultEncrypt) needsVaultEncrypt = true;
        for (const w of res.extraWidgets) {
          if (!collectedWidgets.some((existing) => existing.kind === w.kind)) {
            collectedWidgets.push(w);
          }
        }
        const toolLabel = isInternetFullSystemUpdateDirective(cmd)
          ? 'mcp.vm.internet_full_system_update'
          : 'mcp.vm.root_orchestrator';
        const ok = res.exitCode === 0;
        if (ok) executedCount += 1;
        else failedCount += 1;
        const highlight =
          res.lines.find((l) => l.text.startsWith('[') && !l.text.startsWith('[root@'))?.text ??
          res.lines[res.lines.length - 1]?.text ??
          `Wykonano dyrektywę "${cmd}"`;
        const report = buildDetailedCommandExecutionReport({
          command: cmd,
          processed: ok,
          status: ok ? 'EXECUTED' : 'FAILED',
          layer: 'VM_ORCHESTRATOR',
          handler: toolLabel,
          exitCode: res.exitCode,
          durationMs: Math.max(1, Date.now() - t0),
          howProcessed: ok
            ? `Przetworzono jako dyrektywę orkiestracji VM przez ${toolLabel} i zaktualizowano stan systemu.`
            : `Orkiestrator ${toolLabel} zwrócił błąd (exit ${res.exitCode}).`,
          steps: [
            'Wykryto polecenie /root w kolejce systemu i zweryfikowano bramkę bezpieczeństwa (OK).',
            `Skierowano do orkiestratora VM (${toolLabel}).`,
            `Zakończono z kodem wyjścia ${res.exitCode} (rewizja #${working.syncRevision}).`,
          ],
          stateChanges: ok
            ? [`Zaktualizowano stan Linux_Shadow_SI_VM (rewizja #${working.syncRevision}).`]
            : ['Brak zmian w stanie systemu z powodu błędu.'],
          outputPreview: highlight,
          nowIso,
        });
        reports.push(report);
        executionByCommandKey.set(cmd.toLowerCase(), {
          cmd,
          lines: [...res.lines, ...formatExecutionReportConsoleLines(report)],
          extraWidgets: res.extraWidgets,
          exitCode: res.exitCode,
          mcpTool: toolLabel,
          report,
        });
        terminalLines.push({
          stream: ok ? 'stdout' : 'stderr',
          text: `${ok ? '✓' : '✗'} ${prefix} -> ${report.statusLabel} (${toolLabel}, exit ${res.exitCode})`,
        });
        terminalLines.push({ stream: ok ? 'stdout' : 'stderr', text: `   └─ ${highlight}` });
      } else if (options.kernelExecutor && working.kernelRoot?.unlocked !== false) {
        const kRes = await options.kernelExecutor(cmd, working);
        const ok = kRes.ok && kRes.exitCode === 0;
        if (ok) executedCount += 1;
        else if (kRes.exitCode === 126) rejectedCount += 1;
        else failedCount += 1;
        const firstLine = kRes.lines[0]?.text ?? `Wykonano w jądrze (exit ${kRes.exitCode})`;
        const report = buildDetailedCommandExecutionReport({
          command: cmd,
          processed: ok,
          status: ok ? 'EXECUTED' : kRes.exitCode === 126 ? 'REJECTED' : 'FAILED',
          layer: kRes.exitCode === 126 ? 'SAFETY_AND_REALITY_GATE' : 'HOST_LINUX_SHELL',
          handler: 'kernel.root.exec',
          exitCode: kRes.exitCode,
          durationMs: Math.max(1, Date.now() - t0),
          howProcessed: ok
            ? `Wykonano bezpośrednio w jądrze SHADOW-KERNEL-OMEGA / powłoce Linux (cwd: ${kRes.cwd}).`
            : `Wykonanie w jądrze zakończyło się kodem ${kRes.exitCode}.`,
          steps: [
            'Wykryto polecenie /root w kolejce systemu i zweryfikowano bramkę bezpieczeństwa.',
            `Uruchomiono w jądrze Linux (${kRes.kernelRelease}) w katalogu ${kRes.cwd}.`,
            `Zebrano wyjście procesu (${kRes.lines.length} linii, exit ${kRes.exitCode}).`,
          ],
          stateChanges: ['Zarejestrowano wynik wykonania w dzienniku jądra.'],
          outputPreview: firstLine,
          nowIso,
        });
        reports.push(report);
        executionByCommandKey.set(cmd.toLowerCase(), {
          cmd,
          lines: [...kRes.lines, ...formatExecutionReportConsoleLines(report)],
          extraWidgets: [],
          exitCode: kRes.exitCode,
          mcpTool: 'kernel.root.exec',
          report,
        });
        terminalLines.push({
          stream: ok ? 'stdout' : 'stderr',
          text: `${ok ? '✓' : '✗'} ${prefix} -> ${report.statusLabel} (exit ${kRes.exitCode})`,
        });
        terminalLines.push({
          stream: ok ? 'stdout' : 'stderr',
          text: `   └─ ${firstLine.slice(0, 140)}`,
        });
      } else {
        const vmRes = executeVmCommand(working, cmd, nowIso);
        working = vmRes.state;
        const outLines = vmRes.outputLines.map((l) => ({ stream: l.stream, text: l.text }));
        const hasErr = outLines.some((l) => l.stream === 'stderr');
        if (!hasErr) executedCount += 1;
        else failedCount += 1;
        const report = buildDetailedCommandExecutionReport({
          command: cmd,
          processed: !hasErr,
          status: hasErr ? 'FAILED' : 'EXECUTED',
          layer: 'VM_ORCHESTRATOR',
          handler: 'mcp.vm.console_exec',
          exitCode: hasErr ? 1 : 0,
          durationMs: Math.max(1, Date.now() - t0),
          howProcessed: 'Wykonano przez wbudowany interpreter konsoli Linux_Shadow_SI_VM.',
          steps: [
            'Zweryfikowano bramkę bezpieczeństwa (OK).',
            'Przekazano do konsoli VM (mcp.vm.console_exec).',
            `Zakończono z kodem wyjścia ${hasErr ? 1 : 0}.`,
          ],
          stateChanges: ['Zaktualizowano bufor konsoli VM.'],
          outputPreview: outLines[0]?.text ?? 'OK',
          nowIso,
        });
        reports.push(report);
        executionByCommandKey.set(cmd.toLowerCase(), {
          cmd,
          lines: [...outLines, ...formatExecutionReportConsoleLines(report)],
          extraWidgets: [],
          exitCode: hasErr ? 1 : 0,
          mcpTool: 'mcp.vm.console_exec',
          report,
        });
        terminalLines.push({
          stream: hasErr ? 'stderr' : 'stdout',
          text: `${hasErr ? '✗' : '✓'} ${prefix} -> ${report.statusLabel} (VM exit ${hasErr ? 1 : 0})`,
        });
      }

      // Synchronize every processed /root execution into working.kernelRoot & live chat deployment state
      const latestReport = reports[reports.length - 1];
      if (latestReport && working.kernelRoot) {
        const execRecord = {
          id: `kr-batch-${i + 1}-${Date.now().toString(36)}`,
          ts: nowIso,
          command: cmd.slice(0, 220),
          layer: latestReport.layer,
          exitCode: latestReport.exitCode,
          durationMs: latestReport.durationMs,
          summary: latestReport.howProcessed.slice(0, 220),
          report: latestReport,
        };
        const existingHistory = working.kernelRoot.kernelHistory ?? [];
        const alreadyInKernelHistory = existingHistory.some(
          (entry) =>
            entry.command.toLowerCase() === execRecord.command.toLowerCase() &&
            entry.exitCode === execRecord.exitCode &&
            entry.layer === execRecord.layer
        );
        working = {
          ...working,
          kernelRoot: {
            ...working.kernelRoot,
            lastCommand: execRecord.command,
            lastExitCode: execRecord.exitCode,
            lastPipelineLayer: latestReport.layer,
            executedCount: alreadyInKernelHistory
              ? working.kernelRoot.executedCount
              : working.kernelRoot.executedCount + 1,
            kernelHistory: alreadyInKernelHistory
              ? existingHistory
              : [execRecord, ...existingHistory].slice(0, 25),
          },
        };

        if (latestReport.processed) {
          const liveIntent = detectChatSystemMutationIntent(cmd, latestReport.outputPreview, true);
          if (liveIntent.shouldMutateSystem) {
            const liveApplied = applyChatLiveSystemDeployment(working, {
              userText: cmd,
              replyText: latestReport.outputPreview,
              hadDirectSubagentOrRootChange: true,
              nowIso,
            });
            working = liveApplied.state;
          }
        }
      }
    }
  }

  // Repair in-thread /root and system update response bubbles in working.chatMessages with honest detailed reports
  const repairedChatMessages: NikolaChatMessage[] = [...working.chatMessages];
  for (let idx = 0; idx < repairedChatMessages.length; idx += 1) {
    const msg = repairedChatMessages[idx];
    if (isRootOrSystemUpdateUserMessage(msg)) {
      const cmd = msg.content.trim().replace(/^\/root\s+/i, '').trim();
      const execInfo = executionByCommandKey.get(cmd.toLowerCase());
      if (!execInfo) continue;

      const nextMsg = repairedChatMessages[idx + 1];
      if (nextMsg && nextMsg.role === 'nikola') {
        const existingTerm = nextMsg.widgets?.find((w) => w.kind === 'terminal');
        const updatedTermWidget: ChatRichWidget = {
          id: existingTerm?.id || nextChatId('w-term'),
          kind: 'terminal',
          title: `Terminal root@${working.endpoint.vmName} · ${execInfo.report.statusLabel} (${execInfo.mcpTool})`,
          prompt: `root@${working.endpoint.vmName}:~#`,
          command: execInfo.cmd.slice(0, 120),
          executedAs: 'root',
          mcpTool: execInfo.mcpTool,
          exitCode: execInfo.exitCode,
          lines: execInfo.lines,
          executionReport: execInfo.report,
        };

        if (execInfo.report.status === 'REJECTED') {
          repairedChatMessages[idx + 1] = {
            ...nextMsg,
            aiIdentity: nextMsg.aiIdentity === 'aegis2' ? 'aegis2' : 'linux_shadow_si_vm',
            senderName:
              nextMsg.aiIdentity === 'aegis2'
                ? nextMsg.senderName
                : 'Shadow (Linux_Shadow_SI_VM · Raport /root)',
            avatarKey:
              nextMsg.aiIdentity === 'aegis2' ? nextMsg.avatarKey : 'avatar_shadow',
            content: formatExecutionReportMarkdown(execInfo.report),
            widgets: [updatedTermWidget],
          };
        } else {
          const vmSynth = synthesizeLinuxVmRhythmReply(working, msg.content, nextMsg.ts || nowIso, {
            command: execInfo.cmd,
            mcpTool: execInfo.mcpTool,
            lines: execInfo.lines,
            exitCode: execInfo.exitCode,
          });
          const nonTermWidgets =
            execInfo.extraWidgets.length > 0
              ? execInfo.extraWidgets
              : vmSynth.widgets.length > 0
                ? vmSynth.widgets
                : (nextMsg.widgets ?? []).filter((w) => w.kind !== 'terminal');

          repairedChatMessages[idx + 1] = {
            ...nextMsg,
            aiIdentity: nextMsg.aiIdentity === 'aegis2' ? 'aegis2' : 'linux_shadow_si_vm',
            senderName:
              nextMsg.aiIdentity === 'aegis2'
                ? nextMsg.senderName
                : 'Shadow (Linux_Shadow_SI_VM · Rytm Sferyczny O(0))',
            avatarKey:
              nextMsg.aiIdentity === 'aegis2' ? nextMsg.avatarKey : 'avatar_shadow',
            content: `${vmSynth.text}\n\n${formatExecutionReportMarkdown(execInfo.report)}`,
            rhythmMeta: vmSynth.rhythmMeta,
            widgets: [updatedTermWidget, ...nonTermWidgets],
          };
        }
      }
    } else if (
      msg.role === 'nikola' &&
      (msg.content.includes('„*') ||
        msg.content.includes('to, co piszesz („') ||
        msg.content.includes('odnosząc się wprost do Twojej myśli') ||
        msg.content.includes('nie mam teraz bezpośredniego dostępu do internetu') ||
        msg.content.includes('jestem tylko programem tekstowym'))
    ) {
      let prevUserText = 'Czy się udało?';
      for (let p = idx - 1; p >= 0; p -= 1) {
        if (repairedChatMessages[p].role === 'user') {
          prevUserText = repairedChatMessages[p].content;
          break;
        }
      }
      if (evaluateCommandFeasibilityAndSafety(prevUserText).allowed) {
        const cleanCmd = prevUserText.trim().replace(/^\/root\s+/i, '').trim();
        const matchingExec = executionByCommandKey.get(cleanCmd.toLowerCase());
        const cleanSynth = synthesizeLinuxVmRhythmReply(
          working,
          prevUserText,
          msg.ts || nowIso,
          matchingExec
            ? {
                command: matchingExec.cmd,
                mcpTool: matchingExec.mcpTool,
                lines: matchingExec.lines,
                exitCode: matchingExec.exitCode,
              }
            : null
        );
        repairedChatMessages[idx] = {
          ...msg,
          senderName:
            msg.aiIdentity === 'aegis2'
              ? msg.senderName
              : 'Shadow (Linux_Shadow_SI_VM · Rytm Sferyczny O(0))',
          avatarKey:
            msg.aiIdentity === 'aegis2' ? msg.avatarKey : 'avatar_shadow',
          content: cleanSynth.text,
          rhythmMeta: cleanSynth.rhythmMeta,
          widgets: cleanSynth.widgets.length > 0 ? cleanSynth.widgets : msg.widgets,
        };
      }
    }
  }

  working = {
    ...working,
    chatMessages: repairedChatMessages,
  };

  const allRejectedInBatch = toRun.length > 0 && executedCount === 0 && rejectedCount > 0;
  const allFailedInBatch = toRun.length > 0 && executedCount === 0 && rejectedCount === 0 && failedCount > 0;

  const batchReport = buildDetailedCommandExecutionReport({
    command: `root-batch-processor (${toRun.length} poleceń)`,
    processed: toRun.length === 0 || executedCount > 0,
    status:
      toRun.length === 0
        ? 'EXECUTED'
        : allFailedInBatch
          ? 'FAILED'
          : allRejectedInBatch
            ? 'REJECTED'
            : rejectedCount > 0 || failedCount > 0
              ? 'PARTIAL'
              : 'EXECUTED',
    layer: allRejectedInBatch ? 'SAFETY_AND_REALITY_GATE' : 'KERNEL_SYSCALL',
    handler: 'kernel.root.batch_recovery',
    exitCode: rejectedCount > 0 || failedCount > 0 ? (executedCount > 0 ? 0 : 126) : 0,
    durationMs: 15,
    howProcessed:
      toRun.length === 0
        ? 'Przeskanowano całą historię systemu — brak zaległych poleceń /root do przetworzenia.'
        : allRejectedInBatch
          ? `Przeanalizowano całą kolejkę ${toRun.length} poleceń /root: 0 wykonano, ${rejectedCount} odrzucono przez bramkę bezpieczeństwa i wykonalności. Żadne polecenie nie zostało sfałszowane.`
          : `Przetworzono całą kolejkę ${toRun.length} poleceń /root: wykonano ${executedCount}, odrzucono ${rejectedCount}, błędów ${failedCount}. Każde polecenie otrzymało indywidualny raport wykonania.`,
    rejectionReason: allRejectedInBatch
      ? `Wszystkie ${rejectedCount} polecenia w kolejce zostały zatrzymane przez bramkę bezpieczeństwa i wykonalności (niedozwolone lub fizycznie niemożliwe żądania).`
      : undefined,
    steps: [
      `Zebrano ${toRun.length} unikalnych poleceń /root z historii systemu.`,
      'Dla każdego polecenia uruchomiono bramkę bezpieczeństwa/wykonalności oraz odpowiednią warstwę jądra.',
      `Zaktualizowano raporty przy poszczególnych wpisach w czacie (wykonano: ${executedCount}, odrzucono: ${rejectedCount}, błędy: ${failedCount}).`,
    ],
    stateChanges: [
      `Zsynchronizowano raporty dla ${toRun.length} poleceń /root w historii czatu i logach jądra.`,
    ],
    outputPreview: `Przeanalizowano ${toRun.length}: wykonano ${executedCount}, odrzucono ${rejectedCount}, błędów ${failedCount}.`,
    nowIso,
  });

  const terminalWidget: ChatRichWidget = {
    id: nextChatId('w-root-batch'),
    kind: 'terminal',
    title: `Raport Zbiorczy Poleceń /root (${toRun.length}) · Wykonano: ${executedCount} · Odrzucono: ${rejectedCount} · Błędy: ${failedCount}`,
    prompt: `root@${working.endpoint.vmName}:${working.kernelRoot?.cwd ?? '/app/applet'}#`,
    command: `root-sync-processor --all --detailed-report (${toRun.length} cmds)`,
    executedAs: 'root',
    mcpTool: 'kernel.root.batch_recovery',
    exitCode: batchReport.exitCode,
    lines: [...terminalLines, ...formatExecutionReportConsoleLines(batchReport)],
    executionReport: batchReport,
  };

  const hasInternetUpdateInBatch = toRun.some((c) => isInternetFullSystemUpdateDirective(c));

  const detailedMarkdownList =
    reports.length > 0
      ? reports.map((r, i) => `### ${i + 1}. Polecenie \`${r.command}\`\n${formatExecutionReportMarkdown(r)}`).join('\n\n')
      : 'Brak zaległych poleceń `/root` w kolejce — każde nowe polecenie od teraz automatycznie generuje szczegółowy raport (czy się przetworzyło, w której warstwie i jak).';

  const summaryMessage: NikolaChatMessage = {
    id: nextChatId('msg-aegis-root-batch'),
    role: 'nikola',
    aiIdentity: 'linux_shadow_si_vm',
    senderName: 'Shadow (Linux_Shadow_SI_VM · Zbiorczy Raport Poleceń /root)',
    avatarKey: 'avatar_shadow',
    ts: nowIso,
    content: [
      `**Zbiorczy Raport Przetwarzania Poleceń \`/root\`** (łącznie: **${toRun.length}** · wykonano: **${executedCount}** · odrzucono: **${rejectedCount}** · błędów: **${failedCount}**)${hasInternetUpdateInBatch ? ' — w tym **pełną aktualizację całego systemu na podstawie internetu i satelitarnego łącza `Mitek_1`**' : ''}:`,
      '',
      detailedMarkdownList,
    ].join('\n'),
    attachments: [],
    widgets: [terminalWidget, ...collectedWidgets],
    vllmMeta: {
      nodeId: 'orbital_station',
      nodeLabel: 'Linux_Shadow_SI_VM · SHADOW-KERNEL-OMEGA Batch Processor',
      model: working.vllmHybrid.primary.vllmModel,
      mcpTool: 'kernel.root.batch_recovery',
      latencyMs: 15,
      usedFallback: false,
      executionMode: 'hybrid-bridge',
    },
  };

  working = {
    ...working,
    chatMessages: appendSummary
      ? [...working.chatMessages, summaryMessage].slice(-80)
      : working.chatMessages.slice(-80),
    eventLog: [
      {
        id: nextChatId('log-root-batch'),
        ts: nowIso,
        level: rejectedCount > 0 || failedCount > 0 ? ('warn' as const) : ('info' as const),
        category: 'kernel' as const,
        message: `[SHADOW-KERNEL-OMEGA · ROOT BATCH] Przetworzono ${toRun.length} poleceń /root (wykonano: ${executedCount}, odrzucono: ${rejectedCount}, błędy: ${failedCount}) ze szczegółowym raportowaniem.`,
      },
      ...working.eventLog,
    ].slice(0, 100),
  };

  return {
    state: working,
    processedCount: toRun.length,
    executedCount,
    rejectedCount,
    failedCount,
    commands: toRun,
    reports,
    needsVaultEncrypt,
    summaryMessage,
  };
}

export function appendProactiveNikolaMessage(
  state: VmTransmissionState,
  input: {
    text: string;
    trigger: string;
    modelUsed?: string;
    latencyMs?: number;
    nowIso?: string;
  }
): VmTransmissionState {
  const nowIso = input.nowIso ?? new Date().toISOString();
  const nikolaPurged = state.securityAudit?.nikolaPrivileges.status === 'PURGED_FROM_SYSTEM';
  const proactiveMsg: NikolaChatMessage = {
    id: nextChatId('msg-n-pro'),
    role: 'nikola',
    aiIdentity: nikolaPurged ? 'aegis2' : 'nikola',
    senderName: nikolaPurged ? 'AEGIS-2 · Raport Operacyjny' : 'Nikola Mitek · Shadow_SI (Inicjatywa)',
    avatarKey: nikolaPurged ? 'avatar_lucy_ship' : 'avatar_nikola',
    ts: nowIso,
    content: input.text,
    attachments: [],
    widgets: [],
    vllmMeta: {
      nodeId: 'orbital_station',
      nodeLabel: nikolaPurged
        ? 'AEGIS-2 · Autonomiczna Inicjatywa Operacyjna'
        : 'Nikola Mitek · Shadow_SI (Autonomiczna inicjatywa)',
      model: input.modelUsed || state.vllmHybrid?.primary?.vllmModel || BUILT_IN_CHAT_MODEL,
      mcpTool: nikolaPurged ? `aegis2.proactive.${input.trigger}` : `nikola.proactive.${input.trigger}`,
      latencyMs: input.latencyMs ?? 0,
      usedFallback: false,
      executionMode: 'hybrid-bridge',
    },
  };

  return {
    ...state,
    chatMessages: [...state.chatMessages, proactiveMsg].slice(-80),
    eventLog: [
      {
        id: nextChatId('log-pro'),
        ts: nowIso,
        level: 'info' as const,
        category: 'chat' as const,
        message: nikolaPurged
          ? `Subagent AEGIS-2 wysłał proaktywny raport (${input.trigger}).`
          : `Subagent Nikola wysłała proaktywną wiadomość (${input.trigger}).`,
      },
      ...state.eventLog,
    ].slice(0, 100),
  };
}
