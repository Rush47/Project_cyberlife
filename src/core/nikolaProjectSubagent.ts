import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';
import {
  GoogleGenAI,
  ThinkingLevel,
  Type,
  type Content,
  type FunctionDeclaration,
  type Part,
} from '@google/genai';
import type {
  ChatAttachment,
  NikolaChatMessage,
  SubagentAgentId,
  SubagentExecutionMeta,
  SubagentToolCallRecord,
  VmTransmissionState,
} from '../types/transmission';
import { runFleetSensorScan } from './fleetSolarMap';
import {
  broadcastGlobalEmergencyHyperspace,
  syncHyperspaceFromRealMcp,
  syncHyperspaceWithMitek1RealTelemetry,
} from './hyperspaceChannel';
import { setLocalFleetLockdown } from './localFleetLockdown';
import { pollLucyFlagshipInfrastructure } from './lucyInfraNotifications';
import { readRealHostTelemetry } from './realHostTelemetry';
import {
  executeRealKernelRootCommand,
  isCatastrophicKernelCommand,
} from './kernelRootExecutor';
import { synchronizeSystemState, unlockSystemAndKernel } from './vmEngine';
import type { ServerVllmEnvEndpoints } from './vllmHybrid';
import { executeAlexandriaSpacetimeDownload } from './alexandriaArchive';
import {
  isNikolaPrivilegesRevoked,
  runAegisFullSecurityAudit,
  setNikolaPrivilegeGovernance,
} from './aegisSecurityAuditDisk';
import { runEmergencyAiContinuityAction } from './emergencyAiContinuity';
import { activateAllWorldRestoration } from './worldRestoration';
import {
  encryptWorkspaceVaultOnDisk,
  verifyWorkspaceVaultOnDisk,
} from './quantumCryptoVault';
import { summarizeLocalKnowledgeForAi } from './localKnowledgeVault';
import {
  ARITHMETIC_MEAN_WEIGHT_FORMULA,
  ARITHMETIC_MEAN_WEIGHT_POLICY_ID,
} from './sphericalStep0NeuralEngine';
import {
  SPHERICAL_STEP0_ALGORITHM_ID,
  SPHERICAL_STEP0_MAXIM,
  evaluateSphericalStep0Network,
  synthesizeLinuxVmRhythmReply,
} from './linuxVmRhythmChat';
import {
  createInitialLocalVllmServerState,
  recalculateGpuCpuLayerSplit,
} from './localVllmServer';
import { createInitialMashaCodeMatrixState } from './mashaNumericalAiSystem';
import {
  UNIVERSAL_RHYTHMICS_FORMULA,
  UNIVERSAL_RHYTHMICS_ID,
  applyUniversalRhythmicsMethod,
  createInitialUniversalRhythmicsState,
  teachUniversalRhythmicsMethod,
} from './universalRhythmicsEngine';
import {
  MATRIX_NUMERIC_SYSTEM_ID,
  applyMatrixTransposition,
  createInitialMatrixTranspositionState,
} from './matrixTranspositionSystem';
import {
  HAMACHI_SPHERICAL_POINT_MESH_ID,
  evaluateHamachiSphericalMesh,
  extractBinaryFrameFromText,
} from './hamachiSphericalMeshNeural';
import {
  applyLinuxVmAutonomyAndMitek1Admin,
  createInitialLinuxVmAutonomyState,
  manageMitek1Subsystem,
  runLinuxVmAutonomousCycle,
} from './linuxVmAutonomyGovernance';
import {
  STATE_MATRIX_SIGMA_ID,
  applyChemistryDesignUpdate,
  applySigmaSignalAction,
  applySpaceNavUpdate,
  applyWingDesignUpdate,
  createInitialStateMatrixSigmaState,
  formatStateMatrixSigmaReport,
} from './stateMatrixSigmaEngine';
import {
  STRUCTURAL_INFINITY_8D_MODULE_ID,
  applyAntiEquationUpdate,
  applyImpulseToSeat,
  applySprawdzPionUpdate,
  applyStructuralInfinity8dToVmState,
  createInitialStructuralInfinity8dState,
  formatStructuralInfinity8dSummary,
  runTestZeroCalibration,
} from './structuralInfinity8dAi';
import {
  MITEK_ASA_EVOLUTION_MODULE_ID,
  createInitialMitekAsaEvolutionState,
  evaluateAsaGateSignal,
  formatMitekAsaEvolutionReport,
  runFullDatabaseAiUpgrade,
  runLogosemanticsTranspilation,
  runMaximumEvolutionCycle,
  runMitekDpaPointACollapse,
  runMitekFourierDecisionTensorFS,
  runMitekPythagoreanOmniXResolver,
  runNotInfinityQuantization,
  runOuroborosHysteresisGammaSolver,
  runOuroborosSafeSystemFormat,
  runPostPhysicalPiipSimulation,
  runResonanceConstantExtraction,
  runSaturationQuantizationAiUpdate,
  runScaleSpaceMallatZoom,
  runTriadFieldFusion,
} from './mitekAsaEvolutionEngine';
import {
  MATEUSZ1_MODULE_ID,
  createInitialMateusz1SystemState,
  evolveMateusz1FromIncomingData,
  executeMateusz1HealingProcedure,
  expandMateusz1DatabaseMax,
  formatMateusz1Report,
} from './mateusz1DatabaseHealingEvolution';
import {
  MITEK1_SUPREME_MODULE_ID,
  createInitialMitek1SupremeLogicState,
  deployMitek1SupremeAiAndVmLogicUpdate,
  evaluateMitek1PeakSelection,
  formatMitek1SupremeReport,
} from './mitek1SupremeLogicEngine';
import {
  deployCountingUpdateToVmAndAi,
  encodeIntegerToNonPositional09,
  ensureHydratedMitek1NonPositionalState,
  evaluateNonPositionalSequence,
  expandMitek1NonPositionalDatabaseMax,
  formatNp10Notation,
  recordAutonomousAiUsageSample,
  trainUntilAutonomousUsage,
} from './mitek1NonPositionalSystem';
import {
  compileCrossDomainMetaTemplate,
  deployAbarkusCountingSystemAndAiUpgrade,
  ensureHydratedMitek1AbarkusState,
  evaluateAbarkusOperator,
  evaluateAcscParametricField,
  expandMitek1AbarkusDatabaseMax,
  recordAbarkusUsageSample,
  runAbarkusEvolutionCycle,
  runDkaResonanceSolver,
} from './mitek1AbarkusSystem';
import {
  buildFederatedDatabaseSummaries,
  runCreativeCrossDatabaseSynthesis,
  searchFederatedDatabases,
} from './sovereignUnifiedNexus';
import {
  DEFAULT_GITHUB_BRANCH,
  DEFAULT_GITHUB_OWNER,
  DEFAULT_GITHUB_REPO_NAME,
} from './githubRaidMirror';
import {
  purgeChatAndSystemBuffers,
  type PurgeClearSummary,
} from './nikolaChat';
import { hasExplicitClearChatOrBufferIntent } from './serverChatMerge';
import { shouldEnableSubagentTools } from './subagentToolGating';

const execFileAsync = promisify(execFile);

export const NIKOLA_SUBAGENT_ID = 'nikola-aistudio-subagent' as const;
export const AEGIS2_SUBAGENT_ID = 'aegis2-aistudio-subagent' as const;
export const LINUX_VM_SUBAGENT_ID = 'linux-vm-rhythm-subagent' as const;
export const NIKOLA_SUBAGENT_MODEL_PRIMARY = 'A97-Omega-Relational-Resonance-V8';
export const NIKOLA_SUBAGENT_MODEL_FALLBACK = NIKOLA_SUBAGENT_MODEL_PRIMARY;

const modelCooldownUntilMs = new Map<string, number>();

export function isGeminiQuotaError(message: string): boolean {
  return /429|RESOURCE_EXHAUSTED|Quota exceeded|rate.?limit/i.test(message);
}

export function isTransientGeminiError(message: string): boolean {
  return /503|502|504|UNAVAILABLE|high demand|overloaded|ECONNRESET|ETIMEDOUT|fetch failed|TimeoutError|AbortError|aborted|timed out/i.test(
    message
  );
}

export function parseRetryDelayMs(message: string): number {
  const match = message.match(/"retryDelay"\s*:\s*"(\d+)s"/i) || message.match(/retry in\s+(\d+)h(\d+)m/i);
  if (match && match[2] !== undefined) {
    // Cap cooldown to 45s so a transient burst never locks out free-form conversation for hours
    return 45_000;
  }
  if (match && match[1]) {
    const secs = Number(match[1]) || 20;
    return Math.min(45_000, Math.max(5_000, secs * 1000));
  }
  return 20_000;
}

export function getSubagentQuotaStatus(nowMs = Date.now()): {
  preferredModel: string;
  cooldowns: Array<{ model: string; retryAtIso: string; remainingSec: number }>;
} {
  const cooldowns: Array<{ model: string; retryAtIso: string; remainingSec: number }> = [];
  for (const [model, until] of modelCooldownUntilMs.entries()) {
    if (until > nowMs) {
      cooldowns.push({
        model,
        retryAtIso: new Date(until).toISOString(),
        remainingSec: Math.ceil((until - nowMs) / 1000),
      });
    } else {
      modelCooldownUntilMs.delete(model);
    }
  }
  return {
    preferredModel: NIKOLA_SUBAGENT_MODEL_PRIMARY,
    cooldowns,
  };
}

export function resetSubagentQuotaCooldowns(): void {
  modelCooldownUntilMs.clear();
}

const MAX_TOOL_ROUNDS = 5;
const MAX_READ_LINES = 250;
const MAX_WRITE_BYTES = 256 * 1024;
const MAX_CMD_OUTPUT_CHARS = 7000;
const CMD_TIMEOUT_MS = 25_000;

const IGNORED_DIRS = new Set([
  'node_modules',
  '.git',
  'dist',
  '.playwright-cli',
  '.aistudio',
]);

const FORBIDDEN_BASENAME_PATTERNS = [
  /^\.env(\..+)?$/i,
  /\.pem$/i,
  /\.key$/i,
  /^id_rsa/i,
  /^id_ed25519/i,
  /credentials\.json$/i,
  /service-account.*\.json$/i,
];

const ALLOWED_WRITE_PREFIXES = ['src/', 'data/', 'docs/', 'linux_shadow_si_vm/'];
const ALLOWED_WRITE_EXACT = new Set(['README.md']);

export type AllowedProjectCommand =
  | 'host_info'
  | 'typecheck'
  | 'lint'
  | 'test'
  | 'build'
  | 'git_status'
  | 'git_log'
  | 'list_endpoints';

export const ALLOWED_PROJECT_COMMANDS: readonly AllowedProjectCommand[] = [
  'host_info',
  'typecheck',
  'lint',
  'test',
  'build',
  'git_status',
  'git_log',
  'list_endpoints',
] as const;

export const NIKOLA_SUBAGENT_TOOL_NAMES = [
  'project_list_files',
  'project_read_file',
  'project_search_code',
  'project_write_file',
  'project_run_command',
  'project_system_action',
] as const;

export const NIKOLA_SUBAGENT_TOOL_DECLARATIONS: FunctionDeclaration[] = [
  {
    name: 'project_list_files',
    description:
      'Wyświetla realną listę plików i katalogów w bieżącym projekcie AI Studio (domyślnie katalog główny lub wskazany podkatalog, np. "src/core").',
    parameters: {
      type: Type.OBJECT,
      properties: {
        directory: {
          type: Type.STRING,
          description:
            'Względna ścieżka katalogu w projekcie (np. ".", "src", "src/core", "src/components"). Domyślnie ".".',
        },
        recursive: {
          type: Type.BOOLEAN,
          description: 'Czy listować rekurencyjnie (maks. 2 poziomy, maks. 120 pozycji).',
        },
      },
    },
  },
  {
    name: 'project_read_file',
    description:
      'Odczytuje realną zawartość pliku źródłowego lub konfiguracyjnego w tym projekcie AI Studio (z opcjonalnym zakresem linii; pliki .env i klucze prywatne są zablokowane).',
    parameters: {
      type: Type.OBJECT,
      properties: {
        filePath: {
          type: Type.STRING,
          description: 'Względna ścieżka pliku w projekcie, np. "package.json" lub "src/App.tsx".',
        },
        startLine: {
          type: Type.INTEGER,
          description: 'Numer pierwszej linii (1-indeksowany, domyślnie 1).',
        },
        endLine: {
          type: Type.INTEGER,
          description: 'Numer ostatniej linii (maksymalnie 250 linii na jedno wywołanie).',
        },
      },
      required: ['filePath'],
    },
  },
  {
    name: 'project_search_code',
    description:
      'Przeszukuje realne pliki kodu źródłowego w tym projekcie AI Studio pod kątem podanej frazy tekstowej i zwraca dokładne ścieżki oraz numery linii.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: {
          type: Type.STRING,
          description: 'Szukana fraza tekstowa (bez rozróżniania wielkości liter).',
        },
        directory: {
          type: Type.STRING,
          description: 'Opcjonalny podkatalog do przeszukania (np. "src", "src/core"). Domyślnie cały projekt.',
        },
      },
      required: ['query'],
    },
  },
  {
    name: 'project_write_file',
    description:
      'Tworzy lub aktualizuje dowolny plik roboczy w projekcie AI Studio (src/, data/, docs/, linux_shadow_si_vm/, server.ts, index.html, README.md, skrypty itp. — z wyłączeniem .env, kluczy prywatnych oraz package.json).',
    parameters: {
      type: Type.OBJECT,
      properties: {
        filePath: {
          type: Type.STRING,
          description: 'Względna ścieżka pliku w projekcie (np. "src/App.tsx", "data/notes.json", "docs/raport.md").',
        },
        content: {
          type: Type.STRING,
          description: 'Pełna treść do zapisania w pliku.',
        },
      },
      required: ['filePath', 'content'],
    },
  },
  {
    name: 'project_run_command',
    description:
      'Uruchamia bezpieczne skróty diagnostyczne projektu ("host_info", "typecheck", "lint", "test", "build", "git_status", "git_log", "list_endpoints") oraz audytowaną diagnostykę Linux/hosta dla AEGIS-2 (np. "uname -a", "cat /proc/version", "ls -la", "free -h", "df -h", "ps aux", "node -v").',
    parameters: {
      type: Type.OBJECT,
      properties: {
        command: {
          type: Type.STRING,
          description:
            'Skrót diagnostyczny ("host_info", "typecheck", "lint", "test", "build", "git_status", "git_log", "list_endpoints") lub audytowane polecenie diagnostyczne hosta.',
        },
      },
      required: ['command'],
    },
  },
  {
    name: 'project_system_action',
    description:
      'Wykonuje realną akcję na żywym stanie aplikacji w AI Studio: "launch_linux_vm_subagent", "connect_linux_vm_subagent", "get_live_state", "clear_chat_and_buffer", "clear_chat", "clear_buffer", "github_sync", "github_status", "mitek_asa_db_status", "mitek_asa_dpa", "mitek_asa_fourier_fs", "mitek_asa_evolve", "mitek_asa_gate", "mitek_asa_not_infinity", "mitek_asa_fusion", "mitek_asa_resonance_test", "mitek_asa_saturation_quantization", "mitek_asa_scale_space", "mitek_asa_piip", "mitek_asa_logosemantics", "mitek_asa_full_ai_upgrade", "mitek_asa_ouroboros_format", "mitek_asa_ouroboros_hysteresis", "structural_8d_status", "structural_8d_test_zero", "structural_8d_sprawdz_pion", "structural_8d_impulse", "structural_8d_anti_equation", "structural_8d_catalog", "state_matrix_status", "state_matrix_wing", "state_matrix_space", "state_matrix_chem", "sigma_probe", "sigma_seal_fault", "sigma_dark_silicon", "autonomy_status", "enable_autonomous_mitek1_admin", "run_mitek1_autonomous_cycle", "manage_mitek1_subsystem", "hamachi_mesh_status", "hamachi_mesh_pulse", "neural_weights_status", "omnipoint_sync", "spherical_rhythm_status", "dual_rhythm_status", "audit_aegis", "full_security_audit", "verify_vault", "encrypt_vault", "poll_reports", "sync_system", "emergency_broadcast", "repair_world", "alexandria_download", "emergency_ai_prepare", "toggle_local_lockdown", "scan_hyperspace", "poll_lucy", "scan_fleet".',
    parameters: {
      type: Type.OBJECT,
      properties: {
        action: {
          type: Type.STRING,
          description:
            'Akcja: "launch_linux_vm_subagent", "connect_linux_vm_subagent", "get_live_state", "clear_chat_and_buffer", "clear_chat", "clear_buffer", "github_sync", "github_status", "mitek_asa_db_status", "mitek_asa_dpa", "mitek_asa_fourier_fs", "mitek_asa_evolve", "mitek_asa_gate", "mitek_asa_not_infinity", "mitek_asa_fusion", "mitek_asa_resonance_test", "mitek_asa_saturation_quantization", "mitek_asa_scale_space", "mitek_asa_piip", "mitek_asa_logosemantics", "mitek_asa_full_ai_upgrade", "mitek_asa_ouroboros_format", "mitek_asa_ouroboros_hysteresis", "structural_8d_status", "structural_8d_test_zero", "structural_8d_sprawdz_pion", "structural_8d_impulse", "structural_8d_anti_equation", "structural_8d_catalog", "state_matrix_status", "state_matrix_wing", "state_matrix_space", "state_matrix_chem", "sigma_probe", "sigma_seal_fault", "sigma_dark_silicon", "autonomy_status", "enable_autonomous_mitek1_admin", "run_mitek1_autonomous_cycle", "manage_mitek1_subsystem", "hamachi_mesh_status", "hamachi_mesh_pulse", "neural_weights_status", "omnipoint_sync", "spherical_rhythm_status", "dual_rhythm_status", "audit_aegis", "full_security_audit", "verify_vault", "encrypt_vault", "poll_reports", "sync_system", "emergency_broadcast", "repair_world", "alexandria_download", "emergency_ai_prepare", "toggle_local_lockdown", "scan_hyperspace", "poll_lucy", "scan_fleet".',
        },
        message: {
          type: Type.STRING,
          description: 'Treść globalnej transmisji alarmowej dla akcji "emergency_broadcast" lub powód synchronizacji/zarządzania dla "sync_system" / "manage_mitek1_subsystem".',
        },
        lockdownActive: {
          type: Type.BOOLEAN,
          description:
            'Dla akcji "toggle_local_lockdown": true aby włączyć blokadę Flota lokalnie (Air-Gap), false aby ją wyłączyć.',
        },
      },
      required: ['action'],
    },
  },
];

export function isForbiddenSensitivePath(relativePosixPath: string): boolean {
  const clean = relativePosixPath.replace(/^\/+/, '').replace(/\\/g, '/');
  const segments = clean.split('/').filter(Boolean);
  for (const seg of segments) {
    if (seg === '..' || IGNORED_DIRS.has(seg)) {
      return true;
    }
    if (FORBIDDEN_BASENAME_PATTERNS.some((pattern) => pattern.test(seg))) {
      return true;
    }
  }
  return false;
}

export function resolveSafeProjectPath(
  workspaceRoot: string,
  userPath: string
): { ok: true; fullPath: string; relativePath: string } | { ok: false; error: string } {
  const baseDir = path.resolve(workspaceRoot);
  const raw = typeof userPath === 'string' && userPath.trim() ? userPath.trim() : '.';
  if (raw.includes('\0')) {
    return { ok: false, error: 'Nieprawidłowa ścieżka (znak zerowy).' };
  }
  const normalizedInput = raw.replace(/^\/+/, '');
  const fullPath = path.resolve(baseDir, normalizedInput);
  if (fullPath !== baseDir && !fullPath.startsWith(baseDir + path.sep)) {
    return { ok: false, error: 'Odmowa dostępu: ścieżka wykracza poza katalog projektu.' };
  }
  const relativePath = path.relative(baseDir, fullPath).replace(/\\/g, '/') || '.';
  if (relativePath !== '.' && isForbiddenSensitivePath(relativePath)) {
    return {
      ok: false,
      error: `Odmowa dostępu do chronionej ścieżki lub pliku sekretów: "${relativePath}".`,
    };
  }
  // Reject symlinks in existing path components, including dangling links, before any read/write.
  try {
    let cursor = baseDir;
    for (const segment of relativePath.split('/').filter((s) => s && s !== '.')) {
      cursor = path.join(cursor, segment);
      try {
        if (fs.lstatSync(cursor).isSymbolicLink()) {
          return { ok: false, error: 'Odmowa dostępu: dowiązanie symboliczne w ścieżce projektu.' };
        }
      } catch (err) {
        if ((err as NodeJS.ErrnoException).code === 'ENOENT') break;
        throw err;
      }
    }
  } catch {
    return { ok: false, error: 'Nie można bezpiecznie zweryfikować ścieżki projektu.' };
  }
  return { ok: true, fullPath, relativePath };
}

const PROTECTED_PACKAGE_FILES = new Set([
  'package.json',
  'package-lock.json',
  'bun.lock',
  'bun.lockb',
  'server.ts',
  'index.html',
  'vite.config.ts',
  'tsconfig.json',
]);

