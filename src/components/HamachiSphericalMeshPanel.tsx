import React, { useEffect, useMemo, useState } from 'react';
import { Activity, Eye, Layers, Network, Radio, RotateCcw, ShieldAlert, Zap } from 'lucide-react';
import type {
  HamachiGenerationId,
  HamachiSphericalMeshNode,
  HamachiSphericalMeshState,
  HamachiVersionFilter,
  SphericalFacetDirection,
} from '../types/transmission';

interface HamachiSphericalMeshPanelProps {
  meshState: HamachiSphericalMeshState;
  busy?: boolean;
  onAction: (payload: {
    action: 'pulse' | 'inject_signal' | 'set_version_filter' | 'toggle_isolate' | 'restore_all';
    versionFilter?: HamachiVersionFilter;
    nodeId?: string;
    binaryFrame?: string;
    message?: string;
  }) => Promise<{ ok: boolean; error?: string }>;
}

const FILTER_OPTIONS: Array<{ id: HamachiVersionFilter; label: string; short: string }> = [
  { id: 'all', label: 'Wszystkie (4 generacje)', short: 'Wszystkie' },
  { id: 'hamachi_v1_p2p', label: 'Hamachi v1.x P2P', short: 'v1.x P2P' },
  { id: 'hamachi_v2_managed', label: 'Hamachi² v2.x Mesh', short: 'v2.x Mesh' },
  { id: 'hamachi_gateway_hybrid', label: 'Gateway Hub', short: 'Gateway' },
  { id: 'hamachi_shadowmesh_0d', label: 'ShadowMesh 0D', short: 'Shadow 0D' },
];

const GENERATION_STROKE: Record<HamachiGenerationId, string> = {
  hamachi_v1_p2p: '#38bdf8', // sky-400
  hamachi_v2_managed: '#34d399', // emerald-400
  hamachi_gateway_hybrid: '#a78bfa', // violet-400
  hamachi_shadowmesh_0d: '#22d3ee', // cyan-400
};

const SPHERE_BEACONS: Array<{
  dir: SphericalFacetDirection;
  label: string;
  angleDeg: number;
  anchor: 'start' | 'middle' | 'end';
  dy: number;
}> = [
  { dir: 'ZENITH (+Y)', label: 'ZENITH +Y', angleDeg: -90, anchor: 'middle', dy: -10 },
  { dir: 'NORTH (+Z)', label: 'NORTH +Z', angleDeg: -22, anchor: 'start', dy: 3 },
  { dir: 'EAST (+X)', label: 'EAST +X', angleDeg: 22, anchor: 'start', dy: 4 },
  { dir: 'NADIR (-Y)', label: 'NADIR -Y', angleDeg: 90, anchor: 'middle', dy: 15 },
  { dir: 'SOUTH (-Z)', label: 'SOUTH -Z', angleDeg: 158, anchor: 'end', dy: 4 },
  { dir: 'WEST (-X)', label: 'WEST -X', angleDeg: 202, anchor: 'end', dy: 3 },
];

const BINARY_PRESETS = ['10110011', '11111111', '10101010', '01010101'] as const;

const NODE_SVG_LABEL: Record<string, string> = {
  'node-linux-vm': 'Linux_Shadow_SI_VM',
  'node-mitek1': 'Statek Mitek_1',
  'node-orbital-station': 'orbital_station',
  'node-lucy-fleet': 'Flota Lucy_01..10000',
  'node-earth-mod': 'EARTH-MOD-01',
  'node-aegis2-guard': 'AEGIS-2 · QVAULT-2.0',
};

const CX = 240;
const CY = 195;
const NODE_RING_R = 84;
const BEACON_RING_R = 148;

function polar(cx: number, cy: number, radius: number, deg: number): { x: number; y: number } {
  const rad = ((deg - 90) * Math.PI) / 180;
  return {
    x: Math.round((cx + Math.cos(rad) * radius) * 10) / 10,
    y: Math.round((cy + Math.sin(rad) * radius) * 10) / 10,
  };
}

