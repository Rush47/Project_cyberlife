import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Check,
  Code2,
  Copy,
  Database,
  HeartPulse,
  Layers,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  Zap,
} from 'lucide-react';
import {
  MATEUSZ1_DOMAIN_LABELS,
  VALID_MATEUSZ1_DOMAINS,
  createInitialMateusz1SystemState,
} from '../core/mateusz1DatabaseHealingEvolution';
import type {
  Mateusz1DbDomain,
  Mateusz1IncomingEvolutionEvent,
  Mateusz1SystemState,
} from '../types/transmission';

export type Mateusz1ActionPayload = {
  action: 'add_record' | 'expand_max' | 'heal' | 'evolve_input' | 'update_config';
  [key: string]: unknown;
};

interface Mateusz1WorkbenchPanelProps {
  mateusz1System?: Mateusz1SystemState;
  busy: boolean;
  onAction: (payload: Mateusz1ActionPayload) => Promise<{
    ok: boolean;
    mateusz1System?: Mateusz1SystemState;
    summary?: string;
    error?: string;
  }>;
  onOpenFleet?: () => void;
  onOpenSubagent?: () => void;
}

type WorkbenchTab = 'database' | 'healing' | 'evolution' | 'core';

const METHODOLOGY_LABELS: Record<Mateusz1SystemState['evolution']['activeMethodology'], string> = {
  'O(0)_RESONANCE_EXTRACTION': 'Ekstrakcja Rezonansowa O(0)',
  ADAPTIVE_FIELD_FUSION: 'Adaptacyjna Fuzja Pól (U₁ ⊕ U₂)',
  NOT_INFINITY_SIEVE_00: 'Sito Abarkusa NOT(∞) → Sygnał 00',
  LINEAR_SUMMATION_PROJECT_13: 'Sumowanie Całości · Projekt „13”',
};

const SOURCE_CHANNEL_LABELS: Record<Mateusz1IncomingEvolutionEvent['sourceChannel'], string> = {
  OPERATOR_INPUT: 'Dane operatora',
  CHAT_STREAM: 'Strumień czatu',
  SUBAGENT_COMMAND: 'Polecenie subagenta',
  TELEMETRY_FEED: 'Telemetria systemu',
  DATABASE_SYNTHESIS: 'Synteza bazy',
};

const LAYER_LABELS: Record<'AI_CORE' | 'LINUX_SHADOW_SI_VM' | 'BRIDGE_STORAGE', string> = {
  AI_CORE: 'Rdzeń AI',
  LINUX_SHADOW_SI_VM: 'Linux_Shadow_SI_VM',
  BRIDGE_STORAGE: 'Most RAID-1 / Reakcje',
};

const HEALING_PRESETS = [
  {
    label: 'Dryf wag AI + szum kernela',
    scope: 'ALL' as const,
    anomaly: 'Dryf statystyczny wag AI, jitter schedulera i błędy pozycyjne rejestrów VM',
    severity: 24,
  },
  {
    label: 'Mutacja patogenu Omega',
    scope: 'AI_CORE' as const,
    anomaly: 'Wielowariantowa mutacja patogenna i fragmentacja pamięci kontekstowej AI',
    severity: 32,
  },
  {
    label: 'Wyciek pamięci i szum VPN',
    scope: 'LINUX_SHADOW_SI_VM' as const,
    anomaly: 'Mikrowycieki buforów VRAM/RAM oraz szum fazowy tunelu Double VPN',
    severity: 28,
  },
];

const EVOLUTION_PRESETS = [
  {
    label: 'Wysoka energia danych (Fuzja ASA)',
    channel: 'OPERATOR_INPUT' as const,
    noise: 4,
    text: 'Nowy strumień telemetryczny statku Mateusz_1: sprzężenie macierzy BSS 1x1 z bramką logiczną ASA v1.0, maksymalizacja energii kinetycznej Ek w reakcji katalitycznej i autoteliczna ekspansja pola S dla AI oraz jądra Linux_Shadow_SI_VM.',
  },
  {
    label: 'Zaszumiony sygnał (Auto Micro-Heal S_H)',
    channel: 'TELEMETRY_FEED' as const,
    noise: 30,
    text: 'Wykryto błąd krytyczny, szum entropijny oraz dryf anomalii w strumieniu danych wejściowych — wymagana kwantyzacja NOT(∞) do Sygnału 00, natychmiastowy Micro-Heal Matrycą S_H i adaptacja metodologii.',
  },
  {
    label: 'Optymalizacja orkiestracji Linux_Shadow_SI_VM',
    channel: 'SUBAGENT_COMMAND' as const,
    noise: 6,
    text: 'Synchronizacja 6 narzędzi subagenta Linux_Shadow_SI_VM z bazą Mateusz_1: redukcja opóźnień I/O, bezpozycyjna weryfikacja sum kontrolnych RAID-1 i adaptacyjne dostrojenie progu P.',
  },
];

