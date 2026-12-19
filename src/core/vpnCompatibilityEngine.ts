import crypto from 'node:crypto';
import type { DoubleVpnPolicyState, VpnProtocol } from '../types/transmission.ts';
import { isBannedExternalApiHost } from './a104UncensoredEngine.ts';

export type VpnRoutingMode = 'app-only-strict' | 'vpn-compat-dual' | 'legacy-vpn-fallback';
export type VpnExportProfile = 'wireguard' | 'openvpn' | 'ipsec';

export const VPN_PROTOCOL_PRIORITY: readonly VpnProtocol[] = [
  'WireGuard',
  'OpenVPN-DCO',
  'OpenVPN-TLS',
  'IPsec-IKEv2',
  'L2TP-IPsec-Legacy',
] as const;

export const VPN_PROTOCOL_META: Record<
  VpnProtocol,
  {
    label: string;
    cipher: string;
    defaultPort: number;
    transport: 'UDP' | 'UDP/TCP';
    legacy: boolean;
    minTlsOrVersion: string;
    notes: string;
  }
> = {
  WireGuard: {
    label: 'WireGuard (główny, nowoczesny)',
    cipher: 'ChaCha20-Poly1305 + Curve25519 + BLAKE2s',
    defaultPort: 51820,
    transport: 'UDP',
    legacy: false,
    minTlsOrVersion: 'Noise_IKpsk2',
    notes: 'Zalecany profil o najniższym opóźnieniu i najnowszym szyfrowaniu.',
  },
  'OpenVPN-DCO': {
    label: 'OpenVPN-DCO (szybka kompatybilność)',
    cipher: 'AES-256-GCM',
    defaultPort: 1194,
    transport: 'UDP/TCP',
    legacy: false,
    minTlsOrVersion: 'TLS 1.3',
    notes: 'Kompatybilny ze starszymi sieciami blokującymi WireGuard (opcjonalnie TCP/443).',
  },
  'OpenVPN-TLS': {
    label: 'OpenVPN TLS (wsteczna kompatybilność)',
    cipher: 'AES-256-GCM (fallback AES-256-CBC)',
    defaultPort: 443,
    transport: 'UDP/TCP',
    legacy: false,
    minTlsOrVersion: 'TLS 1.2',
    notes: 'Działa za zaporami przepuszczającymi tylko port 443 (TCP/UDP).',
  },
  'IPsec-IKEv2': {
    label: 'IPsec / IKEv2 (systemy korporacyjne / starsze OS)',
    cipher: 'AES-256-GCM + SHA-384 (MODP-2048)',
    defaultPort: 500,
    transport: 'UDP',
    legacy: true,
    minTlsOrVersion: 'IKEv2 (RFC 7296)',
    notes: 'Obsługuje natywnych klientów Windows, iOS, macOS i strongSwan na Linuksie.',
  },
  'L2TP-IPsec-Legacy': {
    label: 'L2TP/IPsec (ostateczny fallback wsteczny)',
    cipher: 'AES-256-CBC + HMAC-SHA256',
    defaultPort: 1701,
    transport: 'UDP',
    legacy: true,
    minTlsOrVersion: 'IPsec Transport Mode',
    notes: 'Używać wyłącznie ze starszym sprzętem bez obsługi WireGuard/OpenVPN/IKEv2.',
  },
};

export interface VpnKeyMaterial {
  keyId: string;
  generatedAt: string;
  publicKeyB64: string;
  privateKeyB64: string;
  presharedKeyB64: string;
  peerPublicKeyB64: string;
  pskFingerprint: string;
  publicKeyFingerprint: string;
}

export interface VpnCompatPolicyConfig {
  preferredProtocol: VpnProtocol;
  routingMode: VpnRoutingMode;
  appOnlyRouting: boolean;
  backwardCompatEnabled: boolean;
  allowLegacyFallback: boolean;
  requireDoubleVpn: boolean;
  requireTls: boolean;
  killSwitchActive: boolean;
  appHost: string;
  appEndpoint: string;
  tunnelSubnet: string;
  customAllowlist: string[];
  mtu: number;
  updatedAt: string;
}

export interface VpnNegotiationResult {
  compatible: boolean;
  selectedProtocol: VpnProtocol | null;
  cipher: string | null;
  fallbackUsed: boolean;
  legacyDowngradeWarning: string | null;
  rejectedProtocols: VpnProtocol[];
  reason: string;
}

