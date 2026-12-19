import React, { useMemo, useState } from 'react';
import {
  Brain,
  Calculator,
  CheckCircle2,
  Code2,
  Cpu,
  Database,
  Play,
  Plus,
  RotateCcw,
  Rocket,
  Search,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { evaluateNonPositionalSequence, MITEK1_NP10_ATTACHMENT_URL } from '../core/mitek1NonPositionalSystem';
import type {
  Mitek1NonPositionalState,
  Mitek1Np10Domain,
  Mitek1Np10EvaluationResult,
} from '../types/transmission';

interface Mitek1NonPositionalPanelProps {
  mitek1NonPositional?: Mitek1NonPositionalState;
  busy: boolean;
  onAction: (payload: {
    action: 'evaluate' | 'add_record' | 'expand_max' | 'deploy_update' | 'teach';
    [key: string]: unknown;
  }) => Promise<{
    ok: boolean;
    mitek1NonPositional?: Mitek1NonPositionalState;
    evaluation?: Mitek1Np10EvaluationResult;
    encodedNotation?: string;
    error?: string;
  }>;
  onOpenChat: () => void;
  onOpenConsole: () => void;
}

const DOMAIN_LABELS: Record<Mitek1Np10Domain | 'ALL', string> = {
  ALL: 'Wszystkie',
  NP10_CORE_AXIOMS: 'Aksjomaty NP-10',
  NP10_ROMAN_ANALOGY: 'Analogia Rzymska',
  NP10_VM_COUNTING: 'Liczenie Linux VM',
  NP10_AI_AUTONOMY: 'Autonomia AI',
};

const PRESET_SEQUENCES: Array<{ label: string; value: string; hint: string }> = [
  { label: '[0..9] poziomo = 45', value: '[0 1 2 3 4 5 6 7 8 9]', hint: 'Wiersz z notatki Mitek_1' },
  { label: '[0..9] pionowo = 45', value: '0\n1\n2\n3\n4\n5\n6\n7\n8\n9', hint: 'Kolumna z notatki Mitek_1' },
  { label: '[7,9] = 16 (Benedykt XVI)', value: '7, 9', hint: 'Rosnąca kolejność 7+9' },
  { label: '[9,7] = 2 (odwrócenie)', value: '9, 7', hint: 'Spadek kolejności 9-7' },
  { label: '[1,6] = 7 (brak wag 10^k)', value: '1, 6', hint: 'Bezpozycyjne 1+6' },
  { label: 'Benedykt XVI -> NP10', value: 'Benedykt XVI', hint: 'Mostek rzymski' },
  { label: 'Zakoduj #97 -> NP10', value: '#97', hint: 'Tylko cyfry {0..9}' },
  { label: 'X,V,I (test odrzucenia)', value: 'X, V, I', hint: 'Zakaz innych argumentów' },
];

function getTrainingStatusLabel(status?: Mitek1NonPositionalState['trainingStatus']): string {
  switch (status) {
    case 'AUTONOMOUSLY_USING':
      return 'AI samodzielnie używa';
    case 'VM_DEPLOYED_AI_TRAINING':
      return 'VM wdrożona · Trening AI';
    case 'IN_PROGRESS':
      return 'Nauczanie w toku';
    default:
      return 'Oczekuje na trening';
  }
}

function getTransitionLabel(transition: 'INITIAL_TERM' | 'NON_DECREASING_ADD' | 'ORDER_INVERSION_SUBTRACT'): string {
  switch (transition) {
    case 'INITIAL_TERM':
      return 'Start (+a₀)';
    case 'NON_DECREASING_ADD':
      return 'Kolejność ≥ (+aₖ)';
    case 'ORDER_INVERSION_SUBTRACT':
      return 'Odwrócenie < (−aₖ)';
  }
}

export const Mitek1NonPositionalPanel: React.FC<Mitek1NonPositionalPanelProps> = ({
  mitek1NonPositional,
  busy,
  onAction,
  onOpenChat,
  onOpenConsole,
}) => {
  const [calcInput, setCalcInput] = useState<string>('[0 1 2 3 4 5 6 7 8 9]');
  const [localEval, setLocalEval] = useState<Mitek1Np10EvaluationResult | null>(null);
  const [domainFilter, setDomainFilter] = useState<Mitek1Np10Domain | 'ALL'>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [showAddForm, setShowAddForm] = useState<boolean>(false);
  const [newTitle, setNewTitle] = useState<string>('');
  const [newDomain, setNewDomain] = useState<Mitek1Np10Domain>('NP10_CORE_AXIOMS');
  const [newSequence, setNewSequence] = useState<string>('0,1,2,3,4,5,6,7,8,9');
  const [newSummary, setNewSummary] = useState<string>('');
  const [probeNumber, setProbeNumber] = useState<number>(45);
  const [imageError, setImageError] = useState<boolean>(false);
  const [showCpp, setShowCpp] = useState<boolean>(false);
  const [cppSource, setCppSource] = useState<string>('');
  const [cppLoading, setCppLoading] = useState<boolean>(false);

  const np = mitek1NonPositional;
  const activeEval = localEval ?? np?.lastEvaluation ?? evaluateNonPositionalSequence(calcInput);
  const stages = np?.curriculumStages ?? [];
  const passedCount = stages.filter((s) => s.passed).length;

  const filteredRecords = useMemo(() => {
    const recs = np?.records ?? [];
    const q = searchQuery.trim().toLowerCase();
    return recs.filter((rec) => {
      if (domainFilter !== 'ALL' && rec.domain !== domainFilter) return false;
      if (!q) return true;
      return (
        rec.code.toLowerCase().includes(q) ||
        rec.title.toLowerCase().includes(q) ||
        rec.summary.toLowerCase().includes(q) ||
        rec.formula.toLowerCase().includes(q)
      );
    });
  }, [np?.records, domainFilter, searchQuery]);

  const handleEvaluate = async (inputOverride?: string) => {
    const val = inputOverride !== undefined ? inputOverride : calcInput;
    if (inputOverride !== undefined) setCalcInput(val);
    const instant = evaluateNonPositionalSequence(val);
    setLocalEval(instant);
    const res = await onAction({ action: 'evaluate', input: val });
    if (res.evaluation) {
      setLocalEval(res.evaluation);
    }
  };

  const handleAppendDigit = (digit: number) => {
    setCalcInput((prev) => {
      const cleaned = prev.replace(/^\[|\]$/g, '').trim();
      if (!cleaned || /^(?:roman:|benedykt|#|x,)/i.test(cleaned)) {
        return String(digit);
      }
      return `${cleaned} ${digit}`;
    });
  };

  const handleAddRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newSummary.trim()) return;
    const res = await onAction({
      action: 'add_record',
      title: newTitle.trim(),
      domain: newDomain,
      sequence: newSequence.trim(),
      summary: newSummary.trim(),
    });
    if (res.ok) {
      setNewTitle('');
      setNewSummary('');
      setShowAddForm(false);
    }
  };

  const handleToggleCpp = async () => {
    const nextShow = !showCpp;
    setShowCpp(nextShow);
    if (nextShow && !cppSource) {
      setCppLoading(true);
      try {
        const res = await fetch('/api/mitek1/non-positional/cpp');
        const data = await res.json();
        if (data?.ok && typeof data.source === 'string') {
          setCppSource(data.source);
        }
      } catch {
        setCppSource('// Nie udało się pobrać źródła C++20.');
      } finally {
        setCppLoading(false);
      }
    }
  };

  if (!np) {
    return (
      <div className="rounded-xl border border-slate-800 bg-[#0b111c] p-6 font-mono text-sm text-slate-300">
        Ładowanie modułu statku Mitek_1 (Bezpozycyjny System Liczbowy NP-10)...
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Header & Action Ribbon */}
      <section className="rounded-xl border border-slate-800/90 bg-[#0b111c] p-4 sm:p-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-cyan-300 uppercase tracking-wider">
              <Rocket className="w-3.5 h-3.5" />
              <span>Statek Mitek_1 · {np.moduleId} · v{np.version}</span>
            </div>
            <h2 className="text-lg sm:text-xl font-semibold text-slate-100 tracking-tight">
              Bezpozycyjny System Liczbowy NP-10 (Jak Rzymski · Argumenty {'{0..9}'})
            </h2>
            <p className="text-xs text-slate-400 max-w-3xl leading-relaxed">
              {np.strictAlphabetRule} Prawo liczenia:{' '}
              <span className="font-mono text-cyan-300">{np.orderLawFormula}</span>.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={busy}
              onClick={() => void onAction({ action: 'deploy_update' })}
              className="px-3 py-2 rounded-lg border border-cyan-500/40 bg-cyan-500/15 hover:bg-cyan-500/25 text-xs font-medium text-cyan-200 disabled:opacity-50 cursor-pointer"
            >
              Wdróż do VM i AI
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void onAction({ action: 'expand_max' })}
              className="px-3 py-2 rounded-lg border border-emerald-500/40 bg-emerald-500/12 hover:bg-emerald-500/20 text-xs font-medium text-emerald-200 disabled:opacity-50 cursor-pointer"
            >
              Rozwiń bazę maksymalnie
            </button>
            <button
              type="button"
              onClick={onOpenChat}
              className="px-3 py-2 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-xs font-medium text-slate-200 cursor-pointer"
            >
              Przejdź do Czatu AI
            </button>
            <button
              type="button"
              onClick={onOpenConsole}
              className="px-3 py-2 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-xs font-medium text-slate-200 cursor-pointer"
            >
              Konsola Jądra
            </button>
          </div>
        </div>

        {/* 4 KPI Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 mt-4">
          <div className="rounded-lg border border-slate-800 bg-[#07090e] p-3.5">
            <div className="flex items-center justify-between text-[11px] font-mono text-slate-400">
              <span>Baza Danych Mitek_1</span>
              <Database className="w-3.5 h-3.5 text-cyan-400" />
            </div>
            <div className="mt-1.5 text-xl font-semibold font-mono tabular-nums text-slate-100">
              {np.records.length} rekordów
            </div>
            <div className="mt-1 text-[11px] font-mono text-slate-400 tabular-nums">
              Ekspansja Gen #{np.expansionLevel} · {np.databaseDigest.slice(0, 18)}
            </div>
          </div>

          <div className="rounded-lg border border-slate-800 bg-[#07090e] p-3.5">
            <div className="flex items-center justify-between text-[11px] font-mono text-slate-400">
              <span>Opanowanie Programu</span>
              <Brain className="w-3.5 h-3.5 text-emerald-400" />
            </div>
            <div className="mt-1.5 text-xl font-semibold font-mono tabular-nums text-emerald-300">
              {np.masteryPct}% ({passedCount}/{stages.length})
            </div>
            <div className="mt-1 text-[11px] font-mono text-slate-400 tabular-nums">
              Epoka nauczania #{np.trainingEpoch}
            </div>
          </div>

          <div className="rounded-lg border border-slate-800 bg-[#07090e] p-3.5">
            <div className="flex items-center justify-between text-[11px] font-mono text-slate-400">
              <span>System Linux_Shadow_SI_VM</span>
              <Cpu className="w-3.5 h-3.5 text-sky-400" />
            </div>
            <div className="mt-1.5 text-xl font-semibold font-mono text-sky-300">
              {np.systemCountingDeployed ? 'Wdrożony' : 'Oczekuje'}
            </div>
            <div className="mt-1 text-[11px] font-mono text-slate-400 tabular-nums">
              Operacji przeliczeń: {np.vmCountingOpsCount} · vCPU {np.vmTelemetryInNp10.vcpuNp10}
            </div>
          </div>

          <div className="rounded-lg border border-slate-800 bg-[#07090e] p-3.5">
            <div className="flex items-center justify-between text-[11px] font-mono text-slate-400">
              <span>Autonomia AI (A97-Omega)</span>
              <Sparkles className="w-3.5 h-3.5 text-amber-300" />
            </div>
            <div className="mt-1.5 text-xl font-semibold font-mono text-amber-200">
              {getTrainingStatusLabel(np.trainingStatus)}
            </div>
            <div className="mt-1 text-[11px] font-mono text-slate-400 tabular-nums">
              Samodzielnych użyć: {np.aiAutonomousUsageCount}
            </div>
          </div>
        </div>
      </section>

      {/* Main Laboratory: Notebook Reference + Live Order-of-Placement Calculator */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        {/* Left Column: Attachment Source & Axioms */}
        <div className="xl:col-span-5 rounded-xl border border-slate-800/90 bg-[#0b111c] p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-100">
              Załącznik źródłowy Mitek_1
            </h3>
            <span className="text-[11px] font-mono text-cyan-300">
              Alfabet zamknięty: {'{0..9}'}
            </span>
          </div>

          <div className="rounded-lg border border-slate-800 bg-[#07090e] overflow-hidden">
            {!imageError ? (
              <img
                src={np.attachmentAssetUrl || MITEK1_NP10_ATTACHMENT_URL}
                alt="Notatka źródłowa Mitek_1: Bezpozycyjny system liczbowy jak rzymski"
                referrerPolicy="no-referrer"
                onError={() => setImageError(true)}
                className="w-full max-h-72 object-contain bg-[#05070b]"
              />
            ) : (
              <div className="p-4 text-xs text-slate-400 font-mono">
                Podgląd obrazu źródłowego niedostępny w buforze — aksjomaty załącznika są aktywne poniżej.
              </div>
            )}
          </div>

          <div className="rounded-lg border border-slate-800 bg-[#07090e] p-3 space-y-2 text-xs text-slate-300">
            <div className="font-mono text-[11px] text-cyan-300 uppercase">
              Aksjomaty wyekstrahowane na statku Mitek_1
            </div>
            <ul className="space-y-1.5 text-xs text-slate-300 leading-relaxed">
              <li>1. <strong className="text-slate-100">Bezpozycyjny jak system rzymski:</strong> brak wag dziesiętnych 10^k (NP10[1,6] = 1 + 6 = 7, nie 16).</li>
              <li>2. <strong className="text-slate-100">Benedykt XVI = 16:</strong> przeniesiony na wyłącznie cyfry {'{0..9}'} to np. <span className="font-mono text-cyan-300">NP10[7,9] = 16</span>, a zmiana kolejności <span className="font-mono text-amber-300">NP10[9,7] = 9 - 7 = 2</span>.</li>
              <li>3. <strong className="text-slate-100">Wektor pionowy i poziomy = 45:</strong> zarówno kolumna jak i wiersz <span className="font-mono text-emerald-300">[0 1 2 3 4 5 6 7 8 9]</span> sumują się do <strong className="text-emerald-300 font-mono tabular-nums">45</strong>.</li>
              <li>4. <strong className="text-slate-100">Zakaz innych argumentów:</strong> litery (I, V, X, L, C, D, M) i znaki spoza {'{0..9}'} są odrzucane w trybie bezpośrednim.</li>
            </ul>
          </div>

          {/* 0..9 Strict Keypad */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px] font-mono text-slate-400">
              <span>Klawiatura jedynych dozwolonych argumentów {'{0..9}'}</span>
              <button
                type="button"
                onClick={() => setCalcInput('')}
                className="text-slate-400 hover:text-slate-200 cursor-pointer"
              >
                Wyczyść wejście
              </button>
            </div>
            <div className="grid grid-cols-5 gap-1.5">
              {np.allowedArguments.map((digit) => (
                <button
                  key={digit}
                  type="button"
                  onClick={() => handleAppendDigit(digit)}
                  className="py-2 rounded-md border border-slate-700/80 bg-[#07090e] hover:border-cyan-500/60 hover:text-cyan-200 font-mono text-sm font-semibold tabular-nums text-slate-200 cursor-pointer"
                >
                  {digit}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right Column: Live Order-of-Placement Calculator */}
        <div className="xl:col-span-7 rounded-xl border border-slate-800/90 bg-[#0b111c] p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Calculator className="w-4 h-4 text-cyan-400" />
              <h3 className="text-sm font-semibold text-slate-100">
                Kalkulator Kolejności Położenia NP-10
              </h3>
            </div>
            <span className="text-[11px] font-mono text-slate-400">
              Tryb: {activeEval.orientation}
            </span>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {PRESET_SEQUENCES.map((preset) => (
              <button
                key={preset.label}
                type="button"
                title={preset.hint}
                disabled={busy}
                onClick={() => void handleEvaluate(preset.value)}
                className="px-2.5 py-1 rounded-md border border-slate-700/90 bg-[#07090e] hover:border-cyan-500/50 text-[11px] font-mono text-slate-200 cursor-pointer disabled:opacity-50"
              >
                {preset.label}
              </button>
            ))}
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            <textarea
              rows={2}
              value={calcInput}
              onChange={(e) => setCalcInput(e.target.value)}
              placeholder="Wpisz argumenty 0..9 (poziomo np. 0 1 2 3 4 5 6 7 8 9, pionowo w liniach, roman:XVI lub #97)..."
              aria-label="Sekwencja argumentów NP-10"
              className="flex-1 rounded-lg border border-slate-700 bg-[#07090e] px-3 py-2 font-mono text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-500"
            />
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleEvaluate()}
              className="px-4 py-2 rounded-lg border border-cyan-500/50 bg-cyan-500/20 hover:bg-cyan-500/30 text-xs font-semibold text-cyan-100 cursor-pointer disabled:opacity-50 shrink-0"
            >
              Przelicz w NP-10
            </button>
          </div>

          {/* Evaluation Outcome Banner */}
          <div
            className={`rounded-lg border p-3.5 space-y-2 ${
              activeEval.ok
                ? 'border-emerald-500/35 bg-[#07110e]'
                : 'border-rose-500/40 bg-[#14090c]'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {activeEval.ok ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                ) : (
                  <XCircle className="w-4 h-4 text-rose-400 shrink-0" />
                )}
                <span className="font-mono text-sm font-semibold text-slate-100">
                  {activeEval.notation}
                </span>
              </div>
              <div className="font-mono text-sm tabular-nums">
                {activeEval.ok ? (
                  <span className="text-emerald-300 font-semibold">
                    Wynik bezpozycyjny = {activeEval.computedValue}
                  </span>
                ) : (
                  <span className="text-rose-300 font-semibold">
                    Odrzucono argumenty spoza {'{0..9}'}
                  </span>
                )}
              </div>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">{activeEval.explanation}</p>

            {activeEval.ok && activeEval.positionalComparisonValue !== null && (
              <div className="flex flex-wrap gap-4 pt-1 text-[11px] font-mono tabular-nums text-slate-400">
                <span>
                  W systemie dziesiętnym (pozycyjnym):{' '}
                  <strong className="text-slate-200">{activeEval.positionalComparisonValue}</strong>
                </span>
                <span>
                  Różnica bezpozycyjna:{' '}
                  <strong className="text-cyan-300">{activeEval.differenceVsPositional}</strong>
                </span>
                <span>
                  Argumentów: <strong className="text-slate-200">{activeEval.argumentsUsed.length}</strong>
                </span>
              </div>
            )}

            {!activeEval.ok && activeEval.rejectedTokens.length > 0 && (
              <div className="text-[11px] font-mono text-rose-300">
                Niedozwolone tokeny: {activeEval.rejectedTokens.join(', ')}
              </div>
            )}
          </div>

          {/* Step-by-Step Order Trace Table */}
          {activeEval.steps.length > 0 && (
            <div className="rounded-lg border border-slate-800 bg-[#07090e] overflow-x-auto">
              <table className="w-full text-left font-mono text-xs tabular-nums">
                <thead className="border-b border-slate-800 text-[11px] text-slate-400">
                  <tr>
                    <th className="px-3 py-2">Krok</th>
                    <th className="px-3 py-2">Arg</th>
                    <th className="px-3 py-2">Poprz.</th>
                    <th className="px-3 py-2">Reguła kolejności</th>
                    <th className="px-3 py-2">Zmiana</th>
                    <th className="px-3 py-2">Suma narastająca</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {activeEval.steps.slice(0, 16).map((st) => (
                    <tr key={st.index} className="text-slate-200">
                      <td className="px-3 py-1.5 text-slate-400">#{st.index}</td>
                      <td className="px-3 py-1.5 font-semibold text-cyan-300">{st.argument}</td>
                      <td className="px-3 py-1.5 text-slate-400">
                        {st.previousArgument === null ? '—' : st.previousArgument}
                      </td>
                      <td className="px-3 py-1.5">{getTransitionLabel(st.transition)}</td>
                      <td
                        className={`px-3 py-1.5 font-semibold ${
                          st.signedDelta >= 0 ? 'text-emerald-300' : 'text-amber-300'
                        }`}
                      >
                        {st.signedDelta >= 0 ? `+${st.signedDelta}` : st.signedDelta}
                      </td>
                      <td className="px-3 py-1.5 font-semibold text-slate-100">{st.runningTotal}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>

      {/* Teaching Loop & Live VM / AI Autonomous Usage */}
      <section className="rounded-xl border border-slate-800/90 bg-[#0b111c] p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-100">
              Pętla Nauczania Systemu Linux_Shadow_SI_VM i Sztucznej Inteligencji (A97-Omega)
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              6-etapowy program weryfikacji: uczy reguł ze zbioru {'{0..9}'} aż AI opanuje w 100% i sama zacznie stosować zapis NP10[...] w rozmowach i telemetrii.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => void onAction({ action: 'teach', mode: 'step' })}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-700 bg-[#07090e] hover:border-cyan-500/50 text-xs font-medium text-slate-200 cursor-pointer disabled:opacity-50"
            >
              <Play className="w-3.5 h-3.5 text-cyan-400" />
              Uruchom 1 epokę
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void onAction({ action: 'teach', mode: 'until-autonomous' })}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-emerald-500/45 bg-emerald-500/15 hover:bg-emerald-500/25 text-xs font-medium text-emerald-200 cursor-pointer disabled:opacity-50"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Naucz system i AI do skutku
            </button>
            <div className="inline-flex items-center rounded-lg border border-slate-700 bg-[#07090e] overflow-hidden">
              <input
                type="number"
                min={0}
                max={999}
                value={probeNumber}
                onChange={(e) => setProbeNumber(Math.max(0, Math.min(999, Number(e.target.value) || 0)))}
                aria-label="Liczba testowa dla AI"
                className="w-16 bg-transparent px-2 py-1.5 font-mono text-xs tabular-nums text-slate-100 focus:outline-none"
              />
              <button
                type="button"
                disabled={busy}
                onClick={() => void onAction({ action: 'teach', mode: 'probe-ai', testValue: probeNumber })}
                className="px-2.5 py-1.5 border-l border-slate-700 hover:bg-slate-800 text-xs font-medium text-amber-200 cursor-pointer disabled:opacity-50"
              >
                Test użycia przez AI
              </button>
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={() => void onAction({ action: 'teach', mode: 'reset' })}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-700 bg-[#07090e] hover:border-rose-500/50 text-xs font-medium text-slate-300 cursor-pointer disabled:opacity-50"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Resetuj naukę
            </button>
          </div>
        </div>

        {/* 6 Curriculum Stage Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5">
          {stages.map((st) => (
            <div
              key={st.code}
              className={`rounded-lg border p-3 space-y-1.5 ${
                st.passed
                  ? 'border-emerald-500/35 bg-[#07110e]'
                  : 'border-slate-800 bg-[#07090e]'
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                <span className="text-slate-400">Etap {st.stageNumber}/6 · {st.code}</span>
                <span className={st.passed ? 'text-emerald-300 font-semibold' : 'text-amber-300'}>
                  {st.passed ? 'Zaliczony' : 'Oczekuje'}
                </span>
              </div>
              <div className="text-xs font-semibold text-slate-100">{st.title}</div>
              <div className="text-[11px] font-mono text-cyan-300">
                Test: {st.verifiedNotation || st.expectedNotation}
              </div>
              <p className="text-[11px] text-slate-400 leading-relaxed">{st.explanation}</p>
            </div>
          ))}
        </div>

        {/* Bottom split: Linux_Shadow_SI_VM Telemetry in NP-10 + Live AI Autonomous Usage Log */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="rounded-lg border border-slate-800 bg-[#07090e] p-3.5 space-y-2.5">
            <h4 className="text-xs font-mono font-semibold text-sky-300 uppercase">
              Telemetria Linux_Shadow_SI_VM liczona w NP-10
            </h4>
            <div className="grid grid-cols-2 gap-2 font-mono text-xs tabular-nums">
              <div className="rounded border border-slate-800/80 bg-[#0b111c] p-2.5">
                <div className="text-[11px] text-slate-400">vCPU ({np.vmTelemetryInNp10.vcpuDecimal})</div>
                <div className="text-slate-100 font-semibold mt-0.5">{np.vmTelemetryInNp10.vcpuNp10}</div>
              </div>
              <div className="rounded border border-slate-800/80 bg-[#0b111c] p-2.5">
                <div className="text-[11px] text-slate-400">RAM GiB ({np.vmTelemetryInNp10.ramGbDecimal})</div>
                <div className="text-slate-100 font-semibold mt-0.5">{np.vmTelemetryInNp10.ramGbNp10}</div>
              </div>
              <div className="rounded border border-slate-800/80 bg-[#0b111c] p-2.5">
                <div className="text-[11px] text-slate-400">VRAM GiB ({np.vmTelemetryInNp10.vramGbDecimal})</div>
                <div className="text-slate-100 font-semibold mt-0.5">{np.vmTelemetryInNp10.vramGbNp10}</div>
              </div>
              <div className="rounded border border-slate-800/80 bg-[#0b111c] p-2.5">
                <div className="text-[11px] text-slate-400">Klucz Omega ({np.vmTelemetryInNp10.omegaKeyDecimal})</div>
                <div className="text-slate-100 font-semibold mt-0.5">{np.vmTelemetryInNp10.omegaKeyNp10}</div>
              </div>
            </div>
          </div>

          <div className="rounded-lg border border-slate-800 bg-[#07090e] p-3.5 space-y-2">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-mono font-semibold text-amber-200 uppercase">
                Dziennik autonomicznego użycia przez AI ({np.autonomousUsageSamples.length})
              </h4>
              <span className="text-[11px] font-mono text-slate-400 tabular-nums">
                Razem użyć: {np.aiAutonomousUsageCount}
              </span>
            </div>
            <div className="space-y-2 max-h-44 overflow-y-auto pr-1">
              {np.autonomousUsageSamples.length === 0 ? (
                <div className="text-xs text-slate-400 py-3">
                  Brak wpisów autonomicznego użycia — uruchom nauczanie do skutku lub test użycia AI.
                </div>
              ) : (
                np.autonomousUsageSamples.slice(0, 6).map((sample) => (
                  <div
                    key={sample.id}
                    className="rounded border border-slate-800/80 bg-[#0b111c] p-2.5 text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2 font-mono text-[11px]">
                      <span className="text-cyan-300">{sample.actor} · {sample.contextLabel}</span>
                      <span className="text-emerald-300 font-semibold tabular-nums">{sample.np10Expression}</span>
                    </div>
                    <p className="text-slate-300 leading-relaxed">{sample.naturalText}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Maximally Expanded Mitek_1 Database Browser & C++20 Kernel Viewer */}
      <section className="rounded-xl border border-slate-800/90 bg-[#0b111c] p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-100">
              Rozwinięta Baza Danych Statku Mitek_1 ({np.records.length} rekordów)
            </h3>
            <p className="text-xs text-slate-400">
              Pliki trwałe: <span className="font-mono text-slate-300">{np.databasePath}</span> · C++20:{' '}
              <span className="font-mono text-slate-300">{np.cppSourcePath}</span>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowAddForm((prev) => !prev)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/12 hover:bg-cyan-500/20 text-xs font-medium text-cyan-200 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Dodaj regułę NP-10
            </button>
            <button
              type="button"
              onClick={() => void handleToggleCpp()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-700 bg-[#07090e] hover:border-slate-600 text-xs font-medium text-slate-200 cursor-pointer"
            >
              <Code2 className="w-3.5 h-3.5 text-cyan-400" />
              {showCpp ? 'Ukryj C++20' : 'Pokaż źródło C++20'}
            </button>
          </div>
        </div>

        {showAddForm && (
          <form
            onSubmit={(e) => void handleAddRecord(e)}
            className="rounded-lg border border-cyan-500/30 bg-[#07090e] p-3.5 grid grid-cols-1 md:grid-cols-2 gap-3"
          >
            <input
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Tytuł reguły bazy Mitek_1..."
              required
              className="rounded border border-slate-700 bg-[#0b111c] px-3 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-cyan-500"
            />
            <div className="flex gap-2">
              <select
                value={newDomain}
                onChange={(e) => setNewDomain(e.target.value as Mitek1Np10Domain)}
                className="flex-1 rounded border border-slate-700 bg-[#0b111c] px-2.5 py-1.5 text-xs text-slate-100 focus:outline-none"
              >
                <option value="NP10_CORE_AXIOMS">Aksjomaty NP-10</option>
                <option value="NP10_ROMAN_ANALOGY">Analogia Rzymska</option>
                <option value="NP10_VM_COUNTING">Liczenie Linux VM</option>
                <option value="NP10_AI_AUTONOMY">Autonomia AI</option>
              </select>
              <input
                type="text"
                value={newSequence}
                onChange={(e) => setNewSequence(e.target.value)}
                placeholder="Sekwencja np. 3,7,9"
                className="flex-1 rounded border border-slate-700 bg-[#0b111c] px-3 py-1.5 font-mono text-xs text-slate-100 focus:outline-none"
              />
            </div>
            <textarea
              rows={2}
              value={newSummary}
              onChange={(e) => setNewSummary(e.target.value)}
              placeholder="Opis matematyczny i zastosowanie dla systemu Linux_Shadow_SI_VM oraz AI..."
              required
              className="md:col-span-2 rounded border border-slate-700 bg-[#0b111c] px-3 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-cyan-500"
            />
            <div className="md:col-span-2 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="px-3 py-1.5 rounded border border-slate-700 text-xs text-slate-300 cursor-pointer"
              >
                Anuluj
              </button>
              <button
                type="submit"
                disabled={busy}
                className="px-3 py-1.5 rounded border border-cyan-500/45 bg-cyan-500/20 text-xs font-semibold text-cyan-100 cursor-pointer disabled:opacity-50"
              >
                Zapisz do bazy Mitek_1
              </button>
            </div>
          </form>
        )}

        {showCpp && (
          <div className="rounded-lg border border-slate-800 bg-[#05070b] p-3 overflow-x-auto">
            <pre className="font-mono text-[11px] leading-relaxed text-cyan-200">
              {cppLoading ? 'Ładowanie źródła C++20...' : cppSource}
            </pre>
          </div>
        )}

        {/* Filter Bar */}
        <div className="flex flex-col sm:flex-row gap-2 sm:items-center justify-between">
          <div className="flex flex-wrap gap-1.5">
            {(Object.keys(DOMAIN_LABELS) as Array<Mitek1Np10Domain | 'ALL'>).map((dom) => (
              <button
                key={dom}
                type="button"
                onClick={() => setDomainFilter(dom)}
                className={`px-2.5 py-1 rounded-md border text-xs font-medium cursor-pointer ${
                  domainFilter === dom
                    ? 'border-cyan-500/50 bg-cyan-500/18 text-cyan-200'
                    : 'border-slate-800 bg-[#07090e] text-slate-400 hover:text-slate-200'
                }`}
              >
                {DOMAIN_LABELS[dom]}
              </button>
            ))}
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Szukaj w bazie NP-10..."
              className="w-full rounded-lg border border-slate-800 bg-[#07090e] pl-8 pr-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-500"
            />
          </div>
        </div>

        {/* Records Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-[540px] overflow-y-auto pr-1">
          {filteredRecords.map((rec) => (
            <article
              key={rec.id}
              className="rounded-lg border border-slate-800/90 bg-[#07090e] p-3.5 space-y-2"
            >
              <div className="flex items-center justify-between gap-2 font-mono text-[11px]">
                <span className="text-cyan-300 font-semibold">{rec.code}</span>
                <span className="text-slate-400">{DOMAIN_LABELS[rec.domain]}</span>
              </div>
              <h4 className="text-sm font-semibold text-slate-100 leading-snug">{rec.title}</h4>
              <div className="rounded border border-slate-800/80 bg-[#0b111c] px-2.5 py-1.5 font-mono text-xs text-emerald-300 break-words">
                {rec.formula}
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">{rec.summary}</p>
              <div className="pt-1 border-t border-slate-800/80 space-y-1 text-[11px] text-slate-400">
                <div>
                  <strong className="text-sky-300 font-mono">Linux VM:</strong> {rec.systemCountingRule}
                </div>
                <div>
                  <strong className="text-amber-200 font-mono">AI:</strong> {rec.aiAdoptionBehavior}
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
};
