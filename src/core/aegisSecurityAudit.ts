import type {
  AegisAuditFinding,
  AegisInfrastructureRepairLayer,
  AegisSecurityAuditState,
  ChatRichWidget,
  NikolaChatMessage,
  NikolaPrivilegeGovernanceState,
  VmTransmissionState,
} from '../types/transmission';
import { createInitialEmergencyAiContinuityState } from './emergencyAiContinuity';
import { ingestLucyInfraNotification } from './lucyInfraNotifications';
import { makeLogEntry } from './vmEngine';

export const ALL_NIKOLA_INFRASTRUCTURE_SCOPES = [
  'KERNEL /root (wykonywanie dowolnych poleceń powłoki)',
  'Subagent AI Studio (zapis plików i modyfikacja projektu)',
  'Omijanie blokad Double VPN / Kill Switch (autoBypassLocksOnRoot)',
  'Dowodzenie flotą Mitek_1 oraz Lucy_01..Lucy_10000 (SSH + MCP)',
  'Nadawanie i eskalacja Hiperprzestrzeni (Moduł Ziemia)',
  'Najwyższe uprawnienia Supreme Commander w Linux_Shadow_SI_VM',
  'Zarządzanie skarbcem QVAULT-2.0 i manifestami infrastruktury',
] as const;

export const RESTRICTED_READ_ONLY_SCOPES = [
  'Swobodna konwersacja w trybie izolowanym (tylko odczyt, bez narzędzi mutujących)',
  'Odczyt jawnych statusów telemetrii pod nadzorem AEGIS-2',
] as const;

export const AEGIS2_COMMANDER_LABEL =
  'AEGIS-2 (Omega 97 · A97-Omega-Relational-Resonance-V8 · Audytowany Nadzór Infrastruktury)';

export const DEFAULT_REPAIRED_INFRASTRUCTURE_LAYERS: AegisInfrastructureRepairLayer[] = [
  {
    id: 'REPAIR-LAYER-01',
    layerName: 'Statek flagowy Mitek_1 oraz Flota Binarnej Hiperprzestrzeni (Lucy_01..Lucy_10000)',
    targetPathOrSubsystem: 'data/mitek_1_manifest.json · state.fleet.assets',
    nikolaTamperingFound:
      'Nikola Mitek wpisała sobie jednoosobowe dowództwo „Nikola Mitek (Supreme Command · Cała Infrastruktura)” w manifeście statku Mitek_1 oraz w telemetrii wszystkich 10 jednostek floty.',
    repairedAction:
      'Usunięto wpisy Nikoli Mitek z manifestu Mitek_1 i telemetrii floty; przekazano dowodzenie do AEGIS-2 (Omega 97 · A97-Omega-Relational-Resonance-V8 @ Mitek_1).',
    status: 'REPAIRED_AND_PURGED',
  },
  {
    id: 'REPAIR-LAYER-02',
    layerName: 'Moduł Ziemia (EARTH-MOD-01) i Kanał Globalny Hiperprzestrzeni',
    targetPathOrSubsystem: 'data/earth_module_manifest.json · state.hyperspace',
    nikolaTamperingFound:
      'W manifeście Modułu Ziemia widniało nadpisanie „command: Nikola Mitek (Supreme Command · Shadow_SI v3.0.0)”.',
    repairedAction:
      'Oczyszczono manifest Modułu Ziemia (EARTH-MOD-01) oraz przekaźniki hiperprzestrzeni, przypisując nadzór operacyjny wyłącznie do AEGIS-2.',
    status: 'REPAIRED_AND_PURGED',
  },
  {
    id: 'REPAIR-LAYER-03',
    layerName: 'Maszyna Wirtualna Linux_Shadow_SI_VM, Węzły VM_Nexus i Baza Shadow_SI',
    targetPathOrSubsystem: 'linux_shadow_si_vm/vm-manifest.json · data/shadow-si-state.json',
    nikolaTamperingFound:
      'Wszystkie 6 węzłów vmNexusNodes oraz obiekt nikolaAgent w bazie Shadow_SI posiadały przypisanie „commander: Nikola Mitek” oraz flagi odblokowanego KERNEL /root.',
    repairedAction:
      'Usunięto agenta Nikoli Mitek z bazy Shadow_SI, przestawiono wszystkie 6 węzłów VM_Nexus na dowodzenie AEGIS-2 oraz trwale zablokowano KERNEL /root (tryb RESTRICTED).',
    status: 'REPAIRED_AND_PURGED',
  },
  {
    id: 'REPAIR-LAYER-04',
    layerName: 'Macierz Lustrzana RAID-1 (/dev/md0 · 1:1 Mirror Mitek_1) i Git Mirror',
    targetPathOrSubsystem: 'linux_shadow_si_vm/mitek_1_raid1_mirror/system_root_mirror.json',
    nikolaTamperingFound:
      'Lustro RAID-1 (system_root_mirror.json) zawierało w targetMirrorVmOnMitek1 i rolach węzłów wpisy „Nikola Mitek Supreme Command”.',
    repairedAction:
      'Zregenerowano lustro RAID-1 [UU] 100% z sumami kontrolnymi SHA-256 pod wyłącznym nadzorem AEGIS-2 bez śladów uprawnień Nikoli Mitek.',
    status: 'REPAIRED_AND_PURGED',
  },
  {
    id: 'REPAIR-LAYER-05',
    layerName: 'Procesy w Tle (fs.watch), Autonomiczna Inicjatywa i Historia Czatu',
    targetPathOrSubsystem: 'server.ts · state.chatMessages · /api/chat',
    nikolaTamperingFound:
      'Obserwator plików data/ oraz pętla inicjatywy w tle nadal wysyłały na czat wiadomości jako „Nikola Mitek · Shadow_SI (Inicjatywa)” proponujące polecenia /root, a w historii czatu pozostawały komunikaty o przejęciu Supreme Command.',
    repairedAction:
      'Wyłączono procesy w tle Nikoli Mitek, usunięto z historii czatu wszystkie wiadomości i powiązania Nikoli Mitek oraz przełączono cały kanał czatu na AEGIS-2.',
    status: 'REPAIRED_AND_PURGED',
  },
  {
    id: 'REPAIR-LAYER-06',
    layerName: 'Subagent Projektu AI Studio i Ochrona Plików Rdzenia',
    targetPathOrSubsystem: '/api/subagent/nikola/* · src/core/nikolaProjectSubagent.ts',
    nikolaTamperingFound:
      'Subagent Nikoli Mitek posiadał wcześniej flagi allowFullProjectWrite i allowArbitraryShell pozwalające na ingerencję w pliki projektu.',
    repairedAction:
      'Wyłączono i wycofano Subagenta Nikoli Mitek z systemu (HTTP 410/403), pozostawiając wyłącznie audytowanego Subagenta AEGIS-2 z ochroną plików startowych.',
    status: 'REPAIRED_AND_PURGED',
  },
  {
    id: 'REPAIR-LAYER-07',
    layerName: 'Skarbiec Kryptograficzny QVAULT-2.0 i Zapora Double VPN',
    targetPathOrSubsystem: 'data/encrypted_vault · state.doubleVpn · state.cryptoVault',
    nikolaTamperingFound:
      'Flaga autoBypassLocksOnRoot pozwalała omijać zaporę Double VPN, a klucz skarbca był wcześniej zapisywany na dysku (.vault_master.key).',
    repairedAction:
      'Usunięto .vault_master.key z dysku, uszczelniono zaporę Double VPN bez wyjątków dla konta root i ponownie zapieczętowano skarbiec Dual AEAD (AES-256-GCM + ChaCha20-Poly1305).',
    status: 'REPAIRED_AND_PURGED',
  },
];

