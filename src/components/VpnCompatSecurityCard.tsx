import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Download,
  KeyRound,
  Lock,
  Network,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import type { VmTransmissionState, VpnProtocol } from '../types/transmission';
import { ensureOperatorShieldSession, shieldFetch } from '../core/clientShieldSession';

interface VpnStatusData {
  keyId: string;
  generatedAt: string;
  publicKeyB64: string;
  peerPublicKeyB64: string;
  publicKeyFingerprint: string;
  pskFingerprint: string;
  config: {
    preferredProtocol: VpnProtocol;
    routingMode: 'app-only-strict' | 'vpn-compat-dual' | 'legacy-vpn-fallback';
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
  };
  protocolPriority: VpnProtocol[];
  enabledProtocols: VpnProtocol[];
  manifestSealHex: string;
  blockedEgressCount: number;
  allowedEgressCount: number;
  lastNegotiation: {
    compatible: boolean;
    selectedProtocol: VpnProtocol | null;
    cipher: string | null;
    fallbackUsed: boolean;
    legacyDowngradeWarning: string | null;
    reason: string;
  } | null;
  transportNotice: string;
}

interface EgressTestResult {
  allowed: boolean;
  host: string | null;
  matchedRule: string;
  reason: string;
}

const CLIENT_NEGOTIATION_PRESETS: Array<{ label: string; protocols: VpnProtocol[] }> = [
  { label: 'Nowy Linux (WireGuard)', protocols: ['WireGuard', 'OpenVPN-DCO', 'OpenVPN-TLS'] },
  { label: 'Starszy OpenVPN (TLS 443)', protocols: ['OpenVPN-TLS'] },
  { label: 'Natywny OS (IPsec/IKEv2)', protocols: ['IPsec-IKEv2'] },
  { label: 'Legacy (tylko L2TP/IPsec)', protocols: ['L2TP-IPsec-Legacy'] },
];

export interface VpnCompatSecurityCardProps {
  soleOperator: string;
  onLog?: (text: string) => void;
  onStateUpdated?: (nextState: VmTransmissionState) => void;
}