export interface VpnEgressDecision {
  allowed: boolean;
  targetNormalized: string;
  host: string | null;
  matchedRule: string;
  reason: string;
  mode: VpnRoutingMode;
  protocol: VpnProtocol;
}

export interface VpnCompatStatusSnapshot {
  keyId: string;
  generatedAt: string;
  publicKeyB64: string;
  peerPublicKeyB64: string;
  publicKeyFingerprint: string;
  pskFingerprint: string;
  config: VpnCompatPolicyConfig;
  protocolPriority: readonly VpnProtocol[];
  enabledProtocols: VpnProtocol[];
  manifestSealHex: string;
  blockedEgressCount: number;
  allowedEgressCount: number;
  lastNegotiation: VpnNegotiationResult | null;
  transportNotice: string;
}

// ASN.1 DER prefixes for raw 32-byte X25519 key extraction (RFC 8410)
const X25519_SPKI_PREFIX_LEN = 12;
const X25519_PKCS8_PREFIX_LEN = 16;

function extractRawX25519Key(der: Buffer, prefixLen: number): string {
  if (der.length !== prefixLen + 32) {
    throw new Error(`Unexpected X25519 DER length: ${der.length}`);
  }
  return der.subarray(prefixLen).toString('base64');
}

function sha256ShortFingerprint(value: string): string {
  const hex = crypto.createHash('sha256').update(value, 'utf8').digest('hex').toUpperCase();
  return `${hex.slice(0, 8)}-${hex.slice(8, 16)}-${hex.slice(16, 24)}`;
}

/**
 * Generates real Curve25519 (X25519) WireGuard-compatible keys and a 256-bit pre-shared key
 * using Node.js CSPRNG (`node:crypto`).
 */
export function generateRealVpnKeyMaterial(nowIso = new Date().toISOString()): VpnKeyMaterial {
  const serverPair = crypto.generateKeyPairSync('x25519');
  const peerPair = crypto.generateKeyPairSync('x25519');

  const publicKeyDer = serverPair.publicKey.export({ type: 'spki', format: 'der' });
  const privateKeyDer = serverPair.privateKey.export({ type: 'pkcs8', format: 'der' });
  const peerPublicKeyDer = peerPair.publicKey.export({ type: 'spki', format: 'der' });

  const publicKeyB64 = extractRawX25519Key(publicKeyDer, X25519_SPKI_PREFIX_LEN);
  const privateKeyB64 = extractRawX25519Key(privateKeyDer, X25519_PKCS8_PREFIX_LEN);
  const peerPublicKeyB64 = extractRawX25519Key(peerPublicKeyDer, X25519_SPKI_PREFIX_LEN);
  const presharedKeyB64 = crypto.randomBytes(32).toString('base64');
  const keyId = `wg-${crypto.randomBytes(6).toString('hex')}`;

  return {
    keyId,
    generatedAt: nowIso,
    publicKeyB64,
    privateKeyB64,
    presharedKeyB64,
    peerPublicKeyB64,
    pskFingerprint: sha256ShortFingerprint(presharedKeyB64),
    publicKeyFingerprint: sha256ShortFingerprint(publicKeyB64),
  };
}

/**
 * Sanitizes a hostname or host:port so it can never inject newlines, comments, or shell commands
 * into exported WireGuard / OpenVPN / strongSwan configuration files.
 */
export function sanitizeVpnHost(raw: string): string | null {
  const trimmed = raw.trim().toLowerCase();
  if (!trimmed || trimmed.length > 253) return null;
  // Disallow control characters, whitespace, quotes, semicolons, backticks, path separators
  if (!/^[a-z0-9.-]+(?::\d{1,5})?$/.test(trimmed)) return null;
  if (trimmed.includes('..') || trimmed.startsWith('.') || trimmed.endsWith('.')) return null;
  const parts = trimmed.split(':');
  if (parts.length === 2) {
    const port = Number(parts[1]);
    if (!Number.isInteger(port) || port < 1 || port > 65535) return null;
  }
  return trimmed;
}

export function extractHostnameOnly(raw: string): string | null {
  const clean = sanitizeVpnHost(raw);
  if (!clean) return null;
  return clean.split(':')[0] ?? null;
}