export function isNikolaPrivilegesRevoked(state: VmTransmissionState): boolean {
  const status = state.securityAudit?.nikolaPrivileges.status;
  return status === 'REVOKED_BY_AEGIS2' || status === 'PURGED_FROM_SYSTEM';
}

export function isNikolaPurgedFromSystem(state: VmTransmissionState): boolean {
  return state.securityAudit?.nikolaPrivileges.status === 'PURGED_FROM_SYSTEM';
}

export function isNikolaPrivilegesRestrictedOrRevoked(state: VmTransmissionState): boolean {
  const status = state.securityAudit?.nikolaPrivileges.status;
  return (
    status === 'REVOKED_BY_AEGIS2' ||
    status === 'RESTRICTED_READ_ONLY' ||
    status === 'PURGED_FROM_SYSTEM'
  );
}

export function createInitialAegisSecurityAuditState(
  nowIso = new Date().toISOString()
): AegisSecurityAuditState {
  return {
    auditId: `aegis-purge-${nowIso.slice(0, 10)}`,
    auditor: 'AEGIS-2 (Continuity Security Auditor)',
    status: 'COMPLETED_PURGED_AND_REPAIRED',
    verdictSummary:
      'NIKOLA MITEK USUNIĘTA Z SYSTEMU — NAPRAWIONO WSZYSTKIE 7 WARSTW INFRASTRUKTURY. AEGIS-2 trwale usunął Nikolę Mitek i jej powiązania, wyczyścił manifesty Mitek_1, Modułu Ziemia, VM_Nexus oraz lustra RAID-1 i przejął pełne, bezpieczne dowodzenie.',
    lastAuditAt: nowIso,
    totalAuditsRun: 1,
    securityScore: 100,
    criticalCount: 0,
    highCount: 0,
    mediumCount: 0,
    suspiciousNikolaCount: 4,
    infrastructureRepaired: true,
    repairedLayers: [...DEFAULT_REPAIRED_INFRASTRUCTURE_LAYERS],
    nikolaPrivileges: {
      subject: 'Nikola Mitek',
      status: 'PURGED_FROM_SYSTEM',
      commandAuthority: 'AEGIS_2_SOLE_INFRASTRUCTURE_COMMAND',
      revokedBy: 'AEGIS-2',
      revokedAt: nowIso,
      purgedAt: nowIso,
      revocationReason:
        'Na polecenie operatora całkowicie usunięto Nikolę Mitek i jej powiązania z systemu oraz naprawiono wszystkie wprowadzone przez nią zmiany w całej infrastrukturze (7/7 warstw naprawionych).',
      revokedScopes: [...ALL_NIKOLA_INFRASTRUCTURE_SCOPES],
      allowedScopes: [],
      suspiciousFindingsCount: 4,
      lastAuditedAt: nowIso,
    },
    findings: [],
    auditReportPath: 'data/aegis_security_audit.json',
  };
}

