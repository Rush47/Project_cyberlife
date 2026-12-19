import React, { Suspense, lazy, startTransition, useCallback, useEffect, useMemo, useState } from 'react';
import {
  Bell,
  Bot,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Compass,
  Cpu,
  Database,
  Layers,
  Lock,
  Menu,
  MessageCircle,
  MessageSquare,
  Monitor,
  Network,
  PanelLeftClose,
  PanelLeftOpen,
  Radio,
  RefreshCw,
  Search,
  Shield,
  ShieldAlert,
  ShieldOff,
  Siren,
  Terminal,
  X,
} from 'lucide-react';
import type { CommandPaletteAction } from './components/CommandPaletteModal';
import { NikolaChatPanel } from './components/NikolaChatPanel';
import { isEmergencyInfraNotification } from './core/lucyInfraNotifications';
import { useLiveTransmission } from './hooks/useLiveTransmission';
import { ensureOperatorShieldSession } from './core/clientShieldSession';

const loadCommandPaletteModal = () => import('./components/CommandPaletteModal');
const loadEndpointConfigPanel = () => import('./components/EndpointConfigPanel');
const loadFleetModulePanel = () => import('./components/FleetModulePanel');
const loadHyperspaceChannelPanel = () => import('./components/HyperspaceChannelPanel');
const loadLiveDisplayCanvas = () => import('./components/LiveDisplayCanvas');
const loadResourceAllocationPanel = () => import('./components/ResourceAllocationPanel');
const loadSnapshotsLogPanel = () => import('./components/SnapshotsLogPanel');
const loadSubagentNikolaPanel = () => import('./components/SubagentNikolaPanel');
const loadVmConsolePanel = () => import('./components/VmConsolePanel');
const loadMashaNumericalAiPanel = () => import('./components/MashaNumericalAiPanel');
const loadMateusz1WorkbenchPanel = () => import('./components/Mateusz1WorkbenchPanel');
const loadMitek1AbarkusPanel = () => import('./components/Mitek1AbarkusPanel');
const loadMitek1NonPositionalPanel = () => import('./components/Mitek1NonPositionalPanel');
const loadSovereignNexusPanel = () => import('./components/SovereignNexusPanel');

const CommandPaletteModal = lazy(() =>
  loadCommandPaletteModal().then((m) => ({ default: m.CommandPaletteModal }))
);
const EndpointConfigPanel = lazy(() =>
  loadEndpointConfigPanel().then((m) => ({ default: m.EndpointConfigPanel }))
);
const FleetModulePanel = lazy(() =>
  loadFleetModulePanel().then((m) => ({ default: m.FleetModulePanel }))
);
const HyperspaceChannelPanel = lazy(() =>
  loadHyperspaceChannelPanel().then((m) => ({ default: m.HyperspaceChannelPanel }))
);
const LiveDisplayCanvas = lazy(() =>
  loadLiveDisplayCanvas().then((m) => ({ default: m.LiveDisplayCanvas }))
);
const ResourceAllocationPanel = lazy(() =>
  loadResourceAllocationPanel().then((m) => ({ default: m.ResourceAllocationPanel }))
);
const SnapshotsLogPanel = lazy(() =>
  loadSnapshotsLogPanel().then((m) => ({ default: m.SnapshotsLogPanel }))
);
const SubagentNikolaPanel = lazy(() =>
  loadSubagentNikolaPanel().then((m) => ({ default: m.SubagentNikolaPanel }))
);
const VmConsolePanel = lazy(() =>
  loadVmConsolePanel().then((m) => ({ default: m.VmConsolePanel }))
);
const MashaNumericalAiPanel = lazy(() =>
  loadMashaNumericalAiPanel().then((m) => ({ default: m.MashaNumericalAiPanel }))
);
const Mateusz1WorkbenchPanel = lazy(() =>
  loadMateusz1WorkbenchPanel().then((m) => ({ default: m.Mateusz1WorkbenchPanel }))
);
const Mitek1AbarkusPanel = lazy(() =>
  loadMitek1AbarkusPanel().then((m) => ({ default: m.Mitek1AbarkusPanel }))
);
const Mitek1NonPositionalPanel = lazy(() =>
  loadMitek1NonPositionalPanel().then((m) => ({ default: m.Mitek1NonPositionalPanel }))
);
const SovereignNexusPanel = lazy(() =>
  loadSovereignNexusPanel().then((m) => ({ default: m.SovereignNexusPanel }))
);

const prefetchedViews = new Set<string>();
function prefetchViewChunk(view: ActiveView): void {
  if (prefetchedViews.has(view)) return;
  prefetchedViews.add(view);
  switch (view) {
    case 'mitek1_abarkus':
      void loadMitek1AbarkusPanel();
      break;
    case 'sovereign_nexus':
      void loadSovereignNexusPanel();
      break;
    case 'mitek1_np10':
      void loadMitek1NonPositionalPanel();
      break;
    case 'mateusz1':
      void loadMateusz1WorkbenchPanel();
      break;
    case 'subagent':
      void loadSubagentNikolaPanel();
      break;
    case 'masha_ai':
      void loadMashaNumericalAiPanel();
      break;
    case 'hyperspace':
      void loadHyperspaceChannelPanel();
      break;
    case 'fleet':
      void loadFleetModulePanel();
      break;
    case 'live':
      void loadLiveDisplayCanvas();
      break;
    case 'console':
      void loadVmConsolePanel();
      void loadResourceAllocationPanel();
      break;
    case 'connection':
      void loadEndpointConfigPanel();
      void loadSnapshotsLogPanel();
      break;
    default:
      break;
  }
}

type ActiveView =
  | 'chat'
  | 'mitek1_abarkus'
  | 'sovereign_nexus'
  | 'mitek1_np10'
  | 'mateusz1'
  | 'subagent'
  | 'masha_ai'
  | 'hyperspace'
  | 'fleet'
  | 'live'
  | 'console'
  | 'connection';

interface NavGroup {
  title: string;
  items: Array<{
    id: ActiveView;
    label: string;
    shortDesc: string;
    icon: React.ComponentType<{ className?: string }>;
  }>;
}

const NAV_GROUPS: NavGroup[] = [
  {
    title: 'Komunikacja & AI',
    items: [
      { id: 'chat', label: 'Czat 1:1 · Shadow (v5.0)', shortDesc: 'Wyłączne łącze Mateusz Mitek ⇄ Shadow, Omega 97 V8 i Fortress 5.0', icon: MessageSquare },
      { id: 'mitek1_abarkus', label: 'Mitek_1 · Baza Abarkus', shortDesc: 'Główne liczenie 𝔸_b, ACSC/DFA, DKA i Ewolucja', icon: Cpu },
      { id: 'sovereign_nexus', label: 'Fortress 5.0 · Bazy & Ochrona', shortDesc: 'OWASP 2025, Merkle SHA-512 dla wszystkich baz, Mostek HMAC i Tarcza', icon: Layers },
      { id: 'mitek1_np10', label: 'Mitek_1 · Liczenie NP-10', shortDesc: 'Bezpozycyjny system {0..9} i nauka AI', icon: Cpu },
      { id: 'mateusz1', label: 'Statek Mateusz_1', shortDesc: 'Baza danych, leczenie S_H i ewolucja AI', icon: Database },
      { id: 'subagent', label: 'Subagenci AI', shortDesc: 'Narzędzia projektu Linux_Shadow_SI_VM @ Mitek_1', icon: Bot },
      { id: 'masha_ai', label: 'Bot AI & Matryca Mashy', shortDesc: 'Wizualno-znakowe O(1) Zero-Compute', icon: Cpu },
    ],
  },
  {
    title: 'Operacje & Sieć',
    items: [
      { id: 'hyperspace', label: 'Hiperprzestrzeń', shortDesc: 'RAID-1, QVAULT-2.0 i Prywatna Baza', icon: Radio },
      { id: 'fleet', label: 'Flota', shortDesc: 'Mapa Układu Słonecznego i jednostki', icon: Compass },
      { id: 'live', label: 'Transmisja UE 5.6', shortDesc: 'Podgląd pulpitu 3D i sterowanie', icon: Monitor },
    ],
  },
  {
    title: 'System & Host',
    items: [
      { id: 'console', label: 'Konsola i Zasoby', shortDesc: 'Terminal /root bez blokad i zasoby GPU/vCPU', icon: Terminal },
      { id: 'connection', label: 'Połączenie · ChatGPT', shortDesc: 'ChatGPT / Codex CLI (MCP), Double VPN i GitHub', icon: Network },
    ],
  },
];

const VIEW_LABELS: Record<ActiveView, string> = {
  chat: 'Czat 1:1 · Shadow (Linux_shadow_signal 5.0)',
  mitek1_abarkus: 'Mitek_1 · Baza Abarkus & Ewolucja',
  sovereign_nexus: 'Fortress 5.0 · 8 Baz, Merkle SHA-512 & OWASP 2025',
  mitek1_np10: 'Mitek_1 · Liczenie NP-10',
  mateusz1: 'Statek Mateusz_1',
  subagent: 'Subagenci AI',
  masha_ai: 'Bot AI & System Liczbowy (Kod Mashy)',
  hyperspace: 'Hiperprzestrzeń',
  fleet: 'Flota',
  live: 'Transmisja UE 5.6',
  console: 'Konsola i Zasoby',
  connection: 'Połączenie · ChatGPT / Codex CLI',
};

