import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Compass,
  Crosshair,
  Eye,
  MessageSquare,
  Radar,
  Radio,
  Scan,
  ShieldAlert,
  Sparkles,
  Target,
} from 'lucide-react';
import { TACTICAL_SOLAR_CONTACTS } from '../core/fleetSolarMap';
import type {
  FleetCommandRequest,
  FleetScanRequest,
  TacticalSolarContact,
  VmTransmissionState,
} from '../types/transmission';
import {
  FleetSolarMapViewport,
  type TacticalIffFilter,
} from './FleetSolarMapViewport';

interface FleetModulePanelProps {
  state: VmTransmissionState;
  fleetScanning: boolean;
  onScanFleet: (req: FleetScanRequest) => Promise<{ ok: boolean; error?: string }>;
  onFleetCommand: (req: FleetCommandRequest) => Promise<{ ok: boolean; error?: string }>;
  onSendScanToNikola: (prompt: string) => void;
  onRestoreDoubleVpn: () => Promise<void>;
  onCaptureSnapshot: (dataUrl: string, label?: string) => Promise<boolean>;
}

function formatDistanceKm(km: number): string {
  if (km >= 1_000_000) {
    return `${(km / 1_000_000).toFixed(2)} mln km`;
  }
  return `${km.toLocaleString('pl-PL')} km`;
}

function formatShortTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString('pl-PL', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  } catch {
    return iso;
  }
}

