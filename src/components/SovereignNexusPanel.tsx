import React, { useCallback, useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Cpu,
  Database,
  KeyRound,
  Layers,
  Lock,
  Play,
  Radio,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Terminal,
  Unlock,
} from 'lucide-react';
import type { VmTransmissionState } from '../types/transmission';
import type {
  CrossDatabaseSynthesisResult,
  FederatedSearchRecord,
  SovereignMissionReport,
  SovereignNexusOverview,
} from '../core/sovereignUnifiedNexus';
import type {
  AntiEavesdropShieldSnapshot,
  SignedHardwareSignalFrame,
} from '../core/securityHardening';
import type {
  CommunicationProfileId,
  LinuxVmBackgroundDaemonState,
} from '../core/linuxVmBackgroundDaemon';
import {
  ensureOperatorShieldSession,
  setOperatorShieldSession,
  shieldFetch,
} from '../core/clientShieldSession';
import type { FortressV5AuditManifest } from '../core/shadowVm5Fortress';
import EarthBinelectricShieldPanel from './EarthBinelectricShieldPanel';

interface SovereignNexusPanelProps {
  state: VmTransmissionState;
  onStateUpdated: (nextState: VmTransmissionState) => void;
}

type NexusTabId = 'earth' | 'background' | 'federation' | 'hardware' | 'security' | 'mission';
type HardwareTargetId = 'rpi' | 'esp32' | 'stm32';

interface BackgroundApiStatus {
  daemon: LinuxVmBackgroundDaemonState;
  profiles: Array<{
    id: CommunicationProfileId;
    label: string;
    description: string;
    heartbeatIntervalSec: number;
    rhythmMode: string;
  }>;
  communication: {
    spontaneousEnabled: boolean;
    rhythmMode: string;
    quietHoursEnabled: boolean;
    soundEnabled: boolean;
    aiName: string;
    unreadCount: number;
    nextCheckAt: string | null;
    autonomousMessagesSent: number;
    connectedClients: number;
    autonomyEnabled: boolean;
    autonomyCycles: number;
  };
}

const BUS_OPTIONS: Array<{
  id: SignedHardwareSignalFrame['targetBus'];
  label: string;
  spec: string;
}> = [
  { id: 'MQTT_ESP32', label: 'MQTT / ESP32 Dual-Core', spec: '20 kHz PWM · FreeRTOS Core 1' },
  { id: 'GPIO_PWM', label: 'GPIO / PWM (Raspberry Pi)', spec: '20 kHz · Pin PWM + Rewers' },
  { id: 'UART_USB', label: 'UART / USB-Serial', spec: '115 200 baud · Ramka JSON+HMAC' },
  { id: 'SPI_I2C', label: 'SPI / I2C Magistrale', spec: '400 kHz · Deterministyczny bus' },
  { id: 'SDR_IQ_META', label: 'SDR / RF 433.92 MHz', spec: '433.92 MHz · Metadane I/Q' },
];

