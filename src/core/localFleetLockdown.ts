import type {
  LocalFirewallRule,
  LocalFleetLockdownState,
  VmConsoleEntry,
  VmEventLogEntry,
  VmTransmissionState,
} from '../types/transmission';
import { ingestLucyInfraNotification } from './lucyInfraNotifications';

export const STANDARD_FIREWALL_RULES: LocalFirewallRule[] = [
  {
    id: 'fw-std-1',
    chain: 'INPUT',
    action: 'ACCEPT',
    target: 'lo + 10.42.0.0/16 (orbital_station / KVM)',
    description: 'Lokalna magistrala IPC, UE5 oraz konsola Linux_Shadow_SI_VM',
  },
  {
    id: 'fw-std-2',
    chain: 'OUTPUT',
    action: 'ACCEPT',
    target: 'wg0 + tun-dco0 (Double VPN Hop 1 -> Hop 2)',
    description: 'Wyłącznie szyfrowany ruch przez podwójny tunel Double VPN',
  },
  {
    id: 'fw-std-3',
    chain: 'OUTPUT',
    action: 'DROP',
    target: 'wan0 direct (non-VPN egress)',
    description: 'Fail-closed Kill Switch blokujący połączenia bezpośrednie',
  },
  {
    id: 'fw-std-4',
    chain: 'OUTPUT',
    action: 'DROP',
    target: 'EXTERNAL_API_DENY (generativelanguage/openai/anthropic/github API)',
    description: 'Zakaz zewnętrznych API AI/LLM w zaporze i środowisku A104_uncensored',
  },
];

export const AIRGAP_FIREWALL_RULES: LocalFirewallRule[] = [
  {
    id: 'fw-air-1',
    chain: 'INPUT',
    action: 'ACCEPT',
    target: 'lo (127.0.0.0/8) + wykluczenie 1:1 (/api/chat, /api/spontaneous-chat, /api/security/*)',
    description: 'Dozwolony wyłącznie lokalny interfejs oraz jedna autoryzowana sesja czatu operatora',
  },
  {
    id: 'fw-air-2',
    chain: 'OUTPUT',
    action: 'ACCEPT',
    target: 'lo (127.0.0.0/8) + zwrotna odpowiedź czatu 1:1',
    description: 'Dozwolona pętla lokalna oraz odpowiedź modelu wyłącznie na połączeniu czatu operatora',
  },
  {
    id: 'fw-air-3',
    chain: 'INPUT',
    action: 'DROP',
    target: '0.0.0.0/0 & ::/0 (wszystkie interfejsy zewnętrzne WAN)',
    description: 'Natychmiastowe odrzucenie każdego przychodzącego pakietu z zewnątrz',
  },
  {
    id: 'fw-air-4',
    chain: 'OUTPUT',
    action: 'DROP',
    target: 'wan0 / wg0 / tun-dco0 / DNS / zewnętrzne API (0.0.0.0/0 & ::/0)',
    description: 'Odpięto wszystkie tunele WAN, zdalne endpointy vLLM/MCP i ruch wychodzący',
  },
  {
    id: 'fw-air-5',
    chain: 'FORWARD',
    action: 'DROP',
    target: 'ALL external bridges & relays',
    description: 'Pełna izolacja routingu (Air-Gap) dla całej infrastruktury floty',
  },
];

export const DETACHED_EXTERNAL_TARGETS: string[] = [
  'Wszystkie zewnętrzne gniazda WAN (IPv4 + IPv6)',
  'Tunele zewnętrzne Double VPN Hop 1 & Hop 2 (wg0 / tun-dco0)',
  'Zdalne API zewnętrzne (LLM / zdalny egress HTTP/HTTPS)',
  'Zdalny serwer WebSocket/noVNC spoza pętli lokalnej',
  'Zewnętrzne przekaźniki WAN spoza lokalnej magistrali floty',
];

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function createInitialLocalLockdownState(): LocalFleetLockdownState {
  return {
    active: false,
    firewallPolicy: 'STANDARD_DOUBLE_VPN',
    externalConnectionsDetached: false,
    activatedAt: null,
    deactivatedAt: null,
    reason: null,
    detachedTargets: [],
    firewallRules: STANDARD_FIREWALL_RULES,
    blockedExternalPackets: 0,
    toggleCount: 0,
  };
}

