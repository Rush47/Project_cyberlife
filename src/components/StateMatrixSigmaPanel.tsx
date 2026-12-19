import React, { useEffect, useState } from 'react';
import {
  Activity,
  Atom,
  Check,
  Code2,
  Compass,
  Copy,
  Cpu,
  FlaskConical,
  Plane,
  RotateCcw,
  ShieldCheck,
  Wind,
  Zap,
} from 'lucide-react';
import { AIRFOIL_PROFILE_META, COSMIC_WAYPOINTS } from '../core/stateMatrixSigmaEngine';
import type {
  AirfoilProfileId,
  ChemistryDesignMode,
  CosmicWaypointId,
  SigmaGateNode,
  StateMatrixSigmaState,
} from '../types/transmission';

export type StateMatrixActionPayload =
  | {
      domain: 'wing';
      airfoilProfile?: AirfoilProfileId;
      camberPct?: number;
      thicknessPct?: number;
      angleOfAttackDeg?: number;
      airspeedMs?: number;
      wingspanM?: number;
      chordM?: number;
      altitudeM?: number;
    }
  | {
      domain: 'space-nav';
      origin?: CosmicWaypointId;
      destination?: CosmicWaypointId;
    }
  | {
      domain: 'chemistry';
      mode?: ChemistryDesignMode;
      targetName?: string;
      molecularWeightDa?: number;
      polarityIndex?: number;
      crystalSymmetry?: number;
      dopingRatioPct?: number;
    }
  | {
      domain: 'sigma';
      action: 'inject_sigma_probe' | 'seal_fault' | 'toggle_dark_silicon' | 'reset_pipeline';
      targetGateId?: string;
      darkSiliconEnabled?: boolean;
    };

interface StateMatrixSigmaPanelProps {
  matrixState: StateMatrixSigmaState;
  busy?: boolean;
  onAction: (payload: StateMatrixActionPayload) => Promise<{
    ok: boolean;
    stateMatrixSigma?: StateMatrixSigmaState;
    error?: string;
  }>;
}

type WorkbenchTab = 'wing' | 'space' | 'chemistry' | 'sigma';

const TAB_ITEMS: Array<{ id: WorkbenchTab; label: string; icon: React.FC<{ className?: string }> }> = [
  { id: 'wing', label: 'Fizyka: Skrzydło O(1)', icon: Plane },
  { id: 'space', label: 'Nawigacja: Szachownica', icon: Compass },
  { id: 'chemistry', label: 'Chemia O(1): Leki/Materiały', icon: FlaskConical },
  { id: 'sigma', label: 'Sygnał Σ · Debug & Dark Silicon', icon: Zap },
];

const AIRFOIL_OPTIONS = Object.entries(AIRFOIL_PROFILE_META) as Array<
  [AirfoilProfileId, (typeof AIRFOIL_PROFILE_META)[AirfoilProfileId]]
>;

const WAYPOINT_OPTIONS = Object.entries(COSMIC_WAYPOINTS) as Array<
  [CosmicWaypointId, (typeof COSMIC_WAYPOINTS)[CosmicWaypointId]]
>;

function buildAirfoilSvgPath(camberPct: number, thicknessPct: number): string {
  const chord = 240;
  const startX = 48;
  const midY = 92;
  const maxCamber = (camberPct / 100) * chord * 1.4;
  const halfThick = (thicknessPct / 100) * chord * 0.65;

  const topCtrlX = startX + chord * 0.32;
  const topCtrlY = midY - halfThick - maxCamber;
  const botCtrlX = startX + chord * 0.34;
  const botCtrlY = midY + halfThick * 0.85 - maxCamber * 0.45;
  const tailX = startX + chord;

  return `M ${startX} ${midY} Q ${topCtrlX} ${topCtrlY}, ${tailX} ${midY} Q ${botCtrlX} ${botCtrlY}, ${startX} ${midY} Z`;
}

function gateStatusStyle(status: SigmaGateNode['status']): {
  border: string;
  bg: string;
  text: string;
  label: string;
} {
  if (status === 'SEALED_FAULT') {
    return {
      border: 'border-amber-500/60',
      bg: 'bg-amber-950/35',
      text: 'text-amber-300',
      label: 'USZCZELNIONY Σ',
    };
  }
  if (status === 'DARK_SILICON_SLEEP') {
    return {
      border: 'border-cyan-500/45',
      bg: 'bg-cyan-950/25',
      text: 'text-cyan-300',
      label: 'DARK SILICON',
    };
  }
  if (status === 'DEAD_PATH') {
    return {
      border: 'border-rose-500/50',
      bg: 'bg-rose-950/25',
      text: 'text-rose-300',
      label: 'MARTWA ŚCIEŻKA',
    };
  }
  return {
    border: 'border-emerald-500/45',
    bg: 'bg-emerald-950/20',
    text: 'text-emerald-300',
    label: 'AKTYWNA',
  };
}