export default function VpnCompatSecurityCard({
  soleOperator,
  onLog,
  onStateUpdated,
}: VpnCompatSecurityCardProps) {
  const [vpn, setVpn] = useState<VpnStatusData | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [testTarget, setTestTarget] = useState('https://example.com');
  const [egressResult, setEgressResult] = useState<EgressTestResult | null>(null);
  const [copiedKey, setCopiedKey] = useState(false);

  const loadStatus = useCallback(async () => {
    try {
      await ensureOperatorShieldSession(soleOperator);
      const resp = await shieldFetch('/api/security/vpn/status', { cache: 'no-store' });
      const data = await resp.json();
      if (resp.ok && data?.ok && data.vpn) {
        setVpn(data.vpn as VpnStatusData);
      }
    } catch {
      // Quietly keep previous state on transient network glitch
    }
  }, [soleOperator]);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  const applyPatch = async (patch: Record<string, unknown>, label: string) => {
    setBusy(label);
    setError(null);
    try {
      await ensureOperatorShieldSession(soleOperator);
      const resp = await shieldFetch('/api/security/vpn/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
      const data = await resp.json();
      if (!resp.ok || !data?.ok) {
        throw new Error(data?.error || 'Nie udało się zaktualizować polityki VPN.');
      }
      setVpn(data.vpn as VpnStatusData);
      if (data.state && onStateUpdated) onStateUpdated(data.state);
      onLog?.(`[VPN Compat] Zaktualizowano: ${label}.`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Błąd konfiguracji VPN.';
      setError(msg);
      onLog?.(`[VPN BŁĄD] ${msg}`);
    } finally {
      setBusy(null);
    }
  };

  const handleRotateKeys = async () => {
    setBusy('rotate');
    setError(null);
    try {
      await ensureOperatorShieldSession(soleOperator);
      const resp = await shieldFetch('/api/security/vpn/rotate-keys', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });
      const data = await resp.json();
      if (!resp.ok || !data?.ok) {
        throw new Error(data?.error || 'Nie udało się zrotować kluczy X25519.');
      }
      setVpn(data.vpn as VpnStatusData);
      onLog?.(
        `[VPN Compat] Rotacja kluczy X25519/PSK zakończona (${data.vpn.keyId}, ${data.vpn.publicKeyFingerprint}).`
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Błąd rotacji kluczy.';
      setError(msg);
    } finally {
      setBusy(null);
    }
  };

  const handleTestEgress = async (targetOverride?: string) => {
    const target = (targetOverride ?? testTarget).trim();
    if (!target) return;
    setBusy('egress');
    setError(null);
    try {
      await ensureOperatorShieldSession(soleOperator);
      const resp = await shieldFetch('/api/security/vpn/test-egress', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ target }),
      });
      const data = await resp.json();
      if (!resp.ok || !data?.ok) {
        throw new Error(data?.error || 'Test polityki ruchu nie powiódł się.');
      }
      setEgressResult(data.decision as EgressTestResult);
      setVpn(data.vpn as VpnStatusData);
      onLog?.(
        `[VPN Test] ${target} → ${data.decision.allowed ? 'DOZWOLONE' : 'ZABLOKOWANE'} (${data.decision.matchedRule}).`
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Błąd testu ruchu.';
      setError(msg);
    } finally {
      setBusy(null);
    }
  };

  const handleNegotiatePreset = async (preset: { label: string; protocols: VpnProtocol[] }) => {
    setBusy('negotiate');
    setError(null);
    try {
      await ensureOperatorShieldSession(soleOperator);
      const resp = await shieldFetch('/api/security/vpn/negotiate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ clientProtocols: preset.protocols }),
      });
      const data = await resp.json();
      if (!resp.ok || !data?.ok) {
        throw new Error(data?.error || 'Negocjacja protokołu nie powiodła się.');
      }
      setVpn(data.vpn as VpnStatusData);
      onLog?.(`[VPN Negocjacja] ${preset.label} → ${data.negotiation.reason}`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Błąd negocjacji protokołu.';
      setError(msg);
    } finally {
      setBusy(null);
    }
  };

  const handleExport = async (profile: 'wireguard' | 'openvpn' | 'ipsec') => {
    setBusy(`export-${profile}`);
    setError(null);
    try {
      await ensureOperatorShieldSession(soleOperator);
      const resp = await shieldFetch(`/api/security/vpn/export/${profile}`, {
        method: 'GET',
      });
      if (!resp.ok) {
        const errData = await resp.json().catch(() => null);
        throw new Error(errData?.error || `Eksport profilu ${profile} nie powiódł się.`);
      }
      const blob = await resp.blob();
      const cd = resp.headers.get('Content-Disposition') || '';
      const match = /filename="([^"]+)"/.exec(cd);
      const filename = match?.[1] || `linux-shadow-si-vm-${profile}.conf`;
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      onLog?.(`[VPN Eksport] Pobrano profil klienta: ${filename}.`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Błąd pobierania profilu VPN.';
      setError(msg);
    } finally {
      setBusy(null);
    }
  };

  const handleCopyPubKey = async () => {
    if (!vpn?.publicKeyB64) return;
    try {
      await navigator.clipboard.writeText(vpn.publicKeyB64);
      setCopiedKey(true);
      window.setTimeout(() => setCopiedKey(false), 1800);
    } catch {
      // Clipboard may be blocked inside restricted iframes
    }
  };

  const cfg = vpn?.config;

  return (
    <div
      data-testid="vpn-compat-security-card"
      className="rounded-xl border border-cyan-500/30 bg-[#070b12] p-4 space-y-4"
    >
      {/* Title Row */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-3 border-b border-slate-800/90 pb-3">
        <div>
          <h3 className="text-xs font-mono uppercase tracking-wider text-cyan-300 flex items-center gap-2">
            <Network className="w-4 h-4 text-cyan-400" />
            Kompatybilna Brama VPN · Polityka Tylko Dla Tej Aplikacji
          </h3>
          <p className="text-[11px] text-slate-400 mt-1 leading-relaxed max-w-3xl">
            {vpn?.transportNotice ??
              'Generuje realne klucze X25519/PSK oraz profile WireGuard, OpenVPN i IPsec/IKEv2 (kompatybilność wsteczna) i egzekwuje listę dozwolonego ruchu w aplikacji.'}
          </p>
        </div>
        <button
          type="button"
          data-testid="vpn-rotate-keys-btn"
          onClick={() => void handleRotateKeys()}
          disabled={busy !== null}
          className="shrink-0 inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-950/35 hover:bg-cyan-900/45 px-3 py-1.5 text-xs font-mono text-cyan-100 transition-colors cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${busy === 'rotate' ? 'animate-spin' : ''}`} />
          Rotuj klucze X25519
        </button>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-800/90 bg-rose-950/45 px-3 py-2 text-xs text-rose-200">
          {error}
        </div>
      )}

      {/* Key & Policy Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
        {/* Cryptographic Keys */}
        <div className="rounded-lg border border-slate-800 bg-[#0b1019] p-3 space-y-2 text-[11px] font-mono">
          <div className="text-cyan-300 flex items-center gap-1.5 font-semibold">
            <KeyRound className="w-3.5 h-3.5 text-amber-400" />
            Klucze Curve25519 (X25519) & PSK
          </div>
          <div className="text-slate-300">
            ID: <span className="text-cyan-200">{vpn?.keyId ?? '—'}</span>
          </div>
          <div className="text-slate-300 truncate" title={vpn?.publicKeyB64}>
            PubKey:{' '}
            <button
              type="button"
              onClick={() => void handleCopyPubKey()}
              className="text-emerald-300 hover:underline cursor-pointer"
            >
              {vpn ? `${vpn.publicKeyB64.slice(0, 20)}…` : '—'}
              {copiedKey ? ' (skopiowano)' : ''}
            </button>
          </div>
          <div className="text-slate-300">
            Odcisk PubKey: <span className="text-slate-100">{vpn?.publicKeyFingerprint ?? '—'}</span>
          </div>
          <div className="text-slate-300">
            Odcisk PSK: <span className="text-slate-100">{vpn?.pskFingerprint ?? '—'}</span>
          </div>
          <div className="text-slate-400 truncate" title={vpn?.manifestSealHex}>
            HMAC: {vpn ? `${vpn.manifestSealHex.slice(0, 24)}…` : '—'}
          </div>
        </div>

        {/* Policy Toggles */}
        <div className="rounded-lg border border-slate-800 bg-[#0b1019] p-3 space-y-2.5 text-xs">
          <div className="text-[11px] font-mono text-cyan-300 font-semibold flex items-center gap-1.5">
            <Lock className="w-3.5 h-3.5 text-emerald-400" />
            Polityka routingu i kompatybilności
          </div>
          <label className="flex items-center justify-between gap-2 text-[11px] text-slate-200 cursor-pointer">
            <span>Tylko ruch tej aplikacji (app-only)</span>
            <input
              type="checkbox"
              data-testid="vpn-app-only-toggle"
              checked={Boolean(cfg?.appOnlyRouting)}
              disabled={!cfg || busy !== null}
              onChange={(e) =>
                void applyPatch(
                  {
                    appOnlyRouting: e.target.checked,
                    routingMode: e.target.checked ? 'app-only-strict' : 'vpn-compat-dual',
                  },
                  'app-only'
                )
              }
              className="accent-cyan-400"
            />
          </label>
          <label className="flex items-center justify-between gap-2 text-[11px] text-slate-200 cursor-pointer">
            <span>Kompatybilność wsteczna VPN</span>
            <input
              type="checkbox"
              data-testid="vpn-compat-toggle"
              checked={Boolean(cfg?.backwardCompatEnabled)}
              disabled={!cfg || busy !== null}
              onChange={(e) =>
                void applyPatch({ backwardCompatEnabled: e.target.checked }, 'kompatybilność wsteczna')
              }
              className="accent-cyan-400"
            />
          </label>
          <label className="flex items-center justify-between gap-2 text-[11px] text-slate-200 cursor-pointer">
            <span>Fallback legacy (IPsec / L2TP)</span>
            <input
              type="checkbox"
              checked={Boolean(cfg?.allowLegacyFallback)}
              disabled={!cfg || !cfg.backwardCompatEnabled || busy !== null}
              onChange={(e) =>
                void applyPatch({ allowLegacyFallback: e.target.checked }, 'fallback legacy')
              }
              className="accent-amber-400"
            />
          </label>
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <span className="text-slate-300">Główny protokół:</span>
            <select
              value={cfg?.preferredProtocol ?? 'WireGuard'}
              disabled={!cfg || busy !== null}
              onChange={(e) =>
                void applyPatch({ preferredProtocol: e.target.value as VpnProtocol }, 'protokół główny')
              }
              className="rounded border border-slate-700 bg-[#070b12] px-2 py-1 text-[11px] font-mono text-cyan-200"
            >
              {(vpn?.protocolPriority ?? ['WireGuard', 'OpenVPN-DCO', 'OpenVPN-TLS', 'IPsec-IKEv2', 'L2TP-IPsec-Legacy']).map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Export Real Profiles */}
        <div className="rounded-lg border border-slate-800 bg-[#0b1019] p-3 flex flex-col justify-between gap-2.5">
          <div className="space-y-1">
            <div className="text-[11px] font-mono text-cyan-300 font-semibold flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              Eksport profili klienta VPN
            </div>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              Pobierz gotowy plik dla klienta <span className="font-mono text-slate-200">wg-quick</span>,{' '}
              <span className="font-mono text-slate-200">openvpn</span> lub{' '}
              <span className="font-mono text-slate-200">strongSwan</span> na własnym Linuksie.
            </p>
          </div>
          <div className="grid grid-cols-1 gap-1.5">
            <button
              type="button"
              data-testid="vpn-export-wireguard-btn"
              onClick={() => void handleExport('wireguard')}
              disabled={busy !== null}
              className="w-full py-1.5 px-2.5 rounded-md border border-emerald-500/40 bg-emerald-950/30 hover:bg-emerald-900/40 text-emerald-200 text-[11px] font-mono flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" />
              WireGuard (.conf · X25519)
            </button>
            <button
              type="button"
              data-testid="vpn-export-openvpn-btn"
              onClick={() => void handleExport('openvpn')}
              disabled={busy !== null}
              className="w-full py-1.5 px-2.5 rounded-md border border-cyan-500/40 bg-cyan-950/30 hover:bg-cyan-900/40 text-cyan-200 text-[11px] font-mono flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" />
              OpenVPN (.ovpn · TLS 1.2+)
            </button>
            <button
              type="button"
              data-testid="vpn-export-ipsec-btn"
              onClick={() => void handleExport('ipsec')}
              disabled={busy !== null}
              className="w-full py-1.5 px-2.5 rounded-md border border-amber-500/40 bg-amber-950/25 hover:bg-amber-900/35 text-amber-200 text-[11px] font-mono flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" />
              IPsec / IKEv2 (swanctl.conf)
            </button>
          </div>
        </div>
      </div>

      {/* Backward-Compatibility Negotiation & Egress Test */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        <div className="rounded-lg border border-slate-800 bg-[#0b1019] p-3 space-y-2.5">
          <div className="text-[11px] font-mono text-cyan-300 font-semibold">
            Test negocjacji wstecznej (stary ↔ nowy klient VPN)
          </div>
          <div className="flex flex-wrap gap-1.5">
            {CLIENT_NEGOTIATION_PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                disabled={busy !== null}
                onClick={() => void handleNegotiatePreset(preset)}
                className="rounded border border-slate-700 bg-[#070b12] hover:border-cyan-500/50 px-2 py-1 text-[10px] font-mono text-slate-200 transition-colors cursor-pointer disabled:opacity-50"
              >
                {preset.label}
              </button>
            ))}
          </div>
          {vpn?.lastNegotiation && (
            <div
              className={`rounded border px-2.5 py-2 text-[11px] font-mono space-y-1 ${
                vpn.lastNegotiation.compatible
                  ? vpn.lastNegotiation.legacyDowngradeWarning
                    ? 'border-amber-600/50 bg-amber-950/30 text-amber-200'
                    : 'border-emerald-600/50 bg-emerald-950/30 text-emerald-200'
                  : 'border-rose-600/50 bg-rose-950/30 text-rose-200'
              }`}
            >
              <div className="flex items-center gap-1.5 font-semibold">
                {vpn.lastNegotiation.compatible ? (
                  vpn.lastNegotiation.legacyDowngradeWarning ? (
                    <ShieldAlert className="w-3.5 h-3.5" />
                  ) : (
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  )
                ) : (
                  <XCircle className="w-3.5 h-3.5" />
                )}
                {vpn.lastNegotiation.selectedProtocol ?? 'ODRZUCONO'} ·{' '}
                {vpn.lastNegotiation.cipher ?? 'brak wspólnego szyfru'}
              </div>
              <div className="text-[10px] opacity-90">{vpn.lastNegotiation.reason}</div>
              {vpn.lastNegotiation.legacyDowngradeWarning && (
                <div className="text-[10px] text-amber-300">
                  {vpn.lastNegotiation.legacyDowngradeWarning}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="rounded-lg border border-slate-800 bg-[#0b1019] p-3 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-mono text-cyan-300 font-semibold">
              Test polityki ruchu (tylko ta aplikacja)
            </span>
            <span className="text-[10px] font-mono text-slate-400 tabular-nums">
              OK: {vpn?.allowedEgressCount ?? 0} · Blok: {vpn?.blockedEgressCount ?? 0}
            </span>
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              data-testid="vpn-egress-test-input"
              value={testTarget}
              onChange={(e) => setTestTarget(e.target.value)}
              placeholder="np. https://example.com lub host aplikacji"
              className="flex-1 min-w-0 rounded border border-slate-700 bg-[#070b12] px-2.5 py-1.5 text-[11px] font-mono text-slate-100"
            />
            <button
              type="button"
              data-testid="vpn-egress-test-btn"
              disabled={busy !== null}
              onClick={() => void handleTestEgress()}
              className="shrink-0 rounded border border-cyan-500/45 bg-cyan-950/35 hover:bg-cyan-900/45 px-3 py-1.5 text-[11px] font-mono text-cyan-100 cursor-pointer disabled:opacity-50"
            >
              Sprawdź
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {cfg?.appHost && (
              <button
                type="button"
                onClick={() => {
                  const u = `https://${cfg.appHost}`;
                  setTestTarget(u);
                  void handleTestEgress(u);
                }}
                className="rounded border border-emerald-700/50 bg-emerald-950/25 px-2 py-0.5 text-[10px] font-mono text-emerald-300 cursor-pointer"
              >
                Ta aplikacja
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setTestTarget('http://169.254.169.254/latest/meta-data');
                void handleTestEgress('http://169.254.169.254/latest/meta-data');
              }}
              className="rounded border border-rose-700/50 bg-rose-950/25 px-2 py-0.5 text-[10px] font-mono text-rose-300 cursor-pointer"
            >
              Test SSRF metadanych
            </button>
          </div>
          {egressResult && (
            <div
              className={`rounded border px-2.5 py-2 text-[11px] font-mono ${
                egressResult.allowed
                  ? 'border-emerald-600/50 bg-emerald-950/30 text-emerald-200'
                  : 'border-rose-600/50 bg-rose-950/30 text-rose-200'
              }`}
            >
              <div className="font-semibold">
                {egressResult.allowed ? 'DOZWOLONE' : 'ZABLOKOWANE'} · {egressResult.matchedRule}
              </div>
              <div className="text-[10px] opacity-90 mt-0.5">{egressResult.reason}</div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