function beaconCoord(angleDeg: number, radius = BEACON_RING_R): { x: number; y: number } {
  const rad = (angleDeg * Math.PI) / 180;
  return {
    x: Math.round((CX + Math.cos(rad) * radius) * 10) / 10,
    y: Math.round((CY + Math.sin(rad) * radius) * 10) / 10,
  };
}

export const HamachiSphericalMeshPanel: React.FC<HamachiSphericalMeshPanelProps> = ({
  meshState,
  busy = false,
  onAction,
}) => {
  const [selectedNodeId, setSelectedNodeId] = useState<string>(
    meshState.nodes[0]?.id ?? 'node-linux-vm'
  );
  const liveBinaryFrame = meshState.binaryElectricalIdentity?.digitalBinaryFrame ?? '10110011';
  const [draftBinary, setDraftBinary] = useState<string>(liveBinaryFrame);

  useEffect(() => {
    setDraftBinary(liveBinaryFrame);
  }, [liveBinaryFrame]);

  const selectedNode: HamachiSphericalMeshNode = useMemo(
    () =>
      meshState.nodes.find((n) => n.id === selectedNodeId) ??
      meshState.nodes[0],
    [meshState.nodes, selectedNodeId]
  );

  const nodeCoords = useMemo(() => {
    const map = new Map<string, { x: number; y: number }>();
    meshState.nodes.forEach((n) => {
      map.set(n.id, polar(CX, CY, NODE_RING_R, n.displayRingDeg));
    });
    return map;
  }, [meshState.nodes]);

  const isolatedCount = meshState.nodes.filter((n) => n.status === 'ISOLATED_SIMULATED').length;
  const bridge = meshState.binaryElectricalIdentity;
  const bits = bridge?.bits ?? [];

  const isNodeFilteredIn = (node: HamachiSphericalMeshNode): boolean => {
    if (meshState.activeVersionFilter === 'all' || meshState.activeVersionFilter === 'hamachi_shadowmesh_0d') {
      return true;
    }
    return node.hamachiVersion === meshState.activeVersionFilter;
  };

  // Build stepped square-wave SVG path for real-world electrical impulses (0V vs +5V)
  const squareWavePath = useMemo(() => {
    if (!bits.length) return '';
    const w = 320;
    const stepW = w / bits.length;
    const highY = 10;
    const lowY = 44;
    let d = '';
    bits.forEach((b, idx) => {
      const xStart = Math.round(idx * stepW * 10) / 10;
      const xEnd = Math.round((idx + 1) * stepW * 10) / 10;
      const y = b.bit === 1 ? highY : lowY;
      d += idx === 0 ? `M ${xStart} ${y} L ${xEnd} ${y}` : ` L ${xStart} ${y} L ${xEnd} ${y}`;
    });
    return d;
  }, [bits]);

  const handleToggleBit = (index: number) => {
    if (busy) return;
    const chars = liveBinaryFrame.split('');
    chars[index] = chars[index] === '1' ? '0' : '1';
    const nextFrame = chars.join('');
    setDraftBinary(nextFrame);
    void onAction({
      action: 'inject_signal',
      binaryFrame: nextFrame,
      message: `Przełączono bit #${index} → ramka ${nextFrame}`,
    });
  };

  const handleApplyDraftBinary = () => {
    const cleaned = draftBinary.replace(/[^01]/g, '').slice(0, 8).padStart(8, '0') || '10110011';
    setDraftBinary(cleaned);
    void onAction({
      action: 'inject_signal',
      binaryFrame: cleaned,
      message: `Synchronizacja tożsamości Binarny [${cleaned}] ≡ Impuls Elektryczny`,
    });
  };

  return (
    <section
      data-testid="hamachi-spherical-mesh-panel"
      aria-label="Sieć Neuronowa Mesh Hamachi · Algebra 97 Tożsamość Binarno-Elektryczna 0D"
      className="border border-slate-800 bg-[#07090e] p-4 space-y-4"
    >
      {/* Header + Primary Actions */}
      <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-3 border-b border-slate-800/80 pb-3">
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-cyan-300 font-semibold">
            <Network className="w-4 h-4 shrink-0 text-cyan-400" />
            <span className="truncate">
              Mesh Hamachi 0D · Algebra 97: Sygnał Binarny ≡ Impuls Elektryczny
            </span>
          </div>
          <p className="text-xs font-mono text-slate-300 leading-relaxed">
            {meshState.pointAxiom} · Algebra 97: x = 1 → 0 (Pełna Tożsamość S = (x + y), różnica tła y = 0 znika).
          </p>
          <div className="text-[11px] font-mono text-slate-400 tabular-nums flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span>Algorytm: {meshState.algorithmId}</span>
            <span>·</span>
            <span>S=(x+y) · x→{bridge?.collapsedStateX ?? 0} · y={bridge?.absorbedDiffY ?? 0}</span>
            <span>·</span>
            <span>Odcinek: L={meshState.collapsedSegmentLength}</span>
            <span>·</span>
            <span>Czas: Δt={meshState.timeDeltaMs} ms</span>
            <span>·</span>
            <span>Impuls #{meshState.pulseSeq}</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            data-testid="hamachi-mesh-pulse-btn"
            disabled={busy}
            onClick={() =>
              void onAction({
                action: 'pulse',
                message: 'Ręczny impuls tożsamości binarno-elektrycznej 0D',
              })
            }
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono font-semibold bg-cyan-400 text-slate-950 hover:bg-cyan-300 disabled:opacity-50 cursor-pointer transition-colors"
          >
            <Zap className="w-3.5 h-3.5" />
            Impuls Mesh O(0)
          </button>

          {isolatedCount > 0 && (
            <button
              type="button"
              data-testid="hamachi-mesh-restore-btn"
              disabled={busy}
              onClick={() => void onAction({ action: 'restore_all' })}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono border border-emerald-500/50 bg-emerald-950/30 text-emerald-200 hover:bg-emerald-900/40 disabled:opacity-50 cursor-pointer transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Przywróć pełny mesh ({isolatedCount})
            </button>
          )}
        </div>
      </div>

      {/* KPI Strip — strict tabular numbers */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        <div className="border border-slate-800 bg-[#0b0e17] px-3 py-2">
          <div className="text-[10px] font-mono uppercase tracking-wider text-slate-400">
            Algebra 97 · Tożsamość
          </div>
          <div
            data-testid="hamachi-algebra97-kpi"
            className="text-lg font-mono font-semibold text-rose-400 tabular-nums mt-0.5"
          >
            x = 1 → {bridge?.collapsedStateX ?? 0}
          </div>
          <div className="text-[11px] font-mono text-slate-300 tabular-nums">
            S=(x+y) · y={bridge?.absorbedDiffY ?? 0} · {bridge?.identityMatchPct ?? 100}% jedność
          </div>
        </div>

        <div className="border border-slate-800 bg-[#0b0e17] px-3 py-2">
          <div className="text-[10px] font-mono uppercase tracking-wider text-slate-400">
            Binarny ≡ Impuls Elektryczny
          </div>
          <div
            data-testid="hamachi-signal-identity-kpi"
            className="text-lg font-mono font-semibold text-cyan-300 tabular-nums mt-0.5"
          >
            {bridge?.digitalBinaryFrame ?? '10110011'}
          </div>
          <div className="text-[11px] font-mono text-emerald-300 tabular-nums">
            {bridge?.digitalLogicHex ?? '0xB3'} ≡ {bridge?.meanVoltageMv ?? 3125} mV (0V/+5V)
          </div>
        </div>

        <div className="border border-slate-800 bg-[#0b0e17] px-3 py-2">
          <div className="text-[10px] font-mono uppercase tracking-wider text-slate-400">
            Węzły 0D & Full-Mesh
          </div>
          <div
            data-testid="hamachi-mesh-nodes-kpi"
            className="text-lg font-mono font-semibold text-slate-100 tabular-nums mt-0.5"
          >
            {meshState.activeNodesCount}/{meshState.totalNodesCount} · {meshState.fullMeshEdgesCount} ścieżek
          </div>
          <div className="text-[11px] font-mono text-cyan-300 tabular-nums">
            Waga w = 1/{meshState.activeNodesCount} = {meshState.uniformPeerWeight.toFixed(4)}
          </div>
        </div>

        <div className="border border-slate-800 bg-[#0b0e17] px-3 py-2">
          <div className="text-[10px] font-mono uppercase tracking-wider text-slate-400">
            Widzialność Sfery 360°
          </div>
          <div
            data-testid="hamachi-mesh-sightlines-kpi"
            className="text-lg font-mono font-semibold text-violet-300 tabular-nums mt-0.5"
          >
            {meshState.totalSphericalSightlines}/{meshState.activeNodesCount * 6} linii
          </div>
          <div className="text-[11px] font-mono text-slate-400 tabular-nums">
            L={meshState.collapsedSegmentLength} · Δt={meshState.timeDeltaMs}ms · {meshState.blindSpotsCount} ślepych
          </div>
        </div>
      </div>

      {/* Live Digital Binary (0/1) <-> Real-World Electrical Impulse (0V/+5V) Transducer */}
      <div className="border border-slate-800 bg-[#0b0e17] p-3 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2">
          <div className="flex items-center gap-2 text-[11px] font-mono text-slate-200">
            <Activity className="w-3.5 h-3.5 text-rose-400 shrink-0" />
            <span className="font-semibold uppercase tracking-wider">
              Szyna Tożsamości: Świat Cyfrowy (Binarny 0/1) ≡ Świat Rzeczywisty (Impulsy 0V / +5.0V)
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {BINARY_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                disabled={busy}
                onClick={() =>
                  void onAction({
                    action: 'inject_signal',
                    binaryFrame: preset,
                    message: `Preset ramki ${preset}`,
                  })
                }
                className={`px-2 py-0.5 text-[11px] font-mono tabular-nums border cursor-pointer transition-colors ${
                  liveBinaryFrame === preset
                    ? 'border-cyan-400 bg-cyan-400/15 text-cyan-200 font-semibold'
                    : 'border-slate-800 bg-[#07090e] text-slate-400 hover:border-slate-600 hover:text-slate-200'
                }`}
              >
                {preset}
              </button>
            ))}

            <input
              type="text"
              data-testid="hamachi-binary-input"
              aria-label="Ramka binarna 8-bit"
              maxLength={8}
              value={draftBinary}
              onChange={(e) => setDraftBinary(e.target.value.replace(/[^01]/g, ''))}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleApplyDraftBinary();
              }}
              className="w-24 px-2 py-0.5 text-[11px] font-mono tabular-nums bg-[#05070c] border border-slate-700 text-cyan-200 focus:outline-none focus:border-cyan-400"
            />

            <button
              type="button"
              data-testid="hamachi-inject-signal-btn"
              disabled={busy}
              onClick={handleApplyDraftBinary}
              className="px-2.5 py-0.5 text-[11px] font-mono font-semibold border border-rose-500/60 bg-rose-950/30 text-rose-200 hover:bg-rose-900/40 cursor-pointer disabled:opacity-50"
            >
              Złącz Binarny ≡ Impuls
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-center">
          {/* Interactive 8-bit Dual Identity Cells */}
          <div className="lg:col-span-7 grid grid-cols-4 sm:grid-cols-8 gap-1.5">
            {bits.map((b) => (
              <button
                key={b.index}
                type="button"
                data-testid={`hamachi-bit-toggle-${b.index}`}
                disabled={busy}
                onClick={() => handleToggleBit(b.index)}
                className={`border px-1.5 py-1.5 text-center font-mono tabular-nums cursor-pointer transition-colors ${
                  b.bit === 1
                    ? 'border-cyan-400/60 bg-cyan-950/25 text-cyan-200 hover:bg-cyan-900/35'
                    : 'border-slate-800 bg-[#07090e] text-slate-400 hover:border-slate-600'
                }`}
                title={`Kliknij aby przełączyć bit #${b.index}`}
              >
                <div className="text-[9px] text-slate-500">BIT {b.index}</div>
                <div className="text-sm font-bold text-slate-100">{b.bit}</div>
                <div className="text-[10px] text-rose-300 font-semibold">≡</div>
                <div className={`text-[10px] ${b.bit === 1 ? 'text-emerald-300' : 'text-slate-500'}`}>
                  {b.bit === 1 ? '+5.0V' : '0.0V'}
                </div>
              </button>
            ))}
          </div>

          {/* Synchronized Square-Wave Electrical Impulse Waveform */}
          <div className="lg:col-span-5 border border-slate-800/80 bg-[#05070c] p-2">
            <div className="flex items-center justify-between text-[10px] font-mono text-slate-400 mb-1 tabular-nums">
              <span>Impuls Elektryczny (0V / +5.0V)</span>
              <span className="text-rose-300">f={bridge?.pulseFrequencyMhz ?? 2400} MHz · y=0</span>
            </div>
            <svg
              viewBox="0 0 320 54"
              className="w-full h-[54px] block"
              aria-label="Przebieg impulsów elektrycznych tożsamy z sygnałem binarnym"
            >
              <line x1="0" y1="10" x2="320" y2="10" stroke="#1e293b" strokeDasharray="2 3" strokeWidth="0.75" />
              <line x1="0" y1="44" x2="320" y2="44" stroke="#1e293b" strokeDasharray="2 3" strokeWidth="0.75" />
              {squareWavePath && (
                <path d={squareWavePath} fill="none" stroke="#22d3ee" strokeWidth="2" />
              )}
              {bits.map((b, idx) => {
                const xCenter = (idx + 0.5) * (320 / Math.max(1, bits.length));
                return (
                  <circle
                    key={`wave-pt-${b.index}`}
                    cx={xCenter}
                    cy={b.bit === 1 ? 10 : 44}
                    r={2.5}
                    fill={b.bit === 1 ? '#fb7185' : '#64748b'}
                  />
                );
              })}
            </svg>
          </div>
        </div>
      </div>

      {/* Hamachi Version Filter Bar */}
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400 mr-1 flex items-center gap-1">
          <Layers className="w-3.5 h-3.5 text-cyan-400" />
          Wersje Hamachi:
        </span>
        {FILTER_OPTIONS.map((opt) => {
          const active = meshState.activeVersionFilter === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              data-testid={`hamachi-filter-${opt.id}`}
              disabled={busy}
              onClick={() =>
                void onAction({
                  action: 'set_version_filter',
                  versionFilter: opt.id,
                })
              }
              className={`px-2.5 py-1 text-[11px] font-mono border transition-colors cursor-pointer ${
                active
                  ? 'border-cyan-400 bg-cyan-400/15 text-cyan-200 font-semibold'
                  : 'border-slate-800 bg-[#0b0e17] text-slate-400 hover:border-slate-600 hover:text-slate-200'
              }`}
            >
              <span className="hidden sm:inline">{opt.label}</span>
              <span className="sm:hidden">{opt.short}</span>
            </button>
          );
        })}
      </div>

      {/* Main Content Grid: Algebra 97 & Spherical 0D Diagram + Node Inspector & Generations */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        <div className="xl:col-span-6 border border-slate-800 bg-[#0b0e17] p-3 space-y-2">
          <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-slate-400">
            <span>Redukcja Sfery S=(x+y) do Osobliwości x→0 · Kliknij węzeł</span>
            <span className="text-cyan-300 tabular-nums truncate">
              {selectedNode?.name}
            </span>
          </div>

          <div className="w-full overflow-hidden border border-slate-800/80 bg-[#05070c]">
            <svg
              viewBox="0 0 480 390"
              role="img"
              aria-label="Diagram Algebry 97 S=(x+y) i Topologia Punktu Sferycznego 0D Hamachi Mesh"
              className="w-full h-auto max-h-[360px] cursor-crosshair select-none block"
            >
              <defs>
                <radialGradient id="spherical-core-glow" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="#fb7185" stopOpacity="0.34" />
                  <stop offset="35%" stopColor="#22d3ee" stopOpacity="0.16" />
                  <stop offset="100%" stopColor="#05070c" stopOpacity="0" />
                </radialGradient>
                <marker
                  id="algebra97-inward-arrow"
                  viewBox="0 0 10 10"
                  refX="8"
                  refY="5"
                  markerWidth="5"
                  markerHeight="5"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="#64748b" />
                </marker>
              </defs>

              {/* Dashed Blue Outer Frame S = (x + y) matching attached Algebra 97 diagram */}
              <circle cx={CX} cy={CY} r={BEACON_RING_R} fill="url(#spherical-core-glow)" />
              <circle
                cx={CX}
                cy={CY}
                r={BEACON_RING_R}
                fill="none"
                stroke="#6366f1"
                strokeWidth="1.35"
                strokeDasharray="4 4"
              />
              <circle
                cx={CX}
                cy={CY}
                r={NODE_RING_R}
                fill="none"
                stroke="#1e293b"
                strokeWidth="1"
              />

              {/* Legend Box top-right matching Algebra 97 diagram */}
              <g transform="translate(346, 6)">
                <rect width="128" height="34" fill="#07090e" fillOpacity="0.92" stroke="#1e293b" strokeWidth="1" />
                <line x1="8" y1="11" x2="26" y2="11" stroke="#6366f1" strokeWidth="1.4" strokeDasharray="3 2" />
                <text x="32" y="14" fill="#cbd5e1" fontSize="8" fontFamily="ui-monospace, monospace">
                  S = (x + y) · y = 0
                </text>
                <circle cx="17" cy="24" r="4" fill="#ef4444" />
                <text x="32" y="27" fill="#fca5a5" fontSize="8" fontFamily="ui-monospace, monospace">
                  Osobliwość x → 0
                </text>
              </g>

              {/* 12 Radial Inward Collapse Arrows S -> Osobliwość x->0 */}
              {Array.from({ length: 12 }).map((_, idx) => {
                const deg = idx * 30;
                const outer = beaconCoord(deg, BEACON_RING_R - 8);
                const inner = beaconCoord(deg, 38);
                return (
                  <line
                    key={`rad-collapse-${deg}`}
                    x1={outer.x}
                    y1={outer.y}
                    x2={inner.x}
                    y2={inner.y}
                    stroke="#475569"
                    strokeWidth="0.9"
                    strokeOpacity="0.6"
                    markerEnd="url(#algebra97-inward-arrow)"
                  />
                );
              })}

              {/* 6 Spherical Directional Horizons & Active Node Sightlines */}
              {SPHERE_BEACONS.map((beacon) => {
                const bc = beaconCoord(beacon.angleDeg, BEACON_RING_R);
                const lbl = beaconCoord(beacon.angleDeg, BEACON_RING_R + 11);
                const selPos = selectedNode ? nodeCoords.get(selectedNode.id) : null;
                const selActive = selectedNode?.status === 'ONLINE_OMNIPOINT';
                return (
                  <g key={beacon.dir}>
                    {selPos && selActive && (
                      <line
                        x1={selPos.x}
                        y1={selPos.y}
                        x2={bc.x}
                        y2={bc.y}
                        stroke="#22d3ee"
                        strokeWidth="1.3"
                        strokeOpacity="0.72"
                        strokeDasharray="4 3"
                      />
                    )}
                    <circle cx={bc.x} cy={bc.y} r={3} fill="#6366f1" />
                    <text
                      x={lbl.x}
                      y={lbl.y + beacon.dy}
                      textAnchor={beacon.anchor}
                      fill="#94a3b8"
                      fontSize="8.5"
                      fontFamily="ui-monospace, monospace"
                    >
                      {beacon.label}
                    </text>
                  </g>
                );
              })}

              {/* Full-Mesh Peer-to-Peer Edges */}
              {meshState.edges.map((edge) => {
                const a = nodeCoords.get(edge.fromId);
                const b = nodeCoords.get(edge.toId);
                if (!a || !b) return null;
                const touchesSelected =
                  selectedNode &&
                  (edge.fromId === selectedNode.id || edge.toId === selectedNode.id);
                const strokeColor = GENERATION_STROKE[edge.viaGeneration] ?? '#22d3ee';
                return (
                  <line
                    key={`${edge.fromId}-${edge.toId}`}
                    x1={a.x}
                    y1={a.y}
                    x2={b.x}
                    y2={b.y}
                    stroke={edge.active ? strokeColor : '#334155'}
                    strokeWidth={touchesSelected && edge.active ? 1.8 : 0.9}
                    strokeOpacity={edge.active ? (touchesSelected ? 0.95 : 0.34) : 0.16}
                    strokeDasharray={edge.active ? undefined : '2 3'}
                  />
                );
              })}

              {/* Central Red/Cyan Singularity Point: Osobliwość x -> 0 (Tożsamość Binarny ≡ Elektryczny) */}
              <circle cx={CX} cy={CY} r={35} fill="#05070c" stroke="#22d3ee" strokeWidth="1.2" />
              <circle cx={CX} cy={CY} r={5.5} fill="#ef4444" stroke="#fecaca" strokeWidth="1" />
              <text
                x={CX}
                y={CY - 14}
                textAnchor="middle"
                fill="#fca5a5"
                fontSize="8"
                fontWeight="700"
                fontFamily="ui-monospace, monospace"
              >
                x = 1 → 0
              </text>
              <text
                x={CX}
                y={CY + 20}
                textAnchor="middle"
                fill="#67e8f9"
                fontSize="7"
                fontFamily="ui-monospace, monospace"
              >
                0/1≡5V · L=0
              </text>

              {/* Mesh Peer Nodes */}
              {meshState.nodes.map((node) => {
                const pos = nodeCoords.get(node.id);
                if (!pos) return null;
                const isolated = node.status === 'ISOLATED_SIMULATED';
                const selected = selectedNode?.id === node.id;
                const filteredIn = isNodeFilteredIn(node);
                const genColor = GENERATION_STROKE[node.hamachiVersion] ?? '#22d3ee';
                const shortLabel = NODE_SVG_LABEL[node.id] ?? node.name;
                const labelX =
                  pos.x < CX - 18 ? pos.x + 10 : pos.x > CX + 18 ? pos.x - 10 : pos.x;
                return (
                  <g
                    key={node.id}
                    onClick={() => setSelectedNodeId(node.id)}
                    className="cursor-pointer"
                    role="button"
                    aria-label={`Węzeł ${node.name} (${node.virtualIp})`}
                  >
                    <circle
                      cx={pos.x}
                      cy={pos.y}
                      r={selected ? 15 : 11.5}
                      fill="#07090e"
                      stroke={isolated ? '#f43f5e' : selected ? '#ffffff' : genColor}
                      strokeWidth={selected ? 2 : 1.4}
                      strokeOpacity={filteredIn ? 1 : 0.35}
                    />
                    <circle
                      cx={pos.x}
                      cy={pos.y}
                      r={4}
                      fill={isolated ? '#f43f5e' : genColor}
                      fillOpacity={filteredIn ? 1 : 0.35}
                    />
                    <text
                      x={labelX}
                      y={pos.y > CY ? pos.y + 23 : pos.y - 18}
                      textAnchor="middle"
                      fill={isolated ? '#fda4af' : selected ? '#f8fafc' : '#cbd5e1'}
                      fontSize="8.5"
                      fontWeight={selected ? '700' : '500'}
                      fontFamily="ui-monospace, monospace"
                      opacity={filteredIn ? 1 : 0.45}
                    >
                      {shortLabel}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </div>

        {/* Right Column: Selected Peer Identity Telemetry + All 4 Hamachi Generations */}
        <div className="xl:col-span-6 space-y-3">
          {selectedNode && (
            <div
              data-testid="hamachi-selected-node-card"
              className="border border-slate-800 bg-[#0b0e17] p-3 space-y-2.5"
            >
              <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-800/80 pb-2">
                <div>
                  <div className="text-xs font-mono font-semibold text-slate-100 flex items-center gap-2">
                    <Radio className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                    <span>{selectedNode.name}</span>
                  </div>
                  <div className="text-[11px] font-mono text-slate-400 mt-0.5 tabular-nums">
                    IP: {selectedNode.virtualIp} · {selectedNode.versionLabel} ·{' '}
                    {selectedNode.status === 'ISOLATED_SIMULATED'
                      ? 'IZOLOWANY (TEST)'
                      : `x=1→0 · y=0 · L=0`}
                  </div>
                </div>

                <button
                  type="button"
                  data-testid="hamachi-mesh-isolate-btn"
                  disabled={busy}
                  onClick={() =>
                    void onAction({
                      action: 'toggle_isolate',
                      nodeId: selectedNode.id,
                    })
                  }
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-mono border cursor-pointer disabled:opacity-50 transition-colors ${
                    selectedNode.status === 'ISOLATED_SIMULATED'
                      ? 'border-emerald-500/60 bg-emerald-950/30 text-emerald-200 hover:bg-emerald-900/40'
                      : 'border-amber-500/50 bg-amber-950/25 text-amber-200 hover:bg-amber-900/35'
                  }`}
                >
                  <ShieldAlert className="w-3 h-3" />
                  {selectedNode.status === 'ISOLATED_SIMULATED'
                    ? 'Przywróć węzeł'
                    : 'Symuluj izolację'}
                </button>
              </div>

              <div className="text-[11px] font-mono text-slate-300">{selectedNode.role}</div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] font-mono tabular-nums">
                <div className="border border-slate-800/90 bg-[#07090e] px-2 py-1.5">
                  <div className="text-slate-500">Binarny ≡ Impuls</div>
                  <div className="text-cyan-300 font-semibold">
                    {selectedNode.binaryFrame} ({bridge?.meanVoltageMv ?? selectedNode.electricalVoltageMv}mV)
                  </div>
                </div>
                <div className="border border-slate-800/90 bg-[#07090e] px-2 py-1.5">
                  <div className="text-slate-500">Tożsamość Alg.97</div>
                  <div className="text-rose-300 font-semibold">
                    x={selectedNode.algebra97StateX ?? 0} · y={selectedNode.algebra97DiffY ?? 0}
                  </div>
                </div>
                <div className="border border-slate-800/90 bg-[#07090e] px-2 py-1.5">
                  <div className="text-slate-500">Widok sfery</div>
                  <div className="text-emerald-300 font-semibold flex items-center gap-1">
                    <Eye className="w-3 h-3" />
                    {selectedNode.sightlinesCount}/6 stron
                  </div>
                </div>
                <div className="border border-slate-800/90 bg-[#07090e] px-2 py-1.5">
                  <div className="text-slate-500">Waga w meshu</div>
                  <div className="text-slate-100 font-semibold">
                    {selectedNode.peerWeight.toFixed(4)}
                  </div>
                </div>
              </div>

              <div className="text-[11px] font-mono text-slate-400">
                Widoczne kierunki:{' '}
                <span className="text-slate-200">
                  {selectedNode.visibleSides.length > 0
                    ? selectedNode.visibleSides.join(' · ')
                    : 'Węzeł odizolowany testowo (pozostałe węzły zachowują 6/6 widoku i tożsamość x=1→0)'}
                </span>
              </div>
            </div>
          )}

          {/* 4 Hamachi Generations Specification Table */}
          <div className="border border-slate-800 bg-[#0b0e17] p-3 space-y-2">
            <div className="text-[11px] font-mono uppercase tracking-wider text-slate-300 font-semibold">
              Unifikacja Wszystkich Generacji Hamachi (Świat Cyfrowy ≡ Rzeczywisty)
            </div>
            <div className="divide-y divide-slate-800/80">
              {meshState.generations.map((gen) => {
                const isSelectedFilter = meshState.activeVersionFilter === gen.id;
                return (
                  <div
                    key={gen.id}
                    className={`py-2 first:pt-1 last:pb-1 space-y-0.5 ${
                      isSelectedFilter ? 'bg-cyan-950/15 px-2 -mx-2' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs font-mono">
                      <span className="font-semibold text-slate-100">
                        {gen.versionLabel} · {gen.protocolName}
                      </span>
                      <span className="text-cyan-300 tabular-nums shrink-0">
                        {gen.activeNodesCount} węzłów 0D
                      </span>
                    </div>
                    <div className="text-[11px] font-mono text-slate-400">
                      {gen.tunnelTransport} · Podsieć: {gen.virtualSubnet} · Szyfr: {gen.cipherSuite}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Live Pulse Log Summary */}
      <div className="border-t border-slate-800/80 pt-2 text-[11px] font-mono text-slate-300 flex flex-wrap items-center justify-between gap-2">
        <span>{meshState.lastPulseSummary}</span>
        <span className="text-slate-500 tabular-nums">{meshState.lastPulseAt}</span>
      </div>
    </section>
  );
};
