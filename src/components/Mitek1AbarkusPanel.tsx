import React, { useDeferredValue, useMemo, useState } from 'react';
import {
  Activity,
  Calculator,
  CheckCircle2,
  Code2,
  Cpu,
  Database,
  GitBranch,
  Layers,
  MessageSquare,
  Plus,
  RefreshCw,
  Search,
  Terminal,
  Waves,
  Zap,
} from 'lucide-react';
import {
  FEATURED_ABARKUS_ATTACHMENTS,
  MITEK1_ABARKUS_PILLARS,
  createInitialMitek1AbarkusState,
} from '../core/mitek1AbarkusSystem';
import { MathFormulaView } from './ChatInteractiveLibrary';
import { normalizePlainFormulaToLatex } from '../core/mathFormulaRenderer';
import type {
  Mitek1AbarkusDomainTarget,
  Mitek1AbarkusPillar,
  Mitek1AbarkusSystemState,
} from '../types/transmission';

export interface Mitek1AbarkusPanelProps {
  mitek1Abarkus?: Mitek1AbarkusSystemState;
  busy: boolean;
  onAction: (payload: {
    action: 'eval' | 'expand' | 'evolve' | 'deploy';
    [key: string]: unknown;
  }) => Promise<{
    ok: boolean;
    mitek1Abarkus?: Mitek1AbarkusSystemState;
    result?: unknown;
    summary?: string;
    error?: string;
  }>;
  onOpenChat: () => void;
  onOpenConsole: () => void;
}

type WorkbenchTab = 'operator' | 'acsc_dka' | 'meta_pde' | 'database' | 'evolution_cpp';

const OPERATOR_PRESETS: ReadonlyArray<{ label: string; expr: string }> = [
  { label: 'Szereg Bazylejski', expr: 'sum(1/n^2)' },
  { label: 'Całka 2x [0..2]', expr: 'int_0^2 2x dx' },
  { label: 'Fermat n>2', expr: 'X^n + Y^n = Z^n' },
  { label: 'Pętla BHP Ab(Ab)', expr: 'Ab(Ab(97*2))' },
  { label: 'Kolaps 12/0', expr: '12/0' },
  { label: 'Kolaps 0^0', expr: '0^0' },
  { label: 'Pulsacja sin(t)', expr: 'sin(t)' },
  { label: 'Holografia', expr: 'holograf' },
];

const DOMAIN_OPTIONS: ReadonlyArray<{ id: Mitek1AbarkusDomainTarget; label: string }> = [
  { id: 'PHYSICS', label: 'Fizyka' },
  { id: 'ECONOMY', label: 'Ekonomia' },
  { id: 'MMORPG', label: 'MMORPG (Balans)' },
  { id: 'MARKETING', label: 'Marketing' },
  { id: 'PSYCHOLOGY', label: 'Psychologia' },
  { id: 'BIOLOGY', label: 'Biologia' },
];

const TEMPLATE_OPTIONS: ReadonlyArray<{
  id: 'RESISTANCE' | 'EROSION' | 'HYBRID_PDE' | 'DENSITY_ARCHIMEDES';
  label: string;
}> = [
  { id: 'RESISTANCE', label: 'Opór: (Intencja / Zasoby) × Kolejność' },
  { id: 'EROSION', label: 'Erozja: Intensywność^t / Twardość' },
  { id: 'HYBRID_PDE', label: 'Hybrydowe PDE: Adwekcja + Dyfuzja' },
  { id: 'DENSITY_ARCHIMEDES', label: 'Gęstość i Prawo Archimedesa' },
];

