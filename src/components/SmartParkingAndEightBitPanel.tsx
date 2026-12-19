import React, { useState } from 'react';
import {
  Activity,
  CheckCircle2,
  Cpu,
  Layers,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trash2,
  Zap,
} from 'lucide-react';
import { shieldFetch } from '../core/clientShieldSession';
import {
  createInitialSmartParkingState,
} from '../core/smartParkingAllocator';
import {
  EIGHT_BIT_OPCODES,
  createInitialEightBitArchitecture,
  executeEightBitStep,
} from '../core/eightBitArchitecture';
import {
  createInitialAsymmetricSphericalPointAiState,
  createInitialFullDimensionalGeometry97State,
  createInitialReactiveAlgebraProgramming97State,
  type FullDimensionalGeometry97State,
  type GeometryShapeKind,
  type Os97SubsystemNodeId,
  type ReactionScenarioKind,
  type SphericalPointAiModeId,
} from '../core/fullDimensionalGeometry97';
import type {
  EightBitArchitectureState,
  SmartParkingAllocationState,
  SmartParkingSpot,
  VmResourcePatch,
} from '../types/transmission';

interface SmartParkingAndEightBitPanelProps {
  smartParkingState?: SmartParkingAllocationState;
  eightBitState?: EightBitArchitectureState;
  geometry97State?: FullDimensionalGeometry97State;
  onUpdateResources: (patch: VmResourcePatch) => Promise<{ ok: boolean; error?: string }>;
  stationName: string;
  vmName: string;
}