function isPrivateOrMetadataIp(host: string): boolean {
  const lower = host.toLowerCase();
  if (
    lower === 'metadata.google.internal' ||
    lower === 'metadata' ||
    lower.endsWith('.internal')
  ) {
    return true;
  }
  const ipv4Match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(lower);
  if (ipv4Match) {
    const octets = ipv4Match.slice(1).map((n) => Number(n));
    if (octets.some((n) => n < 0 || n > 255)) return true;
    const [a, b] = octets;
    if (a === 169 && b === 254) return true; // link-local / cloud metadata
    if (a === 10) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 0) return true;
    if (a === 127) return true;
  }
  if (lower === '::1' || lower === '[::1]') return true;
  return false;
}

export function createInitialVpnCompatConfig(
  appHost = 'localhost:3000',
  nowIso = new Date().toISOString()
): VpnCompatPolicyConfig {
  const safeAppHost = sanitizeVpnHost(appHost) ?? 'localhost:3000';
  const hostOnly = extractHostnameOnly(safeAppHost) ?? 'localhost';
  const safeEndpoint = hostOnly.includes(':') ? hostOnly : `${hostOnly}:51820`;
  return {
    preferredProtocol: 'WireGuard',
    routingMode: 'app-only-strict',
    appOnlyRouting: true,
    backwardCompatEnabled: true,
    allowLegacyFallback: true,
    requireDoubleVpn: true,
    requireTls: true,
    killSwitchActive: false,
    appHost: safeAppHost,
    appEndpoint: sanitizeVpnHost(safeEndpoint) ?? 'vpn.example.invalid:51820',
    tunnelSubnet: '10.97.0.2/32',
    customAllowlist: [],
    mtu: 1420,
    updatedAt: nowIso,
  };
}

export function getEnabledVpnProtocols(config: VpnCompatPolicyConfig): VpnProtocol[] {
  if (!config.backwardCompatEnabled) {
    return [config.preferredProtocol];
  }
  const ordered: VpnProtocol[] = [
    config.preferredProtocol,
    ...VPN_PROTOCOL_PRIORITY.filter((p) => p !== config.preferredProtocol),
  ];
  return config.allowLegacyFallback
    ? ordered
    : ordered.filter((p) => !VPN_PROTOCOL_META[p].legacy);
}

/**
 * Validates and applies a configuration patch without mutating caller state.
 */