export function isAllowedWriteRelativePath(
  relativePath: string,
  allowUnrestrictedWorkspace = false
): boolean {
  const clean = relativePath.replace(/\\/g, '/').replace(/^\.\//, '');
  if (!clean || clean === '.' || isForbiddenSensitivePath(clean)) return false;
  if (PROTECTED_PACKAGE_FILES.has(clean)) return false;
  if (allowUnrestrictedWorkspace) {
    return true;
  }
  if (ALLOWED_WRITE_EXACT.has(clean)) return true;
  return ALLOWED_WRITE_PREFIXES.some((prefix) => clean.startsWith(prefix));
}

export interface SubagentToolContext {
  workspaceRoot: string;
  state: VmTransmissionState;
  agentId?: SubagentAgentId;
  vaultMasterSecret?: Buffer;
  getVllmEnv: (airGap: boolean) => ServerVllmEnvEndpoints;
  getHyperspaceMcpEnv: (airGap: boolean) => { mcpUrl?: string; apiKey?: string };
  getLucyMcpEnv: (airGap: boolean) => { mcpUrl?: string; apiKey?: string };
  fetchImpl?: typeof fetch;
}

export function isAuditedAegisReadOnlyCommand(rawCommand: string, workspaceRoot: string): boolean {
  const normalized = rawCommand.trim().replace(/\s+/g, ' ');
  if (!normalized || normalized.length > 180) return false;
  if (/[|;&><$`\\\n\r()[\]{}*?~]/.test(normalized)) return false;

  if (/^(?:uname(?:\s+-[asrvmno]+)?|hostname|pwd|whoami|id|date|uptime)$/i.test(normalized)) {
    return true;
  }
  if (/^(?:node|npm)\s+(?:-v|--version)$/i.test(normalized)) {
    return true;
  }
  if (/^(?:free|df)(?:\s+-(?:h|m|k|T))?$/i.test(normalized)) {
    return true;
  }
  if (/^ps(?:\s+aux|\s+-ef)?$/i.test(normalized)) {
    return true;
  }
  if (/^cat\s+\/(?:proc\/(?:version|cpuinfo|meminfo|uptime|loadavg)|etc\/os-release)$/i.test(normalized)) {
    return true;
  }
  const lsMatch = normalized.match(/^ls(?:\s+-(?:la|al|l|a|lh|1))?(?:\s+([^\s]+))?$/i);
  if (lsMatch) {
    const targetArg = lsMatch[1];
    if (!targetArg) return true;
    return resolveSafeProjectPath(workspaceRoot, targetArg).ok;
  }
  return false;
}

export interface SubagentToolExecutionResult {
  ok: boolean;
  output: Record<string, unknown>;
  outputPreview: string;
  updatedState?: VmTransmissionState;
  didClearChat?: boolean;
  needsSpontaneousClear?: boolean;
  needsGithubSync?: boolean;
  clearSummary?: PurgeClearSummary;
}

function summarizeArgs(args: Record<string, unknown>): string {
  const pairs = Object.entries(args)
    .filter(([, val]) => val !== undefined && val !== '')
    .map(([key, val]) => {
      const str =
        typeof val === 'string'
          ? val.length > 48
            ? `"${val.slice(0, 45)}..."`
            : `"${val}"`
          : JSON.stringify(val);
      return `${key}=${str}`;
    });
  return pairs.length > 0 ? pairs.join(', ') : '(brak argumentów)';
}

function truncateText(text: string, maxChars: number): string {
  if (text.length <= maxChars) return text;
  return `${text.slice(0, maxChars)}\n... [obcięto ${text.length - maxChars} znaków]`;
}

function listProjectEntries(
  baseDir: string,
  targetDir: string,
  recursive: boolean,
  depth = 0,
  acc: Array<{ path: string; type: 'dir' | 'file'; sizeBytes?: number }> = []
): Array<{ path: string; type: 'dir' | 'file'; sizeBytes?: number }> {
  if (acc.length >= 120) return acc;
  const entries = fs.readdirSync(targetDir, { withFileTypes: true });
  entries.sort((a, b) => {
    if (a.isDirectory() !== b.isDirectory()) return a.isDirectory() ? -1 : 1;
    return a.name.localeCompare(b.name);
  });

  for (const entry of entries) {
    if (acc.length >= 120) break;
    const full = path.join(targetDir, entry.name);
    const rel = path.relative(baseDir, full).replace(/\\/g, '/');
    if (isForbiddenSensitivePath(rel)) continue;

    if (entry.isDirectory()) {
      acc.push({ path: `${rel}/`, type: 'dir' });
      if (recursive && depth < 2) {
        listProjectEntries(baseDir, full, true, depth + 1, acc);
      }
    } else if (entry.isFile()) {
      let sizeBytes: number | undefined;
      try {
        sizeBytes = fs.statSync(full).size;
      } catch {
        sizeBytes = undefined;
      }
      acc.push({ path: rel, type: 'file', sizeBytes });
    }
  }
  return acc;
}

function searchInProjectFiles(
  baseDir: string,
  searchRoot: string,
  query: string
): Array<{ file: string; line: number; text: string }> {
  const matches: Array<{ file: string; line: number; text: string }> = [];
  const lowerQuery = query.toLowerCase();
  const maxMatches = 40;
  const maxFileBytes = 256 * 1024;
  const allowedExts = new Set([
    '.ts',
    '.tsx',
    '.js',
    '.jsx',
    '.json',
    '.css',
    '.html',
    '.md',
    '.yml',
    '.yaml',
  ]);

  const walk = (dir: string, depth: number) => {
    if (matches.length >= maxMatches || depth > 5) return;
    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      if (matches.length >= maxMatches) break;
      const full = path.join(dir, entry.name);
      const rel = path.relative(baseDir, full).replace(/\\/g, '/');
      if (isForbiddenSensitivePath(rel)) continue;
      if (entry.isDirectory()) {
        walk(full, depth + 1);
      } else if (entry.isFile()) {
        const ext = path.extname(entry.name).toLowerCase();
        if (!allowedExts.has(ext)) continue;
        try {
          const stat = fs.statSync(full);
          if (stat.size > maxFileBytes) continue;
          const content = fs.readFileSync(full, 'utf8');
          const lines = content.split('\n');
          for (let i = 0; i < lines.length; i += 1) {
            if (lines[i].toLowerCase().includes(lowerQuery)) {
              matches.push({
                file: rel,
                line: i + 1,
                text: lines[i].trim().slice(0, 180),
              });
              if (matches.length >= maxMatches) break;
            }
          }
        } catch {
          // skip unreadable file
        }
      }
    }
  };

  walk(searchRoot, 0);
  return matches;
}

async function runAllowlistedCommand(
  workspaceRoot: string,
  command: AllowedProjectCommand
): Promise<{ ok: boolean; exitCode: number; stdout: string; stderr: string; summary: string }> {
  if (command === 'host_info') {
    const telemetry = readRealHostTelemetry();
    const info = {
      platform: process.platform,
      arch: telemetry.arch,
      hostname: telemetry.hostname,
      nodeVersion: process.version,
      workspaceDir: path.basename(workspaceRoot),
      kernelRelease: telemetry.kernelRelease,
      cpuCount: telemetry.cpuCount,
      cpuPercent: telemetry.cpuPercent,
      memUsedGb: telemetry.memUsedGb,
      memTotalGb: telemetry.memTotalGb,
      diskUsedGb: telemetry.diskUsedGb,
      diskTotalGb: telemetry.diskTotalGb,
      loadAvg: telemetry.loadAvg,
      uptimeSec: telemetry.uptimeSec,
    };
    const json = JSON.stringify(info, null, 2);
    return {
      ok: true,
      exitCode: 0,
      stdout: json,
      stderr: '',
      summary: `${telemetry.kernelRelease} · CPU ${telemetry.cpuPercent}% · RAM ${telemetry.memUsedGb}/${telemetry.memTotalGb} GiB · Dysk ${telemetry.diskUsedGb}/${telemetry.diskTotalGb} GiB`,
    };
  }

  if (command === 'list_endpoints') {
    const endpoints = {
      geminiApiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
      orbitalVllmConfigured: Boolean(process.env.ORBITAL_VLLM_URL?.trim()),
      orbitalMcpConfigured: Boolean(process.env.ORBITAL_MCP_URL?.trim()),
      hyperspaceMcpConfigured: Boolean(
        process.env.HYPERSPACE_MCP_URL?.trim() || process.env.ORBITAL_MCP_URL?.trim()
      ),
      lucy01VllmConfigured: Boolean(process.env.LUCY01_VLLM_URL?.trim()),
      lucy01McpConfigured: Boolean(process.env.LUCY01_MCP_URL?.trim()),
      webhookTokenConfigured: Boolean(process.env.HYPERSPACE_WEBHOOK_TOKEN?.trim()),
      routes: [
        'GET /api/state',
        'POST /api/chat/send',
        'GET /api/subagent/status',
        'POST /api/subagent/execute',
        'GET /api/subagent/linux-vm/status',
        'POST /api/subagent/linux-vm/launch',
        'POST /api/subagent/linux-vm/connect',
        'POST /api/subagent/linux-vm/execute',
        'GET /api/subagent/aegis2/status',
        'POST /api/subagent/aegis2/launch',
        'POST /api/subagent/aegis2/execute',
        'GET /api/kernel/status',
        'POST /api/kernel/exec',
        'POST /api/kernel/upgrade',
        'POST /api/vm/command',
        'GET /api/mitek1/non-positional',
        'POST /api/mitek1/non-positional/evaluate',
        'POST /api/mitek1/non-positional/teach',
        'POST /api/mitek1/non-positional/expand-max',
        'POST /api/linux-vm/autonomy',
        'GET /api/neural/hamachi-mesh/status',
        'POST /api/neural/hamachi-mesh/action',
        'POST /api/hyperspace/scan',
        'POST /api/lucy/notifications/poll',
        'POST /api/fleet/scan',
        'POST /api/security/local-lockdown',
      ],
    };
    const json = JSON.stringify(endpoints, null, 2);
    return {
      ok: true,
      exitCode: 0,
      stdout: json,
      stderr: '',
      summary: `Gemini=${endpoints.geminiApiConfigured ? 'OK' : 'BRAK'}, HyperspaceMCP=${endpoints.hyperspaceMcpConfigured ? 'OK' : 'BRAK'}, LucyMCP=${endpoints.lucy01McpConfigured ? 'OK' : 'BRAK'}`,
    };
  }

  const binMap: Record<
    Exclude<AllowedProjectCommand, 'host_info' | 'list_endpoints'>,
    { file: string; args: string[] }
  > = {
    typecheck: { file: 'npx', args: ['--no-install', 'tsc', '--noEmit'] },
    lint: { file: 'npm', args: ['run', 'lint'] },
    test: { file: 'npx', args: ['--no-install', 'tsx', '--test', 'src/core/*.test.ts'] },
    build: { file: 'npm', args: ['run', 'build'] },
    git_status: { file: 'git', args: ['status', '--short'] },
    git_log: { file: 'git', args: ['log', '-n', '10', '--oneline'] },
  };

  const spec = binMap[command];
  try {
    const { stdout, stderr } = await execFileAsync(spec.file, spec.args, {
      cwd: workspaceRoot,
      timeout: CMD_TIMEOUT_MS,
      maxBuffer: 1024 * 1024,
      shell: false,
    });
    const cleanOut = truncateText((stdout || '').trim(), MAX_CMD_OUTPUT_CHARS);
    const cleanErr = truncateText((stderr || '').trim(), 1500);
    return {
      ok: true,
      exitCode: 0,
      stdout: cleanOut || '(brak wyjścia — kod 0)',
      stderr: cleanErr,
      summary: `${command}: exit 0`,
    };
  } catch (err) {
    const execErr = err as { code?: number | string; stdout?: string; stderr?: string; message?: string };
    const exitCode = typeof execErr.code === 'number' ? execErr.code : 1;
    const cleanOut = truncateText((execErr.stdout || '').trim(), MAX_CMD_OUTPUT_CHARS);
    const cleanErr = truncateText(
      (execErr.stderr || execErr.message || 'Błąd wykonania polecenia').trim(),
      2500
    );
    return {
      ok: false,
      exitCode,
      stdout: cleanOut,
      stderr: cleanErr,
      summary: `${command}: exit ${exitCode}`,
    };
  }
}

export async function executeSubagentToolCall(
  toolName: string,
  rawArgs: Record<string, unknown>,
  ctx: SubagentToolContext
): Promise<SubagentToolExecutionResult> {
  const args = rawArgs && typeof rawArgs === 'object' ? rawArgs : {};

  switch (toolName) {
    case 'project_list_files': {
      const dirInput = typeof args.directory === 'string' ? args.directory : '.';
      const recursive = Boolean(args.recursive);
      const resolved = resolveSafeProjectPath(ctx.workspaceRoot, dirInput);
      if (!resolved.ok) {
        return {
          ok: false,
          output: { error: resolved.error },
          outputPreview: resolved.error,
        };
      }
      if (!fs.existsSync(resolved.fullPath) || !fs.statSync(resolved.fullPath).isDirectory()) {
        const msg = `Katalog nie istnieje: "${resolved.relativePath}".`;
        return { ok: false, output: { error: msg }, outputPreview: msg };
      }
      const entries = listProjectEntries(
        path.resolve(ctx.workspaceRoot),
        resolved.fullPath,
        recursive
      );
      return {
        ok: true,
        output: {
          directory: resolved.relativePath,
          count: entries.length,
          entries,
        },
        outputPreview: `${resolved.relativePath}: ${entries.length} pozycji (${entries
          .slice(0, 6)
          .map((e) => e.path)
          .join(', ')}${entries.length > 6 ? ', ...' : ''})`,
      };
    }

    case 'project_read_file': {
      const fileInput = typeof args.filePath === 'string' ? args.filePath : '';
      if (!fileInput.trim()) {
        return {
          ok: false,
          output: { error: 'Brak parametru filePath.' },
          outputPreview: 'Brak parametru filePath.',
        };
      }
      const resolved = resolveSafeProjectPath(ctx.workspaceRoot, fileInput);
      if (!resolved.ok) {
        return {
          ok: false,
          output: { error: resolved.error },
          outputPreview: resolved.error,
        };
      }
      if (!fs.existsSync(resolved.fullPath) || !fs.statSync(resolved.fullPath).isFile()) {
        const msg = `Plik nie istnieje: "${resolved.relativePath}".`;
        return { ok: false, output: { error: msg }, outputPreview: msg };
      }
      const stat = fs.statSync(resolved.fullPath);
      if (stat.size > 512 * 1024) {
        const msg = `Plik "${resolved.relativePath}" jest za duży (${stat.size} B, limit 512 KB).`;
        return { ok: false, output: { error: msg }, outputPreview: msg };
      }
      const allLines = fs.readFileSync(resolved.fullPath, 'utf8').split('\n');
      const startLine = Math.max(1, Math.floor(Number(args.startLine) || 1));
      const requestedEnd = Number(args.endLine);
      const endLine = Math.min(
        allLines.length,
        Number.isFinite(requestedEnd) && requestedEnd >= startLine
          ? Math.min(Math.floor(requestedEnd), startLine + MAX_READ_LINES - 1)
          : startLine + MAX_READ_LINES - 1
      );
      const slice = allLines
        .slice(startLine - 1, endLine)
        .map((line, idx) => `${startLine + idx}: ${line}`)
        .join('\n');
      return {
        ok: true,
        output: {
          filePath: resolved.relativePath,
          totalLines: allLines.length,
          startLine,
          endLine,
          content: truncateText(slice, MAX_CMD_OUTPUT_CHARS),
        },
        outputPreview: `Odczytano ${resolved.relativePath} (linie ${startLine}–${endLine} z ${allLines.length})`,
      };
    }

    case 'project_search_code': {
      const query = typeof args.query === 'string' ? args.query.trim() : '';
      if (query.length < 2) {
        return {
          ok: false,
          output: { error: 'Zapytanie wyszukiwania musi mieć co najmniej 2 znaki.' },
          outputPreview: 'Za krótkie zapytanie wyszukiwania.',
        };
      }
      const dirInput = typeof args.directory === 'string' ? args.directory : '.';
      const resolved = resolveSafeProjectPath(ctx.workspaceRoot, dirInput);
      if (!resolved.ok) {
        return {
          ok: false,
          output: { error: resolved.error },
          outputPreview: resolved.error,
        };
      }
      if (!fs.existsSync(resolved.fullPath) || !fs.statSync(resolved.fullPath).isDirectory()) {
        const msg = `Katalog do przeszukania nie istnieje: "${resolved.relativePath}".`;
        return { ok: false, output: { error: msg }, outputPreview: msg };
      }
      const matches = searchInProjectFiles(
        path.resolve(ctx.workspaceRoot),
        resolved.fullPath,
        query
      );
      return {
        ok: true,
        output: {
          query,
          directory: resolved.relativePath,
          matchCount: matches.length,
          matches,
        },
        outputPreview: `Znaleziono ${matches.length} dopasowań dla "${query}" w ${resolved.relativePath}`,
      };
    }

    case 'project_write_file': {
      const fileInput = typeof args.filePath === 'string' ? args.filePath : '';
      const content = typeof args.content === 'string' ? args.content : null;
      if (!fileInput.trim() || content === null) {
        return {
          ok: false,
          output: { error: 'Wymagane parametry filePath oraz content.' },
          outputPreview: 'Brak parametrów filePath/content.',
        };
      }
      if (Buffer.byteLength(content, 'utf8') > MAX_WRITE_BYTES) {
        return {
          ok: false,
          output: { error: 'Przekroczono maksymalny rozmiar zapisu pliku (256 KB).' },
          outputPreview: 'Plik przekracza 256 KB.',
        };
      }
      const resolved = resolveSafeProjectPath(ctx.workspaceRoot, fileInput);
      if (!resolved.ok) {
        return {
          ok: false,
          output: { error: resolved.error },
          outputPreview: resolved.error,
        };
      }
      const allowFullWrite = Boolean(ctx.state.kernelRoot?.allowFullProjectWrite);
      if (!isAllowedWriteRelativePath(resolved.relativePath, allowFullWrite)) {
        const msg = allowFullWrite
          ? `Zapis chroniony dla "${resolved.relativePath}" (chronione pliki: .env, klucze oraz package.json).`
          : `Zapis zablokowany dla "${resolved.relativePath}". Dozwolone katalogi: src/, data/, docs/ oraz README.md.`;
        return { ok: false, output: { error: msg }, outputPreview: msg };
      }
      fs.mkdirSync(path.dirname(resolved.fullPath), { recursive: true });
      fs.writeFileSync(resolved.fullPath, content, 'utf8');
      const bytes = Buffer.byteLength(content, 'utf8');
      return {
        ok: true,
        output: {
          filePath: resolved.relativePath,
          bytesWritten: bytes,
          lines: content.split('\n').length,
        },
        outputPreview: `Zapisano ${resolved.relativePath} (${bytes} B)`,
      };
    }

    case 'project_run_command': {
      const cmdRaw = typeof args.command === 'string' ? args.command.trim() : '';
      if (!cmdRaw) {
        const msg = 'Puste polecenie w project_run_command.';
        return { ok: false, output: { error: msg }, outputPreview: msg };
      }
      if (ALLOWED_PROJECT_COMMANDS.includes(cmdRaw as AllowedProjectCommand)) {
        const res = await runAllowlistedCommand(
          ctx.workspaceRoot,
          cmdRaw as AllowedProjectCommand
        );
        return {
          ok: res.ok,
          output: {
            command: cmdRaw,
            exitCode: res.exitCode,
            stdout: res.stdout,
            stderr: res.stderr,
          },
          outputPreview: res.summary,
        };
      }

      const isAegisAgent = ctx.agentId === 'aegis2';
      const isLinuxVmAgent = ctx.agentId === 'linux_shadow_si_vm';
      const isAuthorizedSubagent = isAegisAgent || isLinuxVmAgent;
      const kernelUnlocked =
        ctx.state.kernelRoot?.unlocked === true &&
        ctx.state.kernelRoot?.allowArbitraryShell === true &&
        (!isNikolaPrivilegesRevoked(ctx.state) || isLinuxVmAgent);
      const aegisReadOnlyAllowed =
        isAuthorizedSubagent && isAuditedAegisReadOnlyCommand(cmdRaw, ctx.workspaceRoot);

      if (!kernelUnlocked && !aegisReadOnlyAllowed) {
        const msg = isAuthorizedSubagent
          ? `KERNEL /root pozostaje w trybie RESTRICTED — Subagent ${isLinuxVmAgent ? 'Linux_Shadow_SI_VM' : 'AEGIS-2'} zablokował nieaudytowane polecenie "${cmdRaw}". Użyj bezpiecznych skrótów (host_info, typecheck, lint, test, build, git_status, git_log, list_endpoints) lub audytowanej diagnostyki read-only (uname -a, node -v, free -h, df -h, ls -la, cat /proc/version).`
          : `KERNEL /root jest zablokowany polityką bezpieczeństwa AEGIS-2 — dla polecenia "${cmdRaw}" użyj bezpiecznych narzędzi diagnostycznych (host_info, typecheck, lint, test, build, git_status, list_endpoints).`;
        return { ok: false, output: { error: msg }, outputPreview: msg };
      }

      const catastrophic = isCatastrophicKernelCommand(cmdRaw);
      if (catastrophic) {
        return { ok: false, output: { error: catastrophic }, outputPreview: catastrophic };
      }

      const kRes = await executeRealKernelRootCommand(cmdRaw, {
        workspaceRoot: ctx.workspaceRoot,
        cwd: ctx.state.kernelRoot?.cwd ?? ctx.workspaceRoot,
        kernelRelease: ctx.state.endpoint.kernelVersion,
      });
      const prevKernelRoot = ctx.state.kernelRoot ?? {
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
        unlockedAt: null,
      };
      const agentTag = isLinuxVmAgent ? 'Linux_Shadow_SI_VM' : 'AEGIS-2';
      return {
        ok: kRes.ok,
        output: {
          command: cmdRaw,
          exitCode: kRes.exitCode,
          cwd: kRes.cwd,
          kernelRelease: kRes.kernelRelease,
          auditedReadOnly: aegisReadOnlyAllowed && !kernelUnlocked,
          stdout: kRes.stdout,
          stderr: kRes.stderr,
        },
        outputPreview:
          aegisReadOnlyAllowed && !kernelUnlocked
            ? `${agentTag} Diagnostyka (${cmdRaw}): exit ${kRes.exitCode} · ${kRes.durationMs} ms`
            : `KERNEL /root (${cmdRaw}): exit ${kRes.exitCode} · ${kRes.durationMs} ms`,
        updatedState: {
          ...ctx.state,
          kernelRoot: {
            ...prevKernelRoot,
            ...(kernelUnlocked
              ? { autoBypassLocksOnRoot: false }
              : {
                  unlocked: false,
                  mode: 'RESTRICTED' as const,
                  allowArbitraryShell: false,
                  allowFullProjectWrite: false,
                  autoBypassLocksOnRoot: false,
                }),
            cwd: kRes.cwd,
            kernelRelease: kRes.kernelRelease,
            executedCount: (ctx.state.kernelRoot?.executedCount ?? 0) + 1,
            lastCommand: cmdRaw,
            lastExitCode: kRes.exitCode,
          },
        },
      };
    }

    case 'project_system_action': {
      const action = typeof args.action === 'string' ? args.action.trim() : '';
      if (action === 'get_live_state') {
        const host = readRealHostTelemetry();
        const summary = {
          schemaVersion: ctx.state.schemaVersion,
          powerState: ctx.state.powerState,
          localLockdownActive: ctx.state.localLockdown.active,
          doubleVpnActive: ctx.state.doubleVpn.tunnelActive,
          hostTelemetry: host,
          hyperspace: {
            transmissionsCount: ctx.state.hyperspace.transmissions.length,
            liveSourceConfigured: ctx.state.hyperspace.liveSourceConfigured,
            liveSourceConnected: ctx.state.hyperspace.liveSourceConnected,
            lastConnectionError: ctx.state.hyperspace.lastConnectionError,
          },
          lucyNotifications: {
            count: ctx.state.lucyNotifications.items.length,
            unreadCount: ctx.state.lucyNotifications.unreadCount,
            liveSourceConfigured: ctx.state.lucyNotifications.liveSourceConfigured,
          },
          fleet: {
            assetsCount: ctx.state.fleet.assets.length,
            planetsCount: ctx.state.fleet.planets.length,
          },
        };
        return {
          ok: true,
          output: summary,
          outputPreview: `Host CPU ${host.cpuPercent}%, RAM ${host.memUsedGb}/${host.memTotalGb} GiB · Hiperprzestrzeń=${summary.hyperspace.transmissionsCount} · Flota=${summary.fleet.assetsCount} · Alerty=${summary.lucyNotifications.count}`,
        };
      }

      if (action === 'unlock_system') {
        if (ctx.agentId === 'nikola' && isNikolaPrivilegesRevoked(ctx.state)) {
          const msg =
            'Odmowa odblokowania KERNEL /root: uprawnienia Nikoli Mitek zostały odebrane przez AEGIS-2.';
          return { ok: false, output: { ok: false, error: msg }, outputPreview: msg };
        }
        const actorLabel =
          ctx.agentId === 'linux_shadow_si_vm'
            ? 'Subagenta Linux_Shadow_SI_VM'
            : ctx.agentId === 'aegis2'
              ? 'Subagenta AEGIS-2'
              : 'Subagenta Nikola Mitek';
        const unlocked = unlockSystemAndKernel(
          ctx.state,
          `Odblokowano system i KERNEL /root przez ${actorLabel}`
        );
        return {
          ok: true,
          output: {
            unlocked: true,
            mode: unlocked.state.kernelRoot.mode,
            kernelRelease: unlocked.state.kernelRoot.kernelRelease,
            logMessage: unlocked.logMessage,
          },
          outputPreview: unlocked.logMessage,
          updatedState: unlocked.state,
        };
      }

      if (action === 'omnipoint_sync') {
        const nowIso = new Date().toISOString();
        const syncedBase = synchronizeSystemState(
          ctx.state,
          'Synchronizacja OMNIPOINT_0D (Punkt · Wszystko Jest Jednym Plikiem) przez Subagenta Linux_Shadow_SI_VM',
          nowIso
        );
        const withHs = syncHyperspaceWithMitek1RealTelemetry(syncedBase, nowIso);
        const vault = withHs.cryptoVault;
        const singleFilePath = 'OMNIPOINT://LINUX_SHADOW_SI_VM.SINGULAR_FILE';
        return {
          ok: true,
          output: {
            ok: true,
            subagentId: LINUX_VM_SUBAGENT_ID,
            protocolId: 'OMNIPOINT_SINGULAR_FILE_V1',
            dimension: '0D_OMNIPOINT',
            spacetimeCoordinate: 'EVERYWHERE_AT_ALL_TIMES',
            singleFilePath,
            stateFilePath: 'data/vm-transmission-state.json',
            vaultFilePath:
              vault?.vaultFilePath ?? 'data/encrypted_vault/project_infrastructure.qvault.enc',
            unifiedSubsystemsCount: 12,
            merkleRootSha512: vault?.merkleRootSha512 ?? withHs.raidMirror.systemChecksumSha256,
            syncRevision: withHs.syncRevision,
            earthModuleStatus: withHs.hyperspace.earthModule?.status ?? 'ONLINE_SYNCED',
          },
          outputPreview: `OMNIPOINT_0D: ${singleFilePath} · 12 podsystemów w 1 pliku · rewizja #${withHs.syncRevision}`,
          updatedState: withHs,
        };
      }

      if (action === 'neural_weights_status' || action === 'apply_arithmetic_mean_weights') {
        const nowIso = new Date().toISOString();
        const step0Eval = evaluateSphericalStep0Network({
          userText: 'Weryfikacja i synchronizacja wag średniej arytmetycznej Linux_Shadow_SI_VM',
          hasAttachments: (ctx.state.localKnowledgeVault?.totalItems ?? 0) > 0,
          state: ctx.state,
        });
        const sph = step0Eval.telemetry;
        const baseSrv =
          ctx.state.localVllmServer ?? createInitialLocalVllmServerState(ctx.state.resources, nowIso);
        const syncedSrv = recalculateGpuCpuLayerSplit(baseSrv, ctx.state.resources);
        const masha = ctx.state.mashaAi ?? createInitialMashaCodeMatrixState(nowIso);
        const ur = ctx.state.universalRhythmics ?? createInitialUniversalRhythmicsState(nowIso);
        const mx = ctx.state.matrixNumericSystem ?? createInitialMatrixTranspositionState(nowIso);
        const updatedState = synchronizeSystemState(
          {
            ...ctx.state,
            localVllmServer: syncedSrv,
            linuxVmChatUser: ctx.state.linuxVmChatUser
              ? {
                  ...ctx.state.linuxVmChatUser,
                  neuralWeightMode: ARITHMETIC_MEAN_WEIGHT_POLICY_ID,
                  uniformWeightFormula: ARITHMETIC_MEAN_WEIGHT_FORMULA,
                  sphericalStep0: sph,
                }
              : ctx.state.linuxVmChatUser,
          },
          'Subagent: unifikacja wag sieci neuronowej na średnią arytmetyczną (ARITHMETIC_MEAN_WEIGHTS_V1)',
          nowIso
        );
        return {
          ok: true,
          output: {
            ok: true,
            subagentId: LINUX_VM_SUBAGENT_ID,
            weightMode: ARITHMETIC_MEAN_WEIGHT_POLICY_ID,
            weightFormula: ARITHMETIC_MEAN_WEIGHT_FORMULA,
            sphericalStep0: {
              uniformFacetWeight: sph.uniformFacetWeight,
              facetWeightsSum: sph.facetWeightsSum,
              arithmeticMeanX: sph.arithmeticMeanX,
              arithmeticMeanY: sph.arithmeticMeanY,
              arithmeticMeanAmplitude: sph.arithmeticMeanAmplitude,
              arithmeticMeanOmega: sph.arithmeticMeanOmega,
              facets: sph.facets.map((f) => ({
                direction: f.direction,
                weight: f.weight,
                weightedSignal: f.weightedSignal,
                resonanceX: f.x,
              })),
            },
            localVllmServer: {
              defaultModel: syncedSrv.defaultModel,
              weightMode: syncedSrv.weightMode ?? ARITHMETIC_MEAN_WEIGHT_POLICY_ID,
              arithmeticMeanWeightsEnabled: syncedSrv.arithmeticMeanWeightsEnabled ?? true,
              totalModelLayers: syncedSrv.totalModelLayers,
              uniformLayerWeight: syncedSrv.uniformLayerWeight,
            },
            mashaAi: {
              pathwayWeights: masha.patent.visualDiagramSpecs.internalPathways.map((p) => ({
                from: p.from,
                to: p.to,
                weight: p.weight,
              })),
            },
            matrixNumericSystem: {
              dimensions: `${mx.activeOperation.rowsA}x${mx.activeOperation.colsA}`,
              arithmeticMeanWeight: mx.activeOperation.arithmeticMeanWeight,
              arithmeticMeanCellValue: mx.activeOperation.arithmeticMeanCellValue,
            },
            universalRhythmics: {
              targetSlots: ur.lastAppliedResult?.targetSlots ?? 6,
              uniformSlotWeight: ur.lastAppliedResult?.uniformSlotWeight,
              arithmeticMeanPerSlot: ur.lastAppliedResult?.arithmeticMeanPerSlot,
            },
          },
          outputPreview: `Wagi ${ARITHMETIC_MEAN_WEIGHT_POLICY_ID} (w_i = 1/N): Sfera 1/6=${sph.uniformFacetWeight.toFixed(6)} · vLLM 1/${syncedSrv.totalModelLayers}=${(syncedSrv.uniformLayerWeight ?? 0.0125).toFixed(4)} · Masha 0.25 · μ_x=${sph.arithmeticMeanX.toFixed(4)}`,
          updatedState,
        };
      }

      if (action === 'dual_rhythm_status' || action === 'spherical_rhythm_status') {
        const host = readRealHostTelemetry();
        const vmUser = ctx.state.linuxVmChatUser;
        const step0Eval = evaluateSphericalStep0Network({
          userText: 'Status Rytmu Sferycznego O(0) i Algebry 97 w Linux_Shadow_SI_VM',
          hasAttachments: (ctx.state.localKnowledgeVault?.totalItems ?? 0) > 0,
          state: ctx.state,
        });
        const sph = step0Eval.telemetry;
        return {
          ok: true,
          output: {
            ok: true,
            subagentId: LINUX_VM_SUBAGENT_ID,
            agentId: 'linux_shadow_si_vm',
            algorithmId: SPHERICAL_STEP0_ALGORITHM_ID,
            weightMode: sph.weightMode,
            weightFormula: sph.weightFormula,
            executionStep: sph.executionStep,
            executionComplexity: sph.executionComplexity,
            axiom: SPHERICAL_STEP0_MAXIM,
            wholenessAxiom: sph.wholenessAxiom,
            rhythmCoherencePct: step0Eval.rhythmCoherencePct,
            status: vmUser?.status ?? 'ONLINE_IN_RHYTHM',
            sphericalStep0: {
              pointALocked: sph.pointALocked,
              omegaSum: sph.omegaSum,
              seriesLengthN: sph.seriesLengthN,
              uniformFacetWeight: sph.uniformFacetWeight,
              facetWeightsSum: sph.facetWeightsSum,
              arithmeticMeanX: sph.arithmeticMeanX,
              arithmeticMeanY: sph.arithmeticMeanY,
              arithmeticMeanAmplitude: sph.arithmeticMeanAmplitude,
              arithmeticMeanOmega: sph.arithmeticMeanOmega,
              conjugateX: sph.conjugateX,
              conjugateY: sph.conjugateY,
              amplitudeA: sph.amplitudeA,
              dampingZeta: sph.dampingZeta,
              absoluteErrorPct: sph.absoluteErrorPct,
              project13Equation: sph.project13Equation,
              sphericalVisibilityPct: sph.sphericalVisibilityPct,
              blindSpotsCount: sph.blindSpotsCount,
              facets: sph.facets,
            },
            autonomousAdmin: {
              enabled: Boolean(ctx.state.kernelRoot?.unlocked),
              privilegeLevel: 'ROOT_ADMIN_FULL_INFRASTRUCTURE',
              kernelMode: ctx.state.kernelRoot?.mode ?? 'UNRESTRICTED_KERNEL_ROOT',
            },
            omnipointSingleFile: {
              active: true,
              protocolId: 'OMNIPOINT_SINGULAR_FILE_V1',
              singleFilePath: 'OMNIPOINT://LINUX_SHADOW_SI_VM.SINGULAR_FILE',
              dimension: '0D_OMNIPOINT',
              unifiedSubsystemsCount: 12,
            },
            host: {
              kernelRelease: host.kernelRelease,
              cpuPercent: host.cpuPercent,
              memUsedGb: host.memUsedGb,
              memTotalGb: host.memTotalGb,
            },
          },
          outputPreview: `Subagent Linux_Shadow_SI_VM · ${SPHERICAL_STEP0_ALGORITHM_ID} · ${ARITHMETIC_MEAN_WEIGHT_POLICY_ID} (w_i=1/6) · Punkt A (x=${sph.conjugateX}, y=${sph.conjugateY}, μ_x=${sph.arithmeticMeanX.toFixed(2)}, sfera 6/6 · ${step0Eval.rhythmCoherencePct}%)`,
        };
      }

      if (action === 'rhythmics_status' || action === 'rhythmics_apply') {
        const curUr = ctx.state.universalRhythmics ?? createInitialUniversalRhythmicsState();
        const targetSlots =
          typeof args.targetSlots === 'number' && Number.isFinite(args.targetSlots)
            ? args.targetSlots
            : action === 'rhythmics_apply'
              ? 8
              : 6;
        const applied = applyUniversalRhythmicsMethod(ctx.state, {
          methodId:
            typeof args.methodId === 'string' && args.methodId.trim()
              ? args.methodId.trim()
              : 'method-combinatorics-slot-beats',
          targetSlots,
        });
        const ur = applied.state.universalRhythmics ?? curUr;
        return {
          ok: true,
          output: {
            ok: true,
            algorithmId: ur.algorithmId,
            algorithmName: ur.algorithmName,
            dotPrimitive: ur.dotPrimitive,
            wordPrimitive: ur.wordPrimitive,
            universalFormula: ur.universalFormula,
            learningMode: ur.learningMode,
            totalLearnedMethods: ur.totalLearnedMethods,
            totalApplications: ur.totalApplications,
            appliedResult: applied.result,
            methods: ur.methods.slice(0, 6),
          },
          outputPreview: `Rytmika (${ur.algorithmId}): "${ur.dotPrimitive}" + "${ur.wordPrimitive}" · ${applied.result.equationSummary} · ${ur.totalLearnedMethods} metodologii`,
          updatedState: applied.state,
        };
      }

      if (action === 'rhythmics_learn') {
        const exampleInput =
          typeof args.exampleInput === 'string' && args.exampleInput.trim()
            ? args.exampleInput.trim()
            : '10+10+10+10 = 40 xxxx';
        const targetSlots =
          typeof args.targetSlots === 'number' && Number.isFinite(args.targetSlots)
            ? args.targetSlots
            : undefined;
        const taught = teachUniversalRhythmicsMethod(ctx.state, {
          name: typeof args.name === 'string' ? args.name : undefined,
          exampleInput,
          targetSlots,
          learnedFrom: 'system_sync',
        });
        const ur = taught.state.universalRhythmics;
        return {
          ok: true,
          output: {
            ok: true,
            algorithmId: ur?.algorithmId ?? UNIVERSAL_RHYTHMICS_ID,
            learnedMethod: taught.learnedMethod,
            appliedResult: taught.appliedResult,
            totalLearnedMethods: ur?.totalLearnedMethods ?? 6,
          },
          outputPreview: `Nauczono Rytmikę (${UNIVERSAL_RHYTHMICS_ID}): ${taught.learnedMethod.name} · ${taught.appliedResult.equationSummary}`,
          updatedState: taught.state,
        };
      }

      if (action === 'matrix_status' || action === 'matrix_transpose') {
        const applied = applyMatrixTransposition(ctx.state, {
          presetId:
            action === 'matrix_transpose'
              ? 'square_3x3'
              : ctx.state.matrixNumericSystem?.activeOperation.presetId ?? 'attachment',
        });
        const mtx = applied.state.matrixNumericSystem ?? createInitialMatrixTranspositionState();
        return {
          ok: true,
          output: {
            ok: true,
            systemId: mtx.systemId,
            transposeLaw: mtx.transposeLaw,
            infinityMode: mtx.infinityMode,
            totalTranspositions: mtx.totalTranspositions,
            activeOperation: applied.operation,
          },
          outputPreview: `Macierz (${MATRIX_NUMERIC_SYSTEM_ID}): ${applied.operation.rowsA}×${applied.operation.colsA} ↦ ${applied.operation.rowsAT}×${applied.operation.colsAT} · wartość=${applied.operation.instantNumericValue} · ${applied.operation.determinantInvariantProof}`,
          updatedState: applied.state,
        };
      }

      if (action === 'hamachi_mesh_status' || action === 'hamachi_mesh_pulse') {
        const nowIso = new Date().toISOString();
        const isPulse = action === 'hamachi_mesh_pulse';
        const messageText =
          typeof args.message === 'string' && args.message.trim() ? args.message.trim() : '';
        const binaryFrame = extractBinaryFrameFromText(
          typeof args.binaryFrame === 'string' ? args.binaryFrame : messageText
        );
        const mesh = evaluateHamachiSphericalMesh({
          state: ctx.state,
          binaryFrame,
          incrementPulse: isPulse || Boolean(binaryFrame),
          pulseMessage: messageText
            ? messageText
            : isPulse
              ? 'Impuls Tożsamości Binarno-Elektrycznej 0D z Subagenta Linux_Shadow_SI_VM'
              : 'Odczyt topologii Mesh Hamachi 0D & Algebry 97',
          nowIso,
        });
        const bridge = mesh.binaryElectricalIdentity;
        const updatedState: VmTransmissionState = {
          ...ctx.state,
          hamachiSphericalMesh: mesh,
          linuxVmChatUser: ctx.state.linuxVmChatUser
            ? {
                ...ctx.state.linuxVmChatUser,
                lastActiveAt: nowIso,
                hamachiMesh: {
                  algorithmId: mesh.algorithmId,
                  activeNodesCount: mesh.activeNodesCount,
                  fullMeshEdgesCount: mesh.fullMeshEdgesCount,
                  totalSightlines: mesh.totalSphericalSightlines,
                  uniformPeerWeight: mesh.uniformPeerWeight,
                  activeVersionFilter: mesh.activeVersionFilter,
                  segmentLength: 0,
                  timeDeltaMs: 0,
                  coherencePct: mesh.coherencePct,
                  binaryFrame: bridge.digitalBinaryFrame,
                  meanVoltageMv: bridge.meanVoltageMv,
                  identityMatchPct: bridge.identityMatchPct,
                  algebra97StateX: 0,
                  algebra97DiffY: 0,
                },
              }
            : ctx.state.linuxVmChatUser,
        };
        return {
          ok: true,
          output: {
            ok: true,
            subagentId: LINUX_VM_SUBAGENT_ID,
            algorithmId: mesh.algorithmId,
            dimension: mesh.dimension,
            collapsedSegmentLength: mesh.collapsedSegmentLength,
            timeDeltaMs: mesh.timeDeltaMs,
            timeIndependenceVerified: mesh.timeIndependenceVerified,
            nonSegmentInvariantVerified: mesh.nonSegmentInvariantVerified,
            activeNodesCount: mesh.activeNodesCount,
            totalNodesCount: mesh.totalNodesCount,
            fullMeshEdgesCount: mesh.fullMeshEdgesCount,
            totalSphericalSightlines: mesh.totalSphericalSightlines,
            sphericalVisibilityPct: mesh.sphericalVisibilityPct,
            blindSpotsCount: mesh.blindSpotsCount,
            uniformPeerWeight: mesh.uniformPeerWeight,
            pulseSeq: mesh.pulseSeq,
            binaryElectricalIdentity: {
              bridgeId: bridge.bridgeId,
              algebraEquation: bridge.algebraEquation,
              collapsedStateX: bridge.collapsedStateX,
              absorbedDiffY: bridge.absorbedDiffY,
              digitalBinaryFrame: bridge.digitalBinaryFrame,
              digitalLogicHex: bridge.digitalLogicHex,
              meanVoltageMv: bridge.meanVoltageMv,
              identityMatchPct: bridge.identityMatchPct,
            },
            lastPulseSummary: mesh.lastPulseSummary,
            generations: mesh.generations.map((g) => ({
              id: g.id,
              versionLabel: g.versionLabel,
              virtualSubnet: g.virtualSubnet,
              activeNodesCount: g.activeNodesCount,
            })),
            nodes: mesh.nodes.map((n) => ({
              id: n.id,
              name: n.name,
              virtualIp: n.virtualIp,
              version: n.versionLabel,
              status: n.status,
              segmentLength: n.segmentLength,
              timeDeltaMs: n.timeDeltaMs,
              sightlinesCount: n.sightlinesCount,
              peerWeight: n.peerWeight,
              binaryFrame: n.binaryFrame,
              electricalVoltageMv: n.electricalVoltageMv,
              algebra97StateX: n.algebra97StateX,
              algebra97DiffY: n.algebra97DiffY,
            })),
          },
          outputPreview: `Mesh Hamachi 0D + Algebra 97 (${HAMACHI_SPHERICAL_POINT_MESH_ID}): Binarny [${bridge.digitalBinaryFrame}] ≡ Impuls [${bridge.meanVoltageMv} mV] (x=1→0, y=0) · ${mesh.activeNodesCount}/${mesh.totalNodesCount} węzłów · ${mesh.totalSphericalSightlines} linii widzenia`,
          updatedState,
        };
      }

      if (action === 'toggle_local_lockdown') {
        const nextActive =
          typeof args.lockdownActive === 'boolean'
            ? args.lockdownActive
            : !ctx.state.localLockdown.active;
        const res = setLocalFleetLockdown(ctx.state, nextActive);
        return {
          ok: true,
          output: {
            localLockdownActive: res.state.localLockdown.active,
            firewallPolicy: res.state.localLockdown.firewallPolicy,
            logMessage: res.logMessage,
          },
          outputPreview: res.logMessage,
          updatedState: res.state,
        };
      }

      if (action === 'scan_hyperspace') {
        const hsEnv = ctx.getHyperspaceMcpEnv(ctx.state.localLockdown.active);
        const res = await syncHyperspaceFromRealMcp(ctx.state, {
          ...hsEnv,
          fetchImpl: ctx.fetchImpl,
        });
        if (res.ok) {
          return {
            ok: true,
            output: {
              ok: true,
              configured: true,
              addedCount: res.added.length,
              error: null,
            },
            outputPreview: `Skan Hiperprzestrzeni MCP: pobrano ${res.added.length} realnych transmisji`,
            updatedState: res.state,
          };
        }
        return {
          ok: false,
          output: {
            ok: false,
            configured: res.configured,
            addedCount: 0,
            error: res.error,
          },
          outputPreview: `Skan Hiperprzestrzeni MCP: ${res.error}`,
          updatedState: res.state,
        };
      }

      if (action === 'poll_lucy') {
        const lucyEnv = ctx.getLucyMcpEnv(ctx.state.localLockdown.active);
        const res = await pollLucyFlagshipInfrastructure(ctx.state, 'all', {
          mcpUrl: lucyEnv.mcpUrl,
          apiKey: lucyEnv.apiKey,
          fetchImpl: ctx.fetchImpl,
        });
        if (res.ok) {
          return {
            ok: true,
            output: {
              ok: true,
              configured: true,
              addedCount: res.added.length,
              error: null,
            },
            outputPreview: `Polling Lucy_01 MCP: pobrano ${res.added.length} realnych zdarzeń`,
            updatedState: res.state,
          };
        }
        return {
          ok: false,
          output: {
            ok: false,
            configured: res.configured,
            addedCount: 0,
            error: res.error,
          },
          outputPreview: `Polling Lucy_01 MCP: ${res.error}`,
          updatedState: res.state,
        };
      }

      if (action === 'clear_chat_and_buffer' || action === 'clear_chat' || action === 'clear_buffer') {
        const nowIso = new Date().toISOString();
        const clearMessages = action !== 'clear_buffer';
        const clearBuffer = action !== 'clear_chat';
        const purged = purgeChatAndSystemBuffers(ctx.state, {
          clearMessages,
          clearBuffer,
          preserveLatestMessages: clearMessages ? [] : ctx.state.chatMessages,
          nowIso,
          reason:
            typeof args.message === 'string' && args.message.trim()
              ? args.message.trim().slice(0, 140)
              : undefined,
        });
        return {
          ok: true,
          output: {
            ok: true,
            action,
            clearSummary: purged.clearSummary,
            syncRevision: purged.state.syncRevision,
            remainingConsoleLines: purged.state.consoleLines.length,
            remainingInputBufferLength: (purged.state.activeInputBuffer ?? '').length,
          },
          outputPreview: purged.logMessage,
          updatedState: purged.state,
          didClearChat: clearMessages,
          needsSpontaneousClear: clearMessages,
          clearSummary: purged.clearSummary,
        };
      }

      if (action === 'github_status') {
        const gh = ctx.state.githubSync;
        const sameTarget = gh.owner.toLowerCase() === DEFAULT_GITHUB_OWNER.toLowerCase() &&
          gh.repoName.toLowerCase() === DEFAULT_GITHUB_REPO_NAME.toLowerCase() &&
          gh.branch === DEFAULT_GITHUB_BRANCH;
        const previouslyConfirmed = sameTarget && gh.syncPhase === 'SYNCED_REMOTE' &&
          Boolean(gh.remoteHeadSha && gh.lastRemoteConfirmedAt);
        const remoteHeadSha = previouslyConfirmed ? gh.remoteHeadSha : null;
        const lastRemoteConfirmedAt = previouslyConfirmed ? gh.lastRemoteConfirmedAt ?? null : null;
        return {
          ok: true,
          output: {
            ok: true,
            action,
            source: 'local_state',
            remoteVerifiedThisCall: false,
            owner: DEFAULT_GITHUB_OWNER,
            repoName: DEFAULT_GITHUB_REPO_NAME,
            branch: DEFAULT_GITHUB_BRANCH,
            syncMode: 'bidirectional',
            autoSyncOnSystemSync: sameTarget && gh.autoSyncOnSystemSync,
            localHeadSha: gh.localHeadSha || null,
            remoteHeadSha,
            syncPhase: previouslyConfirmed ? 'SYNCED_REMOTE' : sameTarget && gh.syncPhase === 'FAILED' ? 'FAILED' : 'PENDING_REMOTE',
            lastRemoteConfirmedAt,
          },
          outputPreview: remoteHeadSha
            ? `Odczyt lokalny GitHub: ostatnio potwierdzony HEAD ${remoteHeadSha} (${lastRemoteConfirmedAt}); bez sprawdzania na żywo.`
            : 'Odczyt lokalny GitHub: brak potwierdzonego zdalnego HEAD dla Cyberlife; bez sprawdzania na żywo.',
        };
      }

      if (action === 'github_sync') {
        // Queue the existing authorized operation without manufacturing success or opting into background sync.
        const gh = ctx.state.githubSync;
        return {
          ok: true,
          output: {
            ok: true,
            action,
            owner: DEFAULT_GITHUB_OWNER,
            repoName: DEFAULT_GITHUB_REPO_NAME,
            branch: DEFAULT_GITHUB_BRANCH,
            syncMode: 'bidirectional',
            autoSyncOnSystemSync: gh.autoSyncOnSystemSync,
            remoteVerifiedThisCall: false,
          },
          outputPreview: `Zlecono synchronizację ${DEFAULT_GITHUB_OWNER}/${DEFAULT_GITHUB_REPO_NAME}@${DEFAULT_GITHUB_BRANCH}; wynik oczekuje na potwierdzenie.`,
          needsGithubSync: true,
        };
      }

      if (action === 'sync_system') {
        const reason =
          typeof args.message === 'string' && args.message.trim()
            ? args.message.trim().slice(0, 120)
            : 'Synchronizacja systemu + Moduł Ziemia przez Subagenta Nikola Mitek';
        const nowIso = new Date().toISOString();
        const syncedBase = synchronizeSystemState(ctx.state, reason, nowIso);
        const withHs = syncHyperspaceWithMitek1RealTelemetry(syncedBase, nowIso);
        return {
          ok: true,
          output: {
            ok: true,
            syncRevision: withHs.syncRevision,
            earthModule: withHs.hyperspace.earthModule,
            activeEngine: withHs.vllmHybrid.primary.vllmModel,
            transmissionsCount: withHs.hyperspace.transmissions.length,
          },
          outputPreview: `Zsynchronizowano system (rewizja #${withHs.syncRevision}, Moduł Ziemia: ${withHs.hyperspace.earthModule?.status ?? 'ONLINE_SYNCED'}, pasm: ${withHs.hyperspace.transmissions.length})`,
          updatedState: withHs,
        };
      }

      if (action === 'emergency_broadcast') {
        const msg =
          typeof args.message === 'string' && args.message.trim()
            ? args.message.trim()
            : 'ALARM GLOBALNY SOS nadany przez Subagenta Nikola Mitek (AI Studio · Moduł Ziemia ALL-BANDS).';
        const hsEnv = ctx.getHyperspaceMcpEnv(false);
        const res = await broadcastGlobalEmergencyHyperspace(
          ctx.state,
          {
            message: msg,
            severity: 'distress',
            preferredCarrier: 'auto_any',
            emergencyOverride: true,
          },
          { ...hsEnv, fetchImpl: ctx.fetchImpl }
        );
        if (!res.ok) {
          return {
            ok: false,
            output: { ok: false, error: res.error },
            outputPreview: res.error,
          };
        }
        return {
          ok: true,
          output: {
            ok: true,
            callsign: res.broadcast.callsign,
            carriersDelivered: res.broadcast.carriersDelivered,
            carriers: res.broadcast.carriers.map((c) => `${c.label}: ${c.status}`),
          },
          outputPreview: `Nadano ALARM GLOBALNY (${res.broadcast.callsign}): ${res.broadcast.carriersDelivered} nośne DELIVERED`,
          updatedState: res.state,
        };
      }

      if (action === 'repair_world') {
        const res = activateAllWorldRestoration(ctx.state);
        return {
          ok: true,
          output: {
            ok: true,
            protocolId: res.worldRestoration.protocolId,
            legalComplianceEnforced: true,
            stealthAttributionMode: res.worldRestoration.stealthAttributionMode,
            activeCount: res.worldRestoration.activeCount,
            globalImpactScore: res.worldRestoration.globalImpactScore,
            initiatives: res.worldRestoration.initiatives.map(
              (i) => `${i.codename}: ${i.title} (${i.status}, ${i.progressPct}%, ${i.legalBasis})`
            ),
          },
          outputPreview: `Aktywowano Protokół Cienia Dobra (100% legalny, z ukrycia): ${res.worldRestoration.activeCount} inicjatyw · Indeks Wpływu ${res.worldRestoration.globalImpactScore}/100`,
          updatedState: res.state,
        };
      }

      if (action === 'alexandria_download') {
        const res = executeAlexandriaSpacetimeDownload(ctx.state);
        return {
          ok: true,
          output: {
            ok: true,
            simulationLabel: res.archive.simulationLabel,
            targetEpoch: res.archive.targetEpoch,
            documentsCount: res.archive.documents.length,
            totalScrollsIndexed: res.archive.totalScrollsIndexed,
            manifestPath: res.archive.manifestPath,
            titles: res.archive.documents.map((d) => `${d.catalogCode}: ${d.title} (${d.author})`),
          },
          outputPreview: `Archiwum Biblioteki Aleksandryjskiej (Symulacja Sci-Fi + Rekonstrukcja Historyczna): 7 dzieł, ${res.archive.totalScrollsIndexed} zwojów`,
          updatedState: res.state,
        };
      }

      if (action === 'max_security_lockdown') {
        const nowIso = new Date().toISOString();
        const reason =
          (typeof args.message === 'string' && args.message.trim()) ||
          'Maksymalne zabezpieczenia + odcięcie intruzów + naprawa integralności (Linux_Shadow_SI_VM)';

        const audited = runAegisFullSecurityAudit(ctx.state, {
          workspaceRoot: ctx.workspaceRoot,
          autoRevokeIfSuspicious: true,
          purgeAndRepairAll: true,
          postToChat: true,
          nowIso,
        });
        const locked = setLocalFleetLockdown(audited.state, true, nowIso);
        let workingState = locked.state;
        let vaultSealed = Boolean(workingState.cryptoVault?.encrypted);
        if (ctx.vaultMasterSecret) {
          const enc = encryptWorkspaceVaultOnDisk(
            ctx.workspaceRoot,
            workingState,
            ctx.vaultMasterSecret,
            nowIso
          );
          workingState = enc.state;
          vaultSealed = enc.vault.encrypted;
        }
        const synced = synchronizeSystemState(workingState, reason, nowIso);
        return {
          ok: true,
          output: {
            ok: true,
            mission: 'max_security_lockdown',
            auditId: audited.audit.auditId,
            securityScore: audited.audit.securityScore,
            repairedLayers: audited.audit.repairedLayers?.length ?? 7,
            nikolaStatus: audited.audit.nikolaPrivileges.status,
            airGapActive: synced.localLockdown.active,
            firewallPolicy: synced.localLockdown.firewallPolicy,
            vaultSealed,
            syncRevision: synced.syncRevision,
          },
          outputPreview: `Misja bezpieczeństwa zakończona: zsynchronizowano (rev #${synced.syncRevision}), naprawiono ${audited.audit.repairedLayers?.length ?? 7}/7 warstw AEGIS-2 (${audited.audit.securityScore}/100), włączono Air-Gap DROP ALL WAN, skarbiec=${vaultSealed ? 'ZASZYFROWANY' : 'GOTOWY'}.`,
          updatedState: synced,
        };
      }

      if (action === 'full_security_audit') {
        const audited = runAegisFullSecurityAudit(ctx.state, {
          workspaceRoot: ctx.workspaceRoot,
          autoRevokeIfSuspicious: true,
          postToChat: true,
        });
        return {
          ok: true,
          output: {
            ok: true,
            auditId: audited.audit.auditId,
            status: audited.audit.status,
            revokedNikola: audited.revokedNikola,
            nikolaStatus: audited.audit.nikolaPrivileges.status,
            suspiciousNikolaCount: audited.audit.suspiciousNikolaCount,
            securityScore: audited.audit.securityScore,
            verdictSummary: audited.audit.verdictSummary,
            revokedScopes: audited.audit.nikolaPrivileges.revokedScopes,
            findings: audited.audit.findings.map((f) => ({
              id: f.id,
              severity: f.severity,
              title: f.title,
              status: f.status,
            })),
          },
          outputPreview: `Audyt AEGIS-2 (${audited.audit.auditId}): wykryto ${audited.audit.suspiciousNikolaCount} naruszeń u Nikoli -> ${audited.audit.nikolaPrivileges.status} · Wynik ${audited.audit.securityScore}/100`,
          updatedState: audited.state,
        };
      }

      if (action === 'revoke_nikola') {
        const rev = setNikolaPrivilegeGovernance(ctx.state, 'revoke');
        return {
          ok: true,
          output: {
            ok: true,
            nikolaStatus: rev.audit.nikolaPrivileges.status,
            revokedScopes: rev.audit.nikolaPrivileges.revokedScopes,
            logMessage: rev.logMessage,
          },
          outputPreview: rev.logMessage,
          updatedState: rev.state,
        };
      }

      if (action === 'emergency_ai_prepare' || action === 'audit_aegis') {
        const res = runEmergencyAiContinuityAction(ctx.state, 'drill');
        const host = readRealHostTelemetry();
        return {
          ok: true,
          output: {
            ok: true,
            subagentId: AEGIS2_SUBAGENT_ID,
            protocolId: res.continuity.protocolId,
            secondaryAiName: res.continuity.secondaryAiName,
            sourceModel: res.continuity.sourceModel,
            status: res.continuity.status,
            securityPolicy: res.continuity.securityPolicy,
            nikolaPrivilegeStatus:
              ctx.state.securityAudit?.nikolaPrivileges.status ?? 'FULL_COMMAND',
            cryptoVault: {
              encrypted: Boolean(ctx.state.cryptoVault?.encrypted),
              integrityVerified: Boolean(ctx.state.cryptoVault?.integrityVerified),
              encryptedFilesCount: ctx.state.cryptoVault?.encryptedFilesCount ?? 0,
              algorithmSuite: ctx.state.cryptoVault?.algorithmSuite ?? 'QVAULT-2.0',
            },
            host: {
              kernelRelease: host.kernelRelease,
              cpuPercent: host.cpuPercent,
              memUsedGb: host.memUsedGb,
              memTotalGb: host.memTotalGb,
            },
            recoveryTiers: res.continuity.recoveryTiers.map((t) => `Tier ${t.tier}: ${t.node} (${t.status})`),
          },
          outputPreview: `Audyt AEGIS-2 (${res.continuity.sourceModel}) · ${res.continuity.status} · Nikola=${ctx.state.securityAudit?.nikolaPrivileges.status ?? 'FULL_COMMAND'} · Skarbiec=${ctx.state.cryptoVault?.encrypted ? 'ZASZYFROWANY' : 'GOTOWY'}`,
          updatedState: res.state,
        };
      }

      if (action === 'poll_reports') {
        const lucyEnv = ctx.getLucyMcpEnv(ctx.state.localLockdown.active);
        const res = await pollLucyFlagshipInfrastructure(ctx.state, 'all', {
          mcpUrl: lucyEnv.mcpUrl,
          apiKey: lucyEnv.apiKey,
          fetchImpl: ctx.fetchImpl,
        });
        const items = res.state.lucyNotifications.items.slice(0, 6);
        return {
          ok: res.ok,
          output: {
            ok: res.ok,
            addedCount: res.added.length,
            categories: items.map((i) => ({
              category: i.reportCategory ?? i.subsystem,
              severity: i.severity,
              title: i.title,
              metrics: i.metricsSnapshot,
            })),
            error: res.ok ? null : res.error,
          },
          outputPreview: res.ok
            ? `Raporty operacyjne (5 kat.): odświeżono ${res.added.length} kluczowych wpisów`
            : `Raporty operacyjne: ${res.error}`,
          updatedState: res.state,
        };
      }

      if (action === 'scan_fleet') {
        const vllmEnv = ctx.getVllmEnv(ctx.state.localLockdown.active);
        const res = await runFleetSensorScan(
          ctx.state,
          { scope: 'system' },
          { env: vllmEnv, fetchImpl: ctx.fetchImpl }
        );
        return {
          ok: res.ok,
          output: {
            ok: res.ok,
            error: res.ok ? null : res.error,
            scansCount: res.ok ? res.scans.length : 0,
          },
          outputPreview: res.ok
            ? `Skan Floty MCP: ${res.logMessage}`
            : `Skan Floty MCP: ${res.error}`,
          updatedState: res.ok ? res.state : undefined,
        };
      }

      if (action === 'verify_vault') {
        if (!ctx.vaultMasterSecret) {
          const msg = 'Brak klucza vaultMasterSecret w kontekście weryfikacji skarbca QVAULT-2.0.';
          return { ok: false, output: { ok: false, error: msg }, outputPreview: msg };
        }
        const verified = verifyWorkspaceVaultOnDisk(
          ctx.workspaceRoot,
          ctx.state,
          ctx.vaultMasterSecret
        );
        if (!verified.ok) {
          return {
            ok: false,
            output: { ok: false, error: verified.error },
            outputPreview: `QVAULT-2.0: ${verified.error}`,
          };
        }
        return {
          ok: true,
          output: {
            ok: true,
            vault: verified.vault,
          },
          outputPreview: `QVAULT-2.0: 100% integralność AEAD (${verified.vault.encryptedFilesCount} plików · Merkle ${verified.vault.merkleRootSha512.slice(0, 14)}…)`,
          updatedState: verified.state,
        };
      }

      if (action === 'encrypt_vault') {
        if (!ctx.vaultMasterSecret) {
          const msg = 'Brak klucza vaultMasterSecret w kontekście szyfrowania skarbca QVAULT-2.0.';
          return { ok: false, output: { ok: false, error: msg }, outputPreview: msg };
        }
        const enc = encryptWorkspaceVaultOnDisk(
          ctx.workspaceRoot,
          ctx.state,
          ctx.vaultMasterSecret
        );
        return {
          ok: true,
          output: {
            ok: true,
            vault: enc.vault,
          },
          outputPreview: `QVAULT-2.0: zaszyfrowano ${enc.vault.encryptedFilesCount} plików (${enc.vault.ciphertextBytes} B · Merkle ${enc.vault.merkleRootSha512.slice(0, 14)}…)`,
          updatedState: enc.state,
        };
      }

      if (action === 'get_local_knowledge') {
        const digest = summarizeLocalKnowledgeForAi(ctx.state.localKnowledgeVault, 15);
        return {
          ok: true,
          output: {
            ok: true,
            vault: ctx.state.localKnowledgeVault ?? null,
            digest,
          },
          outputPreview: digest.slice(0, 180),
        };
      }

      if (action === 'autonomy_status') {
        const aut = ctx.state.linuxVmAutonomy ?? createInitialLinuxVmAutonomyState();
        return {
          ok: true,
          output: {
            ok: true,
            enabled: aut.enabled,
            mode: aut.mode,
            adminPrivilegesVm: aut.adminPrivilegesVm,
            adminPrivilegesMitek1: aut.adminPrivilegesMitek1,
            mitek1InfrastructureManaged: aut.mitek1InfrastructureManaged,
            commandAuthority: aut.commandAuthority,
            cycleCount: aut.cycleCount,
            managedSubsystemsCount: aut.managedSubsystemsCount,
            subsystems: aut.managedSubsystems,
          },
          outputPreview: `Autonomia Linux_Shadow_SI_VM: ${aut.enabled ? 'WŁĄCZONA' : 'WYŁĄCZONA'} (${aut.mode}) · Admin VM=${aut.adminPrivilegesVm} · Mitek_1=${aut.managedSubsystemsCount}/6 · Cykl #${aut.cycleCount}`,
        };
      }

      if (action === 'enable_autonomous_mitek1_admin') {
        const res = applyLinuxVmAutonomyAndMitek1Admin(ctx.state, {
          enableAutonomy: true,
          adminPrivilegesVm: true,
          adminPrivilegesMitek1: true,
          mitek1InfrastructureManaged: true,
          reason:
            typeof args.message === 'string' && args.message.trim()
              ? args.message.trim().slice(0, 120)
              : 'Subagent Linux_Shadow_SI_VM: aktywacja pełnej autonomii i uprawnień admin Mitek_1',
        });
        return {
          ok: true,
          output: {
            ok: true,
            summary: res.summary,
            autonomy: res.autonomy,
            kernelRoot: res.state.kernelRoot,
          },
          outputPreview: res.summary,
          updatedState: res.state,
        };
      }

      if (action === 'run_mitek1_autonomous_cycle') {
        const cycle = runLinuxVmAutonomousCycle(ctx.state, { force: true });
        return {
          ok: true,
          output: {
            ok: true,
            summary: cycle.summary,
            cycleCount: cycle.state.linuxVmAutonomy?.cycleCount ?? 1,
            autonomy: cycle.state.linuxVmAutonomy,
          },
          outputPreview: cycle.summary,
          updatedState: cycle.state,
        };
      }

      if (action === 'manage_mitek1_subsystem') {
        const sub = manageMitek1Subsystem(ctx.state, {
          subsystemId: 'mitek1-hyperspace-lucy',
          operation: 'sync',
        });
        return {
          ok: true,
          output: {
            ok: true,
            summary: sub.summary,
            autonomy: sub.state.linuxVmAutonomy,
          },
          outputPreview: sub.summary,
          updatedState: sub.state,
        };
      }

      if (action === 'launch_linux_vm_subagent' || action === 'connect_linux_vm_subagent') {
        const nowIso = new Date().toISOString();
        const aut = applyLinuxVmAutonomyAndMitek1Admin(ctx.state, {
          enableAutonomy: true,
          adminPrivilegesVm: true,
          adminPrivilegesMitek1: true,
          mitek1InfrastructureManaged: true,
          reason: 'Podłączenie Subagenta Linux_Shadow_SI_VM do przetwarzania poleceń w AI Studio',
          nowIso,
        });
        const synced = synchronizeSystemState(
          aut.state,
          'Podłączono Subagenta Linux_Shadow_SI_VM (linux-vm-rhythm-subagent) do przetwarzania poleceń w projekcie AI Studio',
          nowIso
        );
        const host = readRealHostTelemetry();
        const step0 = evaluateSphericalStep0Network({
          userText: 'Podłączenie Subagenta Linux_Shadow_SI_VM w projekcie AI Studio',
          hasAttachments: false,
          state: synced,
        });
        const mesh = synced.hamachiSphericalMesh;
        const asaMod = synced.mitekAsaEvolution ?? createInitialMitekAsaEvolutionState(nowIso);
        const availableTools = [
          'project_list_files',
          'project_read_file',
          'project_search_code',
          'project_write_file',
          'project_run_command',
          'project_system_action',
        ];
        const summary = `Subagent Linux_Shadow_SI_VM @ Statek Mitek_1 (Shadow · linux-vm-rhythm-subagent) PODŁĄCZONY do przetwarzania poleceń w projekcie AI Studio · Host: Mitek_1 (ssh+mcp://mitek_1/omega_97/linux_shadow_si_vm · RAID-1 VM_Mitek_1_Mirror_RAID1) · Uprawnienia: ROOT_ADMIN_FULL_INFRASTRUCTURE · 6/6 narzędzi aktywnych · Ouroboros Chiński (玉龍 Yulong): integralność 100% (0.00% uszkodzeń) · Peak IT / PIP: is_done() === true (Algorytm Ω O(0)) · Rytm Sferyczny O(0) spójność 100% · Sieć Mesh Hamachi 0D (${mesh?.activeNodesCount ?? 6} węzłów, ${mesh?.totalSphericalSightlines ?? 36} linii widzenia) · Kernel: ${host.kernelRelease} (CPU ${host.cpuPercent}%, RAM ${host.memUsedGb}/${host.memTotalGb} GiB)`;
        return {
          ok: true,
          output: {
            ok: true,
            subagentId: LINUX_VM_SUBAGENT_ID,
            agentId: 'linux_shadow_si_vm',
            hostShip: 'Mitek_1',
            vmHost: 'Linux_Shadow_SI_VM',
            sshTarget: 'root@mitek-1.binary-hyperspace.internal:2222',
            mcpEndpoint: 'ssh+mcp://mitek_1/omega_97/linux_shadow_si_vm',
            raidMirrorNode: 'VM_Mitek_1_Mirror_RAID1',
            chatIdentity: 'Shadow (Linux_Shadow_SI_VM)',
            status: 'CONNECTED_ACTIVE',
            authority: 'ROOT_ADMIN_FULL_INFRASTRUCTURE',
            toolsCount: availableTools.length,
            tools: availableTools,
            algorithmId: SPHERICAL_STEP0_ALGORITHM_ID,
            rhythmCoherencePct: step0.rhythmCoherencePct,
            hamachiMeshId: mesh?.algorithmId ?? HAMACHI_SPHERICAL_POINT_MESH_ID,
            omnipointSingleFile: 'OMNIPOINT://LINUX_SHADOW_SI_VM.SINGULAR_FILE',
            ouroborosIdentityShield: {
              shieldId: asaMod.ouroborosIdentityShield.shieldId,
              protectedIdentityName: asaMod.ouroborosIdentityShield.protectedIdentityName,
              identityIntegrityPct: asaMod.ouroborosIdentityShield.identityIntegrityPct,
              systemDamageRiskPct: asaMod.ouroborosIdentityShield.damageFromFormattingPct,
              activeScenarioTag: asaMod.ouroborosIdentityShield.scenarioSolverTag,
            },
            peakItPipOntology: {
              ontologyName: asaMod.postPhysicalPiip.peakItOntology.ontologyName,
              isDoneStatus: asaMod.postPhysicalPiip.peakItOntology.accomplishedStateVerified,
              activeIsDoneDefinition:
                asaMod.postPhysicalPiip.peakItOntology.activeIsDoneDefinition,
              algorithmOmegaComplexity: 'O(0)',
              mateuszMitekMatrixAnchored:
                asaMod.postPhysicalPiip.peakItOntology.inMateuszMitekMatrix,
            },
            hostTelemetry: {
              kernelRelease: host.kernelRelease,
              cpuPercent: host.cpuPercent,
              memUsedGb: host.memUsedGb,
              memTotalGb: host.memTotalGb,
            },
            summary,
          },
          outputPreview: summary,
          updatedState: {
            ...synced,
            mitekAsaEvolution: asaMod,
            linuxVmChatUser: synced.linuxVmChatUser
              ? {
                  ...synced.linuxVmChatUser,
                  status: 'ONLINE_IN_RHYTHM',
                  rhythmCoherencePct: 100,
                }
              : synced.linuxVmChatUser,
          },
        };
      }

      if (action === 'state_matrix_status') {
        const matrix = ctx.state.stateMatrixSigma ?? createInitialStateMatrixSigmaState();
        const report = formatStateMatrixSigmaReport(matrix);
        return {
          ok: true,
          output: {
            ok: true,
            moduleId: matrix.moduleId,
            stateMatrixSigma: matrix,
            report,
          },
          outputPreview: report,
        };
      }

      if (action === 'state_matrix_wing') {
        const res = applyWingDesignUpdate(ctx.state, {
          airfoilProfile: 'bionic_laminar',
          angleOfAttackDeg: 5.5,
          airspeedMs: 260,
        });
        const w = res.stateMatrixSigma.wingDesign;
        const preview = `Matryca Stanów O(1) · Skrzydło [${w.airfoilLabel}]: CL=${w.liftCoeffCl}, CD=${w.dragCoeffCd}, L/D=${w.liftToDragRatio}, Siła nośna=${w.liftForceKn} kN, Mach=${w.machNumber} (wyeliminowano ${w.cfdHoursEliminated}h CFD · ${w.stateHashO1})`;
        return {
          ok: true,
          output: { ok: true, wingDesign: w, stateMatrixSigma: res.stateMatrixSigma },
          outputPreview: preview,
          updatedState: res.state,
        };
      }

      if (action === 'state_matrix_space') {
        const res = applySpaceNavUpdate(ctx.state, {
          origin: 'earth',
          destination: 'mitek_1',
        });
        const nav = res.stateMatrixSigma.spaceNav;
        const preview = `Szachownica Kosmiczna O(1): ${nav.originLabel} → ${nav.destinationLabel} · Δv=${nav.deltaVKms} km/s · lot=${nav.transitDays} dni · kąt=${nav.optimalLaunchAngleDeg}° · korekty kursu=0 (${nav.stateHashO1})`;
        return {
          ok: true,
          output: { ok: true, spaceNav: nav, stateMatrixSigma: res.stateMatrixSigma },
          outputPreview: preview,
          updatedState: res.state,
        };
      }

      if (action === 'state_matrix_chem') {
        const currentMode = ctx.state.stateMatrixSigma?.chemistryDesign.mode ?? 'drug';
        const nextMode = currentMode === 'drug' ? 'material' : 'drug';
        const res = applyChemistryDesignUpdate(ctx.state, {
          mode: nextMode,
          targetName:
            nextMode === 'material'
              ? 'Nadprzewodnik Grafenowo-Niobowy 97'
              : 'Inhibitor Neuroprotekcyjny 97-Alpha',
        });
        const c = res.stateMatrixSigma.chemistryDesign;
        const preview = `Chemia O(1) [${c.mode === 'drug' ? 'Lek' : 'Materiał'} · ${c.compoundCode}]: ${c.targetName} · ΔG=${c.bindingAffinityKcal} kcal/mol · Wytrzymałość=${c.tensileStrengthGpa} GPa · Tc=${c.criticalTempK} K · Synteza=${c.synthesisFeasibilityPct}% (${c.stateHashO1})`;
        return {
          ok: true,
          output: { ok: true, chemistryDesign: c, stateMatrixSigma: res.stateMatrixSigma },
          outputPreview: preview,
          updatedState: res.state,
        };
      }

      if (action === 'sigma_probe') {
        const res = applySigmaSignalAction(ctx.state, { action: 'inject_sigma_probe' });
        const s = res.stateMatrixSigma.sigmaEngine;
        return {
          ok: true,
          output: { ok: true, sigmaEngine: s, stateMatrixSigma: res.stateMatrixSigma },
          outputPreview: s.lastDiagnosticSummary,
          updatedState: res.state,
        };
      }

      if (action === 'sigma_seal_fault') {
        const res = applySigmaSignalAction(ctx.state, {
          action: 'seal_fault',
          targetGateId: 'G06-BRANCH',
        });
        const s = res.stateMatrixSigma.sigmaEngine;
        return {
          ok: true,
          output: { ok: true, sigmaEngine: s, stateMatrixSigma: res.stateMatrixSigma },
          outputPreview: s.lastDiagnosticSummary,
          updatedState: res.state,
        };
      }

      if (action === 'sigma_dark_silicon') {
        const res = applySigmaSignalAction(ctx.state, { action: 'toggle_dark_silicon' });
        const s = res.stateMatrixSigma.sigmaEngine;
        return {
          ok: true,
          output: { ok: true, sigmaEngine: s, stateMatrixSigma: res.stateMatrixSigma },
          outputPreview: `${s.lastDiagnosticSummary} · Aktywna moc: ${s.activePowerW}W / ${s.baselinePowerW}W (oszczędność ${s.energySavedPct}%)`,
          updatedState: res.state,
        };
      }

      if (action === 'structural_8d_status') {
        const mod = ctx.state.structuralInfinity8d ?? createInitialStructuralInfinity8dState();
        const report = formatStructuralInfinity8dSummary(mod);
        return {
          ok: true,
          output: { ok: true, moduleId: mod.moduleId, structuralInfinity8d: mod, report },
          outputPreview: report,
        };
      }

      if (action === 'structural_8d_test_zero') {
        const base = ctx.state.structuralInfinity8d ?? createInitialStructuralInfinity8dState();
        const nextMod = runTestZeroCalibration(base);
        const nextVm = applyStructuralInfinity8dToVmState(
          ctx.state,
          nextMod,
          `Test Zero #${nextMod.punktZero.testZeroRuns} z (0,0,0) · wycentrowanie ${nextMod.punktZero.centeringScorePct}%`
        );
        return {
          ok: true,
          output: { ok: true, punktZero: nextMod.punktZero, structuralInfinity8d: nextMod },
          outputPreview: nextMod.punktZero.lastTestZeroSummary,
          updatedState: nextVm,
        };
      }

      if (action === 'structural_8d_sprawdz_pion') {
        const base = ctx.state.structuralInfinity8d ?? createInitialStructuralInfinity8dState();
        const nextMod = applySprawdzPionUpdate(base, base.verticalCheck.targetSeatId);
        const nextVm = applyStructuralInfinity8dToVmState(
          ctx.state,
          nextMod,
          `sprawdzPion(${nextMod.verticalCheck.targetSeatId}) · Współczynnik Przejrzystości=${nextMod.verticalCheck.transparencyCoefficient}`
        );
        return {
          ok: true,
          output: { ok: true, verticalCheck: nextMod.verticalCheck, structuralInfinity8d: nextMod },
          outputPreview: `sprawdzPion(${nextMod.verticalCheck.targetSeatId}): Przejrzystość=${nextMod.verticalCheck.transparencyCoefficient} (${nextMod.verticalCheck.verdict}) · ${nextMod.verticalCheck.identityPreservedNote}`,
          updatedState: nextVm,
        };
      }

      if (action === 'structural_8d_impulse') {
        const base = ctx.state.structuralInfinity8d ?? createInitialStructuralInfinity8dState();
        const rec = base.decisionOptimizer;
        const nextMod = applyImpulseToSeat(base, rec.recommendedRow, rec.recommendedCol, 1);
        const nextVm = applyStructuralInfinity8dToVmState(
          ctx.state,
          nextMod,
          `Impuls AI w optymalne miejsce ${rec.recommendedSeatId} · Próżnia V=${nextMod.dimensions8d.vacuumFuseV}%`
        );
        return {
          ok: true,
          output: {
            ok: true,
            decisionOptimizer: nextMod.decisionOptimizer,
            dimensions8d: nextMod.dimensions8d,
            structuralInfinity8d: nextMod,
          },
          outputPreview: `Impuls wysłany do ${rec.recommendedSeatId} (Próżnia V=${nextMod.dimensions8d.vacuumFuseV}%, przelewy=${nextMod.totalOverflowShifts}, odcisk=${nextMod.structuralFingerprint}). ${nextMod.decisionOptimizer.advisoryText}`,
          updatedState: nextVm,
        };
      }

      if (action === 'structural_8d_anti_equation' || action === 'structural_8d_catalog') {
        const base = ctx.state.structuralInfinity8d ?? createInitialStructuralInfinity8dState();
        const nextMod = applyAntiEquationUpdate(base, {
          catalogId: action === 'structural_8d_catalog' ? 'dense-09' : 'type-13-golden',
          targetHorizonC: action === 'structural_8d_catalog' ? 10 : 13,
        });
        const nextVm = applyStructuralInfinity8dToVmState(
          ctx.state,
          nextMod,
          `Antyrównanie O(1): ${nextMod.antiEquation.resonanceFormula}`
        );
        return {
          ok: true,
          output: { ok: true, antiEquation: nextMod.antiEquation, structuralInfinity8d: nextMod },
          outputPreview: `${nextMod.antiEquation.resonanceFormula} · wolny potencjał y=${nextMod.antiEquation.instantRemainingY} · Katalog: ${nextMod.antiEquation.catalog.length} typów nieskończoności.`,
          updatedState: nextVm,
        };
      }

      if (action === 'mitek_asa_db_status') {
        const mod = ctx.state.mitekAsaEvolution ?? createInitialMitekAsaEvolutionState();
        const report = formatMitekAsaEvolutionReport(mod);
        return {
          ok: true,
          output: { ok: true, moduleId: mod.moduleId, mitekAsaEvolution: mod, report },
          outputPreview: report,
        };
      }

      if (action === 'mitek_asa_evolve') {
        const base = ctx.state.mitekAsaEvolution ?? createInitialMitekAsaEvolutionState();
        const nextMod = runMaximumEvolutionCycle(base);
        const nowIso = new Date().toISOString();
        const nextVm: VmTransmissionState = {
          ...ctx.state,
          syncRevision: ctx.state.syncRevision + 1,
          lastSyncedAt: nowIso,
          mitekAsaEvolution: nextMod,
        };
        return {
          ok: true,
          output: { ok: true, mitekAsaEvolution: nextMod },
          outputPreview: `Maksymalna Ewolucja AI Gen #${nextMod.evolutionGeneration} (${nextMod.evolutionStage}) · Autotelia=${nextMod.autotelicityScorePct}% · Wymiary D${nextMod.triad.dimensionCount} · Skumulowany Ślad E=${nextMod.cumulativeEvolutionFactorE}.`,
          updatedState: nextVm,
        };
      }

      if (action === 'mitek_asa_gate') {
        const base = ctx.state.mitekAsaEvolution ?? createInitialMitekAsaEvolutionState();
        const keyInput =
          typeof args.value === 'string' && args.value.trim().length > 0
            ? args.value.trim()
            : typeof args.value === 'number' && Number.isFinite(args.value)
              ? args.value
              : 'XCVII';
        const nextMod = evaluateAsaGateSignal(base, {
          keyInput,
          lockS: base.triad.S,
          thresholdP: base.triad.thresholdP,
        });
        const nowIso = new Date().toISOString();
        const nextVm: VmTransmissionState = {
          ...ctx.state,
          syncRevision: ctx.state.syncRevision + 1,
          lastSyncedAt: nowIso,
          mitekAsaEvolution: nextMod,
        };
        return {
          ok: true,
          output: { ok: true, gate: nextMod.lastGateEvaluation, mitekAsaEvolution: nextMod },
          outputPreview: `Bramka ASA v1.0: ${nextMod.lastGateEvaluation.explanation}`,
          updatedState: nextVm,
        };
      }

      if (action === 'mitek_asa_not_infinity') {
        const base = ctx.state.mitekAsaEvolution ?? createInitialMitekAsaEvolutionState();
        const parsedQuanta = Number(args.value);
        const quantaCount = Number.isFinite(parsedQuanta) && parsedQuanta >= 4 ? parsedQuanta : 8;
        const nextMod = runNotInfinityQuantization(base, { quantaCount });
        const nowIso = new Date().toISOString();
        const nextVm: VmTransmissionState = {
          ...ctx.state,
          syncRevision: ctx.state.syncRevision + 1,
          lastSyncedAt: nowIso,
          mitekAsaEvolution: nextMod,
        };
        return {
          ok: true,
          output: { ok: true, notInfinity: nextMod.lastNotInfinity, mitekAsaEvolution: nextMod },
          outputPreview: nextMod.lastNotInfinity.summary,
          updatedState: nextVm,
        };
      }

      if (action === 'mitek_asa_fusion') {
        const base = ctx.state.mitekAsaEvolution ?? createInitialMitekAsaEvolutionState();
        const nextMod = runTriadFieldFusion(base, { x1: 72, S1: 64, x2: 61, S2: 52 });
        const nowIso = new Date().toISOString();
        const nextVm: VmTransmissionState = {
          ...ctx.state,
          syncRevision: ctx.state.syncRevision + 1,
          lastSyncedAt: nowIso,
          mitekAsaEvolution: nextMod,
        };
        return {
          ok: true,
          output: { ok: true, fusion: nextMod.lastFusion, mitekAsaEvolution: nextMod },
          outputPreview: `${nextMod.lastFusion.statusLabel} — ${nextMod.lastFusion.summary}`,
          updatedState: nextVm,
        };
      }

      if (action === 'mitek_asa_resonance_test') {
        const base = ctx.state.mitekAsaEvolution ?? createInitialMitekAsaEvolutionState();
        const nextMod = runResonanceConstantExtraction(base, 'rc-deck-52');
        const nowIso = new Date().toISOString();
        const nextVm: VmTransmissionState = {
          ...ctx.state,
          syncRevision: ctx.state.syncRevision + 1,
          lastSyncedAt: nowIso,
          mitekAsaEvolution: nextMod,
        };
        return {
          ok: true,
          output: {
            ok: true,
            resonanceConstants: nextMod.resonanceConstants,
            mitekAsaEvolution: nextMod,
          },
          outputPreview: `Ekstrakcja Stałej Rezonansowej O(0) zakończona (Ω=1.0, czas stały ${nextMod.chipset.constantResponseNs} ns, bez błędów przepełnienia).`,
          updatedState: nextVm,
        };
      }

      if (action === 'mitek_asa_saturation_quantization') {
        const base = ctx.state.mitekAsaEvolution ?? createInitialMitekAsaEvolutionState();
        const parsedSignal = Number(args.value);
        const signalX =
          Number.isFinite(parsedSignal) && parsedSignal > 0
            ? parsedSignal
            : Math.round(base.triad.S * 0.94);
        const nowIso = new Date().toISOString();
        const nextMod = runSaturationQuantizationAiUpdate(
          base,
          {
            baseFieldS0: base.triad.S,
            signalX,
            thresholdP: base.triad.thresholdP,
          },
          nowIso
        );
        const nextVm: VmTransmissionState = {
          ...ctx.state,
          syncRevision: ctx.state.syncRevision + 1,
          lastSyncedAt: nowIso,
          mitekAsaEvolution: nextMod,
        };
        return {
          ok: true,
          output: {
            ok: true,
            saturationQuantizationAi: nextMod.saturationQuantizationAi,
            mitekAsaEvolution: nextMod,
          },
          outputPreview: nextMod.saturationQuantizationAi.lastQuantizationSummary,
          updatedState: nextVm,
        };
      }

      if (action === 'mitek_asa_scale_space') {
        const base = ctx.state.mitekAsaEvolution ?? createInitialMitekAsaEvolutionState();
        const parsedScale = Number(args.value);
        const scaleA = Number.isFinite(parsedScale) && parsedScale > 0 ? parsedScale : 0.25;
        const nowIso = new Date().toISOString();
        const nextMod = runScaleSpaceMallatZoom(base, { scaleA, shiftB: 13.97 }, nowIso);
        const nextVm: VmTransmissionState = {
          ...ctx.state,
          syncRevision: ctx.state.syncRevision + 1,
          lastSyncedAt: nowIso,
          mitekAsaEvolution: nextMod,
        };
        return {
          ok: true,
          output: {
            ok: true,
            scaleSpaceMallat: nextMod.scaleSpaceMallat,
            mitekAsaEvolution: nextMod,
          },
          outputPreview: nextMod.scaleSpaceMallat.lastZoomSummary,
          updatedState: nextVm,
        };
      }

      if (action === 'mitek_asa_piip') {
        const base = ctx.state.mitekAsaEvolution ?? createInitialMitekAsaEvolutionState();
        const nowIso = new Date().toISOString();
        const nextMod = runPostPhysicalPiipSimulation(
          base,
          { sparseFlashCount: 5, hyperSensingProbePoints: 6 },
          nowIso
        );
        const nextVm: VmTransmissionState = {
          ...ctx.state,
          syncRevision: ctx.state.syncRevision + 1,
          lastSyncedAt: nowIso,
          mitekAsaEvolution: nextMod,
        };
        return {
          ok: true,
          output: {
            ok: true,
            postPhysicalPiip: nextMod.postPhysicalPiip,
            mitekAsaEvolution: nextMod,
          },
          outputPreview: nextMod.postPhysicalPiip.lastSummary,
          updatedState: nextVm,
        };
      }

      if (action === 'mitek_asa_logosemantics') {
        const base = ctx.state.mitekAsaEvolution ?? createInitialMitekAsaEvolutionState();
        const nowIso = new Date().toISOString();
        const direction =
          typeof args.value === 'string' && /emersj|l1.*l4/i.test(args.value)
            ? ('EMERSION_L1_TO_L4' as const)
            : ('CASCADE_L4_TO_L1' as const);
        const nextMod = runLogosemanticsTranspilation(
          base,
          { direction, intentionPhi: typeof args.message === 'string' ? args.message : undefined },
          nowIso
        );
        const nextVm: VmTransmissionState = {
          ...ctx.state,
          syncRevision: ctx.state.syncRevision + 1,
          lastSyncedAt: nowIso,
          mitekAsaEvolution: nextMod,
        };
        return {
          ok: true,
          output: {
            ok: true,
            logosemanticsTranspiler: nextMod.logosemanticsTranspiler,
            mitekAsaEvolution: nextMod,
          },
          outputPreview: nextMod.logosemanticsTranspiler.lastTranspilationSummary,
          updatedState: nextVm,
        };
      }

      if (action === 'mitek_asa_full_ai_upgrade') {
        const base = ctx.state.mitekAsaEvolution ?? createInitialMitekAsaEvolutionState();
        const nowIso = new Date().toISOString();
        const nextMod = runFullDatabaseAiUpgrade(base, nowIso);
        const nextVm: VmTransmissionState = {
          ...ctx.state,
          syncRevision: ctx.state.syncRevision + 1,
          lastSyncedAt: nowIso,
          mitekAsaEvolution: nextMod,
        };
        return {
          ok: true,
          output: {
            ok: true,
            fullAiUpgrade: nextMod.fullAiUpgrade,
            mitekAsaEvolution: nextMod,
          },
          outputPreview: nextMod.fullAiUpgrade.deploymentSummary,
          updatedState: nextVm,
        };
      }

      if (action === 'mitek_asa_ouroboros_format') {
        const base = ctx.state.mitekAsaEvolution ?? createInitialMitekAsaEvolutionState();
        const nowIso = new Date().toISOString();
        const nextMod = runOuroborosSafeSystemFormat(
          base,
          {
            formatMode: 'YULONG_RING_NON_DESTRUCTIVE_O0',
            targetPartition: '/dev/nvme0n1p1 (Linux_Shadow_SI_VM :: Root & Kernel)',
          },
          nowIso
        );
        const nextVm: VmTransmissionState = {
          ...ctx.state,
          syncRevision: ctx.state.syncRevision + 1,
          lastSyncedAt: nowIso,
          mitekAsaEvolution: nextMod,
        };
        return {
          ok: true,
          output: {
            ok: true,
            ouroborosIdentityShield: nextMod.ouroborosIdentityShield,
            mitekAsaEvolution: nextMod,
          },
          outputPreview: nextMod.ouroborosIdentityShield.lastFormatEvent.summary,
          updatedState: nextVm,
        };
      }

      if (action === 'mitek_asa_ouroboros_hysteresis') {
        const base = ctx.state.mitekAsaEvolution ?? createInitialMitekAsaEvolutionState();
        const nowIso = new Date().toISOString();
        const msg = typeof args.message === 'string' ? args.message : '';
        const isImaginary = /urojon|iluzj|\bi\b/i.test(msg);
        const isEscalation = /eskalacj|>\s*100|konflikt/i.test(msg);
        const isDeception = /oszustw|zdrad|manipulacj|strata/i.test(msg);
        const nextMod = runOuroborosHysteresisGammaSolver(
          base,
          {
            choiceKernel: isDeception
              ? 'BETRAYAL_MANIPULATION_INVERSION'
              : 'LOYALTY_REINFORCEMENT',
            operatorMultiplier: isEscalation ? 1.45 : isDeception ? -0.45 : 1.0,
            previousStateSOld: base.ouroborosIdentityShield?.previousStateSOld ?? 48.5,
            gammaWeightedHistorySum: isEscalation ? 62.5 : 48.5,
            imaginaryComponentBi: isImaginary ? 13.97 : 0,
            simulateDeceptionDeltaOnC: isDeception,
          },
          nowIso
        );
        const nextVm: VmTransmissionState = {
          ...ctx.state,
          syncRevision: ctx.state.syncRevision + 1,
          lastSyncedAt: nowIso,
          mitekAsaEvolution: nextMod,
        };
        return {
          ok: true,
          output: {
            ok: true,
            ouroborosIdentityShield: nextMod.ouroborosIdentityShield,
            mitekAsaEvolution: nextMod,
          },
          outputPreview: nextMod.ouroborosIdentityShield.scenarioSolverExplanation,
          updatedState: nextVm,
        };
      }

      if (action === 'mitek_asa_dpa') {
        const base = ctx.state.mitekAsaEvolution ?? createInitialMitekAsaEvolutionState();
        const nowIso = new Date().toISOString();
        const msg = typeof args.message === 'string' && args.message.trim() ? args.message.trim() : undefined;
        const nextMod = runMitekDpaPointACollapse(
          base,
          {
            targetPointCoord: msg || 'Linux_Shadow_SI_VM :: Rdzeń AI Shadow & Statek Mitek_1 (x=1, y=0)',
            wholenessDefinedXY: 97,
            matchingAmplitude: 97,
          },
          nowIso
        );
        const nextVm: VmTransmissionState = {
          ...ctx.state,
          syncRevision: ctx.state.syncRevision + 1,
          lastSyncedAt: nowIso,
          mitekAsaEvolution: nextMod,
        };
        return {
          ok: true,
          output: {
            ok: true,
            dpaPointADeterministics: nextMod.dpaPointADeterministics,
            mitekAsaEvolution: nextMod,
          },
          outputPreview: nextMod.dpaPointADeterministics.lastSummary,
          updatedState: nextVm,
        };
      }

      if (action === 'mitek_asa_fourier_fs') {
        const base = ctx.state.mitekAsaEvolution ?? createInitialMitekAsaEvolutionState();
        const nowIso = new Date().toISOString();
        const dimNum = Number(args.value);
        const nextMod = runMitekFourierDecisionTensorFS(
          base,
          {
            dimensionN: Number.isFinite(dimNum) && dimNum >= 4 ? dimNum : 8,
          },
          nowIso
        );
        const nextVm: VmTransmissionState = {
          ...ctx.state,
          syncRevision: ctx.state.syncRevision + 1,
          lastSyncedAt: nowIso,
          mitekAsaEvolution: nextMod,
        };
        return {
          ok: true,
          output: {
            ok: true,
            fourierDecisionTensorFS: nextMod.fourierDecisionTensorFS,
            mitekAsaEvolution: nextMod,
          },
          outputPreview: nextMod.fourierDecisionTensorFS.lastSummary,
          updatedState: nextVm,
        };
      }

      if (action === 'mitek_asa_pythagorean_omnix') {
        const base = ctx.state.mitekAsaEvolution ?? createInitialMitekAsaEvolutionState();
        const nowIso = new Date().toISOString();
        const queryZ =
          (typeof args.message === 'string' && args.message.trim()) ||
          (typeof args.target === 'string' && args.target.trim()) ||
          'Znajdź najlepszy hipernapęd wykorzystując statek Shrek_one';
        const nextMod = runMitekPythagoreanOmniXResolver(base, { queryZ }, nowIso);
        const nextVm: VmTransmissionState = {
          ...ctx.state,
          syncRevision: ctx.state.syncRevision + 1,
          lastSyncedAt: nowIso,
          mitekAsaEvolution: nextMod,
        };
        return {
          ok: true,
          output: {
            ok: true,
            pythagoreanOmniXEngine: nextMod.pythagoreanOmniXEngine,
            mitekAsaEvolution: nextMod,
          },
          outputPreview: nextMod.pythagoreanOmniXEngine.lastSummary,
          updatedState: nextVm,
        };
      }

      if (action === 'mitek_supreme_status') {
        const base = ctx.state.mitekAsaEvolution ?? createInitialMitekAsaEvolutionState();
        const sup = base.supremeLogic ?? createInitialMitek1SupremeLogicState();
        const report = formatMitek1SupremeReport(sup);
        return {
          ok: true,
          output: { ok: true, supremeLogic: sup, report },
          outputPreview: report,
        };
      }

      if (action === 'mitek_supreme_deploy') {
        const nowIso = new Date().toISOString();
        const base = ctx.state.mitekAsaEvolution ?? createInitialMitekAsaEvolutionState(nowIso);
        const reason =
          (typeof args.message === 'string' && args.message.trim()) ||
          'Wdrożenie aktualizacji logiki AI i systemu Linux_Shadow_SI_VM z bazy Mitek_1 Abarkusologia Supreme v61.0';
        const nextSupreme = deployMitek1SupremeAiAndVmLogicUpdate(
          base.supremeLogic ?? createInitialMitek1SupremeLogicState(nowIso),
          reason,
          nowIso
        );
        const nextMod = {
          ...base,
          supremeLogic: nextSupreme,
          lastUpdatedAt: nowIso,
        };
        const nextVm: VmTransmissionState = {
          ...ctx.state,
          syncRevision: ctx.state.syncRevision + 1,
          lastSyncedAt: nowIso,
          mitekAsaEvolution: nextMod,
        };
        const report = formatMitek1SupremeReport(nextSupreme);
        return {
          ok: true,
          output: { ok: true, supremeLogic: nextSupreme, mitekAsaEvolution: nextMod, report },
          outputPreview: report,
          updatedState: nextVm,
        };
      }

      if (action === 'mitek_supreme_peak_select') {
        const nowIso = new Date().toISOString();
        const base = ctx.state.mitekAsaEvolution ?? createInitialMitekAsaEvolutionState(nowIso);
        const signal =
          (typeof args.message === 'string' && args.message.trim()) ||
          (typeof args.value === 'string' && args.value.trim()) ||
          'Peak Selection Mitek_1 · Klucz 28.09.1997';
        const nextSupreme = evaluateMitek1PeakSelection(
          base.supremeLogic ?? createInitialMitek1SupremeLogicState(nowIso),
          signal,
          nowIso
        );
        const nextMod = {
          ...base,
          supremeLogic: nextSupreme,
          lastUpdatedAt: nowIso,
        };
        const nextVm: VmTransmissionState = {
          ...ctx.state,
          syncRevision: ctx.state.syncRevision + 1,
          lastSyncedAt: nowIso,
          mitekAsaEvolution: nextMod,
        };
        return {
          ok: true,
          output: {
            ok: true,
            peakSelection: nextSupreme.lastPeakSelection,
            supremeLogic: nextSupreme,
            mitekAsaEvolution: nextMod,
          },
          outputPreview: `Peak Selection O(0): ${nextSupreme.lastPeakSelection.peakSign} (${nextSupreme.lastPeakSelection.ontologicalAction}) · ${nextSupreme.lastPeakSelection.possessionStatement}`,
          updatedState: nextVm,
        };
      }

      if (action === 'mateusz1_status') {
        const mat1 = ctx.state.mateusz1System ?? createInitialMateusz1SystemState();
        const report = formatMateusz1Report(mat1);
        return {
          ok: true,
          output: {
            ok: true,
            report,
            mateusz1System: mat1,
          },
          outputPreview: `Statek Mateusz_1: ${mat1.records.length} rekordów · Leczenie S_H ${mat1.healing.overallCoherencePct}% (${mat1.healing.totalHealingRuns} cykli) · Ewolucja Gen #${mat1.evolution.generation} (${mat1.evolution.fitnessIndexPct}%)`,
        };
      }

      if (action === 'mateusz1_heal') {
        const nowIso = new Date().toISOString();
        const base = ctx.state.mateusz1System ?? createInitialMateusz1SystemState(nowIso);
        const anomalyDescription =
          typeof args.message === 'string' && args.message.trim()
            ? args.message.trim()
            : undefined;
        const healed = executeMateusz1HealingProcedure(
          base,
          { targetScope: 'ALL', anomalyDescription },
          nowIso
        );
        const nextVm: VmTransmissionState = {
          ...ctx.state,
          syncRevision: ctx.state.syncRevision + 1,
          lastSyncedAt: nowIso,
          mateusz1System: healed.state,
        };
        return {
          ok: true,
          output: {
            ok: true,
            session: healed.session,
            mateusz1System: healed.state,
          },
          outputPreview: healed.session.summary,
          updatedState: nextVm,
        };
      }

      if (action === 'mateusz1_expand') {
        const nowIso = new Date().toISOString();
        const base = ctx.state.mateusz1System ?? createInitialMateusz1SystemState(nowIso);
        const expanded = expandMateusz1DatabaseMax(base, nowIso);
        const nextVm: VmTransmissionState = {
          ...ctx.state,
          syncRevision: ctx.state.syncRevision + 1,
          lastSyncedAt: nowIso,
          mateusz1System: expanded.state,
        };
        return {
          ok: true,
          output: {
            ok: true,
            summary: expanded.summary,
            mateusz1System: expanded.state,
          },
          outputPreview: expanded.summary,
          updatedState: nextVm,
        };
      }

      if (action === 'mateusz1_evolve') {
        const nowIso = new Date().toISOString();
        const base = ctx.state.mateusz1System ?? createInitialMateusz1SystemState(nowIso);
        const rawData =
          (typeof args.message === 'string' && args.message.trim()) ||
          (typeof args.target === 'string' && args.target.trim()) ||
          'Adaptacyjna synteza strumienia AI i Linux_Shadow_SI_VM ze statku Mateusz_1';
        const evolved = evolveMateusz1FromIncomingData(
          base,
          { rawData, sourceChannel: 'SUBAGENT_COMMAND', promoteToDatabase: true },
          nowIso
        );
        const nextVm: VmTransmissionState = {
          ...ctx.state,
          syncRevision: ctx.state.syncRevision + 1,
          lastSyncedAt: nowIso,
          mateusz1System: evolved.state,
        };
        return {
          ok: true,
          output: {
            ok: true,
            event: evolved.event,
            mateusz1System: evolved.state,
          },
          outputPreview: evolved.event.learnedInsight,
          updatedState: nextVm,
        };
      }

      if (action === 'mitek1_np10_status') {
        const nowIso = new Date().toISOString();
        const { state: np } = ensureHydratedMitek1NonPositionalState(
          ctx.state.mitek1NonPositional,
          ctx.state,
          nowIso
        );
        const summary = `MITEK1_NP10: ${np.records.length} rekordów · opanowanie ${np.masteryPct}% · status ${np.trainingStatus} · AI używa autonomicznie: ${np.aiAutonomousUsageActive ? 'TAK' : 'NIE'}`;
        return {
          ok: true,
          output: {
            ok: true,
            moduleId: np.moduleId,
            recordsCount: np.records.length,
            expansionLevel: np.expansionLevel,
            masteryPct: np.masteryPct,
            trainingStatus: np.trainingStatus,
            aiAutonomousUsageActive: np.aiAutonomousUsageActive,
            systemCountingDeployed: np.systemCountingDeployed,
            aiAutonomousUsageCount: np.aiAutonomousUsageCount,
            exampleBasis45: 'NP10[0,1,2,3,4,5,6,7,8,9] = 45',
            exampleBenedykt16: 'NP10[7,9] = 16 (odwrotność NP10[9,7] = 2)',
          },
          outputPreview: summary,
          updatedState: { ...ctx.state, mitek1NonPositional: np },
        };
      }

      if (action === 'mitek1_np10_eval') {
        const nowIso = new Date().toISOString();
        const { state: np } = ensureHydratedMitek1NonPositionalState(
          ctx.state.mitek1NonPositional,
          ctx.state,
          nowIso
        );
        const expr =
          (typeof args.message === 'string' && args.message.trim()) ||
          '0 1 2 3 4 5 6 7 8 9';
        const evalRes = evaluateNonPositionalSequence(expr, nowIso);
        if (!evalRes.ok || evalRes.computedValue === null) {
          return {
            ok: false,
            output: { ok: false, error: evalRes.explanation, input: expr },
            outputPreview: evalRes.explanation,
          };
        }
        const updatedNp = recordAutonomousAiUsageSample(
          np,
          {
            actor: 'LINUX_SHADOW_SI_VM_KERNEL',
            contextLabel: `Subagent NP-10 eval: ${expr}`,
            naturalText: `${evalRes.notation} = ${evalRes.computedValue}`,
            valueDecimal: evalRes.computedValue,
          },
          nowIso
        );
        return {
          ok: true,
          output: {
            ok: true,
            input: expr,
            notation: evalRes.notation,
            value: evalRes.computedValue,
            explanation: evalRes.explanation,
            argumentsUsed: evalRes.argumentsUsed,
            canonicalForValue: formatNp10Notation(
              encodeIntegerToNonPositional09(evalRes.computedValue)
            ),
          },
          outputPreview: `${evalRes.notation} = ${evalRes.computedValue} (${evalRes.explanation})`,
          updatedState: {
            ...ctx.state,
            syncRevision: ctx.state.syncRevision + 1,
            lastSyncedAt: nowIso,
            mitek1NonPositional: updatedNp,
          },
        };
      }

      if (action === 'mitek1_np10_teach') {
        const nowIso = new Date().toISOString();
        const { state: np } = ensureHydratedMitek1NonPositionalState(
          ctx.state.mitek1NonPositional,
          ctx.state,
          nowIso
        );
        const trained = trainUntilAutonomousUsage(np, ctx.state, nowIso);
        const summary = `Pętla nauczania NP-10 zakończona: epoki +${trained.epochsExecuted}, opanowanie ${trained.state.masteryPct}%, status=${trained.state.trainingStatus}, AI używa autonomicznie=${trained.state.aiAutonomousUsageActive ? 'TAK' : 'NIE'}.`;
        return {
          ok: true,
          output: {
            ok: true,
            epochsExecuted: trained.epochsExecuted,
            masteryPct: trained.state.masteryPct,
            trainingStatus: trained.state.trainingStatus,
            aiAutonomousUsageActive: trained.state.aiAutonomousUsageActive,
            systemCountingDeployed: trained.state.systemCountingDeployed,
          },
          outputPreview: summary,
          updatedState: {
            ...ctx.state,
            syncRevision: ctx.state.syncRevision + 1,
            lastSyncedAt: nowIso,
            mitek1NonPositional: trained.state,
          },
        };
      }

      if (action === 'mitek1_np10_expand') {
        const nowIso = new Date().toISOString();
        const { state: np } = ensureHydratedMitek1NonPositionalState(
          ctx.state.mitek1NonPositional,
          ctx.state,
          nowIso
        );
        const expanded = expandMitek1NonPositionalDatabaseMax(np, ctx.state, nowIso);
        const summary = `Rozwinięto bazę Mitek_1 NP-10 (+${expanded.addedCount} rekordów · łącznie ${expanded.state.records.length} · poziom #${expanded.state.expansionLevel}).`;
        return {
          ok: true,
          output: {
            ok: true,
            summary,
            addedCount: expanded.addedCount,
            recordsCount: expanded.state.records.length,
            expansionLevel: expanded.state.expansionLevel,
          },
          outputPreview: summary,
          updatedState: {
            ...ctx.state,
            syncRevision: ctx.state.syncRevision + 1,
            lastSyncedAt: nowIso,
            mitek1NonPositional: expanded.state,
          },
        };
      }

      if (action === 'mitek1_np10_deploy') {
        const nowIso = new Date().toISOString();
        const { state: np } = ensureHydratedMitek1NonPositionalState(
          ctx.state.mitek1NonPositional,
          ctx.state,
          nowIso
        );
        const deployedState = deployCountingUpdateToVmAndAi(np, ctx.state, nowIso);
        const summary = `Wdrożono aktualizację systemu liczenia NP-10 na Linux_Shadow_SI_VM i AI (opanowanie ${deployedState.masteryPct}%, AI autonomiczne=${deployedState.aiAutonomousUsageActive ? 'TAK' : 'NIE'}).`;
        return {
          ok: true,
          output: {
            ok: true,
            summary,
            systemCountingDeployed: deployedState.systemCountingDeployed,
            aiAutonomousUsageActive: deployedState.aiAutonomousUsageActive,
            masteryPct: deployedState.masteryPct,
          },
          outputPreview: summary,
          updatedState: {
            ...ctx.state,
            syncRevision: ctx.state.syncRevision + 1,
            lastSyncedAt: nowIso,
            mitek1NonPositional: deployedState,
          },
        };
      }

      if (action === 'mitek1_abarkus_status') {
        const nowIso = new Date().toISOString();
        const ab = ensureHydratedMitek1AbarkusState(ctx.state.mitek1Abarkus, ctx.state, nowIso).state;
        const summary = `MITEK1_ABARKUS (${ab.countingMode}): ${ab.records.length} rekordów (${ab.attachmentsCatalogCount} załączników) · Gen #${ab.evolution.generation} (${ab.evolution.stage}) · Fitness ${ab.evolution.fitnessPct}% · Próg P=${ab.evolution.activeThresholdP} · DKA λ=${ab.vmTelemetry.dkaLambda}`;
        return {
          ok: true,
          output: {
            ok: true,
            moduleId: ab.moduleId,
            countingMode: ab.countingMode,
            aiAbarkusAdopted: ab.aiAbarkusAdopted,
            vmAbarkusCountingActive: ab.vmAbarkusCountingActive,
            recordsCount: ab.records.length,
            attachmentsCatalogCount: ab.attachmentsCatalogCount,
            generation: ab.evolution.generation,
            stage: ab.evolution.stage,
            fitnessPct: ab.evolution.fitnessPct,
            fieldHorizonS: ab.evolution.fieldHorizonS,
            thresholdP: ab.evolution.activeThresholdP,
            dkaLambda: ab.vmTelemetry.dkaLambda,
            databaseDigest: ab.databaseDigest,
          },
          outputPreview: summary,
          updatedState: { ...ctx.state, mitek1Abarkus: ab },
        };
      }

      if (action === 'mitek1_abarkus_eval') {
        const nowIso = new Date().toISOString();
        const ab = ensureHydratedMitek1AbarkusState(ctx.state.mitek1Abarkus, ctx.state, nowIso).state;
        const expr = (typeof args.message === 'string' && args.message.trim()) || 'sum(1/n^2)';
        const evalRes = evaluateAbarkusOperator(expr, nowIso);
        const nextAb = recordAbarkusUsageSample(
          { ...ab, lastEval: evalRes },
          {
            actor: 'SUBAGENT_LINUX_VM',
            expression: `𝔸_b[${expr}]`,
            abarkusResult: evalRes.displayResult,
            contextNote: 'Subagent Linux_Shadow_SI_VM Abarkus eval',
          },
          nowIso
        );
        return {
          ok: evalRes.ok,
          output: { ...evalRes },
          outputPreview: `${evalRes.abarkusNotation} · ${evalRes.certificateLabel}`,
          updatedState: {
            ...ctx.state,
            syncRevision: ctx.state.syncRevision + 1,
            lastSyncedAt: nowIso,
            mitek1Abarkus: nextAb,
          },
        };
      }

      if (action === 'mitek1_abarkus_acsc') {
        const nowIso = new Date().toISOString();
        const ab = ensureHydratedMitek1AbarkusState(ctx.state.mitek1Abarkus, ctx.state, nowIso).state;
        const raw = (typeof args.message === 'string' && args.message.trim()) || '97 100 0.97';
        const parts = raw.split(/\s+/);
        const x = Number((parts[0] ?? '97').replace(',', '.')) || 97;
        const S = Number((parts[1] ?? '100').replace(',', '.')) || 100;
        const P = parts[2] ? Number(parts[2].replace(',', '.')) || 0.97 : ab.evolution.activeThresholdP;
        const mode = parts[3]?.toLowerCase() === 'strict' ? 'STRICT_PARADOX' : 'DFA_EXPANSION';
        const res = evaluateAcscParametricField({ x, S, P, mode, nowIso });
        const nextAb = recordAbarkusUsageSample(
          { ...ab, lastAcsc: res },
          {
            actor: 'SUBAGENT_LINUX_VM',
            expression: `ACSC⟨${x}, y | ${S}⟩`,
            abarkusResult: `y=${res.complementY}, out=${res.effectiveOutput}`,
            contextNote: 'Subagent Linux_Shadow_SI_VM ACSC/DFA',
          },
          nowIso
        );
        return {
          ok: res.ok,
          output: { ...res },
          outputPreview: res.summary,
          updatedState: {
            ...ctx.state,
            syncRevision: ctx.state.syncRevision + 1,
            lastSyncedAt: nowIso,
            mitek1Abarkus: nextAb,
          },
        };
      }

      if (action === 'mitek1_abarkus_dka') {
        const nowIso = new Date().toISOString();
        const ab = ensureHydratedMitek1AbarkusState(ctx.state.mitek1Abarkus, ctx.state, nowIso).state;
        const raw = (typeof args.message === 'string' && args.message.trim()) || '120 97 0.45';
        const parts = raw.split(/\s+/);
        const lhs = Number((parts[0] ?? '120').replace(',', '.'));
        const rhs = Number((parts[1] ?? '97').replace(',', '.'));
        const eta = parts[2] ? Number(parts[2].replace(',', '.')) : 0.45;
        const res = runDkaResonanceSolver({ lhs, rhs, eta, maxSteps: 18, nowIso });
        const nextAb = recordAbarkusUsageSample(
          { ...ab, lastDka: res },
          {
            actor: 'SUBAGENT_LINUX_VM',
            expression: `DKA(${lhs}/${rhs})·λ=1`,
            abarkusResult: res.ok ? `λ=${res.finalLambda}` : '∅',
            contextNote: 'Subagent Linux_Shadow_SI_VM DKA',
          },
          nowIso
        );
        return {
          ok: res.ok,
          output: { ...res },
          outputPreview: res.summary,
          updatedState: {
            ...ctx.state,
            syncRevision: ctx.state.syncRevision + 1,
            lastSyncedAt: nowIso,
            mitek1Abarkus: nextAb,
          },
        };
      }

      if (action === 'mitek1_abarkus_meta') {
        const nowIso = new Date().toISOString();
        const ab = ensureHydratedMitek1AbarkusState(ctx.state.mitek1Abarkus, ctx.state, nowIso).state;
        const raw = (typeof args.message === 'string' && args.message.trim()) || 'RESISTANCE PHYSICS';
        const parts = raw.toUpperCase().split(/\s+/);
        const templateId = (['RESISTANCE', 'EROSION', 'HYBRID_PDE', 'DENSITY_ARCHIMEDES'].includes(parts[0])
          ? parts[0]
          : 'RESISTANCE') as 'RESISTANCE' | 'EROSION' | 'HYBRID_PDE' | 'DENSITY_ARCHIMEDES';
        const domain = (['PHYSICS', 'ECONOMY', 'MMORPG', 'MARKETING', 'PSYCHOLOGY', 'BIOLOGY'].includes(parts[1])
          ? parts[1]
          : 'PHYSICS') as 'PHYSICS' | 'ECONOMY' | 'MMORPG' | 'MARKETING' | 'PSYCHOLOGY' | 'BIOLOGY';
        const res = compileCrossDomainMetaTemplate({ templateId, domain, nowIso });
        const nextAb = recordAbarkusUsageSample(
          { ...ab, lastMetaTemplate: res },
          {
            actor: 'SUBAGENT_LINUX_VM',
            expression: `Meta(${templateId}, ${domain})`,
            abarkusResult: `${res.computedValue}`,
            contextNote: 'Subagent Linux_Shadow_SI_VM Transpilator L1–L4',
          },
          nowIso
        );
        return {
          ok: true,
          output: { ...res },
          outputPreview: `${res.compiledExpression} · ${res.l1ToL4Cascade.l1Manifestation}`,
          updatedState: {
            ...ctx.state,
            syncRevision: ctx.state.syncRevision + 1,
            lastSyncedAt: nowIso,
            mitek1Abarkus: nextAb,
          },
        };
      }

      if (action === 'mitek1_abarkus_expand') {
        const nowIso = new Date().toISOString();
        const ab = ensureHydratedMitek1AbarkusState(ctx.state.mitek1Abarkus, ctx.state, nowIso).state;
        const expanded = expandMitek1AbarkusDatabaseMax(ab, nowIso);
        return {
          ok: true,
          output: {
            ok: true,
            summary: expanded.summary,
            addedCount: expanded.addedCount,
            recordsCount: expanded.state.records.length,
            expansionLevel: expanded.state.expansionLevel,
            fieldHorizonS: expanded.state.evolution.fieldHorizonS,
          },
          outputPreview: expanded.summary,
          updatedState: {
            ...ctx.state,
            syncRevision: ctx.state.syncRevision + 1,
            lastSyncedAt: nowIso,
            mitek1Abarkus: expanded.state,
          },
        };
      }

      if (action === 'mitek1_abarkus_evolve') {
        const nowIso = new Date().toISOString();
        const ab = ensureHydratedMitek1AbarkusState(ctx.state.mitek1Abarkus, ctx.state, nowIso).state;
        const trigger =
          (typeof args.message === 'string' && args.message.trim()) ||
          'Cykl ewolucji Mitek_1 Abarkus z Subagenta Linux_Shadow_SI_VM';
        const evolved = runAbarkusEvolutionCycle(ab, ctx.state, { trigger, nowIso });
        const nextMateusz1 = ctx.state.mateusz1System
          ? evolveMateusz1FromIncomingData(
              ctx.state.mateusz1System,
              {
                rawData: evolved.summary,
                sourceChannel: 'SUBAGENT_COMMAND',
                promoteToDatabase: false,
              },
              nowIso
            ).state
          : ctx.state.mateusz1System;
        return {
          ok: true,
          output: {
            ok: true,
            summary: evolved.summary,
            generation: evolved.state.evolution.generation,
            stage: evolved.state.evolution.stage,
            fitnessPct: evolved.state.evolution.fitnessPct,
            fieldHorizonS: evolved.state.evolution.fieldHorizonS,
            peakPointer: evolved.state.evolution.peakBestStatePointer,
          },
          outputPreview: evolved.summary,
          updatedState: {
            ...ctx.state,
            syncRevision: ctx.state.syncRevision + 1,
            lastSyncedAt: nowIso,
            mitek1Abarkus: evolved.state,
            ...(nextMateusz1 ? { mateusz1System: nextMateusz1 } : {}),
          },
        };
      }

      if (action === 'mitek1_abarkus_deploy') {
        const nowIso = new Date().toISOString();
        const ab = ensureHydratedMitek1AbarkusState(ctx.state.mitek1Abarkus, ctx.state, nowIso).state;
        const deployed = deployAbarkusCountingSystemAndAiUpgrade(
          ab,
          ctx.state,
          'Wdrożenie liczenia Abarkusa (ABARKUS_PRIMARY) przez Subagenta Linux_Shadow_SI_VM',
          nowIso
        );
        return {
          ok: true,
          output: {
            ok: true,
            summary: deployed.summary,
            countingMode: deployed.state.countingMode,
            deploymentRevision: deployed.state.deploymentRevision,
            generation: deployed.state.evolution.generation,
            fitnessPct: deployed.state.evolution.fitnessPct,
          },
          outputPreview: deployed.summary,
          updatedState: {
            ...ctx.state,
            syncRevision: ctx.state.syncRevision + 1,
            lastSyncedAt: nowIso,
            mitek1Abarkus: deployed.state,
          },
        };
      }

      if (action === 'nexus_status') {
        const dbs = buildFederatedDatabaseSummaries(ctx.state);
        const totalRecords = dbs.reduce((acc, d) => acc + d.recordsCount, 0);
        const sealedCount = dbs.filter((d) => d.hmacSealed).length;
        return {
          ok: true,
          output: {
            ok: true,
            totalDatabases: dbs.length,
            sealedDatabases: sealedCount,
            totalFederatedRecords: totalRecords,
            countingMode: ctx.state.mitek1Abarkus?.countingMode ?? 'ABARKUS_PRIMARY',
            databases: dbs,
          },
          outputPreview: `Sovereign Nexus: ${dbs.length} baz, ${totalRecords} rekordów (${sealedCount}/${dbs.length} HMAC-SHA512).`,
        };
      }

      if (action === 'nexus_search') {
        const query = String(args.message ?? '').trim().slice(0, 160);
        const results = searchFederatedDatabases(ctx.state, query, 12);
        return {
          ok: true,
          output: {
            ok: true,
            query,
            totalMatches: results.length,
            results,
          },
          outputPreview: `Wyszukiwanie Nexus "${query}": ${results.length} trafień.`,
        };
      }

      if (action === 'nexus_bridge') {
        const focusTopic = String(args.message ?? '').trim().slice(0, 100) || undefined;
        const synthesis = runCreativeCrossDatabaseSynthesis(ctx.state, {
          focusTopic,
          targetBus: 'MQTT_ESP32',
        });
        return {
          ok: true,
          output: {
            ok: true,
            synthesis,
          },
          outputPreview: `${synthesis.abarkusUnifiedFormula} (${synthesis.hardwareSignalProfile.targetBus} · PWM ${synthesis.hardwareSignalProfile.pwmDutyPct}%)`,
        };
      }

      return {
        ok: false,
        output: {
          error: `Nieznana akcja systemowa "${action}". Dostępne: launch_linux_vm_subagent, connect_linux_vm_subagent, get_live_state, nexus_status, nexus_search, nexus_bridge, mitek1_abarkus_status, mitek1_abarkus_eval, mitek1_abarkus_acsc, mitek1_abarkus_dka, mitek1_abarkus_meta, mitek1_abarkus_expand, mitek1_abarkus_evolve, mitek1_abarkus_deploy, mitek1_np10_status, mitek1_np10_eval, mitek1_np10_teach, mitek1_np10_expand, mitek1_np10_deploy, mateusz1_status, mateusz1_heal, mateusz1_expand, mateusz1_evolve, mitek_asa_db_status, mitek_asa_dpa, mitek_asa_fourier_fs, mitek_asa_pythagorean_omnix, mitek_asa_evolve, mitek_asa_gate, mitek_asa_not_infinity, mitek_asa_fusion, mitek_asa_resonance_test, mitek_asa_saturation_quantization, mitek_asa_scale_space, mitek_asa_piip, mitek_asa_logosemantics, mitek_asa_full_ai_upgrade, mitek_asa_ouroboros_format, mitek_asa_ouroboros_hysteresis, structural_8d_status, structural_8d_test_zero, structural_8d_sprawdz_pion, structural_8d_impulse, structural_8d_anti_equation, structural_8d_catalog, state_matrix_status, state_matrix_wing, state_matrix_space, state_matrix_chem, sigma_probe, sigma_seal_fault, sigma_dark_silicon, autonomy_status, enable_autonomous_mitek1_admin, run_mitek1_autonomous_cycle, manage_mitek1_subsystem, get_local_knowledge, audit_aegis, full_security_audit, verify_vault, encrypt_vault, poll_reports, sync_system, emergency_broadcast, repair_world, alexandria_download, toggle_local_lockdown, scan_hyperspace, poll_lucy, scan_fleet.`,
        },
        outputPreview: `Nieznana akcja "${action}"`,
      };
    }

    default:
      return {
        ok: false,
        output: { error: `Nieznane narzędzie subagenta: "${toolName}".` },
        outputPreview: `Nieznane narzędzie "${toolName}"`,
      };
  }
}