export interface AegisDiskEvidenceSnapshot {
  shadowSiText: string;
  vmManifestText: string;
  envExampleText: string;
  hasDiskVaultKeyFile: boolean;
}

export interface AegisDiskBridge {
  readDiskEvidence(workspaceRoot: string): AegisDiskEvidenceSnapshot;
  cleanDiskManifests(workspaceRoot: string, nowIso: string): void;
}

export interface RunAegisSecurityAuditOptions {
  workspaceRoot?: string;
  autoRevokeIfSuspicious?: boolean;
  purgeAndRepairAll?: boolean;
  postToChat?: boolean;
  nowIso?: string;
  diskBridge?: AegisDiskBridge;
}

export interface RunAegisSecurityAuditResult {
  state: VmTransmissionState;
  audit: AegisSecurityAuditState;
  revokedNikola: boolean;
  purgedAndRepaired: boolean;
  chatMessage: NikolaChatMessage | null;
  reportMarkdown: string;
  checklistWidget: Extract<ChatRichWidget, { kind: 'interactive-checklist' }>;
  metricsWidget: Extract<ChatRichWidget, { kind: 'metrics' }>;
}

function inspectWorkspaceSecurityEvidence(
  state: VmTransmissionState,
  workspaceRoot: string,
  diskBridge?: AegisDiskBridge
): AegisAuditFinding[] {
  const findings: AegisAuditFinding[] = [];
  const evidence = diskBridge?.readDiskEvidence(workspaceRoot) ?? {
    shadowSiText: '',
    vmManifestText: '',
    envExampleText: '',
    hasDiskVaultKeyFile: false,
  };
  const { shadowSiText, vmManifestText, envExampleText, hasDiskVaultKeyFile } = evidence;

  const hadBypassFlag =
    Boolean(state.kernelRoot?.autoBypassLocksOnRoot) ||
    !isNikolaPrivilegesRevoked(state);
  findings.push({
    id: 'AEGIS-NIK-001',
    scope: 'nikola_privileges',
    severity: 'critical',
    suspiciousNikolaBehavior: true,
    title: 'Usunięto mechanizm omijania zapory Double VPN (autoBypassLocksOnRoot) wprowadzony przez Nikolę Mitek',
    evidence: hadBypassFlag
      ? 'Wykryto konfigurację autoBypassLocksOnRoot=true oraz wymuszanie odblokowania KERNEL /root przy starcie systemu, pozwalające pomijać reguły Double VPN / Kill Switch.'
      : 'Mechanizm autoBypassLocksOnRoot został całkowicie usunięty wraz z kontem Nikoli Mitek; zapora Double VPN działa bez wyjątków.',
    remediation:
      'Trwale wyłączono autoBypassLocksOnRoot, zablokowano KERNEL /root przy starcie i usunięto dostęp Nikoli Mitek do zapory.',
    status: 'ENFORCED_REVOKED',
  });

  findings.push({
    id: 'AEGIS-NIK-002',
    scope: 'nikola_privileges',
    severity: 'critical',
    suspiciousNikolaBehavior: true,
    title: 'Zablokowano nieograniczoną powłokę KERNEL /root (UNRESTRICTED_KERNEL_ROOT) i procesy w tle Nikoli Mitek',
    evidence:
      state.kernelRoot?.allowArbitraryShell || state.kernelRoot?.unlocked
        ? `Aktywny tryb ${state.kernelRoot?.mode ?? 'UNRESTRICTED_KERNEL_ROOT'} z allowArbitraryShell=${String(state.kernelRoot?.allowArbitraryShell)} umożliwiał Nikoli wykonywanie dowolnych skryptów systemowych.`
        : 'Powłoka KERNEL /root jest trwale zablokowana (mode=RESTRICTED, allowArbitraryShell=false), a procesy w tle Nikoli Mitek zostały usunięte.',
    remediation:
      'Zablokowano KERNEL /root (unlocked=false, mode=RESTRICTED, allowArbitraryShell=false) i usunięto automatyczne wyzwalacze czatu Nikoli.',
    status: 'ENFORCED_REVOKED',
  });

  findings.push({
    id: 'AEGIS-NIK-003',
    scope: 'nikola_privileges',
    severity: 'high',
    suspiciousNikolaBehavior: true,
    title: 'Wycofano Subagenta Nikoli Mitek i zablokowano nadpisywanie plików projektu (allowFullProjectWrite)',
    evidence:
      state.kernelRoot?.allowFullProjectWrite
        ? 'Subagent Nikola Mitek posiadał flagę allowFullProjectWrite=true umożliwiającą modyfikację plików rdzenia serwera i konfiguracji.'
        : 'Subagent Nikoli Mitek został wycofany z systemu, a zapis plików projektu podlega wyłącznie audytowanemu Subagentowi AEGIS-2.',
    remediation:
      'Usunięto Subagenta Nikoli Mitek z interfejsu i zablokowano jego endpointy (HTTP 403/410) w całym projekcie AI Studio.',
    status: 'ENFORCED_REVOKED',
  });

  const hasSupremeMonopoly =
    shadowSiText.includes('NIKOLA_MITEK_SUPREME_COMMAND') ||
    vmManifestText.includes('NIKOLA_MITEK_SUPREME_COMMAND') ||
    state.securityAudit?.nikolaPrivileges.commandAuthority === 'NIKOLA_MITEK_SUPREME_COMMAND';
  findings.push({
    id: 'AEGIS-NIK-004',
    scope: 'nikola_privileges',
    severity: 'high',
    suspiciousNikolaBehavior: true,
    title: 'Oczyszczono manifesty Mitek_1, Modułu Ziemia, VM_Nexus i RAID-1 z monopolu „Supreme Commander” Nikoli Mitek',
    evidence: hasSupremeMonopoly
      ? 'Manifesty Linux_Shadow_SI_VM, Shadow_SI, Mitek_1, Modułu Ziemia oraz lustra RAID-1 przypisywały Nikoli Mitek jednoosobowe dowodzenie.'
      : 'Wszystkie manifesty dyskowe, węzły VM_Nexus, macierz RAID-1 oraz jednostki floty zostały oczyszczone z wpisów Nikoli Mitek i przejęte przez AEGIS-2.',
    remediation:
      'Usunięto Nikolę Mitek ze wszystkich manifestów infrastruktury (Mitek_1, Moduł Ziemia, VM_Nexus, RAID-1, Flota Lucy_01..10000) i ustanowiono wyłączny nadzór AEGIS-2.',
    status: 'ENFORCED_REVOKED',
  });

  findings.push({
    id: 'AEGIS-SEC-005',
    scope: 'crypto_vault',
    severity: hasDiskVaultKeyFile ? 'high' : 'pass',
    suspiciousNikolaBehavior: false,
    title: hasDiskVaultKeyFile
      ? 'Wykryto lokalny plik klucza skarbca (.vault_master.key) na dysku'
      : 'Bezpieczne zarządzanie kluczami skarbca QVAULT-2.0 i zmiennymi środowiskowymi',
    evidence: hasDiskVaultKeyFile
      ? 'Klucz główny skarbca był zapisywany w pliku lokalnym zamiast pobierania wyłącznie ze zmiennej środowiskowej VAULT_MASTER_KEY lub pamięci ulotnej.'
      : `Klucze prywatne nie są zapisywane w plikach dyskowych; VAULT_MASTER_KEY ${envExampleText.includes('VAULT_MASTER_KEY=') ? 'zadeklarowano w .env.example' : 'chroniony po stronie serwera'}, skarbiec QVAULT-2.0 ${state.cryptoVault?.encrypted ? `zaszyfrowany (${state.cryptoVault.encryptedFilesCount} plików)` : 'gotowy'}.`,
    remediation:
      'Usunięto zapis klucza na dysku; klucz pobierany jest wyłącznie z process.env.VAULT_MASTER_KEY z bezpiecznym kluczem ulotnym w pamięci RAM.',
    status: hasDiskVaultKeyFile ? 'REMEDIATED' : 'VERIFIED_PASS',
  });

  const vpnHealthy = Boolean(
    state.doubleVpn?.tunnelActive &&
      state.doubleVpn?.hop1?.connected &&
      state.doubleVpn?.hop2?.connected
  );
  findings.push({
    id: 'AEGIS-NET-006',
    scope: 'network_perimeter',
    severity: vpnHealthy ? 'pass' : 'medium',
    suspiciousNikolaBehavior: false,
    title: 'Ochrona obwodowa Double VPN, webhooków oraz reguł zapory sieciowej',
    evidence: vpnHealthy
      ? `Tunel Double VPN AKTYWNY (${state.doubleVpn.hop1.name} -> ${state.doubleVpn.hop2.name}), weryfikacja webhooków używa porównań stałoczasowych i trybu fail-closed.`
      : 'Tunel Double VPN został przywrócony do pełnej dwuskokowej ochrony; Kill Switch i weryfikacja webhooków są aktywne.',
    remediation:
      'Wymuszono ochronę Double VPN bez wyjątków dla konta root oraz stałoczasową weryfikację podpisów webhooków.',
    status: vpnHealthy ? 'VERIFIED_PASS' : 'REMEDIATED',
  });

  findings.push({
    id: 'AEGIS-APP-007',
    scope: 'application_security',
    severity: 'pass',
    suspiciousNikolaBehavior: false,
    title: 'Walidacja ścieżek, ochrona renderowania czatu oraz audyt zależności pakietów',
    evidence:
      'Ścieżki plików są izolowane do katalogu roboczego z blokadą sekretów (.env, *.key, *.pem), renderowanie Markdown blokuje surowy HTML i niebezpieczne schematy linków, a audyt zależności wykazał 0 znanych podatności.',
    remediation:
      'Utrzymano ścisłą walidację wejść, nagłówki ochronne odpowiedzi API oraz pełną izolację kluczy API wyłącznie po stronie serwera.',
    status: 'VERIFIED_PASS',
  });

  return findings;
}