export function applyVpnCompatConfigPatch(
  current: VpnCompatPolicyConfig,
  patch: Partial<{
    preferredProtocol: VpnProtocol;
    routingMode: VpnRoutingMode;
    appOnlyRouting: boolean;
    backwardCompatEnabled: boolean;
    allowLegacyFallback: boolean;
    requireDoubleVpn: boolean;
    requireTls: boolean;
    killSwitchActive: boolean;
    appHost: string;
    appEndpoint: string;
    customAllowlist: string[];
    mtu: number;
  }>,
  nowIso = new Date().toISOString()
): { ok: true; config: VpnCompatPolicyConfig } | { ok: false; error: string } {
  const next: VpnCompatPolicyConfig = { ...current, updatedAt: nowIso };

  if (patch.preferredProtocol !== undefined) {
    if (!VPN_PROTOCOL_PRIORITY.includes(patch.preferredProtocol)) {
      return {
        ok: false,
        error:
          'Nieznany protokół VPN. Obsługiwane: WireGuard, OpenVPN-DCO, OpenVPN-TLS, IPsec-IKEv2, L2TP-IPsec-Legacy.',
      };
    }
    next.preferredProtocol = patch.preferredProtocol;
  }

  if (patch.routingMode !== undefined) {
    if (!['app-only-strict', 'vpn-compat-dual', 'legacy-vpn-fallback'].includes(patch.routingMode)) {
      return { ok: false, error: 'Nieprawidłowy tryb routingu VPN.' };
    }
    next.routingMode = patch.routingMode;
    if (patch.routingMode === 'app-only-strict') {
      next.appOnlyRouting = true;
    }
  }

  if (typeof patch.appOnlyRouting === 'boolean') next.appOnlyRouting = patch.appOnlyRouting;
  if (typeof patch.backwardCompatEnabled === 'boolean') {
    next.backwardCompatEnabled = patch.backwardCompatEnabled;
  }
  if (typeof patch.allowLegacyFallback === 'boolean') {
    next.allowLegacyFallback = patch.allowLegacyFallback;
  }
  if (typeof patch.requireDoubleVpn === 'boolean') next.requireDoubleVpn = patch.requireDoubleVpn;
  if (typeof patch.requireTls === 'boolean') next.requireTls = patch.requireTls;
  if (typeof patch.killSwitchActive === 'boolean') next.killSwitchActive = patch.killSwitchActive;

  if (patch.appHost !== undefined) {
    const clean = sanitizeVpnHost(patch.appHost);
    if (!clean) {
      return { ok: false, error: 'Nieprawidłowy host aplikacji (dozwolone litery, cyfry, kropki, myślniki i opcjonalny port).' };
    }
    next.appHost = clean;
  }

  if (patch.appEndpoint !== undefined) {
    const clean = sanitizeVpnHost(patch.appEndpoint);
    if (!clean || !clean.includes(':')) {
      return { ok: false, error: 'Endpoint bramy VPN musi mieć format host:port (np. vpn.domena.pl:51820).' };
    }
    next.appEndpoint = clean;
  }

  if (patch.mtu !== undefined) {
    const mtuNum = Number(patch.mtu);
    if (!Number.isInteger(mtuNum) || mtuNum < 1200 || mtuNum > 1500) {
      return { ok: false, error: 'MTU musi być liczbą całkowitą z zakresu 1200–1500.' };
    }
    next.mtu = mtuNum;
  }

  if (patch.customAllowlist !== undefined) {
    if (!Array.isArray(patch.customAllowlist) || patch.customAllowlist.length > 25) {
      return { ok: false, error: 'Lista dozwolonych hostów może zawierać maksymalnie 25 wpisów.' };
    }
    const sanitized: string[] = [];
    for (const item of patch.customAllowlist) {
      if (typeof item !== 'string') continue;
      const trimmed = item.trim();
      if (!trimmed) continue;
      const clean = sanitizeVpnHost(trimmed);
      if (!clean) {
        return { ok: false, error: `Nieprawidłowy wpis na liście allowlist: "${trimmed}".` };
      }
      if (isBannedExternalApiHost(clean)) {
        return {
          ok: false,
          error: `Zakaz zewnętrznych API (EXTERNAL_API_DENY): host "${clean}" jest zablokowany w polityce A104_uncensored.`,
        };
      }
      if (!sanitized.includes(clean)) sanitized.push(clean);
    }
    next.customAllowlist = sanitized;
  }

  return { ok: true, config: next };
}

/**
 * Negotiates the strongest mutually supported VPN protocol between the server policy
 * and a connecting client (supporting backward compatibility with OpenVPN / IPsec / legacy VPNs).
 */
export function negotiateVpnProtocol(
  config: VpnCompatPolicyConfig,
  clientProtocols: string[]
): VpnNegotiationResult {
  const enabled = getEnabledVpnProtocols(config);
  const validClient = clientProtocols.filter((p): p is VpnProtocol =>
    VPN_PROTOCOL_PRIORITY.includes(p as VpnProtocol)
  );
  const rejectedProtocols = validClient.filter((p) => !enabled.includes(p));

  const chosen = enabled.find((p) => validClient.includes(p)) ?? null;
  if (!chosen) {
    return {
      compatible: false,
      selectedProtocol: null,
      cipher: null,
      fallbackUsed: false,
      legacyDowngradeWarning: null,
      rejectedProtocols,
      reason: config.allowLegacyFallback
        ? 'Brak wspólnego protokołu VPN między klientem a serwerem.'
        : 'Połączenie odrzucone: klient oferuje wyłącznie starsze protokoły, a fallback legacy jest wyłączony.',
    };
  }

  const meta = VPN_PROTOCOL_META[chosen];
  const fallbackUsed = chosen !== config.preferredProtocol;
  const legacyDowngradeWarning = meta.legacy
    ? `Aktywowano starszy protokół wsteczny ${chosen} (${meta.cipher}). Zalecana aktualizacja klienta do WireGuard lub OpenVPN-DCO.`
    : null;

  return {
    compatible: true,
    selectedProtocol: chosen,
    cipher: meta.cipher,
    fallbackUsed,
    legacyDowngradeWarning,
    rejectedProtocols,
    reason: fallbackUsed
      ? `Wynegocjowano kompatybilność wsteczną: ${chosen} (${meta.minTlsOrVersion}).`
      : `Wynegocjowano główny profil: ${chosen} (${meta.minTlsOrVersion}).`,
  };
}