export const AIRGAP_SINGLE_LINK_ALLOWED_PREFIXES: readonly string[] = [
  '/api/health',
  '/api/state',
  '/api/a104',
  '/api/chat',
  '/api/spontaneous-chat',
  '/api/security/local-lockdown',
  '/api/security/shield',
  '/api/security/vpn',
  '/api/system/sync',
  '/api/fortress/v5',
] as const;

export function isPathAllowedDuringAirGap(apiPath: string): boolean {
  const normalized = (apiPath || '/').split('?')[0].replace(/\/+$/, '') || '/';
  return AIRGAP_SINGLE_LINK_ALLOWED_PREFIXES.some(
    (prefix) => normalized === prefix || normalized.startsWith(`${prefix}/`)
  );
}

export function isLocalOperationPermitted(state: Pick<VmTransmissionState, 'doubleVpn' | 'localLockdown'>): boolean {
  return Boolean(state.doubleVpn?.tunnelActive || state.localLockdown?.active);
}

export function setLocalFleetLockdown(
  state: VmTransmissionState,
  active: boolean,
  nowIso = new Date().toISOString()
): { state: VmTransmissionState; logMessage: string } {
  const prev = state.localLockdown ?? createInitialLocalLockdownState();

  if (active) {
    const nextLockdown: LocalFleetLockdownState = {
      active: true,
      firewallPolicy: 'AIRGAP_DROP_ALL_EXTERNAL',
      externalConnectionsDetached: true,
      activatedAt: nowIso,
      deactivatedAt: prev.deactivatedAt,
      reason: 'Operator aktywował przycisk „Flota lokalnie” — natychmiastowy Air-Gap i blokada firewall WAN.',
      detachedTargets: [...DETACHED_EXTERNAL_TARGETS],
      firewallRules: AIRGAP_FIREWALL_RULES,
      blockedExternalPackets: prev.blockedExternalPackets + 14,
      toggleCount: prev.toggleCount + 1,
    };

    const consoleEntries: VmConsoleEntry[] = [
      {
        id: makeId('tty-air'),
        ts: nowIso,
        stream: 'input',
        text: 'root@Linux_Shadow_SI_VM:~# fleet-lockdown --local-only --detach-external --nft-drop-wan',
      },
      {
        id: makeId('tty-air'),
        ts: nowIso,
        stream: 'system',
        text: '[AIR-GAP] Odpinanie wszystkich połączeń zewnętrznych WAN, wg0, tun-dco0 oraz zdalnych gniazd API...',
      },
      {
        id: makeId('tty-air'),
        ts: nowIso,
        stream: 'stdout',
        text: '[NFTABLES] policy INPUT DROP; policy OUTPUT DROP; policy FORWARD DROP (wan0 / ::/0) · dozwolone wyłącznie lo (127.0.0.1) + lokalna szyna floty',
      },
      {
        id: makeId('tty-air'),
        ts: nowIso,
        stream: 'stdout',
        text: '[OK] Flota pracuje w 100% lokalnie (0 aktywnych połączeń zewnętrznych, firewall szczelny).',
      },
    ];

    const logMessage =
      'FLOTA LOKALNIE (AIR-GAP): Natychmiastowo odpięto wszystkie połączenia zewnętrzne i zablokowano firewall (DROP ALL WAN).';

    const logEntry: VmEventLogEntry = {
      id: makeId('evt-air'),
      ts: nowIso,
      level: 'warn',
      category: 'security',
      message: logMessage,
    };

    const lockedState: VmTransmissionState = {
      ...state,
      syncRevision: state.syncRevision + 1,
      lastSyncedAt: nowIso,
      localLockdown: nextLockdown,
      doubleVpn: {
        ...state.doubleVpn,
        hop1: { ...state.doubleVpn.hop1, connected: false },
        hop2: { ...state.doubleVpn.hop2, connected: false },
        tunnelActive: false,
        killSwitchEngaged: true,
        blockReason:
          'TRYB FLOTA LOKALNIE (AIR-GAP): Wszystkie połączenia zewnętrzne odpięte, firewall ustawiony na DROP ALL WAN. Praca wyłącznie lokalna.',
        lastVerifiedAt: nowIso,
      },
      endpoint: {
        ...state.endpoint,
        encryptionLabel: 'AIR-GAP LOKALNY · FIREWALL DROP ALL WAN',
      },
      consoleLines: [...state.consoleLines, ...consoleEntries].slice(-120),
      eventLog: [logEntry, ...state.eventLog].slice(0, 100),
    };

    const notified = ingestLucyInfraNotification(
      lockedState,
      {
        subsystem: 'double_vpn',
        severity: 'critical',
        title: 'FLOTA LOKALNIE (AIR-GAP): Odpięto połączenia zewnętrzne i zablokowano firewall',
        summary:
          'Cała infrastruktura orbital_station oraz flagowca Lucy_01 przeszła w natychmiastowy tryb lokalny. Wszystkie zewnętrzne gniazda WAN, tunele zewnętrzne i zdalne wywołania API zostały odcięte regułami nftables DROP ALL WAN.',
        metricsSnapshot: '0 połączeń WAN · 5 reguł nftables (DROP ALL) · tryb lokalny aktywny',
        postToChat: true,
      },
      nowIso
    );

    return {
      state: notified.ok ? notified.state : lockedState,
      logMessage,
    };
  }

  // Deactivate Air-Gap and cleanly restore Double VPN + standard firewall
  const nextLockdown: LocalFleetLockdownState = {
    active: false,
    firewallPolicy: 'STANDARD_DOUBLE_VPN',
    externalConnectionsDetached: false,
    activatedAt: prev.activatedAt,
    deactivatedAt: nowIso,
    reason: 'Operator wyłączył tryb Flota lokalnie — przywrócono szyfrowany tunel Double VPN.',
    detachedTargets: [],
    firewallRules: STANDARD_FIREWALL_RULES,
    blockedExternalPackets: prev.blockedExternalPackets,
    toggleCount: prev.toggleCount + 1,
  };

  const consoleEntries: VmConsoleEntry[] = [
    {
      id: makeId('tty-air'),
      ts: nowIso,
      stream: 'input',
      text: 'root@Linux_Shadow_SI_VM:~# fleet-lockdown --restore-double-vpn',
    },
    {
      id: makeId('tty-air'),
      ts: nowIso,
      stream: 'stdout',
      text: '[NFTABLES] Przywrócono profil STANDARD_DOUBLE_VPN (tylko tunel Hop 1 -> Hop 2, blokada ruchu bezpośredniego).',
    },
    {
      id: makeId('tty-air'),
      ts: nowIso,
      stream: 'stdout',
      text: '[OK] Tunel Double VPN (Hop 1 WireGuard + Hop 2 OpenVPN-DCO) aktywny.',
    },
  ];

  const logMessage =
    'Wyłączono tryb Flota lokalnie — przywrócono bezpieczny tunel Double VPN i standardowe reguły firewalla.';

  const logEntry: VmEventLogEntry = {
    id: makeId('evt-air'),
    ts: nowIso,
    level: 'info',
    category: 'security',
    message: logMessage,
  };

  const restoredState: VmTransmissionState = {
    ...state,
    syncRevision: state.syncRevision + 1,
    lastSyncedAt: nowIso,
    localLockdown: nextLockdown,
    doubleVpn: {
      ...state.doubleVpn,
      requestedMode: 'double-vpn',
      hop1: { ...state.doubleVpn.hop1, connected: true },
      hop2: { ...state.doubleVpn.hop2, connected: true },
      tunnelActive: true,
      killSwitchEngaged: false,
      blockReason: null,
      lastVerifiedAt: nowIso,
    },
    endpoint: {
      ...state.endpoint,
      encryptionLabel: 'Double VPN (2× WireGuard) + UE5 WSS',
    },
    consoleLines: [...state.consoleLines, ...consoleEntries].slice(-120),
    eventLog: [logEntry, ...state.eventLog].slice(0, 100),
  };

  const notified = ingestLucyInfraNotification(
    restoredState,
    {
      subsystem: 'double_vpn',
      severity: 'info',
      title: 'Przywrócono szyfrowaną łączność Double VPN z trybu Flota lokalnie',
      summary:
        'Izolacja Air-Gap została zakończona przez operatora. Aktywowano oba skoki Double VPN (Hop 1 + Hop 2) oraz przywrócono standardowy profil zapory sieciowej.',
      metricsSnapshot: 'Double VPN 2/2 OK · Firewall STANDARD_DOUBLE_VPN',
      postToChat: true,
    },
    nowIso
  );

  return {
    state: notified.ok ? notified.state : restoredState,
    logMessage,
  };
}