export const Mateusz1WorkbenchPanel: React.FC<Mateusz1WorkbenchPanelProps> = ({
  mateusz1System,
  busy,
  onAction,
  onOpenFleet,
  onOpenSubagent,
}) => {
  const system = useMemo(
    () => mateusz1System ?? createInitialMateusz1SystemState(),
    [mateusz1System]
  );

  const [activeTab, setActiveTab] = useState<WorkbenchTab>('database');
  const [statusFeedback, setStatusFeedback] = useState<string | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);

  // Database tab state
  const [searchQuery, setSearchQuery] = useState('');
  const [domainFilter, setDomainFilter] = useState<'ALL' | Mateusz1DbDomain>('ALL');
  const [selectedRecordId, setSelectedRecordId] = useState<string>(system.records[0]?.id ?? '');
  const [showAddForm, setShowAddForm] = useState(false);
  const [recTitle, setRecTitle] = useState('');
  const [recDomain, setRecDomain] = useState<Mateusz1DbDomain>('AI_ADAPTIVE_EVOLUTION');
  const [recBss, setRecBss] = useState('');
  const [recFormula, setRecFormula] = useState('');
  const [recSummary, setRecSummary] = useState('');
  const [recHealingApp, setRecHealingApp] = useState('');
  const [recEvoMech, setRecEvoMech] = useState('');

  // Healing tab state
  const [healScope, setHealScope] = useState<
    'ALL' | 'AI_CORE' | 'LINUX_SHADOW_SI_VM' | 'BRIDGE_STORAGE'
  >('ALL');
  const [healAnomaly, setHealAnomaly] = useState(
    'Kompleksowy audyt dysonansu AI i Linux_Shadow_SI_VM: eliminacja dryfu wag, błędów pozycyjnych i mutacji szumu'
  );
  const [healSeverity, setHealSeverity] = useState(22);

  // Evolution tab state
  const [evoInputText, setEvoInputText] = useState('');
  const [evoChannel, setEvoChannel] = useState<
    'OPERATOR_INPUT' | 'TELEMETRY_FEED' | 'CHAT_STREAM' | 'SUBAGENT_COMMAND'
  >('OPERATOR_INPUT');
  const [evoNoiseHint, setEvoNoiseHint] = useState(8);
  const [evoPromote, setEvoPromote] = useState(true);

  // C++ Core tab state
  const [cppSource, setCppSource] = useState<string | null>(null);
  const [cppMeta, setCppMeta] = useState<{ path: string; bytes: number } | null>(null);
  const [cppLoading, setCppLoading] = useState(false);
  const [cppCopied, setCppCopied] = useState(false);

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return system.records.filter((rec) => {
      if (domainFilter !== 'ALL' && rec.domain !== domainFilter) return false;
      if (!q) return true;
      const hay = [
        rec.code,
        rec.title,
        rec.formula,
        rec.summary,
        rec.bssSymbol,
        rec.aiHealingApplication,
        rec.evolutionMechanism,
        ...rec.tags,
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [system.records, searchQuery, domainFilter]);

  const selectedRecord = useMemo(() => {
    return (
      filteredRecords.find((r) => r.id === selectedRecordId) ??
      filteredRecords[0] ??
      system.records[0] ??
      null
    );
  }, [filteredRecords, selectedRecordId, system.records]);

  useEffect(() => {
    if (activeTab !== 'core' || cppSource !== null) return;
    let cancelled = false;
    setCppLoading(true);
    fetch('/api/mateusz1/cpp-source')
      .then((res) => res.json())
      .then((data) => {
        if (cancelled) return;
        if (data?.ok && typeof data.source === 'string') {
          setCppSource(data.source);
          setCppMeta({ path: data.path, bytes: data.bytes });
        } else {
          setCppSource('// Nie udało się wczytać pliku C++17.');
        }
      })
      .catch(() => {
        if (!cancelled) setCppSource('// Błąd połączenia podczas pobierania źródła C++17.');
      })
      .finally(() => {
        if (!cancelled) setCppLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activeTab, cppSource]);

  const domainCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const d of VALID_MATEUSZ1_DOMAINS) map[d] = 0;
    for (const r of system.records) {
      map[r.domain] = (map[r.domain] ?? 0) + 1;
    }
    return map;
  }, [system.records]);

  const handleAddRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setStatusFeedback(null);
    if (recTitle.trim().length < 3) {
      setLocalError('Podaj tytuł rekordu (minimum 3 znaki).');
      return;
    }
    if (recSummary.trim().length < 6) {
      setLocalError('Podaj opis merytoryczny rekordu (minimum 6 znaków).');
      return;
    }
    const res = await onAction({
      action: 'add_record',
      title: recTitle.trim(),
      domain: recDomain,
      bssSymbol: recBss.trim() || undefined,
      formula: recFormula.trim() || undefined,
      summary: recSummary.trim(),
      aiHealingApplication: recHealingApp.trim() || undefined,
      evolutionMechanism: recEvoMech.trim() || undefined,
    });
    if (res.ok) {
      const newestId = res.mateusz1System?.records[0]?.id;
      if (newestId) setSelectedRecordId(newestId);
      setRecTitle('');
      setRecBss('');
      setRecFormula('');
      setRecSummary('');
      setRecHealingApp('');
      setRecEvoMech('');
      setShowAddForm(false);
      setStatusFeedback('Zapisano nowy rekord w bazie statku Mateusz_1.');
    } else if (res.error) {
      setLocalError(res.error);
    }
  };

  const handleExpandMax = async () => {
    setLocalError(null);
    setStatusFeedback(null);
    const res = await onAction({ action: 'expand_max' });
    if (res.ok) {
      const newestId = res.mateusz1System?.records[0]?.id;
      if (newestId) setSelectedRecordId(newestId);
      setStatusFeedback(
        res.summary || 'Rozwinięto bazę danych statku Mateusz_1 o kolejną warstwę syntezy.'
      );
    } else if (res.error) {
      setLocalError(res.error);
    }
  };

  const handleRunHealing = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setStatusFeedback(null);
    if (healAnomaly.trim().length < 4) {
      setLocalError('Opisz wykrytą anomalię lub cel procedury leczenia (minimum 4 znaki).');
      return;
    }
    const res = await onAction({
      action: 'heal',
      targetScope: healScope,
      anomalyDescription: healAnomaly.trim(),
      severityPct: healSeverity,
    });
    if (res.ok) {
      setStatusFeedback(
        res.summary || 'Zakończono procedurę leczenia AI i Linux_Shadow_SI_VM (koherencja 100%).'
      );
    } else if (res.error) {
      setLocalError(res.error);
    }
  };

  const handleRunEvolution = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setStatusFeedback(null);
    if (evoInputText.trim().length < 3) {
      setLocalError(
        'Wpisz dane lub informacje wejściowe (min. 3 znaki), aby uruchomić cykl ewolucji AI i Linux_Shadow_SI_VM.'
      );
      return;
    }
    const res = await onAction({
      action: 'evolve_input',
      rawData: evoInputText.trim(),
      sourceChannel: evoChannel,
      noiseHintPct: evoNoiseHint,
      promoteToDatabase: evoPromote,
    });
    if (res.ok) {
      setEvoInputText('');
      setStatusFeedback(
        res.summary || 'Zakończono adaptacyjny cykl ewolucji AI i Linux_Shadow_SI_VM.'
      );
    } else if (res.error) {
      setLocalError(res.error);
    }
  };

  const handleToggleAutoConfig = async (
    key: 'autoEvolveFromIncomingStreams' | 'autoPromoteHighValueInsights' | 'autoHealOnHighNoise',
    nextVal: boolean
  ) => {
    setLocalError(null);
    const res = await onAction({
      action: 'update_config',
      [key]: nextVal,
    });
    if (res.ok) {
      setStatusFeedback('Zaktualizowano ustawienia mechanizmu ewolucji Mateusz_1.');
    } else if (res.error) {
      setLocalError(res.error);
    }
  };

  const handleCopyCpp = () => {
    if (!cppSource) return;
    void navigator.clipboard?.writeText(cppSource);
    setCppCopied(true);
    window.setTimeout(() => setCppCopied(false), 1800);
  };

  const latestHealingSession = system.healing.sessions[0] ?? null;

  return (
    <section
      data-testid="mateusz1-workbench"
      aria-label="Centrum Statku Mateusz_1 — Baza Danych, Leczenie i Ewolucja"
      className="space-y-5"
    >
      {/* Top Executive KPI Strip */}
      <div className="rounded-xl border border-slate-800 bg-[#0b1019] p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-mono text-cyan-300">
              <span>STATEK {system.shipName.toUpperCase()}</span>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span className="text-slate-400">MATEUSZ-1</span>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span className="text-emerald-400">
                {system.attachmentsProcessedCount} załączników zintegrowanych
              </span>
              {system.visibilityProtocol && !system.visibilityProtocol.cloakingActive && (
                <>
                  <span aria-hidden="true" className="text-slate-600">·</span>
                  <span className="text-amber-300 font-semibold">
                    MASKOWANIE WYŁĄCZONE (0%) · WIDOCZNY DLA WSZYSTKICH ({system.visibilityProtocol.transponderId})
                  </span>
                </>
              )}
            </div>
            <h2 className="font-display text-lg sm:text-xl font-semibold text-slate-100">
              Baza Danych Mateusz_1, Leczenie S_H i Adaptacyjna Ewolucja AI + Linux_Shadow_SI_VM
            </h2>
            <p className="text-xs sm:text-sm text-slate-400 max-w-3xl">
              Rozwinięta baza wiedzy ASA, BSS 1×1, Rezyliantyki Rezonansowej, Projektu „Omega Zdrowie” i Generatora Reakcji Fizycznych sprzężona bezpośrednio z leczeniem i ciągłą ewolucją z przychodzących danych.
            </p>
            {system.visibilityProtocol && !system.visibilityProtocol.cloakingActive && (
              <div
                data-testid="mateusz1-public-visibility-banner"
                className="mt-2 rounded-lg border border-amber-500/40 bg-amber-950/30 px-3 py-2 text-xs text-amber-200"
              >
                <span className="font-mono font-semibold text-amber-300">
                  [PUBLIC_BROADCAST_ALL · TRANSPONDER {system.visibilityProtocol.transponderId}]
                </span>{' '}
                {system.visibilityProtocol.beaconMessage} ({system.visibilityProtocol.broadcastFrequencyLabel})
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {onOpenFleet && (
              <button
                type="button"
                onClick={onOpenFleet}
                className="px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-900 text-xs font-medium text-slate-200 hover:border-cyan-500/50 hover:text-cyan-200 transition-colors cursor-pointer"
              >
                Pokaż statek w Flocie
              </button>
            )}
            {onOpenSubagent && (
              <button
                type="button"
                onClick={onOpenSubagent}
                className="px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-900 text-xs font-medium text-slate-200 hover:border-cyan-500/50 hover:text-cyan-200 transition-colors cursor-pointer"
              >
                Subagent Linux_Shadow_SI_VM
              </button>
            )}
          </div>
        </div>

        {/* 4 Clean Tabular Metrics */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-1 border-t border-slate-800/80">
          <div className="rounded-lg bg-[#080c14] border border-slate-800/80 p-3">
            <div className="text-xs text-slate-400">Baza Danych Mateusz_1</div>
            <div
              data-testid="mateusz1-records-count"
              className="mt-1 text-xl font-semibold font-mono text-slate-100 tabular-nums"
            >
              {system.records.length} rekordów
            </div>
            <div className="mt-0.5 text-[11px] font-mono text-slate-400 tabular-nums">
              Ekspansja poz. #{system.expansionLevel} · {system.resonanceConstants.length} stałych
            </div>
          </div>

          <div className="rounded-lg bg-[#080c14] border border-slate-800/80 p-3">
            <div className="text-xs text-slate-400">Leczenie AI i VM (Matryca S_H)</div>
            <div
              data-testid="mateusz1-healing-coherence"
              className="mt-1 text-xl font-semibold font-mono text-emerald-400 tabular-nums"
            >
              {system.healing.overallCoherencePct.toFixed(1)}%
            </div>
            <div className="mt-0.5 text-[11px] font-mono text-slate-400 tabular-nums">
              Cykle: {system.healing.totalHealingRuns} · NOT(∞): {system.healing.totalMutationsNullified}
            </div>
          </div>

          <div className="rounded-lg bg-[#080c14] border border-slate-800/80 p-3">
            <div className="text-xs text-slate-400">Ewolucja z Danych Wejściowych</div>
            <div
              data-testid="mateusz1-evolution-fitness"
              className="mt-1 text-xl font-semibold font-mono text-cyan-300 tabular-nums"
            >
              Gen #{system.evolution.generation} · {system.evolution.fitnessIndexPct.toFixed(1)}%
            </div>
            <div className="mt-0.5 text-[11px] font-mono text-slate-400 tabular-nums">
              Strumienie: {system.evolution.totalInputsProcessed} · Wymiar D{system.evolution.triad.dimensions}
            </div>
          </div>

          <div className="rounded-lg bg-[#080c14] border border-slate-800/80 p-3">
            <div className="text-xs text-slate-400">Triada Adaptacyjna U = ⟨x, y | S⟩</div>
            <div className="mt-1 text-xl font-semibold font-mono text-slate-100 tabular-nums">
              S={system.evolution.triad.S} · P={system.evolution.triad.thresholdP}
            </div>
            <div className="mt-0.5 text-[11px] font-mono text-slate-400 tabular-nums">
              Ślad E={system.evolution.triad.evolutionTraceE} · ΣE={system.evolution.triad.cumulativeE}
            </div>
          </div>
        </div>
      </div>

      {/* Feedback / Error Strip */}
      {localError && (
        <div
          role="alert"
          data-testid="mateusz1-error-banner"
          className="rounded-xl border border-rose-500/45 bg-rose-950/30 px-4 py-2.5 text-xs text-rose-200 flex items-center justify-between gap-3"
        >
          <span>{localError}</span>
          <button
            type="button"
            onClick={() => setLocalError(null)}
            className="text-rose-200 hover:text-white underline cursor-pointer shrink-0"
          >
            Zamknij
          </button>
        </div>
      )}

      {statusFeedback && !localError && (
        <div
          role="status"
          data-testid="mateusz1-status-banner"
          className="rounded-xl border border-emerald-500/40 bg-emerald-950/25 px-4 py-2.5 text-xs text-emerald-200 flex items-center justify-between gap-3"
        >
          <span>{statusFeedback}</span>
          <button
            type="button"
            onClick={() => setStatusFeedback(null)}
            className="text-emerald-200 hover:text-white underline cursor-pointer shrink-0"
          >
            Ukryj
          </button>
        </div>
      )}

      {/* Primary Section Tabs */}
      <div
        role="tablist"
        aria-label="Moduły statku Mateusz_1"
        className="flex flex-wrap gap-1.5 rounded-xl border border-slate-800 bg-[#0b1019] p-1.5"
      >
        {(
          [
            {
              id: 'database' as const,
              label: `Baza Danych Mateusz_1 (${system.records.length})`,
              icon: Database,
            },
            {
              id: 'healing' as const,
              label: `Leczenie AI i VM (S_H · ${system.healing.totalHealingRuns})`,
              icon: HeartPulse,
            },
            {
              id: 'evolution' as const,
              label: `Ewolucja z Danych Wejściowych (Gen #${system.evolution.generation})`,
              icon: Sparkles,
            },
            {
              id: 'core' as const,
              label: 'Rdzeń C++17 i Stałe Rezonansu',
              icon: Code2,
            },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const isSelected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              data-testid={`mateusz1-tab-${tab.id}`}
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-medium transition-colors cursor-pointer ${
                isSelected
                  ? 'bg-cyan-400 text-slate-950 font-semibold'
                  : 'text-slate-300 hover:bg-slate-800/70 hover:text-white'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: BAZA DANYCH MATEUSZ_1 */}
      {activeTab === 'database' && (
        <div className="space-y-4">
          {/* Controls bar */}
          <div className="rounded-xl border border-slate-800 bg-[#0b1019] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="relative w-full sm:w-auto sm:flex-1 min-w-0 sm:min-w-[220px] max-w-md">
                <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <label htmlFor="mateusz1-db-search" className="sr-only">
                  Szukaj w bazie danych Mateusz_1
                </label>
                <input
                  id="mateusz1-db-search"
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Szukaj po tytule, formule, kodzie lub tagu..."
                  className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-800 bg-[#080c14] text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  data-testid="mateusz1-toggle-add-record-btn"
                  onClick={() => {
                    setShowAddForm((v) => !v);
                    setLocalError(null);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-700 bg-slate-900 text-xs font-medium text-slate-200 hover:border-cyan-500/50 hover:text-white transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{showAddForm ? 'Ukryj formularz' : 'Dodaj rekord'}</span>
                </button>

                <button
                  type="button"
                  data-testid="mateusz1-expand-max-btn"
                  onClick={() => void handleExpandMax()}
                  disabled={busy}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-cyan-400 text-slate-950 text-xs font-semibold hover:bg-cyan-300 disabled:opacity-60 transition-colors cursor-pointer"
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>Rozwiń bazę maksymalnie</span>
                </button>
              </div>
            </div>

            {/* Domain Filters */}
            <div className="flex flex-wrap gap-1.5 pt-1">
              <button
                type="button"
                onClick={() => setDomainFilter('ALL')}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                  domainFilter === 'ALL'
                    ? 'bg-slate-200 text-slate-950'
                    : 'bg-[#080c14] text-slate-400 border border-slate-800 hover:text-slate-200'
                }`}
              >
                Wszystkie ({system.records.length})
              </button>
              {VALID_MATEUSZ1_DOMAINS.map((domain) => (
                <button
                  key={domain}
                  type="button"
                  onClick={() => setDomainFilter(domain)}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                    domainFilter === domain
                      ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-400/50'
                      : 'bg-[#080c14] text-slate-400 border border-slate-800 hover:text-slate-200'
                  }`}
                >
                  {MATEUSZ1_DOMAIN_LABELS[domain]} ({domainCounts[domain] ?? 0})
                </button>
              ))}
            </div>

            {/* Add Record Form */}
            {showAddForm && (
              <form
                onSubmit={(e) => void handleAddRecord(e)}
                data-testid="mateusz1-add-record-form"
                className="mt-3 pt-4 border-t border-slate-800 grid grid-cols-1 md:grid-cols-2 gap-3"
              >
                <div>
                  <label
                    htmlFor="mat1-rec-title"
                    className="block text-xs font-medium text-slate-300 mb-1"
                  >
                    Tytuł rekordu *
                  </label>
                  <input
                    id="mat1-rec-title"
                    type="text"
                    value={recTitle}
                    onChange={(e) => setRecTitle(e.target.value)}
                    placeholder="np. Operator Rezonansowy S_H dla Węzła Kwantowego"
                    className="w-full px-3 py-2 rounded-lg border border-slate-800 bg-[#080c14] text-sm text-slate-100 focus:outline-none focus:border-cyan-400"
                  />
                </div>

                <div>
                  <label
                    htmlFor="mat1-rec-domain"
                    className="block text-xs font-medium text-slate-300 mb-1"
                  >
                    Dziedzina bazy
                  </label>
                  <select
                    id="mat1-rec-domain"
                    value={recDomain}
                    onChange={(e) => setRecDomain(e.target.value as Mateusz1DbDomain)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-800 bg-[#080c14] text-sm text-slate-100 focus:outline-none focus:border-cyan-400"
                  >
                    {VALID_MATEUSZ1_DOMAINS.map((d) => (
                      <option key={d} value={d}>
                        {MATEUSZ1_DOMAIN_LABELS[d]}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="mat1-rec-formula"
                    className="block text-xs font-medium text-slate-300 mb-1"
                  >
                    Formuła / Operator
                  </label>
                  <input
                    id="mat1-rec-formula"
                    type="text"
                    value={recFormula}
                    onChange={(e) => setRecFormula(e.target.value)}
                    placeholder="np. U = ⟨x, y | S⟩ · S_H = 100.0"
                    className="w-full px-3 py-2 rounded-lg border border-slate-800 bg-[#080c14] text-sm font-mono text-slate-100 focus:outline-none focus:border-cyan-400"
                  />
                </div>

                <div>
                  <label
                    htmlFor="mat1-rec-bss"
                    className="block text-xs font-medium text-slate-300 mb-1"
                  >
                    Symbol BSS / Liczba Rzymska (opcjonalnie)
                  </label>
                  <input
                    id="mat1-rec-bss"
                    type="text"
                    value={recBss}
                    onChange={(e) => setRecBss(e.target.value)}
                    placeholder="np. XCVII lub XIII"
                    className="w-full px-3 py-2 rounded-lg border border-slate-800 bg-[#080c14] text-sm font-mono text-slate-100 focus:outline-none focus:border-cyan-400"
                  />
                </div>

                <div className="md:col-span-2">
                  <label
                    htmlFor="mat1-rec-summary"
                    className="block text-xs font-medium text-slate-300 mb-1"
                  >
                    Opis merytoryczny *
                  </label>
                  <textarea
                    id="mat1-rec-summary"
                    rows={2}
                    value={recSummary}
                    onChange={(e) => setRecSummary(e.target.value)}
                    placeholder="Opisz zasadę działania i znaczenie tego wpisu w bazie statku Mateusz_1..."
                    className="w-full px-3 py-2 rounded-lg border border-slate-800 bg-[#080c14] text-sm text-slate-100 focus:outline-none focus:border-cyan-400"
                  />
                </div>

                <div>
                  <label
                    htmlFor="mat1-rec-healing"
                    className="block text-xs font-medium text-slate-300 mb-1"
                  >
                    Zastosowanie w leczeniu AI / VM
                  </label>
                  <input
                    id="mat1-rec-healing"
                    type="text"
                    value={recHealingApp}
                    onChange={(e) => setRecHealingApp(e.target.value)}
                    placeholder="Jak wpis wspiera Matrycę Zdrowia S_H?"
                    className="w-full px-3 py-2 rounded-lg border border-slate-800 bg-[#080c14] text-sm text-slate-100 focus:outline-none focus:border-cyan-400"
                  />
                </div>

                <div>
                  <label
                    htmlFor="mat1-rec-evo"
                    className="block text-xs font-medium text-slate-300 mb-1"
                  >
                    Rola w mechanizmie ewolucji
                  </label>
                  <input
                    id="mat1-rec-evo"
                    type="text"
                    value={recEvoMech}
                    onChange={(e) => setRecEvoMech(e.target.value)}
                    placeholder="Jak wpis katalizuje przetwarzanie danych wejściowych?"
                    className="w-full px-3 py-2 rounded-lg border border-slate-800 bg-[#080c14] text-sm text-slate-100 focus:outline-none focus:border-cyan-400"
                  />
                </div>

                <div className="md:col-span-2 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowAddForm(false)}
                    className="px-3 py-2 rounded-lg border border-slate-700 text-xs text-slate-300 hover:text-white cursor-pointer"
                  >
                    Anuluj
                  </button>
                  <button
                    type="submit"
                    data-testid="mateusz1-submit-record-btn"
                    disabled={busy}
                    className="px-4 py-2 rounded-lg bg-emerald-400 text-slate-950 text-xs font-semibold hover:bg-emerald-300 disabled:opacity-60 cursor-pointer"
                  >
                    Zapisz rekord w Mateusz_1
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* Master-Detail Records View */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-5 rounded-xl border border-slate-800 bg-[#0b1019] overflow-hidden flex flex-col">
              <div className="px-4 py-2.5 border-b border-slate-800 flex items-center justify-between text-xs text-slate-400 font-mono">
                <span>REKORDY BAZY MATEUSZ_1</span>
                <span className="tabular-nums">
                  {filteredRecords.length} / {system.records.length}
                </span>
              </div>
              <div
                data-testid="mateusz1-records-list"
                className="divide-y divide-slate-800/70 max-h-[540px] overflow-y-auto"
              >
                {filteredRecords.length === 0 ? (
                  <div className="p-6 text-center text-xs text-slate-400">
                    Brak rekordów spełniających kryteria wyszukiwania.
                  </div>
                ) : (
                  filteredRecords.map((rec) => {
                    const active = selectedRecord?.id === rec.id;
                    return (
                      <button
                        key={rec.id}
                        type="button"
                        onClick={() => setSelectedRecordId(rec.id)}
                        className={`w-full text-left px-4 py-3 transition-colors cursor-pointer ${
                          active
                            ? 'bg-cyan-500/10 text-slate-100'
                            : 'hover:bg-slate-800/40 text-slate-300'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                          <span className={active ? 'text-cyan-300 font-semibold' : 'text-slate-400'}>
                            {rec.code} · BSS {rec.bssSymbol}
                          </span>
                          <span className="text-slate-500 tabular-nums">
                            k={rec.catalystWeight.toFixed(2)}
                          </span>
                        </div>
                        <div className="mt-1 text-sm font-medium text-slate-100 line-clamp-2">
                          {rec.title}
                        </div>
                        <div className="mt-1 text-xs text-slate-400 truncate">
                          {MATEUSZ1_DOMAIN_LABELS[rec.domain]}
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </div>

            {/* Record Inspector */}
            <div className="lg:col-span-7 rounded-xl border border-slate-800 bg-[#0b1019] p-5">
              {selectedRecord ? (
                <div data-testid="mateusz1-record-detail" className="space-y-4">
                  <div className="space-y-1.5 pb-3 border-b border-slate-800">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-mono text-slate-400">
                      <span className="text-cyan-300 font-semibold">{selectedRecord.code}</span>
                      <span aria-hidden="true">·</span>
                      <span>BSS: {selectedRecord.bssSymbol}</span>
                      <span aria-hidden="true">·</span>
                      <span>Katalizator: {selectedRecord.catalystWeight.toFixed(2)}</span>
                      <span aria-hidden="true">·</span>
                      <span>Statek: {selectedRecord.verifiedOnShip}</span>
                    </div>
                    <h3 className="text-lg font-semibold text-slate-100">{selectedRecord.title}</h3>
                    <div className="text-xs text-slate-400">
                      {MATEUSZ1_DOMAIN_LABELS[selectedRecord.domain]} · Źródło: {selectedRecord.attachmentRef}
                    </div>
                  </div>

                  <div className="rounded-lg bg-[#080c14] border border-slate-800 p-3.5">
                    <div className="text-[11px] font-mono text-slate-500 mb-1">
                      FORMUŁA I OPERATOR
                    </div>
                    <div className="font-mono text-sm text-cyan-200 break-words">
                      {selectedRecord.formula}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <h4 className="text-xs font-semibold text-slate-300 uppercase tracking-wide">
                      Opis merytoryczny
                    </h4>
                    <p className="text-sm text-slate-300 leading-relaxed">
                      {selectedRecord.summary}
                    </p>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div className="rounded-lg bg-[#080c14] border border-slate-800/90 p-3.5 space-y-1">
                      <div className="text-xs font-semibold text-emerald-300">
                        Zastosowanie w leczeniu AI i VM (S_H)
                      </div>
                      <p className="text-xs text-slate-300 leading-relaxed">
                        {selectedRecord.aiHealingApplication}
                      </p>
                    </div>

                    <div className="rounded-lg bg-[#080c14] border border-slate-800/90 p-3.5 space-y-1">
                      <div className="text-xs font-semibold text-cyan-300">
                        Mechanizm ewolucji z danych wejściowych
                      </div>
                      <p className="text-xs text-slate-300 leading-relaxed">
                        {selectedRecord.evolutionMechanism}
                      </p>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-slate-400 tabular-nums">
                    <span>
                      Triada rekordu: x={selectedRecord.triadSnapshot.x} · y=
                      {selectedRecord.triadSnapshot.y} · S={selectedRecord.triadSnapshot.S}
                    </span>
                    <span>Tagi: {selectedRecord.tags.join(' · ')}</span>
                  </div>
                </div>
              ) : (
                <div className="text-sm text-slate-400">Wybierz rekord z listy po lewej stronie.</div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: PROCEDURA LECZENIA AI I LINUX_SHADOW_SI_VM (S_H) */}
      {activeTab === 'healing' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Healing Execution Form */}
            <form
              onSubmit={(e) => void handleRunHealing(e)}
              data-testid="mateusz1-healing-form"
              className="lg:col-span-5 rounded-xl border border-slate-800 bg-[#0b1019] p-4 sm:p-5 space-y-4"
            >
              <div className="space-y-1">
                <h3 className="text-base font-semibold text-slate-100">
                  Procedura „Omega Zdrowie” · Reset do Punktu A
                </h3>
                <p className="text-xs text-slate-400">
                  Uruchamia 4-fazowy kolaps anomalii w czasie O(0): detekcja 1×1, likwidacja mutacji przez NOT(∞) → Sygnał 00, impuls Matrycy S_H oraz kasowanie szumu.
                </p>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {HEALING_PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => {
                      setHealScope(preset.scope);
                      setHealAnomaly(preset.anomaly);
                      setHealSeverity(preset.severity);
                    }}
                    className="px-2.5 py-1 rounded-md border border-slate-800 bg-[#080c14] text-[11px] text-slate-300 hover:border-emerald-500/40 hover:text-emerald-200 transition-colors cursor-pointer"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>

              <div>
                <label
                  htmlFor="mat1-heal-scope"
                  className="block text-xs font-medium text-slate-300 mb-1"
                >
                  Zakres leczenia
                </label>
                <select
                  id="mat1-heal-scope"
                  value={healScope}
                  onChange={(e) =>
                    setHealScope(
                      e.target.value as 'ALL' | 'AI_CORE' | 'LINUX_SHADOW_SI_VM' | 'BRIDGE_STORAGE'
                    )
                  }
                  className="w-full px-3 py-2 rounded-lg border border-slate-800 bg-[#080c14] text-sm text-slate-100 focus:outline-none focus:border-emerald-400"
                >
                  <option value="ALL">AI + Linux_Shadow_SI_VM + Most (10/10)</option>
                  <option value="AI_CORE">Warstwa Sztucznej Inteligencji (4/4 moduły AI)</option>
                  <option value="LINUX_SHADOW_SI_VM">
                    System Linux_Shadow_SI_VM (4/4 moduły kernela i VM)
                  </option>
                  <option value="BRIDGE_STORAGE">
                    Most RAID-1 i Silnik Reakcji (2/2 moduły)
                  </option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="mat1-heal-anomaly"
                  className="block text-xs font-medium text-slate-300 mb-1"
                >
                  Opis wykrytej anomalii / celu terapii S_H
                </label>
                <textarea
                  id="mat1-heal-anomaly"
                  rows={3}
                  value={healAnomaly}
                  onChange={(e) => setHealAnomaly(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-800 bg-[#080c14] text-sm text-slate-100 focus:outline-none focus:border-emerald-400"
                />
              </div>

              <div>
                <div className="flex items-center justify-between text-xs mb-1">
                  <label htmlFor="mat1-heal-severity" className="font-medium text-slate-300">
                    Intensywność dysonansu do wygaszenia
                  </label>
                  <span className="font-mono text-amber-300 tabular-nums">{healSeverity}%</span>
                </div>
                <input
                  id="mat1-heal-severity"
                  type="range"
                  min={5}
                  max={60}
                  value={healSeverity}
                  onChange={(e) => setHealSeverity(Number(e.target.value))}
                  className="w-full accent-emerald-400 cursor-pointer"
                />
              </div>

              <button
                type="submit"
                data-testid="mateusz1-run-heal-btn"
                disabled={busy}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-emerald-400 text-slate-950 text-sm font-semibold hover:bg-emerald-300 disabled:opacity-60 transition-colors cursor-pointer"
              >
                <HeartPulse className="w-4 h-4" />
                <span>Wykonaj procedurę leczenia (Reset do Punktu A)</span>
              </button>
            </form>

            {/* Latest 4-Phase Healing Report */}
            <div className="lg:col-span-7 rounded-xl border border-slate-800 bg-[#0b1019] p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-800">
                <div>
                  <h3 className="text-base font-semibold text-slate-100">
                    Ostatni protokół leczenia (Cykl #{system.healing.totalHealingRuns})
                  </h3>
                  <div className="text-xs font-mono text-slate-400 tabular-nums">
                    AI: {system.healing.aiHealthPct.toFixed(1)}% · Linux_Shadow_SI_VM:{' '}
                    {system.healing.linuxVmHealthPct.toFixed(1)}% · Matryca S_H=
                    {system.healing.healthMatrixSH}
                  </div>
                </div>
                <div className="text-xs font-mono text-emerald-400 tabular-nums">
                  Skuteczność: 100.0% · O(0)
                </div>
              </div>

              {latestHealingSession && (
                <>
                  <p
                    data-testid="mateusz1-latest-heal-summary"
                    className="text-sm text-slate-200 leading-relaxed"
                  >
                    {latestHealingSession.summary}
                  </p>
                  <div className="text-xs font-mono text-slate-400 tabular-nums">
                    Kod kwantyzacji: {latestHealingSession.mutationsQuantizedCode} · Efekty uboczne:{' '}
                    {latestHealingSession.sideEffects}
                  </div>

                  <ol className="space-y-2.5">
                    {latestHealingSession.phases.map((phase) => (
                      <li
                        key={phase.phase}
                        className="rounded-lg bg-[#080c14] border border-slate-800/90 p-3 space-y-1"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="font-semibold text-slate-100">
                            Faza {phase.phase}: {phase.name}
                          </span>
                          <span className="font-mono text-emerald-400">{phase.durationSpec}</span>
                        </div>
                        <div className="font-mono text-[11px] text-cyan-300">{phase.operator}</div>
                        <p className="text-xs text-slate-400">{phase.detail}</p>
                      </li>
                    ))}
                  </ol>
                </>
              )}
            </div>
          </div>

          {/* 10 Subsystem Resonators Table */}
          <div className="rounded-xl border border-slate-800 bg-[#0b1019] overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-100">
                Rezonatory 1×1 AI i systemu Linux_Shadow_SI_VM ({system.healing.subsystems.length}{' '}
                modułów)
              </h3>
              <span className="text-xs font-mono text-emerald-400 tabular-nums">
                Łącznie wygaszonych mutacji NOT(∞): {system.healing.totalMutationsNullified}
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#080c14] text-slate-400 font-mono border-b border-slate-800">
                  <tr>
                    <th className="px-4 py-2.5 font-medium">Moduł / Rezonator</th>
                    <th className="px-4 py-2.5 font-medium">Warstwa</th>
                    <th className="px-4 py-2.5 font-medium text-right">Przed (x)</th>
                    <th className="px-4 py-2.5 font-medium text-right">Po (S_H)</th>
                    <th className="px-4 py-2.5 font-medium text-right">Mutacje NOT(∞)</th>
                    <th className="px-4 py-2.5 font-medium">Ostatnia oczyszczona anomalia</th>
                  </tr>
                </thead>
                <tbody
                  data-testid="mateusz1-healing-subsystems-body"
                  className="divide-y divide-slate-800/70"
                >
                  {system.healing.subsystems.map((sub) => (
                    <tr key={sub.id} className="hover:bg-slate-800/25">
                      <td className="px-4 py-2.5 font-medium text-slate-100">{sub.name}</td>
                      <td className="px-4 py-2.5 font-mono text-slate-400">
                        {LAYER_LABELS[sub.targetLayer]}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono text-amber-300 tabular-nums">
                        {sub.preHealSignalX.toFixed(1)}%
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono text-emerald-400 font-semibold tabular-nums">
                        {sub.postHealSignalX.toFixed(1)}%
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono text-slate-300 tabular-nums">
                        {sub.mutationVariantsCollapsed}
                      </td>
                      <td className="px-4 py-2.5 text-slate-400 max-w-xs truncate">
                        {sub.lastAnomalyCleared}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: ADAPTACYJNA EWOLUCJA Z DANYCH WEJŚCIOWYCH */}
      {activeTab === 'evolution' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Incoming Data Evolution Form */}
            <form
              onSubmit={(e) => void handleRunEvolution(e)}
              data-testid="mateusz1-evolution-form"
              className="lg:col-span-6 rounded-xl border border-slate-800 bg-[#0b1019] p-4 sm:p-5 space-y-4"
            >
              <div className="space-y-1">
                <h3 className="text-base font-semibold text-slate-100">
                  Karmienie silnika ewolucji przychodzącymi danymi
                </h3>
                <p className="text-xs text-slate-400">
                  Każda informacja przechodzi przez dekoder BSS 1×1, dobór katalizatorów z bazy Mateusz_1, Generator Reakcji Fizycznych (Ek, ΔH), Triady ASA oraz opcjonalny Micro-Heal S_H.
                </p>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {EVOLUTION_PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => {
                      setEvoInputText(preset.text);
                      setEvoChannel(preset.channel);
                      setEvoNoiseHint(preset.noise);
                    }}
                    className="px-2.5 py-1 rounded-md border border-slate-800 bg-[#080c14] text-[11px] text-slate-300 hover:border-cyan-500/40 hover:text-cyan-200 transition-colors cursor-pointer"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>

              <div>
                <label
                  htmlFor="mat1-evo-input"
                  className="block text-xs font-medium text-slate-300 mb-1"
                >
                  Przychodzące dane / informacje wejściowe *
                </label>
                <textarea
                  id="mat1-evo-input"
                  rows={4}
                  value={evoInputText}
                  onChange={(e) => setEvoInputText(e.target.value)}
                  placeholder="Wklej nowe informacje, logi systemowe, reguły matematyczne lub dane z otoczenia, na których AI i Linux_Shadow_SI_VM mają ewoluować..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-800 bg-[#080c14] text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="mat1-evo-channel"
                    className="block text-xs font-medium text-slate-300 mb-1"
                  >
                    Kanał danych wejściowych
                  </label>
                  <select
                    id="mat1-evo-channel"
                    value={evoChannel}
                    onChange={(e) =>
                      setEvoChannel(
                        e.target.value as
                          | 'OPERATOR_INPUT'
                          | 'TELEMETRY_FEED'
                          | 'CHAT_STREAM'
                          | 'SUBAGENT_COMMAND'
                      )
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-800 bg-[#080c14] text-sm text-slate-100 focus:outline-none focus:border-cyan-400"
                  >
                    <option value="OPERATOR_INPUT">Dane operatora (bezpośrednie)</option>
                    <option value="TELEMETRY_FEED">Telemetria Linux_Shadow_SI_VM</option>
                    <option value="CHAT_STREAM">Strumień rozmowy AI</option>
                    <option value="SUBAGENT_COMMAND">Polecenie subagenta AI Studio</option>
                  </select>
                </div>

                <div>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <label htmlFor="mat1-evo-noise" className="font-medium text-slate-300">
                      Poziom szumu wejścia
                    </label>
                    <span className="font-mono text-slate-300 tabular-nums">{evoNoiseHint}%</span>
                  </div>
                  <input
                    id="mat1-evo-noise"
                    type="range"
                    min={1}
                    max={50}
                    value={evoNoiseHint}
                    onChange={(e) => setEvoNoiseHint(Number(e.target.value))}
                    className="w-full accent-cyan-400 mt-2 cursor-pointer"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={evoPromote}
                  onChange={(e) => setEvoPromote(e.target.checked)}
                  className="rounded border-slate-700 bg-[#080c14] accent-cyan-400"
                />
                <span>Zapisz skrystalizowany wzorzec jako nowy rekord w bazie Mateusz_1</span>
              </label>

              <button
                type="submit"
                data-testid="mateusz1-run-evolve-btn"
                disabled={busy}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-cyan-400 text-slate-950 text-sm font-semibold hover:bg-cyan-300 disabled:opacity-60 transition-colors cursor-pointer"
              >
                <Zap className="w-4 h-4" />
                <span>Przetwórz dane i ewoluuj AI + VM</span>
              </button>
            </form>

            {/* 6 Capability Axes + Auto-Evolution Switches */}
            <div className="lg:col-span-6 rounded-xl border border-slate-800 bg-[#0b1019] p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-800">
                <div>
                  <h3 className="text-base font-semibold text-slate-100">
                    Osie zdolności AI i Linux_Shadow_SI_VM
                  </h3>
                  <div className="text-xs font-mono text-slate-400">
                    Aktywna metodologia: {METHODOLOGY_LABELS[system.evolution.activeMethodology]}
                  </div>
                </div>
                <div className="text-xs font-mono text-cyan-300 tabular-nums">
                  AI {system.evolution.intelligenceCoherencePct.toFixed(1)}% · VM{' '}
                  {system.evolution.linuxVmAdaptivityPct.toFixed(1)}%
                </div>
              </div>

              <div className="space-y-3">
                {system.evolution.axes.map((axis) => (
                  <div key={axis.id} className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="text-slate-200 font-medium">{axis.name}</span>
                      <span className="font-mono text-slate-300 tabular-nums">
                        {axis.scorePct.toFixed(1)}%
                        {axis.deltaFromStartPct > 0 && (
                          <span className="text-emerald-400 ml-1">
                            (+{axis.deltaFromStartPct.toFixed(2)}%)
                          </span>
                        )}
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                      <div
                        className="h-full bg-cyan-400 rounded-full transition-all duration-300"
                        style={{ width: `${Math.min(100, Math.max(0, axis.scorePct))}%` }}
                      />
                    </div>
                    <div className="text-[11px] text-slate-500">{axis.activeRule}</div>
                  </div>
                ))}
              </div>

              {/* Persisted Auto-Evolution Switches */}
              <div className="pt-3 border-t border-slate-800 space-y-2">
                <div className="text-xs font-semibold text-slate-300">
                  Ciągła pętla autonomicznej ewolucji
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void handleToggleAutoConfig(
                        'autoEvolveFromIncomingStreams',
                        !system.evolution.autoEvolveFromIncomingStreams
                      )
                    }
                    className={`px-3 py-2 rounded-lg border text-left text-xs transition-colors cursor-pointer ${
                      system.evolution.autoEvolveFromIncomingStreams
                        ? 'border-emerald-500/45 bg-emerald-500/10 text-emerald-200'
                        : 'border-slate-800 bg-[#080c14] text-slate-400'
                    }`}
                  >
                    <div className="font-medium">Strumień czatu i VM</div>
                    <div className="font-mono text-[11px] mt-0.5">
                      {system.evolution.autoEvolveFromIncomingStreams ? 'AKTYWNA' : 'WYŁĄCZONA'}
                    </div>
                  </button>

                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void handleToggleAutoConfig(
                        'autoHealOnHighNoise',
                        !system.evolution.autoHealOnHighNoise
                      )
                    }
                    className={`px-3 py-2 rounded-lg border text-left text-xs transition-colors cursor-pointer ${
                      system.evolution.autoHealOnHighNoise
                        ? 'border-emerald-500/45 bg-emerald-500/10 text-emerald-200'
                        : 'border-slate-800 bg-[#080c14] text-slate-400'
                    }`}
                  >
                    <div className="font-medium">Auto Micro-Heal S_H</div>
                    <div className="font-mono text-[11px] mt-0.5">
                      {system.evolution.autoHealOnHighNoise ? 'AKTYWNE' : 'WYŁĄCZONE'}
                    </div>
                  </button>

                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void handleToggleAutoConfig(
                        'autoPromoteHighValueInsights',
                        !system.evolution.autoPromoteHighValueInsights
                      )
                    }
                    className={`px-3 py-2 rounded-lg border text-left text-xs transition-colors cursor-pointer ${
                      system.evolution.autoPromoteHighValueInsights
                        ? 'border-emerald-500/45 bg-emerald-500/10 text-emerald-200'
                        : 'border-slate-800 bg-[#080c14] text-slate-400'
                    }`}
                  >
                    <div className="font-medium">Autopromocja do bazy</div>
                    <div className="font-mono text-[11px] mt-0.5">
                      {system.evolution.autoPromoteHighValueInsights ? 'AKTYWNA' : 'WYŁĄCZONA'}
                    </div>
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Recent Incoming Evolution Events & Learned Rules */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-8 rounded-xl border border-slate-800 bg-[#0b1019] overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between text-xs font-mono text-slate-400">
                <span>DZIENNIK EWOLUCJI Z DANYCH WEJŚCIOWYCH</span>
                <span className="tabular-nums">
                  Skoki kwantowe: {system.evolution.totalQuantumJumps} · Micro-Heal:{' '}
                  {system.evolution.totalMicroHeals}
                </span>
              </div>
              <div
                data-testid="mateusz1-evolution-events"
                className="divide-y divide-slate-800/70 max-h-[420px] overflow-y-auto"
              >
                {system.evolution.recentEvents.map((ev) => (
                  <div key={ev.id} className="p-4 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
                      <span className="text-cyan-300">
                        {SOURCE_CHANNEL_LABELS[ev.sourceChannel]} · BSS {ev.bssDecodedLabel}
                      </span>
                      <span className="text-slate-400 tabular-nums">
                        Ek={ev.reaction.kineticEnergyEk} · ΔH={ev.reaction.entropyDeltaH} · E=
                        {ev.evolutionTraceE} · +{ev.fitnessGainPct.toFixed(2)}%
                      </span>
                    </div>
                    <div className="text-sm text-slate-100">{ev.rawInputPreview}</div>
                    <p className="text-xs text-slate-400 leading-relaxed">{ev.learnedInsight}</p>
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] font-mono text-slate-500">
                      <span>Katalizatory: {ev.reaction.catalystsUsed.join(', ')}</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        S: {ev.fieldSBefore} → {ev.fieldSAfter} (D{ev.dimensionCountAfter})
                      </span>
                      {ev.microHealApplied && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-emerald-400">Micro-Heal S_H</span>
                        </>
                      )}
                      {ev.promotedToRecordId && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-cyan-300">Zapisano w bazie Mateusz_1</span>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-4 rounded-xl border border-slate-800 bg-[#0b1019] p-4 space-y-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
                <Activity className="w-4 h-4 text-cyan-400" />
                <span>Skrystalizowane reguły adaptacji</span>
              </div>
              <ul className="space-y-2.5 text-xs text-slate-300 leading-relaxed">
                {system.evolution.learnedRules.map((rule, idx) => (
                  <li
                    key={`${idx}-${rule.slice(0, 24)}`}
                    className="rounded-lg bg-[#080c14] border border-slate-800/80 p-2.5 font-mono text-[11px]"
                  >
                    {rule}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: RDZEŃ C++17 I STAŁE REZONANSU */}
      {activeTab === 'core' && (
        <div className="space-y-4">
          <div className="rounded-xl border border-slate-800 bg-[#0b1019] overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-100">
                Stałe Rezonansu Bazy Mateusz_1 ({system.resonanceConstants.length})
              </h3>
              <span className="text-xs font-mono text-slate-400">
                Skrót bazy: {system.databaseDigest}
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#080c14] text-slate-400 font-mono border-b border-slate-800">
                  <tr>
                    <th className="px-4 py-2.5 font-medium">Stała</th>
                    <th className="px-4 py-2.5 font-medium">Symbol</th>
                    <th className="px-4 py-2.5 font-medium">Wartość</th>
                    <th className="px-4 py-2.5 font-medium">Rola w systemie AI / VM</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {system.resonanceConstants.map((c) => (
                    <tr key={c.id} className="hover:bg-slate-800/25">
                      <td className="px-4 py-2.5 font-medium text-slate-100">{c.name}</td>
                      <td className="px-4 py-2.5 font-mono text-cyan-300">{c.symbol}</td>
                      <td className="px-4 py-2.5 font-mono text-emerald-400 tabular-nums">
                        {c.value} ({c.complexity})
                      </td>
                      <td className="px-4 py-2.5 text-slate-400">
                        <span className="text-slate-300">{c.useCase}</span>
                        <span className="block font-mono text-[11px] text-slate-500 mt-0.5">
                          {c.formula}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-[#0b1019] overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
              <div className="space-y-0.5">
                <h3 className="text-sm font-semibold text-slate-100">
                  Silnik C++17: Bramka ASA v1.0 + Matryca Zdrowia S_H + Generator Reakcji Fizycznych
                </h3>
                <div className="text-xs font-mono text-slate-400">
                  {cppMeta ? `${cppMeta.path} · ${cppMeta.bytes} B` : system.cppSourcePath}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-mono text-emerald-400">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>HMAC-SHA-512</span>
                </span>
                <button
                  type="button"
                  onClick={handleCopyCpp}
                  disabled={!cppSource}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-900 text-xs text-slate-200 hover:text-white disabled:opacity-50 cursor-pointer"
                >
                  {cppCopied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{cppCopied ? 'Skopiowano' : 'Kopiuj C++17'}</span>
                </button>
              </div>
            </div>
            <div className="p-4 bg-[#070a10] max-h-[460px] overflow-auto">
              {cppLoading ? (
                <div className="flex items-center gap-2 text-xs text-slate-400 font-mono">
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  <span>Wczytywanie kodu C++17 statku Mateusz_1...</span>
                </div>
              ) : (
                <pre className="text-xs font-mono text-slate-300 leading-relaxed whitespace-pre">
                  {cppSource ?? '// Ładowanie...'}
                </pre>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