/**
 * Evaluates whether a target destination URL/host is permitted under the active
 * App-Only Egress + Double VPN + Kill Switch policy.
 */
export function evaluateAppOnlyEgress(
  config: VpnCompatPolicyConfig,
  doubleVpn: DoubleVpnPolicyState,
  targetRaw: string
): VpnEgressDecision {
  const base = {
    targetNormalized: targetRaw.trim().slice(0, 260),
    mode: config.routingMode,
    protocol: config.preferredProtocol,
  };

  if (config.killSwitchActive || doubleVpn.killSwitchEngaged) {
    return {
      ...base,
      host: null,
      allowed: false,
      matchedRule: 'KILL_SWITCH_DROP_ALL',
      reason: 'Kill Switch jest aktywny — wszelki ruch wychodzący poza bieżącą sesję operatora jest zablokowany.',
    };
  }

  if (config.requireDoubleVpn && !doubleVpn.tunnelActive) {
    return {
      ...base,
      host: null,
      allowed: false,
      matchedRule: 'DOUBLE_VPN_REQUIRED',
      reason: 'Wymagany aktywny tunel Double VPN (oba skoki muszą być podłączone).',
    };
  }

  const trimmed = targetRaw.trim();
  if (!trimmed) {
    return {
      ...base,
      host: null,
      allowed: false,
      matchedRule: 'INVALID_TARGET',
      reason: 'Cel połączenia nie może być pusty.',
    };
  }

  let parsedUrl: URL;
  try {
    parsedUrl = /^https?:\/\//i.test(trimmed) ? new URL(trimmed) : new URL(`https://${trimmed}`);
  } catch {
    return {
      ...base,
      host: null,
      allowed: false,
      matchedRule: 'INVALID_URL',
      reason: 'Nieprawidłowy adres URL lub host docelowy.',
    };
  }

  const hostLower = parsedUrl.hostname.toLowerCase();
  const hostPortLower = parsedUrl.host.toLowerCase();
  const appHostOnly = extractHostnameOnly(config.appHost) ?? 'localhost';
  const appHostFull = sanitizeVpnHost(config.appHost) ?? appHostOnly;

  const isAppHost = hostLower === appHostOnly || hostPortLower === appHostFull;

  if (!isAppHost && isPrivateOrMetadataIp(hostLower)) {
    return {
      ...base,
      host: hostLower,
      allowed: false,
      matchedRule: 'BLOCK_PRIVATE_OR_METADATA',
      reason: `Zablokowano adres wewnętrzny/metadanych (${hostLower}) w ochronie przed SSRF.`,
    };
  }

  if (config.requireTls && parsedUrl.protocol !== 'https:' && !isAppHost) {
    return {
      ...base,
      host: hostLower,
      allowed: false,
      matchedRule: 'TLS_REQUIRED',
      reason: 'Polityka wymaga szyfrowanego połączenia HTTPS/TLS dla ruchu przez bramę VPN.',
    };
  }

  if (isBannedExternalApiHost(hostLower)) {
    return {
      ...base,
      host: hostLower,
      allowed: false,
      matchedRule: 'EXTERNAL_API_DENY',
      reason: `Zablokowano zewnętrzne API (${hostLower}) — polityka A104_uncensored zakazuje ruchu do zewnętrznych API AI/chmurowych.`,
    };
  }

  if (isAppHost) {
    return {
      ...base,
      host: hostLower,
      allowed: true,
      matchedRule: 'ALLOW_ONLY_THIS_APP',
      reason: `Dozwolone: ruch kierowany bezpośrednio do tej aplikacji (${appHostFull}).`,
    };
  }

  const allowedCustom = config.customAllowlist.some((entry) => {
    const cleanEntryHost = extractHostnameOnly(entry);
    return entry === hostPortLower || (cleanEntryHost !== null && hostLower === cleanEntryHost);
  });

  if (allowedCustom) {
    return {
      ...base,
      host: hostLower,
      allowed: true,
      matchedRule: 'ALLOW_OPERATOR_ALLOWLIST',
      reason: `Dozwolone: host ${hostLower} znajduje się na jawnej liście allowlist operatora.`,
    };
  }

  if (config.appOnlyRouting) {
    return {
      ...base,
      host: hostLower,
      allowed: false,
      matchedRule: 'DROP_NON_APP_DESTINATION',
      reason: `Zablokowano: tryb „Tylko ta aplikacja” przepuszcza ruch wyłącznie do ${appHostFull} (i jawnej listy allowlist).`,
    };
  }

  return {
    ...base,
    host: hostLower,
    allowed: true,
    matchedRule: 'ALLOW_DUAL_VPN_EGRESS',
    reason: `Dozwolone w trybie dual-tunnel przez ${config.preferredProtocol} (TLS wymagany: ${config.requireTls ? 'TAK' : 'NIE'}).`,
  };
}

