import type {
  DoubleVpnPatch,
  DoubleVpnPolicyState,
  VmTransmissionState,
  VpnConnectionMode,
  VpnProtocol,
} from '../types/transmission';

const ENDPOINT_REGEX = /^[a-zA-Z0-9.-]+:\d{1,5}$/;
const VALID_MODES = new Set<VpnConnectionMode>(['double-vpn', 'single-vpn', 'direct']);
const VALID_PROTOCOLS = new Set<VpnProtocol>([
  'WireGuard',
  'OpenVPN-DCO',
  'OpenVPN-TLS',
  'IPsec-IKEv2',
  'L2TP-IPsec-Legacy',
]);

function cipherForProtocol(protocol: VpnProtocol): string {
  switch (protocol) {
    case 'WireGuard':
      return 'ChaCha20-Poly1305';
    case 'OpenVPN-DCO':
    case 'OpenVPN-TLS':
      return 'AES-256-GCM';
    case 'IPsec-IKEv2':
      return 'AES-256-GCM+SHA-384';
    case 'L2TP-IPsec-Legacy':
      return 'AES-256-CBC+HMAC-SHA256';
  }
}

export function createInitialDoubleVpnPolicy(
  nowIso = new Date().toISOString()
): DoubleVpnPolicyState {
  return {
    enforceDoubleVpnOnly: true,
    requestedMode: 'double-vpn',
    hop1: {
      id: 'hop1',
      name: 'Hop 1 · CH-Zurich Entry',
      protocol: 'WireGuard',
      endpoint: 'ch-zrh-01.vpn.internal:51820',
      cipher: 'ChaCha20-Poly1305',
      connected: true,
      latencyMs: 14,
    },
    hop2: {
      id: 'hop2',
      name: 'Hop 2 · IS-Reykjavik Exit',
      protocol: 'WireGuard',
      endpoint: 'is-rek-04.vpn.internal:51820',
      cipher: 'ChaCha20-Poly1305',
      connected: true,
      latencyMs: 21,
    },
    tunnelActive: true,
    killSwitchEngaged: false,
    blockReason: null,
    blockedAttemptsCount: 0,
    lastVerifiedAt: nowIso,
  };
}

export function evaluateDoubleVpnGate(policy: DoubleVpnPolicyState): {
  allowed: boolean;
  reason: string | null;
} {
  if (policy.requestedMode !== 'double-vpn') {
    const modeLabel =
      policy.requestedMode === 'direct'
        ? 'połączenie bezpośrednie (bez VPN)'
        : 'pojedynczy VPN (single-hop)';
    return {
      allowed: false,
      reason: `Reguła Double VPN Only zablokowała ${modeLabel}. Dozwolone jest wyłącznie dwuskokowe połączenie Double VPN.`,
    };
  }

  if (!policy.hop1.connected || !policy.hop2.connected) {
    const missing = !policy.hop1.connected && !policy.hop2.connected
      ? 'oba węzły (Hop 1 i Hop 2)'
      : !policy.hop1.connected
        ? 'węzeł wejściowy (Hop 1)'
        : 'węzeł wyjściowy (Hop 2)';
    return {
      allowed: false,
      reason: `Kill Switch aktywny: rozłączono ${missing}. Transmisja wymaga obu aktywnych tuneli Double VPN.`,
    };
  }

  if (
    policy.hop1.endpoint.trim().toLowerCase() ===
    policy.hop2.endpoint.trim().toLowerCase()
  ) {
    return {
      allowed: false,
      reason:
        'Reguła Double VPN Only: Hop 1 i Hop 2 muszą wskazywać na dwa różne serwery VPN.',
    };
  }

  return { allowed: true, reason: null };
}