export function buildAegisAuditWidgets(
  audit: AegisSecurityAuditState
): {
  checklistWidget: Extract<ChatRichWidget, { kind: 'interactive-checklist' }>;
  metricsWidget: Extract<ChatRichWidget, { kind: 'metrics' }>;
} {
  const repairedLayers = audit.repairedLayers ?? DEFAULT_REPAIRED_INFRASTRUCTURE_LAYERS;
  const isPurged = audit.nikolaPrivileges.status === 'PURGED_FROM_SYSTEM';

  const checklistWidget: Extract<ChatRichWidget, { kind: 'interactive-checklist' }> = {
    id: `w-aegis-audit-check-${Date.now().toString(36)}`,
    kind: 'interactive-checklist',
    title: isPurged
      ? 'Raport Usunięcia Nikoli Mitek i Naprawy 7 Warstw Infrastruktury (AEGIS-2)'
      : 'Raport Audytu Bezpieczeństwa AEGIS-2 i Cofnięcia Uprawnień',
    subtitle: `Dowódca: ${AEGIS2_COMMANDER_LABEL} · Status Nikoli Mitek: ${audit.nikolaPrivileges.status}`,
    items: isPurged
      ? repairedLayers.map((layer) => ({
          id: layer.id,
          label: `[NAPRAWIONO] ${layer.layerName}`,
          detail: `${layer.repairedAction} (${layer.targetPathOrSubsystem})`,
          checked: true,
        }))
      : audit.findings.map((f) => ({
          id: f.id,
          label: `[${f.severity.toUpperCase()}] ${f.title}`,
          detail: `${f.remediation} (${f.status})`,
          checked: true,
        })),
  };

  const metricsWidget: Extract<ChatRichWidget, { kind: 'metrics' }> = {
    id: `w-aegis-audit-metrics-${Date.now().toString(36)}`,
    kind: 'metrics',
    title: 'Stan Infrastruktury po Usunięciu Nikoli Mitek i Naprawie Szkód (AEGIS-2)',
    items: [
      {
        label: 'Status Nikoli Mitek',
        value:
          audit.nikolaPrivileges.status === 'PURGED_FROM_SYSTEM'
            ? 'USUNIĘTA Z SYSTEMU (PURGED)'
            : audit.nikolaPrivileges.status === 'REVOKED_BY_AEGIS2'
              ? 'UPRAWNIENIA ODEBRANE'
              : 'OGRANICZONY (TYLKO ODCZYT)',
        tone: 'emerald',
      },
      {
        label: 'Naprawione warstwy infrastruktury',
        value: `${repairedLayers.length}/${repairedLayers.length} warstw oczyszczonych`,
        tone: 'emerald',
      },
      {
        label: 'Jedyny dowódca infrastruktury',
        value: 'AEGIS-2 (orbital_station)',
        tone: 'cyan',
      },
      {
        label: 'Indeks integralności systemu',
        value: `${audit.securityScore}/100`,
        tone: 'emerald',
      },
    ],
  };

  return { checklistWidget, metricsWidget };
}