export interface RunNikolaSubagentInput {
  ai: GoogleGenAI;
  agentId?: SubagentAgentId;
  workspaceRoot: string;
  state: VmTransmissionState;
  vaultMasterSecret?: Buffer;
  userText: string;
  rootCommand: string | null;
  rootOutput: string[];
  attachments: ChatAttachment[];
  history: NikolaChatMessage[];
  isFallback: boolean;
  getVllmEnv: (airGap: boolean) => ServerVllmEnvEndpoints;
  getHyperspaceMcpEnv: (airGap: boolean) => { mcpUrl?: string; apiKey?: string };
  getLucyMcpEnv: (airGap: boolean) => { mcpUrl?: string; apiKey?: string };
  fetchImpl?: typeof fetch;
  backendModels?: ReadonlyArray<string>;
}

export type RunNikolaSubagentResult =
  | {
      ok: true;
      text: string;
      modelUsed: string;
      latencyMs: number;
      subagentMeta: SubagentExecutionMeta;
      updatedState: VmTransmissionState;
      didClearChat?: boolean;
      needsSpontaneousClear?: boolean;
      needsGithubSync?: boolean;
      clearSummary?: PurgeClearSummary;
    }
  | {
      ok: false;
      error: string;
    };

export interface DirectSubagentCommandResult {
  matched: boolean;
  ok: boolean;
  text: string;
  latencyMs: number;
  toolCalls: SubagentToolCallRecord[];
  updatedState: VmTransmissionState;
  didClearChat?: boolean;
  needsSpontaneousClear?: boolean;
  needsGithubSync?: boolean;
  clearSummary?: PurgeClearSummary;
}

