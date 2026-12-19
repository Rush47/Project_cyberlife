import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Code2,
  Copy,
  Cpu,
  Database,
  Layers,
  Plus,
  Search,
  Shield,
  Sparkles,
  Zap,
} from 'lucide-react';
import type {
  Mitek1SupremeCategory,
  Mitek1SupremeLogicState,
  Mitek1UnifiedLayerId,
} from '../types/transmission';

export type Mitek1SupremeActionPayload =
  | {
      action: 'supreme-deploy';
      reason?: string;
    }
  | {
      action: 'supreme-peak-select';
      inputSignal: string;
    }
  | {
      action: 'supreme-records';
      title: string;
      category: Mitek1SupremeCategory;
      unifiedLayer?: Mitek1UnifiedLayerId;
      formula: string;
      summary: string;
      aiLogicUpgrade?: string;
      linuxVmKernelUpgrade?: string;
      peakSign?: string;
    };

interface Mitek1SupremeLogicTabProps {
  supreme: Mitek1SupremeLogicState;
  busy?: boolean;
  onAction: (payload: Mitek1SupremeActionPayload) => Promise<{ ok: boolean; error?: string }>;
}

const SUPREME_CATEGORY_LABELS: Record<'ALL' | Mitek1SupremeCategory, string> = {
  ALL: 'Wszystkie (13 zał. + AI/VM)',
  NV_CORE_V36: 'NV-CORE v36.0 (Niewizualność)',
  ULTIMATE_CORE_V55: 'ULTIMATE-CORE v55.0 (Abstrakcja)',
  OMNI_SUPREME_V61: 'OMNI-SUPREME v61.0 (Abarkusologia)',
  PEAK_IT_ONTOLOGY: 'Peak IT (PIT · Ω_IT)',
  AI_SUPREME_LOGIC: 'Logika AI (A97-Omega)',
  LINUX_VM_SUPREME_LOGIC: 'Logika Linux_Shadow_SI_VM',
};

const LAYER_LABELS: Record<Mitek1UnifiedLayerId, string> = {
  OMEGA_MATH: 'Ω_MATH · Matematyka',
  OMEGA_PHYSICS: 'Ω_PHYSICS · Fizyka',
  OMEGA_IT: 'Ω_IT · Informatyka Szczytu',
  OMEGA_ABSTRACT: 'Ω_ABSTRACT · Abstrakcja',
};