/**
 * Signs the non-secret VPN compatibility policy snapshot with HMAC-SHA-256.
 */
export function signVpnPolicyManifest(
  keys: Pick<VpnKeyMaterial, 'keyId' | 'publicKeyFingerprint' | 'pskFingerprint'>,
  config: VpnCompatPolicyConfig,
  secret: string | Buffer
): string {
  const canonical = JSON.stringify([
    'shadow-vpn-compat-v5',
    keys.keyId,
    keys.publicKeyFingerprint,
    keys.pskFingerprint,
    config.preferredProtocol,
    config.routingMode,
    config.appOnlyRouting,
    config.backwardCompatEnabled,
    config.allowLegacyFallback,
    config.requireDoubleVpn,
    config.requireTls,
    config.killSwitchActive,
    config.appHost,
    config.appEndpoint,
    config.customAllowlist,
    config.mtu,
  ]);
  return crypto.createHmac('sha256', secret).update(canonical, 'utf8').digest('hex');
}

export function generateWireGuardConfig(
  keys: VpnKeyMaterial,
  config: VpnCompatPolicyConfig
): { filename: string; contentType: string; content: string } {
  const safeAppHost = extractHostnameOnly(config.appHost) ?? 'app.example.invalid';
  const safeEndpoint = sanitizeVpnHost(config.appEndpoint) ?? `${safeAppHost}:51820`;
  const allowedIps = config.appOnlyRouting ? '10.97.0.0/24' : '0.0.0.0/0, ::/0';
  const killSwitchNote = config.appOnlyRouting
    ? `# Reguła App-Only Kill Switch: przepuszcza wyłącznie ruch do tunelu wg0 (i tej aplikacji: ${safeAppHost}).`
    : '# Reguła Full-Tunnel Kill Switch: blokuje wycieki poza interfejs wg0.';

  const lines = [
    '# Linux_Shadow_SI_VM 5.0 — profil WireGuard (wygenerowany lokalnie z kluczami X25519)',
    '# UWAGA: Ten plik należy zaimportować do realnego klienta WireGuard (wg-quick / Windows / Android).',
    '# Sama aplikacja WWW nie tworzy interfejsu jądra tun0/wg0 w chmurze Cloud Run.',
    killSwitchNote,
    '',
    '[Interface]',
    `PrivateKey = ${keys.privateKeyB64}`,
    `Address = ${config.tunnelSubnet}`,
    `MTU = ${config.mtu}`,
    'DNS = 10.97.0.1',
    `PostUp = iptables -I OUTPUT ! -o %i -m mark ! --mark $(wg show %i fwmark) -m addrtype ! --dst-type LOCAL -j REJECT`,
    `PreDown = iptables -D OUTPUT ! -o %i -m mark ! --mark $(wg show %i fwmark) -m addrtype ! --dst-type LOCAL -j REJECT`,
    '',
    '[Peer]',
    `PublicKey = ${keys.peerPublicKeyB64}`,
    `PresharedKey = ${keys.presharedKeyB64}`,
    `Endpoint = ${safeEndpoint}`,
    `AllowedIPs = ${allowedIps}`,
    'PersistentKeepalive = 25',
    '',
  ];

  return {
    filename: `linux-shadow-si-vm-${keys.keyId}.conf`,
    contentType: 'text/plain; charset=utf-8',
    content: lines.join('\n'),
  };
}