export function applyDoubleVpnPatch(
  state: VmTransmissionState,
  patch: DoubleVpnPatch,
  nowIso = new Date().toISOString()
): { ok: true; state: VmTransmissionState; logMessage: string; blocked: boolean } | { ok: false; error: string } {
  const cur = state.doubleVpn;

  if (patch.restoreDoubleVpn) {
    const restored: DoubleVpnPolicyState = {
      ...cur,
      enforceDoubleVpnOnly: true,
      requestedMode: 'double-vpn',
      hop1: { ...cur.hop1, connected: true },
      hop2: { ...cur.hop2, connected: true },
      tunnelActive: true,
      killSwitchEngaged: false,
      blockReason: null,
      lastVerifiedAt: nowIso,
    };
    const gate = evaluateDoubleVpnGate(restored);
    const finalPolicy: DoubleVpnPolicyState = {
      ...restored,
      tunnelActive: gate.allowed,
      killSwitchEngaged: !gate.allowed,
      blockReason: gate.reason,
    };
    const msg = gate.allowed
      ? `Przywrócono pełny tunel Double VPN (${finalPolicy.hop1.endpoint} -> ${finalPolicy.hop2.endpoint}).`
      : gate.reason ?? 'Nie udało się przywrócić tunelu Double VPN.';
    return {
      ok: true,
      blocked: !gate.allowed,
      logMessage: msg,
      state: {
        ...state,
        doubleVpn: finalPolicy,
      },
    };
  }

  const nextHop1 = { ...cur.hop1 };
  const nextHop2 = { ...cur.hop2 };
  let nextMode: VpnConnectionMode = cur.requestedMode;

  if (patch.requestedMode !== undefined) {
    if (!VALID_MODES.has(patch.requestedMode)) {
      return { ok: false, error: 'Nieprawidłowy tryb połączenia VPN.' };
    }
    nextMode = patch.requestedMode;
  }

  for (const [key, target] of [
    ['hop1', nextHop1],
    ['hop2', nextHop2],
  ] as const) {
    const hopPatch = patch[key];
    if (!hopPatch) continue;
    if (hopPatch.name !== undefined) {
      const name = hopPatch.name.trim();
      if (!name || name.length > 64) {
        return { ok: false, error: `Nazwa ${key.toUpperCase()} musi mieć 1–64 znaki.` };
      }
      target.name = name;
    }
    if (hopPatch.protocol !== undefined) {
      if (!VALID_PROTOCOLS.has(hopPatch.protocol)) {
        return {
          ok: false,
          error:
            'Dozwolone protokoły VPN: WireGuard, OpenVPN-DCO, OpenVPN-TLS, IPsec-IKEv2 lub L2TP-IPsec-Legacy.',
        };
      }
      target.protocol = hopPatch.protocol;
      target.cipher = cipherForProtocol(hopPatch.protocol);
    }
    if (hopPatch.endpoint !== undefined) {
      const ep = hopPatch.endpoint.trim();
      if (!ENDPOINT_REGEX.test(ep)) {
        return {
          ok: false,
          error: `Endpoint ${key.toUpperCase()} musi mieć format host:port (np. ch-zrh-01.vpn.internal:51820).`,
        };
      }
      target.endpoint = ep;
    }
    if (hopPatch.connected !== undefined) {
      target.connected = Boolean(hopPatch.connected);
    }
  }

  const candidate: DoubleVpnPolicyState = {
    ...cur,
    enforceDoubleVpnOnly: true,
    requestedMode: nextMode,
    hop1: nextHop1,
    hop2: nextHop2,
    lastVerifiedAt: nowIso,
  };

  const gate = evaluateDoubleVpnGate(candidate);
  const blocked = !gate.allowed;

  const finalPolicy: DoubleVpnPolicyState = {
    ...candidate,
    tunnelActive: gate.allowed,
    killSwitchEngaged: blocked,
    blockReason: gate.reason,
    blockedAttemptsCount: cur.blockedAttemptsCount + (blocked ? 1 : 0),
  };

  const logMessage = blocked
    ? gate.reason ?? 'Zablokowano połączenie niezgodne z regułą Double VPN Only.'
    : `Zweryfikowano tunel Double VPN: ${nextHop1.protocol} (${nextHop1.endpoint}) -> ${nextHop2.protocol} (${nextHop2.endpoint}).`;

  return {
    ok: true,
    blocked,
    logMessage,
    state: {
      ...state,
      doubleVpn: finalPolicy,
    },
  };
}

export function recordDoubleVpnBlockedAttempt(
  state: VmTransmissionState,
  actionLabel: string,
  nowIso = new Date().toISOString()
): { state: VmTransmissionState; reason: string } {
  const gate = evaluateDoubleVpnGate(state.doubleVpn);
  const reason =
    gate.reason ??
    'Zablokowano operację — wymagane jest aktywne połączenie Double VPN.';

  return {
    reason,
    state: {
      ...state,
      doubleVpn: {
        ...state.doubleVpn,
        tunnelActive: false,
        killSwitchEngaged: true,
        blockReason: reason,
        blockedAttemptsCount: state.doubleVpn.blockedAttemptsCount + 1,
        lastVerifiedAt: nowIso,
      },
      eventLog: [
        {
          id: `sec-${Date.now().toString(36)}`,
          ts: nowIso,
          level: 'error' as const,
          category: 'security' as const,
          message: `Double VPN Kill Switch zablokował "${actionLabel}": ${reason}`,
        },
        ...state.eventLog,
      ].slice(0, 100),
    },
  };
}
