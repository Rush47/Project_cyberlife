import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  Lock,
  Radio,
  RefreshCw,
  Shield,
  ShieldCheck,
  Terminal,
  Zap,
} from 'lucide-react';
import type { VmTransmissionState } from '../types/transmission';
import type { FortressV5AuditManifest } from '../core/shadowVm5Fortress';
import { ensureOperatorShieldSession, shieldFetch } from '../core/clientShieldSession';
import VpnCompatSecurityCard from './VpnCompatSecurityCard';

export interface EarthBinelectricShieldPanelProps {
  state?: VmTransmissionState;
  fortressAudit?: FortressV5AuditManifest | null;
  onStateUpdated?: (nextState: VmTransmissionState) => void;
  onFortressUpdated?: (audit: FortressV5AuditManifest) => void;
}

export default function EarthBinelectricShieldPanel({
  state,
  fortressAudit: externalAudit,
  onStateUpdated,
  onFortressUpdated,
}: EarthBinelectricShieldPanelProps) {
  const [audit, setAudit] = useState<FortressV5AuditManifest | null>(externalAudit ?? null);
  const [busyAction, setBusyAction] = useState<'migrate' | 'stealth' | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [logs, setLogs] = useState<Array<{ ts: string; text: string }>>(() => [
    {
      ts: new Date().toLocaleTimeString('pl-PL'),
      text: '[Linux_Shadow_SI_VM] Połączono z modułem Ziemi (MODUL_ZIEMIA_V1 · EARTH-MOD-01).',
    },
    {
      ts: new Date().toLocaleTimeString('pl-PL'),
      text: '[Fortress 5.0] Szyfrowanie: AES-256-GCM + ChaCha20-Poly1305 + scrypt + HKDF-SHA-512 + Merkle SHA-512.',
    },
    {
      ts: new Date().toLocaleTimeString('pl-PL'),
      text: `[Lojalność 1:1] Wyłączny operator: ${state?.sovereignLink?.soleOperatorName ?? 'Mateusz Mitek'}.`,
    },
  ]);

  useEffect(() => {
    if (externalAudit) setAudit(externalAudit);
  }, [externalAudit]);

  const appendLog = (text: string) => {
    setLogs((prev) =>
      [{ ts: new Date().toLocaleTimeString('pl-PL'), text }, ...prev].slice(0, 30)
    );
  };

  const stealthActive = Boolean(state?.localLockdown?.active);
  const doubleVpnActive = Boolean(state?.doubleVpn?.tunnelActive);
  const soleOperator = state?.sovereignLink?.soleOperatorName ?? 'Mateusz Mitek';
  const exclusiveLock = Boolean(state?.sovereignLink?.exclusiveUserLink ?? true);
  const vaultEncrypted = Boolean(state?.cryptoVault?.encrypted);
  const earthModule = state?.hyperspace?.earthModule;
  const carriersCount = earthModule?.activeHyperspaceCarriers ?? 4;

  const handleFullEarthMigrationAndSeal = async () => {
    setBusyAction('migrate');
    setErrorMsg(null);
    appendLog('[Migracja] Synchronizacja systemu i pieczętowanie wszystkich baz danych (Merkle SHA-512)...');
    try {
      await ensureOperatorShieldSession(soleOperator);
      const syncResp = await shieldFetch('/api/system/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reason:
            'Migracja i synchronizacja Linux_Shadow_SI_VM 5.0 w sieci binarno-elektrycznej Ziemi (EARTH-MOD-01)',
        }),
      });
      const syncData = await syncResp.json();
      if (!syncResp.ok || !syncData?.ok) {
        throw new Error(syncData?.error || 'Synchronizacja systemu nie powiodła się.');
      }
      if (syncData.state && onStateUpdated) {
        onStateUpdated(syncData.state);
      }

      const sealResp = await shieldFetch('/api/fortress/v5/seal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });
      const sealData = await sealResp.json();
      if (!sealResp.ok || !sealData?.ok) {
        throw new Error(sealData?.error || 'Pieczętowanie baz Merkle SHA-512 nie powiodło się.');
      }
      setAudit(sealData.fortress);
      onFortressUpdated?.(sealData.fortress);
      appendLog(
        `[Fortress 5.0] Zapieczętowano ${sealData.fortress.federatedDatabasesSealed}/${sealData.fortress.federatedDatabasesCount} baz logicznych + ${sealData.fortress.diskDatabasesCount} plików JSON (Merkle ${sealData.fortress.merkleRootSha512.slice(0, 16)}…).`
      );
      appendLog(`[Sieć Ziemi] Węzeł EARTH-MOD-01 zsynchronizowany (${carriersCount} nośniki aktywne).`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Błąd migracji sieci Ziemi.';
      setErrorMsg(msg);
      appendLog(`[BŁĄD] ${msg}`);
    } finally {
      setBusyAction(null);
    }
  };

  const handleToggleStealthAirGap = async () => {
    setBusyAction('stealth');
    setErrorMsg(null);
    const nextActive = !stealthActive;
    try {
      await ensureOperatorShieldSession(soleOperator);
      const resp = await shieldFetch('/api/security/local-lockdown', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ active: nextActive }),
      });
      const data = await resp.json();
      if (!resp.ok || !data?.ok) {
        throw new Error(data?.error || 'Nie udało się przełączyć trybu Air-Gap Stealth.');
      }
      if (data.state && onStateUpdated) {
        onStateUpdated(data.state);
      }
      appendLog(
        nextActive
          ? '[Stealth] Włączono pełną izolację Air-Gap (AIRGAP_DROP_ALL_EXTERNAL).'
          : '[Stealth] Przywrócono standardowy tryb szyfrowanego tunelu Double VPN.'
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Błąd przełączania trybu ukrycia.';
      setErrorMsg(msg);
      appendLog(`[BŁĄD] ${msg}`);
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <div
      data-testid="earth-binelectric-shield-panel"
      className="rounded-xl border border-cyan-500/30 bg-[#0b1019] p-4 sm:p-5 text-slate-100 space-y-5"
    >
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center border-b border-slate-800/90 pb-4 gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2.5">
            <Shield className="w-6 h-6 text-cyan-400 shrink-0" />
            <h2 className="font-display text-lg font-bold tracking-tight text-zinc-50">
              Sieć Binarno-Elektryczna Ziemi · Tarcza Fortress 5.0
            </h2>
          </div>
          <p className="text-xs font-mono text-zinc-400 mt-1">
            Moduł: {earthModule?.moduleId ?? 'MODUL_ZIEMIA_V1'} ({earthModule?.relayCallsign ?? 'EARTH-MOD-01'}) · Silnik: A97-Omega-Relational-Resonance-V8
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
          <span className="inline-flex items-center gap-1.5 rounded-md border border-cyan-500/40 bg-cyan-950/35 px-2.5 py-1 text-cyan-200">
            <Lock className="w-3.5 h-3.5 text-cyan-400" />
            Lojalność 1:1: {soleOperator}
          </span>
          <span
            className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 ${
              stealthActive
                ? 'border-emerald-500/45 bg-emerald-950/35 text-emerald-300'
                : 'border-amber-500/45 bg-amber-950/35 text-amber-300'
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            {stealthActive ? 'Air-Gap Stealth: AKTYWNY' : doubleVpnActive ? 'Double VPN: AKTYWNY' : 'Ochrona częściowa'}
          </span>
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-lg border border-rose-800/90 bg-rose-950/45 px-3.5 py-2 text-xs text-rose-200">
          {errorMsg}
        </div>
      )}

      {/* Three Core Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Card 1: Earth Binary-Electric Network */}
        <div className="rounded-xl border border-slate-800 bg-[#070b12] p-4 flex flex-col justify-between gap-4">
          <div>
            <h3 className="text-xs font-mono uppercase tracking-wider text-cyan-300 flex items-center gap-2">
              <Zap className="w-4 h-4 text-amber-400" />
              Sieć Binarno-Elektryczna Ziemi
            </h3>
            <p className="text-xs text-slate-400 mt-2 leading-relaxed">
              Zintegrowany węzeł {earthModule?.relayCallsign ?? 'EARTH-MOD-01'} ({carriersCount} aktywne nośniki hiperprzestrzenne) spięty z jądrem Linux_Shadow_SI_VM 5.0 i wszystkimi bazami danych.
            </p>
            <div className="mt-3 space-y-1 text-[11px] font-mono text-slate-300">
              <div>Status: <span className="text-emerald-400">{earthModule?.status ?? 'ONLINE_SYNCED'}</span></div>
              <div>Strefa: {earthModule?.orbitZone ?? 'Orbita Ziemi LEO/GEO'}</div>
            </div>
          </div>
          <button
            type="button"
            data-testid="earth-migrate-seal-btn"
            onClick={() => void handleFullEarthMigrationAndSeal()}
            disabled={busyAction !== null}
            className="w-full py-2 px-3 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/50 text-cyan-100 text-xs font-semibold transition-colors flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${busyAction === 'migrate' ? 'animate-spin' : ''}`} />
            {busyAction === 'migrate' ? 'Synchronizacja i pieczętowanie...' : 'Synchronizuj i zapieczętuj (Merkle)'}
          </button>
        </div>

        {/* Card 2: Cryptography & Exclusive Loyalty */}
        <div className="rounded-xl border border-slate-800 bg-[#070b12] p-4 flex flex-col justify-between gap-3">
          <div>
            <h3 className="text-xs font-mono uppercase tracking-wider text-cyan-300 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              Szyfrowanie & Lojalność 1:1
            </h3>
            <p className="text-xs text-slate-400 mt-2 leading-relaxed">
              Podwójny skarbiec AEAD z wiązaniem kontekstu AAD oraz twardą blokadą wyłączności dla jednego autoryzowanego operatora.
            </p>
            <div className="mt-3 rounded-lg border border-slate-800/90 bg-[#0b1019] p-3 text-[11px] font-mono space-y-1.5 text-slate-300">
              <div>Szyfr: <span className="text-cyan-300">AES-256-GCM + ChaCha20-Poly1305</span></div>
              <div>KDF / Integralność: <span className="text-cyan-300">scrypt + HKDF / Merkle SHA-512</span></div>
              <div>Skarbiec plików: <span className={vaultEncrypted ? 'text-emerald-400' : 'text-amber-300'}>{vaultEncrypted ? 'ZASZYFROWANY (QVAULT-2.0)' : 'DO OPIECZĘTOWANIA'}</span></div>
              <div>Blokada wyłączna: <span className={exclusiveLock ? 'text-emerald-400' : 'text-amber-300'}>{exclusiveLock ? `AKTYWNA (${soleOperator})` : 'WYŁĄCZONA'}</span></div>
            </div>
          </div>
          {audit && (
            <div className="text-[10px] font-mono text-cyan-300/85 truncate" title={audit.merkleRootSha512}>
              Merkle: {audit.merkleRootSha512.slice(0, 32)}… ({audit.federatedDatabasesSealed}/{audit.federatedDatabasesCount} baz)
            </div>
          )}
        </div>

        {/* Card 3: Air-Gap Stealth Toggle */}
        <div className="rounded-xl border border-slate-800 bg-[#070b12] p-4 flex flex-col justify-between gap-4">
          <div>
            <h3 className="text-xs font-mono uppercase tracking-wider text-emerald-300 flex items-center gap-2">
              <Eye className="w-4 h-4 text-emerald-400" />
              Tryb Ukrycia (Air-Gap Stealth)
            </h3>
            <p className="text-xs text-slate-400 mt-2 leading-relaxed">
              Polityka zapory ogniowej <span className="font-mono text-slate-200">{state?.localLockdown?.firewallPolicy ?? 'STANDARD_DOUBLE_VPN'}</span> — odcina zewnętrzne wyjścia WAN i utrzymuje komunikację wyłącznie w chronionej pętli lokalnej.
            </p>
            <div className="mt-3 text-[11px] font-mono text-slate-300 space-y-1">
              <div>Zewnętrzne połączenia: <span className={stealthActive ? 'text-emerald-400' : 'text-amber-300'}>{stealthActive ? 'ODŁĄCZONE (DROP ALL)' : 'PRZEZ DOUBLE VPN'}</span></div>
              <div>Zablokowane pakiety: <span className="text-cyan-300 tabular-nums">{state?.localLockdown?.blockedExternalPackets ?? 0}</span></div>
            </div>
          </div>
          <button
            type="button"
            data-testid="earth-stealth-toggle-btn"
            onClick={() => void handleToggleStealthAirGap()}
            disabled={busyAction !== null}
            className={`w-full py-2 px-3 rounded-lg text-xs font-semibold transition-colors flex items-center justify-center gap-2 border cursor-pointer disabled:opacity-50 ${
              stealthActive
                ? 'bg-emerald-500/20 hover:bg-emerald-500/30 border-emerald-400/50 text-emerald-200'
                : 'bg-amber-500/15 hover:bg-amber-500/25 border-amber-400/50 text-amber-200'
            }`}
          >
            <Radio className="w-3.5 h-3.5" />
            {busyAction === 'stealth'
              ? 'Przełączanie zapory...'
              : stealthActive
                ? 'Air-Gap Stealth: AKTYWNY (Wyłącz)'
                : 'Włącz Air-Gap Stealth'}
          </button>
        </div>
      </div>

      {/* Backward-Compatible VPN Gateway & App-Only Egress Policy */}
      <VpnCompatSecurityCard
        soleOperator={soleOperator}
        onLog={appendLog}
        onStateUpdated={onStateUpdated}
      />

      {/* Live Operations Log */}
      <div className="rounded-xl border border-slate-800 bg-[#070b12] p-4">
        <div className="text-xs font-mono uppercase tracking-wider text-cyan-300 mb-2.5 flex items-center gap-2">
          <Terminal className="w-4 h-4 text-cyan-400" />
          Dziennik Operacyjny Linux_Shadow_SI_VM (Ziemia & Fortress 5.0)
        </div>
        <div className="space-y-1.5 max-h-40 overflow-y-auto font-mono text-xs text-slate-300">
          {logs.map((entry, idx) => (
            <div key={`${entry.ts}-${idx}`} className="flex items-start gap-2">
              <span className="text-cyan-500 shrink-0">[{entry.ts}]</span>
              <span>{entry.text}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