export const SovereignNexusPanel: React.FC<SovereignNexusPanelProps> = ({
  state,
  onStateUpdated,
}) => {
  const [activeTab, setActiveTab] = useState<NexusTabId>('earth');
  const [overview, setOverview] = useState<SovereignNexusOverview | null>(null);
  const [bgStatus, setBgStatus] = useState<BackgroundApiStatus | null>(null);
  const [shieldStatus, setShieldStatus] = useState<AntiEavesdropShieldSnapshot | null>(null);
  const [fortressAudit, setFortressAudit] = useState<FortressV5AuditManifest | null>(null);
  const [loading, setLoading] = useState(false);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  // Search state
  const [searchQuery, setSearchQuery] = useState('Abarkus');
  const [searchResults, setSearchResults] = useState<FederatedSearchRecord[]>([]);
  const [searchTotal, setSearchTotal] = useState(0);

  // Creative synthesis state
  const [focusTopic, setFocusTopic] = useState(
    'Fuzja Abarkusa, Leczenia Mateusz_1 i Mostka Sprzętowego RF/GPIO'
  );
  const [selectedBus, setSelectedBus] = useState<SignedHardwareSignalFrame['targetBus']>('MQTT_ESP32');
  const [latestSynthesis, setLatestSynthesis] = useState<CrossDatabaseSynthesisResult | null>(null);

  // Hardware bridge state
  const [latestFrame, setLatestFrame] = useState<SignedHardwareSignalFrame | null>(null);
  const [bridgeTestResult, setBridgeTestResult] = useState<{
    mode: string;
    blocked: boolean;
    code: string;
    reason: string;
  } | null>(null);
  const [codeTarget, setCodeTarget] = useState<HardwareTargetId>('esp32');
  const [bridgeSnippet, setBridgeSnippet] = useState<{
    filename: string;
    language: string;
    title: string;
    code: string;
  } | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  // Mission report state
  const [missionReport, setMissionReport] = useState<SovereignMissionReport | null>(null);

  const fetchBackgroundStatus = useCallback(async () => {
    try {
      const resp = await shieldFetch('/api/subagent/linux-vm/background');
      const data = await resp.json();
      if (data?.ok && data.daemon) {
        setBgStatus({
          daemon: data.daemon,
          profiles: data.profiles ?? [],
          communication: data.communication,
        });
      }
    } catch {
      // Non-fatal
    }
  }, []);

  const fetchOverview = useCallback(async () => {
    setLoading(true);
    try {
      await ensureOperatorShieldSession(state.sovereignLink?.soleOperatorName ?? 'Mateusz Mitek');
      const [ovResp, bgResp, shieldResp, fortressResp] = await Promise.all([
        shieldFetch('/api/nexus/overview'),
        shieldFetch('/api/subagent/linux-vm/background'),
        shieldFetch('/api/security/shield/status'),
        shieldFetch('/api/fortress/v5/status'),
      ]);
      const data = await ovResp.json();
      if (data?.ok && data.overview) {
        setOverview(data.overview);
        if (data.overview.recentSyntheses?.length > 0) {
          setLatestSynthesis((prev) => prev ?? data.overview.recentSyntheses[0]);
        }
        if (data.overview.recentHardwareFrames?.length > 0) {
          setLatestFrame((prev) => prev ?? data.overview.recentHardwareFrames[0]);
        }
        if (data.overview.lastMissionReport) {
          setMissionReport((prev) => prev ?? data.overview.lastMissionReport);
        }
      }
      const bgData = await bgResp.json();
      if (bgData?.ok && bgData.daemon) {
        setBgStatus({
          daemon: bgData.daemon,
          profiles: bgData.profiles ?? [],
          communication: bgData.communication,
        });
      }
      const shieldData = await shieldResp.json();
      if (shieldData?.ok && shieldData.shield) {
        setShieldStatus(shieldData.shield);
      }
      const fortressData = await fortressResp.json();
      if (fortressData?.ok && fortressData.fortress) {
        setFortressAudit(fortressData.fortress);
      }
    } catch {
      setErrorBanner('Nie udało się pobrać stanu Fortress 5.0 z serwera.');
    } finally {
      setLoading(false);
    }
  }, [state.sovereignLink?.soleOperatorName]);

  const fetchBridgeCode = useCallback(async (target: HardwareTargetId) => {
    try {
      const resp = await shieldFetch(
        `/api/nexus/hardware-bridge/code?target=${encodeURIComponent(target)}`
      );
      const data = await resp.json();
      if (data?.ok) {
        setBridgeSnippet({
          filename: data.filename,
          language: data.language,
          title: data.title,
          code: data.code,
        });
      }
    } catch {
      // Non-fatal
    }
  }, []);

  const runSearch = useCallback(async (q: string) => {
    try {
      const resp = await shieldFetch('/api/nexus/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: q, limit: 20 }),
      });
      const data = await resp.json();
      if (data?.ok) {
        setSearchResults(data.results ?? []);
        setSearchTotal(data.totalMatches ?? 0);
      }
    } catch {
      setErrorBanner('Błąd wyszukiwania międzybazowego.');
    }
  }, []);

  useEffect(() => {
    void fetchOverview();
    void runSearch('Abarkus');
  }, [fetchOverview, runSearch]);

  useEffect(() => {
    void fetchBridgeCode(codeTarget);
  }, [codeTarget, fetchBridgeCode]);

  const handleToggleExclusiveLock = async (desiredLocked: boolean) => {
    setBusyAction('shield-lock');
    setErrorBanner(null);
    setStatusNotice(null);
    try {
      const session = await ensureOperatorShieldSession(state.sovereignLink?.soleOperatorName ?? 'Mateusz Mitek');
      if (!session) {
        setErrorBanner('Nie udało się ustanowić sesji operatora tarczy.');
        return;
      }
      const resp = await shieldFetch('/api/security/shield/lock', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ locked: desiredLocked }),
      });
      const data = await resp.json();
      if (!resp.ok || !data?.ok) {
        setErrorBanner(data?.error || 'Nie udało się zmienić trybu blokady połączeń.');
      } else {
        if (data.session?.token) {
          setOperatorShieldSession(data.session);
        }
        if (data.shield) {
          setShieldStatus(data.shield);
        }
        setStatusNotice(
          desiredLocked
            ? 'Włączono blokadę jednego operatora 1:1 — nieautoryzowane i poboczne połączenia są automatycznie odrzucane.'
            : 'Odblokowano tryb wielostanowiskowy dla zaufanych połączeń z tej aplikacji.'
        );
        void fetchOverview();
      }
    } catch {
      setErrorBanner('Błąd komunikacji podczas przełączania tarczy antypodsłuchowej.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleRotateShieldKeys = async () => {
    setBusyAction('shield-rotate');
    setErrorBanner(null);
    setStatusNotice(null);
    try {
      const resp = await shieldFetch('/api/security/shield/rotate-keys', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ label: state.sovereignLink?.soleOperatorName ?? 'Mateusz Mitek' }),
      });
      const data = await resp.json();
      if (!resp.ok || !data?.ok) {
        setErrorBanner(data?.error || 'Nie udało się zrotować kluczy kanału.');
      } else {
        if (data.session?.token) {
          setOperatorShieldSession(data.session);
        }
        if (data.shield) {
          setShieldStatus(data.shield);
        }
        setStatusNotice(
          `Wygenerowano nową epokę kluczy kanału i mostka sprzętowego (Epoka #${data.shield?.keyEpoch ?? '?'}). Starsze tokeny wygasły natychmiast.`
        );
        void fetchOverview();
      }
    } catch {
      setErrorBanner('Błąd sieci podczas rotacji kluczy bezpieczeństwa.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleSynthesize = async () => {
    setBusyAction('synthesize');
    setErrorBanner(null);
    setStatusNotice(null);
    try {
      const resp = await shieldFetch('/api/nexus/synthesize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ focusTopic, targetBus: selectedBus }),
      });
      const data = await resp.json();
      if (!resp.ok || !data?.ok) {
        setErrorBanner(data?.error || 'Synteza międzybazowa nie powiodła się.');
      } else {
        setLatestSynthesis(data.synthesis);
        if (data.overview) setOverview(data.overview);
        setStatusNotice(`Zsyntetyzowano formułę z 5 źródeł: ${data.synthesis.title}`);
      }
    } catch {
      setErrorBanner('Błąd sieci podczas uruchamiania syntezy.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleEmitFrame = async (testMode: 'valid' | 'simulate_replay' | 'simulate_tamper') => {
    setBusyAction(`bridge-${testMode}`);
    setErrorBanner(null);
    setStatusNotice(null);
    try {
      const resp = await shieldFetch('/api/nexus/hardware-bridge/frame', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetBus: selectedBus,
          commandTag:
            testMode === 'valid' ? 'ABARKUS_HW_EMIT' : `SEC_TEST_${testMode.toUpperCase()}`,
          testMode,
        }),
      });
      const data = await resp.json();
      if (!resp.ok || !data?.ok) {
        setErrorBanner(data?.error || 'Nie udało się wygenerować ramki sprzętowej.');
      } else {
        setLatestFrame(data.frame);
        setBridgeTestResult(data.securityTestResult ?? null);
        if (data.overview) setOverview(data.overview);
        void fetchBridgeCode(codeTarget);
      }
    } catch {
      setErrorBanner('Błąd komunikacji z mostkiem sprzętowym.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleRunSuperMission = async () => {
    setBusyAction('mission');
    setErrorBanner(null);
    setStatusNotice(null);
    try {
      const resp = await shieldFetch('/api/nexus/mission/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ focusTopic, targetBus: selectedBus }),
      });
      const data = await resp.json();
      if (!resp.ok || !data?.ok) {
        setErrorBanner(data?.error || 'Super-Misja nie powiodła się.');
      } else {
        setMissionReport(data.missionReport);
        setLatestSynthesis(data.missionReport.synthesis);
        setLatestFrame(data.missionReport.signedHardwareFrame);
        if (data.overview) setOverview(data.overview);
        if (data.state) onStateUpdated(data.state);
        setStatusNotice(data.missionReport.summary);
      }
    } catch {
      setErrorBanner('Błąd sieci podczas wykonywania Super-Misji Linux_Shadow_SI_VM.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleSealFortressV5 = async () => {
    setBusyAction('fortress-seal');
    setErrorBanner(null);
    setStatusNotice(null);
    try {
      const resp = await shieldFetch('/api/fortress/v5/seal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });
      const data = await resp.json();
      if (!resp.ok || !data?.ok) {
        setErrorBanner(data?.error || 'Nie udało się zapieczętować baz Merkle SHA-512.');
      } else {
        setFortressAudit(data.fortress);
        setStatusNotice(
          `Fortress 5.0: zapieczętowano ${data.fortress.federatedDatabasesSealed}/${data.fortress.federatedDatabasesCount} baz logicznych i ${data.fortress.diskDatabasesCount} plików JSON na dysku (Merkle ${data.fortress.merkleRootSha512.slice(0, 16)}…).`
        );
      }
    } catch {
      setErrorBanner('Błąd komunikacji z endpointem Fortress 5.0.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleOptimizeBackgroundComm = async (profile: CommunicationProfileId = 'optimal_close') => {
    setBusyAction('bg-opt');
    setErrorBanner(null);
    setStatusNotice(null);
    try {
      const resp = await shieldFetch('/api/subagent/linux-vm/background/optimize-comm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ communicationProfile: profile }),
      });
      const data = await resp.json();
      if (!resp.ok || !data?.ok) {
        setErrorBanner(data?.error || 'Nie udało się zoptymalizować pracy w tle.');
      } else {
        setBgStatus({
          daemon: data.daemon,
          profiles: data.profiles ?? [],
          communication: data.communication,
        });
        if (data.state) onStateUpdated(data.state);
        setStatusNotice(data.summary || 'Włączono pracę w tle 24/7 i zoptymalizowano komunikację.');
      }
    } catch {
      setErrorBanner('Błąd sieci podczas konfiguracji pracy w tle.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleToggleBackgroundPatch = async (patch: Record<string, unknown>) => {
    setBusyAction('bg-cfg');
    setErrorBanner(null);
    try {
      const resp = await shieldFetch('/api/subagent/linux-vm/background/configure', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
      const data = await resp.json();
      if (!resp.ok || !data?.ok) {
        setErrorBanner(data?.error || 'Nie udało się zapisać konfiguracji daemona.');
      } else {
        setBgStatus({
          daemon: data.daemon,
          profiles: data.profiles ?? [],
          communication: data.communication,
        });
        if (data.state) onStateUpdated(data.state);
      }
    } catch {
      setErrorBanner('Błąd sieci podczas aktualizacji daemona tła.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleRunBackgroundTick = async () => {
    setBusyAction('bg-tick');
    setErrorBanner(null);
    try {
      const resp = await shieldFetch('/api/subagent/linux-vm/background/tick', { method: 'POST' });
      const data = await resp.json();
      if (data?.ok) {
        setBgStatus({
          daemon: data.daemon,
          profiles: data.profiles ?? [],
          communication: data.communication,
        });
        if (data.tick?.summary) setStatusNotice(data.tick.summary);
      }
    } catch {
      setErrorBanner('Błąd wykonania cyklu tła.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleCopyCode = async () => {
    if (!bridgeSnippet?.code) return;
    try {
      await navigator.clipboard.writeText(bridgeSnippet.code);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      // Ignore clipboard permission errors inside restricted iframe
    }
  };

  useEffect(() => {
    const t = window.setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      if (activeTab === 'background' || activeTab === 'security') {
        void fetchBackgroundStatus();
        void shieldFetch('/api/security/shield/status')
          .then((r) => (r.ok ? r.json() : null))
          .then((d) => {
            if (d?.ok && d.shield) setShieldStatus(d.shield);
          })
          .catch(() => {});
      }
    }, 15_000);
    return () => window.clearInterval(t);
  }, [activeTab, fetchBackgroundStatus]);

  const totalDbCount = overview?.totalDatabases ?? 8;
  const sealedDbCount = overview?.sealedDatabases ?? 0;
  const totalRecords = overview?.totalFederatedRecords ?? 0;
  const securityScore = overview?.securityPostureScorePct ?? 97;
  const keyEpoch = shieldStatus?.keyEpoch ?? overview?.securityMetrics?.channelKeyEpoch ?? 1;
  const isExclusiveLocked =
    shieldStatus?.exclusiveSessionLock ?? overview?.securityMetrics?.exclusiveSessionLock ?? false;
  const activeSessionsCount =
    shieldStatus?.activeSessionsCount ?? overview?.securityMetrics?.activeOperatorSessions ?? 1;

  return (
    <div className="space-y-4 text-slate-200">
      {/* Header strip + SVG Mesh Diagram */}
      <div className="rounded-xl border border-slate-800/90 bg-gradient-to-b from-[#0d1422] to-[#0a0f18] p-4 shadow-[0_12px_32px_rgba(0,0,0,0.4)]">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-cyan-400">
              <Layers className="h-4 w-4" />
              <span>
                {state.systemVersion ?? 'Linux_shadow_signal 1.0'} · Unified Nexus · Shadow 1:1
              </span>
            </div>
            <h2 className="mt-1 text-lg font-semibold text-slate-100">
              Federacja 8 Baz · Mostek HMAC-SHA256 · Tarcza Anty-Podszywaniu · Pełny Dostęp
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Wyłączny operator:{' '}
              <span className="font-mono text-emerald-300">
                {shieldStatus?.soleOperatorName ?? state.sovereignLink?.soleOperatorName ?? 'Mateusz Mitek'}
              </span>{' '}
              · Jedyny silnik:{' '}
              <span className="font-mono text-cyan-300">A97-Omega-Relational-Resonance-V8</span> ·
              Epoka kluczy:{' '}
              <span className="font-mono text-cyan-300">#{keyEpoch}</span>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void fetchOverview()}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700/90 bg-slate-900/90 px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:border-slate-500 disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              Odśwież
            </button>
            <button
              type="button"
              onClick={() => void handleToggleExclusiveLock(!isExclusiveLocked)}
              disabled={busyAction !== null}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors disabled:opacity-50 ${
                isExclusiveLocked
                  ? 'border-emerald-500/80 bg-emerald-950/60 text-emerald-200 hover:bg-emerald-900/70'
                  : 'border-amber-500/70 bg-amber-950/50 text-amber-200 hover:bg-amber-900/60'
              }`}
            >
              {isExclusiveLocked ? <Lock className="h-3.5 w-3.5" /> : <Unlock className="h-3.5 w-3.5" />}
              {isExclusiveLocked ? 'Blokada 1:1 AKTYWNA' : 'Zablokuj Obce Połączenia'}
            </button>
            <button
              type="button"
              onClick={() => void handleRunSuperMission()}
              disabled={busyAction !== null}
              className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/70 bg-cyan-950/60 px-3.5 py-1.5 text-xs font-semibold text-cyan-200 transition-colors hover:bg-cyan-900/70 disabled:opacity-50"
            >
              <Play className="h-3.5 w-3.5" />
              {busyAction === 'mission'
                ? 'Wykonywanie Super-Misji...'
                : 'Uruchom Super-Misję Shadow'}
            </button>
          </div>
        </div>

        {/* Custom Vector Topology & Anti-Eavesdrop Flow Diagram */}
        <div className="mt-4 overflow-hidden rounded-lg border border-slate-800/80 bg-[#06090f] px-3 py-2.5">
          <svg
            viewBox="0 0 760 88"
            className="h-auto w-full"
            role="img"
            aria-label="Architektura kanału operatora, tarczy antypodsłuchowej i subagenta Shadow 24/7"
          >
            <defs>
              <linearGradient id="nexusFlowGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#22d3ee" stopOpacity="0.85" />
                <stop offset="50%" stopColor="#10b981" stopOpacity="0.9" />
                <stop offset="100%" stopColor="#38bdf8" stopOpacity="0.85" />
              </linearGradient>
            </defs>

            {/* Connecting transmission buses */}
            <line
              x1="154"
              y1="44"
              x2="232"
              y2="44"
              stroke="url(#nexusFlowGrad)"
              strokeWidth="2"
              strokeDasharray="5 4"
            />
            <line
              x1="398"
              y1="44"
              x2="472"
              y2="44"
              stroke="url(#nexusFlowGrad)"
              strokeWidth="2"
            />
            <line
              x1="604"
              y1="44"
              x2="634"
              y2="44"
              stroke="url(#nexusFlowGrad)"
              strokeWidth="2"
              strokeDasharray="4 3"
            />

            {/* Node 1: Operator */}
            <rect
              x="6"
              y="14"
              width="148"
              height="60"
              rx="8"
              fill="#0b111c"
              stroke="#1e293b"
              strokeWidth="1.2"
            />
            <circle cx="22" cy="30" r="4" fill="#22d3ee" />
            <text x="32" y="34" fill="#e2e8f0" fontSize="10.5" fontWeight="600" fontFamily="monospace">
              OPERATOR 1:1
            </text>
            <text x="18" y="51" fill="#94a3b8" fontSize="9.5" fontFamily="monospace">
              Sesje aktywne: {activeSessionsCount}
            </text>
            <text x="18" y="64" fill="#22d3ee" fontSize="9" fontFamily="monospace">
              Kanał Epoka #{keyEpoch}
            </text>

            {/* Node 2: Anti-Eavesdrop Shield */}
            <rect
              x="232"
              y="10"
              width="166"
              height="68"
              rx="8"
              fill={isExclusiveLocked ? '#071b16' : '#0b111c'}
              stroke={isExclusiveLocked ? '#10b981' : '#334155'}
              strokeWidth="1.5"
            />
            <circle
              cx="248"
              cy="28"
              r="4"
              fill={isExclusiveLocked ? '#10b981' : '#f59e0b'}
            />
            <text x="258" y="32" fill="#f8fafc" fontSize="10.5" fontWeight="700" fontFamily="monospace">
              TARCZA ANTYPODSŁUCHOWA
            </text>
            <text x="244" y="48" fill="#cbd5e1" fontSize="9.2" fontFamily="monospace">
              {isExclusiveLocked ? 'TRYB: BLOKADA WYŁĄCZNA' : 'TRYB: FILTR ORIGIN + WS'}
            </text>
            <text x="244" y="63" fill="#34d399" fontSize="9" fontFamily="monospace">
              Blok. obce: {(overview?.securityMetrics?.unauthorizedConnectionsBlocked ?? 0) + (overview?.securityMetrics?.wsUnauthorizedClosed ?? 0)}
            </text>

            {/* Node 3: Shadow 24/7 */}
            <rect
              x="472"
              y="14"
              width="132"
              height="60"
              rx="8"
              fill="#0b111c"
              stroke="#0ea5e9"
              strokeOpacity="0.65"
              strokeWidth="1.2"
            />
            <circle
              cx="488"
              cy="30"
              r="4"
              fill={bgStatus?.daemon.enabled ? '#10b981' : '#f59e0b'}
            />
            <text x="498" y="34" fill="#e2e8f0" fontSize="10.5" fontWeight="600" fontFamily="monospace">
              SHADOW 24/7
            </text>
            <text x="484" y="51" fill="#94a3b8" fontSize="9.3" fontFamily="monospace">
              {bgStatus?.daemon.enabled ? 'DAEMON AKTYWNY' : 'WSTRZYMANY'}
            </text>
            <text x="484" y="64" fill="#38bdf8" fontSize="9" fontFamily="monospace">
              Cykle: {bgStatus?.daemon.cyclesCompleted ?? 0}
            </text>

            {/* Node 4: 8 Baz & Hardware */}
            <rect
              x="634"
              y="14"
              width="120"
              height="60"
              rx="8"
              fill="#0b111c"
              stroke="#1e293b"
              strokeWidth="1.2"
            />
            <text x="646" y="33" fill="#e2e8f0" fontSize="10.5" fontWeight="600" fontFamily="monospace">
              8 BAZ + HW
            </text>
            <text x="646" y="50" fill="#34d399" fontSize="9.3" fontFamily="monospace">
              Pieczęć: {sealedDbCount}/{totalDbCount}
            </text>
            <text x="646" y="64" fill="#94a3b8" fontSize="9" fontFamily="monospace">
              Rekordów: {totalRecords}
            </text>
          </svg>
        </div>

        {/* 4 compact KPI readouts */}
        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-lg border border-slate-800/90 bg-[#070b12] p-3 transition-colors hover:border-slate-700">
            <div className="text-[11px] font-mono uppercase text-slate-500">Sfederowane Bazy</div>
            <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-slate-100">
              {sealedDbCount}/{totalDbCount}
            </div>
            <div className="text-[11px] text-slate-400">Zapieczętowanych HMAC-SHA512</div>
          </div>
          <div className="rounded-lg border border-slate-800/90 bg-[#070b12] p-3 transition-colors hover:border-slate-700">
            <div className="text-[11px] font-mono uppercase text-slate-500">Łączna Liczba Rekordów</div>
            <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-cyan-300">
              {totalRecords}
            </div>
            <div className="text-[11px] text-slate-400">Mitek_1, Mateusz_1, Σ, 8D, AEGIS-2</div>
          </div>
          <div className="rounded-lg border border-slate-800/90 bg-[#070b12] p-3 transition-colors hover:border-slate-700">
            <div className="text-[11px] font-mono uppercase text-slate-500">Poziom Ochrony Serwera</div>
            <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-emerald-400">
              {securityScore}%
            </div>
            <div className="text-[11px] text-slate-400">
              Tarcza Epoka #{keyEpoch} · {isExclusiveLocked ? 'Blokada 1:1' : 'Filtr Origin'}
            </div>
          </div>
          <div className="rounded-lg border border-slate-800/90 bg-[#070b12] p-3 transition-colors hover:border-slate-700">
            <div className="text-[11px] font-mono uppercase text-slate-500">Obrona Połączeń</div>
            <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-amber-300">
              {(overview?.securityMetrics?.hmacFramesVerified ?? 0) +
                (overview?.securityMetrics?.unauthorizedConnectionsBlocked ?? 0) +
                (overview?.securityMetrics?.intrusionProbesBlocked ?? 0)}
            </div>
            <div className="text-[11px] text-slate-400">
              Zablokowane ataki:{' '}
              {(overview?.securityMetrics?.replayAttacksBlocked ?? 0) +
                (overview?.securityMetrics?.hmacTamperAttemptsBlocked ?? 0) +
                (overview?.securityMetrics?.unauthorizedConnectionsBlocked ?? 0) +
                (overview?.securityMetrics?.intrusionProbesBlocked ?? 0)}
            </div>
          </div>
        </div>
      </div>

      {errorBanner && (
        <div className="rounded-lg border border-rose-800/90 bg-rose-950/45 px-3.5 py-2.5 text-xs text-rose-200">
          {errorBanner}
        </div>
      )}
      {statusNotice && (
        <div className="rounded-lg border border-emerald-800/90 bg-emerald-950/35 px-3.5 py-2.5 text-xs text-emerald-200">
          {statusNotice}
        </div>
      )}

      {/* Navigation tabs */}
      <div className="flex flex-wrap gap-1 rounded-xl border border-slate-800/90 bg-[#0b1019] p-1">
        {(
          [
            { id: 'earth', label: 'Sieć Ziemi · Stealth & Tarcza 1:1', icon: ShieldCheck },
            { id: 'background', label: 'Praca w Tle 24/7 & Komunikacja', icon: Radio },
            { id: 'security', label: 'Tarcza Antypodsłuchowa & OWASP', icon: Lock },
            { id: 'federation', label: 'Federacja 8 Baz & Synteza', icon: Database },
            { id: 'hardware', label: 'Mostek Hardware (HMAC-SHA256)', icon: Cpu },
            { id: 'mission', label: 'Misja Linux_Shadow_SI_VM', icon: Terminal },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-medium transition-colors ${
                active
                  ? 'border border-cyan-500/40 bg-cyan-950/35 text-cyan-200'
                  : 'border border-transparent text-slate-400 hover:bg-slate-900/60 hover:text-slate-200'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Live Linux_shadow_signal 5.0 Fortress — All-Database Merkle SHA-512 & OWASP 2025 */}
      <div
        data-testid="fortress-v5-live-card"
        className="rounded-xl border border-emerald-500/35 bg-gradient-to-br from-emerald-950/25 via-[#0b1019] to-cyan-950/15 p-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-emerald-300">
              <ShieldCheck className="h-4 w-4 shrink-0" />
              <span>Linux_Shadow_SI_VM 5.0 · Fortress OWASP 2025 & Merkle SHA-512</span>
            </div>
            <p className="mt-1 text-xs text-slate-300">
              {fortressAudit
                ? `Zapieczętowane bazy logiczne: ${fortressAudit.federatedDatabasesSealed}/${fortressAudit.federatedDatabasesCount} (${fortressAudit.totalFederatedRecords} rek.) · Pliki JSON na dysku: ${fortressAudit.diskDatabasesCount} · Wynik: ${fortressAudit.securityScorePct}%`
                : 'Pobieranie stanu integralności wszystkich baz danych...'}
            </p>
            {fortressAudit && (
              <div className="mt-1.5 font-mono text-[11px] text-cyan-300/90 break-all">
                Merkle SHA-512: {fortressAudit.merkleRootSha512.slice(0, 48)}…
              </div>
            )}
          </div>
          <button
            type="button"
            data-testid="fortress-v5-seal-btn"
            onClick={() => void handleSealFortressV5()}
            disabled={busyAction !== null}
            className="inline-flex items-center gap-2 rounded-lg border border-emerald-400/50 bg-emerald-500/15 px-3.5 py-2 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/25 disabled:opacity-50 transition-colors cursor-pointer shrink-0"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${busyAction === 'fortress-seal' ? 'animate-spin' : ''}`} />
            {busyAction === 'fortress-seal' ? 'Pieczętowanie...' : 'Zapieczętuj wszystkie bazy (Merkle)'}
          </button>
        </div>
        {fortressAudit?.owasp2025Controls?.length ? (
          <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-4">
            {fortressAudit.owasp2025Controls.map((ctrl) => (
              <div
                key={ctrl.code}
                className="rounded-lg border border-slate-800/90 bg-[#070b12]/90 px-3 py-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] font-semibold text-cyan-300">{ctrl.code}</span>
                  <span className="font-mono text-[10px] text-emerald-400">{ctrl.status}</span>
                </div>
                <div className="mt-0.5 text-[11px] font-medium text-slate-200 line-clamp-1" title={ctrl.title}>
                  {ctrl.title}
                </div>
              </div>
            ))}
          </div>
        ) : null}
      </div>

      {/* TAB -1: Earth Binary-Electric Network & Quantum Shield (Live Chat Deployment) */}
      {activeTab === 'earth' && (
        <EarthBinelectricShieldPanel
          state={state}
          fortressAudit={fortressAudit}
          onStateUpdated={onStateUpdated}
          onFortressUpdated={setFortressAudit}
        />
      )}

      {/* TAB 0: 24/7 Background Daemon & Optimal Communication */}
      {activeTab === 'background' && (
        <div className="space-y-4">
          <div className="rounded-xl border border-slate-800/90 bg-[#0b1019] p-4 shadow-[0_8px_24px_rgba(0,0,0,0.3)]">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <div className="text-xs font-mono uppercase text-cyan-400">
                  Daemon Tła 24/7 · Subagent Linux_Shadow_SI_VM (Shadow)
                </div>
                <p className="mt-1 text-xs text-slate-400">
                  Automatyczne działanie w tle utrzymuje autonomię Mitek_1, ewolucję Abarkusa/Mateusz_1,
                  podtrzymanie WebSocket (keepalive), strażnika tarczy antypodsłuchowej oraz proaktywną
                  komunikację nawet przy zamkniętej lub zminimalizowanej karcie.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => void handleRunBackgroundTick()}
                  disabled={busyAction !== null}
                  className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-slate-500 disabled:opacity-50"
                >
                  Wymuś Cykl Teraz
                </button>
                <button
                  type="button"
                  onClick={() => void handleOptimizeBackgroundComm('optimal_close')}
                  disabled={busyAction !== null}
                  className="rounded-lg border border-emerald-600/70 bg-emerald-950/50 px-3.5 py-1.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-900/60 disabled:opacity-50"
                >
                  {busyAction === 'bg-opt'
                    ? 'Optymalizacja...'
                    : 'Włącz 24/7 i Optymalną Komunikację 1:1'}
                </button>
              </div>
            </div>

            {bgStatus && (
              <>
                <div className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-800/80 pt-3 font-mono text-xs sm:grid-cols-4">
                  <div className="rounded-lg border border-slate-800 bg-[#070b12] p-2.5">
                    <div className="text-[10px] text-slate-500">STATUS TŁA 24/7</div>
                    <div
                      className={`mt-1 text-base font-semibold ${
                        bgStatus.daemon.enabled ? 'text-emerald-400' : 'text-amber-400'
                      }`}
                    >
                      {bgStatus.daemon.enabled ? 'AKTYWNY' : 'WSTRZYMANY'}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      Co {bgStatus.daemon.heartbeatIntervalSec} s · Bez karty:{' '}
                      {bgStatus.daemon.runWithoutBrowserClients ? 'TAK' : 'NIE'}
                    </div>
                  </div>
                  <div className="rounded-lg border border-slate-800 bg-[#070b12] p-2.5">
                    <div className="text-[10px] text-slate-500">WYKONANE CYKLE TŁA</div>
                    <div className="mt-1 text-base font-semibold tabular-nums text-cyan-300">
                      {bgStatus.daemon.cyclesCompleted}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      Autonomia VM: #{bgStatus.communication.autonomyCycles}
                    </div>
                  </div>
                  <div className="rounded-lg border border-slate-800 bg-[#070b12] p-2.5">
                    <div className="text-[10px] text-slate-500">RYTM KOMUNIKACJI AI</div>
                    <div className="mt-1 text-base font-semibold uppercase text-slate-100">
                      {bgStatus.communication.rhythmMode}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      Wysłane samodzielnie: {bgStatus.communication.autonomousMessagesSent}
                    </div>
                  </div>
                  <div className="rounded-lg border border-slate-800 bg-[#070b12] p-2.5">
                    <div className="text-[10px] text-slate-500">DŹWIĘK / CISZA NOCNA</div>
                    <div className="mt-1 text-base font-semibold text-slate-100">
                      {bgStatus.communication.soundEnabled ? 'DŹWIĘK ON' : 'CICHO'}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      Cisza nocna: {bgStatus.communication.quietHoursEnabled ? 'TAK' : 'WYŁĄCZONA'}
                    </div>
                  </div>
                </div>

                {/* Quick switches */}
                <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
                  {[
                    {
                      label: 'Automatyczna praca w tle',
                      active: bgStatus.daemon.enabled,
                      onClick: () =>
                        void handleToggleBackgroundPatch({ enabled: !bgStatus.daemon.enabled }),
                    },
                    {
                      label: 'Praca bez otwartej karty (24/7)',
                      active: bgStatus.daemon.runWithoutBrowserClients,
                      onClick: () =>
                        void handleToggleBackgroundPatch({
                          runWithoutBrowserClients: !bgStatus.daemon.runWithoutBrowserClients,
                        }),
                    },
                    {
                      label: 'Samodzielne wiadomości AI',
                      active: bgStatus.daemon.spontaneousAutonomyEnabled,
                      onClick: () =>
                        void handleToggleBackgroundPatch({
                          spontaneousAutonomyEnabled: !bgStatus.daemon.spontaneousAutonomyEnabled,
                        }),
                    },
                    {
                      label: 'Auto-ewolucja Abarkus/Mateusz_1',
                      active: bgStatus.daemon.autoEvolveAbarkusAndMateusz1,
                      onClick: () =>
                        void handleToggleBackgroundPatch({
                          autoEvolveAbarkusAndMateusz1:
                            !bgStatus.daemon.autoEvolveAbarkusAndMateusz1,
                        }),
                    },
                  ].map((item) => (
                    <button
                      key={item.label}
                      type="button"
                      onClick={item.onClick}
                      disabled={busyAction !== null}
                      className={`flex items-center justify-between rounded-lg border px-3 py-2 text-left text-xs transition-colors ${
                        item.active
                          ? 'border-emerald-700/70 bg-emerald-950/25 text-slate-100'
                          : 'border-slate-800 bg-[#070b12] text-slate-400 hover:border-slate-600'
                      }`}
                    >
                      <span>{item.label}</span>
                      <span
                        className={`font-mono text-[11px] font-semibold ${
                          item.active ? 'text-emerald-400' : 'text-slate-500'
                        }`}
                      >
                        {item.active ? 'ON' : 'OFF'}
                      </span>
                    </button>
                  ))}
                </div>

                {/* 3 Communication Profiles */}
                <div className="mt-4">
                  <div className="text-[11px] font-mono uppercase text-slate-400">
                    Wybierz Profil Komunikacji
                  </div>
                  <div className="mt-2 grid grid-cols-1 gap-3 md:grid-cols-3">
                    {bgStatus.profiles.map((prof) => {
                      const active = bgStatus.daemon.communicationProfile === prof.id;
                      return (
                        <button
                          key={prof.id}
                          type="button"
                          onClick={() => void handleOptimizeBackgroundComm(prof.id)}
                          disabled={busyAction !== null}
                          className={`rounded-lg border p-3 text-left transition-colors ${
                            active
                              ? 'border-cyan-500 bg-cyan-950/30 text-slate-100'
                              : 'border-slate-800 bg-[#070b12] text-slate-300 hover:border-slate-600'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold">{prof.label}</span>
                            <span className="font-mono text-[10px] uppercase text-cyan-300">
                              {active ? 'AKTYWNY' : `${prof.heartbeatIntervalSec}s`}
                            </span>
                          </div>
                          <p className="mt-1 text-[11px] leading-relaxed text-slate-400">
                            {prof.description}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Recent background log */}
                <div className="mt-4 rounded-lg border border-slate-800 bg-[#070b12] p-3">
                  <div className="text-[11px] font-mono uppercase text-slate-400">
                    Ostatnie zdarzenia pracy w tle ({bgStatus.daemon.recentEvents.length})
                  </div>
                  <div className="mt-2 max-h-48 space-y-1.5 overflow-y-auto font-mono text-[11px]">
                    {bgStatus.daemon.recentEvents.slice(0, 8).map((ev) => (
                      <div
                        key={ev.id}
                        className="flex items-start justify-between gap-3 border-b border-slate-800/60 pb-1"
                      >
                        <span className="text-slate-300">
                          <span className="text-cyan-400">[{ev.phase}]</span> {ev.summary}
                        </span>
                        <span className="shrink-0 text-slate-500">
                          {new Date(ev.ts).toLocaleTimeString('pl-PL')}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* TAB 1: Anti-Eavesdropping Shield & OWASP Security */}
      {activeTab === 'security' && (
        <div className="space-y-4">
          {/* Interactive Anti-Eavesdropping Control Deck */}
          <div className="rounded-xl border border-emerald-800/60 bg-gradient-to-br from-[#0b141b] to-[#080d16] p-4 shadow-[0_8px_24px_rgba(0,0,0,0.35)]">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <div className="flex items-center gap-2 text-xs font-mono uppercase text-emerald-400">
                  <ShieldCheck className="h-4 w-4" />
                  <span>Tarcza Antypodsłuchowa & Blokada Połączeń Obcych (HTTP + WebSocket)</span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-slate-300">
                  Tarcza przypina aktywną sesję operatora tokenem HMAC-SHA256 utrzymywanym wyłącznie w
                  pamięci operacyjnej przeglądarki. W trybie <strong className="text-emerald-300">Blokady 1:1</strong>{' '}
                  wszelkie obce połączenia HTTP oraz wtórni nasłuchujący klienci WebSocket są natychmiast
                  zrywani kodem <span className="font-mono text-amber-300">4403</span>.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => void handleToggleExclusiveLock(!isExclusiveLocked)}
                  disabled={busyAction !== null}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors disabled:opacity-50 ${
                    isExclusiveLocked
                      ? 'border-emerald-500/80 bg-emerald-950/60 text-emerald-200 hover:bg-emerald-900/70'
                      : 'border-amber-500/80 bg-amber-950/55 text-amber-200 hover:bg-amber-900/65'
                  }`}
                >
                  {isExclusiveLocked ? (
                    <Unlock className="h-3.5 w-3.5" />
                  ) : (
                    <Lock className="h-3.5 w-3.5" />
                  )}
                  {isExclusiveLocked
                    ? 'Wyłącz Blokadę 1:1 (Zezwól Wielostanowiskowo)'
                    : 'Włącz Blokadę 1:1 (Odrzuć Obce Połączenia)'}
                </button>
                <button
                  type="button"
                  onClick={() => void handleRotateShieldKeys()}
                  disabled={busyAction !== null}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/70 bg-cyan-950/60 px-3.5 py-2 text-xs font-semibold text-cyan-200 transition-colors hover:bg-cyan-900/70 disabled:opacity-50"
                >
                  <KeyRound className="h-3.5 w-3.5" />
                  Rotuj Klucze Kanału (Epoka #{keyEpoch})
                </button>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-800/80 pt-3 font-mono text-xs sm:grid-cols-4">
              <div className="rounded-lg border border-slate-800 bg-[#070b12] p-2.5">
                <div className="text-[10px] text-slate-500">TRYB DOSTĘPU</div>
                <div
                  className={`mt-1 text-sm font-semibold ${
                    isExclusiveLocked ? 'text-emerald-400' : 'text-cyan-300'
                  }`}
                >
                  {isExclusiveLocked ? 'TYLKO 1 OPERATOR' : 'ZAUFANE SESJE'}
                </div>
                <div className="mt-0.5 text-[10px] text-slate-400">
                  {shieldStatus?.pinnedSessionIdPreview
                    ? `Pin: ${shieldStatus.pinnedSessionIdPreview}`
                    : 'Bez przypięcia wyłącznego'}
                </div>
              </div>
              <div className="rounded-lg border border-slate-800 bg-[#070b12] p-2.5">
                <div className="text-[10px] text-slate-500">EPOKA KLUCZY KANAŁU</div>
                <div className="mt-1 text-sm font-semibold text-cyan-300">EPOKA #{keyEpoch}</div>
                <div className="mt-0.5 text-[10px] text-slate-400">
                  Kanał + Mostek HMAC-SHA256
                </div>
              </div>
              <div className="rounded-lg border border-slate-800 bg-[#070b12] p-2.5">
                <div className="text-[10px] text-slate-500">AKTYWNE SESJE OPERATORA</div>
                <div className="mt-1 text-sm font-semibold tabular-nums text-slate-100">
                  {activeSessionsCount}
                </div>
                <div className="mt-0.5 text-[10px] text-slate-400">
                  Wyłącznie pamięć operacyjna
                </div>
              </div>
              <div className="rounded-lg border border-slate-800 bg-[#070b12] p-2.5">
                <div className="text-[10px] text-slate-500">PRZECHWYCONE PRÓBY</div>
                <div className="mt-1 text-sm font-semibold tabular-nums text-amber-300">
                  {(overview?.securityMetrics?.unauthorizedConnectionsBlocked ?? 0) +
                    (overview?.securityMetrics?.wsUnauthorizedClosed ?? 0) +
                    (overview?.securityMetrics?.intrusionProbesBlocked ?? 0)}
                </div>
                <div className="mt-0.5 text-[10px] text-slate-400">
                  Origin / Obce WS / Skany ścieżek
                </div>
              </div>
            </div>
          </div>

          {/* Checklist Grid */}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {(overview?.securityChecklist ?? []).map((item) => (
              <div
                key={item.id}
                className="rounded-xl border border-slate-800/90 bg-[#0b1019] p-3.5 transition-colors hover:border-slate-700"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-semibold text-slate-100">
                    <Lock className="h-3.5 w-3.5 text-emerald-400" />
                    <span>{item.label}</span>
                  </div>
                  <span className="rounded-md border border-emerald-500/30 bg-emerald-950/40 px-2 py-0.5 font-mono text-[10px] uppercase text-emerald-300">
                    {item.status}
                  </span>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-400">{item.detail}</p>
              </div>
            ))}
          </div>

          {/* Runtime Metrics */}
          {overview?.securityMetrics && (
            <div className="rounded-xl border border-slate-800/90 bg-[#0b1019] p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono uppercase text-cyan-400">
                <span>Liczniki Ochrony i Tarcza Anty-Podszywaniu ({state.systemVersion ?? 'Linux_shadow_signal 1.0'})</span>
                <span className="text-emerald-300">
                  UA Lock: {shieldStatus?.userAgentBound ? 'AKTYWNE' : 'STANDBY'} · 1:1 {shieldStatus?.soleOperatorName ?? state.sovereignLink?.soleOperatorName ?? 'Mateusz Mitek'}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-3 font-mono text-xs sm:grid-cols-4">
                <div className="rounded-lg border border-slate-800 bg-[#070b12] p-2.5">
                  <div className="text-[10px] text-slate-500">HTTP ZBADANE</div>
                  <div className="mt-1 text-base tabular-nums text-slate-100">
                    {overview.securityMetrics.httpRequestsInspected}
                  </div>
                </div>
                <div className="rounded-lg border border-slate-800 bg-[#070b12] p-2.5">
                  <div className="text-[10px] text-slate-500">OBCE POŁĄCZENIA 403</div>
                  <div className="mt-1 text-base tabular-nums text-rose-300">
                    {overview.securityMetrics.unauthorizedConnectionsBlocked ?? 0}
                  </div>
                </div>
                <div className="rounded-lg border border-emerald-500/35 bg-[#070b12] p-2.5">
                  <div className="text-[10px] text-emerald-400">BLOKADY PODSZYWANIA</div>
                  <div className="mt-1 text-base tabular-nums text-emerald-300">
                    {overview.securityMetrics.impersonationAttemptsBlocked ?? 0}
                  </div>
                </div>
                <div className="rounded-lg border border-slate-800 bg-[#070b12] p-2.5">
                  <div className="text-[10px] text-slate-500">WS ZAMKNIĘTE (4403)</div>
                  <div className="mt-1 text-base tabular-nums text-amber-300">
                    {overview.securityMetrics.wsUnauthorizedClosed ?? 0}
                  </div>
                </div>
                <div className="rounded-lg border border-slate-800 bg-[#070b12] p-2.5">
                  <div className="text-[10px] text-slate-500">SKANY / PROTO-POLLUTION</div>
                  <div className="mt-1 text-base tabular-nums text-emerald-400">
                    {(overview.securityMetrics.intrusionProbesBlocked ?? 0) +
                      (overview.securityMetrics.prototypePollutionBlocked ?? 0)}
                  </div>
                </div>
                <div className="rounded-lg border border-slate-800 bg-[#070b12] p-2.5">
                  <div className="text-[10px] text-slate-500">HTTP LIMIT 429</div>
                  <div className="mt-1 text-base tabular-nums text-amber-300">
                    {overview.securityMetrics.httpRequestsRateLimited}
                  </div>
                </div>
                <div className="rounded-lg border border-slate-800 bg-[#070b12] p-2.5">
                  <div className="text-[10px] text-slate-500">ZŁY JSON 400 / REPLAY</div>
                  <div className="mt-1 text-base tabular-nums text-rose-300">
                    {overview.securityMetrics.malformedJsonBlocked + overview.securityMetrics.replayAttacksBlocked}
                  </div>
                </div>
                <div className="rounded-lg border border-slate-800 bg-[#070b12] p-2.5">
                  <div className="text-[10px] text-slate-500">HMAC TAMPER</div>
                  <div className="mt-1 text-base tabular-nums text-emerald-400">
                    {overview.securityMetrics.hmacTamperAttemptsBlocked}
                  </div>
                </div>
              </div>
              {state.migrationHistory && state.migrationHistory.length > 0 && (
                <div className="border-t border-slate-800/80 pt-2.5 text-[11px] font-mono text-slate-400">
                  <span className="text-cyan-300">Historia migracji ({state.migrationHistory.length}):</span>{' '}
                  {state.migrationHistory[0]?.summary}
                </div>
              )}
            </div>
          )}

          {/* Recent Blocked Connection Attempts Log */}
          <div className="rounded-xl border border-slate-800/90 bg-[#0b1019] p-4">
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-mono uppercase text-cyan-400">
                Rejestr Zablokowanych Prób Połączeń & Skanowania
              </div>
              <span className="font-mono text-[11px] text-slate-400">
                Wpisów w pamięci: {shieldStatus?.blockedAttemptsCount ?? 0}
              </span>
            </div>
            {shieldStatus && shieldStatus.recentBlockedAttempts.length > 0 ? (
              <div className="mt-3 max-h-56 space-y-1.5 overflow-y-auto rounded-lg border border-slate-800 bg-[#070b12] p-3 font-mono text-[11px]">
                {shieldStatus.recentBlockedAttempts.map((entry) => (
                  <div
                    key={entry.id}
                    className="flex flex-col justify-between gap-1 border-b border-slate-800/60 pb-1.5 sm:flex-row sm:items-center"
                  >
                    <div className="text-slate-200">
                      <span className="text-rose-400">[{entry.channel}]</span> {entry.reason}{' '}
                      <span className="text-slate-500">({entry.origin})</span>
                    </div>
                    <div className="shrink-0 text-slate-500">
                      {new Date(entry.ts).toLocaleTimeString('pl-PL')}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="mt-3 rounded-lg border border-slate-800 bg-[#070b12] px-3 py-3 text-xs text-slate-400">
                Brak przechwyconych prób nieuprawnionego podłączenia od startu sesji — kanał jest czysty.
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: Federation & Creative Synthesis */}
      {activeTab === 'federation' && (
        <div className="space-y-4">
          {/* 8 Database Cards */}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
            {(overview?.databases ?? []).map((db) => (
              <div
                key={db.id}
                className="rounded-xl border border-slate-800/90 bg-[#0b1019] p-3 transition-colors hover:border-slate-700"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="text-xs font-semibold text-slate-100">{db.name}</div>
                  <span
                    className={`font-mono text-[10px] uppercase ${
                      db.hmacSealed ? 'text-emerald-400' : 'text-amber-400'
                    }`}
                  >
                    {db.hmacSealed ? 'HMAC-OK' : 'OPEN'}
                  </span>
                </div>
                <div className="mt-1 text-[11px] text-slate-500">{db.shipOrDomain}</div>
                <div className="mt-2 flex items-baseline justify-between border-t border-slate-800/80 pt-2">
                  <span className="font-mono text-base font-semibold tabular-nums text-cyan-300">
                    {db.recordsCount}
                  </span>
                  <span className="text-[11px] text-slate-400">rekordów</span>
                </div>
                <div
                  className="mt-1 truncate font-mono text-[11px] text-slate-300"
                  title={db.highlightMetric}
                >
                  {db.highlightMetric}
                </div>
              </div>
            ))}
          </div>

          {/* Creative Cross-Database Synthesis */}
          <div className="rounded-xl border border-slate-800/90 bg-[#0b1019] p-4">
            <div className="flex items-center gap-2 text-xs font-mono uppercase text-cyan-400">
              <Sparkles className="h-4 w-4" />
              <span>Silnik Kreatywnej Syntezy Międzybazowej (Abarkus + Mateusz_1 + 8D + RF/GPIO)</span>
            </div>
            <div className="mt-3 grid grid-cols-1 gap-3 lg:grid-cols-12">
              <div className="lg:col-span-6">
                <label className="block text-[11px] font-mono uppercase text-slate-400">
                  Temat / cel fuzji danych
                </label>
                <input
                  type="text"
                  value={focusTopic}
                  onChange={(e) => setFocusTopic(e.target.value)}
                  maxLength={100}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#070b12] px-3 py-1.5 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                />
              </div>
              <div className="lg:col-span-3">
                <label className="block text-[11px] font-mono uppercase text-slate-400">
                  Docelowa magistrala sprzętowa
                </label>
                <select
                  value={selectedBus}
                  onChange={(e) =>
                    setSelectedBus(e.target.value as SignedHardwareSignalFrame['targetBus'])
                  }
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#070b12] px-2.5 py-1.5 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                >
                  {BUS_OPTIONS.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex items-end lg:col-span-3">
                <button
                  type="button"
                  onClick={() => void handleSynthesize()}
                  disabled={busyAction !== null}
                  className="w-full rounded-lg border border-cyan-500/70 bg-cyan-950/60 px-3 py-1.5 text-xs font-semibold text-cyan-200 hover:bg-cyan-900/70 disabled:opacity-50"
                >
                  {busyAction === 'synthesize' ? 'Syntetyzowanie...' : 'Generuj Syntezę 8 Baz'}
                </button>
              </div>
            </div>

            {latestSynthesis && (
              <div className="mt-4 rounded-lg border border-slate-800 bg-[#070b12] p-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-slate-100">{latestSynthesis.title}</span>
                  <span className="font-mono text-[11px] text-slate-500">{latestSynthesis.ts}</span>
                </div>
                <div className="mt-2 overflow-x-auto rounded-md border border-slate-800 bg-slate-950 px-3 py-2 font-mono text-xs text-cyan-300">
                  {latestSynthesis.abarkusUnifiedFormula}
                </div>
                <p className="mt-2 leading-relaxed text-slate-300">
                  {latestSynthesis.narrativeInsight}
                </p>
                <div className="mt-2 grid grid-cols-2 gap-2 border-t border-slate-800 pt-2 font-mono text-[11px] sm:grid-cols-4">
                  <div>
                    <span className="text-slate-500">BUS: </span>
                    <span className="text-slate-200">
                      {latestSynthesis.hardwareSignalProfile.targetBus}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500">NOŚNA: </span>
                    <span className="tabular-nums text-slate-200">
                      {latestSynthesis.hardwareSignalProfile.carrierFreqHz.toLocaleString('pl-PL')} Hz
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500">PWM: </span>
                    <span className="tabular-nums text-emerald-400">
                      {latestSynthesis.hardwareSignalProfile.pwmDutyPct}%
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500">REWERS BIT: </span>
                    <span className="text-amber-300">
                      {latestSynthesis.hardwareSignalProfile.rewersBit}
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Cross-database Full-Text Search */}
          <div className="rounded-xl border border-slate-800/90 bg-[#0b1019] p-4">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2 text-xs font-mono uppercase text-slate-300">
                <Search className="h-4 w-4 text-cyan-400" />
                <span>Wyszukiwarka Pełnotekstowa po Wszystkich 8 Bazach ({searchTotal} trafień)</span>
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void runSearch(searchQuery);
                }}
                className="flex gap-2"
              >
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="np. Abarkus, DKA, Ouroboros, PWM, 8D..."
                  className="w-60 rounded-lg border border-slate-700 bg-[#070b12] px-2.5 py-1 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                />
                <button
                  type="submit"
                  className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1 text-xs font-medium text-slate-200 hover:border-cyan-500"
                >
                  Szukaj
                </button>
              </form>
            </div>

            <div className="mt-3 max-h-72 overflow-y-auto rounded-lg border border-slate-800">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 bg-[#070b12] font-mono text-[11px] uppercase text-slate-400">
                  <tr>
                    <th className="border-b border-slate-800 px-3 py-2">Baza</th>
                    <th className="border-b border-slate-800 px-3 py-2">Kod</th>
                    <th className="border-b border-slate-800 px-3 py-2">Tytuł</th>
                    <th className="border-b border-slate-800 px-3 py-2">Formuła / Klucz</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {searchResults.map((row) => (
                    <tr key={row.id} className="hover:bg-slate-900/50">
                      <td className="px-3 py-2 font-mono text-[11px] text-cyan-300">
                        {row.sourceName}
                      </td>
                      <td className="px-3 py-2 font-mono text-[11px] text-slate-300">{row.code}</td>
                      <td className="px-3 py-2 text-slate-200">{row.title}</td>
                      <td className="px-3 py-2 font-mono text-[11px] text-slate-400">
                        {row.formulaOrKey}
                      </td>
                    </tr>
                  ))}
                  {searchResults.length === 0 && (
                    <tr>
                      <td colSpan={4} className="px-3 py-4 text-center text-slate-500">
                        Brak dopasowań dla zapytania „{searchQuery}”.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: Software -> Hardware Digital Signal Bridge */}
      {activeTab === 'hardware' && (
        <div className="space-y-4">
          <div className="rounded-xl border border-slate-800/90 bg-[#0b1019] p-4">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
              <div>
                <div className="flex items-center gap-2 text-xs font-mono uppercase text-cyan-400">
                  <Cpu className="h-4 w-4" />
                  <span>Mostek Sygnału Cyfrowego: Software Linux_Shadow_SI_VM → Fizyczny Hardware</span>
                </div>
                <p className="mt-1 text-xs text-slate-400">
                  Każda ramka sterująca wyjściem fizycznym (GPIO/PWM, UART, SPI/I2C, ESP32 MQTT, SDR)
                  jest podpisywana kryptograficznie HMAC-SHA256 z jednorazowym licznikiem nonce i oknem
                  świeżości ±60 s.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => void handleEmitFrame('valid')}
                  disabled={busyAction !== null}
                  className="rounded-lg border border-emerald-600/70 bg-emerald-950/50 px-3 py-1.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-900/60 disabled:opacity-50"
                >
                  Emituj i Zweryfikuj Ramkę
                </button>
                <button
                  type="button"
                  onClick={() => void handleEmitFrame('simulate_replay')}
                  disabled={busyAction !== null}
                  className="rounded-lg border border-amber-600/70 bg-amber-950/50 px-3 py-1.5 text-xs font-semibold text-amber-200 hover:bg-amber-900/60 disabled:opacity-50"
                >
                  Testuj Atak Replay
                </button>
                <button
                  type="button"
                  onClick={() => void handleEmitFrame('simulate_tamper')}
                  disabled={busyAction !== null}
                  className="rounded-lg border border-rose-600/70 bg-rose-950/50 px-3 py-1.5 text-xs font-semibold text-rose-200 hover:bg-rose-900/60 disabled:opacity-50"
                >
                  Testuj Manipulację HMAC
                </button>
              </div>
            </div>

            {/* Bus selector grid */}
            <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-5">
              {BUS_OPTIONS.map((bus) => {
                const selected = selectedBus === bus.id;
                return (
                  <button
                    key={bus.id}
                    type="button"
                    onClick={() => setSelectedBus(bus.id)}
                    className={`rounded-lg border p-2.5 text-left transition-colors ${
                      selected
                        ? 'border-cyan-500 bg-cyan-950/30 text-slate-100'
                        : 'border-slate-800 bg-[#070b12] text-slate-400 hover:border-slate-600'
                    }`}
                  >
                    <div className="font-mono text-xs font-semibold">{bus.label}</div>
                    <div className="mt-0.5 text-[11px] text-slate-400">{bus.spec}</div>
                  </button>
                );
              })}
            </div>

            {bridgeTestResult && (
              <div
                className={`mt-3 flex items-start gap-2 rounded-lg border p-3 text-xs ${
                  bridgeTestResult.mode === 'valid'
                    ? 'border-emerald-800 bg-emerald-950/30 text-emerald-200'
                    : bridgeTestResult.blocked
                      ? 'border-cyan-800 bg-cyan-950/30 text-cyan-200'
                      : 'border-rose-800 bg-rose-950/30 text-rose-200'
                }`}
              >
                {bridgeTestResult.mode === 'valid' || bridgeTestResult.blocked ? (
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
                ) : (
                  <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                )}
                <div>
                  <div className="font-mono font-semibold uppercase">
                    Wynik weryfikacji ({bridgeTestResult.code})
                  </div>
                  <div className="mt-0.5">{bridgeTestResult.reason}</div>
                </div>
              </div>
            )}

            {latestFrame && (
              <div className="mt-4 rounded-lg border border-slate-800 bg-[#070b12] p-3 font-mono text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2 text-[11px]">
                  <span className="text-cyan-300">
                    RAMKA {latestFrame.frameId} · {latestFrame.protocol} · SEQ #{latestFrame.seq}
                  </span>
                  <span className="text-slate-400">BUS: {latestFrame.targetBus}</span>
                </div>
                <div className="mt-2 grid grid-cols-2 gap-2 text-[11px] sm:grid-cols-4">
                  <div>
                    <span className="text-slate-500">Sygnał x/y: </span>
                    <span className="tabular-nums text-slate-200">
                      {latestFrame.payload.signalX} / {latestFrame.payload.complementY}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500">PWM / Rewers: </span>
                    <span className="tabular-nums text-emerald-400">
                      {latestFrame.payload.pwmDutyPct}% / bit={latestFrame.payload.rewersBit}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500">Nośna: </span>
                    <span className="tabular-nums text-slate-200">
                      {latestFrame.payload.carrierFreqHz.toLocaleString('pl-PL')} Hz
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500">Nonce: </span>
                    <span className="text-amber-300">{latestFrame.nonce}</span>
                  </div>
                </div>
                <div className="mt-2 break-all border-t border-slate-800 pt-2 text-[11px] text-slate-400">
                  <span className="text-slate-500">HMAC-SHA256: </span>
                  <span className="text-emerald-300">{latestFrame.hmacSha256}</span>
                </div>
              </div>
            )}
          </div>

          {/* Ready-to-flash Hardware Bridge Code Viewer */}
          <div className="rounded-xl border border-slate-800/90 bg-[#0b1019] p-4">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap items-center gap-2">
                {(
                  [
                    { id: 'esp32', label: 'ESP32 FreeRTOS (C++)' },
                    { id: 'rpi', label: 'Raspberry Pi / Linux (Python)' },
                    { id: 'stm32', label: 'STM32 Bare-Metal (C++20)' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setCodeTarget(item.id)}
                    className={`rounded-lg border px-3 py-1 text-xs font-mono ${
                      codeTarget === item.id
                        ? 'border-cyan-500 bg-cyan-950/40 text-cyan-200'
                        : 'border-slate-800 bg-[#070b12] text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => void handleCopyCode()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1 text-xs text-slate-200 hover:border-slate-500"
              >
                {copiedCode ? (
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                {copiedCode ? 'Skopiowano' : 'Kopiuj kod'}
              </button>
            </div>
            {bridgeSnippet && (
              <div className="mt-3">
                <div className="flex items-center justify-between rounded-t-lg border border-b-0 border-slate-800 bg-[#070b12] px-3 py-1.5 font-mono text-[11px] text-slate-400">
                  <span>{bridgeSnippet.title}</span>
                  <span>{bridgeSnippet.filename}</span>
                </div>
                <pre className="max-h-96 overflow-auto rounded-b-lg border border-slate-800 bg-slate-950 p-3 font-mono text-[11px] leading-relaxed text-slate-200">
                  {bridgeSnippet.code}
                </pre>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: Autonomous Super-Mission */}
      {activeTab === 'mission' && (
        <div className="rounded-xl border border-slate-800/90 bg-[#0b1019] p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="text-xs font-mono uppercase text-cyan-400">
                Autonomiczna Super-Misja · Subagent Linux_Shadow_SI_VM
              </div>
              <p className="mt-1 text-xs text-slate-400">
                Jedno kliknięcie wykonuje pełny cykl: audyt 8 baz, kreatywną syntezę międzybazową,
                ewolucję Abarkusa z synchronizacją Mateusz_1 i ASA/RR, emisję podpisanej ramki
                sprzętowej HMAC-SHA256 oraz autotest obrony przed atakiem replay i modyfikacją
                podpisu.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void handleRunSuperMission()}
              disabled={busyAction !== null}
              className="shrink-0 rounded-lg border border-cyan-500/70 bg-cyan-950/60 px-4 py-2 text-xs font-semibold text-cyan-200 hover:bg-cyan-900/70 disabled:opacity-50"
            >
              {busyAction === 'mission' ? 'Wykonywanie...' : 'Wykonaj Super-Misję'}
            </button>
          </div>

          {missionReport ? (
            <div className="mt-4 space-y-3 border-t border-slate-800 pt-4">
              <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-xs">
                <span className="text-emerald-400">
                  RAPORT {missionReport.id} · OCHRONA {missionReport.overallScorePct}% · ABARKUS GEN #
                  {missionReport.abarkusGeneration} ({missionReport.abarkusFitnessPct}%)
                </span>
                <span className="text-slate-500">{missionReport.ts}</span>
              </div>
              <div className="divide-y divide-slate-800 rounded-lg border border-slate-800 bg-[#070b12]">
                {missionReport.steps.map((step) => (
                  <div
                    key={step.phase}
                    className="flex flex-col gap-1 p-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div>
                      <div className="text-xs font-semibold text-slate-100">{step.phase}</div>
                      <div className="mt-0.5 font-mono text-[11px] text-slate-400">
                        {step.detail}
                      </div>
                    </div>
                    <span className="shrink-0 font-mono text-[11px] uppercase text-emerald-400">
                      {step.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="mt-4 rounded-lg border border-slate-800 bg-[#070b12] p-4 text-xs text-slate-400">
              Brak zapisanego raportu w bieżącej sesji. Kliknij „Wykonaj Super-Misję”, aby uruchomić
              pełny cykl Subagenta Linux_Shadow_SI_VM.
            </div>
          )}
        </div>
      )}
    </div>
  );
};
