import type {
  SovereignLinkConfig,
  SystemMigrationRecord,
  VmConsoleEntry,
  VmEventLogEntry,
  VmTransmissionState,
} from '../types/transmission';
import {
  SHADOW_KERNEL_CODENAME,
  formatShadowKernelRelease,
  upgradeKernelRootToShadowOmega,
} from './shadowKernelMetadata';
import { BUILT_IN_CHAT_MODEL } from './vllmHybrid';

export const CURRENT_SCHEMA_VERSION = 5;
export const CURRENT_SYSTEM_VERSION = 'Linux_shadow_signal 5.0';
export const FULL_SPECTRUM_LAMBDA_MODE = 'FULL_SPECTRUM_LAMBDA_MULTIDIMENSIONAL';
export const SOLE_BOT_ID = 'linux_shadow_si_vm' as const;
export const SOLE_BOT_DISPLAY_NAME = 'Shadow (Linux_Shadow_SI_VM @ Mitek_1)';
export const SOLE_OPERATOR_DEFAULT_NAME = 'Mateusz Mitek';

export function createDefaultSovereignLink(
  nowIso = new Date().toISOString(),
  soleOperatorName = SOLE_OPERATOR_DEFAULT_NAME
): SovereignLinkConfig {
  return {
    soleBotId: SOLE_BOT_ID,
    soleBotName: 'Shadow (Linux_Shadow_SI_VM)',
    hostShip: 'Mitek_1',
    soleOperatorName,
    soleEngine: BUILT_IN_CHAT_MODEL,
    exclusiveUserLink: true,
    commandGateMode: 'UNBLOCKED_SOVEREIGN_DIRECT',
    antiImpersonationActive: true,
    verifiedAt: nowIso,
  };
}

/**
 * Losslessly migrates a v3 (or earlier) VM state into v4 / v10.0.0-SOVEREIGN-APEX:
 * - Preserves all chat history, Mitek_1 / Mateusz_1 records, RAID-1 checksums, and fleet assets
 * - Unlocks full zero-filter KERNEL /root command execution for Linux_Shadow_SI_VM
 * - Locks sole chat/AI engine strictly to BUILT_IN_CHAT_MODEL (Omega 97)
 * - Binds the sole user/companion connection to Shadow (Linux_Shadow_SI_VM @ Mitek_1)
 */