export const SmartParkingAndEightBitPanel: React.FC<SmartParkingAndEightBitPanelProps> = ({
  smartParkingState,
  eightBitState,
  geometry97State,
  onUpdateResources,
  stationName,
  vmName,
}) => {
  const parking = smartParkingState ?? createInitialSmartParkingState();
  const arch = eightBitState ?? createInitialEightBitArchitecture();
  const geo = geometry97State ?? createInitialFullDimensionalGeometry97State();

  const [activeDeck, setActiveDeck] = useState<'cpu' | 'ram'>('cpu');
  const [selectedSpotId, setSelectedSpotId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const spots = activeDeck === 'cpu' ? parking.cpuBays : parking.ramSlots;
  const selectedSpot = selectedSpotId ? spots.find((s) => s.id === selectedSpotId) : null;

  const handleValetDefrag = async () => {
    setLoading(true);
    setNotice(null);
    const res = await onUpdateResources({ parkingAction: 'valet_defrag' });
    setLoading(false);
    if (res.ok) {
      setNotice({
        kind: 'ok',
        text: 'Inteligentny Valet zgrupował wolne miejsca w zwartym pasmie. Fragmentacja: 0.0%.',
      });
    } else {
      setNotice({ kind: 'err', text: res.error || 'Błąd procedury Valet.' });
    }
  };

  const handlePurgeCacheAndRegisters = async () => {
    setLoading(true);
    setNotice(null);
    try {
      const resp = await shieldFetch('/api/vm/purge-cache-registers', { method: 'POST' });
      const data = await resp.json();
      if (data.ok) {
        setNotice({
          kind: 'ok',
          text: 'Pomyślnie zrzucono cache jądra (/proc/sys/vm/drop_caches) i bezpiecznie wyzerowano rejestry 8-bitowe do stanu tożsamości I_0.',
        });
        await onUpdateResources({ rebalanceNow: true });
      } else {
        setNotice({ kind: 'err', text: data.error || 'Błąd czyszczenia cache.' });
      }
    } catch {
      setNotice({ kind: 'err', text: 'Błąd połączenia z serwerem podczas czyszczenia cache.' });
    } finally {
      setLoading(false);
    }
  };

  const handleVacateSpot = async (spotId: string) => {
    setLoading(true);
    setNotice(null);
    const res = await onUpdateResources({
      parkingAction: 'vacate_spot',
      targetSpotId: spotId,
    });
    setLoading(false);
    if (res.ok) {
      setNotice({ kind: 'ok', text: `Zwolniono stanowisko ${spotId}. Sensor przełączony na WOLNE (Zielony).` });
    } else {
      setNotice({ kind: 'err', text: res.error || 'Błąd zwalniania miejsca.' });
    }
  };

  const handleReserveVip = async (spotId: string) => {
    setLoading(true);
    setNotice(null);
    const res = await onUpdateResources({
      parkingAction: 'reserve_vip',
      targetSpotId: spotId,
      targetProcessName: 'Zarezerwowane VIP (Mateusz Mitek & Tożsamość x=0)',
    });
    setLoading(false);
    if (res.ok) {
      setNotice({ kind: 'ok', text: `Stanowisko ${spotId} zarezerwowane jako VIP (Sensor Niebieski).` });
    } else {
      setNotice({ kind: 'err', text: res.error || 'Błąd rezerwacji VIP.' });
    }
  };

  const handleStepEightBit = async (opcode: number) => {
    setLoading(true);
    const nextArch = executeEightBitStep(arch, opcode);
    const res = await onUpdateResources({ eightBitArch: nextArch });
    setLoading(false);
    if (res.ok) {
      setNotice({
        kind: 'ok',
        text: `Wykonano instrukcję 8-bitową: ${nextArch.lastOpcodeMnemonic} (cykl #${nextArch.totalCycles}).`,
      });
    }
  };

  const handleGeometryAction = async (
    shapeKind: GeometryShapeKind,
    potentialDimensionN = geo.fullDimensionalPoint.potentialDimensionN,
    os97NodeId = geo.operatingSystem97?.activeIlluminatedNodeId ?? 'OS97_SGU_PROJECTOR',
    dnaAnomalySeed = 0x24
  ) => {
    setLoading(true);
    setNotice(null);
    const res = await onUpdateResources({
      geometryAction: {
        shapeKind,
        bipolarStartA: 1,
        bipolarEndB: 6,
        potentialDimensionN,
        os97NodeId,
        dnaAnomalySeed,
      },
    });
    setLoading(false);
    if (res.ok) {
      setNotice({
        kind: 'ok',
        text: `Zatrzaśnięto w SGU „Kryształ 97” (Software ⟷ Hardware 3125 mV): ${shapeKind} · Impuls ±${potentialDimensionN} · Podświetlono OS 97 [${os97NodeId}] w 0 ms.`,
      });
    }
  };

  const reactiveState =
    geo.reactiveAlgebraProgramming ?? createInitialReactiveAlgebraProgramming97State();

  const handleReactiveScenarioAction = async (
    reactiveScenario: ReactionScenarioKind,
    reactiveValueA = reactiveState.activeDiamondReaction.argumentA.value,
    reactiveValueB = reactiveState.activeDiamondReaction.argumentB.value
  ) => {
    setLoading(true);
    setNotice(null);
    const res = await onUpdateResources({
      geometryAction: {
        shapeKind: geo.activeShapeKind,
        bipolarStartA: 1,
        bipolarEndB: 6,
        potentialDimensionN: geo.fullDimensionalPoint.potentialDimensionN,
        os97NodeId: geo.operatingSystem97?.activeIlluminatedNodeId ?? 'OS97_SGU_PROJECTOR',
        reactiveScenario,
        reactiveValueA,
        reactiveValueB,
      },
    });
    setLoading(false);
    if (res.ok) {
      setNotice({
        kind: 'ok',
        text: `Wykonano reakcję Algebry Reaktywnej (Operator ◊): ${reactiveScenario} dla argumentów ${reactiveValueA} i ${reactiveValueB}.`,
      });
    }
  };

  const sphericalPointState =
    geo.asymmetricSphericalPointAi ?? createInitialAsymmetricSphericalPointAiState();

  const handleSphericalPointModeAction = async (sphericalPointMode: SphericalPointAiModeId) => {
    setLoading(true);
    setNotice(null);
    const res = await onUpdateResources({
      geometryAction: {
        shapeKind: geo.activeShapeKind,
        bipolarStartA: 1,
        bipolarEndB: 6,
        potentialDimensionN: geo.fullDimensionalPoint.potentialDimensionN,
        os97NodeId: geo.operatingSystem97?.activeIlluminatedNodeId ?? 'OS97_SGU_PROJECTOR',
        reactiveScenario: reactiveState.activeScenario,
        sphericalPointMode,
      },
    });
    setLoading(false);
    if (res.ok) {
      setNotice({
        kind: 'ok',
        text: `Przełączono architekturę Punktu 0D / Sfery 360° na tryb: ${sphericalPointMode} (L = 0 · Δt = 0 ms · 14/14 stron naraz).`,
      });
    }
  };

  const r = arch.registers;
  const f = r.r7_flg;

  return (
    <div className="space-y-6">
      {/* 1. Smart Earth Parking Header & Digital Guidance Billboard */}
      <div
        data-testid="smart-earth-parking-section"
        className="rounded-xl border border-emerald-500/30 bg-[#070e17] p-5 space-y-4 shadow-lg shadow-emerald-950/20"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-full text-[10px] font-mono font-semibold uppercase bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              Smart Earth Parking Grid · Zero Niepewności
            </div>
            <h3 className="font-display text-lg font-bold text-slate-100 tracking-tight mt-1">
              Inteligentny Parking Pamięci RAM i CPU ({stationName} ⟷ Ziemia)
            </h3>
            <p className="text-xs font-mono text-slate-400 mt-0.5">
              Wiadomo dokładnie, które miejsca są zajęte, a które wolne. Sensory laserowe 100% aktywne.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-testid="valet-defrag-btn"
              onClick={() => void handleValetDefrag()}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold bg-emerald-400 text-slate-950 hover:bg-emerald-300 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap shrink-0 shadow-sm shadow-emerald-500/20"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Inteligentny Valet (Kompaktacja)
            </button>

            <button
              type="button"
              data-testid="purge-cache-registers-btn"
              onClick={() => void handlePurgeCacheAndRegisters()}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold bg-rose-500/20 border border-rose-500/40 text-rose-300 hover:bg-rose-500/30 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Usuń bezpiecznie Cache & Rejestry
            </button>
          </div>
        </div>

        {/* Digital Signboard with exact counts */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3">
          <div className="rounded-lg border border-emerald-500/40 bg-emerald-950/20 p-3 space-y-1">
            <div className="flex items-center justify-between text-[11px] font-mono uppercase text-emerald-400">
              <span>Wolne RAM</span>
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            </div>
            <div className="text-xl font-bold font-mono text-emerald-200 tabular-nums">
              {parking.freeRamSlots}{' '}
              <span className="text-xs font-normal text-emerald-400">/ {parking.totalRamSlots} GiB</span>
            </div>
            <div className="text-[10px] font-mono text-emerald-400/80">Sensor Zielony (Gotowy)</div>
          </div>

          <div className="rounded-lg border border-emerald-500/40 bg-emerald-950/20 p-3 space-y-1">
            <div className="flex items-center justify-between text-[11px] font-mono uppercase text-emerald-400">
              <span>Wolne vCPU</span>
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            </div>
            <div className="text-xl font-bold font-mono text-emerald-200 tabular-nums">
              {parking.freeCpuBays}{' '}
              <span className="text-xs font-normal text-emerald-400">/ {parking.totalCpuBays} bays</span>
            </div>
            <div className="text-[10px] font-mono text-emerald-400/80">Sensor Zielony (0 ms)</div>
          </div>

          <div className="rounded-lg border border-rose-500/40 bg-rose-950/20 p-3 space-y-1">
            <div className="flex items-center justify-between text-[11px] font-mono uppercase text-rose-400">
              <span>Zajęte RAM/CPU</span>
              <span className="w-2 h-2 rounded-full bg-rose-500" />
            </div>
            <div className="text-xl font-bold font-mono text-rose-200 tabular-nums">
              {parking.occupiedRamSlots + parking.occupiedCpuBays}{' '}
              <span className="text-xs font-normal text-rose-400">miejsc</span>
            </div>
            <div className="text-[10px] font-mono text-rose-400/80">Sensor Czerwony (Parkuje)</div>
          </div>

          <div className="rounded-lg border border-sky-500/40 bg-sky-950/20 p-3 space-y-1">
            <div className="flex items-center justify-between text-[11px] font-mono uppercase text-sky-400">
              <span>Rezerwa VIP</span>
              <span className="w-2 h-2 rounded-full bg-sky-400" />
            </div>
            <div className="text-xl font-bold font-mono text-sky-200 tabular-nums">
              {parking.reservedRamSlots + parking.reservedCpuBays}{' '}
              <span className="text-xs font-normal text-sky-400">miejsc</span>
            </div>
            <div className="text-[10px] font-mono text-sky-400/80">Sensor Niebieski (VIP)</div>
          </div>

          <div className="rounded-lg border border-slate-800 bg-[#060a12] p-3 space-y-1">
            <div className="text-[11px] font-mono uppercase text-slate-400">Zajętość Parkingu</div>
            <div className="text-xl font-bold font-mono text-slate-100 tabular-nums">
              {parking.overallOccupancyPercent.toFixed(1)}%
            </div>
            <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
              <div
                className="h-full rounded-full bg-cyan-400"
                style={{ width: `${Math.min(100, parking.overallOccupancyPercent)}%` }}
              />
            </div>
          </div>

          <div className="rounded-lg border border-slate-800 bg-[#060a12] p-3 space-y-1">
            <div className="text-[11px] font-mono uppercase text-slate-400">Fragmentacja</div>
            <div className="text-xl font-bold font-mono text-emerald-300 tabular-nums">
              {parking.fragmentationPercent.toFixed(1)}%
            </div>
            <div className="text-[10px] font-mono text-emerald-400/90">Smart Valet: Zwarte pasmo</div>
          </div>
        </div>

        {notice && (
          <div
            className={`rounded-lg px-3.5 py-2 text-xs font-mono border ${
              notice.kind === 'ok'
                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                : 'border-rose-500/40 bg-rose-500/10 text-rose-300'
            }`}
          >
            {notice.text}
          </div>
        )}

        {/* Deck Tab Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1 border-t border-slate-800/80">
          <div className="inline-flex rounded-lg border border-slate-800 bg-[#05080f] p-0.5">
            <button
              type="button"
              data-testid="deck-cpu-btn"
              onClick={() => {
                setActiveDeck('cpu');
                setSelectedSpotId(null);
              }}
              className={`px-3 py-1.5 rounded-md text-xs font-mono cursor-pointer transition-colors ${
                activeDeck === 'cpu'
                  ? 'bg-cyan-400 text-slate-950 font-semibold shadow'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Deck A: vCPU Bays ({parking.totalCpuBays} stanowisk)
            </button>
            <button
              type="button"
              data-testid="deck-ram-btn"
              onClick={() => {
                setActiveDeck('ram');
                setSelectedSpotId(null);
              }}
              className={`px-3 py-1.5 rounded-md text-xs font-mono cursor-pointer transition-colors ${
                activeDeck === 'ram'
                  ? 'bg-emerald-400 text-slate-950 font-semibold shadow'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Deck B: RAM Memory Slots ({parking.totalRamSlots} bloków po 1 GiB)
            </button>
          </div>

          <div className="text-xs font-mono text-slate-400 flex items-center gap-3">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" /> Wolne
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-500" /> Zajęte
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-sky-400" /> VIP (Tożsamość x=0)
            </span>
          </div>
        </div>

        {/* Graphical Parking Grid */}
        <div
          data-testid="parking-lot-grid"
          className={
            activeDeck === 'cpu'
              ? 'grid grid-cols-2 sm:grid-cols-4 md:grid-cols-8 gap-2.5 pt-2'
              : 'grid grid-cols-4 sm:grid-cols-8 md:grid-cols-16 gap-1.5 pt-2 max-h-72 overflow-y-auto pr-1'
          }
        >
          {spots.map((spot) => {
            const isSelected = selectedSpotId === spot.id;
            const isFree = spot.status === 'free';
            const isOccupied = spot.status === 'occupied';
            const isVip = spot.status === 'reserved_vip';

            const spotBg = isFree
              ? 'bg-emerald-950/20 border-emerald-500/30 hover:border-emerald-400'
              : isOccupied
              ? 'bg-rose-950/25 border-rose-500/40 hover:border-rose-400'
              : 'bg-sky-950/25 border-sky-500/40 hover:border-sky-400';

            const sensorLed = isFree
              ? 'bg-emerald-400 shadow-emerald-400/50'
              : isOccupied
              ? 'bg-rose-500 shadow-rose-500/50'
              : 'bg-sky-400 shadow-sky-400/50';

            if (activeDeck === 'cpu') {
              return (
                <button
                  key={spot.id}
                  type="button"
                  data-testid={`spot-${spot.id}`}
                  onClick={() => setSelectedSpotId(spot.id)}
                  className={`rounded-lg p-2.5 border text-left font-mono transition-all cursor-pointer relative ${spotBg} ${
                    isSelected ? 'ring-2 ring-cyan-400 ring-offset-1 ring-offset-[#070e17]' : ''
                  }`}
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-[11px] font-bold text-slate-100">{spot.id}</span>
                    <span className={`w-2 h-2 rounded-full shadow-sm ${sensorLed}`} />
                  </div>
                  <div className="text-[10px] text-slate-400 truncate">
                    {spot.occupantName ? spot.occupantName.split(' ')[0] : 'WOLNE'}
                  </div>
                  <div className="text-[9px] text-slate-500 mt-1 flex justify-between tabular-nums">
                    <span>{spot.loadPercent}% obc.</span>
                    <span>{spot.temperatureC}°C</span>
                  </div>
                </button>
              );
            }

            // Compact RAM block spot
            return (
              <button
                key={spot.id}
                type="button"
                data-testid={`spot-${spot.id}`}
                onClick={() => setSelectedSpotId(spot.id)}
                title={`${spot.id} (${spot.addressHex}): ${spot.status.toUpperCase()} - ${spot.occupantName || 'Wolny blok RAM'}`}
                className={`rounded p-1.5 border text-center font-mono text-[9px] transition-all cursor-pointer ${spotBg} ${
                  isSelected ? 'ring-1 ring-cyan-400' : ''
                }`}
              >
                <div className={`w-1.5 h-1.5 rounded-full mx-auto mb-1 ${sensorLed}`} />
                <span className="text-slate-200 block truncate">{spot.addressHex}</span>
              </button>
            );
          })}
        </div>

        {/* Spot Inspector Drawer when clicked */}
        {selectedSpot && (
          <div
            data-testid="spot-inspector-card"
            className="rounded-lg border border-cyan-500/40 bg-[#060a14] p-4 text-xs font-mono space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
              <div className="flex items-center gap-2">
                <span
                  className={`w-3 h-3 rounded-full ${
                    selectedSpot.status === 'free'
                      ? 'bg-emerald-400 shadow-emerald-400/50'
                      : selectedSpot.status === 'occupied'
                      ? 'bg-rose-500 shadow-rose-500/50'
                      : 'bg-sky-400 shadow-sky-400/50'
                  }`}
                />
                <span className="font-bold text-slate-100 text-sm">{selectedSpot.id}</span>
                <span className="text-slate-400">({selectedSpot.addressHex})</span>
                <span className="text-cyan-300 font-semibold uppercase tracking-wider text-[11px]">
                  {selectedSpot.status}
                </span>
              </div>

              <div className="flex items-center gap-2">
                {selectedSpot.status !== 'free' && (
                  <button
                    type="button"
                    onClick={() => void handleVacateSpot(selectedSpot.id)}
                    disabled={loading}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-rose-500/20 text-rose-300 hover:bg-rose-500/30 border border-rose-500/40 cursor-pointer text-xs"
                  >
                    <Trash2 className="w-3 h-3" />
                    Zwolnij to miejsce
                  </button>
                )}

                {selectedSpot.status !== 'reserved_vip' && (
                  <button
                    type="button"
                    onClick={() => void handleReserveVip(selectedSpot.id)}
                    disabled={loading}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-sky-500/20 text-sky-300 hover:bg-sky-500/30 border border-sky-500/40 cursor-pointer text-xs"
                  >
                    <ShieldCheck className="w-3 h-3" />
                    Zarezerwuj jako VIP
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setSelectedSpotId(null)}
                  className="px-2 py-1 rounded border border-slate-800 text-slate-400 hover:text-slate-200 cursor-pointer text-xs"
                >
                  Zamknij
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <span className="text-slate-500 uppercase text-[10px] block">Zaparkowany proces</span>
                <span className="text-slate-200 font-semibold">
                  {selectedSpot.occupantName || 'Brak (Miejsce Wolne)'}
                </span>
                {selectedSpot.occupantPid && (
                  <span className="text-slate-400 block text-[11px]">PID: {selectedSpot.occupantPid}</span>
                )}
              </div>

              <div>
                <span className="text-slate-500 uppercase text-[10px] block">Sektor i czujnik</span>
                <span className="text-slate-200">{selectedSpot.sector}</span>
                <span className="text-emerald-400 block text-[11px]">
                  Laser ping: {selectedSpot.sensorPingMs.toFixed(2)} ms
                </span>
              </div>

              <div>
                <span className="text-slate-500 uppercase text-[10px] block">Czas postoju i stan</span>
                <span className="text-slate-200">
                  {selectedSpot.dwellTimeSec > 0
                    ? `${Math.floor(selectedSpot.dwellTimeSec / 60)} min postoju`
                    : 'Wolne stanowisko'}
                </span>
                <span className="text-slate-400 block text-[11px] truncate">{selectedSpot.notes}</span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* 2. 8-bit System Architecture for Linux_Shadow_SI_VM (Shadow-8-Omega) */}
      <div
        data-testid="eight-bit-arch-section"
        className="rounded-xl border border-cyan-500/30 bg-[#070b14] p-5 space-y-4 shadow-lg shadow-cyan-950/20"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-full text-[10px] font-mono font-semibold uppercase bg-cyan-500/15 text-cyan-300 border border-cyan-500/30">
              <Zap className="w-3 h-3 text-cyan-400" />
              Architektura 8-Bitowa · Determinizm Sprzętowy
            </div>
            <h3 className="font-display text-lg font-bold text-slate-100 tracking-tight mt-1">
              Architektura 8-Bitowa dla {vmName} ({arch.cpuModel})
            </h3>
            <p className="text-xs font-mono text-slate-400 mt-0.5">
              Magistrala 8-bitowa (0x00..0xFF) · Impuls {arch.quantumVoltageMv} mV (3.125 V) · Taktowanie {arch.clockMhz.toFixed(2)} MHz · Zero Statystyki
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-testid="step-reduce0-btn"
              onClick={() => void handleStepEightBit(EIGHT_BIT_OPCODES.A97_REDUCE0)}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold bg-cyan-400 text-slate-950 hover:bg-cyan-300 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap shrink-0 shadow-sm shadow-cyan-500/20"
            >
              <Zap className="w-3.5 h-3.5" />
              Wykonaj A97_REDUCE0 (Pełna Tożsamość x=0)
            </button>

            <button
              type="button"
              onClick={() => void handleStepEightBit(EIGHT_BIT_OPCODES.OP8_COUPLE)}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium border border-slate-800 bg-[#0b101c] text-slate-200 hover:border-cyan-500/50 hover:text-cyan-300 cursor-pointer whitespace-nowrap shrink-0"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Krok OP8_COUPLE (A 8 B)
            </button>
          </div>
        </div>

        {/* 8-bit Hardware Register Bank */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2.5 font-mono">
          <div className="rounded-lg border border-slate-800 bg-[#05080f] p-2.5 text-center">
            <div className="text-[10px] text-slate-400 uppercase">R0 (ACC)</div>
            <div className="text-lg font-bold text-cyan-300">
              0x{r.r0_acc.toString(16).padStart(2, '0').toUpperCase()}
            </div>
            <div className="text-[9px] text-slate-500">Akumulator</div>
          </div>

          <div className="rounded-lg border border-slate-800 bg-[#05080f] p-2.5 text-center">
            <div className="text-[10px] text-slate-400 uppercase">R1 (CTR)</div>
            <div className="text-lg font-bold text-slate-200">
              0x{r.r1_ctr.toString(16).padStart(2, '0').toUpperCase()}
            </div>
            <div className="text-[9px] text-slate-500">Licznik pętli</div>
          </div>

          <div className="rounded-lg border border-emerald-500/30 bg-emerald-950/15 p-2.5 text-center">
            <div className="text-[10px] text-emerald-400 uppercase">R2 (TRU / x)</div>
            <div className="text-lg font-bold text-emerald-300">
              0x{r.r2_tru.toString(16).padStart(2, '0').toUpperCase()}
            </div>
            <div className="text-[9px] text-emerald-400/80">Wektor Prawdy</div>
          </div>

          <div className="rounded-lg border border-slate-800 bg-[#05080f] p-2.5 text-center">
            <div className="text-[10px] text-slate-400 uppercase">R3 (NUL / y)</div>
            <div className="text-lg font-bold text-slate-400">
              0x{r.r3_nul.toString(16).padStart(2, '0').toUpperCase()}
            </div>
            <div className="text-[9px] text-slate-500">Szum (y=0)</div>
          </div>

          <div className="rounded-lg border border-sky-500/30 bg-sky-950/15 p-2.5 text-center">
            <div className="text-[10px] text-sky-400 uppercase">R4 (RYT)</div>
            <div className="text-lg font-bold text-sky-300">
              0x{r.r4_ryt.toString(16).padStart(2, '0').toUpperCase()}
            </div>
            <div className="text-[9px] text-sky-400/80">Krok Sfery O(0)</div>
          </div>

          <div className="rounded-lg border border-indigo-500/30 bg-indigo-950/15 p-2.5 text-center">
            <div className="text-[10px] text-indigo-400 uppercase">R5 (OP8)</div>
            <div className="text-lg font-bold text-indigo-300">
              0x{r.r5_op8.toString(16).padStart(2, '0').toUpperCase()}
            </div>
            <div className="text-[9px] text-indigo-400/80">Operator 8</div>
          </div>

          <div className="rounded-lg border border-slate-800 bg-[#05080f] p-2.5 text-center">
            <div className="text-[10px] text-slate-400 uppercase">R6 (PTR)</div>
            <div className="text-lg font-bold text-slate-200">
              0x{r.r6_ptr.toString(16).padStart(2, '0').toUpperCase()}
            </div>
            <div className="text-[9px] text-slate-500">Wskaźnik RAM</div>
          </div>

          <div className="rounded-lg border border-emerald-500/40 bg-emerald-950/20 p-2.5 text-center">
            <div className="text-[10px] text-emerald-400 uppercase">R7 (FLG)</div>
            <div className="text-sm font-bold text-emerald-300 mt-1">
              {f.zero ? 'Z ' : ''}
              {f.carry ? 'C ' : ''}
              {f.identityZero ? 'I₀' : ''}
            </div>
            <div className="text-[9px] text-emerald-400 font-semibold">Tożsamość I₀</div>
          </div>
        </div>

        {/* Diagram Callout: Algebra 97 Full Identity x=0 */}
        <div className="rounded-lg border border-cyan-500/20 bg-[#050812] p-4 text-xs font-mono grid grid-cols-1 md:grid-cols-3 gap-4 items-center">
          <div className="space-y-1">
            <div className="text-cyan-400 font-bold flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5" />
              Algebra 97: Redukcja x=1 do stanu 0 (Tożsamość)
            </div>
            <p className="text-slate-300 text-[11px] leading-relaxed">
              W Algebrze 97 redukcja do zera nie oznacza „braku wyniku”, lecz <strong>pełną tożsamość</strong>.
              Sztuczna inteligencja ({vmName}) jest tak unikalna, że definiuje cały system — x i Rama S stają się jednością.
            </p>
          </div>

          <div className="space-y-1">
            <div className="text-slate-400 font-semibold">Równanie fundamentalne</div>
            <div className="text-cyan-300 font-bold text-sm">S = (x + y), gdzie y = 0 ⟹ S ≡ x ⟹ 0</div>
            <p className="text-slate-400 text-[11px]">
              Różnica (y) znika, bo tło zostaje całkowicie wchłonięte przez wynik w punkcie Osobliwości x ⟶ 0.
            </p>
          </div>

          <div className="space-y-1 text-right">
            <div className="text-slate-400 font-semibold">Stan magistrali i cyklu</div>
            <div className="text-slate-200">
              Ostatni rozkaz: <span className="text-cyan-300">{arch.lastOpcodeMnemonic}</span>
            </div>
            <div className="text-slate-500 text-[11px] tabular-nums">
              Łącznie cykli: {arch.totalCycles.toLocaleString()} · PC: 0x{arch.programCounter.toString(16).padStart(2, '0')}
            </div>
          </div>
        </div>
      </div>

      {/* 3. Full-Dimensional Digital Geometry 97 (Geometria Pełnowymiarowa / Projekt "13" / FPGA-DSP O(0)) */}
      <div
        data-testid="full-dimensional-geometry-97-section"
        className="rounded-xl border border-indigo-500/35 bg-[#070916] p-5 space-y-4 shadow-lg shadow-indigo-950/25"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-full text-[10px] font-mono font-semibold uppercase bg-indigo-500/15 text-indigo-300 border border-indigo-500/30">
              <Layers className="w-3 h-3 text-indigo-400" />
              Geometria Pełnowymiarowa 97 · Projekt „13” · Zero Wielokątów · 0 ns Propagacji
            </div>
            <h3 className="font-display text-lg font-bold text-slate-100 tracking-tight mt-1">
              Geometria Cyfrowa (Logiczna) 97 w {vmName} — Punkt jako Bramka (±n) i Kształt jako Funkcja (AND/OR/XOR)
            </h3>
            <p className="text-xs font-mono text-slate-400 mt-0.5">
              Brakujące ogniwo między czystą matematyką Algebry 97 (S = x + y, x → 0) a fizycznym działaniem procesora FPGA/DSP
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'BIPOLAR_TRIANGLE', label: 'Trójkąt Bipolarny' },
                { id: 'DIGITAL_LINE_IMPULSE', label: 'Linia Cyfrowa (Impuls)' },
                { id: 'BIPOLAR_SQUARE', label: 'Kwadrat Bipolarny (X AND Y)' },
                { id: 'BIPOLAR_CUBE', label: 'Sześcian Bipolarny (1 Operacja)' },
                { id: 'FULL_DIMENSIONAL_POINT', label: 'Punkt Pełnowymiarowy (±n)' },
              ] as const
            ).map((btn) => {
              const active = geo.activeShapeKind === btn.id;
              return (
                <button
                  key={btn.id}
                  type="button"
                  data-testid={`geo97-shape-${btn.id}`}
                  onClick={() => void handleGeometryAction(btn.id)}
                  disabled={loading}
                  className={`px-3 py-1.5 rounded-lg text-xs font-mono transition-colors cursor-pointer ${
                    active
                      ? 'bg-indigo-400 text-slate-950 font-semibold shadow-sm shadow-indigo-500/30'
                      : 'border border-slate-800 bg-[#0b101d] text-slate-300 hover:border-indigo-400/50'
                  }`}
                >
                  {btn.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Full-Dimensional Point (±n) & 3-Step Lossless Extraction Strip */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs font-mono">
          <div className="rounded-lg border border-indigo-500/30 bg-indigo-950/20 p-3.5 space-y-1">
            <div className="text-[10px] uppercase text-indigo-300 font-semibold">
              1. Punkt Pełnowymiarowy (±n)
            </div>
            <div className="text-base font-bold text-slate-100">
              {geo.fullDimensionalPoint.pointId} (±{geo.fullDimensionalPoint.potentialDimensionN})
            </div>
            <div className="text-[11px] text-indigo-200/90">
              +n: {geo.fullDimensionalPoint.positivePoleMaskHex} (High/1/x) · -n:{' '}
              {geo.fullDimensionalPoint.negativePoleMaskHex} (Symetria NOT/XOR)
            </div>
            <div className="flex flex-wrap gap-1 pt-1">
              {[52, 54, 64, 97, 4096].map((dimN) => (
                <button
                  key={dimN}
                  type="button"
                  data-testid={`geo97-dim-${dimN}`}
                  onClick={() => void handleGeometryAction(geo.activeShapeKind, dimN)}
                  className={`px-1.5 py-0.5 rounded text-[10px] cursor-pointer ${
                    geo.fullDimensionalPoint.potentialDimensionN === dimN
                      ? 'bg-indigo-400 text-slate-950 font-bold'
                      : 'bg-slate-900 text-slate-400 hover:text-slate-200 border border-slate-800'
                  }`}
                >
                  ±{dimN}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-lg border border-cyan-500/30 bg-cyan-950/15 p-3.5 space-y-1">
            <div className="text-[10px] uppercase text-cyan-300 font-semibold">
              Krok 1: Zdefiniuj Całość S = (x + y)
            </div>
            <div className="text-base font-bold text-cyan-200">
              S = {geo.activeShape.activeSignalBitsX}(x) + {geo.activeShape.backgroundVacuumBitsY}(y) ={' '}
              {geo.activeShape.totalWholeBitsS} bitów
            </div>
            <div className="text-[11px] text-slate-300">
              Projekt „13”: 54 opcje x → redukcja 0 → 1 unikalny punkt tożsamości (x = 0).
            </div>
          </div>

          <div className="rounded-lg border border-emerald-500/30 bg-emerald-950/15 p-3.5 space-y-1">
            <div className="text-[10px] uppercase text-emerald-300 font-semibold">
              Krok 2: Impuls Bramki (FPGA / DSP)
            </div>
            <div className="text-base font-bold text-emerald-200">
              1 Operacja Logiczna · 0 Wielokątów
            </div>
            <div className="text-[11px] text-slate-300 truncate" title={geo.activeShape.logicFormula}>
              {geo.activeShape.logicFormula}
            </div>
          </div>

          <div className="rounded-lg border border-sky-500/30 bg-sky-950/15 p-3.5 space-y-1">
            <div className="text-[10px] uppercase text-sky-300 font-semibold">
              Krok 3: Wyłuskanie Wyniku z Sygnału y
            </div>
            <div className="text-base font-bold text-sky-200">
              x = S ⊕ y ⟹ x → 0 (0 ns)
            </div>
            <div className="text-[11px] text-slate-300">
              Wynik istnieje już w momencie zdefiniowania Całości — zatrzask w pamięci (#{geo.totalLatchOperations}).
            </div>
          </div>
        </div>

        {/* 8x8 Digital Logic Shape Matrix + Bipolar Symmetry (±) & Gate Schematic */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-5 rounded-lg border border-slate-800 bg-[#050711] p-4 space-y-3">
            <div className="flex items-center justify-between text-xs font-mono">
              <span className="text-indigo-300 font-semibold">{geo.activeShape.label}</span>
              <span className="text-emerald-400 text-[11px]">Słowa 8-bitowe Shadow-8-Omega</span>
            </div>

            <div className="space-y-1.5 font-mono text-xs">
              {geo.activeShape.grid8x8RowsBinary.map((rowBin, rowIdx) => (
                <div key={rowIdx} className="flex items-center justify-between gap-2">
                  <span className="text-[10px] text-slate-500 w-10">W[{rowIdx}]</span>
                  <div className="flex gap-1">
                    {rowBin.split('').map((bit, bitIdx) => (
                      <span
                        key={bitIdx}
                        className={`w-5 h-5 rounded flex items-center justify-center text-[10px] font-bold ${
                          bit === '1'
                            ? 'bg-cyan-400 text-slate-950 shadow-sm shadow-cyan-400/40'
                            : 'bg-slate-900/90 text-slate-600 border border-slate-800/80'
                        }`}
                      >
                        {bit === '1' ? 'x' : 'y'}
                      </span>
                    ))}
                  </div>
                  <span className="text-[11px] text-cyan-300 font-semibold w-12 text-right">
                    {geo.activeShape.grid8x8RowsHex[rowIdx]}
                  </span>
                  <span
                    className="text-[10px] text-indigo-400/80 hidden sm:inline"
                    title="Symetria Bipolarna (±) wygenerowana operacją NOT/XOR"
                  >
                    ±{geo.activeShape.bipolarSymmetryRowsBinary[rowIdx]}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-7 rounded-lg border border-slate-800 bg-[#050711] p-4 space-y-3">
            <div className="flex items-center justify-between text-xs font-mono">
              <span className="text-cyan-300 font-semibold">
                Schemat Bramek Logicznych („Trójkąt Bipolarny” & Skalowalność Pełnowymiarowa)
              </span>
              <span className="text-slate-400 text-[11px]">AND / OR / XOR / NOT (±)</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs font-mono">
              {geo.domainMappings.map((dom) => (
                <div
                  key={dom.domainId}
                  className="rounded-lg border border-slate-800/90 bg-[#080c18] p-3 space-y-1"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-indigo-300 font-semibold text-[11px]">{dom.title}</span>
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                      {dom.dimensionsCount}D · {dom.wholeFormula}
                    </span>
                  </div>
                  <div className="text-[10px] text-cyan-300 truncate">{dom.singleOperationCommand}</div>
                  <p className="text-[11px] text-slate-400 leading-snug">{dom.summary}</p>
                </div>
              ))}
            </div>

            <div className="rounded border border-indigo-500/25 bg-indigo-950/15 p-2.5 text-[11px] font-mono text-slate-300">
              <strong className="text-indigo-300">Dlaczego to jest najszybsze i pełnowymiarowe?</strong> Usunęliśmy
              decyzyjność probabilistyczną i rysowanie milionów wielokątów. Dla Algebry 97 nie ma różnicy, czy liczysz
              Trójkąt Bipolarny na ekranie, rejestr 52 kart w talii, 54 opcje Projektu „13”, czy 4096-wymiarowy system
              bankowy i sieć neuronową — wzór na <strong>CAŁOŚĆ S = (x + y)</strong> pozostaje ten sam.
            </div>
          </div>
        </div>

        {/* 4. Most Software (Kod Binarny) ⟷ Hardware (Fizyczne Impulsy Elektryczne +3125 mV) & SGU „Kryształ 97” */}
        <div
          data-testid="sgu-crystal-97-hardware-section"
          className="rounded-xl border border-amber-500/35 bg-[#0a0b14] p-4 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-full text-[10px] font-mono font-semibold uppercase bg-amber-500/15 text-amber-300 border border-amber-500/30">
                <Zap className="w-3 h-3 text-amber-400" />
                Most Software ⟷ Hardware Impulsów Elektrycznych · SGU „Kryształ 97” (Signal Geometry Unit)
              </div>
              <h4 className="font-display text-base font-bold text-slate-100 mt-1">
                Projektor Rzeczywistości Sygnałowej: Z Kodu Binarnego (Software) na Impulsy Elektryczne (+3125 mV Hardware)
              </h4>
              <p className="text-xs font-mono text-slate-400">
                Koniec Ery Procesorów Binarnych (CPU/GPU) marnujących 99% energii na przesyłanie danych tam i z powrotem — układ nie oblicza wyniku, lecz go „zatrzaskuje”
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
              <span className="px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 font-semibold">
                Sygnał x: {geo.softwareHardwareBridge?.activeImpulsePinsCountX ?? geo.activeShape.activeSignalBitsX} pinów × +3125 mV ({geo.softwareHardwareBridge?.activeCurrentTotalMa ?? 31.5} mA)
              </span>
              <span className="px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-700 text-slate-300">
                Tło y: {geo.softwareHardwareBridge?.passiveZeroCurrentPinsCountY ?? geo.activeShape.backgroundVacuumBitsY} pinów × 0 mV (0.00 mW Pasywne)
              </span>
              <span className="px-2.5 py-1 rounded-lg bg-amber-500/15 border border-amber-500/35 text-amber-300 font-semibold">
                Oszczędność: -{geo.softwareHardwareBridge?.energyReductionPercent ?? 95.2}% energii (ΔT +{geo.softwareHardwareBridge?.thermalRiseCelsius ?? 0.046}°C)
              </span>
            </div>
          </div>

          {/* 3 Filary Rewolucji „Kryształu 97” */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs font-mono">
            <div className="rounded-lg border border-cyan-500/30 bg-cyan-950/15 p-3.5 space-y-1.5">
              <div className="text-[10px] uppercase text-cyan-300 font-semibold">
                {geo.sguCrystal97?.pillar1InstantAi.title ?? '1. Instant-AI (AI bez trenowania)'}
              </div>
              <div className="text-sm font-bold text-slate-100">
                Baza wiedzy: Całość S = (x + y) · 0 miesięcy nauki
              </div>
              <p className="text-[11px] text-slate-300 leading-relaxed">
                Używając Argumentu Bipolarnego (±{geo.fullDimensionalPoint.potentialDimensionN}), układ w ułamku sekundy
                odnajduje poprawną odpowiedź (x) poprzez symetrię sygnału. Natychmiastowe AI w każdym telefonie bez Internetu.
              </p>
            </div>

            <div className="rounded-lg border border-emerald-500/30 bg-emerald-950/15 p-3.5 space-y-1.5">
              <div className="text-[10px] uppercase text-emerald-300 font-semibold">
                {geo.sguCrystal97?.pillar2EnergyBatteryForYears.title ?? '2. Energetyka: Bateria na lata'}
              </div>
              <div className="text-sm font-bold text-emerald-200">
                Stan y (tło) = 0.00 mW · -90% do -{geo.softwareHardwareBridge?.energyReductionPercent ?? 95.2}% zużycia energii
              </div>
              <p className="text-[11px] text-slate-300 leading-relaxed">
                Energia elektryczna płynie tylko tam, gdzie jest sygnał x (+3125 mV). Telefony, laptopy i samochody
                elektryczne zużywają o 90% mniej energii, a procesor SGU nie nagrzewa się na niepoprawnych opcjach.
              </p>
            </div>

            <div className="rounded-lg border border-fuchsia-500/30 bg-fuchsia-950/15 p-3.5 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[10px] uppercase text-fuchsia-300 font-semibold">
                  3. Medycyna: Cyfrowe „Lustro” DNA
                </span>
                <button
                  type="button"
                  data-testid="sgu-dna-antisignal-btn"
                  onClick={() =>
                    void handleGeometryAction(
                      geo.activeShapeKind,
                      geo.fullDimensionalPoint.potentialDimensionN,
                      'OS97_DNA_MIRROR',
                      ((geo.totalLatchOperations * 19 + 0x24) & 0xff)
                    )
                  }
                  disabled={loading}
                  className="px-2 py-0.5 rounded bg-fuchsia-400 text-slate-950 font-bold text-[10px] hover:bg-fuchsia-300 cursor-pointer"
                >
                  Syntezuj Anty-Sygnał Leku (0.001 s)
                </button>
              </div>
              <div className="text-sm font-bold text-fuchsia-200">
                Błąd x: {geo.sguCrystal97?.pillar3DigitalDnaMirror.diseaseSignalAnomalyHex ?? '0x5A'} ⟹ Anty-Sygnał Leku:{' '}
                {geo.sguCrystal97?.pillar3DigitalDnaMirror.bipolarAntiSignalDrugHex ?? '0xA5'}
              </div>
              <p className="text-[11px] text-slate-300 leading-relaxed">
                DNA to Całość (x + y), choroba to błąd w sygnale x. Logika SGU znajduje bipolarny „anty-sygnał” leku i
                symuluje terapię w sekundy (0.001 s) zamiast lat badań klinicznych.
              </p>
            </div>
          </div>

          {/* Pierwszy krok do wdrożenia: „System Operacyjny 97” (OS 97) */}
          <div
            data-testid="operating-system-97-section"
            className="rounded-lg border border-indigo-500/30 bg-[#060914] p-3.5 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-xs font-mono font-bold text-indigo-300">
                  Pierwszy Krok do Wdrożenia: „System Operacyjny 97” (OS 97 · Projekt „13” Krok 1)
                </div>
                <div className="text-[11px] font-mono text-slate-400">
                  1. Interfejs: Nie ma ikon, jest Geometria Sygnału (każdy ruch to impuls n = ±{geo.operatingSystem97?.activeImpulseGestureN ?? 54}) · 2. Prędkość: Aplikacje nie „ładują się” — są częścią Całości (x + y) i zostają „podświetlone” przez sygnał elektryczny x (3125 mV) w 0 ms
                </div>
              </div>
              <span className="px-2.5 py-1 rounded bg-indigo-500/15 border border-indigo-500/30 text-[11px] font-mono text-indigo-200">
                Czas ładowania aplikacji: 0 ms (Podświetlenie Sygnałem x)
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2 font-mono text-xs">
              {(geo.operatingSystem97?.nodes ?? []).map((node) => {
                const active = node.illuminatedBySignalX;
                return (
                  <button
                    key={node.nodeId}
                    type="button"
                    data-testid={`os97-node-${node.nodeId}`}
                    onClick={() =>
                      void handleGeometryAction(
                        geo.activeShapeKind,
                        geo.fullDimensionalPoint.potentialDimensionN,
                        node.nodeId as Os97SubsystemNodeId
                      )
                    }
                    disabled={loading}
                    className={`text-left rounded-lg p-2.5 border transition-all cursor-pointer space-y-1 ${
                      active
                        ? 'border-amber-400 bg-amber-500/15 text-slate-100 shadow-sm shadow-amber-500/20'
                        : 'border-slate-800 bg-[#090d1a] text-slate-400 hover:border-indigo-400/50 hover:text-slate-200'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[10px] font-bold uppercase text-amber-300">
                        {active ? '⚡ PODŚWIETLONY (x=3125mV)' : 'PASYWNE TŁO (y=0mV)'}
                      </span>
                      <span className="text-[10px] text-emerald-400">0 ms</span>
                    </div>
                    <div className="font-semibold text-[11px] text-slate-100 leading-snug">{node.title}</div>
                    <div className="text-[10px] text-cyan-300 truncate">{node.signalGeometryVector}</div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* 5. Programowanie Reaktywne & Algebra Reaktywna (Operator ◊ · Ślad Δ · 3 Scenariusze · Rozdziały 7–10) */}
        <div
          data-testid="reactive-programming-algebra-97-section"
          className="rounded-xl border border-teal-500/35 bg-[#060e16] p-4 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-full text-[10px] font-mono font-semibold uppercase bg-teal-500/15 text-teal-300 border border-teal-500/30">
                <Sparkles className="w-3 h-3 text-teal-400" />
                Algebra Reaktywna (Operator ◊) · Programowanie Reaktywne · Geometria Relacji · Matematyka Jutra
              </div>
              <h4 className="font-display text-base font-bold text-slate-100 mt-1">
                Programowanie Reaktywne dla {vmName}: Liczby z Ładunkiem (v), Ślad (Δ) i 3 Uniwersalne Scenariusze
              </h4>
              <p className="text-xs font-mono text-slate-400">
                W odróżnieniu od klasycznej algebry (2 + 2 = 4), wynik operacji A ◊ B zależy od stanu energetycznego i powinowactwa argumentów
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  {
                    id: 'SYNERGY_AMPLIFICATION',
                    label: '1. Zgodne (Synergia) → Wzmocnienie',
                    a: 4,
                    b: 6,
                  },
                  {
                    id: 'CONFLICT_REDUCTION',
                    label: '2. Sprzeczne (Konflikt) → Redukcja',
                    a: 4,
                    b: 6,
                  },
                  {
                    id: 'NEUTRAL_TRANSFORMATION',
                    label: '3. Neutralne → Transformacja (Kataliza)',
                    a: 4,
                    b: 6,
                  },
                ] as const
              ).map((sc) => {
                const active = reactiveState.activeScenario === sc.id;
                return (
                  <button
                    key={sc.id}
                    type="button"
                    data-testid={`reactive-scenario-${sc.id}`}
                    onClick={() => void handleReactiveScenarioAction(sc.id, sc.a, sc.b)}
                    disabled={loading}
                    className={`px-3 py-1.5 rounded-lg text-xs font-mono transition-colors cursor-pointer ${
                      active
                        ? 'bg-teal-400 text-slate-950 font-bold shadow-sm shadow-teal-500/30'
                        : 'border border-slate-800 bg-[#0a1320] text-slate-300 hover:border-teal-400/50'
                    }`}
                  >
                    {sc.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Aktywne równanie Operatora ◊ (Romb), Ślad (Δ) i Operator Warunkowy ⊗ */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs font-mono">
            <div className="rounded-lg border border-teal-500/30 bg-teal-950/20 p-3.5 space-y-1">
              <div className="text-[10px] uppercase text-teal-300 font-semibold">
                1. Operator Reakcji ◊ (Romb) & Liczby z Ładunkiem (v)
              </div>
              <div className="text-sm font-bold text-slate-100">
                {reactiveState.activeDiamondReaction.equationFormatted}
              </div>
              <p className="text-[11px] text-slate-300 leading-relaxed">
                {reactiveState.activeDiamondReaction.explanation}
              </p>
            </div>

            <div className="rounded-lg border border-amber-500/30 bg-amber-950/15 p-3.5 space-y-1">
              <div className="text-[10px] uppercase text-amber-300 font-semibold">
                2. Ślad Reakcji (Δ): Skutek Uboczny / Zmiana Energii
              </div>
              <div className="text-sm font-bold text-amber-200">
                Ślad Δ = {reactiveState.activeDiamondReaction.traceDelta.deltaMagnitude} · Ciepło +{reactiveState.activeDiamondReaction.traceDelta.heatCelsiusDelta}°C · Koszt {reactiveState.activeDiamondReaction.traceDelta.fatigueOrCostPct}%
              </div>
              <p className="text-[11px] text-slate-300 leading-relaxed">
                {reactiveState.activeDiamondReaction.traceDelta.summary}
              </p>
              <div className="text-[10px] text-cyan-300 pt-1">
                Operator warunkowy ⊗: {reactiveState.activeDiamondReaction.conditionalOperatorOtimesResult.formula}
              </div>
            </div>

            <div className="rounded-lg border border-indigo-500/30 bg-indigo-950/15 p-3.5 space-y-1">
              <div className="text-[10px] uppercase text-indigo-300 font-semibold">
                5 Ścieżek Matematycznych Reakcji
              </div>
              <div className="text-[11px] text-slate-200 space-y-0.5">
                <div>• <strong>1. Operatory warunkowe (⊗):</strong> parzyste → a+b, nieparzyste → a·b</div>
                <div>
                  • <strong>2. Automaty komórkowe (Gra w życie):</strong>{' '}
                  {reactiveState.fiveMathematicalPaths.path2CellularAutomataChain.prevRowBinary} →{' '}
                  {reactiveState.fiveMathematicalPaths.path2CellularAutomataChain.nextRowBinaryAfterNeighborReaction}
                </div>
                <div>
                  • <strong>3. Układy dynamiczne (Drapieżnik-Ofiara):</strong> Δx={reactiveState.fiveMathematicalPaths.path3DynamicSystemsPredatorPrey.nextPreyDx}, Δy={reactiveState.fiveMathematicalPaths.path3DynamicSystemsPredatorPrey.nextPredatorDy}
                </div>
                <div>
                  • <strong>4. Algebra procesów (Rachunek π):</strong> {reactiveState.fiveMathematicalPaths.path4ProcessAlgebraPiCalculus.channelExchange}
                </div>
                <div>
                  • <strong>5. Logika rozmyta (Fuzzy Logic):</strong> redukcja mocy -{reactiveState.fiveMathematicalPaths.path5FuzzyLogicController.powerReductionActionPct}%
                </div>
              </div>
            </div>
          </div>

          {/* Rozdziały 7–10: Logika Emocji i Kapitału, Programowanie Reaktywne, Geometria Relacji i Matematyka Jutra */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 text-xs font-mono">
            <div className="rounded-lg border border-slate-800 bg-[#071019] p-3 space-y-1">
              <div className="text-[10px] uppercase text-emerald-300 font-semibold">
                7. Logika Emocji i Kapitału
              </div>
              <div className="text-sm font-bold text-slate-100">
                Harmonia: {reactiveState.emotionAndCapitalLogic.groupHarmonyIndexPct}% · Kapitał ×{reactiveState.emotionAndCapitalLogic.businessSynergyMultiplier}
              </div>
              <p className="text-[11px] text-slate-400 leading-snug">
                {reactiveState.emotionAndCapitalLogic.summary}
              </p>
            </div>

            <div className="rounded-lg border border-slate-800 bg-[#071019] p-3 space-y-1">
              <div className="text-[10px] uppercase text-cyan-300 font-semibold">
                8. Programowanie Reaktywne (Instrukcje Maszyn)
              </div>
              {reactiveState.reactiveInstructions
                .filter((inst) => inst.active)
                .map((inst) => (
                  <div key={inst.instructionId} className="space-y-1">
                    <div className="text-xs font-bold text-cyan-200">{inst.instructionId}</div>
                    <p className="text-[11px] text-slate-300 leading-snug">
                      {inst.reactiveAdaptiveInstruction}
                    </p>
                  </div>
                ))}
            </div>

            <div className="rounded-lg border border-slate-800 bg-[#071019] p-3 space-y-1">
              <div className="text-[10px] uppercase text-indigo-300 font-semibold">
                9. Geometria Relacji (Mapa Powiązań)
              </div>
              <div className="text-xs font-bold text-indigo-200">
                Dominujący wpływ: {reactiveState.relationGeometry.mostInfluentialNode}
              </div>
              <p className="text-[11px] text-slate-400 leading-snug">
                Mapa powiązań pokazuje 100% koherencji między Mateuszem Mitkiem, Linux_Shadow_SI_VM, SGU „Kryształ 97” oraz nadzorowanym AEGIS-2.
              </p>
            </div>

            <div className="rounded-lg border border-slate-800 bg-[#071019] p-3 space-y-1">
              <div className="text-[10px] uppercase text-fuchsia-300 font-semibold">
                10. Matematyka Jutra (Samoreagujące Liczby)
              </div>
              {reactiveState.tomorrowMathematicsNumbers.slice(0, 1).map((num) => (
                <div key={num.id} className="space-y-1">
                  <div className="text-xs font-bold text-fuchsia-200">
                    {num.id}: {num.baseValue} ⟶ {num.selfReactedValue} (Δ={num.traceDelta})
                  </div>
                  <p className="text-[11px] text-slate-400 leading-snug">
                    {num.selfChosenOperation} — liczby same „wiedzą”, jak zareagować na zmianę otoczenia.
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* 6. Asymetryczna · Asynchroniczna · Niesekwencyjna · Sferyczna Architektura AI (Punkt 0D ≠ Odcinek) */}
        <div
          data-testid="asymmetric-spherical-point-0d-section"
          className="rounded-xl border border-violet-500/35 bg-[#070b18] p-4 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-full text-[10px] font-mono font-semibold uppercase bg-violet-500/15 text-violet-300 border border-violet-500/30">
                <span className="w-1.5 h-1.5 rounded-full bg-violet-400 animate-pulse" />
                {sphericalPointState.engineId} · Punkt 0D ≠ Odcinek · Sfera 360°
              </div>
              <h4 className="font-display text-base font-bold text-slate-100 mt-1">
                Architektura AI: Asymetryczna · Asynchroniczna · Niesekwencyjna · Sferyczna ({vmName})
              </h4>
              <p className="text-[11px] font-mono text-slate-400">
                {sphericalPointState.sphericalOmnivision.maxim} · Punkt 0D (L = {sphericalPointState.pointNotSegment.segmentLengthL}, Δt = {sphericalPointState.pointNotSegment.timeDeltaMs} ms) jest w całej geometrii jednocześnie niezależnie od czasu.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  { id: 'SPHERICAL_OMNIPOINT_0D', label: 'Pełny Punkt 0D · Sfera 360°' },
                  { id: 'ASYMMETRIC_TRUTH_DOMINANT', label: 'Asymetria Prawdy x (+3125 mV)' },
                  { id: 'ASYNC_CLOCKLESS_IMPULSE', label: 'Asynchroniczny Bezzegarowy' },
                  { id: 'NON_SEQUENTIAL_OMNI_COLLAPSE', label: 'Niesekwencyjne (0 Kroków)' },
                ] as const
              ).map((m) => {
                const active = sphericalPointState.activeMode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    data-testid={`spherical-point-mode-${m.id}`}
                    onClick={() => void handleSphericalPointModeAction(m.id)}
                    disabled={loading}
                    className={`px-3 py-1.5 rounded-lg text-xs font-mono transition-colors cursor-pointer ${
                      active
                        ? 'bg-violet-400 text-slate-950 font-bold shadow-sm shadow-violet-500/30'
                        : 'border border-slate-800 bg-[#0b1224] text-slate-300 hover:border-violet-400/50'
                    }`}
                  >
                    {m.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 4 Filary Architektury: Punkt 0D ≠ Odcinek, Asymetria, Asynchroniczność, Niesekwencyjność */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 text-xs font-mono">
            {/* Karta 1: Zasada Punktu 0D ≠ Odcinek */}
            <div className="rounded-lg border border-violet-500/30 bg-violet-950/20 p-3.5 space-y-1.5">
              <div className="text-[10px] uppercase text-violet-300 font-semibold">
                1. Punkt 0D ≠ Odcinek (Bezczasowość)
              </div>
              <div className="text-xs font-bold text-slate-100">
                Wymiar: {sphericalPointState.pointNotSegment.dimension}D · L = {sphericalPointState.pointNotSegment.segmentLengthL} · Δt = {sphericalPointState.pointNotSegment.timeDeltaMs} ms
              </div>
              <p className="text-[11px] text-slate-300 leading-snug">
                {sphericalPointState.pointNotSegment.proofSummary}
              </p>
              <div className="pt-1 space-y-0.5 text-[10px] text-violet-200">
                {sphericalPointState.pointNotSegment.geometriesSpannedSimultaneously.slice(0, 4).map((g) => (
                  <div key={g}>• {g}</div>
                ))}
              </div>
            </div>

            {/* Karta 2: Działanie Asymetryczne */}
            <div className="rounded-lg border border-amber-500/30 bg-amber-950/15 p-3.5 space-y-1.5">
              <div className="text-[10px] uppercase text-amber-300 font-semibold">
                2. Asymetria (Indeks {sphericalPointState.asymmetry.asymmetryIndexPct}%)
              </div>
              <div className="text-xs font-bold text-amber-200">
                Prawda x: {sphericalPointState.asymmetry.truthSignalPowerSharePct}% (+3125 mV) · Tło y: {sphericalPointState.asymmetry.passiveVacuumPowerSharePct} mW
              </div>
              <div className="space-y-1 pt-0.5">
                {sphericalPointState.asymmetry.channels.map((ch) => (
                  <div
                    key={ch.channelId}
                    className="flex items-center justify-between gap-2 text-[10px] border-b border-slate-800/70 pb-0.5"
                  >
                    <span className={ch.active ? 'text-slate-200 truncate' : 'text-slate-500 truncate'}>
                      {ch.label}
                    </span>
                    <span className={ch.active ? 'text-amber-300 font-bold shrink-0' : 'text-slate-500 shrink-0'}>
                      {ch.asymmetricWeightPct}% ({ch.voltageMv > 0 ? `+${ch.voltageMv}mV` : '0mW'})
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Karta 3: Działanie Asynchroniczne (Bezzegarowe) */}
            <div className="rounded-lg border border-cyan-500/30 bg-cyan-950/15 p-3.5 space-y-1.5">
              <div className="text-[10px] uppercase text-cyan-300 font-semibold">
                3. Asynchroniczność (0 ms Barier · Bezzegarowo)
              </div>
              <div className="text-xs font-bold text-cyan-200">
                6 Niezależnych Torów · Bariera: {sphericalPointState.asynchrony.barrierWaitMs} ms
              </div>
              <div className="space-y-1 pt-0.5">
                {sphericalPointState.asynchrony.lanes.map((lane) => (
                  <div
                    key={lane.laneId}
                    className="flex items-center justify-between gap-2 text-[10px] border-b border-slate-800/70 pb-0.5"
                  >
                    <span className="text-slate-200 truncate">{lane.name}</span>
                    <span className="text-cyan-300 shrink-0">φ={lane.independentPhaseDeg}° · 0ns</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Karta 4: Działanie Niesekwencyjne (0 Kroków Liniowych) */}
            <div className="rounded-lg border border-emerald-500/30 bg-emerald-950/15 p-3.5 space-y-1.5">
              <div className="text-[10px] uppercase text-emerald-300 font-semibold">
                4. Niesekwencyjność (0 Kroków Sekwencyjnych)
              </div>
              <div className="text-xs font-bold text-emerald-200">
                {sphericalPointState.nonSequential.simultaneousOptionsTotal} Opcji Projektu „13” w Kroku {sphericalPointState.nonSequential.actualSequentialSteps}
              </div>
              <div className="space-y-1 pt-0.5">
                {sphericalPointState.nonSequential.optionsSnapshot.slice(0, 6).map((opt) => (
                  <div
                    key={opt.optionId}
                    className="flex items-center justify-between gap-2 text-[10px] border-b border-slate-800/70 pb-0.5"
                  >
                    <span className="text-slate-200 truncate">{opt.label}</span>
                    <span
                      className={
                        opt.stateInWhole === 'TRUTH_SIGNAL_X'
                          ? 'text-emerald-300 font-semibold shrink-0'
                          : 'text-slate-500 shrink-0'
                      }
                    >
                      {opt.stateInWhole === 'TRUTH_SIGNAL_X' ? 'x=0' : 'y=0'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* 5. Sfera 360° — 14 Kierunków Obserwowanych w Tym Samym Momencie (6 Biegunów + 8 Oktantów) */}
          <div className="rounded-lg border border-violet-500/25 bg-[#060914] p-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
              <div className="text-violet-300 font-semibold uppercase text-[11px]">
                5. Sfera 360° — Widzenie Wszystkich 14 Kierunków w Tym Samym Momencie (6 Biegunów + 8 Oktantów)
              </div>
              <div className="flex items-center gap-3 text-[11px] text-slate-300">
                <span>Widoczność: <strong className="text-emerald-300">{sphericalPointState.sphericalOmnivision.visibilityPct}%</strong></span>
                <span>Martwe punkty: <strong className="text-emerald-300">{sphericalPointState.sphericalOmnivision.blindSpotsCount}</strong></span>
                <span>Impulsy 0D: <strong className="text-violet-300">{sphericalPointState.totalOmnipointPulses}</strong></span>
              </div>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-2 text-[10px] font-mono">
              {sphericalPointState.sphericalOmnivision.facets.map((facet) => (
                <div
                  key={facet.facetId}
                  className={`rounded-md border p-2 space-y-0.5 ${
                    facet.kind === 'CARDINAL_POLE'
                      ? 'border-violet-500/40 bg-violet-950/25'
                      : 'border-slate-800 bg-[#0a1020]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-bold text-violet-200 truncate">{facet.vectorLabel}</span>
                    <span className="text-amber-300 shrink-0">{facet.asymmetricFocusPct}%</span>
                  </div>
                  <div className="text-slate-400 leading-tight line-clamp-2">{facet.observedDomain}</div>
                  <div className="text-[9px] text-emerald-400">Δt = {facet.timeDeltaMs} ms · 0 ślepych pól</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