export const FleetModulePanel: React.FC<FleetModulePanelProps> = ({
  state,
  fleetScanning,
  onScanFleet,
  onFleetCommand,
  onSendScanToNikola,
  onRestoreDoubleVpn,
  onCaptureSnapshot,
}) => {
  const { fleet } = state;
  const vpnActive = state.doubleVpn.tunnelActive || Boolean(state.localLockdown?.active);
  const [scanPulseNonce, setScanPulseNonce] = useState(0);
  const [scanPulseScope, setScanPulseScope] = useState<'single' | 'system'>('single');
  const [hoveredBandIdx, setHoveredBandIdx] = useState<number | null>(null);
  const [coursePlanetId, setCoursePlanetId] = useState('jupiter');
  const [tacticalFilter, setTacticalFilter] = useState<TacticalIffFilter>('all');
  const [selectedContactId, setSelectedContactId] = useState<string>(
    fleet.selectedTacticalContactId ?? ''
  );
  const [interceptShipId, setInterceptShipId] = useState<string>('ship-mitek-1');
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const tacticalContacts: TacticalSolarContact[] = useMemo(
    () =>
      fleet.tacticalContacts && fleet.tacticalContacts.length > 0
        ? fleet.tacticalContacts
        : [...TACTICAL_SOLAR_CONTACTS],
    [fleet.tacticalContacts]
  );

  const hostileContacts = useMemo(
    () => tacticalContacts.filter((c) => c.affiliation === 'hostile'),
    [tacticalContacts]
  );

  const unknownContacts = useMemo(
    () => tacticalContacts.filter((c) => c.affiliation === 'unknown'),
    [tacticalContacts]
  );

  const selectedAsset = useMemo(
    () => fleet.assets.find((a) => a.id === fleet.selectedAssetId) ?? fleet.assets[0],
    [fleet.assets, fleet.selectedAssetId]
  );

  const activeTacticalContact = useMemo(
    () =>
      selectedContactId
        ? tacticalContacts.find((c) => c.id === selectedContactId) ?? null
        : null,
    [tacticalContacts, selectedContactId]
  );

  const selectedPlanet = useMemo(
    () => fleet.planets.find((p) => p.id === selectedAsset?.orbitBodyId),
    [fleet.planets, selectedAsset]
  );

  const handleSelectAsset = async (assetId: string) => {
    setFeedback(null);
    setSelectedContactId('');
    await onFleetCommand({ assetId, action: 'select', targetContactId: '' });
  };

  const handleSelectTacticalContact = (contactId: string) => {
    setFeedback(null);
    setSelectedContactId(contactId);
    const contact = tacticalContacts.find((c) => c.id === contactId);
    if (contact?.detectedByAssetId) {
      setInterceptShipId(contact.lockedByAssetId || contact.detectedByAssetId);
    }
  };

  const handleRunScan = async (scope: 'single' | 'system', deepScan = false) => {
    setFeedback(null);
    setScanPulseScope(scope);
    setScanPulseNonce((n) => n + 1);
    const res = await onScanFleet({
      scope,
      assetId: selectedAsset?.id,
      deepScan,
    });
    if (res.ok) {
      setFeedback({
        kind: 'ok',
        text:
          scope === 'system'
            ? `Wykonano pełny taktyczny skan Układu Słonecznego (${fleet.assets.length} naszych statków, ${hostileContacts.length} wrogów, ${unknownContacts.length} obiektów niezidentyfikowanych) przez SSH+MCP.`
            : `Zaktualizowano odczyt czujników i detektorów dla ${selectedAsset?.name} przez hybrydę SSH+MCP.`,
      });
    } else if (res.error) {
      setFeedback({ kind: 'err', text: res.error });
    }
  };

  const handlePlotCourse = async () => {
    if (!selectedAsset) return;
    setFeedback(null);
    const res = await onFleetCommand({
      assetId: selectedAsset.id,
      action: 'plot-course',
      targetPlanetId: coursePlanetId,
    });
    if (res.ok) {
      const targetName = fleet.planets.find((p) => p.id === coursePlanetId)?.name ?? coursePlanetId;
      setFeedback({
        kind: 'ok',
        text: `Wyznaczono kurs ${selectedAsset.name} -> orbita ${targetName} (potwierdzono SSH+MCP).`,
      });
    } else if (res.error) {
      setFeedback({ kind: 'err', text: res.error });
    }
  };

  const handleLockTarget = async (contact: TacticalSolarContact) => {
    const assetId = interceptShipId || selectedAsset?.id || 'ship-mitek-1';
    setFeedback(null);
    const res = await onFleetCommand({
      assetId,
      action: 'lock-target',
      targetContactId: contact.id,
    });
    if (res.ok) {
      const ship = fleet.assets.find((a) => a.id === assetId);
      setFeedback({
        kind: 'ok',
        text: `Namierzono cel ${contact.callsign} (${contact.name}) sensorami LIDAR-3D i Grav-K jednostki ${ship?.callsign ?? assetId} po SSH+MCP.`,
      });
    } else if (res.error) {
      setFeedback({ kind: 'err', text: res.error });
    }
  };

  const handleInterceptTarget = async (contact: TacticalSolarContact) => {
    const assetId = interceptShipId || selectedAsset?.id || 'ship-mitek-1';
    setFeedback(null);
    const res = await onFleetCommand({
      assetId,
      action: 'intercept-target',
      targetContactId: contact.id,
    });
    if (res.ok) {
      const ship = fleet.assets.find((a) => a.id === assetId);
      setFeedback({
        kind: 'ok',
        text: `Jednostka ${ship?.name ?? assetId} wykonała skok Binarnej Hiperprzestrzeni po SSH+MCP na wektor przechwycenia celu ${contact.callsign} (${contact.sector}).`,
      });
    } else if (res.error) {
      setFeedback({ kind: 'err', text: res.error });
    }
  };

  const activeSpectrum = selectedAsset?.lastScan.spectrum ?? [];
  const activeBand =
    hoveredBandIdx !== null && activeSpectrum[hoveredBandIdx]
      ? activeSpectrum[hoveredBandIdx]
      : activeSpectrum[0];

  const isStationary = selectedAsset?.kind === 'station' || selectedAsset?.kind === 'relay';

  return (
    <div className="space-y-5" data-testid="fleet-tactical-module-panel">
      {/* Off-Earth Maximum-Budget APEX Upgrade Deployment Strip */}
      <div
        data-testid="fleet-off-earth-apex-strip"
        className="border border-cyan-500/35 bg-[#07111a] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs font-mono"
      >
        <div className="flex items-center gap-2 min-w-0 text-cyan-100">
          <Sparkles className="w-4 h-4 text-cyan-400 shrink-0" />
          <span className="truncate">
            <strong className="text-cyan-300">ZAKUP POZAZIEMSKI APEX (6/6 WDROŻONO · BUDŻET MAX):</strong>{' '}
            λ-Hyperdrive Mk.IX (Europa-L4) · Q-Photonics 128-λ (Tytan-9) · Deep-Void LIDAR-9D 12.50 mln km (Neptun-30AU) · QVAULT-3.0 (Ceres-Prime) · Zero-Point He-3 (Uran-Miranda)
          </span>
        </div>
        <span className="text-[11px] text-emerald-300 font-semibold shrink-0 tabular-nums">
          Mitek_1 SNR 78.4 dB · 100%
        </span>
      </div>

      {/* Top Tactical SITREP & SSH+MCP Sensor Fusion Summary Cards */}
      <div
        data-testid="fleet-tactical-sitrep-bar"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 [&>*]:min-w-0"
      >
        <button
          type="button"
          onClick={() => {
            setTacticalFilter('friendly');
            setSelectedContactId('');
          }}
          className={`min-w-0 overflow-hidden text-left border p-3.5 transition-colors cursor-pointer ${
            tacticalFilter === 'friendly' && !activeTacticalContact
              ? 'border-emerald-400 bg-emerald-950/25'
              : 'border-slate-800 bg-[#0b1019] hover:border-emerald-500/50'
          }`}
        >
          <div className="flex items-center justify-between text-xs font-mono text-emerald-300">
            <span className="font-semibold uppercase">Nasza Flota (SSH+MCP)</span>
            <Radio className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="mt-1.5 text-2xl font-display font-bold text-slate-100 tabular-nums">
            {fleet.assets.length}{' '}
            <span className="text-xs font-mono font-normal text-emerald-300">
              statków aktywnych
            </span>
          </div>
          <div className="mt-1 text-[11px] font-mono text-slate-400 truncate">
            Mitek_1 ({state.vllmHybrid.primary.vllmModel || 'A97-Omega-Relational-Resonance-V8'}) + seria Lucy_01..Lucy_10000
          </div>
        </button>

        <button
          type="button"
          data-testid="sitrep-card-hostiles"
          onClick={() => {
            setTacticalFilter('hostile');
            if (hostileContacts[0]) setSelectedContactId(hostileContacts[0].id);
          }}
          className={`min-w-0 overflow-hidden text-left border p-3.5 transition-colors cursor-pointer ${
            tacticalFilter === 'hostile' || activeTacticalContact?.affiliation === 'hostile'
              ? 'border-rose-500 bg-rose-950/30'
              : 'border-slate-800 bg-[#0b1019] hover:border-rose-500/50'
          }`}
        >
          <div className="flex items-center justify-between text-xs font-mono text-rose-300">
            <span className="font-semibold uppercase">Wykryci Wrogowie (HOSTILE)</span>
            <Crosshair className="w-4 h-4 text-rose-400" />
          </div>
          <div className="mt-1.5 text-2xl font-display font-bold text-rose-200 tabular-nums">
            {hostileContacts.length}{' '}
            <span className="text-xs font-mono font-normal text-rose-300">
              wrogie jednostki bojowe
            </span>
          </div>
          <div className="mt-1 text-[11px] font-mono text-slate-400 truncate">
            Nacht-14 (L2), Void Reaver (Mars), Drakon-Alpha (Jowisz), Kronos-04
          </div>
        </button>

        <button
          type="button"
          data-testid="sitrep-card-unknowns"
          onClick={() => {
            setTacticalFilter('unknown');
            if (unknownContacts[0]) setSelectedContactId(unknownContacts[0].id);
          }}
          className={`min-w-0 overflow-hidden text-left border p-3.5 transition-colors cursor-pointer ${
            tacticalFilter === 'unknown' || activeTacticalContact?.affiliation === 'unknown'
              ? 'border-purple-400 bg-purple-950/30'
              : 'border-slate-800 bg-[#0b1019] hover:border-purple-500/50'
          }`}
        >
          <div className="flex items-center justify-between text-xs font-mono text-purple-300">
            <span className="font-semibold uppercase">Obiekty Niezidentyfikowane</span>
            <Sparkles className="w-4 h-4 text-purple-400" />
          </div>
          <div className="mt-1.5 text-2xl font-display font-bold text-purple-200 tabular-nums">
            {unknownContacts.length}{' '}
            <span className="text-xs font-mono font-normal text-purple-300">
              obiekty UAP / anomalie
            </span>
          </div>
          <div className="mt-1 text-[11px] font-mono text-slate-400 truncate">
            Monolit X-77 (Wenus), Sfera Ceres-03, Echo Kuiper-99 (0.0820 g)
          </div>
        </button>

        <div className="min-w-0 overflow-hidden border border-cyan-500/40 bg-[#0b1019] p-3.5 flex flex-col justify-between">
          <div className="flex items-center justify-between text-xs font-mono text-cyan-300">
            <span className="font-semibold uppercase">Fuzja Sensorów SSH+MCP</span>
            <Eye className="w-4 h-4 text-cyan-400 shrink-0" />
          </div>
          <div className="mt-1 text-xs font-mono text-slate-200 truncate">
            Dowódca:{' '}
            <strong
              className={
                state.securityAudit?.nikolaPrivileges.status === 'FULL_COMMAND'
                  ? 'text-cyan-300'
                  : 'text-emerald-300'
              }
            >
              {state.securityAudit?.nikolaPrivileges.status === 'FULL_COMMAND'
                ? 'Nikola Mitek (Supreme Command)'
                : 'Shadow (Linux_Shadow_SI_VM) · AEGIS-2'}
            </strong>
          </div>
          <div className="mt-1 text-[11px] font-mono text-emerald-300 truncate">
            {state.vllmHybrid.primary.sshTarget} · {state.vllmHybrid.primary.mcpEndpoint}
          </div>
        </div>
      </div>

      {/* Double VPN Gate Check or Unreal Engine 5.5 3D Tactical Solar System Map */}
      {!vpnActive ? (
        <div className="border border-rose-500/60 bg-rose-950/25 p-8 text-center">
          <ShieldAlert className="w-9 h-9 text-rose-400 mx-auto mb-3" />
          <h2 className="font-display text-lg font-semibold text-rose-200">
            Moduł Flota wstrzymany · Wymagany tunel Double VPN
          </h2>
          <p className="mt-1.5 text-xs font-mono text-slate-300 max-w-xl mx-auto">
            {state.doubleVpn.blockReason ||
              'Telemetria floty oraz skany sensorów SSH+MCP ze statków Mitek_1 i Lucy_01..Lucy_10000 działają wyłącznie przez aktywny tunel Double VPN.'}
          </p>
          <button
            type="button"
            onClick={onRestoreDoubleVpn}
            className="mt-4 px-4 py-2 text-xs font-medium bg-emerald-500 text-slate-950 hover:bg-emerald-400 cursor-pointer"
          >
            Przywróć tunel Double VPN
          </button>
        </div>
      ) : (
        <FleetSolarMapViewport
          fleet={fleet}
          doubleVpnActive={vpnActive}
          scanPulseNonce={scanPulseNonce}
          scanPulseScope={scanPulseScope}
          scanning={fleetScanning}
          tacticalFilter={tacticalFilter}
          selectedTacticalContactId={selectedContactId}
          onChangeTacticalFilter={setTacticalFilter}
          onSelectAsset={handleSelectAsset}
          onSelectTacticalContact={handleSelectTacticalContact}
          onScanSelected={() => handleRunScan('single', false)}
          onScanSystem={() => handleRunScan('system', true)}
          onCaptureSnapshot={onCaptureSnapshot}
        />
      )}

      {/* SSH + MCP Hybrid Fleet Control Ribbon */}
      <div className="border border-slate-800 bg-[#0e131d] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="text-xs font-mono text-slate-300 space-y-0.5">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <Radio className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
            <span className="text-slate-100 font-semibold">Siatka Taktyczna SSH+MCP:</span>
            <span className={fleet.usedFallback ? 'text-amber-300' : 'text-cyan-300'}>
              {fleet.activeMcpRoute}
            </span>
          </div>
          <div className="text-[11px] text-slate-400 tabular-nums">
            Nasze statki: {fleet.assets.length} · Wrogowie: {hostileContacts.length} · Obiekty
            niezidentyfikowane: {unknownContacts.length} · Planety: {fleet.planets.length} · Skany
            czujników: {fleet.totalScansCount} · Ostatni sweep:{' '}
            {formatShortTime(fleet.lastGlobalSweepAt)}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 max-w-full">
          <button
            type="button"
            onClick={() => handleRunScan('single', true)}
            disabled={fleetScanning || !vpnActive}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-cyan-500 text-slate-950 hover:bg-cyan-400 disabled:opacity-45 cursor-pointer max-w-full"
          >
            <Radar className="w-3.5 h-3.5 shrink-0" />
            {fleetScanning ? 'Skanowanie SSH+MCP...' : 'Głęboki skan sensorów'}
          </button>
          <button
            type="button"
            onClick={() => handleRunScan('system', true)}
            disabled={fleetScanning || !vpnActive}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-slate-700 bg-[#131a27] text-slate-200 hover:border-cyan-500 disabled:opacity-45 cursor-pointer max-w-full"
          >
            <Scan className="w-3.5 h-3.5 shrink-0" />
            Skan taktyczny całego układu
          </button>
          <button
            type="button"
            onClick={() =>
              onSendScanToNikola(
                activeTacticalContact
                  ? `Shadow, przeanalizuj obiekt taktyczny ${activeTacticalContact.callsign} (${activeTacticalContact.name}, klasyfikacja: ${activeTacticalContact.vesselClass}, sektor: ${activeTacticalContact.sector}, termika ${activeTacticalContact.thermalSignatureK} K, anomalia grawimetryczna ${activeTacticalContact.gravityAnomalyG} g) wykryty po SSH+MCP przez ${activeTacticalContact.detectedByCallsign}.`
                  : `Shadow, podaj pełny raport taktyczny z mapy Układu Słonecznego: stan naszych statków (${fleet.assets.length} po SSH+MCP), wykrytych wrogów (${hostileContacts.length}) i obiektów niezidentyfikowanych (${unknownContacts.length}).`
              )
            }
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-cyan-500/50 bg-[#131a27] text-cyan-300 hover:border-cyan-400 cursor-pointer max-w-full"
          >
            <MessageSquare className="w-3.5 h-3.5 shrink-0" />
            Analizuj sytuację w Czacie
          </button>
        </div>
      </div>

      {feedback && (
        <div
          role="status"
          className={`px-4 py-2 text-xs font-mono border ${
            feedback.kind === 'ok'
              ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
              : 'border-rose-500/40 bg-rose-500/10 text-rose-300'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Lower Asymmetric Tactical Command Console: Left Inspector (7 cols) + Right IFF Roster (5 cols) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start [&>*]:min-w-0">
        {/* Left Column (7 cols): Either Selected Hostile / Unidentified Target Dossier OR Selected Friendly Ship Telemetry */}
        {activeTacticalContact ? (
          <section
            data-testid="tactical-contact-dossier"
            className={`xl:col-span-7 min-w-0 border p-4 sm:p-5 space-y-5 ${
              activeTacticalContact.affiliation === 'hostile'
                ? 'border-rose-500/50 bg-[#110b12]'
                : 'border-purple-500/50 bg-[#0e0b16]'
            }`}
          >
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800 pb-4">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
                  <span
                    className={`px-2 py-0.5 font-semibold uppercase border ${
                      activeTacticalContact.affiliation === 'hostile'
                        ? 'border-rose-500/60 bg-rose-500/20 text-rose-200'
                        : 'border-purple-400/60 bg-purple-500/20 text-purple-200'
                    }`}
                  >
                    {activeTacticalContact.affiliation === 'hostile'
                      ? 'WRÓG / JEDNOSTKA BOJOWA (HOSTILE)'
                      : 'OBIEKT NIEZIDENTYFIKOWANY (UAP / UFO)'}
                  </span>
                  <span className="text-cyan-300 font-bold">
                    {activeTacticalContact.callsign}
                  </span>
                  <span className="text-slate-400">·</span>
                  <span className="text-slate-300">{activeTacticalContact.orbitAu.toFixed(2)} AU</span>
                </div>
                <h2 className="font-display text-xl font-semibold text-slate-100">
                  {activeTacticalContact.name}
                </h2>
                <p className="text-xs font-mono text-slate-300">
                  Sektor: <span className="text-slate-100">{activeTacticalContact.sector}</span> ·
                  Klasa: <span className="text-amber-300">{activeTacticalContact.vesselClass}</span>
                </p>
                <div className="pt-1 flex flex-wrap items-center gap-2 text-[11px] font-mono">
                  <span className="px-2 py-0.5 border border-cyan-500/40 bg-[#07090e] text-cyan-300">
                    Wykrył po SSH+MCP: {activeTacticalContact.detectedByCallsign}
                  </span>
                  <span className="px-2 py-0.5 border border-slate-700 bg-[#07090e] text-slate-300">
                    Sensor MCP: {activeTacticalContact.mcpSensorTool}
                  </span>
                  {activeTacticalContact.lockedByAssetId && (
                    <span className="px-2 py-0.5 border border-rose-500/60 bg-rose-500/15 text-rose-200 font-semibold">
                      NAMIERZONY PRZEZ: {activeTacticalContact.lockedByAssetId.toUpperCase()}
                    </span>
                  )}
                </div>
              </div>

              <div className="text-right font-mono text-xs tabular-nums space-y-1">
                <div className="text-slate-100">
                  Kadłub / Struktura: <strong>{activeTacticalContact.hullIntegrityPct}%</strong> ·
                  Osłony / Energia: <strong>{activeTacticalContact.shieldOrEnergyPct}%</strong>
                </div>
                <div className="text-slate-300">
                  Prędkość: <strong>{activeTacticalContact.velocityKms.toFixed(1)} km/s</strong> ·
                  Kurs: <strong>{activeTacticalContact.headingDeg}°</strong>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedContactId('')}
                  className="mt-1 px-2.5 py-1 text-[11px] font-mono border border-slate-700 bg-[#07090e] text-cyan-300 hover:border-cyan-400 cursor-pointer"
                >
                  ← Powrót do telemetrii naszego statku
                </button>
              </div>
            </div>

            {/* 6-Card Calibrated Sensor & Detector Telemetry for Hostile / Unidentified Object */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <div className="border border-slate-800 bg-[#07090e] p-3">
                <div className="text-[11px] font-mono text-slate-400">
                  Sygnatura termiczna (IR-Spec)
                </div>
                <div className="mt-1 text-lg font-mono font-semibold text-amber-300 tabular-nums">
                  {activeTacticalContact.thermalSignatureK} K
                </div>
              </div>
              <div className="border border-slate-800 bg-[#07090e] p-3">
                <div className="text-[11px] font-mono text-slate-400">
                  Anomalia grawimetryczna (Grav-K)
                </div>
                <div className="mt-1 text-lg font-mono font-semibold text-purple-300 tabular-nums">
                  {activeTacticalContact.gravityAnomalyG.toFixed(4)} g
                </div>
              </div>
              <div className="border border-slate-800 bg-[#07090e] p-3">
                <div className="text-[11px] font-mono text-slate-400">
                  Promieniowanie (Dozymetria)
                </div>
                <div className="mt-1 text-lg font-mono font-semibold text-rose-300 tabular-nums">
                  {activeTacticalContact.radiationMsvH.toFixed(2)} mSv/h
                </div>
              </div>
              <div className="border border-slate-800 bg-[#07090e] p-3">
                <div className="text-[11px] font-mono text-slate-400">
                  Emisja EM / Kwantowa
                </div>
                <div className="mt-1 text-sm font-mono font-semibold text-cyan-300">
                  {activeTacticalContact.emSignatureThz}
                </div>
              </div>
              <div className="border border-slate-800 bg-[#07090e] p-3">
                <div className="text-[11px] font-mono text-slate-400">
                  Dystans i Azymut od czujnika
                </div>
                <div className="mt-1 text-sm font-mono font-semibold text-slate-100 tabular-nums">
                  {formatDistanceKm(activeTacticalContact.distanceFromDetectorKm)} ·{' '}
                  {activeTacticalContact.bearingDeg}°
                </div>
              </div>
              <div className="border border-slate-800 bg-[#07090e] p-3">
                <div className="text-[11px] font-mono text-slate-400">
                  Pewność sygnatury / SNR
                </div>
                <div className="mt-1 text-sm font-mono font-semibold text-emerald-300 tabular-nums">
                  {activeTacticalContact.signatureStrengthPct.toFixed(1)}% ·{' '}
                  {activeTacticalContact.signalToNoiseDb.toFixed(1)} dB
                </div>
              </div>
            </div>

            {/* Weapons / Emission Profile & SSH+MCP Sensor Assessment */}
            <div className="border border-slate-800 bg-[#07090e] p-4 space-y-2 text-xs font-mono">
              <div className="text-slate-400">
                Profil uzbrojenia / emisji:{' '}
                <span className="text-amber-300 font-semibold">
                  {activeTacticalContact.weaponsOrEmissionProfile}
                </span>
              </div>
              <div className="text-slate-400">
                Trasa telemetrii czujników:{' '}
                <span className="text-cyan-300">{activeTacticalContact.sshMcpSourceRoute}</span>
              </div>
              <p className="text-slate-200 leading-relaxed pt-1 border-t border-slate-800/80">
                {activeTacticalContact.tacticalAssessment}
              </p>
            </div>

            {/* Tactical Engagement & Intercept Controls over SSH+MCP */}
            <div className="border-t border-slate-800 pt-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
                <label htmlFor="tactical-intercept-ship" className="text-slate-300">
                  Jednostka przechwytująca (SSH+MCP):
                </label>
                <select
                  id="tactical-intercept-ship"
                  value={interceptShipId}
                  onChange={(e) => setInterceptShipId(e.target.value)}
                  className="bg-[#07090e] border border-slate-700 text-xs font-mono text-slate-100 px-2.5 py-1.5"
                >
                  {fleet.assets.map((ship) => (
                    <option key={ship.id} value={ship.id}>
                      {ship.callsign} — {ship.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  data-testid="tactical-lock-target-btn"
                  onClick={() => void handleLockTarget(activeTacticalContact)}
                  disabled={!vpnActive}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono font-semibold border border-amber-400/70 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25 cursor-pointer"
                >
                  <Target className="w-3.5 h-3.5" />
                  Namierz cel (SSH+MCP Lock)
                </button>
                <button
                  type="button"
                  data-testid="tactical-intercept-target-btn"
                  onClick={() => void handleInterceptTarget(activeTacticalContact)}
                  disabled={!vpnActive}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-mono font-semibold bg-rose-600 text-white hover:bg-rose-500 cursor-pointer"
                >
                  <Crosshair className="w-3.5 h-3.5" />
                  Wyślij w kurs przechwycenia (SSH+MCP)
                </button>
              </div>
            </div>
          </section>
        ) : (
          selectedAsset && (
            <section className="xl:col-span-7 min-w-0 border border-slate-800 bg-[#0e131d] p-4 sm:p-5 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800 pb-4">
                <div>
                  <div className="text-xs font-mono text-cyan-400">
                    {selectedAsset.callsign} · {selectedPlanet?.name ?? selectedAsset.orbitBodyId} (
                    {selectedAsset.orbitAu.toFixed(2)} AU)
                  </div>
                  <h2 className="font-display text-xl font-semibold text-slate-100 mt-0.5">
                    {selectedAsset.name}
                  </h2>
                  <p className="text-xs text-slate-400 mt-1">{selectedAsset.role}</p>
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] font-mono">
                    <span className="px-2 py-0.5 border border-emerald-500/40 bg-emerald-500/10 text-emerald-300">
                      SSH+MCP: POŁĄCZONO
                    </span>
                    <span className="px-2 py-0.5 border border-slate-700 bg-[#07090e] text-cyan-300">
                      SSH: {selectedAsset.sshTarget}
                    </span>
                    <span className="px-2 py-0.5 border border-slate-700 bg-[#07090e] text-slate-300">
                      MCP: {selectedAsset.mcpTool}
                    </span>
                  </div>
                </div>

                <div className="text-right font-mono text-xs tabular-nums">
                  <div className="text-slate-200">
                    Kadłub {selectedAsset.hullIntegrity}% · Reaktor {selectedAsset.reactorOutputPct}%
                  </div>
                  <div className="text-slate-400 mt-0.5">
                    Prędkość {selectedAsset.velocityKms.toFixed(1)} km/s · Kurs{' '}
                    {selectedAsset.headingDeg}°
                  </div>
                  <div className="text-emerald-400 mt-0.5">
                    Skan: {selectedAsset.lastScan.routedNodeId} · {selectedAsset.lastScan.latencyMs}{' '}
                    ms
                  </div>
                </div>
              </div>

              {/* 4-Column Calibrated Sensor Metrics */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="border border-slate-800 bg-[#07090e] p-3">
                  <div className="text-[11px] font-mono text-slate-400">Sygnał / Szum</div>
                  <div className="mt-1 text-xl font-mono font-semibold text-cyan-300 tabular-nums">
                    {selectedAsset.lastScan.signalToNoiseDb.toFixed(1)}
                    <span className="text-xs text-slate-400 ml-1">dB</span>
                  </div>
                </div>
                <div className="border border-slate-800 bg-[#07090e] p-3">
                  <div className="text-[11px] font-mono text-slate-400">Promieniowanie</div>
                  <div className="mt-1 text-xl font-mono font-semibold text-amber-300 tabular-nums">
                    {selectedAsset.lastScan.radiationMsvH.toFixed(2)}
                    <span className="text-xs text-slate-400 ml-1">mSv/h</span>
                  </div>
                </div>
                <div className="border border-slate-800 bg-[#07090e] p-3">
                  <div className="text-[11px] font-mono text-slate-400">Sygnatura termiczna</div>
                  <div className="mt-1 text-xl font-mono font-semibold text-slate-100 tabular-nums">
                    {selectedAsset.lastScan.thermalSignatureK}
                    <span className="text-xs text-slate-400 ml-1">K</span>
                  </div>
                </div>
                <div className="border border-slate-800 bg-[#07090e] p-3">
                  <div className="text-[11px] font-mono text-slate-400">Anomalia graw.</div>
                  <div className="mt-1 text-xl font-mono font-semibold text-emerald-300 tabular-nums">
                    {selectedAsset.lastScan.gravityAnomalyG.toFixed(4)}
                    <span className="text-xs text-slate-400 ml-1">g</span>
                  </div>
                </div>
              </div>

              {/* Scan Summary Text */}
              <div className="border border-slate-800 bg-[#07090e] px-3.5 py-2.5 text-xs font-mono text-slate-200">
                <div className="text-[11px] text-slate-400 mb-1">
                  Odczyt SSH+MCP ({formatShortTime(selectedAsset.lastScan.scannedAt)}) ·{' '}
                  {selectedAsset.lastScan.sshRoute}
                </div>
                {selectedAsset.lastScan.summary}
              </div>

              {/* Interactive Sensor Spectrum Bar Chart */}
              <div className="border border-slate-800 bg-[#07090e] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
                  <span className="text-slate-200 font-semibold">
                    Widmo sensorów i czujników pokładowych (LIDAR / IR-Spec / Grav-K / RF-MCP)
                  </span>
                  {activeBand && (
                    <span className="text-cyan-300 tabular-nums">
                      Pasmo {activeBand.band}: {activeBand.strengthDb.toFixed(1)} dB
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-8 gap-2 items-end h-28 pt-2">
                  {activeSpectrum.map((pt, idx) => {
                    const pct = Math.min(100, Math.max(8, pt.strengthDb));
                    const isActive = hoveredBandIdx === idx;
                    return (
                      <button
                        key={pt.band}
                        type="button"
                        onMouseEnter={() => setHoveredBandIdx(idx)}
                        onFocus={() => setHoveredBandIdx(idx)}
                        onClick={() => setHoveredBandIdx(idx)}
                        className="flex flex-col items-center gap-1.5 h-full justify-end group cursor-pointer"
                        aria-label={`Pasmo ${pt.band}: ${pt.strengthDb} dB`}
                      >
                        <div className="w-full flex-1 flex items-end bg-slate-900/70 border border-slate-800/80 p-0.5">
                          <div
                            className={`w-full transition-colors ${
                              isActive
                                ? 'bg-amber-400'
                                : pt.strengthDb > 78
                                  ? 'bg-cyan-400'
                                  : 'bg-cyan-600/80 group-hover:bg-cyan-400'
                            }`}
                            style={{ height: `${pct}%` }}
                          />
                        </div>
                        <span className="text-[10px] font-mono text-slate-400 truncate max-w-full">
                          {pt.band}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Detected Sensor Contacts Table (Friends, Hostiles, Unidentified Objects) */}
              <div className="space-y-2 min-w-0 max-w-full">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-slate-400">
                  <span className="text-slate-200 font-semibold">
                    Obiekty wykryte przez czujniki {selectedAsset.callsign} (Wrogowie · UAP ·
                    Sojusznicy)
                  </span>
                  <span className="tabular-nums">
                    Zasięg: {formatDistanceKm(selectedAsset.sensorRangeKm)}
                  </span>
                </div>
                <div className="w-full max-w-full overflow-x-auto border border-slate-800">
                  <table className="w-full text-left text-xs font-mono">
                    <thead className="bg-[#07090e] border-b border-slate-800 text-slate-400">
                      <tr>
                        <th className="px-3 py-2 font-medium">Obiekt / IFF</th>
                        <th className="px-3 py-2 font-medium">Klasyfikacja i odczyt czujników</th>
                        <th className="px-3 py-2 font-medium text-right">Dystans</th>
                        <th className="px-3 py-2 font-medium text-right">Azymut</th>
                        <th className="px-3 py-2 font-medium text-right">Sygnatura</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/70">
                      {selectedAsset.lastScan.contacts.map((cnt) => {
                        const matchingTactical = tacticalContacts.find((tc) =>
                          cnt.designation.toUpperCase().includes(tc.callsign.toUpperCase())
                        );
                        return (
                          <tr
                            key={cnt.id}
                            onClick={() => {
                              if (matchingTactical) {
                                handleSelectTacticalContact(matchingTactical.id);
                              }
                            }}
                            className={`transition-colors ${
                              matchingTactical ? 'cursor-pointer hover:bg-[#161f30]' : 'hover:bg-[#131a27]/50'
                            }`}
                          >
                            <td className="px-3 py-2 text-slate-100 whitespace-nowrap font-semibold">
                              {cnt.designation}
                            </td>
                            <td
                              className={`px-3 py-2 ${
                                cnt.threatLevel === 'hostile'
                                  ? 'text-rose-300 font-semibold'
                                  : cnt.threatLevel === 'unknown' || cnt.threatLevel === 'anomaly'
                                    ? 'text-purple-300 font-semibold'
                                    : cnt.threatLevel === 'friendly'
                                      ? 'text-emerald-300'
                                      : 'text-slate-400'
                              }`}
                            >
                              {cnt.classification}
                            </td>
                            <td className="px-3 py-2 text-right text-slate-300 tabular-nums whitespace-nowrap">
                              {formatDistanceKm(cnt.distanceKm)}
                            </td>
                            <td className="px-3 py-2 text-right text-slate-400 tabular-nums">
                              {cnt.bearingDeg}°
                            </td>
                            <td className="px-3 py-2 text-right text-cyan-300 tabular-nums">
                              {cnt.signatureStrength.toFixed(1)}%
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Orbital Course Plotting for Mobile Fleet Units */}
              {!isStationary && (
                <div className="border-t border-slate-800 pt-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-xs font-mono text-slate-300">
                    <Compass className="w-4 h-4 text-cyan-400" />
                    <span>Wyznacz kurs transferowy dla {selectedAsset.name}:</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <label htmlFor="fleet-course-planet" className="sr-only">
                      Planeta docelowa
                    </label>
                    <select
                      id="fleet-course-planet"
                      value={coursePlanetId}
                      onChange={(e) => setCoursePlanetId(e.target.value)}
                      className="px-2.5 py-1.5 text-xs font-mono bg-[#07090e] border border-slate-700 text-slate-100"
                    >
                      {fleet.planets.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} ({p.orbitAu.toFixed(2)} AU)
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={handlePlotCourse}
                      disabled={!vpnActive}
                      className="px-3 py-1.5 text-xs font-medium bg-cyan-500 text-slate-950 hover:bg-cyan-400 disabled:opacity-45 whitespace-nowrap cursor-pointer"
                    >
                      Wyznacz kurs (SSH+MCP)
                    </button>
                  </div>
                </div>
              )}
            </section>
          )
        )}

        {/* Right Column (5 cols): Tactical IFF Roster (Hostiles, Unidentified Objects, Friendly SSH+MCP Fleet) */}
        <aside className="xl:col-span-5 space-y-5">
          {/* Hostile Targets & Unidentified UAP Contacts Detected via SSH+MCP */}
          <div className="border border-slate-800 bg-[#0e131d] p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-base font-semibold text-slate-100 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-400" />
                Wrogowie i Obiekty Niezidentyfikowane (Sensory SSH+MCP)
              </h3>
              <span className="text-xs font-mono text-slate-400 tabular-nums">
                {tacticalContacts.length} celów
              </span>
            </div>

            <div className="divide-y divide-slate-800/80 border border-slate-800 bg-[#07090e] max-h-[360px] overflow-y-auto">
              {tacticalContacts
                .filter((c) =>
                  tacticalFilter === 'hostile'
                    ? c.affiliation === 'hostile'
                    : tacticalFilter === 'unknown'
                      ? c.affiliation === 'unknown'
                      : true
                )
                .map((contact) => {
                  const isSelected = activeTacticalContact?.id === contact.id;
                  const isHostile = contact.affiliation === 'hostile';
                  return (
                    <button
                      key={contact.id}
                      type="button"
                      data-testid="tactical-contact-roster-item"
                      data-callsign={contact.callsign}
                      onClick={() => handleSelectTacticalContact(contact.id)}
                      className={`w-full text-left px-3.5 py-3 border-l-2 transition-colors cursor-pointer ${
                        isHostile ? 'border-l-rose-500' : 'border-l-purple-400'
                      } ${isSelected ? 'bg-[#171f32]' : 'hover:bg-[#111827]'}`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs font-bold text-slate-100">
                          {contact.callsign}
                        </span>
                        <span
                          className={`text-[10px] font-mono font-semibold px-1.5 py-0.5 border ${
                            isHostile
                              ? 'border-rose-500/50 bg-rose-500/15 text-rose-300'
                              : 'border-purple-400/50 bg-purple-500/15 text-purple-300'
                          }`}
                        >
                          {isHostile ? 'WRÓG / HOSTILE' : 'NIEZIDENTYFIKOWANY / UAP'}
                        </span>
                      </div>
                      <div className="text-xs font-medium text-slate-200 mt-0.5">
                        {contact.name}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-slate-400">
                        <span>
                          {contact.orbitAu.toFixed(2)} AU · Termika {contact.thermalSignatureK} K ·
                          Graw. {contact.gravityAnomalyG.toFixed(4)} g
                        </span>
                        <span className="text-cyan-300">
                          Sensor: {contact.detectedByCallsign}
                        </span>
                      </div>
                    </button>
                  );
                })}
            </div>
          </div>

          {/* Friendly Fleet Ships & Stations Connected via SSH & MCP */}
          <div className="border border-slate-800 bg-[#0e131d] p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-semibold text-slate-100">
                Nasze Statki i Stacje (Połączone po SSH i MCP)
              </h3>
              <span className="text-xs font-mono text-emerald-300 tabular-nums">
                {fleet.assets.length} online
              </span>
            </div>

            <div className="divide-y divide-slate-800/80 border border-slate-800 bg-[#07090e] max-h-[420px] overflow-y-auto">
              {fleet.assets.map((asset) => {
                const active = !activeTacticalContact && asset.id === selectedAsset?.id;
                const planetName =
                  fleet.planets.find((p) => p.id === asset.orbitBodyId)?.name ?? asset.orbitBodyId;
                return (
                  <button
                    key={asset.id}
                    type="button"
                    onClick={() => void handleSelectAsset(asset.id)}
                    className={`w-full text-left px-3.5 py-3 transition-colors cursor-pointer ${
                      active ? 'bg-cyan-500/12' : 'hover:bg-[#111827]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`text-sm font-medium ${
                          active ? 'text-cyan-300' : 'text-slate-100'
                        }`}
                      >
                        {asset.name}
                      </span>
                      <span className="text-[11px] font-mono text-slate-400 tabular-nums shrink-0">
                        {asset.orbitAu.toFixed(2)} AU · {planetName}
                      </span>
                    </div>
                    <div className="mt-1 flex items-center justify-between gap-2 text-[11px] font-mono">
                      <span className="text-cyan-400 truncate">{asset.callsign}</span>
                      <span
                        className={
                          asset.status === 'FALLBACK_READY'
                            ? 'text-amber-300'
                            : asset.status === 'SCANNING'
                              ? 'text-cyan-300'
                              : 'text-emerald-400'
                        }
                      >
                        {asset.status} · SNR {asset.lastScan.signalToNoiseDb} dB
                      </span>
                    </div>
                    <div className="mt-1 text-[10px] font-mono text-slate-400 truncate">
                      SSH: <span className="text-slate-200">{asset.sshTarget}</span> · MCP:{' '}
                      <span className="text-emerald-300">{asset.mcpTool}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
};