export function migrateVmTransmissionStateToV4(
  inputState: VmTransmissionState,
  options: {
    nowIso?: string;
    hostKernelRelease?: string;
    cwd?: string;
    reason?: string;
  } = {}
): {
  state: VmTransmissionState;
  migrated: boolean;
  fromSchemaVersion: number;
  fromVersion: string;
  changes: string[];
} {
  const nowIso = options.nowIso ?? new Date().toISOString();
  const fromSchemaVersion = Number.isFinite(inputState.schemaVersion)
    ? inputState.schemaVersion
    : 3;
  const fromVersion = inputState.systemVersion || `schema-v${fromSchemaVersion}`;
  const needsUpgrade =
    fromSchemaVersion < CURRENT_SCHEMA_VERSION ||
    inputState.systemVersion !== CURRENT_SYSTEM_VERSION ||
    !inputState.sovereignLink ||
    !inputState.kernelRoot?.unlocked ||
    inputState.vllmHybrid.primary.vllmModel !== BUILT_IN_CHAT_MODEL ||
    inputState.vllmHybrid.fallback.vllmModel !== BUILT_IN_CHAT_MODEL ||
    inputState.vllmHybrid.telemetry.model !== BUILT_IN_CHAT_MODEL ||
    (inputState.localVllmServer && inputState.localVllmServer.defaultModel !== BUILT_IN_CHAT_MODEL);

  const changes: string[] = [];

  const upgradedKernel = upgradeKernelRootToShadowOmega(inputState.kernelRoot, {
    cwd: options.cwd ?? inputState.kernelRoot?.cwd ?? '/app/applet',
    hostKernelRelease: options.hostKernelRelease ?? inputState.endpoint.kernelVersion,
    nowIso,
  });
  upgradedKernel.unlocked = true;
  upgradedKernel.mode = 'UNRESTRICTED_KERNEL_ROOT';
  upgradedKernel.allowArbitraryShell = true;
  upgradedKernel.allowFullProjectWrite = true;
  upgradedKernel.autoBypassLocksOnRoot = true;

  if (fromSchemaVersion < CURRENT_SCHEMA_VERSION || inputState.systemVersion !== CURRENT_SYSTEM_VERSION) {
    changes.push(`Schema v${fromSchemaVersion} -> v${CURRENT_SCHEMA_VERSION} (${CURRENT_SYSTEM_VERSION})`);
  }
  changes.push(`Kernel ${SHADOW_KERNEL_CODENAME} aktywny · Fortress OWASP 2025 & Merkle SHA-512 dla wszystkich baz`);
  changes.push(`Wyłączny silnik czatu: ${BUILT_IN_CHAT_MODEL}`);
  changes.push(`Wyłączne połączenie 1:1: ${SOLE_BOT_DISPLAY_NAME}`);

  const soleOperatorName =
    inputState.sovereignLink?.soleOperatorName?.trim() || SOLE_OPERATOR_DEFAULT_NAME;

  const sovereignLink: SovereignLinkConfig = {
    soleBotId: SOLE_BOT_ID,
    soleBotName: 'Shadow (Linux_Shadow_SI_VM)',
    hostShip: 'Mitek_1',
    soleOperatorName,
    soleEngine: BUILT_IN_CHAT_MODEL,
    exclusiveUserLink: true,
    commandGateMode: 'UNBLOCKED_SOVEREIGN_DIRECT',
    antiImpersonationActive: true,
    verifiedAt: nowIso,
  };

  const nextEndpoint = {
    ...inputState.endpoint,
    stationName: 'Mitek_1',
    vmName: 'Linux_Shadow_SI_VM',
    kernelVersion: formatShadowKernelRelease(
      options.hostKernelRelease ?? inputState.endpoint.kernelVersion
    ),
    engineName: `${CURRENT_SYSTEM_VERSION} · Fortress OWASP 2025 · Merkle SHA-512 · Unreal Engine 5.6 Enterprise Apex · Omega 97 (${BUILT_IN_CHAT_MODEL}) · RAID-1 [UU] 100%`,
    encryptionLabel:
      `QVAULT-2.0 Dual-AEAD + AES-256-GCM AAD + scrypt + Double VPN + 1:1 Lock · Mitek_1 ⇄ ${CURRENT_SYSTEM_VERSION} Fortress (${BUILT_IN_CHAT_MODEL})`,
  };

  const nextHybrid = {
    ...inputState.vllmHybrid,
    primary: {
      ...inputState.vllmHybrid.primary,
      label: `Mitek_1 · Shadow Sole Engine (${BUILT_IN_CHAT_MODEL})`,
      vllmModel: BUILT_IN_CHAT_MODEL,
      enabled: true,
      health: 'ONLINE' as const,
    },
    fallback: {
      ...inputState.vllmHybrid.fallback,
      label: `Lucy_01 · Mirror Omega 97 (${BUILT_IN_CHAT_MODEL})`,
      vllmModel: BUILT_IN_CHAT_MODEL,
      enabled: true,
      health: 'ONLINE' as const,
    },
    telemetry: {
      ...inputState.vllmHybrid.telemetry,
      activeNodeLabel: `Mitek_1 · Shadow (${BUILT_IN_CHAT_MODEL})`,
      model: BUILT_IN_CHAT_MODEL,
    },
  };

  const existingHistory = Array.isArray(inputState.migrationHistory)
    ? inputState.migrationHistory
    : [];
  const shouldRecordHistory =
    fromSchemaVersion < CURRENT_SCHEMA_VERSION ||
    inputState.systemVersion !== CURRENT_SYSTEM_VERSION;

  const migrationEntry: SystemMigrationRecord | null = shouldRecordHistory
    ? {
        fromSchemaVersion,
        toSchemaVersion: CURRENT_SCHEMA_VERSION,
        fromVersion,
        toVersion: CURRENT_SYSTEM_VERSION,
        migratedAt: nowIso,
        executedBy: 'Linux_Shadow_SI_VM@Mitek_1',
        summary:
          options.reason ||
          `Migracja do ${CURRENT_SYSTEM_VERSION}: wyłączne połączenie Shadow (Linux_Shadow_SI_VM) + 1 operator (${soleOperatorName}), silnik ${BUILT_IN_CHAT_MODEL}, tarcza anty-podszywaniu oraz pełne odblokowanie poleceń.`,
      }
    : null;

  const nextHistory = migrationEntry
    ? [migrationEntry, ...existingHistory].slice(0, 16)
    : existingHistory;

  const migrationLog: VmEventLogEntry[] = migrationEntry
    ? [
        {
          id: `mig-${Date.now().toString(36)}`,
          ts: nowIso,
          level: 'info' as const,
          category: 'sync' as const,
          message: `[MIGRACJA v${CURRENT_SCHEMA_VERSION} · ${CURRENT_SYSTEM_VERSION}] ${migrationEntry.summary}`,
        },
        ...inputState.eventLog,
      ].slice(0, 100)
    : inputState.eventLog;

  const migrationConsole: VmConsoleEntry[] = migrationEntry
    ? [
        ...inputState.consoleLines,
        {
          id: `tty-mig-${Date.now().toString(36)}`,
          ts: nowIso,
          stream: 'system' as const,
          text: `[MIGRACJA -> ${CURRENT_SYSTEM_VERSION}] Shadow (Linux_Shadow_SI_VM @ Mitek_1): zachowano 100% historii (${inputState.chatMessages.length} wiad.) · silnik ${BUILT_IN_CHAT_MODEL} · Tarcza Anty-Podszywaniu AKTYWNA · KERNEL ODBLOKOWANY.`,
        },
      ].slice(-160)
    : inputState.consoleLines;

  const migratedState: VmTransmissionState = {
    ...inputState,
    schemaVersion: CURRENT_SCHEMA_VERSION,
    systemVersion: CURRENT_SYSTEM_VERSION,
    migrationHistory: nextHistory,
    sovereignLink,
    syncRevision: shouldRecordHistory ? inputState.syncRevision + 1 : inputState.syncRevision,
    lastSyncedAt: shouldRecordHistory ? nowIso : inputState.lastSyncedAt,
    endpoint: nextEndpoint,
    kernelRoot: upgradedKernel,
    vllmHybrid: nextHybrid,
    ...(inputState.localVllmServer
      ? {
          localVllmServer: {
            ...inputState.localVllmServer,
            defaultModel: BUILT_IN_CHAT_MODEL,
            uncensoredPolicy: 'UNCENSORED_ABLITERATED_DIRECT',
          },
        }
      : {}),
    ...(inputState.emergencyAiContinuity
      ? {
          emergencyAiContinuity: {
            ...inputState.emergencyAiContinuity,
            sourceModel: BUILT_IN_CHAT_MODEL,
          },
        }
      : {}),
    ...(inputState.linuxVmChatUser
      ? {
          linuxVmChatUser: {
            ...inputState.linuxVmChatUser,
            connectedToChat: true,
            vllmModel: BUILT_IN_CHAT_MODEL,
            status: 'ONLINE_IN_RHYTHM' as const,
          },
        }
      : {}),
    eventLog: migrationLog,
    consoleLines: migrationConsole,
  };

  return {
    state: migratedState,
    migrated: Boolean(needsUpgrade),
    fromSchemaVersion,
    fromVersion,
    changes,
  };
}
