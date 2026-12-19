import React, { useEffect, useState } from 'react';
import { Check, Copy, RefreshCw } from 'lucide-react';
import type {
  InfinityCatalogId,
  StructuralInfinity8dState,
} from '../types/transmission';

export type StructuralInfinityActionPayload =
  | { action: 'impulse'; row: number; col: number; intensity?: number }
  | { action: 'test-zero' }
  | { action: 'sprawdz-pion'; targetSeatId?: string }
  | {
      action: 'anti-equation';
      catalogId?: InfinityCatalogId;
      targetHorizonC?: number;
      epsilon?: number;
    }
  | {
      action: 'dimensions';
      epsRow?: number;
      epsPlace?: number;
      epsDepth?: number;
      inertiaWeight?: number;
      accelerationWeight?: number;
      vacuumMinReservePct?: number;
    };

interface StructuralInfinity8dPanelProps {
  structuralState: StructuralInfinity8dState;
  busy?: boolean;
  onAction: (payload: StructuralInfinityActionPayload) => Promise<{
    ok: boolean;
    structuralInfinity8d?: StructuralInfinity8dState;
    error?: string;
  }>;
}

type PanelTabId = 'hall8d' | 'vertical' | 'anti' | 'tunables';

const VERDICT_LABELS: Record<StructuralInfinity8dState['verticalCheck']['verdict'], string> = {
  SOLID_ANCHORED: 'Stabilny fundament',
  SURFACE_HEAVY: 'Przewaga powierzchni L-P',
  HOLEY_FOUNDATION: 'Wykryto dziurawy Dół',
  CEILING_PRESSURE: 'Ciśnienie pod sufitem Góry',
};

const DRIFT_LABELS: Record<StructuralInfinity8dState['punktZero']['driftDirection'], string> = {
  CENTERED: 'Wycentrowany względem (0,0,0)',
  DRIFT_TOP_SATURATION: 'Dryf w stronę nasycenia Góry',
  DRIFT_HOLEY_BOTTOM: 'Utrata stabilności fundamentu',
};

const SELF_REG_LABELS: Record<
  StructuralInfinity8dState['dimensions8d']['selfRegulationStatus'],
  string
> = {
  BALANCED_ORGANISM: 'Samoregulacja zrównoważona',
  PRESSURE_COMPENSATING: 'Kompensacja ciśnienia i osi',
  VACUUM_FUSE_ACTIVE: 'Aktywny bezpiecznik Próżni V',
};