const VALID_ACTIVE_VIEWS = new Set<ActiveView>([
  'chat',
  'mitek1_abarkus',
  'sovereign_nexus',
  'mitek1_np10',
  'mateusz1',
  'subagent',
  'masha_ai',
  'hyperspace',
  'fleet',
  'live',
  'console',
  'connection',
]);

function readSavedView(): ActiveView {
  try {
    const saved = window.sessionStorage.getItem('shadow_active_view') as ActiveView | null;
    if (saved && VALID_ACTIVE_VIEWS.has(saved)) return saved;
  } catch {
    // ignore storage access issues in restricted iframes
  }
  return 'chat';
}

export default function App() {
  const [authorized, setAuthorized] = useState(false);
  const [checking, setChecking] = useState(true);
  const [adminToken, setAdminToken] = useState('');
  const [loginError, setLoginError] = useState('');
  useEffect(() => {
    let active = true;
    const requireAuth = () => { if (active) setAuthorized(false); };
    window.addEventListener('shadow:authentication-required', requireAuth);
    void ensureOperatorShieldSession().then((session) => {
      if (active) { setAuthorized(Boolean(session)); setChecking(false); }
    });
    return () => { active = false; window.removeEventListener('shadow:authentication-required', requireAuth); };
  }, []);
  if (authorized) return <AuthenticatedApp />;
  return (
    <main className="min-h-screen flex items-center justify-center bg-slate-950 text-slate-100 p-6">
      <form className="w-full max-w-sm space-y-4 rounded-xl border border-slate-700 p-6" onSubmit={async (event) => {
        event.preventDefault();
        setChecking(true);
        setLoginError('');
        const session = await ensureOperatorShieldSession('Mateusz Mitek', adminToken);
        setAdminToken('');
        setChecking(false);
        setAuthorized(Boolean(session));
        if (!session) setLoginError('Nie udało się uwierzytelnić. Sprawdź token administratora w Secrets.');
      }}>
        <h1 className="text-xl font-semibold">Shadow — uwierzytelnienie operatora</h1>
        <p className="text-sm text-slate-300">Zdalny dostęp jest chroniony. Ustaw SHADOW_ADMIN_TOKEN w Secrets środowiska i wprowadź jego wartość tutaj.</p>
        <input aria-label="Token administratora" type="password" autoComplete="current-password" className="w-full rounded border border-slate-600 bg-slate-900 p-3" value={adminToken} onChange={(event) => setAdminToken(event.target.value)} />
        {loginError && <p role="alert" className="text-sm text-red-300">{loginError}</p>}
        <button type="submit" disabled={checking || !adminToken.trim()} className="w-full rounded bg-sky-700 p-3 disabled:opacity-50">{checking ? 'Sprawdzanie…' : 'Zaloguj'}</button>
      </form>
    </main>
  );
}