export const StateMatrixSigmaPanel: React.FC<StateMatrixSigmaPanelProps> = ({
  matrixState,
  busy = false,
  onAction,
}) => {
  const [activeTab, setActiveTab] = useState<WorkbenchTab>('wing');
  const [cppOpen, setCppOpen] = useState(false);
  const [cppSource, setCppSource] = useState<string | null>(null);
  const [cppLoading, setCppLoading] = useState(false);
  const [cppCopied, setCppCopied] = useState(false);

  // Local controlled inputs synchronized with live VM state
  const [wingProfile, setWingProfile] = useState<AirfoilProfileId>(
    matrixState.wingDesign.airfoilProfile
  );
  const [camberPct, setCamberPct] = useState(matrixState.wingDesign.camberPct);
  const [thicknessPct, setThicknessPct] = useState(matrixState.wingDesign.thicknessPct);
  const [aoaDeg, setAoaDeg] = useState(matrixState.wingDesign.angleOfAttackDeg);
  const [airspeedMs, setAirspeedMs] = useState(matrixState.wingDesign.airspeedMs);
  const [wingspanM, setWingspanM] = useState(matrixState.wingDesign.wingspanM);
  const [altitudeM, setAltitudeM] = useState(matrixState.wingDesign.altitudeM);

  const [chemMode, setChemMode] = useState<ChemistryDesignMode>(matrixState.chemistryDesign.mode);
  const [chemTarget, setChemTarget] = useState(matrixState.chemistryDesign.targetName);
  const [molWeight, setMolWeight] = useState(matrixState.chemistryDesign.molecularWeightDa);
  const [polarity, setPolarity] = useState(matrixState.chemistryDesign.polarityIndex);
  const [symmetry, setSymmetry] = useState(matrixState.chemistryDesign.crystalSymmetry);
  const [dopingPct, setDopingPct] = useState(matrixState.chemistryDesign.dopingRatioPct);

  useEffect(() => {
    setWingProfile(matrixState.wingDesign.airfoilProfile);
    setCamberPct(matrixState.wingDesign.camberPct);
    setThicknessPct(matrixState.wingDesign.thicknessPct);
    setAoaDeg(matrixState.wingDesign.angleOfAttackDeg);
    setAirspeedMs(matrixState.wingDesign.airspeedMs);
    setWingspanM(matrixState.wingDesign.wingspanM);
    setAltitudeM(matrixState.wingDesign.altitudeM);
  }, [matrixState.wingDesign]);

  useEffect(() => {
    setChemMode(matrixState.chemistryDesign.mode);
    setChemTarget(matrixState.chemistryDesign.targetName);
    setMolWeight(matrixState.chemistryDesign.molecularWeightDa);
    setPolarity(matrixState.chemistryDesign.polarityIndex);
    setSymmetry(matrixState.chemistryDesign.crystalSymmetry);
    setDopingPct(matrixState.chemistryDesign.dopingRatioPct);
  }, [matrixState.chemistryDesign]);

  const handleOpenCpp = async () => {
    if (cppOpen) {
      setCppOpen(false);
      return;
    }
    setCppOpen(true);
    if (cppSource !== null) return;
    setCppLoading(true);
    try {
      const res = await fetch('/api/state-matrix/cpp');
      const data = await res.json();
      if (data?.ok && typeof data.source === 'string') {
        setCppSource(data.source);
      } else {
        setCppSource('Nie udało się odczytać źródła C++17.');
      }
    } catch {
      setCppSource('Błąd połączenia przy pobieraniu źródła C++17.');
    } finally {
      setCppLoading(false);
    }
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

  const commitWing = (overrides?: Partial<Extract<StateMatrixActionPayload, { domain: 'wing' }>>) => {
    void onAction({
      domain: 'wing',
      airfoilProfile: overrides?.airfoilProfile ?? wingProfile,
      camberPct: overrides?.camberPct ?? camberPct,
      thicknessPct: overrides?.thicknessPct ?? thicknessPct,
      angleOfAttackDeg: overrides?.angleOfAttackDeg ?? aoaDeg,
      airspeedMs: overrides?.airspeedMs ?? airspeedMs,
      wingspanM: overrides?.wingspanM ?? wingspanM,
      altitudeM: overrides?.altitudeM ?? altitudeM,
    });
  };

  const commitChemistry = (
    overrides?: Partial<Extract<StateMatrixActionPayload, { domain: 'chemistry' }>>
  ) => {
    void onAction({
      domain: 'chemistry',
      mode: overrides?.mode ?? chemMode,
      targetName: overrides?.targetName ?? chemTarget,
      molecularWeightDa: overrides?.molecularWeightDa ?? molWeight,
      polarityIndex: overrides?.polarityIndex ?? polarity,
      crystalSymmetry: overrides?.crystalSymmetry ?? symmetry,
      dopingRatioPct: overrides?.dopingRatioPct ?? dopingPct,
    });
  };

  const w = matrixState.wingDesign;
  const nav = matrixState.spaceNav;
  const chem = matrixState.chemistryDesign;
  const sig = matrixState.sigmaEngine;

  return (
    <section
      data-testid="state-matrix-sigma-panel"
      className="border border-cyan-500/45 bg-[#08101a] p-4 space-y-4"
    >
      {/* Header bar */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800 pb-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Cpu className="w-4 h-4 text-cyan-400 shrink-0" />
            <h3 className="text-sm font-mono font-semibold text-slate-100 tracking-tight">
              Matryca Stanów O(1) &amp; Sygnał Σ · Linux_Shadow_SI_VM
            </h3>
            <span className="text-[11px] font-mono text-cyan-300 border border-cyan-500/40 bg-cyan-950/30 px-2 py-0.5">
              {matrixState.moduleId}
            </span>
          </div>
          <p className="text-xs text-slate-400">
            Determinizm absolutny O(1) (fizyka lotnicza, szachownica wektorowa kosmosu, chemia leków i materiałów) oraz Sygnał Σ (live debug bez mutacji, samo-uszczelnianie błędów, Dark Silicon).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="border border-slate-800 bg-[#0b1320] px-2.5 py-1.5 text-[11px] font-mono text-slate-300 tabular-nums">
            Odczyty O(1): <span className="text-cyan-300 font-semibold">{matrixState.totalO1Readouts}</span>
          </div>
          <div className="border border-slate-800 bg-[#0b1320] px-2.5 py-1.5 text-[11px] font-mono text-slate-300 tabular-nums">
            Dark Silicon: <span className="text-emerald-300 font-semibold">−{sig.energySavedPct}%</span>
          </div>
          <button
            type="button"
            data-testid="state-matrix-cpp-btn"
            onClick={() => void handleOpenCpp()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono border border-slate-700 bg-[#0c1421] text-slate-200 hover:border-cyan-400 hover:text-cyan-200 whitespace-nowrap cursor-pointer"
          >
            <Code2 className="w-3.5 h-3.5 text-cyan-400" />
            {cppOpen ? 'Ukryj C++17' : 'Podgląd C++17'}
          </button>
        </div>
      </div>

      {/* Optional C++17 native engine source viewer */}
      {cppOpen && (
        <div className="border border-slate-800 bg-[#05080f] p-3 space-y-2">
          <div className="flex items-center justify-between gap-2 text-xs font-mono">
            <span className="text-cyan-300">{matrixState.cppSourcePath}</span>
            <button
              type="button"
              onClick={() => void handleCopyCpp()}
              className="inline-flex items-center gap-1 px-2 py-1 border border-slate-700 bg-[#0c1421] text-slate-300 hover:border-cyan-400 cursor-pointer"
            >
              {cppCopied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
              {cppCopied ? 'Skopiowano' : 'Kopiuj C++17'}
            </button>
          </div>
          <pre className="max-h-60 overflow-auto text-[11px] leading-relaxed font-mono text-slate-300 p-2 bg-[#03050a] border border-slate-800/80">
            {cppLoading ? 'Ładowanie natywnego silnika C++17...' : cppSource ?? ''}
          </pre>
        </div>
      )}

      {/* 4-Domain Segmented Switcher */}
      <div
        role="tablist"
        aria-label="Moduły Matrycy Stanów O(1) i Sygnału Σ"
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-1.5"
      >
        {TAB_ITEMS.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              data-testid={`state-matrix-tab-${tab.id}`}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center justify-center gap-2 px-3 py-2 text-xs font-mono border transition-colors whitespace-nowrap cursor-pointer ${
                active
                  ? 'border-cyan-400 bg-cyan-500/15 text-cyan-200 font-semibold'
                  : 'border-slate-800 bg-[#0b1320] text-slate-400 hover:border-slate-600 hover:text-slate-200'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: PHYSICS - REAL-TIME WING DESIGN O(1) */}
      {activeTab === 'wing' && (
        <div data-testid="state-matrix-wing-view" className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-5 space-y-3 border border-slate-800 bg-[#0b1320] p-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-mono font-semibold text-slate-200">
                Geometria Skrzydła (Odczyt Gotowej Prawdy)
              </span>
              <span className="text-[11px] font-mono text-emerald-300 tabular-nums">
                −{w.cfdHoursEliminated}h CFD
              </span>
            </div>

            <div className="space-y-1.5">
              <label className="block text-[11px] font-mono text-slate-400">Profil aerodynamiczny</label>
              <div className="grid grid-cols-2 gap-1.5">
                {AIRFOIL_OPTIONS.map(([id, meta]) => (
                  <button
                    key={id}
                    type="button"
                    disabled={busy}
                    data-testid={`wing-profile-${id}`}
                    onClick={() => {
                      setWingProfile(id);
                      commitWing({ airfoilProfile: id });
                    }}
                    className={`px-2.5 py-1.5 text-left text-[11px] font-mono border transition-colors cursor-pointer ${
                      wingProfile === id
                        ? 'border-cyan-400 bg-cyan-500/15 text-cyan-200'
                        : 'border-slate-800 bg-[#070b12] text-slate-400 hover:border-slate-600 hover:text-slate-200'
                    }`}
                  >
                    {meta.label.split(' (')[0]}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 text-[11px] font-mono">
              <label className="space-y-1">
                <div className="flex justify-between text-slate-400">
                  <span>Kąt natarcia α</span>
                  <span className="text-cyan-300 tabular-nums">{aoaDeg.toFixed(1)}°</span>
                </div>
                <input
                  type="range"
                  min={-2}
                  max={16}
                  step={0.5}
                  value={aoaDeg}
                  onChange={(e) => setAoaDeg(Number(e.target.value))}
                  onMouseUp={() => commitWing()}
                  onTouchEnd={() => commitWing()}
                  className="w-full accent-cyan-400 cursor-pointer"
                />
              </label>

              <label className="space-y-1">
                <div className="flex justify-between text-slate-400">
                  <span>Prędkość lotu</span>
                  <span className="text-cyan-300 tabular-nums">{airspeedMs} m/s</span>
                </div>
                <input
                  type="range"
                  min={60}
                  max={450}
                  step={5}
                  value={airspeedMs}
                  onChange={(e) => setAirspeedMs(Number(e.target.value))}
                  onMouseUp={() => commitWing()}
                  onTouchEnd={() => commitWing()}
                  className="w-full accent-cyan-400 cursor-pointer"
                />
              </label>

              <label className="space-y-1">
                <div className="flex justify-between text-slate-400">
                  <span>Wygięcie (camber)</span>
                  <span className="text-cyan-300 tabular-nums">{camberPct.toFixed(1)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={8}
                  step={0.2}
                  value={camberPct}
                  onChange={(e) => setCamberPct(Number(e.target.value))}
                  onMouseUp={() => commitWing()}
                  onTouchEnd={() => commitWing()}
                  className="w-full accent-cyan-400 cursor-pointer"
                />
              </label>

              <label className="space-y-1">
                <div className="flex justify-between text-slate-400">
                  <span>Grubość profilu</span>
                  <span className="text-cyan-300 tabular-nums">{thicknessPct.toFixed(1)}%</span>
                </div>
                <input
                  type="range"
                  min={6}
                  max={18}
                  step={0.5}
                  value={thicknessPct}
                  onChange={(e) => setThicknessPct(Number(e.target.value))}
                  onMouseUp={() => commitWing()}
                  onTouchEnd={() => commitWing()}
                  className="w-full accent-cyan-400 cursor-pointer"
                />
              </label>

              <label className="space-y-1">
                <div className="flex justify-between text-slate-400">
                  <span>Rozpiętość</span>
                  <span className="text-cyan-300 tabular-nums">{wingspanM} m</span>
                </div>
                <input
                  type="range"
                  min={12}
                  max={68}
                  step={2}
                  value={wingspanM}
                  onChange={(e) => setWingspanM(Number(e.target.value))}
                  onMouseUp={() => commitWing()}
                  onTouchEnd={() => commitWing()}
                  className="w-full accent-cyan-400 cursor-pointer"
                />
              </label>

              <label className="space-y-1">
                <div className="flex justify-between text-slate-400">
                  <span>Pułap lotu</span>
                  <span className="text-cyan-300 tabular-nums">{altitudeM} m</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={16000}
                  step={500}
                  value={altitudeM}
                  onChange={(e) => setAltitudeM(Number(e.target.value))}
                  onMouseUp={() => commitWing()}
                  onTouchEnd={() => commitWing()}
                  className="w-full accent-cyan-400 cursor-pointer"
                />
              </label>
            </div>

            <button
              type="button"
              disabled={busy}
              data-testid="wing-apply-o1-btn"
              onClick={() => commitWing()}
              className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-mono font-semibold border border-cyan-400/70 bg-cyan-500/15 text-cyan-100 hover:bg-cyan-500/25 disabled:opacity-50 cursor-pointer"
            >
              <Wind className="w-3.5 h-3.5" />
              Odczytaj Matrycę Stanów O(1) (0.000 ms)
            </button>
          </div>

          <div className="lg:col-span-7 space-y-3 border border-slate-800 bg-[#0b1320] p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
              <span className="text-slate-200 font-semibold">{w.airfoilLabel}</span>
              <span
                className={`px-2 py-0.5 border text-[11px] ${
                  w.turbulenceStatus === 'LAMINAR_OPTIMAL'
                    ? 'border-emerald-500/50 bg-emerald-950/30 text-emerald-300'
                    : w.turbulenceStatus === 'TRANSITIONAL'
                      ? 'border-amber-500/50 bg-amber-950/30 text-amber-300'
                      : 'border-rose-500/50 bg-rose-950/30 text-rose-300'
                }`}
              >
                {w.turbulenceStatus === 'LAMINAR_OPTIMAL'
                  ? 'PRZEPŁYW LAMINARNY'
                  : w.turbulenceStatus === 'TRANSITIONAL'
                    ? 'STREFA PRZEJŚCIOWA'
                    : 'BLISKO PRZECIĄGNIĘCIA'}
              </span>
            </div>

            {/* Live Airfoil Cross-Section SVG */}
            <div className="border border-slate-800 bg-[#060a12] p-2">
              <svg
                viewBox="0 0 340 165"
                className="w-full h-40"
                role="img"
                aria-label="Przekrój profilu skrzydła i wektory siły nośnej O(1)"
              >
                {/* Streamlines */}
                {[38, 65, 92, 119, 144].map((y) => (
                  <line
                    key={y}
                    x1={10}
                    y1={y}
                    x2={330}
                    y2={y}
                    stroke="#1e293b"
                    strokeWidth={1}
                    strokeDasharray="4 4"
                  />
                ))}
                {/* Rotated airfoil cross-section */}
                <g transform={`rotate(${-aoaDeg} 168 92)`}>
                  <path
                    d={buildAirfoilSvgPath(camberPct, thicknessPct)}
                    fill="rgba(34, 211, 238, 0.16)"
                    stroke="#22d3ee"
                    strokeWidth={2}
                  />
                  <line
                    x1={48}
                    y1={92}
                    x2={288}
                    y2={92}
                    stroke="#475569"
                    strokeWidth={1}
                    strokeDasharray="3 3"
                  />
                </g>
                {/* Lift force vector */}
                <line x1={148} y1={84} x2={148} y2={22} stroke="#34d399" strokeWidth={2.2} />
                <polygon points="148,14 143,25 153,25" fill="#34d399" />
                <text x={158} y={26} fill="#6ee7b7" fontSize={10} fontFamily="monospace">
                  F_L = {w.liftForceKn} kN
                </text>
                {/* Drag force vector placed cleanly below chord center */}
                <line x1={148} y1={116} x2={216} y2={116} stroke="#f59e0b" strokeWidth={1.8} />
                <polygon points="224,116 213,111 213,121" fill="#f59e0b" />
                <text x={230} y={120} fill="#fcd34d" fontSize={10} fontFamily="monospace">
                  F_D = {w.dragForceKn} kN
                </text>
                <text x={14} y={157} fill="#94a3b8" fontSize={10} fontFamily="monospace">
                  HASH O(1): {w.stateHashO1} · α={w.angleOfAttackDeg}° · Mach {w.machNumber}
                </text>
              </svg>
            </div>

            {/* O(1) Telemetry Readout Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 font-mono">
              <div className="border border-slate-800 bg-[#070b12] p-2.5">
                <div className="text-[10px] text-slate-400">WSPÓŁCZYNNIK NOŚNOŚCI C_L</div>
                <div data-testid="wing-cl-value" className="text-lg font-semibold text-emerald-300 tabular-nums">
                  {w.liftCoeffCl.toFixed(3)}
                </div>
              </div>
              <div className="border border-slate-800 bg-[#070b12] p-2.5">
                <div className="text-[10px] text-slate-400">DOSKONAŁOŚĆ L/D</div>
                <div className="text-lg font-semibold text-cyan-300 tabular-nums">
                  {w.liftToDragRatio.toFixed(2)}
                </div>
              </div>
              <div className="border border-slate-800 bg-[#070b12] p-2.5">
                <div className="text-[10px] text-slate-400">SIŁA NOŚNA F_L</div>
                <div data-testid="wing-lift-value" className="text-lg font-semibold text-slate-100 tabular-nums">
                  {w.liftForceKn} kN
                </div>
              </div>
              <div className="border border-slate-800 bg-[#070b12] p-2.5">
                <div className="text-[10px] text-slate-400">WSPÓŁCZYNNIK OPORU C_D</div>
                <div className="text-sm font-semibold text-amber-300 tabular-nums">
                  {w.dragCoeffCd.toFixed(4)}
                </div>
              </div>
              <div className="border border-slate-800 bg-[#070b12] p-2.5">
                <div className="text-[10px] text-slate-400">ZAPAS PRZECIĄGNIĘCIA</div>
                <div className="text-sm font-semibold text-slate-200 tabular-nums">
                  +{w.stallMarginDeg.toFixed(1)}°
                </div>
              </div>
              <div className="border border-slate-800 bg-[#070b12] p-2.5">
                <div className="text-[10px] text-slate-400">CZAS ODCZYTU MATRYCY</div>
                <div className="text-sm font-semibold text-emerald-300 tabular-nums">
                  0.000 ms (O(1))
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: SPACE NAVIGATION - PRE-ASSIGNED VECTOR CHESSBOARD */}
      {activeTab === 'space' && (
        <div data-testid="state-matrix-space-view" className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-5 space-y-3 border border-slate-800 bg-[#0b1320] p-3.5">
            <div className="space-y-1">
              <div className="text-xs font-mono font-semibold text-slate-200">
                Nawigacja Kosmiczna jako Cecha Przestrzeni
              </div>
              <p className="text-[11px] text-slate-400">
                Każdy punkt przestrzeni ma gotowy wektor prędkości. Ruch sondy to przesuwanie się po gotowej szachownicy — zero korekt kursu w locie.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs font-mono">
              <label className="space-y-1">
                <span className="text-[11px] text-slate-400">Punkt startowy</span>
                <select
                  data-testid="space-origin-select"
                  value={nav.origin}
                  disabled={busy}
                  onChange={(e) =>
                    void onAction({
                      domain: 'space-nav',
                      origin: e.target.value as CosmicWaypointId,
                      destination: nav.destination,
                    })
                  }
                  className="w-full border border-slate-700 bg-[#070b12] px-2.5 py-2 text-xs text-slate-100 focus:border-cyan-400 focus:outline-none"
                >
                  {WAYPOINT_OPTIONS.map(([id, wp]) => (
                    <option key={id} value={id}>
                      {wp.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1">
                <span className="text-[11px] text-slate-400">Cel trajektorii</span>
                <select
                  data-testid="space-destination-select"
                  value={nav.destination}
                  disabled={busy}
                  onChange={(e) =>
                    void onAction({
                      domain: 'space-nav',
                      origin: nav.origin,
                      destination: e.target.value as CosmicWaypointId,
                    })
                  }
                  className="w-full border border-slate-700 bg-[#070b12] px-2.5 py-2 text-xs text-slate-100 focus:border-cyan-400 focus:outline-none"
                >
                  {WAYPOINT_OPTIONS.map(([id, wp]) => (
                    <option key={id} value={id}>
                      {wp.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { label: 'Ziemia → Mars', o: 'earth', d: 'mars' },
                  { label: 'Ziemia → Mitek_1', o: 'earth', d: 'mitek_1' },
                  { label: 'Ziemia → Jowisz', o: 'earth', d: 'jupiter' },
                  { label: 'Księżyc → Saturn', o: 'moon', d: 'saturn' },
                ] as const
              ).map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  disabled={busy}
                  data-testid={`space-preset-${preset.d}`}
                  onClick={() =>
                    void onAction({
                      domain: 'space-nav',
                      origin: preset.o,
                      destination: preset.d,
                    })
                  }
                  className="px-2.5 py-1 text-[11px] font-mono border border-slate-700 bg-[#070b12] text-slate-300 hover:border-cyan-400 hover:text-cyan-200 cursor-pointer"
                >
                  {preset.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-2 font-mono">
              <div className="border border-slate-800 bg-[#070b12] p-2.5">
                <div className="text-[10px] text-slate-400">WYMAGANE Δv</div>
                <div data-testid="space-deltav-value" className="text-lg font-semibold text-cyan-300 tabular-nums">
                  {nav.deltaVKms.toFixed(2)} km/s
                </div>
              </div>
              <div className="border border-slate-800 bg-[#070b12] p-2.5">
                <div className="text-[10px] text-slate-400">CZAS PRZELOTU</div>
                <div className="text-lg font-semibold text-slate-100 tabular-nums">
                  {nav.transitDays} dni
                </div>
              </div>
              <div className="border border-slate-800 bg-[#070b12] p-2.5">
                <div className="text-[10px] text-slate-400">KOREKTY KURSU W LOCIE</div>
                <div className="text-lg font-semibold text-emerald-300 tabular-nums">
                  {nav.courseCorrectionsNeeded} (ZERO)
                </div>
              </div>
              <div className="border border-slate-800 bg-[#070b12] p-2.5">
                <div className="text-[10px] text-slate-400">DYSTANS / KĄT</div>
                <div className="text-sm font-semibold text-slate-200 tabular-nums">
                  {nav.distanceMkm} Mkm · {nav.optimalLaunchAngleDeg}°
                </div>
              </div>
            </div>
          </div>

          {/* 6x6 Spatial Vector Chessboard */}
          <div className="lg:col-span-7 border border-slate-800 bg-[#0b1320] p-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
              <span className="text-slate-200 font-semibold">
                Gotowa Szachownica Wektorowa 6×6 ({nav.originLabel.split(' (')[0]} →{' '}
                {nav.destinationLabel.split(' (')[0]})
              </span>
              <span className="text-[11px] text-slate-400">{nav.stateHashO1}</span>
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-6 gap-1 bg-[#060a12] p-2 border border-slate-800">
              {nav.vectorGrid.map((cell) => {
                const angleRad = Math.atan2(cell.vy, cell.vx);
                const angleDeg = Math.round((angleRad * 180) / Math.PI);
                return (
                  <div
                    key={`${cell.row}-${cell.col}`}
                    className={`p-1.5 border font-mono text-[10px] flex flex-col justify-between min-h-[54px] ${
                      cell.onActiveTrajectory
                        ? 'border-cyan-400/75 bg-cyan-500/15 text-cyan-100'
                        : 'border-slate-800/80 bg-[#090f19] text-slate-400'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[9px] opacity-75">
                        {cell.row},{cell.col}
                      </span>
                      <svg
                        viewBox="0 0 16 16"
                        className={`w-3.5 h-3.5 ${
                          cell.onActiveTrajectory ? 'text-emerald-300' : 'text-slate-500'
                        }`}
                        aria-hidden="true"
                      >
                        <g transform={`rotate(${angleDeg} 8 8)`}>
                          <line
                            x1={2}
                            y1={8}
                            x2={12}
                            y2={8}
                            stroke="currentColor"
                            strokeWidth={1.8}
                          />
                          <polygon points="14,8 9.5,5.2 9.5,10.8" fill="currentColor" />
                        </g>
                      </svg>
                    </div>
                    <div className="tabular-nums text-[10px]">
                      {cell.speedKms.toFixed(1)} km/s
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: CHEMISTRY O(1) - DRUG & MATERIAL DESIGN */}
      {activeTab === 'chemistry' && (
        <div data-testid="state-matrix-chemistry-view" className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-5 space-y-3 border border-slate-800 bg-[#0b1320] p-3.5">
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={busy}
                data-testid="chem-mode-drug"
                onClick={() => {
                  setChemMode('drug');
                  const nextName = 'Inhibitor Neuroprotekcyjny 97-Alpha';
                  setChemTarget(nextName);
                  commitChemistry({ mode: 'drug', targetName: nextName });
                }}
                className={`flex-1 px-2.5 py-1.5 text-xs font-mono border cursor-pointer ${
                  chemMode === 'drug'
                    ? 'border-cyan-400 bg-cyan-500/15 text-cyan-200 font-semibold'
                    : 'border-slate-800 bg-[#070b12] text-slate-400 hover:text-slate-200'
                }`}
              >
                Projektowanie Leków
              </button>
              <button
                type="button"
                disabled={busy}
                data-testid="chem-mode-material"
                onClick={() => {
                  setChemMode('material');
                  const nextName = 'Nadprzewodnik Grafenowo-Niobowy 97';
                  setChemTarget(nextName);
                  commitChemistry({ mode: 'material', targetName: nextName });
                }}
                className={`flex-1 px-2.5 py-1.5 text-xs font-mono border cursor-pointer ${
                  chemMode === 'material'
                    ? 'border-cyan-400 bg-cyan-500/15 text-cyan-200 font-semibold'
                    : 'border-slate-800 bg-[#070b12] text-slate-400 hover:text-slate-200'
                }`}
              >
                Projektowanie Materiałów
              </button>
            </div>

            <label className="block space-y-1 text-xs font-mono">
              <span className="text-[11px] text-slate-400">Cel molekularny / nazwa związku</span>
              <input
                type="text"
                maxLength={72}
                value={chemTarget}
                onChange={(e) => setChemTarget(e.target.value)}
                className="w-full border border-slate-700 bg-[#070b12] px-2.5 py-1.5 text-xs text-slate-100 focus:border-cyan-400 focus:outline-none"
              />
            </label>

            <div className="grid grid-cols-2 gap-3 text-[11px] font-mono">
              <label className="space-y-1">
                <div className="flex justify-between text-slate-400">
                  <span>Masa cząst.</span>
                  <span className="text-cyan-300 tabular-nums">{molWeight} Da</span>
                </div>
                <input
                  type="range"
                  min={120}
                  max={720}
                  step={10}
                  value={molWeight}
                  onChange={(e) => setMolWeight(Number(e.target.value))}
                  onMouseUp={() => commitChemistry()}
                  onTouchEnd={() => commitChemistry()}
                  className="w-full accent-cyan-400 cursor-pointer"
                />
              </label>

              <label className="space-y-1">
                <div className="flex justify-between text-slate-400">
                  <span>Polarność (TPSA)</span>
                  <span className="text-cyan-300 tabular-nums">{polarity.toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min={0.1}
                  max={1.0}
                  step={0.05}
                  value={polarity}
                  onChange={(e) => setPolarity(Number(e.target.value))}
                  onMouseUp={() => commitChemistry()}
                  onTouchEnd={() => commitChemistry()}
                  className="w-full accent-cyan-400 cursor-pointer"
                />
              </label>

              <label className="space-y-1">
                <div className="flex justify-between text-slate-400">
                  <span>Symetria sieci</span>
                  <span className="text-cyan-300 tabular-nums">{symmetry}</span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={12}
                  step={1}
                  value={symmetry}
                  onChange={(e) => setSymmetry(Number(e.target.value))}
                  onMouseUp={() => commitChemistry()}
                  onTouchEnd={() => commitChemistry()}
                  className="w-full accent-cyan-400 cursor-pointer"
                />
              </label>

              <label className="space-y-1">
                <div className="flex justify-between text-slate-400">
                  <span>Domieszkowanie</span>
                  <span className="text-cyan-300 tabular-nums">{dopingPct.toFixed(1)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={25}
                  step={0.5}
                  value={dopingPct}
                  onChange={(e) => setDopingPct(Number(e.target.value))}
                  onMouseUp={() => commitChemistry()}
                  onTouchEnd={() => commitChemistry()}
                  className="w-full accent-cyan-400 cursor-pointer"
                />
              </label>
            </div>

            <button
              type="button"
              disabled={busy}
              data-testid="chem-apply-o1-btn"
              onClick={() => commitChemistry()}
              className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-mono font-semibold border border-cyan-400/70 bg-cyan-500/15 text-cyan-100 hover:bg-cyan-500/25 disabled:opacity-50 cursor-pointer"
            >
              <Atom className="w-3.5 h-3.5" />
              Wyznacz Właściwości Chemiczne O(1)
            </button>
          </div>

          <div className="lg:col-span-7 border border-slate-800 bg-[#0b1320] p-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
              <span className="text-slate-100 font-semibold">
                {chem.targetName} · <span className="text-cyan-300">{chem.compoundCode}</span>
              </span>
              <span className="text-[11px] text-emerald-300 tabular-nums">
                −{chem.mdHoursEliminated}h symulacji MD
              </span>
            </div>

            {chem.mode === 'drug' ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 font-mono">
                <div className="border border-slate-800 bg-[#070b12] p-2.5">
                  <div className="text-[10px] text-slate-400">POWINOWACTWO ΔG</div>
                  <div data-testid="chem-primary-metric" className="text-lg font-semibold text-emerald-300 tabular-nums">
                    {chem.bindingAffinityKcal} kcal/mol
                  </div>
                </div>
                <div className="border border-slate-800 bg-[#070b12] p-2.5">
                  <div className="text-[10px] text-slate-400">BIODOSTĘPNOŚĆ</div>
                  <div className="text-lg font-semibold text-cyan-300 tabular-nums">
                    {chem.bioavailabilityPct}%
                  </div>
                </div>
                <div className="border border-slate-800 bg-[#070b12] p-2.5">
                  <div className="text-[10px] text-slate-400">BEZPIECZEŃSTWO TOKS.</div>
                  <div className="text-lg font-semibold text-slate-100 tabular-nums">
                    {chem.toxicitySafetyPct}%
                  </div>
                </div>
                <div className="border border-slate-800 bg-[#070b12] p-2.5">
                  <div className="text-[10px] text-slate-400">BARIERA KREW–MÓZG</div>
                  <div className="text-sm font-semibold text-cyan-200">{chem.bbbPermeabilityLabel}</div>
                </div>
                <div className="border border-slate-800 bg-[#070b12] p-2.5">
                  <div className="text-[10px] text-slate-400">WYKONALNOŚĆ SYNTEZY</div>
                  <div className="text-sm font-semibold text-emerald-300 tabular-nums">
                    {chem.synthesisFeasibilityPct}%
                  </div>
                </div>
                <div className="border border-slate-800 bg-[#070b12] p-2.5">
                  <div className="text-[10px] text-slate-400">HASH MATRYCY O(1)</div>
                  <div className="text-xs text-slate-300 truncate">{chem.stateHashO1}</div>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 font-mono">
                <div className="border border-slate-800 bg-[#070b12] p-2.5">
                  <div className="text-[10px] text-slate-400">WYTRZYMAŁOŚĆ</div>
                  <div data-testid="chem-primary-metric" className="text-lg font-semibold text-cyan-300 tabular-nums">
                    {chem.tensileStrengthGpa} GPa
                  </div>
                </div>
                <div className="border border-slate-800 bg-[#070b12] p-2.5">
                  <div className="text-[10px] text-slate-400">TEMP. KRYTYCZNA T_c</div>
                  <div className="text-lg font-semibold text-emerald-300 tabular-nums">
                    {chem.criticalTempK} K
                  </div>
                </div>
                <div className="border border-slate-800 bg-[#070b12] p-2.5">
                  <div className="text-[10px] text-slate-400">PRZEWODNOŚĆ</div>
                  <div className="text-base font-semibold text-slate-100 tabular-nums">
                    {chem.conductivitySm.toExponential(2)} S/m
                  </div>
                </div>
                <div className="border border-slate-800 bg-[#070b12] p-2.5">
                  <div className="text-[10px] text-slate-400">GĘSTOŚĆ</div>
                  <div className="text-sm font-semibold text-slate-200 tabular-nums">
                    {chem.densityGCm3} g/cm³
                  </div>
                </div>
                <div className="border border-slate-800 bg-[#070b12] p-2.5">
                  <div className="text-[10px] text-slate-400">WYKONALNOŚĆ SYNTEZY</div>
                  <div className="text-sm font-semibold text-emerald-300 tabular-nums">
                    {chem.synthesisFeasibilityPct}%
                  </div>
                </div>
                <div className="border border-slate-800 bg-[#070b12] p-2.5">
                  <div className="text-[10px] text-slate-400">HASH MATRYCY O(1)</div>
                  <div className="text-xs text-slate-300 truncate">{chem.stateHashO1}</div>
                </div>
              </div>
            )}

            <p className="text-[11px] font-mono text-slate-400 border-t border-slate-800 pt-2.5">
              Odczyt z Matrycy Stanów O(1) eliminuje wielogodzinne symulacje dynamiki molekularnej i natychmiast zwraca profil fizykochemiczny kandydata.
            </p>
          </div>
        </div>
      )}

      {/* TAB 4: SIGNAL Σ - LIVE NON-INTRUSIVE DEBUG + SELF-SEALING + DARK SILICON */}
      {activeTab === 'sigma' && (
        <div data-testid="state-matrix-sigma-view" className="space-y-3.5">
          {/* Top KPI strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 font-mono">
            <div className="border border-slate-800 bg-[#0b1320] p-2.5">
              <div className="text-[10px] text-slate-400">INWARIANT SYGNAŁU Σ</div>
              <div className="text-base font-semibold text-emerald-300 tabular-nums">
                Δ = {sig.stateMutationDelta.toFixed(3)} (0 mutacji)
              </div>
              <div className="text-[10px] text-slate-500">Przebiegi sondy: #{sig.probeRunsCount}</div>
            </div>

            <div className="border border-slate-800 bg-[#0b1320] p-2.5">
              <div className="text-[10px] text-slate-400">MARTWE ŚCIEŻKI (LIVE DEBUG)</div>
              <div data-testid="sigma-dead-paths" className="text-base font-semibold text-rose-300 tabular-nums">
                {sig.deadPathsFoundCount} wykryte
              </div>
              <div className="text-[10px] text-slate-500">0 przerwań pracy programu</div>
            </div>

            <div className="border border-slate-800 bg-[#0b1320] p-2.5">
              <div className="text-[10px] text-slate-400">SAMO-USZCZELNIANIE BŁĘDÓW</div>
              <div data-testid="sigma-sealed-faults" className="text-base font-semibold text-amber-300 tabular-nums">
                {sig.faultsSealedCount} uszczelnione
              </div>
              <div className="text-[10px] text-slate-500">
                Zainfekowane dane dalej: {sig.infectedDownstreamNodes}
              </div>
            </div>

            <div className="border border-slate-800 bg-[#0b1320] p-2.5">
              <div className="text-[10px] text-slate-400">DARK SILICON (OSZCZĘDNOŚĆ)</div>
              <div data-testid="sigma-energy-saved" className="text-base font-semibold text-cyan-300 tabular-nums">
                {sig.activePowerW}W / {sig.baselinePowerW}W (−{sig.energySavedPct}%)
              </div>
              <div className="text-[10px] text-slate-500">
                Uśpione bramki: {sig.darkSiliconGatesCount}/{sig.totalGatesCount}
              </div>
            </div>
          </div>

          {/* Action toolbar */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={busy}
              data-testid="sigma-probe-btn"
              onClick={() => void onAction({ domain: 'sigma', action: 'inject_sigma_probe' })}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono font-semibold border border-cyan-400/70 bg-cyan-500/15 text-cyan-100 hover:bg-cyan-500/25 disabled:opacity-50 whitespace-nowrap cursor-pointer"
            >
              <Activity className="w-3.5 h-3.5" />
              Wstrzyknij Sygnał Σ (Live Debug)
            </button>

            <button
              type="button"
              disabled={busy}
              data-testid="sigma-seal-fault-btn"
              onClick={() =>
                void onAction({
                  domain: 'sigma',
                  action: 'seal_fault',
                  targetGateId: 'G06-BRANCH',
                })
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono font-semibold border border-amber-500/60 bg-amber-500/10 text-amber-200 hover:bg-amber-500/20 disabled:opacity-50 whitespace-nowrap cursor-pointer"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              Symuluj i uszczelnij błąd
            </button>

            <button
              type="button"
              disabled={busy}
              data-testid="sigma-dark-silicon-btn"
              onClick={() =>
                void onAction({
                  domain: 'sigma',
                  action: 'toggle_dark_silicon',
                  darkSiliconEnabled: !sig.darkSiliconEnabled,
                })
              }
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono font-semibold border disabled:opacity-50 whitespace-nowrap cursor-pointer ${
                sig.darkSiliconEnabled
                  ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25'
                  : 'border-slate-700 bg-[#0b1320] text-slate-300 hover:border-cyan-400'
              }`}
            >
              <Zap className="w-3.5 h-3.5" />
              Dark Silicon: {sig.darkSiliconEnabled ? 'WŁĄCZONY' : 'WYŁĄCZONY'}
            </button>

            <button
              type="button"
              disabled={busy}
              data-testid="sigma-reset-btn"
              onClick={() => void onAction({ domain: 'sigma', action: 'reset_pipeline' })}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono border border-slate-700 bg-[#0b1320] text-slate-300 hover:border-slate-500 disabled:opacity-50 whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset topologii
            </button>
          </div>

          {/* Diagnostic Summary */}
          <div
            data-testid="sigma-diagnostic-summary"
            className="border border-slate-800 bg-[#070b12] px-3 py-2 text-xs font-mono text-slate-200"
          >
            {sig.lastDiagnosticSummary}
          </div>

          {/* 12-Gate Silicon Topology Matrix */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {sig.gates.map((gate) => {
              const st = gateStatusStyle(gate.status);
              return (
                <div
                  key={gate.id}
                  className={`border ${st.border} ${st.bg} p-2.5 font-mono space-y-1.5 flex flex-col justify-between`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-[11px] font-semibold text-slate-100">{gate.id}</div>
                      <div className="text-[10px] text-slate-400">{gate.name}</div>
                    </div>
                    <span className={`text-[10px] font-semibold ${st.text} whitespace-nowrap`}>
                      {st.label}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-[10px] text-slate-300 tabular-nums border-t border-slate-800/80 pt-1.5">
                    <span>
                      Moc: {gate.currentPowerMw} / {gate.baselinePowerMw} mW
                    </span>
                    <span>
                      {gate.sigmaHopOrder !== null ? `Σ hop #${gate.sigmaHopOrder}` : 'Σ nieodwiedzona'}
                    </span>
                  </div>

                  <p className="text-[10px] text-slate-400 leading-snug">{gate.note}</p>

                  {!gate.faultIsolated && !gate.deadPathDetected && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        void onAction({
                          domain: 'sigma',
                          action: 'seal_fault',
                          targetGateId: gate.id,
                        })
                      }
                      className="self-start px-2 py-0.5 text-[10px] border border-slate-700 bg-[#070b12] text-slate-300 hover:border-amber-400 hover:text-amber-200 cursor-pointer"
                    >
                      Izoluj błąd Σ w tej bramce
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
};
