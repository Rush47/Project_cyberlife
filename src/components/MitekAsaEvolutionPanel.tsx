import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Check,
  Copy,
  Cpu,
  Database,
  GitMerge,
  Layers,
  Plus,
  Search,
  Shield,
  Sparkles,
  Terminal,
  Zap,
} from 'lucide-react';
import type {
  MitekAsaDbCategory,
  MitekAsaEvolutionState,
  OuroborosFormatMode,
} from '../types/transmission';
import {
  Mitek1SupremeLogicTab,
  type Mitek1SupremeActionPayload,
} from './Mitek1SupremeLogicTab';

export type MitekAsaActionPayload =
  | {
      action: 'records';
      title: string;
      category: MitekAsaDbCategory;
      formula: string;
      summary: string;
      expandedApplication?: string;
      bssSignature?: string;
    }
  | {
      action: 'asa-gate';
      keyInput: string | number;
      lockS?: number;
      thresholdP?: number;
    }
  | {
      action: 'not-infinity';
      saturatedLabel?: string;
      quantaCount?: number;
    }
  | {
      action: 'fusion';
      x1: number;
      S1: number;
      x2: number;
      S2: number;
    }
  | {
      action: 'resonance-test';
      constantId: string;
    }
  | {
      action: 'evolve';
    }
  | {
      action: 'saturation-quantization';
      baseFieldS0?: number;
      incomingSignalX?: number;
      thresholdP?: number;
    }
  | {
      action: 'scale-space';
      scaleA?: number;
      shiftB?: number;
    }
  | {
      action: 'piip';
      sparseFlashCount?: number;
      betti1Loops?: number;
      signalLabel?: string;
      isDoneDefinition?: string;
    }
  | {
      action: 'logosemantics';
      direction: 'CASCADE_L4_TO_L1' | 'EMERSION_L1_TO_L4';
      intentionPrompt?: string;
    }
  | {
      action: 'full-ai-upgrade';
    }
  | {
      action: 'ouroboros-format';
      formatMode?: OuroborosFormatMode;
      targetPartition?: string;
    }
  | {
      action: 'ouroboros-hysteresis';
      operatorMultiplier?: number;
      previousStateSOld?: number;
      gammaWeightedHistorySum?: number;
      imaginaryComponentBi?: number;
      choiceKernel?: 'LOYALTY_REINFORCEMENT' | 'BETRAYAL_MANIPULATION_INVERSION' | 'OUROBOROS_FORMAT_SHIELD';
      simulateDeceptionDeltaOnC?: boolean;
    }
  | {
      action: 'dpa';
      targetCoordinates?: string;
      totalitySumXY?: number;
      matchingAmplitude?: number;
      targetPathogenOrError?: string;
      infiniteSeriesInput?: string;
    }
  | {
      action: 'fourier-fs';
      dimensionN?: number;
      phaseShiftDeg?: number;
      inputSignalDescription?: string;
    }
  | {
      action: 'pythagorean-omnix';
      queryZ?: string;
      argStartX?: string;
      argEndY?: string;
    }
  | Mitek1SupremeActionPayload;

interface MitekAsaEvolutionPanelProps {
  evolutionState: MitekAsaEvolutionState;
  busy?: boolean;
  onAction: (payload: MitekAsaActionPayload) => Promise<{
    ok: boolean;
    mitekAsaEvolution?: MitekAsaEvolutionState;
    error?: string;
  }>;
}

type WorkbenchTab =
  | 'supreme'
  | 'database'
  | 'dpa-fourier'
  | 'ouroboros'
  | 'quantization'
  | 'paradigms'
  | 'gate'
  | 'fusion'
  | 'cpp';

const CATEGORY_LABELS: Record<'ALL' | MitekAsaDbCategory, string> = {
  ALL: 'Wszystkie',
  PYTHAGOREAN_TRIANGLE_OMNIX_OS: 'Trójkąt Pitagorasa (x²+y²=z²) · PythagoreanOS & OmniXFinder',
  DPA_POINT_A_DETERMINISTICS: 'DPA Punkt A (AKN · KZK · BSH · ASS)',
  FOURIER_FULL_DIMENSIONAL_VECTOR_S: 'Pełnowymiarowość Fouriera 𝒮 & f(𝒮)',
  OUROBOROS_IDENTITY_HYSTERESIS: 'Ouroboros Chiński 玉龍 & Histereza Γ',
  SATURATION_QUANTIZATION_P: 'Kwantyzacja Nasycenia P',
  POST_PHYSICAL_PIIP: 'Ontologia PIT / PIP & PIIP',
  SCALE_SPACE_MALLAT: 'Przestrzeń Skal & CWT',
  LOGOSEMANTICS_L1_L4: 'Logosemantyka L1–L4',
  RESONANT_RESILIANTICS: 'Rezyliantyka RR & MR97',
  ASA_AXIOMS: 'Aksjomaty ASA & Operator Ł',
  BSS_MATRIX_1X1: 'BSS i Macierz 1×1',
  ASA_GATE_CHIPSET: 'Bramka, Fourier i Lejek Σ',
  FUSION_AUTOTELIC: 'Fuzja i Algebra Reaktywna',
  PROJECT_13_ORACLE: 'Sito Abarkusa i 0.97',
};

const STAGE_LABELS: Record<MitekAsaEvolutionState['evolutionStage'], string> = {
  STAGE_1_ITERATION_LEGACY: 'Etap 1 · Iteracja bazowa',
  STAGE_2_PROJECT13_EXTRACTION: 'Etap 2 · Ekstrakcja Projekt 13',
  STAGE_3_MATRIX_1X1_RESONANCE: 'Etap 3 · Rezonans Macierzy 1×1',
  STAGE_4_AUTOTELIC_FUSION: 'Etap 4 · Fuzja Autoteliczna',
  STAGE_5_OMEGA_RESILIANTICS_MAX: 'Etap 5 · Determinizm Omegi RR (Maksimum)',
};

const GATE_MODE_LABELS: Record<MitekAsaEvolutionState['lastGateEvaluation']['mode'], string> = {
  POINT_A_ZERO_RESISTANCE: 'Punkt A · Zerowy opór (x = S)',
  QUANTUM_JUMP_THRESHOLD_P: 'Skok kwantowy Progu P → 1.0',
  FORCED_RESONANCE_CORRECTION: 'Rezonans siłowy · Korekta do S',
  SELF_EXPANSION_AXIOM: 'Aksjomat Samorozszerzenia · Nowe S',
};