export const StructuralInfinity8dPanel: React.FC<StructuralInfinity8dPanelProps> = ({
  structuralState,
  busy = false,
  onAction,
}) => {
  const [activeTab, setActiveTab] = useState<PanelTabId>('hall8d');
  const [selectedSeatId, setSelectedSeatId] = useState<string>(
    structuralState.verticalCheck.targetSeatId || 'R1-M2'
  );
  const [horizonDraft, setHorizonDraft] = useState<number>(
    structuralState.antiEquation.targetHorizonC
  );
  const [epsilonDraft, setEpsilonDraft] = useState<number>(
    structuralState.antiEquation.activeEpsilon
  );
  const [tunableDraft, setTunableDraft] = useState(structuralState.tunables);
  const [cppSource, setCppSource] = useState<string>('');
  const [cppLoading, setCppLoading] = useState<boolean>(false);
  const [copiedCpp, setCopiedCpp] = useState<boolean>(false);

  useEffect(() => {
    setHorizonDraft(structuralState.antiEquation.targetHorizonC);
    setEpsilonDraft(structuralState.antiEquation.activeEpsilon);
  }, [
    structuralState.antiEquation.targetHorizonC,
    structuralState.antiEquation.activeEpsilon,
  ]);

  useEffect(() => {
    setTunableDraft(structuralState.tunables);
  }, [structuralState.tunables]);

  useEffect(() => {
    if (activeTab !== 'tunables' || cppSource) return;
    let active = true;
    setCppLoading(true);
    fetch('/api/structural-ai/cpp')
      .then((res) => res.json())
      .then((data) => {
        if (active && data?.ok && typeof data.source === 'string') {
          setCppSource(data.source);
        }
      })
      .catch(() => {
        if (active) setCppSource('// Nie udało się pobrać źródła C++17.');
      })
      .finally(() => {
        if (active) setCppLoading(false);
      });
    return () => {
      active = false;
    };
  }, [activeTab, cppSource]);

  const activeCatalogEntry =
    structuralState.antiEquation.catalog.find(
      (c) => c.id === structuralState.antiEquation.activeCatalogId
    ) ?? structuralState.antiEquation.catalog[0];

  const handleCopyCpp = async () => {
    if (!cppSource) return;
    try {
      await navigator.clipboard.writeText(cppSource);
      setCopiedCpp(true);
      window.setTimeout(() => setCopiedCpp(false), 1800);
    } catch {
      // clipboard unavailable in restricted iframe
    }
  };

  const d8 = structuralState.dimensions8d;
  const pz = structuralState.punktZero;
  const vc = structuralState.verticalCheck;
  const ae = structuralState.antiEquation;
  const opt = structuralState.decisionOptimizer;

  // Build SVG polyline points for the 10-impulse saturation curve
  const svgW = 540;
  const svgH = 210;
  const padL = 48;
  const padR = 24;
  const padT = 24;
  const padB = 34;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;
  const maxC = Math.max(0.5, activeCatalogEntry.horizonCapacityC);

  const toX = (step: number) => padL + ((step - 1) / 9) * plotW;
  const toY = (val: number) => padT + plotH - Math.min(1, Math.max(0, val / maxC)) * plotH;

  const occupiedPoints = activeCatalogEntry.curve10
    .map((pt) => `${toX(pt.step).toFixed(1)},${toY(pt.occupiedX).toFixed(1)}`)
    .join(' ');
  const potentialPoints = activeCatalogEntry.curve10
    .map((pt) => `${toX(pt.step).toFixed(1)},${toY(pt.potentialY).toFixed(1)}`)
    .join(' ');

  const dimensionRows = [
    { axis: 'Pozioma', code: 'L', name: 'Lewo (ekspansja wsteczna)', value: d8.leftL.toFixed(3), pct: Math.min(100, d8.leftL * 14), tone: 'bg-cyan-400' },
    { axis: 'Pozioma', code: 'P', name: 'Prawo (ekspansja postępująca)', value: d8.rightP.toFixed(3), pct: Math.min(100, d8.rightP * 14), tone: 'bg-cyan-400' },
    { axis: 'Rezonans L-P', code: 'I', name: 'Inercja (opór miejsca)', value: `${d8.inertiaI.toFixed(1)}%`, pct: d8.inertiaI, tone: 'bg-slate-400' },
    { axis: 'Rezonans L-P', code: 'A', name: 'Akceleracja (tempo m+1)', value: `${d8.accelerationA.toFixed(1)}%`, pct: d8.accelerationA, tone: 'bg-sky-400' },
    { axis: 'Pionowa', code: 'G', name: 'Góra (margines sufitu)', value: `${d8.topCeilingG.toFixed(1)}%`, pct: d8.topCeilingG, tone: 'bg-emerald-400' },
    { axis: 'Pionowa', code: 'D', name: 'Dół (fundament głębi)', value: `${d8.bottomFoundationD.toFixed(1)}%`, pct: d8.bottomFoundationD, tone: 'bg-emerald-400' },
    { axis: 'Rezonans G-D', code: 'C', name: 'Ciśnienie (napór Dołu na Górę)', value: `${d8.pressureC.toFixed(1)}%`, pct: d8.pressureC, tone: d8.pressureC > 65 ? 'bg-amber-400' : 'bg-cyan-500' },
    { axis: 'Rezonans G-D', code: 'V', name: 'Próżnia (bezpiecznik ∞ > 0)', value: `${d8.vacuumFuseV.toFixed(1)}%`, pct: d8.vacuumFuseV, tone: 'bg-emerald-400' },
  ];

  return (
    <section
      data-testid="structural-infinity-8d-panel"
      className="bg-[#0b1320] border border-slate-800/80 rounded-xl p-5 space-y-5"
    >
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4 border-b border-slate-800/80 pb-4">
        <div className="space-y-1.5">
          <h3 className="text-base font-semibold text-slate-100 tracking-tight">
            Strukturalistyka Nieskończona 8D i Rezonans Antyrównania
          </h3>
          <p className="text-xs text-slate-400 leading-relaxed max-w-3xl">
            Aktualizacja rdzenia poznawczego Linux_Shadow_SI_VM: Punkt Zero (0,0,0), 8 skwantowanych wymiarów z bezpiecznikiem Próżni, kontrola pionowa sprawdzPion, Antyrównanie O(1) oraz ślad Czarnej Skrzynki.
          </p>
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-400 font-mono tabular-nums pt-0.5">
            <span className="text-emerald-400">Wdrożono w Linux_Shadow_SI_VM</span>
            <span aria-hidden="true">·</span>
            <span>Impulsy: {structuralState.totalImpulsesProcessed}</span>
            <span aria-hidden="true">·</span>
            <span>Przelewy w głąb: {structuralState.totalOverflowShifts}</span>
            <span aria-hidden="true">·</span>
            <span>Awarie nasycenia: {structuralState.saturationCrashes}</span>
            <span aria-hidden="true">·</span>
            <span className="text-cyan-300">Odcisk: {structuralState.structuralFingerprint}</span>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={busy}
            onClick={() => void onAction({ action: 'test-zero' })}
            className="px-4 py-2 text-xs font-medium rounded-lg bg-cyan-500/15 text-cyan-200 border border-cyan-500/40 hover:bg-cyan-500/25 transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
          >
            {busy ? 'Przetwarzanie…' : 'Uruchom Test Zero (0,0,0)'}
          </button>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div
        role="tablist"
        aria-label="Moduły Strukturalistyki Nieskończonej 8D"
        className="flex flex-wrap items-center gap-1.5 border-b border-slate-800/80 pb-3"
      >
        {(
          [
            { id: 'hall8d', label: 'Sala 8D i Punkt Zero' },
            { id: 'vertical', label: 'sprawdzPion i Czarna Skrzynka' },
            { id: 'anti', label: 'Antyrównanie i Katalog ∞' },
            { id: 'tunables', label: 'Wymiary Rezonansowe i C++17' },
          ] as Array<{ id: PanelTabId; label: string }>
        ).map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveTab(tab.id)}
              className={`px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                isActive
                  ? 'bg-slate-800 text-slate-100 border border-slate-700'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900/60 border border-transparent'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: Sala 8D & Punkt Zero */}
      {activeTab === 'hall8d' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Interactive Fractal Cinema Hall */}
          <div className="xl:col-span-7 space-y-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <h4 className="text-sm font-semibold text-slate-100">
                  Fraktalna Sala Kinowa A(r, m) — Pudełko bez Ścian
                </h4>
                <p className="text-xs text-slate-400 mt-0.5">
                  Kliknij dowolne miejsce, aby wysłać impuls w głąb argumentu. Powyżej 82% aktywuje się Reguła Przelewu do głębszej warstwy ε^d bez błędu braku pamięci.
                </p>
              </div>
              <div className="text-xs font-mono tabular-nums text-slate-400">
                Całość C = {structuralState.globalCapacityC.toFixed(3)} · Zajętość x ={' '}
                {structuralState.globalSeriesSum.toFixed(3)} · Potencjał y ={' '}
                {structuralState.globalPotentialY.toFixed(3)}
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2">
              {structuralState.seats.map((seat) => {
                const isRecommended = seat.id === opt.recommendedSeatId;
                const isAvoid = seat.id === opt.avoidSeatId && seat.saturationPct >= 55;
                const barTone =
                  seat.status === 'OVERFLOW_DEEP_LAYER'
                    ? 'bg-sky-400'
                    : seat.status === 'NEAR_SATURATION'
                      ? 'bg-amber-400'
                      : seat.impulses > 0
                        ? 'bg-cyan-400'
                        : 'bg-slate-700';

                return (
                  <button
                    key={seat.id}
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      setSelectedSeatId(seat.id);
                      void onAction({ action: 'impulse', row: seat.row, col: seat.col, intensity: 1 });
                    }}
                    aria-label={`Wyślij impuls do miejsca ${seat.id}, nasycenie ${seat.saturationPct} procent`}
                    className={`text-left p-2.5 rounded-lg bg-[#08101a] border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
                      isRecommended
                        ? 'border-cyan-400/70 hover:bg-slate-900/90'
                        : isAvoid
                          ? 'border-amber-500/60 hover:bg-slate-900/90'
                          : 'border-slate-800/90 hover:border-slate-700 hover:bg-slate-900/80'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1 text-[11px] font-mono tabular-nums">
                      <span className="font-semibold text-slate-100">{seat.id}</span>
                      <span className="text-slate-400">x:{seat.impulses}</span>
                    </div>
                    <div className="mt-2 h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full ${barTone}`}
                        style={{ width: `${Math.min(100, Math.max(4, seat.saturationPct))}%` }}
                      />
                    </div>
                    <div className="mt-1.5 flex items-center justify-between text-[11px] font-mono tabular-nums">
                      <span className="text-slate-300">{seat.saturationPct.toFixed(0)}%</span>
                      <span className="text-emerald-400">y:{seat.remainingPotentialY.toFixed(2)}</span>
                    </div>
                    <div className="mt-1 text-[10px] truncate text-slate-400">
                      {isRecommended
                        ? 'Optymalny AI'
                        : seat.overflowLayer > 0
                          ? `Warstwa #${seat.overflowLayer}`
                          : isAvoid
                            ? 'Blisko sufitu'
                            : `Dół ${seat.foundationHealthPct.toFixed(0)}%`}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* AI Decision Optimizer Advisory */}
            <div className="border-t border-slate-800/80 pt-3.5 space-y-1">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-slate-200">
                  Optymalizator Decyzji i Harmonogramowania AI
                </span>
                <span className="font-mono tabular-nums text-cyan-300">
                  Rekomendacja: {opt.recommendedSeatId} · y = {opt.recommendedFreePotentialY.toFixed(3)}
                </span>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">{opt.advisoryText}</p>
            </div>
          </div>

          {/* Right Column: Punkt Zero + 8 Quantized Dimensions */}
          <div className="xl:col-span-5 space-y-5 xl:border-l xl:border-slate-800/80 xl:pl-5">
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-sm font-semibold text-slate-100 whitespace-nowrap">
                  Punkt Zero (0,0,0) · Kotwica
                </h4>
                <span className="text-xs font-mono tabular-nums text-emerald-400 whitespace-nowrap shrink-0">
                  Wycentrowanie {pz.centeringScorePct.toFixed(1)}%
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-mono tabular-nums text-slate-300">
                <span>x = {pz.x}</span>
                <span aria-hidden="true">·</span>
                <span>y = {pz.y}</span>
                <span aria-hidden="true">·</span>
                <span>m = {pz.m}</span>
                <span aria-hidden="true">·</span>
                <span>Test Zero #{pz.testZeroRuns}</span>
                <span aria-hidden="true">·</span>
                <span className="text-slate-400 font-sans">{DRIFT_LABELS[pz.driftDirection]}</span>
              </div>
              <p className="text-xs text-slate-400 leading-relaxed">{pz.lastTestZeroSummary}</p>
            </div>

            <div className="border-t border-slate-800/80 pt-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-sm font-semibold text-slate-100 whitespace-nowrap">
                  8 Wymiarów Skwantowanych
                </h4>
                <span className="text-xs text-cyan-300 whitespace-nowrap shrink-0">
                  {SELF_REG_LABELS[d8.selfRegulationStatus]}
                </span>
              </div>

              <div className="space-y-2">
                {dimensionRows.map((dim) => (
                  <div key={dim.code} className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="text-slate-300">
                        <span className="font-mono font-semibold text-slate-100 mr-1.5">
                          {dim.code}
                        </span>
                        {dim.name}
                      </span>
                      <span className="font-mono tabular-nums text-slate-200 shrink-0">
                        {dim.value}
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-slate-800/90 overflow-hidden">
                      <div
                        className={`h-full ${dim.tone}`}
                        style={{ width: `${Math.min(100, Math.max(3, dim.pct))}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: sprawdzPion & Black-Box Explainability */}
      {activeTab === 'vertical' && (
        <div className="space-y-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-800/80 pb-4">
            <div className="space-y-1">
              <h4 className="text-sm font-semibold text-slate-100">
                Równanie Krzyżowe sprawdzPion i Współczynnik Przejrzystości
              </h4>
              <p className="text-xs text-slate-400 max-w-2xl">
                Rozróżnia szerokie działanie na powierzchni (Lewo-Prawo) od głębi fundamentu (Dół) oraz wykazuje, dlaczego dwie sale o identycznej sumie 1.0000 mają inną trwałość i unikalny Cyfrowy Odcisk Palca.
              </p>
            </div>
            <div className="flex items-center gap-2.5 shrink-0">
              <label htmlFor="seat-pion-select" className="text-xs text-slate-400">
                Miejsce:
              </label>
              <select
                id="seat-pion-select"
                value={selectedSeatId}
                onChange={(e) => setSelectedSeatId(e.target.value)}
                className="bg-[#08101a] border border-slate-700 rounded-lg px-3 py-2 text-xs font-mono text-slate-100"
              >
                {structuralState.seats.map((seat) => (
                  <option key={seat.id} value={seat.id}>
                    {seat.id} (nasycenie {seat.saturationPct.toFixed(0)}%)
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  void onAction({ action: 'sprawdz-pion', targetSeatId: selectedSeatId })
                }
                className="px-4 py-2 text-xs font-medium rounded-lg bg-cyan-500/15 text-cyan-200 border border-cyan-500/40 hover:bg-cyan-500/25 transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
              >
                Wykonaj sprawdzPion
              </button>
            </div>
          </div>

          {/* Live Vertical Metrics Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-[#08101a] border border-slate-800/90 rounded-lg p-3.5 space-y-1">
              <div className="text-xs text-slate-400">Współczynnik Przejrzystości</div>
              <div className="text-lg font-semibold font-mono tabular-nums text-cyan-300">
                {vc.transparencyCoefficient.toFixed(4)}
              </div>
              <div className="text-xs text-slate-300">{VERDICT_LABELS[vc.verdict]}</div>
            </div>
            <div className="bg-[#08101a] border border-slate-800/90 rounded-lg p-3.5 space-y-1">
              <div className="text-xs text-slate-400">Udział Poziomy (L-P) vs Dół</div>
              <div className="text-lg font-semibold font-mono tabular-nums text-slate-100">
                {vc.horizontalContribution.toFixed(3)} / {vc.verticalDepthContribution.toFixed(3)}
              </div>
              <div className="text-xs text-slate-400">Węzeł {vc.targetSeatId}</div>
            </div>
            <div className="bg-[#08101a] border border-slate-800/90 rounded-lg p-3.5 space-y-1">
              <div className="text-xs text-slate-400">Góra (Sufit) vs Dół (Fundament)</div>
              <div className="text-lg font-semibold font-mono tabular-nums text-emerald-300">
                {vc.topCeilingUsagePct.toFixed(1)}% / {vc.bottomFoundationPct.toFixed(1)}%
              </div>
              <div className="text-xs text-slate-400">Kontrola pionu</div>
            </div>
            <div className="bg-[#08101a] border border-slate-800/90 rounded-lg p-3.5 space-y-1">
              <div className="text-xs text-slate-400">Cyfrowy Odcisk Palca Sali</div>
              <div className="text-sm font-semibold font-mono tabular-nums text-slate-100 pt-1">
                {structuralState.structuralFingerprint}
              </div>
              <div className="text-xs text-emerald-400">Niepodrabialna tożsamość</div>
            </div>
          </div>

          <p className="text-xs text-slate-300 leading-relaxed">{vc.identityPreservedNote}</p>

          {/* Equal-Sum Structural Proof */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[vc.equalSumComparison.solidHall, vc.equalSumComparison.fragileHall].map(
              (profile, idx) => (
                <div
                  key={profile.structuralFingerprint}
                  className="bg-[#08101a] border border-slate-800/90 rounded-lg p-4 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h5 className="text-xs font-semibold text-slate-100">{profile.label}</h5>
                    <span
                      className={`text-xs font-mono tabular-nums ${
                        idx === 0 ? 'text-emerald-400' : 'text-amber-400'
                      }`}
                    >
                      Suma = {profile.apparentSum.toFixed(4)}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-xs font-mono tabular-nums text-slate-300">
                    <div>
                      <span className="text-slate-500 block font-sans">Sufit Góry</span>
                      {profile.ceilingSaturationPct.toFixed(1)}%
                    </div>
                    <div>
                      <span className="text-slate-500 block font-sans">Fundament Dołu</span>
                      {profile.foundationHealthPct.toFixed(1)}%
                    </div>
                    <div>
                      <span className="text-slate-500 block font-sans">Przejrzystość</span>
                      {profile.transparencyCoefficient.toFixed(3)}
                    </div>
                  </div>
                  <div className="text-[11px] font-mono text-cyan-300">
                    Odcisk palca: {profile.structuralFingerprint}
                  </div>
                  <p className="text-xs text-slate-400 leading-relaxed">{profile.diagnosis}</p>
                </div>
              )
            )}
          </div>

          {/* Black-Box Trace Table */}
          <div className="space-y-2">
            <h5 className="text-sm font-semibold text-slate-100">
              Rozwiązanie Czarnej Skrzynki AI — Ślad Strukturalny Impulsów i Przelewów
            </h5>
            <div className="overflow-x-auto border border-slate-800/90 rounded-lg">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#08101a] text-slate-400 border-b border-slate-800/90">
                  <tr>
                    <th className="py-2.5 px-3 font-medium">Współrzędne</th>
                    <th className="py-2.5 px-3 font-medium">Zdarzenie</th>
                    <th className="py-2.5 px-3 font-medium text-right">Nasycenie</th>
                    <th className="py-2.5 px-3 font-medium">Diagnostyka dysonansu</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {structuralState.blackBoxTrace.slice(0, 7).map((entry) => (
                    <tr key={entry.id} className="hover:bg-slate-900/40">
                      <td className="py-2.5 px-3 font-mono text-slate-200 whitespace-nowrap">
                        {entry.coordinate}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-cyan-300 whitespace-nowrap">
                        {entry.eventType}
                      </td>
                      <td className="py-2.5 px-3 font-mono tabular-nums text-right text-slate-200 whitespace-nowrap">
                        {entry.resultingSaturationPct.toFixed(1)}%
                      </td>
                      <td className="py-2.5 px-3 text-slate-300">{entry.dissonanceCause}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: Antyrównanie & Katalog Nieskończoności */}
      {activeTab === 'anti' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Left: Catalog selector & Antyrównanie O(1) solver */}
          <div className="xl:col-span-6 space-y-5">
            <div className="space-y-2">
              <h4 className="text-sm font-semibold text-slate-100">
                Katalog Nieskończoności (Test 10 Impulsów)
              </h4>
              <p className="text-xs text-slate-400">
                Wybierz kształt nasycenia nieskończoności, aby natychmiast przełączyć Rezonans Antyrównania i porównać pozostały potencjał y po 10 impulsach.
              </p>
              <div className="space-y-2 pt-1">
                {ae.catalog.map((item) => {
                  const selected = item.id === ae.activeCatalogId;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        void onAction({
                          action: 'anti-equation',
                          catalogId: item.id,
                          targetHorizonC: item.horizonCapacityC,
                          epsilon: item.epsilon,
                        })
                      }
                      className={`w-full text-left p-3 rounded-lg border transition-colors ${
                        selected
                          ? 'bg-cyan-500/10 border-cyan-500/50 text-slate-100'
                          : 'bg-[#08101a] border-slate-800/90 text-slate-300 hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold">
                          {item.symbol} · {item.name}
                        </span>
                        <span className="font-mono tabular-nums text-emerald-400 shrink-0">
                          y(10) = {item.yAfter10Impulses.toFixed(4)}
                        </span>
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-x-2.5 text-[11px] font-mono tabular-nums text-slate-400">
                        <span>ε = {item.epsilon}</span>
                        <span aria-hidden="true">·</span>
                        <span>C = {item.horizonCapacityC.toFixed(4)}</span>
                        <span aria-hidden="true">·</span>
                        <span>DNA: {item.dnaPattern}</span>
                      </div>
                      <div className="mt-1 text-[11px] text-slate-400">{item.classification}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Direct Horizon O(1) controls */}
            <div className="border-t border-slate-800/80 pt-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h5 className="text-xs font-semibold text-slate-200">
                  Rezonans Antyrównania O(1) — Wynik jako Stan Początkowy
                </h5>
                <span className="text-xs font-mono tabular-nums text-cyan-300">
                  Złożoność {ae.resolutionComplexity}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="space-y-1.5 text-xs text-slate-300 block">
                  <span className="flex justify-between font-mono tabular-nums">
                    <span>Docelowy Horyzont C</span>
                    <span>{horizonDraft.toFixed(2)}</span>
                  </span>
                  <input
                    type="range"
                    min={1}
                    max={100}
                    step={0.5}
                    value={horizonDraft}
                    onChange={(e) => setHorizonDraft(Number(e.target.value))}
                    className="w-full accent-cyan-400"
                  />
                </label>

                <label className="space-y-1.5 text-xs text-slate-300 block">
                  <span className="flex justify-between font-mono tabular-nums">
                    <span>Lupa Epsilon (ε)</span>
                    <span>{epsilonDraft.toFixed(3)}</span>
                  </span>
                  <input
                    type="range"
                    min={0.05}
                    max={0.95}
                    step={0.01}
                    value={epsilonDraft}
                    onChange={(e) => setEpsilonDraft(Number(e.target.value))}
                    className="w-full accent-cyan-400"
                  />
                </label>
              </div>

              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  void onAction({
                    action: 'anti-equation',
                    catalogId: ae.activeCatalogId,
                    targetHorizonC: horizonDraft,
                    epsilon: epsilonDraft,
                  })
                }
                className="px-4 py-2 text-xs font-medium rounded-lg bg-cyan-500/15 text-cyan-200 border border-cyan-500/40 hover:bg-cyan-500/25 transition-colors whitespace-nowrap disabled:opacity-50"
              >
                Rozwiąż Antyrównanie O(1)
              </button>
            </div>
          </div>

          {/* Right: SVG 10-impulse saturation curve + O(1) result */}
          <div className="xl:col-span-6 space-y-4">
            <div className="bg-[#08101a] border border-slate-800/90 rounded-lg p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-slate-100">
                  Krzywa Nasycenia (10 impulsów): {activeCatalogEntry.symbol}
                </span>
                <span className="font-mono tabular-nums text-slate-400">
                  x(10) = {activeCatalogEntry.impulses10OccupiedX.toFixed(4)} · y(10) ={' '}
                  {activeCatalogEntry.yAfter10Impulses.toFixed(4)}
                </span>
              </div>

              <svg
                viewBox={`0 0 ${svgW} ${svgH}`}
                className="w-full h-auto block"
                role="img"
                aria-label="Wykres zajętości x oraz wolnego potencjału y dla 10 impulsów"
              >
                {/* Grid lines */}
                {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
                  const yPos = padT + plotH * (1 - frac);
                  const labelVal = (maxC * frac).toFixed(1);
                  return (
                    <g key={frac}>
                      <line
                        x1={padL}
                        y1={yPos}
                        x2={svgW - padR}
                        y2={yPos}
                        stroke="#1e293b"
                        strokeWidth={1}
                      />
                      <text
                        x={padL - 8}
                        y={yPos + 4}
                        textAnchor="end"
                        fill="#94a3b8"
                        fontSize={10}
                        fontFamily="monospace"
                      >
                        {labelVal}
                      </text>
                    </g>
                  );
                })}

                {/* X-axis step labels */}
                {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((step) => (
                  <text
                    key={step}
                    x={toX(step)}
                    y={svgH - 10}
                    textAnchor="middle"
                    fill="#94a3b8"
                    fontSize={10}
                    fontFamily="monospace"
                  >
                    {step}
                  </text>
                ))}

                {/* Occupied X line */}
                <polyline
                  fill="none"
                  stroke="#22d3ee"
                  strokeWidth={2.2}
                  points={occupiedPoints}
                />
                {/* Remaining Potential Y line */}
                <polyline
                  fill="none"
                  stroke="#34d399"
                  strokeWidth={2}
                  strokeDasharray="5 4"
                  points={potentialPoints}
                />

                {/* Data points */}
                {activeCatalogEntry.curve10.map((pt) => (
                  <g key={pt.step}>
                    <circle cx={toX(pt.step)} cy={toY(pt.occupiedX)} r={3} fill="#22d3ee" />
                    <circle cx={toX(pt.step)} cy={toY(pt.potentialY)} r={2.8} fill="#34d399" />
                  </g>
                ))}

                {/* Top legend inside clear top margin */}
                <text x={padL} y={14} fill="#22d3ee" fontSize={10} fontFamily="monospace">
                  — Zajętość x(m)
                </text>
                <text x={padL + 120} y={14} fill="#34d399" fontSize={10} fontFamily="monospace">
                  -- Wolny potencjał y(m)
                </text>
                <text
                  x={svgW - padR}
                  y={14}
                  textAnchor="end"
                  fill="#94a3b8"
                  fontSize={10}
                  fontFamily="monospace"
                >
                  Horyzont C = {maxC.toFixed(2)}
                </text>
              </svg>
            </div>

            <div className="bg-[#08101a] border border-slate-800/90 rounded-lg p-4 space-y-2 text-xs">
              <div className="font-mono text-cyan-300">{ae.resonanceFormula}</div>
              <div className="grid grid-cols-3 gap-3 font-mono tabular-nums pt-1">
                <div>
                  <span className="text-slate-400 block font-sans">Wyraz początkowy a₁</span>
                  <span className="text-slate-100 text-sm">{ae.instantFirstTermA1.toFixed(4)}</span>
                </div>
                <div>
                  <span className="text-slate-400 block font-sans">Wolny potencjał y(10)</span>
                  <span className="text-emerald-300 text-sm">{ae.instantRemainingY.toFixed(4)}</span>
                </div>
                <div>
                  <span className="text-slate-400 block font-sans">Pominięte iteracje</span>
                  <span className="text-slate-100 text-sm">{ae.iterativeStepsSaved}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: Resonant Tunables & Native C++17 TotalResolver8D */}
      {activeTab === 'tunables' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          <div className="xl:col-span-5 space-y-4">
            <div className="space-y-1">
              <h4 className="text-sm font-semibold text-slate-100">
                Strojenie 8 Wymiarów Rezonansowych
              </h4>
              <p className="text-xs text-slate-400">
                Dostosuj lupy ε dla rzędów, miejsc i głębi oraz siłę Inercji, Akceleracji i bezpiecznika Próżni V.
              </p>
            </div>

            <div className="space-y-3">
              {(
                [
                  { key: 'epsRow', label: 'Lupa rzędów (ε_row)', min: 0.1, max: 0.95, step: 0.01 },
                  { key: 'epsPlace', label: 'Lupa miejsc (ε_place)', min: 0.1, max: 0.95, step: 0.01 },
                  { key: 'epsDepth', label: 'Lupa głębi Dołu (ε_depth)', min: 0.1, max: 0.9, step: 0.01 },
                  { key: 'inertiaWeight', label: 'Waga Inercji (I)', min: 0.05, max: 0.9, step: 0.01 },
                  { key: 'accelerationWeight', label: 'Waga Akceleracji (A)', min: 0.05, max: 0.95, step: 0.01 },
                  { key: 'vacuumMinReservePct', label: 'Minimalna rezerwa Próżni V (%)', min: 5, max: 45, step: 1 },
                ] as const
              ).map((slider) => (
                <label key={slider.key} className="block space-y-1 text-xs text-slate-300">
                  <span className="flex justify-between font-mono tabular-nums">
                    <span className="font-sans">{slider.label}</span>
                    <span>
                      {slider.key === 'vacuumMinReservePct'
                        ? `${tunableDraft[slider.key].toFixed(0)}%`
                        : tunableDraft[slider.key].toFixed(2)}
                    </span>
                  </span>
                  <input
                    type="range"
                    min={slider.min}
                    max={slider.max}
                    step={slider.step}
                    value={tunableDraft[slider.key]}
                    onChange={(e) =>
                      setTunableDraft((prev) => ({
                        ...prev,
                        [slider.key]: Number(e.target.value),
                      }))
                    }
                    className="w-full accent-cyan-400"
                  />
                </label>
              ))}
            </div>

            <button
              type="button"
              disabled={busy}
              onClick={() =>
                void onAction({
                  action: 'dimensions',
                  ...tunableDraft,
                })
              }
              className="px-4 py-2 text-xs font-medium rounded-lg bg-cyan-500/15 text-cyan-200 border border-cyan-500/40 hover:bg-cyan-500/25 transition-colors whitespace-nowrap disabled:opacity-50"
            >
              Zastosuj parametry 8D
            </button>
          </div>

          <div className="xl:col-span-7 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h4 className="text-sm font-semibold text-slate-100">
                  Natywny rdzeń C++17 — TotalResolver8D
                </h4>
                <p className="text-xs font-mono text-slate-400">
                  {structuralState.cppSourcePath}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleCopyCpp()}
                disabled={!cppSource}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-slate-800 text-slate-200 border border-slate-700 hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
              >
                {copiedCpp ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                    Skopiowano
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    Kopiuj kod C++17
                  </>
                )}
              </button>
            </div>

            <div className="bg-[#08101a] border border-slate-800/90 rounded-lg p-3.5 max-h-80 overflow-auto">
              {cppLoading ? (
                <div className="flex items-center gap-2 text-xs text-slate-400 py-4">
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  Ładowanie źródła C++17…
                </div>
              ) : (
                <pre className="text-[11px] leading-relaxed font-mono text-slate-300 whitespace-pre">
                  {cppSource || '// Ładowanie total_resolver_8d.cpp…'}
                </pre>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