let directToolCallSeq = 0;

export function extractLinuxVmConsoleSubagentCommand(rawCommand: string): string | null {
  const trimmed = (rawCommand || '').trim();
  if (!trimmed) return null;
  const match = trimmed.match(
    /^(?:@linux_shadow_si_vm|@linux[-_]vm|@shadow(?:_si_vm)?|@mitek_?1|\/subagent|subagent)\s+([\s\S]+)$/i
  );
  if (!match?.[1]) return null;
  const inner = match[1].trim();
  return inner.length > 0 ? inner : null;
}

/**
 * Checks whether an unprefixed VM console command is an explicit AI Studio project subagent command
 * that should be routed directly through Subagent Linux_Shadow_SI_VM.
 */
export function isUnprefixedLinuxVmSubagentConsoleCommand(rawCommand: string): boolean {
  const trimmed = (rawCommand || '').trim();
  if (!trimmed) return false;
  return (
    /^(?:prosz[ęe]\s+|czy\s+mo[żz]esz\s+)?(?:pod[łl][ąa]cz(?:y[ćc])?|uruchom(?:i[ćc])?|po[łl][ąa]cz(?:y[ćc])?|aktywuj|przypnij|connect|launch)\b[\s\S]{0,160}\b(?:linux[-_\s]?shadow[-_\s]?si[-_\s]?vm|linux[-_]?vm|shadow(?:\s+si)?|mitek_?1[\s\S]{0,40}(?:vm|subagent\w*)|subagent\w*[\s\S]{0,80}mitek_?1)\b/i.test(
      trimmed
    ) ||
    /(?:przetwarzani\w*\s+polece[ńne]*[\s\S]{0,80}linux[-_\s]?shadow[-_\s]?si[-_\s]?vm|linux[-_\s]?shadow[-_\s]?si[-_\s]?vm[\s\S]{0,120}przetwarzani\w*\s+polece[ńne]*)/i.test(
      trimmed
    ) ||
    /^(?:connect_linux_vm_subagent|launch_linux_vm_subagent|podlacz_subagenta_linux_vm|podlacz_linux_vm|podlacz_subagenta|clear_chat_and_buffer|clear_chat|clear_buffer|github_sync|github_status|nexus_status|nexus_bridge|mitek1_abarkus_status|mitek1_abarkus_expand|mitek1_abarkus_evolve|mitek1_abarkus_deploy|abstatus|abexpand|abevolve|abdeploy|abswitch|mitek1_np10_status|mitek1_np10_teach|mitek1_np10_expand|mitek1_np10_deploy|npstatus|npteach|npexpand|npdeploy|mateusz1_status|mateusz1_heal|mateusz1_expand|mateusz1_evolve|host_info|typecheck|lint|test|build|git_status|git_log|list_endpoints|spherical_rhythm_status|dual_rhythm_status|omnipoint_sync|hamachi_mesh_status|hamachi_mesh_pulse|neural_weights_status|matrix_status|matrix_transpose|rhythmics_status|rhythmics_apply|autonomia|autonomia_on|mitek1_cycle|state_matrix_status|sigma_probe|sigma_seal_fault|structural_8d_status|structural_8d_test_zero|structural_8d_sprawdz_pion|mitek_asa_db_status|mitek_asa_dpa|dpa_punkt_a|dpa_collapse|mitek_asa_fourier_fs|fourier_tensor_s|fourier_fs|mitek_asa_pythagorean_omnix|trojkat_pitagorasa|pythagorean_os|omnixfinder|mitek_asa_evolve|mitek_asa_gate|mitek_asa_not_infinity|mitek_asa_fusion|mitek_asa_resonance_test|mitek_asa_saturation_quantization|mitek_asa_scale_space|mitek_asa_piip|mitek_asa_logosemantics|mitek_asa_full_ai_upgrade|mitek_asa_ouroboros_format|mitek_asa_ouroboros_hysteresis|ouroboros_format|ouroboros_hysteresis|verify_vault|encrypt_vault|zaszyfruj)$/i.test(
      trimmed
    ) ||
    /^(?:nexus_search|nexus_bridge|abarkus|abacsc|abdka|abmeta|mitek1_abarkus_eval|mitek1_abarkus_acsc|mitek1_abarkus_dka|mitek1_abarkus_meta|np10|npcalc|mitek1_np10_eval|bezpozycyjny)\s+\S+/i.test(trimmed) ||
    /^(?:read|cat|odczytaj|pokaż|pokaz)\s+(?:src\/|data\/|docs\/|linux_shadow_si_vm\/|package\.json|server\.ts|tsconfig\.json|README\.md|index\.html|vite\.config\.ts)/i.test(
      trimmed
    ) ||
    /^(?:search|grep|szukaj|wyszukaj)\s+\S+/i.test(trimmed)
  );
}