function AuthenticatedApp() {
  const [activeView, setActiveView] = useState<ActiveView>(() =>
    typeof window !== 'undefined' ? readSavedView() : 'chat'
  );
  const [consoleSubTab, setConsoleSubTab] = useState<'terminal' | 'resources'>('terminal');
  const [connectionSubTab, setConnectionSubTab] = useState<'config' | 'logs'>('config');

  useEffect(() => {
    try {
      window.sessionStorage.setItem('shadow_active_view', activeView);
    } catch {
      // ignore storage quota/iframe restrictions
    }
  }, [activeView]);
  const [vncPassword, setVncPassword] = useState('');
  const [showFirewallDetails, setShowFirewallDetails] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);

  const highFreqTelemetry =
    activeView === 'live' ||
    activeView === 'console' ||
    activeView === 'connection' ||
    activeView === 'hyperspace';

  const {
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
    vllmServerBusy,
    syncNotice,
    errorMessage,
    clearError,
    applyExternalState,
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
    nudgeSpontaneousAi,
    updateSpontaneousConfig,
    markSpontaneousRead,
    toggleSpontaneousMessagePin,
    mutateSpontaneousMemory,
  } = useLiveTransmission({ highFreqTelemetry });

  useEffect(() => {
    const onGlobalKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandPaletteOpen((open) => !open);
      }
    };
    window.addEventListener('keydown', onGlobalKeyDown);
    return () => window.removeEventListener('keydown', onGlobalKeyDown);
  }, []);

  const localLockdownActive = Boolean(state.localLockdown?.active);
  const vpnActive = state.doubleVpn.tunnelActive;
  const streamAllowed = vpnActive || localLockdownActive;
  const nikolaPurged =
    state.securityAudit?.nikolaPrivileges.status === 'PURGED_FROM_SYSTEM';
  const nikolaRevoked =
    nikolaPurged || state.securityAudit?.nikolaPrivileges.status === 'REVOKED_BY_AEGIS2';
  const hyperspaceUnreadCount = state.lucyNotifications?.unreadCount ?? 0;
  const isEmergencyNotif = (item: NonNullable<typeof state.lucyNotifications>['items'][number]) =>
    isEmergencyInfraNotification(item);
  const latestUnreadEmergencyNotif =
    state.lucyNotifications?.items?.find((item) => !item.acknowledged && isEmergencyNotif(item)) ?? null;
  const emergencyUnreadCount =
    state.lucyNotifications?.items?.filter((item) => !item.acknowledged && isEmergencyNotif(item)).length ?? 0;
  const latestUnreadHyperspaceNotif =
    state.lucyNotifications?.items?.find((item) => !item.acknowledged && !isEmergencyNotif(item)) ??
    state.lucyNotifications?.items?.find((item) => !item.acknowledged) ??
    null;
  const spontaneousUnreadCount = spontaneousChat.unreadCount;
  const latestUnreadSpontaneousMsg = useMemo(() => {
    for (let i = spontaneousChat.messages.length - 1; i >= 0; i -= 1) {
      const m = spontaneousChat.messages[i];
      if (m.sender === 'ai' && !m.readByUser) return m;
    }
    return null;
  }, [spontaneousChat.messages]);

  const streamStatusText = localLockdownActive
    ? 'Air-Gap lokalny (0 WAN)'
    : !vpnActive
      ? 'Kill Switch (Double VPN)'
      : wsStatus === 'connected'
        ? state.powerState === 'RUNNING'
          ? `${state.endpoint.stationName} · Na żywo`
          : state.powerState === 'PAUSED'
            ? 'Strumień wstrzymany'
            : 'VM zatrzymana'
        : wsStatus === 'connecting'
          ? 'Łączenie z węzłem...'
          : 'Ponawianie połączenia...';

  const systemVersionBadge = state.systemVersion ?? 'Linux_shadow_signal 5.0';
  const formattedVersionBadge = /^Linux_/i.test(systemVersionBadge)
    ? systemVersionBadge
    : `v${systemVersionBadge}`;
  const soleOperatorLabel = state.sovereignLink?.soleOperatorName ?? 'Mateusz Mitek';
  const kernelUnlocked = Boolean(state.kernelRoot?.unlocked ?? true);

  const vcpuPct = Math.min(
    100,
    Math.round((state.resources.allocatedVcpu / Math.max(1, state.resources.hostTotalVcpu)) * 100)
  );
  const vramPct = Math.min(
    100,
    Math.round((state.resources.allocatedVramGb / Math.max(1, state.resources.hostTotalVramGb)) * 100)
  );

  useEffect(() => {
    if (!mobileNavOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileNavOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileNavOpen]);

  const handleSelectView = useCallback((view: ActiveView) => {
    prefetchViewChunk(view);
    setMobileNavOpen(false);
    startTransition(() => {
      setActiveView(view);
    });
  }, []);

  const handleChatSwitchView = useCallback((target: string) => {
    startTransition(() => {
      if (target === 'hyperspace') {
        setActiveView('hyperspace');
      } else if (target === 'mitek1_abarkus' || target === 'abarkus') {
        setActiveView('mitek1_abarkus');
      } else if (target === 'sovereign_nexus' || target === 'nexus' || target === 'hardware_bridge') {
        setActiveView('sovereign_nexus');
      } else if (target === 'mitek1_np10' || target === 'np10' || target === 'mitek_1') {
        setActiveView('mitek1_np10');
      } else if (target === 'mateusz1' || target === 'mateusz_1') {
        setActiveView('mateusz1');
      } else if (target === 'subagent') {
        setActiveView('subagent');
      } else if (target === 'masha_ai' || target === 'masha') {
        setActiveView('masha_ai');
      } else if (target === 'fleet') {
        setActiveView('fleet');
      } else if (target === 'live') {
        setActiveView('live');
      } else if (target === 'resources') {
        setActiveView('console');
        setConsoleSubTab('resources');
      } else if (target === 'console') {
        setActiveView('console');
        setConsoleSubTab('terminal');
      } else if (target === 'logs') {
        setActiveView('connection');
        setConnectionSubTab('logs');
      } else if (target === 'connection') {
        setActiveView('connection');
        setConnectionSubTab('config');
      }
    });
  }, []);

  const handleScaleBurst = useCallback(async () => {
    await updateResources({
      mode: 'dynamic',
      profile: 'burst',
      simulatedLoadBoost: 55,
      rebalanceNow: true,
    });
  }, [updateResources]);

  const handleToggleFailover = useCallback(
    async (simulateOffline: boolean) => {
      await updateVllmHybrid({
        autoFailover: true,
        primary: { health: simulateOffline ? 'OFFLINE' : 'ONLINE' },
      });
    },
    [updateVllmHybrid]
  );

  const handleChatSyncSystem = useCallback(async () => {
    await triggerSync('Synchronizacja systemu z Czatu 1:1 Shadow (Linux_shadow_signal 5.0 · Fortress OWASP 2025)');
  }, [triggerSync]);

  const handleChatRestoreDoubleVpn = useCallback(async () => {
    await updateDoubleVpn({ restoreDoubleVpn: true });
  }, [updateDoubleVpn]);

  const handleChatUnlockSystem = useCallback(async () => {
    await unlockSystem('Odblokowanie i weryfikacja KERNEL /root z Czatu Linux_shadow_signal 5.0');
  }, [unlockSystem]);

  const commandPaletteActions: CommandPaletteAction[] = useMemo(
    () => [
      {
        id: 'nav-chat',
        label: 'Czat 1:1 · Linux_shadow_signal 5.0',
        description: 'Wyłączne połączenie z Shadow (Linux_Shadow_SI_VM 5.0 @ Mitek_1) · Fortress OWASP 2025 · Merkle SHA-512',
        group: 'Nawigacja',
        icon: 'chat',
        onSelect: () => handleSelectView('chat'),
      },
      {
        id: 'nav-mitek1-abarkus',
        label: 'Mitek_1 · Baza Abarkus & Ewolucja (ABARKUS_PRIMARY)',
        description: 'Główny sposób liczenia AI i Linux_Shadow_SI_VM: 𝔸_b, ACSC/DFA, DKA λ, Transpilator L1–L4 i 64 załączniki',
        group: 'Nawigacja',
        icon: 'masha',
        onSelect: () => handleSelectView('mitek1_abarkus'),
      },
      {
        id: 'nav-sovereign-nexus',
        label: 'Sovereign Nexus · 8 Baz, Mostek Hardware & Tarcza OWASP',
        description: 'Federacja 8 baz danych, synteza międzybazowa, mostek HMAC-SHA256 (ESP32/RPi/STM32) i Super-Misja Linux_Shadow_SI_VM',
        group: 'Nawigacja',
        icon: 'masha',
        onSelect: () => handleSelectView('sovereign_nexus'),
      },
      {
        id: 'nav-mitek1-np10',
        label: 'Mitek_1 · Bezpozycyjny System Liczbowy NP-10',
        description: 'Baza danych {0..9}, kalkulator kolejności położenia oraz pętla nauczania systemu i AI',
        group: 'Nawigacja',
        icon: 'masha',
        onSelect: () => handleSelectView('mitek1_np10'),
      },
      {
        id: 'nav-mateusz1',
        label: 'Statek Mateusz_1 (Baza Danych, Leczenie S_H i Ewolucja)',
        description: 'Rozwinięta baza z 64 załączników, leczenie AI i VM oraz ewolucja z danych wejściowych',
        group: 'Nawigacja',
        icon: 'vault',
        onSelect: () => handleSelectView('mateusz1'),
      },
      {
        id: 'nav-subagent',
        label: 'Subagenci AI',
        description: 'Zarządzanie subagentami projektu AI Studio i audyt 7/7 AEGIS-2',
        group: 'Nawigacja',
        icon: 'subagent',
        onSelect: () => handleSelectView('subagent'),
      },
      {
        id: 'nav-masha-ai',
        label: 'Bot AI & Matryca Mashy (System Liczbowy)',
        description: 'Zero-Compute O(1), 1, 2, 3 -> 6, Deep Leasing i czyszczenie bufora',
        group: 'Nawigacja',
        icon: 'masha',
        onSelect: () => handleSelectView('masha_ai'),
      },
      {
        id: 'nav-hyperspace',
        label: 'Hiperprzestrzeń i Prywatna Baza Materiałów',
        description: 'Lokalne projekty, notatki, zdjęcia, QVAULT-2.0 i macierz RAID-1',
        group: 'Nawigacja',
        icon: 'vault',
        onSelect: () => handleSelectView('hyperspace'),
      },
      {
        id: 'nav-fleet',
        label: 'Flota · Mapa Taktyczna',
        description: 'Mapa Układu Słonecznego Mitek_1 i roju Lucy_01..10000',
        group: 'Nawigacja',
        icon: 'fleet',
        onSelect: () => handleSelectView('fleet'),
      },
      {
        id: 'nav-live',
        label: 'Transmisja Unreal Engine 5.6',
        description: 'Strumień wideo 3D, kontrola zasilania i zrzuty ekranu',
        group: 'Nawigacja',
        icon: 'live',
        onSelect: () => handleSelectView('live'),
      },
      {
        id: 'nav-console',
        label: 'Konsola VM i Zasoby',
        description: 'Terminal SSH+MCP vLLM oraz dynamiczna alokacja vCPU/RAM/GPU',
        group: 'Nawigacja',
        icon: 'console',
        onSelect: () => handleSelectView('console'),
      },
      {
        id: 'nav-connection',
        label: 'ChatGPT / Codex CLI · Połączenie, GitHub i VPN',
        description: 'Logowanie ChatGPT / Codex CLI + lokalny MCP stdio, GitHub Project_linux_client i Double VPN',
        group: 'Nawigacja',
        icon: 'connection',
        onSelect: () => {
          setConnectionSubTab('config');
          handleSelectView('connection');
        },
      },
      {
        id: 'act-sync',
        label: 'Synchronizuj system teraz',
        description: 'Pełna synchronizacja stanu, RAID-1 i natychmiastowe przetwarzanie /root',
        group: 'Akcje systemu',
        icon: 'sync',
        onSelect: () => void triggerSync('Synchronizacja z palety poleceń'),
      },
      {
        id: 'act-airgap',
        label: localLockdownActive ? 'Wyłącz tryb Flota lokalnie (Air-Gap)' : 'Włącz tryb Flota lokalnie (Air-Gap)',
        description: localLockdownActive
          ? 'Przywróć szyfrowany tunel Double VPN'
          : 'Natychmiast odłącz połączenia zewnętrzne i zablokuj WAN',
        group: 'Akcje systemu',
        icon: 'airgap',
        onSelect: () => void toggleLocalFleetLockdown(!localLockdownActive),
      },
      {
        id: 'act-connect-linux-vm-subagent',
        label: 'Podłącz i testuj Subagenta Linux_Shadow_SI_VM',
        description: 'Weryfikuje 6 narzędzi AI Studio (pliki, kod, /root, Rytm Sferyczny O(0)) i otwiera panel Subagenta',
        group: 'Akcje systemu',
        icon: 'subagent',
        onSelect: () => {
          setActiveView('subagent');
          void launchLinuxVmSubagent(true);
        },
      },
    ],
    [launchLinuxVmSubagent, localLockdownActive, toggleLocalFleetLockdown, triggerSync]
  );

  const isChatView = activeView === 'chat';

  return (
    <div
      className={`${
        isChatView ? 'h-[100dvh] overflow-hidden flex flex-col lg:flex-row' : 'min-h-[100dvh] block lg:flex'
      } bg-[#090a0c] text-zinc-100 w-full max-w-full overflow-x-clip border-t-2 border-t-cyan-400/90`}
    >
      {/* Desktop Collapsible Architectural Command Rail (256px expanded / 72px icon rail) */}
      <aside
        data-testid="workspace-sidebar"
        className={`hidden lg:flex flex-col shrink-0 border-r border-zinc-800/85 bg-[#0d0f13] transition-[width] duration-150 ${
          sidebarCollapsed ? 'w-[72px]' : 'w-[256px]'
        } ${isChatView ? 'h-[100dvh]' : 'sticky top-0 h-[100dvh]'}`}
      >
        {/* Signal 2.0.0 Brand Masthead */}
        <div className="h-14 px-3.5 border-b border-zinc-800/80 flex items-center justify-between gap-2 shrink-0 bg-[#101217]">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-cyan-400/20 via-cyan-500/10 to-zinc-900 border border-cyan-400/50 flex items-center justify-center shrink-0">
              <svg
                viewBox="0 0 24 24"
                className="w-4.5 h-4.5 text-cyan-300"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M3 12h3.5l2.2-5.5 3.6 11 2.4-5.5H21" />
                <circle cx="19.5" cy="12" r="1.5" fill="currentColor" stroke="none" />
              </svg>
            </div>
            {!sidebarCollapsed && (
              <div className="min-w-0">
                <span className="block font-display text-[13.5px] font-bold tracking-tight text-zinc-50 truncate">
                  {formattedVersionBadge}
                </span>
                <span className="block text-[10px] font-mono text-cyan-300/95 truncate tabular-nums">
                  Fortress 5.0 · {state.endpoint.vmName}
                </span>
              </div>
            )}
          </div>
          <button
            type="button"
            data-testid="sidebar-collapse-btn"
            onClick={() => setSidebarCollapsed((c) => !c)}
            aria-label={sidebarCollapsed ? 'Rozwiń pasek boczny' : 'Zwiń pasek boczny'}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800/70 transition-colors cursor-pointer shrink-0"
          >
            {sidebarCollapsed ? (
              <PanelLeftOpen className="w-4 h-4" />
            ) : (
              <PanelLeftClose className="w-4 h-4" />
            )}
          </button>
        </div>

        {/* Navigation Groups */}
        <nav
          aria-label="Główna nawigacja klienta transmisji"
          className="flex-1 overflow-y-auto px-2.5 py-3.5 space-y-5"
        >
          {NAV_GROUPS.map((group) => (
            <div key={group.title} className="space-y-1">
              {!sidebarCollapsed && (
                <div className="px-2.5 pb-1 text-[10px] font-mono uppercase tracking-[0.14em] text-zinc-500">
                  {group.title}
                </div>
              )}
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = activeView === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    title={sidebarCollapsed ? item.label : undefined}
                    onMouseEnter={() => prefetchViewChunk(item.id)}
                    onFocus={() => prefetchViewChunk(item.id)}
                    onClick={() => handleSelectView(item.id)}
                    className={`w-full flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-lg text-[13px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-cyan-400/12 text-cyan-200 border border-cyan-400/40'
                        : 'text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800/55 border border-transparent'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-cyan-400' : 'text-zinc-500'}`} />
                      {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
                    </span>
                    {!sidebarCollapsed && item.id === 'chat' && spontaneousUnreadCount > 0 && (
                      <span
                        data-testid="nav-spontaneous-unread-badge"
                        className="text-[11px] font-mono font-semibold text-emerald-300 tabular-nums shrink-0"
                      >
                        {spontaneousUnreadCount}
                      </span>
                    )}
                    {!sidebarCollapsed && item.id === 'hyperspace' && hyperspaceUnreadCount > 0 && (
                      <span
                        data-testid="nav-hyperspace-unread-badge"
                        className="text-[11px] font-mono font-semibold text-cyan-300 tabular-nums shrink-0"
                      >
                        {hyperspaceUnreadCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>

        {/* Precision Hardware Telemetry & Air-Gap Footer */}
        <div className="p-3 border-t border-zinc-800/80 space-y-2.5 shrink-0 bg-[#101217]">
          {!sidebarCollapsed && (
            <div className="space-y-2 text-[11px] font-mono">
              <div className="flex items-center justify-between text-zinc-400">
                <span className="uppercase tracking-wider text-[10px] text-zinc-500">vCPU / GPU</span>
                <span className="text-zinc-200 tabular-nums">
                  {state.resources.allocatedVcpu}/{state.resources.hostTotalVcpu} · {state.resources.allocatedVramGb}G
                </span>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <div className="h-1.5 rounded-full bg-zinc-800 overflow-hidden" title={`vCPU ${vcpuPct}%`}>
                  <div className="h-full bg-cyan-400 rounded-full" style={{ width: `${vcpuPct}%` }} />
                </div>
                <div className="h-1.5 rounded-full bg-zinc-800 overflow-hidden" title={`GPU VRAM ${vramPct}%`}>
                  <div className="h-full bg-emerald-400 rounded-full" style={{ width: `${vramPct}%` }} />
                </div>
              </div>
              <div className="flex items-center justify-between text-[10px] text-zinc-400 pt-0.5">
                <span className={vpnActive ? 'text-emerald-400' : 'text-rose-400'}>
                  {localLockdownActive ? 'Air-Gap 0-WAN' : vpnActive ? '● Tarcza 1:1 + VPN' : '✖ VPN Blokada'}
                </span>
                <span className="tabular-nums text-zinc-500">
                  RAID {state.raidMirror?.syncPercent ?? 100}% · #{state.syncRevision}
                </span>
              </div>
            </div>
          )}

          <button
            type="button"
            data-testid="fleet-local-lockdown-btn"
            onClick={() => void toggleLocalFleetLockdown(!localLockdownActive)}
            disabled={lockdownBusy}
            title={
              localLockdownActive
                ? 'Wyłącz tryb Flota lokalnie i przywróć szyfrowany tunel Double VPN'
                : 'Natychmiast odepnij wszystkie połączenia zewnętrzne i zablokuj firewall (Air-Gap)'
            }
            className={`w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60 ${
              localLockdownActive
                ? 'bg-rose-600 border-rose-400 text-white hover:bg-rose-500'
                : 'bg-[#161920] border-zinc-800 text-zinc-300 hover:border-rose-500/50 hover:text-rose-200'
            }`}
          >
            {localLockdownActive ? (
              <Lock className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <ShieldOff className="w-3.5 h-3.5 shrink-0" />
            )}
            {!sidebarCollapsed && (
              <span>{localLockdownActive ? 'Flota lokalnie: AKTYWNA' : 'Flota lokalnie'}</span>
            )}
          </button>
        </div>
      </aside>

      {/* Right Main Column: Precision Telemetry Top Bar + Viewport */}
      <div className={`flex-1 min-w-0 flex flex-col ${isChatView ? 'h-full min-h-0 overflow-hidden' : ''}`}>
        {/* Top Telemetry Bar (fluid single-row on mobile and desktop) */}
        <header
          className={`${
            isChatView ? 'relative' : 'sticky top-0'
          } z-30 min-h-12 sm:min-h-14 shrink-0 border-b border-zinc-800/85 bg-[#0c0e12] pt-safe px-safe`}
        >
          <div className="min-h-12 sm:min-h-14 px-2.5 sm:px-5 py-1.5 sm:py-2 flex items-center justify-between gap-2 sm:gap-3">
            {/* Left Zone: Mobile Menu + Breadcrumb & Unboxed Live Telemetry */}
            <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0 flex-1 overflow-hidden">
              <button
                type="button"
                data-testid="mobile-menu-btn"
                onClick={() => setMobileNavOpen((v) => !v)}
                aria-label="Otwórz nawigację"
                className="lg:hidden min-h-[44px] min-w-[44px] -ml-1.5 inline-flex items-center justify-center rounded-lg text-zinc-300 hover:text-white hover:bg-zinc-800/70 active:scale-95 transition-all cursor-pointer shrink-0"
              >
                {mobileNavOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>

              <div className="flex items-center gap-1.5 text-sm min-w-0 flex-1 sm:flex-initial">
                <span className="hidden sm:inline font-display font-bold tracking-tight text-cyan-300 whitespace-nowrap shrink-0">
                  {formattedVersionBadge}
                </span>
                <ChevronRight className="hidden sm:inline w-3.5 h-3.5 text-zinc-600 shrink-0" />
                <span className="font-display font-semibold text-zinc-100 truncate">
                  {VIEW_LABELS[activeView]}
                </span>
              </div>

              <span className="hidden xl:inline text-zinc-700 shrink-0" aria-hidden="true">·</span>

              <div className="hidden xl:flex items-center gap-2 text-xs font-mono text-zinc-400 min-w-0 flex-1 tabular-nums">
                <span
                  className={
                    localLockdownActive
                      ? 'text-amber-300 whitespace-nowrap shrink-0'
                      : !streamAllowed
                        ? 'text-rose-400 whitespace-nowrap shrink-0'
                        : 'text-emerald-400 whitespace-nowrap shrink-0'
                  }
                >
                  {localLockdownActive ? '▲ ' : !streamAllowed ? '✖ ' : '● '}
                  {streamStatusText}
                </span>
                <span className="shrink-0 text-zinc-700" aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => handleSelectView('sovereign_nexus')}
                  className="text-emerald-300 hover:text-emerald-200 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Fortress 5.0 · OWASP 2025
                </button>
                <span className="shrink-0 text-zinc-700" aria-hidden="true">·</span>
                <span
                  data-testid="global-active-engine-status"
                  title={`Wyłączny wbudowany silnik Omega 97 · ${state.vllmHybrid.primary.vllmModel}`}
                  className="truncate min-w-0 text-cyan-200/90"
                >
                  {state.vllmHybrid.primary.vllmModel}
                </span>
                <span className="shrink-0 text-zinc-700" aria-hidden="true">·</span>
                <span className={kernelUnlocked ? 'text-emerald-300 whitespace-nowrap shrink-0' : 'text-rose-300 whitespace-nowrap shrink-0'}>
                  {kernelUnlocked ? 'KERNEL ODBLOKOWANY' : 'KERNEL ZABLOKOWANY'}
                </span>
                <span
                  data-testid="global-earth-module-status"
                  className="sr-only"
                >
                  Moduł Ziemia: {state.hyperspace?.earthModule?.deployed ? 'AKTYWNY (EARTH-MOD-01)' : 'SYNCHRONIZACJA'}
                </span>
                {nikolaRevoked && (
                  <span data-testid="global-nikola-revoked-status" className="sr-only">
                    {nikolaPurged
                      ? 'Nikola Mitek: USUNIĘTA Z SYSTEMU (Dowodzi AEGIS-2)'
                      : 'Nikola Mitek: UPRAWNIENIA ODEBRANE (AEGIS-2)'}
                  </span>
                )}
              </div>
            </div>

            {/* Right Zone: Subagent Link, Command Palette & Signal Cyan Primary CTA */}
            <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 max-w-full shrink-0">
              {syncNotice && (
                <span
                  role="status"
                  className="hidden 2xl:inline-block text-xs font-mono text-emerald-300 truncate max-w-[210px]"
                >
                  {syncNotice}
                </span>
              )}

              <button
                type="button"
                data-testid="global-linux-vm-subagent-badge"
                onClick={() => setActiveView('subagent')}
                title="Subagent Linux_Shadow_SI_VM @ Mitek_1: PODŁĄCZONY 1:1 — otwórz panel przetwarzania poleceń"
                aria-label={`Subagent Linux_Shadow_SI_VM: PODŁĄCZONY (${linuxVmSubagentStatus?.totalExecutions ?? 0} wyk.)`}
                className="hidden md:inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg border border-cyan-400/40 bg-cyan-400/10 text-xs font-mono text-cyan-200 hover:bg-cyan-400/18 hover:border-cyan-400/65 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Shield className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                <span>Shadow 1:1 · Mitek_1</span>
                <span className="text-cyan-300/85 tabular-nums">
                  {linuxVmSubagentStatus?.totalExecutions ?? 0} wyk.
                </span>
              </button>

              <button
                type="button"
                data-testid="command-palette-trigger"
                onClick={() => setCommandPaletteOpen(true)}
                aria-label="Otwórz szybkie wyszukiwanie"
                className="inline-flex items-center justify-center gap-2 min-h-[40px] min-w-[40px] sm:min-h-0 sm:min-w-0 px-2 sm:px-3 py-1.5 rounded-lg border border-zinc-800 bg-[#14171d] text-xs text-zinc-400 hover:text-zinc-100 hover:border-zinc-700 active:scale-95 transition-all whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Search className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                <span className="hidden sm:inline">Szukaj</span>
                <kbd className="hidden sm:inline ml-1 px-1.5 py-0.5 text-[10px] font-mono text-zinc-400 bg-zinc-900 border border-zinc-700/80 rounded">
                  ⌘K
                </kbd>
              </button>

              {activeView !== 'chat' && (
                <button
                  type="button"
                  onClick={() => handleSelectView('chat')}
                  className="lg:hidden inline-flex items-center gap-1 min-h-[40px] px-2.5 py-1.5 rounded-lg border border-zinc-800 bg-[#14171d] text-xs font-medium text-cyan-300 hover:border-cyan-400/50 active:scale-95 transition-all whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>Czat</span>
                </button>
              )}

              <button
                type="button"
                data-testid="top-sync-btn"
                onClick={() => triggerSync('Ręczna synchronizacja systemu')}
                disabled={syncing}
                className="inline-flex items-center gap-1.5 sm:gap-2 min-h-[40px] sm:min-h-0 px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-lg text-xs sm:text-[13px] font-semibold bg-cyan-400 text-zinc-950 hover:bg-cyan-300 active:scale-[0.98] disabled:opacity-60 transition-all whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
                <span className="sm:hidden">Sync</span>
                <span className="hidden sm:inline">Synchronizuj system</span>
              </button>
            </div>
          </div>
        </header>

        {/* Mobile Drawer Navigation (< lg) */}
        {mobileNavOpen && (
          <div
            className="lg:hidden fixed inset-0 z-40 bg-black/80"
            onClick={() => setMobileNavOpen(false)}
          >
            <nav
              aria-label="Nawigacja mobilna"
              onClick={(e) => e.stopPropagation()}
              className="w-72 max-w-[85vw] h-[100dvh] bg-[#0d0f13] border-r border-zinc-800 p-4 pt-safe pb-safe flex flex-col justify-between overflow-y-auto overscroll-y-contain orb-animate-in"
            >
              <div className="space-y-5">
                <div className="pb-3 border-b border-zinc-800/80 flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-cyan-400/15 border border-cyan-400/45 flex items-center justify-center shrink-0">
                    <svg
                      viewBox="0 0 24 24"
                      className="w-4 h-4 text-cyan-300"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M3 12h3.5l2.2-5.5 3.6 11 2.4-5.5H21" />
                      <circle cx="19.5" cy="12" r="1.5" fill="currentColor" stroke="none" />
                    </svg>
                  </div>
                  <div className="min-w-0">
                    <div className="font-display text-sm font-bold text-zinc-50 truncate">
                      {formattedVersionBadge}
                    </div>
                    <div className="text-[10px] font-mono text-cyan-300/95 truncate">
                      Fortress 5.0 · {state.endpoint.vmName}
                    </div>
                  </div>
                </div>
                {NAV_GROUPS.map((group) => (
                  <div key={group.title} className="space-y-1">
                    <div className="px-2.5 pb-1 text-[10px] font-mono uppercase tracking-[0.14em] text-zinc-500">
                      {group.title}
                    </div>
                    {group.items.map((item) => {
                      const Icon = item.icon;
                      const active = activeView === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => handleSelectView(item.id)}
                          className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                            active
                              ? 'bg-cyan-400/12 text-cyan-200 border border-cyan-400/40'
                              : 'text-zinc-300 hover:bg-zinc-800/60 border border-transparent'
                          }`}
                        >
                          <span className="flex items-center gap-2.5">
                            <Icon className={`w-4 h-4 ${active ? 'text-cyan-400' : 'text-zinc-500'}`} />
                            <span>{item.label}</span>
                          </span>
                          {item.id === 'chat' && spontaneousUnreadCount > 0 && (
                            <span className="text-xs font-mono text-emerald-300 tabular-nums">
                              {spontaneousUnreadCount}
                            </span>
                          )}
                          {item.id === 'hyperspace' && hyperspaceUnreadCount > 0 && (
                            <span className="text-xs font-mono text-cyan-300 tabular-nums">
                              {hyperspaceUnreadCount}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                ))}
              </div>

              <div className="pt-4 border-t border-zinc-800 space-y-2">
                <div className="text-xs font-mono text-zinc-400 tabular-nums">
                  {state.resources.allocatedVcpu}/{state.resources.hostTotalVcpu} vCPU ·{' '}
                  {state.resources.allocatedVramGb} GiB GPU · #{state.syncRevision}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    void toggleLocalFleetLockdown(!localLockdownActive);
                    setMobileNavOpen(false);
                  }}
                  disabled={lockdownBusy}
                  className={`w-full inline-flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg text-xs font-medium border cursor-pointer ${
                    localLockdownActive
                      ? 'bg-rose-600 border-rose-400 text-white'
                      : 'bg-zinc-900 border-zinc-700 text-zinc-200'
                  }`}
                >
                  {localLockdownActive ? <Lock className="w-3.5 h-3.5" /> : <ShieldOff className="w-3.5 h-3.5" />}
                  {localLockdownActive ? 'Flota lokalnie: AKTYWNA' : 'Flota lokalnie'}
                </button>
              </div>
            </nav>
          </div>
        )}

        {/* Main Content Workspace */}
        <main
          className={`flex-1 w-full max-w-[1440px] mx-auto overflow-x-clip px-safe ${
            isChatView
              ? 'min-h-0 overflow-hidden flex flex-col px-0 py-0 sm:px-5 lg:px-6 sm:py-3.5 gap-0 sm:gap-2.5'
              : 'px-2.5 sm:px-5 lg:px-6 py-3.5 sm:py-6 pb-24 lg:pb-16 space-y-4 sm:space-y-5'
          }`}
        >
          {/* Compact Page Heading for non-chat views (Chat maximizes full viewport height) */}
          {!isChatView && (
            <div className="flex flex-wrap items-end justify-between gap-3 pb-3.5 border-b border-zinc-800/80">
              <div className="space-y-1 min-w-0 max-w-full">
                <div className="text-[10px] font-mono uppercase tracking-[0.16em] text-cyan-400/90">
                  {formattedVersionBadge} · {state.endpoint.vmName}
                </div>
                <h1 className="font-display text-lg sm:text-2xl font-bold text-zinc-50 [overflow-wrap:anywhere]">
                  {activeView === 'fleet'
                    ? 'Flota · Mapa Taktyczna Układu Słonecznego'
                    : activeView === 'mitek1_abarkus'
                      ? 'Mitek_1 · Baza Abarkus Ultimate-Core & Ewolucja'
                      : activeView === 'sovereign_nexus'
                        ? 'Sovereign Nexus · 8 Baz, Tarcza Antypodsłuchowa & Praca w Tle 24/7'
                        : activeView === 'mitek1_np10'
                          ? 'Mitek_1 · Bezpozycyjny System Liczbowy NP-10'
                          : activeView === 'mateusz1'
                            ? 'Statek Mateusz_1 · Baza Danych, Leczenie S_H i Ewolucja AI'
                            : activeView === 'hyperspace'
                              ? 'Hiperprzestrzeń · RAID-1, Skarbiec i Prywatna Baza Materiałów'
                              : activeView === 'masha_ai'
                                ? 'Bot AI & Matryca Mashy · Zero-Compute O(1) i Uczenie Wizualno-Liczbowe'
                                : activeView === 'subagent'
                                  ? 'Subagenci AI · Shadow (Linux_Shadow_SI_VM) & Audyt AEGIS-2'
                                  : activeView === 'console'
                                    ? 'Konsola VM i Dynamiczna Alokacja Zasobów'
                                    : activeView === 'connection'
                                      ? 'Połączenie · Double VPN, GitHub i Dziennik'
                                      : `${state.endpoint.vmName} · Transmisja Unreal Engine 5.6`}
                </h1>
                <p className="text-xs font-mono text-zinc-400 flex flex-wrap items-center gap-x-2 gap-y-1 tabular-nums">
                  <span className="text-zinc-200">{streamStatusText}</span>
                  <span aria-hidden="true" className="text-zinc-600">·</span>
                  <span className={vpnActive ? 'text-emerald-400' : 'text-rose-400'}>
                    {localLockdownActive
                      ? 'Firewall: DROP ALL WAN'
                      : vpnActive
                        ? 'Double VPN: aktywny'
                        : 'Double VPN: zablokowany'}
                  </span>
                  <span aria-hidden="true" className="text-zinc-600">·</span>
                  <span className="text-emerald-400">
                    RAID-1 {state.raidMirror?.syncPercent ?? 100}%
                  </span>
                  <span aria-hidden="true" className="text-zinc-600">·</span>
                  <span>
                    {state.resources.allocatedVcpu}/{state.resources.hostTotalVcpu} vCPU ·{' '}
                    {state.resources.allocatedVramGb}/{state.resources.hostTotalVramGb} GiB GPU
                  </span>
                  <span aria-hidden="true" className="text-zinc-600">·</span>
                  <span className="text-amber-300/90">rewizja #{state.syncRevision}</span>
                </p>
              </div>
            </div>
          )}

          {/* Active Air-Gap Local Fleet Lockdown & Firewall Banner */}
          {localLockdownActive && (
            <div
              role="status"
              data-testid="fleet-local-lockdown-banner"
              className="shrink-0 rounded-xl border border-rose-500/50 bg-rose-950/30 text-xs font-mono text-rose-100 overflow-hidden"
            >
              <div className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <Lock className="w-4 h-4 text-rose-400 shrink-0" />
                  <span className="truncate">
                    <strong className="text-white">Flota lokalnie (Air-Gap):</strong> Odpięto połączenia
                    zewnętrzne (0 WAN) · Firewall:{' '}
                    <span className="text-amber-300">{state.localLockdown.firewallPolicy}</span>
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    data-testid="firewall-rules-toggle-btn"
                    onClick={() => setShowFirewallDetails((v) => !v)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-rose-400/40 bg-[#14171d] text-rose-200 hover:border-rose-300 cursor-pointer"
                  >
                    Reguły ({state.localLockdown.firewallRules.length})
                    {showFirewallDetails ? (
                      <ChevronUp className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => void toggleLocalFleetLockdown(false)}
                    disabled={lockdownBusy}
                    className="px-3 py-1 rounded-lg bg-emerald-500 text-zinc-950 font-sans font-semibold hover:bg-emerald-400 transition-colors cursor-pointer"
                  >
                    Przywróć połączenia
                  </button>
                </div>
              </div>

              {showFirewallDetails && (
                <div className="border-t border-rose-500/25 bg-[#0c0e12] px-4 py-3 grid grid-cols-1 lg:grid-cols-2 gap-3 text-[11px]">
                  <div className="space-y-1.5">
                    <div className="text-rose-300 font-semibold">
                      Odpięte połączenia zewnętrzne ({state.localLockdown.detachedTargets.length})
                    </div>
                    {state.localLockdown.detachedTargets.map((target) => (
                      <div key={target} className="text-zinc-300 flex items-center gap-2">
                        <span className="text-rose-400 shrink-0">-</span>
                        <span>{target}</span>
                      </div>
                    ))}
                  </div>
                  <div className="space-y-1.5">
                    <div className="text-amber-300 font-semibold">
                      Aktywne reguły nftables ({state.localLockdown.firewallPolicy})
                    </div>
                    {state.localLockdown.firewallRules.map((rule) => (
                      <div key={rule.id} className="flex items-start gap-2 text-zinc-300">
                        <span
                          className={
                            rule.action === 'DROP'
                              ? 'text-rose-400 font-semibold shrink-0'
                              : 'text-emerald-400 font-semibold shrink-0'
                          }
                        >
                          {rule.chain} {rule.action}
                        </span>
                        <span className="text-zinc-200">{rule.target}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Fail-Closed Double VPN Kill Switch Banner */}
          {!vpnActive && !localLockdownActive && (
            <div
              role="alert"
              className="shrink-0 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-rose-500/50 bg-rose-950/30 px-4 py-3 text-xs font-mono text-rose-200"
            >
              <div className="flex items-center gap-2.5">
                <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0" />
                <span>
                  {state.doubleVpn.blockReason ||
                    'Kill Switch aktywny: wymagane jest wyłącznie połączenie Double VPN.'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => updateDoubleVpn({ restoreDoubleVpn: true })}
                className="px-3 py-1.5 rounded-lg bg-emerald-500 text-zinc-950 font-sans font-medium hover:bg-emerald-400 transition-colors cursor-pointer shrink-0"
              >
                Przywróć tunel Double VPN
              </button>
            </div>
          )}

          {errorMessage && vpnActive && (
            <div
              role="alert"
              className="shrink-0 flex items-center justify-between gap-4 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-xs font-mono text-rose-300"
            >
              <span>{errorMessage}</span>
              <button
                type="button"
                onClick={clearError}
                className="text-rose-200 hover:text-white cursor-pointer"
                aria-label="Zamknij komunikat błędu"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Live Spontaneous AI Arrival Strip on other tabs */}
          {latestUnreadSpontaneousMsg && activeView !== 'chat' && (
            <div
              role="status"
              data-testid="global-spontaneous-notif-banner"
              className="shrink-0 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-500/40 bg-[#101614] px-4 py-2.5 text-xs text-zinc-200"
            >
              <div className="flex items-start gap-2.5 min-w-0 flex-1">
                <MessageCircle className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <span className="min-w-0 break-words [overflow-wrap:anywhere]">
                  <strong className="text-amber-300">
                    Shadow (Linux_Shadow_SI_VM) napisał do Ciebie ({spontaneousUnreadCount}):
                  </strong>{' '}
                  {latestUnreadSpontaneousMsg.content.slice(0, 140)}
                  {latestUnreadSpontaneousMsg.content.length > 140 ? '…' : ''}
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  data-testid="global-spontaneous-open-btn"
                  onClick={() => {
                    setActiveView('chat');
                    void markSpontaneousRead();
                  }}
                  className="px-2.5 py-1 rounded-lg border border-emerald-500/50 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25 cursor-pointer whitespace-nowrap"
                >
                  Otwórz i odpowiedz
                </button>
                <button
                  type="button"
                  onClick={() => void markSpontaneousRead()}
                  className="px-2.5 py-1 rounded-lg border border-zinc-800 bg-zinc-900 text-zinc-300 hover:text-white cursor-pointer whitespace-nowrap"
                >
                  Przeczytane
                </button>
              </div>
            </div>
          )}

          {/* Global Emergency Broadcast Notification Strip across ALL tabs */}
          {latestUnreadEmergencyNotif && (
            <div
              role="alert"
              data-testid="global-emergency-notif-banner"
              className="shrink-0 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3 rounded-xl border border-rose-500/65 bg-rose-950/35 px-3.5 sm:px-4 py-2.5 text-xs font-mono text-rose-100"
            >
              <div className="flex items-start gap-2 min-w-0 flex-1">
                <Siren className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <div className="min-w-0 flex-1 break-words [overflow-wrap:anywhere]">
                  <strong className="text-rose-300">
                    TRANSMISJA ALARMOWA SOS ({emergencyUnreadCount}):
                  </strong>{' '}
                  <span>{latestUnreadEmergencyNotif.title}</span>
                  <span className="hidden sm:inline text-rose-200/80">
                    {' '}
                    · {latestUnreadEmergencyNotif.metricsSnapshot}
                  </span>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {activeView !== 'hyperspace' && (
                  <button
                    type="button"
                    data-testid="global-emergency-open-btn"
                    onClick={() => setActiveView('hyperspace')}
                    className="px-2.5 py-1 rounded-lg border border-rose-400/60 bg-rose-500/25 text-rose-100 hover:bg-rose-500/35 cursor-pointer whitespace-nowrap"
                  >
                    Otwórz transmisję
                  </button>
                )}
                <button
                  type="button"
                  data-testid="global-emergency-ack-btn"
                  onClick={() =>
                    void updateLucyNotificationsConfig({ ackId: latestUnreadEmergencyNotif.id })
                  }
                  className="px-2.5 py-1 rounded-lg border border-slate-700 bg-slate-900 text-slate-200 hover:text-white cursor-pointer whitespace-nowrap"
                >
                  Potwierdź odbiór
                </button>
              </div>
            </div>
          )}

          {/* Live Infrastructure & Hyperspace Notification Strip on non-hyperspace tabs */}
          {latestUnreadHyperspaceNotif && activeView !== 'hyperspace' && (
            <div
              role="status"
              data-testid="global-hyperspace-notif-banner"
              className="shrink-0 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3 rounded-xl border border-slate-800 bg-[#0b1019] px-3.5 sm:px-4 py-2 text-xs font-mono text-slate-200"
            >
              <div className="flex items-start gap-2 min-w-0 flex-1">
                <Bell className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
                <span className="min-w-0 flex-1 break-words [overflow-wrap:anywhere]">
                  <strong className="text-cyan-300">
                    Powiadomienia infrastruktury ({hyperspaceUnreadCount}):
                  </strong>{' '}
                  {latestUnreadHyperspaceNotif.title}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => void pollLucyNotifications('next')}
                  disabled={lucyPolling}
                  className="px-2.5 py-1 rounded-lg border border-slate-700 bg-slate-900 text-cyan-300 hover:text-cyan-200 disabled:opacity-50 cursor-pointer whitespace-nowrap"
                >
                  Odśwież
                </button>
                <button
                  type="button"
                  onClick={() => setActiveView('hyperspace')}
                  className="px-2.5 py-1 rounded-lg border border-cyan-500/40 bg-cyan-500/12 text-cyan-200 hover:bg-cyan-500/20 cursor-pointer whitespace-nowrap"
                >
                  Otwórz
                </button>
                <button
                  type="button"
                  onClick={() => void updateLucyNotificationsConfig({ ackAll: true })}
                  className="px-2.5 py-1 rounded-lg border border-slate-800 bg-slate-900 text-slate-300 hover:text-white cursor-pointer whitespace-nowrap"
                >
                  Przeczytane
                </button>
              </div>
            </div>
          )}

          {/* Views */}

          {(activeView === 'hyperspace' || activeView === 'fleet') && (
            <Suspense
              fallback={
                <div className="rounded-xl border border-slate-800/80 bg-[#0b1019] p-6 text-xs font-mono text-slate-400">
                  Ładowanie modułu {VIEW_LABELS[activeView]}...
                </div>
              }
            >
              {activeView === 'hyperspace' && (
                <HyperspaceChannelPanel
                  state={state}
                  hyperspaceBusy={hyperspaceBusy}
                  lucyPolling={lucyPolling}
                  raidBusy={raidBusy}
                  githubSyncing={githubSyncing}
                  onScanHyperspace={scanHyperspace}
                  onReplyHyperspace={replyHyperspace}
                  onDispatchRescue={dispatchHyperspaceRescue}
                  onBroadcastEmergency={broadcastEmergencyHyperspace}
                  onPollLucyNotifications={pollLucyNotifications}
                  onUpdateLucyNotificationsConfig={updateLucyNotificationsConfig}
                  onSyncRaidMirror={syncRaidMirror}
                  onVerifyRaidMirror={verifyRaidMirror}
                  onUpdateRaidVmNode={updateRaidVmNode}
                  onSyncGithub={() => syncGithub('bidirectional')}
                  onAskNikola={(prompt) => {
                    setActiveView('chat');
                    void sendChatMessage({ text: prompt, targetAi: 'linux_shadow_si_vm' });
                  }}
                  onOpenFleetMap={() => setActiveView('fleet')}
                  onDisableAirGap={async () => {
                    await toggleLocalFleetLockdown(false);
                  }}
                  worldRestorationBusy={worldRestorationBusy}
                  onDispatchWorldRestoration={dispatchWorldRestoration}
                  infraActionBusy={infraActionBusy}
                  onDownloadAlexandria={downloadAlexandriaArchive}
                  onEncryptVault={encryptCryptoVault}
                  onVerifyVault={verifyCryptoVault}
                  onEmergencyAiAction={triggerEmergencyAiAction}
                  onImportKnowledgeItem={importKnowledgeItem}
                  onDeleteKnowledgeItem={deleteKnowledgeItem}
                  onOpenChat={() => setActiveView('chat')}
                />
              )}

              {activeView === 'fleet' && (
                <FleetModulePanel
                  state={state}
                  fleetScanning={fleetScanning}
                  onScanFleet={scanFleet}
                  onFleetCommand={sendFleetCommand}
                  onSendScanToNikola={(prompt) => {
                    setActiveView('chat');
                    void sendChatMessage({ text: prompt, runAsRoot: true });
                  }}
                  onRestoreDoubleVpn={async () => {
                    await updateDoubleVpn({ restoreDoubleVpn: true });
                  }}
                  onCaptureSnapshot={saveSnapshot}
                />
              )}
            </Suspense>
          )}

          {activeView === 'chat' && (
            <NikolaChatPanel
              state={state}
              aegis2SubagentStatus={aegis2SubagentStatus}
              linuxVmSubagentStatus={linuxVmSubagentStatus}
              chatSending={chatSending}
              lucyPolling={lucyPolling}
              proactiveBusy={proactiveBusy}
              unlockBusy={unlockBusy}
              infraActionBusy={infraActionBusy}
              onSendChat={sendChatMessage}
              onClearChat={clearChat}
              onPollLucyNotifications={pollLucyNotifications}
              onUpdateLucyNotificationsConfig={updateLucyNotificationsConfig}
              onSwitchView={handleChatSwitchView}
              onScaleBurst={handleScaleBurst}
              onToggleFailover={handleToggleFailover}
              onSyncSystem={handleChatSyncSystem}
              onRestoreDoubleVpn={handleChatRestoreDoubleVpn}
              onTriggerProactive={triggerProactiveNikola}
              onUnlockSystem={handleChatUnlockSystem}
              onUpdateVllmHybrid={updateVllmHybrid}
              onReprocessPendingRoot={reprocessPendingRoot}
              onSummonChatWidget={summonChatWidget}
              spontaneousChat={spontaneousChat}
              spontaneousTypingReason={spontaneousTypingReason}
              spontaneousBusy={spontaneousBusy}
              onNudgeSpontaneous={nudgeSpontaneousAi}
              onUpdateSpontaneousConfig={updateSpontaneousConfig}
              onMarkSpontaneousRead={markSpontaneousRead}
              onToggleMessagePin={toggleSpontaneousMessagePin}
              onMutateSpontaneousMemory={mutateSpontaneousMemory}
            />
          )}

          {activeView !== 'chat' && (
            <Suspense
              fallback={
                <div className="rounded-xl border border-slate-800/80 bg-[#0b1019] p-6 text-xs font-mono text-slate-400">
                  Ładowanie modułu {VIEW_LABELS[activeView]}...
                </div>
              }
            >
              {activeView === 'mitek1_abarkus' && (
                <Mitek1AbarkusPanel
                  mitek1Abarkus={state.mitek1Abarkus}
                  busy={mitek1AbarkusBusy}
                  onAction={triggerMitek1AbarkusAction}
                  onOpenChat={() => setActiveView('chat')}
                  onOpenConsole={() => setActiveView('console')}
                />
              )}

              {activeView === 'sovereign_nexus' && (
                <SovereignNexusPanel
                  state={state}
                  onStateUpdated={(nextState) => {
                    applyExternalState(nextState);
                    void refreshSubagentStatus('linux_shadow_si_vm');
                  }}
                />
              )}

              {activeView === 'mitek1_np10' && (
                <Mitek1NonPositionalPanel
                  mitek1NonPositional={state.mitek1NonPositional}
                  busy={mitek1Np10Busy}
                  onAction={triggerMitek1Np10Action}
                  onOpenChat={() => setActiveView('chat')}
                  onOpenConsole={() => setActiveView('console')}
                />
              )}

              {activeView === 'mateusz1' && (
                <Mateusz1WorkbenchPanel
                  mateusz1System={state.mateusz1System}
                  busy={mateusz1Busy}
                  onAction={triggerMateusz1Action}
                  onOpenFleet={() => setActiveView('fleet')}
                  onOpenSubagent={() => setActiveView('subagent')}
                />
              )}

              {activeView === 'subagent' && (
                <SubagentNikolaPanel
                  subagentStatus={subagentStatus}
                  aegis2SubagentStatus={aegis2SubagentStatus}
                  linuxVmSubagentStatus={linuxVmSubagentStatus}
                  securityAudit={state.securityAudit}
                  universalRhythmics={state.universalRhythmics}
                  rhythmicsBusy={rhythmicsBusy}
                  matrixNumericSystem={state.matrixNumericSystem}
                  matrixNumericBusy={matrixNumericBusy}
                  hamachiSphericalMesh={state.hamachiSphericalMesh}
                  hamachiMeshBusy={hamachiMeshBusy}
                  linuxVmAutonomy={state.linuxVmAutonomy}
                  linuxVmAutonomyBusy={linuxVmAutonomyBusy}
                  stateMatrixSigma={state.stateMatrixSigma}
                  stateMatrixBusy={stateMatrixBusy}
                  structuralInfinity8d={state.structuralInfinity8d}
                  structural8dBusy={structural8dBusy}
                  mitekAsaEvolution={state.mitekAsaEvolution}
                  mitekAsaBusy={mitekAsaBusy}
                  subagentBusy={subagentBusy}
                  onRefreshStatus={refreshSubagentStatus}
                  onLaunchAegis2={launchAegis2Subagent}
                  onLaunchLinuxVm={launchLinuxVmSubagent}
                  onExecuteCommand={executeSubagentCommand}
                  onRunAegisAudit={runAegisSecurityAudit}
                  onUpdateNikolaPrivileges={updateNikolaPrivileges}
                  onApplyRhythmics={applyRhythmicsMethod}
                  onLearnRhythmics={learnRhythmicsMethod}
                  onTransposeMatrixNumeric={transposeMatrixNumeric}
                  onHamachiMeshAction={triggerHamachiMeshAction}
                  onLinuxVmAutonomyAction={triggerLinuxVmAutonomyAction}
                  onStateMatrixAction={triggerStateMatrixAction}
                  onStructural8dAction={triggerStructural8dAction}
                  onMitekAsaAction={triggerMitekAsaAction}
                  onOpenChat={() => setActiveView('chat')}
                  onOpenHyperspace={() => setActiveView('hyperspace')}
                />
              )}

              {activeView === 'masha_ai' && (
                <MashaNumericalAiPanel
                  state={state}
                  mashaBusy={mashaBusy}
                  matrixNumericBusy={matrixNumericBusy}
                  onTransposeMatrixNumeric={transposeMatrixNumeric}
                  onCalculateConvergence={calculateMashaConvergence}
                  onGenerateQnA={generateMashaQnA}
                  onClearBuffer={clearMashaBuffer}
                  onSimulateBufferLock={simulateMashaBufferLock}
                  onConfigureUniversalBot={configureUniversalBot}
                  onExportIntegration={exportMashaIntegration}
                />
              )}

              {activeView === 'live' && (
                <LiveDisplayCanvas
                  state={state}
                  wsStatus={wsStatus}
                  rttMs={rttMs}
                  vncPassword={vncPassword}
                  onPower={sendPower}
                  onPointer={sendPointer}
                  onKey={sendKey}
                  onQualityChange={async (quality) => {
                    await updateEndpoint({ quality });
                  }}
                  onSwitchToNativeWs={async () => {
                    await updateEndpoint({ transportMode: 'ue5-pixel-streaming' });
                  }}
                  onRestoreDoubleVpn={async () => {
                    await updateDoubleVpn({ restoreDoubleVpn: true });
                  }}
                  onCaptureSnapshot={saveSnapshot}
                />
              )}

              {activeView === 'console' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap sm:inline-flex max-w-full rounded-xl border border-slate-800/80 bg-[#0b1019] p-1 gap-1">
                    <button
                      type="button"
                      onClick={() => setConsoleSubTab('terminal')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                        consoleSubTab === 'terminal'
                          ? 'bg-cyan-400 text-slate-950 font-semibold'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      Konsola VM (vLLM SSH+MCP)
                    </button>
                    <button
                      type="button"
                      onClick={() => setConsoleSubTab('resources')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                        consoleSubTab === 'resources'
                          ? 'bg-cyan-400 text-slate-950 font-semibold'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      Dynamiczne Zasoby VM
                    </button>
                  </div>

                  {consoleSubTab === 'terminal' ? (
                    <VmConsolePanel
                      state={state}
                      unlockBusy={unlockBusy}
                      kernelBusy={kernelBusy}
                      subagentBusy={subagentBusy}
                      onSendCommand={sendCommand}
                      onExecuteUniversalKernel={executeUniversalKernelCommand}
                      onUpgradeShadowKernel={upgradeShadowKernel}
                      onReprocessAllRoot={reprocessPendingRoot}
                      onRunViaLinuxVmSubagent={async (cmd) => {
                        await sendCommand(`@linux_shadow_si_vm ${cmd}`);
                      }}
                      onUpdateVllmHybrid={updateVllmHybrid}
                      onUnlockSystem={unlockSystem}
                    />
                  ) : (
                    <ResourceAllocationPanel state={state} onUpdateResources={updateResources} />
                  )}
                </div>
              )}

              {activeView === 'connection' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap sm:inline-flex max-w-full rounded-xl border border-slate-800/80 bg-[#0b1019] p-1 gap-1">
                    <button
                      type="button"
                      onClick={() => setConnectionSubTab('config')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                        connectionSubTab === 'config'
                          ? 'bg-cyan-400 text-slate-950 font-semibold'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      Konfiguracja · GitHub · RAID-1 · Double VPN
                    </button>
                    <button
                      type="button"
                      onClick={() => setConnectionSubTab('logs')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                        connectionSubTab === 'logs'
                          ? 'bg-cyan-400 text-slate-950 font-semibold'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      Zrzuty UE 5.6 i Dziennik ({state.snapshots.length})
                    </button>
                  </div>

                  {connectionSubTab === 'config' ? (
                    <EndpointConfigPanel
                      state={state}
                      clientId={clientId}
                      vncPassword={vncPassword}
                      githubSyncing={githubSyncing}
                      raidBusy={raidBusy}
                      vllmServerBusy={vllmServerBusy}
                      onVncPasswordChange={setVncPassword}
                      onSaveEndpoint={updateEndpoint}
                      onSaveVllmHybrid={updateVllmHybrid}
                      onConfigureVllmServer={configureVllmServer}
                      onTestVllmServer={testVllmServer}
                      onSaveDoubleVpn={updateDoubleVpn}
                      onSyncGithub={syncGithub}
                      onUpdateGithubConfig={updateGithubConfig}
                      onSyncRaidMirror={syncRaidMirror}
                      onVerifyRaidMirror={verifyRaidMirror}
                    />
                  ) : (
                    <SnapshotsLogPanel
                      state={state}
                      onDeleteSnapshot={deleteSnapshot}
                      onGoToLiveForSnapshot={() => setActiveView('live')}
                    />
                  )}
                </div>
              )}
            </Suspense>
          )}
        </main>
      </div>

      {/* Mobile Thumb-Zone Bottom Dock on secondary views (compact <= 56px, zero overlap with chat composer) */}
      {!isChatView && (
        <nav
          aria-label="Szybka nawigacja mobilna"
          className="lg:hidden fixed bottom-0 inset-x-0 z-30 border-t border-zinc-800/90 bg-[#0c0e12] pb-safe"
        >
          <div className="grid grid-cols-5 h-14 max-w-lg mx-auto px-1">
            {(
              [
                { id: 'chat', label: 'Czat', icon: MessageSquare },
                { id: 'mitek1_abarkus', label: 'Abarkus', icon: Cpu },
                { id: 'sovereign_nexus', label: 'Nexus', icon: Layers },
                { id: 'console', label: 'Konsola', icon: Terminal },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = activeView === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onTouchStart={() => prefetchViewChunk(tab.id)}
                  onClick={() => handleSelectView(tab.id)}
                  className={`flex flex-col items-center justify-center gap-0.5 min-h-[44px] rounded-lg text-[10px] font-medium transition-colors cursor-pointer ${
                    active ? 'text-cyan-300' : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span className="truncate">{tab.label}</span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="flex flex-col items-center justify-center gap-0.5 min-h-[44px] rounded-lg text-[10px] font-medium text-zinc-400 hover:text-zinc-200 transition-colors cursor-pointer"
            >
              <Menu className="w-4 h-4" />
              <span>Więcej</span>
            </button>
          </div>
        </nav>
      )}

      {/* Quick Return to Chat Floating Action on desktop secondary views */}
      {activeView !== 'chat' &&
        activeView !== 'mateusz1' &&
        activeView !== 'hyperspace' &&
        activeView !== 'console' && (
        <button
          type="button"
          onClick={() => handleSelectView('chat')}
          className="hidden lg:inline-flex fixed bottom-5 right-5 z-40 items-center gap-2 px-4 py-2.5 rounded-xl border border-zinc-700/85 bg-[#12151b] text-zinc-100 hover:border-cyan-400/60 hover:bg-[#171a21] shadow-lg transition-colors cursor-pointer"
        >
          <Shield className="w-4 h-4 text-cyan-400" />
          <span className="text-xs font-medium">Wróć do czatu</span>
        </button>
      )}

      {/* Command Palette (Ctrl+K / ⌘K) */}
      {commandPaletteOpen && (
        <Suspense fallback={null}>
          <CommandPaletteModal
            open={commandPaletteOpen}
            actions={commandPaletteActions}
            onClose={() => setCommandPaletteOpen(false)}
          />
        </Suspense>
      )}
    </div>
  );
}