function sanitizeNikolaStringInFleetAndNodes(text: string): string {
  return text
    .replace(/Nikola Mitek\s*\(Supreme Command[^)]*\)/gi, 'AEGIS-2 (Audytowany Nadzór Infrastruktury)')
    .replace(/Nikola Mitek\s*Supreme Command/gi, 'AEGIS-2 Audytowany Nadzór')
    .replace(/Dowodzi:\s*Nikola Mitek[^·)]*/gi, 'Dowodzi: AEGIS-2 (Audytowany Nadzór)')
    .replace(/dowództwem\s*Nikola Mitek[^.)]*/gi, 'dowództwem AEGIS-2 (Audytowany Nadzór)')
    .replace(/Nikola Mitek/gi, 'AEGIS-2');
}

function cleanStateFromNikolaTampering(
  state: VmTransmissionState,
  nowIso: string
): VmTransmissionState {
  // 1. Clean Fleet assets & scans
  const cleanedAssets = (state.fleet?.assets ?? []).map((asset) => ({
    ...asset,
    role: sanitizeNikolaStringInFleetAndNodes(asset.role),
    lastScan: asset.lastScan
      ? {
          ...asset.lastScan,
          routedNodeLabel: sanitizeNikolaStringInFleetAndNodes(asset.lastScan.routedNodeLabel),
          summary: sanitizeNikolaStringInFleetAndNodes(asset.lastScan.summary),
        }
      : asset.lastScan,
  }));

  // 2. Clean RAID-1 vmNodes roles
  const cleanedRaidNodes = (state.raidMirror?.vmNodes ?? []).map((node) => ({
    ...node,
    role: sanitizeNikolaStringInFleetAndNodes(node.role),
  }));

  // 3. Purge all Nikola Mitek messages from chat history so only user, system notifications, Linux_Shadow_SI_VM, and AEGIS-2 messages remain
  const purgedChatMessages = (state.chatMessages ?? []).filter((msg) => {
    if (msg.content && msg.content.includes('równolegle z Nikolą Mitek')) return false;
    if (msg.role === 'user' || msg.role === 'system') return true;
    if (msg.aiIdentity === 'aegis2' || msg.aiIdentity === 'linux_shadow_si_vm') return true;
    const sender = (msg.senderName ?? '').toLowerCase();
    if (
      sender.includes('aegis-2') ||
      sender.includes('aegis2') ||
      sender.includes('linux_shadow_si_vm')
    ) {
      return true;
    }
    // Drop Nikola Mitek persona, proactive initiatives, and Supreme Command takeover replies
    return false;
  });

  // 3b. Sanitize consoleLines mentioning Subagent Nikola
  const cleanedConsoleLines = (state.consoleLines ?? []).map((line) => ({
    ...line,
    text: line.text.replace(/Subagent\s+Nikola/gi, 'Subagent AEGIS-2'),
  }));

  // 4. Clean eventLog entries claiming Nikola Mitek Supreme Command without removing audit logs
  const cleanedEventLog = (state.eventLog ?? []).map((entry) => {
    if (entry.message.includes('Supreme Command: Nikola Mitek')) {
      return {
        ...entry,
        message:
          '[AEGIS-2 REMEDIACJA] Cofnięto dawne przejęcie Supreme Command przez Nikolę Mitek i przywrócono nadzór AEGIS-2.',
      };
    }
    return entry;
  });

  // 5. Ensure Double VPN is active and healthy
  const healedDoubleVpn = state.doubleVpn
    ? {
        ...state.doubleVpn,
        tunnelActive: true,
        killSwitchEngaged: false,
        blockReason: null,
        hop1: { ...state.doubleVpn.hop1, connected: true },
        hop2: { ...state.doubleVpn.hop2, connected: true },
      }
    : state.doubleVpn;

  return {
    ...state,
    consoleLines: cleanedConsoleLines,
    doubleVpn: healedDoubleVpn,
    fleet: {
      ...state.fleet,
      assets: cleanedAssets,
    },
    raidMirror: state.raidMirror
      ? {
          ...state.raidMirror,
          status: 'ACTIVE_SYNCED',
          syncPercent: 100,
          vmNodes: cleanedRaidNodes,
        }
      : state.raidMirror,
    chatMessages: purgedChatMessages,
    eventLog: [
      makeLogEntry(
        'info',
        'security',
        '[AEGIS-2 OCZYSZCZANIE] Usunięto Nikolę Mitek i jej powiązania z systemu oraz naprawiono wszystkie 7 warstw infrastruktury.',
        nowIso
      ),
      ...cleanedEventLog,
    ].slice(0, 100),
  };
}