export function generateOpenVpnConfig(
  keys: VpnKeyMaterial,
  config: VpnCompatPolicyConfig
): { filename: string; contentType: string; content: string } {
  const safeAppHost = extractHostnameOnly(config.appHost) ?? 'app.example.invalid';
  const safeEndpointHost = extractHostnameOnly(config.appEndpoint) ?? safeAppHost;
  const port = config.preferredProtocol === 'OpenVPN-TLS' ? 443 : 1194;
  const dataCiphers = config.allowLegacyFallback
    ? 'AES-256-GCM:CHACHA20-POLY1305:AES-256-CBC'
    : 'AES-256-GCM:CHACHA20-POLY1305';

  const lines = [
    '# Linux_Shadow_SI_VM 5.0 — profil OpenVPN z kompatybilnością wsteczną',
    '# UWAGA: Do uruchomienia w realnym kliencie OpenVPN (wymaga własnych certyfikatów CA/client/key).',
    `# ID klucza: ${keys.keyId} · Odcisk PSK: ${keys.pskFingerprint}`,
    'client',
    'dev tun',
    port === 443 ? 'proto tcp-client' : 'proto udp',
    `remote ${safeEndpointHost} ${port}`,
    'resolv-retry infinite',
    'nobind',
    'persist-key',
    'persist-tun',
    'remote-cert-tls server',
    'tls-version-min 1.2',
    'cipher AES-256-GCM',
    `data-ciphers ${dataCiphers}`,
    'auth SHA256',
    'block-outside-dns',
    `tun-mtu ${config.mtu}`,
    config.appOnlyRouting ? 'route-nopull' : 'redirect-gateway def1 bypass-dhcp',
    `# Aplikacja docelowa (app-only): ${safeAppHost}`,
    'verb 3',
    '# <ca> ... </ca>',
    '# <cert> ... </cert>',
    '# <key> ... </key>',
    '# <tls-crypt> ... </tls-crypt>',
    '',
  ];

  return {
    filename: `linux-shadow-si-vm-${keys.keyId}.ovpn`,
    contentType: 'application/x-openvpn-profile; charset=utf-8',
    content: lines.join('\n'),
  };
}

export function generateIpsecConfig(
  keys: VpnKeyMaterial,
  config: VpnCompatPolicyConfig
): { filename: string; contentType: string; content: string } {
  const safeAppHost = extractHostnameOnly(config.appHost) ?? 'app.example.invalid';
  const safeEndpointHost = extractHostnameOnly(config.appEndpoint) ?? safeAppHost;
  const localTs = config.tunnelSubnet;
  const remoteTs = config.appOnlyRouting ? `${safeEndpointHost}/32` : '0.0.0.0/0';
  const proposals = config.allowLegacyFallback
    ? 'aes256gcm16-sha384-modp2048,aes256-sha256-modp2048'
    : 'aes256gcm16-sha384-modp2048';

  const lines = [
    '# Linux_Shadow_SI_VM 5.0 — profil IPsec / IKEv2 (strongSwan swanctl.conf)',
    '# UWAGA: Do importu w strongSwan na Linuksie (wymaga konfiguracji sekretów/certyfikatów po stronie serwera).',
    `# ID klucza: ${keys.keyId} · Odcisk PSK: ${keys.pskFingerprint}`,
    'connections {',
    '  linux-shadow-si-vm {',
    '    version = 2',
    `    remote_addrs = ${safeEndpointHost}`,
    `    proposals = ${proposals}`,
    '    local {',
    '      auth = psk',
    `      id = shadow-client-${keys.keyId}`,
    '    }',
    '    remote {',
    '      auth = psk',
    `      id = ${safeEndpointHost}`,
    '    }',
    '    children {',
    '      app-only-tunnel {',
    `        local_ts = ${localTs}`,
    `        remote_ts = ${remoteTs}`,
    `        esp_proposals = ${proposals}`,
    '        dpd_action = restart',
    '        start_action = trap',
    '      }',
    '    }',
    '  }',
    '}',
    `# Docelowa aplikacja: ${safeAppHost}`,
    '',
  ];

  return {
    filename: `linux-shadow-si-vm-${keys.keyId}-swanctl.conf`,
    contentType: 'text/plain; charset=utf-8',
    content: lines.join('\n'),
  };
}