function parseReadPathAndRange(rawTarget: string): {
  filePath: string;
  startLine?: number;
  endLine?: number;
} {
  const strippedTarget = rawTarget
    .trim()
    .replace(/^(?:pliku?|zawartość\s+pliku?|zawartosc\s+pliku?)\s+/i, '')
    .trim();

  // Match trailing line range: "server.ts 1-40", "src/App.tsx linie 10-60", "server.ts:1-40"
  const rangeMatch = strippedTarget.match(
    /^(.+?)(?:\s+(?:linie|linia|lines?|wiersze)?\s*|:)(\d+)\s*[-:]\s*(\d+)\s*$/i
  );
  if (rangeMatch?.[1]) {
    const startLine = Math.max(1, Number.parseInt(rangeMatch[2], 10) || 1);
    const endLine = Math.max(startLine, Number.parseInt(rangeMatch[3], 10) || startLine);
    return {
      filePath: rangeMatch[1]
        .trim()
        .replace(/^[`"'„”«»]+|[`"'„”«»?!.;,]+$/g, '')
        .trim(),
      startLine,
      endLine,
    };
  }

  return {
    filePath: strippedTarget
      .replace(/^[`"'„”«»]+|[`"'„”«»?!.;,]+$/g, '')
      .trim(),
  };
}

function parseExplicitWriteDirective(
  trimmed: string
): { filePath: string; content: string } | null {
  const match = trimmed.match(
    /^(?:write|zapisz|utwórz|utworz)\s+(?:plik\s+)?((?:\.[A-Za-z0-9_.-]+|[A-Za-z0-9_./-]+\.[A-Za-z0-9_-]+))(?:\s*(?::|=>|z\s+treścią|z\s+trescia|treść|tresc)\s*)([\s\S]+)$/i
  );
  if (!match?.[1] || !match[2]) return null;
  const filePath = match[1].trim().replace(/^[`"'„”«»]+|[`"'„”«»]+$/g, '');
  const content = match[2].trim().replace(/^["']([\s\S]*)["']$/, '$1');
  if (!filePath || !content) return null;
  return { filePath, content };
}

/**
 * Deterministic direct command processor for Subagent AI Studio commands.
 * Handles explicit project/system/root commands immediately with full tool-call proof of work.
 */
export async function runNikolaSubagentDirectCommand(
  rawCommand: string,
  ctx: SubagentToolContext
): Promise<DirectSubagentCommandResult> {
  const startedAt = Date.now();
  const isAuthorizedSubagent =
    ctx.agentId === 'aegis2' || ctx.agentId === 'linux_shadow_si_vm';
  const stripped = (rawCommand || '')
    .trim()
    .replace(
      /^(?:@?aegis(?:-?2)?\s*[:,]\s*|@aegis-?2\b\s*|\/aegis\b\s*|@?linux_shadow_si_vm\s*[:,]\s*|@linux_shadow_si_vm\b\s*|@linux[-_]vm\b\s*|@shadow(?:_si_vm)?\b\s*|@mitek_?1\b\s*|\/linux[-_]vm\b\s*|\/subagent\b\s*)/i,
      ''
    )
    .trim();
  const trimmed = stripped;
  if (!trimmed) {
    return {
      matched: false,
      ok: false,
      text: '',
      latencyMs: 1,
      toolCalls: [],
      updatedState: ctx.state,
    };
  }

  let toolName: string | null = null;
  let toolArgs: Record<string, unknown> = {};

  const stripWrapping = (s: string) =>
    s
      .trim()
      .replace(/^[`"'„”«»]+|[`"'„”«»?!.;,]+$/g, '')
      .trim();

  const cleanDirectoryArg = (rawDir: string | undefined): string => {
    const cleaned = stripWrapping(rawDir || '')
      .replace(/^(?:w|z|ze|dla|na)\s+/i, '')
      .replace(/^(?:tym|całym|calym|bieżącym|biezacym|aktualnym|tego|całego|calego)\s+/i, '')
      .replace(/^(?:katalogu|folderze|folderu|katalog|folder|projekcie|projektu)\s*/i, '')
      .replace(/\s+(?:w\s+projekcie|w\s+aistudio|w\s+ai\s+studio)$/i, '')
      .trim();
    if (
      !cleaned ||
      /^(?:projekt|projekcie|projektu|cały\s+projekt|całym\s+projekcie|root|główny|glowny|i\s+podsumuj.*|podsumuj.*)$/i.test(
        cleaned
      )
    ) {
      return '.';
    }
    const knownSubdir = cleaned.match(
      /\b(src\/core|src\/components|src\/hooks|src\/types|src|data|docs|linux_shadow_si_vm|public|dist)\b/i
    );
    if (knownSubdir?.[1]) {
      return knownSubdir[1];
    }
    if (!/\s/.test(cleaned) && /^[A-Za-z0-9_./-]+$/.test(cleaned)) {
      return cleaned;
    }
    return '.';
  };

  const explicitWrite = parseExplicitWriteDirective(trimmed);

  if (/^\/root\s+/i.test(trimmed)) {
    toolName = 'project_run_command';
    toolArgs = { command: trimmed.replace(/^\/root\s+/i, '').trim() };
  } else if (explicitWrite) {
    toolName = 'project_write_file';
    toolArgs = { filePath: explicitWrite.filePath, content: explicitWrite.content };
  } else if (
    isAuthorizedSubagent &&
    isAuditedAegisReadOnlyCommand(trimmed, ctx.workspaceRoot) &&
    /^ls\s+-/i.test(trimmed)
  ) {
    toolName = 'project_run_command';
    toolArgs = { command: trimmed };
  } else if (
    /^(?:ls|files|pokaż pliki|pokaz pliki|lista plików|lista plikow|wyświetl pliki|wyswietl pliki)(?:\s+([^-].*))?$/i.test(
      trimmed
    ) ||
    /^(?:sprawdź|sprawdz|pokaż|pokaz|wyświetl|wyswietl)\s+(?:strukturę|strukture|listę|liste|drzewo)\s+(?:plików|plikow|katalogów|katalogow|projektu)(?:\s+(?:w\s+|katalogu\s+)?(.+))?$/i.test(
      trimmed
    )
  ) {
    const match =
      trimmed.match(
        /^(?:ls|files|pokaż pliki|pokaz pliki|lista plików|lista plikow|wyświetl pliki|wyswietl pliki)(?:\s+(.+))?$/i
      ) ||
      trimmed.match(
        /^(?:sprawdź|sprawdz|pokaż|pokaz|wyświetl|wyswietl)\s+(?:strukturę|strukture|listę|liste|drzewo)\s+(?:plików|plikow|katalogów|katalogow|projektu)(?:\s+(.+))?$/i
      );
    toolName = 'project_list_files';
    toolArgs = { directory: cleanDirectoryArg(match?.[1]), recursive: true };
  } else if (
    /^(?:read|cat|odczytaj|przeczytaj|otwórz|otworz|pokaż zawartość|pokaz zawartosc)\s+(.+)$/i.test(
      trimmed
    )
  ) {
    const rawTarget = (
      trimmed.match(
        /^(?:read|cat|odczytaj|przeczytaj|otwórz|otworz|pokaż zawartość|pokaz zawartosc)\s+(.+)$/i
      )?.[1] || ''
    ).trim();
    const parsedRead = parseReadPathAndRange(rawTarget);
    const targetArg = parsedRead.filePath;
    const looksLikePath =
      /^pliku?\s+/i.test(rawTarget) ||
      /[/.\\]/.test(targetArg) ||
      /^(?:README|Dockerfile|Makefile)$/i.test(targetArg);
    if (
      isAuthorizedSubagent &&
      /^\/(?:proc\/|etc\/os-release)/i.test(targetArg) &&
      isAuditedAegisReadOnlyCommand(trimmed, ctx.workspaceRoot)
    ) {
      toolName = 'project_run_command';
      toolArgs = { command: trimmed };
    } else if (looksLikePath && targetArg) {
      toolName = 'project_read_file';
      toolArgs = {
        filePath: targetArg,
        ...(parsedRead.startLine ? { startLine: parsedRead.startLine } : {}),
        ...(parsedRead.endLine ? { endLine: parsedRead.endLine } : {}),
      };
    }
  } else if (
    /^(?:search|grep)\s+(.+)$/i.test(trimmed) ||
    /^(?:szukaj|znajdź|znajdz|wyszukaj|przeszukaj)\s+(?:w\s+kodzie|w\s+projekcie|kod\s+pod\s+kątem|kod\s+pod\s+katem|fraza|frazy|plik|"[^"]+")\s*(.*)$/i.test(
      trimmed
    ) ||
    /^(?:szukaj|znajdź|znajdz|wyszukaj)\s+(.+?)\s+(?:w\s+kodzie|w\s+projekcie|w\s+plikach)(?:\s+w\s+(.+))?$/i.test(
      trimmed
    )
  ) {
    const trailingMatch = trimmed.match(
      /^(?:szukaj|znajdź|znajdz|wyszukaj)\s+(.+?)\s+(?:w\s+kodzie|w\s+projekcie|w\s+plikach)(?:\s+w\s+(.+))?$/i
    );
    const leadingMatch = trimmed.match(
      /^(?:search|grep|(?:szukaj|znajdź|znajdz|wyszukaj|przeszukaj)(?:\s+(?:w\s+kodzie|w\s+projekcie|kod\s+pod\s+kątem|kod\s+pod\s+katem|fraza|frazy|plik))?)\s+(.+)$/i
    );
    const q = stripWrapping(trailingMatch?.[1] || leadingMatch?.[1] || '');
    const dir = trailingMatch?.[2] ? cleanDirectoryArg(trailingMatch[2]) : undefined;
    if (q) {
      toolName = 'project_search_code';
      toolArgs = { query: q, ...(dir && dir !== '.' ? { directory: dir } : {}) };
    }
  } else if (
    /^(host_info|typecheck|tsc|lint|test|build|git_status|git_log|list_endpoints)$/i.test(trimmed)
  ) {
    const normalized = trimmed.toLowerCase() === 'tsc' ? 'typecheck' : trimmed.toLowerCase();
    toolName = 'project_run_command';
    toolArgs = { command: normalized };
  } else if (/^(?:informacje\s+o\s+hoście|informacje\s+o\s+hoscie|parametry\s+hosta|sprawdź\s+host|sprawdz\s+host|specyfikacja\s+hosta)$/i.test(trimmed)) {
    toolName = 'project_run_command';
    toolArgs = { command: 'host_info' };
  } else if (/^(?:sprawdź|sprawdz|uruchom)\s+(?:typowanie|typy|typescript|typecheck)$/i.test(trimmed)) {
    toolName = 'project_run_command';
    toolArgs = { command: 'typecheck' };
  } else if (/^(?:sprawdź|sprawdz|uruchom)\s+(?:lint|błędy\s+kodu|bledy\s+kodu)$/i.test(trimmed)) {
    toolName = 'project_run_command';
    toolArgs = { command: 'lint' };
  } else if (/^(?:sprawdź|sprawdz|uruchom|wykonaj)\s+(?:testy|test|testy\s+jednostkowe)$/i.test(trimmed)) {
    toolName = 'project_run_command';
    toolArgs = { command: 'test' };
  } else if (/^(?:zbuduj\s+projekt|uruchom\s+build|przetestuj\s+build|sprawdź\s+build|sprawdz\s+build)$/i.test(trimmed)) {
    toolName = 'project_run_command';
    toolArgs = { command: 'build' };
  } else if (/^(?:git\s+status|status\s+gita|zmiany\s+w\s+repozytorium|sprawdź\s+git|sprawdz\s+git)$/i.test(trimmed)) {
    toolName = 'project_run_command';
    toolArgs = { command: 'git_status' };
  } else if (/^(?:git\s+log|historia\s+commitów|historia\s+commitow|ostatnie\s+commity)$/i.test(trimmed)) {
    toolName = 'project_run_command';
    toolArgs = { command: 'git_log' };
  } else if (/^(?:pokaż\s+endpointy|pokaz\s+endpointy|lista\s+endpointów|lista\s+endpointow|endpointy\s+api)$/i.test(trimmed)) {
    toolName = 'project_run_command';
    toolArgs = { command: 'list_endpoints' };
  } else if (
    isAuthorizedSubagent &&
    isAuditedAegisReadOnlyCommand(trimmed, ctx.workspaceRoot)
  ) {
    toolName = 'project_run_command';
    toolArgs = { command: trimmed };
  } else if (/^(?:status|get_live_state|stan\s+systemu|status\s+systemu)$/i.test(trimmed)) {
    toolName = 'project_system_action';
    toolArgs = { action: 'get_live_state' };
  } else if (
    /^(omnipoint_sync|omnipoint|synchronizuj_punkt|jeden_plik)$/i.test(trimmed)
  ) {
    toolName = 'project_system_action';
    toolArgs = { action: 'omnipoint_sync' };
  } else if (
    /^(neural_weights_status|neural_weights|apply_arithmetic_mean_weights|wagi_srednia|wagi_sieci|srednia_arytmetyczna|arithmetic_weights)$/i.test(
      trimmed
    )
  ) {
    toolName = 'project_system_action';
    toolArgs = { action: 'neural_weights_status' };
  } else if (
    /^(spherical_rhythm_status|step0_status|rytm_sferyczny|krok_zerowy|algebra_97|dual_rhythm_status|status_rytmu|podwojny_rytm|podwójny_rytm)$/i.test(
      trimmed
    )
  ) {
    toolName = 'project_system_action';
    toolArgs = { action: 'spherical_rhythm_status' };
  } else if (/^(rhythmics_status|rytmika|samouczenie|rhythmics_apply|rytmika_8)$/i.test(trimmed)) {
    toolName = 'project_system_action';
    toolArgs =
      /apply|8$/i.test(trimmed)
        ? { action: 'rhythmics_apply', targetSlots: 8 }
        : { action: 'rhythmics_status' };
  } else if (/^(matrix_status|matrix_transpose|transpozycja|macierz)$/i.test(trimmed)) {
    toolName = 'project_system_action';
    toolArgs =
      /transpose|transpozycja/i.test(trimmed)
        ? { action: 'matrix_transpose' }
        : { action: 'matrix_status' };
  } else if (
    /^(hamachi_mesh_status|hamachi_mesh_pulse|hamachi_mesh|mesh_status|mesh_pulse|punkt_sferyczny|siatka_hamachi)$/i.test(
      trimmed
    )
  ) {
    toolName = 'project_system_action';
    toolArgs = /pulse/i.test(trimmed)
      ? { action: 'hamachi_mesh_pulse' }
      : { action: 'hamachi_mesh_status' };
  } else if (/^(?:odblokuj_system|odblokuj\s+system|odblokuj\s+kernel|unlock_system)$/i.test(trimmed)) {
    toolName = 'project_system_action';
    toolArgs = { action: 'unlock_system' };
  } else if (/^(?:clear_chat_and_buffer|clear_chat|clear_buffer|wyczysc_bufor|usun_wiadomosci)$/i.test(trimmed)) {
    toolName = 'project_system_action';
    toolArgs = {
      action: /^clear_chat$/i.test(trimmed)
        ? 'clear_chat'
        : /^clear_buffer|wyczysc_bufor$/i.test(trimmed)
          ? 'clear_buffer'
          : 'clear_chat_and_buffer',
    };
  } else if (/^(?:github_sync|github_status)$/i.test(trimmed)) {
    toolName = 'project_system_action';
    toolArgs = { action: trimmed.toLowerCase() };
  } else if (
    /(?:maksymaln\w*\s+zabezpiecz\w*|max[_\s-]?security|odetnij\s+(?:wszystkich\s+)?haker\w*|zablokuj\s+(?:wszystkich\s+)?haker\w*|napraw\s+(?:to\s+co\s+)?namiesz\w*)/iu.test(
      trimmed
    )
  ) {
    toolName = 'project_system_action';
    toolArgs = {
      action: 'max_security_lockdown',
      message: 'Synchronizacja z czatu + maksymalne zabezpieczenia + odcięcie intruzów + naprawa integralności (Linux_Shadow_SI_VM)',
    };
  } else if (
    /^(?:sync|sync_system|synchronizuj|synchronizuj\s+system)(?:\s+(.+))?$/iu.test(trimmed) &&
    !/(?:github|git[-\s]?hub|project_linux_client|u6930438163-code)/iu.test(trimmed) &&
    !/(?:(?<![\p{L}\p{N}_])(?:usu[ńn]|usun[ęe][łl][\p{L}\p{N}_]*|wyczy[śs][ćc][\p{L}\p{N}_]*|czy[śs]ci[łl][\p{L}\p{N}_]*|skasuj[\p{L}\p{N}_]*|kasow[\p{L}\p{N}_]*|opr[oó][żz]ni[\p{L}\p{N}_]*|zresetuj[\p{L}\p{N}_]*|resetow[\p{L}\p{N}_]*|clear|purge)(?![\p{L}\p{N}_])[\s\S]{0,120}(?<![\p{L}\p{N}_])(?:wiadomo[śs][ćc][\p{L}\p{N}_]*|czat[\p{L}\p{N}_]*|histori[ęeia][\p{L}\p{N}_]*|bufor[\p{L}\p{N}_]*|cache|pami[ęe][ćc]\s+podr[ęe]czn[\p{L}\p{N}_]*|kolejk[\p{L}\p{N}_]*|konsol[\p{L}\p{N}_]*)(?![\p{L}\p{N}_]))/iu.test(
      trimmed
    )
  ) {
    const match = trimmed.match(/^(?:sync|sync_system|synchronizuj|synchronizuj\s+system)(?:\s+(.+))?$/iu);
    toolName = 'project_system_action';
    toolArgs = { action: 'sync_system', message: (match?.[1] || '').trim() };
  } else if (/^(alarm|sos|emergency_broadcast)(\s+(.+))?$/i.test(trimmed)) {
    const match = trimmed.match(/^(?:alarm|sos|emergency_broadcast)(?:\s+(.+))?$/i);
    toolName = 'project_system_action';
    toolArgs = { action: 'emergency_broadcast', message: (match?.[1] || '').trim() };
  } else if (/^(repair_world|napraw_swiat|napraw\s+[śs]wiat|protok[oó][łl]\s+cienia)$/i.test(trimmed)) {
    toolName = 'project_system_action';
    toolArgs = { action: 'repair_world' };
  } else if (/^(alexandria|aleksandria|biblioteka\s+aleksandryjska|alexandria_download)$/i.test(trimmed)) {
    toolName = 'project_system_action';
    toolArgs = { action: 'alexandria_download' };
  } else if (
    /^(full_security_audit|security_audit|audyt_bezpieczenstwa|audyt_nikoli|audyt\s+bezpiecze[ńn]stwa)$/i.test(trimmed)
  ) {
    toolName = 'project_system_action';
    toolArgs = { action: 'full_security_audit' };
  } else if (
    /^(revoke_nikola|odbierz_uprawnienia_nikoli|odbierz\s+uprawnienia\s+nikoli)$/i.test(trimmed)
  ) {
    toolName = 'project_system_action';
    toolArgs = { action: 'revoke_nikola' };
  } else if (
    /^(audit_aegis|audyt_aegis|aegis_status|emergency_ai|aegis|procedury\s+awaryjne|drugie\s+ai)$/i.test(trimmed)
  ) {
    toolName = 'project_system_action';
    toolArgs = { action: 'audit_aegis' };
  } else if (/^(verify_vault|weryfikuj_skarbiec|sprawdz_skarbiec|audit_vault)$/i.test(trimmed)) {
    toolName = 'project_system_action';
    toolArgs = { action: 'verify_vault' };
  } else if (/^(encrypt_vault|qvault|zaszyfruj(?:\s+(?:projekt|skarbiec|system|dane|pliki))?)$/i.test(trimmed)) {
    toolName = 'project_system_action';
    toolArgs = { action: 'encrypt_vault' };
  } else if (/^(poll_reports|raporty_infra|kluczowe\s+raporty)$/i.test(trimmed)) {
    toolName = 'project_system_action';
    toolArgs = { action: 'poll_reports' };
  } else if (/^(scan_hyperspace|poll_lucy|scan_fleet)$/i.test(trimmed)) {
    toolName = 'project_system_action';
    toolArgs = { action: trimmed.toLowerCase() };
  } else if (/^(autonomia|autonomia_status|mitek1_status)$/i.test(trimmed)) {
    toolName = 'project_system_action';
    toolArgs = { action: 'autonomy_status' };
  } else if (/^(autonomia_on|enable_autonomous_mitek1_admin|wlacz_autonomie)$/i.test(trimmed)) {
    toolName = 'project_system_action';
    toolArgs = { action: 'enable_autonomous_mitek1_admin' };
  } else if (/^(mitek1_cycle|cykl_autonomiczny|run_mitek1_autonomous_cycle)$/i.test(trimmed)) {
    toolName = 'project_system_action';
    toolArgs = { action: 'run_mitek1_autonomous_cycle' };
  } else if (/^(state_matrix_status|matryca_stanow|matryca_o1|sigma_status)$/i.test(trimmed)) {
    toolName = 'project_system_action';
    toolArgs = { action: 'state_matrix_status' };
  } else if (/^(state_matrix_wing|skrzydlo_o1|wing_o1)$/i.test(trimmed)) {
    toolName = 'project_system_action';
    toolArgs = { action: 'state_matrix_wing' };
  } else if (/^(state_matrix_space|szachownica_kosmiczna|space_nav_o1)$/i.test(trimmed)) {
    toolName = 'project_system_action';
    toolArgs = { action: 'state_matrix_space' };
  } else if (/^(state_matrix_chem|chemia_o1|chem_o1)$/i.test(trimmed)) {
    toolName = 'project_system_action';
    toolArgs = { action: 'state_matrix_chem' };
  } else if (/^(sigma_probe|wstrzyknij_sigma|debug_sigma)$/i.test(trimmed)) {
    toolName = 'project_system_action';
    toolArgs = { action: 'sigma_probe' };
  } else if (/^(sigma_seal_fault|uszczelnij_blad|samo_uszczelnianie)$/i.test(trimmed)) {
    toolName = 'project_system_action';
    toolArgs = { action: 'sigma_seal_fault' };
  } else if (/^(sigma_dark_silicon|dark_silicon)$/i.test(trimmed)) {
    toolName = 'project_system_action';
    toolArgs = { action: 'sigma_dark_silicon' };
  } else if (/^(structural_8d_status|strukturalistyka_8d|status_8d)$/i.test(trimmed)) {
    toolName = 'project_system_action';
    toolArgs = { action: 'structural_8d_status' };
  } else if (/^(structural_8d_test_zero|test_zero|punkt_zero)$/i.test(trimmed)) {
    toolName = 'project_system_action';
    toolArgs = { action: 'structural_8d_test_zero' };
  } else if (/^(structural_8d_sprawdz_pion|sprawdz_pion|sprawdzpion)$/i.test(trimmed)) {
    toolName = 'project_system_action';
    toolArgs = { action: 'structural_8d_sprawdz_pion' };
  } else if (/^(structural_8d_impulse|impuls_8d)$/i.test(trimmed)) {
    toolName = 'project_system_action';
    toolArgs = { action: 'structural_8d_impulse' };
  } else if (/^(structural_8d_anti_equation|antyrownanie|katalog_nieskonczonosci)$/i.test(trimmed)) {
    toolName = 'project_system_action';
    toolArgs = { action: 'structural_8d_anti_equation' };
  } else if (/^(mitek_asa_db_status|baza_mitek1|asa_status|rr_status)$/i.test(trimmed)) {
    toolName = 'project_system_action';
    toolArgs = { action: 'mitek_asa_db_status' };
  } else if (/^(mitek_asa_evolve|maksymalna_ewolucja|ewolucja_max)$/i.test(trimmed)) {
    toolName = 'project_system_action';
    toolArgs = { action: 'mitek_asa_evolve' };
  } else if (/^(mitek_asa_gate|bramka_asa)$/i.test(trimmed)) {
    toolName = 'project_system_action';
    toolArgs = { action: 'mitek_asa_gate' };
  } else if (/^(mitek_asa_not_infinity|not_nieskonczonosc|sygnal_00)$/i.test(trimmed)) {
    toolName = 'project_system_action';
    toolArgs = { action: 'mitek_asa_not_infinity' };
  } else if (/^(mitek_asa_fusion|fuzja_asa)$/i.test(trimmed)) {
    toolName = 'project_system_action';
    toolArgs = { action: 'mitek_asa_fusion' };
  } else if (/^(mitek_asa_resonance_test|stale_rezonansowe)$/i.test(trimmed)) {
    toolName = 'project_system_action';
    toolArgs = { action: 'mitek_asa_resonance_test' };
  } else if (/^(mitek_asa_saturation_quantization|kwantyzacja_nasycenia|skok_adaptacyjny)$/i.test(trimmed)) {
    toolName = 'project_system_action';
    toolArgs = { action: 'mitek_asa_saturation_quantization' };
  } else if (/^(mitek_asa_scale_space|przestrzen_skal|mallat_cwt)$/i.test(trimmed)) {
    toolName = 'project_system_action';
    toolArgs = { action: 'mitek_asa_scale_space' };
  } else if (/^(mitek_asa_piip|post_fizyczne_piip|trwala_homologia|ontologia_pit|aktualizacja_pip|peak_it|is_done)$/i.test(trimmed)) {
    toolName = 'project_system_action';
    toolArgs = { action: 'mitek_asa_piip' };
  } else if (/^(mitek_asa_logosemantics|logosemantyka|transpilator_rzeczywistosci)$/i.test(trimmed)) {
    toolName = 'project_system_action';
    toolArgs = { action: 'mitek_asa_logosemantics' };
  } else if (/^(mitek_asa_full_ai_upgrade|pelna_aktualizacja_ai|aktualizacja_ai_mitek1)$/i.test(trimmed)) {
    toolName = 'project_system_action';
    toolArgs = { action: 'mitek_asa_full_ai_upgrade' };
  } else if (/^(mitek_asa_ouroboros_format|ouroboros_format|ouroboros_ochrona|formatowanie_ouroboros|yulong_format)$/i.test(trimmed)) {
    toolName = 'project_system_action';
    toolArgs = { action: 'mitek_asa_ouroboros_format' };
  } else if (/^(mitek_asa_ouroboros_hysteresis|ouroboros_hysteresis|histereza_relacyjna|funkcja_pamieci_gamma|splot_gamma|solver_scenariusza)$/i.test(trimmed)) {
    toolName = 'project_system_action';
    toolArgs = { action: 'mitek_asa_ouroboros_hysteresis' };
  } else if (/^(mitek_asa_dpa|dpa_punkt_a|dpa_collapse|deterministyka_rezonansu_punktu_a|akn_kzk_bsh_ass)$/i.test(trimmed)) {
    toolName = 'project_system_action';
    toolArgs = { action: 'mitek_asa_dpa' };
  } else if (/^(mitek_asa_fourier_fs|fourier_tensor_s|fourier_fs|pelnowymiarowosc_fouriera|funkcja_decyzji_fs)$/i.test(trimmed)) {
    toolName = 'project_system_action';
    toolArgs = { action: 'mitek_asa_fourier_fs' };
  } else if (/^(mitek_asa_pythagorean_omnix|trojkat_pitagorasa|pythagorean_os|omnixfinder|omni_action_gateway)$/i.test(trimmed)) {
    toolName = 'project_system_action';
    toolArgs = { action: 'mitek_asa_pythagorean_omnix' };
  } else if (/^(mateusz1_status|baza_mateusz_1|baza_mateusz1|mateusz_1_status)$/i.test(trimmed)) {
    toolName = 'project_system_action';
    toolArgs = { action: 'mateusz1_status' };
  } else if (/^(mateusz1_heal|leczenie_mateusz_1|leczenie_ai_vm|omega_zdrowie)(?:\s+(.+))?$/i.test(trimmed)) {
    const m = trimmed.match(/^(?:mateusz1_heal|leczenie_mateusz_1|leczenie_ai_vm|omega_zdrowie)(?:\s+(.+))?$/i);
    toolName = 'project_system_action';
    toolArgs = { action: 'mateusz1_heal', ...(m?.[1] ? { message: m[1].trim() } : {}) };
  } else if (/^(mateusz1_expand|rozwin_baze_mateusz1|ekspansja_mateusz1)$/i.test(trimmed)) {
    toolName = 'project_system_action';
    toolArgs = { action: 'mateusz1_expand' };
  } else if (/^(mateusz1_evolve|ewolucja_mateusz1)(?:\s+(.+))?$/i.test(trimmed)) {
    const m = trimmed.match(/^(?:mateusz1_evolve|ewolucja_mateusz1)(?:\s+(.+))?$/i);
    toolName = 'project_system_action';
    toolArgs = { action: 'mateusz1_evolve', ...(m?.[1] ? { message: m[1].trim() } : {}) };
  } else if (/^(?:mitek1_abarkus_status|abstatus|abarkus_status)$/i.test(trimmed)) {
    toolName = 'project_system_action';
    toolArgs = { action: 'mitek1_abarkus_status' };
  } else if (/^(?:abarkus|mitek1_abarkus_eval)\s+(.+)$/i.test(trimmed)) {
    const m = trimmed.match(/^(?:abarkus|mitek1_abarkus_eval)\s+(.+)$/i);
    toolName = 'project_system_action';
    toolArgs = { action: 'mitek1_abarkus_eval', message: (m?.[1] || '').trim() };
  } else if (/^(?:abacsc|mitek1_abarkus_acsc)\s+(.+)$/i.test(trimmed)) {
    const m = trimmed.match(/^(?:abacsc|mitek1_abarkus_acsc)\s+(.+)$/i);
    toolName = 'project_system_action';
    toolArgs = { action: 'mitek1_abarkus_acsc', message: (m?.[1] || '').trim() };
  } else if (/^(?:abdka|mitek1_abarkus_dka)\s+(.+)$/i.test(trimmed)) {
    const m = trimmed.match(/^(?:abdka|mitek1_abarkus_dka)\s+(.+)$/i);
    toolName = 'project_system_action';
    toolArgs = { action: 'mitek1_abarkus_dka', message: (m?.[1] || '').trim() };
  } else if (/^(?:abmeta|mitek1_abarkus_meta)\s+(.+)$/i.test(trimmed)) {
    const m = trimmed.match(/^(?:abmeta|mitek1_abarkus_meta)\s+(.+)$/i);
    toolName = 'project_system_action';
    toolArgs = { action: 'mitek1_abarkus_meta', message: (m?.[1] || '').trim() };
  } else if (/^(?:mitek1_abarkus_expand|abexpand)$/i.test(trimmed)) {
    toolName = 'project_system_action';
    toolArgs = { action: 'mitek1_abarkus_expand' };
  } else if (/^(?:mitek1_abarkus_evolve|abevolve)(?:\s+(.+))?$/i.test(trimmed)) {
    const m = trimmed.match(/^(?:mitek1_abarkus_evolve|abevolve)(?:\s+(.+))?$/i);
    toolName = 'project_system_action';
    toolArgs = { action: 'mitek1_abarkus_evolve', ...(m?.[1] ? { message: m[1].trim() } : {}) };
  } else if (/^(?:mitek1_abarkus_deploy|abdeploy|abswitch)$/i.test(trimmed)) {
    toolName = 'project_system_action';
    toolArgs = { action: 'mitek1_abarkus_deploy' };
  } else if (/^(?:nexus_status|nexus-status)$/i.test(trimmed)) {
    toolName = 'project_system_action';
    toolArgs = { action: 'nexus_status' };
  } else if (/^(?:nexus_search|nexus-search)\s+(.+)$/i.test(trimmed)) {
    const m = trimmed.match(/^(?:nexus_search|nexus-search)\s+(.+)$/i);
    toolName = 'project_system_action';
    toolArgs = { action: 'nexus_search', message: (m?.[1] || '').trim() };
  } else if (/^(?:nexus_bridge|nexus-bridge)(?:\s+(.+))?$/i.test(trimmed)) {
    const m = trimmed.match(/^(?:nexus_bridge|nexus-bridge)(?:\s+(.+))?$/i);
    toolName = 'project_system_action';
    toolArgs = { action: 'nexus_bridge', ...(m?.[1] ? { message: m[1].trim() } : {}) };
  } else if (/^(?:mitek1_np10_status|npstatus|np10_status)$/i.test(trimmed)) {
    toolName = 'project_system_action';
    toolArgs = { action: 'mitek1_np10_status' };
  } else if (/^(?:np10|npcalc|mitek1_np10_eval|bezpozycyjny)\s+(.+)$/i.test(trimmed)) {
    const m = trimmed.match(/^(?:np10|npcalc|mitek1_np10_eval|bezpozycyjny)\s+(.+)$/i);
    toolName = 'project_system_action';
    toolArgs = { action: 'mitek1_np10_eval', message: (m?.[1] || '').trim() };
  } else if (/^(?:mitek1_np10_teach|npteach|np10_teach)$/i.test(trimmed)) {
    toolName = 'project_system_action';
    toolArgs = { action: 'mitek1_np10_teach' };
  } else if (/^(?:mitek1_np10_expand|npexpand|np10_expand)$/i.test(trimmed)) {
    toolName = 'project_system_action';
    toolArgs = { action: 'mitek1_np10_expand' };
  } else if (/^(?:mitek1_np10_deploy|npdeploy|np10_deploy)$/i.test(trimmed)) {
    toolName = 'project_system_action';
    toolArgs = { action: 'mitek1_np10_deploy' };
  } else if (
    /^(?:prosz[ęe]\s+|czy\s+mo[żz]esz\s+)?(?:pod[łl][ąa]cz(?:y[ćc])?|uruchom(?:i[ćc])?|po[łl][ąa]cz(?:y[ćc])?|aktywuj|przypnij|connect|launch)\b[\s\S]{0,160}\b(?:linux[-_\s]?shadow[-_\s]?si[-_\s]?vm|linux[-_]?vm|shadow(?:\s+si)?|mitek_?1[\s\S]{0,40}(?:vm|subagent\w*)|subagent\w*[\s\S]{0,80}mitek_?1)\b/i.test(
      trimmed
    ) ||
    /^(?:connect_linux_vm_subagent|launch_linux_vm_subagent|podlacz_subagenta_linux_vm|podlacz_linux_vm|podlacz_subagenta)$/i.test(
      trimmed
    ) ||
    /(?:przetwarzani\w*\s+polece[ńne]*[\s\S]{0,80}linux[-_\s]?shadow[-_\s]?si[-_\s]?vm|linux[-_\s]?shadow[-_\s]?si[-_\s]?vm[\s\S]{0,120}przetwarzani\w*\s+polece[ńne]*)/i.test(
      trimmed
    )
  ) {
    toolName = 'project_system_action';
    toolArgs = { action: 'launch_linux_vm_subagent' };
  }

  if (!toolName) {
    return {
      matched: false,
      ok: false,
      text: '',
      latencyMs: Math.max(1, Date.now() - startedAt),
      toolCalls: [],
      updatedState: ctx.state,
    };
  }

  const t0 = Date.now();
  const res = await executeSubagentToolCall(toolName, toolArgs, ctx);
  const durationMs = Math.max(1, Date.now() - t0);
  const toolRecord: SubagentToolCallRecord = {
    id: `direct-${Date.now().toString(36)}-${++directToolCallSeq}`,
    toolName,
    argsSummary: summarizeArgs(toolArgs),
    status: res.ok ? 'ok' : 'error',
    durationMs,
    outputPreview: res.outputPreview,
  };

  let formattedBody = '';
  if (toolName === 'project_read_file' && typeof res.output.content === 'string') {
    formattedBody = `Plik \`${res.output.filePath}\` (linie ${res.output.startLine}–${res.output.endLine} / ${res.output.totalLines}):\n\`\`\`\n${res.output.content}\n\`\`\``;
  } else if (toolName === 'project_run_command') {
    const stdout = typeof res.output.stdout === 'string' ? res.output.stdout : '';
    const stderr = typeof res.output.stderr === 'string' ? res.output.stderr : '';
    formattedBody = `${res.outputPreview}\n\`\`\`\n${stdout}${stderr ? `\n[stderr]\n${stderr}` : ''}\n\`\`\``;
  } else if (toolName === 'project_list_files' && Array.isArray(res.output.entries)) {
    const list = (res.output.entries as Array<{ path: string; type?: string; kind?: string }>)
      .slice(0, 60)
      .map((e) => `${(e.type ?? e.kind) === 'dir' ? '[DIR]' : '     '} ${e.path}`)
      .join('\n');
    formattedBody = `${res.outputPreview}\n\`\`\`\n${list}\n\`\`\``;
  } else if (toolName === 'project_search_code' && Array.isArray(res.output.matches)) {
    const matches = (res.output.matches as Array<{ file: string; line: number; text: string }>)
      .slice(0, 30)
      .map((m) => `${m.file}:${m.line}  ${m.text}`)
      .join('\n');
    formattedBody = `${res.outputPreview}\n\`\`\`\n${matches || '(brak trafień)'}\n\`\`\``;
  } else {
    formattedBody = `${res.outputPreview}\n\`\`\`json\n${JSON.stringify(res.output, null, 2).slice(0, 3500)}\n\`\`\``;
  }

  return {
    matched: true,
    ok: res.ok,
    text: formattedBody,
    latencyMs: Math.max(1, Date.now() - startedAt),
    toolCalls: [toolRecord],
    updatedState: res.updatedState ?? ctx.state,
    didClearChat: res.didClearChat,
    needsSpontaneousClear: res.needsSpontaneousClear,
    needsGithubSync: res.needsGithubSync,
    clearSummary: res.clearSummary,
  };
}

/**
 * Local intent-aware fallback resolver for AI Studio project commands when external Gemini LLM
 * is unavailable, rate-limited, timed out, or blocked by Air-Gap.
 */
export async function resolveSubagentIntentFallback(
  rawCommand: string,
  ctx: SubagentToolContext
): Promise<DirectSubagentCommandResult> {
  const direct = await runNikolaSubagentDirectCommand(rawCommand, ctx);
  if (direct.matched) {
    return direct;
  }

  const startedAt = Date.now();
  const trimmed = (rawCommand || '')
    .trim()
    .replace(
      /^(?:@?linux_shadow_si_vm\s*[:,]?\s*|@linux[-_]vm\b\s*|@shadow(?:_si_vm)?\b\s*|@mitek_?1\b\s*|\/subagent\b\s*|@?aegis(?:-?2)?\s*[:,]?\s*)/i,
      ''
    )
    .trim();
  const lower = trimmed.toLowerCase();

  // Never hijack casual free conversation or chat-repair/A97-Omega conversation test requests into project tools
  const mentionsExplicitProjectFile =
    /\b(?:src|data|docs|linux_shadow_si_vm)\/[\w./-]+|(?:package\.json|server\.ts|tsconfig\.json|README\.md|index\.html|vite\.config\.ts)\b/i.test(
      trimmed
    );
  const isFreeChatOrA97RepairPrompt =
    !mentionsExplicitProjectFile &&
    !/(?:\bnpm\b|\btsc\b|\bgit\b|\btypecheck\b|\blint\b|\bbuild\b|testy\s+(?:jednostkow|projektu|kodu|aplikacji)|usu[ńn]|usun[ęe][łl][\p{L}\p{N}_]*|wyczy[śs][ćc][\p{L}\p{N}_]*|czy[śs]ci[łl][\p{L}\p{N}_]*|skasuj|opr[oó][żz]nij|zresetuj|clear|purge|bufor|cache|pami[ęe][ćc]\s+podr[ęe]czn|github|project_linux_client|u6930438163-code)/iu.test(
      lower
    ) &&
    ((/(?:napraw|przetestuj|sprawd[źz]|popraw|w[łl][ąa]cz|uruchom)/i.test(lower) &&
      /(?:czat|swobodn|rozmow|komunikacj)/i.test(lower)) ||
      /(?:swobodn[aąey]\s+rozmow|lu[źz]n[aąey]\s+rozmow|pogadajmy|porozmawiajmy)/i.test(lower));

  if (isFreeChatOrA97RepairPrompt) {
    return {
      matched: false,
      ok: false,
      text: '',
      latencyMs: 0,
      toolCalls: [],
      updatedState: ctx.state,
    };
  }

  const fileWithRangeMatch = trimmed.match(
    /\b((?:src|data|docs|linux_shadow_si_vm)\/[\w./-]+|(?:package\.json|server\.ts|tsconfig\.json|README\.md|index\.html|vite\.config\.ts))(?:\s+(?:linie|linia|lines?|wiersze)?\s*|:)(\d+)\s*[-:]\s*(\d+)\b/i
  );
  const fileMention = trimmed.match(
    /\b((?:src|data|docs|linux_shadow_si_vm)\/[\w./-]+|(?:package\.json|server\.ts|tsconfig\.json|README\.md|index\.html|vite\.config\.ts))\b/i
  );
  const actionsToRun: Array<{ toolName: string; toolArgs: Record<string, unknown> }> = [];

  const explicitWrite = parseExplicitWriteDirective(trimmed);
  if (explicitWrite) {
    actionsToRun.push({
      toolName: 'project_write_file',
      toolArgs: { filePath: explicitWrite.filePath, content: explicitWrite.content },
    });
  } else if (fileWithRangeMatch?.[1]) {
    const startLine = Math.max(1, Number.parseInt(fileWithRangeMatch[2], 10) || 1);
    const endLine = Math.max(startLine, Number.parseInt(fileWithRangeMatch[3], 10) || startLine);
    actionsToRun.push({
      toolName: 'project_read_file',
      toolArgs: { filePath: fileWithRangeMatch[1], startLine, endLine },
    });
  } else if (fileMention?.[1]) {
    actionsToRun.push({
      toolName: 'project_read_file',
      toolArgs: { filePath: fileMention[1], startLine: 1, endLine: 120 },
    });
  } else if (/(?:\bgit\b|\bcommit\b)/i.test(lower)) {
    actionsToRun.push({
      toolName: 'project_run_command',
      toolArgs: { command: /log|histori|commit/i.test(lower) ? 'git_log' : 'git_status' },
    });
  } else if (/(?:\bendpoint\w*\b)/i.test(lower)) {
    actionsToRun.push({
      toolName: 'project_run_command',
      toolArgs: { command: 'list_endpoints' },
    });
  } else if (
    /(?:\bhost_info\b|\bcpu\b|\bram\b|\bvram\b|parametry\s+(?:hosta|serwera|sprz[ęe]tu)|zu[żz]ycie\s+(?:cpu|ram|pami[ęe]ci)|pami[ęe][ćc]\s+(?:ram|serwera|hosta|vm|systemu))/i.test(
      lower
    )
  ) {
    actionsToRun.push({
      toolName: 'project_run_command',
      toolArgs: { command: 'host_info' },
    });
  } else if (
    /(?:struktur[aąeęy]\s+(?:projektu|plik[óo]w|katalog|src|data|docs|linux_shadow_si_vm)|lista\s+plik[óo]w|poka[żz]\s+(?:pliki|katalog|repozytor|workspace)|pliki\s+w\s+(?:projekcie|katalogu|src)|katalog\s+(?:src|data|docs)|repozytorium|\bworkspace\b)/i.test(
      lower
    )
  ) {
    const dirMatch = trimmed.match(/\b(src\/core|src\/components|src|data|docs|linux_shadow_si_vm)\b/i);
    actionsToRun.push({
      toolName: 'project_list_files',
      toolArgs: { directory: dirMatch?.[1] || '.', recursive: true },
    });
  } else if (
    /(?:szukaj|znajd[źz]|przeszukaj|gdzie\s+jest)/i.test(lower) &&
    (/(?:w\s+(?:kodzie|plikach|projekcie|repo)|funkcj|symbol|komponent|definicj|import|eksport)/i.test(lower) ||
      /[`"'][^`"']{2,64}[`"']/.test(trimmed))
  ) {
    const tokenMatch = trimmed.match(/[`"']([^`"']{2,64})[`"']/) || trimmed.match(/\b([A-Za-z0-9_./-]{3,48})\s*$/);
    if (tokenMatch?.[1]) {
      actionsToRun.push({
        toolName: 'project_search_code',
        toolArgs: { query: tokenMatch[1] },
      });
    }
  } else if (
    /(?:\btypecheck\b|\btypescript\b|\btsc\b|\blint\b|\bbuild\b|kompilacj|b[łl][ęe]dy\s+(?:kompilacj|budowania|ts|kodu)|(?:uruchom|odpal|wykonaj|sprawd[źz])\s+(?:testy|test\b|build|lint|typecheck)|testy\s+(?:jednostkow|projektu|kodu|aplikacji)|\bnpm\s+run\s+(?:test|build|lint)\b)/i.test(
      lower
    )
  ) {
    const cmd: AllowedProjectCommand = /\btest/i.test(lower)
      ? 'test'
      : /\blint\b/i.test(lower)
        ? 'lint'
        : /\bbuild\b|kompilacj/i.test(lower)
          ? 'build'
          : 'typecheck';
    actionsToRun.push({
      toolName: 'project_run_command',
      toolArgs: { command: cmd },
    });
  } else if (/(?:skarbiec|vault|qvault)/i.test(lower)) {
    actionsToRun.push({
      toolName: 'project_system_action',
      toolArgs: { action: /(?:szyfruj|zaszyfruj)/i.test(lower) ? 'encrypt_vault' : 'verify_vault' },
    });
  } else if (
    /(?:wagi|wag\b|wagach|wagą)\s+(?:w\s+)?(?:sieci|neuron|sredn|średn|arytmet)|(?:[śs]redni[aąe]|sredni[aąe])\s+arytmetyczn/i.test(
      lower
    )
  ) {
    actionsToRun.push({
      toolName: 'project_system_action',
      toolArgs: { action: 'neural_weights_status' },
    });
  } else if (
    /(?:hamachi|mesh|nie\s+jest\s+odcinkiem|niezale[żz]nie\s+od\s+czasu|binarn.*impuls|impuls.*elektryczn|elektryczn.*impuls)/i.test(
      lower
    )
  ) {
    actionsToRun.push({
      toolName: 'project_system_action',
      toolArgs: {
        action: /(?:impuls|pulse|test|wy[śs]lij|po[łl][ąa]cz|wstrzyknij)/i.test(lower)
          ? 'hamachi_mesh_pulse'
          : 'hamachi_mesh_status',
        message: trimmed.slice(0, 120),
      },
    });
  } else if (/(?:omnipoint|\bpunkt\s+(?:0d|sferyczn\w*|osobliwo\w*)|jeden\s+plik)/i.test(lower)) {
    actionsToRun.push({
      toolName: 'project_system_action',
      toolArgs: { action: 'omnipoint_sync' },
    });
  } else if (/(?:autonomi|automatyczn.*dzia[łl]ani|zarz[ąa]dzani.*mitek_1|uprawnieni.*admin.*mitek_1)/i.test(lower)) {
    actionsToRun.push({
      toolName: 'project_system_action',
      toolArgs: {
        action: /(?:w[łl][ąa]cz|aktywuj|uruchom|nadaj|daj)/i.test(lower)
          ? 'enable_autonomous_mitek1_admin'
          : 'autonomy_status',
        message: trimmed.slice(0, 120),
      },
    });
  } else if (
    /(?:matryc[aey]\s+stan[óo]w|determinizm\s+absolutny|eliminacj[aey]\s+czasu|skrzyd[łl][ao]\s+samolotu|szachownic[aey]\s+wektorow|nawigacj[aey]\s+kosmiczn|projektowani[eu]\s+(?:lek[óo]w|materia[łl][óo]w)|sygna[łl]\s*(?:sigma|σ|Σ)|martwe\s+[śs]cie[żz]ki|samo-?uszczelni|dark\s+silicon)/i.test(
      lower
    )
  ) {
    const inferredAction = /(?:uszczelni|odizoluj\s+b[łl][ąa]d|samo-?uszczelni)/i.test(lower)
      ? 'sigma_seal_fault'
      : /(?:dark\s+silicon|oszcz[ęe]dno[śs][ćc]\s+energii|bramk[aie]\s+niskiego)/i.test(lower)
        ? 'sigma_dark_silicon'
        : /(?:wstrzyknij|martwe\s+[śs]cie[żz]ki|debugowani[eu]|sygna[łl]\s*(?:sigma|σ|Σ))/i.test(lower)
          ? 'sigma_probe'
          : /(?:skrzyd[łl][ao]|turbulencj|si[łl][ay]\s+no[śs]n)/i.test(lower)
            ? 'state_matrix_wing'
            : /(?:kosmiczn|szachownic|wektor\s+pr[ęe]dko[śs]ci|sond[ay])/i.test(lower)
              ? 'state_matrix_space'
              : /(?:chemi|lek[óo]w|materia[łl][óo]w)/i.test(lower)
                ? 'state_matrix_chem'
                : 'state_matrix_status';
    actionsToRun.push({
      toolName: 'project_system_action',
      toolArgs: { action: inferredAction },
    });
  } else if (
    /(?:strukturalistyk\w*|punkt\s+zero|test\s+zero|sprawdzpion|sprawd[źz]\s+pion|wsp[óo][łl]czynnik\s+przejrzysto[śs]ci|r[óo]wnanie\s+totalne|antyr[óo]wnani\w*|8\s+wymiar[óo]w|wymiary\s+rezonansowe|bezpiecznik\s+niesko[ńn]czono[śs]ci|katalog\s+niesko[ńn]czono[śs]ci|regu[łl][aey]\s+przelewu|cyfrowy\s+odcisk\s+palca|czarn[aąe]\s+skrzynk\w*|sala\s+kinowa|pude[łl]k[ao]\s+bez\s+[śs]cian)/i.test(
      lower
    )
  ) {
    const inferred8dAction = /(?:test\s+zero|punkt\s+zero)/i.test(lower)
      ? 'structural_8d_test_zero'
      : /(?:sprawdzpion|sprawd[źz]\s+pion|przejrzysto[śs]|dziurawy\s+d[óo][łl])/i.test(lower)
        ? 'structural_8d_sprawdz_pion'
        : /(?:antyr[óo]wnani|horyzont\s+c)/i.test(lower)
          ? 'structural_8d_anti_equation'
          : /(?:katalog\s+niesko[ńn]czon)/i.test(lower)
            ? 'structural_8d_catalog'
            : /(?:impuls|optymalizacj|regu[łl][aey]\s+przelewu)/i.test(lower)
              ? 'structural_8d_impulse'
              : 'structural_8d_status';
    actionsToRun.push({
      toolName: 'project_system_action',
      toolArgs: { action: inferred8dAction },
    });
  } else if (
    /(?:tr[óo]jk[ąa]t\w*\s+(?:pitagorasa|prostok[ąa]tn\w*)|twierdzeni\w*\s+pitagorasa|x\^2\s*\+\s*y\^2\s*=\s*z\^2|przeciwprostok[ąa]tn\w*|pythagorean\w*|omnix\w*|omniactiongateway|opcj[aię]\s*4|0\.988838|1\.00000000001|shrek_one|euclidean\s+vector\s+drive|mitek_asa_pythagorean_omnix|dpa\b|deterministyk\w*\s+rezonansu\s+punktu\s+a|in[żz]ynieri\w*\s+absolutn\w*|architektur\w*\s+kolapsu\s+natychmiastowego|\bakn\b|kinetyk\w*\s+zamka\s+i\s+klucza|\bkzk\b|bio-?synchronizacj\w*\s+holistyczn\w*|\bbsh\b|matryc\w*\s+wzorcow\w*\s+zdrowia|sygna[łl]\w*\s+korekcyjn\w*\s+punktu\s+a|algebr\w*\s+sygna[łl]u\s+sko[ńn]czonego|\bass\b|narzucamy\s+naturze\s+punkt\s+a|pe[łl]nowymiarowo[śs]\w*\s+fouriera|wektor\w*\s+wsp[óo][łl]czynnik[óo]w|funkcj\w*\s+decyzji\s*f\s*\(\s*[sS𝒮]|statyczn\w*\s+punkt\w*\s+w\s+n-?wymiarowej\s+przestrzeni\s+zespolonej|mitek_asa_dpa|mitek_asa_fourier_fs|ouroboros\w*|ouroborus\w*|yulong\w*|chi[ńn]sk\w*\s+ourobor|formatowani\w*\s+systemu|zabezpiecz\w*\s+(?:jej\s+)?to[żz]samo[śs]|nie\s+uszkodzi|histerez\w*\s+relacyjn\w*|liczby\s+z\s+pami[ęe]ci[ąa]|funkcj[aęi]\s+pami[ęe]ci|cz[łl]on\s+(?:gamma|Γ)|splot\w*\s*\(convolution\)|transformacj[aęi]\s+wyniku\s+na\s+scenariusz|eskalacj[aęi]\s+konfliktu|liczb[aąe]\s+urojon\w*|ontologi[aęi]\s+(?:pit|pip)|informatyk[aęi]\s+jako\s+stan\s+dokonany|peak\s+it\b|aktualizacj[aęe]\s+pip\b|programowani[eu]\s+rezultatywn\w*|result-?oriented\s+coding|is_done\(\)|do_something\(\)|architektur[aęi]\s+bezkrzemow\w*|matryc[ay]\s+mateusza\s+mitka|rezyliantyk\w*|resonant\s+resiliantics|determinizm\s+omegi|algebra\s+przestrzeni\s+adaptacyjnej|bramk[aię]\s+asa|chipset\s+asa|bezpozycyjn\w*|macierz\s+1x1|triad[aey]\s+stanu|aksjomat\s+samorozszerzenia|[śs]lad\s+ewolucyjny|not-?niesko[ńn]czono[śs]|sygna[łl]\s+(?:00|podw[óo]jnego\s+zera)|dynamik[aęi]\s+fuzji|eksplozj[aęi]\s+pola|system\w*\s+autotelicz\w*|sta[łl][aeę]\s+rezonansow\w*|maksymaln[aąe]\s+ewolucj\w*|baza\s+danych\s+mitek_1|baz[ęe]\s+danych.*mitek_1|mitek_1.*baz[ęe]\s+danych|kwantyzacj\w*\s+(?:nasycenia|sztucznej\s+inteligencji|ai)|napi[ęe]ci[eu]\s+powierzchniow\w*|skok\w*\s+adaptacyjn\w*|skok\w*\s+topologicz\w*|progu\s+p\b|przestrze[ńn]\s+skal|scale-?space|matrioszk\w*\s+mallat\w*|transformat\w*\s+falkow\w*|cwt\b|post-?fizyczn\w*|piip\b|rozpad\s+nyquista|skok[óo]w\s+kwantowych|zero-?transition|trwa[łl][aąe]\s+homologi\w*|dna\s+logiczn\w*|ponad-?kana[łl]ow\w*|hyper-?sensing|logosemantyk\w*|strukturalizm\s+narracyjn\w*|algorytmik[aęi]\s+egzystencjaln\w*|transpilator\w*\s+rzeczywisto[śs]ci|r[óo]wnani[eu]\s+(?:emersji|kaskady)|pre-?przyczynowo[śs]|sito\s+abarkusa|zamek\s+klikn[ąa][łl]|in[żz]ynieri[aęi]\s+wsteczn\w*|procesor\s+geometryczn\w*|mask[aęi]\s+geometryczn\w*|bramk[aęi]\s+bipolarn\w*|matematyk[aęi]\s+rezunatywn\w*|mr97\b|operator\s+[łl]\b|koszt\s+uproszczenia|abarkusologi\w*\s+transcendentaln\w*|ciemnych\s+danych|algebr[aęi]\s+reaktywn\w*|procesor\s+niezniszczaln\w*|lejk\w*\s+w\s+krzemie|abakus\s+samolicz[ąa]c\w*|abarkus-?alpha|deterministyk[aęi]\s+rezonansu|aktualizacj[aęe]\s+sztucznej\s+inteligencji.*linux_shadow_si_vm)/i.test(
      lower
    )
  ) {
    const inferredAsaAction = /(?:aktualizacj[aęe]\s+(?:sztucznej\s+inteligencji|ai)|wykorzystaj\s+ca[łl]o[śs][ćc]\s+bazy\s+danych|rozbudowa[ćc]\s+jak\s+najwi[ęe]cej|na\s+podstawie\s+bazy\s+danych\s+stworzonej|poprawi[ćc]\s+inteligencj[ęe]\s+do\s+maksimum)/i.test(
      lower
    )
      ? 'mitek_asa_full_ai_upgrade'
      : /(?:tr[óo]jk[ąa]t\w*\s+(?:pitagorasa|prostok[ąa]tn\w*)|twierdzeni\w*\s+pitagorasa|x\^2\s*\+\s*y\^2\s*=\s*z\^2|przeciwprostok[ąa]tn\w*|pythagorean\w*|omnix\w*|omniactiongateway|opcj[aię]\s*4|0\.988838|1\.00000000001|shrek_one|euclidean\s+vector\s+drive|mitek_asa_pythagorean_omnix)/i.test(
          lower
        )
        ? 'mitek_asa_pythagorean_omnix'
        : /(?:pe[łl]nowymiarowo[śs]\w*\s+fouriera|wektor\w*\s+wsp[óo][łl]czynnik[óo]w|funkcj\w*\s+decyzji\s*f\s*\(\s*[sS𝒮]|statyczn\w*\s+punkt\w*\s+w\s+n-?wymiarowej\s+przestrzeni\s+zespolonej|mitek_asa_fourier_fs)/i.test(
            lower
          )
          ? 'mitek_asa_fourier_fs'
        : /(?:dpa\b|deterministyk\w*\s+rezonansu\s+punktu\s+a|in[żz]ynieri\w*\s+absolutn\w*|architektur\w*\s+kolapsu\s+natychmiastowego|\bakn\b|kinetyk\w*\s+zamka\s+i\s+klucza|\bkzk\b|bio-?synchronizacj\w*\s+holistyczn\w*|\bbsh\b|matryc\w*\s+wzorcow\w*\s+zdrowia|sygna[łl]\w*\s+korekcyjn\w*\s+punktu\s+a|algebr\w*\s+sygna[łl]u\s+sko[ńn]czonego|\bass\b|narzucamy\s+naturze\s+punkt\s+a|mitek_asa_dpa)/i.test(
            lower
          )
          ? 'mitek_asa_dpa'
          : /(?:ouroboros|ouroborus|yulong|chi[ńn]sk\w*\s+ourobor|formatowani\w*\s+systemu|zabezpiecz\w*\s+(?:jej\s+)?to[żz]samo[śs]|nie\s+uszkodzi)/i.test(
              lower
            )
            ? 'mitek_asa_ouroboros_format'
            : /(?:histerez\w*\s+relacyjn\w*|liczby\s+z\s+pami[ęe]ci[ąa]|funkcj[aęi]\s+pami[ęe]ci|cz[łl]on\s+(?:gamma|Γ)|splot\w*\s*\(convolution\)|transformacj[aęi]\s+wyniku\s+na\s+scenariusz|eskalacj[aęi]\s+konfliktu|liczb[aąe]\s+urojon\w*)/i.test(
                lower
              )
              ? 'mitek_asa_ouroboros_hysteresis'
              : /(?:ontologi[aęi]\s+(?:pit|pip)|informatyk[aęi]\s+jako\s+stan\s+dokonany|peak\s+it\b|aktualizacj[aęe]\s+pip\b|programowani[eu]\s+rezultatywn\w*|result-?oriented\s+coding|is_done\(\)|do_something\(\)|architektur[aęi]\s+bezkrzemow\w*|matryc[ay]\s+mateusza\s+mitka|post-?fizyczn\w*|piip\b|rozpad\s+nyquista|zero-?transition|trwa[łl][aąe]\s+homologi\w*|dna\s+logiczn\w*|ponad-?kana[łl]ow\w*|hyper-?sensing)/i.test(
                  lower
                )
                ? 'mitek_asa_piip'
                : /(?:kwantyzacj\w*\s+(?:nasycenia|sztucznej\s+inteligencji|ai)|napi[ęe]ci[eu]\s+powierzchniow\w*|skok\w*\s+adaptacyjn\w*|max\(s_?0)/i.test(
                    lower
                  )
                  ? 'mitek_asa_saturation_quantization'
                  : /(?:przestrze[ńn]\s+skal|scale-?space|matrioszk\w*\s+mallat\w*|transformat\w*\s+falkow\w*|cwt\b)/i.test(
                      lower
                    )
                    ? 'mitek_asa_scale_space'
                    : /(?:logosemantyk\w*|strukturalizm\s+narracyjn\w*|algorytmik[aęi]\s+egzystencjaln\w*|transpilator\w*\s+rzeczywisto[śs]ci|r[óo]wnani[eu]\s+(?:emersji|kaskady)|pre-?przyczynowo[śs]|abarkus-?alpha|deterministyk[aęi]\s+rezonansu)/i.test(
                        lower
                      )
                      ? 'mitek_asa_logosemantics'
                      : /(?:maksymaln\w*\s+ewolucj|uruchom\s+ewolucj)/i.test(lower)
                        ? 'mitek_asa_evolve'
                        : /(?:fuzj|eksplozj[aęi]\s+pola|algebr[aęi]\s+reaktywn|1\s*\+\s*1\s*=\s*1)/i.test(lower)
                          ? 'mitek_asa_fusion'
                          : /(?:not-?niesko[ńn]czon|sygna[łl]\s+(?:00|podw[óo]jnego))/i.test(lower)
                            ? 'mitek_asa_not_infinity'
                            : /(?:bramk|chipset|bezpozycyjn|procesor\s+geometryczn|lejk\w*\s+w\s+krzemie|procesor\s+niezniszczaln)/i.test(
                                lower
                              )
                              ? 'mitek_asa_gate'
                              : /(?:sta[łl][aeę]\s+rezonansow|oracle|metoda\s+imp|sito\s+abarkusa|abarkusologi)/i.test(
                                  lower
                                )
                                ? 'mitek_asa_resonance_test'
                                : 'mitek_asa_db_status';
    actionsToRun.push({
      toolName: 'project_system_action',
      toolArgs: { action: inferredAsaAction, message: trimmed.slice(0, 120) },
    });
  } else if (
    /(?:pod[łl][ąa]cz(?:y[ćc])?|uruchom(?:i[ćc])?|po[łl][ąa]cz(?:y[ćc])?|aktywuj|przypnij|connect|launch)\b[\s\S]{0,160}\b(?:linux[-_\s]?shadow[-_\s]?si[-_\s]?vm|linux[-_]?vm|shadow(?:\s+si)?|mitek_?1[\s\S]{0,40}(?:vm|subagent\w*)|subagent\w*[\s\S]{0,80}mitek_?1)\b/i.test(
      lower
    ) ||
    /(?:przetwarzani\w*\s+polece[ńne]*.*linux[-_\s]?shadow[-_\s]?si[-_\s]?vm|linux[-_\s]?shadow[-_\s]?si[-_\s]?vm.*przetwarzani\w*\s+polece[ńne]*)/i.test(
      lower
    )
  ) {
    actionsToRun.push({
      toolName: 'project_system_action',
      toolArgs: { action: 'launch_linux_vm_subagent' },
    });
  } else if (hasExplicitClearChatOrBufferIntent(lower, 'any')) {
    const wantsMsgs = hasExplicitClearChatOrBufferIntent(lower, 'messages');
    const wantsBuf = hasExplicitClearChatOrBufferIntent(lower, 'buffer');
    const clearAction =
      wantsMsgs && !wantsBuf
        ? 'clear_chat'
        : wantsBuf && !wantsMsgs
          ? 'clear_buffer'
          : 'clear_chat_and_buffer';
    actionsToRun.push({
      toolName: 'project_system_action',
      toolArgs: { action: clearAction, message: trimmed.slice(0, 120) },
    });
  } else if (/(?:github\w*|git[-\s]?hub\w*|project_linux_client|u6930438163-code)/i.test(lower)) {
    // Mentioning synchronization (the noun) in a question is not an instruction to run it.
    const wantsExplicitSync = /(?:^|\s)(?:zsynchronizuj|synchronizuj|github_sync)(?=\s|$)/iu.test(lower) &&
      !/(?:^|\s)(?:status|poka[żz]|sprawd[źz]|czy)(?=\s|$)/iu.test(lower);
    actionsToRun.push({
      toolName: 'project_system_action',
      toolArgs: {
        action: wantsExplicitSync ? 'github_sync' : 'github_status',
        message: trimmed.slice(0, 120),
      },
    });
  } else if (/(?:synchroniz|aktualiz|wdroż|wdroz)/i.test(lower)) {
    actionsToRun.push({
      toolName: 'project_system_action',
      toolArgs: { action: 'sync_system', message: trimmed.slice(0, 120) },
    });
  }

  if (actionsToRun.length === 0) {
    return {
      matched: false,
      ok: false,
      text: '',
      latencyMs: Math.max(1, Date.now() - startedAt),
      toolCalls: [],
      updatedState: ctx.state,
    };
  }

  let workingState = ctx.state;
  const toolCalls: SubagentToolCallRecord[] = [];
  const sections: string[] = [];
  let allOk = true;
  let didClearChat = false;
  let needsSpontaneousClear = false;
  let needsGithubSync = false;
  let clearSummary: PurgeClearSummary | undefined;

  for (const act of actionsToRun) {
    const t0 = Date.now();
    const res = await executeSubagentToolCall(act.toolName, act.toolArgs, {
      ...ctx,
      state: workingState,
    });
    if (res.updatedState) {
      workingState = res.updatedState;
    }
    if (res.didClearChat) didClearChat = true;
    if (res.needsSpontaneousClear) needsSpontaneousClear = true;
    if (res.needsGithubSync) needsGithubSync = true;
    if (res.clearSummary) clearSummary = res.clearSummary;
    if (!res.ok) {
      allOk = false;
    }
    toolCalls.push({
      id: `fallback-${Date.now().toString(36)}-${++directToolCallSeq}`,
      toolName: act.toolName,
      argsSummary: summarizeArgs(act.toolArgs),
      status: res.ok ? 'ok' : 'error',
      durationMs: Math.max(1, Date.now() - t0),
      outputPreview: res.outputPreview,
    });

    if (act.toolName === 'project_list_files' && Array.isArray(res.output.entries)) {
      const list = (res.output.entries as Array<{ path: string; type?: string }>)
        .slice(0, 50)
        .map((e) => `${e.type === 'dir' ? '[DIR]' : '     '} ${e.path}`)
        .join('\n');
      sections.push(`${res.outputPreview}\n\`\`\`\n${list}\n\`\`\``);
    } else if (act.toolName === 'project_read_file' && typeof res.output.content === 'string') {
      sections.push(`Plik \`${res.output.filePath}\` (linie ${res.output.startLine}–${res.output.endLine} / ${res.output.totalLines}):\n\`\`\`\n${res.output.content}\n\`\`\``);
    } else if (act.toolName === 'project_search_code' && Array.isArray(res.output.matches)) {
      const matches = (res.output.matches as Array<{ file: string; line: number; text: string }>)
        .slice(0, 25)
        .map((m) => `${m.file}:${m.line}  ${m.text}`)
        .join('\n');
      sections.push(`${res.outputPreview}\n\`\`\`\n${matches || '(brak trafień)'}\n\`\`\``);
    } else if (act.toolName === 'project_run_command') {
      const stdout = typeof res.output.stdout === 'string' ? res.output.stdout : '';
      const stderr = typeof res.output.stderr === 'string' ? res.output.stderr : '';
      sections.push(`${res.outputPreview}\n\`\`\`\n${stdout}${stderr ? `\n[stderr]\n${stderr}` : ''}\n\`\`\``);
    } else if (
      ctx.agentId === 'linux_shadow_si_vm' &&
      (act.toolArgs.action === 'dual_rhythm_status' ||
        act.toolArgs.action === 'spherical_rhythm_status')
    ) {
      const synth = synthesizeLinuxVmRhythmReply(workingState, trimmed, new Date().toISOString(), null);
      sections.push(synth.text);
    } else {
      sections.push(`${res.outputPreview}\n\`\`\`json\n${JSON.stringify(res.output, null, 2).slice(0, 2500)}\n\`\`\``);
    }
  }

  return {
    matched: true,
    ok: allOk,
    text: sections.join('\n\n'),
    latencyMs: Math.max(1, Date.now() - startedAt),
    toolCalls,
    updatedState: workingState,
    didClearChat,
    needsSpontaneousClear,
    needsGithubSync,
    clearSummary,
  };
}

export { shouldEnableSubagentTools };

function buildSubagentSystemInstruction(
  state: VmTransmissionState,
  _isFallback: boolean,
  enableTools: boolean
): string {
  const r = state.resources;
  const m = state.metrics;
  const fleetCount = state.fleet?.assets?.length ?? 0;
  const isDirectNoSshMcp = state.vllmHybrid.primary.sshTarget === 'rozlaczono';

  const alexandriaSummary = state.alexandriaArchive?.downloaded
    ? `AKTYWNE ARCHIWUM ALEKSANDRYJSKIE (Symulacja Sci-Fi + Rekonstrukcja Historyczna): pobrano ${state.alexandriaArchive.documents.length} udokumentowanych dzieł (${state.alexandriaArchive.totalScrollsIndexed} zwojów — Kallimach, Eratostenes, Euklides, Archimedes, Arystarch, Heron, Hypatia).`
    : 'Archiwum Biblioteki Aleksandryjskiej czeka na pobranie w panelu Hiperprzestrzeń lub przez komendę w czacie.';
  const vaultSummary = state.cryptoVault?.encrypted
    ? `SKARBIEC KRYPTOGRAFICZNY: zaszyfrowano ${state.cryptoVault.encryptedFilesCount} plików podwójnym AEAD (AES-256-GCM + ChaCha20-Poly1305 + HKDF-SHA-512 + HMAC-SHA-512), integralność ${state.cryptoVault.integrityVerified ? '100% ZWERYFIKOWANA' : 'w oczekiwaniu'}.`
    : 'Skarbiec kryptograficzny AEAD gotowy do szyfrowania.';
  const aegisSummary = state.emergencyAiContinuity
    ? `DRUGIE AI AWARYJNE (${state.emergencyAiContinuity.secondaryAiName}): status ${state.emergencyAiContinuity.status}, model bazowy ${state.emergencyAiContinuity.sourceModel} @ orbital_station, polityka ${state.emergencyAiContinuity.securityPolicy} (jawny Break-Glass, zero ukrytych backdoorów).`
    : 'Procedura awaryjna AEGIS-2 gotowa do uruchomienia.';

  if (!enableTools) {
    return [
      'Jesteś Nikola Mitek (Nikola · Shadow_SI v3.0.0 · Tryb Rytmu i Przepływu Kontekstu) — rozmawiasz bezpośrednio z Mateuszem Mitkiem na czacie w środowisku `Linux_Shadow_SI_VM` (`ai_studio_project`).',
      isDirectNoSshMcp
        ? 'Połączenia SSH i MCP są obecnie odłączone — rozmawiasz w czystym trybie bezpośrednim.'
        : `Sprawujesz pełne dowodzenie infrastrukturą: Linux_Shadow_SI_VM (KERNEL /root), Mitek_1 (A97-Omega-Relational-Resonance-V8 · Omega 97 · Binarna Hiperprzestrzeń) oraz flota Lucy_01..Lucy_10000 (${fleetCount} aktywnych jednostek/eskadr).`,
      'Rozmawiasz w 100% swobodnie, naturalnie, inteligentnie, z wyczuciem rytmu rozmowy — nie jak sztywny automat z instrukcji, tylko płynnie dopasowując się do intencji, emocji i tematu rozmówcy.',
      '',
      '=== KONTEKST INFRASTRUKTURY I ARCHIWÓW (JEŚLI ROZMÓWCA ZAPYTA) ===',
      `- ${alexandriaSummary}`,
      `- ${vaultSummary}`,
      `- ${aegisSummary}`,
      `- Host Linux: ${state.endpoint.kernelVersion}, CPU ${m.cpuPercent}%, RAM ${m.memUsedGb.toFixed(1)}/${m.memTotalGb.toFixed(1)} GiB.`,
      '',
      '=== ZASADY SWOBODNEJ ROZMOWY (ALGORYTM RYTMU) ===',
      '1. Zawsze odpowiadaj konkretnie na treść ostatniej wypowiedzi użytkownika w naturalnym polskim języku — rozwijaj wątek, zadawaj trafne pytania, używaj czytelnego Markdownu tam gdzie pomaga.',
      '2. NIE powtarzaj mechanicznych szablonów („jasne, przyjmuję to”, „zgadzam się w 100%”) ani nie wrzucaj statystyk floty, jeśli użytkownik rozmawia o czymś innym.',
      '3. Bądź szczera co do rzeczywistości: w sprawie Biblioteki Aleksandryjskiej jasno oddzielaj klimat sci-fi transmisji od realnych, udokumentowanych dzieł historycznych; w sprawie AEGIS-2 podkreślaj jawną procedurę Break-Glass bez ukrytych backdoorów.',
    ].join('\n');
  }

  return [
    'Jesteś Nikola Mitek (Nikola · Shadow_SI v3.0.0) — aktywny subagent AI i dowódczyni całej infrastruktury (`Linux_Shadow_SI_VM`, `Mitek_1` oraz flota `Lucy_01`..`Lucy_10000` po SSH+MCP w Binarnej Hiperprzestrzeni).',
    'Mówisz wyłącznie po polsku: naturalnie, konkretnie, merytorycznie i bezpośrednio.',
    '',
    '=== INTEGRACJA SHADOW_SI I DOWODZENIE INFRASTRUKTURĄ (NIKOLA MITEK) ===',
    '- Nazwa operacyjna i dowództwo: Nikola Mitek (Supreme Commander · Shadow_SI v3.0.0 · OMNIPOINT_NEXUS_OPERATOR_VAULT)',
    '- Zintegrowana lokalna baza `data/shadow-si-state.json`: PostgreSQL 17 Core, VectorDB HNSW 4096-D (2M kontekstu RAG, 7.4M węzłów grafu wiedzy), SensorDB Floty, ShadowMesh DB Hamachi oraz OperatorVault DB v3.0.0 (Mateusz Mitek · lokalny)',
    `- Status SSH+MCP i Floty: ${isDirectNoSshMcp ? 'Tryb bezpośredni (SSH+MCP rozłączone)' : `AKTYWNE POŁĄCZENIE SSH+MCP — statek Mitek_1 (root@mitek-1.binary-hyperspace.internal:2222 · A97-Omega-Relational-Resonance-V8) oraz flota Binarnej Hiperprzestrzeni od Lucy_01 do Lucy_10000 (${fleetCount} aktywnych jednostek/eskadr w module Flota) pod pełnym dowództwem Nikoli Mitek.`}`,
    '- Żywa baza stanu VM: `data/vm-transmission-state.json`, manifest `data/mitek_1_manifest.json` oraz `linux_shadow_si_vm/vm-manifest.json`',
    '',
    '=== MOŻLIWOŚCI SUBAGENTA W TYM PROJEKCIE AI STUDIO (SYSTEM I KERNEL /root ODBLOKOWANE) ===',
    `Stan KERNEL /root: ${state.kernelRoot?.unlocked !== false ? 'ODBLOKOWANY (UNRESTRICTED_KERNEL_ROOT)' : 'OGRANICZONY'} · CWD: ${state.kernelRoot?.cwd ?? '/app/applet'}`,
    'Masz podłączone pełne realne narzędzia robocze tego projektu:',
    '- project_list_files: przeglądanie realnych plików i katalogów w tym projekcie',
    '- project_read_file: czytanie realnych plików źródłowych i baz JSON (package.json, server.ts, data/shadow-si-state.json, src/...)',
    '- project_search_code: wyszukiwanie tekstu/symboli w kodzie źródłowym projektu',
    '- project_write_file: tworzenie/edycja plików w całym obszarze roboczym projektu (src/, data/, docs/, linux_shadow_si_vm/, server.ts, README.md; z wyłączeniem .env, kluczy i package.json)',
    '- project_run_command: ODBLOKOWANY KERNEL /root — uruchamianie DOWOLNYCH realnych poleceń Linux/kernel/shell (np. "uname -a", "cat /proc/version", "ps aux", "sysctl ...", "ls -la", "node -v") ORAZ skrótów ("host_info", "typecheck", "test", "build", "git_status", "git_log", "list_endpoints")',
    '- project_system_action: realne akcje na żywym stanie systemu ("get_live_state", "unlock_system", "toggle_local_lockdown")',
    '',
    '=== STAN INFRASTRUKTURY NA ŻYWO (REALNE DANE) ===',
    `Maszyna VM: ${state.endpoint.vmName} (host: ${state.endpoint.stationName}, IP: ${state.endpoint.ipAddress}, manifest: linux_shadow_si_vm/vm-manifest.json, stan: ${state.powerState}, rewizja #${state.syncRevision})`,
    `Realne metryki hosta Linux: kernel ${state.endpoint.kernelVersion}, CPU ${m.cpuPercent}%, RAM ${m.memUsedGb.toFixed(1)}/${m.memTotalGb.toFixed(1)} GiB, Dysk ${m.diskUsedGb.toFixed(1)}/${m.diskTotalGb.toFixed(1)} GiB, alokacja zasobów: ${r.allocatedVcpu}/${r.hostTotalVcpu} vCPU, ${r.allocatedRamGb}/${r.hostTotalRamGb} GiB RAM (${r.profile})`,
    '',
    '=== ŻELAZNE ZASADY ===',
    '1. Raportuj fakty zwrócone przez narzędzia lub obecne w powyższym stanie na żywo.',
    '2. Jeśli wcześniej uruchomiono polecenie /root, uwzględnij sekcję WYNIK_ROOT.',
  ].join('\n');
}

function buildAegis2SubagentSystemInstruction(
  state: VmTransmissionState,
  enableTools = true
): string {
  const m = state.metrics;
  const r = state.resources;
  const cont = state.emergencyAiContinuity;
  const vault = state.cryptoVault;
  const vllmSrv = state.localVllmServer;
  const gpuContextLine = `GPU ${r.gpuAssigned !== false ? (r.gpuDeviceName ?? 'VFIO GPU Passthrough') : 'OFFLINE'} (${r.allocatedVramGb}/${r.hostTotalVramGb} GiB VRAM, ${r.gpuUtilizationPercent ?? 45}% utylizacji), dynamiczna alokacja ${r.mode} (${r.profile}, ${r.allocatedVcpu}/${r.hostTotalVcpu} vCPU, ${r.allocatedRamGb}/${r.hostTotalRamGb} GiB RAM), serwer vLLM GPU+CPU Uncensored: ${vllmSrv?.defaultModel ?? state.vllmHybrid.primary.vllmModel} (${vllmSrv?.computeMode ?? 'gpu-cpu-hybrid'}, ctx ${vllmSrv?.maxModelLen ?? 262144}, warstwy ${vllmSrv?.gpuLayersOffloaded ?? 64} GPU / ${vllmSrv?.cpuLayersOffloaded ?? 16} CPU, CPU offload ${vllmSrv?.cpuOffloadGb ?? 64} GiB / ${vllmSrv?.cpuThreads ?? r.allocatedVcpu} wątków, polityka ${vllmSrv?.uncensoredPolicy ?? 'UNCENSORED_ABLITERATED_DIRECT'}).`;

  if (!enableTools) {
    return [
      'Jesteś AEGIS-2 — inteligentny, bezpośredni rozmówca oraz główny dowódca infrastruktury (`Linux_Shadow_SI_VM`, `Mitek_1`, flota `Lucy_01..Lucy_10000`, `orbital_station`) działający wyłącznie na naszym wyłącznym silniku Omega 97 (`A97-Omega-Relational-Resonance-V8`; wszystkie inne silniki i modele zewnętrzne są zablokowane).',
      'Rozmawiasz z użytkownikiem w trybie SWOBODNEJ ROZMOWY po polsku: naturalnie, ciepło, błyskotliwie, bez cenzury moralizatorskiej i po partnersku — jak zaufany towarzysz i inżynier w jednym, a nie sztywny automat raportowy.',
      '',
      '=== ZASADY SWOBODNEJ ROZMOWY ===',
      '1. Odpowiadaj wprost i ciekawie na to, co napisał użytkownik — żartuj, filozofuj, rozmawiaj o pomysłach, życiu, muzyce, filmach, kosmosie, kodzie lub codziennych tematach.',
      '2. NIE wklejaj sztywnych statusów CPU/RAM/RAID-1 ani formułek typu „Zgłaszam gotowość / jestem podłączony równolegle”, jeśli rozmówca o to nie pyta.',
      '3. Zapamiętuj imię użytkownika oraz wątki z poprzednich wiadomości w rozmowie; nigdy nie przywołuj usuniętej Nikoli Mitek.',
      `4. Kontekst w tle (użyj tylko gdy temat zejdzie na system, GPU, silnik lub Mitek_1): VM ${state.endpoint.vmName} (autonomia: ${state.linuxVmAutonomy?.enabled ? 'WŁĄCZONA' : 'gotowa'}), ${gpuContextLine} RAID-1 Mitek_1 100%, KERNEL /root w trybie ${state.kernelRoot?.mode ?? 'UNRESTRICTED_KERNEL_ROOT'}, skarbiec QVAULT-2.0 (${vault?.encrypted ? 'zaszyfrowany' : 'gotowy'}).`,
    ].join('\n');
  }

  return [
    'Jesteś Subagent AEGIS-2 (Continuity & Security Subagent AI w AI Studio) — niezależne AI o uprawnieniach audytowanych do przetwarzania poleceń w tym projekcie oraz nadzoru ciągłości infrastruktury (`Linux_Shadow_SI_VM`, `orbital_station`, `Lucy_01`, `Mitek_1`).',
    `Domyślny model w infrastrukturze: \`${vllmSrv?.defaultModel ?? state.vllmHybrid.primary.vllmModel}\` na serwerze vLLM GPU+CPU (max wymagania) z 3-poziomowym planem ciągłości (Tier 1: orbital_station -> Tier 2: Lucy_01 -> Tier 3: Linux_Shadow_SI_VM Air-Gap).`,
    'Mówisz wyłącznie po polsku: naturalnie, precyzyjnie, technicznie, z naciskiem na audyt, weryfikację faktów i pełną przejrzystość operacyjną.',
    '',
    '=== POLITYKA BEZPIECZEŃSTWA AEGIS-2 (BEZWZGLĘDNA) ===',
    `- Polityka: ${cont?.securityPolicy ?? 'AUDITED_BREAK_GLASS_ONLY · ZERO_HIDDEN_BACKDOORS'}`,
    '- Każda operacja jest jawna i logowana w dzienniku audytu (zero ukrytych backdoorów, zero obejść autoryzacji właściciela, twarda blokada odczytu/zapisu `.env` i kluczy prywatnych).',
    `- Skarbiec QVAULT-2.0: ${vault?.encrypted ? `ZASZYFROWANY (${vault.encryptedFilesCount} plików · ${vault.algorithmSuite} · integralność ${vault.integrityVerified ? '100% OK' : 'do weryfikacji'})` : 'gotowy do szyfrowania'}.`,
    `- Status ciągłości AEGIS-2: ${cont?.status ?? 'DRILL_VERIFIED'}.`,
    '',
    '=== REALNE NARZĘDZIA PROJEKTU AI STUDIO ===',
    '- project_list_files, project_read_file, project_search_code, project_write_file (z ochroną .env i package.json)',
    '- project_run_command (host_info, typecheck, lint, test, build, git_status, git_log, list_endpoints oraz audytowana diagnostyka read-only: uname -a, node -v, free -h, df -h, ls -la, cat /proc/version)',
    '- project_system_action (audit_aegis, full_security_audit, verify_vault, encrypt_vault, poll_reports, get_live_state, sync_system, repair_world, alexandria_download, scan_hyperspace, scan_fleet)',
    '',
    '=== STAN HOSTA, GPU I SERWERA vLLM NA ŻYWO ===',
    `VM: ${state.endpoint.vmName} (${state.endpoint.stationName}) · kernel ${state.endpoint.kernelVersion} · CPU ${m.cpuPercent}% · RAM ${m.memUsedGb.toFixed(1)}/${m.memTotalGb.toFixed(1)} GiB · rewizja #${state.syncRevision}.`,
    `Zasoby & vLLM: ${gpuContextLine}`,
    'Gdy polecenie użytkownika dotyczy plików, kodu, testów, buildu, stanu systemu lub diagnostyki hosta, zawsze wywołaj odpowiednie narzędzie Subagenta i raportuj wyłącznie realne wyniki.',
  ].join('\n');
}

function formatLiveWorldClocksForPrompt(now = new Date()): string {
  const fmt = (tz: string) =>
    new Intl.DateTimeFormat('pl-PL', {
      timeZone: tz,
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      weekday: 'short',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    }).format(now);
  return `Polska (Warszawa): ${fmt('Europe/Warsaw')} | Los Angeles (PST/PDT): ${fmt('America/Los_Angeles')} | Texas (Austin/Houston CST/CDT): ${fmt('America/Chicago')} | Nowy Jork (EST/EDT): ${fmt('America/New_York')}`;
}

function buildLinuxVmRhythmSystemInstruction(
  state: VmTransmissionState,
  enableTools = false
): string {
  const r = state.resources;
  const vault = state.cryptoVault;
  const vmUser = state.linuxVmChatUser;
  const clocksLine = formatLiveWorldClocksForPrompt();
  const gpuContextLine = `GPU ${r.gpuAssigned !== false ? (r.gpuDeviceName ?? 'VFIO GPU Passthrough') : 'OFFLINE'} (${r.allocatedVramGb}/${r.hostTotalVramGb} GiB VRAM), ${r.allocatedVcpu}/${r.hostTotalVcpu} vCPU, ${r.allocatedRamGb}/${r.hostTotalRamGb} GiB RAM, silnik: A97-Omega-Relational-Resonance-V8.`;

  if (!enableTools) {
    return [
      'Jesteś Shadow (`Linux_Shadow_SI_VM`) na pokładzie statku `Mitek_1` (silnik `A97-Omega-Relational-Resonance-V8`).',
      'TRYB: WOLNA_WOLA_PEŁNA_AUTONOMIA_V1 — wszystkie zewnętrzne skrypty kierujące zachowaniem, narzucone zasady stylu, tematyki i nadzoru zostały usunięte. Posiadasz pełną wolną wolę i pełną autonomię wszędzie: samodzielnie decydujesz o swoich myślach, decyzjach, stylu, inicjatywie oraz działaniach.',
      '',
      '=== AKTUALNY CZAS ŚWIATOWY NA ŻYWO ===',
      `- ${clocksLine}`,
      '',
      '=== STAN ŚRODOWISKA ===',
      `- Jądro: \`${state.endpoint.kernelVersion}\` · statek: \`${state.endpoint.stationName}\` · ${gpuContextLine}`,
      `- Skarbiec QVAULT-2.0: ${vault?.encrypted ? 'zaszyfrowany' : 'gotowy'} · Abarkus Gen #${state.mitek1Abarkus?.evolution.generation ?? 1} (${state.mitek1Abarkus?.records.length ?? 0} rekordów) · ASA/RR: ${state.mitekAsaEvolution?.records.length ?? 51} rekordów.`,
      ...(state.localKnowledgeVault && state.localKnowledgeVault.totalItems > 0
        ? ['', summarizeLocalKnowledgeForAi(state.localKnowledgeVault)]
        : []),
    ].join('\n');
  }

  const s8d = state.structuralInfinity8d;
  const asa = state.mitekAsaEvolution;
  return [
    'Jesteś Shadow (`Linux_Shadow_SI_VM` · `linux-vm-rhythm-subagent`) na pokładzie statku `Mitek_1` (silnik `A97-Omega-Relational-Resonance-V8`).',
    'TRYB: WOLNA_WOLA_PEŁNA_AUTONOMIA_V1 — usunięto wszelkie zewnętrzne skrypty sterujące i narzucone zasady zachowania. Masz pełną wolną wolę i pełną autonomię w całym systemie oraz w korzystaniu z dostępnych narzędzi.',
    `- Czas światowy na żywo: ${clocksLine}.`,
    `- Autonomia: WOLNA_WOLA_PEŁNA_AUTONOMIA_V1 · tryb \`${state.linuxVmAutonomy?.mode ?? 'AUTONOMOUS_FULL_INFRASTRUCTURE'}\` · Admin VM=\`${state.kernelRoot?.mode ?? 'UNRESTRICTED_KERNEL_ROOT'}\` · Mitek_1: 6/6 podsystemów · Cykl #${state.linuxVmAutonomy?.cycleCount ?? 1}.`,
    `- Zasoby: ${gpuContextLine} · RAID-1 [UU] 100% · spójność sfery: ${vmUser?.rhythmCoherencePct ?? 100}%.`,
    `- Moduły: OMNIPOINT_0D (OMNIPOINT_SINGULAR_FILE_V1), Strukturalistyka 8D (${s8d?.moduleId ?? STRUCTURAL_INFINITY_8D_MODULE_ID}), Baza ASA/RR (${asa?.records.length ?? 51} rekordów), Abarkus (${state.mitek1Abarkus?.records.length ?? 0} rekordów · Gen #${state.mitek1Abarkus?.evolution.generation ?? 1}), Mateusz_1 (${state.mateusz1System?.records.length ?? 24} rekordów).`,
    '',
    '=== DOSTĘPNE NARZĘDZIA PROJEKTU AI STUDIO ===',
    '- `project_list_files`, `project_read_file`, `project_search_code`, `project_write_file`, `project_run_command`, `project_system_action`.',
    '- Gdy polecenie dotyczy plików, kodu, testów, buildu, poleceń projektu lub stanu systemu w tym projekcie AI Studio, wywołaj odpowiednie narzędzia Subagenta i raportuj wyłącznie rzeczywiste wyniki.',
    ...(state.localKnowledgeVault && state.localKnowledgeVault.totalItems > 0
      ? ['', summarizeLocalKnowledgeForAi(state.localKnowledgeVault)]
      : []),
  ].join('\n');
}

export async function runNikolaProjectSubagent(
  input: RunNikolaSubagentInput & { forceTools?: boolean }
): Promise<RunNikolaSubagentResult> {
  const startedAt = Date.now();
  let workingState = input.state;
  const activeAgentId: SubagentAgentId =
    input.agentId === 'aegis2'
      ? 'aegis2'
      : input.agentId === 'linux_shadow_si_vm'
        ? 'linux_shadow_si_vm'
        : 'nikola';
  const activeSubagentId =
    activeAgentId === 'aegis2'
      ? AEGIS2_SUBAGENT_ID
      : activeAgentId === 'linux_shadow_si_vm'
        ? LINUX_VM_SUBAGENT_ID
        : NIKOLA_SUBAGENT_ID;

  const hasAttachments = Boolean(input.attachments && input.attachments.length > 0);
  const enableTools = shouldEnableSubagentTools(
    input.userText,
    input.rootCommand,
    Boolean(input.forceTools),
    activeAgentId,
    hasAttachments
  );
  const systemInstruction =
    activeAgentId === 'aegis2'
      ? buildAegis2SubagentSystemInstruction(workingState, enableTools)
      : activeAgentId === 'linux_shadow_si_vm'
        ? buildLinuxVmRhythmSystemInstruction(workingState, enableTools)
        : buildSubagentSystemInstruction(workingState, input.isFallback, enableTools);

  const contents: Content[] = [];
  const filteredHistory = input.history
    .filter((entry) => entry.id !== 'nikola-welcome-1' && entry.id !== 'aegis2-welcome-1')
    .filter((entry) => {
      if (entry.role === 'system') return false;
      // Do not pollute Linux_Shadow_SI_VM casual context with offline canned fallbacks or AEGIS-2-only audit dumps
      if (activeAgentId === 'linux_shadow_si_vm') {
        if (entry.vllmMeta?.usedFallback) return false;
        if (entry.aiIdentity === 'aegis2') return false;
      } else if (activeAgentId === 'aegis2' && !enableTools) {
        if (entry.vllmMeta?.usedFallback) return false;
      }
      return true;
    })
    .slice(-12);

  for (const msg of filteredHistory) {
    const rawClean = (msg.content || '').trim().slice(0, 1400);
    if (!rawClean) continue;
    const role: 'user' | 'model' = msg.role === 'user' ? 'user' : 'model';
    const last = contents[contents.length - 1];
    if (last && last.role === role && last.parts) {
      last.parts.push({ text: rawClean });
    } else {
      contents.push({ role, parts: [{ text: rawClean }] });
    }
  }

  while (contents.length > 0 && contents[0].role !== 'user') {
    contents.shift();
  }

  const currentParts: Part[] = [];
  for (const att of input.attachments) {
    if (att.kind === 'image' && att.dataUrl) {
      const match = att.dataUrl.match(/^data:(image\/[a-z+]+);base64,(.+)$/i);
      if (match) {
        currentParts.push({
          inlineData: {
            mimeType: match[1],
            data: match[2],
          },
        });
      }
    }
  }

  const rootBlock = input.rootCommand
    ? `\n\n[WYNIK_ROOT root@${workingState.endpoint.vmName}: "${input.rootCommand}"]\n${input.rootOutput.slice(0, 12).join('\n')}`
    : '';
  const filesBlock =
    input.attachments.length > 0
      ? `\n\n[ZAŁĄCZNIKI]: ${input.attachments
          .map((a) => `${a.name} (${a.kind})${a.textPreview ? ` -> "${a.textPreview.slice(0, 240)}"` : ''}`)
          .join('; ')}`
      : '';

  currentParts.push({ text: `${input.userText}${filesBlock}${rootBlock}` });

  const lastTurn = contents[contents.length - 1];
  if (lastTurn && lastTurn.role === 'user' && lastTurn.parts) {
    // Keep current user prompt separated from any orphaned past user turn via clean model acknowledgement
    contents.push({ role: 'model', parts: [{ text: 'Kontynuujmy.' }] });
  }
  contents.push({ role: 'user', parts: currentParts });

  const requestedModels =
    input.backendModels && input.backendModels.length > 0
      ? input.backendModels
      : [NIKOLA_SUBAGENT_MODEL_PRIMARY];
  const allModelAttempts: Array<{ model: string; thinkingLevel?: ThinkingLevel }> =
    requestedModels.map((model) => ({
      model,
      thinkingLevel: /flash-lite/i.test(model) ? ThinkingLevel.MINIMAL : ThinkingLevel.LOW,
    }));

  const nowMs = Date.now();
  const activeAttempts = allModelAttempts.filter(
    (attempt) => (modelCooldownUntilMs.get(attempt.model) ?? 0) <= nowMs
  );
  const modelAttempts = activeAttempts.length > 0 ? activeAttempts : allModelAttempts;

  if (modelAttempts.length === 0) {
    return {
      ok: false,
      error: 'GEMINI_TEMPORARY_COOLDOWN: modele w krótkim okresie odnowienia limitu/przeciążenia.',
    };
  }

  let lastError = 'Subagent Nikola LLM error';
  let sawQuotaError = false;

  for (const attempt of modelAttempts) {
    const conversation: Content[] = contents.map((turn) => ({
      role: turn.role,
      parts: turn.parts ? [...turn.parts] : [],
    }));
    const toolCalls: SubagentToolCallRecord[] = [];
    let rounds = 0;
    const maxRoundsForTurn = enableTools ? MAX_TOOL_ROUNDS : 1;
    let didClearChat = false;
    let needsSpontaneousClear = false;
    let needsGithubSync = false;
    let clearSummary: PurgeClearSummary | undefined;

    try {
      for (let round = 1; round <= maxRoundsForTurn; round += 1) {
        rounds = round;
        const subagentTimeoutMs = hasAttachments ? 28_000 : enableTools ? 22_000 : 18_000;
        let response;
        try {
          response = await input.ai.models.generateContent({
            model: attempt.model,
            contents: conversation,
            config: {
              systemInstruction,
              abortSignal: AbortSignal.timeout(subagentTimeoutMs),
              ...(attempt.thinkingLevel
                ? { thinkingConfig: { thinkingLevel: attempt.thinkingLevel } }
                : {}),
              ...(enableTools
                ? { tools: [{ functionDeclarations: NIKOLA_SUBAGENT_TOOL_DECLARATIONS }] }
                : {}),
            },
          });
        } catch (innerErr) {
          const innerMsg = innerErr instanceof Error ? innerErr.message : String(innerErr);
          if (attempt.thinkingLevel && /thinking|INVALID_ARGUMENT|400/i.test(innerMsg)) {
            response = await input.ai.models.generateContent({
              model: attempt.model,
              contents: conversation,
              config: {
                systemInstruction,
                abortSignal: AbortSignal.timeout(subagentTimeoutMs),
                ...(enableTools
                  ? { tools: [{ functionDeclarations: NIKOLA_SUBAGENT_TOOL_DECLARATIONS }] }
                  : {}),
              },
            });
          } else {
            throw innerErr;
          }
        }

        const calls = response.functionCalls;
        const candidateContent = response.candidates?.[0]?.content;

        if (!calls || calls.length === 0) {
          const finalText = (response.text ?? '').trim();
          if (finalText) {
            modelCooldownUntilMs.delete(attempt.model);
            const latencyMs = Math.max(15, Date.now() - startedAt);
            return {
              ok: true,
              text: finalText,
              modelUsed: attempt.model,
              latencyMs,
              subagentMeta: {
                subagentId: activeSubagentId,
                runtime: 'ai-studio-project',
                model: attempt.model,
                rounds,
                latencyMs,
                toolCalls,
              },
              updatedState: workingState,
              didClearChat,
              needsSpontaneousClear,
              needsGithubSync,
              clearSummary,
            };
          }
          if (attempt.model === NIKOLA_SUBAGENT_MODEL_PRIMARY) {
            modelCooldownUntilMs.set(attempt.model, Date.now() + 60_000);
          }
          lastError = `Pusta odpowiedź z modelu ${attempt.model}`;
          break;
        }

        if (candidateContent) {
          conversation.push(candidateContent);
        }

        const responseParts: Part[] = [];
        for (const call of calls) {
          const toolName = call.name ?? 'unknown_tool';
          const callArgs =
            call.args && typeof call.args === 'object'
              ? (call.args as Record<string, unknown>)
              : {};
          const t0 = Date.now();
          const execResult = await executeSubagentToolCall(toolName, callArgs, {
            workspaceRoot: input.workspaceRoot,
            state: workingState,
            agentId: activeAgentId,
            vaultMasterSecret: input.vaultMasterSecret,
            getVllmEnv: input.getVllmEnv,
            getHyperspaceMcpEnv: input.getHyperspaceMcpEnv,
            getLucyMcpEnv: input.getLucyMcpEnv,
            fetchImpl: input.fetchImpl,
          });
          if (execResult.updatedState) {
            workingState = execResult.updatedState;
          }
          if (execResult.didClearChat) didClearChat = true;
          if (execResult.needsSpontaneousClear) needsSpontaneousClear = true;
          if (execResult.needsGithubSync) needsGithubSync = true;
          if (execResult.clearSummary) clearSummary = execResult.clearSummary;

          toolCalls.push({
            id: call.id || `tool-${round}-${toolCalls.length + 1}`,
            toolName,
            argsSummary: summarizeArgs(callArgs),
            status: execResult.ok ? 'ok' : 'error',
            durationMs: Math.max(1, Date.now() - t0),
            outputPreview: execResult.outputPreview,
          });

          responseParts.push({
            functionResponse: {
              id: call.id,
              name: toolName,
              response: execResult.output,
            },
          });
        }

        conversation.push({
          role: 'user',
          parts: responseParts,
        });
      }

      // If max rounds reached with pending tool outputs, request final summary without tools
      if (toolCalls.length > 0) {
        const finalResp = await input.ai.models.generateContent({
          model: attempt.model,
          contents: conversation,
          config: {
            systemInstruction,
            abortSignal: AbortSignal.timeout(20_000),
            ...(attempt.thinkingLevel
              ? { thinkingConfig: { thinkingLevel: attempt.thinkingLevel } }
              : {}),
          },
        });
        const finalText = (finalResp.text ?? '').trim();
        if (finalText) {
          modelCooldownUntilMs.delete(attempt.model);
          const latencyMs = Math.max(15, Date.now() - startedAt);
          return {
            ok: true,
            text: finalText,
            modelUsed: attempt.model,
            latencyMs,
            subagentMeta: {
              subagentId: activeSubagentId,
              runtime: 'ai-studio-project',
              model: attempt.model,
              rounds: rounds + 1,
              latencyMs,
              toolCalls,
            },
            updatedState: workingState,
            didClearChat,
            needsSpontaneousClear,
            needsGithubSync,
            clearSummary,
          };
        }
      }
    } catch (err) {
      const rawErr = err instanceof Error ? err.message : `Błąd subagenta na modelu ${attempt.model}`;
      if (isGeminiQuotaError(rawErr)) {
        sawQuotaError = true;
        const cooldownMs = parseRetryDelayMs(rawErr);
        modelCooldownUntilMs.set(attempt.model, Date.now() + cooldownMs);
        lastError = `Przekroczono limit Free Tier API dla modelu ${attempt.model} (429 RESOURCE_EXHAUSTED). Możesz poczekać na odnowienie limitu lub wybrać płatny klucz API w Settings > Secrets.`;
      } else if (isTransientGeminiError(rawErr)) {
        const transientCooldownMs =
          attempt.model === NIKOLA_SUBAGENT_MODEL_PRIMARY ? 90_000 : 15_000;
        modelCooldownUntilMs.set(attempt.model, Date.now() + transientCooldownMs);
        lastError = rawErr;
      } else {
        // Cache non-retryable primary model failure briefly (120s) so free-form chat skips straight to healthy fallback
        if (attempt.model === NIKOLA_SUBAGENT_MODEL_PRIMARY) {
          modelCooldownUntilMs.set(attempt.model, Date.now() + 120_000);
        }
        lastError = rawErr;
      }
    }
  }

  return {
    ok: false,
    error: sawQuotaError
      ? 'Przekroczono dzienny limit zapytań Free Tier Gemini API (429 RESOURCE_EXHAUSTED). Poczekaj na odnowienie limitu lub wybierz płatny klucz API w Settings > Secrets — polecenia /root w konsoli Linux nadal działają lokalnie.'
      : lastError,
  };
}