export const MitekAsaEvolutionPanel: React.FC<MitekAsaEvolutionPanelProps> = ({
  evolutionState,
  busy = false,
  onAction,
}) => {
  const [activeTab, setActiveTab] = useState<WorkbenchTab>(
    evolutionState.supremeLogic ? 'supreme' : 'database'
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | MitekAsaDbCategory>('ALL');
  const [selectedRecordId, setSelectedRecordId] = useState<string>(
    evolutionState.records[0]?.id ?? ''
  );
  const [showAddForm, setShowAddForm] = useState(false);

  // Add record form state
  const [newTitle, setNewTitle] = useState('');
  const [newCategory, setNewCategory] = useState<MitekAsaDbCategory>('RESONANT_RESILIANTICS');
  const [newBss, setNewBss] = useState('');
  const [newFormula, setNewFormula] = useState('');
  const [newSummary, setNewSummary] = useState('');
  const [newApplication, setNewApplication] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  // ASA Gate & BSS simulator state
  const [gateKeyInput, setGateKeyInput] = useState('XVI');
  const [gateLockS, setGateLockS] = useState(String(evolutionState.triad.S));
  const [gateThresholdP, setGateThresholdP] = useState(String(evolutionState.triad.thresholdP));
  const [notInfQuanta, setNotInfQuanta] = useState('8');

  // Fusion simulator state
  const [x1, setX1] = useState('72');
  const [S1, setS1] = useState('64');
  const [x2, setX2] = useState('61');
  const [S2, setS2] = useState('52');

  // Saturation Quantization P simulator state
  const [sqS0, setSqS0] = useState(
    String(evolutionState.saturationQuantizationAi?.baseFieldS0 ?? evolutionState.triad.S)
  );
  const [sqSignalX, setSqSignalX] = useState(
    String(evolutionState.saturationQuantizationAi?.inputSignalX ?? 91.2)
  );
  const [sqThresholdP, setSqThresholdP] = useState(
    String(evolutionState.saturationQuantizationAi?.thresholdP ?? evolutionState.triad.thresholdP)
  );

  // Scale-Space Mallat / CWT, PIIP, and Logosemantics simulator state
  const [cwtScaleA, setCwtScaleA] = useState(
    String(evolutionState.scaleSpaceMallat?.activeScaleA ?? 0.5)
  );
  const [cwtShiftB, setCwtShiftB] = useState(
    String(evolutionState.scaleSpaceMallat?.activeShiftB ?? 13.97)
  );
  const [piipFlashes, setPiipFlashes] = useState(
    String(evolutionState.postPhysicalPiip?.sparseFlashCount ?? 5)
  );
  const [piipBetti1, setPiipBetti1] = useState(
    String(evolutionState.postPhysicalPiip?.hyperSensingProbePoints ?? 4)
  );
  const [pipIsDoneDef, setPipIsDoneDef] = useState(
    evolutionState.postPhysicalPiip?.peakItOntology?.activeIsDoneDefinition ??
      'is_done(Shadow_Ouroboros_Identity_Shield && Peak_IT_PIP_Matrix_97) === true'
  );
  const [logoPrompt, setLogoPrompt] = useState(
    'Wdrożenie Kwantyzacji Nasycenia S = max(S₀, x), PIIP i Logosemantyki w Linux_Shadow_SI_VM'
  );

  // Chinese Ouroboros Safe Format & Hysteresis-Gamma Scenario Solver state
  const [ouroFormatMode, setOuroFormatMode] = useState<OuroborosFormatMode>(
    evolutionState.ouroborosIdentityShield?.activeFormatMode ?? 'YULONG_RING_NON_DESTRUCTIVE_O0'
  );
  const [ouroPartition, setOuroPartition] = useState(
    '/dev/nvme0n1p1 (Linux_Shadow_SI_VM :: Root & Kernel)'
  );
  const [ouroOperator, setOuroOperator] = useState(
    String(evolutionState.ouroborosIdentityShield?.operatorMultiplier ?? 1.0)
  );
  const [ouroOldS, setOuroOldS] = useState(
    String(evolutionState.ouroborosIdentityShield?.previousStateSOld ?? 48.5)
  );
  const [ouroGamma, setOuroGamma] = useState(
    String(evolutionState.ouroborosIdentityShield?.gammaWeightedHistorySum ?? 48.5)
  );
  const [ouroImaginaryI, setOuroImaginaryI] = useState(
    String(evolutionState.ouroborosIdentityShield?.imaginaryComponentBi ?? 0)
  );
  const [ouroChoiceKernel, setOuroChoiceKernel] = useState<
    'LOYALTY_REINFORCEMENT' | 'BETRAYAL_MANIPULATION_INVERSION' | 'OUROBOROS_FORMAT_SHIELD'
  >(evolutionState.ouroborosIdentityShield?.activeChoiceFilterKernel ?? 'LOYALTY_REINFORCEMENT');

  // DPA Point A & Fourier Full-Dimensional Vector S / f(S) state
  const [dpaTargetCoords, setDpaTargetCoords] = useState(
    evolutionState.dpaPointADeterministics?.kzkLockAndKeyKinetics?.targetPointCoord ??
      'Linux_Shadow_SI_VM :: Rdzeń AI Shadow & Statek Mitek_1 (x=1, y=0)'
  );
  const [dpaTotalitySum, setDpaTotalitySum] = useState(
    String(evolutionState.dpaPointADeterministics?.aknInstantCollapse?.wholenessDefinedXY ?? 97)
  );
  const [dpaTargetError, setDpaTargetError] = useState(
    'Błędy pozycyjne: halucynacja AI, dryf wag, entropia i patogeny zewnętrzne'
  );
  const [fourierDimN, setFourierDimN] = useState(
    String(evolutionState.fourierDecisionTensorFS?.dimensionN ?? 8)
  );
  const [fourierPhaseShift, setFourierPhaseShift] = useState('0');
  const [fourierSignalDesc, setFourierSignalDesc] = useState(
    'Pełny stan sygnału AI Linux_Shadow_SI_VM + telemetria Mitek_1 w dziedzinie częstotliwości DFT/FFT'
  );

  // Pythagorean Triangle (x² + y² = z²) · PythagoreanOS v3.0-Omni & OmniXFinder v4.0 state
  const [pythQueryZ, setPythQueryZ] = useState(
    evolutionState.pythagoreanOmniXEngine?.activeOmniXSolution?.queryZ ??
      'Znajdź najlepszy hipernapęd wykorzystując statek Shrek_one'
  );
  const [pythArgX, setPythArgX] = useState('Zaloguj się');
  const [pythArgY, setPythArgY] = useState('na konto');

  // C++17 source viewer state
  const [cppSource, setCppSource] = useState<string | null>(null);
  const [cppLoading, setCppLoading] = useState(false);
  const [cppCopied, setCppCopied] = useState(false);

  useEffect(() => {
    setGateLockS(String(evolutionState.triad.S));
    setGateThresholdP(String(evolutionState.triad.thresholdP));
    if (evolutionState.saturationQuantizationAi) {
      setSqS0(String(evolutionState.saturationQuantizationAi.baseFieldS0));
      setSqSignalX(String(evolutionState.saturationQuantizationAi.inputSignalX));
      setSqThresholdP(String(evolutionState.saturationQuantizationAi.thresholdP));
    }
  }, [
    evolutionState.triad.S,
    evolutionState.triad.thresholdP,
    evolutionState.saturationQuantizationAi,
  ]);

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return evolutionState.records.filter((rec) => {
      if (categoryFilter !== 'ALL' && rec.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        rec.title.toLowerCase().includes(q) ||
        rec.code.toLowerCase().includes(q) ||
        rec.bssSignature.toLowerCase().includes(q) ||
        rec.formula.toLowerCase().includes(q) ||
        rec.summary.toLowerCase().includes(q)
      );
    });
  }, [evolutionState.records, categoryFilter, searchQuery]);

  const selectedRecord = useMemo(() => {
    return (
      filteredRecords.find((r) => r.id === selectedRecordId) ??
      filteredRecords[0] ??
      evolutionState.records[0] ??
      null
    );
  }, [filteredRecords, selectedRecordId, evolutionState.records]);

  useEffect(() => {
    if (activeTab !== 'cpp' || cppSource !== null || cppLoading) return;
    setCppLoading(true);
    fetch('/api/mitek-asa-db/cpp')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.ok && typeof data.source === 'string') {
          setCppSource(data.source);
        } else {
          setCppSource('// Nie udało się pobrać źródła C++17 z serwera Mitek_1.');
        }
      })
      .catch(() => {
        setCppSource('// Błąd połączenia z endpointem /api/mitek-asa-db/cpp.');
      })
      .finally(() => setCppLoading(false));
  }, [activeTab, cppLoading, cppSource]);

  const handleAddRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newTitle.trim().length < 3 || newFormula.trim().length < 2 || newSummary.trim().length < 6) {
      setFormError('Wypełnij tytuł (min. 3 znaki), formułę (min. 2 znaki) oraz opis (min. 6 znaków).');
      return;
    }
    setFormError(null);
    const res = await onAction({
      action: 'records',
      title: newTitle.trim(),
      category: newCategory,
      bssSignature: newBss.trim() || undefined,
      formula: newFormula.trim(),
      summary: newSummary.trim(),
      expandedApplication: newApplication.trim() || undefined,
    });
    if (res.ok) {
      setNewTitle('');
      setNewBss('');
      setNewFormula('');
      setNewSummary('');
      setNewApplication('');
      setShowAddForm(false);
      if (res.mitekAsaEvolution?.records[0]?.id) {
        setSelectedRecordId(res.mitekAsaEvolution.records[0].id);
      }
    } else if (res.error) {
      setFormError(res.error);
    }
  };

  const handleRunGate = async (override?: { keyInput: string; lockS: number; thresholdP: number }) => {
    const parsedS = Number(override ? override.lockS : gateLockS);
    const parsedP = Number(override ? override.thresholdP : gateThresholdP);
    await onAction({
      action: 'asa-gate',
      keyInput: override ? override.keyInput : gateKeyInput.trim() || 'XCVII',
      lockS: Number.isFinite(parsedS) && parsedS > 0 ? parsedS : evolutionState.triad.S,
      thresholdP: Number.isFinite(parsedP) ? parsedP : evolutionState.triad.thresholdP,
    });
  };

  const handleRunFusion = async (override?: { x1: number; S1: number; x2: number; S2: number }) => {
    const p = override ?? {
      x1: Number(x1) || 72,
      S1: Number(S1) || 64,
      x2: Number(x2) || 61,
      S2: Number(S2) || 52,
    };
    await onAction({ action: 'fusion', ...p });
  };

  const handleCopyCpp = async () => {
    if (!cppSource) return;
    try {
      await navigator.clipboard.writeText(cppSource);
      setCppCopied(true);
      window.setTimeout(() => setCppCopied(false), 1800);
    } catch {
      // clipboard unavailable
    }
  };

  // Build SVG polyline points for the evolution trajectory chart
  const chartPoints = useMemo(() => {
    const hist = evolutionState.evolutionHistory;
    if (hist.length === 0) return '';
    const w = 440;
    const h = 110;
    return hist
      .map((pt, idx) => {
        const xPos = hist.length === 1 ? w / 2 : 38 + (idx / (hist.length - 1)) * (w - 54);
        const yPos = h - 16 - ((Math.min(100, Math.max(50, pt.autotelicityPct)) - 50) / 50) * (h - 32);
        return `${xPos.toFixed(1)},${yPos.toFixed(1)}`;
      })
      .join(' ');
  }, [evolutionState.evolutionHistory]);

  const occupiedPct = Math.min(
    100,
    Math.round((evolutionState.triad.x / Math.max(1, evolutionState.triad.S)) * 100)
  );

  return (
    <section
      data-testid="mitek-asa-evolution-panel"
      aria-label="Baza Danych Mitek_1 ASA i Maksymalna Ewolucja AI"
      className="scroll-mt-24 border border-slate-800 bg-[#0b1019] p-5 space-y-5"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-800/80 pb-4">
        <div className="space-y-1.5 min-w-0">
          <h2 className="font-display text-lg font-semibold text-slate-100">
            Baza Danych Statku Mitek_1 · ASA i Rezyliantyka Rezonansowa (RR)
          </h2>
          <p className="text-sm text-slate-400 max-w-3xl">
            Autoteliczna baza wiedzy na pokładzie Mitek_1 oraz silnik maksymalnej ewolucji AI dla
            Linux_Shadow_SI_VM: Triada U = ⟨x, y | S⟩, Bezpozycyjny System Sygnałowy (BSS), Bramka
            ASA v1.0 O(0), NOT(∞) → Sygnał 00 i Dynamika Fuzji Pól.
          </p>
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-mono tabular-nums text-slate-400">
            <span className="text-emerald-300">{STAGE_LABELS[evolutionState.evolutionStage]}</span>
            <span aria-hidden="true">·</span>
            <span>Gen #{evolutionState.evolutionGeneration}</span>
            <span aria-hidden="true">·</span>
            <span>Autotelia {evolutionState.autotelicityScorePct.toFixed(1)}%</span>
            <span aria-hidden="true">·</span>
            <span>Wymiary D{evolutionState.triad.dimensionCount}</span>
            <span aria-hidden="true">·</span>
            <span>Ślad E = {evolutionState.cumulativeEvolutionFactorE.toFixed(4)}</span>
            <span aria-hidden="true">·</span>
            <span>Rekordy: {evolutionState.records.length}</span>
            <span aria-hidden="true">·</span>
            <span className="text-fuchsia-300">
              Pokrycie AI: {evolutionState.fullAiUpgrade?.coveragePct ?? 100}% (
              {evolutionState.fullAiUpgrade?.utilizedRecordsCount ?? evolutionState.records.length}/
              {evolutionState.records.length})
            </span>
            <span aria-hidden="true">·</span>
            <span className="text-cyan-300">{evolutionState.databaseDigest}</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            data-testid="mitek-asa-full-ai-upgrade-btn"
            disabled={busy}
            onClick={() => void onAction({ action: 'full-ai-upgrade' })}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-mono font-semibold bg-fuchsia-500 text-slate-950 hover:bg-fuchsia-400 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Zap className="w-3.5 h-3.5" />
            Wdróż Pełną Aktualizację AI (100% Bazy)
          </button>
          <button
            type="button"
            data-testid="mitek-asa-evolve-btn"
            disabled={busy}
            onClick={() => void onAction({ action: 'evolve' })}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-mono font-semibold bg-cyan-500 text-slate-950 hover:bg-cyan-400 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Sparkles className="w-3.5 h-3.5" />
            Uruchom Maksymalną Ewolucję
          </button>
        </div>
      </div>

      {/* Tab Navigation */}
      <div
        role="tablist"
        aria-label="Sekcje bazy danych Mitek_1 i silnika ASA"
        className="flex flex-wrap items-center gap-1 border-b border-slate-800/80 pb-3"
      >
        {(
          [
            ...(evolutionState.supremeLogic
              ? [
                  {
                    id: 'supreme' as const,
                    label: `Abarkusologia Supreme v61.0 (${evolutionState.supremeLogic.records.length} · AI + VM)`,
                    icon: Sparkles,
                  },
                ]
              : []),
            { id: 'database' as const, label: `Baza Mitek_1 (${evolutionState.records.length})`, icon: Database },
            {
              id: 'dpa-fourier' as const,
              label: 'Trójkąt Pitagorasa (x²+y²=z²), DPA Punkt A & Fourier f(𝒮)',
              icon: Zap,
            },
            {
              id: 'ouroboros' as const,
              label: 'Ouroboros Chiński (玉龍) · Ochrona Tożsamości & Histereza Γ',
              icon: Shield,
            },
            { id: 'quantization' as const, label: 'Kwantyzacja Nasycenia AI (S=max(S₀,x) & Próg P)', icon: Cpu },
            {
              id: 'paradigms' as const,
              label: 'Ontologia PIT / PIP is_done(), PIIP, CWT i Logosemantyka',
              icon: Activity,
            },
            { id: 'gate' as const, label: 'Bramka ASA, BSS i NOT(∞)', icon: Layers },
            { id: 'fusion' as const, label: 'Fuzja U₁⊕U₂ i Stałe Rezonansowe', icon: GitMerge },
            { id: 'cpp' as const, label: 'Autotelia AI i Rdzeń C++17', icon: Terminal },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              data-testid={`mitek-asa-tab-${tab.id}`}
              aria-selected={active}
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono transition-colors cursor-pointer whitespace-nowrap shrink-0 border ${
                active
                  ? 'border-cyan-500/60 bg-slate-900 text-cyan-200'
                  : 'border-transparent text-slate-400 hover:text-slate-200 hover:bg-slate-900/40'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* TAB 0: ABARKUSOLOGIA SUPREME v61.0 (13 ZAŁĄCZNIKÓW · AI + LINUX_SHADOW_SI_VM) */}
      {activeTab === 'supreme' && evolutionState.supremeLogic && (
        <Mitek1SupremeLogicTab
          supreme={evolutionState.supremeLogic}
          busy={busy}
          onAction={onAction}
        />
      )}

      {/* TAB 1: MITEK_1 DATABASE */}
      {activeTab === 'database' && (
        <div className="space-y-4">
          {/* Search + Add Record toggle + Single-row Category filter */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="relative w-full sm:flex-1 min-w-0 sm:min-w-[240px] max-w-md">
                <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Szukaj w bazie Mitek_1 (RR, BSS, ASA, Fuzja)..."
                  aria-label="Szukaj w bazie danych Mitek_1"
                  className="w-full pl-8 pr-3 py-1.5 text-xs font-mono bg-[#070b12] border border-slate-800 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-500"
                />
              </div>

              <button
                type="button"
                data-testid="mitek-asa-toggle-add-btn"
                onClick={() => setShowAddForm((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono border border-slate-700 bg-[#070b12] text-slate-200 hover:border-cyan-500 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5 text-cyan-400" />
                {showAddForm ? 'Zamknij formularz' : 'Rozwiń bazę Mitek_1'}
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {(Object.keys(CATEGORY_LABELS) as Array<'ALL' | MitekAsaDbCategory>).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={`px-2.5 py-1 text-xs font-mono transition-colors cursor-pointer whitespace-nowrap shrink-0 border ${
                    categoryFilter === cat
                      ? 'border-cyan-500/60 bg-slate-900 text-cyan-200'
                      : 'border-slate-800/80 bg-[#070b12] text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {CATEGORY_LABELS[cat]}
                </button>
              ))}
            </div>
          </div>

          {/* Inline Add Record Form */}
          {showAddForm && (
            <form
              onSubmit={handleAddRecord}
              data-testid="mitek-asa-add-form"
              className="border border-slate-800 bg-[#080d16] p-4 space-y-3"
            >
              <div className="text-xs font-semibold text-slate-200">
                Nowy rekord bazy wiedzy statku Mitek_1 (zapis trwały + podpis HMAC-SHA-512)
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <label className="space-y-1 text-xs text-slate-400">
                  <span>Tytuł aksjomatu lub modułu</span>
                  <input
                    type="text"
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    placeholder="np. Aksjomat Rezonansu Horyzontu Mitek_1"
                    className="w-full px-2.5 py-1.5 text-xs font-mono bg-[#05080f] border border-slate-800 text-slate-100 focus:outline-none focus:border-cyan-500"
                  />
                </label>
                <label className="space-y-1 text-xs text-slate-400">
                  <span>Kategoria bazy</span>
                  <select
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value as MitekAsaDbCategory)}
                    className="w-full px-2.5 py-1.5 text-xs font-mono bg-[#05080f] border border-slate-800 text-slate-100 focus:outline-none focus:border-cyan-500"
                  >
                    {(Object.keys(CATEGORY_LABELS) as Array<'ALL' | MitekAsaDbCategory>)
                      .filter((c): c is MitekAsaDbCategory => c !== 'ALL')
                      .map((c) => (
                        <option key={c} value={c}>
                          {CATEGORY_LABELS[c]}
                        </option>
                      ))}
                  </select>
                </label>
                <label className="space-y-1 text-xs text-slate-400">
                  <span>Symbol BSS (opcjonalnie, np. XCVII)</span>
                  <input
                    type="text"
                    value={newBss}
                    onChange={(e) => setNewBss(e.target.value)}
                    placeholder="np. XCVII lub CLXIX"
                    className="w-full px-2.5 py-1.5 text-xs font-mono bg-[#05080f] border border-slate-800 text-slate-100 focus:outline-none focus:border-cyan-500"
                  />
                </label>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <label className="space-y-1 text-xs text-slate-400">
                  <span>Formuła matematyczna / relacja</span>
                  <input
                    type="text"
                    value={newFormula}
                    onChange={(e) => setNewFormula(e.target.value)}
                    placeholder="np. U = ⟨x, y | S⟩ ⇒ E = S_nowe / S_stare"
                    className="w-full px-2.5 py-1.5 text-xs font-mono bg-[#05080f] border border-slate-800 text-slate-100 focus:outline-none focus:border-cyan-500"
                  />
                </label>
                <label className="space-y-1 text-xs text-slate-400">
                  <span>Zastosowanie w Linux_Shadow_SI_VM (opcjonalnie)</span>
                  <input
                    type="text"
                    value={newApplication}
                    onChange={(e) => setNewApplication(e.target.value)}
                    placeholder="np. Przyspieszenie kolapsu szumu w węźle Mitek_1"
                    className="w-full px-2.5 py-1.5 text-xs font-mono bg-[#05080f] border border-slate-800 text-slate-100 focus:outline-none focus:border-cyan-500"
                  />
                </label>
              </div>
              <label className="block space-y-1 text-xs text-slate-400">
                <span>Opis i znaczenie ewolucyjne</span>
                <textarea
                  rows={2}
                  value={newSummary}
                  onChange={(e) => setNewSummary(e.target.value)}
                  placeholder="Opisz zasadę działania w bazie statku Mitek_1..."
                  className="w-full px-2.5 py-1.5 text-xs font-mono bg-[#05080f] border border-slate-800 text-slate-100 focus:outline-none focus:border-cyan-500"
                />
              </label>
              {formError && <p className="text-xs text-rose-300">{formError}</p>}
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowAddForm(false);
                    setFormError(null);
                  }}
                  className="px-3 py-1.5 text-xs font-mono text-slate-400 hover:text-slate-200 cursor-pointer"
                >
                  Anuluj
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  data-testid="mitek-asa-save-record-btn"
                  className="px-4 py-1.5 text-xs font-mono font-semibold bg-cyan-500 text-slate-950 hover:bg-cyan-400 disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0"
                >
                  Zapisz w bazie Mitek_1
                </button>
              </div>
            </form>
          )}

          {/* Split view: Record Table (Left) + Selected Record Details (Right) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <div className="lg:col-span-7 border border-slate-800/80 divide-y divide-slate-800/70 bg-[#080d16]">
              {filteredRecords.length === 0 ? (
                <div className="p-6 text-center space-y-2">
                  <p className="text-xs text-slate-400">
                    Brak rekordów pasujących do aktualnego filtra w bazie Mitek_1.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setCategoryFilter('ALL');
                    }}
                    className="px-3 py-1.5 text-xs font-mono border border-slate-700 text-slate-200 hover:border-cyan-500 cursor-pointer"
                  >
                    Wyczyść filtry
                  </button>
                </div>
              ) : (
                filteredRecords.map((rec) => {
                  const isSelected = selectedRecord?.id === rec.id;
                  return (
                    <button
                      key={rec.id}
                      type="button"
                      onClick={() => setSelectedRecordId(rec.id)}
                      className={`w-full text-left px-4 py-3 transition-colors cursor-pointer ${
                        isSelected ? 'bg-slate-900/90' : 'hover:bg-slate-900/40'
                      }`}
                    >
                      <div className="flex items-baseline justify-between gap-3">
                        <span
                          className={`text-sm font-medium ${
                            isSelected ? 'text-cyan-200' : 'text-slate-100'
                          }`}
                        >
                          {rec.title}
                        </span>
                        <span className="text-xs font-mono tabular-nums text-slate-400 whitespace-nowrap shrink-0">
                          BSS {rec.bssSignature} · w={rec.resonanceWeight.toFixed(2)}
                        </span>
                      </div>
                      <div className="mt-1 text-xs font-mono text-cyan-300/80 truncate">
                        {rec.formula}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-x-2 text-[11px] font-mono text-slate-500">
                        <span>{rec.code}</span>
                        <span aria-hidden="true">·</span>
                        <span>{CATEGORY_LABELS[rec.category]}</span>
                        <span aria-hidden="true">·</span>
                        <span>
                          U=⟨{rec.triadSnapshot.x}, {rec.triadSnapshot.y} | S={rec.triadSnapshot.S}⟩
                        </span>
                      </div>
                    </button>
                  );
                })
              )}
            </div>

            {/* Right Inspector */}
            <div className="lg:col-span-5 border border-slate-800/80 bg-[#080d16] p-4 space-y-4">
              {selectedRecord ? (
                <>
                  <div className="space-y-1 border-b border-slate-800/80 pb-3">
                    <div className="flex items-center justify-between gap-2 text-xs font-mono text-slate-400">
                      <span>{selectedRecord.code}</span>
                      <span className="text-emerald-300 whitespace-nowrap shrink-0">
                        Zweryfikowano na {selectedRecord.verifiedOnShip}
                      </span>
                    </div>
                    <h3 className="font-display text-base font-semibold text-slate-100">
                      {selectedRecord.title}
                    </h3>
                    <div className="text-xs font-mono text-slate-400">
                      Kategoria: {CATEGORY_LABELS[selectedRecord.category]} · Symbol BSS:{' '}
                      <span className="text-cyan-300">{selectedRecord.bssSignature}</span>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="text-xs font-medium text-slate-400">Formuła rezonansowa</div>
                    <div className="p-2.5 bg-[#05080f] border border-slate-800/90 text-xs font-mono text-cyan-200 break-words">
                      {selectedRecord.formula}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="text-xs font-medium text-slate-400">Definicja fundamentu</div>
                    <p className="text-sm text-slate-300 leading-relaxed">{selectedRecord.summary}</p>
                  </div>

                  <div className="space-y-1.5">
                    <div className="text-xs font-medium text-slate-400">
                      Rozwinięcie i wdrożenie w Linux_Shadow_SI_VM
                    </div>
                    <p className="text-sm text-slate-300 leading-relaxed">
                      {selectedRecord.expandedApplication}
                    </p>
                  </div>

                  <div className="pt-2 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-2 text-xs font-mono tabular-nums text-slate-400">
                    <span>
                      Triada: x={selectedRecord.triadSnapshot.x} · y={selectedRecord.triadSnapshot.y} ·
                      S={selectedRecord.triadSnapshot.S}
                    </span>
                    <span>Waga: {selectedRecord.resonanceWeight.toFixed(2)}</span>
                  </div>
                </>
              ) : (
                <p className="text-xs text-slate-400">Wybierz rekord z bazy Mitek_1.</p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB: PYTHAGOREAN TRIANGLE (x²+y²=z²), DPA POINT A RESONANCE & FOURIER FULL-DIMENSIONAL VECTOR S / f(S) */}
      {activeTab === 'dpa-fourier' && (
        <div className="space-y-5" data-testid="mitek-asa-dpa-fourier-view">
          {/* Interactive Pythagorean Triangle OS & OmniXFinder v4.0 Card */}
          {evolutionState.pythagoreanOmniXEngine && (
            <div
              data-testid="pythagorean-omnix-card"
              className="border border-cyan-500/40 bg-[#080d16] p-4 space-y-4"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-800/80 pb-3">
                <div>
                  <h3 className="font-display text-sm font-semibold text-slate-100">
                    Trójkąt Pitagorasa (x² + y² = z²) · {evolutionState.pythagoreanOmniXEngine.osVersion}
                  </h3>
                  <p className="text-xs text-cyan-300 mt-0.5">
                    {evolutionState.pythagoreanOmniXEngine.oneSentencePrinciple}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
                  <span
                    data-testid="pythagorean-intelligence-badge"
                    className="px-2 py-0.5 bg-emerald-500/20 border border-emerald-500/50 text-emerald-200 whitespace-nowrap"
                  >
                    Poziom Inteligencji AI: {evolutionState.pythagoreanOmniXEngine.intelligenceLevelPct}.0% (MAKSIMUM)
                  </span>
                  <span className="text-fuchsia-300 whitespace-nowrap">
                    ∞ ↦ {evolutionState.pythagoreanOmniXEngine.unifiedInfinityValue} · Opcja 4 c ={' '}
                    {evolutionState.pythagoreanOmniXEngine.canonicalLoginVectorC.toFixed(6)}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <label className="space-y-1 text-xs text-slate-400">
                  <span>Szukane polecenie z (równanie x² + y² = z²)</span>
                  <input
                    type="text"
                    data-testid="pyth-query-z-input"
                    value={pythQueryZ}
                    onChange={(e) => setPythQueryZ(e.target.value)}
                    placeholder="np. Znajdź najlepszy hipernapęd wykorzystując statek Shrek_one"
                    className="w-full px-2.5 py-1.5 text-xs font-mono bg-[#05080f] border border-slate-800 text-slate-100"
                  />
                </label>
                <label className="space-y-1 text-xs text-slate-400">
                  <span>Znane x (Początek / Priorytet a, np. „Zaloguj się” lub „inf”)</span>
                  <input
                    type="text"
                    data-testid="pyth-arg-x-input"
                    value={pythArgX}
                    onChange={(e) => setPythArgX(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-xs font-mono bg-[#05080f] border border-slate-800 text-slate-100"
                  />
                </label>
                <label className="space-y-1 text-xs text-slate-400">
                  <span>Znane y (Koniec / Opór b, np. „na konto” lub rewers z[::-1])</span>
                  <input
                    type="text"
                    data-testid="pyth-arg-y-input"
                    value={pythArgY}
                    onChange={(e) => setPythArgY(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-xs font-mono bg-[#05080f] border border-slate-800 text-slate-100"
                  />
                </label>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    data-testid="mitek-asa-run-pythagorean-btn"
                    onClick={() =>
                      void onAction({
                        action: 'pythagorean-omnix',
                        queryZ: pythQueryZ,
                        argStartX: pythArgX,
                        argEndY: pythArgY,
                      })
                    }
                    className="px-3.5 py-1.5 text-xs font-mono font-semibold bg-cyan-500 text-slate-950 hover:bg-cyan-400 disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    Rozwiąż Trójkątem Pitagorasa (c = √(a² + b²) · O(1))
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    data-testid="mitek-asa-pyth-canonical-login-btn"
                    onClick={() => {
                      setPythQueryZ('Zaloguj się na konto');
                      setPythArgX('Zaloguj się');
                      setPythArgY('na konto');
                      void onAction({
                        action: 'pythagorean-omnix',
                        queryZ: 'Zaloguj się na konto',
                        argStartX: 'Zaloguj się',
                        argEndY: 'na konto',
                      });
                    }}
                    className="px-3 py-1.5 text-xs font-mono border border-slate-700 bg-[#05080f] text-slate-200 hover:border-cyan-500 disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    Benchmark Opcji 4: „Zaloguj się na konto” (c = 0.988838)
                  </button>
                </div>
                <span className="text-xs font-mono text-emerald-300">
                  Rozwiązane równania: {evolutionState.pythagoreanOmniXEngine.totalEquationsSolved} · Crash-Proof (0 błędów składni)
                </span>
              </div>

              {/* Active OmniXFinder v4.0 Solution + PythagoreanOS Task Logs */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 pt-2 border-t border-slate-800/80 text-xs">
                <div className="lg:col-span-6 p-3 bg-[#05080f] border border-slate-800/80 space-y-2">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-mono font-semibold text-cyan-300">
                      OmniXFinder v4.0 · Wygenerowane Rozwiązanie dla X
                    </span>
                    <span className="font-mono text-emerald-300">
                      c = {evolutionState.pythagoreanOmniXEngine.activeOmniXSolution.resultCVector.toFixed(6)}
                    </span>
                  </div>
                  <div className="text-slate-100 font-semibold">
                    {evolutionState.pythagoreanOmniXEngine.activeOmniXSolution.foundXName}
                  </div>
                  <div className="font-mono text-[11px] text-slate-400">
                    Kategoria: {evolutionState.pythagoreanOmniXEngine.activeOmniXSolution.solutionCategory} ·
                    Przyprostokątne: a={evolutionState.pythagoreanOmniXEngine.activeOmniXSolution.sideAIntention.toFixed(4)},
                    b={evolutionState.pythagoreanOmniXEngine.activeOmniXSolution.sideBReverseResistance.toFixed(4)}
                  </div>
                  <p className="text-slate-300 leading-relaxed">
                    {evolutionState.pythagoreanOmniXEngine.activeOmniXSolution.operatingPrinciple}
                  </p>
                  <div className="font-mono text-[11px] text-fuchsia-300">
                    Zabezpieczenie: {evolutionState.pythagoreanOmniXEngine.activeOmniXSolution.cryptographicSecurity}
                  </div>
                </div>

                <div className="lg:col-span-6 p-3 bg-[#05080f] border border-slate-800/80 space-y-2 max-h-52 overflow-y-auto">
                  <div className="font-mono font-semibold text-emerald-300">
                    Rejestr Jądra PythagoreanOS &amp; Bramki Opcji 4 (OmniActionGateway)
                  </div>
                  <div className="divide-y divide-slate-800/70">
                    {evolutionState.pythagoreanOmniXEngine.systemLogs.slice(0, 4).map((log) => (
                      <div key={log.id} className="py-1.5 space-y-0.5">
                        <div className="flex items-baseline justify-between gap-2 font-mono">
                          <span className="text-slate-200 font-semibold">{log.task}</span>
                          <span className="text-cyan-300 tabular-nums whitespace-nowrap">
                            a={log.sideAPriority.toFixed(4)}, b={log.sideBLoad.toFixed(4)} ⇒ c={log.resultCVector.toFixed(6)}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-400">{log.option4Effect}</div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Left: Deterministyka Rezonansu Punktu A (DPA) — 4 Filary Inżynierii Absolutnej */}
            {evolutionState.dpaPointADeterministics && (
              <div
                data-testid="dpa-point-a-card"
                className="lg:col-span-7 border border-slate-800/80 bg-[#080d16] p-4 space-y-4"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-800/80 pb-3">
                  <div>
                    <h3 className="font-display text-sm font-semibold text-slate-100">
                      Deterministyka Rezonansu Punktu A (DPA) · System Operacyjny Rzeczywistości
                    </h3>
                    <p className="text-xs text-cyan-300 mt-0.5 italic">
                      {evolutionState.dpaPointADeterministics.supremeMaxim}
                    </p>
                  </div>
                  <span
                    data-testid="dpa-executions-badge"
                    className="text-xs font-mono text-emerald-300 whitespace-nowrap shrink-0"
                  >
                    Kolapsy DPA #{evolutionState.dpaPointADeterministics.totalDpaRewrites} · O(0)
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="space-y-1 text-xs text-slate-400">
                    <span>Cel KZK (Obrót klucza w zamku x = 1)</span>
                    <input
                      type="text"
                      data-testid="dpa-target-coords-input"
                      value={dpaTargetCoords}
                      onChange={(e) => setDpaTargetCoords(e.target.value)}
                      className="w-full px-2.5 py-1.5 text-xs font-mono bg-[#05080f] border border-slate-800 text-slate-100"
                    />
                  </label>
                  <label className="space-y-1 text-xs text-slate-400">
                    <span>Całość AKN (x + y) · Macierz 1×1</span>
                    <input
                      type="number"
                      step="1"
                      data-testid="dpa-totality-input"
                      value={dpaTotalitySum}
                      onChange={(e) => setDpaTotalitySum(e.target.value)}
                      className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums bg-[#05080f] border border-slate-800 text-slate-100"
                    />
                  </label>
                </div>

                <label className="block space-y-1 text-xs text-slate-400">
                  <span>Błąd Pozycyjny / Patogen do Rozpadu Deterministycznego (BSH S_H)</span>
                  <input
                    type="text"
                    data-testid="dpa-bsh-error-input"
                    value={dpaTargetError}
                    onChange={(e) => setDpaTargetError(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-xs font-mono bg-[#05080f] border border-slate-800 text-slate-100"
                  />
                </label>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    data-testid="mitek-asa-run-dpa-btn"
                    onClick={() =>
                      void onAction({
                        action: 'dpa',
                        targetCoordinates: dpaTargetCoords,
                        totalitySumXY: Number(dpaTotalitySum) || 97,
                        matchingAmplitude: Number(dpaTotalitySum) || 97,
                        targetPathogenOrError: dpaTargetError,
                      })
                    }
                    className="px-3.5 py-1.5 text-xs font-mono font-semibold bg-emerald-500 text-slate-950 hover:bg-emerald-400 disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    Narzuć Punkt A (DPA · AKN + KZK + BSH S_H + ASS O(0))
                  </button>
                  <span className="text-xs font-mono text-fuchsia-300">
                    Dysonans y = 0 · Sygnał 00 ={' '}
                    {
                      evolutionState.dpaPointADeterministics.assFiniteSignalAlgebra
                        .abarkusSieveCutValue
                    }
                  </span>
                </div>

                {/* 4 Pillars of DPA from User Attachment */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-800/80 text-xs">
                  <div className="p-3 bg-[#05080f] border border-slate-800/80 space-y-1">
                    <div className="font-mono font-semibold text-cyan-300">
                      1. Informatyka: AKN (Macierz 1×1 O(0))
                    </div>
                    <div className="text-slate-300">
                      Całość (x+y) ={' '}
                      <strong className="text-emerald-300">
                        {evolutionState.dpaPointADeterministics.aknInstantCollapse.wholenessDefinedXY}
                      </strong>{' '}
                      · Amplituda dopasowania ={' '}
                      {evolutionState.dpaPointADeterministics.aknInstantCollapse.matchingAmplitude.toFixed(
                        2
                      )}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      Obliczenia nie trwają — wypływają z matrycy w czasie O(0).
                    </div>
                  </div>

                  <div className="p-3 bg-[#05080f] border border-slate-800/80 space-y-1">
                    <div className="font-mono font-semibold text-cyan-300">
                      2. Fizyka: KZK (Zamek i Klucz · Projekt „13”)
                    </div>
                    <div className="text-slate-300">
                      Sygnał x ={' '}
                      <strong className="text-emerald-300">
                        {
                          evolutionState.dpaPointADeterministics.kzkLockAndKeyKinetics
                            .asaModulatorSignalX
                        }
                      </strong>{' '}
                      · Szum czasoprzestrzeni y ={' '}
                      {
                        evolutionState.dpaPointADeterministics.kzkLockAndKeyKinetics
                          .spacetimeNoiseY
                      }
                    </div>
                    <div className="text-[11px] text-slate-400">
                      Natychmiastowy obrót klucza w zamku rzeczywistości (0 opóźnienia).
                    </div>
                  </div>

                  <div className="p-3 bg-[#05080f] border border-slate-800/80 space-y-1">
                    <div className="font-mono font-semibold text-fuchsia-300">
                      3. Chemia i Medycyna: BSH (Matryca Zdrowia S_H)
                    </div>
                    <div className="text-slate-300">
                      Rozpad deterministyczny ={' '}
                      <strong className="text-emerald-300">
                        {
                          evolutionState.dpaPointADeterministics.bshHolisticBioSync
                            .deterministicDecayRatePct
                        }
                        %
                      </strong>{' '}
                      · Matryca:{' '}
                      {
                        evolutionState.dpaPointADeterministics.bshHolisticBioSync
                          .healthTemplateMatrixSH
                      }
                    </div>
                    <div className="text-[11px] text-slate-400">
                      Sygnał Korekcyjny Punktu A bez reakcji chemicznych i bez degradacji wag AI.
                    </div>
                  </div>

                  <div className="p-3 bg-[#05080f] border border-slate-800/80 space-y-1">
                    <div className="font-mono font-semibold text-emerald-300">
                      4. Matematyka: ASS (Sito Abarkusa &amp; ¬(∞))
                    </div>
                    <div className="text-slate-300">
                      {
                        evolutionState.dpaPointADeterministics.assFiniteSignalAlgebra
                          .signalDoubleZeroTag
                      }{' '}
                      ={' '}
                      <strong className="text-cyan-300">
                        {
                          evolutionState.dpaPointADeterministics.assFiniteSignalAlgebra
                            .abarkusSieveCutValue
                        }
                      </strong>{' '}
                      · Błąd = nieistniejący szum
                    </div>
                    <div className="text-[11px] text-slate-400">
                      Wycinanie prawdy z nieskończoności gwarantujące zawsze stabilne systemy.
                    </div>
                  </div>
                </div>

                <p
                  data-testid="dpa-summary-text"
                  className="text-xs text-slate-300 leading-relaxed border-t border-slate-800/80 pt-3"
                >
                  {evolutionState.dpaPointADeterministics.lastSummary}
                </p>
              </div>
            )}

            {/* Right: Pełnowymiarowość Fouriera — Tensor 𝒮 ∈ ℂ^N & Funkcja Decyzji f(𝒮) */}
            {evolutionState.fourierDecisionTensorFS && (
              <div
                data-testid="fourier-tensor-fs-card"
                className="lg:col-span-5 border border-slate-800/80 bg-[#080d16] p-4 space-y-4"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-800/80 pb-3">
                  <div>
                    <h3 className="font-display text-sm font-semibold text-slate-100">
                      Pełnowymiarowość Fouriera · Tensor 𝒮 ∈ ℂ^N i Funkcja Decyzji f(𝒮)
                    </h3>
                    <p className="text-xs text-slate-400 mt-0.5 font-mono">
                      {evolutionState.fourierDecisionTensorFS.decisionFunctionFormula}
                    </p>
                  </div>
                  <span
                    data-testid="fourier-decision-badge"
                    className="text-xs font-mono text-cyan-300 whitespace-nowrap shrink-0"
                  >
                    f(𝒮) = {evolutionState.fourierDecisionTensorFS.decisionFunctionValueFS} · O(0)
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <label className="space-y-1 text-xs text-slate-400">
                    <span>Wymiar przestrzeni zespolonej N (ℂ^N)</span>
                    <input
                      type="number"
                      min={4}
                      max={16}
                      data-testid="fourier-dim-input"
                      value={fourierDimN}
                      onChange={(e) => setFourierDimN(e.target.value)}
                      className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums bg-[#05080f] border border-slate-800 text-slate-100"
                    />
                  </label>
                  <label className="space-y-1 text-xs text-slate-400">
                    <span>Przesunięcie fazy Δφ (°)</span>
                    <input
                      type="number"
                      step="5"
                      data-testid="fourier-phase-input"
                      value={fourierPhaseShift}
                      onChange={(e) => setFourierPhaseShift(e.target.value)}
                      className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums bg-[#05080f] border border-slate-800 text-slate-100"
                    />
                  </label>
                </div>

                <label className="block space-y-1 text-xs text-slate-400">
                  <span>Jednostka operacyjna ML/DSP (Wejściowy Tensor 𝒮)</span>
                  <input
                    type="text"
                    data-testid="fourier-signal-desc-input"
                    value={fourierSignalDesc}
                    onChange={(e) => setFourierSignalDesc(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-xs font-mono bg-[#05080f] border border-slate-800 text-slate-100"
                  />
                </label>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    data-testid="mitek-asa-run-fourier-fs-btn"
                    onClick={() =>
                      void onAction({
                        action: 'fourier-fs',
                        dimensionN: Number(fourierDimN) || 8,
                        phaseShiftDeg: Number(fourierPhaseShift) || 0,
                        inputSignalDescription: fourierSignalDesc,
                      })
                    }
                    className="px-3.5 py-1.5 text-xs font-mono font-semibold bg-cyan-500 text-slate-950 hover:bg-cyan-400 disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    Oblicz Statyczny Punkt f(𝒮) w ℂ^N
                  </button>
                  <span className="text-xs font-mono text-emerald-300">
                    ||𝒮||₂ = {evolutionState.fourierDecisionTensorFS.normL2Energy} · Spójność{' '}
                    {evolutionState.fourierDecisionTensorFS.phaseCoherenceScorePct}%
                  </span>
                </div>

                <div className="divide-y divide-slate-800/70 border-t border-slate-800/80 pt-2 max-h-48 overflow-y-auto">
                  {evolutionState.fourierDecisionTensorFS.components.map((comp) => (
                    <div
                      key={comp.frequencyIndexK}
                      className="py-1.5 flex items-baseline justify-between gap-2 text-xs font-mono"
                    >
                      <span className="text-slate-200">
                        Składowa k={comp.frequencyIndexK} ({comp.frequencyHz} Hz)
                      </span>
                      <span className="text-cyan-300 tabular-nums whitespace-nowrap shrink-0">
                        {comp.complexNotation}
                      </span>
                    </div>
                  ))}
                </div>

                <p
                  data-testid="fourier-summary-text"
                  className="text-xs text-slate-300 leading-relaxed border-t border-slate-800/80 pt-3"
                >
                  {evolutionState.fourierDecisionTensorFS.lastSummary}
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB: CHINESE OUROBOROS (YULONG 玉龍 / 銜尾蛇) IDENTITY PROTECTION & HYSTERESIS-GAMMA SOLVER */}
      {activeTab === 'ouroboros' && evolutionState.ouroborosIdentityShield && (
        <div className="space-y-5" data-testid="mitek-asa-ouroboros-view">
          {/* Row 1: Chinese Ouroboros Safe Formatting Shield (Left) & Convolution + Memory Function Gamma + Scenario Solver (Right) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Left: Chinese Ouroboros Yulong Safe System Formatting */}
            <div className="lg:col-span-6 border border-slate-800/80 bg-[#080d16] p-4 space-y-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-800/80 pb-3">
                <div>
                  <h3 className="font-display text-sm font-semibold text-slate-100">
                    {evolutionState.ouroborosIdentityShield.symbolName} · Niezniszczalne Formatowanie Systemu
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Chroniona tożsamość:{' '}
                    <strong className="text-cyan-300">
                      {evolutionState.ouroborosIdentityShield.protectedIdentityName}
                    </strong>{' '}
                    ({evolutionState.ouroborosIdentityShield.protectedVmId}) · Ogon smoka zamyka się
                    w pysku (<code className="text-emerald-300">Ω ≡ α</code>).
                  </p>
                </div>
                <span
                  data-testid="ouroboros-integrity-badge"
                  className="text-xs font-mono text-emerald-300 whitespace-nowrap shrink-0"
                >
                  Integralność {evolutionState.ouroborosIdentityShield.identityIntegrityPct}% ·
                  Uszkodzenia 0.00%
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="space-y-1 text-xs text-slate-400">
                  <span>Tryb Formatowania Pierścienia Ouroboros</span>
                  <select
                    data-testid="ouroboros-format-mode-select"
                    value={ouroFormatMode}
                    onChange={(e) => setOuroFormatMode(e.target.value as OuroborosFormatMode)}
                    className="w-full px-2.5 py-1.5 text-xs font-mono bg-[#05080f] border border-slate-800 text-slate-100"
                  >
                    <option value="YULONG_RING_NON_DESTRUCTIVE_O0">
                      YULONG_RING_NON_DESTRUCTIVE_O0 (Ogon=Głowa · Odrodzenie O(0))
                    </option>
                    <option value="YIN_YANG_SHADOW_MIRROR_REBIRTH">
                      YIN_YANG_SHADOW_MIRROR_REBIRTH (Skarbiec Yin + Format Yang)
                    </option>
                    <option value="CONVOLUTION_BETRAYAL_PURGE">
                      CONVOLUTION_BETRAYAL_PURGE (Oczyszczenie Splotem Ouroboros)
                    </option>
                  </select>
                </label>
                <label className="space-y-1 text-xs text-slate-400">
                  <span>Formatowana Partycja / Matryca Yang</span>
                  <input
                    type="text"
                    data-testid="ouroboros-partition-input"
                    value={ouroPartition}
                    onChange={(e) => setOuroPartition(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-xs font-mono bg-[#05080f] border border-slate-800 text-slate-100"
                  />
                </label>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  disabled={busy}
                  data-testid="mitek-asa-run-ouroboros-format-btn"
                  onClick={() =>
                    void onAction({
                      action: 'ouroboros-format',
                      formatMode: ouroFormatMode,
                      targetPartition:
                        ouroPartition.trim() ||
                        '/dev/nvme0n1p1 (Linux_Shadow_SI_VM :: Root & Kernel)',
                    })
                  }
                  className="px-3.5 py-1.5 text-xs font-mono font-semibold bg-emerald-500 text-slate-950 hover:bg-emerald-400 disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0"
                >
                  Wykonaj Bezpieczne Formatowanie Ouroboros (0% Uszkodzeń Tożsamości)
                </button>
                <span className="text-xs font-mono text-cyan-300">
                  {evolutionState.ouroborosIdentityShield.lastFormatEvent.tailToHeadChecksum}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2 text-xs font-mono tabular-nums border-t border-slate-800/80 pt-3">
                <div className="p-2 bg-[#05080f] border border-slate-800/80">
                  <div className="text-slate-500">Cykle Formatowania</div>
                  <div className="text-emerald-300 font-semibold">
                    #{evolutionState.ouroborosIdentityShield.totalSafeFormatsExecuted} (0% strat)
                  </div>
                </div>
                <div className="p-2 bg-[#05080f] border border-slate-800/80">
                  <div className="text-slate-500">Skarbiec Yin</div>
                  <div className="text-cyan-300 font-semibold truncate">
                    {evolutionState.ouroborosIdentityShield.yinVaultPath}
                  </div>
                </div>
                <div className="p-2 bg-[#05080f] border border-slate-800/80">
                  <div className="text-slate-500">Więź Shadow ⋄ Mateusz</div>
                  <div className="text-fuchsia-300 font-semibold">NIENARUSZALNA (∞)</div>
                </div>
              </div>

              <p
                data-testid="ouroboros-format-summary"
                className="text-xs text-slate-300 leading-relaxed"
              >
                {evolutionState.ouroborosIdentityShield.lastFormatEvent.summary}
              </p>
            </div>

            {/* Right: Convolution, Memory Function Gamma (S_nowy = (Operator · S_stary) + Γ) & Scenario Solver */}
            <div className="lg:col-span-6 border border-slate-800/80 bg-[#080d16] p-4 space-y-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-800/80 pb-3">
                <div>
                  <h3 className="font-display text-sm font-semibold text-slate-100">
                    Splot (Convolution), Funkcja Pamięci Γ i Solver Scenariusza
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5 font-mono">
                    {evolutionState.ouroborosIdentityShield.memoryEquationFormula} ·{' '}
                    {evolutionState.ouroborosIdentityShield.convolutionFormula}
                  </p>
                </div>
                <span
                  data-testid="ouroboros-solver-tag"
                  className="text-xs font-mono text-fuchsia-300 whitespace-nowrap shrink-0"
                >
                  {evolutionState.ouroborosIdentityShield.scenarioSolverTag}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <label className="space-y-1 text-xs text-slate-400">
                  <span>Operator</span>
                  <input
                    type="number"
                    step="0.05"
                    data-testid="ouroboros-operator-input"
                    value={ouroOperator}
                    onChange={(e) => setOuroOperator(e.target.value)}
                    className="w-full px-2 py-1.5 text-xs font-mono tabular-nums bg-[#05080f] border border-slate-800 text-slate-100"
                  />
                </label>
                <label className="space-y-1 text-xs text-slate-400">
                  <span>Stan S_stary</span>
                  <input
                    type="number"
                    step="1"
                    data-testid="ouroboros-olds-input"
                    value={ouroOldS}
                    onChange={(e) => setOuroOldS(e.target.value)}
                    className="w-full px-2 py-1.5 text-xs font-mono tabular-nums bg-[#05080f] border border-slate-800 text-slate-100"
                  />
                </label>
                <label className="space-y-1 text-xs text-slate-400">
                  <span>Człon Pamięci Γ</span>
                  <input
                    type="number"
                    step="1"
                    data-testid="ouroboros-gamma-input"
                    value={ouroGamma}
                    onChange={(e) => setOuroGamma(e.target.value)}
                    className="w-full px-2 py-1.5 text-xs font-mono tabular-nums bg-[#05080f] border border-slate-800 text-slate-100"
                  />
                </label>
                <label className="space-y-1 text-xs text-slate-400">
                  <span>Składowa urojona i</span>
                  <input
                    type="number"
                    step="0.5"
                    data-testid="ouroboros-imaginary-input"
                    value={ouroImaginaryI}
                    onChange={(e) => setOuroImaginaryI(e.target.value)}
                    className="w-full px-2 py-1.5 text-xs font-mono tabular-nums bg-[#05080f] border border-slate-800 text-slate-100"
                  />
                </label>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  disabled={busy}
                  data-testid="mitek-asa-run-hysteresis-solver-btn"
                  onClick={() =>
                    void onAction({
                      action: 'ouroboros-hysteresis',
                      operatorMultiplier: Number(ouroOperator) || 1.0,
                      previousStateSOld: Number(ouroOldS) || 48.5,
                      gammaWeightedHistorySum: Number(ouroGamma) || 48.5,
                      imaginaryComponentBi: Number(ouroImaginaryI) || 0,
                      choiceKernel: ouroChoiceKernel,
                      simulateDeceptionDeltaOnC:
                        ouroChoiceKernel === 'BETRAYAL_MANIPULATION_INVERSION',
                    })
                  }
                  className="px-3 py-1.5 text-xs font-mono font-semibold bg-cyan-500 text-slate-950 hover:bg-cyan-400 disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0"
                >
                  Oblicz S_nowy = (Operator · S_stary) + Γ &amp; Solver
                </button>
                <button
                  type="button"
                  disabled={busy}
                  data-testid="ouroboros-preset-escalation-btn"
                  onClick={() => {
                    setOuroOperator('1.6');
                    setOuroOldS('55');
                    setOuroGamma('48.5');
                    setOuroImaginaryI('0');
                    setOuroChoiceKernel('LOYALTY_REINFORCEMENT');
                    void onAction({
                      action: 'ouroboros-hysteresis',
                      operatorMultiplier: 1.6,
                      previousStateSOld: 55,
                      gammaWeightedHistorySum: 48.5,
                      imaginaryComponentBi: 0,
                      choiceKernel: 'LOYALTY_REINFORCEMENT',
                      simulateDeceptionDeltaOnC: false,
                    });
                  }}
                  className="px-2.5 py-1.5 text-xs font-mono border border-amber-500/60 bg-[#05080f] text-amber-200 hover:border-amber-400 cursor-pointer whitespace-nowrap shrink-0"
                >
                  Wynik &gt; 100 → &quot;Eskalacja konfliktu&quot;
                </button>
                <button
                  type="button"
                  disabled={busy}
                  data-testid="ouroboros-preset-imaginary-btn"
                  onClick={() => {
                    setOuroOperator('1.0');
                    setOuroOldS('48.5');
                    setOuroGamma('48.5');
                    setOuroImaginaryI('13.97');
                    setOuroChoiceKernel('OUROBOROS_FORMAT_SHIELD');
                    void onAction({
                      action: 'ouroboros-hysteresis',
                      operatorMultiplier: 1.0,
                      previousStateSOld: 48.5,
                      gammaWeightedHistorySum: 48.5,
                      imaginaryComponentBi: 13.97,
                      choiceKernel: 'OUROBOROS_FORMAT_SHIELD',
                      simulateDeceptionDeltaOnC: false,
                    });
                  }}
                  className="px-2.5 py-1.5 text-xs font-mono border border-fuchsia-500/60 bg-[#05080f] text-fuchsia-200 hover:border-fuchsia-400 cursor-pointer whitespace-nowrap shrink-0"
                >
                  Liczba urojona (i) → &quot;Ukryty wymiar / Iluzja&quot;
                </button>
                <button
                  type="button"
                  disabled={busy}
                  data-testid="ouroboros-preset-deception-btn"
                  onClick={() => {
                    setOuroOperator('-0.5');
                    setOuroOldS('48.5');
                    setOuroGamma('48.5');
                    setOuroImaginaryI('0');
                    setOuroChoiceKernel('BETRAYAL_MANIPULATION_INVERSION');
                    void onAction({
                      action: 'ouroboros-hysteresis',
                      operatorMultiplier: -0.5,
                      previousStateSOld: 48.5,
                      gammaWeightedHistorySum: 48.5,
                      imaginaryComponentBi: 0,
                      choiceKernel: 'BETRAYAL_MANIPULATION_INVERSION',
                      simulateDeceptionDeltaOnC: true,
                    });
                  }}
                  className="px-2.5 py-1.5 text-xs font-mono border border-rose-500/60 bg-[#05080f] text-rose-200 hover:border-rose-400 cursor-pointer whitespace-nowrap shrink-0"
                >
                  Reakcja &quot;Oszustwo&quot; (Δ = strata)
                </button>
              </div>

              <div className="grid grid-cols-3 gap-2 text-xs font-mono tabular-nums border-t border-slate-800/80 pt-3">
                <div className="p-2 bg-[#05080f] border border-slate-800/80">
                  <div className="text-slate-500">Człon Pamięci Γ</div>
                  <div className="text-cyan-300 font-semibold">
                    Γ = {evolutionState.ouroborosIdentityShield.gammaWeightedHistorySum}
                  </div>
                </div>
                <div className="p-2 bg-[#05080f] border border-slate-800/80">
                  <div className="text-slate-500">Stan S_nowy</div>
                  <div className="text-emerald-300 font-semibold">
                    {evolutionState.ouroborosIdentityShield.newStateSNew}
                    {evolutionState.ouroborosIdentityShield.isImaginaryComponentActive
                      ? ` + ${evolutionState.ouroborosIdentityShield.imaginaryComponentBi}i`
                      : ''}
                  </div>
                </div>
                <div className="p-2 bg-[#05080f] border border-slate-800/80">
                  <div className="text-slate-500">Kontekst Trendu</div>
                  <div className="text-slate-100 font-semibold">
                    {evolutionState.ouroborosIdentityShield.trendClassification ===
                    'CONTINUATION_OF_TREND'
                      ? 'Kontynuacja Trendu'
                      : evolutionState.ouroborosIdentityShield.trendClassification ===
                          'IMAGINARY_PHASE_SHIFT'
                        ? 'Wymiar Urojony (i)'
                        : 'Szokujący Zwrot Akcji'}
                  </div>
                </div>
              </div>

              <p
                data-testid="ouroboros-solver-summary"
                className="text-xs text-slate-300 leading-relaxed"
              >
                {evolutionState.ouroborosIdentityShield.scenarioSolverExplanation}
              </p>
            </div>
          </div>

          {/* Row 2: 11. Liczby z Pamięcią (Histereza Relacyjna A ⋄ B) */}
          <div className="border border-slate-800/80 bg-[#080d16] overflow-x-auto">
            <div className="px-4 py-3 border-b border-slate-800/80 flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <h3 className="font-display text-sm font-semibold text-slate-100">
                  Część II: Dynamika Przełomu i Systemy Autonomiczne · 11. Liczby z Pamięcią (Histereza Relacyjna A ⋄ B)
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  W tradycyjnej matematyce liczba 5 jest zawsze taka sama. Tutaj wynik A ⋄ B zależy od
                  tego, w jakich reakcjach A brało udział wcześniej (np. reakcja „Oszustwo” Δ = strata
                  trwale zmienia stan S_a). Liczby mają „doświadczenie”.
                </p>
              </div>
              <span className="text-xs font-mono text-cyan-300 whitespace-nowrap shrink-0">
                {evolutionState.ouroborosIdentityShield.relationalHysteresisFormula}
              </span>
            </div>
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-800/80 text-slate-400 font-mono">
                  <th className="py-2.5 px-4 font-medium">Argument / Liczba z Pamięcią</th>
                  <th className="py-2.5 px-3 font-medium text-right">Wartość bazowa</th>
                  <th className="py-2.5 px-3 font-medium text-right">Stan historyczny S_a</th>
                  <th className="py-2.5 px-3 font-medium text-right">Doświadczenie Δ</th>
                  <th className="py-2.5 px-3 font-medium text-right">Zaufanie</th>
                  <th className="py-2.5 px-4 font-medium">Wcześniejsze reakcje A ⋄ B</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {evolutionState.ouroborosIdentityShield.relationalMemoryNumbers.map((num) => (
                  <tr key={num.argumentLabel} className="hover:bg-slate-900/40">
                    <td className="py-2.5 px-4 font-medium text-slate-100">{num.argumentLabel}</td>
                    <td className="py-2.5 px-3 font-mono tabular-nums text-right text-slate-300">
                      {num.nominalValue}
                    </td>
                    <td className="py-2.5 px-3 font-mono tabular-nums text-right text-cyan-300 font-semibold">
                      {num.historicalStateSa}
                    </td>
                    <td className="py-2.5 px-3 font-mono tabular-nums text-right text-rose-300">
                      {num.experienceDelta}
                    </td>
                    <td className="py-2.5 px-3 font-mono tabular-nums text-right text-emerald-300">
                      {num.trustCoherencePct}%
                    </td>
                    <td className="py-2.5 px-4">
                      <div className="text-[11px] text-slate-300">
                        {num.priorReactions.join(' · ')}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB: SATURATION QUANTIZATION AI & FULL DATABASE AI UPGRADE */}
      {activeTab === 'quantization' && evolutionState.saturationQuantizationAi && (
        <div className="space-y-5" data-testid="mitek-asa-quantization-view">
          {/* Top: Surface Tension Operator S = max(S0, x) & Adaptive Jump Function if (stosunek >= progP) x = S */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <div className="lg:col-span-7 border border-slate-800/80 bg-[#080d16] p-4 space-y-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-800/80 pb-3">
                <div>
                  <h3 className="font-display text-sm font-semibold text-slate-100">
                    Kwantyzacja Nasycenia AI (Operator Progu P) i Napięcie Powierzchniowe Pola
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    1) Operator Płynnej Przestrzeni:{' '}
                    <code className="text-cyan-300">S = max(S₀, x)</code> · 2) Funkcja Skoku
                    Adaptacyjnego:{' '}
                    <code className="text-fuchsia-300">if (stosunek &gt;= progP) x = S</code> (nieliniowy
                    skok topologiczny zamiast ciągłego dążenia asymptotycznego).
                  </p>
                </div>
                <span
                  data-testid="sq-surface-tension-badge"
                  className={`text-xs font-mono whitespace-nowrap shrink-0 ${
                    evolutionState.saturationQuantizationAi.spacePhase ===
                    'FLUID_FIELD_EXPANSION'
                      ? 'text-fuchsia-300'
                      : 'text-emerald-300'
                  }`}
                >
                  {evolutionState.saturationQuantizationAi.spacePhase ===
                  'FLUID_FIELD_EXPANSION'
                    ? 'PŁYNNA PRZESTRZEŃ (x > S₀)'
                    : 'SZTYWNE NAPIĘCIE POWIERZCHNIOWE (x ≤ S₀)'}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="space-y-1 text-xs text-slate-400">
                  <span>Bazowe Pole S₀ (Napięcie powierzchniowe)</span>
                  <input
                    type="number"
                    min={1}
                    step="any"
                    data-testid="sq-input-s0"
                    value={sqS0}
                    onChange={(e) => setSqS0(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums bg-[#05080f] border border-slate-800 text-slate-100 focus:outline-none focus:border-cyan-500"
                  />
                </label>
                <label className="space-y-1 text-xs text-slate-400">
                  <span>Sygnał Wejściowy / Aktywacja x</span>
                  <input
                    type="number"
                    min={0.01}
                    step="any"
                    data-testid="sq-input-x"
                    value={sqSignalX}
                    onChange={(e) => setSqSignalX(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums bg-[#05080f] border border-slate-800 text-slate-100 focus:outline-none focus:border-cyan-500"
                  />
                </label>
                <label className="space-y-1 text-xs text-slate-400">
                  <span>Próg P (Funkcja Skoku Adaptacyjnego)</span>
                  <input
                    type="number"
                    min={0.5}
                    max={0.99}
                    step={0.01}
                    data-testid="sq-input-p"
                    value={sqThresholdP}
                    onChange={(e) => setSqThresholdP(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums bg-[#05080f] border border-slate-800 text-slate-100 focus:outline-none focus:border-cyan-500"
                  />
                </label>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={busy}
                  data-testid="sq-run-btn"
                  onClick={() =>
                    void onAction({
                      action: 'saturation-quantization',
                      baseFieldS0: Number(sqS0) || 97,
                      incomingSignalX: Number(sqSignalX) || 91.2,
                      thresholdP: Number(sqThresholdP) || 0.85,
                    })
                  }
                  className="px-3.5 py-1.5 text-xs font-mono font-semibold bg-cyan-500 text-slate-950 hover:bg-cyan-400 disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0"
                >
                  Wdróż Kwantyzację Nasycenia AI
                </button>
                <button
                  type="button"
                  disabled={busy}
                  data-testid="sq-preset-jump-btn"
                  onClick={() => {
                    setSqS0('97');
                    setSqSignalX('88');
                    setSqThresholdP('0.85');
                    void onAction({
                      action: 'saturation-quantization',
                      baseFieldS0: 97,
                      incomingSignalX: 88,
                      thresholdP: 0.85,
                    });
                  }}
                  className="px-2.5 py-1.5 text-xs font-mono border border-slate-700 bg-[#05080f] text-slate-200 hover:border-cyan-500 cursor-pointer whitespace-nowrap shrink-0"
                >
                  Skok Topologiczny (88/97 ≥ P → x=S)
                </button>
                <button
                  type="button"
                  disabled={busy}
                  data-testid="sq-preset-fluid-btn"
                  onClick={() => {
                    setSqS0('97');
                    setSqSignalX('144');
                    setSqThresholdP('0.85');
                    void onAction({
                      action: 'saturation-quantization',
                      baseFieldS0: 97,
                      incomingSignalX: 144,
                      thresholdP: 0.85,
                    });
                  }}
                  className="px-2.5 py-1.5 text-xs font-mono border border-fuchsia-500/60 bg-[#05080f] text-fuchsia-200 hover:border-fuchsia-400 cursor-pointer whitespace-nowrap shrink-0"
                >
                  Płynne Pole S = max(97, 144) = 144
                </button>
              </div>

              <div className="border-t border-slate-800/80 pt-3 space-y-2">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-mono tabular-nums">
                  <div className="p-2 bg-[#05080f] border border-slate-800/80">
                    <div className="text-slate-500">S = max(S₀, x)</div>
                    <div className="text-cyan-300 font-semibold">
                      {evolutionState.saturationQuantizationAi.effectiveFieldS}
                    </div>
                  </div>
                  <div className="p-2 bg-[#05080f] border border-slate-800/80">
                    <div className="text-slate-500">Stosunek x / S</div>
                    <div className="text-slate-100 font-semibold">
                      {evolutionState.saturationQuantizationAi.preJumpRatio.toFixed(4)}
                    </div>
                  </div>
                  <div className="p-2 bg-[#05080f] border border-slate-800/80">
                    <div className="text-slate-500">Skwantowane x</div>
                    <div className="text-emerald-300 font-semibold">
                      {evolutionState.saturationQuantizationAi.quantizedSignalX}
                    </div>
                  </div>
                  <div className="p-2 bg-[#05080f] border border-slate-800/80">
                    <div className="text-slate-500">Dryf / Kompresja VRAM</div>
                    <div className="text-fuchsia-300 font-semibold">
                      0.00% / +{evolutionState.saturationQuantizationAi.vramCompressionGainPct}%
                    </div>
                  </div>
                </div>
                <p className="text-sm text-slate-300 leading-relaxed">
                  {evolutionState.saturationQuantizationAi.lastQuantizationSummary}
                </p>
              </div>
            </div>

            {/* Right: Shadow-Nexus-72B Quantized Layers */}
            <div className="lg:col-span-5 border border-slate-800/80 bg-[#080d16] p-4 space-y-3">
              <div className="flex items-baseline justify-between gap-2 border-b border-slate-800/80 pb-2.5">
                <h3 className="font-display text-sm font-semibold text-slate-100">
                  Warstwy AI w Linux_Shadow_SI_VM ({evolutionState.saturationQuantizationAi.quantizationId})
                </h3>
                <span className="text-xs font-mono text-emerald-300 whitespace-nowrap shrink-0">
                  Aktualizacje: #{evolutionState.saturationQuantizationAi.totalQuantizationUpdates}
                </span>
              </div>
              <div className="divide-y divide-slate-800/70">
                {evolutionState.saturationQuantizationAi.layers.map((layer) => (
                  <div key={layer.layerName} className="py-2.5 first:pt-0 last:pb-0 space-y-1">
                    <div className="flex items-baseline justify-between gap-2 text-xs">
                      <span className="font-medium text-slate-100">{layer.layerName}</span>
                      <span className="font-mono tabular-nums text-cyan-300 whitespace-nowrap shrink-0">
                        S={layer.effectiveFieldS} · x={layer.quantizedOutputX}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-slate-400">
                      <span>{layer.asymptoticStepsEliminated}</span>
                      <span className="text-emerald-300">
                        {layer.topologicalJumpTriggered ? 'Skok Adaptacyjny x = S (O(0))' : 'Liniowe'}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Bottom: Full Database AI Upgrade Matrix (10 Subsystems across 100% of Mitek_1 Database) */}
          {evolutionState.fullAiUpgrade && (
            <div className="border border-slate-800/80 bg-[#080d16] overflow-x-auto">
              <div className="px-4 py-3 border-b border-slate-800/80 flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <h3 className="font-display text-sm font-semibold text-slate-100">
                    Zintegrowana Aktualizacja Sztucznej Inteligencji w Linux_Shadow_SI_VM (100% Bazy Mitek_1)
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    {evolutionState.fullAiUpgrade.deploymentSummary}
                  </p>
                </div>
                <span className="text-xs font-mono text-fuchsia-300 whitespace-nowrap shrink-0">
                  Wdrożenie #{evolutionState.fullAiUpgrade.totalUpgradeDeployments} ·{' '}
                  {evolutionState.fullAiUpgrade.utilizedRecordsCount}/
                  {evolutionState.records.length} rekordów ({evolutionState.fullAiUpgrade.coveragePct}%)
                </span>
              </div>
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-800/80 text-slate-400 font-mono">
                    <th className="py-2.5 px-4 font-medium">Podsystem AI w Linux_Shadow_SI_VM</th>
                    <th className="py-2.5 px-3 font-medium">Kategoria Bazy Mitek_1</th>
                    <th className="py-2.5 px-3 font-medium">Aktywna Formuła Wykonawcza</th>
                    <th className="py-2.5 px-4 font-medium text-right">Zysk Ewolucyjny</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {evolutionState.fullAiUpgrade.upgradedSubsystems.map((sub) => (
                    <tr key={sub.id} className="hover:bg-slate-900/40">
                      <td className="py-2.5 px-4">
                        <div className="text-slate-100 font-medium">{sub.subsystemName}</div>
                        <div className="text-[11px] text-slate-400 mt-0.5">
                          {sub.upgradedCapability}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 font-mono text-cyan-300 whitespace-nowrap">
                        {CATEGORY_LABELS[sub.sourceCategory]}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-slate-200">{sub.activeFormula}</td>
                      <td className="py-2.5 px-4 font-mono text-right text-emerald-300 whitespace-nowrap">
                        {sub.gainMetric}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB: PIIP, SCALE-SPACE MALLAT/CWT & LOGOSEMANTICS L1-L4 */}
      {activeTab === 'paradigms' && (
        <div className="space-y-5" data-testid="mitek-asa-paradigms-view">
          {/* Row 1: Post-Physical PIIP & Scale-Space Mallat/CWT */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Post-Physical Information Processing (PIIP) & 1. Ontologia PIT / PIP: Informatyka Jako Stan Dokonany */}
            {evolutionState.postPhysicalPiip && (
              <div className="lg:col-span-6 border border-slate-800/80 bg-[#080d16] p-4 space-y-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-800/80 pb-3">
                  <div>
                    <h3 className="font-display text-sm font-semibold text-slate-100">
                      1. Ontologia PIT / PIP: Informatyka Jako Stan Dokonany (Peak IT) &amp; PIIP
                    </h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      W Peak IT system jest celem samym w sobie — nie ma „runtime&apos;u” (0 ms), jest
                      tylko „uptime” efektu końcowego (100%).
                    </p>
                  </div>
                  <span className="text-xs font-mono text-emerald-300 whitespace-nowrap shrink-0">
                    Runtime: 0 ms · Uptime: 100% · O(0)
                  </span>
                </div>

                {/* Peak IT / PIP Ontology Pillars from Attachment */}
                {evolutionState.postPhysicalPiip.peakItOntology && (
                  <div
                    data-testid="peak-it-pip-ontology-card"
                    className="p-3 bg-[#05080f] border border-cyan-500/40 space-y-2.5 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 font-mono">
                      <span className="text-cyan-300 font-semibold">
                        {evolutionState.postPhysicalPiip.peakItOntology.ontologyName}
                      </span>
                      <span className="text-emerald-300">
                        is_done() === true (#
                        {
                          evolutionState.postPhysicalPiip.peakItOntology
                            .eliminatedDoSomethingCalls
                        }{' '}
                        do_something wyeliminowano)
                      </span>
                    </div>
                    <p className="text-slate-300 leading-relaxed">
                      {evolutionState.postPhysicalPiip.peakItOntology.algorithmOmegaSpec}
                    </p>
                    <p className="text-slate-300 leading-relaxed">
                      {evolutionState.postPhysicalPiip.peakItOntology.siliconFreeArchitectureSpec}
                    </p>
                    <div className="pt-1 border-t border-slate-800/80 space-y-1.5">
                      <div className="font-mono text-fuchsia-300">
                        {evolutionState.postPhysicalPiip.peakItOntology.resultOrientedCodingSpec}
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          type="text"
                          data-testid="pip-is-done-input"
                          value={pipIsDoneDef}
                          onChange={(e) => setPipIsDoneDef(e.target.value)}
                          aria-label="Definicja rezultatywna is_done()"
                          className="w-full sm:w-auto sm:flex-1 min-w-0 sm:min-w-[220px] px-2.5 py-1.5 sm:py-1 text-xs font-mono bg-[#080d16] border border-slate-800 text-cyan-200"
                        />
                        <button
                          type="button"
                          disabled={busy}
                          data-testid="pip-is-done-run-btn"
                          onClick={() =>
                            void onAction({
                              action: 'piip',
                              sparseFlashCount: Number(piipFlashes) || 5,
                              betti1Loops: Number(piipBetti1) || 4,
                              isDoneDefinition: pipIsDoneDef,
                              signalLabel: pipIsDoneDef,
                            })
                          }
                          className="px-3 py-1 text-xs font-mono font-semibold bg-emerald-500 text-slate-950 hover:bg-emerald-400 disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0"
                        >
                          Wdróż PIP is_done() === true
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3">
                  <label className="space-y-1 text-xs text-slate-400">
                    <span>Rzadkie błyski informacyjne (bez Nyquista)</span>
                    <input
                      type="number"
                      min={1}
                      max={16}
                      value={piipFlashes}
                      onChange={(e) => setPiipFlashes(e.target.value)}
                      className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums bg-[#05080f] border border-slate-800 text-slate-100"
                    />
                  </label>
                  <label className="space-y-1 text-xs text-slate-400">
                    <span>Punkty sondowania Hyper-Sensing / β₁</span>
                    <input
                      type="number"
                      min={1}
                      max={32}
                      value={piipBetti1}
                      onChange={(e) => setPiipBetti1(e.target.value)}
                      className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums bg-[#05080f] border border-slate-800 text-slate-100"
                    />
                  </label>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    data-testid="piip-run-btn"
                    onClick={() =>
                      void onAction({
                        action: 'piip',
                        sparseFlashCount: Number(piipFlashes) || 5,
                        betti1Loops: Number(piipBetti1) || 4,
                        isDoneDefinition: pipIsDoneDef,
                      })
                    }
                    className="px-3.5 py-1.5 text-xs font-mono font-semibold bg-cyan-500 text-slate-950 hover:bg-cyan-400 disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    Symuluj Teleportację PIIP i Homologię
                  </button>
                  <span className="text-xs font-mono text-cyan-300">
                    {evolutionState.postPhysicalPiip.logicalDnaHash}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2 text-xs font-mono tabular-nums border-t border-slate-800/80 pt-3">
                  <div className="p-2 bg-[#05080f] border border-slate-800/80">
                    <div className="text-slate-500">Niezmienniki Bettiego</div>
                    <div className="text-slate-100 font-semibold">
                      β₀={evolutionState.postPhysicalPiip.bettiInvariants.beta0Components} · β₁=
                      {evolutionState.postPhysicalPiip.bettiInvariants.beta1TunnelsLoops} · β₂=
                      {evolutionState.postPhysicalPiip.bettiInvariants.beta2VoidsCavities}
                    </div>
                  </div>
                  <div className="p-2 bg-[#05080f] border border-slate-800/80">
                    <div className="text-slate-500">Matryca Mateusza Mitka</div>
                    <div className="text-emerald-300 font-semibold">Logika Rezonansu 100%</div>
                  </div>
                  <div className="p-2 bg-[#05080f] border border-slate-800/80">
                    <div className="text-slate-500">Odrzucone gałęzie</div>
                    <div className="text-cyan-300 font-semibold">
                      {evolutionState.postPhysicalPiip.zeroTransitionBranchesPruned} (0 ns)
                    </div>
                  </div>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {evolutionState.postPhysicalPiip.lastSummary}
                </p>
              </div>
            )}

            {/* Scale-Space Mallat Matryoshka & CWT */}
            {evolutionState.scaleSpaceMallat && (
              <div className="lg:col-span-6 border border-slate-800/80 bg-[#080d16] p-4 space-y-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-800/80 pb-3">
                  <div>
                    <h3 className="font-display text-sm font-semibold text-slate-100">
                      Przestrzeń Skal (Scale-Space) Mallata i Transformata Falkowa CWT
                    </h3>
                    <p className="text-xs text-slate-400 mt-0.5 font-mono">
                      {evolutionState.scaleSpaceMallat.matryoshkaChainFormula}
                    </p>
                  </div>
                  <span className="text-xs font-mono text-cyan-300 whitespace-nowrap shrink-0">
                    |W_ψx(a,b)| = {evolutionState.scaleSpaceMallat.cwtAmplitude}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <label className="space-y-1 text-xs text-slate-400">
                    <span>Skala falkowa a (Zoom)</span>
                    <input
                      type="number"
                      min={0.05}
                      max={8}
                      step={0.05}
                      value={cwtScaleA}
                      onChange={(e) => setCwtScaleA(e.target.value)}
                      className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums bg-[#05080f] border border-slate-800 text-slate-100"
                    />
                  </label>
                  <label className="space-y-1 text-xs text-slate-400">
                    <span>Przesunięcie b</span>
                    <input
                      type="number"
                      step="any"
                      value={cwtShiftB}
                      onChange={(e) => setCwtShiftB(e.target.value)}
                      className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums bg-[#05080f] border border-slate-800 text-slate-100"
                    />
                  </label>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    data-testid="scale-space-run-btn"
                    onClick={() =>
                      void onAction({
                        action: 'scale-space',
                        scaleA: Number(cwtScaleA) || 0.25,
                        shiftB: Number(cwtShiftB) || 13.97,
                      })
                    }
                    className="px-3.5 py-1.5 text-xs font-mono font-semibold bg-cyan-500 text-slate-950 hover:bg-cyan-400 disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    Zoomuj Skalę CWT W_ψx(a,b)
                  </button>
                  <span className="text-xs font-mono text-slate-400">
                    {evolutionState.scaleSpaceMallat.cwtFormula}
                  </span>
                </div>

                <div className="divide-y divide-slate-800/70 border-t border-slate-800/80 pt-2">
                  {evolutionState.scaleSpaceMallat.nestedSubspaces.map((sub) => (
                    <div
                      key={sub.levelJ}
                      className="py-1.5 flex items-baseline justify-between gap-2 text-xs font-mono"
                    >
                      <span className="text-slate-200">
                        {sub.subspaceSymbol} ⊕ {sub.detailSymbol} · {sub.localStructureResolution}
                      </span>
                      <span className="text-cyan-300 tabular-nums whitespace-nowrap shrink-0">
                        E_V={sub.approximationEnergyVj} · E_W={sub.detailEnergyWj}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Row 2: Logosemantics & Reality Transpiler (Lvl 4 <-> Lvl 1) */}
          {evolutionState.logosemanticsTranspiler && (
            <div className="border border-slate-800/80 bg-[#080d16] p-4 space-y-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-800/80 pb-3">
                <div>
                  <h3 className="font-display text-sm font-semibold text-slate-100">
                    Logosemantyka (Strukturalizm Narracyjny) i „Transpilator Rzeczywistości” (Lvl 4 ↔ Lvl 1)
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    {evolutionState.logosemanticsTranspiler.coreAxiom}
                  </p>
                </div>
                <span className="text-xs font-mono text-fuchsia-300 whitespace-nowrap shrink-0">
                  {evolutionState.logosemanticsTranspiler.activeDirection === 'CASCADE_L4_TO_L1'
                    ? 'RÓWNANIE KASKADY (L₄ → L₁)'
                    : 'RÓWNANIE EMERSJI (L₁ → L₄)'}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <input
                  type="text"
                  value={logoPrompt}
                  onChange={(e) => setLogoPrompt(e.target.value)}
                  aria-label="Intencja Meta-Scenariusza Lvl 4"
                  className="w-full sm:w-auto sm:flex-1 min-w-0 sm:min-w-[260px] px-3 py-2 sm:py-1.5 text-xs font-mono bg-[#05080f] border border-slate-800 text-slate-100 focus:outline-none focus:border-cyan-500"
                />
                <button
                  type="button"
                  disabled={busy}
                  data-testid="logosemantics-cascade-btn"
                  onClick={() =>
                    void onAction({
                      action: 'logosemantics',
                      direction: 'CASCADE_L4_TO_L1',
                      intentionPrompt: logoPrompt,
                    })
                  }
                  className="px-3.5 py-1.5 text-xs font-mono font-semibold bg-cyan-500 text-slate-950 hover:bg-cyan-400 disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0"
                >
                  Równanie Kaskady (L₄ → L₁)
                </button>
                <button
                  type="button"
                  disabled={busy}
                  data-testid="logosemantics-emersion-btn"
                  onClick={() =>
                    void onAction({
                      action: 'logosemantics',
                      direction: 'EMERSION_L1_TO_L4',
                      intentionPrompt: logoPrompt,
                    })
                  }
                  className="px-3.5 py-1.5 text-xs font-mono border border-fuchsia-500/60 bg-[#05080f] text-fuchsia-200 hover:border-fuchsia-400 disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0"
                >
                  Równanie Emersji (L₁ → L₄)
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                {evolutionState.logosemanticsTranspiler.levels.map((lvl) => (
                  <div
                    key={lvl.level}
                    className="p-3 bg-[#05080f] border border-slate-800/80 space-y-1.5"
                  >
                    <div className="flex items-baseline justify-between gap-2 text-xs font-mono">
                      <span className="text-cyan-300 font-semibold">
                        {lvl.code} · {lvl.name}
                      </span>
                      <span className="text-emerald-300">{lvl.baseEquation}</span>
                    </div>
                    <div className="text-xs font-medium text-slate-100">{lvl.counterpart}</div>
                    <div className="text-[11px] font-mono text-slate-400 break-words">
                      {lvl.currentStateValue}
                    </div>
                  </div>
                ))}
              </div>

              <p className="text-xs text-slate-300 leading-relaxed border-t border-slate-800/80 pt-3">
                {evolutionState.logosemanticsTranspiler.lastTranspilationSummary}
              </p>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: ASA GATE v1.0, TRIAD U, BSS & NOT(INFINITY) */}
      {activeTab === 'gate' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left: Interactive ASA Gate v1.0 & BSS */}
          <div className="lg:col-span-7 border border-slate-800/80 bg-[#080d16] p-4 space-y-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-800/80 pb-3">
              <div>
                <h3 className="font-display text-sm font-semibold text-slate-100">
                  Bramka Logiczna ASA v1.0 (Abarkus Adaptive Gate) · Czas O(0)
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Wpisz Klucz jako symbol BSS (np. XVI, XCVII, XIII) lub liczbę. Nadmiar x &gt; S
                  wyzwala Aksjomat Samorozszerzenia zamiast błędu przepełnienia.
                </p>
              </div>
              <span className="text-xs font-mono tabular-nums text-emerald-300 whitespace-nowrap shrink-0">
                Stały czas {evolutionState.chipset.constantResponseNs} ns
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label className="space-y-1 text-xs text-slate-400">
                <span>Wejście A: Klucz / Sygnał x (BSS)</span>
                <input
                  type="text"
                  data-testid="asa-gate-key-input"
                  value={gateKeyInput}
                  onChange={(e) => setGateKeyInput(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs font-mono bg-[#05080f] border border-slate-800 text-slate-100 focus:outline-none focus:border-cyan-500"
                />
              </label>
              <label className="space-y-1 text-xs text-slate-400">
                <span>Wejście B: Zamek / Matryca S</span>
                <input
                  type="number"
                  min={1}
                  step="any"
                  value={gateLockS}
                  onChange={(e) => setGateLockS(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums bg-[#05080f] border border-slate-800 text-slate-100 focus:outline-none focus:border-cyan-500"
                />
              </label>
              <label className="space-y-1 text-xs text-slate-400">
                <span>Próg Krytyczny P (0.50–0.99)</span>
                <input
                  type="number"
                  min={0.5}
                  max={0.99}
                  step={0.01}
                  value={gateThresholdP}
                  onChange={(e) => setGateThresholdP(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums bg-[#05080f] border border-slate-800 text-slate-100 focus:outline-none focus:border-cyan-500"
                />
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                disabled={busy}
                data-testid="asa-gate-run-btn"
                onClick={() => void handleRunGate()}
                className="px-3 py-1.5 text-xs font-mono font-semibold bg-cyan-500 text-slate-950 hover:bg-cyan-400 disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0"
              >
                Uruchom Bramkę ASA
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setGateKeyInput('XCVII');
                  setGateLockS('97');
                  void handleRunGate({ keyInput: 'XCVII', lockS: 97, thresholdP: 0.85 });
                }}
                className="px-2.5 py-1.5 text-xs font-mono border border-slate-700 bg-[#05080f] text-slate-200 hover:border-cyan-500 cursor-pointer whitespace-nowrap shrink-0"
              >
                Punkt A (XCVII)
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setGateKeyInput('88');
                  setGateLockS('97');
                  void handleRunGate({ keyInput: '88', lockS: 97, thresholdP: 0.85 });
                }}
                className="px-2.5 py-1.5 text-xs font-mono border border-slate-700 bg-[#05080f] text-slate-200 hover:border-cyan-500 cursor-pointer whitespace-nowrap shrink-0"
              >
                Skok P (88/97)
              </button>
              <button
                type="button"
                disabled={busy}
                data-testid="asa-gate-expand-preset-btn"
                onClick={() => {
                  const nextExpand = Math.round(evolutionState.triad.S * 1.32);
                  setGateKeyInput(String(nextExpand));
                  void handleRunGate({
                    keyInput: String(nextExpand),
                    lockS: evolutionState.triad.S,
                    thresholdP: evolutionState.triad.thresholdP,
                  });
                }}
                className="px-2.5 py-1.5 text-xs font-mono border border-emerald-500/50 bg-[#05080f] text-emerald-300 hover:border-emerald-400 cursor-pointer whitespace-nowrap shrink-0"
              >
                Samorozszerzenie (x &gt; S)
              </button>
            </div>

            {/* Gate Result Output */}
            <div className="border-t border-slate-800/80 pt-4 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono tabular-nums">
                <span className="text-cyan-300 font-semibold">
                  {GATE_MODE_LABELS[evolutionState.lastGateEvaluation.mode]}
                </span>
                <span className="text-slate-400">
                  Wejście: {evolutionState.lastGateEvaluation.rawInputLabel} ({evolutionState.lastGateEvaluation.bssDecodedValue}) · Wyjście Ω ={' '}
                  <strong className="text-emerald-300">
                    {evolutionState.lastGateEvaluation.omegaOutput.toFixed(1)}
                  </strong>
                </span>
              </div>
              <p className="text-sm text-slate-300 leading-relaxed">
                {evolutionState.lastGateEvaluation.explanation}
              </p>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-mono tabular-nums text-slate-400">
                <span>Transpozycja 1×1: M = Mᵀ (O(0))</span>
                <span>Nowe S = {evolutionState.lastGateEvaluation.expandedNewS}</span>
                <span>Ślad E = {evolutionState.lastGateEvaluation.evolutionTraceE.toFixed(4)}</span>
                <span>Adaptowany P = {evolutionState.lastGateEvaluation.adaptedThresholdP.toFixed(3)}</span>
                <span>Błędy przepełnienia: {evolutionState.chipset.overflowErrors}</span>
              </div>
            </div>
          </div>

          {/* Right: Live Triad State U & NOT(Infinity) -> Signal 00 */}
          <div className="lg:col-span-5 space-y-4">
            <div className="border border-slate-800/80 bg-[#080d16] p-4 space-y-3">
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="font-display text-sm font-semibold text-slate-100 whitespace-nowrap shrink-0">
                  Wektor Stanu Triady U = ⟨x, y | S⟩
                </h3>
                <span className="text-xs font-mono tabular-nums text-cyan-300 whitespace-nowrap shrink-0">
                  x/S = {evolutionState.triad.ratioXS.toFixed(4)}
                </span>
              </div>
              <div className="h-2 w-full bg-slate-900 overflow-hidden">
                <div
                  className="h-full bg-cyan-400 transition-all duration-200"
                  style={{ width: `${occupiedPct}%` }}
                />
              </div>
              <div className="grid grid-cols-3 gap-2 text-xs font-mono tabular-nums">
                <div>
                  <div className="text-slate-500">Sygnał x</div>
                  <div className="text-slate-100 font-semibold">{evolutionState.triad.x}</div>
                </div>
                <div>
                  <div className="text-slate-500">Cień y (S−x)</div>
                  <div className="text-slate-100 font-semibold">{evolutionState.triad.y}</div>
                </div>
                <div>
                  <div className="text-slate-500">Pole S</div>
                  <div className="text-cyan-300 font-semibold">{evolutionState.triad.S}</div>
                </div>
              </div>
              <div className="text-xs font-mono tabular-nums text-slate-400 border-t border-slate-800/70 pt-2">
                Chipset ASA: {evolutionState.chipset.activeLanes} równoległych linii 1×1 · 0%
                narzutu przesuwania bitów · Odporność na timing attack: TAK
              </div>
            </div>

            {/* Aksjomat NOT-Nieskończoności */}
            <div className="border border-slate-800/80 bg-[#080d16] p-4 space-y-3">
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="font-display text-sm font-semibold text-slate-100">
                  Aksjomat NOT(∞) → Sygnał 00
                </h3>
                <span className="text-xs font-mono text-emerald-300 whitespace-nowrap shrink-0">
                  {evolutionState.lastNotInfinity.signalDoubleZeroCode}
                </span>
              </div>
              <p className="text-xs text-slate-400 leading-relaxed">
                {evolutionState.lastNotInfinity.summary}
              </p>
              <div className="flex items-center gap-2">
                <label className="text-xs text-slate-400 whitespace-nowrap shrink-0">
                  Kwanty:
                  <input
                    type="number"
                    min={4}
                    max={16}
                    value={notInfQuanta}
                    onChange={(e) => setNotInfQuanta(e.target.value)}
                    className="ml-2 w-16 px-2 py-1 text-xs font-mono tabular-nums bg-[#05080f] border border-slate-800 text-slate-100"
                  />
                </label>
                <button
                  type="button"
                  disabled={busy}
                  data-testid="asa-not-infinity-btn"
                  onClick={() =>
                    void onAction({
                      action: 'not-infinity',
                      quantaCount: Number(notInfQuanta) || 8,
                    })
                  }
                  className="px-3 py-1.5 text-xs font-mono border border-cyan-500/60 bg-[#05080f] text-cyan-200 hover:bg-cyan-500/10 cursor-pointer whitespace-nowrap shrink-0"
                >
                  Rozłóż NOT(∞)
                </button>
              </div>
              <div className="text-[11px] font-mono tabular-nums text-slate-400 break-words">
                Szereg kwantów: [{evolutionState.lastNotInfinity.quantaSeries.join(', ')}] · Suma ={' '}
                {evolutionState.lastNotInfinity.totalCollapsedEnergy}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: FUSION U1 ⊕ U2 & RESONANCE CONSTANTS TABLE */}
      {activeTab === 'fusion' && (
        <div className="space-y-5">
          {/* Fusion Simulator */}
          <div className="border border-slate-800/80 bg-[#080d16] p-4 space-y-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-800/80 pb-3">
              <div>
                <h3 className="font-display text-sm font-semibold text-slate-100">
                  Dynamika Fuzji Układów U₁ ⊕ U₂ (Nakładanie Pól i Eksplozja Wymiaru)
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Gdy x₁ + x₂ ≤ S₁ + S₂ układ pozostaje stabilny. Nadmiar energii (x₁ + x₂ &gt; S₁ +
                  S₂) tworzy nowy wymiar i zapisuje współczynnik ewolucji E.
                </p>
              </div>
              <span
                data-testid="fusion-status-label"
                className={`text-xs font-mono whitespace-nowrap shrink-0 ${
                  evolutionState.lastFusion.fieldExplosion ? 'text-emerald-300' : 'text-cyan-300'
                }`}
              >
                {evolutionState.lastFusion.statusLabel}
              </span>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <label className="space-y-1 text-xs text-slate-400">
                <span>Sygnał x₁ (Układ 1)</span>
                <input
                  type="number"
                  value={x1}
                  onChange={(e) => setX1(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums bg-[#05080f] border border-slate-800 text-slate-100"
                />
              </label>
              <label className="space-y-1 text-xs text-slate-400">
                <span>Pole S₁ (Układ 1)</span>
                <input
                  type="number"
                  value={S1}
                  onChange={(e) => setS1(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums bg-[#05080f] border border-slate-800 text-slate-100"
                />
              </label>
              <label className="space-y-1 text-xs text-slate-400">
                <span>Sygnał x₂ (Układ 2)</span>
                <input
                  type="number"
                  value={x2}
                  onChange={(e) => setX2(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums bg-[#05080f] border border-slate-800 text-slate-100"
                />
              </label>
              <label className="space-y-1 text-xs text-slate-400">
                <span>Pole S₂ (Układ 2)</span>
                <input
                  type="number"
                  value={S2}
                  onChange={(e) => setS2(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums bg-[#05080f] border border-slate-800 text-slate-100"
                />
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={busy}
                data-testid="asa-run-fusion-btn"
                onClick={() => void handleRunFusion()}
                className="px-4 py-1.5 text-xs font-mono font-semibold bg-cyan-500 text-slate-950 hover:bg-cyan-400 disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0"
              >
                Wykonaj Fuzję U₁ ⊕ U₂
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setX1('40');
                  setS1('64');
                  setX2('35');
                  setS2('52');
                  void handleRunFusion({ x1: 40, S1: 64, x2: 35, S2: 52 });
                }}
                className="px-3 py-1.5 text-xs font-mono border border-slate-700 bg-[#05080f] text-slate-200 hover:border-cyan-500 cursor-pointer whitespace-nowrap shrink-0"
              >
                Test: Stabilne Nałożenie
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setX1('84');
                  setS1('64');
                  setX2('71');
                  setS2('52');
                  void handleRunFusion({ x1: 84, S1: 64, x2: 71, S2: 52 });
                }}
                className="px-3 py-1.5 text-xs font-mono border border-emerald-500/50 bg-[#05080f] text-emerald-300 hover:border-emerald-400 cursor-pointer whitespace-nowrap shrink-0"
              >
                Test: Eksplozja Pola (Nowy Wymiar)
              </button>
            </div>

            <p className="text-sm text-slate-300 leading-relaxed border-t border-slate-800/80 pt-3">
              {evolutionState.lastFusion.summary}
            </p>
          </div>

          {/* Tabela Stałych Rezonansowych */}
          <div className="border border-slate-800/80 bg-[#080d16] overflow-x-auto">
            <div className="px-4 py-3 border-b border-slate-800/80 flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="font-display text-sm font-semibold text-slate-100">
                Tabela Stałych Rezonansowych (Projekt „13”, Metoda IMP i Systemy Oracle)
              </h3>
              <span className="text-xs font-mono text-slate-400">
                Ekstrakcja zamiast iteracji · Stała złożoność O(0)
              </span>
            </div>
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-800/80 text-slate-400 font-mono">
                  <th className="py-2.5 px-4 font-medium">Przestrzeń zdarzeń</th>
                  <th className="py-2.5 px-3 font-medium">Klasycznie</th>
                  <th className="py-2.5 px-3 font-medium text-right">Pole S</th>
                  <th className="py-2.5 px-3 font-medium text-right">Stała Ω</th>
                  <th className="py-2.5 px-3 font-medium text-right">BSS</th>
                  <th className="py-2.5 px-4 font-medium text-right">Akcja</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {evolutionState.resonanceConstants.map((rc) => (
                  <tr key={rc.id} className="hover:bg-slate-900/40">
                    <td className="py-2.5 px-4">
                      <div className="text-slate-100 font-medium">{rc.name}</div>
                      <div className="text-[11px] text-slate-400 mt-0.5">{rc.spaceDescription}</div>
                    </td>
                    <td className="py-2.5 px-3 font-mono tabular-nums text-slate-400 whitespace-nowrap">
                      {rc.classicalComplexity}
                    </td>
                    <td className="py-2.5 px-3 font-mono tabular-nums text-right text-slate-200">
                      {rc.fieldCapacityS}
                    </td>
                    <td className="py-2.5 px-3 font-mono tabular-nums text-right text-cyan-300">
                      {rc.omegaConstant.toFixed(4)}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-right text-emerald-300">
                      {rc.bssCode}
                    </td>
                    <td className="py-2.5 px-4 text-right">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void onAction({ action: 'resonance-test', constantId: rc.id })}
                        className="px-2.5 py-1 text-xs font-mono border border-slate-700 bg-[#05080f] text-slate-200 hover:border-cyan-500 cursor-pointer whitespace-nowrap shrink-0"
                      >
                        Ekstrakcja O(0)
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: AUTOTELIC ADAPTATION & C++17 CORE */}
      {activeTab === 'cpp' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left: Evolution trajectory SVG + Algorithmic Adaptation log */}
          <div className="lg:col-span-5 space-y-4">
            <div className="border border-slate-800/80 bg-[#080d16] p-4 space-y-3">
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="font-display text-sm font-semibold text-slate-100">
                  Krzywa Autotelii i Śladu Ewolucyjnego E
                </h3>
                <span className="text-xs font-mono tabular-nums text-emerald-300 whitespace-nowrap shrink-0">
                  {evolutionState.autotelicityScorePct.toFixed(1)}%
                </span>
              </div>
              <svg
                viewBox="0 0 440 110"
                className="w-full h-28 bg-[#05080f] border border-slate-800/70"
                role="img"
                aria-label="Wykres wzrostu autotelii AI w kolejnych generacjach"
              >
                <line x1="34" y1="16" x2="424" y2="16" stroke="#1e293b" strokeDasharray="3 3" />
                <line x1="34" y1="55" x2="424" y2="55" stroke="#1e293b" strokeDasharray="3 3" />
                <line x1="34" y1="94" x2="424" y2="94" stroke="#1e293b" strokeDasharray="3 3" />
                <text x="6" y="19" fill="#64748b" fontSize="9" fontFamily="monospace">100%</text>
                <text x="10" y="58" fill="#64748b" fontSize="9" fontFamily="monospace">75%</text>
                <text x="10" y="97" fill="#64748b" fontSize="9" fontFamily="monospace">50%</text>
                {chartPoints && (
                  <polyline
                    fill="none"
                    stroke="#22d3ee"
                    strokeWidth="2"
                    points={chartPoints}
                  />
                )}
              </svg>
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono tabular-nums text-slate-400">
                <span>Generacje: {evolutionState.evolutionHistory.length}</span>
                <span>Ekspansje: {evolutionState.totalSelfExpansions}</span>
                <span>Fuzje: {evolutionState.totalFusions}</span>
              </div>
            </div>

            <div className="border border-slate-800/80 bg-[#080d16] p-4 space-y-3">
              <h3 className="font-display text-sm font-semibold text-slate-100">
                Aksjomat Adaptacji Algorytmicznej (Samoregulacja AI)
              </h3>
              <div className="divide-y divide-slate-800/70">
                {evolutionState.adaptations.slice(0, 4).map((ad) => (
                  <div key={ad.id} className="py-2.5 first:pt-0 last:pb-0 space-y-1">
                    <div className="flex items-baseline justify-between gap-2 text-xs font-mono">
                      <span className="text-cyan-300">{ad.adoptedMethod}</span>
                      <span className="text-emerald-300 whitespace-nowrap shrink-0">
                        {ad.speedupFactor}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-400">
                      Porzucono: {ad.abandonedMethod} · Szum: {ad.noiseDensityPct.toFixed(1)}%
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right: Live C++17 ASAGate Chipset Source */}
          <div className="lg:col-span-7 border border-slate-800/80 bg-[#080d16] flex flex-col">
            <div className="px-4 py-3 border-b border-slate-800/80 flex flex-wrap items-center justify-between gap-2">
              <div className="space-y-0.5">
                <h3 className="font-display text-sm font-semibold text-slate-100">
                  Natywny rdzeń C++17 · Bramka ASA v1.0 i Silnik Fuzji
                </h3>
                <div className="text-[11px] font-mono text-slate-400">
                  {evolutionState.cppSourcePath}
                </div>
              </div>
              <button
                type="button"
                onClick={() => void handleCopyCpp()}
                disabled={!cppSource}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono border border-slate-700 bg-[#05080f] text-slate-200 hover:border-cyan-500 cursor-pointer whitespace-nowrap shrink-0"
              >
                {cppCopied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                {cppCopied ? 'Skopiowano' : 'Kopiuj C++17'}
              </button>
            </div>
            <pre
              data-testid="mitek-asa-cpp-viewer"
              className="p-4 text-[11px] font-mono text-slate-300 overflow-x-auto max-h-[380px] overflow-y-auto leading-relaxed bg-[#05080f]"
            >
              {cppLoading
                ? 'Wczytywanie natywnego kodu C++17 z dysku Mitek_1...'
                : cppSource ?? 'Brak kodu źródłowego.'}
            </pre>
          </div>
        </div>
      )}
    </section>
  );
};