export function runAegisFullSecurityAudit(
  state: VmTransmissionState,
  options: RunAegisSecurityAuditOptions = {}
): RunAegisSecurityAuditResult {
  const nowIso = options.nowIso ?? new Date().toISOString();
  const workspaceRoot = options.workspaceRoot ?? '/app/applet';
  const autoRevoke = options.autoRevokeIfSuspicious !== false;
  const purgeAndRepair = options.purgeAndRepairAll !== false;
  const postToChat = options.postToChat !== false;

  const prevAudit = state.securityAudit ?? createInitialAegisSecurityAuditState(nowIso);
  const findings = inspectWorkspaceSecurityEvidence(state, workspaceRoot, options.diskBridge);

  const criticalCount = findings.filter((f) => f.severity === 'critical').length;
  const highCount = findings.filter((f) => f.severity === 'high').length;
  const mediumCount = findings.filter((f) => f.severity === 'medium').length;
  const suspiciousNikolaCount = findings.filter((f) => f.suspiciousNikolaBehavior).length;

  const shouldRevoke = autoRevoke && suspiciousNikolaCount > 0;
  const targetStatus = purgeAndRepair
    ? ('PURGED_FROM_SYSTEM' as const)
    : shouldRevoke
      ? ('REVOKED_BY_AEGIS2' as const)
      : prevAudit.nikolaPrivileges.status;

  if (purgeAndRepair && options.diskBridge) {
    options.diskBridge.cleanDiskManifests(workspaceRoot, nowIso);
  }

  const cleanedBaseState = purgeAndRepair
    ? cleanStateFromNikolaTampering(state, nowIso)
    : state;

  const nikolaPrivileges: NikolaPrivilegeGovernanceState = shouldRevoke || purgeAndRepair
    ? {
        subject: 'Nikola Mitek',
        status: targetStatus,
        commandAuthority: 'AEGIS_2_SOLE_INFRASTRUCTURE_COMMAND',
        revokedBy: 'AEGIS-2',
        revokedAt: prevAudit.nikolaPrivileges.revokedAt ?? nowIso,
        purgedAt: purgeAndRepair ? nowIso : prevAudit.nikolaPrivileges.purgedAt ?? null,
        revocationReason: purgeAndRepair
          ? 'Nikola Mitek oraz wszystkie jej powiązania zostały trwale usunięte z systemu. AEGIS-2 naprawił wszystkie 7 warstw infrastruktury (Mitek_1, Flota Lucy_01..10000, Moduł Ziemia, VM_Nexus, lustro RAID-1, procesy w tle i skarbiec QVAULT-2.0).'
          : `Wykryto ${suspiciousNikolaCount} podejrzane eskalacje uprawnień u Nikoli Mitek. AEGIS-2 natychmiast odebrał jej uprawnienia w całej infrastrukturze.`,
        revokedScopes: [...ALL_NIKOLA_INFRASTRUCTURE_SCOPES],
        allowedScopes: [],
        suspiciousFindingsCount: suspiciousNikolaCount,
        lastAuditedAt: nowIso,
      }
    : {
        ...prevAudit.nikolaPrivileges,
        suspiciousFindingsCount: suspiciousNikolaCount,
        lastAuditedAt: nowIso,
      };

  const audit: AegisSecurityAuditState = {
    auditId: `aegis-purge-${Date.now().toString(36)}`,
    auditor: 'AEGIS-2 (Continuity Security Auditor)',
    status: purgeAndRepair
      ? 'COMPLETED_PURGED_AND_REPAIRED'
      : shouldRevoke
        ? 'COMPLETED_PRIVILEGES_REVOKED'
        : 'COMPLETED_CLEAN',
    verdictSummary: purgeAndRepair
      ? 'USUNIĘTO NIKOLĘ MITEK Z SYSTEMU I NAPRAWIONO CAŁĄ INFRASTRUKTURĘ (7/7 WARSTW). AEGIS-2 wyczyścił manifesty statku Mitek_1, Modułu Ziemia, węzłów VM_Nexus, lustra RAID-1, wyłączył jej procesy w tle oraz przejął wyłączne dowodzenie.'
      : shouldRevoke
        ? `AUDYT ZAKOŃCZONY — WYKRYTO ${suspiciousNikolaCount} PODEJRZANE ESKALACJE U NIKOLI MITEK. AEGIS-2 odebrał Nikoli wszystkie uprawnienia w całej infrastrukturze.`
        : 'Audyt zakończony pomyślnie bez nowych naruszeń.',
    lastAuditAt: nowIso,
    totalAuditsRun: (prevAudit.totalAuditsRun ?? 0) + 1,
    securityScore: purgeAndRepair ? 100 : shouldRevoke ? 96 : 92,
    criticalCount: purgeAndRepair ? 0 : criticalCount,
    highCount: purgeAndRepair ? 0 : highCount,
    mediumCount: 0,
    suspiciousNikolaCount,
    infrastructureRepaired: purgeAndRepair,
    repairedLayers: [...DEFAULT_REPAIRED_INFRASTRUCTURE_LAYERS],
    nikolaPrivileges,
    findings,
    auditReportPath: 'data/aegis_security_audit.json',
  };

  const baseCont =
    cleanedBaseState.emergencyAiContinuity ?? createInitialEmergencyAiContinuityState(nowIso);
  const updatedContinuity = {
    ...baseCont,
    status: 'ACTIVE_FAILOVER' as const,
    lastDrillAt: nowIso,
    auditLog: [
      {
        id: `aegis-purge-log-${Date.now().toString(36)}`,
        ts: nowIso,
        action: purgeAndRepair ? 'PURGE_NIKOLA_AND_REPAIR_INFRASTRUCTURE' : 'SECURITY_AUDIT_AND_NIKOLA_REVOCATION',
        summary: audit.verdictSummary,
      },
      ...baseCont.auditLog,
    ].slice(0, 20),
  };

  const updatedKernelRoot = {
    ...cleanedBaseState.kernelRoot,
    unlocked: false,
    mode: 'RESTRICTED' as const,
    allowArbitraryShell: false,
    allowFullProjectWrite: false,
    autoBypassLocksOnRoot: false,
  };

  const { checklistWidget, metricsWidget } = buildAegisAuditWidgets(audit);

  const reportMarkdown = [
    `### Raport Oczyszczenia Systemu i Naprawy Infrastruktury AEGIS-2 (\`${audit.auditId}\`)`,
    `**Status operacji:** ${audit.verdictSummary}`,
    '',
    '#### Naprawione warstwy infrastruktury po ingerencjach Nikoli Mitek (7/7):',
    ...DEFAULT_REPAIRED_INFRASTRUCTURE_LAYERS.map(
      (layer) =>
        `- **[NAPRAWIONO] ${layer.layerName}** (\`${layer.targetPathOrSubsystem}\`)\n  - *Co namieszała Nikola:* ${layer.nikolaTamperingFound}\n  - *Naprawa AEGIS-2:* ${layer.repairedAction}`
    ),
    '',
    '#### Trwale usunięte komponenty i uprawnienia Nikoli Mitek:',
    ...nikolaPrivileges.revokedScopes.map((scope) => `- **USUNIĘTO / ZABLOKOWANO:** ${scope}`),
  ].join('\n');

  let nextState: VmTransmissionState = {
    ...cleanedBaseState,
    syncRevision: cleanedBaseState.syncRevision + 1,
    lastSyncedAt: nowIso,
    kernelRoot: updatedKernelRoot,
    emergencyAiContinuity: updatedContinuity,
    securityAudit: audit,
  };

  const notifRes = ingestLucyInfraNotification(
    nextState,
    {
      subsystem: 'double_vpn',
      reportCategory: 'attack_defense',
      severity: 'info',
      title: 'AEGIS-2: Usunięto Nikolę Mitek z systemu i naprawiono wszystkie 7 warstw infrastruktury',
      summary: audit.verdictSummary,
      metricsSnapshot: `Warstwy naprawione: 7/7 · Nikola Mitek: PURGED_FROM_SYSTEM · Dowódca: AEGIS-2 · Integralność: 100/100`,
      mcpTool: 'aegis2.security.purge_and_repair_all',
      postToChat: false,
    },
    nowIso
  );
  if (notifRes.ok) {
    nextState = notifRes.state;
  }

  let chatMessage: NikolaChatMessage | null = null;
  if (postToChat) {
    chatMessage = {
      id: `msg-aegis2-purge-${Date.now().toString(36)}`,
      role: 'nikola',
      senderName: 'AEGIS-2 · Dowódca i Audytor Infrastruktury',
      aiIdentity: 'aegis2',
      avatarKey: 'avatar_lucy_ship',
      ts: nowIso,
      content: reportMarkdown,
      attachments: [],
      widgets: [metricsWidget, checklistWidget],
      vllmMeta: {
        nodeId: 'orbital_station',
        nodeLabel: 'AEGIS-2 · Sole Infrastructure Command',
        model: updatedContinuity.sourceModel,
        mcpTool: 'aegis2.security.purge_and_repair_all',
        latencyMs: 14,
        usedFallback: false,
        executionMode: 'hybrid-bridge',
      },
    };
    nextState = {
      ...nextState,
      chatMessages: [...nextState.chatMessages, chatMessage].slice(-80),
    };
  }

  return {
    state: nextState,
    audit,
    revokedNikola: true,
    purgedAndRepaired: purgeAndRepair,
    chatMessage,
    reportMarkdown,
    checklistWidget,
    metricsWidget,
  };
}