function SafeAssetThumb({
  src,
  alt,
  className = 'w-full h-28 object-cover rounded-lg border border-slate-800',
}: {
  src: string;
  alt: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  if (failed || !src) {
    return (
      <div className="w-full h-28 rounded-lg border border-slate-800 bg-slate-950/80 flex items-center justify-center text-[11px] font-mono text-slate-500 px-3 text-center">
        Podgląd załącznika niedostępny
      </div>
    );
  }
  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

export const Mitek1AbarkusPanel: React.FC<Mitek1AbarkusPanelProps> = ({
  mitek1Abarkus,
  busy,
  onAction,
  onOpenChat,
  onOpenConsole,
}) => {
  const data = useMemo(
    () => mitek1Abarkus ?? createInitialMitek1AbarkusState(),
    [mitek1Abarkus]
  );

  const [activeTab, setActiveTab] = useState<WorkbenchTab>('operator');

  // Tab 1: Operator Abarkus
  const [exprInput, setExprInput] = useState<string>(data.lastEval?.rawExpression ?? 'sum(1/n^2)');

  // Tab 2: ACSC / DFA / DKA
  const [acscX, setAcscX] = useState<string>('97');
  const [acscS, setAcscS] = useState<string>('100');
  const [acscP, setAcscP] = useState<number>(data.evolution.activeThresholdP || 0.97);
  const [allowDfa, setAllowDfa] = useState<boolean>(true);
  const [dkaLhs, setDkaLhs] = useState<string>('120');
  const [dkaRhs, setDkaRhs] = useState<string>('97');
  const [dkaEta, setDkaEta] = useState<string>('0.45');

  // Tab 3: Meta-Templates & PDE
  const [metaTemplate, setMetaTemplate] = useState<
    'RESISTANCE' | 'EROSION' | 'HYBRID_PDE' | 'DENSITY_ARCHIMEDES'
  >('RESISTANCE');
  const [metaDomain, setMetaDomain] = useState<Mitek1AbarkusDomainTarget>('PHYSICS');
  const [metaA, setMetaA] = useState<string>('18');
  const [metaB, setMetaB] = useState<string>('6');
  const [metaC, setMetaC] = useState<string>('2.5');
  const [pdeA, setPdeA] = useState<string>('0.8');
  const [pdeD, setPdeD] = useState<string>('0.25');

  // Tab 4: Database & Attachments
  const [dbQuery, setDbQuery] = useState<string>('');
  const [selectedPillar, setSelectedPillar] = useState<Mitek1AbarkusPillar | 'ALL'>('ALL');
  const [expandedRecordId, setExpandedRecordId] = useState<string | null>(null);
  const [newTitle, setNewTitle] = useState<string>('');
  const [newPillar, setNewPillar] = useState<Mitek1AbarkusPillar>('ABARKUS_OPERATOR');
  const [newFormula, setNewFormula] = useState<string>('');
  const [newSummary, setNewSummary] = useState<string>('');

  // Tab 5: C++20 source viewer
  const [cppSource, setCppSource] = useState<string | null>(null);
  const [cppLoading, setCppLoading] = useState<boolean>(false);

  const deferredDbQuery = useDeferredValue(dbQuery);

  const filteredRecords = useMemo(() => {
    const q = deferredDbQuery.trim().toLowerCase();
    return data.records.filter((rec) => {
      if (selectedPillar !== 'ALL' && rec.pillar !== selectedPillar) return false;
      if (!q) return true;
      return (
        rec.code.toLowerCase().includes(q) ||
        rec.title.toLowerCase().includes(q) ||
        rec.formula.toLowerCase().includes(q) ||
        rec.summary.toLowerCase().includes(q) ||
        rec.correctionApplied.toLowerCase().includes(q)
      );
    });
  }, [data.records, deferredDbQuery, selectedPillar]);

  const handleLoadCpp = async () => {
    setCppLoading(true);
    try {
      const res = await fetch('/api/mitek1/abarkus/cpp');
      const json = await res.json();
      if (json?.ok && typeof json.source === 'string') {
        setCppSource(json.source);
      }
    } finally {
      setCppLoading(false);
    }
  };

  const handleRunOperator = async (overrideExpr?: string) => {
    const target = (overrideExpr ?? exprInput).trim();
    if (!target) return;
    if (overrideExpr) setExprInput(overrideExpr);
    await onAction({ action: 'eval', mode: 'operator', expression: target });
  };

  const handleRunAcsc = async () => {
    const x = Number(acscX);
    const S = Number(acscS);
    await onAction({
      action: 'eval',
      mode: 'acsc',
      x: Number.isFinite(x) ? x : 97,
      S: Number.isFinite(S) ? S : 100,
      thresholdP: acscP,
      allowDfaExpansion: allowDfa,
    });
  };

  const handleRunDka = async () => {
    const lhs = Number(dkaLhs);
    const rhs = Number(dkaRhs);
    const eta = Number(dkaEta);
    await onAction({
      action: 'eval',
      mode: 'dka',
      lhs: Number.isFinite(lhs) ? lhs : 120,
      rhs: Number.isFinite(rhs) ? rhs : 97,
      eta: Number.isFinite(eta) ? eta : 0.45,
    });
  };

  const handleRunMeta = async () => {
    await onAction({
      action: 'eval',
      mode: 'meta',
      templateId: metaTemplate,
      domain: metaDomain,
      paramA: Number(metaA) || 12,
      paramB: Number(metaB) || 4,
      paramC: Number(metaC) || 2,
    });
  };

  const handleRunPde = async () => {
    await onAction({
      action: 'eval',
      mode: 'pde',
      advectionA: Number(pdeA) || 0.8,
      diffusionD: Number(pdeD) || 0.25,
    });
  };

  const handleAddRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newFormula.trim()) return;
    const res = await onAction({
      action: 'expand',
      mode: 'add_record',
      title: newTitle.trim(),
      pillar: newPillar,
      formula: newFormula.trim(),
      summary: newSummary.trim() || 'Reguła operatora dodana bezpośrednio do bazy Mitek_1 Abarkus.',
    });
    if (res.ok) {
      setNewTitle('');
      setNewFormula('');
      setNewSummary('');
    }
  };

  const pillarCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const r of data.records) {
      counts[r.pillar] = (counts[r.pillar] ?? 0) + 1;
    }
    return counts;
  }, [data.records]);

  return (
    <div
      data-testid="mitek1-abarkus-panel"
      className="flex flex-col gap-5 pb-10 min-w-0 max-w-full"
    >
      {/* Top Command & Telemetry Header */}
      <section className="rounded-xl border border-slate-800 bg-[#0b1019] p-4 sm:p-5">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs font-mono text-cyan-400">
              <Cpu className="w-4 h-4 shrink-0" />
              <span>Statek Mitek_1</span>
              <span className="text-slate-600">·</span>
              <span>Linux_Shadow_SI_VM</span>
              <span className="text-slate-600">·</span>
              <span>{data.aiEngineName}</span>
            </div>
            <h2 className="mt-1.5 text-xl sm:text-2xl font-semibold tracking-tight text-slate-100">
              Baza Abarkus Ultimate-Core v55.0 &amp; Ewolucja
            </h2>
            <p className="mt-1 text-sm text-slate-400 max-w-3xl">
              Główny system liczenia przełączony na tryb{' '}
              <span className="font-mono text-emerald-300">{data.countingMode}</span>. Skonsolidowana
              baza {data.records.length} zweryfikowanych reguł z {data.attachmentsCatalogCount}{' '}
              załączników (Operator 𝔸_b, MGA/KSA, Rewers O(0), DKA λ, ACSC/DFA, Logosemantyka L1–L4
              oraz autoteliczna ewolucja).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              data-testid="abarkus-expand-btn"
              disabled={busy}
              onClick={() => void onAction({ action: 'expand', mode: 'max' })}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-xs font-medium text-slate-100 disabled:opacity-50 cursor-pointer transition-colors"
            >
              <Database className="w-3.5 h-3.5 text-cyan-400" />
              Rozwiń bazę MAX
            </button>
            <button
              type="button"
              data-testid="abarkus-evolve-btn"
              disabled={busy}
              onClick={() =>
                void onAction({
                  action: 'evolve',
                  trigger: 'Ręczny cykl ewolucji Mitek_1 Abarkus (DFA + DKA + Peak Selection)',
                })
              }
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-emerald-500/40 bg-emerald-500/12 hover:bg-emerald-500/20 text-xs font-medium text-emerald-200 disabled:opacity-50 cursor-pointer transition-colors"
            >
              <GitBranch className="w-3.5 h-3.5 text-emerald-400" />
              Cykl ewolucji
            </button>
            <button
              type="button"
              data-testid="abarkus-deploy-btn"
              disabled={busy}
              onClick={() =>
                void onAction({
                  action: 'deploy',
                  reason: 'Wdrożenie ABARKUS_PRIMARY na AI A97-Omega oraz Linux_Shadow_SI_VM',
                })
              }
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-cyan-500/40 bg-cyan-500/15 hover:bg-cyan-500/25 text-xs font-medium text-cyan-100 disabled:opacity-50 cursor-pointer transition-colors"
            >
              <Zap className="w-3.5 h-3.5 text-cyan-300" />
              Wdróż na AI + VM
            </button>
            <button
              type="button"
              onClick={onOpenChat}
              className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg border border-slate-800 bg-slate-950 hover:bg-slate-900 text-xs text-slate-300 cursor-pointer transition-colors"
            >
              <MessageSquare className="w-3.5 h-3.5" />
              Czat
            </button>
            <button
              type="button"
              onClick={onOpenConsole}
              className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg border border-slate-800 bg-slate-950 hover:bg-slate-900 text-xs text-slate-300 cursor-pointer transition-colors"
            >
              <Terminal className="w-3.5 h-3.5" />
              Konsola
            </button>
          </div>
        </div>

        {/* Core KPI Strip */}
        <div className="mt-4 pt-4 border-t border-slate-800/90 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <div className="rounded-lg border border-slate-800/90 bg-[#080c14] px-3 py-2.5">
            <div className="text-[11px] uppercase tracking-wider text-slate-500">Tryb liczenia</div>
            <div className="mt-1 font-mono text-sm font-semibold text-emerald-300 tabular-nums">
              {data.countingMode}
            </div>
            <div className="mt-0.5 text-[11px] font-mono text-slate-500">
              Rev #{data.deploymentRevision} · Ring-0
            </div>
          </div>

          <div className="rounded-lg border border-slate-800/90 bg-[#080c14] px-3 py-2.5">
            <div className="text-[11px] uppercase tracking-wider text-slate-500">Baza Mitek_1</div>
            <div className="mt-1 font-mono text-sm font-semibold text-slate-100 tabular-nums">
              {data.records.length} reguł
            </div>
            <div className="mt-0.5 text-[11px] font-mono text-slate-500">
              {data.attachmentsCatalogCount} źródeł · Poz. #{data.expansionLevel}
            </div>
          </div>

          <div className="rounded-lg border border-slate-800/90 bg-[#080c14] px-3 py-2.5">
            <div className="text-[11px] uppercase tracking-wider text-slate-500">Ewolucja</div>
            <div className="mt-1 font-mono text-sm font-semibold text-cyan-300 tabular-nums">
              Gen #{data.evolution.generation} · {data.evolution.fitnessPct}%
            </div>
            <div className="mt-0.5 text-[11px] font-mono text-slate-500 truncate">
              {data.evolution.stage}
            </div>
          </div>

          <div className="rounded-lg border border-slate-800/90 bg-[#080c14] px-3 py-2.5">
            <div className="text-[11px] uppercase tracking-wider text-slate-500">Próg P &amp; Pole S</div>
            <div className="mt-1 font-mono text-sm font-semibold text-slate-100 tabular-nums">
              P={data.evolution.activeThresholdP} · S={data.evolution.fieldHorizonS}
            </div>
            <div className="mt-0.5 text-[11px] font-mono text-slate-500">
              Ślad E={data.evolution.cumulativeExpansionE}
            </div>
          </div>

          <div className="rounded-lg border border-slate-800/90 bg-[#080c14] px-3 py-2.5">
            <div className="text-[11px] uppercase tracking-wider text-slate-500">DKA Rezonans λ</div>
            <div className="mt-1 font-mono text-sm font-semibold text-amber-300 tabular-nums">
              λ = {data.vmTelemetry.dkaLambda}
            </div>
            <div className="mt-0.5 text-[11px] font-mono text-slate-500">
              Holografia: {data.vmTelemetry.holographicIdentityVerified ? 'ZWERYFIKOWANA' : 'KOREKTA'}
            </div>
          </div>

          <div className="rounded-lg border border-slate-800/90 bg-[#080c14] px-3 py-2.5">
            <div className="text-[11px] uppercase tracking-wider text-slate-500">Ciśnienie 8D</div>
            <div className="mt-1 font-mono text-sm font-semibold text-slate-100 tabular-nums">
              P={data.vmTelemetry.eightDimPressurePct}% / V={data.vmTelemetry.eightDimVacuumPct}%
            </div>
            <div className="mt-0.5 text-[11px] font-mono text-slate-500">
              Operacje VM: {data.vmCountingOpsCount}
            </div>
          </div>
        </div>
      </section>

      {/* Live Linux_Shadow_SI_VM Telemetry expressed in Abarkus ACSC Pairs */}
      <section className="rounded-xl border border-slate-800 bg-[#0b1019] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2">
            <Activity className="w-4 h-4 text-cyan-400" />
            <h3 className="text-sm font-semibold text-slate-100">
              Telemetria Linux_Shadow_SI_VM w liczeniu Abarkusa (Pary ACSC ⟨x, y | S⟩)
            </h3>
          </div>
          <span className="text-xs font-mono text-slate-500">
            Digest: {data.databaseDigest} · Rewers O(0) aktywny
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2.5">
          {data.vmTelemetry.pairs.map((pair) => {
            const pct = Math.min(100, Math.round(pair.ratio * 100));
            return (
              <div
                key={pair.metricId}
                className="rounded-lg border border-slate-800/90 bg-[#080c14] px-3 py-2.5 flex flex-col gap-1.5"
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-medium text-slate-200 truncate">{pair.label}</span>
                  <span
                    className={`font-mono text-[11px] tabular-nums shrink-0 ${
                      pair.snappedToOne ? 'text-emerald-400' : 'text-cyan-300'
                    }`}
                  >
                    {pair.snappedToOne ? 'SKOK 1.0' : `${(pair.ratio * 100).toFixed(1)}%`}
                  </span>
                </div>
                <div className="font-mono text-[11px] text-slate-400 truncate tabular-nums">
                  {pair.abarkusNotation}
                </div>
                <div className="h-1.5 w-full rounded-sm bg-slate-900 overflow-hidden">
                  <div
                    className={`h-full transition-all ${
                      pair.snappedToOne ? 'bg-emerald-400' : 'bg-cyan-400/80'
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Interactive Workbench Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-800 pb-2.5">
        {(
          [
            { id: 'operator', label: 'Kalkulator 𝔸_b & KSA', icon: Calculator },
            { id: 'acsc_dka', label: 'ACSC / DFA & DKA λ', icon: Waves },
            { id: 'meta_pde', label: 'Transpilator L1–L4 & PDE', icon: Layers },
            { id: 'database', label: `Baza Mitek_1 (${data.records.length}) & Załączniki`, icon: Database },
            { id: 'evolution_cpp', label: 'Ewolucja & Kod C++20', icon: Code2 },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              data-testid={`abarkus-tab-${tab.id}`}
              onClick={() => {
                setActiveTab(tab.id);
                if (tab.id === 'evolution_cpp' && cppSource === null) {
                  void handleLoadCpp();
                }
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                active
                  ? 'bg-cyan-500/15 border border-cyan-400/40 text-cyan-100'
                  : 'border border-slate-800 bg-[#0b1019] text-slate-400 hover:text-slate-100 hover:border-slate-700'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: Operator Abarkus 𝔸_b & MGA / KSA */}
      {activeTab === 'operator' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-7 rounded-xl border border-slate-800 bg-[#0b1019] p-4 flex flex-col gap-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-100">
                Operator Abarkus 𝔸_b[E] · Kaptur, BHP i Kod KSA
              </h3>
              <p className="mt-1 text-xs text-slate-400">
                Bezpieczny parser bez eval z ochroną pętli BHP (Ab(Ab(E))=Ab(E)), kolapsem ∅ dla
                dzielenia przez zero oraz natychmiastową redukcją szeregów i całek.
              </p>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleRunOperator();
              }}
              className="flex flex-col sm:flex-row gap-2"
            >
              <input
                type="text"
                data-testid="abarkus-expr-input"
                value={exprInput}
                onChange={(e) => setExprInput(e.target.value)}
                placeholder="Wpisz wyrażenie, np. sum(1/n^2), (97+3)*2, 12/0, sin(t)..."
                className="flex-1 min-w-0 rounded-lg border border-slate-700 bg-[#080c14] px-3 py-2 text-sm font-mono text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-cyan-400"
              />
              <button
                type="submit"
                data-testid="abarkus-eval-submit"
                disabled={busy}
                className="px-4 py-2 rounded-lg border border-cyan-500/40 bg-cyan-500/15 hover:bg-cyan-500/25 text-xs font-semibold text-cyan-100 disabled:opacity-50 cursor-pointer whitespace-nowrap"
              >
                Wykonaj 𝔸_b
              </button>
            </form>

            <div className="flex flex-wrap gap-1.5">
              {OPERATOR_PRESETS.map((preset) => (
                <button
                  key={preset.expr}
                  type="button"
                  disabled={busy}
                  onClick={() => void handleRunOperator(preset.expr)}
                  className="px-2.5 py-1 rounded-md border border-slate-800 bg-[#080c14] hover:border-slate-600 text-[11px] font-mono text-slate-300 hover:text-white cursor-pointer transition-colors"
                >
                  {preset.label}
                </button>
              ))}
            </div>

            {data.lastEval && (
              <div className="rounded-lg border border-slate-800 bg-[#080c14] p-3.5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
                  <span className="text-slate-400">
                    Rodzaj wyniku:{' '}
                    <strong className="text-cyan-300">{data.lastEval.outputKind}</strong>
                  </span>
                  <span className="text-slate-500">
                    Ostrzeżenia BHP: {data.lastEval.bhpWarnings.length} · Rewers:{' '}
                    {data.lastEval.rewersBinaryMatch}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div className="rounded-md border border-slate-800/80 bg-[#0b1019] p-2.5">
                    <div className="text-[11px] text-slate-500">Notacja Abarkusa</div>
                    <div className="mt-1 font-mono text-sm text-emerald-300 break-all">
                      {data.lastEval.abarkusNotation}
                    </div>
                  </div>
                  <div className="rounded-md border border-slate-800/80 bg-[#0b1019] p-2.5">
                    <div className="text-[11px] text-slate-500">Wartość / Kolaps</div>
                    <div className="mt-1 font-mono text-sm text-slate-100 break-all tabular-nums">
                      {data.lastEval.displayResult}
                    </div>
                  </div>
                </div>

                <div className="text-xs font-mono text-slate-300">
                  <span className="text-slate-500">Kaptur Abarkusa:</span> {data.lastEval.hoodNotation}
                </div>
                <div className="text-xs font-mono text-slate-300">
                  <span className="text-slate-500">Magistrala KSA:</span> {data.lastEval.ksaFlowCode}
                </div>
                <div className="text-xs font-mono text-cyan-300/90">
                  <span className="text-slate-500">Certyfikat:</span> {data.lastEval.certificateLabel}
                </div>
                <div className="text-xs text-slate-400">{data.lastEval.explanation}</div>
                {data.lastEval.bhpWarnings.length > 0 && (
                  <div className="text-xs text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded-md px-2.5 py-1.5 space-y-1">
                    {data.lastEval.bhpWarnings.map((warn, idx) => (
                      <div key={idx}>{warn}</div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="lg:col-span-5 rounded-xl border border-slate-800 bg-[#0b1019] p-4 flex flex-col gap-3">
            <h3 className="text-sm font-semibold text-slate-100">
              Metoda Graficzna MGA (Lejek Abarkusa)
            </h3>
            <p className="text-xs text-slate-400">
              Góra przyjmuje wyrażenie wejściowe, środek (A) zagina złożoność i usuwa narzut czasu,
              a dół zwraca czysty wynik lub stan kolapsu.
            </p>
            <pre className="rounded-lg border border-slate-800 bg-[#06090f] p-3.5 text-xs font-mono text-cyan-200 overflow-x-auto leading-relaxed">
              {data.lastEval?.mgaFunnelDiagram ??
                '\\   DANE   /\n \\   E    /\n  \\______/\n     (A)\n      |\n      V\n    WYNIK'}
            </pre>
            <div className="text-xs text-slate-400 space-y-1">
              <div>
                <span className="font-mono text-slate-300">Zasada Idempotentności:</span>{' '}
                Ab(Ab(E)) = Ab(E)
              </div>
              <div>
                <span className="font-mono text-slate-300">Zasada Kolapsu:</span> Dzielenie przez
                zero oraz 0^0 zwracają zbiór pusty ∅ bez błędu wyjątku.
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: ACSC / DFA & DKA Resonance Solver */}
      {activeTab === 'acsc_dka' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* ACSC / DFA Simulator */}
          <div className="rounded-xl border border-slate-800 bg-[#0b1019] p-4 flex flex-col gap-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-100">
                Rachunek ACSC ⟨x, y | S⟩, Próg P i Ekspansja DFA
              </h3>
              <p className="mt-1 text-xs text-slate-400">
                Wyznacza dopełnienie y = S − x, aktywuje skok progowy 1.0 gdy x/S ≥ P oraz rozszerza
                horyzont S_nowe w trybie DFA przy x &gt; S.
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              <label className="text-xs text-slate-400 flex flex-col gap-1">
                <span>Sygnał x</span>
                <input
                  type="number"
                  step="any"
                  value={acscX}
                  onChange={(e) => setAcscX(e.target.value)}
                  className="rounded-lg border border-slate-700 bg-[#080c14] px-2.5 py-1.5 font-mono text-sm text-slate-100"
                />
              </label>
              <label className="text-xs text-slate-400 flex flex-col gap-1">
                <span>Pole S</span>
                <input
                  type="number"
                  step="any"
                  value={acscS}
                  onChange={(e) => setAcscS(e.target.value)}
                  className="rounded-lg border border-slate-700 bg-[#080c14] px-2.5 py-1.5 font-mono text-sm text-slate-100"
                />
              </label>
              <label className="text-xs text-slate-400 flex flex-col gap-1">
                <span>Próg P</span>
                <select
                  value={acscP}
                  onChange={(e) => setAcscP(Number(e.target.value))}
                  className="rounded-lg border border-slate-700 bg-[#080c14] px-2.5 py-1.5 font-mono text-sm text-slate-100"
                >
                  <option value={0.8}>0.80 (Luźny)</option>
                  <option value={0.97}>0.97 (Omega 97)</option>
                  <option value={0.995}>0.995 (Rygorystyczny)</option>
                  <option value={0.999}>0.999 (Kwantowy)</option>
                </select>
              </label>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={allowDfa}
                  onChange={(e) => setAllowDfa(e.target.checked)}
                  className="rounded border-slate-600 bg-slate-900 accent-cyan-400"
                />
                <span>Zezwól na Ekspansję DFA (S_nowe przy x &gt; S)</span>
              </label>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setAcscX('125');
                    setAcscS('100');
                    setAllowDfa(true);
                    void onAction({
                      action: 'eval',
                      mode: 'acsc',
                      x: 125,
                      S: 100,
                      thresholdP: acscP,
                      allowDfaExpansion: true,
                    });
                  }}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-xs text-slate-200 cursor-pointer"
                >
                  Test DFA (125 &gt; 100)
                </button>
                <button
                  type="button"
                  data-testid="abarkus-acsc-run"
                  disabled={busy}
                  onClick={() => void handleRunAcsc()}
                  className="px-3.5 py-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/15 hover:bg-cyan-500/25 text-xs font-semibold text-cyan-100 cursor-pointer"
                >
                  Oblicz ACSC
                </button>
              </div>
            </div>

            {data.lastAcsc && (
              <div className="rounded-lg border border-slate-800 bg-[#080c14] p-3.5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-xs">
                  <span className="text-emerald-300">
                    𝔸_b⟨{data.lastAcsc.inputX}, {data.lastAcsc.complementY} |{' '}
                    {data.lastAcsc.activeFieldS}⟩ ⇒ {data.lastAcsc.effectiveOutput}
                  </span>
                  <span className="text-slate-400">
                    {data.lastAcsc.paradoxDetected
                      ? 'PARADOKS'
                      : data.lastAcsc.fieldExpanded
                        ? 'EKSPANSJA DFA'
                        : data.lastAcsc.mode}
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs font-mono tabular-nums">
                  <div className="rounded border border-slate-800/80 bg-[#0b1019] p-2">
                    <div className="text-slate-500 text-[10px]">Dopełnienie y</div>
                    <div className="text-slate-100">{data.lastAcsc.complementY}</div>
                  </div>
                  <div className="rounded border border-slate-800/80 bg-[#0b1019] p-2">
                    <div className="text-slate-500 text-[10px]">Pole S (po DFA)</div>
                    <div className="text-cyan-300">{data.lastAcsc.activeFieldS}</div>
                  </div>
                  <div className="rounded border border-slate-800/80 bg-[#0b1019] p-2">
                    <div className="text-slate-500 text-[10px]">Ślad E / Wynik</div>
                    <div className="text-emerald-300">
                      {data.lastAcsc.expansionTraceE} / {data.lastAcsc.effectiveOutput}
                    </div>
                  </div>
                </div>

                {/* 12-point Stroboscopic Wave Clock */}
                <div>
                  <div className="flex items-center justify-between text-[11px] font-mono text-slate-400 mb-1.5">
                    <span>Zegar Stroboskopowy Fali x(t) vs y(t)</span>
                    <span>{data.lastAcsc.stroboscopicTicksCount}/12 skoków</span>
                  </div>
                  <div className="grid grid-cols-12 gap-1 items-end h-20 pt-2">
                    {data.lastAcsc.waveClockPoints.map((pt) => {
                      const heightPct = Math.max(8, Math.min(100, Math.round(pt.ratio * 100)));
                      return (
                        <div key={pt.step} className="flex flex-col items-center gap-1 h-full justify-end">
                          <div
                            title={`Takt ${pt.step}: x=${pt.signalX}, y=${pt.complementY}, ratio=${pt.ratio}`}
                            className={`w-full rounded-t-sm ${
                              pt.stroboscopicSnap ? 'bg-emerald-400' : 'bg-cyan-500/70'
                            }`}
                            style={{ height: `${heightPct}%` }}
                          />
                          <span className="text-[9px] font-mono text-slate-500 tabular-nums">
                            {pt.step}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* DKA Forced Resonance Solver */}
          <div className="rounded-xl border border-slate-800 bg-[#0b1019] p-4 flex flex-col gap-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-100">
                Dynamiczna Korekta Abarkusa (DKA): (LHS / RHS) · λ = 1
              </h3>
              <p className="mt-1 text-xs text-slate-400">
                Iteracyjny wymuszacz rezonansu z automatycznym ograniczeniem kroku Lapunowa (0 &lt; η
                &lt; 1.75 / |LHS/RHS|), gwarantujący zbieżność bez dywergencji.
              </p>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <label className="text-xs text-slate-400 flex flex-col gap-1">
                <span>LHS</span>
                <input
                  type="number"
                  step="any"
                  value={dkaLhs}
                  onChange={(e) => setDkaLhs(e.target.value)}
                  className="rounded-lg border border-slate-700 bg-[#080c14] px-2.5 py-1.5 font-mono text-sm text-slate-100"
                />
              </label>
              <label className="text-xs text-slate-400 flex flex-col gap-1">
                <span>RHS</span>
                <input
                  type="number"
                  step="any"
                  value={dkaRhs}
                  onChange={(e) => setDkaRhs(e.target.value)}
                  className="rounded-lg border border-slate-700 bg-[#080c14] px-2.5 py-1.5 font-mono text-sm text-slate-100"
                />
              </label>
              <label className="text-xs text-slate-400 flex flex-col gap-1">
                <span>Krok η</span>
                <input
                  type="number"
                  step="0.05"
                  value={dkaEta}
                  onChange={(e) => setDkaEta(e.target.value)}
                  className="rounded-lg border border-slate-700 bg-[#080c14] px-2.5 py-1.5 font-mono text-sm text-slate-100"
                />
              </label>
            </div>

            <div className="flex items-center justify-end">
              <button
                type="button"
                data-testid="abarkus-dka-run"
                disabled={busy}
                onClick={() => void handleRunDka()}
                className="px-3.5 py-1.5 rounded-lg border border-amber-500/40 bg-amber-500/15 hover:bg-amber-500/25 text-xs font-semibold text-amber-100 cursor-pointer"
              >
                Wymuś Rezonans DKA
              </button>
            </div>

            {data.lastDka && (
              <div className="rounded-lg border border-slate-800 bg-[#080c14] p-3.5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-xs">
                  <span className={data.lastDka.ok ? 'text-emerald-300' : 'text-rose-400'}>
                    λ = {data.lastDka.finalLambda} · Rezonans = {data.lastDka.finalResonance}
                  </span>
                  <span className="text-slate-400">
                    η_efektywne={data.lastDka.stabilizedEta}{' '}
                    {data.lastDka.etaClamped ? '(Stłumione Lapunowem)' : '(Stabilne)'}
                  </span>
                </div>
                <p className="text-xs text-slate-400">{data.lastDka.summary}</p>
                {data.lastDka.trace.length > 0 && (
                  <div className="max-h-36 overflow-y-auto border border-slate-800/80 rounded-md">
                    <table className="w-full text-[11px] font-mono tabular-nums text-left">
                      <thead className="bg-[#0b1019] text-slate-500 sticky top-0">
                        <tr>
                          <th className="px-2 py-1">Krok</th>
                          <th className="px-2 py-1">λ</th>
                          <th className="px-2 py-1">(LHS/RHS)·λ</th>
                          <th className="px-2 py-1">Błąd Δ</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/60 text-slate-300">
                        {data.lastDka.trace.slice(0, 10).map((st) => (
                          <tr key={st.step}>
                            <td className="px-2 py-1 text-slate-500">#{st.step}</td>
                            <td className="px-2 py-1 text-amber-300">{st.lambda}</td>
                            <td className="px-2 py-1 text-emerald-300">{st.resonanceProduct}</td>
                            <td className="px-2 py-1 text-slate-400">{st.errorResidual}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: Cross-Domain Meta-Template Transpiler & Hybrid PDE */}
      {activeTab === 'meta_pde' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-7 rounded-xl border border-slate-800 bg-[#0b1019] p-4 flex flex-col gap-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-100">
                Transpilator Rzeczywistości · Meta-Szablony &amp; Kaskada L4 → L1
              </h3>
              <p className="mt-1 text-xs text-slate-400">
                Kompiluje jeden matematyczny wzorzec na 6 domen (Fizyka, Informatyka, Ekonomia,
                Psychologia, Socjologia, Biologia) z pełną kaskadą Logosemantyki L1–L4.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <label className="text-xs text-slate-400 flex flex-col gap-1">
                <span>Meta-Szablon</span>
                <select
                  value={metaTemplate}
                  onChange={(e) =>
                    setMetaTemplate(
                      e.target.value as
                        | 'RESISTANCE'
                        | 'EROSION'
                        | 'HYBRID_PDE'
                        | 'DENSITY_ARCHIMEDES'
                    )
                  }
                  className="rounded-lg border border-slate-700 bg-[#080c14] px-2.5 py-1.5 text-xs text-slate-100"
                >
                  {TEMPLATE_OPTIONS.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="text-xs text-slate-400 flex flex-col gap-1">
                <span>Domena docelowa</span>
                <select
                  value={metaDomain}
                  onChange={(e) => setMetaDomain(e.target.value as Mitek1AbarkusDomainTarget)}
                  className="rounded-lg border border-slate-700 bg-[#080c14] px-2.5 py-1.5 text-xs text-slate-100"
                >
                  {DOMAIN_OPTIONS.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <label className="text-xs text-slate-400 flex flex-col gap-1">
                <span>Parametr A</span>
                <input
                  type="number"
                  step="any"
                  value={metaA}
                  onChange={(e) => setMetaA(e.target.value)}
                  className="rounded-lg border border-slate-700 bg-[#080c14] px-2.5 py-1.5 font-mono text-sm text-slate-100"
                />
              </label>
              <label className="text-xs text-slate-400 flex flex-col gap-1">
                <span>Parametr B</span>
                <input
                  type="number"
                  step="any"
                  value={metaB}
                  onChange={(e) => setMetaB(e.target.value)}
                  className="rounded-lg border border-slate-700 bg-[#080c14] px-2.5 py-1.5 font-mono text-sm text-slate-100"
                />
              </label>
              <label className="text-xs text-slate-400 flex flex-col gap-1">
                <span>Parametr C / t</span>
                <input
                  type="number"
                  step="any"
                  value={metaC}
                  onChange={(e) => setMetaC(e.target.value)}
                  className="rounded-lg border border-slate-700 bg-[#080c14] px-2.5 py-1.5 font-mono text-sm text-slate-100"
                />
              </label>
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                data-testid="abarkus-meta-run"
                disabled={busy}
                onClick={() => void handleRunMeta()}
                className="px-3.5 py-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/15 hover:bg-cyan-500/25 text-xs font-semibold text-cyan-100 cursor-pointer"
              >
                Transpiluj Meta-Szablon
              </button>
            </div>

            {data.lastMetaTemplate && (
              <div className="rounded-lg border border-slate-800 bg-[#080c14] p-3.5 space-y-2.5">
                <div className="font-mono text-xs text-emerald-300">
                  {data.lastMetaTemplate.compiledExpression}
                </div>
                <div className="text-[11px] text-slate-400">
                  Strażnik: {data.lastMetaTemplate.boundedSafeguard}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {data.lastMetaTemplate.variableBindings.map((vb) => (
                    <div
                      key={vb.symbol}
                      className="rounded border border-slate-800/80 bg-[#0b1019] p-2 text-xs"
                    >
                      <div className="font-mono text-cyan-300">
                        {vb.symbol} = {vb.value}
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5">{vb.domainMeaning}</div>
                    </div>
                  ))}
                </div>
                <div className="pt-2 border-t border-slate-800/80 space-y-1 text-xs font-mono text-slate-300">
                  <div>{data.lastMetaTemplate.l1ToL4Cascade.l4Intent}</div>
                  <div>{data.lastMetaTemplate.l1ToL4Cascade.l3Sequence}</div>
                  <div>{data.lastMetaTemplate.l1ToL4Cascade.l2Process}</div>
                  <div className="text-emerald-300">
                    {data.lastMetaTemplate.l1ToL4Cascade.l1Manifestation} · Pamięć Γ=
                    {data.lastMetaTemplate.l1ToL4Cascade.memoryGamma}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Hybrid Penetration PDE */}
          <div className="lg:col-span-5 rounded-xl border border-slate-800 bg-[#0b1019] p-4 flex flex-col gap-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-100">
                Hybrydowe Równanie Penetracji (PDE + Strażnik CFL)
              </h3>
              <p className="mt-1 text-xs font-mono text-slate-400">
                ∂u/∂t = −a · ∂u/∂x + D · ∂²u/∂x²
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <label className="text-xs text-slate-400 flex flex-col gap-1">
                <span>Adwekcja a</span>
                <input
                  type="number"
                  step="0.1"
                  value={pdeA}
                  onChange={(e) => setPdeA(e.target.value)}
                  className="rounded-lg border border-slate-700 bg-[#080c14] px-2.5 py-1.5 font-mono text-sm text-slate-100"
                />
              </label>
              <label className="text-xs text-slate-400 flex flex-col gap-1">
                <span>Dyfuzja D</span>
                <input
                  type="number"
                  step="0.05"
                  value={pdeD}
                  onChange={(e) => setPdeD(e.target.value)}
                  className="rounded-lg border border-slate-700 bg-[#080c14] px-2.5 py-1.5 font-mono text-sm text-slate-100"
                />
              </label>
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleRunPde()}
                className="px-3.5 py-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/15 hover:bg-emerald-500/25 text-xs font-semibold text-emerald-100 cursor-pointer"
              >
                Symuluj krok PDE
              </button>
            </div>

            {data.lastPde && (
              <div className="rounded-lg border border-slate-800 bg-[#080c14] p-3.5 space-y-3">
                <div className="flex flex-wrap justify-between gap-2 text-xs font-mono">
                  <span className="text-cyan-300">
                    CFL={data.lastPde.cflNumber} · D_num={data.lastPde.diffusionNumber}
                  </span>
                  <span className="text-emerald-300">
                    {data.lastPde.stable ? 'STABILNE CFL' : 'SKORYGOWANE'}
                  </span>
                </div>
                <div className="grid grid-cols-10 gap-1 items-end h-24 pt-2">
                  {data.lastPde.gridAfter.slice(0, 10).map((val, idx) => {
                    const h = Math.max(6, Math.min(100, Math.round(val * 100)));
                    return (
                      <div key={idx} className="flex flex-col items-center gap-1 h-full justify-end">
                        <div
                          title={`x=${idx}: u=${val}`}
                          className="w-full rounded-t-sm bg-cyan-400/80"
                          style={{ height: `${h}%` }}
                        />
                        <span className="text-[9px] font-mono text-slate-500 tabular-nums">
                          {idx}
                        </span>
                      </div>
                    );
                  })}
                </div>
                <p className="text-xs text-slate-400">{data.lastPde.summary}</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: Mitek_1 Mega-Database & 64 Attachments Catalog */}
      {activeTab === 'database' && (
        <div className="flex flex-col gap-4">
          {/* Search + 7-Pillar Filter Bar */}
          <div className="rounded-xl border border-slate-800 bg-[#0b1019] p-4 flex flex-col gap-3">
            <div className="flex flex-col sm:flex-row gap-2.5 sm:items-center justify-between">
              <div className="relative flex-1 min-w-0">
                <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={dbQuery}
                  onChange={(e) => setDbQuery(e.target.value)}
                  placeholder="Szukaj w bazie Mitek_1 Abarkus (kod, wzór, korekta, filar)..."
                  className="w-full rounded-lg border border-slate-700 bg-[#080c14] pl-9 pr-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
                />
              </div>
              <span className="text-xs font-mono text-slate-400 shrink-0 tabular-nums">
                Wyświetlono {filteredRecords.length} / {data.records.length} rekordów
              </span>
            </div>

            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setSelectedPillar('ALL')}
                className={`px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                  selectedPillar === 'ALL'
                    ? 'bg-cyan-500/15 border border-cyan-400/40 text-cyan-100'
                    : 'border border-slate-800 bg-[#080c14] text-slate-400 hover:text-slate-200'
                }`}
              >
                Wszystkie ({data.records.length})
              </button>
              {MITEK1_ABARKUS_PILLARS.map((pillar) => (
                <button
                  key={pillar.id}
                  type="button"
                  onClick={() => setSelectedPillar(pillar.id)}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                    selectedPillar === pillar.id
                      ? 'bg-cyan-500/15 border border-cyan-400/40 text-cyan-100'
                      : 'border border-slate-800 bg-[#080c14] text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {pillar.shortLabel} ({pillarCounts[pillar.id] ?? 0})
                </button>
              ))}
            </div>
          </div>

          {/* Records Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {filteredRecords.map((rec) => {
              const isOpen = expandedRecordId === rec.id;
              return (
                <article
                  key={rec.id}
                  className="cv-auto rounded-xl border border-slate-800/85 bg-[#0a0f18] hover:border-slate-700/90 transition-colors p-4 flex flex-col gap-2.5 min-w-0"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-[11px] font-mono text-cyan-400/90 tabular-nums">
                        {rec.code} · {rec.l1ToL4Layer} · {rec.sourceDateLabel}
                      </div>
                      <h4 className="mt-0.5 text-sm font-semibold text-slate-100">{rec.title}</h4>
                    </div>
                    <button
                      type="button"
                      onClick={() => setExpandedRecordId(isOpen ? null : rec.id)}
                      className="text-xs font-mono text-slate-400 hover:text-cyan-300 cursor-pointer shrink-0 transition-colors"
                    >
                      {isOpen ? 'Zwiń' : 'Szczegóły'}
                    </button>
                  </div>

                  <div className="rounded-lg border border-cyan-500/18 bg-[#060b14] px-3 py-2 text-[13.5px] leading-relaxed text-cyan-100 overflow-x-auto">
                    <MathFormulaView
                      latex={normalizePlainFormulaToLatex(rec.formula)}
                      display={false}
                      className="!bg-transparent !px-0 !py-0 !text-emerald-200"
                    />
                  </div>

                  <p className="text-xs text-slate-400 leading-relaxed">{rec.summary}</p>

                  {isOpen && (
                    <div className="pt-2.5 border-t border-slate-800/80 space-y-2 text-xs">
                      <div>
                        <span className="font-semibold text-slate-300">Korekta i ulepszenie: </span>
                        <span className="text-slate-400">{rec.correctionApplied}</span>
                      </div>
                      <div>
                        <span className="font-semibold text-slate-300">Wpływ na Linux_Shadow_SI_VM: </span>
                        <span className="text-slate-400">{rec.vmSystemApplication}</span>
                      </div>
                      <div>
                        <span className="font-semibold text-slate-300">Wpływ na AI &amp; Ewolucję: </span>
                        <span className="text-slate-400">{rec.aiEvolutionImpact}</span>
                      </div>
                      {rec.sourceAssetUrl && (
                        <div className="pt-1">
                          <SafeAssetThumb
                            src={rec.sourceAssetUrl}
                            alt={`Załącznik źródłowy: ${rec.title}`}
                            className="w-full max-h-48 object-contain rounded-lg border border-slate-800 bg-black"
                          />
                        </div>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </div>

          {/* Add Custom Record Form */}
          <form
            onSubmit={handleAddRecord}
            className="rounded-xl border border-slate-800 bg-[#0b1019] p-4 flex flex-col gap-3"
          >
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
              <Plus className="w-4 h-4 text-cyan-400" />
              Dodaj własną regułę do bazy Mitek_1 Abarkus
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <input
                type="text"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="Tytuł reguły..."
                className="rounded-lg border border-slate-700 bg-[#080c14] px-3 py-1.5 text-xs text-slate-100"
              />
              <select
                value={newPillar}
                onChange={(e) => setNewPillar(e.target.value as Mitek1AbarkusPillar)}
                className="rounded-lg border border-slate-700 bg-[#080c14] px-3 py-1.5 text-xs text-slate-100"
              >
                {MITEK1_ABARKUS_PILLARS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={newFormula}
                onChange={(e) => setNewFormula(e.target.value)}
                placeholder="Wzór, np. 𝔸_b[x + y] → S"
                className="rounded-lg border border-slate-700 bg-[#080c14] px-3 py-1.5 text-xs font-mono text-slate-100"
              />
            </div>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                type="text"
                value={newSummary}
                onChange={(e) => setNewSummary(e.target.value)}
                placeholder="Krótki opis zastosowania dla AI i Linux_Shadow_SI_VM..."
                className="flex-1 rounded-lg border border-slate-700 bg-[#080c14] px-3 py-1.5 text-xs text-slate-100"
              />
              <button
                type="submit"
                disabled={busy || !newTitle.trim() || !newFormula.trim()}
                className="px-4 py-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/15 hover:bg-cyan-500/25 text-xs font-semibold text-cyan-100 disabled:opacity-50 cursor-pointer whitespace-nowrap"
              >
                Zapisz w bazie Mitek_1
              </button>
            </div>
          </form>

          {/* Featured Source Attachments Gallery (from the 64 uploaded screenshots) */}
          <section className="rounded-xl border border-slate-800 bg-[#0b1019] p-4">
            <div className="flex items-center justify-between gap-2 mb-3">
              <h3 className="text-sm font-semibold text-slate-100">
                Katalog załączników źródłowych ({FEATURED_ABARKUS_ATTACHMENTS.length} z{' '}
                {data.attachmentsCatalogCount} zindeksowanych)
              </h3>
              <span className="text-xs font-mono text-slate-500">Mitek_1 Archive</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
              {FEATURED_ABARKUS_ATTACHMENTS.map((att) => (
                <figure
                  key={att.id}
                  className="rounded-lg border border-slate-800 bg-[#080c14] p-2 flex flex-col gap-1.5"
                >
                  <SafeAssetThumb
                    src={att.assetUrl}
                    alt={att.caption}
                    className="w-full h-28 object-cover rounded border border-slate-800/80 bg-black"
                  />
                  <figcaption className="text-[11px] text-slate-400 leading-snug line-clamp-2">
                    {att.caption}
                  </figcaption>
                </figure>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* TAB 5: Autotelic Evolution & C++20 Ultimate-Core v55.0 */}
      {activeTab === 'evolution_cpp' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-6 rounded-xl border border-slate-800 bg-[#0b1019] p-4 flex flex-col gap-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-slate-100">
                  Osie Ewolucji Abarkusa · Gen #{data.evolution.generation}
                </h3>
                <p className="text-xs font-mono text-slate-400 mt-0.5">
                  Wskaźnik Peak: {data.evolution.peakBestStatePointer} · Fitness{' '}
                  {data.evolution.fitnessPct}%
                </p>
              </div>
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            </div>

            <div className="space-y-3">
              {data.evolution.axes.map((axis) => (
                <div key={axis.id} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-200 font-medium">{axis.label}</span>
                    <span className="font-mono text-cyan-300 tabular-nums">{axis.scorePct}%</span>
                  </div>
                  <div className="h-1.5 w-full rounded-sm bg-slate-900 overflow-hidden">
                    <div
                      className="h-full bg-emerald-400/85 transition-all"
                      style={{ width: `${Math.min(100, axis.scorePct)}%` }}
                    />
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {axis.activeMechanism} (+{axis.deltaLastCycle}%)
                  </div>
                </div>
              ))}
            </div>

            <div className="pt-3 border-t border-slate-800/80">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                Historia generacji
              </h4>
              <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
                {data.evolution.history.map((ev) => (
                  <div
                    key={ev.id}
                    className="rounded-lg border border-slate-800/80 bg-[#080c14] p-2.5 text-xs"
                  >
                    <div className="flex items-center justify-between font-mono text-[11px] text-cyan-300">
                      <span>
                        Gen #{ev.generation} · S: {ev.fieldSBefore} → {ev.fieldSAfter}
                      </span>
                      <span className="text-emerald-400">{ev.fitnessPctAfter}%</span>
                    </div>
                    <div className="mt-1 text-slate-300">{ev.summary}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 flex flex-col gap-4">
            {/* Autonomous Usage Log */}
            <div className="rounded-xl border border-slate-800 bg-[#0b1019] p-4 flex flex-col gap-2.5">
              <h3 className="text-sm font-semibold text-slate-100">
                Dziennik użycia Abarkusa (AI A97-Omega &amp; Linux_Shadow_SI_VM)
              </h3>
              <div className="space-y-1.5 max-h-48 overflow-y-auto">
                {data.usageSamples.slice(0, 8).map((sample) => (
                  <div
                    key={sample.id}
                    className="rounded-md border border-slate-800/80 bg-[#080c14] px-2.5 py-2 text-xs font-mono"
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="text-cyan-300">{sample.actor}</span>
                      <span className="text-emerald-300 truncate">{sample.abarkusResult}</span>
                    </div>
                    <div className="text-slate-400 truncate mt-0.5">{sample.expression}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* C++20 Ultimate-Core v55.0 Viewer */}
            <div className="rounded-xl border border-slate-800 bg-[#0b1019] p-4 flex flex-col gap-2.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-slate-100">
                    Kod referencyjny C++20 (Ultimate-Core v55.0)
                  </h3>
                  <div className="text-[11px] font-mono text-slate-500">{data.cppSourcePath}</div>
                </div>
                <button
                  type="button"
                  onClick={() => void handleLoadCpp()}
                  disabled={cppLoading}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-slate-700 bg-slate-900 hover:bg-slate-800 text-xs text-slate-200 cursor-pointer"
                >
                  <RefreshCw className={`w-3 h-3 ${cppLoading ? 'animate-spin' : ''}`} />
                  Odśwież C++20
                </button>
              </div>
              <pre className="rounded-lg border border-slate-800 bg-[#06090f] p-3 text-[11px] font-mono text-slate-300 max-h-72 overflow-auto leading-relaxed">
                {cppSource ??
                  (cppLoading
                    ? 'Ładowanie wygenerowanego modułu C++20 Ultimate-Core v55.0...'
                    : 'Kliknij „Odśwież C++20”, aby wczytać bieżący kod źródłowy.')}
              </pre>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