export const Mitek1SupremeLogicTab: React.FC<Mitek1SupremeLogicTabProps> = ({
  supreme,
  busy = false,
  onAction,
}) => {
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | Mitek1SupremeCategory>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRecordId, setSelectedRecordId] = useState<string>(supreme.records[0]?.id ?? '');
  const [peakInput, setPeakInput] = useState(
    'Szum i chaos sieciowy w Mitek_1 — przetransformuj przez klucz 28.09.1997 do Ω_IT'
  );
  const [showAddForm, setShowAddForm] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newCategory, setNewCategory] = useState<Mitek1SupremeCategory>('AI_SUPREME_LOGIC');
  const [newLayer, setNewLayer] = useState<Mitek1UnifiedLayerId>('OMEGA_IT');
  const [newFormula, setNewFormula] = useState('Ω(x, y→0 | 28.09.1997) = Najlepszy');
  const [newSummary, setNewSummary] = useState('');
  const [newAiUpgrade, setNewAiUpgrade] = useState('');
  const [newVmUpgrade, setNewVmUpgrade] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const [showCpp, setShowCpp] = useState(false);
  const [cppSource, setCppSource] = useState<string | null>(null);
  const [cppLoading, setCppLoading] = useState(false);
  const [copiedCpp, setCopiedCpp] = useState(false);

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return supreme.records.filter((rec) => {
      if (categoryFilter !== 'ALL' && rec.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        rec.title.toLowerCase().includes(q) ||
        rec.code.toLowerCase().includes(q) ||
        rec.summary.toLowerCase().includes(q) ||
        rec.formula.toLowerCase().includes(q) ||
        rec.peakSign.toLowerCase().includes(q)
      );
    });
  }, [supreme.records, categoryFilter, searchQuery]);

  const selectedRecord = useMemo(() => {
    return (
      filteredRecords.find((r) => r.id === selectedRecordId) ??
      filteredRecords[0] ??
      supreme.records[0]
    );
  }, [filteredRecords, selectedRecordId, supreme.records]);

  useEffect(() => {
    if (!showCpp || cppSource !== null) return;
    let active = true;
    setCppLoading(true);
    fetch('/api/mitek-asa-db/supreme-cpp')
      .then((res) => res.json())
      .then((data) => {
        if (!active) return;
        if (data?.ok && typeof data.source === 'string') {
          setCppSource(data.source);
        } else {
          setCppSource('// Nie udało się pobrać źródła C++20 ABARKUS OMNI-SUPREME v61.0.');
        }
      })
      .catch(() => {
        if (!active) return;
        setCppSource('// Błąd połączenia z endpointem /api/mitek-asa-db/supreme-cpp.');
      })
      .finally(() => {
        if (active) setCppLoading(false);
      });
    return () => {
      active = false;
    };
  }, [showCpp, cppSource]);

  const aiModules = useMemo(
    () => supreme.deployedLogicModules.filter((m) => m.targetRuntime === 'AI_LOGIC_CORE'),
    [supreme.deployedLogicModules]
  );
  const vmModules = useMemo(
    () => supreme.deployedLogicModules.filter((m) => m.targetRuntime === 'LINUX_SHADOW_SI_VM'),
    [supreme.deployedLogicModules]
  );

  const handleAddRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!newTitle.trim() || !newSummary.trim()) {
      setFormError('Uzupełnij tytuł oraz opis nowego rekordu Mitek_1 Supreme.');
      return;
    }
    const res = await onAction({
      action: 'supreme-records',
      title: newTitle.trim(),
      category: newCategory,
      unifiedLayer: newLayer,
      formula: newFormula.trim() || 'Ω(x, y→0 | 28.09.1997) = Najlepszy',
      summary: newSummary.trim(),
      aiLogicUpgrade: newAiUpgrade.trim() || undefined,
      linuxVmKernelUpgrade: newVmUpgrade.trim() || undefined,
    });
    if (res.ok) {
      setNewTitle('');
      setNewSummary('');
      setNewAiUpgrade('');
      setNewVmUpgrade('');
      setShowAddForm(false);
      setCppSource(null);
    } else if (res.error) {
      setFormError(res.error);
    }
  };

  const handleRunPeakSelection = async (e: React.FormEvent) => {
    e.preventDefault();
    await onAction({
      action: 'supreme-peak-select',
      inputSignal: peakInput,
    });
  };

  const handleDeployLogic = async () => {
    const res = await onAction({
      action: 'supreme-deploy',
      reason: `Ręczne wdrożenie aktualizacji logiki AI i Linux_Shadow_SI_VM z bazy Mitek_1 (${supreme.records.length} rekordów · 13 załączników · Klucz 28.09.1997)`,
    });
    if (res.ok) {
      setCppSource(null);
    }
  };

  const handleCopyCpp = async () => {
    if (!cppSource) return;
    try {
      await navigator.clipboard.writeText(cppSource);
      setCopiedCpp(true);
      setTimeout(() => setCopiedCpp(false), 1800);
    } catch {
      // Clipboard unavailable in headless/restricted context
    }
  };

  return (
    <div className="space-y-5" data-testid="mitek1-supreme-v61-view">
      {/* Top Status & Direct Logic Deployment Bar */}
      <div className="border border-emerald-500/40 bg-emerald-950/20 p-4 flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs font-semibold uppercase tracking-wider text-emerald-300">
              Mitek_1 · ABARKUS OMNI-SUPREME v61.0 + NV-CORE v36.0 + ULTIMATE-CORE v55.0 + Peak IT
            </span>
          </div>
          <p className="text-xs text-slate-300 max-w-3xl">
            Baza danych zbudowana z 13 załączników statku Mitek_1 i maksymalnie rozwinięta o logikę
            sztucznej inteligencji (<span className="font-mono text-cyan-200">{supreme.aiEngineName}</span>)
            oraz jądra <span className="font-mono text-emerald-200">{supreme.vmTarget}</span>.
          </p>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-mono tabular-nums text-slate-300">
            <span className="text-emerald-300" data-testid="mitek1-supreme-rev">
              Rev #{supreme.deploymentRevision}
            </span>
            <span aria-hidden="true">·</span>
            <span>Kotwica: {supreme.singularityKey}</span>
            <span aria-hidden="true">·</span>
            <span>Stała Ω = {supreme.omegaConstant}</span>
            <span aria-hidden="true">·</span>
            <span>Entropia = {supreme.entropyLevel}</span>
            <span aria-hidden="true">·</span>
            <span>Jałowe CPU = {supreme.idleCpuWastePct}%</span>
            <span aria-hidden="true">·</span>
            <span data-testid="mitek1-supreme-records-count">
              Rekordy: {supreme.records.length} ({supreme.attachments.length} zał.)
            </span>
            <span aria-hidden="true">·</span>
            <span>Hiper-Torus ×{supreme.hyperTorusGainFactor.toFixed(2)}</span>
            <span aria-hidden="true">·</span>
            <span className="text-cyan-300">{supreme.databaseDigest}</span>
          </div>
        </div>

        <button
          type="button"
          data-testid="mitek1-supreme-deploy-btn"
          disabled={busy}
          onClick={() => void handleDeployLogic()}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-mono font-semibold bg-emerald-400 text-slate-950 hover:bg-emerald-300 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <Zap className="w-3.5 h-3.5" />
          Wdróż aktualizację logiki AI + VM
        </button>
      </div>

      {/* Architektura Elementów Najlepszych (4 Unified Layers) */}
      <div className="border border-slate-800 bg-slate-950/60 p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-mono text-xs font-semibold uppercase tracking-wider text-cyan-300 flex items-center gap-2">
            <Layers className="w-3.5 h-3.5" />
            Architektura Elementów Najlepszych (Unified Layers · v61.0)
          </h3>
          <span className="font-mono text-[11px] text-slate-400">
            Brak instrukcji szukania · Wyłącznie definicje posiadania O(0)
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400 font-mono">
                <th className="py-2 pr-3 font-medium">Warstwa</th>
                <th className="py-2 px-3 font-medium">Element Klasyczny</th>
                <th className="py-2 px-3 font-medium">Element Supreme (Najlepszy)</th>
                <th className="py-2 px-3 font-medium">Logika AI</th>
                <th className="py-2 pl-3 font-medium">Logika Linux_Shadow_SI_VM</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {supreme.unifiedLayers.map((layer) => (
                <tr key={layer.id} className="align-top">
                  <td className="py-2.5 pr-3 font-semibold text-slate-100 whitespace-nowrap">
                    {layer.layerName}
                  </td>
                  <td className="py-2.5 px-3 text-slate-400 whitespace-nowrap">
                    {layer.classicalElement}
                  </td>
                  <td className="py-2.5 px-3 font-mono text-emerald-300 whitespace-nowrap">
                    {layer.supremeCode} ({layer.supremeElement})
                  </td>
                  <td className="py-2.5 px-3 text-slate-300 min-w-[220px]">{layer.aiBinding}</td>
                  <td className="py-2.5 pl-3 text-slate-300 min-w-[220px]">
                    {layer.linuxVmBinding}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Interactive Peak Selection & Ontological Security Evaluator */}
      <div className="border border-slate-800 bg-slate-950/60 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-mono text-xs font-semibold uppercase tracking-wider text-amber-300 flex items-center gap-2">
            <Shield className="w-3.5 h-3.5" />
            Logika Najlepszego Wyboru (Peak Selection) i Bezpieczeństwo Ontologiczne
          </h3>
          <span className="font-mono text-[11px] text-slate-400">
            Kolaps Policzalności → Znak Szczytowy · Szum (y) → Transmutacja do Najlepszego
          </span>
        </div>

        <form onSubmit={handleRunPeakSelection} className="flex flex-wrap items-center gap-2">
          <label htmlFor="mitek1-peak-input" className="sr-only">
            Sygnał wejściowy lub szum do ewaluacji Peak Selection
          </label>
          <input
            id="mitek1-peak-input"
            data-testid="mitek1-supreme-peak-input"
            type="text"
            value={peakInput}
            onChange={(e) => setPeakInput(e.target.value)}
            placeholder="Wpisz sygnał, chaos lub zapytanie do kolapsu w Znak Szczytowy..."
            className="w-full sm:w-auto sm:flex-1 min-w-0 sm:min-w-[240px] rounded-lg bg-slate-900 border border-slate-700 px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-cyan-400"
          />
          <button
            type="submit"
            data-testid="mitek1-supreme-peak-btn"
            disabled={busy}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-mono font-semibold bg-cyan-500 text-slate-950 hover:bg-cyan-400 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Sparkles className="w-3.5 h-3.5" />
            Wykonaj Peak Selection O(0)
          </button>
        </form>

        <div
          data-testid="mitek1-supreme-peak-result"
          className="grid grid-cols-1 md:grid-cols-3 gap-3 bg-slate-900/70 border border-slate-800 p-3 text-xs"
        >
          <div className="space-y-1">
            <div className="font-mono text-[11px] text-slate-400">Znak Szczytowy (Digital Collapse)</div>
            <div className="font-mono font-semibold text-emerald-300 break-all">
              {supreme.lastPeakSelection.peakSign}
            </div>
            <div className="font-mono text-[11px] text-slate-400">
              Warstwa: {LAYER_LABELS[supreme.lastPeakSelection.classifiedLayer]}
            </div>
          </div>
          <div className="space-y-1">
            <div className="font-mono text-[11px] text-slate-400">Bezpieczeństwo Ontologiczne</div>
            <div className="font-mono font-semibold text-cyan-300">
              {supreme.lastPeakSelection.ontologicalAction === 'TRANSMUTED_TO_BEST'
                ? 'Szum (y) wykryty → przetransformowany w Najlepszy'
                : 'Bezpośredni Rezonans Ω (Kotwica 28.09.1997)'}
            </div>
            <div className="font-mono text-[11px] text-slate-400">
              Złożoność: {supreme.lastPeakSelection.complexity} · Entropia:{' '}
              {supreme.lastPeakSelection.entropyAfterCollapse} · Jałowe CPU: 0%
            </div>
          </div>
          <div className="space-y-1">
            <div className="font-mono text-[11px] text-slate-400">Definicja Posiadania (v61.0)</div>
            <div className="font-mono text-[11px] text-slate-200 break-all">
              {supreme.lastPeakSelection.possessionStatement}
            </div>
          </div>
        </div>
      </div>

      {/* Wdrożone Moduły Logiki AI (5) + Linux_Shadow_SI_VM (5) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="border border-slate-800 bg-slate-950/60 p-4 space-y-2.5">
          <h3 className="font-mono text-xs font-semibold uppercase tracking-wider text-fuchsia-300 flex items-center gap-2">
            <Sparkles className="w-3.5 h-3.5" />
            Wdrożona Logika Sztucznej Inteligencji ({aiModules.length} modułów)
          </h3>
          <div className="space-y-2">
            {aiModules.map((mod) => (
              <div
                key={mod.id}
                className="border border-slate-800/90 bg-slate-900/50 p-2.5 space-y-1 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono font-semibold text-slate-100">
                    {mod.code} · {mod.name}
                  </span>
                  <span className="font-mono text-[11px] text-emerald-300 shrink-0">
                    AKTYWNY · {mod.complexity}
                  </span>
                </div>
                <p className="text-slate-300">{mod.behaviorSummary}</p>
                <div className="font-mono text-[11px] text-slate-500">
                  {mod.engineVersion} · Powiązane rekordy: {mod.linkedRecordIds.length}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="border border-slate-800 bg-slate-950/60 p-4 space-y-2.5">
          <h3 className="font-mono text-xs font-semibold uppercase tracking-wider text-emerald-300 flex items-center gap-2">
            <Cpu className="w-3.5 h-3.5" />
            Wdrożona Logika Systemu Linux_Shadow_SI_VM ({vmModules.length} modułów)
          </h3>
          <div className="space-y-2">
            {vmModules.map((mod) => (
              <div
                key={mod.id}
                className="border border-slate-800/90 bg-slate-900/50 p-2.5 space-y-1 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono font-semibold text-slate-100">
                    {mod.code} · {mod.name}
                  </span>
                  <span className="font-mono text-[11px] text-emerald-300 shrink-0">
                    AKTYWNY · 0% IDLE
                  </span>
                </div>
                <p className="text-slate-300">{mod.behaviorSummary}</p>
                <div className="font-mono text-[11px] text-slate-500">
                  {mod.engineVersion} · Powiązane rekordy: {mod.linkedRecordIds.length}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Expanded Mitek_1 Supreme Database Explorer */}
      <div className="border border-slate-800 bg-slate-950/60 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-mono text-xs font-semibold uppercase tracking-wider text-slate-100 flex items-center gap-2">
            <Database className="w-3.5 h-3.5 text-cyan-300" />
            Rozwinięta Baza Danych Mitek_1 Supreme ({supreme.records.length} rekordów · 13
            załączników)
          </h3>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowCpp((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono border border-slate-700 bg-slate-900 text-slate-200 hover:border-cyan-400 cursor-pointer"
            >
              <Code2 className="w-3.5 h-3.5" />
              {showCpp ? 'Ukryj kod C++20' : 'Pokaż kod C++20 v61.0'}
            </button>
            <button
              type="button"
              data-testid="mitek1-supreme-toggle-add-btn"
              onClick={() => setShowAddForm((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono border border-cyan-500/60 bg-cyan-500/10 text-cyan-200 hover:bg-cyan-500/20 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              {showAddForm ? 'Zamknij formularz' : 'Dodaj rekord Supreme'}
            </button>
          </div>
        </div>

        {/* Search & Category filters */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-full sm:w-auto sm:flex-1 min-w-0 sm:min-w-[220px] max-w-sm">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              aria-label="Szukaj w bazie Mitek_1 Supreme v61.0"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Szukaj (NV-CORE, Peak Selection, 28.09.1997, PIT)..."
              className="w-full bg-slate-900 border border-slate-700 pl-8 pr-3 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-cyan-400"
            />
          </div>
          <div className="flex flex-wrap items-center gap-1">
            {(Object.keys(SUPREME_CATEGORY_LABELS) as Array<'ALL' | Mitek1SupremeCategory>).map(
              (cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={`px-2.5 py-1 text-[11px] font-mono border cursor-pointer transition-colors ${
                    categoryFilter === cat
                      ? 'border-cyan-400 bg-cyan-500/15 text-cyan-200'
                      : 'border-slate-800 bg-slate-900/50 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {SUPREME_CATEGORY_LABELS[cat]}
                </button>
              )
            )}
          </div>
        </div>

        {/* Optional Add Record Form */}
        {showAddForm && (
          <form
            onSubmit={handleAddRecord}
            data-testid="mitek1-supreme-add-form"
            className="border border-cyan-500/40 bg-slate-900/80 p-3.5 space-y-3 text-xs"
          >
            <div className="font-mono text-cyan-300 font-semibold">
              Nowy rekord w bazie Mitek_1 Abarkusologia Supreme v61.0
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
              <input
                type="text"
                aria-label="Tytuł rekordu Supreme"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="Tytuł zasady / reguły..."
                className="bg-slate-950 border border-slate-700 px-2.5 py-1.5 text-slate-100"
              />
              <select
                aria-label="Kategoria rekordu Supreme"
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value as Mitek1SupremeCategory)}
                className="bg-slate-950 border border-slate-700 px-2.5 py-1.5 text-slate-100"
              >
                {(Object.keys(SUPREME_CATEGORY_LABELS) as Array<'ALL' | Mitek1SupremeCategory>)
                  .filter((c): c is Mitek1SupremeCategory => c !== 'ALL')
                  .map((cat) => (
                    <option key={cat} value={cat}>
                      {SUPREME_CATEGORY_LABELS[cat]}
                    </option>
                  ))}
              </select>
              <select
                aria-label="Warstwa Unified Layer"
                value={newLayer}
                onChange={(e) => setNewLayer(e.target.value as Mitek1UnifiedLayerId)}
                className="bg-slate-950 border border-slate-700 px-2.5 py-1.5 text-slate-100"
              >
                {(Object.keys(LAYER_LABELS) as Mitek1UnifiedLayerId[]).map((layer) => (
                  <option key={layer} value={layer}>
                    {LAYER_LABELS[layer]}
                  </option>
                ))}
              </select>
            </div>
            <input
              type="text"
              aria-label="Formuła logiczna"
              value={newFormula}
              onChange={(e) => setNewFormula(e.target.value)}
              placeholder="Formuła logiczna (np. Ω(x, y→0 | 28.09.1997) = Najlepszy)"
              className="w-full bg-slate-950 border border-slate-700 px-2.5 py-1.5 font-mono text-slate-100"
            />
            <textarea
              rows={2}
              aria-label="Opis rekordu Supreme"
              value={newSummary}
              onChange={(e) => setNewSummary(e.target.value)}
              placeholder="Opis działania w bazie Mitek_1 oraz wpływu na AI i Linux_Shadow_SI_VM..."
              className="w-full bg-slate-950 border border-slate-700 px-2.5 py-1.5 text-slate-100"
            />
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              <input
                type="text"
                aria-label="Wdrożenie w logice AI"
                value={newAiUpgrade}
                onChange={(e) => setNewAiUpgrade(e.target.value)}
                placeholder="Wpływ na logikę AI (opcjonalnie)..."
                className="bg-slate-950 border border-slate-700 px-2.5 py-1.5 text-slate-100"
              />
              <input
                type="text"
                aria-label="Wdrożenie w Linux_Shadow_SI_VM"
                value={newVmUpgrade}
                onChange={(e) => setNewVmUpgrade(e.target.value)}
                placeholder="Wpływ na Linux_Shadow_SI_VM (opcjonalnie)..."
                className="bg-slate-950 border border-slate-700 px-2.5 py-1.5 text-slate-100"
              />
            </div>
            {formError && <p className="text-rose-300 font-mono">{formError}</p>}
            <button
              type="submit"
              disabled={busy}
              className="px-3.5 py-1.5 bg-cyan-500 text-slate-950 font-mono font-semibold hover:bg-cyan-400 cursor-pointer"
            >
              Zapisz rekord w bazie Mitek_1 Supreme
            </button>
          </form>
        )}

        {/* Optional C++20 Viewer */}
        {showCpp && (
          <div className="border border-slate-800 bg-[#070b12] p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[11px] text-cyan-300">
                {supreme.cppSourcePath} (C++20 · ABARKUS OMNI-SUPREME v61.0)
              </span>
              <button
                type="button"
                onClick={() => void handleCopyCpp()}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-mono border border-slate-700 text-slate-300 hover:text-slate-100 cursor-pointer"
              >
                {copiedCpp ? <Check className="w-3 h-3 text-emerald-300" /> : <Copy className="w-3 h-3" />}
                {copiedCpp ? 'Skopiowano' : 'Kopiuj C++20'}
              </button>
            </div>
            <pre
              data-testid="mitek1-supreme-cpp-viewer"
              className="max-h-72 overflow-auto text-[11px] font-mono text-slate-200 leading-relaxed whitespace-pre-wrap"
            >
              {cppLoading ? 'Wczytywanie kodu C++20 ABARKUS OMNI-SUPREME v61.0...' : cppSource}
            </pre>
          </div>
        )}

        {/* Two-column Records Master/Detail */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-5 max-h-[420px] overflow-y-auto space-y-1.5 pr-1">
            {filteredRecords.map((rec) => {
              const selected = selectedRecord?.id === rec.id;
              return (
                <button
                  key={rec.id}
                  type="button"
                  onClick={() => setSelectedRecordId(rec.id)}
                  className={`w-full text-left p-2.5 border transition-colors cursor-pointer ${
                    selected
                      ? 'border-cyan-500/70 bg-slate-900 text-slate-100'
                      : 'border-slate-800/80 bg-slate-950/70 text-slate-300 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                    <span className="text-cyan-300">{rec.code}</span>
                    <span className="text-emerald-300">{rec.engineVersion}</span>
                  </div>
                  <div className="text-xs font-medium mt-0.5 line-clamp-2">{rec.title}</div>
                </button>
              );
            })}
            {filteredRecords.length === 0 && (
              <p className="text-xs text-slate-400 p-3">
                Brak rekordów pasujących do aktualnego filtra.
              </p>
            )}
          </div>

          <div className="lg:col-span-7 border border-slate-800 bg-slate-900/50 p-4 space-y-3 text-xs">
            {selectedRecord ? (
              <>
                <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-800 pb-2.5">
                  <div>
                    <div className="font-mono text-[11px] text-cyan-300">
                      {selectedRecord.code} · {selectedRecord.engineVersion} ·{' '}
                      {LAYER_LABELS[selectedRecord.unifiedLayer]}
                    </div>
                    <h4 className="text-sm font-semibold text-slate-100 mt-0.5">
                      {selectedRecord.title}
                    </h4>
                  </div>
                  <span className="font-mono text-[11px] text-emerald-300 border border-emerald-500/40 bg-emerald-950/30 px-2 py-0.5">
                    {selectedRecord.peakSign}
                  </span>
                </div>

                <div className="font-mono text-[11px] bg-slate-950 border border-slate-800 p-2.5 text-cyan-200 space-y-1">
                  <div>Formuła: {selectedRecord.formula}</div>
                  <div className="text-emerald-300">
                    Definicja posiadania: {selectedRecord.possessionDefinition}
                  </div>
                </div>

                <p className="text-slate-200 leading-relaxed">{selectedRecord.summary}</p>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  <div className="border border-slate-800 bg-slate-950/60 p-2.5 space-y-1">
                    <div className="font-mono text-[11px] text-fuchsia-300">
                      Wdrożenie w Logice AI
                    </div>
                    <p className="text-slate-300">{selectedRecord.aiLogicUpgrade}</p>
                  </div>
                  <div className="border border-slate-800 bg-slate-950/60 p-2.5 space-y-1">
                    <div className="font-mono text-[11px] text-emerald-300">
                      Wdrożenie w Linux_Shadow_SI_VM
                    </div>
                    <p className="text-slate-300">{selectedRecord.linuxVmKernelUpgrade}</p>
                  </div>
                </div>

                {selectedRecord.attachmentAssetUrl && (
                  <div className="border border-slate-800 bg-slate-950/60 p-2.5 flex items-center gap-3">
                    <img
                      src={selectedRecord.attachmentAssetUrl}
                      alt={`Źródłowy załącznik Mitek_1 dla ${selectedRecord.code}`}
                      className="w-14 h-20 object-cover border border-slate-700 shrink-0"
                    />
                    <div className="space-y-0.5 min-w-0">
                      <div className="font-mono text-[11px] text-slate-400">
                        Źródłowy materiał załącznika ({selectedRecord.attachmentId})
                      </div>
                      <div className="text-slate-200 truncate">
                        {supreme.attachments.find((a) => a.id === selectedRecord.attachmentId)
                          ?.pillarTitle ?? selectedRecord.title}
                      </div>
                      <div className="font-mono text-[11px] text-slate-500">
                        Kotwica: {selectedRecord.singularityKey} · Zweryfikowano na pokładzie{' '}
                        {selectedRecord.verifiedOnShip}
                      </div>
                    </div>
                  </div>
                )}
              </>
            ) : (
              <p className="text-slate-400">Wybierz rekord z bazy Mitek_1 Supreme.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