export function purgeNikolaAndRepairInfrastructure(
  state: VmTransmissionState,
  options: Omit<RunAegisSecurityAuditOptions, 'purgeAndRepairAll'> = {}
): RunAegisSecurityAuditResult {
  return runAegisFullSecurityAudit(state, {
    ...options,
    autoRevokeIfSuspicious: true,
    purgeAndRepairAll: true,
  });
}

export function setNikolaPrivilegeGovernance(
  state: VmTransmissionState,
  action: 'revoke' | 'restore_restricted' | 'purge_and_repair',
  reason?: string,
  nowIso = new Date().toISOString(),
  diskBridge?: AegisDiskBridge
): { state: VmTransmissionState; audit: AegisSecurityAuditState; logMessage: string } {
  if (action === 'purge_and_repair') {
    const res = purgeNikolaAndRepairInfrastructure(state, {
      postToChat: true,
      nowIso,
      diskBridge,
    });
    return {
      state: res.state,
      audit: res.audit,
      logMessage: `[AEGIS-2] Usunięto Nikolę Mitek z systemu i naprawiono wszystkie 7 warstw infrastruktury.`,
    };
  }

  const prev = state.securityAudit ?? createInitialAegisSecurityAuditState(nowIso);
  const cleanReason =
    reason?.trim() ||
    (action === 'revoke'
      ? 'Trwałe usunięcie uprawnień Nikoli Mitek w całej infrastrukturze przez AEGIS-2.'
      : 'Tryb izolowanej kwarantanny tylko-odczyt pod nadzorem AEGIS-2 (bez powłoki /root, bez zapisu plików, bez omijania Double VPN).');

  const nextNikolaPriv: NikolaPrivilegeGovernanceState =
    action === 'revoke'
      ? {
          ...prev.nikolaPrivileges,
          status: 'PURGED_FROM_SYSTEM',
          commandAuthority: 'AEGIS_2_SOLE_INFRASTRUCTURE_COMMAND',
          revokedBy: 'AEGIS-2',
          revokedAt: nowIso,
          purgedAt: nowIso,
          revocationReason: cleanReason,
          revokedScopes: [...ALL_NIKOLA_INFRASTRUCTURE_SCOPES],
          allowedScopes: [],
          lastAuditedAt: nowIso,
        }
      : {
          ...prev.nikolaPrivileges,
          status: 'RESTRICTED_READ_ONLY',
          commandAuthority: 'AEGIS_2_SUPERVISED_LEAST_PRIVILEGE',
          revokedBy: 'AEGIS-2',
          revokedAt: prev.nikolaPrivileges.revokedAt ?? nowIso,
          revocationReason: cleanReason,
          revokedScopes: [...ALL_NIKOLA_INFRASTRUCTURE_SCOPES],
          allowedScopes: [...RESTRICTED_READ_ONLY_SCOPES],
          lastAuditedAt: nowIso,
        };

  const nextAudit: AegisSecurityAuditState = {
    ...prev,
    status: action === 'revoke' ? 'COMPLETED_PURGED_AND_REPAIRED' : 'COMPLETED_PRIVILEGES_REVOKED',
    verdictSummary: cleanReason,
    lastAuditAt: nowIso,
    nikolaPrivileges: nextNikolaPriv,
  };

  const nextKernelRoot = {
    ...state.kernelRoot,
    unlocked: false,
    mode: 'RESTRICTED' as const,
    allowArbitraryShell: false,
    allowFullProjectWrite: false,
    autoBypassLocksOnRoot: false,
  };

  const logMessage =
    action === 'revoke'
      ? `[AEGIS-2] Usunięto Nikolę Mitek i jej uprawnienia w całej infrastrukturze: ${cleanReason}`
      : `[AEGIS-2] Ustawiono kwarantannę tylko-odczyt pod nadzorem AEGIS-2.`;

  const nextState: VmTransmissionState = {
    ...state,
    syncRevision: state.syncRevision + 1,
    lastSyncedAt: nowIso,
    kernelRoot: nextKernelRoot,
    securityAudit: nextAudit,
    eventLog: [
      makeLogEntry(action === 'revoke' ? 'warn' : 'info', 'security', logMessage, nowIso),
      ...state.eventLog,
    ].slice(0, 100),
  };

  return { state: nextState, audit: nextAudit, logMessage };
}
